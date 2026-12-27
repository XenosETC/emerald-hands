(() => {
  const canvas = document.querySelector("#gameCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const overlay = document.querySelector("#gameOverlay");
  const startButton = document.querySelector("#startButton");
  const resumeButton = document.querySelector("#resumeDefenseButton");
  const checkpointHint = document.querySelector("#checkpointHint");
  const checkpointStore = window.EmeraldTowerCheckpoint;
  const mapCatalog = window.EmeraldTowerMaps;
  const bossEngine = window.EmeraldTowerBosses;
  const mapSelect = document.querySelector("#mapSelect");
  const mapDescription = document.querySelector("#mapDescription");
  const mapRecord = document.querySelector("#mapRecord");
  const mapLabel = document.querySelector("#mapLabel");
  const mapMenuButton = document.querySelector("#mapMenuButton");
  const mapMenuTitle = mapMenuButton.title;
  const routePreviewToggle = document.querySelector("#routePreviewToggle");
  const planPlacementButton = document.querySelector("#planPlacementButton");
  const placementTools = document.querySelector("#placementTools");
  const placementPanel = document.querySelector("#placementPanel");
  const placementTitle = document.querySelector("#placementTitle");
  const placementCoverage = document.querySelector("#placementCoverage");
  const placementHint = document.querySelector("#placementHint");
  const confirmPlacementButton = document.querySelector("#confirmPlacementButton");
  const cancelPlacementButton = document.querySelector("#cancelPlacementButton");
  const towerCoverage = document.querySelector("#towerCoverage");
  let resumeCheckpoint = null;
  let pendingRestart = null;
  const overlayTitle = document.querySelector("#overlayTitle");
  const overlayText = document.querySelector("#overlayText");
  const soundToggle = document.querySelector("#soundToggle");
  const waveButton = document.querySelector("#waveButton");
  const speedButton = document.querySelector("#speedButton");
  const undoBuildButton = document.querySelector("#undoBuildButton");
  const buildHistory = [];
  const BUILD_HISTORY_LIMIT = 12;
  let buildTime = 0;
  let combatSpeed = 1;
  const heroAbility = document.querySelector("#heroAbility");
  const heroNovaButton = document.querySelector("#heroNovaButton");
  const heroNovaHint = document.querySelector("#heroNovaHint");
  const heroNovaButton2 = document.querySelector("#heroNovaButton2");
  const heroNovaHint2 = document.querySelector("#heroNovaHint2");
  const padButtons = [...document.querySelectorAll("[data-pad]")];
  const towerButtons = [...document.querySelectorAll(".tower-button")];
  const scoreLabel = document.querySelector("#scoreLabel");
  const shardLabel = document.querySelector("#shardLabel");
  const waveLabel = document.querySelector("#waveLabel");
  const vaultLabel = document.querySelector("#vaultLabel");
  const mapPlanText = document.querySelector("#mapPlanText");
  const relicStatus = document.querySelector("#relicStatus");
  const vaultCaption = document.querySelector("#vaultCaption");
  const relicThreatSummary = document.querySelector("#relicThreatSummary");
  const bestLabel = document.querySelector("#bestLabel");
  const coverageButton = document.querySelector("#coverageButton");
  const coverageDetail = document.querySelector("#coverageDetail");
  const coverageSummary = document.querySelector("#coverageSummary");
  let showCoverage = false;
  let coverageCache = null;
  const statusLabel = document.querySelector("#statusLabel");
  const statusMeta = document.querySelector("#statusMeta");
  const campaignProgress = document.querySelector("#campaignProgress");
  const campaignLabel = document.querySelector("#campaignLabel");
  const commandTabs = [...document.querySelectorAll("[data-command-tab]")];
  const intelTab = commandTabs.find(button => button.dataset.commandTab === "intel");
  const waveReportPanel = document.querySelector("#waveReport");
  const waveReportTitle = document.querySelector("#waveReportTitle");
  const waveReportSummary = document.querySelector("#waveReportSummary");
  const waveReportLeaks = document.querySelector("#waveReportLeaks");
  const waveReportAdvice = document.querySelector("#waveReportAdvice");
  const waveScouting = document.querySelector("#waveScouting");
  const scoutingTitle = document.querySelector("#scoutingTitle");
  const scoutingRoster = document.querySelector("#scoutingRoster");
  let scoutingWave = 0;
  const arrivalPanel = document.querySelector("#arrivalPanel");
  const arrivalTitle = document.querySelector("#arrivalTitle");
  const arrivalSummary = document.querySelector("#arrivalSummary");
  const arrivalProgress = document.querySelector("#arrivalProgress");
  const arrivalQueue = document.querySelector("#arrivalQueue");
  const arrivalHint = document.querySelector("#arrivalHint");
  let arrivalQueueKey = null;
  const commandViews = { build: document.querySelector("#buildView"), manage: document.querySelector("#manageView"), intel: document.querySelector("#intelView") };
  const commandHint = document.querySelector("#commandHint");
  const nextWaveHint = document.querySelector("#nextWaveHint");
  const bossHealth = document.querySelector("#bossHealth");
  const bossHealthLabel = document.querySelector("#bossHealthLabel");
  const bossHealthBar = document.querySelector("#bossHealthBar");
  const focusPanel = document.querySelector("#focusPanel");
  const focusButton = document.querySelector("#focusButton");
  const ambushButton = document.querySelector("#ambushButton");
  const clearFocusButton = document.querySelector("#clearFocusButton");
  const focusReadout = document.querySelector("#focusReadout");
  const AMBUSH_RADIUS = 92;
  let fireOrder = null;
  const battleFx = window.EmeraldBattleFX?.create();
  const targetModeButton = document.querySelector("#targetModeButton");
  const targetModeHint = document.querySelector("#targetModeHint");
  const targetModes = ["first", "strong", "last", "close"];
  const targetLabels = { first: "First", strong: "Strong", last: "Last", close: "Close" };
  const targetHints = { first: "Furthest along the road in range.", strong: "Highest maximum health in range; road progress breaks ties.", last: "Least advanced along the road in range.", close: "Nearest to this tower; road progress breaks ties." };
  const padHint = document.querySelector("#padHint");
  const padControls = document.querySelector(".pad-controls");
  const manageEmpty = document.querySelector("#manageEmpty");
  const selectedPortrait = document.querySelector("#selectedPortrait");
  const towerPanelTitle = document.querySelector("#towerPanelTitle");
  function setCommandView(view) {
    if (!commandViews[view]) return;
    for (const [key,node] of Object.entries(commandViews)) node.hidden = key !== view;
    commandTabs.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.commandTab === view)));
    if (view === "intel") { reportUnread = false; renderWaveReport(); updateArrivalForecast(); }
    if (view === "manage") updateTowerPanel();
  }
  const towerPanel = document.querySelector("#towerPanel");
  const towerDetails = document.querySelector("#towerDetails");
  const towerCombatRecord = document.querySelector("#towerCombatRecord");
  const towerTargetReadout = document.querySelector("#towerTargetReadout");
  const pathButtons = [...document.querySelectorAll("[data-upgrade-path]")];
  const moveButton = document.querySelector("#moveTowerButton");
  const sellButton = document.querySelector("#sellTowerButton");
  const cancelMoveButton = document.querySelector("#cancelMoveButton");
  const wavePreview = document.querySelector("#wavePreview");
  const towerGuide = document.querySelector("#towerGuide");

  const W = canvas.width;
  const H = canvas.height;
  const STORAGE_KEY = "pepe-tower-defense-best-v1";
  const MASTERY_KEY = "pepe-tower-defense-mastery-v1";
  const pepe = new Image();
  pepe.src = "assets/pepecoin-run/pepecoin-classic.png";
  let courtyard;
  const relicBaseSprite = loadImage("assets/pepe-tower-defense/relic-base-v1.webp");
  relicBaseSprite.addEventListener("load", () => { if (!state.playing) draw(); });
  const flame = new Image();
  flame.src = "assets/pepe-relic-rumble/origin-flame.png";
  const towerSprites = {
    pepe: loadImage("assets/pepe-tower-defense/pepe-blaster-sprite.png"),
    shard: loadImage("assets/pepe-tower-defense/shard-slow-sprite.png"),
    relic: loadImage("assets/pepe-tower-defense/relic-cannon-sprite.png"),
    mage: loadImage("assets/pepe-tower-defense/pepe-mage-sprite.png"),
    archer: loadImage("assets/pepe-tower-defense/pepe-archer-sprite.png"),
    alchemist: loadImage("assets/pepe-tower-defense/alchemist-concept-v1.webp"),
    hero: loadImage("assets/pepe-tower-defense/hero-base-v1.webp"),
    ballista: loadImage("assets/pepe-tower-defense/pepe-ballista-concept-v1.webp"),
    druid: loadImage("assets/pepe-tower-defense/pepe-druid-concept-v1.webp"),
  };
  const evolvedTowerSprites = {
    pepe: loadImage("assets/pepe-tower-defense/pepe-blaster-evolved-sprite.png"),
    shard: loadImage("assets/pepe-tower-defense/shard-slow-evolved-sprite.png"),
    relic: loadImage("assets/pepe-tower-defense/relic-cannon-evolved-sprite.png"),
    mage: loadImage("assets/pepe-tower-defense/pepe-mage-evolved-sprite.png"),
    archer: loadImage("assets/pepe-tower-defense/pepe-archer-evolved-sprite.png"),
    alchemist: loadImage("assets/pepe-tower-defense/alchemist-evolved-v1.webp"),
    hero: loadImage("assets/pepe-tower-defense/hero-evolved-v1.webp"),
    ballista: loadImage("assets/pepe-tower-defense/ballista-evolved-v1.webp"),
    druid: loadImage("assets/pepe-tower-defense/druid-evolved-v1.webp"),
  };
  const tierThreeSprites = Object.fromEntries(Object.keys(towerSprites).map(type => [type, loadImage(`assets/pepe-tower-defense/${type}-tier3-v1.webp`)]));
  const longWatchSprites = Object.fromEntries(Object.keys(towerSprites).map(type => [type, loadImage(`assets/pepe-tower-defense/${type}-long-watch-v1.webp`)]));
  function towerVisualStage(tower) {
    if ((tower.tiers?.utility || 0) >= 3) return "longWatch";
    if (tower.evolved) return "evolved";
    if (tower.level >= 3) return "tierThree";
    return "base";
  }
  function towerVisualSprite(tower) {
    const stages = { base: towerSprites, tierThree: tierThreeSprites, evolved: evolvedTowerSprites, longWatch: longWatchSprites };
    return stages[towerVisualStage(tower)][tower.type];
  }
  function loadedTowerSprite(tower) {
    const selected = towerVisualSprite(tower);
    if (selected.complete && selected.naturalWidth) return selected;
    const fallback = tower.evolved ? evolvedTowerSprites[tower.type] : towerSprites[tower.type];
    return fallback.complete && fallback.naturalWidth ? fallback : towerSprites[tower.type];
  }
  const goblinBrute = loadImage("assets/pepe-tower-defense/goblin-brute-v1.webp");
  const enemySprites = {
    goblin: loadImage("assets/pepe-tower-defense/goblin-raider-v1.webp"),
    shieldbearer: loadImage("assets/pepe-tower-defense/goblin-shieldbearer-v1.webp"),
    specter: loadImage("assets/pepe-tower-defense/emerald-specter-v1.webp"),
    tyrant: loadImage("assets/pepe-tower-defense/jade-tyrant-v1.webp"),
    sovereign: loadImage("assets/pepe-tower-defense/relic-sovereign-v1.webp"),
    brute: goblinBrute,
    warboss: goblinBrute,
    grunt: loadImage("assets/pepe-tower-defense/enemy-crawler-sprite.png"),
    elite: loadImage("assets/pepe-tower-defense/enemy-crawler-sprite.png"),
    runner: loadImage("assets/pepe-tower-defense/enemy-runner-sprite.png"),
    boss: loadImage("assets/pepe-tower-defense/enemy-boss-sprite.png"),
  };

  const RELIC_MAX_HEALTH = 100;
  const GAUNTLET_HEALTH = 6;
  const GAUNTLET_WAVES = [20,35,50];
  const challengeRequest = new URLSearchParams(location.search);
  const openGauntlet = challengeRequest.get("challenge") === "gauntlet";
  let rememberedMap;
  try { rememberedMap = localStorage.getItem("pepe-tower-defense-selected-map"); } catch { /* default map */ }
  let activeMap = (openGauntlet && mapCatalog.get(challengeRequest.get("map"))) || mapCatalog.get(rememberedMap) || mapCatalog.maps[0];
  let relicBase = activeMap.relic;
  let path = activeMap.routes[0];
  let pads = activeMap.pads;
  let relicHitFlash = 0;
  function applyMap(map) {
    activeMap = map; relicBase = map.relic; path = map.routes[0]; pads = map.pads;
    courtyard = loadImage(map.art);
    courtyard.addEventListener("load", () => { if (!state.playing) draw(); });
    mapSelect.value = map.id;
    mapLabel.textContent = map.name;
    padControls.setAttribute("data-pad-count",String(pads.length));
    try { localStorage.setItem("pepe-tower-defense-selected-map",map.id); } catch { /* session selection */ }
  }
  applyMap(activeMap);
  const towerTypes = {
    pepe: { name: "Pepe Blaster", cost: 75, range: 150, damage: 22, rate: 0.45, color: "#39ff9a", splash: 0, slow: 0 },
    shard: { name: "Shard Slow", cost: 95, range: 135, damage: 12, rate: 0.65, color: "#74c7ff", splash: 0, slow: 0.48 },
    relic: { name: "Relic Cannon", cost: 140, range: 165, damage: 38, rate: 1.05, color: "#d8b45f", splash: 54, slow: 0 },
    mage: { name: "Pepe Mage", cost: 125, range: 170, damage: 18, rate: 0.78, color: "#a855ff", splash: 32, slow: 0.12 },
    archer: { name: "Pepe Archer", cost: 105, range: 220, damage: 30, rate: 0.72, color: "#9cff6b", splash: 0, slow: 0 },
    alchemist: { name: "Pepe Alchemist", cost: 135, range: 150, damage: 15, rate: .95, color: "#b6f34d", splash: 0, slow: 0 },
    hero: { name: "Pepe Sunwarden", cost: 400, range: 220, damage: 18, rate: .15, color: "#57ff8b", splash: 0, slow: 0 },
    ballista: { name: "Pepe Ballista", cost: 185, range: 300, damage: 95, rate: 1.6, color: "#b1ee6a", splash: 0, slow: 0 },
    druid: { name: "Pepe Thornkeeper", cost: 155, range: 140, damage: 10, rate: 2, color: "#79d454", splash: 0, slow: 0 },
  };
  const CAMPAIGN_WAVES = 50;
  const HERO_LIMIT = 2;
  const enemyTypes = {
    grunt: { name: "Crawler", hp: 70, growth: 13, speed: 58, acceleration: 2.4, reward: 13, radius: 14, size: 54, breachDamage: 1, armor: 0 },
    runner: { name: "Shard runner", hp: 70, growth: 13, speed: 92, acceleration: 2.4, reward: 18, radius: 15, size: 62, breachDamage: 1, armor: 0 },
    elite: { name: "Elite crawler", hp: 130, growth: 24, speed: 58, acceleration: 2.4, reward: 28, radius: 19, size: 66, breachDamage: 2, armor: 0 },
    boss: { name: "Vault breaker", hp: 520, growth: 72, speed: 36, acceleration: 1.1, reward: 120, radius: 31, size: 112, breachDamage: 4, armor: 0, boss: true },
    goblin: { name: "Goblin raider", hp: 50, growth: 11, speed: 104, acceleration: 2, reward: 18, radius: 17, size: 76, breachDamage: 1, armor: 0 },
    brute: { name: "Goblin brute", hp: 170, growth: 27, speed: 42, acceleration: 1.5, reward: 32, radius: 23, size: 94, breachDamage: 2, armor: .2 },
    shieldbearer: { name: "Goblin shieldbearer", hp: 190, growth: 25, speed: 36, acceleration: 1, reward: 38, radius: 23, size: 94, breachDamage: 3, armor: .4 },
    specter: { name: "Emerald specter", hp: 65, growth: 12, speed: 115, acceleration: 1.4, reward: 24, radius: 17, size: 76, breachDamage: 1, armor: 0, slowResistance: .6 },
    tyrant: { name: "Jade Tyrant", hp: 950, growth: 125, speed: 30, acceleration: 1, reward: 260, radius: 38, size: 146, breachDamage: 6, armor: .25, slowResistance: .25, boss: true },
    sovereign: { name: "Relic Sovereign", hp: 1300, growth: 160, speed: 28, acceleration: 1, reward: 350, radius: 42, size: 156, breachDamage: 10, armor: .3, slowResistance: .4, boss: true },
    warboss: { name: "Goblin warboss", hp: 850, growth: 115, speed: 35, acceleration: 1.2, reward: 220, radius: 35, size: 138, breachDamage: 5, armor: .25, boss: true },
  };
  // Authored compositions are deterministic; late pressure grows without raising speeds without bound.
  function buildWavePlan(wave) {
    const extended = Math.max(0, wave - 20);
    const count = wave <= 12 ? 9 + wave * 3 : wave <= 20 ? 45 + (wave - 12) * 2 : Math.min(88, 61 + Math.floor(extended * .9));
    const rush = [6,9,14,18].includes(wave) || wave > 20 && wave % 5 === 1;
    const siege = [8,13,17].includes(wave) || wave > 20 && wave % 5 === 3;
    const majorBoss = wave === 20 ? "warboss" : wave === 35 ? "tyrant" : wave === 50 ? "sovereign" : null;
    const bossIndex = Math.floor(count*.5);
    const escort = wave === 20 ? ["brute","brute","goblin","goblin"] : wave === 35 ? ["shieldbearer","shieldbearer","specter","specter"] : wave === 50 ? ["shieldbearer","shieldbearer","brute","specter","specter","specter"] : [];
    const kinds = Array.from({length:count}, (_,index) => {
      if(majorBoss && index === bossIndex) return majorBoss;
      if(majorBoss && index>bossIndex && index<=bossIndex+escort.length) return escort[index-bossIndex-1];
      if(!majorBoss && wave % 5 === 0 && index === Math.floor(count*.55)) return "boss";
      if([30,40].includes(wave) && index === Math.floor(count * .28)) return "boss";
      if(wave >= 21 && index % (siege ? 4 : 7) === 2) return "shieldbearer";
      if(wave >= 26 && index % (rush ? 3 : 6) === 1) return "specter";
      if(wave >= 7 && index % (siege ? 3 : wave >= 16 ? 4 : 7) === 2) return "brute";
      if(wave >= 3 && index % (rush ? 2 : wave >= 10 ? 3 : 5) === 1) return "goblin";
      if(wave >= 4 && index % 6 === 3) return "elite";
      if(wave >= 3 && index % 7 === 4) return "runner";
      return "grunt";
    });
    // Preserve the opening campaign; late health pressure now rises steadily against the expanded nine-defender roster.
    const foundation = Math.min(wave,20), late = Math.max(0,foundation-5), endgame = Math.max(0,foundation-12);
    const plan = {wave,kinds,count,majorBoss,bossIndex,escort,interval:Math.max(.3,.75-wave*.025),hpScale:1+late*.055+late*late*.006+endgame*endgame*.10+extended*.06+extended*extended*.0015,
      name:majorBoss ? wave === 50 ? "Relic Sovereign and royal guard" : wave === 35 ? "Jade Tyrant and shield guard" : "Warboss assault" : wave%5===0 ? "Vault breaker" : rush ? wave>=26 ? "Specter rush" : "Raider rush" : siege ? wave>=21 ? "Shield wall" : "Brute siege" : wave<=2 ? "First defenses" : "Mixed assault"};
    let baseline = 0, extra = 0;
    for (let i = 1; i < count; i++) {
      const raw = unscaledArrivalDelay(plan, i);
      const fixed = majorBoss && i >= bossIndex && i <= bossIndex + escort.length + 1;
      const before = fixed ? raw : plan.interval;
      baseline += before; extra += raw - before;
    }
    // Bound the full train extension, preserving pressure and campaign length.
    plan.spacingScale = extra ? Math.min(1, baseline * .25 / extra) : 1;
    return plan;
  }
  const wavePlans = Array.from({ length: CAMPAIGN_WAVES }, (_, i) => buildWavePlan(i + 1));
  let trial = null;
  function relicCapacity() { return trial?.gauntlet ? GAUNTLET_HEALTH : RELIC_MAX_HEALTH; }
  function trialTitle() {
    return trial?.gauntlet ? `Gauntlet ${trial.gauntlet.rounds.length+1}/${GAUNTLET_WAVES.length}` : "Boss Trial";
  }
  function currentWavePlan() { return trial || wavePlans[Math.min(CAMPAIGN_WAVES - 1, Math.max(0, state.wave - 1))]; }
  function arrivalDelay(plan, nextIndex) {
    const raw = unscaledArrivalDelay(plan, nextIndex);
    if (plan.majorBoss && nextIndex >= plan.bossIndex && nextIndex <= plan.bossIndex + plan.escort.length + 1) return raw;
    return plan.interval + (raw - plan.interval) * plan.spacingScale;
  }
  function unscaledArrivalDelay(plan, nextIndex) {
    // Separate the boss entrance from its guard train; no instant stacked spawn burst.
    if (plan.majorBoss && nextIndex === plan.bossIndex) return 2;
    if (plan.majorBoss && nextIndex > plan.bossIndex && nextIndex <= plan.bossIndex + plan.escort.length + 1) return 1.1;
    const previous = enemyTypes[plan.kinds[nextIndex - 1]];
    const next = enemyTypes[plan.kinds[nextIndex]];
    if (!previous || !next) return plan.interval;
    // Give large, slow enemies room to leave the entrance. Fast enemies can still
    // overtake, and slows can still form useful splash/line-shot groups in combat.
    const gap = clamp(Math.min(previous.size, next.size) * .4, 22, 38);
    const speed = previous.speed + Math.min(15, plan.wave) * previous.acceleration;
    const clearance = Math.min(.8, gap / speed);
    const breather = nextIndex % 6 === 0 ? .12 : 0;
    return Math.max(plan.interval, clearance) + breather;
  }
  function encounterAdvice(plan) {
    if (!plan.majorBoss) return "";
    return ` ${enemyTypes[plan.majorBoss].name} arrives halfway through with ${plan.escort.length} guards, 1.1s apart. Ballista + Alchemist on Strong crack boss armor; keep Sunwardens and other rapid fire on First for guards and leaks. Support them with splash, thorns and slows; specters resist slows.${activeMap.majorBossHealthScale>1?` This battleground gives the major boss ${Math.round((activeMap.majorBossHealthScale-1)*100)}% extra health; starting HP is listed in the roster.`:""} No reinforcements beyond this preview.`;
  }
  function enemyBreachDamage(enemy) {
    return enemy.breachDamage ?? ((enemy.boss || enemy.kind === "boss") ? 4 : enemy.kind === "elite" ? 2 : 1);
  }
  // Read the remaining road, not straight-line proximity across a switchback.
  // This warning does not predict whether defenders will stop an approaching foe.
  function relicApproach() {
    const result = { count: 0, damage: 0, lanes: activeMap.routes.map(() => 0) };
    if (!state.playing || !state.waveActive) return result;
    for (const enemy of enemies) {
      const lane = enemy.routeId || 0;
      const route = activeMap.routes[lane] || path;
      if (enemy.hp <= 0 || !Number.isInteger(enemy.pathIndex) || enemy.pathIndex < 0 || !Number.isFinite(enemy.x) || !Number.isFinite(enemy.y) || mapCatalog.remaining(enemy, route) > 180) continue;
      result.count++;
      result.damage += enemyBreachDamage(enemy);
      result.lanes[lane]++;
    }
    return result;
  }
  function updateRelicApproach() {
    const threat = relicApproach();
    const danger = threat.count > 0 && threat.damage >= state.vault;
    const lanes = activeMap.routes.length > 1 ? ` Upper: ${threat.lanes[0]}, lower: ${threat.lanes[1]}.` : "";
    const detail = threat.count ? `${danger ? "Relic in danger" : "Relic approach"}: ${threat.count} ${threat.count === 1 ? "enemy" : "enemies"} nearby. ${threat.damage} HP damage if all breach.${lanes} Defenders can still stop them.` : "No enemies in the final approach to the relic.";
    relicStatus.dataset.threat = danger ? "critical" : threat.count ? "near" : "clear";
    relicStatus.title = detail;
    relicStatus.setAttribute("aria-label", `${state.vault} relic HP. ${detail}`);
    vaultCaption.textContent = threat.count ? `HP · ${threat.count} near` : "relic HP";
    relicThreatSummary.hidden = !threat.count;
    relicThreatSummary.textContent = detail;
    relicThreatSummary.dataset.threat = relicStatus.dataset.threat;
  }
  function arrivalForecast(plan = currentWavePlan()) {
    const active=state.waveActive;
    const from=active?clamp(state.waveSpawnTotal-state.spawnLeft,0,plan.count):0;
    const end=active?Math.min(plan.count,from+Math.max(0,state.spawnLeft)):plan.count;
    const speed=combatSpeed;
    let wait=active?Math.max(0,state.spawnTimer):0;
    const rows=[];let boss=null;
    for(let index=from;index<end;index++) {
      const kind=plan.kinds[index],spec=enemyTypes[kind];
      const row={index,kind,eta:wait/speed,routeId:mapCatalog.routeFor(activeMap,plan,index),
        boss:Boolean(spec.boss),guard:Boolean(plan.majorBoss&&index>plan.bossIndex&&index<=plan.bossIndex+plan.escort.length)};
      if(rows.length<4)rows.push(row);
      if(!boss&&row.boss)boss=row;
      wait+=arrivalDelay(plan,index+1);
    }
    return {rows,boss,queued:end-from};
  }
  function arrivalTime(seconds) { return `~${(Math.ceil(Math.max(0,seconds)*10)/10).toFixed(1)}s`; }
  function arrivalLane(row) { return activeMap.routes.length>1?(row.routeId===0?"Upper":"Lower"):""; }
  function updateArrivalForecast() {
    const forecast=arrivalForecast();
    arrivalPanel.hidden=!state.playing||state.wave>CAMPAIGN_WAVES;
    if(arrivalPanel.hidden||commandViews.intel.hidden)return forecast;
    const plan=currentWavePlan(),active=state.waveActive,paused=Boolean(window.EmeraldArcade?.isPaused?.());
    const alive=active?enemies.filter(enemy=>enemy.hp>0).length:0;
    const resolved=active?clamp(plan.count-forecast.queued-alive,0,plan.count):0;
    arrivalTitle.textContent=active?`Wave ${state.wave} · Next arrivals`:"Opening arrivals";
    arrivalSummary.textContent=active?`${resolved}/${plan.count} resolved · ${alive} on road · ${forecast.queued} queued`:`${plan.count} scheduled · first four shown`;
    arrivalProgress.max=plan.count;arrivalProgress.value=resolved;
    arrivalProgress.setAttribute("aria-valuetext",arrivalSummary.textContent);
    arrivalHint.textContent=paused?"Paused · countdowns are held.":active?`Approximate entry times at ${combatSpeed}× speed. Resolved includes defeats and breaches.`:`Approximate times at ${combatSpeed}× speed, starting when you send the wave.`;
    const markup=forecast.rows.map(row=>`<li data-boss="${row.boss}" data-guard="${row.guard}"><img src="${enemySprites[row.kind].src}" width="30" height="30" alt=""><div><strong>${enemyTypes[row.kind].name}</strong><span>${!active&&row.index===0?"At launch":arrivalTime(row.eta)}${arrivalLane(row)?" · "+arrivalLane(row):""}${row.boss?" · Boss":row.guard?" · Guard":""}</span></div></li>`).join("");
    if(markup!==arrivalQueueKey){arrivalQueueKey=markup;arrivalQueue.innerHTML=markup||"<li class=\"arrival-empty\">All arrivals have entered. Clear the road.</li>";}
    return forecast;
  }
  function waveBrief(plan) {
    if (trial) return `${trialTitle()} · ${enemyTypes[plan.majorBoss].name} leads ${plan.escort.length} guards, 1.1s apart. Complete a counter and stop the boss. ${trial.gauntlet ? "Relic damage carries over. A loss ends the gauntlet." : "Guard leaks cost relic health."}`;
    const counts = {};
    for (const kind of plan.kinds) counts[kind] = (counts[kind] || 0) + 1;
    const lanes = activeMap.routes.length > 1 ? ` Ordinary arrivals alternate upper/lower lanes.${plan.majorBoss ? ` The major boss and its guards use the ${mapCatalog.routeFor(activeMap,plan,plan.bossIndex)===0?"upper":"lower"} lane.` : " Minor bosses follow the alternating arrival order."}` : "";
    return `Wave ${plan.wave}/${CAMPAIGN_WAVES}: ${plan.name} - ${Object.entries(counts).map(([kind,count]) => `${count} ${enemyTypes[kind].name}${count === 1 ? "" : "s"}`).join(", ")}. Enemy health x${(plan.hpScale * (activeMap.healthScale || 1)).toFixed(2)}; ordinary arrivals at least ${plan.interval.toFixed(2)}s apart, with extra room for slow foes and a short gap every six.${encounterAdvice(plan)}${lanes} Inspect, upgrade or move your towers before sending it.`;
  }
  // Scouting and spawning share the same starting stats; combat debuffs remain local to each enemy.
  function enemyStartingStats(kind, plan) {
    const spec = enemyTypes[kind];
    const bossHealthScale = kind === "sovereign" ? .75 : kind === "tyrant" ? .9 : 1;
    const mapBossScale = plan.majorBoss === kind ? activeMap.majorBossHealthScale || 1 : 1;
    const hp = Math.round((spec.hp + Math.min(plan.wave, 20) * spec.growth) * plan.hpScale * bossHealthScale * (activeMap.healthScale || 1) * mapBossScale);
    return { ...spec, hp, maxHp: hp, speed: spec.speed + Math.min(15, plan.wave) * spec.acceleration };
  }
  function scoutingRows(plan) {
    const counts = {};
    for (const kind of plan.kinds) counts[kind] = (counts[kind] || 0) + 1;
    return Object.entries(counts).map(([kind, count]) => ({ kind, count, ...enemyStartingStats(kind, plan) }))
      .sort((a, b) => Number(Boolean(b.boss)) - Number(Boolean(a.boss)));
  }
  function updateScouting() {
    waveScouting.hidden = state.wave > CAMPAIGN_WAVES;
    if (waveScouting.hidden || scoutingWave === state.wave) return;
    const plan = currentWavePlan();
    scoutingWave = state.wave;
    scoutingTitle.textContent = `Wave ${plan.wave} roster · ${plan.count} foes`;
    // All names, image paths and stats below come from the authored game catalog, never save input.
    scoutingRoster.innerHTML = scoutingRows(plan).map(row => `<li><img src="${enemySprites[row.kind].src}" alt="" width="48" height="48"><div><strong>${row.name} ×${row.count}</strong><span>${row.hp.toLocaleString()} HP · ${Math.round(row.armor * 100)}% armor</span><span>${Math.round((row.slowResistance || 0) * 100)}% slow resistance · breach: ${row.breachDamage} HP</span></div></li>`).join("");
  }
  function loadMastery() {
    const raw = localStorage.getItem(MASTERY_KEY);
    let saved;
    try { saved = JSON.parse(raw); } catch { /* Discard corrupt counters. */ }
    return masteryCounts(saved);
  }

  function masteryCounts(saved) {
    const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
    return Object.fromEntries(Object.keys(towerTypes).map(type => [type, {
      placements: count(saved?.[type]?.placements),
      upgrades: count(saved?.[type]?.upgrades),
    }]));
  }

  let mastery;
  try { mastery = loadMastery(); } catch { mastery = masteryCounts(); }
  const pendingMastery = masteryCounts();

  function readBest() {
    try { const value = Number(localStorage.getItem(STORAGE_KEY)); return Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0; }
    catch { return 0; }
  }

  function masteryRank(type) {
    const actions = mastery[type].placements + mastery[type].upgrades;
    if (actions >= 35) return "Legend";
    if (actions >= 15) return "Veteran";
    if (actions >= 5) return "Operator";
    return "Recruit";
  }

  function recordMastery(type, field, delta = 1) {
    if (trial) return;
    // Merge only this tab's edits. Another map may have earned mastery since
    // launch. Blocked writes stay in memory and cancel out on undo.
    pendingMastery[type][field] += delta;
    try {
      const latest = loadMastery();
      for (const [name, changes] of Object.entries(pendingMastery)) {
        for (const key of ["placements", "upgrades"]) {
          latest[name][key] = Math.max(0, latest[name][key] + changes[key]);
        }
      }
      localStorage.setItem(MASTERY_KEY, JSON.stringify(latest));
      mastery = latest;
      for (const changes of Object.values(pendingMastery)) changes.placements = changes.upgrades = 0;
    } catch { mastery[type][field] = Math.max(0, mastery[type][field] + delta); }
    updateMasteryLabels();
  }

  function updateMasteryLabels() {
    const roles = { pepe: "beam DPS", shard: "control field", relic: "splash burst", mage: "shard volley", archer: "emerald arrows", alchemist: "armor solvent", hero: "hero · green lasers · up to two", ballista: "armor-piercing bolts", druid: "charged road traps" };
    towerButtons.forEach((button) => {
      const type = button.dataset.tower;
      const actions = mastery[type].placements + mastery[type].upgrades;
      button.querySelector("small").textContent = `${towerTypes[type].cost} shards - ${roles[type]} · ${masteryRank(type)} ${actions}`;
    });
  }

  let raf = 0;
  let last = null;
  let selectedTower = "pepe";
  let inspectedTower = null;
  let movingTower = null;
  let planningPlacement = false;
  let plannedPad = null;
  let waveMetrics = null;
  let lastWaveReport = null;
  let reportUnread = false;
  let soundOn = true;
  let screenShake = 0;
  const enemies = [];
  const thornPatches = [];
  const towers = [];
  const shots = [];
  const bursts = [];
  const floaters = [];
  const motes = [];
  const pointer = { x: W / 2, y: H / 2, active: false };

  const state = {
    playing: false,
    waveActive: false,
    wave: 1,
    score: 0,
    shards: 180,
    vault: RELIC_MAX_HEALTH,
    heroNovaCooldowns: [0,0],
    spawnLeft: 0,
    waveSpawnTotal: 0,
    spawnTimer: 0,
    best: readBest(),
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function loadImage(src) {
    const image = new Image();
    image.src = src;
    return image;
  }

  function distance(a, b, c, d) {
    return Math.hypot(a - c, b - d);
  }

  function format(value) {
    if (value < 1000) return Math.floor(value).toLocaleString();
    return `${(value / 1000).toFixed(value < 10000 ? 1 : 0)}K`;
  }

  function rankForRun(wave, score) {
    if (wave >= 12 || score >= 22000) return "Vault Architect";
    if (wave >= 9 || score >= 13000) return "Relic Warden";
    if (wave >= 6 || score >= 6500) return "Shard Sentinel";
    if (wave >= 3 || score >= 2200) return "Pad Builder";
    return "Fresh Defender";
  }

  function readMapRecord() {
    try {
      const value = JSON.parse(localStorage.getItem(`pepe-tower-defense-record-${activeMap.id}`));
      return {score:Number.isSafeInteger(value?.score)&&value.score>=0?value.score:activeMap.id==="courtyard"?readBest():0,
        wave:Number.isSafeInteger(value?.wave)?clamp(value.wave,0,50):0,
        cleared:value?.cleared===true,health:Number.isFinite(value?.health)?clamp(value.health,0,100):0};
    } catch { return {score:0,wave:0,cleared:false,health:0}; }
  }
  function showMapRecord(record) {
    mapRecord.textContent = `${record.cleared?"Cleared":"Best wave: "+record.wave+" / 50"} · ${format(record.score)} best score${record.cleared?" · "+record.health+" relic HP best clear":""}`;
  }
  function refreshMapMenu() {
    pendingRestart = null;
    overlay.dataset.view = "maps";
    resumeCheckpoint = readBuildCheckpoint();
    resumeButton.hidden = !resumeCheckpoint;
    resumeButton.textContent = resumeCheckpoint ? `Resume wave ${resumeCheckpoint.wave}` : "Resume Defense";
    startButton.textContent = resumeCheckpoint ? "Start New Defense" : "Start Defense";
    overlayTitle.textContent = activeMap.name;
    overlayText.textContent = resumeCheckpoint ? `Saved build: wave ${resumeCheckpoint.wave}, ${resumeCheckpoint.vault} relic HP. Resume it, or start a new defense on this map.` : "Protect the relic through 50 waves. Each battleground keeps its own saved build. Tower mastery is shared.";
    mapDescription.textContent = `${activeMap.routes.length} ${activeMap.routes.length===1?"route":"routes"} · ${pads.length} build pads · ${activeMap.description}`;
    const record=readMapRecord();
    state.best=activeMap===mapCatalog.legacy?readBest():record.score;
    showMapRecord(record);
    updateMapBadges();
  }

  function updateMapBadges() {
    for (const badge of document.querySelectorAll("#battlegrounds [data-save]")) {
      const map = mapCatalog.get(badge.dataset.save);
      const checkpoint = map && readBuildCheckpoint(map);
      badge.hidden = !checkpoint;
      badge.textContent = checkpoint ? "Wave " + checkpoint.wave : "";
    }
  }
  function chooseBattleground(id) {
    const map=mapCatalog.get(id);
    if(!map || state.playing || window.EmeraldArcade?.isPaused?.())return false;
    // The gallery is also reachable directly from the results screen. Retain
    // the final battlefield there, but never draw its units on another map.
    clearBattlefield();
    applyMap(map); state.wave=1;state.score=0;state.shards=180;state.vault=RELIC_MAX_HEALTH;
    state.best=readMapRecord().score;scoutingWave=0;lastWaveReport=null;waveMetrics=null;reportUnread=false;
    renderWaveReport();refreshMapMenu();updateHud();draw();return true;
  }
  function openMapMenu() {
    if(window.EmeraldArcade?.isPaused?.())return;
    saveBuildCheckpoint();state.playing=false;state.waveActive=false;
    trial = null;
    mapMenuButton.textContent = "Maps";
    mapMenuButton.title = mapMenuTitle;
    overlay.classList.remove("is-hidden");
    chooseBattleground(activeMap.id);mapSelect.focus();
  }

  function waveAdvice(report) {
    const leaks = report.leaks;
    if (Object.keys(leaks).some(kind => enemyTypes[kind]?.boss)) return "A boss reached the relic. Try Strong targeting on Ballista or Sunwarden with Alchemist support; leave other defenders on First for guards.";
    if (leaks.specter) return "Specters resist slows. Use rapid lasers, long-range damage or thorn patches, and cover the last stretch of the path.";
    if (leaks.shieldbearer || leaks.brute) return "Armor broke through. Pair Alchemist acid with Ballista or concentrated damage, while splash and slows handle nearby guards.";
    if (leaks.runner || leaks.goblin) return "Fast foes slipped through. Mix rapid fire, slowing fields and thorn patches; check coverage near the relic.";
    if (Object.keys(leaks).length) return "Check gaps in your path coverage. Mix rapid damage with splash and control, and use the last pads to catch survivors.";
    return report.cleared ? "Clean defense. Inspect the next wave before committing your upgrades." : "This attempt ended before the wave cleared. Review the roster and your path coverage.";
  }

  function renderWaveReport() {
    waveReportPanel.hidden = !lastWaveReport;
    intelTab?.setAttribute("data-has-report", String(Boolean(lastWaveReport && reportUnread)));
    intelTab?.setAttribute("aria-description", lastWaveReport && reportUnread ? `New wave ${lastWaveReport.wave} recap available` : "Wave preview and enemy intelligence");
    if (!lastWaveReport) return;
    const report = lastWaveReport, leaked = Object.values(report.leaks).reduce((a,b) => a+b, 0);
    waveReportTitle.textContent = `Wave ${report.wave} ${report.cleared ? "cleared" : "stopped"}`;
    waveReportSummary.textContent = `${report.defeated} defeated · ${leaked} breached · ${report.hpLost} relic HP lost`;
    const types = Object.entries(report.leaks).sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0]));
    waveReportLeaks.textContent = types.length ? "Reached the relic: " + types.map(([kind,count]) => `${enemyTypes[kind]?.name || kind} ×${count}`).join(", ") : "No enemies reached the relic.";
    waveReportAdvice.textContent = waveAdvice(report);
    waveReportPanel.setAttribute("data-damaged", String(report.hpLost > 0));
  }

  function finishWaveReport(cleared) {
    if (!waveMetrics) return;
    lastWaveReport = { wave: waveMetrics.wave, cleared, defeated: waveMetrics.defeated + enemies.filter(enemy => enemy.hp <= 0).length,
      leaks: { ...waveMetrics.leaks }, hpLost: waveMetrics.hpLost };
    waveMetrics = null;
    reportUnread = Boolean(commandViews.intel.hidden);
    renderWaveReport();
  }

  function readBuildCheckpoint(map = activeMap, throwOnBlocked = false) {
    if (!checkpointStore) return null;
    try {
      const raw = localStorage.getItem(mapCatalog.key(map));
      if (raw !== null) {
        const saved = checkpointStore.decode(raw, Object.keys(towerTypes), Object.keys(enemyTypes), map);
        return saved && (saved.version === 2 || map === mapCatalog.legacy) ? saved : null;
      }
      // Legacy builds stay on their old geometry. A modern key (including a null tombstone) takes precedence.
      if (map.id === "courtyard" && map !== mapCatalog.legacy)
        return checkpointStore.decode(localStorage.getItem(checkpointStore.KEY), Object.keys(towerTypes), Object.keys(enemyTypes));
      return null;
    }
    catch (error) { if (throwOnBlocked) throw error; return null; }
  }

  // A background tab can still receive pagehide, finish a wave, or lose.
  // Compare validated snapshots before each write, including a tombstone.
  function ownsCheckpoint() {
    try { return JSON.stringify(readBuildCheckpoint(activeMap, true)) === JSON.stringify(resumeCheckpoint); }
    catch { return null; } // An unavailable store permits only in-memory edits.
  }

  function clearBuildCheckpoint() {
    if (checkpointStore && !ownsCheckpoint()) {
      refreshMapMenu();
      return;
    }
    resumeCheckpoint = null;
    resumeButton.hidden = true;
    if (!checkpointStore) return;
    try { localStorage.setItem(mapCatalog.key(activeMap), "null"); }
    catch { /* blocked storage does not stop the session */ }
  }

  function checkpointWarning(message) {
    checkpointHint.dataset.warning = "true";
    checkpointHint.setAttribute("role", "alert");
    checkpointHint.textContent = message;
    return false;
  }

  function saveBuildCheckpoint() {
    if (trial) return false;
    if (!state.playing || state.waveActive || movingTower) return false;
    if (!checkpointStore) return checkpointWarning("Build-break saving is unavailable.");
    const data = checkpointStore.normalize({ version: activeMap === mapCatalog.legacy ? 1 : 2, mapId:activeMap.id, layoutVersion:activeMap.version, wave: state.wave, score: state.score, shards: state.shards,
      vault: state.vault, selectedTower, heroNovaCooldowns: state.heroNovaCooldowns, lastWaveReport,
      towers: towers.map(tower => ({ type: tower.type, pad: pads.indexOf(tower.pad), tiers: tower.tiers,
        heroSlot: tower.heroSlot, cooldown: Math.max(0, tower.cooldown), aimAngle: tower.aimAngle,
        targetMode: tower.targetMode || "first", combatDamage: tower.combatDamage || 0, combatKills: tower.combatKills || 0 })) }, Object.keys(towerTypes), Object.keys(enemyTypes), activeMap);
    if (!data) return checkpointWarning("This build break could not be saved.");
    const current = ownsCheckpoint();
    if (current === null) return checkpointWarning("Saving is unavailable on this device. Keep this tab open.");
    if (!current) {
      return checkpointWarning("This build changed in another tab. Saving stopped. Open Maps to load the current build.");
    }
    try {
      localStorage.setItem(mapCatalog.key(activeMap), JSON.stringify(data));
      resumeCheckpoint = data;
      checkpointHint.dataset.warning = "false";
      checkpointHint.setAttribute("role", "note");
      checkpointHint.textContent = `Saved: wave ${state.wave} build phase. Refresh returns here.`;
      return true;
    } catch { return checkpointWarning("Saving is unavailable on this device. Keep this tab open."); }
  }

  function resumeDefense() {
    if (state.playing || window.EmeraldArcade?.isPaused?.()) return false;
    const saved = readBuildCheckpoint();
    if (!saved) { resumeButton.hidden = true; return false; }
    resumeCheckpoint = saved;
    if (saved.version === 1) applyMap(mapCatalog.legacy);
    // Rebuild derived stats and refunds from current specs; never trust serialized combat values.
    const restored = saved.towers.map(item => {
      const spec = towerTypes[item.type], pad = pads[item.pad];
      const tower = { ...spec, ...item, pad, x: pad.x, y: pad.y, level: 1, path: null,
        invested: spec.cost + PATH_KEYS.reduce((sum, key) => sum + PATH_COSTS.slice(0, item.tiers[key]).reduce((a,b) => a+b, 0), 0),
        attackPulse: 0, upgradePulse: 0, evolvePulse: 0, evolved: false };
      rebuildTowerStats(tower);
      if (!PATH_KEYS.some(key => tower.tiers[key])) tower.path = null;
      return tower;
    });
    resetGame(false);
    Object.assign(state, { wave: saved.wave, score: saved.score, shards: saved.shards, vault: saved.vault,
      heroNovaCooldowns: [...saved.heroNovaCooldowns] });
    towers.push(...restored);
    lastWaveReport = saved.lastWaveReport;
    reportUnread = Boolean(lastWaveReport);
    renderWaveReport();
    selectTower(saved.selectedTower);
    statusLabel.textContent = `Wave ${state.wave} build phase restored`;
    statusMeta.textContent = "Inspect your defense, then send the wave when ready.";
    saveBuildCheckpoint(); updateHud(); canvas.focus();
    return true;
  }

  function clearBattlefield() {
    battleFx?.clear();
    cancelAnimationFrame(raf);
    buildHistory.length = 0;
    updateUndoTitle();
    buildTime = 0;
    showCoverage = false;
    coverageCache = null;
    for (const items of [enemies, towers, thornPatches, shots, bursts, floaters, motes]) items.length = 0;
    fireOrder = null;
    pointer.active = false;
    screenShake = 0;
    combatSpeed = 1;
    state.heroNovaCooldowns = [0, 0];
    relicHitFlash = 0;
    inspectedTower = null;
    movingTower = null;
    planningPlacement = false; plannedPad = null;
  }

  function resetGame(saveCheckpoint = true) {
    pendingRestart = null;
    if (!trial?.gauntlet) window.ArcadeChallenges?.selectMode(null);
    else if (!trial.gauntlet.rounds.length) window.ArcadeChallenges?.selectMode("gauntlet", activeMap.id);
    if (!trial) window.EmeraldArcade?.beginSession("towerDefense", "pepe-tower-defense.html");
    clearBattlefield();
    waveMetrics = null; lastWaveReport = null; reportUnread = false;
    renderWaveReport();
    setCommandView("build");
    state.playing = true;
    state.waveActive = false;
    state.wave = 1;
    state.score = 0;
    state.shards = 180;
    state.vault = RELIC_MAX_HEALTH;
    state.spawnLeft = 0;
    state.waveSpawnTotal = 0;
    state.spawnTimer = 0;
    overlay.classList.add("is-hidden");
    waveButton.textContent = "Start Wave";
    statusLabel.textContent = "Place defenders on empty pads";
    statusMeta.textContent = `Build with 180 shards, then press Start Wave. Survive all ${CAMPAIGN_WAVES} waves.`;
    updateHud();
    if (saveCheckpoint) saveBuildCheckpoint();
    last = null;
    raf = requestAnimationFrame(loop);
  }

  // A drill uses the map's real combat, with only the boss and its guard.
  // The campaign checkpoint stays in place, even if the player leaves mid-wave.
  function startGauntlet(previous) {
    // Only the intermission can offer the next round. A fresh launch always
    // starts with all six HP, regardless of this map's campaign checkpoint.
    const run = previous || { rounds:[], hp:GAUNTLET_HEALTH };
    startTrial(GAUNTLET_WAVES[run.rounds.length], run);
  }

  function startTrial(wave, gauntlet = null) {
    if (state.playing || window.EmeraldArcade?.isPaused?.()) return;
    const plan = wavePlans[wave - 1];
    if (!plan?.majorBoss) return;
    const kinds = [plan.majorBoss, ...plan.escort];
    trial = { ...plan, kinds, count:kinds.length, bossIndex:0, counters:0, gauntlet };
    resetGame(false);
    state.wave = wave;
    state.vault = gauntlet ? gauntlet.hp : RELIC_MAX_HEALTH;
    state.shards = 500;
    mapMenuButton.textContent = "Exit";
    mapMenuButton.title = gauntlet ? "End this gauntlet and return to maps" : "Leave Boss Trials";
    checkpointHint.textContent = gauntlet ? "Relic damage carries over. Exit ends the gauntlet." : "Practice only. No campaign saves or rewards.";
    scoutingWave = 0;
    const lineup = ["ballista","pepe","hero","alchemist","shard","hero","archer","pepe","ballista"];
    // Short firing lanes need more opening damage. Keep actual boss HP and speed.
    const reinforced = wave === 50 && ["twinroot-grove","tideglass-harbor","floodgate-delta"].includes(activeMap.id);
    pads.forEach((pad, index) => {
      const type = lineup[index];
      const spec = towerTypes[type];
      const tiers = {power:wave === 20 ? 3 : 4, special:0, utility:2};
      if (reinforced && [0,2,5].includes(index)) tiers.power++;
      if (wave === 20 && activeMap.id === "twinroot-grove" && [0,2].includes(index)) tiers.power++;
      const invested = spec.cost + PATH_KEYS.reduce((sum, key) => sum + PATH_COSTS.slice(0, tiers[key]).reduce((a,b) => a+b, 0), 0);
      const tower = {...spec, pad, type, x:pad.x, y:pad.y, invested, tiers,
        heroSlot:type === "hero" ? (index === 2 ? 0 : 1) : null, targetMode:"first",
        combatDamage:0, combatKills:0, cooldown:0, attackPulse:0, upgradePulse:0, evolvePulse:0, aimAngle:-Math.PI/5};
      rebuildTowerStats(tower);
      towers.push(tower);
    });
    selectTower("pepe");
    inspectedTower = towers[0];
    setCommandView("manage");
    waveButton.textContent = gauntlet ? `Start round ${gauntlet.rounds.length + 1}` : "Start trial";
    statusLabel.textContent = trialTitle() + " · " + enemyTypes[plan.majorBoss].name;
    statusMeta.textContent = "Complete a counter and defeat the boss.";
    updateHud();
    canvas.focus();
  }

  function finishTrial() {
    const { wave, counters, gauntlet } = trial;
    const breached = !!waveMetrics.leaks[trial.majorBoss];
    const passed = !breached && counters > 0 && state.vault > 0;
    const lost = waveMetrics.hpLost;
    const result = { wave, passed, lost, counters, breached };
    const previous = passed && window.ArcadeBossTrophies ? window.ArcadeChallenges?.snapshot() : null;
    if (passed) window.ArcadeChallenges?.recordTrial(activeMap.id, wave, lost);
    if (gauntlet) {
      const rounds = [...gauntlet.rounds, { ...result }];
      const won = passed && rounds.length === GAUNTLET_WAVES.length;
      result.gauntlet = { rounds, hp:state.vault, won };
      if (won) window.ArcadeChallenges?.recordGauntlet(activeMap.id, GAUNTLET_HEALTH - state.vault);
    }
    openMapMenu();
    window.EmeraldTrials?.show(activeMap, result, previous);
  }

  function resetAndLaunch(event) {
    if (state.playing || window.EmeraldArcade?.isPaused?.()) return;
    const saved = readBuildCheckpoint();
    if (saved) {
      // Confirm the exact saved build shown. A newer checkpoint written by
      // another tab or a different map must get its own confirmation.
      const snapshot = JSON.stringify(saved);
      if (pendingRestart !== snapshot) {
        refreshMapMenu();
        pendingRestart = snapshot;
        overlay.dataset.view = "restart";
        startButton.textContent = "Confirm restart";
        const defenders = saved.towers.length === 1 ? "1 defender" : `${saved.towers.length} defenders`;
        overlayText.textContent = `Restarting erases your wave ${saved.wave} save (${defenders}). Choose Resume to keep it or Esc to cancel.`;
        return;
      }
      if (event?.detail > 1) return;
    }
    resumeCheckpoint = saved;
    resetGame();
    canvas.focus();
  }

  function endGame(title) {
    if (!state.playing) return;
    if (trial) return finishTrial();
    buildHistory.length = 0;
    updateUndoTitle();
    fireOrder = null;
    if (state.waveActive && waveMetrics) finishWaveReport(false);
    clearBuildCheckpoint();
    checkpointHint.dataset.warning = "false";
    checkpointHint.setAttribute("role", "note");
    checkpointHint.textContent = "Defense finished. Start a new run to save a fresh build phase.";
    state.playing = false;
    state.waveActive = false;
    const score = Math.floor(state.score);
    const completedWave = Math.max(0, state.wave - 1);
    const previous = readMapRecord();
    try { localStorage.setItem(`pepe-tower-defense-record-${activeMap.id}`, JSON.stringify({
      score:Math.max(previous.score,score), wave:Math.max(previous.wave,completedWave),
      cleared:previous.cleared || completedWave >= CAMPAIGN_WAVES,
      health:completedWave >= CAMPAIGN_WAVES ? Math.max(previous.health,state.vault) : previous.health
    })); } catch { /* map records are optional */ }
    const rank = rankForRun(completedWave, score);
    if (score > state.best) {
      state.best = score;
      try { if(activeMap.id==="courtyard")localStorage.setItem(STORAGE_KEY, String(score)); } catch { /* session best is retained */ }
    }
    showMapRecord(readMapRecord());
    updateMapBadges();
    window.EmeraldArcade?.recordAndNotify("towerDefense", {
      played: true,
      score,
      rank,
      wave: completedWave,
      shards: state.shards,
    });
    overlay.dataset.view = "results";
    overlayTitle.textContent = title;
    overlayText.textContent = `${format(score)} score · ${completedWave} / ${CAMPAIGN_WAVES} waves cleared · ${state.vault} relic health · ${rank}.`;
    if (!resumeCheckpoint) startButton.textContent = "Rebuild Defense";
    overlay.classList.remove("is-hidden");
    startButton.focus();
    updateHud();
  }

  function startWave() {
    if (window.EmeraldArcade?.isPaused?.()) return;
    if (!state.playing) return;
    if (state.waveActive) return;
    buildHistory.length = 0;
    updateUndoTitle();
    buildTime = 0;
    showCoverage = false;
    fireOrder = null;
    movingTower = null;
    plannedPad = null;
    saveBuildCheckpoint();
    state.waveActive = true;
    waveMetrics = { wave: state.wave, defeated: 0, leaks: {}, hpLost: 0 };
    state.waveSpawnTotal = currentWavePlan().count;
    state.spawnLeft = state.waveSpawnTotal;
    spawnEnemy();
    state.spawnLeft -= 1;
    state.spawnTimer = arrivalDelay(currentWavePlan(), 1);
    statusLabel.textContent = `Wave ${state.wave}: ${currentWavePlan().name}`;
    statusMeta.textContent = `${state.spawnLeft + enemies.length} corrupt units in this wave`;
    waveButton.textContent = "Wave Running";
    updateHud();
  }

  function startBossPhase(enemy) {
    const route = activeMap.routes[enemy.routeId || 0] || activeMap.routes[0];
    const target = route[enemy.pathIndex || 1];
    enemy.bossPhase = bossEngine.create(enemy.kind, Math.atan2(target.y - enemy.y, target.x - enemy.x));
    return enemy.bossPhase;
  }

  function spawnEnemy() {
    const plan = currentWavePlan();
    const spawned = state.waveSpawnTotal - state.spawnLeft;
    const kind = plan.kinds[spawned];
    if (!kind) return;
    const spec = enemyStartingStats(kind, plan);
    const routeId = mapCatalog.routeFor(activeMap,plan,spawned), route = activeMap.routes[routeId];
    enemies.push({ ...spec, x: route[0].x, y: route[0].y, pathIndex: 1, routeId,
      slowTimer: 0, slowStrength: 0, kind, isEscort: Boolean(plan.majorBoss && spawned > plan.bossIndex && spawned <= plan.bossIndex + plan.escort.length), spin: Math.random() * Math.PI * 2, hitFlash: 0 });
    const boss = spec.boss;

    if (boss) {
      if (plan.majorBoss) {
        const major = enemies[enemies.length - 1];
        startBossPhase(major);
        battleFx?.entrance(major);
      }
      statusLabel.textContent = spec.name + " entering";
      statusMeta.textContent = plan.majorBoss ? "Strong targeting: boss · First targeting: guards near the relic" : "focus fire the corrupted vault breaker";
      screenShake = Math.max(screenShake, 10);
    }
  }

  function updateHud(refreshHiddenInspector = true) {
    updateCoverage();
    mapSelect.disabled = state.playing || Boolean(window.EmeraldArcade?.isPaused?.());
    mapMenuButton.disabled = Boolean(window.EmeraldArcade?.isPaused?.());
    speedButton.textContent = `Speed ${combatSpeed}×`;
    speedButton.setAttribute("aria-pressed", String(combatSpeed === 2));
    speedButton.disabled = !state.playing || Boolean(window.EmeraldArcade?.isPaused?.());
    scoreLabel.textContent = format(state.score);
    shardLabel.textContent = state.shards;
    waveLabel.textContent = Math.min(CAMPAIGN_WAVES, state.wave);
    const cleared = Math.min(CAMPAIGN_WAVES, Math.max(0, state.wave - 1));
    campaignProgress.max = trial ? 1 : CAMPAIGN_WAVES;
    const brief = state.wave > CAMPAIGN_WAVES ? `Campaign complete - all ${CAMPAIGN_WAVES} waves defended.` : waveBrief(currentWavePlan());
    if (wavePreview.textContent !== brief) wavePreview.textContent = brief;
    updateScouting();
    campaignProgress.value = trial ? Math.min(1,trial.counters) : cleared;
    campaignLabel.textContent = trial
      ? `${trialTitle()} · ${trial.counters ? "Counter complete" : "Complete a counter"} · ${state.vault} relic health`
      : `${cleared} / ${CAMPAIGN_WAVES} waves cleared · ${state.vault} relic health`;
    campaignProgress.setAttribute("aria-valuetext", campaignLabel.textContent);
    vaultLabel.textContent = state.vault;
    mapPlanText.textContent = activeMap.tactics || "Cover the alternating bends and keep a finishing defender near the relic. Ballista and acid can focus bosses while rapid First fire catches guards.";
    updateRelicApproach();
    updateFocusPanel();
    bestLabel.textContent = format(state.best);
    const deployedHeroes = towers.filter(tower => tower.type === "hero");
    heroAbility.hidden = !deployedHeroes.length;
    for(const [slot,button,hint] of [[0,heroNovaButton,heroNovaHint],[1,heroNovaButton2,heroNovaHint2]]) {
      const hero = deployedHeroes.find(tower => tower.heroSlot === slot);
      button.hidden = hint.hidden = !hero;
      if(!hero) continue;
      const cooldown = state.heroNovaCooldowns[slot];
      const targets = novaTargets(hero);
      button.disabled = !state.playing || !state.waveActive || cooldown > 0 || !targets.length || Boolean(movingTower) || Boolean(window.EmeraldArcade?.isPaused?.());
      const name = deployedHeroes.length > 1 ? "Nova " + (slot + 1) : "Emerald Nova";
      button.textContent = cooldown > 0 ? name + " · " + Math.ceil(cooldown) + "s" : !state.waveActive ? name + " · next wave" : targets.length ? name + " · " + targets.length + " in reach" : name + " · no foes";
      button.dataset.available = String(!button.disabled);
      button.dataset.bossReach = String(targets.some(enemy => enemy.boss));
      button.title = `${name}, pad ${pads.indexOf(hero.pad)+1}. ${targets.length} living foes in reach${targets.some(enemy=>enemy.boss)?", including a boss":""}. Nova hits all foes in this hero's range; cooldown starts only on a hit.`;
      hint.textContent = "Pad " + (pads.indexOf(hero.pad)+1) + " · " + (hero.damage*5).toFixed(0) + " damage / " + Math.round(hero.range) + " range · " + novaRecharge(hero) + "s recharge" + (state.waveActive ? "" : " · during waves");
    }
    towerButtons.forEach(button => {if(button.dataset.tower === "hero") {button.disabled=deployedHeroes.length>=HERO_LIMIT;button.title=deployedHeroes.length>=HERO_LIMIT ? "Two Sunwardens deployed: select a pad to manage one" : "400 shards · up to two active Sunwardens";}});
    const spec = towerTypes[selectedTower];
    const roles = { pepe: "Direct beam damage", shard: "48% slow for 1.6 seconds", relic: "54-unit splash radius", mage: "32-unit splash and 12% slow", archer: "Long-range direct damage", alchemist: "Weakens armor by 10 points for 2s (bosses: 5); refreshes without stacking", ballista: "Bolts ignore 50% of remaining armor after acid; Spearhead tier 3 adds line penetration", druid: "Plants 10-charge thorn patches lasting 8s; max 3. Moving or selling clears owned patches", hero: "Rapid green lasers. Up to two heroes. Select a Sunwarden and press H or tap Emerald Nova during a wave for area damage" };
    const guide = `${spec.name} · Level 1: ${spec.damage} damage, ${spec.range} range, ${(spec.rate / 1.08).toFixed(2)} seconds per attack. ${roles[selectedTower]}. Tier 3 milestone: ${upgradeName({type:selectedTower,level:3})}. Tier 5 evolution: ${upgradeName({type:selectedTower,level:5})}.`;
    if (towerGuide.textContent !== guide) towerGuide.textContent = guide;
    padButtons.forEach(button => {
      const pad = pads[Number(button.dataset.pad)];
      button.hidden = !pad;
      if(!pad){button.disabled=true;return;}
      const tower = towerAtPad(pad);
      const cost = towerTypes[selectedTower].cost;
      const label = `Pad ${Number(button.dataset.pad) + 1} - ${tower ? `${tower.name} ${tierCode(tower)}` : movingTower ? "Move here" : `${planningPlacement?"Preview":"Build"} - ${cost}`}`;
      const number = String(Number(button.dataset.pad) + 1);
      if (button.textContent !== number) button.textContent = number;
      button.title = label;
      button.disabled = !state.playing || Boolean(window.EmeraldArcade?.isPaused?.()) || (movingTower ? Boolean(tower) : !tower && !planningPlacement && (state.shards < cost || selectedTower === "hero" && deployedHeroes.length >= HERO_LIMIT));
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(Boolean(tower && tower === inspectedTower) || plannedPad===pad));
    });
    const plan = currentWavePlan();
    waveButton.hidden = state.waveActive || Boolean(plannedPad);
    nextWaveHint.textContent = state.wave > CAMPAIGN_WAVES ? `${CAMPAIGN_WAVES}/${CAMPAIGN_WAVES} waves defended` : `Wave ${plan.wave}/${CAMPAIGN_WAVES} - ${plan.name} - ${plan.count} foes`;
    const boss = enemies.find(enemy => enemy.hp > 0 && enemy.boss);
    window.EmeraldTrials?.update(state, plan, boss, combatSpeed, !!trial);
    const forecast = updateArrivalForecast();
    const queuedBoss = state.waveActive ? forecast.boss : null;
    const nextIndex = state.waveSpawnTotal - state.spawnLeft;
    const waitingGuards = state.waveActive && plan.majorBoss ? Math.max(0, plan.bossIndex + plan.escort.length + 1 - Math.max(nextIndex, plan.bossIndex + 1)) : 0;
    const guards = waitingGuards + enemies.filter(enemy => enemy.hp > 0 && enemy.isEscort).length;
    const remainingFoes = state.spawnLeft + enemies.filter(enemy => enemy.hp > 0).length;
    const majorResolved = state.playing && state.waveActive && plan.majorBoss && nextIndex > plan.bossIndex && !boss && !queuedBoss && remainingFoes > 0;
    const bossOutcome = majorResolved ? (waveMetrics?.leaks[plan.majorBoss] ? "breached" : "defeated") : null;
    bossHealth.dataset.phase = boss ? "active" : queuedBoss ? "incoming" : bossOutcome || "build";
    bossHealth.hidden = !boss && !guards && !queuedBoss && !bossOutcome && !(plan.majorBoss && !state.waveActive && state.wave <= CAMPAIGN_WAVES);
    bossHealthBar.hidden = !boss;
    if (boss) {
      bossHealthBar.max = boss.maxHp; bossHealthBar.value = Math.max(0, boss.hp);
      bossHealthLabel.textContent = `${enemyTypes[boss.kind].name}: ${Math.ceil(boss.hp)} / ${boss.maxHp} HP${guards ? ` · ${guards} guards left` : ""}`;
    } else if(queuedBoss) bossHealthLabel.textContent = `${window.EmeraldArcade?.isPaused?.()?"Paused · ":""}${enemyTypes[queuedBoss.kind].name} in ${arrivalTime(queuedBoss.eta)}${arrivalLane(queuedBoss)?" · "+arrivalLane(queuedBoss)+" lane":""}${guards?" · "+guards+" guards":""}`;
    else if(bossOutcome) bossHealthLabel.textContent = `${enemyTypes[plan.majorBoss].name} ${bossOutcome} · ${guards} guards left · ${remainingFoes} foes remain`;
    else bossHealthLabel.textContent = state.waveActive ? `${guards} guards remaining · clear every foe` : `Boss ahead · ${plan.escort.length} guards · inspect Enemies to prepare`;
    commandHint.textContent = movingTower ? "Moving: choose an empty numbered pad. Cancel in Tower controls." : state.waveActive ? `${state.spawnLeft + enemies.length} enemies remaining. Moving unlocks after the wave.` : "Build, upgrade or reposition before sending the wave.";
    padHint.textContent = movingTower ? "Move" : "Build pads";
    padControls.setAttribute("data-moving", String(Boolean(movingTower)));
    if (refreshHiddenInspector || !commandViews.manage.hidden) updateTowerPanel();
    updatePlacementPanel();
    undoBuildButton.hidden = !state.playing || state.waveActive;
    undoBuildButton.disabled = !canUndoBuild();
    waveButton.disabled = !state.playing || state.waveActive || Boolean(window.EmeraldArcade?.isPaused?.());
  }

  function selectTower(type) {
    if (!towerTypes[type]) return;
    inspectedTower = null;
    movingTower = null;
    setCommandView("build");
    selectedTower = type;
    towerButtons.forEach((button) => { button.classList.toggle("is-selected", button.dataset.tower === type); button.setAttribute("aria-pressed", String(button.dataset.tower === type)); });
    const tower = towerTypes[type];
    statusLabel.textContent = tower.name;
    statusMeta.textContent = `${tower.cost} shards - ${planningPlacement?"select an empty pad to preview":"click an empty pad to place"}`;
    updateHud();
  }

  function padAt(x, y) {
    return pads.find((pad) => distance(x, y, pad.x, pad.y) < 34);
  }

  function towerAtPad(pad) {
    return towers.find((tower) => tower.pad === pad);
  }

  const PATH_KEYS = ["power", "special", "utility"];
  const PATH_COSTS = [75, 120, 175, 230, 285];
  function pathLockReason(tower, choice) {
    if (!PATH_KEYS.includes(choice)) return "Unknown path";
    const tier = tower.tiers[choice];
    if (tier >= 5) return "Tier 5 complete";
    if (!tier && PATH_KEYS.filter(key => tower.tiers[key] > 0).length >= 2) return "Third path locked";
    if (tier >= 2 && PATH_KEYS.some(key => key !== choice && tower.tiers[key] > 2)) return "Secondary path capped at tier 2";
    return "";
  }
  function upgradeCost(tower, choice = tower.path || "power") {
    return pathLockReason(tower, choice) ? Infinity : PATH_COSTS[tower.tiers[choice]];
  }
  function tierCode(tower) { return PATH_KEYS.map(key => tower.tiers[key]).join(" / "); }


  function portalHit(point) {
    return distance(point.x, point.y, path[0].x, path[0].y) < 55;
  }

  function coverageText(point, range) {
    return mapCatalog.coverage(activeMap,point,range).map((lane,i)=>{
      const percent=lane.percent>0&&lane.percent<1?"<1":String(Math.round(lane.percent));
      return `${activeMap.routes.length>1?(i===0?"Upper":"Lower"):"Road"}: ${percent}% in range`;
    }).join(" · ");
  }
  function updatePlacementPanel() {
    const paused=Boolean(window.EmeraldArcade?.isPaused?.());
    planPlacementButton.disabled=!state.playing||paused||Boolean(movingTower);
    planPlacementButton.textContent=`Plan placement: ${planningPlacement?"on":"off"}`;
    planPlacementButton.setAttribute("aria-pressed",String(planningPlacement));
    if(plannedPad&&(!pads.includes(plannedPad)||towerAtPad(plannedPad)))plannedPad=null;
    placementPanel.hidden=!state.playing||!planningPlacement||!plannedPad;
    placementTools.hidden=!placementPanel.hidden;
    if(placementPanel.hidden)return;
    const spec=towerTypes[selectedTower],heroLimit=selectedTower==="hero"&&towers.filter(t=>t.type==="hero").length>=HERO_LIMIT;
    placementTitle.textContent=`${spec.name} · Pad ${pads.indexOf(plannedPad)+1}`;
    placementCoverage.textContent=coverageText(plannedPad,spec.range);
    placementHint.textContent=(heroLimit?"Two Sunwardens already deployed.":state.shards<spec.cost?`Need ${spec.cost-state.shards} more shards. Preview is free.`:selectedTower==="druid"?"Planting reach only; traps go on the nearest road.":"Road length in range, not a damage estimate.")+(state.waveActive?" Combat keeps running.":"");
    confirmPlacementButton.textContent=`Build here · ${spec.cost} shards`;
    confirmPlacementButton.disabled=paused||Boolean(movingTower)||heroLimit||state.shards<spec.cost;
    cancelPlacementButton.disabled=paused;
  }
  function confirmPlacement() {
    if(!state.playing||window.EmeraldArcade?.isPaused?.()||movingTower||!planningPlacement||!plannedPad||towerAtPad(plannedPad))return false;
    const pad=plannedPad;
    buildOrUpgrade(pad,true);
    const built = Boolean(towerAtPad(pad));
    if (built) focusPadControl(pad);
    return built;
  }

  function focusPadControl(pad) {
    const button = padButtons[pads.indexOf(pad)];
    if (button && !button.disabled) button.focus({ preventScroll: true });
    else canvas.focus({ preventScroll: true });
  }

  function cancelBuildIntent() {
    if (window.EmeraldArcade?.isPaused?.()) return false;
    const pad = movingTower?.pad || plannedPad;
    if (!pad) return false;
    const moving = Boolean(movingTower);
    movingTower = null;
    plannedPad = null;
    statusLabel.textContent = moving ? "Tower move canceled" : "Placement preview canceled";
    statusMeta.textContent = "No shards spent. Select a pad to continue planning.";
    updateHud();
    focusPadControl(pad);
    return true;
  }

  // Invert one accepted build edit. Holding tower references preserves the
  // exact formation order, slot, independent targeting choices and timers.
  // History never survives a wave or map transition.
  function rememberBuild(action, tower, refund = 0, path = null) {
    if (!state.playing || state.waveActive) return;
    const patches = [];
    if (action === "move" || action === "sale") {
      thornPatches.forEach((patch, index) => {
        if (patch.owner === tower) patches.push({patch, index});
      });
    }
    buildHistory.push({action, tower, refund, path, index:towers.indexOf(tower), pad:tower.pad, patches, time:buildTime});
    if (buildHistory.length > BUILD_HISTORY_LIMIT) buildHistory.shift();
    updateUndoTitle();
  }

  function updateUndoTitle() {
    const entry = buildHistory.at(-1);
    undoBuildButton.title = entry
      ? `Undo ${entry.action} · ${entry.tower.name} · pad ${pads.indexOf(entry.pad) + 1} (U)`
      : "Undo a placement, upgrade, move or sale before the wave (U)";
  }

  function canUndoBuild() {
    return state.playing && !state.waveActive && !movingTower && !plannedPad &&
      buildHistory.length > 0 && !window.EmeraldArcade?.isPaused?.();
  }

  function undoLastBuild() {
    if (!canUndoBuild()) return false;
    if (ownsCheckpoint() === false) {
      return checkpointWarning("This build changed in another tab. Open Maps to load the current build.");
    }
    const {action, tower, refund, path, index, pad, patches, time} = buildHistory.pop();
    const elapsed = buildTime - time;
    if (action === "placement") {
      towers.splice(index, 1);
      recordMastery(tower.type, "placements", -1);
    } else if (action === "upgrade") {
      tower.tiers[path]--;
      tower.invested -= refund;
      rebuildTowerStats(tower);
      if (!PATH_KEYS.some(key => tower.tiers[key])) tower.path = null;
      tower.upgradePulse = tower.evolvePulse = 0;
      recordMastery(tower.type, "upgrades", -1);
    } else if (action === "move") {
      tower.pad = pad;
      tower.x = pad.x;
      tower.y = pad.y;
    } else if (action === "sale") {
      tower.cooldown = Math.max(0, tower.cooldown - elapsed);
      towers.splice(index, 0, tower);
    }
    // A trap removed by a move/sale keeps aging while the player plans.
    for (const item of patches) {
      item.patch.life -= elapsed;
      if (item.patch.life > 0) thornPatches.splice(item.index, 0, item.patch);
    }
    state.shards += refund;
    coverageCache = null;
    inspectedTower = action === "placement" ? null : tower;
    setCommandView(inspectedTower ? "manage" : "build");
    statusLabel.textContent = `Undid ${tower.name} ${action}`;
    floaters.push({ x:pad.x, y:pad.y-54, text:"UNDONE", color:"#ffdf87", life:.85 });
    updateUndoTitle();
    saveBuildCheckpoint();
    updateHud();
    focusPadControl(pad);
    return true;
  }

  function buildOrUpgrade(pad, confirmed = false) {
    if (!state.playing || !pads.includes(pad) || window.EmeraldArcade?.isPaused?.()) return;
    const existing = towerAtPad(pad);
    if (movingTower) {
      if (existing) {
        statusLabel.textContent = "Choose an empty destination";
        return;
      }
      rememberBuild("move", movingTower);
      clearTowerPatches(movingTower);
      movingTower.pad = pad;
      movingTower.x = pad.x;
      movingTower.y = pad.y;
      inspectedTower = movingTower;
      movingTower = null;
      statusLabel.textContent = "Tower moved - no shards spent";
      saveBuildCheckpoint();
      updateHud();
      return;
    }
    if (existing) {
      plannedPad = null;
      inspectedTower = existing;
      setCommandView("manage");
      statusLabel.textContent = `${existing.name} selected`;
      statusMeta.textContent = "Use Tower controls to choose upgrades, move or sell";
      updateHud();
      return;
    }

    if (planningPlacement && !confirmed) {
      plannedPad = pad; inspectedTower = null; setCommandView("build");
      statusLabel.textContent = "Placement preview - no shards spent";
      statusMeta.textContent = "Check range and road coverage, then confirm the build.";
      updateHud();return;
    }

    const type = towerTypes[selectedTower];
    if (selectedTower === "hero" && towers.filter(tower => tower.type === "hero").length >= HERO_LIMIT) {
      statusLabel.textContent = "Two Sunwardens already deployed";
      statusMeta.textContent = "Select a hero pad to upgrade or move him. Sell one to recruit a replacement.";
      return;
    }
    if (state.shards < type.cost) {
      statusLabel.textContent = "Need more shards";
      statusMeta.textContent = `${type.cost} shards required for ${type.name}`;
      return;
    }
    const heroSlot = selectedTower === "hero" ? [0,1].find(slot => !towers.some(tower => tower.type === "hero" && tower.heroSlot === slot)) : null;
    state.shards -= type.cost;
    plannedPad = null;
    towers.push({
      ...type,
      invested: type.cost,
      path: null,
      tiers: { power: 0, special: 0, utility: 0 },
      pad,
      x: pad.x,
      y: pad.y,
      type: selectedTower,
      targetMode: "first",
      combatDamage: 0,
      combatKills: 0,
      heroSlot,
      cooldown: 0,
      attackPulse: 0,
      upgradePulse: 0,
      evolvePulse: 0,
      evolved: false,
      aimAngle: -Math.PI / 5,
      level: 1,
    });
    inspectedTower = towers[towers.length - 1];
    rememberBuild("placement", inspectedTower, type.cost);
    if (inspectedTower.type === "druid") Object.assign(inspectedTower,{patchCharges:10,patchLife:8,patchCap:3,patchRadius:18});
    if (inspectedTower.type === "ballista") inspectedTower.pierceTargets=1;
    if (inspectedTower.type === "alchemist") Object.assign(inspectedTower, { armorBreak: .10, bossArmorBreak: .05, acidDuration: 2 });
    setCommandView("manage");
    recordMastery(selectedTower, "placements");
    statusLabel.textContent = `${type.name} placed`;
    statusMeta.textContent = "select it to choose upgrades, move or sell";
    bursts.push({ x: pad.x, y: pad.y, r: 0, max: 58, color: type.color, life: 0.28, fill: true });
    floaters.push({ x: pad.x, y: pad.y - 34, text: "BUILT", color: type.color, life: 0.75 });
    saveBuildCheckpoint();
    updateHud();
  }

  // Provisional balance: relocation is free between waves; selling returns 70%.
  const specialPaths = {
    pepe: { name: "Rapid Emitters", detail: "14% shorter attack interval per upgrade" },
    shard: { name: "Deep Freeze", detail: "+6 slow percentage points (cap 82%) and +10 range per upgrade" },
    relic: { name: "Siege Radius", detail: "+14 splash radius and +8 range per upgrade" },
    mage: { name: "Arcane Field", detail: "+10 splash radius and +10 range per upgrade" },
    archer: { name: "Rapid Quiver", detail: "14% shorter attack interval per upgrade" },
    alchemist: { name: "Corrosive Catalyst", detail: "+2 armor points (+1 boss) and +0.4s duration per tier" },
    hero: { name: "Emerald Barrage", detail: "14% faster laser interval per tier" },
    ballista: { name: "Siege Windlass", detail: "14% shorter reload per tier" },
    druid: { name: "Seedbank", detail: "+3 charges and +2s lifetime per tier; fourth patch at tier 3" },
  };

  function canManageTower() {
    return state.playing && !window.EmeraldArcade?.isPaused?.() && towers.includes(inspectedTower);
  }

  const powerTierNames = ["Charged Strike", "Double Charge", "Overcharged Core", "Crown Amplifier", "Cataclysm Power"];
  const utilityTierNames = ["Rangefinder", "Vault Optics", "Horizon Sight", "Farwatch Array", "Emerald Observatory"];
  const specialTierNames = {
    pepe: ["Quick Trigger", "Twin Emitters", "Emerald Overclock", "Crown Cycler", "Legend Beam"],
    shard: ["Cold Current", "Deep Freeze", "Chain Chill", "Crystal Prison", "Absolute Zero"],
    relic: ["Wide Shell", "Heavy Charge", "Vault Cracker", "Ancient Reactor", "Cataclysm Core"],
    mage: ["Shard Volley", "Triple Cast", "Arcane Splash", "Crown Sigil", "Shard Storm"],
    archer: ["Swift Nock", "Split Shaft", "Rapid Quiver", "True Aim", "Legend Volley"],
    alchemist: ["Etching Agent", "Acid Bath", "Armor Solvent", "Royal Reagent", "Philosopher's Venom"],
    hero: ["Focused Palm", "Twin Pulse", "Emerald Barrage", "Jade Tempest", "Endless Dawn"],
  };
  const alchemistTierNames = { power: ["Hot Mixture", "Concentrated Acid", "Shatter Flask", "Crown Retort", "Dragonfire Tonic"], utility: ["Measuring Glass", "Distant Delivery", "Surveyor's Retort", "Farwatch Lab", "Emerald Observatory"] };
  const heroTierNames = { power: ["Sunlit Strike", "Bright Core", "Solar Burst", "Sunforged Fists", "Emerald Ascendant"], utility: ["Far Sight", "Relic Sentinel", "Horizon Warden", "Sky Guardian", "Eternal Vigil"] };
  const newDefenderPaths = {
    ballista: { names:{power:"Spearhead",special:"Siege Windlass",utility:"Watchtower"},power:["Heavy Bolt","Hardened Tip","Piercing Lance","Siege Spear","Vault Impaler"],special:["Taut Cable","Quick Crank","Twin Windlass","Royal Loader","Endless Quiver"],utility:["Raised Sight","Spotter Lens","Longshot Array","Horizon Rail","Emerald Overwatch"] },
    druid: { names:{power:"Briar Thorns",special:"Seedbank",utility:"Wild Reach"},power:["Sharp Thorns","Jade Barbs","Briar Bloom","Ironwood Spikes","Ancient Bramble"],special:["Full Seedpod","Deep Roots","Living Garden","Season's Reserve","Eternal Grove"],utility:["Trailing Vine","Far Sowing","Wild Canopy","Forest Watch","Worldroot Reach"] }
  };
  function novaRecharge(tower) { return 20 - tower.tiers.utility * 2; }
  function pathTitle(tower, choice) { if(newDefenderPaths[tower.type]) return newDefenderPaths[tower.type].names[choice]; if(tower.type === "hero") return { power: "Solar Might", special: "Emerald Barrage", utility: "Sky Guardian" }[choice]; if(tower.type === "alchemist") return { power: "Volatile Brews", special: "Corrosive Catalyst", utility: "Surveyor's Lab" }[choice]; return choice === "power" ? "Firepower" : choice === "utility" ? "Long Watch" : specialPaths[tower.type].name; }
  function tierName(tower, choice, tier) { if(newDefenderPaths[tower.type]) return newDefenderPaths[tower.type][choice][tier-1]; if(tower.type === "hero" && choice !== "special") return heroTierNames[choice][tier - 1]; if(tower.type === "alchemist" && choice !== "special") return alchemistTierNames[choice][tier - 1]; return (choice === "power" ? powerTierNames : choice === "utility" ? utilityTierNames : specialTierNames[tower.type])[tier - 1]; }

  // Rebuild from the base spec so purchasing the same crosspath in a different order gives identical stats.
  function rebuildTowerStats(tower) {
    const spec = towerTypes[tower.type];
    for (const stat of ["damage", "range", "rate", "slow", "splash"]) tower[stat] = spec[stat];
    for (let i = 0; i < tower.tiers.power; i++) { tower.damage *= 1.35; tower.range += 8; }
    for (let i = 0; i < tower.tiers.special; i++) {
      tower.damage *= 1.18; tower.range += 8;
      if (tower.type === "pepe" || tower.type === "archer" || tower.type === "hero" || tower.type === "ballista") tower.rate *= .86;
      else if (tower.type === "shard") { tower.slow = Math.min(.82, tower.slow + .06); tower.range += 10; }
      else if (tower.type === "relic") { tower.splash += 14; tower.range += 8; }
      else if (tower.type === "mage") { tower.splash += 10; tower.range += 10; }
    }
    for (let i = 0; i < tower.tiers.utility; i++) { tower.damage *= 1.12; tower.range += 25; tower.rate *= .97; }
    const primaryTier = Math.max(...Object.values(tower.tiers));
    tower.path = PATH_KEYS.find(key => tower.tiers[key] === primaryTier) || null;
    tower.level = Math.max(1, primaryTier);
    // Preserve existing level-three combat abilities and level-five evolution.
    if (primaryTier >= 3) { const level = tower.level; tower.level = 3; applyUpgrade(tower); tower.level = level; }
    if (primaryTier >= 5) { const level = tower.level; tower.level = 5; applyUpgrade(tower); tower.level = level; }
    tower.evolved = primaryTier >= 5;
    if(tower.type === "ballista") tower.pierceTargets=tower.tiers.power>=3?tower.tiers.power-1:1;
    if(tower.type === "druid") Object.assign(tower,{patchCharges:10+tower.tiers.special*3,patchLife:8+tower.tiers.special*2,patchCap:3+Math.floor(tower.tiers.special/3),patchRadius:18+tower.tiers.utility*2});
    if (tower.type === "hero") tower.splash = tower.tiers.power >= 3 ? 28 + (tower.tiers.power - 3) * 14 : 0;
    if (tower.type === "alchemist") {
      tower.armorBreak = .10 + tower.tiers.special * .02;
      tower.bossArmorBreak = .05 + tower.tiers.special * .01;
      tower.acidDuration = 2 + tower.tiers.special * .4;
      tower.splash = tower.tiers.power >= 3 ? 24 + (tower.tiers.power - 3) * 12 : 0;
    }
  }

  function defenderDetails(tower) {
    if(tower.type === "ballista") return " Bolt: ignores 50% remaining armor; " + tower.pierceTargets + " targets in a line; additional hits deal 70%.";
    if(tower.type === "druid") return " Patch: " + tower.patchCharges + " charges / " + tower.patchLife + "s / max " + tower.patchCap + "; one hit per enemy per patch. Move/sell clears traps.";
    return "";
  }
  function targetReadout(tower) {
    if (!state.playing || !state.waveActive) return "Target preview appears during waves.";
    if (tower.type === "druid") {
      const patches = thornPatches.filter(patch => patch.owner === tower && patch.life > 0 && patch.charges > 0);
      return `Road traps: ${patches.length} active · ${patches.reduce((sum, patch) => sum + patch.charges, 0)} charges left`;
    }
    const target = targetFor(tower);
    if (!target) return "No living foe in range.";
    // Alchemist coats before its direct hit. Preview that hit without changing combat.
    const coating = tower.type === "alchemist"
      ? Math.max(target.acidTimer > 0 ? target.armorBreak || 0 : 0, target.boss || target.kind === "boss" || target.kind === "warboss" ? tower.bossArmorBreak : tower.armorBreak)
      : null;
    const previewTarget = coating === null ? target : { ...target, acidTimer: 1, armorBreak: coating };
    const hit = Math.min(target.hp, healthDamageAfterArmor(previewTarget, tower.damage, tower.type === "ballista" ? .5 : 0));
    const name = enemyTypes[target.kind]?.name || "Foe";
    const order = prioritized(target) ? fireOrder.enemy ? "Focus · " : "Ambush · " : "";
    return `${order}${name}: ${Math.ceil(target.hp)} HP · direct hit now ${hit.toFixed(1)}${window.EmeraldArcade?.isPaused?.() ? " · paused" : ""}`;
  }
  function updateTowerPanel() {
    towerPanel.hidden = !inspectedTower;
    manageEmpty.hidden = Boolean(inspectedTower);
    if (!inspectedTower) return;
    const tower = inspectedTower;
    const targetText = targetReadout(tower);
    if (towerTargetReadout.textContent !== targetText) towerTargetReadout.textContent = targetText;
    towerCoverage.textContent=coverageText(tower,tower.range)+(tower.type==="druid"?" · planting reach; nearest road gets traps":" · road length, not damage");
    const recordedDamage = tower.combatDamage || 0, defeats = tower.combatKills || 0;
    towerCombatRecord.textContent = `Total: ${recordedDamage > 0 && recordedDamage < 1 ? "<1" : format(Math.round(recordedDamage))} damage · ${defeats} ${defeats === 1 ? "defeat" : "defeats"}`;
    targetModeButton.disabled = !canManageTower() || Boolean(movingTower) || tower.type === "druid";
    const mode = tower.targetMode || "first";
    const nextMode = targetModes[(targetModes.indexOf(mode) + 1) % targetModes.length];
    targetModeButton.textContent = tower.type === "druid" ? "Target: road traps" : `Target: ${targetLabels[mode]}`;
    targetModeButton.title = "Cycle First → Strong → Last → Close.";
    targetModeHint.textContent = tower.type === "druid" ? "Road traps hit passing foes; they do not pick a target." : `${targetHints[mode]} Tap for ${targetLabels[nextMode]}.`;
    towerPanelTitle.textContent = `${tower.name} - ${tierCode(tower)}`;
    const portrait = towerVisualSprite(tower).src;
    if (selectedPortrait.src !== portrait) selectedPortrait.src = portrait;
    const visualLabels = { base: "Base defender", tierThree: "Tier 3 reinforced form", evolved: "Tier 5 evolution", longWatch: "Long Watch form" };
    document.querySelector("#towerFormLabel").textContent = tower.type === "alchemist" && towerVisualStage(tower) === "longWatch" ? "Surveyor's Lab form" : visualLabels[towerVisualStage(tower)];
    const acidDetails = tower.type === "alchemist" ? ` Acid: ${Math.round(tower.armorBreak * 100)} armor points (${Math.round(tower.bossArmorBreak * 100)} boss), ${tower.acidDuration.toFixed(1)}s; refreshes, no stacks.` : "";
    const newDetails = defenderDetails(tower);
    const heroDetails = tower.type === "hero" ? ` Nova: ${(tower.damage * 5).toFixed(0)} damage, ${Math.round(tower.range)} range, ${novaRecharge(tower)}s recharge. Two active heroes maximum.` : "";
    towerDetails.textContent = `Pad ${pads.indexOf(tower.pad) + 1}: ${tower.damage.toFixed(1)} damage, ${Math.round(tower.range)} range, ${(tower.rate / (1 + tower.level * .08)).toFixed(2)}s attack, ${Math.round(tower.slow * 100)}% slow, ${Math.round(tower.splash)} splash. ${movingTower ? "Choose an empty pad to move, or cancel." : "Crosspath limit: 5 / 2 / 0."}${acidDetails}${heroDetails}${newDetails}`;
    pathButtons.forEach(button => {
      const choice = button.dataset.upgradePath;
      const tier = tower.tiers[choice];
      const reason = pathLockReason(tower, choice);
      const cost = upgradeCost(tower, choice);
      let nextStats = "";
      if (!reason) {
        const preview = { ...tower, tiers: { ...tower.tiers, [choice]: tier + 1 } };
        rebuildTowerStats(preview);
        nextStats = ` Next: ${preview.damage.toFixed(1)} dmg / ${Math.round(preview.range)} range / ${(preview.rate / (1 + preview.level * .08)).toFixed(2)}s / ${Math.round(preview.slow * 100)}% slow / ${Math.round(preview.splash)} splash.${tower.type === "alchemist" ? ` Acid: ${Math.round(preview.armorBreak * 100)} points (${Math.round(preview.bossArmorBreak * 100)} boss), ${preview.acidDuration.toFixed(1)}s.` : ""}`;
      }
      if (!reason && tower.type === "hero") {
        const preview = { ...tower, tiers: { ...tower.tiers, [choice]: tier + 1 } }; rebuildTowerStats(preview);
        nextStats += ` Nova: ${(preview.damage * 5).toFixed(0)} damage / ${Math.round(preview.range)} range / ${novaRecharge(preview)}s recharge.`;
      }
      if(!reason && newDefenderPaths[tower.type]) { const preview={...tower,tiers:{...tower.tiers,[choice]:tier+1}};rebuildTowerStats(preview);nextStats+=defenderDetails(preview); }
      const label = `${pathTitle(tower, choice)} ${tier}/5 - ${reason || `T${tier + 1}: ${tierName(tower, choice, tier + 1)} - ${cost} shards`}.${nextStats}`;
      const text = button.querySelector(".path-text");
      if (text.textContent !== label) text.textContent = label;
      button.setAttribute("aria-label", label);
      button.querySelectorAll("[data-tier]").forEach(pip => pip.classList.toggle("is-earned", Number(pip.dataset.tier) <= tier));
      button.disabled = !canManageTower() || Boolean(movingTower) || Boolean(reason) || state.shards < cost;
      button.setAttribute("aria-pressed", String(tier > 0));
    });
    moveButton.disabled = !canManageTower() || state.waveActive || Boolean(movingTower);
    moveButton.textContent = state.waveActive ? "Move - available between waves" : "Move tower - free";
    sellButton.disabled = !canManageTower() || Boolean(movingTower);
    sellButton.textContent = `Sell tower - ${Math.floor(tower.invested * .7)} shards (70%)`;
    cancelMoveButton.hidden = !movingTower;
    cancelMoveButton.disabled = !canManageTower();
  }

  function upgradeSelected(choice) {
    if (!canManageTower() || movingTower || !PATH_KEYS.includes(choice)) return false;
    const tower = inspectedTower;
    const cost = upgradeCost(tower, choice);
    if (!Number.isFinite(cost) || state.shards < cost) return false;
    rememberBuild("upgrade", tower, cost, choice);
    const wasEvolved = tower.evolved;
    state.shards -= cost;
    tower.invested += cost;
    tower.tiers[choice] += 1;
    rebuildTowerStats(tower);
    tower.upgradePulse = 1;
    if (tower.evolved && !wasEvolved) { tower.evolvePulse = 1.2; screenShake = Math.max(screenShake, 14); }
    recordMastery(tower.type, "upgrades");
    statusLabel.textContent = `${tower.name} - ${tierCode(tower)}`;
    statusMeta.textContent = tierName(tower, choice, tower.tiers[choice]);
    bursts.push({ x: tower.x, y: tower.y, r: 0, max: tower.range * .42, color: tower.color, life: .34, fill: true });
    saveBuildCheckpoint();
    updateHud();
    return true;
  }

  function beginMove() {
    if (!canManageTower() || state.waveActive || movingTower) return false;
    movingTower = inspectedTower;
    plannedPad = null;
    statusLabel.textContent = "Choose an empty pad to move your tower";
    updateHud();
    return true;
  }

  function sellSelected() {
    if (!canManageTower() || movingTower) return false;
    const tower = inspectedTower;
    const refund = Math.floor(tower.invested * .7);
    rememberBuild("sale", tower, -refund);
    clearTowerPatches(tower);
    towers.splice(towers.indexOf(tower), 1);
    state.shards += refund;
    inspectedTower = null;
    statusLabel.textContent = `${tower.name} sold`;
    statusMeta.textContent = `${refund} defense shards refunded (70% of ${tower.invested} invested)`;
    saveBuildCheckpoint();
    updateHud();
    // The inspector disappears after a sale; return to its now-empty pad.
    focusPadControl(tower.pad);
    return true;
  }

  function upgradeName(tower) {
    if(newDefenderPaths[tower.type])return newDefenderPaths[tower.type].power[Math.min(tower.level-1,4)];
    const names = {
      pepe: ["Base Blaster", "Twin Emitters", "Emerald Overclock", "Crown Lens", "Legend Beam"],
      shard: ["Slow Field", "Deep Freeze", "Chain Chill", "Crystal Prison", "Absolute Zero"],
      relic: ["Relic Shell", "Heavy Charge", "Vault Cracker", "Ancient Reactor", "Cataclysm Core"],
      mage: ["Shard Spell", "Triple Cast", "Arcane Splash", "Crown Sigil", "Shard Storm"],
      hero: ["Jade Laser", "Bright Core", "Solar Burst", "Sunforged Fists", "Emerald Ascendant"],
      alchemist: ["Acid Flask", "Concentrated Acid", "Armor Solvent", "Royal Reagent", "Philosopher's Venom"],
      archer: ["Emerald Arrow", "Piercing Shot", "Rapid Quiver", "True Aim", "Legend Volley"],
    };
    return names[tower.type]?.[Math.min(tower.level - 1, 4)] || "Upgraded";
  }

  function applyUpgrade(tower) {
    if (tower.level === 3) {
      tower.damage *= 1.18;
      tower.range += 8;
      if (tower.type === "shard") tower.slow = Math.min(0.82, tower.slow + 0.12);
      if (tower.type === "relic") tower.splash += 24;
      if (tower.type === "mage") tower.splash += 18;
      if (tower.type === "archer") tower.rate *= 0.82;
      if (tower.type === "pepe") tower.rate *= 0.86;
    }
    if (tower.level === 5) {
      tower.damage *= 1.28;
      tower.range += 12;
      if (tower.type === "shard") tower.slow = 0.82;
      if (tower.type === "relic") tower.splash += 36;
      if (tower.type === "mage") tower.splash += 26;
      if (tower.type === "archer") tower.rate *= 0.76;
      if (tower.type === "pepe") tower.rate *= 0.78;
    }
  }

  function placeFromPoint(point, droppedTower) {
    if (!state.playing || window.EmeraldArcade?.isPaused?.()) return;
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.active = true;
    if (portalHit(point)) {
      if (!droppedTower) startWave();
      return;
    }
    const pad = padAt(point.x, point.y);
    if (!pad) {
      statusLabel.textContent = "No build pad there";
      statusMeta.textContent = "drop or click on one of the circular vault pads";
      return;
    }
    if (droppedTower && droppedTower !== selectedTower) selectTower(droppedTower);
    buildOrUpgrade(pad);
  }

  function updateEnemies(dt) {
    for (let i = enemies.length - 1; i >= 0; i -= 1) {
      const enemy = enemies[i];
      const path = activeMap.routes[enemy.routeId || 0] || activeMap.routes[0];
      if(enemy.hp<=0)continue;
      enemy.acidTimer = Math.max(0, (enemy.acidTimer || 0) - dt);
      if (!enemy.acidTimer) enemy.armorBreak = 0;
      const slowedTime = Math.min(dt, enemy.slowTimer);
      const slow = (enemy.slowStrength || 0) * (1 - (enemy.slowResistance || 0));
      let travel = enemy.speed * (dt - slowedTime * slow);
      if (enemy.bossPhase) {
        const order = orderEffect(enemy);
        const slowedTravel = bossEngine.step(enemy.bossPhase, slowedTime, order);
        const normalTravel = bossEngine.step(enemy.bossPhase, dt - slowedTime, order);
        if (trial) trial.counters = enemy.bossPhase.counters;
        travel = enemy.speed * (slowedTravel * (1 - slow) + normalTravel);
      }
      enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
      if (!enemy.slowTimer) enemy.slowStrength = 0;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 5);
      enemy.spin += dt * (enemy.kind === "runner" ? 5 : 2.2);
      // Preserve movement remaining after a corner rather than dropping it.
      while (enemy.pathIndex < path.length) {
        const target = path[enemy.pathIndex];
        const dx = target.x - enemy.x;
        const dy = target.y - enemy.y;
        const dist = Math.hypot(dx, dy);
        if (enemy.bossPhase && dist > 0) enemy.bossPhase.heading = Math.atan2(dy, dx);
        if (dist > travel) {
          thornContact(enemy,enemy.x,enemy.y,enemy.x+(dx/dist)*travel,enemy.y+(dy/dist)*travel);
          if(enemy.hp<=0)break;
          enemy.x += (dx / dist) * travel;
          enemy.y += (dy / dist) * travel;
          break;
        }
        thornContact(enemy,enemy.x,enemy.y,target.x,target.y);
        if(enemy.hp<=0)break;
        enemy.x = target.x;
        enemy.y = target.y;
        travel -= dist;
        enemy.pathIndex += 1;
        if (enemy.pathIndex >= path.length) {
          enemies.splice(i, 1);
          if (fireOrder?.enemy === enemy) releaseMark(enemy, false);
          const damage = enemyBreachDamage(enemy);
          const before = state.vault;
          state.vault = Math.max(0, state.vault - damage);
          if (waveMetrics) { waveMetrics.leaks[enemy.kind] = (waveMetrics.leaks[enemy.kind] || 0) + 1; waveMetrics.hpLost += before - state.vault; }
          relicHitFlash = 1;
          screenShake = Math.max(screenShake, (enemy.boss || enemy.kind === "boss") ? 16 : 8);
          statusLabel.textContent = "Relic base hit";
          statusMeta.textContent = `-${before - state.vault} health · Relic ${state.vault} / ${relicCapacity()} HP`;
          if (!state.vault) { endGame("The relic base was destroyed"); return; }
          break;
        }
      }
    }
  }

  // Orders select among legal targets and can interrupt a major boss. The
  // defender's saved priority, damage, range and attack timer stay unchanged.
  function prioritized(enemy) {
    if (!fireOrder) return false;
    const zone = fireOrder.zone;
    return zone ? distance(zone.x, zone.y, enemy.x, enemy.y) <= AMBUSH_RADIUS : fireOrder.enemy === enemy;
  }

  function orderEffect(enemy) {
    if (!prioritized(enemy)) return null;
    return fireOrder.zone ? "ambush" : "focus";
  }

  function canOrder() {
    return state.playing && state.waveActive && !window.EmeraldArcade?.isPaused?.();
  }

  function issueOrder(order) {
    if (!canOrder()) return false;
    fireOrder = order;
    pointer.active = false;
    updateHud();
    return true;
  }

  function releaseMark(enemy, defeated) {
    fireOrder = null;
    floaters.push({ x: clamp(enemy.x, 75, W - 75), y: enemy.y - 56,
      text: defeated ? "TARGET DOWN" : "BREACHED", color: defeated ? "#ffdf87" : "#ff9a91", life: .95 });
  }

  // Estimated travel time on the actual road at current speed. Include only
  // the unexpired portion of a slow. Future hits and new effects are unknown.
  function secondsToRelic(enemy) {
    const route = activeMap.routes[enemy.routeId || 0] || path;
    let normal = mapCatalog.remaining(enemy, route) / enemy.speed;
    const slow = (enemy.slowStrength || 0) * (1 - (enemy.slowResistance || 0));
    const slowTimer = enemy.slowTimer || 0;
    const phase = enemy.bossPhase;
    let elapsed = 0;
    if (phase && phase.speed !== 1) {
      const both = Math.min(phase.remaining, slowTimer, normal / (phase.speed * (1 - slow)));
      normal = Math.max(0, normal - both * phase.speed * (1 - slow));
      const boostOnly = Math.min(phase.remaining - both, normal / phase.speed);
      normal = Math.max(0, normal - boostOnly * phase.speed);
      elapsed = both + boostOnly;
    }
    const slowedTime = Math.min(Math.max(0, slowTimer - elapsed), normal / (1 - slow));
    return (elapsed + normal + slowedTime * slow) / combatSpeed;
  }

  // The first matching key or button press can reach a winding-up boss even
  // inside an escort pack. Further presses retain the normal target cycle.
  function counterTarget(command) {
    const target = enemies.find(enemy => enemy.hp > 0 && enemy.bossPhase?.stage === "windup"
      && enemy.bossPhase.command === command && !enemy.bossPhase.assisted && enemy.bossPhase.progress < 1);
    if (target) target.bossPhase.assisted = true;
    return target;
  }

  function cycleFocus() {
    if (!canOrder()) return false;
    const boss = counterTarget("focus");
    if (boss) return issueOrder({ enemy: boss });
    const rows = enemies.filter(enemy => enemy.hp > 0).map(enemy => ({ enemy, eta: secondsToRelic(enemy) }));
    if (!rows.length) return false;
    rows.sort((a,b) => a.eta - b.eta || enemyBreachDamage(b.enemy) - enemyBreachDamage(a.enemy));
    const index = rows.findIndex(row => row.enemy === fireOrder?.enemy);
    return issueOrder({ enemy: rows[(index + 1) % rows.length].enemy });
  }

  function nearestRoad(point, maxDistance = Infinity) {
    let best = null;
    for (const route of activeMap.routes) {
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1], b = route[i];
        const near = pointOnSegment(point.x, point.y, a.x, a.y, b.x, b.y);
        const gap = distance(point.x, point.y, near.x, near.y);
        if (gap < maxDistance) { best = near; maxDistance = gap; }
      }
    }
    return best;
  }

  function cycleAmbush() {
    if (!canOrder()) return false;
    const boss = counterTarget("ambush");
    if (boss) return issueOrder({ zone: { x: boss.x, y: boss.y } });
    const index = fireOrder?.padIndex === undefined ? Math.max(0, pads.indexOf(inspectedTower?.pad))
      : (fireOrder.padIndex + 1) % pads.length;
    return issueOrder({ zone: nearestRoad(pads[index]), padIndex: index });
  }

  function commandAt(point) {
    // Pad taps always retain build and inspection behavior. Drag/drop never
    // issues a command, even when a defender lands on the road by mistake.
    if (!canOrder() || padAt(point.x, point.y) || point.x < 0 || point.x > W || point.y < 0 || point.y > H) return false;
    let target = null, nearest = Infinity;
    for (const enemy of enemies) {
      if (enemy.hp <= 0) continue;
      const gap = distance(point.x, point.y, enemy.x, enemy.y);
      if (gap <= Math.max(36, enemy.radius + 14) && gap < nearest) { target = enemy; nearest = gap; }
    }
    if (target) return issueOrder(fireOrder?.enemy === target ? null : { enemy: target });
    const zone = nearestRoad(point, 38);
    if (!zone) return false;
    const previous = fireOrder?.zone;
    return issueOrder(previous && distance(previous.x, previous.y, zone.x, zone.y) < 28 ? null : { zone });
  }

  function updateFocusPanel() {
    focusPanel.hidden = !state.playing || !state.waveActive;
    if (focusPanel.hidden) return;
    const enemy = fireOrder?.enemy;
    const paused = Boolean(window.EmeraldArcade?.isPaused?.());
    ambushButton.disabled = paused;
    const alive = enemies.filter(foe => foe.hp > 0);
    focusButton.disabled = paused || alive.length === 0 || Boolean(enemy && alive.length === 1);
    focusButton.textContent = enemy ? "Next (F)" : "Focus (F)";
    clearFocusButton.hidden = !fireOrder;
    clearFocusButton.disabled = paused || !fireOrder;
    focusPanel.dataset.order = enemy ? "focus" : fireOrder ? "ambush" : "auto";
    let text = "Tap a foe to focus or a road to ambush.";
    if (enemy) {
      const count = towers.filter(t => t.type !== "druid" && distance(t.x,t.y,enemy.x,enemy.y) <= t.range).length;
      const lane = arrivalLane(enemy);
      const eta = arrivalTime(secondsToRelic(enemy));
      text = `${lane ? lane + " · " : ""}${enemy.name} · ${Math.ceil(enemy.hp)} HP · ${count} in range · ${eta} to relic`;
    } else if (fireOrder) {
      const pad = fireOrder.padIndex === undefined ? "" : ` by pad ${fireOrder.padIndex + 1}`;
      text = `Ambush${pad} · ${alive.filter(prioritized).length} inside · until wave end`;
    }
    if (focusReadout.textContent !== text) focusReadout.textContent = text;
  }

  function targetFor(tower) {
    let best = null;
    let ordered = false;
    let progress = -Infinity;
    let priority = -Infinity;
    for (const enemy of enemies) {
      if (enemy.hp <= 0) continue;
      const range = distance(tower.x, tower.y, enemy.x, enemy.y);
      if (range > tower.range) continue;
      const preferred = fireOrder && tower.type !== "druid" && prioritized(enemy);
      if (ordered && !preferred) continue;
      const enemyProgress = activeMap === mapCatalog.legacy ? enemy.pathIndex * 1000 - distance(enemy.x, enemy.y, path[enemy.pathIndex]?.x || enemy.x, path[enemy.pathIndex]?.y || enemy.y) : -mapCatalog.remaining(enemy,activeMap.routes[enemy.routeId || 0] || path);
      const candidate = tower.targetMode === "strong" ? (enemy.maxHp || enemy.hp) : tower.targetMode === "last" ? -enemyProgress : tower.targetMode === "close" ? -range : enemyProgress;
      if (!best || (preferred && !ordered) || candidate > priority || candidate === priority && enemyProgress > progress) {
        best = enemy;
        ordered = preferred;
        progress = enemyProgress;
        priority = candidate;
      }
    }
    return best;
  }

  function applySlow(enemy, strength, duration) {
    enemy.slowStrength = Math.max(enemy.slowTimer > 0 ? (enemy.slowStrength || 0) : 0, clamp(strength, 0, .9));
    enemy.slowTimer = Math.max(enemy.slowTimer, duration);
  }

  function effectiveArmor(enemy) {
    return Math.max(0, (enemy.armor || 0) - (enemy.acidTimer > 0 ? enemy.armorBreak || 0 : 0));
  }
  function healthDamageAfterArmor(enemy, damage, armorPierce = 0) {
    return damage * (1 - effectiveArmor(enemy) * (1 - armorPierce)) * (enemy.bossPhase?.damage ?? 1);
  }
  function applyAcid(enemy, tower) {
    const strength = enemy.boss || enemy.kind === "boss" || enemy.kind === "warboss" ? tower.bossArmorBreak : tower.armorBreak;
    // Preserve the strongest active coating; never add strengths together.
    enemy.armorBreak = Math.max(enemy.acidTimer > 0 ? enemy.armorBreak || 0 : 0, strength);
    enemy.acidTimer = Math.max(enemy.acidTimer || 0, tower.acidDuration);
  }

  function applyHealthDamage(enemy, damage, owner) {
    const before = enemy.hp;
    enemy.hp -= damage;
    if (enemy.bossPhase) bossEngine.hit(enemy.bossPhase, Math.min(before, damage) / enemy.maxHp);
    if (!owner) return;
    const removed = Math.max(0, Math.min(before, damage));
    if (!Number.isFinite(removed) || !removed) return;
    owner.combatDamage = (owner.combatDamage || 0) + removed;
    if (before > 0 && enemy.hp <= 0) owner.combatKills = (owner.combatKills || 0) + 1;
  }

  function damageEnemy(enemy, damage, slow, splash, armorPierce = 0, owner = null) {
    const dealt = healthDamageAfterArmor(enemy, damage, armorPierce);
    applyHealthDamage(enemy, dealt, owner);
    enemy.hitFlash = 1;
    floaters.push({
      x: enemy.x + (Math.random() - 0.5) * 18,
      y: enemy.y - enemy.radius - 10,
      text: String(Math.floor(dealt)),
      color: slow ? "#9ee7ff" : splash ? "#ffd86b" : "#98ffd0",
      life: 0.42,
    });
    if (slow) applySlow(enemy, slow, 1.6);
    if (splash) {
      bursts.push({ x: enemy.x, y: enemy.y, r: 0, max: splash, color: "#d8b45f", life: 0.32 });
      for (const other of enemies) {
        if (other !== enemy && distance(enemy.x, enemy.y, other.x, other.y) < splash) applyHealthDamage(other, healthDamageAfterArmor(other, damage * .45), owner);
      }
    }
  }

  function enemiesNear(x, y, range, exclude) {
    return enemies.filter((enemy) => enemy !== exclude && enemy.hp > 0 && distance(x, y, enemy.x, enemy.y) <= range);
  }

  function towerRenderScale(tower) {
    // Every 512px form uses the same compact frame. Upgrades and firing must
    // never inflate the silhouette onto neighboring roads or build pads.
    return .20;
  }
  function heroFacing(tower) { return Math.cos(tower.aimAngle) < 0 ? -1 : 1; }
  function heroMuzzle(tower) {
    // Palm anchors in the normalized 512px art; mirror only horizontally to keep the plinth grounded.
    const anchors = { base: [397,187], tierThree: [415,184], evolved: [413,180], longWatch: [408,191] };
    const [x,y] = anchors[towerVisualStage(tower)], scale = towerRenderScale(tower);
    return { x: tower.x + heroFacing(tower) * (x - 256) * scale - Math.cos(tower.aimAngle) * 8 * tower.attackPulse,
      y: tower.y + (y - 292) * scale - Math.sin(tower.aimAngle) * 8 * tower.attackPulse };
  }

  function fireShot(tower, target) {
    battleFx?.hit(tower, target, orderEffect(target));
    const muzzle = tower.type === "hero" ? heroMuzzle(tower) : tower;
    const base = {
      x: muzzle.x,
      y: muzzle.y,
      tx: target.x,
      ty: target.y,
      color: tower.color,
      type: tower.type,
    };
    if (tower.type === "mage") {
      for (let i = 0; i < 3; i += 1) {
        shots.push({
          ...base,
          tx: target.x + (i - 1) * 12,
          ty: target.y + Math.sin(i) * 10,
          life: 0.3 + i * 0.03,
          max: 0.3 + i * 0.03,
          shard: i,
        });
      }
      return;
    }
    shots.push({
      ...base,
      life: tower.type === "relic" ? 0.24 : tower.type === "archer" ? 0.28 : 0.18,
      max: tower.type === "relic" ? 0.24 : tower.type === "archer" ? 0.28 : 0.18,
    });
  }

  function updateTowers(dt) {
    for (const tower of towers) {
      // Carry fractional attack time forward so tier previews remain meaningful across frame rates.
      tower.cooldown = Math.max(-dt, tower.cooldown - dt);
      if (tower.cooldown > 0) continue;
      if(tower.type === "druid") { plantThorns(tower); continue; }
      const target = targetFor(tower);
      if (!target) { tower.cooldown = 0; continue; }
      tower.cooldown += tower.rate / (1 + tower.level * 0.08);
      tower.attackPulse = 1;
      tower.aimAngle = Math.atan2(target.y - tower.y, target.x - tower.x);
      if (tower.type === "alchemist") {
        applyAcid(target, tower);
        if (tower.splash) for(const other of enemiesNear(target.x, target.y, tower.splash, target)) applyAcid(other, tower);
        bursts.push({ x: target.x, y: target.y, r: 0, max: Math.max(20, tower.splash), color: tower.color, life: .24 });
      }
      damageEnemy(target, tower.damage, tower.slow, tower.splash,tower.type === "ballista"?.5:0,tower);
      if(tower.type === "ballista") for(const enemy of ballistaLineTargets(tower,target)) {damageEnemy(enemy,tower.damage*.7,0,0,.5,tower);shots.push({x:target.x,y:target.y,tx:enemy.x,ty:enemy.y,color:tower.color,type:"ballista",life:.25,max:.25});}
      applyMilestoneHit(tower, target);
      fireShot(tower, target);
    }

    collectDefeatedEnemies();
  }

  function pointOnSegment(px,py,ax,ay,bx,by) {
    const dx=bx-ax,dy=by-ay,len=dx*dx+dy*dy,t=len?clamp(((px-ax)*dx+(py-ay)*dy)/len,0,1):0;
    return {x:ax+dx*t,y:ay+dy*t};
  }
  function ballistaLineTargets(tower,target) {
    const dx=target.x-tower.x,dy=target.y-tower.y,length=Math.hypot(dx,dy);if(!length)return [];
    return enemies.filter(e=>e!==target&&e.hp>0).map(e=>({e,along:((e.x-tower.x)*dx+(e.y-tower.y)*dy)/length,across:Math.abs((e.x-tower.x)*dy-(e.y-tower.y)*dx)/length})).filter(v=>v.along>0&&v.along<=tower.range&&v.across<=16+(v.e.radius||10)*.4).sort((a,b)=>a.along-b.along).slice(0,tower.pierceTargets-1).map(v=>v.e);
  }
  function clearTowerPatches(tower) { for(let i=thornPatches.length-1;i>=0;i--)if(thornPatches[i].owner===tower)thornPatches.splice(i,1); }
  function plantThorns(tower) {
    if(!state.waveActive||thornPatches.filter(p=>p.owner===tower).length>=tower.patchCap){tower.cooldown=0;return;}
    let best=null,nearest=Infinity;
    for(const path of activeMap.routes)for(let i=1;i<path.length;i++){const p=pointOnSegment(tower.x,tower.y,path[i-1].x,path[i-1].y,path[i].x,path[i].y),d=distance(tower.x,tower.y,p.x,p.y);if(d<nearest){best={...p,ax:path[i-1].x,ay:path[i-1].y,bx:path[i].x,by:path[i].y};nearest=d;}}
    if(!best||nearest>tower.range){tower.cooldown=0;return;}
    const slot=Array.from({length:tower.patchCap},(_,i)=>i).find(i=>!thornPatches.some(p=>p.owner===tower&&p.slot===i));
    const length=Math.hypot(best.bx-best.ax,best.by-best.ay),offset=[0,-28,28,-56][slot]||0;
    const point=pointOnSegment(best.x+(best.bx-best.ax)/length*offset,best.y+(best.by-best.ay)/length*offset,best.ax,best.ay,best.bx,best.by);
    if(distance(tower.x,tower.y,point.x,point.y)<=tower.range)Object.assign(best,point);
    tower.cooldown+=tower.rate/(1+tower.level*.08);tower.attackPulse=1;
    thornPatches.push({owner:tower,slot,...best,damage:tower.damage,charges:tower.patchCharges,life:tower.patchLife,radius:tower.patchRadius,hitEnemies:new WeakSet()});
    shots.push({x:tower.x,y:tower.y,tx:best.x,ty:best.y,color:tower.color,type:"druid",life:.35,max:.35});
  }
  function thornContact(enemy,ax,ay,bx,by) {
    for(const patch of thornPatches){if(enemy.hp<=0)break;if(patch.life<=0||patch.charges<=0||patch.hitEnemies.has(enemy))continue;const near=pointOnSegment(patch.x,patch.y,ax,ay,bx,by);if(distance(near.x,near.y,patch.x,patch.y)>patch.radius+(enemy.radius||10)*.5)continue;patch.hitEnemies.add(enemy);patch.charges--;damageEnemy(enemy,patch.damage,0,0,0,patch.owner);}
  }
  function updateThorns(dt) {for(let i=thornPatches.length-1;i>=0;i--){const p=thornPatches[i];p.life-=dt;if(p.life<=0||p.charges<=0||!towers.includes(p.owner))thornPatches.splice(i,1);}}
  function drawThorns() {
    ctx.save();for(const p of thornPatches){if(p.charges<=0)continue;ctx.globalAlpha=clamp(p.life/2,0,1);ctx.fillStyle="#173d18";ctx.beginPath();ctx.ellipse(p.x,p.y,p.radius,p.radius*.5,0,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#94df61";ctx.lineWidth=2;for(let i=-1;i<=1;i++){const x=p.x+i*10;ctx.beginPath();ctx.moveTo(x-5,p.y+4);ctx.lineTo(x,p.y-10);ctx.lineTo(x+5,p.y+4);ctx.stroke();}ctx.fillStyle="#dbffc4";ctx.font="bold 10px Arial";ctx.textAlign="center";ctx.fillText(String(p.charges),p.x,p.y+14);}ctx.restore();
  }
  function collectDefeatedEnemies() {
    for (let i = enemies.length - 1; i >= 0; i -= 1) {
      const enemy = enemies[i];
      if (enemy.hp > 0) continue;
      enemies.splice(i, 1);
      if (trial && enemy.bossPhase) trial.counters = enemy.bossPhase.counters;
      if (enemy.isEscort) {
        const tyrant = enemies.find(foe => foe.hp > 0 && foe.bossPhase?.kind === "tyrant");
        if (tyrant) bossEngine.guardDown(tyrant.bossPhase);
      }
      battleFx?.defeat(enemy, orderEffect(enemy));
      if (fireOrder?.enemy === enemy) releaseMark(enemy, true);
      if (state.waveActive && waveMetrics) waveMetrics.defeated++;
      state.score += 120 + enemy.reward * 12 + state.wave * 18;
      state.shards += enemy.reward;
      screenShake = Math.max(screenShake, (enemy.boss || enemy.kind === "boss") ? 18 : enemy.kind === "elite" ? 8 : 3);
      bursts.push({
        x: enemy.x,
        y: enemy.y,
        r: 0,
        max: (enemy.boss || enemy.kind === "boss") ? 88 : 38,
        color: (enemy.boss || enemy.kind === "boss") ? "#ffd86b" : enemy.kind === "elite" ? "#ff4d6d" : "#39ff9a",
        life: (enemy.boss || enemy.kind === "boss") ? 0.48 : 0.26,
        fill: true,
      });
      floaters.push({ x: enemy.x, y: enemy.y - 30, text: `+${enemy.reward}`, color: "#74ffc5", life: 0.7 });
    }
  }

  function novaTargets(hero) {
    return enemies.filter(enemy => enemy.hp > 0 && distance(hero.x, hero.y, enemy.x, enemy.y) <= hero.range);
  }
  function activateHeroNova(slot = null) {
    const heroes = towers.filter(tower => tower.type === "hero");
    const hero = slot === null ? (inspectedTower?.type === "hero" ? inspectedTower : heroes.find(tower => state.heroNovaCooldowns[tower.heroSlot] <= 0 && novaTargets(tower).length) || heroes[0]) : heroes.find(tower => tower.heroSlot === slot);
    if (!hero || !state.playing || !state.waveActive || movingTower || state.heroNovaCooldowns[hero.heroSlot] > 0 || window.EmeraldArcade?.isPaused?.()) return false;
    const targets = novaTargets(hero);
    if (!targets.length) { statusLabel.textContent = "Nova ready - no enemies in reach"; return false; }
    state.heroNovaCooldowns[hero.heroSlot] = novaRecharge(hero);
    for(const enemy of targets) damageEnemy(enemy, hero.damage * 5, 0, 0, 0, hero);
    collectDefeatedEnemies();
    hero.aimAngle = Math.atan2(targets[0].y - hero.y, targets[0].x - hero.x);
    hero.attackPulse = 1; screenShake = Math.max(screenShake, 10);
    bursts.push({x:hero.x,y:hero.y,r:0,max:hero.range,color:hero.color,life:.65});
    const muzzle = heroMuzzle(hero);
    shots.push(...targets.map(enemy=>({x:muzzle.x,y:muzzle.y,tx:enemy.x,ty:enemy.y,color:hero.color,type:"hero",life:.3,max:.3})));
    statusLabel.textContent = "EMERALD NOVA";
    statusMeta.textContent = targets.length + " foes hit · " + novaRecharge(hero) + "s recharge";
    updateHud(); return true;
  }

  function applyMilestoneHit(tower, target) {
    if (tower.level < 3) return;
    if (tower.type === "pepe") {
      const chained = enemiesNear(target.x, target.y, tower.level >= 5 ? 105 : 74, target).slice(0, tower.level >= 5 ? 3 : 1);
      for (const enemy of chained) {
        damageEnemy(enemy, tower.damage * (tower.level >= 5 ? 0.48 : 0.32), 0, 0, 0, tower);
        shots.push({ x: target.x, y: target.y, tx: enemy.x, ty: enemy.y, life: 0.12, max: 0.12, color: "#74ffc5", type: "pepe" });
      }
    }
    if (tower.type === "shard") {
      applySlow(target, tower.slow, tower.level >= 5 ? 2.8 : 2.1);
      if (tower.level >= 5) {
        for (const enemy of enemiesNear(target.x, target.y, 62, target).slice(0, 4)) applySlow(enemy, tower.slow, 1.7);
      }
    }
    if (tower.type === "mage" && tower.level >= 3) {
      for (const enemy of enemiesNear(target.x, target.y, tower.level >= 5 ? 92 : 62, target).slice(0, tower.level >= 5 ? 4 : 2)) {
        damageEnemy(enemy, tower.damage * 0.36, tower.level >= 5 ? 0.18 : 0, 0, 0, tower);
      }
    }
    if (tower.type === "archer" && tower.level >= 3) {
      const pierce = enemiesNear(tower.x, tower.y, tower.range, target)
        .sort((a, b) => distance(target.x, target.y, a.x, a.y) - distance(target.x, target.y, b.x, b.y))
        .slice(0, tower.level >= 5 ? 2 : 1);
      for (const enemy of pierce) {
        damageEnemy(enemy, tower.damage * 0.42, 0, 0, 0, tower);
        shots.push({ x: target.x, y: target.y, tx: enemy.x, ty: enemy.y, life: 0.16, max: 0.16, color: "#9cff6b", type: "archer" });
      }
    }
  }

  function updateWave(dt) {
    if (!state.waveActive) return;
    state.spawnTimer -= dt;
    if (state.spawnLeft > 0 && state.spawnTimer <= 0) {
      spawnEnemy();
      state.spawnLeft -= 1;
      // Carry the small fractional frame remainder without dumping a catch-up burst.
      state.spawnTimer = Math.max(-.05, state.spawnTimer) + arrivalDelay(currentWavePlan(), state.waveSpawnTotal - state.spawnLeft);
      statusMeta.textContent = `${state.spawnLeft + enemies.length} corrupt units in this wave`;
    }
    if (state.spawnLeft <= 0 && enemies.length === 0) {
      if (trial) return finishTrial();
      fireOrder = null;
      finishWaveReport(true);
      state.waveActive = false;
      state.score += 500 + state.wave * 100;
      state.shards += 55 + state.wave * 12;
      state.wave += 1;
      statusLabel.textContent = "Wave cleared";
      statusMeta.textContent = `Relic HP lost: ${lastWaveReport?.hpLost || 0} · review Enemies, then build for the next wave`;
      waveButton.textContent = "Start Next Wave";
      if (state.wave > CAMPAIGN_WAVES) endGame("Vault defended");
      else saveBuildCheckpoint();
    }
  }

  function updateEffects(dt) {
    battleFx?.step(dt);
    if (!state.waveActive) buildTime += dt;
    state.heroNovaCooldowns = state.heroNovaCooldowns.map(value => Math.max(0,value-dt));
    relicHitFlash = Math.max(0, relicHitFlash - dt * 2.5);
    screenShake = Math.max(0, screenShake - dt * 28);
    for (const tower of towers) {
      tower.attackPulse = Math.max(0, tower.attackPulse - dt * 4.6);
      tower.upgradePulse = Math.max(0, tower.upgradePulse - dt * 1.9);
      tower.evolvePulse = Math.max(0, (tower.evolvePulse || 0) - dt * 1.35);
    }
    for (let i = shots.length - 1; i >= 0; i -= 1) {
      shots[i].life -= dt;
      if (shots[i].life <= 0) shots.splice(i, 1);
    }
    for (let i = bursts.length - 1; i >= 0; i -= 1) {
      const burst = bursts[i];
      burst.life -= dt;
      burst.r += dt * 210;
      if (burst.life <= 0) bursts.splice(i, 1);
    }
    for (let i = floaters.length - 1; i >= 0; i -= 1) {
      const floater = floaters[i];
      floater.life -= dt;
      floater.y -= dt * 34;
      if (floater.life <= 0) floaters.splice(i, 1);
    }
    if (motes.length < 72) {
      motes.push({
        x: Math.random() * W,
        y: 86 + Math.random() * (H - 150),
        vx: -8 - Math.random() * 18,
        life: 5 + Math.random() * 5,
        color: Math.random() > 0.82 ? "#d8b45f" : "#39ff9a",
      });
    }
    for (let i = motes.length - 1; i >= 0; i -= 1) {
      const mote = motes[i];
      mote.life -= dt;
      mote.x += mote.vx * dt;
      if (mote.life <= 0 || mote.x < -20) motes.splice(i, 1);
    }
  }

  function update(dt, refreshHud = true) {
    updateThorns(dt);
    updateEnemies(dt);
    if (!state.playing) { if (refreshHud) updateHud(); return; }
    updateTowers(dt);
    updateWave(dt);
    updateEffects(dt);
    if (refreshHud) updateHud();
  }

  function drawBackground() {
    if (courtyard.complete && courtyard.naturalWidth) {
      ctx.drawImage(courtyard, 0, 0, W, H);
      // Let the live path, pads and bright combat sprites lead the eye.
      ctx.fillStyle = "rgba(2, 8, 6, .16)";
      ctx.fillRect(0, 0, W, H);
      return;
    }
    const gradient = ctx.createRadialGradient(W * 0.52, H * 0.42, 0, W * 0.52, H * 0.42, W * 0.72);
    gradient.addColorStop(0, "#073022");
    gradient.addColorStop(0.48, "#03120d");
    gradient.addColorStop(1, "#020806");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
    if (flame.complete) {
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.drawImage(flame, 0, 0, W, H);
      ctx.restore();
    }
    ctx.save();
    ctx.strokeStyle = "rgba(116, 255, 197, 0.12)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 78);
      ctx.lineTo(x - 120, H);
      ctx.stroke();
    }
    for (let y = 90; y <= H; y += 58) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    for (const mote of motes) {
      ctx.globalAlpha = clamp(mote.life / 5, 0, 0.55);
      ctx.fillStyle = mote.color;
      ctx.shadowColor = mote.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(mote.x, mote.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    drawRelicPillars();
  }

  function drawRelicPillars() {
    const pillars = [
      { x: 92, y: 148, h: 128 }, { x: 1185, y: 130, h: 150 },
      { x: 92, y: 560, h: 120 }, { x: 1190, y: 585, h: 110 },
    ];
    ctx.save();
    for (const pillar of pillars) {
      ctx.fillStyle = "rgba(5, 16, 12, 0.86)";
      ctx.strokeStyle = "rgba(216, 180, 95, 0.38)";
      ctx.lineWidth = 2;
      ctx.fillRect(pillar.x - 28, pillar.y - pillar.h / 2, 56, pillar.h);
      ctx.strokeRect(pillar.x - 28, pillar.y - pillar.h / 2, 56, pillar.h);
      ctx.fillStyle = "rgba(57, 255, 154, 0.8)";
      ctx.shadowColor = "#39ff9a";
      ctx.shadowBlur = 20;
      ctx.beginPath();
      ctx.moveTo(pillar.x, pillar.y - 24);
      ctx.lineTo(pillar.x + 14, pillar.y);
      ctx.lineTo(pillar.x, pillar.y + 24);
      ctx.lineTo(pillar.x - 14, pillar.y);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }
    ctx.restore();
  }

  function toggleCoverage() {
    if (!state.playing || state.waveActive || window.EmeraldArcade?.isPaused?.()) return;
    showCoverage = !showCoverage;
    updateCoverage();
    draw();
  }

  function updateCoverage() {
    const canInspect = state.playing && !state.waveActive;
    coverageButton.hidden = !canInspect;
    coverageButton.disabled = !canInspect || Boolean(window.EmeraldArcade?.isPaused?.());
    coverageButton.setAttribute("aria-pressed", String(canInspect && showCoverage));
    coverageDetail.hidden = !canInspect || !showCoverage;
    if (coverageDetail.hidden) return;

    const preview = planningPlacement && plannedPad && !towerAtPad(plannedPad);
    const key = towers.map(t => [t.type, t.x, t.y, t.range].join(",")).join("|") +
      (preview ? ":" + selectedTower + pads.indexOf(plannedPad) : "");
    if (coverageCache?.map === activeMap && coverageCache.key === key) return;
    const projected = preview ? [...towers, {
      type:selectedTower, x:plannedPad.x, y:plannedPad.y, range:towerTypes[selectedTower].range,
    }] : towers;
    const lanes = mapCatalog.fireCoverage(activeMap, projected);
    coverageCache = { map:activeMap, key, lanes };
    const label = lanes.map((lane, i) => {
      const percent = length => Math.round(100 * length / (lane.total || 1)) + "%";
      const name = lanes.length > 1 ? (i ? "Lower " : "Upper ") : "";
      return name + percent(lane.covered) + " in range · " + percent(lane.overlap) + " overlap";
    });
    coverageSummary.textContent = (preview ? "Preview · " : "") + label.join(" / ");
  }

  function drawCoverage() {
    if (coverageDetail.hidden || !coverageCache) return;
    ctx.save();
    ctx.lineCap = "round";
    for (const lane of coverageCache.lanes) {
      for (const {a, b, count} of lane.spans) {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.setLineDash([]);
        ctx.lineWidth = count > 1 ? 17 : 13;
        ctx.strokeStyle = "#071717da";
        ctx.stroke();
        if (!count) ctx.setLineDash([9, 14]);
        ctx.strokeStyle = count > 1 ? "#ffdc66" : count ? "#5affce" : "#ff786a";
        ctx.lineWidth = count > 1 ? 11 : 7;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawPath() {
    if (activeMap.baked && courtyard.complete && courtyard.naturalWidth) {
      if (!routePreviewToggle.checked) return;
      ctx.save();ctx.strokeStyle="#80ffcc";ctx.lineWidth=3;ctx.setLineDash([9,7]);ctx.beginPath();
      for(const route of activeMap.routes)route.forEach((point,i)=>i?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));
      ctx.stroke();ctx.restore();return;
    }
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(216, 180, 95, 0.32)";
    ctx.lineWidth = 58;
    ctx.beginPath();
    for(const route of activeMap.routes)route.forEach((point, index) => (index ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)));
    ctx.stroke();
    ctx.strokeStyle = "rgba(57, 255, 154, 0.46)";
    ctx.lineWidth = 25;
    ctx.stroke();
    ctx.strokeStyle = "rgba(216, 180, 95, 0.5)";
    ctx.lineWidth = 4;
    ctx.setLineDash([14, 18]);
    ctx.lineDashOffset = -performance.now() * 0.028;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(2, 8, 6, 0.88)";
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.restore();
  }

  function drawPortal() {
    const hovered = pointer.active && portalHit(pointer);
    ctx.save();
    ctx.translate(path[0].x, path[0].y);
    ctx.strokeStyle = state.waveActive ? "rgba(255, 77, 109, 0.88)" : hovered ? "rgba(216, 180, 95, 0.9)" : "rgba(116, 255, 197, 0.44)";
    ctx.fillStyle = "rgba(2, 8, 6, 0.72)";
    ctx.lineWidth = 4;
    ctx.shadowColor = state.waveActive ? "#ff4d6d" : hovered ? "#d8b45f" : "#39ff9a";
    ctx.shadowBlur = hovered ? 28 : 18;
    ctx.beginPath();
    ctx.arc(0, 0, (hovered ? 38 : 32) + Math.sin(performance.now() * 0.008) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = state.waveActive ? "#ff4d6d" : "#39ff9a";
    ctx.beginPath();
    ctx.moveTo(-11, -14);
    ctx.lineTo(16, 0);
    ctx.lineTo(-11, 14);
    ctx.closePath();
    ctx.fill();
    if (!state.waveActive) {
      ctx.fillStyle = hovered ? "#fff5ce" : "#dfffee";
      ctx.font = "900 12px Arial";
      ctx.textAlign = "left";
      ctx.fillText(state.playing ? "START" : "ENTRY", 46, 4);
    }
    ctx.restore();
  }

  function drawPads() {
    for (const pad of pads) {
      const occupied = towerAtPad(pad);
      const hovered = plannedPad===pad || distance(pointer.x, pointer.y, pad.x, pad.y) < 34 && pointer.active;
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.fillStyle = occupied ? "rgba(57, 255, 154, 0.18)" : hovered ? "rgba(116, 255, 197, 0.16)" : "rgba(116, 255, 197, 0.08)";
      ctx.strokeStyle = occupied && occupied === inspectedTower ? "#ffffff" : movingTower && !occupied ? "#74c7ff" : occupied ? "rgba(216, 180, 95, 0.8)" : hovered ? "rgba(116, 255, 197, 0.9)" : "rgba(116, 255, 197, 0.42)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, hovered ? 32 : 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!occupied) {
        ctx.fillStyle = "#dfffee"; ctx.font = "900 18px Arial"; ctx.textAlign = "center"; ctx.fillText(String(pads.indexOf(pad) + 1), 0, 6);
      }
      if (!occupied && hovered && plannedPad!==pad) {
        const type = towerTypes[selectedTower];
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = type.color;
        ctx.beginPath();
        ctx.arc(0, 0, type.range, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = "rgba(116, 255, 197, 0.24)";
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawTowerHoverInfo() {
    if (!pointer.active) return;
    const pad = padAt(pointer.x, pointer.y);
    if (!pad) return;
    const tower = towerAtPad(pad);
    if (!tower) return;
    const cost = upgradeCost(tower);
    const isMax = !Number.isFinite(cost);
    ctx.save();
    ctx.translate(tower.x, tower.y - 78);
    ctx.fillStyle = "rgba(1, 8, 6, 0.88)";
    ctx.strokeStyle = isMax ? "rgba(216, 180, 95, 0.82)" : state.shards >= cost ? "rgba(116, 255, 197, 0.72)" : "rgba(255, 77, 109, 0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-78, -21, 156, 42, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#effff7";
    ctx.font = "900 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText(isMax ? `${tower.name} maxed` : upgradeName({ ...tower, level: tower.level + 1 }), 0, -4);
    ctx.fillStyle = isMax ? "#ffd86b" : state.shards >= cost ? "#74ffc5" : "#ff9cab";
    ctx.fillText("Select to manage tower", 0, 13);
    ctx.restore();
  }

  function drawPlacementPreview() {
    if(!state.playing||!planningPlacement||!plannedPad||towerAtPad(plannedPad))return;
    const spec=towerTypes[selectedTower],affordable=state.shards>=spec.cost&&!(selectedTower==="hero"&&towers.filter(t=>t.type==="hero").length>=HERO_LIMIT);
    ctx.save();ctx.translate(plannedPad.x,plannedPad.y);
    ctx.fillStyle=affordable?"rgba(57,255,154,.09)":"rgba(255,100,100,.09)";
    ctx.strokeStyle=affordable?"#8bffd0":"#ff9b91";ctx.lineWidth=3;
    ctx.beginPath();ctx.arc(0,0,spec.range,0,Math.PI*2);ctx.fill();ctx.stroke();
    const sprite=towerSprites[selectedTower],scale=towerRenderScale({type:selectedTower,level:1,attackPulse:0});
    if(sprite.complete&&sprite.naturalWidth){ctx.globalAlpha=.45;ctx.drawImage(sprite,-256*scale,-292*scale,512*scale,512*scale);}
    ctx.restore();
  }

  function drawTowers() {
    for (const tower of towers) {
      const sprite = loadedTowerSprite(tower);
      const pulse = tower.attackPulse;
      const upgradePulse = tower.upgradePulse || 0;
      const recoilX = Math.cos(tower.aimAngle) * -8 * pulse;
      const recoilY = Math.sin(tower.aimAngle) * -8 * pulse;
      ctx.save();
      ctx.translate(tower.x, tower.y);
      ctx.save();
      ctx.globalAlpha = 0.18 + pulse * 0.22;
      ctx.strokeStyle = tower.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, tower.range, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(recoilX, recoilY);
      const scale = towerRenderScale(tower);
      if (sprite.complete && sprite.naturalWidth) {
        ctx.shadowColor = tower.color;
        ctx.shadowBlur = 8 + pulse * 4;
        if (tower.type === "hero" || tower.type === "ballista") ctx.scale(heroFacing(tower), 1);
        ctx.drawImage(sprite, -256 * scale, -292 * scale, 512 * scale, 512 * scale);
      } else {
        ctx.fillStyle = tower.color;
        ctx.shadowColor = tower.color;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Let the generated silhouette carry tier-3 and Long Watch identity without extra orbiting clutter.
      if (towerVisualStage(tower) === "base") {
        ctx.save();ctx.scale(.65,.65);
        drawUpgradeDetails(tower, pulse, upgradePulse);
        ctx.restore();
      }

      if (pulse > 0) {
        ctx.save();
        ctx.rotate(tower.aimAngle);
        ctx.translate(42 + tower.level * 2, 0);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = tower.type === "relic" ? "#ffd86b" : tower.color;
        ctx.shadowColor = ctx.fillStyle;
        ctx.shadowBlur = 22;
        ctx.beginPath();
        ctx.arc(0, 0, tower.type === "relic" ? 14 : 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // The inspector always lists all paths. Keep the bare pad clean until
      // it earns an upgrade, then give the tier code its own readable plate.
      if (PATH_KEYS.some(key => tower.tiers[key])) {
        ctx.fillStyle = "#041311f5";
        ctx.beginPath();ctx.roundRect(-32,33,64,18,6);ctx.fill();
        ctx.fillStyle = tower.level >= 3 ? "#ffd86b" : "#effff7";
        ctx.font = "900 14px Arial";
        ctx.textAlign = "center";
        ctx.fillText(tierCode(tower), 0, 47);
      }
      ctx.restore();
    }
  }

  function drawUpgradeDetails(tower, pulse, upgradePulse) {
    if (tower.level <= 1 && upgradePulse <= 0) return;
    ctx.save();
    ctx.shadowBlur = 14 + upgradePulse * 18;
    drawLevelGems(tower, upgradePulse);
    if (tower.type === "pepe") {
      ctx.shadowColor = "#39ff9a";
      drawOrbitingDiamonds(tower, Math.min(4, tower.level + 1), 46 + pulse * 4, 0.0018, ["#39ff9a", "#d8b45f"]);
    } else if (tower.type === "shard") {
      ctx.shadowColor = "#74c7ff";
      const count = Math.min(6, tower.level + 2);
      for (let i = 0; i < count; i += 1) {
        const a = performance.now() * 0.002 + (Math.PI * 2 * i) / count;
        const r = 38 + tower.level * 5 + upgradePulse * 10;
        ctx.save();
        ctx.translate(Math.cos(a) * r, Math.sin(a) * r * 0.72);
        ctx.rotate(a + Math.PI / 4);
        ctx.fillStyle = i % 2 ? "#74c7ff" : "#dff7ff";
        drawTinyDiamond(0, 0, 8, 14);
        ctx.restore();
      }
    } else if (tower.type === "relic") {
      ctx.shadowColor = "#ffd86b";
      drawOrbitingDiamonds(tower, Math.min(5, tower.level + 1), 50 + upgradePulse * 8, -0.0014, ["#ffd86b", "#ff7a3d"]);
    } else if (tower.type === "mage") {
      ctx.shadowColor = "#a855ff";
      const count = Math.min(7, tower.level + 3);
      for (let i = 0; i < count; i += 1) {
        const a = -performance.now() * 0.0025 + (Math.PI * 2 * i) / count;
        ctx.save();
        ctx.translate(Math.cos(a) * 42, Math.sin(a) * 25 - 18);
        ctx.rotate(a);
        ctx.fillStyle = i % 2 ? "#a855ff" : "#39ff9a";
        drawTinyDiamond(0, 0, 8, 18);
        ctx.restore();
      }
    } else if (tower.type === "archer") {
      ctx.shadowColor = "#9cff6b";
      drawArrowHalo(tower, upgradePulse);
    }
    ctx.restore();
  }

  function drawLevelGems(tower, upgradePulse) {
    const count = Math.min(5, tower.level);
    ctx.save();
    ctx.shadowColor = tower.level >= 5 ? "#ffd86b" : tower.color;
    ctx.shadowBlur = 10 + upgradePulse * 14;
    for (let i = 0; i < count; i += 1) {
      ctx.save();
      ctx.translate(-24 + i * 12, 48 + Math.sin(performance.now() * 0.006 + i) * 1.5);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = i === 4 ? "#ffd86b" : tower.color;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.restore();
    }
    ctx.restore();
  }

  function drawTinyDiamond(x, y, width, height) {
    ctx.beginPath();
    ctx.moveTo(x, y - height / 2);
    ctx.lineTo(x + width / 2, y);
    ctx.lineTo(x, y + height / 2);
    ctx.lineTo(x - width / 2, y);
    ctx.closePath();
    ctx.fill();
  }

  function drawOrbitingDiamonds(tower, count, radius, speed, colors) {
    for (let i = 0; i < count; i += 1) {
      const a = performance.now() * speed + (Math.PI * 2 * i) / count;
      ctx.save();
      ctx.translate(Math.cos(a) * radius, Math.sin(a) * radius * 0.56 - 12);
      ctx.rotate(a + Math.PI / 4);
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawArrowHalo(tower, upgradePulse) {
    const count = Math.min(6, tower.level + 1);
    for (let i = 0; i < count; i += 1) {
      const a = -0.8 + (1.6 * i) / Math.max(1, count - 1);
      const r = 46 + upgradePulse * 8;
      ctx.save();
      ctx.translate(Math.sin(a) * r, -24 - Math.cos(a) * 18);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 ? "#9cff6b" : "#d8b45f";
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(5, 2);
      ctx.lineTo(0, 8);
      ctx.lineTo(-5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawFireOrder() {
    if (!fireOrder) return;
    ctx.save();
    ctx.lineCap = "round";
    if (fireOrder.zone) {
      const { x, y } = fireOrder.zone;
      const field = ctx.createRadialGradient(x, y, 0, x, y, AMBUSH_RADIUS);
      field.addColorStop(0, "rgba(84,224,255,.03)");
      field.addColorStop(1, "rgba(84,224,255,.33)");
      ctx.fillStyle = field;
      ctx.beginPath();
      ctx.arc(x, y, AMBUSH_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = "#011319bb";
      ctx.stroke();
      ctx.setLineDash([14,9]);
      ctx.lineWidth = 4;
      ctx.strokeStyle = "#89f3ff";
      ctx.stroke();
      ctx.setLineDash([]);
      if (!enemies.some(enemy => enemy.bossPhase && prioritized(enemy))) {
        ctx.fillStyle = "#072731";
        ctx.beginPath();
        const labelX = clamp(x,58,W-58);
        const labelTop = Math.max(4, y-AMBUSH_RADIUS-16);
        ctx.roundRect(labelX-52, labelTop,104,28,8);
        ctx.fill();
        ctx.fillStyle = "#aafbff";
        ctx.font = "bold 18px Arial";
        ctx.textAlign = "center";
        ctx.fillText("AMBUSH",labelX,labelTop+20);
      }
    } else {
      const enemy = fireOrder.enemy;
      // Trace the remaining route, including the correct Grove branch, and
      // connect only defenders that can actually acquire this mark now.
      const route = activeMap.routes[enemy.routeId || 0] || path;
      ctx.beginPath();
      ctx.moveTo(enemy.x, enemy.y);
      for (let i = enemy.pathIndex; i < route.length; i++) ctx.lineTo(route[i].x, route[i].y);
      ctx.lineWidth = 6;
      ctx.setLineDash([8,14]);
      ctx.strokeStyle = secondsToRelic(enemy) < 3 ? "#ff7970" : "#ffe58dbb";
      ctx.stroke();
      ctx.setLineDash([5,7]);
      ctx.strokeStyle = "#ffe9a6";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const tower of towers) {
        if (tower.type === "druid" || distance(tower.x,tower.y,enemy.x,enemy.y) > tower.range) continue;
        ctx.moveTo(tower.x, tower.y);
        ctx.lineTo(enemy.x, enemy.y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFocusReticle() {
    const enemy = fireOrder?.enemy;
    if (!enemy) return;
    const radius = enemy.boss ? enemy.size / 2 + 3 : enemy.radius + 21;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      ctx.moveTo(radius * .93, 0);
      ctx.lineTo(radius + 10, 0);
      ctx.moveTo(radius * Math.cos(.28),radius * Math.sin(.28));
      ctx.arc(0,0,radius,.28,Math.PI/2-.28);
      ctx.rotate(Math.PI/2);
    }
    ctx.strokeStyle = "#271a09";
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.strokeStyle = "#ffde70";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemies() {
    // A faster guard can overtake the boss. Keep the boss and its telegraph
    // readable without reordering the combat or targeting arrays.
    const major = enemies.find(enemy => enemy.bossPhase);
    if (major) battleFx?.boss(ctx, major);
    const order = major ? [...enemies.filter(enemy => enemy !== major), major] : enemies;
    for (const enemy of order) {
      const hp = clamp(enemy.hp / enemy.maxHp, 0, 1);
      const sprite = enemySprites[enemy.kind] || enemySprites.grunt;
      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.fillStyle = (enemy.boss || enemy.kind === "boss") ? "#f2b84b" : enemy.kind === "elite" ? "#ff4d6d" : enemy.kind === "runner" ? "#b25cff" : "#ff7a7a";
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = (enemy.boss ? 8 : 3) + enemy.hitFlash * 14;
      if (sprite.complete && sprite.naturalWidth) {
        const baseSize = enemy.size || ((enemy.boss || enemy.kind === "boss") ? 112 : enemy.kind === "runner" ? 62 : enemy.kind === "elite" ? 66 : 54);
        // Ordinary art should not swallow the gaps between its actual hit areas.
        // Bosses retain their large silhouettes and all collision radii stay intact.
        const size = enemy.boss || enemy.kind === "boss" ? baseSize : Math.min(baseSize, enemy.radius * 2 + 22);
        ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      if (enemy.acidTimer > 0) {
        ctx.fillStyle = "#caff64"; ctx.font = "bold 11px Arial"; ctx.textAlign = "center";
        const reduction = Math.round(Math.min(enemy.armor || 0, enemy.armorBreak) * 100);
        ctx.fillText(reduction ? "ACID -" + reduction : "ACID", 0, -enemy.radius - 23);
        ctx.fillRect(-12, enemy.radius + 10, 24, 3);
      }
      if (!(battleFx && enemy.bossPhase) && ["warboss","tyrant","sovereign"].includes(enemy.kind)) {
        ctx.fillStyle = "#ffd86b"; ctx.font = "bold 13px Arial"; ctx.textAlign = "center";
        ctx.fillText(enemy.kind === "sovereign" ? "RELIC SOVEREIGN" : enemy.kind === "tyrant" ? "JADE TYRANT" : "WARBOSS", 0, -(enemy.size || 138)/2 - 6);
      }
      if (enemy.hitFlash > 0) {
        ctx.globalAlpha = enemy.hitFlash * 0.65;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, enemy.radius * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      // Major health has a full-width bar above the board. Keep the face clear.
      if (!enemy.bossPhase || !window.EmeraldTrials) {
        ctx.fillStyle = "rgba(2,8,6,0.86)";
        ctx.fillRect(-enemy.radius - 8, -enemy.radius - 14, (enemy.radius + 8) * 2, 5);
        ctx.fillStyle = prioritized(enemy) ? fireOrder.enemy ? "#ffdf72" : "#8af5ff" : "#39ff9a";
        ctx.fillRect(-enemy.radius - 8, -enemy.radius - 14, (enemy.radius + 8) * 2 * hp, 5);
      }
      if (enemy.slowTimer > 0) {
        ctx.strokeStyle = "#9ce8ff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, enemy.radius + 5, enemy.radius + 5, 5, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawEffects() {
    ctx.save();
    for (const shot of shots) {
      const alpha = clamp(shot.life / shot.max, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = shot.color;
      ctx.shadowColor = shot.color;
      ctx.shadowBlur = 14;
      if (shot.type === "pepe") {
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(shot.x, shot.y);
        ctx.lineTo(shot.tx, shot.ty);
        ctx.stroke();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(255,255,255,0.85)";
        ctx.stroke();
      } else if (shot.type === "shard") {
        const midX = (shot.x + shot.tx) / 2;
        const midY = (shot.y + shot.ty) / 2;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 7]);
        ctx.beginPath();
        ctx.moveTo(shot.x, shot.y);
        ctx.quadraticCurveTo(midX, midY - 28, shot.tx, shot.ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(shot.tx, shot.ty, 24 * (1.1 - alpha), 0, Math.PI * 2);
        ctx.stroke();
      } else if (shot.type === "relic") {
        const progress = 1 - alpha;
        const x = shot.x + (shot.tx - shot.x) * progress;
        const y = shot.y + (shot.ty - shot.y) * progress;
        ctx.fillStyle = "#ffd86b";
        ctx.beginPath();
        ctx.arc(x, y, 9 + progress * 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(shot.x, shot.y);
        ctx.lineTo(x, y);
        ctx.stroke();
      } else if (shot.type === "mage") {
        const progress = 1 - alpha;
        const x = shot.x + (shot.tx - shot.x) * progress;
        const y = shot.y + (shot.ty - shot.y) * progress + Math.sin(progress * Math.PI + shot.shard) * 18;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(progress * 8 + shot.shard);
        ctx.fillStyle = shot.shard % 2 ? "#a855ff" : "#39ff9a";
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(8, 0);
        ctx.lineTo(0, 14);
        ctx.lineTo(-8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if(shot.type === "ballista" || shot.type === "druid") {
        const progress=1-alpha,x=shot.x+(shot.tx-shot.x)*progress,y=shot.y+(shot.ty-shot.y)*progress;
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(shot.ty-shot.y,shot.tx-shot.x));ctx.fillStyle=shot.type==="ballista"?"#bcff8e":"#8fda56";ctx.fillRect(-12,-3,24,6);ctx.beginPath();ctx.moveTo(18,0);ctx.lineTo(6,-7);ctx.lineTo(6,7);ctx.closePath();ctx.fill();ctx.restore();
      } else if (shot.type === "hero") {
        ctx.strokeStyle = "#32ff73"; ctx.lineWidth = 6; ctx.shadowColor = "#32ff73"; ctx.shadowBlur = 14;
        ctx.beginPath(); ctx.moveTo(shot.x, shot.y); ctx.lineTo(shot.tx, shot.ty); ctx.stroke();
        ctx.strokeStyle = "#d4ffe1"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(shot.x, shot.y); ctx.lineTo(shot.tx, shot.ty); ctx.stroke();
      } else if (shot.type === "alchemist") {
        const progress = 1 - alpha;
        const x = shot.x + (shot.tx - shot.x) * progress;
        const y = shot.y + (shot.ty - shot.y) * progress - Math.sin(progress * Math.PI) * 35;
        ctx.save(); ctx.translate(x, y); ctx.rotate(progress * 5);
        ctx.fillStyle = "#b6f34d"; ctx.beginPath(); ctx.arc(0, 2, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#e3be6c"; ctx.fillRect(-3, -9, 6, 7); ctx.restore();
      } else if (shot.type === "archer") {
        const progress = 1 - alpha;
        const x = shot.x + (shot.tx - shot.x) * progress;
        const y = shot.y + (shot.ty - shot.y) * progress;
        const a = Math.atan2(shot.ty - shot.y, shot.tx - shot.x);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = "#9cff6b";
        ctx.shadowColor = "#9cff6b";
        ctx.shadowBlur = 18;
        ctx.fillRect(-3, -20, 6, 38);
        ctx.beginPath();
        ctx.moveTo(0, -28);
        ctx.lineTo(10, -12);
        ctx.lineTo(-10, -12);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    for (const burst of bursts) {
      ctx.globalAlpha = clamp(burst.life / 0.32, 0, 1);
      ctx.strokeStyle = burst.color;
      ctx.lineWidth = 3;
      ctx.shadowColor = burst.color;
      ctx.shadowBlur = 16;
      if (burst.fill) {
        ctx.fillStyle = burst.color;
        ctx.globalAlpha *= 0.16;
        ctx.beginPath();
        ctx.arc(burst.x, burst.y, Math.min(burst.r, burst.max), 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = clamp(burst.life / 0.32, 0, 1);
      }
      ctx.beginPath();
      ctx.arc(burst.x, burst.y, Math.min(burst.r, burst.max), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawFloaters() {
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = "900 18px Arial";
    for (const floater of floaters) {
      ctx.globalAlpha = clamp(floater.life / 0.55, 0, 1);
      ctx.fillStyle = floater.color;
      ctx.shadowColor = floater.color;
      ctx.shadowBlur = 10;
      ctx.fillText(floater.text, floater.x, floater.y);
    }
    ctx.restore();
  }

  function drawVault() {
    const ratio = clamp(state.vault / relicCapacity(), 0, 1);
    const color = relicHitFlash > 0 ? "#ff9a82" : ratio <= .25 ? "#ff826f" : "#61ffbd";
    ctx.save();
    ctx.translate(relicBase.x, relicBase.y);
    const baked = activeMap.baked && courtyard.complete && courtyard.naturalWidth;
    if (baked && (relicHitFlash > 0 || ratio <= .25)) {
      ctx.strokeStyle=color;ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(0,0,52,36,0,0,Math.PI*2);ctx.stroke();
      if(!state.vault){ctx.fillStyle="rgba(2,8,6,.75)";ctx.beginPath();ctx.ellipse(0,-20,60,75,0,0,Math.PI*2);ctx.fill();}
    }
    if (!baked) {
    if (relicBaseSprite.complete && relicBaseSprite.naturalWidth) {
      ctx.shadowColor = relicHitFlash > 0 ? "#ff7055" : "#39ff9a";
      ctx.shadowBlur = relicHitFlash * 28;
      ctx.filter = state.vault === 0 ? "grayscale(1) brightness(.45)" : ratio <= .25 ? "saturate(.6) brightness(.8)" : "none";
      ctx.drawImage(relicBaseSprite, -72, -78, 144, 144);
      ctx.filter = "none"; ctx.shadowBlur = 0;
    } else {
    // Stone foundation and gold bands keep the objective in the jade courtyard's visual language.
    ctx.fillStyle = "rgba(0, 0, 0, .45)";
    ctx.beginPath(); ctx.ellipse(0, 39, 55, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#102c25"; ctx.strokeStyle = "#c1a25b"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-48, 24); ctx.lineTo(0, 43); ctx.lineTo(48, 24);
    ctx.lineTo(48, 40); ctx.lineTo(0, 59); ctx.lineTo(-48, 40); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#234b3b";
    ctx.beginPath(); ctx.moveTo(-48, 24); ctx.lineTo(0, 5); ctx.lineTo(48, 24); ctx.lineTo(0, 43); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const x of [-37, 37]) {
      ctx.fillStyle = "#183d30"; ctx.fillRect(x - 7, -24, 14, 52);
      ctx.strokeStyle = "#b49950"; ctx.strokeRect(x - 7, -24, 14, 52);
      ctx.fillStyle = "#d7b963"; ctx.fillRect(x - 9, -28, 18, 7);
    }
    ctx.fillStyle = state.vault > 0 ? color : "#3d4943";
    ctx.shadowColor = color; ctx.shadowBlur = state.vault > 0 ? 18 + relicHitFlash * 20 : 0;
    ctx.beginPath(); ctx.moveTo(0, -45); ctx.lineTo(24, -9); ctx.lineTo(0, 24); ctx.lineTo(-24, -9); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#d0ffe4"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -45); ctx.lineTo(0, 24); ctx.moveTo(-24, -9); ctx.lineTo(24, -9); ctx.stroke();
    }
    }
    if (ratio < .5) {
      ctx.strokeStyle = "#163328"; ctx.lineWidth = 3; ctx.beginPath();
      ctx.moveTo(5, -28); ctx.lineTo(-6, -12); ctx.lineTo(7, 0); ctx.lineTo(-3, 13); ctx.stroke();
    }
    // Clear the painted crown on baked maps and the larger fallback sprite.
    ctx.translate(clamp(relicBase.x,76,W-76)-relicBase.x,-38);
    ctx.fillStyle = "rgba(3, 12, 9, .94)"; ctx.fillRect(-72, -92, 144, 39);
    ctx.textAlign = "center"; ctx.fillStyle = "#f1df9c"; ctx.font = "bold 12px Inter, sans-serif";
    ctx.fillText("RELIC BASE", 0, -77);
    ctx.fillStyle = color; ctx.font = "bold 14px Inter, sans-serif";
    ctx.fillText(state.vault + " / " + relicCapacity() + " HP", 0, -60);
    ctx.fillStyle = "#14271e"; ctx.fillRect(-54, -52, 108, 7);
    ctx.fillStyle = color; ctx.fillRect(-54, -52, 108 * ratio, 7);
    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (screenShake > 0 && !battleFx?.reducedMotion && !window.EmeraldArcade?.isPaused?.()) {
      ctx.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
    }
    drawBackground();
    drawPath();
    drawCoverage();
    drawFireOrder();
    drawThorns();
    drawPortal();
    drawVault();
    drawPads();
    drawPlacementPreview();
    drawTowers();
    battleFx?.draw(ctx);
    drawEnemies();
    drawEffects();
    drawFocusReticle();
    drawFloaters();
    for (const enemy of enemies) if (enemy.bossPhase) battleFx?.signal(ctx, enemy);
    drawTowerHoverInfo();
    ctx.restore();
  }

  function advanceDefense(dt) {
    if (!state.playing || window.EmeraldArcade?.isPaused?.()) return;
    const steps = dt > 0 && state.waveActive ? combatSpeed : 1;
    for (let step = 0; step < steps && state.playing; step++) {
      update(dt, false);
      // A completed wave always stops at its normal-speed build break.
      if (!state.waveActive) break;
    }
    updateHud(false);
  }

  function loop(now) {
    // Use the pause-adjusted RAF clock for both the baseline and later frames.
    const dt = last === null ? 0 : Math.max(0, Math.min(0.033, (now - last) / 1000));
    last = now;
    advanceDefense(dt);
    draw();
    if (state.playing) raf = requestAnimationFrame(loop);
  }

  function scalePointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / W, rect.height / H);
    return {
      x: (event.clientX - rect.left - (rect.width - W * scale) / 2) / scale,
      y: (event.clientY - rect.top - (rect.height - H * scale) / 2) / scale,
    };
  }

  canvas.addEventListener("click", (event) => {
    const point = scalePointer(event);
    if (commandAt(point)) return;
    placeFromPoint(point);
  });
  canvas.addEventListener("dragover", (event) => {
    event.preventDefault();
    const point = scalePointer(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.active = true;
  });
  canvas.addEventListener("drop", (event) => {
    event.preventDefault();
    const type = event.dataTransfer?.getData("text/plain") || selectedTower;
    if (!towerTypes[type]) return;
    placeFromPoint(scalePointer(event), type);
  });
  canvas.addEventListener("pointermove", (event) => {
    const point = scalePointer(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.active = true;
  });
  canvas.addEventListener("pointerleave", () => {
    pointer.active = false;
  });

  window.addEventListener("keydown", (event) => {
    if (!state.playing) {
      // The browser fires a second native click on key repeat. Starting over
      // always requires a distinct activation, even with Enter held down.
      if (event.repeat && event.target === startButton && event.key === "Enter") event.preventDefault();
      if (pendingRestart && event.key === "Escape" && !window.EmeraldArcade?.isPaused?.()) refreshMapMenu();
      return;
    }
    // Escape is a planning action even when a toolbar button has focus.
    // Typing fields retain their native Escape behavior; paused dialogs own it.
    if (event.key === "Escape" && !event.target?.closest?.("input, select, textarea, [contenteditable]") && cancelBuildIntent()) {
      event.preventDefault();
      return;
    }
    if (window.EmeraldArcade?.isPaused?.() || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.target?.closest?.("a, input, select, textarea, [contenteditable]")) return;
    // Preserve native Enter / Space on buttons, but let players issue battle
    // shortcuts immediately after placing, upgrading or starting a wave.
    if (event.target?.closest?.("button") && !event.target.closest(".game-shell button")) return;
    if (event.key === "Escape") { movingTower = null; plannedPad = null; updateHud(); }
    if (event.key === "1") selectTower("pepe");
    if (event.key === "2") selectTower("shard");
    if (event.key === "3") selectTower("relic");
    if (event.key === "4") selectTower("mage");
    if (event.key === "5") selectTower("archer");
    if (event.key === "6") selectTower("alchemist");
    if (event.key === "7") selectTower("hero");
    if (event.key === "8") selectTower("ballista");
    if (event.key === "9") selectTower("druid");
    if (event.key.toLowerCase() === "h") activateHeroNova();
    if (event.key.toLowerCase() === "w") startWave();
    if (event.key.toLowerCase() === "f") cycleFocus();
    if (event.key.toLowerCase() === "z") cycleAmbush();
    if (event.key.toLowerCase() === "c") toggleCoverage();
    if (event.key.toLowerCase() === "u") undoLastBuild();
    if (event.key.toLowerCase() === "x" && fireOrder) issueOrder(null);
  });

  towerButtons.forEach((button) => {
    button.addEventListener("click", () => selectTower(button.dataset.tower));
    button.addEventListener("dragstart", (event) => {
      selectTower(button.dataset.tower);
      event.dataTransfer?.setData("text/plain", button.dataset.tower);
      event.dataTransfer.effectAllowed = "copy";
      statusLabel.textContent = `Dragging ${towerTypes[button.dataset.tower].name}`;
      statusMeta.textContent = "drop it on a glowing build pad";
    });
  });
  window.addEventListener("emeraldarcade:pause", () => { pointer.active = false; updateHud(); });
  padButtons.forEach(button => button.addEventListener("click", () => buildOrUpgrade(pads[Number(button.dataset.pad)])));
  commandTabs.forEach(button => button.addEventListener("click", () => setCommandView(button.dataset.commandTab)));
  pathButtons.forEach(button => button.addEventListener("click", () => upgradeSelected(button.dataset.upgradePath)));
  moveButton.addEventListener("click", beginMove);
  sellButton.addEventListener("click", sellSelected);
  targetModeButton.addEventListener("click", () => {
    if (!canManageTower() || movingTower || inspectedTower.type === "druid") return;
    inspectedTower.targetMode = targetModes[(targetModes.indexOf(inspectedTower.targetMode || "first") + 1) % targetModes.length];
    saveBuildCheckpoint();
    updateHud();
  });
  cancelMoveButton.addEventListener("click", cancelBuildIntent);
  heroNovaButton.addEventListener("click", () => activateHeroNova(0));
  heroNovaButton2.addEventListener("click", () => activateHeroNova(1));
  focusButton.addEventListener("click", cycleFocus);
  ambushButton.addEventListener("click", cycleAmbush);
  coverageButton.addEventListener("click", toggleCoverage);
  undoBuildButton.addEventListener("click", undoLastBuild);
  clearFocusButton.addEventListener("click", () => issueOrder(null));
  waveButton.addEventListener("click", startWave);
  speedButton.addEventListener("click", () => {
    if (!state.playing || window.EmeraldArcade?.isPaused?.()) return;
    combatSpeed = combatSpeed === 1 ? 2 : 1;
    updateHud();
  });
  startButton.addEventListener("click", resetAndLaunch);
  window.EmeraldTrials?.mount(() => activeMap, startTrial, startGauntlet, chooseBattleground);
  document.querySelector("#bossCounter").addEventListener("click", () => {
    const target = enemies.find(enemy => enemy.hp > 0 && enemy.bossPhase?.stage === "windup");
    if (!target) return;
    if (target.bossPhase.command === "focus") issueOrder({enemy:target});
    else issueOrder({zone:{x:target.x,y:target.y}});
  });
  mapSelect.addEventListener("change", () => chooseBattleground(mapSelect.value));
  mapMenuButton.addEventListener("click", openMapMenu);
  routePreviewToggle.addEventListener("change", draw);
  planPlacementButton.addEventListener("click",()=>{
    if(!state.playing||window.EmeraldArcade?.isPaused?.()||movingTower)return;
    planningPlacement=!planningPlacement;plannedPad=null;updateHud();
  });
  confirmPlacementButton.addEventListener("click",confirmPlacement);
  cancelPlacementButton.addEventListener("click",cancelBuildIntent);
  resumeButton.addEventListener("click", resumeDefense);
  window.addEventListener("pagehide", saveBuildCheckpoint);
  window.addEventListener("storage", event => {
    if (!state.playing && (!event.key || event.key.startsWith("pepe-tower-defense-"))) updateMapBadges();
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveBuildCheckpoint(); });
  soundToggle.addEventListener("click", () => {
    soundOn = !soundOn;
    soundToggle.textContent = `Sound: ${soundOn ? "on" : "off"}`;
    soundToggle.setAttribute("aria-pressed", String(soundOn));
  });

  updateMasteryLabels();
  mapSelect.innerHTML = mapCatalog.maps.map(map=>`<option value="${map.id}">${map.name}</option>`).join("");
  mapSelect.value=activeMap.id;
  refreshMapMenu();
  checkpointHint.textContent = checkpointStore ? "Build phases save on this device." : "Build-break saving is unavailable.";
  updateHud();
  draw();
  if (openGauntlet) window.EmeraldTrials?.show(activeMap);
})();
