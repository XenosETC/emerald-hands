import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import test from 'node:test';
import { connect } from 'node:net';
import { once } from 'node:events';
import { startArcadeHost } from './dev-server.mjs';

function directory(t) {
  const path = mkdtempSync(join(tmpdir(), 'poker-host-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}
const origin = hosted => `http://127.0.0.1:${hosted.server.address().port}`;
const start = pokerDataDirectory => startArcadeHost({ pokerDataDirectory, host: '127.0.0.1', port: 0 });

test('the managed host refuses a second writer before restore and releases its lease on close', async t => {
  const path = directory(t);
  const first = await start(path);
  t.after(() => first.close());
  const created = await fetch(origin(first) + '/api/pepe-poker', { method: 'POST', body: JSON.stringify({ name: 'Hosted Pepe' }) });
  assert.equal(created.status, 201);
  const accepted = await created.json();
  const snapshot = join(path, readdirSync(path).find(name => name.endsWith('.json')));
  const bytes = readFileSync(snapshot, 'utf8');
  await assert.rejects(start(path), /host|writer|lock|use/i);
  assert.equal(readFileSync(snapshot, 'utf8'), bytes);
  const health = await fetch(origin(first) + '/healthz');
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await health.json(), { status: 'ready', poker: { durable: true } });
  assert.equal((await fetch(origin(first) + '/healthz', { method: 'POST' })).status, 405);
  await first.close();
  const second = await start(path);
  t.after(() => second.close());
  const recovered = await fetch(origin(second) + '/api/pepe-poker/' + accepted.state.id, { headers: { authorization: 'Bearer ' + accepted.token } });
  assert.equal(recovered.status, 200);
  const { state } = await recovered.json();
  assert.equal(state.index, 0);
  assert.equal(state.revision, accepted.state.revision + 1);
});

test('failed startup releases the lease and preserves a corrupt snapshot for investigation', async t => {
  const path = directory(t);
  const broken = join(path, 'broken.json');
  writeFileSync(broken, 'not a snapshot');
  await assert.rejects(start(path));
  assert.equal(readFileSync(broken, 'utf8'), 'not a snapshot');
  unlinkSync(broken);
  const recovered = await start(path);
  t.after(() => recovered.close());
  assert.equal((await fetch(origin(recovered) + '/healthz')).status, 200);
});

test('HTTP bind failure releases a claimed data directory, and ephemeral health is explicit', async t => {
  const holder = await start(null);
  t.after(() => holder.close());
  assert.deepEqual(await (await fetch(origin(holder) + '/healthz')).json(), { status: 'ready', poker: { durable: false } });
  const path = directory(t);
  await assert.rejects(startArcadeHost({ pokerDataDirectory: path, host: '127.0.0.1', port: holder.server.address().port }), { code: 'EADDRINUSE' });
  const recovered = await start(path);
  t.after(() => recovered.close());
  assert.equal((await fetch(origin(recovered) + '/healthz')).status, 200);
});

test('ownership stays held while a raw server shutdown drains an incomplete request', async t => {
  const path = directory(t);
  const hosted = await start(path);
  t.after(() => hosted.close());
  const socket = connect({ host: '127.0.0.1', port: hosted.server.address().port });
  t.after(() => socket.destroy());
  socket.on('error', () => {});
  await once(socket, 'connect');
  const received = once(hosted.server, 'request');
  socket.write('POST /api/pepe-poker HTTP/1.1\r\nHost: localhost\r\nContent-Length: 100\r\n\r\n{');
  await received;
  hosted.server.close();
  const closing = hosted.close();
  await assert.rejects(start(path), /host|writer|lock|use/i);
  socket.destroy();
  await closing;
  const next = await start(path);
  t.after(() => next.close());
  assert.equal((await fetch(origin(next) + '/healthz')).status, 200);
});
