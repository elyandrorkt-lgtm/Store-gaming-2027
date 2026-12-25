import { readSession, json, PAGE_ID } from './_auth.mjs';

export async function handler(event) {
  if (event.httpMethod !== 'GET') {
    return json(405, { error: 'Method not allowed' });
  }

  const user = readSession(event);

  if (!user || !PAGE_ID || String(user.pageId) !== String(PAGE_ID)) {
    return json(401, { authenticated: false });
  }

  return json(200, {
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
