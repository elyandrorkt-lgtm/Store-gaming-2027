import crypto from 'node:crypto';
import {
  SESSION_SECRET, sign, redirect, sendJSON
} from './_auth.mjs';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJSON(res, 405, { error: 'Method not allowed' });
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET || !SESSION_SECRET) {
    return sendJSON(res, 500, {
      error: 'Configuration Google manquante'
    });
  }

  const state = crypto.randomBytes(32).toString('hex');
  const signature = sign(state);
  const redirectUri = 'https://store-gaming-web.vercel.app/api/google-callback';

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account'
  });

  return redirect(
    res,
    `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
    {
      'set-cookie':
        `sg_google_state=${state}.${signature}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`
    }
  );
}
