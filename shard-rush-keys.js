(function (root) {
  "use strict";

  // Each row drops together. Judge it once at the rail, even if the player
  // crossed several lanes on the way there. Times are on the 120 Hz clock.
  const duration = 30;
  const unlock = 16;
  const rail = 570;
  const storageKey = "shard-rush-keys-v1";
  const route = [
    [2, 3], [1, 2], [3, 1], [4, 3],
    [2, 3, 4], [0, 1, 2], [3, 0, 2], [1, 2, 3],
    [4, 0, 1, 3], [0, 1, 3, 4], [3, 0, 2, 4], [1, 0, 2, 3],
  ];
  const laneX = lane => 128 + lane * 256;
  let arrival = 0;
  const rounds = route.map(([key, ...traps], index) => {
    const wave = Math.floor(index / 4);
    const ticks = [360, 300, 210][wave];
    arrival += ticks;
    return Object.freeze({
      x: laneX(key), traps: traps.map(laneX), wave: wave + 1,
      start: arrival - ticks, end: arrival, center: [46, 36, 28][wave],
    });
  });
  const maximum = rounds.length * 2;

  function points(round, x) {
    const distance = Math.abs(round.x - x);
    if (distance <= round.center) return 2;
    if (distance <= 78) return 1;
    return round.traps.some(trap => Math.abs(trap - x) <= 78) ? -1 : 0;
  }

  function best(storage) {
    try {
      const raw = storage.getItem(storageKey);
      if (typeof raw === "string" && /^(0|[1-9]\d?)$/.test(raw) && Number(raw) <= maximum) return Number(raw);
    } catch { /* Playable with storage disabled. */ }
    return null;
  }

  function finish(storage, localBest, score) {
    const stored = best(storage);
    const previous = Math.max(stored ?? -1, localBest ?? -1);
    const record = Math.max(previous, score);
    let saved = record === stored;
    if (!saved) {
      try { storage.setItem(storageKey, String(record)); saved = true; }
      catch { /* Retain the record for the life of the tab. */ }
    }
    return { record, saved, improved: score > previous };
  }

  // Original key and trap silhouettes stay readable when the sprite sheet
  // is unavailable and at the phone canvas's small display scale.
  function drawToken(ctx, x, y, trap) {
    const rim = trap ? "#ff766e" : "#ffdb70";
    ctx.save();
    ctx.translate(x, y);
    ctx.lineJoin = "round";
    ctx.shadowColor = rim;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = rim;
    ctx.fillStyle = trap ? "#491221" : "#31230d";
    ctx.lineWidth = 5;
    ctx.beginPath();
    if (trap) {
      for (let i = 0; i < 8; i++) {
        const angle = (i + 0.5) * Math.PI / 4;
        ctx.lineTo(46 * Math.cos(angle), 46 * Math.sin(angle));
      }
      ctx.closePath();
    } else {
      ctx.arc(0, 0, 55, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = trap ? "#ffb0aa" : "#fff3b2";
    ctx.lineCap = "round";
    ctx.lineWidth = 10;
    ctx.beginPath();
    if (trap) {
      ctx.moveTo(-15, -15); ctx.lineTo(15, 15);
      ctx.moveTo(-15, 15); ctx.lineTo(15, -15);
    } else {
      ctx.rotate(Math.PI / 4);
      ctx.arc(0, -18, 15, 0, Math.PI * 2);
      ctx.moveTo(0, -3); ctx.lineTo(0, 34); ctx.lineTo(14, 34);
      ctx.moveTo(0, 18); ctx.lineTo(10, 18);
    }
    ctx.stroke();
    ctx.restore();
  }

  function draw(ctx, round, tick, x, height = 720) {
    if (!round) return;
    const value = points(round, x);
    const line = rail * height / 720;
    const y = -55 + (line + 55) * (tick - round.start) / (round.end - round.start);
    ctx.save();
    ctx.fillStyle = "#020b0e80";
    ctx.fillRect(0, 0, 1280, height);
    ctx.fillStyle = "#ffdb7017";
    ctx.fillRect(round.x - 78, 0, 156, line);
    ctx.fillStyle = "#ffdb7033";
    ctx.fillRect(round.x - round.center, 0, round.center * 2, line);
    ctx.fillStyle = "#e4fff860";
    ctx.fillRect(0, line, 1280, 3);
    for (const trap of round.traps) drawToken(ctx, trap, y, true);
    drawToken(ctx, round.x, y, false);
    // The moving bar shows the full catch zone. Its light center contracts
    // with the perfect window each wave.
    ctx.fillStyle = "#03110d";
    ctx.fillRect(x - 82, line - 10, 164, 20);
    ctx.fillStyle = value < 0 ? "#ff766e" : "#83f4ce";
    ctx.fillRect(x - 78, line - 6, 156, 12);
    ctx.fillStyle = value === 2 ? "#ffe483" : "#fff";
    ctx.fillRect(x - round.center, line - 10, round.center * 2, 20);
    ctx.restore();
  }

  root.ShardRushKeys = Object.freeze({ duration, unlock, maximum, rounds, points, best, finish, draw });
})(window);
