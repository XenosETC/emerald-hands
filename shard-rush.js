const canvas = document.querySelector("#rushCanvas");
const ctx = canvas.getContext("2d");

const els = {
  playFrame: document.querySelector(".rush-game"),
  startButton: document.querySelector("#startButton"),
  overlayStartButton: document.querySelector("#overlayStartButton"),
  score: document.querySelector("#scoreLabel"),
  time: document.querySelector("#timeLabel"),
  timeStatus: document.querySelector('#timeStatus'),
  sprintPhase: document.querySelector('#sprintPhase'),
  sprintClock: document.querySelector('#sprintClock'),
  sprintAnnouncement: document.querySelector('#sprintAnnouncement'),
  combo: document.querySelector("#comboLabel"),
  comboKind: document.querySelector("#comboKind"),
  rank: document.querySelector("#rankLabel"),
  rankTarget: document.querySelector("#rankTarget"),
  rankProgress: document.querySelector("#rankProgress"),
  overlay: document.querySelector("#rushOverlay"),
  overlayTitle: document.querySelector("#overlayTitle"),
  overlayText: document.querySelector("#overlayText"),
  runStats: document.querySelector("#runStats"),
  classicMode: document.querySelector("#classicMode"),
  dailyMode: document.querySelector("#dailyMode"),
  keysMode: document.querySelector("#keysMode"),
  keyPad: document.querySelector("#keyPad"),
  keyTrail: document.querySelector("#keyTrail"),
  modeLabel: document.querySelector("#modeLabel"),
  rankKind: document.querySelector("#rankKind"),
  dailyRecord: document.querySelector("#dailyRecord"),
  classicRecord: document.querySelector("#classicRecord"),
  runAdvice: document.querySelector("#runAdvice"),
  comboTarget: document.querySelector("#comboTarget"),
  dailyResult: document.querySelector("#dailyResult"),
  ghostToggle: document.querySelector("#ghostToggle"),
  ghostPace: document.querySelector("#ghostPace"),
  liveCue: document.querySelector("#rushLiveCue"),
  liveCombo: document.querySelector("#liveCombo"),
  liveGhostPace: document.querySelector("#liveGhostPace"),
};

const challenges = window.ShardRushChallenges;
const ghosts = window.ShardRushGhost;
const keyRush = window.ShardRushKeys;
let challengeStorage;
try { challengeStorage = window.localStorage; } catch { /* Challenges work without saving. */ }
let dailyBook = challenges.read(challengeStorage);
let dailyUnsaved = false;
let memoryGhost = null;
let keyBest = keyRush.best(challengeStorage);

const background = new Image();
background.src = document.querySelector("#rushArena").href;

const sprites = new Image();
sprites.src = document.querySelector("#rushSheet").href;
const fallbackLabels = { collector: "VAULT", shard: "+120", liquidity: "+360", candle: "+520", deadlp: "+440", combo: "+250", fud: "FUD", bot: "BOT" };

// Alpha bounds on the original 1254px sheet. Its drawings are not a grid.
// The guide and the moving objects must use the exact same silhouettes.
const spriteMap = {
  collector: [46, 274, 305, 287],
  shard: [429, 226, 134, 309],
  liquidity: [664, 262, 258, 267],
  candle: [1008, 174, 151, 435],
  deadlp: [40, 734, 282, 258],
  fud: [369, 722, 231, 258],
  bot: [662, 672, 244, 350],
  combo: [962, 724, 249, 259],
};

// Simulation and ghost replays always use the 1280 x 720 course. Move the
// drawing centers farther apart on tall screens without stretching the art.
const courseHeight = 720;
const screenY = y => y * canvas.height / courseHeight;
for (const icon of document.querySelectorAll?.("[data-drop]") || []) {
  const [x,y,w,h] = spriteMap[icon.dataset.drop];
  const edge = Math.max(w,h);
  icon.dataset.fallback = fallbackLabels[icon.dataset.drop];
  icon.style.setProperty("--art-sheet", `url("${sprites.src}")`);
  icon.style.setProperty("--art-width", 100*w/edge + "%");
  icon.style.setProperty("--art-height", 100*h/edge + "%");
  icon.style.setProperty("--art-size", 100*1254/w + "% " + 100*1254/h + "%");
  icon.style.setProperty("--art-position", 100*x/(1254-w) + "% " + 100*y/(1254-h) + "%");
}

const drops = [];
const feedback = [];
const keys = new Set();
const pointer = { active: false, id: null, x: canvas.width / 2 };
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
let ghostEnabled = !motionPreference.matches;
const scoreRanks = [
  { at: 0, label: "Unranked" },
  { at: 3000, label: "Retail Sprinter" },
  { at: 9000, label: "Shard Stacker" },
  { at: 18000, label: "Liquidity Runner" },
  { at: 30000, label: "Market Sage" },
  { at: 45000, label: "Emerald Storm" },
];

const state = {
  mode: "classic",
  keyResults: [],
  perfectCatches: 0,
  course: null,
  dailyTick: 0,
  dailyAccumulator: 0,
  nextDrop: 0,
  ghost: null,
  ghostTargetScore: null,
  recording: [],
  running: false,
  score: 0,
  combo: 1,
  maxCombo: 1,
  petMagnet: 0,
  streak: 0,
  cleanCatches: 0,
  hazardsHit: 0,
  missedCatches: 0,
  timeLeft: 60,
  elapsed: 0,
  spawnTimer: 0,
  lastFrame: null,
  collectorX: canvas.width / 2,
};

