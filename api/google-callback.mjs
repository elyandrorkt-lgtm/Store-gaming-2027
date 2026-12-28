import crypto from 'node:crypto';
import {
  SESSION_SECRET, sign, cookieValue, redirect, sendJSON
} from './_auth.mjs';

const REDIRECT_URI =
  'https://store-gaming-web.vercel.app/api/google-callback';

function safeEqual(a, b) {
  const x = Buffer.from(a || '');
  const y = Buffer.from(b || '');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJSON(res, 405, { error: 'Method not allowed' });
  }

  const params = new URL(req.url, 'https://local').searchParams;
  const code = params.get('code');
  const state = params.get('state');
  const stateCookie = cookieValue(req, 'sg_google_state');
  const [savedState, savedSignature] = stateCookie.split('.');

  if (
    !SESSION_SECRET ||
    !state ||
    !savedState ||
    !savedSignature ||
    !safeEqual(state, savedState) ||
    !safeEqual(savedSignature, sign(savedState))
  ) {
    return sendJSON(res, 400, { error: 'État Google invalide' });
  }

  if (params.get('error') || !code) {
    return sendJSON(res, 400, { error: 'Connexion Google annulée' });
  }

  try {
    const tokenResponse = await fetch(
      'https://oauth2.googleapis.com/token',
      {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID,
          client_secret: process.env.GOOGLE_CLIENT_SECRET,
          redirect_uri: REDIRECT_URI,
          grant_type: 'authorization_code'
        })
      }
    );

    const tokens = await tokenResponse.json();

    if (!tokenResponse.ok || !tokens.id_token) {
      return sendJSON(res, 401, { error: 'Échec de vérification Google' });
    }

    const verifyResponse = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokens.id_token)}`
    );
    const user = await verifyResponse.json();

    if (
      !verifyResponse.ok ||
      user.aud !== process.env.GOOGLE_CLIENT_ID ||
      !['accounts.google.com', 'https://accounts.google.com'].includes(user.iss) ||
      Number(user.exp) * 1000 <= Date.now() ||
      user.email_verified !== 'true' ||
      !user.sub ||
      !user.email
    ) {
      return sendJSON(res, 401, { error: 'Kaonty Google tsy voamarina' });
    }

    const payload = Buffer.from(JSON.stringify({
      sub: user.sub,
      email: user.email,
      name: user.name || user.email,
      picture: user.picture || '',
      exp: Date.now() + 30 * 86400000
    })).toString('base64url');

    const session = `${payload}.${sign(payload)}`;

    return redirect(res, 'https://store-gaming-web.vercel.app/', {
      'set-cookie': [
        `sg_google_client=${encodeURIComponent(session)}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`,
        'sg_google_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0'
      ]
    });
  } catch {
    return sendJSON(res, 500, { error: 'Erreur pendant la connexion Google' });
  }
}
