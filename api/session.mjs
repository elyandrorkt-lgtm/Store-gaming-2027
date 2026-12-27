import { readSession, sendJSON } from './_auth.mjs';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJSON(res, 405, {
      error: 'Method not allowed'
    });
  }

  const user = readSession(req);

  if (!user) {
    return sendJSON(res, 401, {
      authenticated: false
    });
  }

  return sendJSON(res, 200, {
    authenticated: true,
    user: {
      id: user.id,
      name: user.name
    }
  });
}
