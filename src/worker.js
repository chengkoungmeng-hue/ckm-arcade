// WORDCORE Worker: serves static assets and an optional public leaderboard.
// Leaderboard is enabled automatically when a D1 database is bound as DB.

const SAVE_PREFIX = 'WC1-';
const MAX_BODY_BYTES = 4096;
const MAX_NAME_LENGTH = 16;
// Keep in step with CAMPAIGN and LEVEL_IDS in public/js/save.js.
const CAMPAIGN = 2;
const LEVEL_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
}

function checksum(text) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0').slice(0, 6);
}

function fromBase64Url(encoded) {
  const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function sanitizeName(raw) {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[^A-Za-z0-9 _-]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, MAX_NAME_LENGTH)
    .trim();
  return cleaned.length >= 2 ? cleaned : '';
}

function decodeSaveCode(code) {
  const raw = String(code ?? '').trim();
  if (raw.length > 2000 || !raw.startsWith(SAVE_PREFIX)) return null;
  const inner = raw.slice(SAVE_PREFIX.length);
  const dot = inner.lastIndexOf('.');
  if (dot < 1) return null;
  const body = inner.slice(0, dot);
  const check = inner.slice(dot + 1);
  if (checksum(body) !== check) return null;
  let payload;
  try {
    payload = JSON.parse(fromBase64Url(body));
  } catch {
    return null;
  }
  if (!payload || payload.v !== 1) return null;
  return payload;
}

function clampInt(value, min, max, fallback = 0) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, Math.round(number)));
}

function scoreFromPayload(payload) {
  if (!payload || payload.c !== CAMPAIGN || !payload.p || typeof payload.p !== 'object') return null;
  let stars = 0;
  let totalBlocks = 0;
  let completed = 0;
  for (const levelId of LEVEL_IDS) {
    const item = payload.p[levelId] ?? payload.p[String(levelId)];
    if (!Array.isArray(item)) continue;
    completed += 1;
    stars += clampInt(item[0], 0, 3, 1);
    totalBlocks += clampInt(item[1], 0, 9999, 0);
  }
  if (completed === 0) return null;
  const playerId = typeof payload.i === 'string' && /^[a-f0-9]{8,32}$/i.test(payload.i) ? payload.i.toLowerCase() : null;
  if (!playerId) return null;
  return { playerId, stars, totalBlocks };
}

async function handleLeaderboardGet(env) {
  if (!env.DB) return json({ enabled: false, entries: [] });
  try {
    const { results } = await env.DB.prepare(
      'SELECT name, stars, total_blocks AS totalBlocks FROM leaderboard ORDER BY stars DESC, total_blocks ASC, updated_at ASC LIMIT 20'
    ).all();
    return json({ enabled: true, entries: results || [] });
  } catch {
    return json({ enabled: false, entries: [], error: 'Leaderboard is not initialized.' }, 200);
  }
}

async function handleLeaderboardPost(request, env) {
  if (!env.DB) return json({ enabled: false, error: 'Leaderboard is not enabled on this deployment.' }, 503);
  const length = Number(request.headers.get('content-length') || 0);
  if (length > MAX_BODY_BYTES) return json({ error: 'Request is too large.' }, 413);
  let body;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return json({ error: 'Request is too large.' }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ error: 'Send JSON with name and code.' }, 400);
  }
  const name = sanitizeName(body?.name);
  if (!name) return json({ error: 'Use a nickname with 2 to 16 letters, numbers, spaces, _ or -.' }, 400);
  const payload = decodeSaveCode(body?.code);
  const score = scoreFromPayload(payload);
  if (!score) return json({ error: 'Save code is invalid or has no completed sectors yet.' }, 400);
  try {
    await env.DB.prepare(
      `INSERT INTO leaderboard (player_id, name, stars, total_blocks, updated_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(player_id) DO UPDATE SET
         name = excluded.name,
         stars = excluded.stars,
         total_blocks = excluded.total_blocks,
         updated_at = excluded.updated_at`
    )
      .bind(score.playerId, name, score.stars, score.totalBlocks, Date.now())
      .run();
  } catch {
    return json({ error: 'Leaderboard is not ready.' }, 500);
  }
  return handleLeaderboardGet(env);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/leaderboard') {
      if (request.method === 'GET') return handleLeaderboardGet(env);
      if (request.method === 'POST') return handleLeaderboardPost(request, env);
      return json({ error: 'Method not allowed.' }, 405);
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'Not found.' }, 404);
    if (!env.ASSETS) return new Response('Not configured', { status: 500 });
    return env.ASSETS.fetch(request);
  },
};
