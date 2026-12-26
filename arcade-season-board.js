// The board switches the goals on the same six links. Only game finishes
// write to ArcadeSeasons. This view can be opened safely at any point.
window.createSeasonBoard = function (actions) {
  "use strict";
  const {chooseCover, openCard, refresh} = actions;
  const $ = id => document.getElementById(id);
  const panel = $("seasonBoard");
  const collection = $("seasonCollection");
  const themes = window.ArcadePassport.themes;
  const stampBar = panel.querySelector(".season-stamps");
  const marks = [...panel.querySelectorAll(".season-milestones span")];
  const rewardRows = [...collection.querySelectorAll("li")];
  let current, inspected, timer;
  let seasonal = true;
  for (let n = 0; n < 6; n++) stampBar.append(document.createElement("i"));

  function decorate(element, theme) {
    element.style.setProperty("--season",theme.color);
    element.style.setProperty("--glint",theme.glint);
    element.style.setProperty("--landscape",'url("' + theme.art + '")');
  }
  function month(date) {
    return new Date(date).toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"});
  }
  function collectionView() {
    const theme = themes[inspected];
    const earned = current.unlocked[theme.id];
    const index = themes.findIndex(t => t.id === current.theme);
    const ahead = (inspected - index + themes.length) % themes.length;
    const next = new Date(current.endsAt);
    next.setUTCMonth(next.getUTCMonth() + ahead - 1);
    decorate(collection,theme);
    collection.querySelector("li a").href = "etc-pets.html?from=passport&style=" + theme.id + "#wardrobe";
    $("collectionName").textContent = theme.name;
    $("collectionDate").textContent = (ahead ? "Returns " : "Now playing · ") + month(next);
    $("collectionCount").textContent = earned + " / 6 goals · Best month";
    $("collectionHint").textContent = current.temporary
      ? "Temporary progress. Rewards may disappear when you leave."
      : earned === 6 ? "Collection complete. Choose the cover to show off its foil."
      : "Complete " + [2,4,6].find(n => n > earned) + " goals in one " + theme.name + " season for the next reward.";
    rewardRows.forEach((row, i) => {
      const owned = earned >= (i+1)*2;
      row.classList.toggle("earned",owned);
      row.querySelector("b").hidden = owned;
      row.querySelector("button,a").hidden = !owned;
    });
  }
  function inspect() {
    inspected = themes.findIndex(t => t.id === current.theme);
    collectionView();
    collection.showModal();
    collection.scrollTop = 0;
  }
  for (const [id, offset] of [["seasonNext",1],["seasonPrevious",-1]]) {
    $(id).addEventListener("click",() => {
      inspected = (inspected + offset + themes.length) % themes.length;
      collectionView();
    });
  }
  for (const button of collection.querySelectorAll("li button")) {
    button.addEventListener("click",() => {
      const theme = themes[inspected];
      if (current.unlocked[theme.id] < 4) return;
      collection.close();
      chooseCover(theme);
      openCard();
    });
  }
  $("openSeasons").addEventListener("click",inspect);
  $("showSeason").addEventListener("click",() => { seasonal = true; refresh(); });
  $("showLifetime").addEventListener("click",() => { seasonal = false; refresh(); });

  function updateTime() {
    clearTimeout(timer);
    const remaining = current.endsAt - Date.now();
    const end = new Date(current.endsAt).toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
    const unit = remaining > 86400000 ? 86400000 : remaining > 3600000 ? 3600000 : 60000;
    const suffix = unit === 86400000 ? "d" : unit === 3600000 ? "h" : "m";
    $("seasonTime").textContent = Math.max(1, Math.ceil(remaining/unit)) + suffix + " left · Resets " + end + " at 00:00 UTC";
    // Refresh the clock on the next countdown boundary, including UTC midnight.
    timer = setTimeout(() => {
      if (Date.now() >= current.endsAt || window.ArcadeSeasons.snapshot().id !== current.id) refresh();
      else updateTime();
    }, Math.max(100,Math.min(3600000,(remaining % unit || unit)+10)));
  }
  function render(season) {
    current = season;
    panel.hidden = !season || !seasonal;
    $("showSeason").disabled = !season;
    $("showSeason").setAttribute("aria-pressed",String(!panel.hidden));
    $("showLifetime").setAttribute("aria-pressed",String(panel.hidden));
    if (!season) return;
    const theme = themes.find(t => t.id === season.theme);
    decorate($("passport"),theme);
    $("seasonBadge").hidden = false;
    $("seasonBadge").textContent = season.count + "/6";
    $("seasonBadge").style.color = theme.color;
    $("passportNav").title = season.name + " · " + season.count + " of 6 goals this month";
    $("seasonName").textContent = theme.name;
    $("seasonDate").textContent = month(season.endsAt-1) + " · Season";
    $("seasonCount").textContent = season.count === 6 ? "6 / 6 complete" : season.count + " / 6 goals";
    [...stampBar.children].forEach((stamp,i) => stamp.classList.toggle("filled",i < season.count));
    marks.forEach((mark,i) => mark.classList.toggle("earned",season.unlocked[season.theme] >= (i+1)*2));
    updateTime();
    if (collection.open) collectionView();
  }
  function goalFor(mode) {
    return !panel.hidden && current.goals.find(goal => goal.mode === mode);
  }
  window.addEventListener("focus",() => {
    if (current && window.ArcadeSeasons.snapshot().id !== current.id) refresh();
  });
  return {render,goalFor,inspect};
};
