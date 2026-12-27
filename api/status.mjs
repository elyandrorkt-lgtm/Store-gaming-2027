import {
  readSession, sendJSON, PAGE_ID, ADMIN_ID
} from './_auth.mjs';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJSON(res, 405, {
      error: 'Method not allowed'
    });
  }

  const user = readSession(req);

  if (!user || !ADMIN_ID ||
      String(user.id) !== String(ADMIN_ID) ||
      !PAGE_ID || String(user.pageId) !== String(PAGE_ID)) {
    return sendJSON(res, 401, {
      authenticated: false
    });
  }

  return sendJSON(res, 200, {
    authenticated: true,
    admin: true,
    user: {
      id: user.id,
      name: user.name,
      pageId: user.pageId,
      pageName: user.pageName
    }
  });
}
