import {
  APP_ID, ADMIN_ID, APP_SECRET, PAGE_ID,
  cookieValue, sign, makeSession, sendJSON, redirect, siteUrl
} from './_auth.mjs';
import { saveJSON } from './_storage.mjs';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJSON(res, 405, { error: 'Method not allowed' });
  }

  const { code, state, error } = req.query || {};

  if (error || !code || !state) {
    return sendJSON(res, 400, {
      error: 'Connexion Facebook annulée ou invalide'
    });
  }

  if (!APP_ID || !APP_SECRET || !PAGE_ID || !ADMIN_ID) {
    return sendJSON(res, 500, {
      error: 'Configuration Facebook manquante'
    });
  }

  const savedState = cookieValue(req, 'sg_oauth_state');
  const [savedValue, savedSignature] = savedState.split('.');

  if (!savedValue || !savedSignature ||
      savedValue !== state ||
      sign(savedValue) !== savedSignature) {
    return sendJSON(res, 403, {
      error: 'Vérification de sécurité échouée'
    });
  }

  const redirectUri = `${siteUrl(req)}/api/auth-callback`;

  try {
    const tokenParams = new URLSearchParams({
      client_id: APP_ID,
      client_secret: APP_SECRET,
      redirect_uri: redirectUri,
      code: String(code)
    });

    const tokenResponse = await fetch(
      `https://graph.facebook.com/v22.0/oauth/access_token?${tokenParams}`
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok || !tokenData.access_token) {
      return sendJSON(res, 401, {
        error: 'Échec de la connexion Facebook'
      });
    }

    const profileParams = new URLSearchParams({
      fields: 'id,name',
      access_token: tokenData.access_token
    });

    const profileResponse = await fetch(
      `https://graph.facebook.com/v22.0/me?${profileParams}`
    );

    const user = await profileResponse.json();

    if (!profileResponse.ok || !user.id) {
      return sendJSON(res, 401, {
        error: 'Impossible de vérifier le compte Facebook'
      });
    }

    if (String(user.id) !== String(ADMIN_ID)) {
      return sendJSON(res, 403, {
        error: 'Accès réservé à Admin STORE Gaming',
        facebookId: String(user.id),
        facebookName: String(user.name || '')
      });
    }

    const pagesParams = new URLSearchParams({
      fields: 'id,name,access_token',
      access_token: tokenData.access_token
    });

    const pagesResponse = await fetch(
      `https://graph.facebook.com/v22.0/me/accounts?${pagesParams}`
    );
    const pagesData = await pagesResponse.json();

    let page = Array.isArray(pagesData.data)
      ? pagesData.data.find(item => String(item.id) === String(PAGE_ID))
      : null;

    let directPageError = null;

    if (!page) {
      const directParams = new URLSearchParams({
        fields: 'id,name,access_token',
        access_token: tokenData.access_token
      });

      const directResponse = await fetch(
        `https://graph.facebook.com/v22.0/${PAGE_ID}?${directParams}`
      );
      const directData = await directResponse.json();

      if (directResponse.ok && String(directData.id) === String(PAGE_ID)) {
        page = directData;
      } else {
        directPageError = directData.error?.message || 'Page direct lookup failed';
      }
    }

    if (!page) {
      return sendJSON(res, 403, {
        error: "Facebook Page STORE Gaming not found.",
        pagesCount: Array.isArray(pagesData.data) ? pagesData.data.length : null,
        pages: Array.isArray(pagesData.data)
          ? pagesData.data.map(item => ({ id: String(item.id || ''), name: String(item.name || '') }))
          : [],
        facebookError: pagesData.error?.message || null,
        directPageError
      });
    }

    if (!page.access_token) {
      return sendJSON(res, 403, {
        error: 'Tsy nahazo Page Access Token.'
      });
    }

    await saveJSON('facebook/page-access-token.json', {
      access_token: page.access_token
    });

    const session = makeSession({
      ...user,
      pageId: page.id,
      pageName: page.name
    });

    return redirect(res, '/', {
      'set-cookie': [
        `sg_session=${encodeURIComponent(session)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800`,
        'sg_oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0'
      ]
    });
  } catch (err) {
    console.error('Facebook callback error:', err);
    return sendJSON(res, 500, {
      error: 'Erreur pendant la connexion Facebook'
    });
  }
}
