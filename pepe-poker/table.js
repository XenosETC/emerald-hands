import { AVATARS, DEFAULT_AVATAR_ID } from "./avatar-catalog.mjs?v=1";
import { DEFAULT_TABLE, TABLE_PRESETS, TURN_SECONDS, TIME_BANK_SECONDS } from "./table-settings.mjs?v=3";
import { headsUpCallOdds, potRaiseTo, raiseCommitment } from "./bet-sizing.mjs?v=4";
import { formatHandExport, potBreakdownLines } from "./hand-export.mjs?v=2";
import { REPLAY_STREETS, replayStreetStarts } from "./hand-replay.mjs?v=1";
import { REACTIONS, REACTION_COOLDOWN } from "./reaction-catalog.mjs?v=1";
import { newSeatKey, encodeSeatRecovery, decodeSeatRecovery, readPendingSeat } from "./seat-recovery.mjs?v=1";

const $ = id => document.getElementById(id);
const api = "/api/pepe-poker";
const avatarsById = new Map(AVATARS.map(avatar => [avatar.id, avatar]));
const defaultAvatar = avatarsById.get(DEFAULT_AVATAR_ID);
const profileKey = "pepe-poker:table-profile";
const rankNames = { T: "10", J: "Jack", Q: "Queen", K: "King", A: "Ace" };
const suitNames = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };
const suitMarks = { s: "♠", h: "♥", d: "♦", c: "♣" };
const format = new Intl.NumberFormat();
const percent = new Intl.NumberFormat(undefined, { style: "percent", maximumFractionDigits: 1 });
const reactionsById = new Map(REACTIONS.map(reaction => [reaction.id, reaction]));
let room = new URL(location.href).searchParams.get("room");
let watching = new URL(location.href).searchParams.get("watch") === "1";
let token;
try {
  if (!watching)
  token = room && sessionStorage.getItem("pepe-poker:" + room);
} catch { /* The table remains playable when browser storage is blocked. */ }
if (!watching && !token && room) {
  try { token = localStorage.getItem("pepe-poker:seat:" + room); } catch { /* Optional reconnect storage. */ }
}
let state;
const pendingSeatKey = "pepe-poker:pending-seat";
let pendingSeat;
let pendingSeatStored = true;
try { pendingSeat = readPendingSeat(sessionStorage.getItem(pendingSeatKey)); } catch { /* Pending recovery remains available in this tab's memory. */ }
let busy = false;
let raiseDraftKey = null;
let submission = 0;
let polling = false;
let missingRoom = false;
let recovering = false;
let seenRestoration = null;
let restoreGeneration = 0;
let reacting = false;
let reactionNotice = "";
let sendingChat = false;
let recapOptionsKey = "";
let replayStep = null;
let replayTimer = null;
let autoDealAt = null;
let dealtBoard = [];
let dealerSnapshot;
let dealerAnimation;
let dealerEffect;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const dealerChoreography = {
  deal: [
    { transform: "none", filter: "brightness(1)" },
    { transform: "translateY(-2px) rotate(-1deg)", filter: "brightness(1.15)", offset: .24 },
    { transform: "translateY(3px) rotate(1deg)", filter: "brightness(1.22)", offset: .6 },
    { transform: "none", filter: "brightness(1)" }
  ],
  reveal: [
    { transform: "none", filter: "brightness(1)" },
    { transform: "translateY(2px)", filter: "brightness(1.26)", offset: .35 },
    { transform: "none", filter: "brightness(1)" }
  ],
  payout: [
    { transform: "none", filter: "brightness(1)" },
    { transform: "scale(1.025)", filter: "brightness(1.38)", offset: .32 },
    { transform: "none", filter: "brightness(1)" }
  ]
};
const pageTitle = document.title;
const soundKey = "pepe-poker:turn-sound";
let turnSound = false;
let audioContext;
let hadTurn = false;
try {
  turnSound = localStorage.getItem(soundKey) === "on";
} catch { /* The preference can still be used in this tab. */ }

async function enableAudio() {
  if (!turnSound || !window.AudioContext) return;
  try {
    audioContext ??= new AudioContext();
    if (audioContext.state !== "running") await audioContext.resume();
  } catch { /* The visual cue remains available. */ }
}

function playTurnSound() {
  if (!turnSound || audioContext?.state !== "running") return;
  const now = audioContext.currentTime;
  for (const [frequency, delay] of [[587, 0], [880, .11]]) {
    const tone = audioContext.createOscillator();
    const volume = audioContext.createGain();
    const start = now + delay;
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(.12, start + .02);
    volume.gain.exponentialRampToValueAtTime(.001, start + .17);
    tone.connect(volume).connect(audioContext.destination);
    tone.start(start);
    tone.stop(start + .18);
  }
}

function updateTurnCue(active) {
  const title = active && document.hidden ? "Your turn · " + pageTitle : pageTitle;
  if (document.title !== title) document.title = title;
  if (active === hadTurn) return;
  hadTurn = active;
  $("turn-announcement").textContent = active ? "Your turn at the poker table." : "";
  if (active) {
    pauseReplayPlayback();
    playTurnSound();
  }
}

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function portrait(avatarId, className) {
  const image = element("img", className);
  image.alt = "";
  image.src = (avatarsById.get(avatarId) ?? defaultAvatar).src;
  image.decoding = "async";
  return image;
}

function previewAvatar(avatar) {
  $("avatar-preview").src = avatar.src;
  $("avatar-selection").textContent = avatar.label;
}

function buildAvatarPicker() {
  let profile;
  try {
    profile = JSON.parse(localStorage.getItem(profileKey) || "null");
  } catch { /* The default works when storage is unavailable. */ }
  // A new tab can become interactive before module imports finish loading.
  // Preserve a name already entered while the avatar/profile picker starts.
  if (typeof profile?.name === "string" && !$("name").value) $("name").value = profile.name.slice(0, 20);
  const selected = avatarsById.get(profile?.avatarId) ?? defaultAvatar;
  previewAvatar(selected);
  $("avatar-options").replaceChildren(...AVATARS.map(avatar => {
    const label = element("label", "avatar-option");
    const radio = element("input");
    radio.type = "radio";
    radio.name = "avatar";
    radio.value = avatar.id;
    radio.checked = avatar === selected;
    radio.addEventListener("change", () => {
      if (radio.checked) previewAvatar(avatar);
    });
    const image = portrait(avatar.id);
    image.width = image.height = 48;
    image.loading = "lazy";
    label.append(radio, image, element("span", "", avatar.label));
    return label;
  }));
}

function chip(className = "") {
  const node = element("span", "chip " + className);
  node.setAttribute("aria-hidden", "true");
  const stamp = element("img");
  stamp.alt = "";
  stamp.src = "./cards/chip-stamp.webp";
  node.append(stamp);
  return node;
}

function card(value) {
  const node = element("div", "card");
  if (value === undefined) {
    node.classList.add("empty");
    node.setAttribute("aria-hidden", "true");
    return node;
  }

  const image = element("img");
  image.alt = "";
  image.src = "./cards/" + (value ?? "back") + ".webp";
  node.setAttribute("role", "img");
  if (value === null) {
    node.setAttribute("aria-label", "Face-down card");
  } else {
    const [rank, suit] = value;
    node.dataset.face = (rank === "T" ? "10" : rank) + suitMarks[suit];
    node.dataset.suit = suit;
    node.setAttribute("aria-label", (rankNames[rank] || rank) + " of " + suitNames[suit]);
  }
  node.append(image);
  return node;
}

