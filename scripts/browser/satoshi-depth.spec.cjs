const { test, expect } = require('@playwright/test');

test('Genesis, treasury and all four destinations stay separate across card sizes', async ({page}) => {
  await page.goto('/satoshi-system.html');
  await page.locator('#genesisStar').click();
  for (const [width,height] of [[320,568],[390,844],[568,320],[667,375],[844,390],[1366,768]]) {
    await page.setViewportSize({width,height});
    const fit = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const apart = (a,b) => a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
      const map = rect('.monetary-system');
      const nodes = [...document.querySelectorAll('.system-core,.world-node,.gate-node')].map(e=>e.getBoundingClientRect());
      return map.width >= rect('.cosmos-card').width * .9 && nodes.length === 5 &&
        nodes.every(n => n.width>0 && n.left>=map.left && n.top>=map.top && n.right<=map.right && n.bottom<=map.bottom &&
          nodes.every(other=>n===other || apart(n,other))) &&
        apart(rect('#genesisStar'),rect('.primary-balance'));
    });
    expect(fit, 'Stage at '+width+'px').toBe(true);
  }
});

for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`Satoshi stale turns preserve another tab's purchase and reload at ${viewport.width}px`, async ({ page, context }, info) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize(viewport);
    await page.goto('/satoshi-system.html');
    const other = await context.newPage();
    await other.goto('/satoshi-system.html');
    for (let i = 0; i < 8; i++) await other.locator('#genesisStar').click();
    await other.locator('.strategy-screen-tools').getByRole('button', { name: 'Build', exact: true }).click();
    await other.locator('[data-buy="relay"]').click();
    const latest = await other.evaluate(() => localStorage.getItem('satoshi-system-save-v1'));
    expect(JSON.parse(latest).worlds.relay).toBe(1);
    await page.locator('#genesisStar').click();
    await expect(page.locator('#saveStatus')).toContainText('Another tab');
    await expect(page.locator('#genesisStar')).toBeDisabled();
    expect(await page.evaluate(() => window.__satoshiSystemDebug.snapshot().ticks)).toBe(0);
    expect(await page.evaluate(() => localStorage.getItem('satoshi-system-save-v1'))).toBe(latest);
    const reload = page.getByRole('button', { name: 'Reload latest save', exact: true });
    await expect(reload).toBeInViewport({ ratio: 1 });
    expect((await reload.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: info.outputPath('stale-tab-reload.png') });
    await Promise.all([page.waitForEvent('load'), reload.click()]);
    await expect(page.locator('#genesisStar')).toBeEnabled();
    expect(await page.evaluate(() => window.__satoshiSystemDebug.snapshot().worlds.relay)).toBe(1);
    await page.locator('#genesisStar').click();
    expect(await page.evaluate(() => window.__satoshiSystemDebug.snapshot().ticks)).toBe(9);
    expect(await page.evaluate(() => window.__satoshiSystemDebug.invariantHolds())).toBe(true);
    expect(errors).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  });
}
