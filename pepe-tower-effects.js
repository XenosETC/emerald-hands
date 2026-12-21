// Combat accents are painted below enemies and their health bars. Only the
// simulation clock advances them, so pauses and wave speed work like shots.
(() => {
  "use strict";
  const TAU = Math.PI * 2;
  const gold = "#ffdf72", ice = "#8af5ff";
  const bossColors = { warboss: "#ff7553", tyrant: "#4bffad", sovereign: "#dc96ff" };

  function create() {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const compact = window.matchMedia?.("(max-width: 800px), (max-height: 500px)");
    const hits = [], defeats = [];
    let arrival = null;
    function clear() {
      hits.length = defeats.length = 0;
      arrival = null;
    }

    function hit(tower, enemy, order) {
      // Coalesce volleys against the same spot. Fast Sunwardens and groups
      // firing at a boss should still leave its silhouette visible.
      if (motion?.matches || enemy.hp <= 0) return;
      if (hits.some(h => h.age < .095 && h.order === order &&
        Math.abs(h.x - enemy.x) < 16 && Math.abs(h.y - enemy.y) < 16)) return;
      if (hits.length === 16) hits.shift();
      hits.push({ x:enemy.x, y:enemy.y, age:0, order, color:tower.color, type:tower.type,
        angle:Math.atan2(enemy.y - tower.y, enemy.x - tower.x),
        radius:enemy.boss ? enemy.size * .42 : enemy.radius + 4, life:tower.type === "hero" ? .17 : .25 });
    }
    function defeat(enemy, order) {
      if (motion?.matches) return;
      if (defeats.length === 12) defeats.shift();
      defeats.push({ x:enemy.x, y:enemy.y, order, age:0, boss:enemy.boss,
        color:enemy.boss ? gold : "#52ffbc", life:enemy.boss ? .72 : .44 });
    }
    function entrance(enemy) {
      if (!motion?.matches) arrival = { x:enemy.x, y:enemy.y, color:bossColors[enemy.kind] || gold, age:0, life:1.1 };
    }
    function step(dt) {
      if (motion?.matches) return clear();
      if (arrival) {
        arrival.age += dt;
        if (arrival.age >= arrival.life) arrival = null;
      }
      for (const events of [hits, defeats]) {
        for (let i = events.length - 1; i >= 0; i--) {
          const e = events[i];
          e.age += dt;
          if (e.age >= e.life) events.splice(i, 1);
        }
      }
    }
    function draw(ctx) {
      if (motion?.matches) return;
      if (arrival) drawEvent(ctx, arrival, drawEntrance);
      for (const h of hits) drawEvent(ctx, h, drawImpact);
      for (const d of defeats) drawEvent(ctx, d, drawDefeat);
    }
    return {
      clear, hit, defeat, entrance, step, draw,
      boss(ctx, enemy) { drawBoss(ctx, enemy, motion?.matches); },
      signal(ctx, enemy) { drawSignal(ctx, enemy, compact?.matches); },
      get reducedMotion() { return !!motion?.matches; },
    };
  }

  function drawEvent(ctx, e, render) {
    const t = e.age / e.life;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.globalAlpha = 1 - t * t;
    render(ctx, e, t);
    ctx.restore();
  }

  // Radial facets share a single path per burst, including the dark edge
  // that keeps small shards readable on pale roads.
  function facet(ctx, angle, radius, length, width) {
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const x = dx * radius, y = dy * radius;
    ctx.moveTo(x + dx * length, y + dy * length);
    ctx.lineTo(x + dy * width, y - dx * width);
    ctx.lineTo(x - dx * length * .6, y - dy * length * .6);
    ctx.lineTo(x - dy * width, y + dx * width);
    ctx.closePath();
  }
  function paint(ctx, color) {
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#03191cca";
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.fill();
  }
  function orderFlash(ctx, order, r) {
    // Gold crosshair prongs close on a focused hit. The two cyan sides
    // pinch together on an ambush hit, echoing the road zone.
    const focus = order === "focus";
    ctx.beginPath();
    for (let i = 0; i < (focus ? 4 : 2); i++) {
      ctx.moveTo(r, 0);
      ctx.lineTo(r + 11, -8);
      ctx.lineTo(r + 8, 0);
      ctx.lineTo(r + 11, 8);
      ctx.closePath();
      ctx.rotate(focus ? TAU / 4 : TAU / 2);
    }
    paint(ctx, focus ? gold : ice);
  }
  function drawImpact(ctx, h, t) {
    const spread = t * (2 - t), radius = h.radius + spread * 19;
    if (h.order) orderFlash(ctx, h.order, h.radius + 23 - 17 * spread);
    ctx.beginPath();
    switch (h.type) {
      case "archer":
      case "ballista":
        for (let i = -1; i <= 1; i++)
          facet(ctx, h.angle + .34 * i, radius + spread * 14, i ? 9 : 19, h.type === "ballista" ? 5 : 3);
        break;
      case "alchemist":
        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5, r = (4 + i % 3) * (1 - t * .6);
          const x = Math.cos(a) * radius, y = Math.sin(a) * radius - 15 * t;
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, TAU);
        }
        break;
      case "mage":
        for (let i = 0; i < 3; i++) facet(ctx, h.angle + spread + TAU * i / 3, radius, 11, 7);
        break;
      case "relic":
        for (let i = 0; i < 8; i++) facet(ctx, h.angle + i * TAU / 8, radius + spread * 14, i % 2 ? 9 : 17, 5);
        break;
      case "shard":
        for (let i = 0; i < 6; i++) facet(ctx, i * TAU / 6, radius, 13, 4);
        break;
      default: {
        const rays = h.type === "hero" ? 6 : 4;
        for (let i = 0; i < rays; i++) {
          const length = h.type === "hero" && i % 2 === 0 ? 22 : 11;
          facet(ctx, h.angle + .4 + i * TAU / rays, radius, length, 3.5);
        }
      }
    }
    paint(ctx, h.color);
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = "#f5ffebc0";
    ctx.stroke();
  }
  function drawDefeat(ctx, d, t) {
    if (d.order && t < .5) orderFlash(ctx, d.order, 20 + 44 * t);
    const count = d.boss ? 12 : 6;
    const spread = t * (2 - t) * (d.boss ? 84 : 41);
    ctx.translate(0, -4 * t * (1 - t) * (d.boss ? 54 : 26));
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const scale = (d.boss ? 1.6 : 1) * (1 - t * .65);
      facet(ctx, i * TAU / count + d.x * .03, 9 + spread * (i % 2 ? .76 : 1), 10 * scale, 5 * scale);
    }
    paint(ctx, d.color);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#efffff";
    ctx.stroke();
  }
  function drawEntrance(ctx, e, t) {
    const radius = 56 + 44 * t * (2 - t);
    ctx.rotate(t * .9);
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const angle = i * TAU / 12;
      facet(ctx, angle, radius, i % 3 ? 9 : 22, i % 3 ? 4 : 10);
      ctx.moveTo(radius * Math.cos(angle + .1), radius * Math.sin(angle + .1));
      ctx.arc(0, 0, radius, angle + .1, angle + .42);
    }
    paint(ctx, e.color);
    ctx.lineWidth = 2;
    ctx.strokeStyle = gold;
    ctx.stroke();
    // A counter-rotating inner seal opens as the boss exits the portal.
    ctx.rotate(-t * 1.8);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = i * TAU / 4;
      const inner = radius - 10;
      ctx.moveTo(inner * Math.cos(a + .18), inner * Math.sin(a + .18));
      ctx.arc(0, 0, inner, a + .18, a + 1.39);
    }
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  const dark = "#071018", countered = "#7affc9";
  function phaseColor(phase) {
    if (phase.stage === "windup") {
      if (phase.progress >= 1) return countered;
      return phase.command === "focus" ? gold : ice;
    }
    if (phase.success) return countered;
    return phase.stacks === 1 && phase.kind === "sovereign" ? "#dfb5ff" : "#ff9873";
  }

  // Resolve the boss seal from this tick's snapshot. Pausing or loading a
  // different map cannot leave a delayed strike or a second countdown.
  function drawBoss(ctx, enemy, calm) {
    const p = enemy.bossPhase;
    if (!p) return;
    const fraction = Math.max(0, Math.min(1, p.remaining / p.duration));
    const elapsed = 1 - fraction;
    const active = p.stage === "effect";
    const windup = p.stage === "windup";
    const accent = bossColors[p.kind];
    const color = phaseColor(p);
    const r = enemy.size / 2;
    ctx.save();
    ctx.translate(enemy.x, enemy.y);
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.fillStyle = "#020e1a85";
    ctx.fill();

    // Saw teeth, shield facets and a jeweled crown stay distinct in grayscale.
    ctx.save();
    const wedgeCount = p.kind === "tyrant" ? 6 : p.kind === "sovereign" ? 12 : 8;
    const angle = TAU / wedgeCount;
    const drift = calm || !windup ? 0 : elapsed * angle;
    ctx.rotate(drift);
    ctx.beginPath();
    for (let i = 0; i < wedgeCount; i++) {
      if (p.kind === "warboss") {
        ctx.moveTo(r - 6, -18);
        ctx.lineTo(r + 19, -5);
        ctx.lineTo(r - 1, 4);
        ctx.lineTo(r - 6, 19);
      } else if (p.kind === "tyrant") {
        const edge = r * .87;
        ctx.moveTo(edge - 7, -r * .42);
        ctx.lineTo(edge + 7, -r * .42);
        ctx.lineTo(r + 15, 0);
        ctx.lineTo(edge + 7, r * .42);
        ctx.lineTo(edge - 7, r * .42);
      } else {
        facet(ctx, 0, r - 1, i % 3 ? 10 : 21, i % 3 ? 6 : 12);
      }
      ctx.closePath();
      ctx.rotate(angle);
    }
    const tint = active && p.success ? countered : accent;
    const bevel = ctx.createRadialGradient(0, 0, r - 14, 0, 0, r + 21);
    bevel.addColorStop(0, "#07131b");
    bevel.addColorStop(.38, tint);
    bevel.addColorStop(.51, "#fffbd7");
    bevel.addColorStop(.69, tint);
    bevel.addColorStop(1, "#251730");
    paint(ctx, bevel);
    ctx.strokeStyle = "#fff7afcd";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    if (windup) {
      // Either half shows the full countdown, even as the boss enters from
      // the edge. The player's hold fills independently in the action chip.
      ctx.beginPath();
      ctx.arc(0, 0, 104, 0, TAU);
      ctx.lineWidth = 14;
      ctx.strokeStyle = dark;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 104, -TAU / 4 - Math.PI * fraction, -TAU / 4 + Math.PI * fraction);
      ctx.strokeStyle = fraction < .25 && p.progress < 1 ? "#ff785a" : color;
      ctx.lineWidth = 8;
      ctx.stroke();
    } else if (active) {
      // One expanding impact, then the lasting effect. A counter splits the
      // seal. Rush and Surge point down the actual lane, including forks.
      if (!calm && elapsed < .22) {
        const wave = elapsed / .22;
        ctx.beginPath();
        ctx.arc(0, 0, r + wave * 78, 0, TAU);
        ctx.lineWidth = 13 * (1 - wave);
        ctx.strokeStyle = color;
        ctx.stroke();
      }
      if (p.success || p.kind === "tyrant") {
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const gap = p.success ? .38 : .05;
          ctx.moveTo(103 * Math.cos(gap), 103 * Math.sin(gap));
          ctx.arc(0, 0, 103, gap, TAU / 4 - gap);
          ctx.rotate(TAU / 4);
        }
        ctx.lineWidth = 14;
        ctx.strokeStyle = dark;
        ctx.stroke();
        ctx.lineWidth = 8;
        ctx.strokeStyle = p.success ? countered : accent;
        ctx.stroke();
      } else if (p.kind === "warboss" || p.stacks === 2) {
        ctx.rotate(p.heading);
        ctx.beginPath();
        const lead = calm ? 0 : 12 * (elapsed * 4 % 1);
        for (const x of [r + 34 + lead, r + 58 + lead]) {
          ctx.moveTo(x - 18, -24);
          ctx.lineTo(x, 0);
          ctx.lineTo(x - 18, 24);
        }
        ctx.lineWidth = 15;
        ctx.strokeStyle = dark;
        ctx.stroke();
        ctx.lineWidth = 9;
        ctx.strokeStyle = accent;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Keep the cue below the sprite unless the road hugs the bottom edge.
  // Clamp its horizontal bounds at the portal and relic.
  function drawSignal(ctx, enemy, compact) {
    const p = enemy.bossPhase;
    if (!p || p.stage === "recovery") return;
    const windup = p.stage === "windup";
    const ready = windup && p.progress >= 1;
    const color = phaseColor(p);
    const title = windup ? p.command.toUpperCase() : p.name === "Crown broken" ? "BROKEN" : p.name.toUpperCase();
    const scale = compact ? 1.5 : 1;
    const half = 90 * scale;
    const x = Math.max(half + 8, Math.min(ctx.canvas.width - half - 8, enemy.x));
    const offset = 114 + 25 * scale;
    const y = enemy.y + offset + 34 * scale > ctx.canvas.height ? enemy.y - offset : enemy.y + offset;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.roundRect(-90, -25, 180, windup ? 52 : 42, 10);
    ctx.fillStyle = dark;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.font = "900 29px Arial";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = color;
    ctx.fillText(title, ready ? 12 : 0, -3, ready ? 131 : 164);
    if (windup) {
      ctx.fillStyle = "#305059";
      ctx.fillRect(-80, 15, 160, 7);
      ctx.fillStyle = color;
      ctx.fillRect(-80, 15, 160 * p.progress, 7);
      if (ready) {
        ctx.beginPath();
        ctx.moveTo(-78, -4);
        ctx.lineTo(-70, 4);
        ctx.lineTo(-57, -11);
        ctx.lineWidth = 5;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  window.EmeraldBattleFX = Object.freeze({ create });
})();
