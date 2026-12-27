const canvas = document.querySelector("#galaxyCanvas");
const ctx = canvas.getContext("2d");

const els = {
  game: document.querySelector('.galaxy-game'),
  defenseMode: document.querySelector('#defenseMode'),
  riftMode: document.querySelector('#riftMode'),
  expertMode: document.querySelector('#expertMode'),
  riftReview: document.querySelector('#riftReview'),
  riftClock: document.querySelector('#riftClock'),
  riftTimer: document.querySelector('#riftTimer'),
  riftTrack: document.querySelector('#riftTrack'),
  waveCaption: document.querySelector('#waveCaption'),
  rankCaption: document.querySelector('#rankCaption'),
  hint: document.querySelector('#flightHint'),
  rail: document.querySelector('#heroRail'),
  startButton: document.querySelector("#startButton"),
  overlayStartButton: document.querySelector('#overlayStartButton'),
  finishButton: document.querySelector('#finishFlight'),
  objective: document.querySelector('#flightObjective'),
  battleObjective: document.querySelector('#battleObjective'),
  bossStatus: document.querySelector('#bossStatus'),
  bossHealth: document.querySelector('#bossHealth'),
  bossAttackLabel: document.querySelector('#bossAttackLabel'),
  best: document.querySelector('#flightBest'),
  score: document.querySelector("#scoreLabel"),
  shields: document.querySelector("#shieldLabel"),
  armor: document.querySelector("#armorLabel"),
  wave: document.querySelector("#waveLabel"),
  rank: document.querySelector("#rankLabel"),
  weapon: document.querySelector("#weaponLabel"),
  allies: document.querySelector("#allyLabel"),
  overlay: document.querySelector("#galaxyOverlay"),
  overlayTitle: document.querySelector("#overlayTitle"),
  overlayText: document.querySelector("#overlayText"),
  runStats: document.querySelector("#runStats"),
};

const background = new Image();
background.src = "assets/emerald-galactic-heroes/space-background.png";

const sprites = new Image();
sprites.src = "assets/emerald-galactic-heroes/sprite-sheet.png";

// Painted bounds, including the meteor tail, shield point and engine glow.
// The last value scales visible height. Width follows the source silhouette.
const spriteMap = {
  hero:       [10, 136, 353, 530, 1.23],
  fighter:    [368, 232, 245, 362, 1.27],
  boss:       [640, 118, 312, 534, 1.45],
  meteor:     [967, 258, 261, 365, 1.18],
  heroLaser:  [129, 705, 114, 425, 1.62],
  enemyLaser: [424, 711, 125, 420, 1.58],
  shield:     [606, 748, 321, 382, 1.21],
  bomb:       [948, 755, 244, 351, 1.18],
};
const weaponThresholds = Object.freeze([
  {wave:2,score:5000}, {wave:3,score:16000}, {wave:4,score:36000},
]);

// The gate time is when its beam passes the launch position (y = 620).
// A different firing lane beside each gate rewards a detour before lining up.
const riftDuration = 45;
const perfectRadius = 42;
const riftCourse = [
  // time, opening, flanking ship
  [4.5, 360, 650], [8.5, 900, 480], [12.5, 470, 740], [16.5, 1050, 660],
  [20.25, 610, 950], [24, 220, 520], [27.75, 820, 410], [31.5, 430, 720],
  [34.5, 780, 560], [37.5, 1030, 880], [40.5, 540, 760], [43.5, 250, 420],
].map(([time, x, flank], index) => ({
  time, x, flank, halfWidth: [155, 135, 115][Math.floor(index / 4)],
}));
let riftBest = 0;

// Expert uses a new slalom. The wide repair exit is also the flanker's
// lane, so it pays to shoot that ship before committing to the recovery.
const repairRadius = 130;
const expertCourse = [
  [360, 920], [980, 560], [220, 760], [680, 1030],
  [1060, 430], [300, 910], [900, 260], [580, 950],
  [170, 560], [1030, 260], [440, 850], [860, 420],
].map(([x, flank], i) => ({
  x, flank, time: riftCourse[i].time, halfWidth: [96, 80, 64][Math.floor(i / 4)],
  repair: flank,
}));
const course = () => state.rift?.expert ? expertCourse : riftCourse;
const courseKey = () => state.rift?.expert ? 'expert' : 'classic';
const riftStorage = 'emerald-rift-v1';
let pendingBests = {};

function validBest(value) {
  if (!value) return null;
  const { score, perfect, cleared, maxCleared } = value;
  if (![score, perfect, cleared, maxCleared].every(Number.isInteger) ||
      score < 0 || score > 1000000 || perfect < 0 || perfect > cleared ||
      cleared > maxCleared || maxCleared > riftCourse.length) return null;
  return { score, perfect, cleared, maxCleared };
}

// A higher score can involve fewer gates. Keep the greatest clear count
// independently so the player's Passport progress never regresses.
function betterBest(a, b) {
  if (!a || !b) return a || b;
  const wins = (a.score - b.score || a.perfect - b.perfect || a.cleared - b.cleared) >= 0;
  return { ...(wins ? a : b), maxCleared: Math.max(a.maxCleared, b.maxCleared) };
}

function readBests() {
  let raw, stored;
  try { raw = window.localStorage.getItem(riftStorage); }
  catch { return null; }
  try { stored = JSON.parse(raw); } catch { /* Damaged data is unranked. */ }
  const bests = {};
  for (const id of ['classic', 'expert']) {
    const best = betterBest(validBest(stored?.[id]), pendingBests[id]);
    if (best) bests[id] = best;
  }
  return bests;
}

function recordFinish() {
  const id = courseKey();
  const { perfect, cleared } = state.rift;
  const next = validBest({ score:state.score, perfect, cleared, maxCleared:cleared });
  const saved = readBests();
  const current = (saved ?? pendingBests)[id];
  pendingBests[id] = betterBest(pendingBests[id], next);
  if (saved) {
    saved[id] = betterBest(current, next);
    try {
      window.localStorage.setItem(riftStorage, JSON.stringify(saved));
      pendingBests = {};
    } catch { /* Retry unsaved finishes the next time a trial completes. */ }
  }
  return !current || state.score > current.score;
}

const keys = new Set();
const pointer = { active: false, id: null, owner: null, x: canvas.width / 2, y: canvas.height - 105 };
const enemies = [];
const heroShots = [];
const enemyShots = [];
const pickups = [];
const particles = [];
const popups = [];

const state = {
  running: false,
  rift: null,
  hero: {},
};

