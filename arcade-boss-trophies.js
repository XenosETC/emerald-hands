// Trophy ranks are projections of the existing validated trial records.
// Only the ID pinned to the player's card needs its own setting.
(function (host, create) {
  "use strict";
  if (typeof module === "object" && module.exports) module.exports = create;
  else host.ArcadeBossTrophies = create(host);
})(typeof window === "object" ? window : globalThis, function (host) {
  "use strict";
  const key = "emerald-boss-trophy-v1";
  const records = host.ArcadeChallenges;
  const tiers = ["Locked", "Bronze", "Silver", "Gold", "Mythic"];
  const colors = ["#9aadb2", "#ffb47d", "#c6e2ff", "#ffdc71", "#e5aaff"];
  const mapNames = ["Emerald Courtyard", "Floodgate Delta", "Sunscar Quarry", "Twinroot Grove", "Tideglass Harbor", "Emerald Celestial Hall"];
  const bosses = [
    {id:"warboss", name:"Goblin Warboss", wave:20, tip:"Use Focus during the charge."},
    {id:"tyrant", name:"Jade Tyrant", wave:35, tip:"Use Ambush to break the ward."},
    {id:"sovereign", name:"Relic Sovereign", wave:50, tip:"Focus on seal I, then Ambush on seal II."},
    {id:"gauntlet", name:"Gauntlet Crest", wave:null, tip:"Beat all three bosses with six shared HP."},
  ];
  const art = boss => "assets/pepe-tower-defense/" + (boss.wave ? boss.id + "-trial" : "hero-evolved") + "-v1.webp";

  function trophies(snapshot = records.snapshot()) {
    return bosses.map(boss => {
      const losses = records.maps.map(id => boss.wave ? snapshot.trials[id]?.[boss.wave] : snapshot.gauntlets[id]);
      const wins = losses.filter(n => n !== undefined).length;
      const perfect = losses.filter(n => n === 0).length;
      const level = perfect === losses.length ? 4 : wins === losses.length ? 3 : wins >= 3 ? 2 : wins ? 1 : 0;
      const target = losses.findIndex(n => wins < losses.length ? n === undefined : n !== 0);
      return { ...boss, losses, wins, perfect, level, target:Math.max(0, target),
        tier:tiers[level], color:colors[level], art:art(boss) };
    });
  }
  function upgrades(before, after) {
    if (!before || !after) return [];
    const previous = trophies(before);
    return trophies(after).filter((item, i) => item.level > previous[i].level);
  }
  function goal(item) {
    if (item.level === 4) return "All six maps cleared without losing HP.";
    if (item.level === 3) return "Mythic needs 6 flawless wins (" + item.perfect + "/6 maps).";
    const remaining = [1, 3, 6][item.level] - item.wins;
    return "Win on " + remaining + (item.wins ? " more" : "") +
      (remaining === 1 ? " map" : " maps") + " for " + tiers[item.level + 1] + ".";
  }
  function destination(item, map) {
    return "pepe-tower-defense.html?challenge=gauntlet&from=passport&map=" + map + "&trophy=" + item.id;
  }

  // null explicitly clears a trophy. undefined means to consult device storage.
  let temporary;
  function equipped(items = trophies()) {
    let id = temporary;
    if (id === undefined) {
      try { id = host.localStorage.getItem(key); }
      catch { return null; }
    }
    return items.find(item => item.id === id && item.level > 0) || null;
  }
  function equip(id) {
    if (id !== null && !trophies().some(t => t.id === id && t.level > 0)) return false;
    try {
      if (id === null) host.localStorage.removeItem(key);
      else host.localStorage.setItem(key, id);
      temporary = undefined;
    } catch { temporary = id; }
    host.dispatchEvent?.(new host.Event("arcade:trophychange"));
    return true;
  }

  const box = host.document?.getElementById("bossTrophies");
  if (box && records) mount();
  return Object.freeze({key, trophies, upgrades, equipped, equip});

  function mount() {
    const document = host.document;
    const byId = id => document.getElementById(id);
    const query = new URLSearchParams(host.location.search);
    const requested = host.location.hash === "#bossTrophies" ? query.get("trophy") : null;
    let selected = bosses.find(item => item.id === requested)?.id || equipped()?.id || bosses[0].id;
    let chosenMap;
    box.innerHTML = `
      <div class="boss-heading">
        <h3 id="bossCaseTitle"><svg class="icon" aria-hidden="true"><use href="#i-cup"/></svg>Boss trophies</h3>
        <span id="bossCount"></span>
      </div>
      <div id="bossShelf" role="group" aria-labelledby="bossCaseTitle"></div>
      <div id="bossInspect">
        <div class="boss-copy">
          <strong id="bossTarget"></strong>
          <p id="bossTip"></p>
        </div>
        <div class="boss-travel">
          <select id="bossMap" aria-label="View record and choose a battleground"></select>
          <a id="bossPlay"></a>
        </div>
        <div class="boss-actions">
          <button type="button" id="bossEquip">Equip trophy</button>
          <button type="button" id="bossPreview">View card</button>
        </div>
      </div>
      <div class="boss-footer">
        <p id="bossStatus" role="status"></p>
        <button type="button" id="bossRules" aria-expanded="false" aria-controls="bossRanks">Ranks</button>
      </div>
      <div id="bossRanks" hidden>
        <p>Win a trial by completing a counter and stopping the boss. Earn the Crest by clearing all three fights in one Gauntlet.</p>
        <ol></ol>
        <p>Each mark is one map in the order shown above. Glowing green means you lost no HP. Your lifetime records count across seasons.</p>
      </div>`;
    const rules = byId("bossRules");
    const ranks = byId("bossRanks");
    ["Win on 1 map", "Win on 3 maps", "Win on 6 maps", "Flawless on all 6"].forEach((rule, i) => {
      const row = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = tiers[i+1];
      title.style.color = colors[i+1];
      row.append(title, rule);
      ranks.querySelector("ol").append(row);
    });
    rules.addEventListener("click", () => {
      ranks.hidden = !ranks.hidden;
      rules.setAttribute("aria-expanded", String(!ranks.hidden));
    });
    const map = byId("bossMap");
    const play = byId("bossPlay");
    const pin = byId("bossEquip");
    const preview = byId("bossPreview");
    for (const [i, id] of records.maps.entries()) map.add(new Option(mapNames[i], id));
    const buttons = bosses.map(boss => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.trophy = boss.id;
      button.setAttribute("aria-controls", "bossInspect");
      button.innerHTML = `
        <span class="boss-medal" aria-hidden="true"><i></i></span>
        <span class="boss-caption"><strong></strong><b></b><span class="boss-marks" aria-hidden="true"></span></span>
        <span class="boss-pin" hidden aria-hidden="true">✓</span>`;
      button.style.setProperty("--portrait", 'url("' + art(boss) + '")');
      button.querySelector("strong").textContent = boss.name;
      button.querySelector(".boss-marks").innerHTML = "<i></i>".repeat(records.maps.length);
      button.addEventListener("click", () => {
        selected = boss.id;
        chosenMap = null;
        render();
      });
      byId("bossShelf").append(button);
      return button;
    });

    function render() {
      const items = trophies();
      const featured = equipped(items);
      const item = items.find(t => t.id === selected);
      const pinned = selected === featured?.id;
      byId("bossCount").textContent = items.filter(t => t.level).length + " / " + items.length + " collected";
      for (const [i, t] of items.entries()) {
        const button = buttons[i];
        const active = t.id === featured?.id;
        button.setAttribute("aria-pressed", String(t.id === selected));
        button.setAttribute("aria-label", t.name + " · " + t.tier + " · " + t.wins + " of 6 maps" + (active ? " · Equipped" : ""));
        button.dataset.rank = t.tier;
        button.style.setProperty("--metal", t.color);
        button.querySelector("b").textContent = t.tier + " · " + t.wins + "/6";
        button.querySelector(".boss-pin").hidden = !active;
        button.querySelectorAll(".boss-marks i").forEach((mark, n) => {
          const loss = t.losses[n];
          mark.className = loss === 0 ? "perfect" : loss == null ? "" : "won";
        });
      }
      const challenge = item.wave ? "Wave " + item.wave : "Gauntlet";
      byId("bossTarget").textContent = challenge + " · " + goal(item);
      byId("bossTip").textContent = item.tip;
      for (const [i, option] of Array.from(map.options).entries()) {
        const loss = item.losses[i];
        option.textContent = mapNames[i] + " · " + (loss == null ? "Uncleared" : loss === 0 ? "Flawless" : loss + " HP lost");
      }
      map.value = chosenMap || records.maps[item.target];
      play.href = destination(item, map.value);
      play.textContent = item.wave ? "Try wave " + item.wave + " →" : "Play gauntlet →";
      pin.disabled = !item.level;
      pin.textContent = pinned ? "Unequip" : "Equip trophy";
      preview.hidden = !featured || !byId("openCard");
      byId("bossStatus").textContent = (featured ? featured.tier + " " + featured.name + " on your player card." :
        "Choose a trophy to track your next win.") + (temporary === undefined ? "" : " Selection lasts this visit only.");
    }
    map.addEventListener("change", () => {
      chosenMap = map.value;
      play.href = destination(bosses.find(t => t.id === selected), chosenMap);
    });
    pin.addEventListener("click", () => {
      equip(equipped()?.id === selected ? null : selected);
    });
    preview.addEventListener("click", () => byId("openCard").click());
    byId("featuredBoss")?.addEventListener("click", () => {
      selected = equipped()?.id || selected;
      chosenMap = null;
      render();
    });
    host.addEventListener("arcade:trophychange", render);
    host.addEventListener("storage", event => {
      if (event.key !== key && event.key !== records.key && event.key !== null) return;
      if (event.key === key || event.key === null || event.newValue === null) temporary = undefined;
      host.dispatchEvent(new host.Event("arcade:trophychange"));
    });
    host.addEventListener("pageshow", render);
    render();
  }
});
