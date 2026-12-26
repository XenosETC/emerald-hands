(() => {
  const library = window.ArcadeLibrary;
  if (!library || !document.currentScript) return;
  const base = new URL(".", document.currentScript.src);
  const game = library.games.find(item => new URL(item.path, base).pathname === location.pathname);
  if (!game) return;
  const parameter = library.modeParameter?.(game.id);
  if (parameter) {
    const query = new URLSearchParams(location.search || "");
    const target = library.destination({id:game.id, mode:query.get(parameter)});
    const wardrobe = game.id === "pets" && location.hash === "#wardrobe";
    if (query.get("from") === "passport" && (target !== game.path || wardrobe)) {
      // Only the local hub is a valid return target. Keep compact labels on small screens.
      document.addEventListener("DOMContentLoaded", () => {
        for (const link of document.querySelectorAll('a[href="index.html"], a[href="../index.html"]')) {
          link.setAttribute("href", link.getAttribute("href") + "#passport");
          link.title = "Return to Arcade Passport";
          link.setAttribute("aria-label", link.title);
        }
      }, {once:true});
    }
  }
  function record() {
    try {
      // An opening/mode choice is navigation history, never completion or a reward.
      const mode = parameter ? new URLSearchParams(location.search || "").get(parameter) : undefined;
      library.write(localStorage, library.visit(library.read(localStorage), game.id, Date.now(), mode));
    } catch { /* Storage can be unavailable; opening the game must still work. */ }
  }
  if (parameter) window.addEventListener?.("arcade:modechange", record);
  record();
})();
