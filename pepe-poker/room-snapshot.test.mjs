import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { act, startHand } from './holdem.mjs';
import { DEFAULT_TABLE } from './table-settings.mjs';
import { DEFAULT_AVATAR_ID } from './avatar-catalog.mjs';
import { restoreRoom, validateRoom } from './room-snapshot.mjs';

function table(stacks = [2000, 2000], practice = false) {
  return {
    id: 'snapshot-fixture', practice, settings: { ...DEFAULT_TABLE },
    players: stacks.map((stack, index) => ({
      name: `Seat ${index}`, avatarId: DEFAULT_AVATAR_ID, bot: practice && index === 1,
      tokenHash: practice && index === 1 ? null : createHash('sha256').update(`secret-${index}`).digest('hex'),
      stack, chipsBought: stack, cards: [], folded: true, bet: 0, total: 0,
    })),
    board: [], history: [], turn: -1, button: -1, revision: 0,
    hand: 0, street: 'Waiting for players', result: '', chat: [], touched: 1000,
  };
}

function checkThrough(room) {
  let actions = 0;
  while (room.turn !== -1 && actions++ < 200) act(room, room.turn, 'call');
  assert.equal(room.turn, -1);
}

test('snapshots accept genuine waiting, eight-seat, mid-hand join, sit-out and settled engine states', () => {
  const room = table(Array(8).fill(2000));
  assert.equal(validateRoom(room), room);
  room.players[7].sittingOut = true;
  startHand(room);
  assert.doesNotThrow(() => validateRoom(room));
  // A seat may opt out while already dealt in, without folding that hand.
  room.players[2].sittingOut = true;
  act(room, room.turn, 'raise', 60);
  assert.doesNotThrow(() => validateRoom(room));
  checkThrough(room);
  assert.doesNotThrow(() => validateRoom(room));
  assert.equal(room.recentHands.length, 1);
  assert.equal(room.players.reduce((sum, player) => sum + player.stack, 0), 16000);

  const joined = table(); startHand(joined);
  joined.players.push(table([2000, 2000, 2000]).players[2]);
  assert.doesNotThrow(() => validateRoom(joined));
  checkThrough(joined);
  assert.doesNotThrow(() => validateRoom(joined));
});

test('short all-ins, side pots, uncalled chips, fold wins and rebuys retain conservation', () => {
  for (const stacks of [[5, 20, 60], [1, 1], [2000, 2000, 2000]]) {
    const room = table(stacks); startHand(room);
    if (room.turn >= 0 && stacks.length === 3 && stacks[0] === 2000) {
      while (room.turn !== -1) act(room, room.turn, 'fold');
    } else checkThrough(room);
    assert.doesNotThrow(() => validateRoom(room));
    const player = room.players.find(player => player.stack === 0);
    if (player) {
      player.stack = room.settings.startingStack;
      player.chipsBought += room.settings.startingStack;
      assert.doesNotThrow(() => validateRoom(room));
    }
  }
});

test('restart preserves exact private hand state and pauses outage time without awarding chips', () => {
  const room = table(); startHand(room);
  room.revision = 7; room.turnSeconds = 65; room.deadline = 50_000;
  room.players[room.turn].usedTimeBank = true;
  const before = structuredClone(room);
  const restored = restoreRoom(room, { savedAt: 30_000, now: 600_000 });
  assert.deepEqual(room, before, 'validation/restore cannot mutate the accepted snapshot');
  assert.equal(restored.deadline, 620_000);
  assert.equal(restored.revision, 8); assert.equal(restored.restoredAt, 600_000);
  assert.deepEqual(restored.players, before.players);
  assert.deepEqual(restored.deck, before.deck); assert.deepEqual(restored.board, before.board);
  assert.deepEqual(restored.history, before.history);
  assert.equal(restored.touched, before.touched, 'restart does not invent player activity');
  const { deadline, revision, restoredAt, ...unchanged } = restored;
  const { deadline: oldDeadline, revision: oldRevision, restoredAt: oldRestoredAt, ...original } = before;
  assert.deepEqual(unchanged, original);
  // The same private cards can continue through the existing engine normally.
  checkThrough(restored); assert.doesNotThrow(() => validateRoom(restored));
});

