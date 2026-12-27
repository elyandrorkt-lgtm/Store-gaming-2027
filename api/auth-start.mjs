import crypto from 'node:crypto';
import {
  APP_ID, SESSION_SECRET, sign, redirect, sendJSON, siteUrl
} from './_auth.mjs';

export default function handler(req, res) {
  if (req.method !== 'GET') {
    return sendJSON(res, 405, { error: 'Method not allowed' });
  }

  if (!APP_ID || !SESSION_SECRET) {
    return sendJSON(res, 500, {
      error: 'Configuration Facebook manquante'
    });
  }

  const state = crypto.randomBytes(24).toString('hex');
  const signature = sign(state);

  const redirectUri = `${siteUrl(req)}/api/auth-callback`;

  const params = new URLSearchParams({
    client_id: APP_ID,
    redirect_uri: redirectUri,
    state,
    config_id: '1167041049544732',
    override_default_response_type: 'true',
    response_type: 'code'
  });

  return redirect(res,
    `https://www.facebook.com/v22.0/dialog/oauth?${params}`,
    {
      'set-cookie':
        `sg_oauth_state=${state}.${signature}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`
    }
  );
}