function resetFlight(isRift, expert = false) {
  resetInput();
  enemies.length = 0;
  heroShots.length = 0;
  enemyShots.length = 0;
  pickups.length = 0;
  particles.length = 0;
  popups.length = 0;
  Object.assign(state, {
    rift: isRift ? { expert, outcomes: [], perfect: 0, cleared: 0, spawns: 0, chain: 0, longest: 0 } : null,
    ended: false,
    score: 0,
    shieldCharge: 100,
    shieldCells: 3,
    wave: 1,
    weaponLevel: 1,
    kills: 0,
    bossKills: 0,
    pickupsCollected: 0,
    shieldCellsLost: 0,
    allyTimer: 0,
    wingmenDropCooldown: 0,
    pickupDropCooldown: 0,
    elapsed: 0,
    spawnTimer: 0,
    shotTimer: 0,
    bossSpawned: false,
    lastFrame: null,
  });
  Object.assign(state.hero, { x: canvas.width / 2, y: canvas.height - 100, invuln: 0 });
  els.runStats.hidden = true;
  els.runStats.innerHTML = "";
  els.riftReview.hidden = true;
  els.riftReview.innerHTML = '';
  els.overlay.scrollTop = 0;
}

function chooseMode(isRift, syncUrl = true, expert = false) {
  if (state.running || (syncUrl && Boolean(state.rift) === isRift && Boolean(state.rift?.expert) === expert)) return;
  resetFlight(isRift, expert);
  els.game.setAttribute('data-flight', isRift ? 'rift' : 'defense');
  els.game.setAttribute('data-course', expert ? 'expert' : 'classic');
  els.defenseMode.setAttribute('aria-pressed', String(!isRift));
  els.riftMode.setAttribute('aria-pressed', String(isRift && !expert));
  els.expertMode.setAttribute('aria-pressed', String(expert));
  els.overlayTitle.textContent = expert ? 'Chain gold or repair?' : isRift ? 'Thread the laser gates' : 'Defend the Emerald Sector';
  els.overlayText.textContent = expert
    ? 'Drag or use arrows to steer. Chain gold diamonds for up to 4,000 per gate. The blue + repairs one cell and breaks your chain. A miss costs one cell.'
    : isRift
    ? 'Drag or use arrows to steer through 12 gaps. Center on gold for double points and wingmen. Each missed gate costs a shield cell.'
    : 'Drag to fly or use WASD or the arrow keys. Auto-fire upgrades as your score climbs. Reach wave 5 or 70,000 points for Emerald Ace.';
  els.hint.textContent = 'Or focus the playfield and press Space';
  els.startButton.textContent = els.overlayStartButton.textContent = expert ? 'Start Rift Expert' : isRift ? 'Start Rift Run' : 'Launch Hero';
  els.finishButton.textContent = isRift ? 'End trial' : 'Bank flight';
  els.finishButton.setAttribute('aria-label', isRift ? 'End trial early' : 'Finish flight and bank score');
  els.waveCaption.textContent = isRift ? 'gates passed' : 'wave';
  els.rankCaption.textContent = isRift ? 'perfect' : 'rank';
  els.riftClock.hidden = !isRift;
  updateHud();
  showBest();
  if (syncUrl && window.location) {
    const url = new URL(window.location.href);
    if (isRift) url.searchParams.set('mode', expert ? 'expert' : 'rift');
    else url.searchParams.delete('mode');
    if (url.searchParams.get('course') === 'expert') url.searchParams.delete('course');
    window.history.replaceState(window.history.state, '', url);
    window.dispatchEvent(new Event('arcade:modechange'));
  }
}

function startGame() {
  if (state.running || window.EmeraldArcade?.isPaused?.()) return;
  resetFlight(Boolean(state.rift), state.rift?.expert);
  if (!state.rift) window.EmeraldArcade?.beginSession("galaxy", "emerald-galactic-heroes.html");
  state.running = true;
  state.hero.invuln = 1.2;
  els.overlay.classList.add("is-hidden");
  els.rail.hidden = false;
  if (state.rift) {
    els.riftTrack.hidden = false;
    renderRiftTrack();
  }
  els.startButton.disabled = true;
  els.finishButton.disabled = false;
  els.startButton.textContent = 'Flight in progress';
  canvas.focus({preventScroll:true});
  els.game.scrollIntoView({block:'start',behavior:'auto'});
  updateHud();
}

function endGame(reason = 'defeat') {
  if (!state.running || state.ended) return;
  state.ended = true;
  state.running = false;
  resetInput();
  els.rail.hidden = true;
  els.riftTrack.hidden = true;
  if (state.rift) showRiftResult(reason);
  else bankDefenseScore(reason);
  els.overlay.classList.remove("is-hidden");
  els.runStats.hidden = false;
  els.startButton.disabled = false;
  els.finishButton.disabled = true;
  els.startButton.textContent = els.overlayStartButton.textContent = state.rift?.expert ? 'Retry Rift Expert' : state.rift ? 'Retry Rift Run' : 'Launch again';
  updateHud();
  showBest();
  els.overlayStartButton.focus({preventScroll:true});
  els.overlay.scrollTop = 0;
}

function bankDefenseScore(reason) {
  const rank = rankForScore(state.score, state.wave);
  els.overlayTitle.textContent = `${rank} ${reason === 'retired' ? 'Flight' : 'Stand'}`;
  els.overlayText.textContent = `${reason === 'retired' ? 'Flight finished.' : 'Last shield cell lost.'} Final score: ${format(state.score)}. You held wave ${state.wave} against the Gas Empire.`;
  els.runStats.innerHTML = `
    <div><span>${format(state.score)}</span><small>score</small></div>
    <div><span>${state.wave}</span><small>wave held</small></div>
    <div><span>Mk ${roman(state.weaponLevel)}</span><small>weapon reached</small></div>
    <div><span>${state.kills}</span><small>ships cracked</small></div>
    <div><span>${state.bossKills}</span><small>bosses broken</small></div>
    <div><span>${state.pickupsCollected}</span><small>pickups used</small></div>
  `;
  try {
    window.EmeraldArcade?.recordAndNotify("galaxy", {
      score: state.score,
      rank,
      wave: state.wave,
      weapon: `Mk ${roman(state.weaponLevel)}`,
      played: true,
    });
  } catch {
    els.overlayText.textContent += " Arcade progress could not be saved.";
  }
}

