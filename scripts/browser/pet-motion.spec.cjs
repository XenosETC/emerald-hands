const { test, expect } = require("@playwright/test");

test.use({ reducedMotion: "no-preference" });

for (const width of [390, 1280]) {
  test(`shared game companion component respects reduced motion during excitement at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    // Focus games intentionally omit the roaming decoration. Exercise its runtime
    // pause and game-polish specificity contract in an isolated component fixture.
    await page.route("**/shared-pet-component.html", route => route.fulfill({
      contentType: "text/html", body: `<!doctype html><html><head><link rel="stylesheet" href="/game-polish.css?v=1"></head>
      <body class="arcade-game" data-game="wars"><main><h1>Shared companion component</h1></main>
      <script src="/arcade.js?v=sanctuary-1"></script><script src="/arcade-pet.js?v=sanctuary-1"></script></body></html>`,
    }));
    await page.goto("/shared-pet-component.html");
    const companion = page.locator(".arcade-pet-companion");
    const sprite = companion.locator(".arcade-pet-sprite");
    await expect(companion).toBeVisible();
    expect(await companion.evaluate(node => getComputedStyle(node).borderTopWidth)).toBe("0px");
    expect(await companion.evaluate(node => getComputedStyle(node).backgroundImage)).toBe("none");
    const saved = await page.evaluate(() => localStorage.getItem("emerald-arcade-pets-v1"));
    await expect(companion).toHaveClass(/is-walking/, { timeout: 7000 });
    const origin = await companion.boundingBox();
    await page.waitForTimeout(450);
    const walking = await companion.boundingBox();
    expect(Math.abs(walking.x - origin.x)).toBeGreaterThan(3);
    const facing = await sprite.evaluate(node => node.style.getPropertyValue("--pet-facing"));
    expect(facing).toBe(walking.x < origin.x ? "-1" : "1");
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await expect(companion).not.toHaveClass(/is-walking/);
    const paused = await companion.boundingBox();
    await page.waitForTimeout(450);
    expect(Math.abs((await companion.boundingBox()).x - paused.x)).toBeLessThan(1);
    expect(await page.evaluate(() => localStorage.getItem("emerald-arcade-pets-v1"))).toBe(saved);
    await page.getByRole("button", { name: "Resume game", exact: true }).click();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", { name: "Pet switcher", exact: true }).click();
    await expect(companion).toHaveClass(/is-excited/);
    expect(await sprite.evaluate(node => getComputedStyle(node).animationName)).toBe("none");
    await page.locator('.arcade-pet-option[data-pet="pepe"]').click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Pet switcher", exact: true })).toHaveAttribute("aria-expanded", "false");
  });
}

for (const width of [390, 1280]) {
  test(`homepage companion remains usable with reduced motion at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    const companion = page.locator(".arcade-pet-companion");
    await expect(companion).toBeVisible();
    await expect(companion).toHaveClass(/is-walking/, { timeout: 7000 });
    const saved = await page.evaluate(() => localStorage.getItem("emerald-arcade-pets-v1"));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.getByRole("button", { name: "Pet switcher", exact: true }).click();
    await expect(companion.locator(".arcade-pet-sprite")).toHaveCSS("animation-name", "none");
    await page.keyboard.press("Escape");
    expect(await page.evaluate(() => localStorage.getItem("emerald-arcade-pets-v1"))).toBe(saved);
  });
}

for (const touch of [false, true]) {
  test(`pet can be moved with ${touch ? "touch" : "mouse"} without changing saves`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: touch ? 390 : 1280, height: 850 }, hasTouch: touch, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.goto("/");
    const pet = page.locator(".arcade-pet-companion");
    await expect(pet).toBeVisible();
    const before = await page.evaluate(() => localStorage.getItem("emerald-arcade-pets-v1"));
    const box = await pet.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    if (touch) {
      const client = await context.newCDPSession(page);
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 100, y: 300 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(100, 300, { steps: 8 });
      await page.mouse.up();
    }
    const moved = await pet.boundingBox();
    expect(Math.abs(moved.y - (300 - box.height / 2))).toBeLessThan(2);
    expect(Math.abs(moved.x - (100 - box.width / 2))).toBeLessThan(2);
    await pet.focus();
    await page.keyboard.press("ArrowUp");
    expect((await pet.boundingBox()).y).toBeLessThan(moved.y - 10);
    expect(await page.evaluate(() => localStorage.getItem("emerald-arcade-pets-v1"))).toBe(before);
    await context.close();
  });
}
