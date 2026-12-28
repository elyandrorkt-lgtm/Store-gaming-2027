import { readGoogleSession } from './_google-auth.mjs';
import { sendJSON } from './_auth.mjs';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJSON(res, 405, { error: 'Method not allowed' });
  }

  const user = readGoogleSession(req);

  if (!user) {
    return sendJSON(res, 200, { authenticated: false });
  }

  return sendJSON(res, 200, {
    authenticated: true,
    user: {
      id: user.sub,
      name: user.name,
      email: user.email,
      picture: user.picture
    }
  });
}