function showRiftResult(reason) {
  const rift = state.rift;
  const completed = reason === 'cleared';
  const newBest = completed && recordFinish();
  if (completed && rift.expert) {
    window.ArcadeSeasons?.record('expert', rift.cleared, {perfect:rift.perfect, chain:rift.longest});
  }
  els.overlayTitle.textContent = completed ? (rift.expert ? 'Expert cleared' : 'Rift cleared') : 'Trial ended';
  const result = completed ? (newBest ? 'New best!' : 'All 45 seconds survived.')
    : reason === 'retired' ? 'You left the course early.' : 'Last shield cell lost.';
  els.overlayText.textContent = `${result} ${state.score.toLocaleString()} points · ${rift.perfect} perfect gates.`;
  els.runStats.innerHTML = `
    <div><span>${rift.cleared}/${riftCourse.length}</span><small>gates passed</small></div>
    <div><span>${state.kills}</span><small>ships down</small></div>
    <div><span>${rift.longest}</span><small>gold chain</small></div>
  `;
  const missed = rift.outcomes.indexOf('miss');
  const tip = missed >= 0 ? `First miss at gate ${missed + 1}. ${rift.expert ? 'Take the blue + for cover.' : 'Steer into the dashed lane.'}`
    : !completed ? 'Finish all 45 seconds to set a best.'
    : rift.perfect === 12 ? (rift.expert ? 'Full gold chain! Hunt more ships next.' : 'All gold! Try Rift Expert next.')
    : 'Aim for a gold diamond to call wingmen.';
  const icons = { perfect:'◆', clear:'✓', repair:'+', miss:'×' };
  els.riftReview.hidden = false;
  els.riftReview.innerHTML = `<div class="rift-results">${course().map((_, index) => {
    const entry = rift.outcomes[index];
    const label = `Gate ${index+1} · ${entry || 'unreached'}`;
    return `<span role="img" title="${label}" aria-label="${label}" class="${entry || ''}">${icons[entry] || '·'}</span>`;
  }).join('')}</div><small>${tip}</small>`;
}

function renderRiftTrack() {
  const results = state.rift.outcomes;
  els.riftTrack.innerHTML = riftCourse.map((gate, i) =>
    `<span class="${results[i] || (i === results.length ? 'next' : '')}"></span>`
  ).join('');
}

function spawnRiftShips() {
  // Two scripted targets per gate. Particle randomness never affects the route.
  const index = Math.floor(state.rift.spawns / 2);
  const gate = course()[index];
  const flank = state.rift.spawns % 2 === 0;
  if (!gate || state.elapsed < gate.time - (flank ? 4.5 : 2.75)) return;
  const meteor = flank && index % 3 === 2;
  enemies.push({
    type: meteor ? 'meteor' : 'fighter',
    x: flank ? gate.flank : gate.x, y: -48,
    size: meteor ? 78 : 86, hp: 2 + state.wave,
    speed: flank ? 169 : 146, shotTimer: 1,
  });
  state.rift.spawns++;
}

function gateHeight(gate) {
  return canvas.height - 100 + (state.elapsed - gate.time) * 280;
}

function gateOutcome(gate, x) {
  if (gate.repair && Math.abs(x - gate.repair) <= repairRadius) return 'repair';
  const offset = Math.abs(x - gate.x);
  return offset <= perfectRadius ? 'perfect' : offset <= gate.halfWidth ? 'clear' : 'miss';
}

function goldPoints(rift) {
  return 2000 + (rift.expert ? Math.min(rift.chain, 4) * 500 : 0);
}

function crossRiftGate() {
  const rift = state.rift;
  const gate = course()[rift.outcomes.length];
  if (!gate || gateHeight(gate) < state.hero.y) return;

  // Resolve once at the ship's center, even when the player flies forward.
  const result = gateOutcome(gate, state.hero.x);
  rift.outcomes.push(result);
  rift.lastCrossing = state.elapsed;
  const perfect = result === 'perfect';
  const points = perfect ? goldPoints(rift) : result === 'repair' ? 500 : 1000;
  rift.chain = perfect ? rift.chain + 1 : 0;
  rift.longest = Math.max(rift.longest, rift.chain);
  renderRiftTrack();
  if (result === 'miss') {
    rift.feedback = 'Missed gate · One shield cell lost';
    hitShip('gate');
    return;
  }
  let color = '#74ffc5';
  let message = 'Clear';
  if (perfect) {
    rift.perfect++;
    state.allyTimer = 3;
    color = '#ffda71';
    message = rift.expert ? `Gold ×${rift.chain}` : 'Perfect';
  } else if (result === 'repair') {
    color = '#8feaff';
    message = state.shieldCells < 3 ? 'Cell restored' : 'Full cells';
    state.shieldCells = Math.min(3, state.shieldCells + 1);
  }
  rift.cleared++;
  state.score += points;
  const reward = `${message} +${points.toLocaleString()}`;
  rift.feedback = reward + (perfect ? ' · Wingmen active' : '');
  burst(state.hero.x, state.hero.y, color, perfect ? 20 : 10);
  notify(reward, clamp(state.hero.x, 170, canvas.width - 170), state.hero.y - 90, color);
}

function spawnEnemy() {
  if (state.wave >= 3 && !state.bossSpawned) {
    notify("Boss Cruiser Incoming", canvas.width / 2, 118, "#d8b45f");
    const hp = 34 + state.weaponLevel * 7;
    enemies.push({ type: "boss", x: canvas.width / 2, y: -90, size: 150, hp, maxHp: hp, speed: 46, shotTimer: 1.2 });
    state.bossSpawned = true;
    return;
  }

  const isMeteor = Math.random() < 0.24;
  const hpScale = Math.max(0, state.weaponLevel - 1);
  enemies.push({
    type: isMeteor ? "meteor" : "fighter",
    x: 90 + Math.random() * (canvas.width - 180),
    y: -48,
    size: isMeteor ? 78 : 86,
    hp: isMeteor ? 3 + Math.floor(hpScale / 2) : 2 + Math.floor(state.wave / 2) + hpScale,
    speed: 90 + Math.random() * 70 + state.wave * 18,
    drift: (Math.random() - 0.5) * 55,
    shotTimer: 0.7 + Math.random() * 1.2,
  });
}

