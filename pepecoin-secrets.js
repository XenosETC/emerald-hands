(function (root) {
  "use strict";

  // Every branch is a self-contained detour. Its coordinates and collectibles
  // never enter the market road's random stream, score or arcade rewards.
  const routes = Object.freeze([
    { id: "stormwire", name: "Stormwire", region: "tempest", gate: 9300,
      action: "Jump ↑", tip: "Jump across the gaps to catch the high shards." },
    { id: "moonwell", name: "Moonwell", region: "lunar", gate: 27300,
      action: "Flip ↕", tip: "Tap to flip gravity and follow the shards." },
    { id: "emberfall", name: "Emberfall", region: "volcanic", gate: 44400,
      action: "Flap ↑", tip: "Tap to rise between vents. Fall between taps." },
  ].map(route => Object.freeze({ ...route, goal: 4, length: 3600, speed: 340 })));
  const history = new Map();
  const radius = 42, floor = 520, ceiling = 160;
  const bottom = floor - radius, top = ceiling + radius;
  const layouts = {
    stormwire: [338, 338, 338, 338, 338],
    moonwell: [top, bottom, top, top, bottom],
    emberfall: [340, 270, 398, 300, 376],
  };
  const fresh = () => ({ active: null, announced: null, results: [] });

  // Skip only the spike itself, after the usual roll and size draws. The
  // landing lane is clear on both branches, even at maximum lunar speed.
  function nearGate(x) {
    return routes.some(route => x >= route.gate - 740 && x <= route.gate + 700);
  }

  function preview(distance, playerX, speed, terrainAt) {
    const x = distance + playerX;
    const route = routes.find(candidate => candidate.gate >= x && candidate.gate - x <= 1150);
    if (!route) return null;
    const lead = route.region === "lunar" ? 580 / 1250 : 690 / 1750;
    const takeoff = route.gate - speed * lead;
    const takeoffY = terrainAt(takeoff);
    return {
      route, x: route.gate - distance,
      y: Math.min(terrainAt(route.gate) - radius - 75, takeoffY - radius - 126),
      takeoffX: takeoff - distance, takeoffY,
      ready: Math.abs(x - takeoff) <= speed * .13,
    };
  }

  function enter(secret, route) {
    const record = history.get(route.id) || { visits: 0, best: 0, cleared: false };
    record.visits++;
    history.set(route.id, record);
    secret.active = {
      route, distance: 0, y: route.id === "emberfall" ? 340 : bottom, vy: 0,
      floor, ceiling, collected: 0, misses: 0, gravity: 1, feedback: 0,
      points: layouts[route.id].map((y, i) => ({ x: 590 + i * 620, y, status: "pending" })),
    };
  }

  function press(active) {
    if (active.route.id === "stormwire") {
      if (active.y !== bottom) return false;
      active.vy = -680;
    } else if (active.route.id === "moonwell") {
      active.gravity *= -1;
      active.vy = 0;
    } else {
      active.vy = -308;
    }
    return true;
  }

  function move(active, dt) {
    if (dt <= 0) return;
    const id = active.route.id;
    const gravity = id === "moonwell" ? active.gravity * 2450 : id === "emberfall" ? 875 : 1650;
    active.y += active.vy * dt + gravity * dt * dt / 2;
    active.vy += gravity * dt;
    if (active.y >= bottom) { active.y = bottom; active.vy = 0; }
    if (active.y <= top) { active.y = top; active.vy = 0; }
  }

  function step(secret, dt) {
    const active = secret.active;
    const { route } = active;
    const start = active.distance, startY = active.y;
    const end = Math.min(route.length, active.distance + route.speed * dt);
    active.feedback = Math.max(0, active.feedback - dt);
    // Split the integration exactly at each checkpoint, so even low frame rates
    // judge the same center crossing and a point can never score twice.
    for (const point of active.points) {
      if (point.status !== "pending" || point.x > end) continue;
      move(active, (point.x - active.distance) / route.speed);
      active.distance = point.x;
      const hit = Math.abs(active.y - point.y) <= (route.id === "emberfall" ? 70 : 72);
      point.status = hit ? "hit" : "miss";
      if (hit) active.collected++;
      else active.misses++;
      active.last = point;
      active.feedback = .45;
    }
    move(active, (end - active.distance) / route.speed);
    active.distance = end;
    // Sample by distance, so pausing and different display refresh rates do
    // not change the replay length. The ghost never participates in physics.
    if (secret.trace) {
      const path = secret.trace.path[secret.results.length];
      const stride = route.length / 120;
      while (path.length * stride <= end) {
        const t = end === start ? 0 : (path.length * stride - start) / (end - start);
        path.push(Math.round(startY + (active.y - startY) * t));
      }
    }
    if (end < route.length) return null;

    if (secret.trace) secret.trace.hits.push(...active.points.map(p => Number(p.status === "hit")));
    const result = { route, collected: active.collected, cleared: active.collected >= route.goal };
    const record = history.get(route.id);
    record.best = Math.max(record.best, result.collected);
    record.cleared ||= result.cleared;
    secret.results.push(result);
    secret.active = null;
    return result;
  }

  root.EmeraldSecrets = Object.freeze({ routes, history, fresh, nearGate, preview, enter, press, step });
})(typeof window === "undefined" ? globalThis : window);
