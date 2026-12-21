/* =========================================================
   Artemis Coating - Cloudflare Worker (static site + prices API)

   - GET  /api/prices          -> reads prices from KV (or static prices.json fallback)
   - POST /api/prices          -> writes prices to KV (password required)
   - everything else           -> served from the static assets

   Bindings required in Cloudflare Workers:
   - KV namespace binding: PRICES_KV
   - Secret:               ADMIN_PASSWORD
   ========================================================= */

'use strict';

const KV_KEY = 'prices.json';
const FALLBACK_URL = '/estimateur/prices.json';

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign(
      {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
        'X-Content-Type-Options': 'nosniff'
      },
      extraHeaders
    )
  });
}

function validPricing(data) {
  return (
    data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    data.basePricing &&
    typeof data.basePricing === 'object' &&
    data.surcharges &&
    typeof data.surcharges === 'object'
  );
}

async function readFallback(request) {
  try {
    const res = await fetch(new URL(FALLBACK_URL, request.url), { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return validPricing(data) ? data : null;
  } catch (error) {
    return null;
  }
}

async function getPrices(request, env) {
  try {
    if (env.PRICES_KV) {
      const stored = await env.PRICES_KV.get(KV_KEY, 'text');
      if (stored) {
        const data = JSON.parse(stored);
        if (validPricing(data)) {
          return json(Object.assign({ source: 'kv' }, data));
        }
      }
    }
  } catch (error) {
    return json({ ok: false, error: 'Lecture KV impossible : ' + error.message }, 500);
  }

  const fallback = await readFallback(request);
  if (fallback) {
    return json(Object.assign({ source: 'static-fallback' }, fallback));
  }

  return json({ ok: false, error: 'Aucun tarif disponible.' }, 404);
}

async function postPrices(request, env) {
  const provided = request.headers.get('X-Admin-Password') || '';
  const expected = env.ADMIN_PASSWORD || '';

  if (!expected || provided !== expected) {
    return json({ ok: false, error: 'Mot de passe admin incorrect.' }, 401);
  }

  const type = request.headers.get('Content-Type') || '';
  if (!type.toLowerCase().startsWith('application/json')) {
    return json({ ok: false, error: 'Content-Type application/json attendu.' }, 415);
  }

  let data;
  try {
    data = await request.json();
  } catch (error) {
    return json({ ok: false, error: 'JSON invalide : ' + error.message }, 400);
  }

  if (!validPricing(data)) {
    return json({ ok: false, error: 'Le JSON doit contenir basePricing et surcharges.' }, 400);
  }

  if (!env.PRICES_KV) {
    return json({ ok: false, error: 'La liaison KV PRICES_KV est manquante.' }, 500);
  }

  try {
    const payload = Object.assign({}, data, { updatedAt: data.updatedAt || new Date().toISOString() });
    await env.PRICES_KV.put(KV_KEY, JSON.stringify(payload, null, 2));
    return json({
      ok: true,
      service: 'artemis-cloudflare-prices',
      source: 'kv',
      file: 'estimateur/prices.json (KV)',
      updatedAt: payload.updatedAt
    });
  } catch (error) {
    return json({ ok: false, error: 'Écriture KV impossible : ' + error.message }, 500);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (path === '/api/prices') {
      if (request.method === 'OPTIONS') {
        return new Response(null, {
          status: 204,
          headers: {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
            'Access-Control-Allow-Headers': 'Content-Type, X-Admin-Password',
            'Access-Control-Max-Age': '86400'
          }
        });
      }
      if (request.method === 'GET') return getPrices(request, env);
      if (request.method === 'POST') return postPrices(request, env);
      return json({ ok: false, error: 'Méthode non autorisée.' }, 405, { Allow: 'GET, POST, OPTIONS' });
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('404 – ' + url.pathname, {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
};
