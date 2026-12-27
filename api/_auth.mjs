import crypto from 'node:crypto';

export const APP_ID = process.env.FACEBOOK_APP_ID;
export const APP_SECRET = process.env.FACEBOOK_APP_SECRET;
export const ADMIN_ID = process.env.FACEBOOK_ADMIN_ID;
export const PAGE_ID = process.env.FACEBOOK_PAGE_ID;
export const SESSION_SECRET = process.env.SESSION_SECRET;

export function cookieValue(req, name) {
  const raw = req.headers.cookie || '';
  const item = raw.split(';').map(v => v.trim()).find(v => v.startsWith(name + '='));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : '';
}

export function sign(value) {
  return crypto.createHmac('sha256', SESSION_SECRET || '')
    .update(value).digest('base64url');
}

export function makeSession(user) {
  const payload = Buffer.from(JSON.stringify({
    id: user.id,
    name: user.name,
    pageId: user.pageId,
    pageName: user.pageName,
    exp: Date.now() + 7 * 86400000
  })).toString('base64url');

  return `${payload}.${sign(payload)}`;
}

export function readSession(req) {
  if (!SESSION_SECRET) return null;

  const token = cookieValue(req, 'sg_session');
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;

  const actual = Buffer.from(signature);
  const expected = Buffer.from(sign(payload));

  if (actual.length !== expected.length ||
      !crypto.timingSafeEqual(actual, expected)) return null;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

export function sendJSON(res, status, data, extra = {}) {
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...extra
  });
  res.end(JSON.stringify(data));
}

export function redirect(res, location, extra = {}) {
  res.writeHead(302, {
    location,
    'cache-control': 'no-store',
    ...extra
  });
  res.end();
}

export function siteUrl(req) {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const host = req.headers.host;
  return `${proto}://${host}`;
}
