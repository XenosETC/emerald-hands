const { test, expect } = require('@playwright/test');
test.use({ hasTouch: true });

for (const size of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`earned-fund defense and live targeting survive five waves and reload at ${size.width}px`, async ({ page }, info) => {
    test.setTimeout(120000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize(size); await page.clock.install();
    await page.goto('/pepe-tower-defense.html'); await page.locator('#startButton').tap();
    await page.locator('[data-pad="0"]').tap(); await page.locator('[data-pad="1"]').tap();
    await page.locator('#speedButton').tap();
    let inspectedTarget = false;
    for (let wave = 1; wave <= 5; wave++) {
      await page.locator('#waveButton').tap();
      for (let step = 0; step < 100; step++) {
        await page.clock.runFor(2000);
        const readout = await page.locator('#towerTargetReadout').textContent();
        if (!inspectedTarget && readout.includes('HP · direct hit now')) {
          inspectedTarget = true;
          await page.evaluate(() => window.EmeraldArcade.setPaused(true));
          await expect(page.locator('#towerTargetReadout')).toContainText('paused');
          const held = await page.locator('#towerTargetReadout').textContent();
          await page.clock.runFor(1000); await expect(page.locator('#towerTargetReadout')).toHaveText(held);
          await page.evaluate(() => window.EmeraldArcade.setPaused(false));
          await page.screenshot({ path: info.outputPath('live-target-mobile.png') });
        }
        if (!(await page.locator('#waveButton').isDisabled())) break;
      }
      await expect(page.locator('#campaignLabel')).toContainText(`${wave} / 50`);
      // Buy from actual earned shards at build breaks; never seed currency or wave state.
      for (let pad = 0; pad < 9; pad++) {
        const button = page.locator(`[data-pad="${pad}"]`);
        const label = await button.getAttribute('aria-label');
        if (label.includes('Build') && !(await button.isDisabled())) await button.tap();
      }
      for (let pad = 0; pad < 9; pad++) {
        const button = page.locator(`[data-pad="${pad}"]`);
        if ((await button.getAttribute('aria-label')).includes('Pepe Blaster')) {
          await button.tap();
          const upgrade = page.locator('[data-upgrade-path="power"]');
          if (!(await upgrade.isDisabled())) await upgrade.tap();
        }
      }
    }
    expect(inspectedTarget).toBe(true);
    expect(Number(await page.locator('#vaultLabel').textContent())).toBeGreaterThan(0);
    const shards = await page.locator('#shardLabel').textContent();
    await page.reload(); await page.locator('#resumeDefenseButton').tap();
    await expect(page.locator('#waveLabel')).toHaveText('6');
    await expect(page.locator('#shardLabel')).toHaveText(shards);
    await page.locator('[data-pad="0"]').tap();
    await expect(page.locator('#towerTargetReadout')).toHaveText('Target preview appears during waves.');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
    await page.screenshot({ path: info.outputPath('wave-six-resumed.png') });
  });
}
