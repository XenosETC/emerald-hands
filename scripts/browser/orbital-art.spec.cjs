const { test, expect } = require('@playwright/test');

for (const [name, count] of [['emerald-galactic-heroes', 8], ['etc-unstable-launch', 4], ['etc-rocket-simulator', 4]]) {
  test(name + ' captures every visible sprite pixel in exactly one complete frame', async ({ page }) => {
    await page.goto('/' + name + '.html');
    const result = await page.evaluate(async game => {
      const galaxy = game === 'emerald-galactic-heroes';
      const cells = galaxy ? Object.values(spriteMap) : rocketFrames;
      const image = galaxy ? sprites : game === 'etc-unstable-launch' ? rocketSource : rockets;
      await image.decode();
      const sheet = document.createElement('canvas');
      sheet.width = image.naturalWidth;
      sheet.height = image.naturalHeight;
      const pen = sheet.getContext('2d');
      pen.drawImage(image, 0, 0);
      const pixels = pen.getImageData(0, 0, sheet.width, sheet.height).data;
      let orphan = 0, edge = 0;
      const totals = cells.map(() => 0);
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] < 64) continue;
        const x = (i >> 2) % sheet.width, y = Math.floor((i >> 2) / sheet.width);
        let matches = 0;
        for (let n = 0; n < cells.length; n++) {
          const [left, top, width, height] = cells[n];
          if (x < left || x >= left + width || y < top || y >= top + height) continue;
          if (x === left || x === left + width - 1 || y === top || y === top + height - 1) edge++;
          totals[n]++;
          matches++;
        }
        if (matches !== 1) orphan++;
      }
      return { orphan, edge, visible: totals.filter(n => n > 100).length };
    }, name);
    expect(result).toEqual({ orphan: 0, edge: 0, visible: count });
  });
}

for (const name of ['etc-unstable-launch', 'etc-rocket-simulator']) {
  test(name + ' fills the flight viewport across rotations and holds a centered rocket', async ({ page }) => {
    await page.goto('/' + name + '.html');
    const camera = page.locator('main canvas');
    for (const [width, height] of [[390,844], [844,390], [320,568], [1366,768]]) {
      await page.setViewportSize({ width, height });
      await expect.poll(() => camera.evaluate(node => {
        // ResizeObserver reports fractional CSS pixels, particularly on short screens.
        const { width, height } = node.getBoundingClientRect();
        const ratio = width / height;
        return Math.abs(node.width - Math.round(Math.max(480, Math.min(2560, node.height * ratio))));
      })).toBe(0);
      await expect(camera).toHaveCSS('object-fit', 'cover');
      if (name === 'etc-rocket-simulator') {
        const box = await camera.boundingBox();
        const banner = await page.locator('#sectorTransition').boundingBox();
        expect(banner.y + banner.height).toBeLessThan(box.y + box.height * .30);
      }
    }
  });
}

for (const blocked of [false, true]) {
  test('Vault Node encounter draws ' + (blocked ? 'the backup hull on download failure' : 'its own portrait and boss hull'), async ({ page }) => {
    if (blocked) await page.route('**/vault-node-v1.png', route => route.abort());
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/pepe-space-unchained.html');
    await expect(page.locator('.vault-duel')).toBeVisible({ visible: !blocked });
    for (const [width, height] of [[568,320],[320,568],[844,390],[390,844]]) {
      await page.setViewportSize({ width, height });
      await expect(page.locator('#startButton')).toBeInViewport({ ratio: 1 });
    }
    await page.locator('#startButton').click();
    const image = await page.evaluate(async () => {
      await art.boss.decode();
      state.kills = state.nextBossKills;
      enemies.length = 0;
      state.spawnClock = 0;
      update(.05);
      state.boss.x = 950;
      const drawImage = ctx.drawImage;
      let src;
      ctx.drawImage = function (img, ...args) {
        src = img.src;
        return drawImage.call(this, img, ...args);
      };
      try { drawEnemies(); } finally { ctx.drawImage = drawImage; }
      return src;
    });
    expect(image).toContain(blocked ? 'corrupt-ship.png' : 'vault-node-v1.png');
  });
}
