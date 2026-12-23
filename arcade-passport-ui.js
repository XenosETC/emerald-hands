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

  const tiles = new Map();
  function tile(entry) {
    const link = document.createElement("a");
    link.className = "passport-tile";
    link.dataset.game = entry.mode;
    link.href = entry.href + "&from=passport";
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const {mode, stars} = data.entries.find(item => item.mode === entry.mode);
      // This one-use comparison is never consulted when grading a record.
      try { sessionStorage.setItem(departure, JSON.stringify({mode, stars, total:data.total})); }
      catch { /* The recap is optional. */ }
    });
    link.innerHTML = '<strong></strong><b><span class="passport-stars" aria-hidden="true"></span><span></span></b><small></small>';
    link.querySelector("strong").textContent = entry.name;
    link.querySelector(".passport-stars").innerHTML = '<svg class="icon"><use href="#i-star"/></svg>'.repeat(3);
    if (entry.mode === "echo") link.append(document.createElement("i"));
    tiles.set(entry.mode, link);
    byId("passportGames").append(link);
    return link;
  }

  function chooseCover(cover) {
    if (cover.at > data.total) return;
    try {
      storage.setItem(book.keys.cover, cover.id);
      temporaryCover = null;
    } catch { temporaryCover = cover; }
    refresh();
  }

  for (const cover of book.covers) {
    const option = document.createElement("button");
    option.type = "button";
    option.style.setProperty("--skin", 'url("' + cover.art + '")');
    option.addEventListener("click", () => chooseCover(cover));
    byId("cardCovers").append(option);
  }

  function refresh() {
    const latest = book.snapshot(storage);
    if (data?.total !== latest.total) recap.hidden = true;
    data = latest;
    if (temporaryCover?.at > data.total) temporaryCover = null;
    if (temporaryCover?.at <= data.total) data.cover = temporaryCover;
    const current = window.ArcadePet.load();
    pet = window.ArcadePet.pets.find(p => p.id === current.selected) || window.ArcadePet.pets[0];
    section.style.setProperty("--pet", 'url("' + pet.sheet + '")');
    section.style.setProperty("--pose", window.ArcadePet.spritePosition(pet.id, true));
    section.style.setProperty("--cover", 'url("' + data.cover.art + '")');
    section.style.setProperty("--foil", data.cover.color);
    const next = book.covers.find(c => c.at > data.total);
    byId("passportRank").textContent = "Rank · " + data.rank;
    byId("passportGoal").textContent = next ? "Earn " + (next.at - data.total) + " more " +
      (next.at - data.total === 1 ? "star" : "stars") + " to unlock the " + next.name + " cover." : "All six challenges mastered. Every cover unlocked.";
    byId("starCount").textContent = data.total + " / 18 ★";
    section.querySelector("progress").value = data.total;
    for (const entry of data.entries) {
      const link = tiles.get(entry.mode) || tile(entry);
      link.querySelector("b span:last-child").textContent = entry.record;
      link.querySelector("small").textContent = entry.goal;
      link.querySelectorAll(".icon").forEach((icon, i) => icon.classList.toggle("won", i < entry.stars));
      link.setAttribute("aria-label", [entry.name, entry.stars + " of 3 stars", entry.record, entry.goal].join(". "));
      link.title = entry.goals.join(" · ");
    }
    const classic = book.rift(storage, "classic");
    const expert = book.rift(storage, "expert");
    byId("riftStatus").textContent = classic || expert
      ? ["Classic " + (classic?.score.toLocaleString() ?? "—"), "Expert " + (expert?.score.toLocaleString() ?? "—")].join(" · ")
      : "Classic and Expert have separate local records.";
    byId("passportNote").textContent = data.temporary ? "Browser storage is unavailable. Only saved results can appear here."
      : "Stars come from your best results in this browser. Card covers are cosmetic.";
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
        !Number.isInteger(before.total) || before.total < before.stars || before.total >= data.total) return;
    const entry = data.entries.find(item => item.mode === before.mode);
    if (!entry || entry.stars <= before.stars) return;
    const gain = entry.stars - before.stars;
    const cover = book.covers.find(c => c.at > before.total && c.at <= data.total);
    recap.hidden = false;
    recap.querySelector("strong").textContent = entry.name + " · +" + gain + " ★" +
      (cover ? " · " + cover.name + " unlocked!" : " · " + entry.goal);
    tryCover.hidden = !cover;
    if (cover) {
      tryCover.textContent = "Use " + cover.name + " cover";
      tryCover.onclick = () => { chooseCover(cover); openCard(); };
    }
  }

  function loadImage(url) {
    const image = new Image();
    image.src = url;
    return image.decode().then(() => image).catch(() => null);
  }
  function star(ctx, x, y, fill) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 11 : 24;
      const a = Math.PI * i / 5;
      ctx.lineTo(x + Math.sin(a)*r, y - Math.cos(a)*r);
    }
    ctx.closePath();
    ctx.fillStyle = fill ? "#ffdd79" : "#1b333d";
    ctx.fill();
    ctx.strokeStyle = fill ? "#ffe9a6" : "#53707b";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Local assets and curated game labels only. Never include a profile ID,
  // a save blob, or any other user data in the exported image.
  function paint(art, sprite) {
    const ctx = canvas.getContext("2d");
    const accent = data.cover.color;
    function label(text, x, y, size, color = "#f4ffff", align = "left") {
      ctx.font = "800 " + size + "px system-ui,sans-serif";
      ctx.textAlign = align;
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    }
    ctx.fillStyle = "#061521";
    ctx.fillRect(0, 0, 960, 1200);
    if (art) {
      const scale = Math.max(960 / art.width, 520 / art.height);
      const width = art.width * scale, height = art.height * scale;
      ctx.drawImage(art, (960-width)/2, (520-height)*.29, width, height);
    }
    const shade = ctx.createLinearGradient(0,0,0,520);
    shade.addColorStop(0,"#021018d9");
    shade.addColorStop(.3,"#02101844");
    shade.addColorStop(.64,"#061521ce");
    shade.addColorStop(1,"#061521");
    ctx.fillStyle = shade;
    ctx.fillRect(0,0,960,1200);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(22,22,916,1156);
    ctx.strokeStyle = accent + "55";
    ctx.lineWidth = 2;
    ctx.strokeRect(32,32,896,1136);
    label("EMERALD ARCADE", 76,103,37,accent);
    label("PLAYER CARD", 884,101,26,"#ecfaff","right");
    if (sprite) {
      const w = sprite.width/4, h = sprite.height/2;
      ctx.drawImage(sprite,pet.col*w,h,w,h,578,115,335,335);
    }
    ctx.shadowColor = "#00131d";
    ctx.shadowBlur = 16;
    label("PASSPORT   /   " + data.cover.name.toUpperCase(),76,244,29);
    label(data.rank,70,348,data.rank === "Challenger" ? 83 : 100,accent);
    label(data.total + " / 18 stars",76,420,46,"#ffdb79");
    ctx.shadowBlur = 0;
    data.entries.forEach((entry, i) => {
      const y = 486 + i*96;
      ctx.fillStyle = i%2 ? "#0a1d2b" : "#102836";
      ctx.fillRect(62,y,836,90);
      label(entry.name,85,y+58,34);
      label(entry.record,655,y+56,28,"#c1d7db","right");
      for (let n=0;n<3;n++) star(ctx,720+n*62,y+44,n<entry.stars);
    });
    label(pet.name,78,1130,30,accent);
    label("LOCAL BESTS",884,1130,24,"#a3c6cd","right");
  }

  let drawId = 0;
  async function preview() {
    const request = ++drawId;
    const cover = data.cover;
    save.disabled = true;
    [...byId("cardCovers").children].forEach((button, i) => {
      const item = book.covers[i];
      button.disabled = item.at > data.total;
      button.textContent = button.disabled ? item.at + "★" : "";
      button.title = item.name + (button.disabled ? " · Unlock at " + item.at + " stars" : "");
      button.setAttribute("aria-label", button.title);
      button.setAttribute("aria-pressed", String(item === cover));
    });
    byId("coverStatus").textContent = cover.name + (temporaryCover ? " · This visit only" : " · Selected");
    canvas.setAttribute("aria-label", data.rank + " with " + pet.name + ", " + data.total + " of 18 stars. " +
      data.entries.map(e => e.name + " " + e.record).join(". "));
    const [art, sprite] = await Promise.all([loadImage(cover.art), loadImage(pet.sheet)]);
    if (request !== drawId || !modal.open) return;
    paint(art, sprite);
    byId("cardMessage").textContent = art && sprite ? "Your companion and local records. Nothing uploaded." : "Some card artwork is unavailable.";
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
    if (event.key === null || Object.values(book.keys).includes(event.key)) {
      if (event.key === null || event.key === book.keys.cover) temporaryCover = null;
      refresh();
    }
  });
  window.addEventListener("arcadepet:change", refresh);
  window.addEventListener("pageshow", onReturn);
  refresh();
  section.hidden = false;
  byId("passportNav").hidden = false;
})();
