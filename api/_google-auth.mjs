import crypto from 'node:crypto';
import {
  SESSION_SECRET,
  cookieValue,
  sign
} from './_auth.mjs';

export function readGoogleSession(req) {
  if (!SESSION_SECRET) return null;

  const token = cookieValue(req, 'sg_google_client');
  const [payload, signature] = token.split('.');

  if (!payload || !signature) return null;

  const actual = Buffer.from(signature);
  const expected = Buffer.from(sign(payload));

  if (
    actual.length !== expected.length ||
    !crypto.timingSafeEqual(actual, expected)
  ) return null;

  try {
    const user = JSON.parse(
      Buffer.from(payload, 'base64url').toString()
    );

    if (!user.sub || !user.email || user.exp <= Date.now()) {
      return null;
    }

    return user;
  } catch {
    return null;
  }
}
