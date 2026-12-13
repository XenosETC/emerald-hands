import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { AVATARS, DEFAULT_AVATAR_ID } from "./avatar-catalog.mjs";
import { act, evaluate, handCategory, labels, livePotBreakdown, log, options, ranks, startHand } from "./holdem.mjs";
import { DEFAULT_TABLE, TABLE_PRESETS, TIME_BANK_SECONDS } from "./table-settings.mjs";
import { REACTIONS, REACTION_COOLDOWN, REACTION_DURATION } from "./reaction-catalog.mjs";
import { riverDecision } from "./bot-river.mjs";

import { createMemoryRoomStore } from "./room-store.mjs";
import { validateRoom, restoreRoom } from "./room-snapshot.mjs";
const id = () => randomBytes(18).toString("base64url");
const roomLifetime = 12 * 60 * 60 * 1000;
const avatarIds = new Set(AVATARS.map(avatar => avatar.id));
const reactionIds = new Set(REACTIONS.map(reaction => reaction.id));

function reply(response, status, data) {
  response.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  response.end(JSON.stringify(data));
}

async function body(request) {
  const chunks = [];
  let bytes = 0;
  for await (const part of request) {
    const chunk = Buffer.isBuffer(part) ? part : Buffer.from(part);
    bytes += chunk.length;
    if (bytes > 2048) throw new Error("Request is too large.");
    chunks.push(chunk);
  }
  const input = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
  if (input === null || typeof input !== "object" || Array.isArray(input)) throw new Error("Invalid request.");
  return input;
}

function addPlayer(room, name, avatarId = DEFAULT_AVATAR_ID, bot = false, seatKey) {
  if (room.players.length >= 8) throw new Error("This table is full (8 players maximum).");
  if (typeof name !== "string" || !name.trim() || name.trim().length > 20) throw new Error("Enter a name with 1–20 characters.");
  if (room.players.some(player => player.name.toLowerCase() === name.trim().toLowerCase())) throw new Error("That name is already seated.");
  if (!avatarIds.has(avatarId)) throw new Error("Choose an avatar from the gallery.");
  const token = bot ? null : seatKey ?? id();
  const { startingStack } = room.settings;
  const player = { tokenHash: token ? hashToken(token) : null, bot, name: name.trim(), avatarId, stack: startingStack, chipsBought: startingStack, cards: [], folded: true, bet: 0, total: 0 };
  room.players.push(player);
  log(room, player.name + " took a seat.");
  return token;
}

function rebuy(room, player) {
  const { startingStack } = room.settings;
  player.stack = startingStack;
  player.chipsBought += startingStack;
  log(room, player.name + " rebuys for " + startingStack + ".");
}

function advanceClock(room) {
  if (room.turn === -1) return;
  const now = Date.now();
  const player = room.players[room.turn];
  const allowed = options(room, room.turn);
  if (player.bot) {
    if (now < room.botReadyAt) return;
    const [first, second] = player.cards.map(card => card[0]);
    const pair = first === second;
    const strong = room.board.length ? handCategory(evaluate([...player.cards, ...room.board])) >= 2 :
      (pair && ranks.indexOf(first) >= 6) || (ranks.indexOf(first) >= 9 && ranks.indexOf(second) >= 9);
    const blind = room.settings.bigBlind;
    if (room.board.length === 5) {
      const opponent = room.players.find(other => other !== player && !other.folded);
      const pot = room.players.reduce((sum, other) => sum + other.total, 0);
      const decision = riverDecision(player.cards, room.board, allowed, pot, player.bet, opponent.bet, blind);
      act(room, room.turn, decision, decision === 'raise' ? allowed.min : undefined);
    } else if (strong && allowed.canRaise && allowed.min - player.bet <= Math.min(4 * blind, player.stack)) {
      act(room, room.turn, "raise", allowed.min);
    } else {
      act(room, room.turn, !strong && allowed.call > (pair ? 5 : 3) * blind ? "fold" : "call");
    }
  } else {
    if (now < room.deadline) return;
    act(room, room.turn, allowed.call ? "fold" : "call");
  }
  room.botReadyAt = now + 900;
  room.revision++;
}

