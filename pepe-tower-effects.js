// Combat accents are painted below enemies and their health bars. Only the
// simulation clock advances them, so pauses and wave speed work like shots.
(() => {
  "use strict";
  const TAU = Math.PI * 2;
  const gold = "#ffdf72", ice = "#8af5ff";
  const bossColors = { warboss: "#ff7553", tyrant: "#4bffad", sovereign: "#dc96ff" };

  function create() {
    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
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
    return { clear, hit, defeat, entrance, step, draw, get reducedMotion() { return !!motion?.matches; } };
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

  window.EmeraldBattleFX = Object.freeze({ create });
})();