function duration() {
  return state.mode === "keys" ? keyRush.duration : 60;
}

function startGame() {
  if (state.running) return;
  const daily = state.mode === "daily";
  const classic = state.mode === "classic";
  document.body?.setAttribute('data-rush-running', 'true');
  if (classic) window.EmeraldArcade?.beginSession("rush", "shard-rush.html");
  const petBonus = classic ? window.ArcadePet?.activeBonus("rush") : null;
  resetInput();
  drops.length = 0;
  feedback.length = 0;
  Object.assign(state, {
    running: true,
    score: 0,
    combo: 1,
    maxCombo: 1,
    petMagnet: Number(petBonus?.magnetRadius || 0),
    streak: 0,
    cleanCatches: 0,
    hazardsHit: 0,
    missedCatches: 0,
    keyResults: [],
    perfectCatches: 0,
    timeLeft: duration(),
    sprintAnnounced: 0,
    elapsed: 0,
    spawnTimer: 0,
    lastFrame: null,
    collectorX: canvas.width / 2,
    course: daily ? challenges.course(challenges.dayKey()) : null,
    dailyTick: 0,
    dailyAccumulator: 0,
    nextDrop: 0,
    ghost: null,
    recording: [],
  });
  if (daily) {
    loadBestGhost();
    ghosts.capture(state.recording, 0, state.collectorX, state.score);
  }
  els.classicMode.disabled = true;
  els.dailyMode.disabled = true;
  els.keysMode.disabled = true;
  els.dailyResult.hidden = true;
  els.runAdvice.hidden = true;
  if (daily) spawnDailyDrops();
  showDailyRecord();
  els.overlay.classList.add("is-hidden");
  els.keyTrail.innerHTML = "";
  els.keyTrail.setAttribute("aria-label", "Key results");
  els.runStats.hidden = true;
  els.runStats.innerHTML = "";
  els.startButton.disabled = true;
  els.startButton.textContent = "Sprint in progress";
  canvas.focus({ preventScroll: true });
  els.playFrame.scrollIntoView({ block: "start", behavior: "auto" });
  updateHud();
  if (classic) window.ArcadePet?.showAssist("rush");
}

function endGame() {
  if (!state.running) return;
  // Abandoning a timed challenge never writes a completed result.
  if (state.mode !== "classic" && state.timeLeft > 0) return;
  state.running = false;
  document.body?.setAttribute('data-rush-running', 'false');
  resetInput();
  els.overlay.scrollTop = 0;
  els.runStats.hidden = false;
  els.runAdvice.hidden = false;
  els.overlay.classList.remove("is-hidden");
  els.startButton.disabled = false;
  els.startButton.textContent = "Play again";
  els.classicMode.disabled = false;
  els.dailyMode.disabled = false;
  els.keysMode.disabled = false;
  if (state.mode === "keys") {
    finishKeyRush();
  } else {
    finishSprint();
  }
  updateHud();
  els.overlayStartButton.focus({ preventScroll: true });
}

function finishKeyRush() {
  const result = keyRush.finish(challengeStorage, keyBest, state.score);
  window.ArcadeSeasons?.record("keys", state.score, {centered:state.perfectCatches, caught:state.cleanCatches});
  keyBest = result.record;
  const perfect = state.score === keyRush.maximum;
  const opened = state.score >= keyRush.unlock;
  const record = result.improved ? "New best" : `Best ${keyBest}`;
  els.overlayTitle.textContent = perfect ? "Perfect vault!" : opened ? "Vault opened!" : "Vault sealed";
  els.overlayText.textContent = `${state.score} / ${keyRush.maximum} points · ${record}${result.saved ? " on this device" : " in this tab only · Not saved"}`;
  els.overlayStartButton.textContent = "Retry Key Rush";
  els.runStats.innerHTML = `
    <div><span>${state.perfectCatches}</span><small>centered</small></div>
    <div><span>${state.cleanCatches - state.perfectCatches}</span><small>edge catches</small></div>
    <div><span>${state.missedCatches}</span><small>misses</small></div>
    <div><span>${state.hazardsHit}</span><small>trap hits</small></div>
  `;
  const tip = state.hazardsHit ? "Stay clear of the red crosses as they reach the bar."
    : state.missedCatches ? "Move into the gold lane as soon as the next key appears."
      : "Hold the bar on the narrow gold stripe for two points.";
  els.runAdvice.textContent = perfect ? "All twelve keys centered. Can you do it twice in a row?"
    : `${(opened ? keyRush.maximum : keyRush.unlock) - state.score} more to ${opened ? "perfect the route" : "open the vault"}. ${tip}`;
}