function stopDealerChoreography() {
  dealerAnimation?.cancel();
  dealerEffect?.remove();
  $("dealer-flight").replaceChildren();
}

function animateDealerFlight(origin, targets, kind) {
  if (reducedMotion.matches || !targets.length) return;
  const layer = $("dealer-flight");
  const box = layer.getBoundingClientRect();
  const source = origin.getBoundingClientRect();
  const x = source.left + source.width / 2 - box.left;
  const y = source.top + source.height / 2 - box.top;
  const flights = targets.map(target => {
    const bounds = target.getBoundingClientRect();
    return { dx: bounds.left + bounds.width / 2 - box.left - x, dy: bounds.top + bounds.height / 2 - box.top - y };
  });

  for (const [index, { dx, dy }] of flights.entries()) {
    const piece = element("i", "dealer-flight-piece dealer-flight-piece--" + kind);
    piece.style.left = x + "px";
    piece.style.top = y + "px";
    layer.append(piece);
    const peak = Math.min(24, Math.abs(dx) * .12 + 10);
    const animation = piece.animate([
      { transform: "translate(-50%, -50%) scale(.64)", opacity: 0 },
      { transform: `translate(calc(-50% + ${dx * .46}px), calc(-50% + ${dy * .46 - peak}px)) scale(1)`, opacity: .92, offset: .46 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.8)`, opacity: 0 }
    ], { duration: kind === "chip" ? 490 : 340, delay: index * 45, easing: "ease-out" });
    animation.addEventListener("finish", () => piece.remove(), { once: true });
  }
}

function playDealerChoreography(cue) {
  const dealer = $("house-dealer");
  dealerAnimation = dealer.animate(dealerChoreography[cue], { duration: cue === "reveal" ? 320 : 520, easing: "ease-out" });
  if (cue !== "deal") return;

  const effect = element("span", "dealer-effect dealer-effect--deal");
  effect.setAttribute("aria-hidden", "true");
  for (let index = 0; index < 3; index++) effect.append(element("i", ""));
  dealer.append(effect);
  dealerEffect = effect;
  dealerAnimation.addEventListener("finish", () => effect.remove(), { once: true });
}

function renderDealer() {
  const board = state?.board ?? [];
  const boardElement = $("board");
  const hand = state?.hand ?? 0;
  const roomId = state?.id;
  const settled = Boolean(state?.result);
  const sameRoom = Boolean(roomId && dealerSnapshot?.roomId === roomId);
  const sameHand = sameRoom && dealerSnapshot.hand === hand;
  const newHand = sameRoom && dealerSnapshot.hand < hand;
  const revealFrom = sameHand ? dealtBoard.length : 0;
  const revealed = (sameHand || newHand) && revealFrom < board.length;
  const awarded = (sameHand && settled && !dealerSnapshot.settled) || (newHand && settled);

  for (let index = 0; index < 5; index++) {
    const current = boardElement.children[index];
    if (!current || newHand || board[index] !== dealtBoard[index]) {
      const tile = card(board[index]);
      if (revealed && index >= revealFrom && index < board.length) {
        tile.classList.add("new-board-card");
        tile.style.setProperty("--reveal-delay", (index - revealFrom) * 35 + "ms");
      }
      if (current) current.replaceWith(tile);
      else boardElement.append(tile);
    }
  }
  dealtBoard = board;

  const label = settled ? "House dealer · Pot awarded" : hand ? "House dealer · " + state.street : "House dealer";
  if ($("dealer-status").textContent !== label) $("dealer-status").textContent = label;
  const cue = awarded ? "payout" : revealed ? "reveal" : newHand ? "deal" : null;
  if (!sameRoom || cue) stopDealerChoreography();
  if (cue && !reducedMotion.matches) playDealerChoreography(cue);
  if (revealed) animateDealerFlight($("house-dealer"), Array.from(boardElement.children).slice(revealFrom, board.length), "card");
  if (awarded) animateDealerFlight($("pot"), Array.from($("seats").querySelectorAll(".seat.winner .stack")), "chip");
  dealerSnapshot = { roomId, hand, settled };
}

function reactionImage(reaction, className, alt) {
  const image = element("img", className);
  image.alt = alt;
  image.src = "./reactions/" + reaction.id + ".webp";
  return image;
}

const knownTablesKey = "pepe-poker:known-tables-v1";
let knownTables = [];
let knownTablesRendered = "";
let rememberedRoom = "";
try {
  const stored = JSON.parse(localStorage.getItem(knownTablesKey) || "[]");
  if (Array.isArray(stored)) knownTables = stored.filter(item => /^[\w-]{10,80}$/.test(item?.id) && Number.isFinite(item.at)).slice(0,12);
} catch { /* A table manager also works in memory when storage is unavailable. */ }
function tableURL(id, watch = false) {
  const url = new URL("index.html", location.href); url.search = ""; url.hash = "";
  url.searchParams.set("room", id); if (watch) url.searchParams.set("watch", "1");
  return url.href;
}
function renderKnownTables() {
  const signature = JSON.stringify([room, knownTables]);
  if (signature === knownTablesRendered) return;
  knownTablesRendered = signature;
  const rows = knownTables.map(item => {
    const row = element("div", "known-table");
    row.append(element("strong", "", "Table " + item.id.slice(0,6) + (item.id === room ? " · current" : "")));
    for (const [text, watch] of [["Open table ↗", false], ["Watch table ↗", true]]) {
      const link = element("a", "", text);link.href = tableURL(item.id, watch);link.target = "_blank";link.rel = "noopener";row.append(link);
    }
    return row;
  });
  $("known-tables").replaceChildren(...(rows.length ? rows : [element("p", "", "Private tables you open will appear here. Invite links are never listed publicly.")]));
}
function rememberTable() {
  if (!state || state.practice || !room) { renderKnownTables(); return; }
  if (rememberedRoom !== room) {
    rememberedRoom = room;
    knownTables = [{id:room,at:Date.now()},...knownTables.filter(item=>item.id!==room)].slice(0,12);
    try { localStorage.setItem(knownTablesKey,JSON.stringify(knownTables)); } catch {}
  }
  renderKnownTables();
}
$("table-link").addEventListener("input", () => {
  let url;
  try {
    const input = new URL($("table-link").value, location.href);
    const id = input.searchParams.get("room");
    if (input.origin !== location.origin || input.pathname !== location.pathname || !/^[\w-]{10,80}$/.test(id || "")) throw Error();
    url = tableURL(id);
  } catch {}
  for (const [id, watch] of [["open-table-link",false],["watch-table-link",true]]) {
    $(id).hidden = !url;
    if (url) $(id).href = tableURL(new URL(url).searchParams.get("room"),watch);
    else $(id).removeAttribute("href");
  }
  $("table-link-status").textContent = url ? "Open a separate tab to play or watch. Your current table stays open." : "Paste a valid invite from this arcade.";
});
renderKnownTables();
window.addEventListener("storage", event => {
  if (event.key !== knownTablesKey) return;
  try {
    const stored = JSON.parse(event.newValue || "[]");
    if (Array.isArray(stored)) knownTables = stored.filter(item => /^[\w-]{10,80}$/.test(item?.id) && Number.isFinite(item.at)).slice(0,12);
    renderKnownTables();
  } catch { /* Ignore malformed storage from another tab. */ }
});

function seat(player, index) {
  if (!player) return element("div", "seat open", "Open seat");
  const node = element("div", "seat");
  node.classList.toggle("your-seat", index === state.index);
  node.classList.toggle("winner", state.payouts?.some(payout => payout.seat === index) ?? false);
  node.classList.toggle("active", index === state.turn);
  if (index === state.turn) node.append(element("span", "seat-turn-marker", "To act"));
  node.classList.toggle("folded", player.folded && state.turn !== -1 && player.cards.length > 0);
  const stack = element("div", "stack");
  stack.append(chip(), " " + format.format(player.stack));
  if (player.bet) stack.append(" · " + format.format(player.bet) + " in");
  node.append(portrait(player.avatarId, "avatar"),
    element("span", "seat-name", player.name + (player.bot ? " · Bot" : index === state.index ? " (you)" : "")), stack);
  if (state.turn !== -1 && player.cards.length) {
    const action = player.lastAction;
    const allIn = !player.folded && player.stack === 0;
    if (action || allIn) {
      const labels = { fold: "Folded", check: "Check", call: "Call", bet: "Bet", raise: "Raise to" };
      const text = allIn ? "All-in" : labels[action.kind] + (action.amount ? " " + format.format(action.amount) : "");
      const badge = element("span", "seat-action", text);
      badge.classList.toggle("all-in", allIn);
      if (action) badge.title = action.street;
      node.append(badge);
    }
  }
  if (player.sittingOut) {
    node.append(element("span", "seat-presence", state.turn !== -1 && player.cards.length ? "Out next hand" : "Sitting out"));
  }
  const reaction = reactionsById.get(player.reaction);
  if (reaction) node.append(reactionImage(reaction, "seat-reaction", reaction.label));
  if (index === state.smallBlind || index === state.bigBlind) {
    const small = index === state.smallBlind;
    const blind = element("span", "blind-badge", small ? "SB" : "BB");
    blind.title = small ? "Small blind" : "Big blind";
    stack.append(" ", blind);
  }
  if (index === state.button) {
    const dealer = element("span", "dealer", "D");
    dealer.title = "Dealer button";
    node.append(dealer);
  }
  if (player.cards.length) {
    const cards = element("div", "cards");
    cards.append(...player.cards.map(card));
    node.append(cards);
    if (index === state.index && state.yourHand) node.append(element("span", "seat-hand-rank", state.yourHand));
  }
  return node;
}

function renderChat(seated) {
  $("table-chat").hidden = !seated;
  const list = $("chat-messages");
  const messages = seated ? state.chat ?? [] : [];
  $("chat-empty").hidden = messages.length > 0;
  if (!messages.length) {
    list.replaceChildren();
    return;
  }
  const follow = list.scrollHeight - list.scrollTop - list.clientHeight < 24;
  while (list.firstElementChild && Number(list.firstElementChild.dataset.id) < messages[0].id) {
    list.firstElementChild.remove();
  }
  const latest = Number(list.lastElementChild?.dataset.id ?? 0);
  for (const { id, name, text } of messages) {
    if (id <= latest) continue;
    const row = element("p", "chat-message");
    row.dataset.id = id;
    row.append(element("strong", "", name), " ", element("span", "", text));
    list.append(row);
  }
  if (follow) list.scrollTop = list.scrollHeight;
}

function selectedHand(hands) {
  return hands.find(hand => String(hand.number) === $("recap-select").value) ?? hands.at(-1);
}

function canReplayHand(hand) {
  return Boolean(hand.actions?.length && hand.actionBoardCounts?.length === hand.actions.length);
}

function pauseReplayPlayback() {
  if (replayTimer === null) return;
  clearInterval(replayTimer);
  replayTimer = null;
  $("replay-action").setAttribute("aria-live", "polite");
  $("replay-play").textContent = "Play replay";
}

function scheduleReplayPlayback() {
  if (replayTimer !== null) clearInterval(replayTimer);
  const speed = Number($("replay-speed").value) || 1;
  $("replay-action").setAttribute("aria-live", "off");
  replayTimer = setInterval(() => {
    if (document.hidden) {
      pauseReplayPlayback();
      return;
    }
    replayStep++;
    renderRecap();
  }, 1500 / speed);
}

function seekReplayStep(step) {
  pauseReplayPlayback();
  replayStep = step;
  renderRecap();
}

const replayStreetButtons = REPLAY_STREETS.map(({ label }) => {
  const button = element("button", "", label);
  button.type = "button";
  button.addEventListener("click", () => seekReplayStep(Number(button.dataset.step)));
  return button;
});
$("replay-streets").append(...replayStreetButtons);

function renderArchiveEntries(hands) {
  $("archive-count").textContent = hands.length === 1 ? "1 hand" : `${hands.length} hands`;
  const list = $("archive-hands");
  const focusedHand = list.contains(document.activeElement) && document.activeElement.dataset.hand;
  list.replaceChildren(...hands.map(hand => {
    const entry = element("li", "");
    const button = element("button", "archive-hand");
    button.type = "button";
    button.dataset.hand = hand.number;
    const summary = element("span", "archive-hand-label");
    const showdown = hand.players.some(player => player.hand);
    summary.append(element("strong", "", `Hand #${hand.number}`),
      element("span", "", showdown ? "Showdown" : "Won by fold"));
    const awarded = hand.players.reduce((total, player) => total + player.amount, 0);
    button.append(summary, element("span", "archive-hand-award", `${format.format(awarded)} chips`));
    entry.append(button);
    return entry;
  }));
  if (focusedHand) (list.querySelector(`[data-hand="${focusedHand}"]`) ?? $("hand-archive").querySelector("summary")).focus();
}

