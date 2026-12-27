import { put, get, list } from '@vercel/blob';

const ACCESS = 'private';

export async function saveJSON(key, value) {
  return put(key, JSON.stringify(value), {
    access: ACCESS,
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: 'application/json'
  });
}

export async function readJSON(key) {
  const result = await get(key, {
    access: ACCESS,
    useCache: false
  });

  if (!result) return null;

  return JSON.parse(await new Response(result.stream).text());
}

export async function listJSON(prefix = '') {
  return list({ prefix, limit: 1000 });
}
