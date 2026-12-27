import { PAGE_ID, sendJSON } from './_auth.mjs';
import { readJSON } from './_storage.mjs';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJSON(res, 405, {
      error: 'Method not allowed'
    });
  }

  if (!PAGE_ID) {
    return sendJSON(res, 500, {
      error: 'Page ID missing'
    });
  }

  try {
    const saved = await readJSON('facebook/page-access-token.json');
    const pageToken = saved?.access_token;

    if (!pageToken) {
      return sendJSON(res, 404, {
        error: 'Page token not found'
      });
    }

    const params = new URLSearchParams({
      fields: 'id,name,about,description,category,link,picture.type(large),cover',
      access_token: pageToken
    });

    const response = await fetch(
      `https://graph.facebook.com/v22.0/${PAGE_ID}?${params}`
    );

    const page = await response.json();

    if (!response.ok || !page.id) {
      return sendJSON(res, 502, {
        error: 'Impossible de récupérer le profil Facebook',
        details: page.error?.message || 'Erreur Graph API'
      });
    }

    let followers = null;

    try {
      const statsParams = new URLSearchParams({
        fields: 'followers_count,fan_count',
        access_token: pageToken
      });

      const statsResponse = await fetch(
        `https://graph.facebook.com/v22.0/${PAGE_ID}?${statsParams}`
      );

      if (statsResponse.ok) {
        const stats = await statsResponse.json();
        followers = stats.followers_count ?? stats.fan_count ?? null;
      }
    } catch {}

    return sendJSON(res, 200, {
      id: page.id,
      name: page.name || 'STORE Gaming',
      picture: page.picture?.data?.url || null,
      cover: page.cover?.source || null,
      about: page.about || '',
      description: page.description || '',
      category: page.category || '',
      followers,
      link: page.link || `https://www.facebook.com/${PAGE_ID}`
    });
  } catch (error) {
    console.error('Page picture API error:', error);
    return sendJSON(res, 500, {
      error: 'Erreur de récupération du profil Facebook'
    });
  }
}
