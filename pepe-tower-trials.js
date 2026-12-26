(() => {
  "use strict";
  const encounters = {
    warboss: { wave:20, name:"Goblin Warboss", tip:"Focus or deal 12% damage to halt the charge." },
    tyrant: { wave:35, name:"Jade Tyrant", tip:"Ambush or defeat two guards to break the ward." },
    sovereign: { wave:50, name:"Relic Sovereign", tip:"Focus on seal I, then Ambush on seal II." },
  };
  const byId = id => document.getElementById(id);
  const menu = byId("trialMenu");
  const intel = byId("bossIntel");
  const counter = byId("bossCounter");
  const action = counter.querySelector("b");
  const time = counter.querySelector("time");
  const portrait = kind => "assets/pepe-tower-defense/" + kind + "-trial-v1.webp";
  const gauntletButton = byId("startGauntlet");
  const picker = byId("trialMapChoice");
  const shortName = map => map.name.split(" · ").at(-1);
  let continuation = null;

  function mount(map, start, startGauntlet, chooseMap) {
    for (const item of window.EmeraldTowerMaps.maps) picker.add(new Option(shortName(item), item.id));
    picker.addEventListener("change", () => {
      if (continuation || !chooseMap(picker.value)) {
        picker.value = map().id;
        return;
      }
      if (new URLSearchParams(location.search).get("challenge") === "gauntlet") {
        window.ArcadeChallenges?.selectMode("gauntlet", map().id);
      }
      show(map());
    });
    byId("openTrials").addEventListener("click", () => show(map()));
    byId("closeTrials").addEventListener("click", () => menu.close());
    gauntletButton.addEventListener("click", () => {
      menu.close();
      startGauntlet(continuation);
    });
    for (const [kind, boss] of Object.entries(encounters)) {
      const card = document.createElement("button");
      card.type = "button";
      card.dataset.trial = boss.wave;
      card.dataset.kind = kind;
      card.innerHTML = `<img alt="" src="${portrait(kind)}"><small>Wave ${boss.wave}</small>
        <strong>${boss.name}</strong><span>${boss.tip}</span><b></b>`;
      card.addEventListener("click", () => {
        if (continuation) return gauntletButton.click();
        menu.close();
        start(boss.wave);
      });
      byId("trialCards").append(card);
    }
  }

  function bestLoss(lost) {
    return lost === 0 ? "Flawless" : lost + " HP lost";
  }

  // One win can promote both a boss and the six-HP Gauntlet Crest. Keep
  // players in their current run between fights, even on a new unlock.
  function showTrophies(output, previous, records) {
    const trophies = window.ArcadeBossTrophies?.upgrades(previous, records);
    if (!trophies?.length) return;
    const canVisit = !continuation && !records.temporary;
    const award = document.createElement(canVisit ? "a" : "span");
    award.id = "trialTrophy";
    const names = trophies.map(t => t.tier + " " + t.name).join(" + ");
    award.textContent = "★ " + names + (records.temporary ? " · This visit" : canVisit ? " · View →" : "");
    if (canVisit) award.href = "index.html?trophy=" + trophies.at(-1).id + "#bossTrophies";
    output.append(award);
  }

  function show(map, result, previous) {
    const records = window.ArcadeChallenges?.snapshot();
    const best = records?.trials[map.id] ?? {};
    const total = Object.values(records?.trials ?? {}).reduce((n, row) => n + Object.keys(row).length, 0);
    const gauntletBest = records?.gauntlets[map.id];
    const run = result?.gauntlet;
    continuation = run && result.passed && !run.won ? run : null;
    picker.disabled = !!continuation;
    picker.value = map.id;
    for (const option of picker.options) {
      const won = records?.gauntlets[option.value];
      const count = Object.keys(records?.trials[option.value] ?? {}).length;
      const extra = won == null ? "" : won === 0 ? " · Flawless" : " · Gauntlet cleared";
      option.textContent = shortName(window.EmeraldTowerMaps.get(option.value)) + " · " + count + "/3" + extra;
    }
    byId("trialMap").textContent = shortName(map) + " · " + Object.keys(best).length + "/3";
    byId("trialTally").textContent = total + " / 18 trials cleared " + (records && !records.temporary ? "on this device" : "this visit");
    byId("trialTitle").textContent = continuation ? "Boss Gauntlet" : run ? (run.won ? "Gauntlet cleared" : "Gauntlet lost") : "Boss Trials";
    byId("closeTrials").textContent = continuation ? "End run" : "Back to maps";
    byId("trialGoal").hidden = !!result;
    menu.setAttribute("aria-describedby", result ? "trialOutcome" : "trialGoal");
    byId("gauntletHeading").textContent = continuation
      ? `Round ${run.rounds.length + 1} of 3 · ${run.hp} HP left`
      : "Boss Gauntlet" + (gauntletBest === undefined ? "" : " · Best " + bestLoss(gauntletBest));
    byId("gauntletRule").textContent = continuation
      ? "Fresh towers and 500 shards. Counter once and stop the next boss."
      : "Three fights. Six shared HP. One loss ends the run.";
    gauntletButton.textContent = continuation ? "Next fight" : run ? "Retry gauntlet" : "Start gauntlet";
    for (const [index, card] of Array.from(byId("trialCards").children).entries()) {
      const hp = best[card.dataset.trial];
      const round = run?.rounds[index];
      const next = continuation && continuation.rounds.length === index;
      card.disabled = !!run && !next;
      card.classList.toggle("next-fight", !!next);
      card.querySelector("b").textContent = !run ? (hp === undefined ? "Practice" : "✓ " + bestLoss(hp))
        : round ? (round.passed ? "✓ " + bestLoss(round.lost) : "Defeat")
        : next ? "Next fight" : "Round " + (index+1);
    }
    const output = byId("trialOutcome");
    output.hidden = !result;
    if (result) {
      output.dataset.passed = result.passed;
      const verdict = result.passed ? (run ? "Round cleared" : "Trial cleared")
        : result.breached ? "Boss breached" : run?.hp === 0 ? "Relic destroyed" : "Boss down, counter missed";
      const counters = run ? run.rounds.reduce((sum, fight) => sum + fight.counters, 0) : result.counters;
      const lost = run ? run.rounds.reduce((sum, fight) => sum + fight.lost, 0) : result.lost;
      const outcome = run?.won ? "All three bosses defeated" : verdict + " · Wave " + result.wave;
      output.textContent = `${outcome} · ${counters} full counter${counters === 1 ? "" : "s"} · ${lost} HP lost`;
      if (result.passed) showTrophies(output, previous, records);
    }
    if (!menu.open) menu.showModal();
    menu.scrollTop = 0;
    if (run) gauntletButton.focus({ preventScroll:true });
    // A link from the case points out the right trial but never auto-starts it.
    const requested = new URLSearchParams(location.search).get("trophy");
    const buttons = [gauntletButton, ...byId("trialCards").children];
    for (const button of buttons) {
      const target = !result && requested === (button === gauntletButton ? "gauntlet" : button.dataset.kind);
      button.classList.toggle("trophy-target", target);
      if (target && document.activeElement !== picker) button.focus();
    }
  }

  function label(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  function update(state, plan, boss, speed, practice) {
    const kind = plan.majorBoss;
    const info = encounters[kind];
    const resolved = state.waveActive && !boss && state.waveSpawnTotal - state.spawnLeft > plan.bossIndex;
    const hidden = !state.playing || !info || resolved || state.wave > 50;
    if (intel.hidden !== hidden) intel.hidden = hidden;
    if (hidden) return;
    if (intel.dataset.kind !== kind) {
      intel.dataset.kind = kind;
      byId("bossPortrait").src = portrait(kind);
    }
    const phase = boss?.bossPhase;
    const hp = boss ? Math.max(0, boss.hp / boss.maxHp) : 1;
    const title = phase ? phase.name + " · " + Math.ceil(hp * 100) + "%" : info.name;
    const mark = plan.gauntlet ? (plan.gauntlet.rounds.length+1) + "/3 " + (plan.counters ? "✓ " : "· ")
      : practice ? (plan.counters ? "✓ " : "Trial · ") : "";
    label(byId("bossIdentity"), mark + title);
    byId("bossVitality").value = hp;
    const hint = phase?.hint ?? info.tip;
    label(byId("bossInstruction"), phase && speed > 1
      ? hint.replace(phase.hold + "s", (phase.hold / speed) + "s") : hint);
    if (counter.hidden !== !phase) counter.hidden = !phase;
    if (!phase) return;

    const winding = phase.stage === "windup";
    const ready = winding && phase.progress >= 1;
    const command = phase.command === "focus" ? "Focus (F)" : "Ambush (Z)";
    label(action, winding ? (ready ? "Locked ✓" : command) : phase.stage === "recovery" ? "Next" : "Effect");
    label(time, (Math.ceil(phase.remaining * 10 / speed) / 10).toFixed(1) + "s");
    byId("bossCharge").value = winding ? phase.progress : phase.remaining / phase.duration;
    const disabled = !winding || ready || Boolean(window.EmeraldArcade?.isPaused?.());
    if (counter.disabled !== disabled) counter.disabled = disabled;
  }
  window.EmeraldTrials = { mount, update, show };
})();
