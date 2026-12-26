(function () {
  const SCHEMA_VERSION = 3;
  const STORAGE_KEY = "emerald-arcade-v1";
  const SETTINGS_KEY = "emerald-arcade-settings-v1";
  const SESSION_PREFIX = "emerald-arcade-session:";
  const LOCAL_SAVE_KEYS = [
    STORAGE_KEY,
    SETTINGS_KEY,
    "emerald-arcade-pets-v1",
    "emerald-challenges-v1",
    "emerald-rift-v1",
    "emerald-pets-echo-v1",
    "pepe-temple-relay-v1",
    "emerald-passport-cover-v1",
    "emerald-seasons-v1",
    "emerald-boss-trophy-v1",
    "emerald-pet-styles-v1",
    "emerald-hands-v1",
    "emerald-hands-v1-previous",
    "etc-rocket-simulator-v1",
    "etc-rocket-simulator-v1-previous",
    "etc-rocket-simulator-v1-before-restore",
    "pepe-space-unchained-best-v1",
    "pepe-tower-defense-best-v1",
    "pepe-tower-defense-mastery-v1",
    "pepe-wars-best-v1",
    "pepecoin-emerald-run-v1",
  ];
  const nativeRequestAnimationFrame = window.requestAnimationFrame?.bind(window);
  const nativeCancelAnimationFrame = window.cancelAnimationFrame?.bind(window);
  const runtime = {
    paused: false,
    muted: false,
    pauseStartedAt: 0,
    pausedDuration: 0,
    audioContexts: new Set(),
    mediaVolumes: new WeakMap(),
    pressedKeys: new Map(),
    pressedPointers: new Map(),
    session: null,
  };
  const currentPage = location.pathname.split("/").pop() || "index.html";
  const isSatoshiPage = currentPage === "satoshi-system.html";
  const isGamePage = currentPage !== "index.html" && currentPage !== "mini-games.html";

  if (nativeRequestAnimationFrame) {
    let nextRequestId = 0;
    const pendingFrames = new Map();
    window.requestAnimationFrame = function arcadeRequestAnimationFrame(callback) {
      // Keep the public handle stable when a paused request needs another frame.
      const id = ++nextRequestId;
      const request = { nativeId: null };
      pendingFrames.set(id, request);
      function deliver(timestamp) {
        if (pendingFrames.get(id) !== request) return;
        if (runtime.paused) {
          request.nativeId = nativeRequestAnimationFrame(deliver);
          return;
        }
        pendingFrames.delete(id);
        callback(timestamp - runtime.pausedDuration);
      }
      request.nativeId = nativeRequestAnimationFrame(deliver);
      return id;
    };
    window.cancelAnimationFrame = function arcadeCancelAnimationFrame(id) {
      const request = pendingFrames.get(id);
      if (!request) return;
      pendingFrames.delete(id);
      nativeCancelAnimationFrame?.(request.nativeId);
    };
  }

  const NativeAudioContext = window.AudioContext || window.webkitAudioContext;
  if (NativeAudioContext) {
    function TrackedAudioContext(...args) {
      const context = new NativeAudioContext(...args);
      runtime.audioContexts.add(context);
      if (runtime.muted) context.suspend().catch(() => {});
      context.addEventListener?.("statechange", () => {
        if (context.state === "closed") runtime.audioContexts.delete(context);
      });
      return context;
    }
    TrackedAudioContext.prototype = NativeAudioContext.prototype;
    Object.setPrototypeOf(TrackedAudioContext, NativeAudioContext);
    window.AudioContext = TrackedAudioContext;
    window.webkitAudioContext = TrackedAudioContext;
  }

  const gamePaths = {
    hands: "emerald-hands.html",
    satoshiSystem: "satoshi-system.html",
    rush: "shard-rush.html",
    galaxy: "emerald-galactic-heroes.html",
    rumble: "pepe-relic-rumble.html",
    pepeRun: "pepecoin-run.html",
    spaceUnchained: "pepe-space-unchained.html",
    towerDefense: "pepe-tower-defense.html",
    pepeWars: "pepe-wars.html",
    paradox: "pepes-paradox.html",
    unstableLaunch: "etc-unstable-launch.html",
    rocketSimulator: "etc-rocket-simulator.html",
    pets: "etc-pets.html",
  };

  const defaults = {
    schemaVersion: SCHEMA_VERSION,
    xp: 0,
    gamesPlayed: 0,
    lastPlayed: null,
    wallet: {
      arcadeShards: 60,
      lifetimeShards: 60,
    },
    analytics: {},
    best: {
      hands: { prestigeRank: "Retail Ghost", ogPoints: 0, empireValue: 0, totalEarned: 0 },
      satoshiSystem: { score: 0, rank: "Genesis Observer", ticks: 0, connectedPlanets: 0, treasurySats: 0, epoch: 1 },
      rush: { score: 0, rank: "Unranked", combo: 1 },
      galaxy: { score: 0, rank: "Cadet", wave: 1, weapon: "Mk I" },
      rumble: { wins: 0, rank: "Unranked", rounds: 0 },
      pepeRun: { score: 0, rank: "Fresh Frog", shards: 0, combo: 1 },
      spaceUnchained: { score: 0, rank: "Fresh Pilot", wave: 1, shards: 0, kills: 0 },
      towerDefense: { score: 0, rank: "Fresh Defender", wave: 1, shards: 0 },
      pepeWars: { score: 0, rank: "Fresh Recruit", wins: 0, time: 0 },
      paradox: { score: 0, rank: "Trail Seeker", stage: 0, shards: 0, relics: 0, frogs: 0 },
      unstableLaunch: { score: 0, rank: "Ground Crew", lockedPrice: 0, peakPrice: 0 },
      rocketSimulator: { score: 0, rank: "Launch Engineer", distance: 0, shards: 0 },
      pets: { score: 0, rank: "Pocket Meme", aura: 0, trained: 1 },
    },
    badges: [],
  };

  const badgeCatalog = [
    {
      slug: "emerald-pilot",
      name: "Emerald Pilot",
      description: "Play any Emerald Arcade game.",
      icon: "assets/badges/emerald-pilot.png",
    },
    {
      slug: "shard-stacker",
      name: "Shard Stacker",
      description: "Score 9K+ in Shard Rush.",
      icon: "assets/badges/shard-stacker.png",
    },
    {
      slug: "lp-reviver",
      name: "LP Reviver",
      description: "Earn your first OG point in Emerald Hands.",
      icon: "assets/badges/lp-reviver.png",
    },
    {
      slug: "combo-runner",
      name: "Combo Runner",
      description: "Hit a x6 combo in Shard Rush.",
      icon: "assets/badges/combo-runner.png",
    },
    {
      slug: "boss-challenger",
      name: "Boss Challenger",
      description: "Reach Wave 3 in Galactic Heroes.",
      icon: "assets/badges/boss-challenger.png",
    },
    {
      slug: "gasbreaker",
      name: "Gasbreaker",
      description: "Finish Galactic Heroes as Gasbreaker.",
      icon: "assets/badges/gasbreaker.png",
    },
    {
      slug: "market-sage",
      name: "Market Sage",
      description: "Reach 7 OG points in Emerald Hands.",
      icon: "assets/badges/market-sage.png",
    },
    {
      slug: "emerald-ace",
      name: "Emerald Ace",
      description: "Finish Galactic Heroes as Emerald Ace.",
      icon: "assets/badges/emerald-ace.png",
    },
    {
      slug: "chart-surfer",
      crest: "M3 17l7-7 4 4 7-9m-6 0h6v6M3 21h18",
      name: "Chart Surfer",
      description: "Score 4.5K+ in PepeCoin Emerald Run.",
      icon: "assets/pepecoin-run/pepecoin-classic.png",
    },
    {
      slug: "space-unchained",
      crest: "M12 2l10 18-10-4-10 4L12 2Zm0 15v5M8 18l-1 3m9-3 1 3",
      name: "Space Unchained",
      description: "Reach Wave 3 in Pepe: Space Unchained.",
      icon: "assets/pepe-space-unchained/pepe-ship.png",
    },
    {
      slug: "vault-defender",
      crest: "M4 3h4v4h2V3h4v4h2V3h4v7l-3 3 2 8H5l2-8-3-3Zm3 10h10m-5 3v5",
      name: "Vault Defender",
      description: "Survive Wave 5 in Pepe Tower Defense.",
      icon: "assets/pepecoin-run/pepecoin-classic.png",
    },
    {
      slug: "pepe-warlord",
      crest: "M15 12l6-6V3h-3L6 15m3 0L3 21m1-8 7 7M9 12 3 6V3h3l6 6m0 6 3-3 3 3m-3 0 6 6m-8-1 7-7",
      name: "Pepe Warlord",
      description: "Win a Pepe Wars shard siege.",
      icon: "assets/pepe-wars/brawler-pepe.png",
    },
    {
      slug: "vault-champion",
      crest: "M6 3h12v6a6 6 0 0 1-12 0Zm0 2H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10",
      name: "Vault Champion",
      description: "Break the KEK Domain, win the Relic Rumble tournament, and unlock Berserk Pepe.",
      icon: "assets/pepe-relic-rumble/berserk-idle.png",
    },
    {
      slug: "rage-bait-survivor",
      crest: "M2 19 9 5l4 8 3-5 6 11ZM6 11l3 1 2-2M15 4h4m-2-2v4",
      name: "Rage-Bait Survivor",
      description: "Clear Bamboo Mountains after Fallen Pepe's Pepina taunt.",
      icon: "assets/pepe-relic-rumble/fallen-idle.png",
    },
    {
      slug: "emerald-singularity",
      crest: "M12 2 5 12l7 10 7-10Zm-7 10 7 3 7-3M12 2v13M2 9v6m20-6v6",
      name: "Emerald Singularity",
      description: "Lock a simulated $30K+ ETC lore price in Unstable Launch.",
      icon: "assets/etc-unstable-launch/etc-rocket-sheet.png",
    },
    {
      slug: "origin-voyager",
      crest: "M8 15q-1-7 6-13 4 7 1 14Zm0-6-5 4-1 5 6-3m8-5 4 6-1 5-4-5m-5 2-2 3m5-2v3",
      name: "Origin Voyager",
      description: "Reach 100K km in ETC Rocket Simulator.",
      icon: "assets/etc-rocket-simulator/rocket-tiers.png",
    },
    {
      slug: "beyond-canon",
      name: "Beyond Canon",
      description: "Lock a simulated $1M+ lore price in Unstable Launch. A crash peak does not count.",
      icon: "assets/badges/beyond-canon.png",
    },
    {
      slug: "aura-farmer",
      crest: "M12 19Q3 23 5 16Q12 4 19 16Q21 23 12 19ZM4 8v2m5-6v3m6-3v3m5 1v2",
      name: "Aura Farmer",
      description: "Raise an ETC pet to 200 aura.",
      icon: "assets/etc-pets/meme-pets.png",
    },
    {
      slug: "bamboo-disciple",
      crest: "M9 21 13 3m-5 12 6 1M9 8l6 1M11 14q2-6 10-6-1 7-10 6Zm0-3Q3 11 3 4q7 1 8 7Z",
      name: "Bamboo Disciple",
      description: "Train an ETC pet to Strength Level 2.",
      icon: "assets/etc-pets/pepe-variants.png",
    },
  ];

  const legacyBadgeMap = {
    "OG Initiate": "lp-reviver",
    "Market Sage": "market-sage",
    "Shard Stacker": "shard-stacker",
    "Combo Runner": "combo-runner",
    "Boss Challenger": "boss-challenger",
    Gasbreaker: "gasbreaker",
    "Emerald Ace": "emerald-ace",
  };

  const badgeBySlug = Object.fromEntries(badgeCatalog.map((badge) => [badge.slug, badge]));

  const rankCatalog = [
    { name: "Retail Pilot", at: 0 },
    { name: "Shard Initiate", at: 800 },
    { name: "LP Reviver", at: 2800 },
    { name: "Arcade OG", at: 9000 },
    { name: "Ancient Operator", at: 22000 },
    { name: "Emerald Sovereign", at: 50000 },
  ];

  function slugify(value) {
    return String(value)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  function normalizeBadge(value) {
    return legacyBadgeMap[value] || slugify(value);
  }

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
      return {
        muted: Boolean(saved?.muted),
        reducedMotion: Boolean(saved?.reducedMotion),
        dock: {
          x: Number.isFinite(saved?.dock?.x) ? saved.dock.x : null,
          y: Number.isFinite(saved?.dock?.y) ? saved.dock.y : null,
          collapsed: Boolean(saved?.dock?.collapsed),
        },
      };
    } catch {
      return { muted: false, reducedMotion: false, dock: { x: null, y: null, collapsed: false } };
    }
  }

  function saveSettings(settings) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Settings still apply in this tab. */ }
  }

  function migrate(saved) {
    const source = saved && typeof saved === "object" ? saved : {};
    const migrated = {
      ...defaults,
      ...source,
      schemaVersion: SCHEMA_VERSION,
      wallet: {
        ...defaults.wallet,
        ...(source.wallet && typeof source.wallet === "object" ? source.wallet : {}),
      },
      best: Object.fromEntries(
        Object.entries(defaults.best).map(([game, fallback]) => [
          game,
          { ...fallback, ...(source.best?.[game] && typeof source.best[game] === "object" ? source.best[game] : {}) },
        ])
      ),
      badges: Array.isArray(source.badges) ? [...new Set(source.badges.map(normalizeBadge).filter(Boolean))] : [],
      analytics: source.analytics && typeof source.analytics === "object" ? source.analytics : {},
    };
    if (Number.isFinite(migrated.best.unstableLaunch.lockedPrice) && migrated.best.unstableLaunch.lockedPrice >= 1000000) uniquePush(migrated.badges, "beyond-canon");
    return migrated;
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      const migrated = migrate(saved);
      const recoveredCanon = migrated.badges.includes("beyond-canon") && !(Array.isArray(saved?.badges) && saved.badges.includes("beyond-canon"));
      if (saved?.schemaVersion !== SCHEMA_VERSION || recoveredCanon) {
        // A failed migration write must not replace a readable profile with defaults.
        try { save(migrated); } catch { /* Keep the readable profile; retry on a later load. */ }
      }
      return migrated;
    } catch {
      return migrate(null);
    }
  }

  function save(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...data, schemaVersion: SCHEMA_VERSION }));
  }

  function uniquePush(list, value) {
    const badge = normalizeBadge(value);
    if (badge && !list.includes(badge)) list.push(badge);
  }

  function analyticsFor(data, game) {
    data.analytics ||= {};
    data.analytics[game] ||= { starts: 0, completes: 0, retries: 0, totalSeconds: 0, lastStartedAt: null, lastCompletedAt: null };
    return data.analytics[game];
  }

  function beginSession(game, path = gamePaths[game]) {
    const data = load();
    const analytics = analyticsFor(data, game);
    const sessionKey = `${SESSION_PREFIX}${game}`;
    let active = null;
    try {
      active = JSON.parse(sessionStorage.getItem(sessionKey));
    } catch {
      active = null;
    }
    if (active?.startedAt) analytics.retries += 1;
    const startedAt = Date.now();
    analytics.starts += 1;
    analytics.lastStartedAt = startedAt;
    data.lastPlayed = { game, path: path || gamePaths[game], at: startedAt };
    try {
      sessionStorage.setItem(sessionKey, JSON.stringify({ startedAt }));
    } catch {
      // Analytics are best-effort and never block a game.
    }
    try { save(data); } catch { /* A blocked analytics write must not stop a game from starting. */ }
    runtime.session = { game, path: path || gamePaths[game], startedAt, status: "running" };
    if (document.body) document.body.dataset.arcadeSession = "running";
    window.dispatchEvent(new CustomEvent("emeraldarcade:sessionstart", { detail: { ...runtime.session } }));
    return data;
  }

  function completeSession(data, game) {
    const analytics = analyticsFor(data, game);
    const completedAt = Date.now();
    let active = null;
    try {
      active = JSON.parse(sessionStorage.getItem(`${SESSION_PREFIX}${game}`));
      sessionStorage.removeItem(`${SESSION_PREFIX}${game}`);
    } catch {
      active = null;
    }
    analytics.completes += 1;
    analytics.lastCompletedAt = completedAt;
    if (active?.startedAt) analytics.totalSeconds += Math.max(0, Math.round((completedAt - active.startedAt) / 1000));
    data.lastPlayed = { game, path: gamePaths[game], at: completedAt };
    runtime.session = { game, path: gamePaths[game], startedAt: active?.startedAt || null, completedAt, status: "completed" };
    if (document.body) document.body.dataset.arcadeSession = "completed";
    window.dispatchEvent(new CustomEvent("emeraldarcade:sessioncomplete", { detail: { ...runtime.session } }));
  }

  function continueTarget() {
    const data = load();
    return data.lastPlayed?.path
      ? data.lastPlayed
      : { game: "hands", path: gamePaths.hands, at: null };
  }

  function sessionShardReward(game, payload = {}) {
    if (!payload.played || game === "pets" || game === "satoshiSystem") return 0;
    const score = Math.max(0, Number(payload.score || 0));
    const rewards = {
      hands: 8 + Math.min(24, Math.floor(Number(payload.ogPoints || 0) * 4)),
      rush: 10 + Math.min(30, Math.floor(score / 3000)),
      galaxy: 10 + Math.min(24, Math.floor(Number(payload.wave || 1) * 4)),
      rumble: 14 + Math.min(30, Math.floor(Number(payload.wins || 0) * 8)) + (payload.tournamentWon ? 50 : 0),
      pepeRun: 8 + Math.min(28, Math.floor(Number(payload.shards || 0))),
      spaceUnchained: 10 + Math.min(30, Math.floor(Number(payload.wave || 1) * 4 + Number(payload.shards || 0) / 5)),
      towerDefense: 10 + Math.min(30, Math.floor(Number(payload.wave || 1) * 4)),
      pepeWars: 10 + Math.min(28, Math.floor(Number(payload.wins || 0) * 14)),
      paradox: 14 + Math.min(46, Math.floor(Number(payload.shards || 0) * 2 + Number(payload.relics || 0) * 8 + Number(payload.frogs || 0) * 12)),
      unstableLaunch: 8 + Math.min(32, Math.floor(Math.log10(Math.max(10, Number(payload.peakPrice || 10))) * 5)),
      rocketSimulator: 10 + Math.min(40, Math.floor(Math.sqrt(Math.max(0, Number(payload.distance || 0))) / 18)),
    };
    return Math.max(0, Math.round(rewards[game] || 8));
  }

  function awardArcadeShards(amount) {
    const reward = Math.max(0, Math.floor(Number(amount || 0)));
    if (!reward) return load().wallet.arcadeShards;
    const data = load();
    data.wallet.arcadeShards += reward;
    data.wallet.lifetimeShards += reward;
    save(data);
    window.dispatchEvent(new CustomEvent("emeraldarcade:wallet", { detail: { ...data.wallet } }));
    return data.wallet.arcadeShards;
  }

  function petPurchaseLedger() {
    const ledger = load().wallet.petPurchases || {};
    const ids = value => [...new Set((Array.isArray(value) ? value : []).filter(id => typeof id === "string"))];
    const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
    return { shoots: count(ledger.shoots), sticks: count(ledger.sticks), unlocked: ids(ledger.unlocked), habitats: ids(ledger.habitats), decorations: ids(ledger.decorations) };
  }

  function purchasePetGrant(cost, grant) {
    if (!Number.isSafeInteger(cost) || cost <= 0 || !grant) return false;
    if (![grant.shoots ?? 0, grant.sticks ?? 0].every(value => Number.isSafeInteger(value) && value >= 0)) return false;
    if (!grant.shoots && !grant.sticks && typeof grant.pet !== "string" && typeof grant.habitat !== "string" && typeof grant.decoration !== "string") return false;
    const data = load();
    const ledger = petPurchaseLedger();
    // Unique cosmetic ownership cannot be charged twice, including recovery after a failed pet write.
    if ((grant.habitat && ledger.habitats.includes(grant.habitat)) || (grant.decoration && ledger.decorations.includes(grant.decoration))) return true;
    if (data.wallet.arcadeShards < cost) return false;
    ledger.shoots += grant.shoots || 0;
    ledger.sticks += grant.sticks || 0;
    if (grant.pet && !ledger.unlocked.includes(grant.pet)) ledger.unlocked.push(grant.pet);
    if (grant.habitat && !ledger.habitats.includes(grant.habitat)) ledger.habitats.push(grant.habitat);
    if (grant.decoration && !ledger.decorations.includes(grant.decoration)) ledger.decorations.push(grant.decoration);
    data.wallet.arcadeShards -= cost;
    data.wallet.petPurchases = ledger;
    // The charge and its recoverable grant share one localStorage write.
    try { save(data); } catch { return false; }
    window.dispatchEvent(new CustomEvent("emeraldarcade:wallet", { detail: { ...data.wallet } }));
    return true;
  }

  function spendArcadeShards(amount) {
    const cost = Math.max(0, Math.floor(Number(amount || 0)));
    const data = load();
    if (!cost || data.wallet.arcadeShards < cost) return false;
    data.wallet.arcadeShards -= cost;
    save(data);
    window.dispatchEvent(new CustomEvent("emeraldarcade:wallet", { detail: { ...data.wallet } }));
    return true;
  }

  function record(game, payload) {
    const data = load();
    const previousBadges = [...data.badges];
    const previousRank = rankForXp(data.xp);
    const arcadeShardReward = sessionShardReward(game, payload);
    data.gamesPlayed += payload?.played ? 1 : 0;
    if (payload?.played && game !== "satoshiSystem") uniquePush(data.badges, "emerald-pilot");

    if (game === "hands") {
      const current = data.best.hands;
      if ((payload.ogPoints || 0) >= current.ogPoints || (payload.empireValue || 0) > current.empireValue) {
        data.best.hands = { ...current, ...payload };
      }
      data.xp = Math.max(data.xp, Math.floor((payload.empireValue || 0) / 1000) + (payload.ogPoints || 0) * 250);
      if ((payload.ogPoints || 0) >= 1) uniquePush(data.badges, "lp-reviver");
      if ((payload.ogPoints || 0) >= 7) uniquePush(data.badges, "market-sage");
    }

    // Guest results support navigation and records only, with no arcade currency or XP.
    if (game === "satoshiSystem") {
      const current = data.best.satoshiSystem;
      if ((payload.connectedPlanets || 0) > current.connectedPlanets || (payload.score || 0) > current.score) {
        data.best.satoshiSystem = { ...current, ...payload };
      }
    }

    if (game === "rush") {
      if ((payload.score || 0) > data.best.rush.score) data.best.rush = { ...data.best.rush, ...payload };
      data.xp += Math.floor((payload.score || 0) / 120);
      if ((payload.score || 0) >= 9000) uniquePush(data.badges, "shard-stacker");
      if ((payload.combo || 0) >= 6) uniquePush(data.badges, "combo-runner");
    }

    if (game === "galaxy") {
      if ((payload.score || 0) > data.best.galaxy.score) data.best.galaxy = { ...data.best.galaxy, ...payload };
      data.xp += Math.floor((payload.score || 0) / 100);
      if ((payload.wave || 0) >= 3) uniquePush(data.badges, "boss-challenger");
      if ((payload.rank || "") === "Gasbreaker") uniquePush(data.badges, "gasbreaker");
      if ((payload.rank || "") === "Emerald Ace") uniquePush(data.badges, "emerald-ace");
    }

    if (game === "rumble") {
      if ((payload.wins || 0) >= data.best.rumble.wins) data.best.rumble = { ...data.best.rumble, ...payload };
      data.xp += (payload.wins || 0) * 180 + Math.max(0, 4 - (payload.rounds || 4)) * 120;
      if (payload.tournamentWon) uniquePush(data.badges, "vault-champion");
    }

    if (game === "pepeRun") {
      if ((payload.score || 0) > data.best.pepeRun.score) data.best.pepeRun = { ...data.best.pepeRun, ...payload };
      data.xp += Math.floor((payload.score || 0) / 90) + (payload.shards || 0) * 4;
      if ((payload.score || 0) >= 4500) uniquePush(data.badges, "chart-surfer");
    }

    if (game === "spaceUnchained") {
      if ((payload.score || 0) > data.best.spaceUnchained.score) data.best.spaceUnchained = { ...data.best.spaceUnchained, ...payload };
      data.xp += Math.floor((payload.score || 0) / 90) + (payload.wave || 1) * 80 + (payload.shards || 0) * 3;
      if ((payload.wave || 0) >= 3) uniquePush(data.badges, "space-unchained");
    }

    if (game === "towerDefense") {
      if ((payload.score || 0) > data.best.towerDefense.score) data.best.towerDefense = { ...data.best.towerDefense, ...payload };
      data.xp += Math.floor((payload.score || 0) / 90) + (payload.wave || 1) * 95 + (payload.shards || 0) * 2;
      if ((payload.wave || 0) >= 5) uniquePush(data.badges, "vault-defender");
    }

    if (game === "pepeWars") {
      if ((payload.score || 0) > data.best.pepeWars.score) data.best.pepeWars = { ...data.best.pepeWars, ...payload };
      data.xp += Math.floor((payload.score || 0) / 95) + (payload.wins || 0) * 500;
      if ((payload.wins || 0) >= 1) uniquePush(data.badges, "pepe-warlord");
    }

    if (game === "paradox") {
      if ((payload.score || 0) >= data.best.paradox.score) data.best.paradox = { ...data.best.paradox, ...payload };
      data.xp += (payload.shards || 0) * 20 + (payload.relics || 0) * 200 + (payload.frogs || 0) * 350 + (payload.stage || 0) * 500;
      if ((payload.stage || 0) >= 1) uniquePush(data.badges, "rage-bait-survivor");
    }

    if (game === "unstableLaunch") {
      const current = data.best.unstableLaunch;
      data.best.unstableLaunch = {
        ...current,
        lockedPrice: Math.max(current.lockedPrice || 0, payload.lockedPrice || 0),
        score: Math.max(current.score || 0, payload.score || 0),
        peakPrice: Math.max(current.peakPrice || 0, payload.peakPrice || 0),
        rank: (payload.lockedPrice || 0) > (current.lockedPrice || 0) ? (payload.rank || current.rank) : current.rank,
      };
      data.xp += Math.floor((payload.score || 0) / 55) + Math.floor(Math.log10(Math.max(1, payload.peakPrice || 1)) * 90);
      if ((payload.lockedPrice || 0) >= 30000) uniquePush(data.badges, "emerald-singularity");
      if (Number.isFinite(payload.lockedPrice) && payload.lockedPrice >= 1000000) uniquePush(data.badges, "beyond-canon");
    }

    if (game === "rocketSimulator") {
      if ((payload.distance || 0) > data.best.rocketSimulator.distance) {
        data.best.rocketSimulator = { ...data.best.rocketSimulator, ...payload };
      }
      data.xp += Math.floor(Math.sqrt(Math.max(0, payload.distance || 0)) * 2) + Math.floor((payload.shards || 0) / 3);
      if ((payload.distance || 0) >= 100000) uniquePush(data.badges, "origin-voyager");
    }

    if (game === "pets") {
      if ((payload.aura || 0) >= data.best.pets.aura) data.best.pets = { ...data.best.pets, ...payload };
      data.xp += Math.floor((payload.aura || 0) / 8) + Math.max(0, (payload.trained || 1) - 1) * 3;
      if ((payload.aura || 0) >= 200) uniquePush(data.badges, "aura-farmer");
      if ((payload.trained || 1) >= 2) uniquePush(data.badges, "bamboo-disciple");
    }

    if (arcadeShardReward) {
      data.wallet.arcadeShards += arcadeShardReward;
      data.wallet.lifetimeShards += arcadeShardReward;
    }
    if (payload?.played) completeSession(data, game);

    save(data);
    return {
      ...data,
      unlockedBadges: data.badges.filter((badge) => !previousBadges.includes(badge)),
      rankChanged: previousRank !== rankForXp(data.xp),
      arcadeShardReward,
    };
  }

  function rankForXp(xp) {
    return rankCatalog.reduce((best, rank) => (xp >= rank.at ? rank : best), rankCatalog[0]).name;
  }

  function nextRankForXp(xp) {
    const next = rankCatalog.find((rank) => rank.at > xp);
    if (!next) return { label: "Max arcade rank", remaining: 0 };
    return { label: `Next: ${next.name}`, remaining: next.at - xp };
  }

  function todayChallenge() {
    const day = Math.floor(Date.now() / 86400000);
    const options = [
      { game: "Emerald Hands", task: "Reach a new prestige or push empire value higher." },
      { game: "Satoshi System", task: "Pass the first contraction while keeping three operating cycles in reserve." },
      { game: "Shard Rush", task: "Score 9K+ without dropping your combo below x2." },
      { game: "Galactic Heroes", task: "Reach Wave 3 or trigger a weapon upgrade." },
      { game: "Pepe Relic Rumble", task: "Win a best-of-five vault fight." },
      { game: "PepeCoin Emerald Run", task: "Collect 15 emeralds in one market run." },
      { game: "Pepe: Space Unchained", task: "Reach Wave 3 and collect 20 shards." },
      { game: "Pepe Tower Defense", task: "Survive Wave 5 with at least 8 vault integrity." },
      { game: "Pepe Wars", task: "Win a shard siege with your relic base alive." },
      { game: "Pepe's Paradox", task: "Clear Bamboo Mountains and find its hidden frog." },
      { game: "ETC: Unstable Launch", task: "Lock above $1K before the reactor fractures." },
      { game: "ETC Rocket Simulator", task: "Set a new distance record and purchase one rocket upgrade." },
      { game: "ETC Pets", task: "Feed, play with, and train your active companion." },
    ];
    return options[day % options.length];
  }

  const controlsByPage = {
    "satoshi-system.html": ["Click the Genesis Star or press Space to route fictional sats and advance one simulated tick.", "Build worlds, preserve reserves, and open supported expansion. Your save is separate from the ETC arcade economy.", "Press P to pause, M to mute, or R to reload your save. Use Reset Simulation on the game page to start over."],
    "emerald-hands.html": ["Tap or click shards to earn ETC.", "Use the shop buttons to buy infrastructure and upgrades.", "Press P to pause, M to mute, or R to restart."],
    "shard-rush.html": ["Move with mouse, touch, arrow keys, or WASD.", "Collect green rewards and avoid hazards.", "Press P to pause, M to mute, or R to restart."],
    "emerald-galactic-heroes.html": ["Move with mouse, touch, arrow keys, or WASD.", "Weapons auto-fire; collect upgrades and shield cells.", "Press P to pause, M to mute, or R to restart."],
    "pepe-relic-rumble.html": ["P1: WASD move, S charge, F punch, G kick, H shield or special.", "P2: arrows move, Down charge, J punch, K kick, L shield or special.", "Press P to pause, M to mute, or R to restart."],
    "pepes-paradox.html": ["Use the touch controls to move, jump, dash, or shift realms.", "A/D or arrows move. Space jumps. Shift dashes. Q shifts realms.", "Choose Continue or press Enter to advance dialogue."],
    "pepecoin-run.html": ["Tap, click, Space, W, or Up Arrow to jump.", "Collect emeralds and dodge purple spikes.", "Press P to pause, M to mute, or R to restart."],
    "pepe-space-unchained.html": ["WASD or arrows fly. Space fires a burst shot.", "Auto-fire is enabled; collect shards and survive.", "Press P to pause, M to mute, or R to restart."],
    "pepe-tower-defense.html": ["Press 1, 2, or 3 to select a tower.", "Click or drag onto a glowing pad; click a built tower to upgrade.", "Press P to pause, M to mute, or R to restart."],
    "pepe-wars.html": ["Use the on-screen stance and upgrade controls.", "Miners gather automatically while your army holds the line.", "Press P to pause, M to mute, or R to restart."],
    "etc-unstable-launch.html": ["Tap the launch button or press Space to ignite.", "Tap again before the reactor breaks to lock the lore price.", "Press P to pause, M to mute, or R to restart."],
    "etc-rocket-simulator.html": ["Choose your upgrades, then select Begin Expedition. The rocket flies automatically.", "Bank salvage after every flight and upgrade the rocket.", "Press P to pause, M to mute, or R to restart."],
    "etc-pets.html": ["Choose a pet, then feed, play, and train it.", "Your active companion follows you through the arcade.", "Press P to pause, M to mute, or R to restart."],
  };

  function syncAudioState() {
    const shouldSuspend = runtime.muted || runtime.paused;
    for (const context of runtime.audioContexts) {
      if (shouldSuspend && context.state === "running") context.suspend().catch(() => {});
      if (!shouldSuspend && context.state === "suspended") context.resume().catch(() => {});
    }
    document.querySelectorAll("audio, video").forEach((media) => {
      if (!runtime.mediaVolumes.has(media)) runtime.mediaVolumes.set(media, media.volume);
      media.muted = shouldSuspend;
      if (!shouldSuspend) media.volume = runtime.mediaVolumes.get(media) ?? 1;
    });
  }

  function setPaused(paused) {
    const next = Boolean(paused) && isGamePage;
    if (next === runtime.paused) return runtime.paused;
    if (next) {
      runtime.pauseStartedAt = performance.now();
    } else {
      runtime.pausedDuration += performance.now() - runtime.pauseStartedAt;
    }
    runtime.paused = next;
    if (next) releaseGameplayInput();
    document.body?.classList.toggle("arcade-runtime-paused", next);
    const pauseButton = document.querySelector("[data-arcade-command='pause']");
    if (pauseButton) {
      pauseButton.textContent = next ? "Resume" : "Pause";
      pauseButton.setAttribute("aria-pressed", String(next));
    }
    const overlay = document.querySelector(".arcade-runtime-pause");
    if (overlay) overlay.hidden = !next;
    if (!next && document.activeElement?.closest?.(".arcade-runtime-dock, .arcade-runtime-pause")) {
      gameplayCanvas()?.focus({ preventScroll: true });
    }
    syncAudioState();
    window.dispatchEvent(new CustomEvent("emeraldarcade:pause", { detail: { paused: next } }));
    return next;
  }

  function gameplayCanvas() {
    // Cosmetic layers and previews can precede the actual game, or be the only canvases.
    return [...document.querySelectorAll("canvas")].find(node =>
      node.getAttribute("aria-hidden") !== "true" && !node.closest("dialog"));
  }

  function releaseGameplayInput() {
    const heldKeys = [...runtime.pressedKeys.values()];
    runtime.pressedKeys.clear();
    // Older games keep their own key sets; release through their existing listeners.
    for (const held of heldKeys) {
      const target = held.target?.isConnected ? held.target : window;
      target.dispatchEvent(new KeyboardEvent("keyup", { key: held.key, code: held.code, location: held.location, bubbles: true }));
    }
    const heldPointers = [...runtime.pressedPointers.values()];
    runtime.pressedPointers.clear();
    for (const held of heldPointers) {
      if (held.target.hasPointerCapture?.(held.pointerId)) held.target.releasePointerCapture(held.pointerId);
      held.target.dispatchEvent(new PointerEvent("pointerup", { pointerId: held.pointerId, pointerType: held.pointerType, bubbles: true }));
    }
  }

  function setMuted(muted) {
    runtime.muted = Boolean(muted);
    const settings = loadSettings();
    saveSettings({ ...settings, muted: runtime.muted });
    const muteButton = document.querySelector("[data-arcade-command='mute']");
    if (muteButton) {
      muteButton.textContent = runtime.muted ? "Sound off" : "Sound on";
      muteButton.setAttribute("aria-pressed", String(runtime.muted));
    }
    syncAudioState();
    window.dispatchEvent(new CustomEvent("emeraldarcade:mute", { detail: { muted: runtime.muted } }));
    return runtime.muted;
  }

  function resetLocalProgress() {
    if (isSatoshiPage) return;
    window.dispatchEvent(new CustomEvent('emeraldarcade:reset'));
    for (const key of LOCAL_SAVE_KEYS) localStorage.removeItem(key);
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key?.startsWith("pepecoin-prices-")) localStorage.removeItem(key);
    }
    for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = sessionStorage.key(index);
      if (key?.startsWith(SESSION_PREFIX) || key === "emerald-passport-departure") sessionStorage.removeItem(key);
    }
    location.reload();
  }

  function ensureRuntimeStyles() {
    if (document.querySelector("#emerald-arcade-runtime-styles")) return;
    const style = document.createElement("style");
    style.id = "emerald-arcade-runtime-styles";
    style.textContent = `
      .arcade-runtime-dock {
        position: fixed;
        left: max(12px, env(safe-area-inset-left));
        bottom: max(12px, env(safe-area-inset-bottom));
        z-index: 2147483002;
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
        max-width: min(92vw, 580px);
        padding: 6px;
        border: 1px solid rgba(116, 255, 197, .38);
        border-radius: 12px;
        background: rgba(0, 12, 8, .9);
        box-shadow: 0 14px 44px rgba(0, 0, 0, .58);
        backdrop-filter: blur(14px);
        font-family: Inter, system-ui, sans-serif;
        touch-action: none;
      }
      .arcade-runtime-dock.is-inline {
        position: static;
        width: auto;
        padding: 0;
        border: 0;
        background: none;
        box-shadow: none;
        backdrop-filter: none;
        touch-action: auto;
      }
      .arcade-runtime-dock.is-inline button { flex: none; }
      .arcade-runtime-dock.is-dragging { cursor: grabbing; user-select: none; }
      .arcade-runtime-dock.is-collapsed { gap: 0; padding: 4px; }
      .arcade-runtime-dock.is-collapsed > :not([data-arcade-command="collapse"]) { display: none; }
      .arcade-runtime-dock button {
        min-width: 64px;
        min-height: 44px;
        padding: 8px 11px;
        border: 1px solid rgba(116, 255, 197, .3);
        border-radius: 8px;
        color: #effff7;
        background: rgba(16, 53, 37, .72);
        cursor: pointer;
        font: 800 12px/1 Inter, system-ui, sans-serif;
      }
      .arcade-runtime-dock button:hover,
      .arcade-runtime-dock button:focus-visible { border-color: #74ffc5; outline: 2px solid rgba(116,255,197,.24); outline-offset: 2px; }
      .arcade-runtime-dock .arcade-runtime-grip { min-width: 54px; cursor: grab; color:#9affd6; touch-action:none; }
      .arcade-runtime-dock.is-dragging .arcade-runtime-grip { cursor: grabbing; }
      .arcade-runtime-dock [data-arcade-command="collapse"] { min-width: 54px; }
      .arcade-runtime-pause {
        position: fixed;
        inset: 0;
        z-index: 2147483000;
        display: grid;
        place-items: center;
        color: #effff7;
        background: radial-gradient(circle, rgba(20, 86, 56, .35), rgba(0, 5, 3, .84));
        backdrop-filter: blur(5px);
        pointer-events: auto;
        font-family: Inter, system-ui, sans-serif;
      }
      .arcade-runtime-pause[hidden] { display: none; }
      .arcade-runtime-pause div { padding: 22px 28px; border: 1px solid rgba(116,255,197,.52); border-radius: 14px; text-align: center; background: rgba(0,12,8,.88); box-shadow: 0 24px 80px rgba(0,0,0,.65); }
      .arcade-runtime-pause strong { display:block; color:#74ffc5; font-size:clamp(1.5rem,5vw,3rem); letter-spacing:.08em; text-transform:uppercase; }
      .arcade-runtime-pause span { display:block; margin-top:6px; color:#b8d6c9; }
      .arcade-runtime-resume { margin-top:18px; min-height:48px; padding:10px 28px; border:1px solid #74ffc5; border-radius:8px; color:#001c10; background:#74ffc5; font:800 1rem Inter,system-ui,sans-serif; cursor:pointer; }
      .arcade-runtime-resume:focus-visible { outline:3px solid #fff; outline-offset:4px; }
      .arcade-runtime-modal {
        position: fixed;
        inset: 0;
        z-index: 2147483004;
        display: grid;
        place-items: center;
        padding: max(18px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(18px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left));
        color: #effff7;
        background: rgba(0, 5, 3, .82);
        backdrop-filter: blur(8px);
        font-family: Inter, system-ui, sans-serif;
      }
      .arcade-runtime-modal[hidden] { display:none; }
      .arcade-runtime-panel { width:min(520px,100%); max-height:min(720px,90vh); overflow:auto; padding:18px; border:1px solid rgba(116,255,197,.5); border-radius:16px; background:linear-gradient(145deg,rgba(4,25,16,.98),rgba(0,8,5,.98)); box-shadow:0 30px 100px rgba(0,0,0,.78); }
      .arcade-runtime-panel header { display:flex; align-items:center; justify-content:space-between; gap:12px; }
      .arcade-runtime-panel h2 { margin:0; font-size:1.35rem; }
      .arcade-runtime-panel h3 { margin:20px 0 8px; color:#74ffc5; font-size:.8rem; letter-spacing:.12em; text-transform:uppercase; }
      .arcade-runtime-panel ul { margin:10px 0 0; padding-left:20px; color:#cfe9dc; line-height:1.55; }
      .arcade-runtime-panel button { min-height:44px; border:1px solid rgba(116,255,197,.32); border-radius:8px; color:#effff7; background:rgba(16,53,37,.72); cursor:pointer; font-weight:800; }
      .arcade-runtime-close { min-width:44px; font-size:1.2rem; }
      .arcade-runtime-settings { display:grid; grid-template-columns:1fr 1fr; gap:8px; margin-top:10px; }
      .arcade-runtime-reset { border-color:rgba(255,112,112,.52)!important; background:rgba(85,20,24,.65)!important; }
      .arcade-runtime-confirm { margin-top:10px; padding:12px; border:1px solid rgba(255,112,112,.42); border-radius:10px; background:rgba(58,12,15,.55); }
      .arcade-runtime-confirm p { margin:0 0 10px; color:#ffd5d5; line-height:1.4; }
      .arcade-runtime-confirm div { display:flex; gap:8px; }
      .arcade-runtime-confirm button { flex:1; }
      body.arcade-runtime-paused .arcade-pet-companion { animation-play-state:paused!important; }
      @media (max-width: 680px) {
        .arcade-runtime-dock { right:max(10px,env(safe-area-inset-right)); left:max(10px,env(safe-area-inset-left)); justify-content:center; }
        .arcade-runtime-dock button { flex:1 1 70px; }
        .arcade-runtime-dock.is-collapsed { right:auto; width:max-content; }
        .arcade-runtime-dock.is-collapsed button { flex:0 0 auto; }
        .arcade-runtime-settings { grid-template-columns:1fr; }
        .arcade-pet-dock-toggle { top:auto!important; bottom:max(82px,calc(env(safe-area-inset-bottom) + 72px))!important; }
        .arcade-pet-picker { bottom:134px!important; max-height:56vh; overflow:auto; }
      }
    `;
    document.head.append(style);
  }

  function mountRuntimeControls() {
    if (document.querySelector(".arcade-runtime-dock")) return;
    ensureRuntimeStyles();
    document.body.classList.toggle("arcade-runtime-game", isGamePage);
    const menuSlot = document.querySelector(".hub-menu, [data-arcade-inline-menu]");
    const dock = document.createElement(menuSlot ? "div" : "nav");
    dock.className = menuSlot ? "arcade-runtime-dock is-inline" : "arcade-runtime-dock";
    dock.setAttribute("aria-label", "Arcade commands");
    dock.innerHTML = menuSlot ? '<button type="button" data-arcade-command="controls" aria-haspopup="dialog">Menu</button>' : `
      <button type="button" class="arcade-runtime-grip" data-arcade-drag-handle aria-label="Drag arcade menu">Move</button>
      ${isGamePage ? `<button type="button" data-arcade-command="pause" aria-pressed="false">Pause</button>` : ""}
      <button type="button" data-arcade-command="mute" aria-pressed="${runtime.muted}">${runtime.muted ? "Sound off" : "Sound on"}</button>
      ${isGamePage ? `<button type="button" data-arcade-command="restart">${isSatoshiPage ? "Reload" : "Restart"}</button>` : ""}
      <button type="button" data-arcade-command="controls">${isGamePage ? "Controls" : "Settings"}</button>
      <button type="button" data-arcade-command="collapse" aria-expanded="true">Hide</button>
    `;
    const dockToggle = dock.querySelector("[data-arcade-command='collapse']");
    const dockHandle = dock.querySelector("[data-arcade-drag-handle]");
    const savedDock = loadSettings().dock;
    const dockState = {
      x: savedDock?.x ?? null,
      y: savedDock?.y ?? null,
      // Tower Defense needs the bottom action row clear on phones; Menu keeps every shared command available.
      collapsed: Boolean(savedDock?.collapsed) || (document.body?.dataset?.game === "tower" && window.innerWidth <= 1000),
    };

    function constrainDock(x, y) {
      const rect = dock.getBoundingClientRect();
      return {
        x: Math.max(8, Math.min(x, window.innerWidth - rect.width - 8)),
        y: Math.max(8, Math.min(y, window.innerHeight - rect.height - 8)),
      };
    }

    function applyDockState() {
      if (menuSlot) return;
      dock.classList.toggle("is-collapsed", dockState.collapsed);
      dockToggle.textContent = dockState.collapsed ? "Menu" : "Hide";
      dockToggle.setAttribute("aria-expanded", String(!dockState.collapsed));
      dockToggle.setAttribute("aria-label", dockState.collapsed ? "Show arcade menu" : "Hide arcade menu");
      if (!Number.isFinite(dockState.x) || !Number.isFinite(dockState.y)) return;
      const position = constrainDock(dockState.x, dockState.y);
      dockState.x = position.x;
      dockState.y = position.y;
      dock.style.left = `${position.x}px`;
      dock.style.top = `${position.y}px`;
      dock.style.right = "auto";
      dock.style.bottom = "auto";
    }

    function saveDockState() {
      const settings = loadSettings();
      saveSettings({ ...settings, dock: { ...dockState } });
    }

    const pauseOverlay = document.createElement("aside");
    pauseOverlay.className = "arcade-runtime-pause";
    pauseOverlay.hidden = true;
    pauseOverlay.setAttribute("aria-live", "polite");
    pauseOverlay.innerHTML = `<div><strong>Paused</strong><span>Take your time. Your game will wait.</span><button type="button" class="arcade-runtime-resume">Resume game</button><span>or press P</span></div>`;
    pauseOverlay.querySelector(".arcade-runtime-resume").addEventListener("click", () => setPaused(false));

    const modal = document.createElement("section");
    modal.className = "arcade-runtime-modal";
    modal.hidden = true;
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Arcade controls and settings");
    const controls = controlsByPage[currentPage] || ["Use the on-screen controls to play.", "Your progress stays on this device."];
    modal.innerHTML = `
      <article class="arcade-runtime-panel">
        <header><h2>${isGamePage ? "Controls & settings" : "Arcade settings"}</h2><button type="button" class="arcade-runtime-close" aria-label="Close">×</button></header>
        ${isGamePage ? `<h3>How to play</h3><ul>${controls.map((item) => `<li>${item}</li>`).join("")}</ul>` : ""}
        <h3>Local settings</h3>
        <div class="arcade-runtime-settings">
          <button type="button" data-arcade-setting="sound">${runtime.muted ? "Turn sound on" : "Turn sound off"}</button>
          ${isSatoshiPage ? "" : '<button type="button" class="arcade-runtime-reset" data-arcade-setting="reset">Reset local data</button>'}
        </div>
        ${isSatoshiPage ? '<p>Satoshi System has a separate save. Use Reset Simulation on its game page to clear only this simulation.</p>' : ""}
        <div class="arcade-runtime-confirm" hidden>
          <p>This clears the shared arcade profile, pets and styles, seasonal rewards, boss trophies, linked challenge records and upgrades for games tied to this reset. Games with separate saves keep their own progress. This cannot be undone.</p>
          <div><button type="button" data-arcade-setting="cancel-reset">Keep my data</button><button type="button" class="arcade-runtime-reset" data-arcade-setting="confirm-reset">Clear arcade data</button></div>
        </div>
      </article>
    `;

    const resetConfirm = modal.querySelector(".arcade-runtime-confirm");
    const resetTrigger = modal.querySelector('[data-arcade-setting="reset"]');
    const keepData = modal.querySelector('[data-arcade-setting="cancel-reset"]');
    function cancelReset() {
      resetConfirm.hidden = true;
      resetTrigger?.focus({ preventScroll: true });
    }
    let pausedBeforeModal = false;
    let focusBeforeModal = null;
    function closeModal() {
      modal.hidden = true;
      resetConfirm.hidden = true;
      if (isGamePage && !pausedBeforeModal) setPaused(false);
      const resumeTarget = isGamePage && !runtime.paused ? gameplayCanvas() : null;
      resumeTarget?.focus({ preventScroll: true });
      if (!resumeTarget || document.activeElement !== resumeTarget) focusBeforeModal?.focus({ preventScroll: true });
    }
    function openModal() {
      if (!modal.hidden) return;
      focusBeforeModal = document.activeElement;
      pausedBeforeModal = runtime.paused;
      if (isGamePage) setPaused(true);
      modal.hidden = false;
      modal.querySelector(".arcade-runtime-close").focus();
    }

    dock.addEventListener("click", (event) => {
      const command = event.target.closest("[data-arcade-command]")?.dataset.arcadeCommand;
      if (command === "pause") setPaused(!runtime.paused);
      if (command === "mute") setMuted(!runtime.muted);
      if (command === "restart") location.reload();
      if (command === "controls") openModal();
      if (command === "collapse") {
        dockState.collapsed = !dockState.collapsed;
        applyDockState();
        saveDockState();
      }
    });
    dockHandle?.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      event.preventDefault();
      const startRect = dock.getBoundingClientRect();
      const startX = event.clientX;
      const startY = event.clientY;
      dock.classList.add("is-dragging");
      dock.style.left = `${startRect.left}px`;
      dock.style.top = `${startRect.top}px`;
      dock.style.right = "auto";
      dock.style.bottom = "auto";

      function moveDock(moveEvent) {
        const position = constrainDock(startRect.left + moveEvent.clientX - startX, startRect.top + moveEvent.clientY - startY);
        dockState.x = position.x;
        dockState.y = position.y;
        dock.style.left = `${position.x}px`;
        dock.style.top = `${position.y}px`;
      }

      function finishDockMove() {
        dock.classList.remove("is-dragging");
        window.removeEventListener("pointermove", moveDock);
        window.removeEventListener("pointerup", finishDockMove);
        window.removeEventListener("pointercancel", finishDockMove);
        saveDockState();
      }

      window.addEventListener("pointermove", moveDock);
      window.addEventListener("pointerup", finishDockMove);
      window.addEventListener("pointercancel", finishDockMove);
    });
    modal.addEventListener("click", (event) => {
      if (event.target === modal || event.target.closest(".arcade-runtime-close")) closeModal();
      const setting = event.target.closest("[data-arcade-setting]")?.dataset.arcadeSetting;
      if (setting === "sound") {
        setMuted(!runtime.muted);
        event.target.textContent = runtime.muted ? "Turn sound on" : "Turn sound off";
      }
      if (setting === "reset") {
        resetConfirm.hidden = false;
        keepData.focus({ preventScroll: true });
      }
      if (setting === "cancel-reset") cancelReset();
      if (setting === "confirm-reset") resetLocalProgress();
    });
    window.addEventListener("keydown", (event) => {
      if (!modal.hidden) {
        event.stopImmediatePropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          if (resetConfirm.hidden) closeModal();
          else cancelReset();
        } else if (event.key === "Tab") {
          event.preventDefault();
          const buttons = [...modal.querySelectorAll("button")].filter((button) => !button.disabled && !button.closest("[hidden]"));
          const current = buttons.indexOf(document.activeElement);
          const next = event.shiftKey ? (current <= 0 ? buttons.length - 1 : current - 1) : (current + 1) % buttons.length;
          buttons[next]?.focus();
        } else if (!modal.contains(event.target)) {
          event.preventDefault();
        }
        return;
      }
      // Native game dialogs own their keyboard controls and focus trap, including
      // after blur has paused the underlying game. Never reload behind a save dialog.
      if (document.querySelector('dialog[open]')) return;
      const editingText = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName || "") || event.target?.isContentEditable;
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || editingText) {
        if (runtime.paused) event.stopImmediatePropagation();
        return;
      }
      const key = event.key.toLowerCase();
      if (key === "m" || (isGamePage && (key === "p" || key === "r"))) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (event.repeat) return;
        if (key === "p") setPaused(!runtime.paused);
        if (key === "m") setMuted(!runtime.muted);
        if (key === "r") location.reload();
        return;
      }
      const isRuntimeControl = event.target?.closest?.(".arcade-runtime-dock, .arcade-runtime-pause");
      if (runtime.paused || isRuntimeControl) {
        event.stopImmediatePropagation();
        if (event.key !== "Tab" && !isRuntimeControl) event.preventDefault();
        return;
      }
      if (isGamePage) runtime.pressedKeys.set(event.code || event.key, { key: event.key, code: event.code, location: event.location, target: event.target });
    }, true);
    window.addEventListener("keyup", (event) => runtime.pressedKeys.delete(event.code || event.key), true);
    window.addEventListener("pointerdown", (event) => {
      if (!isGamePage || runtime.paused || event.target?.closest?.(".arcade-runtime-dock, .arcade-runtime-modal")) return;
      runtime.pressedPointers.set(event.pointerId, { pointerId: event.pointerId, pointerType: event.pointerType, target: event.target });
    }, true);
    for (const type of ["pointerup", "pointercancel"]) {
      window.addEventListener(type, (event) => runtime.pressedPointers.delete(event.pointerId), true);
    }
    function pauseForFocusLoss() {
      if (!isGamePage) return;
      pausedBeforeModal = true;
      setPaused(true);
    }
    window.addEventListener("blur", pauseForFocusLoss);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) pauseForFocusLoss();
    });
    document.body.append(pauseOverlay, modal);
    (menuSlot || document.body).append(dock);
    requestAnimationFrame(applyDockState);
    window.addEventListener("resize", () => {
      if (menuSlot || !Number.isFinite(dockState.x) || !Number.isFinite(dockState.y)) return;
      applyDockState();
      saveDockState();
    });
    syncAudioState();
  }

  function diagnosticsSnapshot(fps = 0) {
    const arcade = load();
    const petData = window.ArcadePet?.load?.();
    const petStats = petData?.stats?.[petData.selected];
    return {
      page: currentPage,
      fps: Math.round(fps),
      paused: runtime.paused,
      muted: runtime.muted,
      session: runtime.session?.status || "idle",
      arcadeShards: arcade.wallet.arcadeShards,
      pet: petData?.selected || "none",
      petStrength: petStats?.strength || 0,
    };
  }

  function mountDiagnostics() {
    if (!new URLSearchParams(location.search).has("debug") || document.querySelector(".arcade-diagnostics")) return;
    const panel = document.createElement("output");
    panel.className = "arcade-diagnostics";
    panel.setAttribute("aria-label", "Arcade developer diagnostics");
    Object.assign(panel.style, {
      position: "fixed",
      top: "10px",
      left: "10px",
      zIndex: "2147483006",
      padding: "8px 10px",
      border: "1px solid rgba(116,255,197,.55)",
      borderRadius: "8px",
      color: "#dffff1",
      background: "rgba(0,8,5,.9)",
      font: "700 11px/1.45 ui-monospace, SFMono-Regular, Consolas, monospace",
      pointerEvents: "none",
      whiteSpace: "pre",
    });
    document.body.append(panel);
    let frames = 0;
    let lastSample = performance.now();
    let fps = 0;
    function countFrame(now) {
      frames += 1;
      if (now - lastSample >= 500) {
        fps = frames * 1000 / (now - lastSample);
        frames = 0;
        lastSample = now;
      }
      nativeRequestAnimationFrame?.(countFrame);
    }
    nativeRequestAnimationFrame?.(countFrame);
    window.setInterval(() => {
      const snapshot = diagnosticsSnapshot(fps);
      panel.textContent = Object.entries(snapshot).map(([key, value]) => `${key}: ${value}`).join("\n");
      document.body.dataset.arcadeDebugState = JSON.stringify(snapshot);
    }, 400);
  }

  function ensureToastStyles() {
    if (document.querySelector("#emerald-arcade-toast-styles")) return;
    const style = document.createElement("style");
    style.id = "emerald-arcade-toast-styles";
    style.textContent = `
      .arcade-toast-stack {
        position: fixed;
        right: 18px;
        bottom: 18px;
        z-index: 90;
        display: grid;
        gap: 10px;
        width: min(360px, calc(100vw - 28px));
        pointer-events: none;
      }

      .arcade-toast {
        display: grid;
        grid-template-columns: 58px 1fr;
        gap: 12px;
        align-items: center;
        padding: 10px;
        border: 1px solid rgba(116, 255, 197, 0.48);
        border-radius: 8px;
        color: #effff7;
        background:
          radial-gradient(circle at 10% 50%, rgba(35, 240, 156, 0.22), transparent 7rem),
          rgba(2, 8, 6, 0.92);
        box-shadow: 0 18px 60px rgba(0, 0, 0, 0.46), inset 0 0 28px rgba(35, 240, 156, 0.08);
        animation: arcade-toast-in 360ms ease-out, arcade-toast-out 360ms ease-in 4.4s forwards;
      }

      .arcade-toast :is(img,svg) {
        width: 58px;
        height: 58px;
        border: 1px solid rgba(216, 180, 95, 0.35);
        border-radius: 8px;
        object-fit: cover;
      }

      .arcade-toast span,
      .arcade-toast strong {
        display: block;
      }

      .arcade-toast span {
        color: #74ffc5;
        font-size: 0.72rem;
        font-weight: 900;
        letter-spacing: 0.12em;
        text-transform: uppercase;
      }

      .arcade-toast strong {
        margin-top: 2px;
        font-size: 1rem;
      }

      .arcade-toast small {
        display: block;
        margin-top: 3px;
        color: #b8d6c9;
        line-height: 1.28;
      }

      @keyframes arcade-toast-in {
        from { opacity: 0; transform: translateY(12px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      @keyframes arcade-toast-out {
        to { opacity: 0; transform: translateY(10px) scale(0.98); }
      }
    `;
    document.head.append(style);
  }

  function toast(label, body, icon, crest) {
    ensureToastStyles();
    let stack = document.querySelector(".arcade-toast-stack");
    if (!stack) {
      stack = document.createElement("div");
      stack.className = "arcade-toast-stack";
      document.body.append(stack);
    }
    const node = document.createElement("article");
    node.className = "arcade-toast";
    node.innerHTML = `
      ${crest ? `<svg aria-hidden="true" viewBox="-4 -4 32 32" fill="none" stroke="#87ffd0" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${crest}"/></svg>` :
        icon ? `<img src="${icon}" alt="">` : ""}
      <div>
        <span>${label}</span>
        <strong>${body}</strong>
      </div>
    `;
    stack.append(node);
    window.setTimeout(() => node.remove(), 5000);
  }

  function recordAndNotify(game, payload) {
    const result = record(game, payload);
    if (result.arcadeShardReward) {
      toast("Arcade Shards", `+${result.arcadeShardReward} banked`, "assets/emerald-arcade/gem.svg");
      window.dispatchEvent(new CustomEvent("emeraldarcade:wallet", { detail: { ...result.wallet } }));
    }
    for (const slug of result.unlockedBadges) {
      const badge = badgeBySlug[slug];
      if (badge) toast("Badge Unlocked", badge.name, badge.icon, badge.crest);
    }
    if (result.rankChanged) {
      toast("Arcade Rank Up", rankForXp(result.xp), "assets/badges/emerald-ace.png");
    }
    return result;
  }

  window.EmeraldArcade = {
    schemaVersion: SCHEMA_VERSION,
    load,
    save,
    migrate,
    record,
    recordAndNotify,
    beginSession,
    continueTarget,
    toast,
    rankForXp,
    nextRankForXp,
    todayChallenge,
    awardArcadeShards,
    spendArcadeShards,
    purchasePetGrant,
    petPurchaseLedger,
    arcadeShardBalance: () => load().wallet.arcadeShards,
    isPaused: () => runtime.paused,
    isMuted: () => runtime.muted,
    setPaused,
    setMuted,
    resetLocalProgress,
    diagnosticsSnapshot,
    badges: badgeCatalog,
  };
  runtime.muted = loadSettings().muted;
  function mountSharedRuntime() {
    mountRuntimeControls();
    mountDiagnostics();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountSharedRuntime);
  else mountSharedRuntime();
})();
