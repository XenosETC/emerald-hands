(() => {
  "use strict";
  const hero = document.querySelector(".hub-hero");
  const slides = [...hero.querySelectorAll(".spotlight")];
  const picker = hero.querySelector(".slide-picker");
  const markers = [...picker.querySelectorAll("[data-slide]")];
  const dialog = document.querySelector(".challenge-dialog");
  let current = 0;

  // Only change the challenge on request. No timer interrupts a player reading the rules.
  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.hidden = i !== current;
      markers[i].setAttribute("aria-pressed", String(i === current));
    });
    const title = slides[current].querySelector("h2").textContent;
    document.querySelector("#slideStatus").textContent = `${title}, ${current + 1} of ${slides.length}`;
  }

  picker.firstElementChild.addEventListener("click", () => show(current - 1));
  picker.lastElementChild.addEventListener("click", () => show(current + 1));
  markers.forEach((marker, index) => marker.addEventListener("click", () => show(index)));
  picker.hidden = false;
  hero.addEventListener("keydown", event => {
    if (!["ArrowRight", "ArrowLeft"].includes(event.key)) return;
    event.preventDefault();
    show(current + (event.key === "ArrowRight" ? 1 : -1));
    markers[current].focus({ preventScroll: true });
  });
  let origin;
  function isHorizontal(point, threshold) {
    return Math.abs(point.clientX - origin.clientX) > Math.max(threshold, 2 * Math.abs(point.clientY - origin.clientY));
  }
  hero.addEventListener("pointerdown", event => {
    origin = event.isPrimary && event.pointerType === "touch" && !event.target.closest("a, button") ? event : null;
  });
  // A native fling can consume the next tap. Claim only horizontal swipes,
  // leaving vertical page scrolling and multi-touch gestures to the browser.
  hero.addEventListener("touchmove", event => {
    if (origin && event.cancelable && event.touches.length === 1 && isHorizontal(event.touches[0], 10)) {
      event.preventDefault();
    }
  }, { passive: false });
  hero.addEventListener("pointercancel", () => { origin = null; });
  hero.addEventListener("pointerup", event => {
    if (!origin || origin.pointerId !== event.pointerId) return;
    if (isHorizontal(event, 45)) show(current + (event.clientX < origin.clientX ? 1 : -1));
    origin = null;
  });

  function refreshRecord() {
    let storage;
    try { storage = window.localStorage; } catch { /* Keep the default goal. */ }
    const keys = window.ShardRushKeys;
    const best = keys?.best(storage);
    document.querySelector("#key-rush .challenge-record").textContent = best == null
      ? "Practice · No arcade rewards" : `Personal best ${best}/${keys.maximum} · ${best >= keys.unlock ? "Vault opened" : "Vault locked"}`;
  }

  // The full board also works as the fallback destination without dialog support.
  for (const link of hero.querySelectorAll(".instructions")) {
    link.addEventListener("click", event => {
      if (!dialog.showModal || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const card = document.querySelector(link.hash).cloneNode(true);
      card.removeAttribute("id");
      for (const node of card.querySelectorAll("[id]")) node.removeAttribute("id");
      card.querySelector("h3").id = "challengeName";
      document.querySelector("#challengeDetails").replaceChildren(card);
      dialog.showModal();
    });
  }
  dialog.addEventListener("click", event => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener("close", () => document.querySelector("#challengeDetails").replaceChildren());

  function updateNav() {
    const hash = ["#updates", "#progress", "#passport"].includes(location.hash) ? location.hash : "#games";
    for (const link of document.querySelectorAll(".hub-nav nav a")) {
      if (link.hash === hash) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }
  window.addEventListener("hashchange", updateNav);
  window.addEventListener("pageshow", refreshRecord);
  window.addEventListener("storage", refreshRecord);
  updateNav();
  refreshRecord();
})();
