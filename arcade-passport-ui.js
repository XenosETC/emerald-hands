(() => {
  "use strict";
  const book = window.ArcadePassport;
  const byId = id => document.getElementById(id);
  const section = byId("passport");
  const modal = byId("playerCard");
  const canvas = byId("playerArt");
  const save = byId("saveCard");
  const recap = byId("passportRecap");
  const tryCover = recap.querySelector("button");
  const departure = "emerald-passport-departure";
  let storage, data, pet, temporaryCover;
  try { storage = localStorage; } catch { /* Preview only. */ }
  const board = window.createSeasonBoard({chooseCover, openCard, refresh});

  function rememberRun(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const {mode, stars} = data.entries.find(item => item.mode === event.currentTarget.dataset.game);
    // This one-use comparison is never consulted when grading a record.
    const goal = data.season?.goals.find(g => g.mode === mode);
    try { sessionStorage.setItem(departure, JSON.stringify({mode, stars, total:data.total,
      month:data.season?.id, done:goal?.done, earned:data.season?.unlocked[data.season.theme]})); }
    catch { /* The recap is optional. */ }
  }
  const nextGame = byId("nextSeasonGame");
  nextGame.addEventListener("click",rememberRun);
  const tiles = new Map();
  function tile(entry) {
    const link = document.createElement("a");
    link.className = "passport-tile";
    link.dataset.game = entry.mode;
    link.href = entry.href + "&from=passport";
    link.addEventListener("click",rememberRun);
    link.innerHTML = '<strong></strong><b><span class="passport-stars" aria-hidden="true"></span><span></span></b><small><span></span><em></em></small>';
    link.querySelector("strong").textContent = entry.name;
    link.querySelector(".passport-stars").innerHTML = '<svg class="icon"><use href="#i-star"/></svg>'.repeat(3);
    if (entry.mode === "echo") link.append(document.createElement("i"));
    tiles.set(entry.mode, link);
    byId("passportGames").append(link);
    return link;
  }

  function chooseCover(cover) {
    if (!book.available(cover,data)) return;
    try {
      storage.setItem(book.keys.cover, cover.id);
      temporaryCover = null;
    } catch { temporaryCover = cover; }
    refresh();
  }

  const options = new Map();
  for (const cover of [...book.covers, ...book.themes]) {
    const option = document.createElement("button");
    option.type = "button";
    option.style.setProperty("--skin", 'url("' + cover.art + '")');
    option.addEventListener("click", () => chooseCover(cover));
    options.set(cover,option);
    byId(cover.at === undefined ? "seasonCovers" : "cardCovers").append(option);
  }

  function refresh() {
    const latest = book.snapshot(storage);
    if (data?.total !== latest.total || latest.season?.id !== data?.season?.id ||
        latest.season?.count !== data?.season?.count) recap.hidden = true;
    data = latest;
    if (temporaryCover && !book.available(temporaryCover,data)) temporaryCover = null;
    if (temporaryCover) data.cover = temporaryCover;
    data.foil = data.season?.unlocked[data.cover.id] === 6;
    board.render(data.season);
    const current = window.ArcadePet.load();
    pet = window.ArcadePet.pets.find(p => p.id === current.selected) || window.ArcadePet.pets[0];
    section.style.setProperty("--pet", 'url("' + pet.sheet + '")');
    section.style.setProperty("--pose", window.ArcadePet.spritePosition(pet.id, true));
    section.style.setProperty("--cover", 'url("' + data.cover.art + '")');
    section.style.setProperty("--foil", data.cover.color);
    section.classList.toggle("has-foil",data.foil);
    section.classList.toggle("season-art",data.cover.at === undefined);
    const badge = byId("featuredBoss");
    const trophy = window.ArcadeBossTrophies?.equipped();
    badge.hidden = !trophy;
    if (trophy) {
      badge.style.setProperty("--metal",trophy.color);
      badge.querySelector("img").src = trophy.art;
      badge.querySelector("span").textContent = trophy.tier + " · " + trophy.name;
      badge.setAttribute("aria-label","Featured trophy · " + trophy.tier + " " + trophy.name);
    }
    const next = book.covers.find(c => c.at > data.total);
    byId("passportRank").textContent = "Rank · " + data.rank;
    byId("passportGoal").textContent = next ? "Earn " + (next.at - data.total) + " more " +
      (next.at - data.total === 1 ? "star" : "stars") + " to unlock the " + next.name + " cover." : "All 18 stars earned. Every star cover unlocked.";
    byId("starCount").textContent = data.total + " / 18 ★";
    section.querySelector("progress").value = data.total;
    for (const entry of data.entries) {
      const link = tiles.get(entry.mode) || tile(entry);
      link.querySelector("b span:last-child").textContent = entry.record;
      const seasonal = board.goalFor(entry.mode);
      link.classList.toggle("season-done",!!seasonal?.done);
      link.querySelector("small span").textContent = seasonal ? seasonal.label : entry.goal;
      link.querySelector("em").hidden = !seasonal;
      link.querySelector("em").textContent = seasonal ? (seasonal.done ? "✓ Done" : seasonal.progress) : "";
      link.querySelectorAll(".icon").forEach((icon, i) => icon.classList.toggle("won", i < entry.stars));
      const goal = seasonal ? data.season.name + ". " + seasonal.label + ". " +
        (seasonal.done ? "Completed" : seasonal.progress) : entry.goal;
      link.setAttribute("aria-label", [entry.name, entry.stars + " of 3 stars", entry.record, goal].join(". "));
      link.title = entry.goals.join(" · ");
    }
    const classic = book.rift(storage, "classic");
    const expert = book.rift(storage, "expert");
    byId("riftStatus").textContent = classic || expert
      ? ["Classic " + (classic?.score.toLocaleString() ?? "—"), "Expert " + (expert?.score.toLocaleString() ?? "—")].join(" · ")
      : "Classic and Expert have separate local records.";
    byId("passportNote").textContent = data.temporary || data.season?.temporary
      ? "Browser storage is unavailable. Only saved results can appear here."
      : !byId("seasonBoard").hidden
        ? "Finish each goal in a new run this month. Boss wins can span runs. Stars show your all-time bests."
        : "Stars come from your best results in this browser. Covers and trophies are cosmetic.";
    if (modal.open) preview();
  }

  function onReturn() {
    recap.hidden = true;
    refresh();
    let before;
    try {
      const raw = sessionStorage.getItem(departure);
      sessionStorage.removeItem(departure);
      before = JSON.parse(raw);
    } catch { return; }
    if (!before || location.hash !== "#passport" || !Number.isInteger(before.stars) || before.stars < 0 ||
        !Number.isInteger(before.total) || before.total < before.stars || before.total > data.total) return;
    const entry = data.entries.find(item => item.mode === before.mode);
    if (!entry) return;
    const month = data.season;
    const earned = month && month.id === before.month && before.done === false &&
      month.goals.some(g => g.mode === entry.mode && g.done);
    const gain = entry.stars - before.stars;
    if (gain <= 0 && !earned) return;
    const cover = book.covers.find(c => c.at > before.total && c.at <= data.total);
    recap.hidden = false;
    const parts = [entry.name];
    nextGame.hidden = true;
    if (gain > 0) parts.push("+" + gain + " ★");
    if (cover) parts.push(cover.name + " unlocked!");
    if (earned) {
      parts.push(month.count + "/6 season goals");
      const tier = month.unlocked[month.theme];
      if (tier > before.earned && tier % 2 === 0) parts.push(month.name + [""," style"," cover"," foil"][tier/2] + " unlocked!");
      const next = month.goals.find(g => !g.done);
      if (next) {
        const target = data.entries.find(e => e.mode === next.mode);
        nextGame.href = tiles.get(next.mode).href;
        nextGame.dataset.game = next.mode;
        nextGame.textContent = "Next · " + target.name + " →";
        nextGame.hidden = false;
      }
    } else if (!cover) parts.push(entry.goal);
    recap.querySelector("strong").textContent = parts.join(" · ");
    tryCover.hidden = !cover && !earned;
    if (cover) {
      tryCover.textContent = "Use " + cover.name + " cover";
      tryCover.onclick = () => { chooseCover(cover); openCard(); };
    } else if (earned) {
      tryCover.textContent = "View season rewards";
      tryCover.onclick = board.inspect;
    }
  }

  function loadImage(url) {
    const image = new Image();
    image.src = url;
    return image.decode().then(() => image).catch(() => null);
  }

  let drawId = 0;
  async function preview() {
    const request = ++drawId;
    const cover = data.cover;
    const trophy = window.ArcadeBossTrophies?.equipped();
    const style = window.ArcadePetStyles?.current();
    save.disabled = true;
    for (const [item,button] of options) {
      button.disabled = !book.available(item,data);
      button.hidden = item.at === undefined && button.disabled;
      button.textContent = item.at === undefined ? item.name : button.disabled ? item.at + "★" : "";
      button.title = item.name + (button.disabled && !button.hidden ? " · Unlock at " + item.at + " stars" : "");
      button.setAttribute("aria-label", button.title);
      button.setAttribute("aria-pressed", String(item === cover));
    }
    byId("seasonCovers").hidden = !book.themes.some(c => book.available(c,data));
    byId("coverStatus").textContent = cover.name + (data.foil ? " · Prismatic foil" : "") +
      (temporaryCover ? " · This visit only" : " · Selected");
    canvas.setAttribute("aria-label", data.rank + " with " + pet.name + ", " + data.total + " of 18 stars. " +
      (style ? style.name + " stage " + style.stage + ". " : "") +
      (trophy ? trophy.tier + " " + trophy.name + ". " : "") +
      data.entries.map(e => e.name + " " + e.record).join(". "));
    const [art, sprite, portrait] = await Promise.all([loadImage(cover.art), loadImage(pet.sheet),
      trophy ? loadImage(trophy.art) : null]);
    if (request !== drawId || !modal.open) return;
    window.paintPassportCard(canvas,data,pet,art,sprite,trophy,portrait);
    byId("cardMessage").textContent = art && sprite && (!trophy || portrait)
      ? "Your companion and local records. Nothing uploaded." : "Some card artwork is unavailable.";
    save.disabled = false;
  }
  save.addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = "emerald-passport-" + data.total + "-stars.png";
    try {
      link.href = canvas.toDataURL("image/png");
      link.click();
    } catch { byId("cardMessage").textContent = "Download unavailable. You can take a screenshot instead."; }
  });
  function openCard() {
    modal.showModal();
    preview();
  }
  byId("openCard").addEventListener("click", openCard);
  window.addEventListener("storage", event => {
    if (event.key === null || event.key === window.ArcadeSeasons?.key || Object.values(book.keys).includes(event.key)) {
      if (event.key === null || event.key === book.keys.cover) temporaryCover = null;
      refresh();
    }
  });
  window.addEventListener("arcadepet:change", refresh);
  window.addEventListener("arcade:trophychange", refresh);
  window.addEventListener("arcade:petstylechange", refresh);
  window.addEventListener("arcade:seasonchange", refresh);
  window.addEventListener("pageshow", onReturn);
  refresh();
  section.hidden = false;
  byId("passportNav").hidden = false;
})();
