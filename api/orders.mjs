import crypto from 'node:crypto';
import { saveJSON, readJSON, listJSON } from './_storage.mjs';
import {
  readSession, sendJSON, ADMIN_ID, PAGE_ID, SESSION_SECRET
} from './_auth.mjs';
import { catalog } from './_catalog.mjs';
import { notifyAdminNewOrder } from './_push.mjs';

function clientHash(token) {
  return crypto.createHmac('sha256', SESSION_SECRET || '')
    .update(token).digest('hex');
}

function clientToken(req) {
  const raw = req.headers.cookie || '';
  const item = raw.split(';').map(v => v.trim())
    .find(v => v.startsWith('sg_client='));
  return item ? decodeURIComponent(item.slice(10)) : '';
}

function isAdmin(req) {
  const user = readSession(req);
  return !!user && !!ADMIN_ID &&
    String(user.id) === String(ADMIN_ID) &&
    !!PAGE_ID && String(user.pageId) === String(PAGE_ID);
}

export default async function handler(req, res) {
  try {
    if (req.method === 'POST') {
      const data = typeof req.body === 'string'
        ? JSON.parse(req.body || '{}') : (req.body || {});

      const { uid, nick, contact, ref, payment, cart } = data;

      if (!/^\d{5,15}$/.test(String(uid || '')) ||
          !String(nick || '').trim() ||
          !String(contact || '').trim() ||
          !String(ref || '').trim() ||
          !['MVola', 'Orange Money'].includes(payment) ||
          !Array.isArray(cart) || cart.length === 0 ||
          cart.length > 30) {
        return sendJSON(res, 400, {
          error: 'Informations manquantes ou invalides'
        });
      }

      const items = [];

      for (const item of cart) {
        const game = catalog.find(g => g.id === item.gid);
        const products = game?.prices?.[item.cat];
        const product = products?.[Number(item.i)];
        const quantity = Number(item.q);

        if (!game || !product ||
            !Number.isInteger(Number(item.i)) ||
            !Number.isInteger(quantity) ||
            quantity < 1 || quantity > 99) {
          return sendJSON(res, 400, {
            error: 'Produit ou quantité invalide'
          });
        }

        items.push({
          game: game.name,
          product: product[0],
          quantity,
          unitPrice: product[1]
        });
      }

      const total = items.reduce(
        (sum, item) => sum + item.quantity * item.unitPrice, 0
      );

      const id = crypto.randomUUID();
      const existingToken = clientToken(req);
      const token = existingToken ||
        crypto.randomBytes(32).toString('base64url');

      const order = {
        id,
        clientHash: clientHash(token),
        createdAt: new Date().toISOString(),
        uid: String(uid),
        nickname: String(nick).trim().slice(0, 80),
        contact: String(contact).trim().slice(0, 30),
        payment,
        reference: String(ref).trim().slice(0, 100),
        items,
        total,
        status: 'Paiement à vérifier'
      };

      await saveJSON(`orders/${id}.json`, order);
      try {
        await notifyAdminNewOrder();
      } catch (pushError) {
        console.error('Admin push notification failed:', pushError.message);
      }

      const extra = existingToken ? {} : {
        'set-cookie':
          `sg_client=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000`
      };

      return sendJSON(res, 201, {
        success: true, orderId: id, total
      }, extra);
    }

    if (req.method === 'GET') {
      const clientView = req.query?.view === 'client';
      const admin = !clientView && isAdmin(req);
      const token = clientToken(req);

      if (!admin && !token) {
        return sendJSON(res, 401, {
          error: 'Accès client non autorisé'
        });
      }

      const result = await listJSON('orders/');
      const orders = [];

      for (const item of result.blobs || []) {
        const order = await readJSON(item.pathname);
        if (order &&
            (admin || order.clientHash === clientHash(token))) {
          delete order.clientHash;
          orders.push(order);
        }
      }

      orders.sort((a, b) =>
        new Date(b.createdAt) - new Date(a.createdAt)
      );

      return sendJSON(res, 200, { orders });
    }

    if (req.method === 'PATCH') {
      if (!isAdmin(req)) {
        return sendJSON(res, 401, {
          error: 'Accès réservé à Admin'
        });
      }

      const data = typeof req.body === 'string'
        ? JSON.parse(req.body || '{}') : (req.body || {});

      const allowed = [
        'En attente',
        'Paiement confirmé',
        'Livrée'
      ];

      if (!data.id || !allowed.includes(data.status)) {
        return sendJSON(res, 400, {
          error: 'Commande ou statut invalide'
        });
      }

      const id = String(data.id);
      if (!/^[a-f0-9-]{36}$/i.test(id)) {
        return sendJSON(res, 400, {
          error: 'Commande invalide'
        });
      }

      const order = await readJSON(`orders/${id}.json`);

      if (!order) {
        return sendJSON(res, 404, {
          error: 'Commande introuvable'
        });
      }

      order.status = data.status;
      order.updatedAt = new Date().toISOString();

      await saveJSON(`orders/${id}.json`, order);

      return sendJSON(res, 200, { success: true, order });
    }

    return sendJSON(res, 405, {
      error: 'Method not allowed'
    });
  } catch (error) {
    console.error('Orders API error:', error);
    return sendJSON(res, 500, {
      error: 'Erreur serveur pendant le traitement'
    });
  }
}
