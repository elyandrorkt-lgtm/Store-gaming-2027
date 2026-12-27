import { saveJSON, readJSON } from './_storage.mjs';
import {
  readSession, sendJSON, PAGE_ID, ADMIN_ID
} from './_auth.mjs';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const data = await readJSON('presence/admin.json');

      const online = !!data && data.online === true &&
        Date.now() - data.lastSeen < 60000;

      return sendJSON(res, 200, {
        online,
        status: online ? 'EN LIGNE' : 'HORS LIGNE'
      });
    }

    if (req.method === 'POST') {
      const user = readSession(req);

      if (!user || !ADMIN_ID ||
          String(user.id) !== String(ADMIN_ID) ||
          !PAGE_ID || String(user.pageId) !== String(PAGE_ID)) {
        return sendJSON(res, 401, {
          error: 'Non autorisé'
        });
      }

      const body = typeof req.body === 'string'
        ? JSON.parse(req.body || '{}') : (req.body || {});

      const online = body.action !== 'offline';

      await saveJSON('presence/admin.json', {
        online,
        lastSeen: online ? Date.now() : 0,
        pageId: user.pageId,
        name: user.name
      });

      return sendJSON(res, 200, { success: true, online });
    }

    return sendJSON(res, 405, {
      error: 'Method not allowed'
    });
  } catch (error) {
    console.error('Presence API error:', error);
    return sendJSON(res, 500, {
      error: 'Erreur serveur'
    });
  }
}