function renderRecap() {
  const hands = state?.recentHands ?? [];
  $("hand-recap").hidden = !hands.length;
  if (!hands.length) {
    pauseReplayPlayback();
    recapOptionsKey = "";
    replayStep = null;
    return;
  }
  const latest = hands.at(-1);
  const selector = $("recap-select");
  const key = `${state.id}:${hands[0].number}:${latest.number}`;
  if (recapOptionsKey !== key) {
    const selected = recapOptionsKey.startsWith(state.id + ":") ? selector.value : "";
    const recent = element("option", "", `Latest · Hand #${latest.number}`);
    recent.value = "";
    const newestFirst = [...hands].reverse();
    selector.replaceChildren(recent, ...newestFirst.map(hand => {
      const option = element("option", "", "Hand #" + hand.number);
      option.value = hand.number;
      return option;
    }));
    selector.value = hands.some(hand => String(hand.number) === selected) ? selected : "";
    if (!selector.value) replayStep = null;
    renderArchiveEntries(newestFirst);
    recapOptionsKey = key;
  }
  const review = selectedHand(hands);
  const index = hands.indexOf(review);
  $("recap-older").disabled = index === 0;
  $("recap-newer").disabled = index === hands.length - 1;
  const actions = review.actions ?? [];
  const canReplay = canReplayHand(review);
  const replaying = canReplay && replayStep !== null;
  const atReplayEnd = replaying && replayStep === actions.length - 1;
  if (!replaying || atReplayEnd) pauseReplayPlayback();
  const revealed = replaying ? review.actionBoardCounts[replayStep] : review.board.length;
  $("replay-start").hidden = !canReplay || replaying;
  $("download-hand").hidden = replaying;
  $("replay-controls").hidden = !replaying;
  $("hand-archive").hidden = replaying;
  if (!replaying) {
    const list = $("archive-hands");
    const current = list.querySelector('[aria-current="true"]');
    if (current?.dataset.hand !== String(review.number)) {
      current?.removeAttribute("aria-current");
      list.querySelector(`[data-hand="${review.number}"]`)?.setAttribute("aria-current", "true");
    }
  }
  $("recap-players").hidden = replaying && replayStep < actions.length - 1;
  const pots = potBreakdownLines(review, amount => format.format(amount));
  $("recap-pots").hidden = !pots.length || $("recap-players").hidden;
  $("recap-pot-lines").replaceChildren(...pots.map(line => element("li", "", line)));
  $("recap-action").hidden = !actions.length || replaying;
  if (replaying) {
    const action = `Action ${replayStep + 1} of ${actions.length} · ${actions[replayStep]}`;
    if ($("replay-action").textContent !== action) $("replay-action").textContent = action;
    const progress = $("replay-progress");
    progress.max = actions.length;
    progress.value = replayStep + 1;
    const starts = replayStreetStarts(review.actionBoardCounts);
    for (const [index, button] of replayStreetButtons.entries()) {
      button.dataset.step = starts[index];
      button.disabled = starts[index] === -1;
      if (!button.disabled && revealed === REPLAY_STREETS[index].cards) button.setAttribute("aria-current", "step");
      else button.removeAttribute("aria-current");
    }
    $("replay-prev").setAttribute("aria-disabled", String(replayStep === 0));
    $("replay-next").setAttribute("aria-disabled", String(atReplayEnd));
    const play = $("replay-play");
    play.disabled = actions.length <= 1;
    play.textContent = replayTimer !== null ? "Pause replay" : atReplayEnd ? "Replay again" : "Play replay";
  }
  $("recap-omitted").hidden = !review.actionsOmitted;
  $("recap-omitted").textContent = review.actionsOmitted
    ? format.format(review.actionsOmitted) + " earlier actions omitted." : "";
  $("recap-actions").replaceChildren(...actions.map(action => element("li", "", action)));
  const board = $("recap-board");
  board.hidden = !replaying && !revealed;
  board.replaceChildren(...Array.from({ length: replaying ? 5 : revealed }, (_, index) =>
    card(index < revealed ? review.board[index] : undefined)));
  $("recap-players").replaceChildren(...review.players.map(({ name, hand, amount, cards, bestFive }) => {
    const item = element("li", amount ? "recap-winner" : "");
    const detail = element("div", "recap-detail");
    detail.append(element("strong", "", name));
    if (hand) detail.append(element("span", "", hand));
    if (amount) detail.append(element("span", "recap-award", "+" + format.format(amount) + " chips"));
    item.append(detail);
    if (cards.length) {
      const holeCards = element("div", "cards recap-cards");
      holeCards.append(...cards.map(card));
      item.append(holeCards);
    }
    if (bestFive?.length) {
      const best = element("div", "recap-best");
      const usesBoard = bestFive.every(value => review.board.includes(value));
      best.append(element("span", "", usesBoard ? "Plays the board" : "Best five"));
      const strip = element("div", "cards recap-cards");
      strip.append(...bestFive.map(value => {
        const tile = card(value);
        if (cards.includes(value)) tile.classList.add("best-hole");
        return tile;
      }));
      best.append(strip);
      item.append(best);
    }
    return item;
  }));
}