function update(delta) {
  if (!state.running) return;
  if (state.rift) delta = Math.min(delta, riftDuration - state.elapsed);
  state.elapsed += delta;
  state.hero.invuln = Math.max(0, state.hero.invuln - delta);
  state.shieldCharge = Math.min(100, state.shieldCharge + delta * 4.5);
  state.allyTimer = Math.max(0, state.allyTimer - delta);
  state.wingmenDropCooldown = Math.max(0, state.wingmenDropCooldown - delta);
  state.pickupDropCooldown = Math.max(0, state.pickupDropCooldown - delta);

  state.wave = state.rift ? Math.min(3, 1 + Math.floor(state.elapsed / 15))
    : Math.min(5, Math.max(state.wave, 1 + Math.floor(state.elapsed / 24)));
  updateWeaponLevel();
  state.spawnTimer -= delta;
  state.shotTimer -= delta;
  if (state.rift) spawnRiftShips();
  else if (state.spawnTimer <= 0) {
    spawnEnemy();
    state.spawnTimer = Math.max(0.34, 1.08 - state.wave * 0.12);
  }
  if (state.shotTimer <= 0) {
    fireHeroShots();
    state.shotTimer = shotDelay();
  }

  moveHero(delta);
  if (state.rift) crossRiftGate();
  if (!state.running) return;
  updateShots(delta);
  if (!state.running) return;
  updateEnemies(delta);
  if (!state.running) return;
  updatePickups(delta);
  updateParticles(delta);
  updatePopups(delta);
  if (state.rift && state.elapsed >= riftDuration) endGame('cleared');
  else updateHud();
}

function moveHero(delta) {
  const speed = 560;
  if (keys.has("arrowleft") || keys.has("a")) state.hero.x -= speed * delta;
  if (keys.has("arrowright") || keys.has("d")) state.hero.x += speed * delta;
  if (keys.has("arrowup") || keys.has("w")) state.hero.y -= speed * delta;
  if (keys.has("arrowdown") || keys.has("s")) state.hero.y += speed * delta;
  if (pointer.active) {
    state.hero.x += (pointer.x - state.hero.x) * Math.min(1, delta * 10);
    state.hero.y += (pointer.y - state.hero.y) * Math.min(1, delta * 10);
  }
  state.hero.x = clamp(state.hero.x, 70, canvas.width - 70);
  state.hero.y = clamp(state.hero.y, canvas.height * 0.45, canvas.height - 70);
}

function updateShots(delta) {
  for (let i = heroShots.length - 1; i >= 0; i -= 1) {
    const shot = heroShots[i];
    shot.y -= shot.speed * delta;
    if (shot.y < -70) heroShots.splice(i, 1);
  }

  for (let i = enemyShots.length - 1; i >= 0; i -= 1) {
    const shot = enemyShots[i];
    shot.y += shot.speed * delta;
    if (distance(shot, state.hero) < 42) {
      hitShield();
      enemyShots.splice(i, 1);
      if (!state.running) return;
    } else if (shot.y > canvas.height + 70) {
      enemyShots.splice(i, 1);
    }
  }
}

function updateEnemies(delta) {
  for (let i = enemies.length - 1; i >= 0; i -= 1) {
    const enemy = enemies[i];
    enemy.y += enemy.speed * delta;
    enemy.x += (enemy.drift || 0) * delta;
    enemy.shotTimer -= delta;

    if (enemy.type !== "meteor" && enemy.shotTimer <= 0) {
      enemyShots.push({ x: enemy.x, y: enemy.y + enemy.size * 0.28, speed: enemy.type === "boss" ? 250 : 330, size: enemy.type === "boss" ? 52 : 44 });
      enemy.shotTimer = enemy.type === "boss" ? 0.55 : 1.5;
    }

    for (let j = heroShots.length - 1; j >= 0; j -= 1) {
      const shot = heroShots[j];
      if (distance(shot, enemy) < enemy.size * 0.36) {
        enemy.hp -= 1;
        heroShots.splice(j, 1);
        burst(enemy.x, enemy.y, "#23f09c", 4);
        if (enemy.hp <= 0) {
          destroyEnemy(enemy);
          enemies.splice(i, 1);
        }
        break;
      }
    }

    // A destroyed hull must not collide with the hero or remove its neighbor.
    if (enemy.hp <= 0) continue;
    if (enemies[i] && distance(enemy, state.hero) < enemy.size * 0.45) {
      hitShip(enemy.type);
      if (!state.running) return;
      if (enemy.type !== "boss") enemies.splice(i, 1);
    } else if (enemy.y > canvas.height + 110) {
      if (enemy.type === "boss") state.bossSpawned = false;
      enemies.splice(i, 1);
    }
  }
}

function destroyEnemy(enemy) {
  const boss = enemy.type === "boss";
  state.kills += 1;
  if (boss) state.bossKills += 1;
  state.score += boss ? 9000 : enemy.type === "meteor" ? 450 : 850;
  burst(enemy.x, enemy.y, boss ? "#d8b45f" : "#74ffc5", boss ? 22 : 10);
  if (!state.rift) maybeDropPickup(enemy);
  if (boss) {
    state.bossSpawned = false;
    state.wave = Math.min(5, state.wave + 1);
  }
}

function updatePickups(delta) {
  for (let i = pickups.length - 1; i >= 0; i -= 1) {
    const pickup = pickups[i];
    pickup.y += pickup.speed * delta;
    if (distance(pickup, state.hero) < 58) {
      state.pickupsCollected += 1;
      if (pickup.type === "shield") {
        state.shieldCharge = 100;
        state.shieldCells = Math.min(5, state.shieldCells + 1);
        notify("Shield Cell", pickup.x, pickup.y, "#8edcff");
      }
      if (pickup.type === "bomb") {
        state.score += enemies.length * 500;
        for (const enemy of enemies) burst(enemy.x, enemy.y, "#d8b45f", 8);
        state.bossSpawned = false;
        enemies.length = 0;
        enemyShots.length = 0;
        notify("Shard Bomb", pickup.x, pickup.y, "#d8b45f");
      }
      if (pickup.type === "wingmen") {
        state.allyTimer = 30;
        burst(state.hero.x, state.hero.y, "#74ffc5", 18);
        notify("Wingmen +30s", pickup.x, pickup.y, "#74ffc5");
      }
      pickups.splice(i, 1);
    } else if (pickup.y > canvas.height + 70) {
      pickups.splice(i, 1);
    }
  }
}

