(() => {
  const canvas = document.querySelector("#gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const overlay = document.querySelector("#gameOverlay");
  const startButton = document.querySelector("#startButton");
  const overlayTitle = document.querySelector("#overlayTitle");
  const overlayText = document.querySelector("#overlayText");
  const soundToggle = document.querySelector("#soundToggle");
  const unitButtons = [...document.querySelectorAll(".unit-card")];
  const stanceButtons = [...document.querySelectorAll(".stance-button")];
  const shardLabel = document.querySelector("#shardLabel");
  const incomeLabel = document.querySelector("#incomeLabel");
  const scoreLabel = document.querySelector("#scoreLabel");
  const timeLabel = document.querySelector("#timeLabel");
  const bestLabel = document.querySelector("#bestLabel");
  const statusLabel = document.querySelector("#statusLabel");
  const statusMeta = document.querySelector("#statusMeta");
  const playerHealth = document.querySelector("#playerHealth");
  const enemyHealth = document.querySelector("#enemyHealth");
  const baseReport = document.querySelector("#baseReport");
  const miningReport = document.querySelector("#miningReport");
  const threatReport = document.querySelector("#threatReport");
  const RUNNER_AT = 35;
  const BRUTE_AT = 95;

  const W = canvas.width;
  const H = canvas.height;
  const LANE_Y = 472;
  // Combat is resolved along X. Give the miners a separate foreground strip
  // and seat the crystal to the right of its worker, clear of the marching line.
  const MINE_Y = LANE_Y + 130;
  const ORE_OFFSET = 35;
  const STORAGE_KEY = "pepe-wars-best-v1";

  const assets = {
    miner: loadImage("assets/pepe-wars/miner-pepe.png"),
    brawler: loadImage("assets/pepe-wars/brawler-pepe.png"),
    archer: loadImage("assets/pepe-wars/archer-pepe.png"),
    mage: loadImage("assets/pepe-wars/mage-pepe.png"),
    enemyCrawler: loadImage("assets/pepe-wars/corrupt-grunt.png"),
    enemyRunner: loadImage("assets/pepe-wars/corrupt-runner.png"),
    enemyBoss: loadImage("assets/pepe-wars/corrupt-brute.png"),
    depositSmall: loadImage("assets/pepe-wars/shard-deposit-small.png"),
    depositMedium: loadImage("assets/pepe-wars/shard-deposit-medium.png"),
    depositLarge: loadImage("assets/pepe-wars/shard-deposit-large.png"),
    pepeBase: loadImage("assets/pepe-wars/emerald-citadel-v1.png"),
    corruptBase: loadImage("assets/pepe-wars/corrupt-citadel-v1.png"),
    arena: loadImage("assets/pepe-wars/pepe-wars-arena.png"),
  };

  const unitTypes = {
    miner: { name: "Miner Pepe", cost: 50, hp: 70, damage: 0, range: 0, speed: 32, rate: 2.2, income: 5, role: "miner" },
    brawler: { name: "Brawler Pepe", cost: 75, hp: 145, damage: 18, range: 34, speed: 46, rate: 0.72, role: "melee" },
    archer: { name: "Archer Pepe", cost: 110, hp: 95, damage: 20, range: 170, speed: 38, rate: 0.95, role: "range" },
    mage: { name: "Mage Pepe", cost: 145, hp: 86, damage: 15, range: 145, speed: 34, rate: 1.35, role: "splash" },
  };

  const enemyTypes = {
    crawler: { hp: 82, damage: 12, range: 30, speed: 34, rate: 0.9, reward: 18, sprite: "enemyCrawler" },
    runner: { hp: 62, damage: 10, range: 28, speed: 58, rate: 0.74, reward: 20, sprite: "enemyRunner" },
    brute: { hp: 185, damage: 24, range: 36, speed: 27, rate: 1.25, reward: 46, sprite: "enemyBoss" },
  };

  const state = {
    playing: false,
    ended: false,
    shards: 120,
    income: 8,
    score: 0,
    finalScore: null,
    elapsed: 0,
    playerBase: 1000,
    enemyBase: 1000,
    aiTimer: 1.4,
    aiBudget: 0,
    stance: "attack",
    best: readBest(),
  };

  const friendlies = [];
  const enemies = [];
  const shardDeposits = [];
  const projectiles = [];
  const floaters = [];
  const dust = [];
  let raf = 0;
  let last = null;
  let soundOn = true;

  function loadImage(src) {
    const image = new Image();
    image.src = src;
    return image;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function distance(a, b) {
    return Math.abs(a - b);
  }

  function format(value) {
    if (value < 1000) return Math.floor(value).toLocaleString();
    return `${(value / 1000).toFixed(value < 10000 ? 1 : 0)}K`;
  }

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  function readBest() {
    try { const value = Number(localStorage.getItem(STORAGE_KEY)); return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0; }
    catch { return 0; }
  }

  function rankFor(score, elapsed, win = false) {
    if (score >= 16000 || (win && elapsed < 150)) return "Shard General";
    if (score >= 9000 || (win && elapsed < 210)) return "Relic Captain";
    if (score >= 4200) return "Pepe Commander";
    if (score >= 1600) return "Lane Fighter";
    return "Fresh Recruit";
  }

  function resetGame() {
    if (window.EmeraldArcade?.isPaused?.()) return;
    window.EmeraldArcade?.beginSession("pepeWars", "pepe-wars.html");
    cancelAnimationFrame(raf);
    friendlies.length = 0;
    enemies.length = 0;
    resetDeposits();
    projectiles.length = 0;
    floaters.length = 0;
    dust.length = 0;
    Object.assign(state, {
      playing: true,
      ended: false,
      shards: 120,
      income: 8,
      score: 0,
    finalScore: null,
      elapsed: 0,
      playerBase: 1000,
      enemyBase: 1000,
      aiTimer: 1.4,
      aiBudget: 0,
      stance: "attack",
    });
    stanceButtons.forEach((button) => button.classList.toggle("is-selected", button.dataset.stance === "attack"));
    overlay.classList.add("is-hidden");
    statusLabel.textContent = "Train miners, then send fighters.";
    statusMeta.textContent = "Destroy the corrupt relic base before yours falls.";
    last = null;
    updateHud();
    canvas.focus();
    raf = requestAnimationFrame(loop);
  }

  function endGame(win) {
    if (!state.playing) return;
    // A base can fall later in the same combat pass as a unit kill. Settle
    // those already-earned rewards before freezing and recording the score.
    cleanupUnits(friendlies);
    cleanupUnits(enemies);
    state.playing = false;
    state.ended = true;
    const score = Math.floor(state.score + (win ? 2500 : 0) + Math.max(0, state.playerBase));
    if (score > state.best) {
      state.best = score;
      try { localStorage.setItem(STORAGE_KEY, String(score)); } catch { /* keep session best */ }
    }
    state.finalScore = score;
    const rank = rankFor(score, state.elapsed, win);
    let recordNotice = "";
    try {
      window.EmeraldArcade?.recordAndNotify("pepeWars", {
        played: true,
        score,
        rank,
        wins: win ? 1 : 0,
        time: Math.floor(state.elapsed),
      });
    } catch {
      recordNotice = " Arcade progress could not be saved.";
    }
    overlayTitle.textContent = win ? "Corrupt base cracked." : "Your relic base fell.";
    overlayText.textContent = `${format(score)} score - ${formatTime(state.elapsed)} - rank: ${rank}.${recordNotice}`;
    startButton.textContent = "Run Siege Back";
    overlay.classList.remove("is-hidden");
    startButton.focus();
    updateHud();
  }

  function spawnUnit(type, side = "friendly") {
    const spec = side === "friendly" ? unitTypes[type] : enemyTypes[type];
    const unit = {
      id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`,
      type,
      side,
      x: side === "friendly" ? 128 : 1152,
      y: LANE_Y + (Math.random() - 0.5) * 16,
      hp: spec.hp,
      maxHp: spec.hp,
      damage: spec.damage,
      range: spec.range,
      speed: spec.speed,
      rate: spec.rate,
      cooldown: Math.random() * 0.4,
      income: spec.income || 0,
      role: spec.role || "enemy",
      reward: spec.reward || 0,
      hitFlash: 0,
      gatherTimer: spec.role === "miner" ? spec.rate : 0,
      assignedDeposit: null,
      action: "idle",
      attackTimer: 0,
      stepTimer: Math.random() * 10,
    };
    if (side === "friendly") friendlies.push(unit);
    else enemies.push(unit);
  }

  function resetDeposits() {
    shardDeposits.length = 0;
    shardDeposits.push(
      { id: "near", x: 216, y: MINE_Y, amount: 170, max: 170, pulse: 0, sprite: "depositSmall", size: 58 },
      { id: "mid", x: 318, y: MINE_Y, amount: 230, max: 230, pulse: 0, sprite: "depositMedium", size: 70 },
      { id: "deep", x: 438, y: MINE_Y, amount: 310, max: 310, pulse: 0, sprite: "depositLarge", size: 80 },
    );
  }

  function train(type) {
    if (!state.playing || window.EmeraldArcade?.isPaused?.() || !unitTypes[type]) return;
    const spec = unitTypes[type];
    if (state.shards < spec.cost) {
      statusLabel.textContent = "Need more shards";
      statusMeta.textContent = `${spec.cost} shards required for ${spec.name}`;
      return;
    }
    state.shards -= spec.cost;
    spawnUnit(type, "friendly");
    statusLabel.textContent = `${spec.name} trained`;
    statusMeta.textContent = type === "miner" ? "miner heading to a shard deposit" : "Pepe army moving out";
    updateHud();
  }

  function claimDeposit(unit) {
    const liveDeposits = shardDeposits.filter((deposit) => deposit.amount > 0);
    if (!liveDeposits.length) return null;
    const assignedCounts = new Map(liveDeposits.map((deposit) => [deposit.id, 0]));
    for (const miner of friendlies) {
      if (miner.hp > 0 && miner.role === "miner" && miner.assignedDeposit && assignedCounts.has(miner.assignedDeposit)) {
        assignedCounts.set(miner.assignedDeposit, assignedCounts.get(miner.assignedDeposit) + 1);
      }
    }
    liveDeposits.sort((a, b) => {
      const crowd = assignedCounts.get(a.id) - assignedCounts.get(b.id);
      if (crowd !== 0) return crowd;
      return Math.abs(unit.x - a.x) - Math.abs(unit.x - b.x);
    });
    unit.assignedDeposit = liveDeposits[0].id;
    return liveDeposits[0];
  }

  function depositFor(unit) {
    const deposit = shardDeposits.find((item) => item.id === unit.assignedDeposit && item.amount > 0);
    return deposit || claimDeposit(unit);
  }

  function updateMiner(unit, dt) {
    const deposit = depositFor(unit);
    if (!deposit) {
      unit.action = "idle";
      return;
    }
    const dx = deposit.x - unit.x;
    const close = Math.abs(dx) < 16;
    if (!close) {
      const dir = Math.sign(dx);
      unit.action = "run";
      unit.x += dir * unit.speed * dt;
      unit.y += (deposit.y - unit.y) * dt * 2.2;
      if (Math.random() < dt * 2.2) {
        dust.push({
          x: unit.x - dir * 18,
          y: unit.y - 3,
          vx: -dir * (18 + Math.random() * 18),
          life: 0.38,
          color: "rgba(116,255,197,",
        });
      }
      return;
    }

    unit.action = "gather";
    unit.gatherTimer -= dt;
    if (unit.gatherTimer <= 0) {
      const mined = Math.min(unit.income, deposit.amount);
      unit.gatherTimer += unit.rate;
      deposit.amount -= mined;
      deposit.pulse = 1;
      state.shards += mined;
      state.income += 0.02;
      state.score += mined * 6;
      floaters.push({ x: deposit.x + ORE_OFFSET, y: deposit.y - 62, text: `+${mined}`, color: "#74ffc5", life: 0.65 });
      projectiles.push({
        x: deposit.x + ORE_OFFSET,
        y: deposit.y - 40,
        tx: unit.x,
        ty: unit.y - 48,
        life: 0.22,
        max: 0.22,
        color: "#74ffc5",
        splash: false,
      });
      if (deposit.amount <= 0) {
        unit.assignedDeposit = null;
        floaters.push({ x: deposit.x, y: deposit.y - 82, text: "DEPLETED", color: "#d8b45f", life: 0.85 });
      }
    }
  }

  function setStance(stance) {
    if (!state.playing || window.EmeraldArcade?.isPaused?.() || !["attack","hold","defend"].includes(stance)) return;
    state.stance = stance;
    stanceButtons.forEach((button) => button.classList.toggle("is-selected", button.dataset.stance === stance));
    statusLabel.textContent = `${stance[0].toUpperCase()}${stance.slice(1)} stance`;
    statusMeta.textContent = stance === "attack" ? "army pushes the corrupt base" : stance === "hold" ? "army returns to the center line" : "army returns to defend your relic base";
    updateHud();
  }

  function targetFor(unit) {
    const list = unit.side === "friendly" ? enemies : friendlies;
    let best = null;
    let bestDist = Infinity;
    for (const target of list) {
      if (target.hp <= 0) continue;
      const d = distance(unit.x, target.x);
      if (d < bestDist) {
        best = target;
        bestDist = d;
      }
    }
    return best;
  }

  function lineLimit(unit) {
    if (unit.side !== "friendly") return 1180;
    if (state.stance === "attack") return 1168;
    if (state.stance === "hold") return 650;
    return 330;
  }

  function updateUnits(dt) {
    for (const unit of [...friendlies, ...enemies]) {
      if (unit.hp <= 0) continue;
      unit.cooldown = Math.max(0, unit.cooldown - dt);
      unit.attackTimer = Math.max(0, unit.attackTimer - dt * 6);
      unit.hitFlash = Math.max(0, unit.hitFlash - dt * 5);
      unit.stepTimer += dt * unit.speed * 0.12;
      unit.action = "idle";
      if (unit.role === "miner" && unit.side === "friendly") {
        updateMiner(unit, dt);
        continue;
      }

      const fallback = lineLimit(unit);
      if (unit.side === "friendly" && state.stance !== "attack" && unit.x > fallback) {
        unit.action = "run";
        unit.x = Math.max(fallback, unit.x - unit.speed * dt);
        continue;
      }
      const target = targetFor(unit);
      const baseX = unit.side === "friendly" ? 1195 : 85;
      const enemyBaseDistance = distance(unit.x, baseX);
      const targetDistance = target ? distance(unit.x, target.x) : Infinity;
      const inRange = target && targetDistance <= unit.range + 22;
      const baseInRange = enemyBaseDistance <= Math.max(36, unit.range);

      if ((inRange || baseInRange) && unit.damage > 0) {
        unit.action = "attack";
        if (unit.cooldown <= 0) {
          unit.cooldown = unit.rate;
          if (inRange) hitUnit(unit, target);
          else { hitBase(unit); if (!state.playing) return; }
        }
      } else {
        const dir = unit.side === "friendly" ? 1 : -1;
        const limit = lineLimit(unit);
        const canMove = unit.side === "enemy" || (dir > 0 ? unit.x < limit : unit.x > limit);
        if (canMove) {
          unit.action = "run";
          unit.x = unit.side === "friendly" ? Math.min(limit, unit.x + unit.speed * dt) : unit.x + dir * unit.speed * dt;
          if (Math.random() < dt * 2.6) {
            dust.push({
              x: unit.x - dir * 18,
              y: unit.y - 3,
              vx: -dir * (18 + Math.random() * 18),
              life: 0.38,
              color: unit.side === "friendly" ? "rgba(116,255,197," : "rgba(255,77,109,",
            });
          }
        }
      }
    }

    cleanupUnits(friendlies);
    cleanupUnits(enemies);
  }

  function hitUnit(attacker, target) {
    attacker.attackTimer = 1;
    target.hp -= attacker.damage;
    target.hitFlash = 1;
    if (attacker.role === "range" || attacker.role === "splash") {
      projectiles.push({
        x: attacker.x,
        y: attacker.y - 34,
        tx: target.x,
        ty: target.y - 30,
        life: 0.18,
        max: 0.18,
        color: attacker.role === "splash" ? "#a855ff" : "#9cff6b",
        splash: attacker.role === "splash",
      });
      if (attacker.role === "splash") {
        for (const enemy of enemies) {
          if (enemy !== target && distance(enemy.x, target.x) < 70) {
            enemy.hp -= attacker.damage * 0.35;
            enemy.hitFlash = 0.7;
          }
        }
      }
    } else {
      floaters.push({ x: target.x, y: target.y - 48, text: "POW", color: "#ffd86b", life: 0.35 });
      projectiles.push({
        x: attacker.x + (attacker.side === "friendly" ? 18 : -18),
        y: attacker.y - 42,
        tx: target.x,
        ty: target.y - 36,
        life: 0.12,
        max: 0.12,
        color: attacker.side === "friendly" ? "#74ffc5" : "#ff4d6d",
        splash: true,
        melee: true,
      });
    }
  }

  function hitBase(attacker) {
    attacker.attackTimer = 1;
    if (attacker.side === "friendly") {
      state.enemyBase = Math.max(0, state.enemyBase - attacker.damage);
      state.score += attacker.damage * 3;
      if (state.enemyBase <= 0) endGame(true);
    } else {
      state.playerBase = Math.max(0, state.playerBase - attacker.damage);
      if (state.playerBase <= 0) endGame(false);
    }
  }

  function cleanupUnits(list) {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const unit = list[i];
      if (unit.hp > 0) continue;
      list.splice(i, 1);
      if (unit.side === "enemy") {
        state.shards += unit.reward;
        state.score += unit.reward * 18;
        floaters.push({ x: unit.x, y: unit.y - 46, text: `+${unit.reward}`, color: "#74ffc5", life: 0.65 });
      }
    }
  }

  function enemyRoster() {
    return state.elapsed > BRUTE_AT ? ["crawler", "runner", "brute"] : state.elapsed > RUNNER_AT ? ["crawler", "runner"] : ["crawler"];
  }

  function updateAi(dt) {
    state.aiBudget += dt * (24 + state.elapsed * 0.11);
    state.aiTimer -= dt;
    if (state.aiTimer > 0) return;
    const choices = enemyRoster();
    const type = choices[Math.floor(Math.random() * choices.length)];
    const cost = type === "brute" ? 105 : type === "runner" ? 52 : 38;
    if (state.aiBudget >= cost) {
      state.aiBudget -= cost;
      spawnUnit(type, "enemy");
    }
    state.aiTimer = clamp(2.6 - state.elapsed * 0.006, 0.72, 2.6);
  }

  function updateEffects(dt) {
    for (const deposit of shardDeposits) {
      deposit.pulse = Math.max(0, deposit.pulse - dt * 3);
    }
    for (let i = projectiles.length - 1; i >= 0; i -= 1) {
      const p = projectiles[i];
      p.life -= dt;
      if (p.life <= 0) projectiles.splice(i, 1);
    }
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      const f = floaters[i];
      f.life -= dt;
      f.y -= dt * 34;
      if (f.life <= 0) floaters.splice(i, 1);
    }
    for (let i = dust.length - 1; i >= 0; i -= 1) {
      const d = dust[i];
      d.life -= dt;
      d.x += d.vx * dt;
      d.y -= dt * 8;
      if (d.life <= 0) dust.splice(i, 1);
    }
  }

  function update(dt) {
    state.elapsed += dt;
    state.shards += state.income * dt;
    updateAi(dt);
    updateUnits(dt);
    updateEffects(dt);
    updateHud();
  }

  function updateHud() {
    shardLabel.textContent = Math.floor(state.shards);
    incomeLabel.textContent = `${state.income.toFixed(1)}/s`;
    scoreLabel.textContent = format(state.finalScore ?? state.score);
    playerHealth.value = state.playerBase;
    enemyHealth.value = state.enemyBase;
    threatReport.textContent = state.elapsed > BRUTE_AT ? "Enemy roster: crawlers, runners and brutes" : state.elapsed > RUNNER_AT ? `Enemy roster: crawlers and runners · brutes join in ${Math.ceil(BRUTE_AT - state.elapsed)}s` : `Enemy roster: crawlers · runners join in ${Math.ceil(RUNNER_AT - state.elapsed)}s`;
    const depositsLeft = shardDeposits.reduce((total, deposit) => total + deposit.amount, 0);
    const miners = friendlies.filter(unit => unit.hp > 0 && unit.role === "miner").length;
    miningReport.textContent = `${miners} live miners · ${depositsLeft} / 710 deposit shards remaining${depositsLeft === 0 ? " · miners idle; passive income continues" : ""}`;
    baseReport.textContent = `Your base ${state.playerBase} / 1000 · Corrupt base ${state.enemyBase} / 1000`;
    timeLabel.textContent = formatTime(state.elapsed);
    bestLabel.textContent = format(state.best);
    const paused = Boolean(window.EmeraldArcade?.isPaused?.());
    unitButtons.forEach(button => { button.disabled = !state.playing || paused || state.shards < unitTypes[button.dataset.unit].cost; });
    stanceButtons.forEach(button => {
      button.disabled = !state.playing || paused;
      button.setAttribute("aria-pressed", String(button.dataset.stance === state.stance));
    });
  }

  function drawBackground() {
    ctx.fillStyle = "#03100c";
    ctx.fillRect(0, 0, W, H);
    if (assets.arena.complete && assets.arena.naturalWidth) {
      ctx.drawImage(assets.arena, 0, 0, W, H);
    }
    ctx.save();
    const shade = ctx.createLinearGradient(0, LANE_Y - 210, 0, MINE_Y + 30);
    shade.addColorStop(0, "rgba(2,8,8,0)");
    shade.addColorStop(.55, "rgba(2,8,8,.6)");
    shade.addColorStop(1, "rgba(2,8,8,.18)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, LANE_Y - 210, W, H - LANE_Y + 210);
    ctx.strokeStyle = "rgba(216, 180, 95, 0.34)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, LANE_Y + 48);
    ctx.lineTo(W, LANE_Y + 48);
    ctx.stroke();
    ctx.restore();
  }

  function drawBase(x, hp, color, label) {
    ctx.save();
    ctx.translate(x, LANE_Y - 58);
    const sprite = label === "PEPE" ? assets.pepeBase : assets.corruptBase;
    if (sprite.complete && sprite.naturalWidth) {
      ctx.drawImage(sprite, -85, -102, 170, 170);
    } else {
    ctx.fillStyle = "rgba(2, 8, 6, 0.86)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.fillRect(-48, -74, 96, 142);
    ctx.strokeRect(-48, -74, 96, 142);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 22;
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.lineTo(24, -5);
    ctx.lineTo(0, 38);
    ctx.lineTo(-24, -5);
    ctx.closePath();
    ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(1,8,6,.9)";
    ctx.fillRect(-60, 72, 120, 38);
    ctx.fillStyle = "#effff7";
    ctx.font = "900 16px Arial";
    ctx.textAlign = "center";
    ctx.fillText(label, 0, 91);
    ctx.fillStyle = "#26352d";
    ctx.fillRect(-54, 97, 108, 7);
    ctx.fillStyle = color;
    ctx.fillRect(-54, 97, 108 * clamp(hp / 1000, 0, 1), 7);
    ctx.restore();
  }

  function drawDeposits() {
    ctx.save();
    for (const deposit of shardDeposits) {
      const ratio = clamp(deposit.amount / deposit.max, 0, 1);
      const sprite = assets[deposit.sprite];
      const glow = ratio * 12 + deposit.pulse * 14;
      ctx.save();
      ctx.translate(deposit.x + ORE_OFFSET, deposit.y);
      ctx.globalAlpha = 0.38 + ratio * 0.62;
      ctx.shadowColor = "#74ffc5";
      ctx.shadowBlur = glow;
      ctx.save();
      const scale = 0.78 + ratio * 0.22 + deposit.pulse * 0.08;
      ctx.scale(scale, scale);
      if (sprite?.complete && sprite.naturalWidth) {
        const aspect = sprite.naturalWidth / sprite.naturalHeight || 1;
        const h = deposit.size;
        const w = h * aspect;
        ctx.drawImage(sprite, -w / 2, -h + 3, w, h);
      } else {
        ctx.translate(0,-32);
        ctx.fillStyle = ratio > 0 ? "#74ffc5" : "#384b42";
        ctx.beginPath();
        ctx.moveTo(0, -42);
        ctx.lineTo(26, -10);
        ctx.lineTo(12, 32);
        ctx.lineTo(-18, 34);
        ctx.lineTo(-30, -8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(1, 8, 6, 0.72)";
      ctx.fillRect(-29, 7, 58, 6);
      ctx.fillStyle = "#74ffc5";
      ctx.fillRect(-29, 7, 58 * ratio, 6);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawUnit(unit) {
    const spec = unit.side === "friendly" ? unitTypes[unit.type] : enemyTypes[unit.type];
    const sprite = unit.side === "friendly" ? assets[unit.type] : assets[spec.sprite];
    const dir = unit.side === "friendly" ? 1 : -1;
    const size = unit.side === "friendly" ? (unit.type === "miner" ? 78 : unit.type === "brawler" ? 104 : 108) : unit.type === "brute" ? 136 : unit.type === "runner" ? 104 : 96;
    const walk = Math.sin(unit.stepTimer);
    const runBob = unit.action === "run" ? walk * 5 : 0;
    const gatherBob = unit.action === "gather" ? Math.sin(state.elapsed * 8 + unit.x) * 4 : 0;
    const attackLunge = unit.action === "attack" ? Math.sin(unit.attackTimer * Math.PI) * 13 : 0;
    const hitKick = unit.hitFlash > 0 ? (unit.side === "friendly" ? -1 : 1) * unit.hitFlash * 7 : 0;
    const squash = unit.action === "run" ? 1 + Math.abs(walk) * 0.035 : unit.action === "attack" ? 1.06 : 1;
    const stretch = unit.action === "run" ? 1 - Math.abs(walk) * 0.025 : unit.action === "attack" ? 0.96 : 1;
    ctx.save();
    ctx.fillStyle = "#020906bb";
    ctx.beginPath();ctx.ellipse(unit.x,unit.y+3,size*.36,8,0,0,Math.PI*2);ctx.fill();
    ctx.translate(unit.x + dir * attackLunge + hitKick, unit.y + runBob + gatherBob);
    if (dir < 0) ctx.scale(-1, 1);
    ctx.rotate(unit.action === "run" ? walk * 0.035 : unit.action === "attack" ? -0.08 : 0);
    ctx.scale(squash, stretch);
    ctx.globalAlpha = unit.hp > 0 ? 1 : 0.5;
    ctx.shadowColor = unit.side === "friendly" ? "#39ff9a" : "#ff4d6d";
    ctx.shadowBlur = 10 + unit.hitFlash * 18;
    if (sprite?.complete && sprite.naturalWidth) {
      const aspect = sprite.naturalWidth / sprite.naturalHeight || 1;
      const drawW = size * aspect;
      ctx.drawImage(sprite, -drawW / 2, -size * 0.92, drawW, size);
    } else {
      ctx.fillStyle = unit.side === "friendly" ? "#39ff9a" : "#ff4d6d";
      ctx.beginPath();
      ctx.arc(0, -28, size / 3, 0, Math.PI * 2);
      ctx.fill();
    }
    if (unit.hitFlash > 0) {
      ctx.globalAlpha = unit.hitFlash * 0.45;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, -36, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    ctx.save();
    ctx.fillStyle = "rgba(2,8,6,0.8)";
    ctx.fillRect(unit.x - 34, unit.y - size * 1.0, 68, 5);
    ctx.fillStyle = unit.side === "friendly" ? "#39ff9a" : "#ff4d6d";
    ctx.fillRect(unit.x - 34, unit.y - size * 1.0, 68 * clamp(unit.hp / unit.maxHp, 0, 1), 5);
    ctx.restore();
  }

  function drawProjectiles() {
    ctx.save();
    for (const p of projectiles) {
      const progress = 1 - clamp(p.life / p.max, 0, 1);
      const x = p.x + (p.tx - p.x) * progress;
      const y = p.y + (p.ty - p.y) * progress + Math.sin(progress * Math.PI) * -24;
      if (p.melee) {
        ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
        ctx.strokeStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 18;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(p.tx, p.ty, 18 + progress * 18, -0.7, 0.9);
        ctx.stroke();
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.strokeStyle = p.color;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 16;
      ctx.lineWidth = p.splash ? 4 : 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, p.splash ? 8 : 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDust() {
    ctx.save();
    for (const d of dust) {
      const alpha = clamp(d.life / 0.38, 0, 1);
      ctx.fillStyle = `${d.color}${alpha * 0.32})`;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, 14 * alpha, 5 * alpha, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawFloaters() {
    ctx.save();
    ctx.font = "900 16px Arial";
    ctx.textAlign = "center";
    for (const f of floaters) {
      ctx.globalAlpha = clamp(f.life / 0.5, 0, 1);
      ctx.fillStyle = f.color;
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 10;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }

  function draw() {
    drawBackground();
    drawBase(82, state.playerBase, "#39ff9a", "PEPE");
    drawBase(1198, state.enemyBase, "#ff4d6d", "CORRUPT");
    drawDeposits();
    drawDust();
    const allUnits = [...friendlies, ...enemies].sort((a, b) => a.y - b.y);
    for (const unit of allUnits) drawUnit(unit);
    drawProjectiles();
    drawFloaters();
  }

  function loop(now) {
    // Use the pause-adjusted RAF clock for both the baseline and later frames.
    const dt = last === null ? 0 : Math.max(0, Math.min(0.033, (now - last) / 1000));
    last = now;
    if (state.playing) update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  window.addEventListener("emeraldarcade:pause", updateHud);
  unitButtons.forEach((button) => button.addEventListener("click", () => train(button.dataset.unit)));
  stanceButtons.forEach((button) => button.addEventListener("click", () => setStance(button.dataset.stance)));
  startButton.addEventListener("click", resetGame);
  soundToggle.addEventListener("click", () => {
    soundOn = !soundOn;
    soundToggle.textContent = `Sound: ${soundOn ? "on" : "off"}`;
    soundToggle.setAttribute("aria-pressed", String(soundOn));
  });
  window.addEventListener("keydown", (event) => {
    if (window.EmeraldArcade?.isPaused?.() || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target?.closest?.("button,a,input,select,textarea,[contenteditable]")) return;
    if (event.key === "1") train("miner");
    if (event.key === "2") train("brawler");
    if (event.key === "3") train("archer");
    if (event.key === "4") train("mage");
    if (event.key.toLowerCase() === "a") setStance("attack");
    if (event.key.toLowerCase() === "h") setStance("hold");
    if (event.key.toLowerCase() === "d") setStance("defend");
    if (event.key === "Enter" && !state.playing) resetGame();
  });

  resetDeposits();
  updateHud();
  draw();
})();
