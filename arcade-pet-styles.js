// Cosmetic choices live separately from pet ownership, training and the arcade wallet.
(function (root, create) {
  if (typeof module === "object" && module.exports) module.exports = create;
  else root.ArcadePetStyles = create(root);
})(typeof window === "object" ? window : globalThis, function (host) {
  "use strict";
  const key = "emerald-pet-styles-v1";
  const pets = host.ArcadePet;
  const styles = [
    {id:"emerald", name:"Emerald Crest", color:"#53ffbd", shade:"#05845c", light:"#d7fff8", rim:"#ffdf87"},
    {id:"bloom", name:"Moonlit Bloom", color:"#f29cff", shade:"#9826b1", light:"#fff3ff", rim:"#ffdfb5"},
    {id:"forge", name:"Sunforge", color:"#ff933c", shade:"#df351b", light:"#fff9b8", rim:"#ffe889"},
    {id:"aurora", name:"Aurora Drift", color:"#69edff", shade:"#573cea", light:"#f1ffff", rim:"#c9ddff"},
  ];
  const find = id => styles.find(style => style.id === id);
  const stages = [0,10,90];
  const stageFor = xp => Number.isSafeInteger(xp) && xp >= stages[1] ? (xp >= stages[2] ? 3 : 2) : 1;
  function read() {
    try {
      const raw = host.localStorage.getItem(key);
      if (raw === null) return {};
      const entries = JSON.parse(raw);
      if (!entries || typeof entries !== "object" || Array.isArray(entries)) return null;
      return Object.fromEntries(pets.pets.filter(p => find(entries[p.id])).map(p => [p.id, entries[p.id]]));
    } catch { return null; }
  }

  function snapshot() {
    const data = pets.load();
    const saved = read();
    const seasonal = host.ArcadeSeasons?.snapshot().unlocked;
    const unlocked = styles.filter(s => {
      const count = seasonal?.[s.id];
      return s.id === "emerald" || (Number.isInteger(count) && count >= 2 && count <= 6);
    });
    const stage = stageFor(data.stats[data.selected].strengthXp);
    function equipped(id = data.selected) {
      const style = unlocked.find(s => s.id === saved?.[id]);
      return style && data.unlocked.includes(id) ? {...style,stage:stageFor(data.stats[id].strengthXp)} : null;
    }
    return {data, saved, stage, equipped, unlocked};
  }

  // Re-read before every equip, including after another tab changes pets or wins a reward.
  function equip(petId, id) {
    const {data,saved,unlocked} = snapshot();
    if (data.selected !== petId) return "Pet changed. Try again with the selected pet.";
    if (!pets.saveReadable() || !saved) return "Save unreadable. Preview only.";
    if (id === null) delete saved[petId];
    else if (unlocked.some(style => style.id === id)) saved[petId] = id;
    else return "This style is locked.";
    try { host.localStorage.setItem(key,JSON.stringify(saved)); }
    catch { return "Couldn’t save this look. Check device storage."; }
    host.dispatchEvent(new host.Event("arcade:petstylechange"));
    return null;
  }

  // All surfaces, including the PNG export, share one set of paths in a 100-unit sprite square.
  function paint(ctx,x,y,size,style,emblemOnly = false) {
    if (!style) return;
    const {color,shade,light,rim,id,stage} = style;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size/100,size/100);
    ctx.lineJoin = "round";
    const gradient = (top,bottom,...colors) => {
      const g = ctx.createLinearGradient(0,top,0,bottom);
      colors.forEach((c,i) => g.addColorStop(i/(colors.length-1),c));
      return g;
    };
    function path(d,fill,edge,width = .8) {
      const shape = new Path2D(d);
      if (fill) { ctx.fillStyle = fill; ctx.fill(shape); }
      if (edge) { ctx.lineWidth = width; ctx.strokeStyle = edge; ctx.stroke(shape); }
    }
    function reflect(render) {
      for (const side of [-1,1]) {
        ctx.save();
        ctx.scale(side,1);
        render();
        ctx.restore();
      }
    }
    function star(x,y,s) {
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(s,s);
      path("M0 -5 Q.5 -.7 3.6 0 Q.5 .7 0 5 Q-.5 .7 -3.6 0 Q-.5 -.7 0 -5",light,color,1);
      ctx.restore();
    }
    function gem(x,y,s) {
      ctx.save();
      ctx.translate(x,y);
      ctx.scale(s,s);
      path("M-7 0 0 -10 7 0 0 10Z",shade,"#18152d",2.5);
      path("M-7 0 0 -10 7 0 0 10Z",null,rim,1.3);
      path("M0 -8 5 0 .3 6 -5 0Z",color);
      path("M0 -8 -5 0 0 -2Z M5 0 .3 6 0 1Z",light);
      path("M-5 0 0 1 .3 6Z",shade);
      ctx.restore();
    }
    ctx.translate(50,6);
    const metal = gradient(-9,10,light,rim,"#9a5d35",rim);
    const jewel = gradient(-14,11,light,color,shade,"#291233");
    const halo = ctx.createRadialGradient(0,0,0,0,0,25);
    halo.addColorStop(0,color+"a8");
    halo.addColorStop(1,color+"00");
    ctx.fillStyle = halo;
    ctx.fillRect(-25,-25,50,50);

    // The second stage grows a pair of wings. The final stage adds orbiting charms.
    if (!emblemOnly) reflect(() => {
      if (stage >= 2) {
        ctx.save();
        ctx.translate(-41,49);
        const flare = gradient(-20,16,light,color,shade);
        if (id === "bloom") {
          for (let a=0;a<3;a++) {
            path("M0 5 Q-13 0 -11 -19 Q3 -12 0 5Z",flare,rim);
            ctx.rotate(-.66);
          }
        } else if (id === "forge") {
          path("M2 15 Q-14 8 -9 -7 L-5 -3 Q-7 -16 -10 -22 Q7 -7 2 15Z",flare,rim);
          path("M0 10 Q-8 3 -3 -3 L-2 2 0 -6Z",light);
        } else if (id === "aurora") {
          path("M0 16 Q-18 -2 -6 -20 Q-8 -4 2 3Z",flare,rim);
          path("M-1 10 Q-15 4 -14 -6 Q-10 0 -1 2Z",color,light);
        } else {
          path("M1 13 -11 4 -5 5 -14 -8 -5 -3 -11 -20 0 -10Z",flare,rim);
          path("M0 10 -6 -11 -1 -6Z",light);
        }
        gem(0,5,.55);
        ctx.restore();
        star(-47,22,.73);
      }
      if (stage === 3) {
        path("M-5 0 Q-42 -8 -49 29 M-49 72 Q-45 80 -35 82",null,rim,1);
        gem(-48,30,.72);
        gem(-35,82,.56);
        star(-55,66,.93);
        star(-35,10,1.2);
      }
      star(-27,2,.83);
    });

    reflect(() => {
      path("M0 9 Q-17 10 -22 -4 L-8 2 0 -3Z",metal,"#492244",1.2);
      if (id === "bloom") {
        for (let a=0;a<3;a++) {
          ctx.save(); ctx.rotate(-.46*a);
          path("M-2 5 Q-15 4 -9 -13 Q-1 -10 -2 5Z",jewel,rim);
          path("M-2 4 Q-8 -1 -8 -8",null,light,.7);
          ctx.restore();
        }
      } else if (id === "forge") {
        path("M-1 7 Q-16 7 -18 -9 L-10 -4 -11 -14 Q-2 -6 -1 7Z",jewel,rim);
        path("M-1 5 Q-11 4 -12 -3 L-8 -1 -8 -6Z",light);
      } else if (id === "aurora") {
        path("M-2 7 -15 -11 -9 -9 -2 -3Z M-5 6 -20 1 -14 -2Z",jewel,rim);
        path("M-12 -8 -4 -1 -3 4Z",light);
      } else {
        path("M0 6 -14 -10 -14 0 -9 6Z",jewel,rim);
        path("M-12 -6 -11 0 -5 4Z",light);
      }
    });
    gem(0,0,1.03);
    ctx.restore();
  }

  function decorate(node,style) {
    if (!node) return;
    let surface = node.querySelector(".pet-regalia");
    if (!style) return surface?.remove();
    if (!surface) {
      surface = host.document.createElement("canvas");
      surface.className = "pet-regalia";
      surface.setAttribute("aria-hidden","true");
      surface.width = 384;
      surface.height = 360;
      node.append(surface);
    }
    if (surface.dataset.style === style.id && surface.dataset.stage === String(style.stage)) return;
    surface.dataset.style = style.id;
    surface.dataset.stage = style.stage;
    const ctx = surface.getContext("2d");
    ctx.clearRect(0,0,384,360);
    paint(ctx,42,48,300,style);
  }

  function refresh() {
    const state = snapshot();
    const d = host.document;
    for (const node of d.querySelectorAll(".arcade-pet-sprite, .passport-pet, .passport-tile[data-game=echo] i")) {
      decorate(node,state.equipped());
    }
    for (const node of d.querySelectorAll(".sanctuary-resident")) {
      decorate(node.querySelector(".resident-sprite"),state.equipped(node.dataset.resident));
    }
    // Echo Grove keeps the performer who started the game, even if the hub changes pets.
    const performer = pets.pets.find(p => p.name === d.getElementById("echoName")?.textContent);
    if (performer) decorate(d.getElementById("echoPet"),state.equipped(performer.id));
  }
  if (host.document) {
    for (const event of ["DOMContentLoaded","pageshow","arcadepet:change","arcade:petstylechange","arcade:modechange"]) {
      host.addEventListener(event,refresh);
    }
    function notify() { host.dispatchEvent(new host.Event("arcade:petstylechange")); }
    host.addEventListener("arcade:seasonchange",notify);
    host.addEventListener("storage",event => {
      if (!event.key || event.key === key || event.key === host.ArcadeSeasons?.key) notify();
    });
    refresh();
  }
  const current = () => snapshot().equipped();
  return {key,styles,stages,stageFor,snapshot,current,equip,decorate,
    draw:(ctx,x,y,size) => paint(ctx,x,y,size,current()),
    icon:(ctx,style) => paint(ctx,-28,23,116,style,true)};
});
