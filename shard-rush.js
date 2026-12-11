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
  rank: document.querySelector("#rankLabel"),
  rankTarget: document.querySelector("#rankTarget"),
  rankProgress: document.querySelector("#rankProgress"),
  overlay: document.querySelector("#rushOverlay"),
  overlayTitle: document.querySelector("#overlayTitle"),
  overlayText: document.querySelector("#overlayText"),
  runStats: document.querySelector("#runStats"),
  classicMode: document.querySelector("#classicMode"),
  dailyMode: document.querySelector("#dailyMode"),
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
let challengeStorage;
try { challengeStorage = window.localStorage; } catch { /* Daily runs work without saving. */ }
let dailyBook = challenges.read(challengeStorage);
let dailyUnsaved = false;
let memoryGhost = null;

const background = new Image();
background.src = "assets/shard-rush/arena-background.png";

const sprites = new Image();
sprites.src = "assets/shard-rush/sprite-sheet.png";

const spriteMap = {
  collector: { col: 0, row: 0 },
  shard: { col: 1, row: 0 },
  liquidity: { col: 2, row: 0 },
  candle: { col: 3, row: 0 },
  deadlp: { col: 0, row: 1 },
  fud: { col: 1, row: 1 },
  bot: { col: 2, row: 1 },
  combo: { col: 3, row: 1 },
};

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

function startGame() {
  if (state.running) return;
  const daily = state.mode === "daily";
  document.body?.setAttribute('data-rush-running', 'true');
  if (!daily) window.EmeraldArcade?.beginSession("rush", "shard-rush.html");
  const petBonus = daily ? null : window.ArcadePet?.activeBonus("rush");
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
    timeLeft: 60,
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
  els.dailyResult.hidden = true;
  els.runAdvice.hidden = true;
  if (daily) spawnDailyDrops();
  showDailyRecord();
  els.overlay.classList.add("is-hidden");
  els.runStats.hidden = true;
  els.runStats.innerHTML = "";
  els.startButton.disabled = true;
  els.startButton.textContent = "Sprint in progress";
  canvas.focus({ preventScroll: true });
  els.playFrame.scrollIntoView({ block: "start", behavior: "auto" });
  updateHud();
  if (!daily) window.ArcadePet?.showAssist("rush");
}

