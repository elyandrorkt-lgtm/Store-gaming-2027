import { saveJSON } from './_storage.mjs';
import { sendJSON, readSession, PAGE_ID } from './_auth.mjs';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJSON(res, 405, {
      error: 'Method not allowed'
    });
  }

  const user = readSession(req);

  if (user && PAGE_ID &&
      String(user.pageId) === String(PAGE_ID)) {
    try {
      await saveJSON('presence/admin.json', {
        online: false,
        lastSeen: 0
      });
    } catch (error) {
      console.error('Logout presence error:', error);
    }
  }

  return sendJSON(res, 200, { success: true }, {
    'set-cookie':
      'sg_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0'
  });
}