function renderScoreboard() {
  const players = state?.players.filter(player => player.stats) ?? [];
  $("scoreboard").hidden = !players.length;
  $("scoreboard-players").replaceChildren(...players.sort((a, b) => b.stats.net - a.stats.net).map(player => {
    const row = element("tr");
    const name = element("th", "", player.name);
    name.scope = "row";
    const { played, won, net } = player.stats;
    const chipChange = element("td", net > 0 ? "net-positive" : net < 0 ? "net-negative" : "",
      (net > 0 ? "+" : "") + format.format(net));
    row.append(name, element("td", "", format.format(played)), element("td", "", format.format(won)), chipChange);
    return row;
  }));
}

function renderPotBreakdown() {
  const breakdown = state?.potBreakdown;
  $("live-pots").hidden = !breakdown;
  if (!breakdown) return;
  const tiers = breakdown.matched.map((amount, index) => {
    const name = !index ? "Main pot" : breakdown.matched.length === 2 ? "Side pot" : "Side pot " + index;
    return [name, amount];
  });
  if (breakdown.unmatched) tiers.push(["Unmatched", breakdown.unmatched]);
  $("pot-tiers").replaceChildren(...tiers.map(([name, amount]) => {
    const tier = element("div", name === "Unmatched" ? "unmatched" : "");
    tier.append(element("dt", "", name), element("dd", "", format.format(amount)));
    return tier;
  }));
}

function renderPracticeDecision(allowed, player) {
  const decision = $("practice-read");
  const opponent = state.practice && state.players.find(other => other.bot);
  decision.hidden = !allowed || !opponent;
  const call = decision.hidden ? 0 : allowed.call;
  $("practice-call-odds").hidden = !call;
  $("practice-uncalled").hidden = true;
  if (decision.hidden) return;

  if (!call) {
    $("practice-read-value").textContent = "Free check";
    $("practice-read-explanation").textContent = "Checking passes the action without adding chips.";
    return;
  }

  const { potAfterCall, uncalled, breakEvenShare } = headsUpCallOdds(state.pot, player.bet, opponent.bet, call);
  const share = percent.format(breakEvenShare);
  $("practice-read-value").textContent = share + " to break even";
  $("practice-call-cost").textContent = format.format(call) + " chips";
  $("practice-call-pot").textContent = format.format(potAfterCall) + " chips";
  $("practice-call-share").textContent = share;
  $("practice-read-explanation").textContent = "If there’s no further betting, this is the average share of the pot you need to cover the call.";
  if (uncalled) {
    $("practice-uncalled").textContent = format.format(uncalled) + " unmatched chips would return to your opponent.";
    $("practice-uncalled").hidden = false;
  }
}

function restorationKey(update) {
  const restoredAt = update?.persistence?.restoredAt;
  return Number.isFinite(restoredAt) && restoredAt > 0 ? `${update.id}:${restoredAt}` : null;
}

function renderPersistence() {
  const durability = state?.persistence;
  const label = $("durability-label");
  label.hidden = !durability?.durable;
  label.title = "This host saves the table between restarts. This browser keeps your private seat key.";
  const status = $("persistence-status");
  status.hidden = !durability;
  const message = !durability ? "" : durability.durable
    ? "This table is saved by its host. Reopen its link in this browser to restore your seat while the room remains available. Keep this browser’s site data to retain your seat key."
    : "This host keeps the table only while its server is running. A host restart can remove it.";
  if (status.textContent !== message) status.textContent = message;
}

function renderSeatRecovery() {
  $("pending-seat").hidden = !pendingSeat || watching;
  $("pending-seat-message").textContent = pendingSeat
    ? `A seat request for ${pendingSeat.input.name} is unconfirmed. Recover it before creating another seat.${pendingSeatStored ? ' This request survives a reload in this tab.' : ' Browser storage is blocked; keep this tab open until recovered.'}` : "";
  $("retry-seat").disabled = busy;
  $("discard-seat").disabled = busy;
  $("show-seat-code").hidden = !(state?.index >= 0 && token);
  $("restore-seat").disabled = busy;
}

