(() => {
  const challenge = window.ShardRushChallenges;
  const status = document.querySelector("#dailyRushStatus");
  if (!challenge || !status) return;
  let rolloverTimer;
  function render() {
    window.clearTimeout(rolloverTimer);
    let storage;
    try { storage = window.localStorage; } catch { /* Show the course without a record. */ }
    const day = challenge.dayKey();
    const result = challenge.best(challenge.read(storage), day);
    document.querySelector("#dailyRushDate").textContent = `${day} · New course at 00:00 UTC`;
    status.textContent = result
      ? `${challenge.medal(result.score)} · Best ${result.score.toLocaleString()} · ${result.attempts} completed ${result.attempts === 1 ? "run" : "runs"}`
      : "Bronze 3,000 · Silver 9,000 · Gold 18,000";
    // Refresh at the course boundary even if the hub stays open overnight.
    // Hidden tabs refresh when shown instead of keeping a background timer.
    if (!document.hidden) {
      const now = Date.now();
      const nextDay = new Date(now);
      nextDay.setUTCHours(24, 0, 0, 0);
      rolloverTimer = window.setTimeout(render, Math.max(1, nextDay.getTime() - now));
    }
  }
  document.addEventListener("visibilitychange", render);
  window.addEventListener("pagehide", () => window.clearTimeout(rolloverTimer));
  window.addEventListener("pageshow", render);
  window.addEventListener("focus", render);
  window.addEventListener("storage", event => { if (event.key === challenge.key || event.key === null) render(); });
  render();
})();
