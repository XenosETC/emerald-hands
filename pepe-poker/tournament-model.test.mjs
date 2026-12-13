import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createTournament, registerEntrant, prepareSeating, projectTournament, restoreTournament, validateTournament } from './tournament-model.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const create = () => createTournament({ id: 'event-1', name: 'Private Pepe preview', directorHash: hash('director'), now: 1000 });
const register = (event, index, extra = {}) => registerEntrant(event, { id: `entrant-${index}`, name: `Pepe ${index}`, tokenHash: hash(`seat-${index}`), now: 1000 + index, ...extra });

test('registration receipts recover the original entrant without consuming capacity or changing state', () => {
  const event = create();
  const first = register(event, 1, { name: '  First Pepe  ' });
  assert.equal(first.recovered, false);
  assert.equal(first.entrant.name, 'First Pepe');
  const before = structuredClone(event);
  const recovered = registerEntrant(event, { id: 'a-new-transient-id', name: 'First Pepe', tokenHash: hash('seat-1'), now: 2000 });
  assert.equal(recovered.recovered, true);
  assert.equal(recovered.entrant.id, first.entrant.id);
  assert.deepEqual(event, before);
  recovered.entrant.name = 'Cannot mutate accepted roster';
  assert.equal(event.entrants[0].name, 'First Pepe');
  assert.throws(() => register(event, 1, { name: 'Changed name' }), error => error.status === 409);
  assert.deepEqual(event, before);
});

test('every two-to-sixteen entrant plan is balanced, capacity bounded and deterministic', () => {
  for (let count = 2; count <= 16; count++) {
    const event = create();
    for (let index = 1; index <= count; index++) register(event, index);
    const seated = prepareSeating(event, { now: 3000 });
    assert.equal(event.status, 'seated');
    assert.equal(seated.length, Math.ceil(count / 8));
    const sizes = seated.map(table => table.entrants.length);
    assert.ok(Math.max(...sizes) <= 8);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    assert.equal(new Set(seated.flatMap(table => table.entrants.map(entrant => entrant.id))).size, count);
    const seats = new Set(event.entrants.map(entrant => `${entrant.table}:${entrant.seat}`));
    assert.equal(seats.size, count);
    event.entrants.forEach((entrant, index) => {
      assert.equal(entrant.table, index % seated.length + 1);
      assert.equal(entrant.seat, Math.floor(index / seated.length) + 1);
    });
    const accepted = structuredClone(event);
    assert.deepEqual(prepareSeating(event, { now: 9000 }), seated);
    assert.deepEqual(event, accepted, 'repeated preparation does not reseat or advance revision');
    const restored = restoreTournament(JSON.parse(JSON.stringify(event)));
    assert.deepEqual(restored, accepted);
    assert.deepEqual(projectTournament(restored).plan, seated);
    assert.notEqual(restored, event);
    assert.doesNotThrow(() => validateTournament(restored));
  }
});

test('full or closed registration still recovers accepted receipts but refuses new entrants', () => {
  const event = create();
  for (let index = 1; index <= 16; index++) register(event, index);
  assert.throws(() => register(event, 17), /full/);
  assert.equal(register(event, 9).recovered, true);
  prepareSeating(event, { now: 3000 });
  const accepted = structuredClone(event);
  assert.equal(register(event, 9, { id: 'fresh-retry-id', now: 9000 }).recovered, true);
  assert.deepEqual(event, accepted);
  assert.throws(() => register(event, 17), /closed/);
  assert.deepEqual(event, accepted);
});

test('public, player and director projections expose no private hashes or artificial room links', () => {
  const event = create();
  register(event, 1); register(event, 2);
  const directorEntry = register(event, 3, { tokenHash: event.directorHash });
  assert.equal(directorEntry.recovered, false, 'director may explicitly register using its own credential');
  prepareSeating(event, { now: 4000 });
  for (const options of [{}, { entrantId: 'entrant-2' }, { director: true, entrantId: 'entrant-3' }]) {
    const state = projectTournament(event, options);
    assert.equal(state.host, options.director === true);
    assert.equal(state.index, options.entrantId ? event.entrants.findIndex(entrant => entrant.id === options.entrantId) : -1);
    assert.equal(state.maxPlayers, 16); assert.equal(state.tableSize, 8);
    assert.equal(state.entrantCount, 3);
    const serialized = JSON.stringify(state);
    assert.equal(serialized.includes('Hash'), false);
    assert.equal(serialized.includes(event.directorHash), false);
    for (const entrant of event.entrants) assert.equal(serialized.includes(entrant.tokenHash), false);
    assert.equal(serialized.includes('room'), false);
    state.entrants[0].name = 'Public changes'; state.plan[0].entrants[0].seat = 8;
    assert.equal(event.entrants[0].name, 'Pepe 1');
    assert.equal(event.entrants[0].seat, 1);
  }
});

test('invalid registration and insufficient seating leave accepted state unchanged', () => {
  const event = create();
  const empty = structuredClone(event);
  assert.throws(() => prepareSeating(event), /at least two/);
  assert.deepEqual(event, empty);
  register(event, 1);
  const accepted = structuredClone(event);
  for (const change of [{ name: '' }, { name: 'Pepe\n2' }, { name: 'x'.repeat(21) }, { tokenHash: 'raw-secret' }, { id: '../unsafe' }, { id: 'entrant-1' }, { name: 'pepe 1' }, { now: NaN }]) {
    assert.throws(() => register(event, 2, change));
    assert.deepEqual(event, accepted);
  }
  assert.throws(() => prepareSeating(event), /at least two/);
  assert.deepEqual(event, accepted);
  assert.throws(() => createTournament({ id: 'unsafe/id', name: 'Test', directorHash: hash('host') }));
});

test('corrupt snapshots fail closed without repairing state, resetting registration or leaking secrets', () => {
  const registered = create(); register(registered, 1); register(registered, 2);
  const seated = restoreTournament(registered); prepareSeating(seated, { now: 3000 });
  for (const [base, mutate] of [
    [registered, event => { event.version = 2; }],
    [registered, event => { event.directorHash = 'raw-director-token'; }],
    [registered, event => { event.entrants[0].token = 'raw-seat-token'; }],
    [registered, event => { event.entrants[1].tokenHash = event.entrants[0].tokenHash; }],
    [registered, event => { event.entrants[1].id = event.entrants[0].id; }],
    [registered, event => { event.entrants[1].name = event.entrants[0].name; }],
    [registered, event => { event.entrants[0].table = 1; }],
    [registered, event => { event.revision = Infinity; }],
    [registered, event => { event.extra = new Map(); }],
    [registered, event => { delete event.entrants[0]; }],
    [seated, event => { event.entrants[0].seat = 8; }],
    [seated, event => { event.entrants[0].table = 2; }],
    [seated, event => { event.entrants.pop(); }],
  ]) {
    const event = structuredClone(base); mutate(event);
    const before = JSON.stringify(event);
    assert.throws(() => restoreTournament(event));
    assert.equal(JSON.stringify(event), before);
  }
});
