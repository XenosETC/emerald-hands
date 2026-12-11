const { test, expect } = require('@playwright/test');

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

for (const input of ['touch', 'keyboard']) {
  test(`paused ${input} actions cannot spend grenades after resuming`, async ({ page }) => {
    await page.clock.install();
    await page.goto('/kontra-kek-wars/index.html');
    await page.locator('#start').tap();
    await page.clock.runFor(50);
    await page.locator('#pause').tap();
    if (input === 'touch') await page.getByRole('button', { name: 'Throw grenade', exact: true }).tap();
    else await page.keyboard.press('c');
    expect(await page.evaluate(() => kekDiagnostics().grenades)).toBe(3);
    await page.locator('#pause').tap();
    await page.clock.runFor(100);
    expect(await page.evaluate(() => kekDiagnostics().grenades)).toBe(3);
    await page.getByRole('button', { name: 'Throw grenade', exact: true }).tap();
    await page.clock.runFor(50);
    expect(await page.evaluate(() => kekDiagnostics().grenades)).toBe(2);
  });
}

test('native touch run fires, earns spread shot, jumps, dashes and throws one grenade', async ({ page }, info) => {
  test.setTimeout(60000);
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  await page.clock.install();
  await page.goto('/kontra-kek-wars/index.html');
  await page.locator('#start').tap();
  const cdp = await page.context().newCDPSession(page);
  const point = async name => {
    const box = await page.getByRole('button', { name, exact: true }).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const right = await point('Move right'), fire = await point('Fire weapon');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...right, id: 1 }, { ...fire, id: 2 }] });
  await page.clock.runFor(3400);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const fought = await page.evaluate(() => kekDiagnostics());
  expect(fought.mode).toBe('playing');
  expect(fought.kills).toBeGreaterThan(0);
  expect(fought.combat.shots).toBeGreaterThan(10);
  expect(fought.weapon).toBe('SPREAD');
  await page.getByRole('button', { name: 'Throw grenade', exact: true }).tap();
  await page.clock.runFor(50);
  expect(await page.evaluate(() => kekDiagnostics().grenades)).toBe(2);
  const jump = await point('Jump');
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...jump, id: 3 }] });
  await page.clock.runFor(150);
  expect(await page.evaluate(() => kekDiagnostics().pose.grounded)).toBe(false);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const x = await page.evaluate(() => kekDiagnostics().x);
  await page.getByRole('button', { name: 'Dodge dash', exact: true }).tap();
  await page.clock.runFor(50);
  expect(await page.evaluate(() => kekDiagnostics().x)).toBeGreaterThan(x + 10);
  expect(await page.evaluate(() => kekDiagnostics().dashCool)).toBeGreaterThan(1);
  await page.screenshot({ path: info.outputPath('earned-spread-mobile.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  expect(errors).toEqual([]);
});

test('natural enemy fire defeats an idle operative and native redeploy resets the run', async ({ page }, info) => {
  test.setTimeout(60000);
  await page.clock.install();
  await page.goto('/kontra-kek-wars/index.html');
  await page.locator('#start').tap();
  await page.clock.runFor(16000);
  expect(await page.evaluate(() => kekDiagnostics().mode)).toBe('dead');
  await expect(page.locator('#start')).toContainText('REDEPLOY');
  await page.screenshot({ path: info.outputPath('native-defeat.png') });
  await page.locator('#start').tap();
  await page.clock.runFor(50);
  const retry = await page.evaluate(() => kekDiagnostics());
  expect(retry.mode).toBe('playing'); expect(retry.hp).toBe(5);
  expect(retry.x).toBe(70); expect(retry.score).toBe(0); expect(retry.grenades).toBe(3);
});

for (const mission of [2, 3]) test(`realm ${mission} deploys and supports native mobile combat`, async ({ page }) => {
  test.setTimeout(60000);
  await page.clock.install();
  await page.goto('/kontra-kek-wars/index.html');
  await page.locator(`[data-mission="${mission}"]`).tap();
  await page.locator('#start').tap();
  await page.keyboard.down('ArrowRight'); await page.keyboard.down('x');
  await page.clock.runFor(2500);
  await page.keyboard.up('ArrowRight'); await page.keyboard.up('x');
  const state = await page.evaluate(() => kekDiagnostics());
  expect(state.mission).toBe(mission); expect(state.mode).toBe('playing');
  expect(state.x).toBeGreaterThan(500); expect(state.combat.shots).toBeGreaterThan(10);
  expect(state.kills).toBeGreaterThan(0);
});
