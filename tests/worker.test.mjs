import test from 'node:test';
import assert from 'node:assert/strict';

import worker from '../src/worker.js';
import { LEVELS } from '../public/js/levels.js';
import { defaultSave, recordLevelResult, exportSaveCode } from '../public/js/save.js';

class MockDB {
  constructor() {
    this.rows = new Map();
  }

  prepare(sql) {
    const db = this;
    return {
      bind(...args) {
        return {
          async run() {
            if (!sql.includes('INSERT INTO leaderboard')) throw new Error('Unexpected SQL');
            const [playerId, name, stars, totalBlocks, updatedAt] = args;
            db.rows.set(playerId, { name, stars, total_blocks: totalBlocks, updated_at: updatedAt });
            return { success: true };
          },
        };
      },
      async all() {
        if (!sql.includes('SELECT name, stars')) throw new Error('Unexpected SQL');
        const results = Array.from(db.rows.values())
          .sort((a, b) => b.stars - a.stars || a.total_blocks - b.total_blocks || a.updated_at - b.updated_at)
          .map((row) => ({ name: row.name, stars: row.stars, totalBlocks: row.total_blocks }));
        return { results };
      },
    };
  }
}

function makeAssets(request) {
  const url = new URL(request.url);
  return new Response(`asset:${url.pathname}`, { status: 200, headers: { 'content-type': 'text/plain' } });
}

function codeFor(levelStars) {
  const save = defaultSave();
  save.name = 'Dara_7';
  for (const [levelId, stars] of Object.entries(levelStars)) {
    recordLevelResult(save, Number(levelId), { stars, blocks: 11, timeMs: 40000 });
  }
  return { code: exportSaveCode(save), save };
}

test('worker serves assets for non-api paths', async () => {
  const response = await worker.fetch(new Request('https://game.ckmkh.com/index.html'), { ASSETS: { fetch: makeAssets } });
  assert.equal(response.status, 200);
  assert.equal(await response.text(), 'asset:/index.html');
});

test('worker leaderboard is disabled without a DB binding', async () => {
  const env = { ASSETS: { fetch: makeAssets } };
  const get = await worker.fetch(new Request('https://game.ckmkh.com/api/leaderboard'), env);
  assert.equal(get.status, 200);
  assert.deepEqual(await get.json(), { enabled: false, entries: [] });
  const post = await worker.fetch(
    new Request('https://game.ckmkh.com/api/leaderboard', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Dara', code: codeFor({ 1: 3 }).code }),
    }),
    env
  );
  assert.equal(post.status, 503);
  const missing = await worker.fetch(new Request('https://game.ckmkh.com/api/unknown'), env);
  assert.equal(missing.status, 404);
  const method = await worker.fetch(new Request('https://game.ckmkh.com/api/leaderboard', { method: 'PUT' }), env);
  assert.equal(method.status, 405);
});

test('worker leaderboard accepts valid scores and updates one row per save code', async () => {
  const db = new MockDB();
  const env = { ASSETS: { fetch: makeAssets }, DB: db };
  const first = codeFor({ 1: 3 });
  const response = await worker.fetch(
    new Request('https://game.ckmkh.com/api/leaderboard', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Dara_7', code: first.code }),
    }),
    env
  );
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.equal(data.enabled, true);
  assert.equal(data.entries.length, 1);
  assert.equal(data.entries[0].name, 'Dara_7');
  assert.equal(data.entries[0].stars, 3);
  assert.equal(data.entries[0].totalBlocks, 11);

  // Same player posts a better score: still one row, updated.
  recordLevelResult(first.save, 2, { stars: 3, blocks: 14, timeMs: 30000 });
  const improved = exportSaveCode(first.save);
  const second = await worker.fetch(
    new Request('https://game.ckmkh.com/api/leaderboard', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'Dara_7', code: improved }),
    }),
    env
  );
  const data2 = await second.json();
  assert.equal(data2.entries.length, 1);
  assert.equal(data2.entries[0].stars, 6);
  assert.equal(data2.entries[0].totalBlocks, 25);

  // Another player who finishes all ten sectors ranks first with up to 30 stars.
  const other = codeFor(Object.fromEntries(LEVELS.map((level) => [level.id, 3])));
  const third = await worker.fetch(
    new Request('https://game.ckmkh.com/api/leaderboard', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name: 'ByteRunner', code: other.code }),
    }),
    env
  );
  const data3 = await third.json();
  assert.equal(data3.entries.length, 2);
  assert.equal(data3.entries[0].name, 'ByteRunner');
  assert.equal(data3.entries[0].stars, 30);
  assert.equal(data3.entries[0].totalBlocks, 110);

  const get = await worker.fetch(new Request('https://game.ckmkh.com/api/leaderboard'), env);
  const list = await get.json();
  assert.equal(list.entries.length, 2);
  assert.equal(list.entries[1].name, 'Dara_7');
});

test('worker leaderboard rejects bad names, bad codes and empty progress', async () => {
  const env = { DB: new MockDB(), ASSETS: { fetch: makeAssets } };
  const post = (body) => worker.fetch(
    new Request('https://game.ckmkh.com/api/leaderboard', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    }),
    env
  );
  const valid = codeFor({ 1: 3 }).code;
  assert.equal((await post({ name: 'a', code: valid })).status, 400);
  assert.equal((await post({ name: '<>!', code: valid })).status, 400);
  assert.equal((await post({ name: 'Dara', code: 'WC1-nope' })).status, 400);
  const empty = exportSaveCode(defaultSave());
  assert.equal((await post({ name: 'Dara', code: empty })).status, 400);
  const tampered = valid.slice(0, -1) + (valid.endsWith('0') ? '1' : '0');
  assert.equal((await post({ name: 'Dara', code: tampered })).status, 400);
  assert.equal((await post({ name: 'Dara' })).status, 400);
});