function savePendingSeat(value) {
  pendingSeat = value;
  try {
    if (value) sessionStorage.setItem(pendingSeatKey, JSON.stringify(value));
    else sessionStorage.removeItem(pendingSeatKey);
    pendingSeatStored = true;
  } catch { pendingSeatStored = false; }
  renderSeatRecovery();
}

function rememberSeat() {
  try { sessionStorage.setItem("pepe-poker:" + room, token); } catch { /* Active seat still works in memory. */ }
  if (!state.practice) {
    try { localStorage.setItem("pepe-poker:seat:" + room, token); } catch { /* Reload can use session storage. */ }
  }
  const url = new URL(location.href);
  url.searchParams.set("room", room);
  url.searchParams.delete("watch");
  history.replaceState(null, "", url);
}

function render() {
  renderPersistence();
  const seated = state?.index >= 0;
  renderSeatRecovery();
  $("turn-sound").hidden = !seated || !window.AudioContext;
  renderChat(seated && !state.practice);
  renderRecap();
  renderScoreboard();
  $("join").hidden = seated;
  if (watching && state) $("join").hidden = true;
  $("watch-status").hidden = !(watching && state);
  const seatURL = new URL(location.href); seatURL.searchParams.delete("watch");
  $("take-seat").href = seatURL.href;
  $("actions").hidden = !seated;
  $("jump-to-actions").hidden = !seated;
  $("auto-deal-label").hidden = !state?.practice;
  $("reaction-tray").hidden = !seated;
  $("emotes").hidden = !seated;
  $("emotes").disabled = missingRoom || recovering;
  if (!seated && $("emotes-dialog").open) $("emotes-dialog").close();
  $("invite").hidden = !room || missingRoom || Boolean(state?.practice);
  $("exit-practice").hidden = !state?.practice;
  $("new-table").hidden = !missingRoom;
  $("enter").disabled = missingRoom || recovering || Boolean(room && !state) || Boolean(pendingSeat);
  $("practice").disabled = Boolean(pendingSeat);
  $("enter").textContent = room ? (!state && !missingRoom ? "Connecting…" : "Join table") : "Create table";
  $("preset-label").hidden = Boolean(room);
  $("practice").hidden = Boolean(room);
  const preview = room ? undefined : TABLE_PRESETS.find(table => table.id === $("preset").value);
  const table = state?.settings ?? preview ?? DEFAULT_TABLE;
  $("stakes").textContent = `${format.format(table.smallBlind)} / ${format.format(table.bigBlind)}`;
  $("rebuy").textContent = "Rebuy · " + format.format(table.startingStack);
  const seatsTaken = state?.practice ? "Heads-up practice" : `${state?.players.length ?? 0} of 8 seats taken`;
  $("room-status").textContent = missingRoom ? "Table unavailable" :
    room && !state ? "Checking table" :
    state?.hand ? `Hand #${state.hand} · ${seatsTaken}` :
      state?.practice ? seatsTaken : `Private table · ${seatsTaken}`;
  const first = seated ? state.index : 0;
  $("seats").classList.toggle("practice-seats", Boolean(state?.practice));
  const seatCount = state?.practice ? 6 : 8;
  $("seats").classList.toggle("eight-seats", !state?.practice);
  $("seats").replaceChildren(...Array.from({ length: seatCount }, (_, offset) => {
    const index = state?.practice ? (offset === 3 ? 1 : offset === 0 ? 0 : -1) : (first + offset) % 8;
    return seat(state?.players[index], index);
  }));
  const awarded = state?.payouts?.reduce((total, payout) => total + payout.amount, 0) || 0;
  const pot = awarded || state?.pot || 0;
  const pile = element("span", "chip-pile");
  if (pot >= 20) pile.append(chip("moss"));
  if (pot >= 100) pile.append(chip("ivory"));
  pile.append(chip());
  $("pot").replaceChildren(pile, (awarded ? "Awarded " : "Pot ") + format.format(pot));
  renderPotBreakdown();
  const streets = $("streets");
  const round = ["Preflop", "Flop", "Turn", "River"].indexOf(state?.street);
  streets.hidden = !state?.hand;
  const reached = round === -1 ? Math.max(0, (state?.board.length ?? 0) - 2) : round;
  for (const [index, item] of Array.from(streets.children).entries()) {
    item.classList.toggle("played", index < reached || (round === -1 && index === reached));
    if (index === round) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  }
  $("street").hidden = !state?.result;
  if ($("street").textContent !== (state?.result ?? "")) $("street").textContent = state?.result ?? "";
  renderDealer();
  rememberTable();
  $("history").replaceChildren(...(state?.history.length ? [...state.history].reverse() : ["Hands will appear here."])
    .map(line => element("li", "", line)));
  if (!seated) {
    updateTurnCue(false);
    return;
  }
  const betweenHands = state.turn === -1;
  const ready = state.players.filter(player => !player.sittingOut && (player.stack > 0 || player.bot)).length >= 2;
  $("deal").hidden = !(betweenHands && ready && state.index === 0);
  $("review-last").hidden = !(betweenHands && state.recentHands?.length);
  $("back-to-table").hidden = !state.recentHands?.length;
  $("rebuy").hidden = !(betweenHands && state.players[state.index].stack === 0);
  const allowed = state.options;
  $("betting").hidden = !allowed;
  $("raise").hidden = $("raise-sizing").hidden = !allowed?.canRaise;
  const player = state.players[state.index];
  $("presence").hidden = Boolean(state.practice);
  $("presence").textContent = player.sittingOut ? "Return to play" : betweenHands ? "Sit out" : "Sit out next hand";
  $("call").textContent = allowed?.call ? (allowed.call === player.stack ? "Call all-in " : "Call ") + format.format(allowed.call) : "Check";
  if (allowed?.canRaise) {
    const amount = $("amount");
    amount.min = allowed.min;
    amount.max = allowed.max;
    const draftKey = [state.id, state.hand, state.street, state.index, player.bet, player.stack, allowed.min, allowed.max, allowed.call].join(":");
    if (draftKey !== raiseDraftKey) { amount.value = allowed.min; raiseDraftKey = draftKey; }
    for (const preset of ["min", "half", "pot"]) $("raise-" + preset).hidden = allowed.min === allowed.max;
  } else { $("amount").value = ""; raiseDraftKey = null; }
  renderPracticeDecision(allowed, player);
  updateRaiseLabel();
  updateClock();
}

function updateRaiseLabel() {
  const allowed = state?.options;
  const amount = $("amount");
  const openingBet = state?.street !== "Preflop" && state?.players.every(player => player.bet === 0);
  const verb = openingBet ? "Bet" : "Raise to";
  $("raise-verb").textContent = verb;
  const player = state?.players[state.index];
  const commitment = player && raiseCommitment(amount.value, player.bet, player.stack, allowed);
  const valid = amount.validity.valid && Boolean(commitment);
  const target = Number(amount.value);
  $("raise").disabled = busy || recovering || !valid;
  amount.setAttribute("aria-invalid", String(Boolean(allowed?.canRaise && !valid)));
  $("raise").textContent = !valid ? (openingBet ? "Bet" : "Raise") :
    target === allowed.max ? "All-in " + format.format(target) : verb + " " + format.format(target);
  const preview = $("raise-preview");
  preview.hidden = !allowed?.canRaise;
  preview.classList.toggle("invalid", Boolean(allowed?.canRaise && !valid));
  if (!allowed?.canRaise) {
    preview.textContent = "";
  } else if (!valid) {
    preview.textContent = "Allowed total: " + format.format(allowed.min) + "–" + format.format(allowed.max) + " chips.";
  } else {
    preview.textContent = `${commitment.allIn ? "All-in" : verb} ${format.format(target)} total · ` + format.format(commitment.added) + " chips added · " + format.format(commitment.behind) + " behind";
  }
}

