// Local challenge bests only. No game saves, XP or currency are stored here.
(function (root, create) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = create;
  else root.ArcadeChallenges = create(root);
})(typeof window === "object" ? window : globalThis, function (host) {
  "use strict";
  const key = "emerald-challenges-v1";
  const maps = Object.freeze(["courtyard", "floodgate-delta", "sunscar-quarry", "twinroot-grove", "tideglass-harbor", "emerald-celestial-hall"]);
  const waves = Object.freeze([20, 35, 50]);
  const routes = Object.freeze(["stormwire", "moonwell", "emberfall"]);
  const score = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  const blank = () => ({ trials:{}, gauntlets:{}, secrets:{}, sprint:null });
  // Keep only writes that could not be saved. Re-read the device record for
  // every result so that an older tab cannot replace newer personal bests.
  let pending = blank();
  let unsaved = false;

  // Sprint replay v1. Three paths of 120 intervals, plus the actual checkpoint
  // verdicts. Older totals without a replay remain valid.
  function replay(value, total) {
    const { path, hits } = value ?? {};
    if (!Array.isArray(hits) || hits.length !== 15 || !Array.isArray(path) || path.length !== 3) return;
    for (const hit of hits) if (hit !== 0 && hit !== 1) return;
    if (hits.reduce((sum, n) => sum + n, 0) !== total) return;
    for (const leg of path) {
      if (!Array.isArray(leg) || leg.length !== 121) return;
      for (const y of leg) if (!Number.isInteger(y) || y < 202 || y > 478) return;
    }
    return { path:path.map(leg => leg.slice()), hits:hits.slice() };
  }

  function merge(target, source) {
    for (const id of maps) {
      const lost = source?.gauntlets?.[id];
      if (score(lost, 5)) target.gauntlets[id] = Math.min(target.gauntlets[id] ?? Infinity, lost);
      for (const wave of waves) {
        const hp = source?.trials?.[id]?.[wave];
        if (!score(hp, 100)) continue;
        const map = target.trials[id] ??= {};
        map[wave] = Math.min(map[wave] ?? Infinity, hp);
      }
    }
    for (const id of routes) {
      const count = source?.secrets?.[id];
      if (score(count, 5)) target.secrets[id] = Math.max(target.secrets[id] ?? 0, count);
    }
    if (score(source?.sprint, 15)) {
      if (target.sprint === null || source.sprint > target.sprint) {
        target.sprint = source.sprint;
        delete target.ghost;
      }
      if (source.sprint === target.sprint && !target.ghost) {
        const ghost = replay(source.ghost, target.sprint);
        if (ghost) target.ghost = ghost;
      }
    }
    return target;
  }

  function read() {
    let raw;
    try { raw = host.localStorage.getItem(key); }
    catch { return null; }
    try { return merge(blank(), JSON.parse(raw)); }
    catch { return blank(); }
  }

  function snapshot() {
    const saved = read();
    return { ...merge(saved ?? blank(), pending), temporary: unsaved || !saved };
  }

  function save(result) {
    merge(pending, result);
    unsaved = true;
    const saved = read();
    if (!saved) return;
    try {
      host.localStorage.setItem(key, JSON.stringify(merge(saved, pending)));
      pending = blank();
      unsaved = false;
    } catch { /* Keep bests available in memory and retry on the next result. */ }
  }

  function forget() {
    pending = blank();
    unsaved = false;
  }
  host.addEventListener?.("emeraldarcade:reset", forget);
  host.addEventListener?.("storage", event => {
    if ((event.key === key || event.key === null) && event.newValue === null) forget();
  });

  function selectMode(mode, map) {
    const url = new URL(host.location.href);
    const tower = url.pathname.endsWith("/pepe-tower-defense.html");
    const runner = url.pathname.endsWith("/pepecoin-run.html");
    if (!tower && !runner) return;
    if (mode !== null && mode !== (tower ? "gauntlet" : "sprint")) return;
    if (mode) url.searchParams.set("challenge", mode);
    else url.searchParams.delete("challenge");
    if (tower && mode && maps.includes(map)) url.searchParams.set("map", map);
    else if (tower && url.searchParams.get("challenge") !== "gauntlet") url.searchParams.delete("map");
    if (url.href === host.location.href) return;
    try {
      host.history.replaceState(host.history.state, "", url);
      host.dispatchEvent(new host.Event("arcade:modechange"));
    } catch { /* Embedded previews may reject history updates. */ }
  }

  return Object.freeze({
    key, maps, waves, routes, snapshot, selectMode,
    recordTrial(map, wave, lost) {
      if (!maps.includes(map) || !waves.includes(wave) || !score(lost, 100)) return;
      save({trials:{[map]:{[wave]:lost}}});
      host.ArcadeSeasons?.record("gauntlet", wave, {lost});
    },
    recordGauntlet(map, lost) {
      if (maps.includes(map) && score(lost, 5)) save({gauntlets:{[map]:lost}});
    },
    recordSecret(id, count) {
      if (routes.includes(id) && score(count, 5)) save({secrets:{[id]:count}});
    },
    recordSprint(total, ghost) {
      if (!score(total, 15)) return;
      save({sprint:total, ghost});
      if (host.ArcadeSeasons) {
        const hits = replay(ghost,total)?.hits;
        const routes = hits && [0,5,10].map(start => hits.slice(start,start+5).filter(Boolean).length);
        host.ArcadeSeasons.record("sprint", total, {routes});
      }
    },
  });
});