function finishSprint() {
  const rank = rankForScore(state.score);
  els.overlayTitle.textContent = state.mode === "daily" ? `${challenges.medal(state.score)} daily run` : `${rank} Run`;
  els.overlayText.textContent = `Final score: ${format(state.score)}. Max combo x${state.maxCombo}. Clean catches beat hazard hits every time.`;
  els.runStats.innerHTML = `
    <div><span>${format(state.score)}</span><small>score</small></div>
    <div><span>x${state.maxCombo}</span><small>max combo</small></div>
    <div><span>${state.cleanCatches}</span><small>clean catches</small></div>
    <div><span>${state.hazardsHit}</span><small>hazards hit</small></div>
    <div><span>${state.missedCatches}</span><small>rewards missed</small></div>
  `;
  els.runAdvice.textContent = runAdvice();
  els.overlayStartButton.textContent = state.mode === "daily" ? "Retry daily vault" : "Play again";
  if (state.mode === "daily") {
    const result = challenges.complete(challengeStorage, dailyBook, state.course.day, state.score);
    dailyBook = result.data;
    dailyUnsaved = !result.saved;
    let ghostNotice = "";
    if (state.score === result.result.score) {
      const oldGhost = ghosts.read(challengeStorage, state.course.day, state.score, state.course.version);
      if (!oldGhost) {
        if (!ghosts.matches(memoryGhost, state.course.day, state.score, state.course.version)) {
          memoryGhost = ghosts.sanitize({ version: 1, courseVersion: state.course.version, day: state.course.day, score: state.score, samples: state.recording });
        }
        if (memoryGhost) ghostNotice = ghosts.write(challengeStorage, memoryGhost)
          ? " Your best-run ghost is ready for the next attempt."
          : " Best-run ghost kept in this tab only; replay could not be saved.";
      }
    }
    const difference = result.previous ? state.score - result.previous.score : null;
    const comparison = difference === null ? "Your first completed run today."
      : difference > 0 ? `New daily best! +${difference.toLocaleString()} over your previous best.`
      : difference === 0 ? "You matched your daily best."
      : `${Math.abs(difference).toLocaleString()} below your daily best. Learn the route and try again.`;
    els.dailyResult.textContent = `${state.course.day} · ${comparison} ${result.saved ? "Saved on this device." : "Not saved: browser storage unavailable. Kept in this tab only."}${ghostNotice}`;
    els.dailyResult.hidden = false;
    loadBestGhost();
    showDailyRecord();
  } else {
    window.EmeraldArcade?.recordAndNotify("rush", { score: state.score, rank, combo: state.maxCombo, played: true });
    showClassicRecord();
  }
}

function runAdvice() {
  const targets = state.mode === 'daily' ? challenges.medals.map(item => ({at:item.score,label:item.name})) : scoreRanks;
  const next = targets.find(target => target.at > state.score);
  const goal = next ? `${(next.at-state.score).toLocaleString()} more points to ${next.label}.` : 'Top target reached. Try to beat this score.';
  const tip = state.hazardsHit > 0 && state.hazardsHit >= state.missedCatches
    ? 'Give FUD and bots room: each hit costs points and resets your combo.'
    : state.missedCatches > 0
      ? 'Follow reachable rewards instead of chasing every lane. A missed reward resets your combo.'
      : state.cleanCatches === 0
        ? 'Move the vault under falling rewards. Start with emerald shards, then seek candle and combo boosts.'
        : 'Clean run! Chain six catches or seek candle and combo drops to build toward x8.';
  return `${tip} ${goal}`;
}

function showClassicRecord() {
  els.classicRecord.hidden = state.mode !== 'classic';
  if (els.classicRecord.hidden) return;
  try {
    const best = window.EmeraldArcade?.load?.()?.best?.rush;
    els.classicRecord.textContent = best && Number.isFinite(best.score) && best.score > 0
      ? `Classic best: ${Math.round(best.score).toLocaleString()} · ${rankForScore(best.score)}`
      : 'Classic best: no completed score yet';
  } catch { els.classicRecord.textContent = 'Classic record unavailable; you can still play.'; }
}

function rankForScore(score) {
  let label = scoreRanks[0].label;
  for (const rank of scoreRanks) {
    if (score < rank.at) break;
    label = rank.label;
  }
  return label;
}

function spawnDrop() {
  const roll = Math.random();
  let type = "shard";
  if (roll > 0.9) type = "combo";
  else if (roll > 0.78) type = "candle";
  else if (roll > 0.62) type = "liquidity";
  else if (roll > 0.49) type = "deadlp";
  else if (roll < 0.16) type = "fud";
  else if (roll < 0.27) type = "bot";

  const laneWidth = canvas.width / 5;
  const lane = Math.floor(Math.random() * 5);
  const x = laneWidth * lane + laneWidth * (0.25 + Math.random() * 0.5);
  const hazard = type === "fud" || type === "bot";
  drops.push({
    type,
    x,
    y: -70,
    size: hazard ? 70 : 62,
    speed: 170 + Math.random() * 120 + state.elapsed * 2.3,
    spin: Math.random() * Math.PI,
  });
}

function spawnDailyDrops() {
  while (state.nextDrop < state.course.drops.length && state.course.drops[state.nextDrop].tick <= state.dailyTick) {
    const planned = state.course.drops[state.nextDrop++];
    drops.push({ ...planned, y: -70, size: isHazard(planned.type) ? 70 : 62 });
  }
}

function update(delta) {
  if (!state.running) return;
  if (state.mode === "classic") { updateRun(delta); return; }
  // Daily Vault and Key Rush share the same deterministic clock. Paused
  // frames are already withheld by the shared runtime.
  state.dailyAccumulator += Math.max(0, delta);
  while (state.running && state.dailyAccumulator + 1e-9 >= 1 / 120) {
    state.dailyAccumulator = Math.max(0, state.dailyAccumulator - 1 / 120);
    state.dailyTick += 1;
    updateRun(1 / 120);
  }
  updateHud();
}

