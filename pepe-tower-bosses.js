(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.EmeraldTowerBosses = factory();
})(typeof window !== "undefined" ? window : globalThis, function () {
  "use strict";

  // Each phase belongs to one live enemy. No wall clock, storage or shared cooldowns.
  const windups = {
    warboss: [
      { name: "Stampede", command: "focus", duration: 4, hold: 1.5, hint: "Focus for 1.5s or deal 12% of max HP" },
    ],
    tyrant: [
      { name: "Jade ward", command: "ambush", duration: 4, hold: 1.5, hint: "Ambush for 1.5s or defeat 2 guards" },
    ],
    sovereign: [
      { name: "Crown seal I", command: "focus", duration: 3.5, hold: 1.25, hint: "Focus for 1.25s, then prepare Ambush" },
      { name: "Crown seal II", command: "ambush", duration: 3.5, hold: 1.25, hint: "Ambush for 1.25s inside the circle" },
    ],
  };
  // Index by missed orders. Multipliers are temporary and never alter the base stats.
  const outcomes = {
    warboss: [
      { name: "Staggered", speed: .65, damage: 1, hint: "Rush stopped · 35% slower" },
      { name: "Rush", speed: 1.35, damage: 1, hint: "35% faster · Slow the Warboss" },
    ],
    tyrant: [
      { name: "Exposed", speed: 1, damage: 1.2, hint: "Shield broken · Takes 20% more damage" },
      { name: "Aegis", speed: 1, damage: .75, hint: "Takes 25% less damage" },
    ],
    sovereign: [
      { name: "Crown broken", speed: .8, damage: 1.2, hint: "20% slower · Takes 20% more damage" },
      { name: "Partial", speed: 1, damage: 1, hint: "One seal broken · Surge stopped" },
      { name: "Surge", speed: 1.16, damage: .84, hint: "16% faster · Takes 16% less damage" },
    ],
  };

  function windup(phase, index) {
    const move = windups[phase.kind][index];
    Object.assign(phase, move, { stage: "windup", index, remaining: move.duration,
      speed: 1, damage: 1, progress: 0, success: false, assisted: false });
    return phase;
  }

  function create(kind, heading = 0) {
    if (!Object.hasOwn(windups, kind)) return null;
    return windup({ kind, heading, cycle: 1, stacks: 0, counters: 0 }, 0);
  }

  function credit(phase, amount) {
    if (phase.stage !== "windup" || phase.progress >= 1 || !(amount > 0)) return;
    phase.progress += amount;
    if (phase.progress >= 1 - 1e-9) {
      phase.progress = 1;
      // Credit the final seal immediately, even if a killing hit ends the windup.
      if (!phase.stacks && phase.index === windups[phase.kind].length - 1) phase.counters++;
      phase.hint = phase.kind === "sovereign" && !phase.index
        ? "First seal broken · Ambush next" : phase.stacks ? "One seal broken · Surge stopped" : "Counter ready · Orders free";
    }
  }

  function hit(phase, healthFraction) {
    if (phase.kind === "warboss") credit(phase, healthFraction / .12);
  }

  function guardDown(phase) {
    if (phase.kind === "tyrant") credit(phase, .5);
  }

  function transition(phase) {
    if (phase.stage === "recovery") {
      phase.cycle++;
      phase.stacks = 0;
      windup(phase, 0);
    } else if (phase.stage === "effect") {
      Object.assign(phase, { stage: "recovery", name: "Recovery", remaining: 4, duration: 4,
        hint: "Next up · " + windups[phase.kind][0].name, speed: 1, damage: 1, progress: 0, success: false });
    } else {
      if (phase.progress < 1) phase.stacks++;
      if (phase.index + 1 < windups[phase.kind].length) {
        windup(phase, phase.index + 1);
      } else {
        Object.assign(phase, outcomes[phase.kind][phase.stacks], {
          stage: "effect", remaining: 3, duration: 3, success: phase.stacks === 0,
        });
      }
    }
  }

  // Consume simulation seconds and return travel in seconds at the original
  // speed. Split at boundaries so a fast frame cannot extend a rush or a seal.
  function step(phase, dt, order) {
    let travel = 0;
    while (dt > 0) {
      const elapsed = Math.min(dt, phase.remaining);
      if (phase.command === order) credit(phase, elapsed / phase.hold);
      travel += elapsed * phase.speed;
      dt -= elapsed;
      phase.remaining -= elapsed;
      if (phase.remaining < 1e-9) transition(phase);
    }
    return travel;
  }

  return Object.freeze({ create, hit, guardDown, step });
});
