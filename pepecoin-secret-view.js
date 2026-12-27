(() => {
  "use strict";
  const themes = {
    stormwire: { glow:"#6ceeff", dark:"#123355" },
    moonwell: { glow:"#efafff", dark:"#30184e" },
    emberfall: { glow:"#ffb75e", dark:"#541e23" },
  };
  for (const [id, theme] of Object.entries(themes)) {
    theme.art = new Image();
    theme.art.src = "assets/pepecoin-run/" + id + "-v1.webp";
  }
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tau = Math.PI * 2;
  const gold = "#ffdc72";
  const hud = document.getElementById("secretHUD");
  const lights = document.getElementById("secretLights").children;
  const meter = document.getElementById("secretDistance");
  const handoff = document.getElementById("sprintHandoff");
  const pace = document.getElementById("ghostPace");

  function versus(delta) {
    return delta > 0 ? "+" + delta : delta < 0 ? String(delta) : "Even";
  }

  function update(active, sprint) {
    if (hud.hidden && !active) return;
    if (sprint?.handoff) {
      if (handoff.hidden) {
        const previous = sprint.results.at(-1);
        handoff.hidden = false;
        handoff.style.setProperty("--branch", themes[active.route.id].glow);
        handoff.querySelector("small").textContent = previous.route.name + " · " + previous.collected + "/5";
        handoff.querySelector("strong").textContent = "Next · " + active.route.name;
        handoff.querySelector("p").textContent = active.route.tip;
      }
      handoff.querySelector("progress").value = 1 - sprint.handoff / 2;
    } else if (!handoff.hidden) handoff.hidden = true;
    if (!active || hud.hidden || hud.dataset.route !== active.route.id) {
      hud.hidden = !active;
      document.body.toggleAttribute("data-secret-active", !!active);
      if (!active) return;
      delete hud.dataset.checked;
      hud.dataset.route = active.route.id;
      hud.style.setProperty("--branch", themes[active.route.id].glow);
      hud.parentElement.style.setProperty("--branch-sky", "url(" + themes[active.route.id].art.src + ")");
      const prefix = sprint ? (sprint.results.length + 1) + "/3 · " : "";
      document.getElementById("secretName").textContent = prefix + active.route.name;
      pace.hidden = !sprint?.ghost;
    }
    const total = active.collected + active.misses;
    if (hud.dataset.checked !== String(total)) {
      hud.dataset.checked = total;
      document.getElementById("secretGoal").textContent = sprint ? (sprint.total + active.collected) + " / 15"
        : active.collected >= active.route.goal
        ? "Cleared · " + active.collected + "/5" : active.collected + " / 4 to clear";
      active.points.forEach((point, i) => { lights[i].dataset.status = point.status; });
      if (sprint?.ghost) {
        const checked = sprint.results.length * active.points.length + total;
        const other = sprint.ghost.hits.slice(0, checked).reduce((sum, n) => sum + n, 0);
        const delta = sprint.total + active.collected - other;
        pace.textContent = "Best · " + versus(delta);
        pace.dataset.pace = delta > 0 ? "ahead" : delta < 0 ? "behind" : "even";
      }
    }
    meter.value = active.distance / active.route.length;
  }

  function report(sprint, finished) {
    const dialog = document.getElementById("sprintReport");
    const cards = document.getElementById("sprintBreakdown");
    const record = window.ArcadeChallenges?.snapshot();
    document.getElementById("sprintTitle").textContent = !finished ? "Sprint stopped"
      : sprint.total === 15 ? "Perfect sprint!" : "Sprint complete";
    document.getElementById("sprintTotal").textContent = finished
      ? sprint.total + " / 15 crystals" : sprint.results.length + " / 3 routes finished";
    document.getElementById("sprintBest").textContent = !finished ? "No sprint total saved"
      : record?.sprint == null ? "" : (record.temporary ? "Best this visit" : "Local best") + " · " + record.sprint + "/15";
    cards.replaceChildren();
    window.EmeraldSecrets.routes.forEach((route, index) => {
      const result = sprint.results[index];
      const card = document.createElement("li");
      const score = result ? result.collected + "/5" : "—";
      let note = result ? result.collected === 5 ? "Perfect" : result.cleared ? "Cleared" : "Try for four"
        : index === sprint.results.length ? "Unfinished" : "Not played";
      if (result && sprint.ghost) {
        const previous = sprint.ghost.hits.slice(index*5, index*5+5).reduce((sum, n) => sum+n, 0);
        note = versus(result.collected - previous) + " vs best";
      }
      card.style.setProperty("--branch", themes[route.id].glow);
      card.innerHTML = `<img alt="" src="${themes[route.id].art.src}">
        <strong>${route.name}</strong><small>${note}</small><b>${score}</b>`;
      cards.append(card);
    });
    document.getElementById("openAtlas").focus({preventScroll:true});
    dialog.showModal();
    dialog.scrollTop = 0;
  }

  function circle(ctx, x, y, radius, fill, stroke, width = 2) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, tau);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
  }

  function polygon(ctx, fill, ...points) {
    ctx.beginPath();
    ctx.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  function arrows(ctx, x, y, ready) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = "#000";
    ctx.shadowBlur = 7;
    for (let i = 0; i < 2; i++) {
      polygon(ctx, ready ? "#fff" : gold, -28,-5, 0,-22, 28,-5, 28,6, 0,-10, -28,6);
      ctx.translate(0, -19);
    }
    ctx.restore();
  }

  function caption(ctx, text, x, y, tint) {
    ctx.save();
    ctx.font = "900 26px system-ui";
    ctx.textAlign = "center";
    ctx.lineWidth = 7;
    ctx.strokeStyle = "#02121b";
    ctx.lineJoin = "round";
    ctx.strokeText(text, x, y);
    ctx.fillStyle = tint;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  // The aperture previews the actual branch. Its center is the collision center.
  function gate(ctx, g, elapsed) {
    const { art, glow, dark } = themes[g.route.id];
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.shadowColor = glow;
    ctx.shadowBlur = 24;
    circle(ctx, 0, 0, 74, dark, glow, 8);
    ctx.shadowBlur = 0;
    if (art.naturalWidth) {
      ctx.save();
      ctx.clip();
      ctx.drawImage(art, -144, -72, 288, 144);
      ctx.restore();
    }
    circle(ctx, 0, 0, 68, null, "#fffee5", 3);
    circle(ctx, 0, 0, 83, null, gold);
    if (!calm.matches) ctx.rotate(elapsed * .6);
    for (let i = 0; i < 8; i++) {
      polygon(ctx, i % 2 ? gold : "#fff", -7,-81, 0,-101, 7,-81, 0,-73);
      ctx.rotate(tau / 8);
    }
    ctx.restore();
    caption(ctx, g.route.name.toUpperCase(), g.x, g.y - 108, gold);
    arrows(ctx, g.takeoffX, g.takeoffY - 12, g.ready);
    if (g.ready) caption(ctx, "JUMP", g.takeoffX, g.takeoffY - 108, "#fff");
  }

  function landscape(ctx, theme, progress) {
    const { art, glow, dark } = theme;
    const { width, height } = ctx.canvas;
    ctx.fillStyle = dark;
    ctx.fillRect(0, 0, width, height);
    if (art.naturalWidth) {
      const w = 2 * height;
      const pan = calm.matches ? .5 : .2 + progress * .6;
      ctx.drawImage(art, (width - w) * pan, 0, w, height);
    }
    const shade = ctx.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, "#000714b0");
    shade.addColorStop(.43, "#00071438");
    shade.addColorStop(1, "#000714b0");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    const drift = calm.matches ? 0 : progress * 480;
    ctx.fillStyle = glow;
    for (let i = 1; i < 52; i++) {
      const x = (width + i * 179 - drift * (1 + i % 3) / 3) % width;
      const y = (i * i * 67 + height - drift / 2) % height;
      ctx.fillRect(x, y, i % 3 + 1, i % 3 + 1);
    }
  }

  function rail(ctx, start, end, y, direction, theme) {
    ctx.save();
    ctx.translate(start, y);
    ctx.scale(1, direction);
    const w = end - start;
    const { dark, glow } = theme;
    polygon(ctx, "#07111e", 0,0, w,0, w,25, w-22,48, 22,48, 0,25);
    polygon(ctx, dark, 0,0, w,0, w-20,22, 20,22);
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,w,5);
    ctx.fillRect(23,37,w-46,2);
    for (let n = 30; n < w - 18; n += 62) {
      polygon(ctx, glow, n-5,13, n,8, n+5,13, n,18);
    }
    ctx.restore();
  }

  function vent(ctx, x, y, direction) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, direction);
    polygon(ctx, "#f96721", -47,540, -33,31, -17,8, 0,0, 22,9, 35,42, 47,540);
    polygon(ctx, "#260e1b", -44,540, -29,32, -15,14, 0,35, 17,18, 31,45, 43,540);
    polygon(ctx, "#81212a", -29,32, -15,14, -13,103, 2,130, -22,238);
    polygon(ctx, "#ffae37", 17,18, 7,90, 15,110, 0,177, 22,106, 13,89);
    polygon(ctx, "#fff3ad", -22,14, -13,4, 0,0, 22,9, 10,15, 0,6);
    ctx.restore();
  }

  function crystal(ctx, x, y, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = "#37ffc2";
    ctx.shadowBlur = 20;
    circle(ctx, 0, 0, 43, "#001826c7", gold, 3);
    ctx.shadowBlur = 0;
    polygon(ctx, "#f6ffe9", 0,-34, 22,-3, 0,34, -22,-3);
    polygon(ctx, "#04ffbf", 0,-30, 18,-3, 0,29, -18,-3);
    polygon(ctx, "#007c78", -18,-3, 0,2, 18,-3, 0,29);
    polygon(ctx, "#a4ffdf", 0,-30, 0,2, -18,-3);
    polygon(ctx, "#26e7e0", 0,2, 18,-3, 0,29);
    ctx.rotate(time);
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(-2,-53,4,13);
      ctx.rotate(tau / 4);
    }
    ctx.restore();
  }

  function drawGhost(ctx, path, active, x) {
    const stride = active.route.length / (path.length - 1);
    const at = active.distance / stride;
    const i = Math.min(path.length - 2, Math.floor(at));
    const y = path[i] + (path[i+1] - path[i]) * (at - i);
    // A short preview shows the timing of the player's previous jump. Leave
    // the real coin and all collectible crystals in the foreground.
    ctx.save();
    ctx.strokeStyle = "#b9f7ffbf";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.setLineDash([3, 12]);
    ctx.beginPath();
    for (let j = Math.max(0, i-3); j <= Math.min(i+7, path.length-1); j++) {
      ctx.lineTo(x + (j-at)*stride, path[j]);
    }
    ctx.stroke();
    if (Math.abs(y-active.y) > 48) {
      ctx.setLineDash([9, 6]);
      circle(ctx, x, y, 30, "#85e5ff2e", "#e4ffffdb", 4);
      ctx.setLineDash([]);
      circle(ctx, x, y, 20, null, "#abefffaa", 2);
    }
    ctx.restore();
  }

  function draw(ctx, active, player, offset, coin, sprint) {
    const { route, distance, floor, ceiling, points } = active;
    const theme = themes[route.id];
    const time = calm.matches ? 0 : distance / route.speed;
    ctx.save();
    landscape(ctx, theme, distance / route.length);
    ctx.translate(-offset, 0);
    const origin = player.x - distance;
    if (sprint?.ghost && !calm.matches) drawGhost(ctx, sprint.ghost.path[sprint.results.length], active, player.x);
    if (route.id === "moonwell") {
      for (const side of [1,-1]) rail(ctx, origin-340, origin+route.length+840, side === 1 ? floor : ceiling, side, theme);
    }
    let left = origin - 340;
    for (const point of points) {
      const x = origin + point.x;
      if (route.id === "stormwire") {
        rail(ctx, left, x-68, floor, 1, theme);
        left = x+68;
        arrows(ctx, x-140, floor-12, Math.abs(point.x-distance-140) < 45);
      }
      if (x < offset-90 || x > ctx.canvas.width+offset+90) continue;
      if (route.id === "emberfall") {
        vent(ctx, x, point.y-112, -1);
        vent(ctx, x, point.y+112, 1);
      }
      if (point.status === "pending") crystal(ctx, x, point.y, time);
    }
    if (route.id === "stormwire") rail(ctx, left, origin+route.length+950, floor, 1, theme);
    if (route.length - distance < ctx.canvas.width) {
      const x = origin + route.length;
      ctx.fillStyle = "#ffdf8344";
      ctx.fillRect(x-5, ceiling, 10, floor-ceiling);
      const next = sprint && window.EmeraldSecrets.routes[sprint.results.length+1];
      caption(ctx, !sprint ? "RETURN" : next ? next.name.toUpperCase() : "FINISH", x, ceiling-10, gold);
    }
    const y = active.y;
    const x = player.x;
    if (!calm.matches) {
      for (let i = 1; i <= 7; i++) {
        const traceY = y - Math.sign(active.vy) * Math.min(22, Math.abs(active.vy) * .04) * i * .5;
        circle(ctx, x-25-14*i, traceY, 17-2*i, i % 2 ? theme.glow + "8a" : "#ffdf8a99");
      }
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = gold;
    ctx.shadowBlur = 19;
    circle(ctx, 0, 0, 42, "#035c49", "#fff4b5", 5);
    ctx.shadowBlur = 0;
    ctx.clip();
    if (!calm.matches) ctx.rotate(distance / 42);
    if (coin.naturalWidth) {
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(coin, 120,120,784,784, -42,-42,84,84);
    }
    ctx.restore();
    if (active.feedback > 0) {
      const hit = active.last.status === "hit";
      caption(ctx, hit ? "+1" : "Miss", x, y < 270 ? y+85 : y-65, hit ? "#70ffcd" : "#ffd4b0");
    }
    ctx.restore();
  }

  // Follow the recorded arc. A new color joins the wake on each clear.
  function trail(ctx, samples, distance, player, results) {
    const earned = results.filter(result => result.cleared);
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    earned.forEach(({route}, i) => {
      const tint = themes[route.id].glow;
      const offset = (i - (earned.length - 1) / 2) * 14;
      const ribbon = ctx.createLinearGradient(player.x-200, 0, player.x-24, 0);
      ribbon.addColorStop(0, tint + "00");
      ribbon.addColorStop(.6, tint);
      ribbon.addColorStop(1, "#fff6d9");
      ctx.strokeStyle = ribbon;
      ctx.shadowColor = tint;
      ctx.shadowBlur = 9;
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (const sample of samples) {
        const gap = distance - sample.distance;
        ctx.lineTo(player.x-gap, sample.y + offset * (1+gap/320));
      }
      ctx.lineTo(player.x, player.y+offset);
      ctx.stroke();
    });
    ctx.restore();
  }

  window.EmeraldSecretView = { draw, gate, update, trail, report };
})();