function updateRun(delta) {
  if (!state.running) return;

  state.elapsed = state.mode === "classic" ? state.elapsed + delta : state.dailyTick / 120;
  state.timeLeft = Math.max(0, duration() - state.elapsed);
  if (state.mode === "daily") {
    spawnDailyDrops();
  } else if (state.mode === "classic") {
    state.spawnTimer -= delta;
    if (state.spawnTimer <= 0) {
      spawnDrop();
      state.spawnTimer = Math.max(0.18, 0.62 - state.elapsed * 0.006);
    }
  }

  const moveSpeed = 760;
  if (keys.has("arrowleft") || keys.has("a")) state.collectorX -= moveSpeed * delta;
  if (keys.has("arrowright") || keys.has("d")) state.collectorX += moveSpeed * delta;
  if (pointer.active) state.collectorX += (pointer.x - state.collectorX) * Math.min(1, delta * 10);
  state.collectorX = clamp(state.collectorX, 105, canvas.width - 105);

  if (state.mode === "keys") {
    const round = keyRush.rounds[state.keyResults.length];
    if (round && state.dailyTick === round.end) resolveKey(round);
    if (state.timeLeft <= 0) endGame();
    return;
  }

  const collectorY = courseHeight - 88;
  for (let i = drops.length - 1; i >= 0; i -= 1) {
    const drop = drops[i];
    drop.y += drop.speed * delta;
    drop.spin += delta * 2.2;

    const dx = Math.abs(drop.x - state.collectorX);
    const dy = Math.abs(drop.y - collectorY);
    const catchRadius = 78 + (isHazard(drop.type) ? 0 : state.petMagnet);
    if (dx < catchRadius && dy < 58 + (isHazard(drop.type) ? 0 : state.petMagnet * 0.35)) {
      if (!isHazard(drop.type) && state.petMagnet > 0 && (dx >= 78 || dy >= 58)) {
        window.ArcadePet?.showAssist("rush", true);
      }
      collect(drop);
      drops.splice(i, 1);
    } else if (drop.y > courseHeight + 90) {
      drops.splice(i, 1);
      if (!isHazard(drop.type)) {
        state.missedCatches += 1;
        if (state.combo > 1) addFeedback("MISSED · COMBO RESET", state.collectorX, "miss");
        breakCombo();
      }
    }
  }

  if (state.mode === "daily") ghosts.capture(state.recording, state.dailyTick, state.collectorX, state.score);
  if (state.timeLeft <= 0) endGame();
  if (state.mode !== "daily") updateHud();
}

function resolveKey(round) {
  const value = keyRush.points(round, state.collectorX);
  const loss = value < 0 && state.score > 0;
  state.score = Math.max(0, state.score + value);
  state.keyResults.push(value);
  if (value > 0) state.cleanCatches += 1;
  if (value === 2) state.perfectCatches += 1;
  if (value === 0) state.missedCatches += 1;
  if (value === -1) state.hazardsHit += 1;
  const label = value === 2 ? "CENTER +2" : value === 1 ? "EDGE +1" : value === 0 ? "MISS" : loss ? "TRAP −1" : "TRAP";
  addFeedback(label, state.collectorX, value > 0 ? "catch" : value === 0 ? "miss" : "hazard");
  els.keyTrail.innerHTML = state.keyResults.map(result => {
    const symbol = result === -1 ? "×" : result === 0 ? "–" : result;
    return `<span data-value="${result}">${symbol}</span>`;
  }).join("");
  els.keyTrail.setAttribute("aria-label", `Key ${state.keyResults.length}. ${label}. Score ${state.score}.`);
}

function collect(drop) {
  if (isHazard(drop.type)) {
    const previousScore = state.score;
    state.score = Math.max(0, state.score - (drop.type === "bot" ? 900 : 650));
    state.hazardsHit += 1;
    const loss = previousScore - state.score;
    addFeedback(`${drop.type === "bot" ? "BOT" : "FUD"} HIT${loss ? ` −${loss}` : ""}`, drop.x, "hazard", "COMBO RESET");
    breakCombo();
    return;
  }

  const values = { shard: 120, liquidity: 360, candle: 520, deadlp: 440, combo: 250 };
  const gained = Math.round(values[drop.type] * state.combo);
  const previousCombo = state.combo;
  state.score += gained;
  state.streak += 1;
  state.cleanCatches += 1;
  if (drop.type === "combo" || drop.type === "candle" || state.streak % 6 === 0) {
    state.combo = Math.min(8, state.combo + 1);
    state.maxCombo = Math.max(state.maxCombo, state.combo);
  }
  addFeedback(`+${gained}`, drop.x, "catch", state.combo > previousCombo ? `COMBO x${state.combo}` : "");
}

function addFeedback(text, x, kind, detail = "") {
  feedback.push({ text, x: clamp(x, 170, canvas.width - 170), kind, detail, age: 0, duration: 1.1 });
  if (feedback.length > 12) feedback.shift();
}

function updateFeedback(delta) {
  for (let i = feedback.length - 1; i >= 0; i -= 1) {
    feedback[i].age += delta;
    if (feedback[i].age >= feedback[i].duration) feedback.splice(i, 1);
  }
}

