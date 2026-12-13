import { AVATARS } from './avatar-catalog.mjs';
import { REACTIONS } from './reaction-catalog.mjs';

const cardPattern = /^[2-9TJQKA][shdc]$/;
const idPattern = /^[A-Za-z0-9_-]{1,128}$/;
const avatarIds = new Set(AVATARS.map(avatar => avatar.id));
const reactionIds = new Set(REACTIONS.map(reaction => reaction.id));
const streets = new Set(['Waiting for players', 'Preflop', 'Flop', 'Turn', 'River', 'Showdown', 'Hand complete']);
const boardLengths = new Set([0, 3, 4, 5]);

function requireValue(condition, field) {
  if (!condition) throw new Error(`Invalid saved poker room: ${field}.`);
}

function integer(value, field, min = 0) {
  requireValue(Number.isSafeInteger(value) && value >= min, field);
}

function text(value, field, max, min = 0) {
  requireValue(typeof value === 'string' && value.length >= min && value.length <= max, field);
}

function list(value, field, max) {
  requireValue(Array.isArray(value) && value.length <= max, field);
}

function cards(value, field, lengths) {
  list(value, field, 52);
  requireValue(!lengths || lengths.has(value.length), `${field} length`);
  requireValue(value.every(card => typeof card === 'string' && cardPattern.test(card)), field);
  requireValue(new Set(value).size === value.length, `${field} duplicates`);
}

function plainData(value) {
  let nodes = 0;
  function visit(item, depth) {
    requireValue(++nodes <= 50_000 && depth <= 16, 'snapshot size/depth');
    if (item === null || typeof item === 'boolean') return;
    if (typeof item === 'string') return text(item, 'text size', 10_000);
    if (typeof item === 'number') return requireValue(Number.isFinite(item), 'finite number');
    requireValue(typeof item === 'object', 'JSON data');
    const prototype = Object.getPrototypeOf(item);
    requireValue(Array.isArray(item) || prototype === Object.prototype || prototype === null, 'plain JSON object');
    for (const [key, child] of Object.entries(item)) {
      requireValue(!['__proto__', 'prototype', 'constructor'].includes(key), 'unsafe property');
      visit(child, depth + 1);
    }
  }
  visit(value, 0);
}

function seat(value, field, size, optional = false) {
  if (optional && value === undefined) return;
  requireValue(Number.isInteger(value) && value >= -1 && value < size, field);
}

function actionHistory(value, boardCounts, field) {
  list(value, field, 120);
  value.forEach(message => text(message, `${field} entry`, 2048));
  list(boardCounts, `${field} board counts`, 120);
  requireValue(boardCounts.length === value.length && boardCounts.every(count => boardLengths.has(count)), `${field} board counts`);
}

function recentHand(hand, seats) {
  requireValue(hand && typeof hand === 'object' && !Array.isArray(hand), 'recent hand');
  integer(hand.number, 'recent hand number', 1);
  cards(hand.board, 'recent hand board', boardLengths);
  actionHistory(hand.actions, hand.actionBoardCounts, 'recent hand actions');
  integer(hand.actionsOmitted, 'recent hand omitted actions');
  list(hand.players, 'recent hand players', seats);
  for (const player of hand.players) {
    text(player.name, 'recent player name', 20, 1);
    integer(player.amount, 'recent payout');
    requireValue(player.hand === null || typeof player.hand === 'string' && player.hand.length <= 80, 'recent hand category');
    cards(player.cards, 'recent hole cards', new Set([0, 2]));
    if (player.bestFive !== undefined) cards(player.bestFive, 'recent best five', new Set([5]));
  }
  list(hand.pots, 'recent hand pots', 8);
  for (const pot of hand.pots) {
    integer(pot.amount, 'recent pot');
    list(pot.awards, 'recent pot awards', seats);
    for (const award of pot.awards) { text(award.name, 'award name', 20, 1); integer(award.amount, 'award amount'); }
    requireValue(pot.awards.reduce((sum, award) => sum + award.amount, 0) === pot.amount, 'recent pot conservation');
  }
  list(hand.returned, 'recent uncalled returns', seats);
  for (const returned of hand.returned) { text(returned.name, 'returned player', 20, 1); integer(returned.amount, 'returned chips'); }
}

