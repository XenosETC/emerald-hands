(() => {
  const library = window.ArcadeLibrary;
  if (!library) return;
  let storage;
  try { storage = window.localStorage; } catch { /* Browsing works without storage. */ }
  const temporaryFavorites = new Map();
  let state = readLibrary();
  const cards = new Map([...document.querySelectorAll(".game-card")].map(card => {
    const game = library.byPath(card.querySelector(".game-body > a").getAttribute("href"));
    return [game.id, card];
  }));
  const descriptions = Object.fromEntries([...cards].map(([id, card]) => [id,
    [...card.querySelectorAll(".game-body > p:not(.game-stat), .game-meta span")].map(node => node.textContent).join(" "),
  ]));
  const search = document.querySelector("#gameSearch");
  const favorites = document.querySelector("#favoritesOnly");
  const touch = document.querySelector("#touchOnly");
  const sort = document.querySelector("#gameSort");
  const notice = document.querySelector("#libraryNotice");
  const defaultNotice = notice.textContent;
  const grid = document.querySelector(".game-grid");
  const viewButtons = [...document.querySelectorAll("[data-view]")];
  const modeNames = { daily: "Daily Vault", keys: "Key Rush", rift: "Rift Run", gauntlet: "Boss Gauntlet",
    sprint: "Secret Sprint", expert:"Rift Expert", echo:"Echo Grove", relay:"Jade Relay" };
  let view = "grid";
  const clearFilters = document.createElement("button");
  clearFilters.type = "button";
  clearFilters.id = "clearLibraryFilters";
  clearFilters.textContent = "Clear filters";
  clearFilters.hidden = true;
  document.querySelector(".filter-feedback").append(clearFilters);
  clearFilters.addEventListener("click", resetFilters);
  const retryFavorites = document.createElement("button");
  retryFavorites.type = "button";
  retryFavorites.id = "retryFavorites";
  retryFavorites.textContent = "Retry saving favorites";
  retryFavorites.setAttribute("aria-describedby", "libraryNotice");
  retryFavorites.hidden = true;
  document.querySelector(".filter-feedback").append(retryFavorites);
  retryFavorites.addEventListener("click", () => {
    // Merge pending star choices over the newest device state so another
    // tab's recent visit or unrelated favorite is never replaced by a stale copy.
    state = readLibrary();
    if (library.write(storage, state)) {
      temporaryFavorites.clear();
      notice.textContent = "Saved on this device.";
    } else {
      notice.textContent = "Changes work in this tab. Browser storage is unavailable, so they cannot be saved.";
    }
    render();
  });
  const genreButtons = [...document.querySelectorAll("[data-filter]")];
  let genre = "all";
  let visibleGames = [];
  let recentSignature;

  function readLibrary() {
    const stored = library.read(storage);
    const saved = new Set(stored.favorites);
    for (const [id, selected] of temporaryFavorites) {
      if (selected) saved.add(id);
      else saved.delete(id);
    }
    return { ...stored, favorites: [...saved] };
  }

  function changeFavorite(id) {
    state = library.toggleFavorite(readLibrary(), id);
    if (library.write(storage, state)) {
      temporaryFavorites.clear();
      notice.textContent = "Saved on this device.";
    } else {
      temporaryFavorites.set(id, state.favorites.includes(id));
      notice.textContent = "Changes work in this tab. Browser storage is unavailable, so they cannot be saved.";
    }
    render();
  }

  function readUrl() {
    const params = new URL(location.href).searchParams;
    view = params.get("view") === "list" ? "list" : "grid";
    genre = genreButtons.some(button => button.dataset.filter === params.get("genre")) ? params.get("genre") : "all";
    search.value = (params.get("q") || "").slice(0, 100);
    favorites.checked = params.get("favorites") === "1";
    touch.checked = params.get("touch") === "1";
    sort.value = ["title", "recent"].includes(params.get("sort")) ? params.get("sort") : "featured";
  }

  function updateUrl(anchor) {
    const url = new URL(location.href);
    if (view === "list") url.searchParams.set("view", "list");
    else url.searchParams.delete("view");
    for (const [key, value] of Object.entries({ genre: genre === "all" ? "" : genre, q: search.value.trim(), favorites: favorites.checked ? "1" : "", touch: touch.checked ? "1" : "", sort: sort.value === "featured" ? "" : sort.value })) {
      if (value) url.searchParams.set(key, value); else url.searchParams.delete(key);
    }
    if (anchor) url.hash = anchor;
    if (url.href === location.href) return;
    try {
      if (anchor) history.pushState(null, "", url);
      else history.replaceState(null, "", url);
    } catch { /* file preview fallback */ }
  }

  for (const game of library.games) {
    const card = cards.get(game.id);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "favorite-game";
    button.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-star"/></svg>';
    button.addEventListener("click", () => changeFavorite(game.id));
    card.append(button);
    const title = document.createElement("strong");
    title.className = "list-title";
    title.textContent = game.title;
    card.querySelector(".game-body").prepend(title);
    const play = card.querySelector(".game-body > a");
    const action = document.createElement("span");
    action.className = "full-play";
    action.textContent = play.textContent;
    play.setAttribute("aria-label", play.textContent);
    play.innerHTML = '<span class="short-play"><svg class="icon" aria-hidden="true"><use href="#i-play"/></svg>Play</span>';
    play.append(action);
    const controls = document.createElement("p");
    controls.className = "control-label";
    controls.textContent = game.controls;
    card.querySelector(".game-body > a").before(controls);
    if (["soulWorld", "feudalism", "templeRun", "paradox", "pepeCheckers"].includes(game.id)) {
      const summary = document.createElement("p");
      summary.className = "game-stat";
      summary.dataset.saveSummary = game.id;
      summary.hidden = true;
      controls.before(summary);
    }
  }

  function render() {
    const active = document.activeElement;
    const focusedCard = active?.closest(".game-card");
    const progress = window.ArcadeProgress?.read(storage) || {};
    grid.classList.toggle("is-list", view === "list");
    for (const button of viewButtons) button.setAttribute("aria-pressed", String(button.dataset.view === view));
    notice.classList.toggle("visually-hidden", !temporaryFavorites.size);
    visibleGames = library.select(state, { genre, query: search.value, favorites: favorites.checked, touch: touch.checked, sort: sort.value, descriptions });
    const visible = new Set(visibleGames.map(game => game.id));
    for (const [id, card] of cards) {
      card.hidden = !visible.has(id);
      const saved = state.favorites.includes(id);
      const button = card.querySelector(".favorite-game");
      button.setAttribute("aria-pressed", String(saved));
      button.setAttribute("aria-label", `${saved ? "Remove" : "Save"} ${library.byId(id).title}${saved ? " from favorites" : " to favorites"}`);
      button.title = button.getAttribute("aria-label");
      const summary = card.querySelector("[data-save-summary]");
      if (summary) {
        summary.hidden = !progress[id];
        summary.textContent = progress[id] ? `${progress[id].label} · ${progress[id].summary}` : "";
      }
    }
    // DOM order keeps keyboard navigation aligned with the selected visual sort.
    const currentOrder = [...grid.children].filter(card => !card.hidden);
    if (visibleGames.some((game, index) => cards.get(game.id) !== currentOrder[index])) {
      for (const game of visibleGames) grid.append(cards.get(game.id));
    }
    if (focusedCard) {
      if (focusedCard.hidden) (favorites.checked ? favorites : search).focus();
      else if (document.activeElement !== active) active.focus({ preventScroll: true });
    }
    for (const button of genreButtons) {
      const active = button.dataset.filter === genre;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    document.querySelector("#gameCount").textContent = String(visibleGames.length);
    const result = document.querySelector("#filterResult");
    const count = `${visibleGames.length} of ${library.games.length} games shown`;
    if (result.textContent !== count) result.textContent = count;
    document.querySelector("#favoriteCount").textContent = String(state.favorites.length);
    document.querySelector("#emptyLibrary").hidden = visibleGames.length > 0;
    document.querySelector("#emptyMessage").textContent = favorites.checked && !state.favorites.length
      ? "Save a game with the star button to build your own collection." : "Try another search or clear your filters.";
    document.querySelector("#pickGame").disabled = visibleGames.length === 0;
    clearFilters.hidden = genre === "all" && !search.value && !favorites.checked && !touch.checked && sort.value === "featured";
    retryFavorites.hidden = temporaryFavorites.size === 0;
    if (active === retryFavorites && retryFavorites.hidden) favorites.focus({ preventScroll: true });
    renderRecents(progress, active);
  }

  function renderRecents(progress, active) {
    const recentList = document.querySelector("#recentGames");
    const section = document.querySelector("#recentSection");
    const continueLink = document.querySelector("#continueGame");
    const continued = library.continuations(state, Object.keys(progress).filter(id => progress[id].status === "saved"));
    const recent = state.recent[0];
    const old = window.EmeraldArcade?.load().lastPlayed;
    const previous = Number.isSafeInteger(old?.at) && old.at > 0 ? library.byPath(old.path) : null;
    if (previous && !continued.length) continued.push({ id: previous.id, at: old.at });
    const latest = recent && (!previous || recent.at >= old.at) ? recent : previous ? {id: previous.id} : continued[0];
    continueLink.href = library.destination(latest) || library.byId("hands").path;
    continueLink.textContent = latest ? `Return to ${modeNames[latest.mode] || library.byId(latest.id).title}` : "Play Emerald Hands";
    const returnSlot = continued.length ? section.querySelector(".library-heading") : document.querySelector(".hub-footer p");
    if (continueLink.parentNode !== returnSlot) returnSlot.append(continueLink);

    const entries = continued.map(item => {
      const game = library.byId(item.id);
      return { item, game, info: recentInfo(item, game, progress) };
    });
    const signature = JSON.stringify(entries.map(({ item, info }) => [item.id, item.mode, info]));
    if (signature === recentSignature) return;
    recentSignature = signature;

    const scrollLeft = recentList.scrollLeft;
    const focused = active?.closest?.("[data-continue-id]");
    const focusIndex = [...recentList.children].indexOf(focused);
    const links = entries.map(recentCard);
    recentList.replaceChildren(...links);
    section.hidden = !links.length;
    recentList.scrollLeft = scrollLeft;
    if (focusIndex >= 0) {
      const next = links.find(link => link.dataset.continueId === focused.dataset.continueId)
        || links[Math.min(focusIndex, links.length - 1)] || search;
      next.focus({ preventScroll: true });
      next.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  function recentInfo(item, game, progress) {
    if (item.mode === "gauntlet") {
      const records = window.ArcadeChallenges.snapshot();
      const wins = Object.keys(records.gauntlets).length;
      return { label:"Boss Gauntlet", summary:wins ? `${wins}/6 maps cleared` : "3 bosses · 6 relic HP",
        goal:"Counter each boss and guard the relic.", action:"Open Boss Gauntlet" };
    }
    if (item.mode === "sprint") {
      const { sprint } = window.ArcadeChallenges.snapshot();
      return { label:"Secret Sprint", summary:sprint === null ? "3 secret routes" : `Best ${sprint}/15`,
        goal:sprint === 15 ? "Perfect sprint!" : "Catch all 15 crystals in a single sprint.", action:"Open Secret Sprint" };
    }
    if (item.mode === "keys") {
      const keys = window.ShardRushKeys;
      const best = keys.best(storage);
      return { label: "Key Rush", summary: best === null ? "12 keys · 30 seconds" : `Best ${best}/${keys.maximum}`,
        goal: best === keys.maximum ? "Perfect catch!" : best >= keys.unlock ? "Vault opened. Can you center every catch?" : `Score ${keys.unlock} to open the vault.`, action: "Play Key Rush" };
    }
    if (item.mode === "rift" || item.mode === "expert") {
      const expert = item.mode === "expert";
      const best = window.ArcadePassport.rift(storage, expert ? "expert" : "classic");
      const label = modeNames[item.mode];
      return { label, summary:best ? "Best " + best.score.toLocaleString() + " pts" : "12 gates · 45 seconds",
        goal:expert ? "Choose between repair and scoring lanes." : "Aim for gold centers to earn wingmen.", action:"Play " + label };
    }
    if (item.mode === "relay" || item.mode === "echo") {
      const entry = window.ArcadePassport.snapshot(storage).entries.find(e => e.mode === item.mode);
      return {label:entry.name, summary:entry.stars ? "Best " + entry.record : entry.goal,
        goal:entry.stars ? entry.goal : item.mode === "relay" ? "Collect 12 seals." : "Match your pet’s pattern.",
        action:"Play " + entry.name};
    }
    if (item.id !== "rush" || item.mode !== "daily") {
      return progress[item.id] || { label: "Recently opened", summary: game.controls, goal: "Return to this game from your collection.", action: "Open game" };
    }
    const challenge = window.ShardRushChallenges;
    const best = challenge?.best(challenge.read(storage), challenge.dayKey());
    return { label: "Daily Vault", summary: best ? `Today’s best ${best.score.toLocaleString()} · ${challenge.medal(best.score)}` : "A new course to learn today",
      goal: "Start a fresh attempt on today’s course. Your best ghost joins you when available.", action: "Play today’s vault" };
  }

  function recentCard({ item, game, info }) {
    const link = document.createElement("a");
    link.href = library.destination(item);
    link.dataset.continueId = game.id;
    const art = document.createElement("img");
    art.className = "continue-art";
    art.src = cards.get(game.id).querySelector(".cabinet-art").src;
    art.alt = "";
    const badge = document.createElement("small");
    badge.className = "continue-kind";
    badge.textContent = info.label;
    const name = document.createElement("strong");
    name.textContent = game.title;
    const summary = document.createElement("p");
    summary.className = "continue-summary";
    summary.textContent = info.summary;
    const goal = document.createElement("p");
    goal.className = "continue-goal";
    goal.textContent = info.goal;
    const label = document.createElement("span");
    label.className = "continue-action";
    label.textContent = `${info.action} ↗`;
    link.setAttribute("aria-label", `${info.action}: ${game.title}${item.mode ? " " + modeNames[item.mode] : ""}`);
    link.append(art, badge, name, summary, goal, label);
    return link;
  }

  function change() { updateUrl(); render(); }
  for (const button of viewButtons) button.addEventListener("click", () => { view = button.dataset.view; change(); });
  document.addEventListener("keydown", event => {
    if (event.key !== "/" || event.altKey || event.ctrlKey || event.metaKey || event.defaultPrevented ||
        event.target.closest("input, textarea, select, [contenteditable]") ||
        document.querySelector('dialog[open], [role="dialog"]:not([hidden])')) return;
    event.preventDefault();
    search.focus();
    search.select();
  });
  search.addEventListener("input", change);
  for (const control of [favorites, touch, sort]) control.addEventListener("change", change);
  for (const button of genreButtons) button.addEventListener("click", () => { genre = button.dataset.filter; change(); });
  function resetFilters() {
    genre = "all"; search.value = ""; favorites.checked = false; touch.checked = false; sort.value = "featured";
    change(); search.focus();
  }
  document.querySelector("#resetFilters").addEventListener("click", resetFilters);
  document.querySelector("#pickGame").addEventListener("click", () => {
    const game = visibleGames[Math.floor(Math.random() * visibleGames.length)];
    if (game) location.assign(game.path);
  });
  window.addEventListener("storage", event => {
    if (event.key === library.key || event.key === null) {
      if (event.newValue === null) {
        temporaryFavorites.clear();
        notice.textContent = defaultNotice;
      }
      state = readLibrary();
      render();
    }
    else if (Object.values(window.ArcadeProgress?.keys || {}).includes(event.key) || event.key === window.ShardRushChallenges?.key || Object.values(window.ArcadePassport.keys).includes(event.key)) render();
  });
  window.addEventListener("arcade:progress-ready", render);
  window.addEventListener("focus", render);
  window.addEventListener("pageshow", () => { state = readLibrary(); render(); });
  window.addEventListener("popstate", () => { readUrl(); render(); });
  readUrl();
  render();
})();
