// Local cosmetic progression. Only the six games' finish handlers submit results.
// Never infer season credit from a lifetime best, a visit or a replay.
(function (root, create) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = create;
  else root.ArcadeSeasons = create(root);
})(typeof window === "object" ? window : globalThis, function (host, clock) {
  "use strict";
  const now = clock ?? (() => Date.now());
  const key = "emerald-seasons-v1";
  const goal = (label, target, metric = "score") => ({label, target, metric});
  const themes = [
    {theme:"bloom", name:"Moonlit Bloom", goals:{
      sprint:goal("Catch 8 crystals", 8),
      relay:goal("Chain 4 seals in a row", 4, "streak"),
      echo:goal("Match 15 notes", 15),
      keys:goal("Open the vault with 16 points", 16),
      expert:goal("Clear 6 gates and survive", 6),
      gauntlet:goal("Win a boss trial", 1),
    }},
    {theme:"forge", name:"Sunforge", goals:{
      sprint:goal("Catch 3 crystals on each route", 3, "weakest"),
      relay:goal("Collect 9 seals", 9),
      echo:goal("Play 3 perfect rounds", 3, "perfect"),
      keys:goal("Center 7 keys", 7, "centered"),
      expert:goal("Hit 4 gold centers and survive", 4, "perfect"),
      gauntlet:goal("Defeat 2 different bosses", 2),
    }},
    {theme:"aurora", name:"Aurora Drift", goals:{
      sprint:goal("Catch all 5 on one route", 5, "best"),
      relay:goal("Make both turns", 2, "turns"),
      echo:goal("Match 20 notes", 20),
      keys:goal("Catch 10 keys", 10, "caught"),
      expert:goal("Chain 3 gold gates and survive", 3, "chain"),
      gauntlet:goal("Win a trial without losing HP", 1, "flawless"),
    }},
  ];
  const modes = Object.keys(themes[0].goals);
  const bounded = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;

  function season() {
    const date = new Date(now());
    const month = date.getUTCMonth() + 1;
    return {...themes[month % 3], id:date.toISOString().slice(0,7),
      endsAt:Date.UTC(date.getUTCFullYear(), month, 1)};
  }

  // Only the best progress toward this month's target is stored. For bosses
  // three bits represent waves 20, 35 and 50, independent of the map.
  function measure(mode, score, extra, metric) {
    const {routes, streak, turns, perfect, centered, caught, chain, lost} = extra;
    switch (mode) {
      case "sprint":
        if (!bounded(score, 15)) return;
        if (metric === "score") return score;
        if (!Array.isArray(routes) || routes.length !== 3 ||
            ![0,1,2].every(i => bounded(routes[i],5)) || routes[0]+routes[1]+routes[2] !== score) return;
        return metric === "weakest" ? Math.min(...routes) : Math.max(...routes);
      case "relay":
        if (!bounded(score, 12)) return;
        if (metric === "streak") return bounded(streak,score) ? streak : undefined;
        if (metric === "turns") return bounded(turns,Math.min(score,2)) ? turns : undefined;
        return score;
      case "echo":
        if (!bounded(score, 25)) return;
        if (metric === "perfect") return bounded(perfect,5) && score >= [0,3,7,12,18,25][perfect] ? perfect : undefined;
        return score;
      case "keys":
        if (!bounded(score, 24)) return;
        if (metric === "score") return score;
        // Every key gives 1 or 2 points. Each non-catch can cost at most 1.
        if (!bounded(caught,12) || !bounded(centered,caught) ||
            score > caught + centered || score < caught + centered - (12 - caught)) return;
        return metric === "centered" ? centered : caught;
      case "expert":
        if (!bounded(score, 12)) return;
        if (metric === "score") return score;
        if (!bounded(perfect,score)) return;
        return metric === "perfect" ? perfect : bounded(chain,perfect) ? chain : undefined;
      case "gauntlet": {
        const boss = [20,35,50].indexOf(score);
        if (boss < 0 || !bounded(lost,100)) return;
        return metric === "flawless" && lost !== 0 ? 0 : 1 << boss;
      }
    }
  }

  function progress(mode, result) {
    return mode === "gauntlet" ? (result & 1) + ((result >> 1) & 1) + ((result >> 2) & 1) : result;
  }
  function combine(mode, a, b) {
    return mode === "gauntlet" ? a | b : Math.max(a,b);
  }
  function count(season, results) {
    return modes.filter(mode => progress(mode, results[mode]) >= season.goals[mode].target).length;
  }

  function merge(current, ...sources) {
    const results = Object.fromEntries(modes.map(mode => [mode,0]));
    const unlocked = {bloom:0, forge:0, aurora:0};
    for (const source of sources) {
      if (typeof source?.id !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(source.id)) continue;
      for (const {theme} of themes) {
        const value = source.unlocked?.[theme];
        if (bounded(value,6)) unlocked[theme] = Math.max(unlocked[theme], value);
      }
      if (source.id !== current.id) continue;
      for (const mode of modes) {
        const value = source.results?.[mode];
        if (bounded(value,mode === "gauntlet" ? 7 : current.goals[mode].target)) {
          results[mode] = combine(mode,results[mode],value);
        }
      }
    }
    unlocked[current.theme] = Math.max(unlocked[current.theme], count(current,results));
    return {id:current.id, results, unlocked};
  }

  let pending = null;
  let published = null;
  function read(current) {
    let raw;
    try { raw = host.localStorage.getItem(key); }
    catch { return null; }
    try { return merge(current,JSON.parse(raw)); }
    catch { return merge(current); }
  }

  function snapshot() {
    const current = season();
    const stored = read(current);
    const {id, results, unlocked} = merge(current,stored,pending);
    const goals = modes.map(mode => {
      const {label,target} = current.goals[mode];
      const value = Math.min(target,progress(mode,results[mode]));
      return {mode, label, progress:value + " / " + target, done:value === target};
    });
    return {id, name:current.name, theme:current.theme, endsAt:current.endsAt, goals,
      count:count(current,results), unlocked, temporary:!stored || !!pending};
  }

  function publish(stored, data) {
    const raw = JSON.stringify(data);
    if (raw === JSON.stringify(stored)) {
      pending = null;
      return;
    }
    pending = data;
    if (stored) {
      try {
        host.localStorage.setItem(key, raw);
        published = data;
        pending = null;
      } catch { /* Keep a temporary record and retry at the next finish. */ }
    }
    if (host.dispatchEvent && host.Event) host.dispatchEvent(new host.Event("arcade:seasonchange"));
  }

  function record(mode, score, details) {
    if (!modes.includes(mode)) return;
    const current = season();
    const {target,metric} = current.goals[mode];
    const value = measure(mode,score,details ?? {},metric);
    if (value === undefined) return;
    const result = mode === "gauntlet" ? value : Math.min(value,target);
    const stored = read(current);
    publish(stored,merge(current,stored,pending,{id:current.id,results:{[mode]:result}}));
  }

  function forget() { pending = published = null; }
  host.addEventListener?.("emeraldarcade:reset", forget);
  host.addEventListener?.("storage", event => {
    if (event.key !== null && event.key !== key) return;
    if (event.newValue === null) return forget();
    if (!published) return;
    // Two tabs can read the same old record before either writes. Reconcile
    // races by unioning their monotone results, writing only on a difference.
    const current = season();
    const stored = read(current);
    if (stored) publish(stored,merge(current,stored,pending,published));
  });

  return Object.freeze({key, snapshot, record});
});