// Validation never repairs balances, deals cards, redacts data or changes the
// caller's object. A rejected snapshot must remain available for host recovery.
export function validateRoom(room) {
  plainData(room);
  requireValue(room && typeof room === 'object' && !Array.isArray(room), 'room');
  requireValue(typeof room.id === 'string' && idPattern.test(room.id), 'room id');
  requireValue(typeof room.practice === 'boolean', 'practice mode');
  integer(room.revision, 'revision');
  requireValue(room.revision < Number.MAX_SAFE_INTEGER, 'revision capacity');
  integer(room.hand, 'hand');
  integer(room.touched, 'last activity');
  requireValue(room.settings && typeof room.settings === 'object', 'table settings');
  text(room.settings.id, 'table format', 40, 1);
  text(room.settings.label, 'table format label', 80, 1);
  integer(room.settings.smallBlind, 'small blind', 1);
  integer(room.settings.bigBlind, 'big blind', room.settings.smallBlind);
  integer(room.settings.startingStack, 'starting stack', room.settings.bigBlind);
  list(room.players, 'players', 8);
  requireValue(room.players.length >= 1, 'host seat');
  const count = room.players.length, names = new Set(), hashes = new Set();
  let ownedChips = 0, boughtChips = 0;
  for (const player of room.players) {
    requireValue(player && typeof player === 'object' && !Array.isArray(player), 'player');
    requireValue(!Object.hasOwn(player, 'token'), 'plaintext seat token');
    text(player.name, 'player name', 20, 1);
    const normalizedName = player.name.trim().toLowerCase();
    requireValue(normalizedName && !names.has(normalizedName), 'unique player names');
    names.add(normalizedName);
    requireValue(avatarIds.has(player.avatarId), 'avatar');
    requireValue(typeof player.bot === 'boolean', 'bot flag');
    if (player.bot) requireValue(player.tokenHash === null, 'bot credentials');
    else {
      requireValue(typeof player.tokenHash === 'string' && /^[a-f0-9]{64}$/.test(player.tokenHash), 'seat hash');
      requireValue(!hashes.has(player.tokenHash), 'unique seat hashes');
      hashes.add(player.tokenHash);
    }
    for (const key of ['stack', 'bet', 'total', 'chipsBought']) integer(player[key], `player ${key}`);
    requireValue(player.bet <= player.total, 'street bet exceeds contribution');
    ownedChips += player.stack + player.total;
    boughtChips += player.chipsBought;
    requireValue(Number.isSafeInteger(ownedChips) && Number.isSafeInteger(boughtChips), 'chip total capacity');
    cards(player.cards, 'player cards', new Set([0, 2]));
    requireValue(typeof player.folded === 'boolean', 'folded flag');
    for (const key of ['sittingOut', 'usedTimeBank']) if (player[key] !== undefined) requireValue(typeof player[key] === 'boolean', key);
    if (player.actedAt !== undefined && player.actedAt !== null) integer(player.actedAt, 'acted price');
    for (const key of ['handsPlayed', 'handsWon', 'nextChatAt']) if (player[key] !== undefined) integer(player[key], key);
    requireValue((player.handsWon ?? 0) <= (player.handsPlayed ?? 0), 'win count');
    if (player.lastAction !== undefined && player.lastAction !== null) {
      requireValue(['fold', 'check', 'call', 'bet', 'raise'].includes(player.lastAction.kind), 'last action');
      integer(player.lastAction.amount, 'last action amount');
      requireValue(streets.has(player.lastAction.street), 'last action street');
    }
    if (player.reaction !== undefined) {
      requireValue(player.reaction && reactionIds.has(player.reaction.id), 'reaction');
      integer(player.reaction.expires, 'reaction expiry'); integer(player.reaction.nextAllowed, 'reaction cooldown');
    }
  }
  requireValue(ownedChips === boughtChips, 'chip conservation');
  if (room.creationKeyHash !== undefined) {
    requireValue(typeof room.creationKeyHash === 'string' && /^[a-f0-9]{64}$/.test(room.creationKeyHash) &&
      room.creationKeyHash === room.players[0].tokenHash && !room.players[0].bot, 'creation receipt');
  }
  seat(room.turn, 'turn', count); seat(room.button, 'dealer', count);
  seat(room.smallBlind, 'small blind seat', count, true); seat(room.bigBlind, 'big blind seat', count, true);
  cards(room.board, 'board', boardLengths);
  text(room.street, 'street', 80, 1); requireValue(streets.has(room.street), 'street');
  text(room.result, 'result', 2048);
  list(room.history, 'history', 80); room.history.forEach(message => text(message, 'history entry', 2048));
  list(room.chat, 'chat', 50);
  for (const message of room.chat) {
    integer(message.id, 'chat id', 1); text(message.name, 'chat name', 20, 1); text(message.text, 'chat text', 240, 1);
    requireValue(!/[\u0000-\u001f\u007f]/.test(message.text), 'chat controls');
  }
  if (room.hand > 0) {
    requireValue(count >= 2 && room.button >= 0 && room.smallBlind >= 0 && room.bigBlind >= 0, 'dealt seats');
    requireValue(room.smallBlind !== room.bigBlind, 'distinct blind seats');
    cards(room.deck, 'deck');
    const liveCards = [...room.deck, ...room.board, ...room.players.flatMap(player => player.cards)];
    const burned = { 0: 0, 3: 1, 4: 2, 5: 3 }[room.board.length];
    requireValue(liveCards.length === 52 - burned && new Set(liveCards).size === liveCards.length, 'dealt card conservation');
    integer(room.price, 'current price'); integer(room.raise, 'minimum raise', room.settings.bigBlind);
    requireValue(room.players.every(player => player.bet <= room.price), 'bet exceeds current price');
    requireValue(typeof room.showdown === 'boolean', 'showdown flag');
    actionHistory(room.handActions, room.actionBoardCounts, 'current hand actions');
    integer(room.actionsOmitted, 'omitted actions');
    requireValue(room.turn >= 0
      ? ['Preflop', 'Flop', 'Turn', 'River'].includes(room.street)
      : ['Showdown', 'Hand complete'].includes(room.street) && room.players.every(player => player.total === 0 && player.bet === 0), 'hand lifecycle');
  } else {
    requireValue(room.turn === -1 && room.button === -1 && room.board.length === 0 && room.players.every(player => player.cards.length === 0 && player.total === 0), 'waiting room');
  }
  if (room.turn >= 0) {
    const actor = room.players[room.turn];
    requireValue(room.hand > 0 && !room.showdown && !actor.folded && actor.stack > 0 && actor.cards.length === 2, 'active actor');
    requireValue(room.players.filter(player => !player.folded).length >= 2, 'active contenders');
    requireValue(room.players.every(player => player.folded || player.cards.length === 2), 'active hole cards');
    requireValue({ Preflop: 0, Flop: 3, Turn: 4, River: 5 }[room.street] === room.board.length, 'street board');
    integer(room.turnSeconds, 'turn duration', 1); requireValue(room.turnSeconds <= 3600, 'turn duration bound');
    integer(room.deadline, 'turn deadline');
  }
  if (room.botReadyAt !== undefined) integer(room.botReadyAt, 'bot readiness');
  if (room.restoredAt !== undefined && room.restoredAt !== null) integer(room.restoredAt, 'restored time');
  for (const key of ['payouts', 'recap']) {
    if (room[key] === undefined) continue;
    list(room[key], key, count);
    for (const row of room[key]) {
      seat(row.seat, `${key} seat`, count); requireValue(row.seat >= 0, `${key} seat`);
      integer(row.amount, `${key} amount`);
    }
  }
  if (room.recentHands !== undefined) {
    list(room.recentHands, 'recent hands', 20);
    room.recentHands.forEach(hand => recentHand(hand, count));
  }
  return room;
}

export function restoreRoom(room, { savedAt, now = Date.now() } = {}) {
  integer(savedAt, 'snapshot time'); integer(now, 'restart time');
  validateRoom(room);
  const restored = structuredClone(room);
  if (restored.turn >= 0) {
    const remaining = Math.max(0, Math.min(restored.turnSeconds * 1000, restored.deadline - savedAt));
    restored.deadline = now + remaining;
    if (restored.players[restored.turn].bot) {
      restored.botReadyAt = now + Math.max(0, Math.min(900, (restored.botReadyAt ?? savedAt) - savedAt));
    }
  }
  restored.revision++;
  restored.restoredAt = now;
  return validateRoom(restored);
}