function updateParticles(delta) {
  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.x += p.vx * delta;
    p.y += p.vy * delta;
    p.life -= delta;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function hitShield() {
  if (state.hero.invuln > 0) return;
  state.shieldCharge = Math.max(0, state.shieldCharge - 14);
  state.hero.invuln = 0.25;
  burst(state.hero.x, state.hero.y, "#8edcff", 8);
  notify("-14% shield", state.hero.x, state.hero.y - 76, "#8edcff");
  if (state.shieldCharge <= 0) breakShieldCell();
}

function hitShip(type) {
  const gate = type === 'gate';
  if (!state.running || (!gate && state.hero.invuln > 0)) return;
  const cellsLost = Math.min(state.shieldCells, type === "boss" ? 2 : 1);
  state.shieldCells -= cellsLost;
  state.shieldCellsLost += cellsLost;
  if (!gate) state.shieldCharge = Math.max(0, state.shieldCharge - 28);
  state.hero.invuln = 1.2;
  burst(state.hero.x, state.hero.y, "#ff5975", 14);
  notify(gate ? 'Miss −1 cell' : 'Shield Cell Hit', clamp(state.hero.x, 125, 1155), state.hero.y - 82, "#ff5975");
  if (state.shieldCells <= 0) endGame();
}

function breakShieldCell() {
  state.shieldCells -= 1;
  state.shieldCellsLost += 1;
  state.shieldCharge = state.shieldCells > 0 ? 45 : 0;
  state.hero.invuln = 1;
  burst(state.hero.x, state.hero.y, "#ffcc7a", 18);
  notify("Cell Broken", state.hero.x, state.hero.y - 92, "#ffcc7a");
  if (state.shieldCells <= 0) endGame();
}

function fireHeroShots() {
  const level = state.weaponLevel;
  const baseY = state.hero.y - 58;
  const patterns = {
    1: [0],
    2: [-18, 18],
    3: [-34, 0, 34],
    4: [-48, -16, 16, 48],
  };
  for (const offset of patterns[level]) {
    heroShots.push({ x: state.hero.x + offset, y: baseY, speed: 760 + level * 18, size: 46 });
  }
  if (state.allyTimer > 0) {
    const allyOffsets = [-108, 108];
    for (const offset of allyOffsets) {
      heroShots.push({ x: state.hero.x + offset, y: state.hero.y - 24, speed: 720, size: 38 });
    }
  }
}

function shotDelay() {
  if (state.weaponLevel >= 4) return 0.1;
  if (state.weaponLevel === 3) return 0.12;
  if (state.weaponLevel === 2) return 0.14;
  return 0.16;
}

function updateWeaponLevel() {
  let nextLevel = 1;
  weaponThresholds.forEach((threshold,index)=>{
    if(state.wave>=threshold.wave||state.score>=threshold.score)nextLevel=index+2;
  });
  if (nextLevel > state.weaponLevel) {
    state.weaponLevel = nextLevel;
    notify(`Weapon Mk ${roman(state.weaponLevel)}`, state.hero.x, state.hero.y - 110, "#74ffc5");
    burst(state.hero.x, state.hero.y, "#74ffc5", 24);
  }
}

function maybeDropPickup(enemy) {
  const boss = enemy.type === "boss";
  if (!boss && (state.pickupDropCooldown > 0 || pickups.length >= 2)) return;
  const wingmenAvailable = state.allyTimer <= 0 && state.wingmenDropCooldown <= 0;
  const wingmenChance = [0, 0.1, 0.055, 0.032, 0.018][state.weaponLevel] || 0.018;
  const utilityChance = [0, 0.12, 0.09, 0.07, 0.055][state.weaponLevel] || 0.055;
  let type = null;
  if (boss) {
    type = wingmenAvailable && Math.random() < 0.18 ? "wingmen" : Math.random() < 0.58 ? "bomb" : "shield";
  } else if (enemy.type === "fighter" && wingmenAvailable && Math.random() < wingmenChance) {
    type = "wingmen";
  } else if (enemy.y > 90 && Math.random() < utilityChance) {
    type = Math.random() < 0.5 ? "shield" : "bomb";
  }
  if (!type) return;
  if (type === "wingmen") state.wingmenDropCooldown = 22;
  state.pickupDropCooldown = type === "wingmen" ? 8 : 4.5;
  pickups.push({
    type,
    // Fighters can drift beyond the screen before falling. Keep their reward
    // inside the same horizontal corridor the hero can actually reach.
    x: clamp(enemy.x, 70, canvas.width - 70),
    y: clamp(enemy.y, 150, canvas.height - 190),
    size: type === "wingmen" ? 62 : 56,
    speed: type === "wingmen" ? 118 : 132,
  });
}

function burst(x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    particles.push({
      x,
      y,
      color,
      vx: (Math.random() - 0.5) * 260,
      vy: (Math.random() - 0.5) * 260,
      life: 0.35 + Math.random() * 0.45,
    });
  }
}

function notify(text, x, y, color) {
  popups.push({ text, x, y, color, life: 1.25, vy: -42 });
}