function updateClock() {
  if (recovering) { updateTurnCue(false); return; }
  if (!(state?.index >= 0)) return;
  const seconds = Math.max(0, Math.ceil((state.deadline - Date.now()) / 1000));
  updateTurnCue(Boolean(state.options && seconds > 0));
  const clock = $("turn-clock");
  $("turn-time").hidden = state.turn === -1 || Boolean(state.players[state.turn]?.bot);
  clock.max = state.turnSeconds ?? TURN_SECONDS;
  clock.value = seconds;
  $("turn-time").classList.toggle("urgent", seconds <= 10);
  $("turn-seconds").textContent = seconds + "s";
  $("time-bank").hidden = !state.canExtend || seconds <= 0;
  $("actions").classList.toggle("your-turn", Boolean(state.options));
  $("waiting").textContent = state.options ? "Your turn" :
    state.turn !== -1 ? state.players[state.turn].bot ? state.players[state.turn].name + " is thinking…" :
      state.players[state.turn].name + " to act" :
    state.practice ? state.players[state.index].stack === 0 ? "Rebuy to keep practicing" : "" :
    state.players.filter(player => player.stack > 0 && !player.sittingOut).length < 2 ? "Waiting for two active players with chips" :
    state.index === 0 ? "" : "Waiting for host to deal";
  $("turn-indicator").hidden = !$("waiting").textContent;
}

async function request(path, input, seatToken = token) {
  const headers = seatToken ? { authorization: "Bearer " + seatToken } : {};
  if (input) headers["content-type"] = "application/json";
  let response;
  try {
    response = await fetch(api + path, {
      method: input ? "POST" : "GET", headers, body: input && JSON.stringify(input),
      signal: AbortSignal.timeout(8000)
    });
  } catch {
    throw Object.assign(new Error("Couldn’t reach the table. Check your connection and try again."), { connectionFailed: true });
  }
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw Object.assign(new Error("This table needs the Pepe Poker server. Start the arcade with npm run dev."), { status: response.status, unconfirmed: Boolean(input) });
  }
  let result;
  try { result = await response.json(); }
  catch { throw Object.assign(new Error("The table response was interrupted. Check the latest table state."), { unconfirmed: true, status: response.status }); }
  if (!result || typeof result !== "object" || Array.isArray(result)) {
    throw Object.assign(new Error("The table sent an incomplete response. Check the latest table state."), { unconfirmed: true, status: response.status });
  }
  if (!response.ok) throw Object.assign(new Error(typeof result.error === "string" ? result.error : "The table could not complete that request."), { status: response.status, unconfirmed: response.status >= 500 });
  return result;
}

function tableState(result, expectedRoom = room) {
  const update = result?.state;
  if (!update || typeof update.id !== "string" || !Array.isArray(update.players) ||
      !Number.isSafeInteger(update.revision) || (expectedRoom && update.id !== expectedRoom)) {
    throw Object.assign(new Error("The table sent an incomplete response. Check the latest table state."), { unconfirmed: true });
  }
  return update;
}

function resetAutoDeal() {
  autoDealAt = null;
  $("auto-deal-countdown").hidden = true;
}

async function updateAutoDeal() {
  if (!state?.practice || !$("auto-deal").checked || $("deal").hidden ||
      document.hidden || replayStep !== null || busy || recovering) {
    resetAutoDeal();
    return;
  }
  const now = Date.now();
  autoDealAt ??= now + 5000;
  const seconds = Math.ceil((autoDealAt - now) / 1000);
  if (seconds > 0) {
    $("auto-deal-countdown").textContent = "Next hand in " + seconds + "s";
    $("auto-deal-countdown").hidden = false;
    return;
  }
  resetAutoDeal();
  if (!await submit("/" + room + "/deal", {})) $("auto-deal").checked = false;
}

function showConnection(message, warning = false) {
  const status = $("table-connection");
  if (status.textContent !== message) status.textContent = message;
  status.dataset.tone = warning ? "warning" : "normal";
  $("connection-actions").hidden = !recovering && !missingRoom;
  $("retry-connection").hidden = missingRoom;
  document.querySelector(".room").classList.toggle("is-recovering", recovering);
  document.querySelector(".room").classList.toggle("is-unavailable", missingRoom);
}

function startRecovery(message) {
  pauseReplayPlayback();
  resetAutoDeal();
  updateTurnCue(false);
  recovering = true;
  $("actions").inert = true;
  $("enter").disabled = true;
  showConnection(message, true);
}

function connectionLostMessage() {
  return state?.index >= 0
    ? "Connection lost. Reconnecting automatically. The hand clock can still run while the host is online."
    : "Could not reach the table. Retrying automatically.";
}

async function poll() {
  updateClock();
  if (!room || busy || polling || missingRoom) return;
  polling = true;
  const checkedRoom = room;
  const beforeSubmission = submission;
  try {
    const update = tableState(await request("/" + checkedRoom), checkedRoom);
    if (!busy && checkedRoom === room && beforeSubmission === submission && (!state || update.revision >= state.revision)) {
      const restored = restorationKey(update);
      if (restored && restored !== seenRestoration && token && update.index >= 0) {
        showConnection(update.turn >= 0
          ? "Seat restored after host restart. Your hand and saved turn time are ready."
          : "Seat restored after host restart. Your table is ready.");
      }
      else if (!state && token && update.index >= 0) showConnection("Seat restored.");
      else if (recovering) showConnection(update.index >= 0 ? "Connection restored." : "Connected. Join when you’re ready.");
      else if (!state) showConnection("");
      seenRestoration = restored;

      const needsRender = recovering || JSON.stringify(update) !== JSON.stringify(state);
      recovering = false;
      $("connection-actions").hidden = true;
      document.querySelector(".room").classList.remove("is-recovering");
      $("actions").inert = false;
      if (needsRender) {
        state = update;
        render();
      }
    }
  } catch (error) {
    if (!busy && checkedRoom === room && beforeSubmission === submission) {
      if (error.status === 404 || error.status === 403) {
        missingRoom = true;
        recovering = false;
        $("actions").inert = false;
        // Watch is explicitly token-free. It must never delete another tab's
        // saved identity, even when a private practice table forbids watching.
        if (!watching) {
          try { localStorage.removeItem("pepe-poker:seat:" + room); } catch { /* Optional reconnect storage. */ }
          try { sessionStorage.removeItem("pepe-poker:" + room); } catch { /* Optional reconnect storage. */ }
          token = null;
        }
        state = undefined;
        showConnection(error.message, true);
        render();
      } else {
        startRecovery(error.connectionFailed ? connectionLostMessage() : error.message + " Retrying automatically.");
      }
    }
  } finally {
    polling = false;
    void updateAutoDeal();
  }
}