function endGame() {
  if (!state.running) return;
  // Abandoning/reloading a daily attempt never writes a completed result.
  if (state.mode === "daily" && state.timeLeft > 0) return;
  state.running = false;
  document.body?.setAttribute('data-rush-running', 'false');
  resetInput();
  const rank = rankForScore(state.score);
  els.overlayTitle.textContent = state.mode === "daily" ? `${challenges.medal(state.score)} daily run` : `${rank} Run`;
  els.overlayText.textContent = `Final score: ${format(state.score)}. Max combo x${state.maxCombo}. Clean catches beat hazard hits every time.`;
  els.runStats.hidden = false;
  els.runStats.innerHTML = `
    <div><span>${format(state.score)}</span><small>score</small></div>
    <div><span>x${state.maxCombo}</span><small>max combo</small></div>
    <div><span>${state.cleanCatches}</span><small>clean catches</small></div>
    <div><span>${state.hazardsHit}</span><small>hazards hit</small></div>
    <div><span>${state.missedCatches}</span><small>rewards missed</small></div>
  `;
  els.runAdvice.textContent = runAdvice();
  els.runAdvice.hidden = false;
  els.overlay.classList.remove("is-hidden");
  els.overlayStartButton.textContent = state.mode === "daily" ? "Retry daily vault" : "Play again";
  els.startButton.disabled = false;
  els.startButton.textContent = "Play again";
  els.classicMode.disabled = false;
  els.dailyMode.disabled = false;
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
  updateHud();
  els.overlayStartButton.focus({ preventScroll: true });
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
  if (state.mode !== "daily") { updateRun(delta); return; }
  // Fixed steps keep the daily course, movement and collisions consistent across
  // refresh rates. Paused frames are already withheld by the shared runtime.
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

  state.elapsed = state.mode === "daily" ? state.dailyTick / 120 : state.elapsed + delta;
  state.timeLeft = Math.max(0, 60 - state.elapsed);
  if (state.mode === "daily") {
    spawnDailyDrops();
  } else {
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

  const collectorY = canvas.height - 88;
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
    } else if (drop.y > canvas.height + 90) {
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

  for (const drop of drops) {
    drawSprite(drop.type, drop.x, drop.y, drop.size, drop.spin);
  }

  drawGhost();
  drawSprite("collector", state.collectorX, canvas.height - 80, 126, 0);
  drawFeedback();
}

function drawFeedback() {
  ctx.save();
  ctx.textAlign = "center";
  ctx.lineJoin = "round";
  for (const effect of feedback) {
    const progress = effect.age / effect.duration;
    const y = canvas.height - 175 - (motionPreference.matches ? 0 : progress * 52);
    const color = effect.kind === "hazard" ? "#ffaaa0" : effect.kind === "miss" ? "#ffe0a1" : "#b5ffd8";
    ctx.globalAlpha = motionPreference.matches ? 1 : Math.min(1, (1 - progress) * 3);
    ctx.strokeStyle = "#03110d";
    ctx.lineWidth = 6;
    ctx.fillStyle = color;
    ctx.font = "800 28px system-ui, sans-serif";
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
      ctx.arc(effect.x, canvas.height - 88, 28 + progress * 100, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawGhost() {
  if (state.mode !== "daily" || !state.running || !ghostEnabled || !state.ghost) return;
  const point = ghosts.at(state.ghost, state.dailyTick);
  const y = canvas.height - 80;
  ctx.save();
  ctx.globalAlpha = 0.32;
  drawSprite("collector", point.x, y, 126, 0);
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = "#f1d59d";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 6]);
  ctx.strokeRect(point.x - 60, y - 51, 120, 102);
  ctx.setLineDash([]);
  ctx.textAlign = "center";
  ctx.font = "800 18px system-ui, sans-serif";
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#07170e";
  ctx.fillStyle = "#ffe6b5";
  ctx.strokeText("BEST", point.x, y - 62);
  ctx.fillText("BEST", point.x, y - 62);
  ctx.restore();
}

function drawCover(img, x, y, w, h) {
  if (!img.complete || img.naturalWidth === 0) return;
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = w / scale;
  const sh = h / scale;
  const sx = (img.naturalWidth - sw) / 2;
  const sy = (img.naturalHeight - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawLaneGlow() {
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.strokeStyle = "#23f09c";
  ctx.lineWidth = 2;
  for (let i = 1; i < 5; i += 1) {
    const x = (canvas.width / 5) * i;
    ctx.beginPath();
    ctx.moveTo(x, 90);
    ctx.lineTo(x, canvas.height - 120);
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
  const cellW = sprites.naturalWidth / 4;
  const cellH = sprites.naturalHeight / 2;
  const sprite = spriteMap[type];
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(motionPreference.matches ? 0 : rotation * 0.08);
  ctx.drawImage(sprites, sprite.col * cellW, sprite.row * cellH, cellW, cellH, -size / 2, -size / 2, size, size);
  ctx.restore();
}

function drawFallbackSprite(type, x, y, size) {
  const hazard = isHazard(type);
  const collector = type === "collector";
  const labels = { collector: "VAULT", shard: "+120", liquidity: "+360", candle: "+520", deadlp: "+440", combo: "+250", fud: "FUD", bot: "BOT" };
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
  ctx.fillText(labels[type] || "+", 0, hazard ? size * 0.13 : 0);
  ctx.restore();
}

function updateHud() {
  const finalSprint = state.running && state.timeLeft > 0 && state.timeLeft <= 10;
  els.timeStatus.classList.toggle('is-final-sprint', finalSprint);
  els.sprintPhase.textContent = finalSprint ? 'FINAL SPRINT' : 'seconds';
  els.sprintClock.value = Math.max(0, Math.min(60,state.timeLeft));
  const cue = finalSprint ? state.timeLeft <= 5 ? 5 : 10 : 0;
  if (cue && cue !== state.sprintAnnounced) {
    state.sprintAnnounced = cue;
    els.sprintAnnouncement.textContent = `${cue} seconds left. Final sprint: catch rewards and avoid red hazards.`;
  }
  if (!state.running || state.timeLeft > 10) {
    state.sprintAnnounced = 0; els.sprintAnnouncement.textContent = '';
  }
  els.score.textContent = format(state.score);
  els.time.textContent = Math.ceil(state.timeLeft);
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
  updateGhostHud();
  els.liveCue.hidden = !state.running;
  const liveCombo = state.combo >= 8 ? 'Combo x8 · Maximum multiplier'
    : `Combo x${state.combo} · ${6 - state.streak % 6} clean catches to next`;
  if (els.liveCombo.textContent !== liveCombo) els.liveCombo.textContent = liveCombo;
  els.liveGhostPace.hidden = !daily;
}

function loop(now) {
  // Shared pause removes suspended time from RAF timestamps. Keep the baseline
  // in that same clock, including when a new sprint starts after an earlier pause.
  const frameLimit = state.mode === "daily" ? 0.1 : 0.033;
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
  if (state.running || !["classic", "daily"].includes(mode)) return;
  resetInput();
  state.mode = mode;
  document.body?.setAttribute("data-rush-mode", mode);
  try {
    const url = new URL(window.location.href);
    if (mode === "daily") url.searchParams.set("mode", "daily"); else url.searchParams.delete("mode");
    window.history.replaceState(null, "", url);
  } catch { /* A file preview can still select its mode. */ }
  window.dispatchEvent?.(new Event("arcade:modechange"));
  state.course = null;
  state.ghost = null; state.recording = []; state.dailyTick = 0;
  if (mode === "daily") loadBestGhost();
  state.score = 0; state.combo = 1; state.maxCombo = 1; state.timeLeft = 60; state.elapsed = 0;
  drops.length = 0; feedback.length = 0;
  els.classicMode.setAttribute("aria-pressed", String(mode === "classic"));
  els.dailyMode.setAttribute("aria-pressed", String(mode === "daily"));
  els.modeLabel.textContent = "Market Sprint";
  els.overlayTitle.textContent = mode === "daily" ? "Learn the route. Earn your medal." : "Catch the green. Dodge the red.";
  els.overlayText.textContent = mode === "daily"
    ? "The same 60-second course on every retry today. Follow the green trail through three faster waves. Bronze 3,000 · Silver 9,000 · Gold 18,000. Standard collector; no pet bonus."
    : "Drag the vault or use arrow keys / A and D. Chain six catches to raise your combo. Candle and combo drops give an instant boost; missed catches and red hazards reset your streak.";
  els.overlayStartButton.textContent = mode === "daily" ? "Start daily vault" : "Start 60s Sprint";
  els.startButton.textContent = els.overlayStartButton.textContent;
  els.runStats.hidden = true; els.dailyResult.hidden = true;
  els.runAdvice.hidden = true;
  els.overlay.classList.remove("is-hidden");
  showDailyRecord(); showClassicRecord(); updateHud(); draw();
}
els.classicMode.addEventListener("click", () => selectMode("classic"));
els.dailyMode.addEventListener("click", () => selectMode("daily"));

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

canvas.addEventListener("pointerdown", (event) => {
  if (!state.running || window.EmeraldArcade?.isPaused?.() || event.isPrimary === false || event.button !== 0) return;
  event.preventDefault();
  keys.clear();
  canvas.focus({ preventScroll: true });
  pointer.active = true;
  pointer.id = event.pointerId;
  pointer.x = canvasX(event.clientX);
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (pointer.active && event.pointerId === pointer.id) pointer.x = canvasX(event.clientX);
});

for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerId === pointer.id) releasePointer();
  });
}

background.addEventListener("load", draw);
sprites.addEventListener("load", draw);
selectMode(new URLSearchParams(window.location?.search || "").get("mode") === "daily" ? "daily" : "classic");
requestAnimationFrame(loop);
