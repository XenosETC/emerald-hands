const { test, expect } = require("@playwright/test");
for (const width of [320, 390, 1280]) {
  test(`cabinet names stay still and fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    const title = page.locator('[data-cabinet="galaxy"] .cabinet-marquee');
    await title.scrollIntoViewIfNeeded();
    await expect(title).toHaveText("Emerald Galactic Heroes");
    await expect(title).toHaveCSS("animation-name", "none");
    await expect.poll(() => title.evaluate(node => node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1)).toBe(true);
    await expect(page.locator(".marquee-track, .marquee-motion-toggle")).toHaveCount(0);
  });
}
