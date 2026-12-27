import {
  sendNotification,
  setVapidDetails
} from 'web-push';
import { readJSON, saveJSON } from './_storage.mjs';

export async function notifyAdminNewOrder() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (!publicKey || !privateKey) {
    throw new Error('VAPID keys missing');
  }

  setVapidDetails(
    'mailto:elyandrkt@gmail.com',
    publicKey,
    privateKey
  );

  const subscriptions =
    await readJSON('push/admin-subscriptions.json') || [];

  const remaining = [];
  let sent = 0;

  for (const subscription of subscriptions) {
    try {
      await sendNotification(subscription, JSON.stringify({
        title: 'STORE Gaming',
        body: 'Nisy commande vaovao voaray.',
        url: '/admin'
      }), { TTL: 60 });

      remaining.push(subscription);
      sent++;
    } catch (error) {
      if (error.statusCode !== 404 && error.statusCode !== 410) {
        remaining.push(subscription);
        console.error('Push delivery failed:', error.statusCode);
      }
    }
  }

  if (remaining.length !== subscriptions.length) {
    await saveJSON('push/admin-subscriptions.json', remaining);
  }

  return { sent };
}