async function submit(path, input, receiptRecovery = false) {
  if (busy || (recovering && !receiptRecovery)) return;
  pauseReplayPlayback();
  submission += 1;
  busy = true;
  resetAutoDeal();
  for (const button of document.querySelectorAll(".controls button")) button.disabled = true;
  try {
    // A pending request may belong to a different table from the active seat.
    // Do not replace that seat or send its credential while checking a receipt.
    const result = await request(path, input, receiptRecovery ? null : token);
    const expectedRoom = receiptRecovery ? (path ? path.split('/')[1] : null) : room;
    const update = tableState(result, expectedRoom);
    if (receiptRecovery && (result.token !== input.seatKey || !(update.index >= 0))) {
      throw Object.assign(new Error("The pending seat could not be confirmed."), { unconfirmed: true });
    }
    state = update;
    if (result.token) {
      watching = missingRoom = recovering = false;
      $("actions").inert = false;
      showConnection("");
      room = state.id;
      token = result.token;
      seenRestoration = restorationKey(state);
      rememberSeat();
      if (pendingSeat?.input.seatKey === token) savePendingSeat(null);
      try {
        const player = state.players[state.index];
        localStorage.setItem(profileKey, JSON.stringify({ name: player.name, avatarId: input.avatarId }));
      } catch { /* A stored profile is optional. */ }
    }
    $("notice").textContent = "";
    render();
    return true;
  } catch (error) {
    if (pendingSeat && (path === "" || path.endsWith("/join")) && !error.connectionFailed && !error.unconfirmed && error.status >= 400 && error.status < 500) savePendingSeat(null);
    if (receiptRecovery) {
      $("notice").textContent = "Could not recover the pending seat. Your current seat is unchanged. " + error.message;
    } else if (room && (error.connectionFailed || error.unconfirmed)) {
      startRecovery(error.connectionFailed ? connectionLostMessage() : "The action could not be confirmed. Checking the latest table state.");
      $("notice").textContent = "That action is not repeated automatically. Check the table state before trying again.";
    } else {
      $("notice").textContent = error.message;
    }
    return false;
  } finally {
    busy = false;
    for (const button of document.querySelectorAll(".controls button")) button.disabled = false;
    $("enter").disabled = missingRoom || recovering || Boolean(room && !state) || Boolean(pendingSeat);
    $("practice").disabled = Boolean(pendingSeat);
    renderSeatRecovery();
    updateRaiseLabel();
  }
}

$("join").addEventListener("submit", event => {
  event.preventDefault();
  if (watching) return;
  if (pendingSeat) return;
  if (missingRoom || (room && !state)) return;
  const selected = $("avatar-options").querySelector("input:checked");
  const input = {
    name: $("name").value,
    avatarId: selected?.value ?? DEFAULT_AVATAR_ID
  };
  if (!room) {
    input.preset = $("preset").value;
    input.practice = event.submitter === $("practice");
  }
  try { input.seatKey = newSeatKey(); }
  catch { $("notice").textContent = "Seat recovery needs a secure browser connection. Open this arcade over HTTPS or localhost."; return; }
  const path = room ? "/" + room + "/join" : "";
  savePendingSeat({ path, input });
  void submit(path, input);
});
$("retry-seat").onclick = () => {
  if (busy || !pendingSeat) return;
  const attempt = pendingSeat;
  void submit(attempt.path, attempt.input, true);
};
$("discard-seat").onclick = () => {
  if (busy) return;
  savePendingSeat(null);
  $("notice").textContent = "Pending request forgotten. If it was accepted, that seat still exists; forgetting does not remove it.";
  render();
};
$("seat-recovery").onclick = () => {
  renderSeatRecovery();
  $("seat-recovery-status").textContent = "";
  $("seat-recovery-dialog").showModal();
};
$("close-seat-recovery").onclick = () => { restoreGeneration++; $("seat-recovery-dialog").close(); };
$("seat-recovery-dialog").addEventListener("keydown", event => event.stopPropagation());
$("seat-recovery-dialog").addEventListener("cancel", () => { restoreGeneration++; });
$("seat-recovery-dialog").addEventListener("close", () => {
  restoreGeneration++;
  $("seat-code").value = "";
  $("restore-seat-code").value = "";
  $("seat-code-backup").hidden = true;
  $("seat-recovery").focus({ preventScroll: true });
});
$("show-seat-code").onclick = () => {
  if (!(state?.index >= 0) || !token) return;
  $("seat-code").value = encodeSeatRecovery({ room, token });
  $("seat-code-backup").hidden = false;
};
$("copy-seat-code").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("seat-code").value);
    $("seat-recovery-status").textContent = "Private code copied. Keep it out of chats and invite links.";
  } catch {
    $("seat-code").focus(); $("seat-code").select();
    $("seat-recovery-status").textContent = "Copy the selected private code and store it securely.";
  }
};
$("restore-seat-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  let seat;
  try { seat = decodeSeatRecovery($("restore-seat-code").value); }
  catch (error) { $("seat-recovery-status").textContent = error.message; return; }
  submission++; busy = true;
  const generation = ++restoreGeneration;
  $("restore-seat").disabled = true;
  $("seat-recovery-status").textContent = "Checking your saved seat…";
  try {
    // Validate with the host before replacing this tab's private credential.
    const update = tableState(await request("/" + seat.room, undefined, seat.token), seat.room);
    if (generation !== restoreGeneration || !$("seat-recovery-dialog").open) return;
    if (!(update.index >= 0)) throw new Error("That code did not restore a seated player.");
    pauseReplayPlayback(); resetAutoDeal();
    room = seat.room; token = seat.token; state = update;
    watching = missingRoom = recovering = false;
    seenRestoration = restorationKey(state);
    $("actions").inert = false;
    rememberSeat();
    $("seat-code").value = "";
    $("seat-code-backup").hidden = true;
    $("restore-seat-code").value = "";
    $("seat-recovery-dialog").close();
    showConnection("Private seat restored. Save your recovery code somewhere private.");
    $("notice").textContent = "";
    render();
  } catch (error) {
    if (generation !== restoreGeneration || !$("seat-recovery-dialog").open) return;
    $("seat-recovery-status").textContent = error.connectionFailed
      ? "Could not reach the host. Your current seat is unchanged; try again when connected."
      : "The host could not restore that seat. Check the code and whether the table is still available.";
  } finally { busy = false; render(); }
});
$("new-table").onclick = () => {
  restoreGeneration++;
  // Changing the lobby never repeats a pending seat request.
  room = token = null;
  watching = false; state = undefined;
  missingRoom = false;
  recovering = false;
  seenRestoration = null;
  showConnection("");
  $("actions").inert = false;
  const url = new URL(location.href);
  url.searchParams.delete("room");
  url.searchParams.delete("watch");
  history.replaceState(null, "", url);
  $("notice").textContent = "";
  $("chat-text").value = "";
  $("chat-notice").textContent = "";
  render();
  $("name").focus();
};
$("connection-new-table").onclick = () => $("new-table").click();
$("retry-connection").onclick = () => { if (!polling && !busy) void poll(); };
$("amount").addEventListener("input", updateRaiseLabel);
for (const preset of ["min", "half", "pot", "max"]) {
  $("raise-" + preset).onclick = () => {
    const allowed = state?.options;
    if (!allowed?.canRaise) return;
    const committed = state.players[state.index].bet;
    $("amount").value = preset === "half" || preset === "pot"
      ? potRaiseTo(state.pot, committed, allowed, preset === "half" ? .5 : 1)
      : allowed[preset];
    updateRaiseLabel();
  };
}
for (const id of ["deal", "rebuy"]) $(id).onclick = () => submit("/" + room + "/" + id, {});
$("time-bank").textContent = "Time bank +" + TIME_BANK_SECONDS + "s";
$("time-bank").onclick = () => submit("/" + room + "/time-bank", { revision: state.revision });
$("presence").onclick = () => submit("/" + room + "/presence", {
  sittingOut: !state.players[state.index].sittingOut
});
for (const action of ["fold", "call", "raise"]) {
  $(action).onclick = () => {
    if (action === "raise" && !$("amount").reportValidity()) return;
    return submit("/" + room + "/act", { action, revision: state.revision, amount: Number($("amount").value) });
  };
}
$("invite").onclick = () => {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("room", room);
  $("invite-link").value = url.href;
  $("invite-status").textContent = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)
    ? "Open in another browser or a private window on this device to take a second seat." : "Share this link to invite another player. This browser remembers your seat.";
  $("invite-dialog").showModal();
  $("invite-link").select();
};
$("copy-invite").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("invite-link").value);
    $("invite-status").textContent = "Link copied.";
  } catch {
    $("invite-link").focus();
    $("invite-link").select();
    $("invite-status").textContent = "Copy the selected link.";
  }
};

