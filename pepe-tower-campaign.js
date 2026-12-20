(() => {
  "use strict";
  const gallery = document.getElementById("battlegrounds");
  const select = document.getElementById("mapSelect");
  const menu = document.getElementById("gameOverlay");
  const buttons = window.EmeraldTowerMaps.maps.map(map => {
    const button = document.createElement("button");
    const label = document.createElement("span");
    const badge = document.createElement("small");
    badge.dataset.save = map.id;
    badge.id = map.id + "-checkpoint";
    badge.hidden = true;
    const thumbnail = new Image(368, 207);
    thumbnail.alt = "";
    thumbnail.src = "assets/pepe-tower-defense/" + map.id + "-thumb-v1.webp";
    thumbnail.addEventListener("error", () => { thumbnail.hidden = true; });
    button.type = "button";
    button.dataset.map = map.id;
    label.textContent = map.name.split(" · ").pop();
    button.setAttribute("aria-label", label.textContent);
    button.setAttribute("aria-describedby", badge.id);
    button.append(thumbnail, label, badge);
    gallery.append(button);
    button.addEventListener("click", () => {
      if (select.disabled || menu.classList.contains("is-hidden")) return;
      // Use the controller's normal checkpoint and record validation.
      select.value = map.id;
      select.dispatchEvent(new Event("change", {bubbles: true}));
    });
    button.addEventListener("keydown", event => {
      const direction = {ArrowLeft: -1, ArrowRight: 1}[event.key];
      if (!direction) return;
      event.preventDefault();
      const target = buttons[(buttons.indexOf(button) + direction + buttons.length) % buttons.length];
      target.focus();
      target.click();
    });
    return button;
  });

  function reflectSelection() {
    for (const button of buttons) {
      const selected = button.dataset.map === select.value;
      button.setAttribute("aria-pressed", String(selected));
      if (selected && gallery.clientWidth) {
        gallery.scrollLeft = button.offsetLeft - (gallery.clientWidth - button.offsetWidth) / 2;
      }
    }
  }
  select.addEventListener("change", reflectSelection);
  new ResizeObserver(reflectSelection).observe(gallery);
  reflectSelection();
})();
