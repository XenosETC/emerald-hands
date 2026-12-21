(() => {
  "use strict";
  const records = window.ArcadeChallenges;
  if (!records) return;
  const board = document.getElementById("challengeRecords");
  const mapNames = ["Emerald Courtyard", "Floodgate Delta", "Sunscar Quarry", "Twinroot Grove", "Tideglass Harbor", "Emerald Celestial Hall"];
  const routeNames = ["Stormwire", "Moonwell", "Emberfall"];

  // Keep the links and focus stable when a record arrives from another tab.
  const maps = records.maps.map((id, index) => {
    const row = document.getElementById("trialRecords").insertRow();
    const name = document.createElement("th");
    name.scope = "row";
    const link = document.createElement("a");
    link.textContent = mapNames[index];
    link.href = "pepe-tower-defense.html?challenge=gauntlet&map=" + id;
    name.append(link);
    row.append(name);
    const cells = records.waves.map(() => row.insertCell());
    return { id, cells, gauntlet:row.insertCell() };
  });
  const routes = records.routes.map((id, index) => {
    const row = document.createElement("li");
    row.dataset.route = id;
    const name = document.createElement("b");
    name.textContent = routeNames[index];
    const progress = document.createElement("span");
    progress.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 5; i++) progress.append(document.createElement("i"));
    const best = document.createElement("strong");
    row.append(name, progress, best);
    document.getElementById("routeRecords").append(row);
    return { id, progress, best };
  });

  function loss(cell, value) {
    cell.textContent = value == null ? "—" : value === 0 ? "★" : String(value);
    cell.title = value == null ? "Uncleared" : value === 0 ? "Flawless" : value + " HP lost";
    cell.setAttribute("aria-label", cell.title);
    cell.classList.toggle("flawless", value === 0);
  }

  function refresh() {
    const {trials, gauntlets, secrets, sprint, temporary} = records.snapshot();
    let won = 0, cleared = 0, flawless = 0;
    for (const {id, cells, gauntlet} of maps) {
      records.waves.forEach((wave, i) => {
        const best = trials[id]?.[wave];
        loss(cells[i], best);
        if (best != null) won++;
        if (best === 0) flawless++;
      });
      loss(gauntlet, gauntlets[id]);
    }
    for (const {id, progress, best} of routes) {
      const count = secrets[id];
      best.textContent = count == null ? "—" : count + "/5";
      Array.from(progress.children).forEach((gem, i) => gem.classList.toggle("caught", i < count));
      if (count >= 4) cleared++;
    }
    const mapsWon = Object.keys(gauntlets).length;
    const sprintText = sprint === null ? "15 crystals" : sprint === 15 ? "Perfect sprint · 15/15" : "Best sprint " + sprint + "/15";
    for (const el of document.querySelectorAll('[data-record="gauntlet"]')) {
      el.textContent = `${mapsWon}/6 gauntlets · ${won}/18 trials cleared`;
    }
    for (const el of document.querySelectorAll('[data-record="sprint"]')) {
      el.textContent = `${sprintText} · ${cleared}/3 routes cleared`;
    }
    document.getElementById("challengeSummary").textContent = `★ ${flawless} flawless trials`;
    document.getElementById("recordStorage").textContent = (temporary ? "Storage unavailable. Bests last for this visit." : "Saved in this browser.") + " These modes award no Arcade Shards.";
    board.hidden = false;
  }

  window.addEventListener("storage", event => {
    if (event.key === records.key || event.key === null) refresh();
  });
  window.addEventListener("pageshow", refresh);
  refresh();
})();