test('restart clamps expired/future human clocks and bounded bot readiness without acting', () => {
  const human = table(); startHand(human);
  human.deadline = 1000;
  assert.equal(restoreRoom(human, { savedAt: 2000, now: 5000 }).deadline, 5000);
  human.deadline = 999_999;
  assert.equal(restoreRoom(human, { savedAt: 2000, now: 5000 }).deadline, 5000 + human.turnSeconds * 1000);
  const bot = table([2000, 2000], true); startHand(bot);
  if (!bot.players[bot.turn].bot) act(bot, bot.turn, 'call');
  assert.equal(bot.players[bot.turn].bot, true);
  bot.deadline = 60_000; bot.botReadyAt = 32_000;
  const restored = restoreRoom(bot, { savedAt: 30_000, now: 600_000 });
  assert.equal(restored.botReadyAt, 600_900);
  assert.equal(restored.turn, bot.turn); assert.deepEqual(restored.players, bot.players);
  bot.botReadyAt = 29_000;
  assert.equal(restoreRoom(bot, { savedAt: 30_000, now: 600_000 }).botReadyAt, 600_000);
});

test('completed-hand and waiting-room restores keep results/history without restarting clocks', () => {
  for (const active of [false, true]) {
    const room = table();
    if (active) { startHand(room); checkThrough(room); }
    const before = structuredClone(room);
    const restored = restoreRoom(room, { savedAt: 30_000, now: 600_000 });
    assert.deepEqual(restored.recentHands, before.recentHands);
    assert.deepEqual(restored.payouts, before.payouts);
    assert.deepEqual(restored.players, before.players);
    assert.equal(restored.turn, -1); assert.equal(restored.deadline, before.deadline);
  }
});

test('corrupt chips, cards, seats, credentials and non-JSON data reject without repairing originals', () => {
  const base = table(); startHand(base);
  const mutations = [
    room => room.players[0].stack++,
    room => { room.players[0].stack = -1; },
    room => { room.players[0].total = 1.5; },
    room => { room.players[0].bet = room.players[0].total + 1; },
    room => { room.players[0].token = 'raw-bearer-token'; },
    room => { room.players[0].tokenHash = 'not-a-hash'; },
    room => { room.players[1].tokenHash = room.players[0].tokenHash; },
    room => { room.creationKeyHash = room.players[1].tokenHash; },
    room => { room.creationKeyHash = 'plaintext'; },
    room => { room.turn = 8; },
    room => { room.turn = -1; },
    room => { room.players[room.turn].folded = true; },
    room => { room.deadline = Infinity; },
    room => { room.settings.bigBlind = 0; },
    room => { room.players[1].cards[0] = room.players[0].cards[0]; },
    room => { room.deck[0] = 'ZZ'; },
    room => { room.deck.pop(); },
    room => { room.board = ['As']; },
    room => { room.extra = new Map(); },
    room => { room.extra = () => {}; },
  ];
  for (const mutate of mutations) {
    const room = structuredClone(base); mutate(room);
    const text = JSON.stringify(room);
    assert.throws(() => validateRoom(room), /Invalid saved poker room/);
    assert.equal(JSON.stringify(room), text, 'rejection cannot normalize or repair data');
  }
  assert.throws(() => restoreRoom(base, { savedAt: NaN }), /snapshot time/);
  assert.throws(() => restoreRoom(base, { savedAt: 0, now: -1 }), /restart time/);
  const unsafe = JSON.parse('{"__proto__":{"poison":true}}');
  assert.throws(() => validateRoom({ ...base, unsafe }), /unsafe property/);
});
