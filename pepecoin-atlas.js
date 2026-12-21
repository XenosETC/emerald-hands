(() => {
  "use strict";
  const atlas = document.getElementById("routeAtlas");
  const open = document.getElementById("openAtlas");
  const list = document.getElementById("atlasRegions");
  if (!atlas.showModal) return;
  const {chapters, odyssey} = window.EmeraldRoute;
  const regions = {
    valley: ["emerald-ascent-v1-small", "Learn perfect vaults"],
    cosmic: ["cosmic-disco-v1", "Smash spikes with the gold frog"],
    royal: ["royal-skyrealm-v1", "Soar through sky gates"],
    tempest: ["tempest-v1", "Watch the blue spikes"],
    stormbreak: ["stormbreak-v1", "Master the landing"],
    grove: ["grove-v1", "Collect with the magnet"],
    beyond: ["obsidian-starrail-v1", "Ride the Comet Express"],
    lunar: ["lunar-lotus-sea-v1", "Time low-gravity jumps"],
    eclipse: ["eclipse-cathedral-v1", "Ring all three bells"],
    corrupt: ["corrupt-frontier-v1", "Enter the crystal kingdom"],
    volcanic: ["volcanic-forge-v1", "Cross the forge"],
    endless: ["beyond-canon-v1", "Survive another 840m"],
  };
  const groups = new Map([
    ["valley", "Opening route"], ["beyond", "Act II"], ["corrupt", "Frontier"],
    [odyssey.worlds[0].id, "Grand Tour"], ["endless", "Beyond the tour"],
  ]);

  function buildAtlas() {
    const sprint = document.createElement("button");
    sprint.id = "startSprint";
    sprint.type = "button";
    sprint.innerHTML = '<strong>Secret Sprint</strong><small>3 routes · 15 crystals</small><small id="sprintRecord"></small><b>Start sprint →</b>';
    sprint.addEventListener("click", () => {
      atlas.close();
      startSecretSprint();
    });
    list.append(sprint);
    const ghost = document.createElement("label");
    ghost.id = "ghostOption";
    ghost.innerHTML = '<input id="raceGhost" type="checkbox"> Race my best <small></small>';
    list.append(ghost);
    const secrets = document.createElement("section");
    secrets.className = "secret-trails";
    secrets.innerHTML = '<h3>Secret routes</h3><p>Start in the entry region. Jump at the gold arrows to take the ring.</p><div></div>';
    for (const route of window.EmeraldSecrets.routes) {
      const region = chapters.find(chapter => chapter.id === route.region);
      const card = document.createElement("button");
      card.type = "button";
      card.dataset.secret = route.id;
      card.innerHTML = `<img src="assets/pepecoin-run/${route.id}-v1.webp" alt="">
        <strong>${route.name}</strong><small>via ${region.name}</small><small class="secret-best"></small>`;
      card.addEventListener("click", () => list.querySelector('[data-region="' + route.region + '"]').click());
      secrets.querySelector("div").append(card);
    }
    list.append(secrets);
    let grid;
    for (const [i, chapter] of chapters.entries()) {
      if (groups.has(chapter.id)) {
        const heading = document.createElement("h3");
        heading.textContent = groups.get(chapter.id);
        grid = document.createElement("div");
        list.append(heading, grid);
      }
      const button = document.createElement("button");
      const title = document.createElement("strong");
      const description = document.createElement("small");
      const label = document.createElement("span");
      const progress = document.createElement("small");
      progress.className = "atlas-status";
      const art = new Image(320, 180);
      art.alt = "";
      art.loading = "lazy";
      art.addEventListener("error", () => { art.hidden = true; });
      const [file, detail] = regions[chapter.id] || ["worlds-v1/" + chapter.id + "-v1-thumb", chapter.detail];
      art.src = "assets/pepecoin-run/" + file + ".webp";
      button.type = "button";
      button.dataset.region = chapter.id;
      label.textContent = String(i + 1).padStart(2, "0");
      title.textContent = chapter.name;
      description.textContent = detail;
      button.append(art, label, title, description, progress);
      grid.append(button);
      button.addEventListener("click", () => {
        atlas.close();
        startGame({ practiceId: chapter.id });
      });
    }
  }

  function refreshProgress() {
    const progress = window.ArcadeChallenges?.snapshot();
    const scope = progress && !progress.temporary ? "Local best" : "Best this visit";
    document.getElementById("sprintRecord").textContent = progress?.sprint == null
      ? "Jump, flip and fly" : scope + " · " + progress.sprint + "/15";
    const ghost = document.getElementById("raceGhost");
    ghost.disabled = !progress?.ghost;
    if (ghost.disabled) ghost.checked = false;
    document.querySelector("#ghostOption small").textContent = ghost.disabled
      ? (progress?.sprint == null ? "Finish a sprint to unlock" : "Match your best to unlock")
      : window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "Compare crystal counts" : "Ghost trail + crystal count";
    let clears = 0;
    for (const card of list.querySelectorAll("[data-secret]")) {
      const id = card.dataset.secret;
      const route = window.EmeraldSecrets.routes.find(route => route.id === id);
      const best = progress ? progress.secrets[id] : window.EmeraldSecrets.history.get(id)?.best;
      const cleared = best >= route.goal;
      if (cleared) clears++;
      card.classList.toggle("cleared", cleared);
      card.querySelector(".secret-best").textContent = best === undefined ? "Undiscovered"
        : (cleared ? "✓ Cleared" : "Best") + " · " + best + "/5";
    }
    list.querySelector(".secret-trails h3").textContent = "Secret routes · " + clears + "/3 · " + scope;
    const completed = regionsCleared();
    const meter = document.getElementById("atlasProgress");
    meter.max = chapters.length;
    meter.value = completed;
    document.getElementById("atlasCount").textContent = completed === chapters.length
      ? "Expedition complete!" : `${completed} / ${chapters.length} cleared`;
    for (const card of list.querySelectorAll("[data-region]")) {
      const result = practiceResults.get(card.dataset.region);
      const cleared = result && result.bestScore !== null;
      card.classList.toggle("cleared", Boolean(cleared));
      card.querySelector(".atlas-status").textContent = cleared
        ? `✓ Cleared · ${result.bestScore.toLocaleString()} pts`
        : result ? `Farthest · ${result.farthest}m` : "Untried";
    }
  }

  document.getElementById("findSecrets").addEventListener("click", () => {
    list.scrollTop = 0;
    list.querySelector("[data-secret]").focus({preventScroll:true});
  });
  function showAtlas(sprint = false) {
    if (!list.childElementCount) buildAtlas();
    refreshProgress();
    document.getElementById("practiceRetryNotice").hidden = !currentRoad;
    atlas.showModal();
    const last = list.querySelector('[aria-current="location"]');
    if (last) last.removeAttribute("aria-current");
    // When a player gets stuck, open on their last section.
    const region = currentRoad?.practice?.id ?? state.routeId;
    const active = list.querySelector('[data-region="' + region + '"]');
    if (sprint) {
      list.scrollTop = 0;
      document.getElementById("startSprint").focus({preventScroll:true});
    } else if (state.mode === "gameover" && active) {
      active.setAttribute("aria-current", "location");
      active.scrollIntoView({ block: "center" });
    } else list.scrollTop = 0;
  }
  open.addEventListener("click", () => showAtlas());
  window.addEventListener("storage", event => {
    if (atlas.open && (event.key === null || event.key === window.ArcadeChallenges?.key)) refreshProgress();
  });
  window.addEventListener("emeraldarcade:reset", () => { if (atlas.open) refreshProgress(); });
  const report = document.getElementById("sprintReport");
  document.getElementById("retrySprint").addEventListener("click", () => {
    report.close();
    startSecretSprint();
  });
  document.getElementById("sprintAtlas").addEventListener("click", () => {
    report.close();
    showAtlas(true);
  });
  document.getElementById("closeSprint").addEventListener("click", () => report.close());
  open.hidden = false;
  if (new URLSearchParams(location.search).get("challenge") === "sprint") showAtlas(true);
})();
