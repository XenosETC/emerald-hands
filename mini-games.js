(() => {
  "use strict";
  const runtime = window.EmeraldArcade;
  if (!runtime) return;

  const amount = value => Number.isFinite(value) && value > 0 ? value : 0;

  function format(value) {
    value = amount(value);
    if (value < 1000) return Math.floor(value).toLocaleString();
    if (value < 1000000) return `${(value / 1000).toFixed(value < 10000 ? 1 : 0)}K`;
    return `${(value / 1000000).toFixed(1)}M`;
  }

  function renderStats(arcade) {
    const xp = amount(arcade.xp);
    const nextRank = runtime.nextRankForXp(xp);
    document.querySelector("#arcadeRank").textContent = runtime.rankForXp(xp);
    document.querySelector("#arcadeRankMeta").textContent =
      nextRank.remaining > 0 ? `${nextRank.remaining.toLocaleString()} XP to ${nextRank.label.replace(/^Next: /, "")}` : nextRank.label;
    document.querySelector("#arcadeXp").textContent = format(xp);
    const balance = amount(arcade.wallet.arcadeShards).toLocaleString();
    document.querySelector("#arcadeShards").textContent = balance;
    const counter = document.querySelector("#shardCount");
    if (counter) {
      counter.textContent = format(arcade.wallet.arcadeShards);
      counter.title = balance + " Arcade Shards";
    }
    const signals = Object.entries(arcade.analytics).filter(([, value]) => amount(value?.starts) ||
      amount(value?.completes) || amount(value?.retries));
    const totals = signals.reduce((sum, [, value]) => ({
      starts: sum.starts + amount(value.starts),
      completes: sum.completes + amount(value.completes),
      retries: sum.retries + amount(value.retries),
    }), { starts: 0, completes: 0, retries: 0 });
    const topSignal = signals.sort((a, b) => amount(b[1].starts) - amount(a[1].starts))[0];
    document.querySelector("#arcadeStarts").textContent = format(totals.starts);
    document.querySelector("#arcadeCompletes").textContent = format(totals.completes);
    document.querySelector("#arcadeRetries").textContent = format(totals.retries);
    document.querySelector("#arcadeTopGame").textContent = totals.starts
      ? `Most started: ${window.ArcadeLibrary?.byId(topSignal[0])?.title || topSignal[0]}`
      : "No sessions yet";

    for (const card of document.querySelectorAll(".game-card [data-stat]")) {
      const id = card.dataset.stat;
      if (arcade.best[id]) card.textContent = gameRecord(id, arcade.best[id]);
    }
  }

  function gameRecord(id, best) {
    switch (id) {
      case "hands": return `${best.prestigeRank} | ${format(best.empireValue)} empire`;
      case "rumble": return `${format(best.wins)} wins | ${best.rank}`;
      case "paradox": return `${format(best.score)} best | Stage ${best.stage || 0}`;
      case "unstableLaunch": return `${formatPrice(best.lockedPrice)} locked | ${best.rank}`;
      case "rocketSimulator": return `${formatDistance(best.distance)} best | ${best.rank}`;
      case "pets": return `${format(best.aura)} aura | ${best.rank}`;
      case "satoshiSystem": return best.ticks
        ? `${format(best.ticks)} ticks | ${best.rank}` : "A new cosmos awaits | Separate local save";
      default: return `${format(best.score)} best | ${best.rank}`;
    }
  }

  function formatPrice(value) {
    value = amount(value);
    if (!value) return "$0";
    if (value < 1000) return `$${value.toFixed(2)}`;
    if (value < 1000000) return `$${(value / 1000).toFixed(value < 10000 ? 2 : 1)}K`;
    return `$${(value / 1000000).toFixed(2)}M`;
  }

  function formatDistance(value) {
    value = amount(value);
    if (!value) return "0 km";
    if (value < 1000) return `${Math.round(value)} km`;
    if (value < 1000000) return `${(value / 1000).toFixed(value < 10000 ? 2 : 1)}K km`;
    return `${(value / 1000000).toFixed(2)}M km`;
  }

  // The profile's badge list is authoritative. These targets only compare a
  // player's saved run with the goal. They never award a badge or change a save.
  const goals = {
    "emerald-pilot": { game: "hands", hint: "Tap the emerald in Emerald Hands to record your first play." },
    "shard-stacker": { game: "rush", field: "score", target: 9000 },
    "lp-reviver": { game: "hands", field: "ogPoints", target: 1 },
    "combo-runner": { game: "rush", field: "combo", target: 6 },
    "boss-challenger": { game: "galaxy", field: "wave", target: 3 },
    "gasbreaker": { game: "galaxy", hint: "Finish a flight with 42,000–69,999 points before wave 5." },
    "market-sage": { game: "hands", field: "ogPoints", target: 7 },
    "emerald-ace": { game: "galaxy", hint: "Reach wave 5 or 70,000 points, then finish your flight." },
    "chart-surfer": { game: "pepeRun", field: "score", target: 4500 },
    "space-unchained": { game: "spaceUnchained", field: "wave", target: 3 },
    "vault-defender": { game: "towerDefense", field: "wave", target: 5 },
    "pepe-warlord": { game: "pepeWars" },
    "vault-champion": { game: "rumble" },
    "rage-bait-survivor": { game: "paradox" },
    "emerald-singularity": { game: "unstableLaunch", field: "lockedPrice", target: 30000 },
    "origin-voyager": { game: "rocketSimulator", field: "distance", target: 100000 },
    "beyond-canon": { game: "unstableLaunch", field: "lockedPrice", target: 1000000 },
    "aura-farmer": { game: "pets", field: "aura", target: 200 },
    "bamboo-disciple": { game: "pets" },
  };

  function badgeRecord(goal, best) {
    if (!goal.field) return null;
    // Wave and combo are snapshots from the high-scoring run. An untouched
    // profile starts at wave 1 and combo 1, which aren't played results.
    if (["wave", "combo"].includes(goal.field) && !amount(best.score)) return null;
    const value = amount(best[goal.field]);
    if (!value) return null;
    const score = goal.field === "lockedPrice"
      ? value.toLocaleString(undefined, { maximumFractionDigits: 2, roundingMode: "trunc" })
      : Math.floor(value).toLocaleString();
    const label = {
      score: `Best score ${score}`,
      combo: `Top run ×${score}`,
      wave: `Top run · Wave ${score}`,
      ogPoints: `${score} OG ${value === 1 ? "point" : "points"}`,
      lockedPrice: `Best lock $${score}`,
      distance: `Best flight ${score} km`,
      aura: `Best aura ${score}`,
    };
    return { label: label[goal.field], fraction: Math.min(1, value / goal.target) };
  }

  function renderChallenge() {
    const { game, task } = runtime.todayChallenge();
    const match = window.ArcadeLibrary?.games.find(entry => entry.title.includes(game));
    const challenge = document.querySelector("#dailyChallenge");
    if (match) {
      const link = challenge.querySelector("a") || document.createElement("a");
      link.href = match.path;
      link.textContent = game;
      if (!link.isConnected) challenge.replaceChildren(link, document.createTextNode(""));
      challenge.lastChild.textContent = " · " + task;
    } else {
      challenge.textContent = `${game} · ${task}`;
    }
  }

  // Use a tiny line-art crest for game sprites and multi-megabyte animation
  // sheets. Only the original standalone medallions are used as images here.
  const crests = {
    "chart-surfer": "M3 17l7-7 4 4 7-9m-6 0h6v6M3 21h18",
    "space-unchained": "M12 2l10 18-10-4-10 4L12 2Zm0 15v5M8 18l-1 3m9-3 1 3",
    "vault-defender": "M4 3h4v4h2V3h4v4h2V3h4v7l-3 3 2 8H5l2-8-3-3Zm3 10h10m-5 3v5",
    "pepe-warlord": "M15 12l6-6V3h-3L6 15m3 0L3 21m1-8 7 7M9 12 3 6V3h3l6 6m0 6 3-3 3 3m-3 0 6 6m-8-1 7-7",
    "vault-champion": "M6 3h12v6a6 6 0 0 1-12 0Zm0 2H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5m-5 1h10",
    "rage-bait-survivor": "M2 19 9 5l4 8 3-5 6 11ZM6 11l3 1 2-2M15 4h4m-2-2v4",
    "emerald-singularity": "M12 2 5 12l7 10 7-10Zm-7 10 7 3 7-3M12 2v13M2 9v6m20-6v6",
    "origin-voyager": "M8 15q-1-7 6-13 4 7 1 14Zm0-6-5 4-1 5 6-3m8-5 4 6-1 5-4-5m-5 2-2 3m5-2v3",
    "aura-farmer": "M12 19Q3 23 5 16Q12 4 19 16Q21 23 12 19ZM4 8v2m5-6v3m6-3v3m5 1v2",
    "bamboo-disciple": "M9 21 13 3m-5 12 6 1M9 8l6 1M11 14q2-6 10-6-1 7-10 6Zm0-3Q3 11 3 4q7 1 8 7Z",
  };

  function medal(badge) {
    const art = document.createElement("span");
    art.className = "badge-medal";
    art.setAttribute("aria-hidden", "true");
    const crest = crests[badge.slug];
    if (crest) {
      art.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
        stroke-linejoin="round" stroke-linecap="round"><path d="${crest}"/></svg>`;
    } else {
      const image = new Image();
      image.loading = "lazy";
      image.decoding = "async";
      image.alt = "";
      image.src = badge.icon;
      art.append(image);
    }
    return art;
  }

  function badgeLink(badge) {
    const link = document.createElement("a");
    link.className = "badge-tile";
    link.dataset.badge = badge.slug;
    link.href = badge.game.path;
    link.innerHTML = `
      <span class="badge-copy">
        <span class="badge-state"></span>
        <strong></strong>
        <span class="badge-task"></span>
      </span>
      <span class="badge-play"></span>`;
    link.prepend(medal(badge));
    link.querySelector("strong").textContent = badge.name;
    link.querySelector(".badge-play").textContent = badge.game.title;
    return link;
  }

  function mountCabinet() {
    const list = document.querySelector("#badgeList");
    const panel = list.closest(".badge-panel");
    const summary = document.querySelector("#badgeSummary");
    const preview = document.createElement("span");
    preview.className = "badge-preview";
    preview.setAttribute("aria-hidden", "true");
    summary.before(preview);
    const badges = runtime.badges.map(badge => {
      const goal = goals[badge.slug];
      const game = window.ArcadeLibrary?.byId(goal?.game);
      return { ...badge, goal, game: game || { title: "Browse games", path: "#games" } };
    });
    const tiles = badges.map(badgeLink);
    list.replaceChildren(...tiles);
    const filters = document.createElement("div");
    filters.className = "badge-filters";
    filters.setAttribute("role", "group");
    filters.setAttribute("aria-label", "Filter badges");
    const options = ["All", "Locked", "Earned"].map(label => {
      const button = document.createElement("button");
      button.type = "button";
      button.setAttribute("aria-controls", list.id);
      button.addEventListener("click", () => { selected = label; filter(); });
      filters.append(button);
      return { label, button };
    });
    const empty = document.createElement("p");
    empty.className = "badge-empty";
    empty.setAttribute("role", "status");
    list.before(filters, empty);

    const feature = document.createElement("section");
    feature.className = "badge-feature";
    feature.setAttribute("aria-label", "Featured badge");
    feature.innerHTML = `
      <div class="badge-spotlight" aria-live="polite" aria-atomic="true">
        <div class="badge-icon"></div>
        <div class="badge-caption">
          <span class="badge-index"></span>
          <h3></h3>
          <p></p>
          <div class="badge-record"><span></span><progress max="1" aria-hidden="true"></progress></div>
        </div>
      </div>
      <div class="badge-actions">
        <div class="badge-arrows">
          <button type="button" aria-label="Previous badge">←</button>
          <button type="button" aria-label="Next badge">→</button>
        </div>
        <a></a>
      </div>`;
    panel.before(feature);
    let selected = "All";
    let choices = [];
    let chosenSlug;
    let counts;
    let lastFeature;

    function filter() {
      for (const { button, label } of options) {
        button.setAttribute("aria-pressed", String(selected === label));
        button.textContent = `${label} ${counts[label]}`;
      }
      tiles.forEach((tile, index) => {
        const hidden = selected !== "All" && badges[index].status !== selected;
        if (hidden && tile === document.activeElement) filters.querySelector('[aria-pressed="true"]').focus();
        tile.hidden = hidden;
      });
      empty.hidden = !!counts[selected];
      empty.textContent = empty.hidden ? "" : selected === "Earned"
        ? "No badges earned yet. Pick a locked badge to start."
        : "You’ve earned every badge in the cabinet.";
    }

    function show(index) {
      const badge = choices[index];
      if (!badge) return;
      const complete = !counts.Locked;
      // Background idle games can update the shared wallet repeatedly.
      // Keep the live region quiet when the featured target hasn't changed.
      const signature = [badge.slug, badge.record?.label, badge.record?.fraction, complete, index, choices.length].join("|");
      if (signature === lastFeature) return;
      lastFeature = signature;
      const record = feature.querySelector(".badge-record");
      feature.querySelector(".badge-index").textContent =
        `${complete ? "Collection complete" : "Badge hunt"} · ${index + 1} / ${choices.length}`;
      feature.querySelector("h3").textContent = badge.name;
      feature.querySelector("p").textContent = badge.task;
      feature.querySelector(".badge-icon").replaceChildren(medal(badge));
      record.hidden = !badge.record;
      if (badge.record) {
        record.querySelector("span").textContent = badge.record.label;
        const meter = record.querySelector("progress");
        meter.value = badge.record.fraction;
        meter.hidden = complete;
      }
      const play = feature.querySelector("a");
      play.href = badge.game.path;
      play.textContent = "Play " + badge.game.title;
      play.setAttribute("aria-label", `Play ${badge.game.title} · ${badge.name}`);
      feature.querySelectorAll("button").forEach(button => {
        if (choices.length < 2 && button === document.activeElement) play.focus({ preventScroll: true });
        button.hidden = choices.length < 2;
      });
    }

    feature.querySelectorAll("button").forEach((button, index) => {
      button.addEventListener("click", () => {
        const current = Math.max(0, choices.findIndex(badge => badge.slug === chosenSlug));
        const next = (current + (index ? 1 : -1) + choices.length) % choices.length;
        chosenSlug = choices[next].slug;
        show(next);
      });
    });

    return function update(arcade) {
      const earned = new Set(arcade.badges);
      badges.forEach((badge, index) => {
        const unlocked = earned.has(badge.slug);
        badge.status = unlocked ? "Earned" : "Locked";
        badge.record = badge.goal && badgeRecord(badge.goal, arcade.best[badge.goal.game]);
        badge.task = unlocked ? badge.description : badge.goal?.hint || badge.description;
        const tile = tiles[index];
        tile.classList.toggle("is-unlocked", unlocked);
        tile.querySelector(".badge-state").textContent =
          badge.status + (badge.record ? " · " + badge.record.label : "");
        tile.querySelector(".badge-task").textContent = badge.task;
      });
      const locked = badges.filter(badge => badge.status === "Locked");
      counts = { All: badges.length, Earned: badges.length - locked.length, Locked: locked.length };
      document.querySelector("#arcadeBadges").textContent = counts.Earned;
      summary.textContent = `${counts.Earned} / ${counts.All} earned`;
      const recent = arcade.badges.map(slug => badges.find(badge => badge.slug === slug)).filter(Boolean).slice(-3);
      preview.hidden = !recent.length;
      preview.replaceChildren(...recent.map(medal));
      filter();
      // Prefer the nearest measurable goal. Catalog order breaks ties, with
      // Emerald Pilot first on a fresh profile. Never auto-rotate while reading.
      choices = locked.length
        ? locked.sort((a, b) => (b.record?.fraction || 0) - (a.record?.fraction || 0))
        : badges;
      const index = choices.findIndex(badge => badge.slug === chosenSlug);
      if (index < 0) chosenSlug = undefined;
      show(Math.max(0, index));
    };
  }

  function init() {
    const renderBadges = mountCabinet();
    let dailyTimer;
    function showToday() {
      window.clearTimeout(dailyTimer);
      if (document.hidden) return;
      renderChallenge();
      const day = 86400000;
      dailyTimer = window.setTimeout(showToday, day - Date.now() % day);
    }
    function refresh(profile = runtime.load()) {
      renderStats(profile);
      renderBadges(profile);
    }
    refresh();
    showToday();
    document.addEventListener("visibilitychange", showToday);
    window.addEventListener("pagehide", () => window.clearTimeout(dailyTimer));
    window.addEventListener("pageshow", event => {
      if (event.persisted) { refresh(); showToday(); }
    });
    window.addEventListener("storage", event => {
      if (event.key === "emerald-arcade-v1" || event.key === null) {
        refresh(event.newValue === null ? runtime.migrate(null) : runtime.load());
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