function breakCombo() {
  state.combo = 1;
  state.streak = 0;
}

function isHazard(type) {
  return type === "fud" || type === "bot";
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawCover(background, 0, 0, canvas.width, canvas.height);
  drawLaneGlow();
  if (state.mode === "keys") {
    keyRush.draw(ctx, keyRush.rounds[state.keyResults.length], state.dailyTick, state.collectorX, canvas.height);
  }

  for (const drop of drops) {
    drawSprite(drop.type, drop.x, screenY(drop.y), drop.size, drop.spin);
  }

  drawGhost();
  drawSprite("collector", state.collectorX, screenY(640), 146, 0);
  drawFeedback();
}

function drawFeedback() {
  ctx.save();
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  for (const effect of feedback) {
    const progress = effect.age / effect.duration;
    const y = screenY(545) - (motionPreference.matches ? 0 : progress * 52);
    const color = effect.kind === "hazard" ? "#ffaaa0" : effect.kind === "miss" ? "#ffe0a1" : "#b5ffd8";
    ctx.globalAlpha = motionPreference.matches ? 1 : Math.min(1, (1 - progress) * 3);
    ctx.strokeStyle = "#03110d";
    ctx.lineWidth = 6;
    ctx.fillStyle = color;
    ctx.font = state.mode === "keys" ? "900 44px system-ui, sans-serif" : "800 28px system-ui, sans-serif";
    ctx.strokeText(effect.text, effect.x, y);
    ctx.fillText(effect.text, effect.x, y);
    if (effect.detail) {
      ctx.font = "700 18px system-ui, sans-serif";
      ctx.strokeText(effect.detail, effect.x, y + 25);
      ctx.fillText(effect.detail, effect.x, y + 25);
    }
    if (!motionPreference.matches && effect.kind !== "miss" && progress < 0.45) {
      ctx.globalAlpha *= 1 - progress / 0.45;
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(effect.x, screenY(632), 28 + progress * 100, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGhost() {
  if (state.mode !== "daily" || !state.running || !ghostEnabled || !state.ghost) return;
  const point = ghosts.at(state.ghost, state.dailyTick);
  const y = screenY(640);
  ctx.save();
  ctx.globalAlpha = 0.32;
  drawSprite("collector", point.x, y, 146, 0);
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = "#f1d59d";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(point.x - 75, y - 70, 150, 140);
  ctx.setLineDash([]);
  ctx.textAlign = "center";
  ctx.font = "800 18px system-ui, sans-serif";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#07170e";
  ctx.fillStyle = "#ffe6b5";
  ctx.strokeText("BEST", point.x, y - 80);
  ctx.fillText("BEST", point.x, y - 80);
  ctx.restore();
}

function drawCover(img, x, y, w, h) {
  if (!img.complete || img.naturalWidth === 0) {
    ctx.fillStyle = "#041714";
    ctx.fillRect(x, y, w, h);
    // A dim vault dial and guide rails keep the lanes legible on a slow load.
    ctx.save();
    ctx.translate(w / 2, h * .34);
    ctx.strokeStyle = "#0d3e34";
    ctx.lineWidth = 3;
    for (const radius of [112, 136, 215, 232]) {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = "#145143";
    for (let tick = 0; tick < 48; tick++) {
      ctx.fillRect(-2, 170, 4, tick % 4 ? 12 : 34);
      ctx.rotate(Math.PI / 24);
    }
    ctx.restore();
    ctx.fillStyle = "#0b3028";
    ctx.fillRect(x, screenY(570), w, h - screenY(570));
    ctx.fillStyle = "#267a60";
    ctx.fillRect(x, screenY(570), w, 3);
    return;
  }
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = (img.naturalHeight - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  // Fade out the painted vault behind the collector before the catch rail.
  // A gradual fade keeps the floor continuous in the portrait crop.
  ctx.fillStyle = "#00141246";
  ctx.fillRect(x, y, w, h);
  const floor = ctx.createLinearGradient(0, screenY(455), 0, h);
  floor.addColorStop(0, "#00141200");
  floor.addColorStop(.45, "#001413ee");
  floor.addColorStop(1, "#041914da");
  ctx.fillStyle = floor;
  ctx.fillRect(x, screenY(455), w, h - screenY(455));
  ctx.fillStyle = "#47e8af6e";
  ctx.fillRect(x, screenY(570), w, 2);
  for (let i = 0; i < 5; i++) {
    ctx.fillRect((i + .5) * w / 5 - 18, screenY(570), 36, 5);
  }
}

function drawLaneGlow() {
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = "#23f09c";
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i += 1) {
    const x = (canvas.width / 5) * i;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, screenY(570));
    ctx.stroke();
  }
  ctx.restore();
}

function drawSprite(type, x, y, size, rotation) {
  // Loading or unavailable art must never hide objects that still collide.
  if (!sprites.complete || sprites.naturalWidth === 0) {
    drawFallbackSprite(type, x, y, size);
    return;
  }
  const [sx,sy,w,h] = spriteMap[type];
  const collector = type === "collector";
  const hazard = isHazard(type);
  const color = hazard ? "#ff5851" : type === "combo" ? "#ffd863" : "#65ffc1";
  const scale = (collector ? size : size * (h > w * 2 ? 1.42 : 1.12)) / Math.max(w,h);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(motionPreference.matches ? 0 : rotation * 0.08);
  ctx.beginPath();
  // The octagonal warning rim is legible even without the red tint.
  if (hazard) {
    for (let corner = 0; corner < 8; corner++) {
      const a = (corner + .5) * Math.PI / 4;
      ctx.lineTo(size * .7 * Math.cos(a), size * .7 * Math.sin(a));
    }
    ctx.closePath();
  } else {
    ctx.arc(0, 0, size * (collector ? .5 : .66), 0, 2*Math.PI);
  }
  ctx.fillStyle = hazard ? "#350811ed" : "#021716e0";
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = collector ? 4 : 3;
  ctx.stroke();
  ctx.shadowColor = color;
  ctx.shadowBlur = 10;
  ctx.drawImage(sprites, sx, sy, w, h, -w*scale/2, -h*scale/2, w*scale, h*scale);
  ctx.restore();
}

function drawFallbackSprite(type, x, y, size) {
  const hazard = isHazard(type);
  const collector = type === "collector";
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = collector ? "#153e30" : hazard ? "#4d151d" : "#12462d";
  ctx.strokeStyle = hazard ? "#ff8b91" : "#97ffd0";
  ctx.lineWidth = 4;
  ctx.beginPath();
  if (collector) {
    ctx.rect(-size * 0.46, -size * 0.34, size * 0.92, size * 0.68);
  } else if (hazard) {
    ctx.moveTo(0, -size / 2);
    ctx.lineTo(size / 2, size * 0.42);
    ctx.lineTo(-size / 2, size * 0.42);
    ctx.closePath();
  } else {
    ctx.moveTo(0, -size / 2);
    ctx.lineTo(size / 2, 0);
    ctx.lineTo(0, size / 2);
    ctx.lineTo(-size / 2, 0);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hazard ? "#ffe3e5" : "#d2ffe7";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `800 ${collector ? 24 : 16}px system-ui, sans-serif`;
  ctx.fillText(fallbackLabels[type] || "+", 0, hazard ? size * 0.13 : 0);
  ctx.restore();
}

function updateKeyHud() {
  const round = keyRush.rounds[state.keyResults.length];
  els.combo.textContent = state.perfectCatches;
  els.rank.textContent = `${state.cleanCatches}/${keyRush.rounds.length}`;
  els.rankKind.textContent = "keys";
  const goal = state.score === keyRush.maximum ? "Perfect vault"
    : state.score >= keyRush.unlock ? round ? "Hold 16 to open" : "Vault opened" : `${keyRush.unlock - state.score} to open`;
  const best = keyBest === null ? "" : ` · Best ${keyBest}`;
  els.rankTarget.textContent = `Wave ${round?.wave || 3}/3 · ${goal}${best}`;
  els.rankProgress.max = keyRush.maximum;
  els.rankProgress.value = state.score;
  els.rankProgress.setAttribute("aria-label", "Points toward perfect vault");
  els.comboTarget.textContent = "Center +2 · Edge +1 · Red trap −1 · 16 points to open the vault";
  els.liveGhostPace.hidden = true;
  let cue = "All keys resolved";
  if (round) {
    const value = keyRush.points(round, state.collectorX);
    const aim = value === 2 ? "Centered +2" : value === 1 ? "Edge +1" : value === -1 ? "Trap!" : "Aim for gold";
    cue = `Key ${state.keyResults.length + 1}/${keyRush.rounds.length} · ${aim}`;
  }
  if (els.liveCombo.textContent !== cue) els.liveCombo.textContent = cue;
}

function updateHud() {
  els.keyPad.style?.setProperty("--aim", `${100 * state.collectorX / canvas.width}%`);
  const keysMode = state.mode === "keys";
  const finalSprint = state.running && state.timeLeft > 0 && state.timeLeft <= 10;
  els.timeStatus.classList.toggle('is-final-sprint', finalSprint);
  els.sprintPhase.textContent = finalSprint ? 'FINAL SPRINT' : 'seconds';
  els.sprintClock.max = duration();
  els.sprintClock.value = Math.max(0, Math.min(duration(), state.timeLeft));
  const cue = finalSprint ? state.timeLeft <= 5 ? 5 : 10 : 0;
  if (cue && cue !== state.sprintAnnounced) {
    state.sprintAnnounced = cue;
    els.sprintAnnouncement.textContent = keysMode ? `${cue} seconds left. Center the gold keys.`
      : `${cue} seconds left. Final sprint: catch rewards and avoid red hazards.`;
  }
  if (!state.running || state.timeLeft > 10) {
    state.sprintAnnounced = 0; els.sprintAnnouncement.textContent = '';
  }
  els.score.textContent = format(state.score);
  els.time.textContent = Math.ceil(state.timeLeft);
  updateGhostHud();
  els.liveCue.hidden = !state.running;
  els.keyTrail.hidden = !keysMode;
  if (keysMode) {
    updateKeyHud();
    return;
  }
  els.combo.textContent = `x${state.combo}`;
  els.comboTarget.textContent = !state.running
    ? 'Six clean catches raise your combo. Candle and combo drops boost it immediately.'
    : state.combo >= 8 ? 'x8 maximum · Keep catching rewards and avoid hazards'
      : `${6 - state.streak % 6} clean catches to the next combo · Candle / combo drops boost it now`;
  const daily = state.mode === "daily";
  els.rank.textContent = daily ? challenges.medal(state.score) : rankForScore(state.score);
  els.rankKind.textContent = daily ? "medal" : "rank";
  const targets = daily ? challenges.medals.map(item => ({ at: item.score, label: item.name })) : scoreRanks;
  const next = targets.find(rank => rank.at > state.score);
  const target = next || targets[targets.length - 1];
  els.rankTarget.textContent = next
    ? `${(next.at - state.score).toLocaleString()} to ${next.label}`
    : daily ? "Gold reached · Push for your daily best" : "Top rank reached · Emerald Storm";
  if (daily) els.rankTarget.textContent = `Wave ${Math.min(3, Math.floor(state.elapsed / 20) + 1)}/3 · ${els.rankTarget.textContent}`;
  els.rankProgress.max = target.at;
  els.rankProgress.value = Math.min(state.score, target.at);
  els.rankProgress.setAttribute("aria-label", `Score toward ${target.label}`);
  const liveCombo = state.combo >= 8 ? 'Combo x8 · Maximum multiplier'
    : `Combo x${state.combo} · ${6 - state.streak % 6} clean catches to next`;
  if (els.liveCombo.textContent !== liveCombo) els.liveCombo.textContent = liveCombo;
  els.liveGhostPace.hidden = !daily;
}

function loop(now) {
  // Shared pause removes suspended time from RAF timestamps. Keep the baseline
  // in that same clock, including when a new sprint starts after an earlier pause.
  const frameLimit = state.mode === "classic" ? 0.033 : 0.1;
  const delta = state.lastFrame === null ? 0 : Math.max(0, Math.min(frameLimit, (now - state.lastFrame) / 1000));
  state.lastFrame = now;
  updateFeedback(delta);
  update(delta);
  draw();
  requestAnimationFrame(loop);
}

function canvasX(clientX) {
  const rect = canvas.getBoundingClientRect();
  return ((clientX - rect.left) / rect.width) * canvas.width;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function format(value) {
  if (value < 1000) return Math.round(value).toLocaleString();
  if (value < 1000000) return `${(value / 1000).toFixed(value < 10000 ? 1 : 0)}K`;
  return `${(value / 1000000).toFixed(1)}M`;
}

els.startButton.addEventListener("click", startGame);
els.overlayStartButton.addEventListener("click", startGame);

function loadBestGhost() {
  const day = state.course?.day || challenges.dayKey();
  const version = state.course?.version || 1;
  const freshBook = challenges.read(challengeStorage);
  const saved = challenges.best(freshBook, day);
  const local = challenges.best(dailyBook, day);
  const best = saved && (!local || saved.score >= local.score) ? saved : local;
  // Read fresh records at a run boundary, never swap an opponent mid-run.
  if (best === saved && saved) dailyBook = freshBook;
  state.ghostTargetScore = best?.score ?? null;
  state.ghost = best ? ghosts.read(challengeStorage, day, best.score, version) : null;
  if (!state.ghost && best && ghosts.matches(memoryGhost, day, best.score, version)) state.ghost = memoryGhost;
}

function updateGhostHud() {
  const daily = state.mode === "daily";
  els.ghostToggle.hidden = !daily;
  els.ghostPace.hidden = !daily;
  if (!daily) return;
  els.ghostToggle.disabled = !state.ghost;
  els.ghostToggle.textContent = state.ghost ? `Ghost ${ghostEnabled ? "on" : "off"}` : "Best ghost";
  els.ghostToggle.setAttribute("aria-pressed", String(!!state.ghost && ghostEnabled));
  let pace = "level";
  let text;
  if (!state.ghost) {
    text = state.ghostTargetScore === null
      ? "Finish a run to create your best ghost."
      : `Match or beat ${state.ghostTargetScore.toLocaleString()} to create a ghost.`;
  } else if (!ghostEnabled) {
    text = `Best ghost ready · ${state.ghost.score.toLocaleString()} · Hidden`;
  } else if (!state.running) {
    text = `Best ghost ready · ${state.ghost.score.toLocaleString()} · Race it on your next run`;
  } else {
    const difference = state.score - ghosts.at(state.ghost, state.dailyTick).score;
    pace = difference > 0 ? "ahead" : difference < 0 ? "behind" : "level";
    text = difference ? `${Math.abs(difference).toLocaleString()} ${difference > 0 ? "ahead of" : "behind"} best ghost` : "Level with best ghost";
  }
  if (els.ghostPace.textContent !== text) els.ghostPace.textContent = text;
  els.ghostPace.setAttribute("data-pace", pace);
  if (els.liveGhostPace.textContent !== text) els.liveGhostPace.textContent = text;
  els.liveGhostPace.setAttribute("data-pace", pace);
}

els.ghostToggle.addEventListener("click", () => {
  if (state.mode !== "daily" || !state.ghost) return;
  ghostEnabled = !ghostEnabled;
  updateGhostHud();
  draw();
  if (state.running) canvas.focus({ preventScroll: true });
});

function showDailyRecord() {
  els.dailyRecord.hidden = state.mode !== "daily";
  if (state.mode !== "daily") return;
  const day = state.course?.day || challenges.dayKey();
  const record = challenges.best(dailyBook, day);
  els.modeLabel.textContent = `Daily vault · ${day}`;
  els.dailyRecord.textContent = `${day} UTC · ${record ? `Best ${record.score.toLocaleString()} · ${challenges.medal(record.score)} · ${record.attempts} completed` : "No completed runs yet"}${dailyUnsaved ? " · Not saved" : ""}`;
}

function selectMode(mode) {
  if (state.running || !["classic", "daily", "keys"].includes(mode)) return;
  resetInput();
  state.mode = mode;
  document.body?.setAttribute("data-rush-mode", mode);
  try {
    const url = new URL(window.location.href);
    if (mode === "classic") url.searchParams.delete("mode"); else url.searchParams.set("mode", mode);
    window.history.replaceState(null, "", url);
  } catch { /* A file preview can still select its mode. */ }
  window.dispatchEvent?.(new Event("arcade:modechange"));
  state.course = null;
  state.ghost = null; state.recording = []; state.dailyTick = 0;
  if (mode === "daily") loadBestGhost();
  state.score = 0; state.combo = 1; state.maxCombo = 1; state.timeLeft = duration(); state.elapsed = 0;
  state.keyResults = []; state.perfectCatches = 0; state.cleanCatches = 0; state.collectorX = canvas.width / 2;
  drops.length = 0; feedback.length = 0;
  els.classicMode.setAttribute("aria-pressed", String(mode === "classic"));
  els.dailyMode.setAttribute("aria-pressed", String(mode === "daily"));
  els.keysMode.setAttribute("aria-pressed", String(mode === "keys"));
  els.comboKind.textContent = mode === "keys" ? "centered" : "combo";
  els.modeLabel.textContent = mode === "daily" ? "Daily Vault" : "Market Sprint";
  els.overlayTitle.textContent = mode === "daily" ? "Learn the route. Earn your medal." : "Catch the green. Dodge the red.";
  els.overlayText.textContent = mode === "daily"
    ? "The same 60-second course on every retry today. Follow the green trail through three faster waves. Bronze 3,000 · Silver 9,000 · Gold 18,000. Standard collector; no pet bonus."
    : "Drag the vault or use arrow keys / A and D. Chain six catches to raise your combo. Candle and combo drops give an instant boost; missed catches and red hazards reset your streak.";
  els.overlayStartButton.textContent = mode === "daily" ? "Start daily vault" : "Start 60s Sprint";
  if (mode === "keys") {
    els.modeLabel.textContent = "Key Rush · 30 seconds";
    els.overlayTitle.textContent = "Open the vault";
    els.overlayText.textContent = "Drag or use ← → to line up 12 gold keys as they reach the bar. Center +2, edge +1, red trap −1. Finish with 16 points to open the vault.";
    els.overlayStartButton.textContent = "Start Key Rush";
  }
  els.startButton.textContent = els.overlayStartButton.textContent;
  els.runStats.hidden = true; els.dailyResult.hidden = true;
  els.runAdvice.hidden = true;
  els.overlay.classList.remove("is-hidden");
  els.overlay.scrollTop = 0;
  showDailyRecord(); showClassicRecord(); updateHud(); draw();
}
els.classicMode.addEventListener("click", () => selectMode("classic"));
els.dailyMode.addEventListener("click", () => selectMode("daily"));
els.keysMode.addEventListener("click", () => selectMode("keys"));

function releasePointer() {
  const id = pointer.id;
  pointer.active = false;
  pointer.id = null;
  if (id !== null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
}

function resetInput() {
  keys.clear();
  releasePointer();
}

function isInteractiveTarget(target) {
  return target?.isContentEditable || target?.closest?.("button, a, input, textarea, select");
}

window.addEventListener("keydown", (event) => {
  if (isInteractiveTarget(event.target) || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (["arrowleft", "arrowright", "a", "d"].includes(key) && state.running) {
    event.preventDefault();
    if (window.EmeraldArcade?.isPaused?.()) return;
    releasePointer();
    keys.add(key);
  }
  if (key === " " && !state.running && !event.repeat) {
    event.preventDefault();
    startGame();
  }
});

window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener("blur", resetInput);
window.addEventListener("emeraldarcade:pause", resetInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetInput();
});

function beginDrag(event) {
  if (!state.running || window.EmeraldArcade?.isPaused?.() || event.isPrimary === false || event.button !== 0) return;
  event.preventDefault();
  keys.clear();
  canvas.focus({ preventScroll: true });
  pointer.active = true;
  pointer.id = event.pointerId;
  pointer.x = canvasX(event.clientX);
  canvas.setPointerCapture(event.pointerId);
}

canvas.addEventListener("pointerdown", beginDrag);
els.keyPad.addEventListener("pointerdown", beginDrag);

canvas.addEventListener("pointermove", (event) => {
  if (pointer.active && event.pointerId === pointer.id) pointer.x = canvasX(event.clientX);
});

for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerId === pointer.id) releasePointer();
  });
}

canvas.addEventListener("arcade:resize", draw);
background.addEventListener("load", draw);
sprites.addEventListener("load", draw);
sprites.addEventListener("error", () => document.body.classList.add("rush-art-unavailable"));
const requestedMode = new URLSearchParams(window.location?.search || "").get("mode");
selectMode(requestedMode === "daily" || requestedMode === "keys" ? requestedMode : "classic");
requestAnimationFrame(loop);
