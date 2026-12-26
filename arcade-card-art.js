// Shared preview and PNG artwork. Draw only the selected local cosmetics and records.
window.paintPassportCard = function (canvas, data, pet, art, sprite, trophy, portrait) {
  "use strict";
  const ctx = canvas.getContext("2d");
  ctx.save();
  const accent = data.cover.color;
  const style = window.ArcadePetStyles?.current();
  function foilFrame() {
    const spectrum = ctx.createLinearGradient(0,0,960,1200);
    const colors = [accent, "#fff4bd", data.cover.glint, "#bafaff", "#fff", accent, data.cover.glint, "#ffeba2", accent];
    colors.forEach((color,i) => spectrum.addColorStop(i/(colors.length-1),color));
    ctx.save();
    ctx.fillStyle = ctx.strokeStyle = spectrum;
    ctx.lineWidth = 12;
    ctx.strokeRect(12,12,936,1176);
    ctx.lineWidth = 2;
    ctx.strokeRect(29,29,902,1142);
    for (const sx of [1,-1]) for (const sy of [1,-1]) {
      ctx.save();
      ctx.translate(sx > 0 ? 0 : 960,sy > 0 ? 0 : 1200);
      ctx.scale(sx,sy);
      ctx.fill(new Path2D("M15 15H104L68 26H26V68L15 104Z M41 41H65L49 48L41 65Z"));
      ctx.stroke(new Path2D("M89 29L29 89 M103 29L29 103 M125 29L133 21L141 29L133 37Z"));
      ctx.restore();
    }
    ctx.globalAlpha = .14;
    ctx.fillRect(34,36,892,410);
    ctx.restore();
  }
  function medal() {
    // Star-cut bezel around the top of the boss portrait, clear of the score rows.
    ctx.save();
    ctx.translate(520,1105);
    for (const r of [58,53]) {
      ctx.beginPath();
      for (let i=0;i<24;i++) {
        const a = (i-6)*Math.PI/12;
        const d = i%2 ? r*.85 : r;
        ctx.lineTo(d*Math.cos(a),d*Math.sin(a));
      }
      ctx.closePath();
      ctx.fillStyle = r === 58 ? trophy.color : "#102030";
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(0,0,42,0,2*Math.PI);
    ctx.strokeStyle = trophy.color;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.clip();
    if (portrait) {
      const side = Math.min(portrait.width,portrait.height) * (trophy.id === "gauntlet" ? .57 : 1);
      ctx.drawImage(portrait,(portrait.width-side)/2,0,side,side,-42,-42,84,84);
    } else star(ctx,0,0,true);
    ctx.restore();
  }

  function star(ctx, x, y, fill) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 11 : 24;
      const a = Math.PI * i / 5;
      ctx.lineTo(x + Math.sin(a)*r, y - Math.cos(a)*r);
    }
    ctx.closePath();
    ctx.fillStyle = fill ? "#ffdd79" : "#1b333d";
    ctx.fill();
    ctx.strokeStyle = fill ? "#ffe9a6" : "#53707b";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function label(text, x, y, size, color = "#f4ffff", align = "left") {
    ctx.font = "800 " + size + "px system-ui,sans-serif";
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }
  ctx.fillStyle = "#061521";
  ctx.fillRect(0, 0, 960, 1200);
  if (art) {
    const scale = Math.max(960 / art.width, 520 / art.height);
    const width = art.width * scale, height = art.height * scale;
    ctx.drawImage(art, (960-width)/2, (520-height)*.29, width, height);
  }
  const shade = ctx.createLinearGradient(0,0,0,520);
  shade.addColorStop(0,"#021018d9");
  shade.addColorStop(.3,"#02101844");
  shade.addColorStop(.64,"#061521ce");
  shade.addColorStop(1,"#061521");
  ctx.fillStyle = shade;
  ctx.fillRect(0,0,960,1200);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(22,22,916,1156);
  ctx.strokeStyle = accent + "55";
  ctx.lineWidth = 2;
  ctx.strokeRect(32,32,896,1136);
  if (data.foil) foilFrame();
  label("EMERALD ARCADE", 76,103,37,accent);
  label(data.foil ? "FOIL EDITION" : "PLAYER CARD", 884,101,26,"#ecfaff","right");
  if (sprite) {
    const w = sprite.width/4, h = sprite.height/2;
    const size = style ? 278 : 335;
    const x = style ? 596 : 578, y = style ? 164 : 115;
    ctx.drawImage(sprite,pet.col*w,h,w,h,x,y,size,size);
    window.ArcadePetStyles?.draw(ctx,x,y,size);
  }
  ctx.shadowColor = "#00131d";
  ctx.shadowBlur = 16;
  label("PASSPORT   /   " + data.cover.name.toUpperCase(),76,244,29);
  label(data.rank,70,348,data.rank === "Challenger" ? 83 : 100,accent);
  label(data.total + " / 18 stars",76,420,46,"#ffdb79");
  ctx.shadowBlur = 0;
  data.entries.forEach((entry, i) => {
    const y = 486 + i*96;
    ctx.fillStyle = i%2 ? "#0a1d2b" : "#102836";
    ctx.fillRect(62,y,836,90);
    label(entry.name,85,y+58,34);
    label(entry.record,655,y+56,28,"#c1d7db","right");
    for (let n=0;n<3;n++) star(ctx,720+n*62,y+44,n<entry.stars);
  });
  label(pet.name,78,style ? 1101 : 1118,30,accent);
  if (style) label(style.name + "  /  " + ["","I","II","III"][style.stage],78,1138,23,style.color);
  if (trophy) {
    medal();
    label(trophy.tier.toUpperCase() + " TROPHY",595,1095,22,trophy.color);
    label(trophy.name,595,1132,29);
  } else label("LOCAL BESTS",884,1118,24,"#a3c6cd","right");
  ctx.restore();
};
