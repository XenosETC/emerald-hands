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

  open.addEventListener("click", () => {
    if (!list.childElementCount) buildAtlas();
    refreshProgress();
    document.getElementById("practiceRetryNotice").hidden = !currentRoad;
    atlas.showModal();
    const last = list.querySelector('[aria-current="location"]');
    if (last) last.removeAttribute("aria-current");
    // When a player gets stuck, open on their last section.
    const region = currentRoad?.practice?.id ?? state.routeId;
    const active = list.querySelector('[data-region="' + region + '"]');
    if (state.mode === "gameover" && active) {
      active.setAttribute("aria-current", "location");
      active.scrollIntoView({ block: "center" });
    } else list.scrollTop = 0;
  });
  open.hidden = false;
})();