async function sendReaction(reaction) {
  if (!(state?.index >= 0) || reacting) return;
  reacting = true;
  const buttons = $("reaction-options").querySelectorAll("button");
  for (const button of buttons) button.disabled = true;
  $("emote-status").textContent = "Sending " + reaction.label + "…";
  try {
    await request("/" + room + "/react", { reaction: reaction.id });
    if (reactionNotice && $("notice").textContent === reactionNotice) $("notice").textContent = "";
    reactionNotice = "";
    $("emote-status").textContent = reaction.label + " sent. Give it a moment before the next emote.";
    if ($("emotes-dialog").open) $("emotes-dialog").close();
    void poll();
    setTimeout(() => {
      reacting = false;
      for (const button of buttons) button.disabled = false;
      $("emote-status").textContent = "Choose an emote. The table will see it at your seat.";
    }, REACTION_COOLDOWN);
  } catch (error) {
    reacting = false;
    for (const button of buttons) button.disabled = false;
    reactionNotice = error.message;
    $("notice").textContent = reactionNotice;
    $("emote-status").textContent = reactionNotice;
  }
}

$("chat-form").addEventListener("submit", async event => {
  event.preventDefault();
  if (sendingChat || !(state?.index >= 0)) return;
  const input = $("chat-text");
  const draft = input.value;
  if (!draft.trim()) return;
  sendingChat = true;
  $("chat-send").disabled = true;
  try {
    await request("/" + room + "/chat", { text: draft });
    if (input.value === draft) input.value = "";
    $("chat-notice").textContent = "";
    void poll();
  } catch (error) {
    $("chat-notice").textContent = error.message;
  } finally {
    sendingChat = false;
    $("chat-send").disabled = false;
  }
});

for (const reaction of REACTIONS) {
  const button = element("button", "reaction-button");
  button.type = "button";
  button.append(reactionImage(reaction, "", ""), element("span", "", reaction.label));
  button.onclick = () => sendReaction(reaction);
  $("reaction-options").append(button);
}

for (const table of TABLE_PRESETS) {
  const choice = element("option", "", `${table.label} · ${table.smallBlind}/${table.bigBlind} · ${format.format(table.startingStack)} chips`);
  choice.value = table.id;
  $("preset").append(choice);
}
$("preset").addEventListener("change", render);
$("review-last").onclick = () => {
  const latest = state?.recentHands?.at(-1);
  if (!latest) return;
  pauseReplayPlayback();
  $("recap-select").value = latest.number;
  replayStep = null;
  if (state.practice) {
    $("auto-deal").checked = false;
    resetAutoDeal();
  }
  renderRecap();
  $("recap-title").focus();
};
$("back-to-table").onclick = () => {
  pauseReplayPlayback();
  const next = ["call", "deal", "review-last"].map($).find(button => button.checkVisibility());
  (next ?? $("actions")).focus();
};
function switchReviewedHand(hand, selection = hand.number) {
  pauseReplayPlayback();
  const selector = $("recap-select");
  replayStep = replayStep !== null && canReplayHand(hand) ? 0 : null;
  selector.value = replayStep === null ? selection : hand.number;
  renderRecap();
  $("recap-selection").textContent = `Reviewing hand #${hand.number}`;
}

$("recap-select").addEventListener("change", event => {
  const hand = selectedHand(state?.recentHands ?? []);
  if (hand) switchReviewedHand(hand, event.target.value);
});
$("archive-hands").addEventListener("click", event => {
  const button = event.target.closest("[data-hand]");
  const hand = state?.recentHands?.find(hand => String(hand.number) === button?.dataset.hand);
  if (hand && replayStep === null) switchReviewedHand(hand);
});
for (const [id, offset] of [["recap-older", -1], ["recap-newer", 1]]) {
  $(id).onclick = event => {
    const hands = state?.recentHands ?? [];
    const hand = hands[hands.indexOf(selectedHand(hands)) + offset];
    if (!hand) return;
    switchReviewedHand(hand);
    if (event.currentTarget.disabled) $("recap-select").focus();
  };
}
$("replay-start").onclick = () => {
  const selector = $("recap-select");
  if (!selector.value) selector.value = state.recentHands.at(-1).number;
  replayStep = 0;
  resetAutoDeal();
  renderRecap();
  $("replay-next").focus();
};
for (const [id, offset] of [["replay-prev", -1], ["replay-next", 1]]) {
  $(id).onclick = event => {
    if (event.currentTarget.getAttribute("aria-disabled") === "true") return;
    seekReplayStep(replayStep + offset);
  };
}
$("replay-play").onclick = () => {
  if (replayTimer !== null) {
    pauseReplayPlayback();
    return;
  }
  const review = selectedHand(state?.recentHands ?? []);
  if (!review || !canReplayHand(review) || replayStep === null || document.hidden) return;
  if (replayStep === review.actions.length - 1) replayStep = 0;
  scheduleReplayPlayback();
  renderRecap();
};
$("replay-speed").addEventListener("change", () => {
  if (replayTimer !== null) scheduleReplayPlayback();
});
$("replay-end").onclick = () => {
  seekReplayStep(null);
  $("replay-start").focus();
};
$("download-hand").onclick = () => {
  const hand = selectedHand(state?.recentHands ?? []);
  if (!hand) return;
  const file = new Blob([formatHandExport(hand)], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const link = element("a");
  link.href = url;
  link.download = "pepe-poker-hand-" + hand.number + ".txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("turn-sound").setAttribute("aria-pressed", String(turnSound));
$("turn-sound").onclick = async () => {
  turnSound = !turnSound;
  $("turn-sound").setAttribute("aria-pressed", String(turnSound));
  try {
    localStorage.setItem(soundKey, turnSound ? "on" : "off");
  } catch { /* The toggle still applies to this tab. */ }
  if (turnSound) {
    await enableAudio();
    playTurnSound();
  }
};
document.addEventListener("pointerdown", enableAudio);
document.addEventListener("keydown", enableAudio);
document.addEventListener("visibilitychange", updateClock);
document.addEventListener("visibilitychange", resetAutoDeal);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pauseReplayPlayback();
});
reducedMotion.addEventListener("change", event => {
  if (event.matches) stopDealerChoreography();
});
$("auto-deal").addEventListener("change", resetAutoDeal);
$("raise-sizing").open = matchMedia("(min-width: 651px)").matches;
buildAvatarPicker();
if (room) showConnection(token ? "Restoring your seat…" : "Connecting to the table…");
render();
void poll();
setInterval(poll, 1000);
