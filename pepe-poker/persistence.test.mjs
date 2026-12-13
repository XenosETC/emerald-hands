import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import { createPokerHandler } from './rooms.mjs';
import { createRoomStore } from './room-store.mjs';
import { createArcadeServer } from '../scripts/dev-server.mjs';

const base = '/api/pepe-poker';
function directory(t, parent = tmpdir()) {
  const path = mkdtempSync(join(parent, 'poker-persistence-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}
function client(handler) {
  return async (path = '', payload, token) => {
    const request = Readable.from(payload === undefined ? [] : [JSON.stringify(payload)]);
    request.method = payload === undefined ? 'GET' : 'POST';
    request.headers = token ? { authorization: `Bearer ${token}` } : {};
    let status, data;
    await handler(request, {
      writeHead(code, headers) {
        status = code;
        assert.equal(headers['cache-control'], 'no-store');
      },
      end(body) { data = JSON.parse(body); }
    }, base + path);
    return { status, ...data };
  };
}
async function activeTable(request) {
  const host = await request('', { name: 'Persistent Pepe' });
  assert.equal(host.status, 201);
  const path = '/' + host.state.id;
  const guest = await request(path + '/join', { name: 'Reconnect Pepe' });
  assert.equal(guest.status, 200);
  const deal = await request(path + '/deal', {}, host.token);
  assert.equal(deal.status, 200);
  return { path, tokens: [host.token, guest.token], state: deal.state };
}

test('a fresh durable handler restores the accepted hand, deck and original private seats', async t => {
  const path = directory(t);
  const store = createRoomStore({ directory: path });
  const first = client(createPokerHandler({ store }));
  const table = await activeTable(first);
  const before = store.readAll()[0].room;
  const restarted = client(createPokerHandler({ store: createRoomStore({ directory: path }) }));
  for (const [index, token] of table.tokens.entries()) {
    const response = await restarted(table.path, undefined, token);
    assert.equal(response.status, 200);
    assert.equal(response.state.index, index);
    assert.equal(response.state.persistence.durable, true);
    assert.ok(response.state.persistence.restoredAt);
    assert.equal(response.state.hand, table.state.hand);
    assert.equal(response.state.revision, table.state.revision + 1);
    assert.deepEqual(response.state.players[index].cards, before.players[index].cards);
    assert.deepEqual(response.state.players[1 - index].cards, [null, null]);
  }
  const after = store.readAll()[0].room;
  assert.deepEqual(after.deck, before.deck);
  assert.deepEqual(after.board, before.board);
  assert.deepEqual(after.players, before.players);
  assert.equal(after.turn, before.turn);
  const spectator = await restarted(table.path);
  assert.equal(spectator.state.index, -1);
  assert.ok(spectator.state.players.every(player => player.cards.every(card => card === null)));
  assert.equal((await restarted(table.path, undefined, 'invalid-seat')).status, 403);
  const serialized = readdirSync(path).map(file => readFileSync(join(path, file), 'utf8')).join('');
  for (const token of table.tokens) assert.equal(serialized.includes(token), false);
  assert.ok(after.players.every(player => /^[a-f0-9]{64}$/.test(player.tokenHash)));
  const actor = await restarted(table.path, undefined, table.tokens[after.turn]);
  const action = await restarted(table.path + '/act', { revision: actor.state.revision, action: 'call' }, table.tokens[after.turn]);
  assert.equal(action.status, 200);
  assert.equal(action.state.revision, actor.state.revision + 1);
});

test('a rejected durable action returns 503, rolls back and can be retried once safely', async t => {
  const durable = createRoomStore({ directory: directory(t) });
  let fail = false;
  const store = { ...durable, save(room) { if (fail) { fail = false; throw new Error('Injected disk failure'); } durable.save(room); } };
  const request = client(createPokerHandler({ store }));
  const table = await activeTable(request);
  const before = durable.readAll()[0].room;
  const payload = { revision: table.state.revision, action: 'call' };
  const token = table.tokens[before.turn];
  fail = true;
  const rejected = await request(table.path + '/act', payload, token);
  assert.equal(rejected.status, 503);
  assert.match(rejected.error, /last accepted state/);
  assert.deepEqual(durable.readAll()[0].room, before);
  const unchanged = await request(table.path, undefined, token);
  assert.equal(unchanged.state.revision, before.revision);
  assert.equal(unchanged.state.turn, before.turn);
  assert.deepEqual(unchanged.state.players, table.state.players);
  const accepted = await request(table.path + '/act', payload, token);
  assert.equal(accepted.status, 200);
  assert.equal(accepted.state.revision, before.revision + 1);
  assert.equal(durable.readAll()[0].room.revision, accepted.state.revision);
  assert.equal((await request(table.path + '/act', payload, token)).status, 400);
  assert.equal(durable.readAll()[0].room.revision, accepted.state.revision);
});

test('the HTTP host denies snapshots even when its configured private directory is under the public root', async t => {
  const root = resolve(import.meta.dirname, '..');
  const path = directory(t, root);
  const server = createArcadeServer({ pokerDataDirectory: path });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });
  const origin = `http://127.0.0.1:${server.address().port}`;
  const create = await fetch(origin + base, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Private Pepe' }) });
  assert.equal(create.status, 201);
  const { token, state } = await create.json();
  const file = readdirSync(path).find(name => name.endsWith('.json'));
  assert.ok(file);
  const publicPath = '/' + relative(root, join(path, file)).replaceAll('\\', '/');
  for (const requestPath of [publicPath, publicPath.replace(/\.json$/, '%2Ejson'), '/.git/config']) {
    const response = await fetch(origin + requestPath);
    assert.equal(response.status, 404);
    const text = await response.text();
    assert.equal(text.includes('tokenHash'), false);
    assert.equal(text.includes(token), false);
  }
  const reconnect = await fetch(origin + base + '/' + state.id, { headers: { authorization: `Bearer ${token}` } });
  assert.equal(reconnect.status, 200);
  assert.equal((await reconnect.json()).state.index, 0);
  const malformed = await fetch(origin + '/bad%ZZpath');
  assert.equal(malformed.status, 400);
  const index = await fetch(origin + '/');
  assert.equal(index.status, 200);
  assert.match(index.headers.get('content-type'), /text\/html/);
  assert.match(await index.text(), /<!doctype html/i);
});

test('three seats finish a restored hand through showdown without duplicated awards across another restart', async t => {
  const path = directory(t);
  const store = createRoomStore({ directory: path });
  let request = client(createPokerHandler({ store }));
  const host = await request('', { name: 'Host Pepe' });
  assert.equal(host.status, 201);
  const roomPath = '/' + host.state.id;
  const tokens = [host.token];
  for (const name of ['Turn Pepe', 'River Pepe']) {
    const joined = await request(roomPath + '/join', { name });
    assert.equal(joined.status, 200);
    tokens.push(joined.token);
  }
  let { state } = await request(roomPath + '/deal', {}, host.token);
  assert.equal(state.hand, 1);
  const chips = store.readAll()[0].room.players.reduce((sum, player) => sum + player.chipsBought, 0);
  const step = async () => {
    const response = await request(roomPath + '/act', { revision: state.revision, action: 'call' }, tokens[state.turn]);
    assert.equal(response.status, 200, response.error);
    state = response.state;
    const room = store.readAll()[0].room;
    assert.equal(room.players.reduce((sum, player) => sum + player.stack + player.total, 0), chips);
  };
  // Preserve an accepted betting action, rather than restarting only before play.
  await step();
  request = client(createPokerHandler({ store: createRoomStore({ directory: path }) }));
  state = (await request(roomPath, undefined, tokens[state.turn])).state;
  let actions = 0;
  while (state.turn !== -1 && actions++ < 20) await step();
  assert.ok(actions < 20, 'restored betting must reach a terminal hand');
  assert.equal(state.street, 'Showdown');
  assert.equal(state.board.length, 5);
  assert.equal(state.recentHands.length, 1);
  const settled = store.readAll()[0].room;
  assert.equal(settled.players.reduce((sum, player) => sum + player.stack, 0), chips);
  assert.ok(settled.players.every(player => player.total === 0 && player.handsPlayed === 1));
  request = client(createPokerHandler({ store: createRoomStore({ directory: path }) }));
  for (const token of tokens) assert.equal((await request(roomPath, undefined, token)).status, 200);
  const restored = store.readAll()[0].room;
  assert.deepEqual(restored.players, settled.players);
  assert.deepEqual(restored.history, settled.history);
  assert.deepEqual(restored.recentHands, settled.recentHands);
  assert.deepEqual(restored.payouts, settled.payouts);
  const next = await request(roomPath + '/deal', {}, host.token);
  assert.equal(next.status, 200);
  assert.equal(next.state.hand, 2);
  assert.equal(next.state.recentHands.length, 1);
  const nextRoom = store.readAll()[0].room;
  assert.equal(nextRoom.players.reduce((sum, player) => sum + player.stack + player.total, 0), chips);
  assert.deepEqual(nextRoom.players.map(player => player.handsPlayed), [1, 1, 1]);
});

test('unchanged polls avoid disk writes and expired tables are removed durably', async t => {
  const storagePath = directory(t);
  const durable = createRoomStore({ directory: storagePath });
  const now = Date.now();
  let clock = now, saves = 0, removals = 0;
  t.mock.method(Date, 'now', () => clock);
  const store = {
    ...durable,
    save(room) { saves++; durable.save(room); },
    remove(id) { removals++; durable.remove(id); }
  };
  const request = client(createPokerHandler({ store }));
  const host = await request('', { name: 'Quiet Pepe' });
  assert.equal(host.status, 201);
  assert.equal(saves, 1);
  const path = '/' + host.state.id;
  for (let poll = 0; poll < 3; poll++) {
    clock += 1000;
    assert.equal((await request(path)).status, 200);
    assert.equal((await request(path, undefined, host.token)).status, 200);
  }
  assert.equal(saves, 1);
  clock = now + 16_000;
  assert.equal((await request(path, undefined, host.token)).status, 200);
  assert.equal(saves, 2);
  clock += 12 * 60 * 60 * 1000 + 1;
  assert.equal((await request(path)).status, 404);
  assert.equal(removals, 1);
  assert.deepEqual(durable.readAll(), []);
  const restarted = client(createPokerHandler({ store: createRoomStore({ directory: storagePath }) }));
  assert.equal((await restarted(path, undefined, host.token)).status, 404);
});