function state(room, index, durable = false) {
  const now = Date.now();
  const viewer = room.players[index];
  const yourHand = room.turn !== -1 && room.board.length >= 3 && viewer?.cards.length === 2 && !viewer.folded
    ? labels[handCategory(evaluate([...viewer.cards, ...room.board]))]
    : null;
  return {
    persistence: { durable, restoredAt: room.restoredAt ?? null },
    id: room.id, index, maxSeats: 8, practice: room.practice, settings: room.settings, hand: room.hand, street: room.street, board: room.board, result: room.result,
    revision: room.revision, deadline: room.turn === -1 ? null : room.deadline,
    turnSeconds: room.turnSeconds,
    canExtend: index >= 0 && room.turn === index && !room.players[index].usedTimeBank,
    button: room.button, smallBlind: room.smallBlind ?? -1, bigBlind: room.bigBlind ?? -1,
    turn: room.turn, history: room.history, payouts: room.payouts ?? [], recap: room.recap ?? [],
    recentHands: room.recentHands ?? [],
    chat: index >= 0 ? room.chat : [],
    pot: room.players.reduce((sum, player) => sum + player.total, 0),
    potBreakdown: room.turn === -1 ? null : livePotBreakdown(room.players),
    players: room.players.map(({ name, avatarId, bot, stack, cards, bet, total, folded, reaction, chipsBought, handsPlayed, handsWon, sittingOut, lastAction }, seat) => ({
      name, avatarId, bot, stack, bet, folded,
      lastAction: lastAction ?? null,
      sittingOut: Boolean(sittingOut),
      stats: { played: handsPlayed ?? 0, won: handsWon ?? 0, net: stack + total - chipsBought },
      reaction: reaction?.expires > now ? reaction.id : null,
      cards: index === seat || (room.showdown && !folded) ? cards : cards.map(() => null)
    })),
    yourHand, options: options(room, index)
  };
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function matchesToken(stored, token) {
  return typeof stored === "string" && /^[a-f0-9]{64}$/.test(stored) &&
    timingSafeEqual(Buffer.from(stored, "hex"), Buffer.from(hashToken(token), "hex"));
}

function seatKey(input) {
  if (!Object.hasOwn(input, "seatKey")) return undefined;
  const key = input.seatKey;
  if (typeof key !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(key) || Buffer.from(key, "base64url").toString("base64url") !== key) {
    throw new Error("Use a valid private seat recovery key.");
  }
  return key;
}

function receiptConflict() {
  const error = new Error("This recovery key belongs to a different seat request. Resume the original request or start a new one.");
  error.status = 409;
  throw error;
}

function sameSeatRequest(player, input, requireName = false) {
  if ((requireName || Object.hasOwn(input, "name")) && (typeof input.name !== "string" || input.name.trim() !== player.name)) return false;
  return !Object.hasOwn(input, "avatarId") || input.avatarId === player.avatarId;
}

export function createPokerHandler({ store = createMemoryRoomStore() } = {}) {
  const rooms = new Map();
  const durable = store.kind === "durable";
  for (const { room, savedAt } of store.readAll()) {
    validateRoom(room);
    if (Date.now() - room.touched > roomLifetime) { store.remove(room.id); continue; }
    const restored = restoreRoom(room, { savedAt });
    store.save(restored);
    rooms.set(restored.id, restored);
  }
  return async function pokerRequest(request, response, pathname) {
    let transaction;
    const rollback = () => {
      if (!transaction) return;
      if (transaction.previous) rooms.set(transaction.room.id, transaction.previous);
      else rooms.delete(transaction.room.id);
      transaction = undefined;
    };
    const respond = (status, data) => {
      if (status >= 400) rollback();
      else if (transaction) {
        try {
          validateRoom(transaction.room);
          store.save(transaction.room);
          transaction = undefined;
        } catch (cause) {
          rollback();
          const error = new Error("The table could not be saved. Your last accepted state was kept; reconnect before acting again.", { cause });
          error.status = 503;
          throw error;
        }
      }
      return reply(response, status, data);
    };
    const expire = room => {
      try { store.remove(room.id); }
      catch (cause) {
        const error = new Error("The room server could not complete storage maintenance. Reconnect shortly.", { cause });
        error.status = 503;
        throw error;
      }
      rooms.delete(room.id);
    };
    try {
      if (pathname === "/api/pepe-poker" && request.method === "POST") {
        const input = await body(request);
        const key = seatKey(input);
        for (const room of rooms.values()) {
          if (Date.now() - room.touched > roomLifetime) expire(room);
        }
        if (key) {
          const existing = [...rooms.values()].find(room => matchesToken(room.creationKeyHash, key));
          if (existing) {
            if (!sameSeatRequest(existing.players[0], input, true) ||
                (input.avatarId === undefined ? DEFAULT_AVATAR_ID : input.avatarId) !== existing.players[0].avatarId ||
                (input.preset === undefined ? DEFAULT_TABLE.id : input.preset) !== existing.settings.id ||
                (input.practice === true) !== existing.practice) receiptConflict();
            return respond(200, { token: key, recovered: true, state: state(existing, 0, durable) });
          }
        }
        if (rooms.size >= 500) throw new Error("The room server is full.");
        const preset = input.preset === undefined ? DEFAULT_TABLE : TABLE_PRESETS.find(table => table.id === input.preset);
        if (!preset) throw new Error("Choose a valid table format.");
        const room = {
          id: id(), practice: input.practice === true, settings: preset, players: [], board: [], history: [], turn: -1, button: -1, revision: 0,
          hand: 0, street: "Waiting for players", result: "", chat: [], touched: Date.now()
        };
        if (key) room.creationKeyHash = hashToken(key);
        const token = addPlayer(room, input.name, input.avatarId, false, key);
        if (room.practice) {
          const botName = room.players[0].name.toLowerCase() === "kekbot" ? "River Pepe" : "Kekbot";
          addPlayer(room, botName, "mecha", true);
        }
        rooms.set(room.id, room);
        transaction = { room };
        return respond(201, { token, state: state(room, 0, durable) });
      }
      const match = /^\/api\/pepe-poker\/([\w-]+)(?:\/(join|deal|act|rebuy|react|chat|presence|time-bank))?$/.exec(pathname);
      const operation = match?.[2];
      if (match && request.method !== (operation ? "POST" : "GET")) return respond(405, { error: "Method not allowed." });
      // Read the bounded body before taking the authoritative room reference.
      // A slow request must not retain a stale object across another transaction.
      const input = operation ? await body(request) : null;
      const key = operation === "join" ? seatKey(input) : undefined;
      const room = match && rooms.get(match[1]);
      if (!room || Date.now() - room.touched > roomLifetime) {
        if (room) expire(room);
        return respond(404, { error: "Room not found. Check the invite link or create a table." });
      }
      // The key is a bearer credential, generated before joining. Recover its
      // accepted seat before full/name checks or clock processing can mutate it.
      if (key && !room.practice) {
        const claimed = room.players.findIndex(player => matchesToken(player.tokenHash, key));
        if (claimed >= 0) {
          if (!sameSeatRequest(room.players[claimed], input)) receiptConflict();
          return respond(200, { token: key, recovered: true, state: state(room, claimed, durable) });
        }
      }
      const token = request.headers.authorization?.replace(/^Bearer /, "");
      const index = token ? room.players.findIndex(player => matchesToken(player.tokenHash, token)) : -1;
      if (token && index < 0) return respond(403, { error: "This seat could not be restored. Open the invite to join or use your saved seat credentials." });
      if (room.practice && (index < 0 || operation === "join")) {
        return respond(403, { error: "This practice table is only for its host." });
      }
      transaction = { room, previous: structuredClone(room) };
      advanceClock(room);
      if (operation === "join") {
        const token = addPlayer(room, input.name, input.avatarId, false, key);
        room.revision++;
        room.touched = Date.now();
        return respond(200, { token, state: state(room, room.players.length - 1, durable) });
      }
      if (operation && index < 0) return respond(403, { error: "Join the room to play." });
      if (operation === "presence") {
        if (room.practice) throw new Error("Use Exit practice to leave a practice table.");
        if (typeof input.sittingOut !== "boolean") throw new Error("Choose whether to sit out.");
        room.players[index].sittingOut = input.sittingOut;
        room.touched = Date.now();
        return respond(200, { state: state(room, index, durable) });
      }
      if (operation === "chat") {
        const text = typeof input.text === "string" ? input.text.trim() : "";
        if (!text || text.length > 240 || /[\u0000-\u001f\u007f]/.test(text)) {
          throw new Error("Enter a single-line message of 1–240 characters.");
        }
        const now = Date.now();
        const player = room.players[index];
        if (player.nextChatAt > now) return respond(429, { error: "Wait a moment before sending another message." });
        const message = { id: (room.chat.at(-1)?.id ?? 0) + 1, name: player.name, text };
        room.chat.push(message);
        if (room.chat.length > 50) room.chat.shift();
        player.nextChatAt = now + 750;
        room.touched = now;
        return respond(201, { message });
      }
      if (operation === "react") {
        if (!reactionIds.has(input.reaction)) throw new Error("Choose a table reaction.");
        const player = room.players[index];
        const now = Date.now();
        if (player.reaction?.nextAllowed > now) return respond(429, { error: "Give it a moment before reacting again." });
        player.reaction = { id: input.reaction, nextAllowed: now + REACTION_COOLDOWN, expires: now + REACTION_DURATION };
        room.touched = now;
        return respond(200, { state: state(room, index, durable) });
      }
      if (operation === "deal") {
        if (index !== 0) throw new Error("Only the host can deal.");
        const bot = room.practice ? room.players[1] : null;
        if (room.turn === -1 && room.players[0].stack > 0 && bot?.stack === 0) {
          rebuy(room, bot);
        }
        startHand(room);
        room.botReadyAt = Date.now() + 900;
      } else if (operation === "time-bank") {
        if (input.revision !== room.revision || index !== room.turn) throw new Error("The table moved on. Try again.");
        const player = room.players[index];
        if (player.usedTimeBank) throw new Error("You already used your time bank this hand.");
        player.usedTimeBank = true;
        room.turnSeconds += TIME_BANK_SECONDS;
        room.deadline += TIME_BANK_SECONDS * 1000;
      } else if (operation === "act") {
        if (input.revision !== room.revision) throw new Error("The table moved on. Try again.");
        act(room, index, input.action, input.amount);
        room.botReadyAt = Date.now() + 900;
      } else if (operation === "rebuy") {
        if (room.turn !== -1 || room.players[index].stack !== 0) throw new Error("Rebuy between hands when your stack is empty.");
        rebuy(room, room.players[index]);
      }
      if (operation) room.revision++;
      // Polls need not flush identical snapshots on every browser timer.
      // Persist a seated player's heartbeat at most once per 15 seconds;
      // clock actions and all successful mutations always commit immediately.
      if (index >= 0 && (operation || Date.now() - room.touched >= 15_000)) room.touched = Date.now();
      if (!operation && transaction.previous.revision === room.revision && transaction.previous.touched === room.touched) transaction = undefined;
      return respond(200, { state: state(room, index, durable) });
    } catch (error) {
      rollback();
      return reply(response, error.status || 400, { error: error instanceof SyntaxError ? "Invalid request." : error.message });
    }
  };
}


export const pokerRequest = createPokerHandler();
