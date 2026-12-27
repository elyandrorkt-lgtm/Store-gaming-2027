import { saveJSON, readJSON } from './_storage.mjs';
import {
  readSession, sendJSON, ADMIN_ID, PAGE_ID
} from './_auth.mjs';

function isAdmin(req) {
  const user = readSession(req);
  return !!user && !!ADMIN_ID &&
    String(user.id) === String(ADMIN_ID) &&
    !!PAGE_ID && String(user.pageId) === String(PAGE_ID);
}

function validSubscription(value) {
  try {
    const url = new URL(value.endpoint);
    return url.protocol === 'https:' &&
      typeof value.keys?.p256dh === 'string' &&
      typeof value.keys?.auth === 'string' &&
      value.keys.p256dh.length > 0 &&
      value.keys.auth.length > 0;
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      return sendJSON(res, 200, {
        publicKey: process.env.VAPID_PUBLIC_KEY || ''
      });
    }

    if (!isAdmin(req)) {
      return sendJSON(res, 401, { error: 'Accès réservé à Admin' });
    }

    const subscriptions =
      await readJSON('push/admin-subscriptions.json') || [];

    if (req.method === 'POST') {
      const data = typeof req.body === 'string'
        ? JSON.parse(req.body || '{}') : (req.body || {});
      const subscription = data.subscription;

      if (!validSubscription(subscription)) {
        return sendJSON(res, 400, {
          error: 'Abonnement Push invalide'
        });
      }

      const updated = subscriptions.filter(
        item => item.endpoint !== subscription.endpoint
      );
      updated.push(subscription);

      await saveJSON('push/admin-subscriptions.json', updated);

      return sendJSON(res, 200, { success: true });
    }

    if (req.method === 'DELETE') {
      const data = typeof req.body === 'string'
        ? JSON.parse(req.body || '{}') : (req.body || {});

      if (typeof data.endpoint !== 'string') {
        return sendJSON(res, 400, { error: 'Endpoint invalide' });
      }

      const updated = subscriptions.filter(
        item => item.endpoint !== data.endpoint
      );

      await saveJSON('push/admin-subscriptions.json', updated);

      return sendJSON(res, 200, { success: true });
    }

    return sendJSON(res, 405, { error: 'Method not allowed' });
  } catch (error) {
    console.error('Push subscription API error:', error);
    return sendJSON(res, 500, { error: 'Erreur serveur' });
  }
}
