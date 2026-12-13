import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { createRoomStore, createMemoryRoomStore } from './room-store.mjs';

function room(id = 'Room_A-1') {
  return {
    id, revision: 12, turn: 1, deadline: 1_800_000_012_000, turnSeconds: 45,
    deck: ['Ad', '8c', '4s', 'Jd'], board: ['2c', '3c', '7h'], history: ['Hand #3'],
    players: [
      { name: 'Pepe', tokenHash: 'a'.repeat(64), stack: 1250, total: 750, bet: 250, cards: ['As', 'Ah'], folded: false },
      { name: 'Kek', tokenHash: 'b'.repeat(64), stack: 1700, total: 300, bet: 0, cards: ['Ks', 'Kh'], folded: false },
    ],
    recentHands: [{ number: 2, actions: ['Pepe calls'], players: [{ name: 'Pepe', cards: [], amount: 100 }] }],
  };
}

function fixture(t) {
  const directory = fs.mkdtempSync(join(tmpdir(), 'pepe-poker-store-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  return { directory, store: createRoomStore({ directory }) };
}

test('durable store restores exact private hand state through a fresh store instance', t => {
  const { directory, store } = fixture(t), value = room();
  store.save(value);
  const files = fs.readdirSync(directory);
  assert.equal(files.length, 1);
  const raw = fs.readFileSync(join(directory, files[0]), 'utf8');
  const envelope = JSON.parse(raw);
  assert.equal(envelope.version, 1);
  assert.equal(envelope.checksum, createHash('sha256').update(envelope.payload).digest('hex'));
  const restored = createRoomStore({ directory }).readAll();
  assert.equal(restored.length, 1);
  assert.deepEqual(restored[0].room, value);
  assert.ok(Number.isSafeInteger(restored[0].savedAt));
  value.players[0].stack = 0;
  restored[0].room.deck.length = 0;
  assert.equal(store.readAll()[0].room.players[0].stack, 1250);
  assert.equal(store.readAll()[0].room.deck.length, 4);
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(join(directory, files[0])).mode & 0o777, 0o600);
  }
});

test('case-distinct IDs have distinct filenames, including on Windows', t => {
  const { store, directory } = fixture(t);
  store.save(room('Room_A')); store.save(room('room_a')); store.save(room('CON'));
  assert.equal(new Set(fs.readdirSync(directory).map(name => name.toLowerCase())).size, 3);
  assert.deepEqual(new Set(store.readAll().map(record => record.room.id)), new Set(['Room_A', 'room_a', 'CON']));
  store.remove('Room_A'); store.remove('Room_A');
  assert.deepEqual(new Set(store.readAll().map(record => record.room.id)), new Set(['room_a', 'CON']));
});

test('rename failure keeps the previously accepted snapshot and removes its temporary file', t => {
  const { store, directory } = fixture(t);
  store.save(room());
  const accepted = fs.readFileSync(join(directory, fs.readdirSync(directory)[0]), 'utf8');
  t.mock.method(fs, 'renameSync', () => { throw Object.assign(new Error('simulated rename failure'), { code: 'EIO' }); });
  const updated = room(); updated.revision++;
  assert.throws(() => store.save(updated), /rename failure/);
  t.mock.restoreAll();
  assert.equal(fs.readdirSync(directory).length, 1);
  assert.equal(fs.readFileSync(join(directory, fs.readdirSync(directory)[0]), 'utf8'), accepted);
  assert.equal(store.readAll()[0].room.revision, 12);
});

test('failed data flush never replaces an acknowledged snapshot', t => {
  const { store, directory } = fixture(t);
  store.save(room());
  t.mock.method(fs, 'fsyncSync', () => { throw new Error('simulated data flush failure'); });
  const changed = room(); changed.players[0].stack = 0;
  assert.throws(() => store.save(changed), /flush failure/);
  t.mock.restoreAll();
  assert.equal(fs.readdirSync(directory).length, 1);
  assert.equal(store.readAll()[0].room.players[0].stack, 1250);
});

test('corrupt, oversized, unsupported and ID-mismatched snapshots fail without deleting originals', t => {
  const { store, directory } = fixture(t);
  store.save(room());
  const path = join(directory, fs.readdirSync(directory)[0]);
  const good = JSON.parse(fs.readFileSync(path, 'utf8'));
  const mismatch = JSON.parse(good.payload); mismatch.room.id = 'Other';
  const payload = JSON.stringify(mismatch);
  for (const raw of ['{broken', JSON.stringify({ ...good, version: 9 }), JSON.stringify({ ...good, payload: good.payload + ' ' }),
    JSON.stringify({ ...good, payload, checksum: createHash('sha256').update(payload).digest('hex') }), 'x'.repeat(1024 * 1024 + 1)]) {
    fs.writeFileSync(path, raw);
    assert.throws(() => store.readAll());
    assert.equal(fs.readFileSync(path, 'utf8'), raw);
  }
});

test('unsafe IDs, raw seat tokens, lossy JSON and oversized writes cannot replace accepted data', t => {
  const { store, directory } = fixture(t); store.save(room());
  for (const id of ['', '../outside', '/tmp/room', 'a/b', 'a\\b', 'a:room', 'x'.repeat(65)]) {
    assert.throws(() => store.save(room(id)), /Invalid room storage ID/);
    assert.throws(() => store.remove(id), /Invalid room storage ID/);
  }
  const rawToken = room(); rawToken.players[0].token = 'never write this bearer token';
  assert.throws(() => store.save(rawToken), /Raw seat credentials/);
  for (const bad of [undefined, NaN, Infinity, new Date()]) {
    const value = room(); value.bad = bad; assert.throws(() => store.save(value), /JSON/);
  }
  const cycle = room(); cycle.self = cycle; assert.throws(() => store.save(cycle), /acyclic/);
  const big = room(); big.history = ['x'.repeat(1024 * 1024)]; assert.throws(() => store.save(big), /storage limit/);
  assert.equal(fs.readdirSync(directory).length, 1);
  assert.deepEqual(store.readAll()[0].room, room());
});

test('abandoned temporary files do not replace accepted snapshots', t => {
  const { store, directory } = fixture(t); store.save(room());
  fs.writeFileSync(join(directory, '.crashed-before-rename.tmp'), '{partial');
  assert.deepEqual(store.readAll()[0].room, room());
  assert.equal(fs.readFileSync(join(directory, '.crashed-before-rename.tmp'), 'utf8'), '{partial');
});

test('memory store has the same detached snapshot contract without filesystem effects', () => {
  const store = createMemoryRoomStore(), value = room();
  assert.equal(store.kind, 'memory'); store.save(value); value.revision = 99;
  const first = store.readAll(); assert.equal(first[0].room.revision, 12);
  first[0].room.players.length = 0; assert.equal(store.readAll()[0].room.players.length, 2);
  store.remove(value.id); assert.deepEqual(store.readAll(), []);
});
