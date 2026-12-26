const { test, expect } = require('@playwright/test');

test.use({ hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

async function checkLayers(page, selectors) {
  const collisions = await page.evaluate(selectors => {
    const layers = selectors.map(selector => {
      const node = document.querySelector(selector);
      if (!node) throw Error('Missing layer ' + selector);
      const box = node.getBoundingClientRect();
      return { selector, box, visible: box.width && box.height && getComputedStyle(node).visibility !== 'hidden' };
    }).filter(layer => layer.visible);
    const issues = [];
    for (const [i, a] of layers.entries()) {
      const { left, top, right, bottom } = a.box;
      if (left < -1 || top < -1 || right > innerWidth + 1 || bottom > innerHeight + 1) issues.push(a.selector + ' outside view');
      for (const b of layers.slice(i + 1)) {
        if (right > b.box.left && bottom > b.box.top && left < b.box.right && top < b.box.bottom)
          issues.push(a.selector + ' covers ' + b.selector);
      }
    }
    return issues;
  }, selectors);
  expect(collisions, JSON.stringify(page.viewportSize())).toEqual([]);
}

const phones = [{width:320,height:568},{width:390,height:844},{width:568,height:320},{width:844,height:390}];

test('Academy HUD keeps the trail, mentor prompt and journal in separate lanes', async ({page}) => {
  await page.goto('/pepe-soul-world/index.html');
  await page.locator('#begin').tap();
  for (const size of phones) {
    await page.setViewportSize(size);
    await expect(page.locator('#academy-trail')).toBeVisible();
    await checkLayers(page, ['.quest-strip','.hud','#toast','.domain-action','.interaction','.warp-status','.journal-launch','.touch']);
  }
});

test('Relic Rumble preserves fighter order and centered timer across phone rotation', async ({page}) => {
  await page.goto('/pepe-relic-rumble.html');
  const hud = page.locator('.rumble-hud');
  await expect(hud).toBeHidden();
  for (const size of phones) {
    await page.setViewportSize(size);
    for (const mode of ['pvp','tournament']) {
      const card = page.locator('[data-mode='+mode+']');
      await expect(card).toBeInViewport({ratio:1});
      expect(await card.evaluate(el=>getComputedStyle(el,'::after').backgroundImage)).toContain('-pepe.png');
    }
  }
  await page.locator('[data-mode=tournament]').tap();
  await expect(hud).toBeHidden();
  await page.locator('#launchButton').tap();
  await expect(hud).toBeVisible();
  for (const size of phones) {
    await page.setViewportSize(size);
    const [left,clock,right] = await page.locator('.rumble-hud > div').evaluateAll(nodes =>
      nodes.map(node => node.getBoundingClientRect().x));
    expect(left).toBeLessThan(clock);
    expect(clock).toBeLessThan(right);
    await checkLayers(page, ['.fighter-panel','.round-panel','.fighter-panel--right','.rumble-touch-controls']);
  }
});

test('One More Launch keeps the instruments out of the altitude and route readouts', async ({page}) => {
  await page.goto('/pepe-one-more-launch/index.html');
  await expect(page.locator('#launch')).toBeEnabled();
  for (const size of phones) {
    await page.setViewportSize(size);
    await checkLayers(page, ['.telemetry','.world-title','.world-route','.instruments','.flight-deck']);
  }
});
