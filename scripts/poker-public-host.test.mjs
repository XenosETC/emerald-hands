import assert from 'node:assert/strict';
import test from 'node:test';
import { symlinkSync, unlinkSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { startArcadeHost } from './dev-server.mjs';

test('standalone hosting exposes browser resources and API while denying private server source and repository files', async t => {
  const hosted = await startArcadeHost({ pokerDataDirectory: null, host: '127.0.0.1', port: 0, pokerOnly: true });
  t.after(() => hosted.close());
  const origin = `http://127.0.0.1:${hosted.server.address().port}`;
  const root = await fetch(origin + '/', { redirect: 'manual' });
  assert.equal(root.status, 302); assert.equal(root.headers.get('location'), '/pepe-poker/index.html');
  for (const path of ['/pepe-poker/index.html', '/pepe-poker/table.js', '/pepe-poker/seat-recovery.mjs', '/pepe-poker/tournaments.html', '/pepe-poker/tournaments.js', '/pepe-poker/cards/As.webp', '/arcade-library.js']) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200, path);
    assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(response.headers.get('referrer-policy'), 'same-origin');
  }
  for (const path of ['/package.json', '/render.yaml', '/scripts/dev-server.mjs', '/pepe-poker/rooms.mjs', '/pepe-poker/tournament-model.mjs', '/pepe-poker/tournaments-api.mjs', '/pepe-poker/tournaments-api.test.mjs', '/.git/config', '/docs/pepe-poker-hosting.md', '/output/poker-seat-release-tests.log']) {
    assert.equal((await fetch(origin + path)).status, 404, path);
  }
  assert.equal((await fetch(origin + '/pepe-poker/table.js', { method: 'POST' })).status, 405);
  assert.equal((await fetch(origin + '/healthz')).status, 200);
  const created = await fetch(origin + '/api/pepe-poker', { method: 'POST', body: JSON.stringify({ name: 'Public-host player' }) });
  assert.equal(created.status, 201);
  assert.equal((await created.json()).state.index, 0);
});

test('standalone asset aliases cannot expose an otherwise denied server source file', async t => {
  const alias = 'private-alias-' + randomUUID() + '.webp';
  const path = resolve(import.meta.dirname, '../pepe-poker/cards', alias);
  try { symlinkSync(resolve(import.meta.dirname, '../pepe-poker/rooms.mjs'), path, 'file'); }
  catch (error) {
    if (['EPERM', 'EACCES', 'ENOTSUP'].includes(error.code)) { t.skip('This OS account cannot create file symlinks.'); return; }
    throw error;
  }
  t.after(() => unlinkSync(path));
  const hosted = await startArcadeHost({ pokerDataDirectory: null, host: '127.0.0.1', port: 0, pokerOnly: true });
  t.after(() => hosted.close());
  const response = await fetch(`http://127.0.0.1:${hosted.server.address().port}/pepe-poker/cards/${alias}`);
  assert.equal(response.status, 404);
  assert.equal((await response.text()).includes('createPokerHandler'), false);
});
