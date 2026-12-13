import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import { createPokerHandler } from './rooms.mjs';
import { createMemoryRoomStore, createRoomStore } from './room-store.mjs';

const key = () => randomBytes(32).toString('base64url');
function client(handler) {
  return async (path = '', payload, token) => {
    const request = Readable.from(payload === undefined ? [] : [JSON.stringify(payload)]);
    request.method = payload === undefined ? 'GET' : 'POST';
    request.headers = token ? { authorization: 'Bearer ' + token } : {};
    let status, result;
    await handler(request, {
      writeHead(code, headers) { status = code; assert.equal(headers['cache-control'], 'no-store'); },
      end(body) { result = JSON.parse(body); }
    }, '/api/pepe-poker' + path);
    return { status, ...result };
  };
}
function durable(t) {
  const directory = mkdtempSync(join(tmpdir(), 'pepe-seat-receipts-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const store = createRoomStore({ directory });
  return { directory, store, request: client(createPokerHandler({ store })) };
}

test('lost create and join responses recover the original seats after a durable restart', async t => {
  const { directory, store, request } = durable(t);
  const create = { name: 'Receipt host', seatKey: key(), preset: 'deep', avatarId: 'royal' };
  const host = await request('', create);
  assert.equal(host.status, 201);
  assert.equal(host.token, create.seatKey);
  const path = '/' + host.state.id;
  const joinRequest = { name: 'Receipt guest', avatarId: 'ninja', seatKey: key() };
  const guest = await request(path + '/join', joinRequest);
  assert.equal(guest.status, 200);
  assert.equal(guest.token, joinRequest.seatKey);
  assert.equal((await request(path + '/deal', {}, host.token)).status, 200);
  const before = store.readAll()[0].room;
  const restarted = client(createPokerHandler({ store: createRoomStore({ directory }) }));
  const recoveredHost = await restarted('', create);
  const recoveredGuest = await restarted(path + '/join', joinRequest);
  for (const [response, index, token] of [[recoveredHost, 0, create.seatKey], [recoveredGuest, 1, joinRequest.seatKey]]) {
    assert.equal(response.status, 200);
    assert.equal(response.recovered, true);
    assert.equal(response.token, token);
    assert.equal(response.state.id, host.state.id);
    assert.equal(response.state.index, index);
    assert.equal(response.state.revision, before.revision + 1);
    assert.deepEqual(response.state.players[index].cards, before.players[index].cards);
    assert.deepEqual(response.state.players[1 - index].cards, [null, null]);
    assert.equal(response.state.players.length, 2);
    assert.equal(JSON.stringify(response.state).includes('tokenHash'), false);
    assert.equal(JSON.stringify(response.state).includes('creationKeyHash'), false);
    assert.equal(JSON.stringify(response.state).includes(token), false);
  }
  assert.equal(store.readAll().length, 1);
  const saved = readdirSync(directory).map(file => readFileSync(join(directory, file), 'utf8')).join('');
  assert.equal(saved.includes(create.seatKey), false);
  assert.equal(saved.includes(joinRequest.seatKey), false);
  assert.equal(before.creationKeyHash, before.players[0].tokenHash);
});

test('concurrent duplicate create and join requests accept only one room and one guest', async () => {
  const store = createMemoryRoomStore(), request = client(createPokerHandler({ store }));
  const create = { name: 'Concurrent host', seatKey: key() };
  const hosts = await Promise.all([request('', create), request('', create)]);
  assert.deepEqual(hosts.map(response => response.status).sort(), [200, 201]);
  assert.equal(hosts[0].state.id, hosts[1].state.id);
  const path = '/' + hosts[0].state.id + '/join';
  const joinRequest = { name: 'Concurrent guest', seatKey: key() };
  const guests = await Promise.all([request(path, joinRequest), request(path, joinRequest)]);
  assert.ok(guests.every(response => response.status === 200 && response.state.index === 1));
  assert.equal(store.readAll().length, 1);
  assert.equal(store.readAll()[0].room.players.length, 2);
});

test('an accepted creation receipt recovers even when the live room limit is reached', async () => {
  const store = createMemoryRoomStore(), request = client(createPokerHandler({ store }));
  const create = { name: 'Capacity host', seatKey: key() };
  const host = await request('', create);
  for (let room = 1; room < 500; room++) assert.equal((await request('', { name: 'Host ' + room })).status, 201);
  assert.equal((await request('', { name: 'Beyond capacity' })).status, 400);
  const recovered = await request('', create);
  assert.equal(recovered.status, 200);
  assert.equal(recovered.recovered, true);
  assert.equal(recovered.state.id, host.state.id);
  assert.equal(store.readAll().length, 500);
});

test('a full table recovers its keyed guest without a new seat, clock action or revision', async t => {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const store = createMemoryRoomStore(), request = client(createPokerHandler({ store }));
  const host = await request('', { name: 'Full table host' });
  const path = '/' + host.state.id;
  const guestRequest = { name: 'Full table guest', seatKey: key() };
  await request(path + '/join', guestRequest);
  for (let seat = 2; seat < 8; seat++) assert.equal((await request(path + '/join', { name: 'Player ' + seat })).status, 200);
  const dealt = await request(path + '/deal', {}, host.token);
  const before = store.readAll()[0];
  now = dealt.state.deadline + 1;
  const recovered = await request(path + '/join', guestRequest);
  assert.equal(recovered.status, 200);
  assert.equal(recovered.recovered, true);
  assert.equal(recovered.state.index, 1);
  assert.equal(recovered.state.players.length, 8);
  assert.equal(recovered.state.revision, dealt.state.revision);
  assert.deepEqual(store.readAll()[0], before);
  assert.equal((await request(path + '/join', { name: 'New player', seatKey: key() })).status, 400);
});

test('receipt conflicts are explicit and do not change the accepted room', async () => {
  const store = createMemoryRoomStore(), request = client(createPokerHandler({ store }));
  const create = { name: 'Bound host', seatKey: key() };
  const host = await request('', create);
  for (const change of [{ name: 'Another host' }, { avatarId: 'ninja' }, { preset: 'quick' }, { practice: true }, { preset: null }, { avatarId: null }]) {
    assert.equal((await request('', { ...create, ...change })).status, 409);
  }
  const path = '/' + host.state.id;
  const joinRequest = { name: 'Bound guest', avatarId: 'bandit', seatKey: key() };
  await request(path + '/join', joinRequest);
  const before = store.readAll();
  for (const change of [{ name: 'Other guest' }, { avatarId: 'ninja' }]) {
    assert.equal((await request(path + '/join', { ...joinRequest, ...change })).status, 409);
  }
  assert.equal((await request(path + '/join', { seatKey: joinRequest.seatKey })).state.index, 1);
  assert.deepEqual(store.readAll(), before);
});

test('malformed recovery keys fail closed while legacy requests retain server-issued tokens', async () => {
  const store = createMemoryRoomStore(), request = client(createPokerHandler({ store }));
  for (const seatKey of ['', 'short', 'A'.repeat(42), 'A'.repeat(44), 'A'.repeat(42) + 'B', null, 7, []]) {
    assert.equal((await request('', { name: 'Invalid key', seatKey })).status, 400);
  }
  assert.equal(store.readAll().length, 0);
  const host = await request('', { name: 'Legacy host' });
  assert.equal(host.status, 201);
  assert.equal(host.token.length, 24);
  const guest = await request('/' + host.state.id + '/join', { name: 'Legacy guest' });
  assert.equal(guest.status, 200);
  assert.equal(guest.token.length, 24);
  assert.equal(store.readAll()[0].room.creationKeyHash, undefined);
  assert.equal((await request('/' + host.state.id + '/join', { name: 'Bad guest', seatKey: 'bad' })).status, 400);
});

test('failed durable create and join commits can retry their original recovery keys safely', async t => {
  const { store } = durable(t);
  let fail = true;
  const wrapped = { ...store, save(room) { if (fail) throw new Error('Injected save failure'); store.save(room); } };
  const request = client(createPokerHandler({ store: wrapped }));
  const create = { name: 'Retry host', seatKey: key() };
  assert.equal((await request('', create)).status, 503);
  assert.deepEqual(store.readAll(), []);
  fail = false;
  const host = await request('', create);
  assert.equal(host.status, 201);
  assert.equal((await request('', create)).recovered, true);
  const path = '/' + host.state.id;
  const before = store.readAll();
  const joinRequest = { name: 'Retry guest', seatKey: key() };
  fail = true;
  assert.equal((await request(path + '/join', joinRequest)).status, 503);
  assert.deepEqual(store.readAll(), before);
  fail = false;
  assert.equal((await request(path + '/join', joinRequest)).status, 200);
  assert.equal((await request(path + '/join', joinRequest)).recovered, true);
  assert.equal(store.readAll().length, 1);
  assert.equal(store.readAll()[0].room.players.length, 2);
});
