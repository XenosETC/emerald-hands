const { test, expect } = require('@playwright/test');

for (const touch of [false, true]) {
  test(`pet keeps moving while carried and reacts to ${touch ? 'touch' : 'mouse'} release`, async ({ browser }, info) => {
    const context = await browser.newContext({ viewport: { width: touch ? 390 : 1280, height: 850 }, hasTouch: touch, reducedMotion: 'no-preference' });
    const page = await context.newPage();
    await page.goto('/');
    const pet = page.locator('.arcade-pet-companion');
    const sprite = pet.locator('.arcade-pet-sprite');
    const saved = await page.evaluate(() => localStorage.getItem('emerald-arcade-pets-v1'));
    const box = await pet.boundingBox();
    const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const client = touch ? await context.newCDPSession(page) : null;
    if (touch) {
      await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 140, y: 320 }] });
    } else {
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(140, 320, { steps: 6 });
    }
    await expect(pet).toHaveClass(/is-dragging/);
    await expect(sprite).toHaveCSS('animation-name', 'arcade-pet-carry');
    const first = await sprite.evaluate(node => getComputedStyle(node).transform);
    await expect.poll(() => sprite.evaluate(node => getComputedStyle(node).transform)).not.toBe(first);
    await page.screenshot({ path: info.outputPath('carried.png') });
    if (touch) await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.mouse.up();
    await expect(pet).not.toHaveClass(/is-dragging/);
    await expect(sprite).toHaveCSS('animation-name', 'arcade-pet-hop');
    await expect(sprite).toHaveCSS('animation-name', 'arcade-pet-idle');
    expect(await page.evaluate(() => localStorage.getItem('emerald-arcade-pets-v1'))).toBe(saved);
    await context.close();
  });
}

test('cancelled carrying clears its pose; reduced motion still allows positioning', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const pet = page.locator('.arcade-pet-companion');
  const sprite = pet.locator('.arcade-pet-sprite');
  const box = await pet.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(100, 280);
  await expect(pet).toHaveClass(/is-dragging/);
  await expect(sprite).toHaveCSS('animation-name', 'none');
  await pet.evaluate(node => node.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 1 })));
  await expect(pet).not.toHaveClass(/is-dragging/);
  await expect(pet).not.toHaveClass(/is-excited/);
  await page.mouse.up();
  expect((await pet.boundingBox()).y).toBeLessThan(box.y - 100);
});

test('leaving the window during a drag releases the carried pose', async ({ page }) => {
  await page.goto('/');
  const pet = page.locator('.arcade-pet-companion');
  const box = await pet.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(pet).toHaveClass(/is-dragging/);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(pet).not.toHaveClass(/is-dragging/);
  await expect(pet).toHaveCSS('cursor', 'grab');
  await page.mouse.up();
});

test('placing a pet preserves its idle animation and later resumes wandering', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.clock.install();
  await page.goto('/');
  const pet = page.locator('.arcade-pet-companion');
  const sprite = pet.locator('.arcade-pet-sprite');
  const box = await pet.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(300, 300);
  await page.mouse.up();
  await page.clock.runFor(1200);
  await expect(sprite).toHaveCSS('animation-name', 'arcade-pet-idle');
  await expect(pet).not.toHaveClass(/is-walking/);
  await page.clock.runFor(15000);
  await expect(pet).toHaveClass(/is-walking/);
  await expect(sprite).toHaveCSS('animation-name', 'arcade-pet-walk');
});
