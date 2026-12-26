(function () {
  "use strict";

  // Transparent sprite cells have different amounts of space below the feet.
  // Align the visible ground contact, rather than the bottom of the image cell.
  const footPadding = {
    pepe: [11.7, 15.3], wojak: [10.4, 14.9], chad: [6.3, 8.6], bogdanoff: [7.9, 11.7],
    "big-chain-pepe": [4.3, 14], "mecha-pepe": [5, 14.4], "berserk-tadpole": [6.3, 14.6], "fallen-crystal": [4.5, 14],
    "rumble-monkey": [8.1, 8.1], "rumble-croakhound": [8.1, 8.1], "rumble-frenix": [8.1, 8.1],
  };

  // Scene coordinates are presentation only; care, ownership and saves stay in ArcadePet.
  function create(stage, { onSelect = () => {} } = {}) {
    const residents = new Map();
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let selected;
    let frame;
    let lastTime;
    let destroyed = false;
    const scene = stage.closest(".sanctuary");
    let room, residentSize, layoutKey;
    let seed = 1907;
    const random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    function syncPause() {
      stage.classList.toggle("residents-paused", document.hidden || preference.matches || Boolean(window.EmeraldArcade?.isPaused?.()));
      lastTime = undefined;
    }
    window.addEventListener("emeraldarcade:pause", syncPause);
    document.addEventListener("visibilitychange", syncPause);
    preference.addEventListener("change", syncPause);
    syncPause();

    function draw(resident) {
      const depth = .48 + resident.y * .62;
      resident.button.style.left = `${resident.x * 100}%`;
      resident.button.style.top = `${resident.y * 100}%`;
      resident.button.style.zIndex = String(Math.round(resident.y * 100));
      resident.button.style.setProperty("--resident-depth", depth.toFixed(3));
      resident.button.style.setProperty("--resident-facing", resident.facing);
    }

    // Map the original illustration's floor into the viewport. The den has painted
    // furniture, the marsh has a curved shoreline and the garden a low railing.
    // Drive both the CSS camera and navigation from the same projection.
    function compose(habitat, count) {
      const width = stage.clientWidth, height = stage.clientHeight;
      const den = habitat === "bamboo";
      const aspect = den ? 1672 / 941 : 1.5;
      const zoom = den && count > 4 ? 1.56 : 1;
      const imageH = Math.max(height * zoom, width / aspect);
      const imageW = imageH * aspect;
      const horizon = den ? (count > 4 ? .47 : .54) : .55;
      const top = Math.max(height - imageH, Math.min(0, height * horizon - imageH * (den ? .67 : .35)));
      const left = (width - imageW) / 2;
      scene.style.backgroundSize = imageW + "px " + imageH + "px";
      scene.style.backgroundPosition = left + "px " + top + "px";
      // Each segment is [left, right, ground contact] in original artwork fractions.
      const edges = den ? [[0, .25, .785], [.25, .36, .681], [.36, .55, .626],
        [.55, .75, .683], [.75, 1, .875]] :
        habitat === "moonlit" ? [[0, .18, .455], [.18, .82, .415], [.82, 1, .455]] :
        [[0, .14, .418], [.14, .86, .392], [.86, 1, .418]];
      const floor = edges.map(([a,b,y]) => [left + imageW * a, left + imageW * b, top + imageH * y]);
      function floorAt(x, radius) {
        let limit = 0;
        for (const [start, end, y] of floor) {
          if (x + radius > start && x - radius < end) limit = Math.max(limit, y);
        }
        return limit;
      }

      // Keep the centre open for care. Nest furnishings into different corners
      // in each room, moving the den pond away from the toy chest on wide views.
      const denWide = den && width > height * .78;
      const panoramic = width > height * 2.12;
      const unit = Math.min(width * (denWide ? .116 : count > 6 ? .122 : .165), height * .21, 138);
      const anchors = denWide ? {lantern:[.069,.91], pond:[.236,.953], crystals:[.929,.951]} :
        den ? {lantern:[.093,.78], pond:[.85,.95], crystals:[.896,.564]} :
        habitat === "moonlit" ? {lantern:[panoramic ? .77 : .884,.55], pond:[.146,.866], crystals:[.893,.928]} :
        {lantern:[.092,.89], pond:[.856,.897], crystals:[panoramic ? .23 : .13,.525]};
      const obstacles = [];
      for (const node of stage.querySelectorAll("[data-placed-decoration]")) {
        const id = node.dataset.placedDecoration;
        const [u,v] = anchors[id];
        const pond = id === "pond";
        const w = unit * (pond ? 1.62 : id === "crystals" ? 1.03 : .91);
        const h = w * (pond ? 341 : 468) / 512;
        const x = width * u;
        const y = Math.min(height - 6, Math.max(height * v, floorAt(x,w * .33) + h * (pond ? .26 : .12)));
        // Keep props anchored while the toolbar wraps and before the next resize
        // callback. Reserve the painted bounds even while artwork is decoding.
        Object.assign(node.style,{
          left:100*u + "%",top:100*y/height + "%",width:100*w/width + "%",height:100*h/height + "%",
          zIndex:String(Math.round(100*y/height)),
        });
        obstacles.push({left:x - .46*w - 6, right:x + .46*w + 6, top:y - h - 3, bottom:y + 8});
      }
      const label = scene.querySelector(".habitat-label").getBoundingClientRect();
      const bounds = stage.getBoundingClientRect();
      obstacles.push({left:0,right:label.right - bounds.left,top:0,bottom:label.bottom - bounds.top + 5});
      return {width,height,floorAt,obstacles};
    }

    const overlaps = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    function silhouette(point, size) {
      const x = point.x * room.width, y = point.y * room.height;
      const scale = size * (.48 + point.y * .62);
      // Include the full wingspan, headpiece and the glow below a raised paw.
      return {left:x - scale * .635, right:x + scale * .635, top:y - scale * 1.04, bottom:y + scale * .115};
    }
    function free(point, box, size) {
      if (box.left < 4 || box.right > room.width - 4 || box.top < 6 || box.bottom > room.height - 5) return false;
      if (point.y * room.height < room.floorAt(point.x * room.width, size * .26) + size * .08) return false;
      return !room.obstacles.some(rect => overlaps(box,rect));
    }
    function clearGround(point, resident) {
      const box = silhouette(point, residentSize);
      if (!free(point,box,residentSize)) return false;
      for (const other of residents.values()) {
        if (other !== resident && overlaps(box,silhouette(other,residentSize))) return false;
      }
      return true;
    }

    // Place the first companion near the centre of the floor. Distribute the
    // rest into open pockets, favouring space between neighbours over a grid.
    function pack(size, preserve, sweep = false) {
      const candidates = [];
      const places = new Map();
      for (let row = 0; row <= 28; row++) {
        for (let col = 0; col <= 36; col++) {
          const point = {x:.02 + col * .96 / 36, y:.944 - row * .019};
          const box = silhouette(point,size);
          if (free(point,box,size)) candidates.push({point,box});
        }
      }
      // If the open arrangement won't fit a crowded room, try filling from
      // the back wall forward before decreasing the character scale.
      if (sweep) candidates.reverse();
      const chosen = [];
      for (const resident of residents.values()) {
        let best, score = -Infinity;
        if (preserve && resident.placed) {
          const box = silhouette(resident,size);
          if (!free(resident,box,size) || chosen.some(other => overlaps(other.box,box))) return;
          best = {point:resident,box};
        } else {
          for (const candidate of candidates) {
            const {point,box} = candidate;
            if (chosen.some(other => overlaps(other.box,box))) continue;
            if (sweep) { best = candidate; break; }
            const dx = (point.x - .5) * room.width, dy = (point.y - .822) * room.height;
            const distance = dx*dx + dy*dy;
            let closest = Infinity;
            for (const {point:other} of chosen) {
              const x = (point.x - other.x) * room.width, y = (point.y - other.y) * room.height;
              closest = Math.min(closest,x*x + y*y);
            }
            const quality = chosen.length ? Math.min(closest, (size * 1.95)**2) - distance * .22 : -distance;
            if (quality > score) { score = quality; best = candidate; }
          }
        }
        if (!best) return;
        places.set(resident,best.point);
        chosen.push(best);
      }
      if (sweep) {
        const centre = point => Math.hypot(point.x - .50, point.y - .78);
        const byDistance = [...places.values()].sort((a,b) => centre(a) - centre(b));
        for (const resident of places.keys()) places.set(resident,byDistance.shift());
      }
      return places;
    }

    function layout(preserve = false) {
      const count = residents.size;
      if (!count || !stage.clientHeight || !stage.clientWidth) return;
      room = compose(scene.dataset.habitat,count);
      let size = Math.min(count === 1 ? 195 : 158, room.height * .43,
        room.width / Math.max(2.7, Math.sqrt(count) * 1.29));
      // Try a fresh arrangement before shrinking further. The extra margin
      // keeps a little room to walk even with all eleven companions present.
      let places;
      while (size >= 10) {
        places = (preserve && pack(size,true)) || pack(size,false) || (count > 4 && pack(size,false,true));
        if (places) break;
        size *= .935;
      }
      if (!places) return;
      residentSize = size * .94;
      stage.style.setProperty("--resident-size",residentSize + "px");
      for (const [resident, point] of places) {
        resident.x = point.x; resident.y = point.y; resident.placed = true;
        resident.walk = null;
        resident.button.classList.remove("is-walking");
        draw(resident);
      }
    }

    function chooseWalk(resident) {
      const {width,height} = room;
      const margin = Math.max(.05, residentSize * .52 / width);

      let target;
      for (let attempt = 0; attempt < 24; attempt++) {
        target = attempt < 12 ? {
          x: Math.max(margin, Math.min(1 - margin, resident.x + (random() - .5) * .4)),
          y: Math.max(.425, Math.min(.95, resident.y + (random() - .5) * .24)),
        } : { x: margin + random() * (1 - 2 * margin), y: .425 + random() * .52 };
        const samples = Math.max(2, Math.ceil(Math.hypot((target.x - resident.x) * width, (target.y - resident.y) * height) / 20));
        const clearPath = Array.from({ length: samples }, (_, index) => {
          const fraction = (index + 1) / samples;
          return clearGround({ x: resident.x + (target.x - resident.x) * fraction, y: resident.y + (target.y - resident.y) * fraction }, resident);
        }).every(Boolean);
        if (clearPath) break;
        target = null;
      }
      if (!target) { resident.idle = 1; return; }
      const distance = Math.hypot((target.x - resident.x) * width, (target.y - resident.y) * height);
      resident.walk = {
        fromX: resident.x, fromY: resident.y, ...target,
        elapsed: 0, blocked: 0, duration: Math.max(1.5, distance / (18 + random() * 14)),
      };
      resident.facing = target.x < resident.x ? -1 : 1;
      resident.button.classList.add("is-walking");
    }

    function tick(time) {
      if (destroyed) return;
      const dt = lastTime === undefined ? 0 : Math.min(.05, (time - lastTime) / 1000);
      lastTime = time;
      const paused = document.hidden || preference.matches || Boolean(window.EmeraldArcade?.isPaused?.());
      stage.classList.toggle("residents-paused", paused);
      if (!paused && room) {

        for (const resident of residents.values()) {
          if (resident.button === document.activeElement || resident.button.matches(":hover")) continue;
          if (resident.walk) {
            const walk = resident.walk;
            const elapsed = Math.min(walk.duration, walk.elapsed + dt);
            const progress = elapsed / walk.duration;
            const ease = progress * progress * (3 - 2 * progress);
            const next = { x: walk.fromX + (walk.x - walk.fromX) * ease,
              y: walk.fromY + (walk.y - walk.fromY) * ease };
            if (!clearGround(next, resident)) {
              walk.blocked += dt;
              if (walk.blocked > .35) {
                resident.walk = null; resident.idle = .3 + random() * .7;
                resident.button.classList.remove("is-walking");
              }
              continue;
            }
            walk.elapsed = elapsed; walk.blocked = 0;
            resident.x = next.x; resident.y = next.y;
            if (progress === 1) {
              resident.walk = null;
              resident.idle = 1.6 + random() * 4.4;
              resident.button.classList.remove("is-walking");
            }
            draw(resident);
          } else {
            resident.idle -= dt;
            if (resident.idle <= 0) chooseWalk(resident);
          }
        }
      }
      frame = window.requestAnimationFrame(tick);
    }

    function update(data, { excited = false } = {}) {
      if (destroyed) return;
      selected = data.selected;
      const owned = window.ArcadePet.pets.filter(pet => data.unlocked.includes(pet.id));
      const nextLayoutKey = [scene.dataset.habitat, data.sanctuary?.decorations, owned.map(pet => pet.id)].join("|");
      const added = owned.length > residents.size && residents.size > 0;
      for (const [id, resident] of residents) {
        if (!owned.some(pet => pet.id === id)) {
          resident.button.remove();
          residents.delete(id);
        }
      }

      owned.forEach((pet, index) => {
        let resident = residents.get(pet.id);
        if (!resident) {
          const button = document.createElement("button");
          button.type = "button";
          button.className = "sanctuary-resident";
          button.dataset.resident = pet.id;
          button.setAttribute("aria-label", `Select ${pet.name}`);
          const shadow = document.createElement("span");
          shadow.className = "resident-shadow";
          const sprite = document.createElement("span");
          sprite.className = "resident-sprite";
          sprite.style.backgroundImage = `url("${pet.sheet}")`;
          button.append(shadow, sprite);
          button.addEventListener("click", () => onSelect(pet.id));
          stage.append(button);
          resident = { button, sprite, facing: index % 2 ? -1 : 1, idle: .5 + random() * 4, walk: null };
          residents.set(pet.id, resident);
        }
        resident.button.setAttribute("aria-pressed", String(pet.id === selected));
        resident.button.classList.toggle("is-selected", pet.id === selected);
        resident.button.classList.toggle("is-celebrating", excited && pet.id === selected);
        resident.sprite.style.setProperty("--foot-pad", `${footPadding[pet.id]?.[excited && pet.id === selected ? 1 : 0] || 0}%`);
        resident.sprite.style.backgroundPosition = window.ArcadePet.spritePosition(pet.id, excited && pet.id === selected);
      });
      if (layoutKey !== nextLayoutKey) {
        layoutKey = nextLayoutKey;
        layout(added);
      }
    }

    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => layout()) : null;
    observer?.observe(stage);
    frame = window.requestAnimationFrame(tick);
    return {
      update,
      destroy() {
        destroyed = true;
        window.cancelAnimationFrame(frame);
        observer?.disconnect();
        window.removeEventListener("emeraldarcade:pause", syncPause);
        document.removeEventListener("visibilitychange", syncPause);
        preference.removeEventListener("change", syncPause);
        for (const resident of residents.values()) resident.button.remove();
        residents.clear();
      },
    };
  }

  window.PetSanctuary = { create };
})();
