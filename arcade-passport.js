// Stars are a view of completed runs. Opening a game never earns one.
(function (root, create) {
  if (typeof module === "object" && module.exports) module.exports = create;
  else root.ArcadePassport = create(root);
})(typeof window === "object" ? window : globalThis, function (host) {
  "use strict";
  const keys = {
    relay:"pepe-temple-relay-v1", echo:"emerald-pets-echo-v1", rift:"emerald-rift-v1",
    cover:"emerald-passport-cover-v1", keys:"shard-rush-keys-v1", series:host.ArcadeChallenges.key,
  };
  const covers = [
    { id:"storm", name:"Stormwire", at:0, color:"#59ecff", art:"assets/pepecoin-run/stormwire-v1.webp" },
    { id:"lunar", name:"Moonwell", at:3, color:"#ceadff", art:"assets/pepecoin-run/moonwell-v1.webp" },
    { id:"ember", name:"Emberfall", at:9, color:"#ffac66", art:"assets/pepecoin-run/emberfall-v1.webp" },
    { id:"jade", name:"Jade Tyrant", at:15, color:"#78ffba", art:"assets/pepe-tower-defense/tyrant-trial-v1.webp" },
    { id:"crown", name:"Sovereign", at:18, color:"#ffdc73", art:"assets/pepe-tower-defense/sovereign-trial-v1.webp" },
  ];
  // Seasonal art is earned separately from the 18 lifetime stars.
  const themes = [
    {id:"bloom", name:"Moonlit Bloom", color:"#74ffce", glint:"#cbadff", art:"assets/pepecoin-run/lunar-lotus-sea-v1.webp"},
    {id:"forge", name:"Sunforge", color:"#ffba68", glint:"#ff6e81", art:"assets/pepecoin-run/volcanic-forge-v1.webp"},
    {id:"aurora", name:"Aurora Drift", color:"#9de7ff", glint:"#ce96ff", art:"assets/pepecoin-run/worlds-v1/nebula-ocean-v1.webp"},
  ];
  function available(cover, data) {
    return cover.at !== undefined ? data.total >= cover.at : (data.season?.unlocked[cover.id] || 0) >= 4;
  }
  const bounded = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  function read(storage, name) {
    try { return JSON.parse(storage.getItem(keys[name])); }
    catch { return null; }
  }
  function rift(storage, mode) {
    const run = read(storage, "rift")?.[mode];
    if (!bounded(run?.score, 1000000) || !bounded(run.cleared, 12) || !bounded(run.perfect, run.cleared)) return null;
    const high = run.maxCleared;
    if (!bounded(high, 12) || high < run.cleared) return null;
    return {score:run.score, gates:high};
  }

  function snapshot(storage) {
    const { sprint, trials, gauntlets, temporary } = host.ArcadeChallenges.snapshot();
    const lost = Object.values(gauntlets);
    const wins = Object.values(trials).reduce((n, row) => n + Object.keys(row).length, 0);
    const keyRush = host.ShardRushKeys;
    const expert = rift(storage, "expert");
    const entries = [];
    function add(id, mode, name, record, stars, goals) {
      entries.push({id, mode, name, record, stars, goals, goal:goals[stars] || "All stars earned",
        href:host.ArcadeLibrary.destination({id, mode})});
    }
    function score(id, mode, name, value, mid, max, goals) {
      const played = bounded(value, max);
      add(id, mode, name, played ? value + "/" + max : "Unplayed",
        !played ? 0 : value === max ? 3 : value >= mid ? 2 : 1, goals);
    }
    score("pepeRun", "sprint", "Secret Sprint", sprint, 10, 15,
      ["Finish all three routes", "Catch 10 crystals", "Catch all 15 crystals"]);
    score("templeRun", "relay", "Jade Relay", read(storage, "relay")?.best, 8, 12,
      ["Finish the relay", "Collect 8 seals", "Collect all 12 seals"]);
    const echo = read(storage, "echo");
    score("pets", "echo", "Echo Grove", host.ArcadePet.pets.some(p => p.id === echo?.pet) ? echo.best : null, 15, 25,
      ["Finish five rounds", "Score 15 points", "Score a perfect 25"]);
    score("rush", "keys", "Key Rush", keyRush.best(storage), keyRush.unlock, keyRush.maximum,
      ["Finish a run", "Open the vault at 16", "Center all 12 keys"]);
    score("galaxy", "expert", "Rift Expert", expert?.gates, 8, 12,
      ["Finish the expert course", "Clear 8 expert gates", "Clear all 12 expert gates"]);
    const best = lost.length ? Math.min(...lost) : null;
    add("towerDefense", "gauntlet", "Boss Gauntlet", best === null ? (wins ? wins + "/18 trials" : "No clears")
      : (6 - best) + "/6 HP", best === 0 ? 3 : best !== null ? 2 : wins ? 1 : 0,
      ["Win any boss trial", "Beat all three in one run", "Win with all 6 HP"]);
    const total = entries.reduce((sum, e) => sum + e.stars, 0);
    const rank = total === 18 ? "Legend" : total >= 12 ? "Ace" : total >= 6 ? "Challenger" : "Rookie";
    const season = host.ArcadeSeasons?.snapshot();
    let cover = covers[0];
    try {
      const selected = storage.getItem(keys.cover);
      cover = [...covers,...themes].find(c => c.id === selected && available(c,{total,season})) || cover;
    } catch { /* Use the free cover when storage is blocked. */ }
    return { entries, total, rank, cover, temporary, season };
  }
  return { snapshot, covers, themes, available, keys, rift };
});
