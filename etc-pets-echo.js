(() => {
  "use strict";
  const key = "emerald-pets-echo-v1";
  const byId = id => document.getElementById(id);
  const dialog = byId("echoGrove");
  const pads = Array.from(dialog.querySelectorAll("[data-note]"));
  const action = byId("echoAction");
  const pause = byId("echoPause");
  const slow = byId("echoSlow");
  const pet = byId("echoPet");
  const steps = byId("echoSteps");
  const arcade = window.EmeraldArcade;
  const pets = window.ArcadePet;
  const lengths = [3, 4, 5, 6, 7];
  let friend, phase, beforePause, round, notes, guesses, score, perfect;
  let timer, feedback, audio, temporary;

  function best() {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* Session fallback. */ }
    if (!Number.isInteger(saved?.best) || saved.best < 0 || saved.best > 25 ||
        !pets.pets.some(item => item.id === saved.pet)) return temporary;
    return temporary?.best > saved.best ? temporary : saved;
  }

  function renderBest() {
    const record = best();
    byId("echoBest").textContent = record
      ? (record === temporary ? "Best this visit" : "Local best") + " · " + record.best + "/25"
      : friend.title;
  }

  function saveBest() {
    const previous = best();
    const improved = !previous || score > previous.best;
    if (improved) temporary = { best:score, pet:friend.id };
    if (temporary && (improved || previous === temporary)) {
      try {
        localStorage.setItem(key, JSON.stringify(temporary));
        temporary = null;
      } catch { /* Display the local result even if storage is blocked. */ }
    }
    renderBest();
    return improved;
  }

  function selectMode(open) {
    const url = new URL(location.href);
    if (open) url.searchParams.set("challenge", "echo");
    else if (url.searchParams.get("challenge") === "echo") url.searchParams.delete("challenge");
    if (url.href === location.href) return;
    try {
      history.replaceState(history.state, "", url);
      window.dispatchEvent(new Event("arcade:modechange"));
    } catch { /* Embedded previews can disable URL updates. */ }
  }

  // Four notes of a major pentatonic scale. Each companion has a voice
  // determined by its sprite column. Every cue also has a number and a name.
  function unlockSound() {
    if (arcade.isMuted() || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") audio.resume().catch(() => {});
    } catch { /* The visual game works without audio. */ }
  }

  function chime(index, missed = false) {
    if (!audio || audio.state !== "running" || arcade.isMuted()) return;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = missed ? "triangle" : "sine";
    oscillator.frequency.value = (missed ? 147 : [392,440,523,659][index]) * (1 + friend.col * .08);
    gain.gain.setValueAtTime(.001, now);
    gain.gain.exponentialRampToValueAtTime(.12, now + .018);
    gain.gain.exponentialRampToValueAtTime(.001, now + .29);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(now + .3);
  }

  function pose(excited) {
    pet.style.backgroundPosition = pets.spritePosition(friend.id, excited);
    pet.classList.toggle("is-singing", excited);
  }

  function quiet() {
    clearTimeout(feedback);
    for (const pad of pads) delete pad.dataset.lit;
    pose(false);
  }

  function light(index, missed, duration) {
    quiet();
    pads[index].dataset.lit = missed ? "miss" : "note";
    pose(!missed);
    chime(index, missed);
    feedback = setTimeout(quiet, duration);
  }

  function message(title, hint) {
    byId("echoCall").textContent = title;
    byId("echoHint").textContent = hint;
  }

  function stats() {
    byId("echoRound").textContent = "Round " + (round + 1) + " / 5";
    byId("echoScore").textContent = score + " / 25";
  }

  function controls(next) {
    phase = next;
    dialog.dataset.phase = phase;
    const listening = phase === "repeat";
    const live = listening || phase === "watch";
    pause.hidden = !live;
    slow.disabled = live || phase === "paused";
    pads.forEach(pad => { pad.disabled = !listening; });
    action.disabled = phase === "watch" || (listening && guesses.length > 0);
    action.textContent = {
      ready:"Start round 1", watch:"Watch the lights", repeat:guesses.length ? "Keep tapping" : "Show again",
      between:"Start round " + (round + 2), done:"Play again", paused:"Resume",
    }[phase];
    if (!action.disabled && !listening) action.focus({preventScroll:true});
  }

  function reset() {
    round = score = perfect = 0;
    notes = [];
    guesses = [];
    steps.replaceChildren();
    quiet();
    stats();
  }

  function open() {
    if (dialog.open || arcade.isPaused()) return;
    const { selected } = pets.load();
    friend = pets.pets.find(item => item.id === selected);
    pet.style.backgroundImage = "url(" + friend.sheet + ")";
    byId("echoName").textContent = friend.name;
    reset();
    renderBest();
    message("Follow the melody", "Watch your pet light up the pads. Repeat the pattern with taps or keys 1–4.");
    steps.textContent = "5 rounds · 25 notes";
    controls("ready");
    dialog.showModal();
    selectMode(true);
  }

  function playCues() {
    const pace = slow.getAttribute("aria-pressed") === "true" ? 1350 : 850 - round * 50;
    let i = 0;
    controls("watch");
    pause.focus({ preventScroll:true });
    steps.replaceChildren(...notes.map(() => document.createElement("span")));
    message("Watch closely", notes.length + " notes to remember");
    function next() {
      if (phase !== "watch" || !dialog.open) return;
      if (i === notes.length) {
        steps.lastElementChild.classList.remove("current");
        controls("repeat");
        message("Your turn", "Tap the " + notes.length + " pads in order. Take your time.");
        pads[0].focus({ preventScroll:true });
        return;
      }
      const index = notes[i];
      message("Note " + (i + 1) + " of " + notes.length, (index + 1) + " · " + pads[index].lastChild.textContent);
      light(index, false, pace * .72);
      for (const step of steps.children) step.classList.remove("current");
      steps.children[i].classList.add("current");
      i++;
      timer = setTimeout(next, pace);
    }
    timer = setTimeout(next, 520);
  }

  function startRound() {
    // Avoid adjacent duplicates so that each cue is visually distinct.
    guesses = [];
    notes = [];
    for (let i = 0; i < lengths[round]; i++) {
      const choices = [0, 1, 2, 3].filter(index => index !== notes.at(-1));
      notes.push(choices[Math.floor(Math.random() * choices.length)]);
    }
    playCues();
  }

  function answer(index) {
    if (!dialog.open || phase !== "repeat" || arcade.isPaused()) return;
    const pos = guesses.length;
    const match = index === notes[pos];
    guesses.push(index);
    if (match) score++;
    stats();
    light(index, !match, 260);
    for (const step of steps.children) step.classList.remove("current");
    const step = steps.children[pos];
    step.dataset.hit = String(match);
    step.textContent = match ? "✓" : "×";
    if (guesses.length < notes.length) {
      controls("repeat");
      message(match ? "In tune!" : "That was " + (notes[pos] + 1), "Next · note " + (pos + 2) + " of " + notes.length);
      return;
    }
    // Reveal expected notes only after the last input. Review is untimed.
    notes.forEach((note, i) => { steps.children[i].textContent = note + 1; });
    const hits = guesses.filter((guess, i) => guess === notes[i]).length;
    if (hits === notes.length) perfect++;
    const review = "Pattern · " + notes.map(note => note + 1).join("  ");
    if (round < lengths.length - 1) {
      message(hits === notes.length ? "Perfect round!" : hits + " of " + notes.length + " notes", review);
      controls("between");
    } else {
      const improved = saveBest();
      window.ArcadeSeasons?.record("echo", score, {perfect});
      message(score === 25 ? "Perfect melody!" : improved ? "New best!" : "Melody complete", "Last " + review.toLowerCase());
      controls("done");
    }
  }

  function suspend() {
    if (!dialog.open || !["watch", "repeat"].includes(phase)) return;
    beforePause = phase;
    clearTimeout(timer);
    quiet();
    controls("paused");
    message("Paused", beforePause === "watch" ? "Resume to hear this pattern from the start." : "Your last tap is saved for this round.");
  }

  action.addEventListener("click", () => {
    if (arcade.isPaused()) arcade.setPaused(false);
    unlockSound();
    if (phase === "paused") {
      if (beforePause === "watch") return playCues();
      controls("repeat");
      message("Your turn", "Continue with note " + (guesses.length + 1) + " of " + notes.length);
      pads[0].focus({preventScroll:true});
    } else if (phase === "repeat" && !guesses.length) playCues();
    else if (phase === "ready" || phase === "between" || phase === "done") {
      if (phase === "done") reset();
      if (phase === "between") round++;
      stats();
      startRound();
    }
  });
  pads.forEach((pad, i) => pad.addEventListener("click", () => answer(i)));
  slow.addEventListener("click", () => slow.setAttribute("aria-pressed", String(slow.getAttribute("aria-pressed") !== "true")));
  pause.addEventListener("click", suspend);
  dialog.addEventListener("keydown", event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
    if (event.repeat && ["Enter", " "].includes(event.key)) return event.preventDefault();
    if (/^[1-4]$/.test(event.key)) {
      event.preventDefault();
      if (!event.repeat) answer(Number(event.key) - 1);
    } else if (event.key.toLowerCase() === "p" && !event.repeat) {
      event.preventDefault();
      if (phase === "paused") action.click();
      else suspend();
    }
  });
  window.addEventListener("emeraldarcade:pause", event => { if (event.detail.paused) suspend(); });
  window.addEventListener("storage", event => {
    if (event.key !== key && event.key !== null) return;
    if (event.newValue === null) temporary = null;
    if (dialog.open) renderBest();
  });
  window.addEventListener("emeraldarcade:reset", () => {
    temporary = null;
    if (dialog.open) dialog.close();
  });
  byId("openEcho").addEventListener("click", open);
  byId("closeEcho").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    clearTimeout(timer);
    quiet();
    selectMode(false);
    if (arcade.isPaused()) arcade.setPaused(false);
    byId("openEcho").focus({preventScroll:true});
  });
  if (new URLSearchParams(location.search).get("challenge") === "echo") open();
})();