function updatePopups(delta) {
  for (let i = popups.length - 1; i >= 0; i -= 1) {
    const popup = popups[i];
    popup.y += popup.vy * delta;
    popup.life -= delta;
    if (popup.life <= 0) popups.splice(i, 1);
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawCover(background, 0, 0, canvas.width, canvas.height);
  // Shade the nebula behind the ship without dimming shots, gates or pickups.
  ctx.fillStyle = "rgba(0, 5, 18, .32)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  drawStars();
  for (const enemy of enemies) drawShotWarning(enemy);

  for (const shot of heroShots) drawSprite("heroLaser", shot.x, shot.y, shot.size, 0);
  for (const shot of enemyShots) drawEnemyShot(shot);
  for (const pickup of pickups) drawPickup(pickup);
  for (const enemy of enemies) drawSprite(enemy.type, enemy.x, enemy.y, enemy.size, Math.PI);
  const gate = state.running && state.rift && course()[state.rift.outcomes.length];
  if (gate) drawRiftGate(gate);
  drawWingmen();

  ctx.save();
  if (state.hero.invuln > 0) ctx.globalAlpha = 0.58 + Math.sin(performance.now() * 0.02) * 0.25;
  ctx.shadowColor = "#76ecff";
  ctx.shadowBlur = 12;
  drawSprite("hero", state.hero.x, state.hero.y, 112, 0);
  ctx.restore();

  drawParticles();
  drawPopups();
  if (gate) {
    const alignment = gateOutcome(gate, state.hero.x);
    ctx.save();
    ctx.fillStyle = alignment === 'perfect' ? '#ffda71' : alignment === 'repair' ? '#8feaff' : '#effff7';
    ctx.strokeStyle = '#041218';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(state.hero.x, state.hero.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

function drawRiftGate(gate) {
  const y = gateHeight(gate);
  ctx.save();
  ctx.translate(0, Math.max(150, y));
  const gold = { left:gate.x-gate.halfWidth, right:gate.x+gate.halfWidth };
  const gaps = [gold];
  if (gate.repair) {
    const repair = { left:gate.repair-repairRadius, right:gate.repair+repairRadius, repair:true };
    if (repair.left < gold.left) gaps.unshift(repair);
    else gaps.push(repair);
  }
  let beamStart = 0;
  for (const { left, right, repair } of gaps) {
    drawBeam(beamStart, left, y < 150);
    drawLane(left, right, repair);
    beamStart = right;
  }
  drawBeam(beamStart, canvas.width, y < 150);
  ctx.restore();
}

function drawLane(left, right, repair) {
  ctx.save();
  ctx.fillStyle = repair ? '#4dbdff38' : '#44ffcb24';
  ctx.fillRect(left, 0, right - left, canvas.height);
  ctx.strokeStyle = repair ? '#89ddff' : '#8dffdcbb';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 12]);
  ctx.beginPath();
  for (const edge of [left, right]) {
    ctx.moveTo(edge, 0);
    ctx.lineTo(edge, canvas.height);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.translate((left + right) / 2, 0);
  ctx.shadowBlur = 16;
  if (repair) {
    ctx.shadowColor = '#45afff';
    ctx.fillStyle = '#062943';
    ctx.strokeStyle = '#8feaff';
    ctx.beginPath();
    ctx.arc(0, 0, 35, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b2f6ff';
    ctx.fillRect(-20, -6, 40, 12);
    ctx.fillRect(-6, -20, 12, 40);
  } else {
    ctx.shadowColor = '#ffb217';
    ctx.strokeStyle = '#ffe589';
    ctx.fillStyle = '#44280c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-perfectRadius, 0);
    ctx.lineTo(0, -26);
    ctx.lineTo(perfectRadius, 0);
    ctx.lineTo(0, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffda71';
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-9, -9, 18, 18);
  }
  ctx.restore();
}

function drawBeam(start, end, preview) {
  ctx.save();
  ctx.globalAlpha = preview ? .55 : 1;
  ctx.shadowBlur = 16;
  ctx.shadowColor = '#ff2879';
  ctx.fillStyle = '#fc2869';
  ctx.fillRect(start, -9, end - start, 18);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe7ec';
  ctx.fillRect(start, -3, end - start, 6);
  ctx.lineWidth = 4;
  for (const [edge, direction] of [[start, 1], [end, -1]]) {
    if (edge === 0 || edge === canvas.width) continue;
    ctx.save();
    ctx.translate(edge, 0);
    ctx.scale(direction, 1);
    ctx.fillRect(0, -27, 10, 54);
    ctx.strokeStyle = '#ffb4cb';
    for (const x of [22, 44]) {
      ctx.beginPath();
      ctx.moveTo(x + 12, -24);
      ctx.lineTo(x, 0);
      ctx.lineTo(x + 12, 24);
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

function shotWarning(enemy) {
  if (enemy.type === 'meteor' || enemy.hp <= 0 || enemy.y + enemy.size * .6 < 0) return 0;
  const windupSeconds = enemy.type === 'boss' ? .32 : .28;
  return enemy.shotTimer > 0 && enemy.shotTimer <= windupSeconds ? 1 - enemy.shotTimer / windupSeconds : 0;
}

function drawShotWarning(enemy) {
  const charge = shotWarning(enemy);
  if (!charge) return;
  const muzzle = enemy.y + enemy.size * .28;
  const top = Math.max(75, muzzle);
  ctx.save();
  ctx.fillStyle = 'rgba(211,121,255,.07)';
  ctx.fillRect(enemy.x - 21, top, 42, Math.max(0, canvas.height - top));
  ctx.strokeStyle = enemy.type === 'boss' ? '#e5b6ff' : '#c487ff';
  ctx.globalAlpha = .3 + charge * .35; ctx.lineWidth = 2;
  ctx.setLineDash([8,12]);
  ctx.beginPath(); ctx.moveTo(enemy.x,top); ctx.lineTo(enemy.x,canvas.height-30); ctx.stroke();
  ctx.setLineDash([]);
  const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  ctx.beginPath(); ctx.arc(enemy.x,muzzle,calm ? 16 : 10+charge*12,0,Math.PI*2); ctx.stroke();
  ctx.restore();
}

function drawPickup(pickup) {
  if (pickup.type !== "wingmen") {
    drawSprite(pickup.type, pickup.x, pickup.y, pickup.size, 0);
    return;
  }
  ctx.save();
  const glow = ctx.createRadialGradient(pickup.x, pickup.y, 4, pickup.x, pickup.y, pickup.size * 0.7);
  glow.addColorStop(0, "rgba(116, 255, 197, 0.44)");
  glow.addColorStop(1, "rgba(116, 255, 197, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(pickup.x, pickup.y, pickup.size * 0.66, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawSprite("hero", pickup.x - 16, pickup.y + 5, 28, 0);
  drawSprite("hero", pickup.x + 16, pickup.y + 5, 28, 0);
}

function drawWingmen() {
  if (state.allyTimer <= 0) return;
  const pulse = 0.78 + Math.sin(performance.now() * 0.008) * 0.08;
  ctx.save();
  ctx.globalAlpha = pulse;
  drawSprite("hero", state.hero.x - 108, state.hero.y + 22, 58, 0);
  drawSprite("hero", state.hero.x + 108, state.hero.y + 22, 58, 0);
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

function drawStars() {
  ctx.save();
  ctx.globalAlpha = 0.25;
  ctx.strokeStyle = "#74ffc5";
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i += 1) {
    const x = ((i * 173 + state.elapsed * 24) % canvas.width);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x - 60, canvas.height);
    ctx.stroke();
  }
  ctx.restore();
}

function drawSprite(type, x, y, size, rotation) {
  drawSpriteToContext(ctx, type, x, y, size, rotation);
}

function drawEnemyShot(shot) {
  ctx.save();
  const glow = ctx.createRadialGradient(shot.x, shot.y, 4, shot.x, shot.y, shot.size * 0.68);
  glow.addColorStop(0, "rgba(220, 190, 255, 0.92)");
  glow.addColorStop(0.45, "rgba(121, 73, 255, 0.44)");
  glow.addColorStop(1, "rgba(121, 73, 255, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.ellipse(shot.x, shot.y, shot.size * 0.42, shot.size * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  drawSprite("enemyLaser", shot.x, shot.y, shot.size, Math.PI);
}

function drawAssetGuide() {
  document.querySelectorAll("[data-sprite]").forEach((preview) => {
    const previewCtx = preview.getContext("2d");
    const type = preview.dataset.sprite;
    const size = type === "hero" || type === "boss" ? 54 : type === "fighter" ? 48 : 58;
    previewCtx.clearRect(0, 0, preview.width, preview.height);
    previewCtx.save();
    previewCtx.translate(preview.width / 2, preview.height / 2);
    if (type === "wingmen") {
      drawSpriteToContext(previewCtx, "hero", -18, 3, 28, 0);
      drawSpriteToContext(previewCtx, "hero", 18, 3, 28, 0);
    } else {
      drawSpriteToContext(previewCtx, type, 0, 0, size, ["fighter", "boss", "meteor", "enemyLaser"].includes(type) ? Math.PI : 0);
    }
    previewCtx.restore();
  });
}

function drawSpriteToContext(targetCtx, type, x, y, size, rotation) {
  const sprite = spriteMap[type];
  if (!sprite) return;
  const [sx, sy, sw, sh, scale] = sprite;
  const dh = size * scale;
  const dw = dh * sw / sh;
  const loaded = sprites.complete && sprites.naturalWidth > 0;
  targetCtx.save();
  targetCtx.translate(x, y);
  targetCtx.rotate(rotation);
  if (type === "fighter" || type === "boss") {
    targetCtx.shadowColor = type === "boss" ? "#ffab54" : "#bc83ff";
    targetCtx.shadowBlur = 13;
  }
  if (loaded) targetCtx.drawImage(sprites, sx, sy, sw, sh, -dw / 2, -dh / 2, dw, dh);
  // The painted enemy bolt is nearly transparent on black. Give its core the
  // same violet warning color in the guide and on the firing lane.
  if (!loaded || type === "enemyLaser") {
    const ship = type === "hero" || type === "fighter" || type === "boss";
    const colors = {
      hero:"#45ffc6", heroLaser:"#75ffc8", fighter:"#cb80ff", boss:"#ffb862",
      meteor:"#fa4642", enemyLaser:"#bb60ff", shield:"#5ecfff", bomb:"#ffdd5b",
    };
    targetCtx.fillStyle = colors[type];
    targetCtx.strokeStyle = "#fff4ff";
    targetCtx.lineWidth = 2;
    targetCtx.beginPath();
    targetCtx.moveTo(0, -dh * .46);
    targetCtx.lineTo(dw * .46, ship ? dh * .40 : 0);
    targetCtx.lineTo(0, dh * (ship ? .17 : .46));
    targetCtx.lineTo(-dw * .46, ship ? dh * .40 : 0);
    targetCtx.closePath();
    targetCtx.fill();
    targetCtx.stroke();
    if (type === "enemyLaser") {
      targetCtx.fillStyle = "#fff4ff";
      targetCtx.fillRect(-2, -dh * .21, 4, dh * .42);
    }
    if (!loaded && (type === "shield" || type === "bomb")) {
      targetCtx.fillStyle = "#052326";
      targetCtx.textAlign = "center";
      targetCtx.font = "900 24px system-ui";
      targetCtx.fillText(type === "shield" ? "+" : "B", 0, 8);
    }
  }
  targetCtx.restore();
}

function drawParticles() {
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life * 2);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPopups() {
  ctx.save();
  ctx.textAlign = "center";
  ctx.font = "900 28px Inter, system-ui, sans-serif";
  ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
  ctx.shadowBlur = 10;
  for (const popup of popups) {
    ctx.globalAlpha = Math.max(0, Math.min(1, popup.life));
    ctx.fillStyle = popup.color;
    ctx.fillText(popup.text, popup.x, popup.y);
  }
  ctx.restore();
}

function rankForScore(score, wave) {
  if (score >= 70000 || wave >= 5) return "Emerald Ace";
  if (score >= 42000) return "Gasbreaker";
  if (score >= 22000) return "Star Guard";
  if (score >= 9000) return "Crystal Pilot";
  return "Cadet";
}

function updateRiftHud() {
  const rift = state.rift;
  const gateNumber = rift.outcomes.length + 1;
  els.wave.textContent = `${rift.cleared}/${riftCourse.length}`;
  els.rank.textContent = rift.perfect;
  els.riftTimer.textContent = `${Math.ceil(riftDuration - state.elapsed)}s`;
  els.bossStatus.hidden = true;
  let message = rift.expert ? 'Rift Expert · 12 split gates · 45 seconds' : 'Rift Run · 12 gates · 45 seconds';
  if (state.running) {
    if (rift.lastCrossing && state.elapsed - rift.lastCrossing < 1.1) {
      message = rift.feedback;
    } else {
      message = gateNumber > riftCourse.length ? 'Last gate crossed · Survive the final seconds'
        : rift.expert ? `Gate ${gateNumber}/12 · Gold ${goldPoints(rift).toLocaleString()} or repair +500`
        : `Gate ${gateNumber}/${riftCourse.length} · Aim for the gold diamond`;
    }
  }
  if (els.battleObjective.textContent !== message) els.battleObjective.textContent = message;
  els.objective.textContent = 'Survive 45 seconds. The center of your ship must cross each beam inside its opening.';
}

function updateHud() {
  els.score.textContent = state.rift ? state.score.toLocaleString() : format(state.score);
  els.shields.textContent = `${Math.round(state.shieldCharge)}%`;
  els.armor.textContent = state.shieldCells;
  els.weapon.textContent = `Mk ${roman(state.weaponLevel)}`;
  els.allies.textContent = state.allyTimer > 0 ? `${Math.ceil(state.allyTimer)}s` : "0s";
  if (state.running) els.rail.style?.setProperty?.('--ship-x', `${state.hero.x / canvas.width * 100}%`);
  if (state.rift) {
    updateRiftHud();
    return;
  }
  const firingBoss = enemies.find(enemy => enemy.type === 'boss' && enemy.hp > 0);
  els.bossAttackLabel.textContent = firingBoss && shotWarning(firingBoss) > 0 ? 'Cruiser charging · leave the violet lane' : 'Boss Cruiser';
  els.wave.textContent = state.wave;
  els.rank.textContent = rankForScore(state.score, state.wave);
  els.objective.textContent = !state.running
    ? state.ended ? 'Flight ended · Launch again to improve your score and wave record.' : 'Reach wave 5 or 70,000 points for Emerald Ace. Auto-fire is always on.'
    : state.wave >= 5 ? 'Wave 5 · Emerald Ace reached · Endless sector defense'
      : `Wave ${state.wave}/5 · ${Math.ceil(Math.max(0,state.wave*24-state.elapsed))}s to the next timed wave · Boss victories advance a wave`;
  if(state.running && state.score>=70000 && state.wave<5){
    els.objective.textContent=`Emerald Ace reached by score · Wave ${state.wave}/5 · Keep defending or bank your flight.`;
  }
  const nextWeapon=weaponThresholds[state.weaponLevel-1];
  const weaponGoal=nextWeapon?`Next Mk ${roman(state.weaponLevel+1)}: wave ${nextWeapon.wave} or ${nextWeapon.score.toLocaleString()} pts`:'Mk IV auto-fire ready';
  els.battleObjective.textContent=!state.running?'Auto-fire upgrades with waves or score.'
    :state.wave>=5||state.score>=70000?`Emerald Ace reached · ${weaponGoal}`:`Wave ${state.wave}/5 · ${weaponGoal}`;
  const boss = state.running && enemies.find(enemy=>enemy.type==='boss');
  els.bossStatus.hidden = !boss;
  if (boss) {
    els.bossHealth.max=boss.maxHp;
    els.bossHealth.value=Math.max(0,boss.hp);
    els.bossHealth.setAttribute('aria-label',`Boss Cruiser health: ${Math.max(0,boss.hp)} of ${boss.maxHp}`);
  }
}

function showBest() {
  if (state.rift) {
    const saved = readBests();
    const best = (saved ?? pendingBests)[courseKey()];
    riftBest = best?.score ?? 0;
    const scope = !saved || pendingBests[courseKey()] ? 'This visit' : 'Local best';
    els.best.textContent = best ? `${scope} · ${riftBest.toLocaleString()} pts · ${best.maxCleared}/12 gates`
      : 'Finish all 45 seconds to set a best';
    els.hint.textContent = els.best.textContent + (state.ended ? '' : ' · No arcade rewards');
    return;
  }
  try {
    const best=window.EmeraldArcade?.load?.()?.best?.galaxy;
    els.best.textContent=best && Number.isFinite(best.score) && best.score > 0
      ? `Your best: ${Math.round(best.score).toLocaleString()} points · ${rankForScore(best.score,Number.isFinite(best.wave)?best.wave:1)}`
      : 'Your first sector defense awaits · Records stay on this browser';
  } catch { els.best.textContent='Record unavailable; you can still fly.'; }
}

function loop(now) {
  // Use the pause-adjusted RAF clock for both the baseline and later frames.
  const delta = state.lastFrame === null ? 0 : Math.max(0, Math.min(0.033, (now - state.lastFrame) / 1000));
  state.lastFrame = now;
  update(delta);
  draw();
  requestAnimationFrame(loop);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function format(value) {
  if (value < 1000) return Math.round(value).toLocaleString();
  if (value < 1000000) return `${(value / 1000).toFixed(value < 10000 ? 1 : 0)}K`;
  return `${(value / 1000000).toFixed(1)}M`;
}

function roman(value) {
  return ["I", "II", "III", "IV"][value - 1] || "I";
}

els.startButton.addEventListener("click", startGame);
els.overlayStartButton.addEventListener('click', startGame);
els.finishButton.addEventListener('click',()=>endGame('retired'));
els.defenseMode.addEventListener('click', () => chooseMode(false));
els.riftMode.addEventListener('click', () => chooseMode(true));
els.expertMode.addEventListener('click', () => chooseMode(true, true, true));
window.addEventListener('storage', event => {
  if (event.key !== riftStorage && event.key !== null) return;
  if (event.newValue === null) pendingBests = {};
  if (state.rift) showBest();
});
window.addEventListener('emeraldarcade:reset', () => {
  pendingBests = {};
  if (state.rift) showBest();
});
window.addEventListener('pageshow', () => { if (state.rift) showBest(); });

function releasePointer() {
  const {owner, id} = pointer;
  pointer.active = false;
  pointer.id = pointer.owner = null;
  if (owner?.hasPointerCapture(id)) owner.releasePointerCapture(id);
}
function resetInput() { keys.clear(); releasePointer(); }
function isInteractiveTarget(target) { return target?.isContentEditable || target?.closest?.('button, a, input, textarea, select'); }

window.addEventListener("keydown", (event) => {
  if (isInteractiveTarget(event.target) || event.altKey || event.ctrlKey || event.metaKey) return;
  const key = event.key.toLowerCase();
  if (state.running && ['arrowleft','arrowright','arrowup','arrowdown','w','a','s','d'].includes(key)) {
    event.preventDefault();
    if (window.EmeraldArcade?.isPaused?.()) return;
    releasePointer(); keys.add(key);
  }
  if (event.key === " ") {
    event.preventDefault();
    if (!state.running && !event.repeat) startGame();
  }
});

window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur',resetInput);
window.addEventListener('emeraldarcade:pause',resetInput);
document.addEventListener('visibilitychange',()=>{if(document.hidden) resetInput();});

function setAim(event) {
  if (pointer.owner === canvas) Object.assign(pointer, canvasPoint(event));
  else {
    const rail = els.rail.getBoundingClientRect();
    pointer.x = (event.clientX - rail.left) / rail.width * canvas.width;
    pointer.y = state.hero.y;
  }
}

for (const surface of [canvas, els.rail]) {
  surface.addEventListener("pointerdown", (event) => {
    if (!state.running || pointer.active || window.EmeraldArcade?.isPaused?.() || event.isPrimary === false || event.button !== 0) return;
    event.preventDefault();
    keys.clear();
    canvas.focus({preventScroll:true});
    Object.assign(pointer, { active: true, id: event.pointerId, owner: surface });
    setAim(event);
    surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener("pointermove", (event) => {
    if (pointer.owner === surface && pointer.id === event.pointerId) setAim(event);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    surface.addEventListener(type, event => {
      if (pointer.owner === surface && pointer.id === event.pointerId) releasePointer();
    });
  }
}

background.addEventListener("load", draw);
sprites.addEventListener("load", () => {
  draw();
  drawAssetGuide();
});
sprites.addEventListener("error", drawAssetGuide);
if (sprites.complete) drawAssetGuide();
const flightParams = new URLSearchParams(window.location?.search);
const expertLink = flightParams.get('mode') === 'expert' ||
  (flightParams.get('mode') === 'rift' && flightParams.get('course') === 'expert');
chooseMode(expertLink || flightParams.get('mode') === 'rift', false, expertLink);
requestAnimationFrame(loop);
