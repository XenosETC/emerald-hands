import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Readable } from 'node:stream';
import test from 'node:test';
import { createTournamentHandler } from './tournaments-api.mjs';
import { createRoomStore } from './room-store.mjs';
import { createMemoryRoomStore } from './room-store.mjs';

const key = () => randomBytes(32).toString('base64url');
function client(handler) {
  return async (path = '', payload, token, accessKey) => {
    const request = Readable.from(payload === undefined ? [] : [JSON.stringify(payload)]);
    request.method = payload === undefined ? 'GET' : 'POST';
    request.headers = { ...(token ? { authorization: 'Bearer ' + token } : {}), ...(accessKey ? { 'x-pepe-director-key': accessKey } : {}) };
    let status, result;
    await handler(request, { writeHead(code, headers) { status = code; assert.equal(headers['cache-control'], 'no-store'); }, end(data) { result = JSON.parse(data); } }, '/api/pepe-poker-tournaments' + path);
    return { status, ...result };
  };
}
function directory(t) {
  const path = mkdtempSync(join(tmpdir(), 'pepe-tournament-'));
  t.after(() => rmSync(path, { recursive: true, force: true }));
  return path;
}

test('durable director and entrant receipts recover a two-table plan across restarts without secret disclosure', async t => {
  const path = directory(t), store = createRoomStore({ directory: path });
  let request = client(createTournamentHandler({ store }));
  const seatKey = key(), input = { name: 'Private tournament', seatKey };
  const created = await request('', input);
  assert.equal(created.status, 201);
  const eventPath = '/' + created.state.id;
  const tokens = [seatKey];
  // Director registration is explicit and retains both roles.
  const director = await request(eventPath + '/join', { name: 'Director player', seatKey });
  assert.equal(director.state.host, true); assert.equal(director.state.index, 0);
  for (let i = 1; i < 16; i++) {
    tokens.push(key());
    const joined = await request(eventPath + '/join', { name: 'Player ' + i, seatKey: tokens[i] });
    assert.equal(joined.status, 200);
    assert.equal(joined.state.index, i);
  }
  const accepted = await request(eventPath, undefined, seatKey);
  assert.equal((await request(eventPath + '/seat', { revision: accepted.state.revision }, tokens[1])).status, 403);
  assert.equal((await request(eventPath + '/seat', { revision: 0 }, seatKey)).status, 409);
  const seated = await request(eventPath + '/seat', { revision: accepted.state.revision }, seatKey);
  assert.equal(seated.status, 200);
  assert.deepEqual(seated.state.plan.map(table => table.entrants.length), [8, 8]);
  request = client(createTournamentHandler({ store: createRoomStore({ directory: path }) }));
  const recovered = await request('', input);
  assert.equal(recovered.recovered, true);
  assert.deepEqual(recovered.state, seated.state);
  const guest = await request(eventPath + '/join', { name: 'Player 15', seatKey: tokens[15] });
  assert.equal(guest.recovered, true); assert.equal(guest.state.index, 15);
  assert.deepEqual(guest.state.plan, seated.state.plan);
  assert.equal((await request(eventPath + '/join', { name: 'Late player', seatKey: key() })).status, 400);
  const spectator = await request(eventPath);
  assert.equal(spectator.state.host, false); assert.equal(spectator.state.index, -1);
  assert.equal((await request(eventPath, undefined, key())).status, 403);
  for (const token of tokens) assert.equal(JSON.stringify(spectator).includes(token), false);
  assert.equal(JSON.stringify(spectator).includes('Hash'), false);
  const disk = readdirSync(path).map(file => readFileSync(join(path, file), 'utf8')).join('');
  for (const token of tokens) assert.equal(disk.includes(token), false);
  assert.equal((await request('', { ...input, name: 'Changed event' })).status, 409);
  assert.equal((await request('', { name: 'Weak key', seatKey: 'short' })).status, 400);
});

test('the event cap bounds new storage without blocking recovery of accepted director receipts', async () => {
  const store = createMemoryRoomStore(), request = client(createTournamentHandler({ store }));
  const original = { name: 'Recover at capacity', seatKey: key() };
  const created = await request('', original);
  for (let index = 1; index < 100; index++) assert.equal((await request('', { name: 'Event ' + index, seatKey: key() })).status, 201);
  assert.equal(store.readAll().length, 100);
  assert.equal((await request('', { name: 'Beyond capacity', seatKey: key() })).status, 503);
  const recovered = await request('', original);
  assert.equal(recovered.recovered, true);
  assert.equal(recovered.state.id, created.state.id);
  assert.equal(store.readAll().length, 100);
});

test('private-host creation access protects new events while accepted receipts remain recoverable without it', async t => {
  const path = directory(t), accessKey = key();
  let request = client(createTournamentHandler({ store: createRoomStore({ directory: path }), creationKey: accessKey }));
  const input = { name: 'Private organizer event', seatKey: key() };
  assert.equal((await request('', input)).status, 403);
  assert.equal((await request('', input, undefined, 'wrong')).status, 403);
  const created = await request('', input, undefined, accessKey);
  assert.equal(created.status, 201);
  assert.equal(JSON.stringify(created).includes(accessKey), false);
  request = client(createTournamentHandler({ store: createRoomStore({ directory: path }), creationKey: accessKey }));
  const recovered = await request('', input);
  assert.equal(recovered.recovered, true);
  assert.equal(recovered.state.id, created.state.id);
  const joining = await request('/' + created.state.id + '/join', { name: 'Invited player', seatKey: key() });
  assert.equal(joining.status, 200);
  assert.equal(joining.state.host, false);
  const disk = readdirSync(path).map(file => readFileSync(join(path, file), 'utf8')).join('');
  assert.equal(disk.includes(accessKey), false);
});

test('failed registration and seating writes preserve accepted disk and memory and permit explicit retry', async t => {
  const durable = createRoomStore({ directory: directory(t) });
  let fail = false;
  const store = { ...durable, save(event) { if (fail) throw new Error('Simulated disk failure'); durable.save(event); } };
  const request = client(createTournamentHandler({ store }));
  const token = key();
  fail = true;
  assert.equal((await request('', { name: 'Failed create', seatKey: token })).status, 503);
  assert.deepEqual(durable.readAll(), []);
  fail = false;
  const created = await request('', { name: 'Failed create', seatKey: token });
  const path = '/' + created.state.id;
  await request(path + '/join', { name: 'Host player', seatKey: token });
  const beforeJoin = durable.readAll();
  const joining = { name: 'Second player', seatKey: key() };
  fail = true;
  assert.equal((await request(path + '/join', joining)).status, 503);
  assert.deepEqual(durable.readAll(), beforeJoin);
  assert.equal((await request(path)).state.entrantCount, 1);
  fail = false;
  await request(path + '/join', joining);
  const beforeSeat = durable.readAll();
  const revision = (await request(path)).state.revision;
  fail = true;
  assert.equal((await request(path + '/seat', { revision }, token)).status, 503);
  assert.deepEqual(durable.readAll(), beforeSeat);
  assert.equal((await request(path)).state.status, 'registration');
  fail = false;
  assert.equal((await request(path + '/seat', { revision }, token)).state.status, 'seated');
});
