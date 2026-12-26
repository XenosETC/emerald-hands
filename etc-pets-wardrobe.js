(() => {
  "use strict";
  const wardrobe = window.ArcadePetStyles;
  const arcade = window.EmeraldArcade;
  const $ = id => document.getElementById(id);
  const dialog = $("petWardrobe");
  const message = $("styleMessage");
  const button = $("openWardrobe");
  const apply = $("applyStyle");
  const tiers = [...dialog.querySelectorAll("[data-stage]")];
  const numerals = ["","I","II","III"];
  let selected, preview, tier, paused;
  let requested = location.hash === "#wardrobe" ? new URLSearchParams(location.search).get("style") : null;

  const choices = wardrobe.styles.map(style => {
    const option = document.createElement("button");
    option.type = "button";
    option.dataset.style = style.id;
    option.style.setProperty("--swatch",style.color);
    const art = document.createElement("canvas");
    art.width = art.height = 120;
    art.setAttribute("aria-hidden","true");
    const ctx = art.getContext("2d");
    ctx.scale(2,2);
    wardrobe.icon(ctx,style);
    const name = document.createElement("strong");
    name.textContent = style.name;
    const status = document.createElement("small");
    option.append(art,name,status);
    option.addEventListener("click",() => { preview = style; render(); });
    $("styleChoices").append(option);
    return {option,status,style};
  });
  tiers.forEach(option => option.addEventListener("click",() => {
    tier = Number(option.dataset.stage);
    render();
  }));

  function render() {
    const {data,stage,unlocked,equipped,saved} = wardrobe.snapshot();
    const pet = window.ArcadePet.pets.find(item => item.id === data.selected);
    const active = equipped();
    button.classList.toggle("has-style",!!active);
    button.title = active ? pet.name + " · " + active.name + " " + numerals[stage] : "Preview pet styles";
    if (!dialog.open) return;
    if (selected !== pet.id) {
      selected = pet.id;
      preview = wardrobe.styles.find(item => item.id === requested) || active || wardrobe.styles[0];
      requested = null;
      tier = stage;
    }
    const xp = data.stats[selected].strengthXp;
    const canWear = unlocked.some(s => s.id === preview.id);
    const wearing = active?.id === preview.id;
    dialog.dataset.style = preview.id;
    dialog.style.setProperty("--tint",preview.color);
    $("stylePetName").textContent = pet.name;
    $("stylePreviewTag").hidden = tier === stage && canWear;
    $("stylePreviewTag").textContent = "Preview " + numerals[tier];
    const sprite = $("stylePreview");
    sprite.style.backgroundImage = "url(" + pet.sheet + ")";
    sprite.style.backgroundPosition = window.ArcadePet.spritePosition(pet.id,true);
    wardrobe.decorate(sprite,{...preview,stage:tier});
    for (const option of tiers) {
      const n = Number(option.dataset.stage);
      option.setAttribute("aria-pressed",String(n === tier));
      option.setAttribute("aria-label","Preview stage " + n + " · " + wardrobe.stages[n-1] + " XP");
      option.classList.toggle("is-earned",n <= stage);
    }
    $("styleProgress").textContent = "Stage " + numerals[stage] + " · " +
      (stage === 3 ? "Fully evolved" : (wardrobe.stages[stage] - xp) + " training XP to " + numerals[stage+1]);
    for (const {option,status,style} of choices) {
      option.setAttribute("aria-pressed",String(preview.id === style.id));
      status.textContent = style.id === active?.id ? "Equipped" :
        !unlocked.includes(style) ? "Locked" : style.id === "emerald" ? "Free" : "Unlocked";
    }
    $("earnStyle").hidden = canWear;
    apply.hidden = !canWear;
    apply.disabled = !saved || !window.ArcadePet.saveReadable();
    apply.textContent = wearing ? "Remove style" : "Equip stage " + numerals[stage];
    message.textContent = !canWear ? "Complete 2 " + preview.name + " goals in one season." :
      apply.disabled ? "Save unreadable. Preview only." :
      tier !== stage ? "Previewing stage " + numerals[tier] + ". Current stage is " + numerals[stage] + "." :
      "Cosmetic only. Train this pet to evolve every style.";
  }

  apply.addEventListener("click",() => {
    const {equipped,stage} = wardrobe.snapshot();
    const wearing = equipped()?.id === preview.id;
    tier = stage;
    const error = wardrobe.equip(selected,wearing ? null : preview.id);
    if (error) render();
    message.textContent = error || (wearing ? "Style removed." : preview.name + " equipped on " + $("stylePetName").textContent + ".");
  });
  function open() {
    if (document.querySelector("dialog[open]")) return;
    selected = null;
    paused = arcade.isPaused();
    arcade.setPaused(true);
    dialog.showModal();
    render();
  }
  button.addEventListener("click",open);
  $("closeWardrobe").addEventListener("click",() => dialog.close());
  dialog.addEventListener("close",() => {
    if (!paused) arcade.setPaused(false);
    if (location.hash === "#wardrobe") {
      try {
        const url = new URL(location.href);
        url.hash = "";
        url.searchParams.delete("style");
        history.replaceState(history.state,"",url);
      }
      catch { /* Navigation can be restricted in a preview. */ }
    }
    button.focus({preventScroll:true});
  });
  for (const event of ["arcadepet:change","arcade:petstylechange","pageshow"]) window.addEventListener(event,render);
  window.addEventListener("hashchange",() => { if (location.hash === "#wardrobe") open(); });
  render();
  if (location.hash === "#wardrobe") open();
})();
