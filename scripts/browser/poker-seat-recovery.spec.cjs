const { test, expect } = require('@playwright/test');
test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });

async function create(page, name = 'Recovery host') {
  await page.goto('/pepe-poker/index.html');
  await page.getByLabel('Screen name').fill(name);
  await page.getByRole('button', { name: 'Create table', exact: true }).click();
  await expect(page.locator('.your-seat')).toHaveCount(1);
  return new URL(page.url()).searchParams.get('room');
}

test('a lost create response survives reload and recovers its original table once', async ({ page, request }) => {
  let accepted, aborted = false, posts = 0;
  await page.route('**/api/pepe-poker', async route => {
    posts++;
    const response = await route.fetch();
    accepted = await response.json();
    expect(response.status()).toBe(201);
    await route.abort(); aborted = true;
  });
  await page.goto('/pepe-poker/index.html');
  await page.getByLabel('Screen name').fill('Lost create');
  await page.getByRole('button', { name: 'Create table', exact: true }).click();
  await expect(page.locator('#pending-seat')).toBeVisible();
  await expect.poll(() => posts).toBe(1);
  await expect.poll(() => aborted).toBe(true);
  await page.unroute('**/api/pepe-poker');
  await page.reload();
  await expect(page.locator('#pending-seat')).toContainText('Lost create');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByRole('button', { name: 'Create table', exact: true })).toBeDisabled();
  await page.locator('#retry-seat').click();
  await expect(page.locator('.your-seat')).toContainText('Lost create');
  await expect(page.locator('#pending-seat')).toBeHidden();
  expect(new URL(page.url()).searchParams.get('room')).toBe(accepted.state.id);
  const state = (await (await request.get('/api/pepe-poker/' + accepted.state.id)).json()).state;
  expect(state.players).toHaveLength(1);
  expect(await page.evaluate(() => sessionStorage.getItem('pepe-poker:pending-seat'))).toBeNull();
});

test('a lost join response recovers the same seat after reload without a duplicate player', async ({ page, request }) => {
  const host = await (await request.post('/api/pepe-poker', { data: { name: 'Join host' } })).json();
  const path = '/api/pepe-poker/' + host.state.id;
  let accepted, aborted = false;
  await page.goto('/pepe-poker/index.html?room=' + host.state.id);
  await expect(page.getByRole('button', { name: 'Join table', exact: true })).toBeEnabled();
  await page.route('**' + path + '/join', async route => {
    const response = await route.fetch(); accepted = await response.json();
    expect(response.ok()).toBe(true); await route.abort(); aborted = true;
  });
  await page.getByLabel('Screen name').fill('Lost guest');
  await page.getByRole('button', { name: 'Join table', exact: true }).click();
  await expect(page.locator('#pending-seat')).toBeVisible();
  await expect.poll(() => Boolean(accepted)).toBe(true);
  await expect.poll(() => aborted).toBe(true);
  await page.unroute('**' + path + '/join');
  await page.reload();
  await page.locator('#retry-seat').click();
  await expect(page.locator('.your-seat')).toContainText('Lost guest');
  const state = (await (await request.get(path)).json()).state;
  expect(state.players.map(player => player.name)).toEqual(['Join host', 'Lost guest']);
  expect(await page.evaluate(id => sessionStorage.getItem('pepe-poker:' + id), host.state.id)).toBe(accepted.token);
});

test('a private backup restores a seat in a fresh mobile browser without putting credentials in links', async ({ page, browser, request }, info) => {
  const id = await create(page);
  const hostToken = await page.evaluate(id => sessionStorage.getItem('pepe-poker:' + id), id);
  const path = '/api/pepe-poker/' + id;
  const guest = await (await request.post(path + '/join', { data: { name: 'Mobile guest' } })).json();
  await request.post(path + '/deal', { headers: { authorization: 'Bearer ' + hostToken }, data: {} });
  await page.locator('#seat-recovery').click();
  await page.locator('#show-seat-code').click();
  const code = await page.locator('#seat-code').inputValue();
  expect(code).toMatch(/^PP1\./);
  await page.locator('#close-seat-recovery').click();
  await expect(page.locator('#seat-code')).toHaveValue('');
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  try {
    const restored = await context.newPage();
    await restored.goto('/pepe-poker/index.html');
    await restored.locator('#seat-recovery').click();
    await restored.locator('#restore-seat-code').fill(code);
    await expect(restored.locator('#seat-recovery-dialog')).toContainText('Do not share it as an invite');
    await restored.screenshot({ path: info.outputPath('recovery-mobile-dialog.png'), mask: [restored.locator('#restore-seat-code')] });
    expect(await restored.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await restored.locator('#restore-seat').click();
    await expect(restored.locator('.your-seat')).toContainText('Recovery host');
    expect(new URL(restored.url()).search).toBe('?room=' + id);
    const token = await restored.evaluate(id => sessionStorage.getItem('pepe-poker:' + id), id);
    expect(restored.url()).not.toContain(token);
    await restored.locator('#invite').click();
    const invite = await restored.locator('#invite-link').inputValue();
    expect(invite).not.toContain(token); expect(invite).not.toContain(code);
    await restored.reload(); await expect(restored.locator('.your-seat')).toHaveCount(1);
    let completed;
    for (let step = 0; step < 16; step++) {
      const state = (await (await context.request.get(path, { headers: { authorization: 'Bearer ' + token } })).json()).state;
      if (state.turn === -1) { completed = state; break; }
      if (state.turn === state.index) {
        await expect(restored.locator('#call')).toBeVisible();
        await restored.locator('#call').click();
        await expect.poll(async () => (await (await context.request.get(path)).json()).state.revision).toBe(state.revision + 1);
      } else {
        expect((await context.request.post(path + '/act', { headers: { authorization: 'Bearer ' + guest.token }, data: { action: 'call', revision: state.revision } })).ok()).toBe(true);
      }
    }
    expect(completed?.turn).toBe(-1);
    expect(completed.players.reduce((sum, player) => sum + player.stack, 0)).toBe(4000);
    await restored.reload(); await expect(restored.locator('.your-seat')).toHaveCount(1);
  } finally { await context.close(); }
});

test('invalid and rejected recovery codes preserve the current private seat', async ({ page }) => {
  const id = await create(page, 'Original seat');
  const original = await page.evaluate(id => sessionStorage.getItem('pepe-poker:' + id), id);
  await page.locator('#seat-recovery').click();
  await page.locator('#restore-seat-code').fill('not a private code');
  await page.locator('#restore-seat').click();
  await expect(page.locator('#seat-recovery-status')).toContainText('complete Pepe Poker');
  const rejected = 'PP1.' + Buffer.from(JSON.stringify({ room: id, token: 'a'.repeat(24) })).toString('base64url');
  await page.locator('#restore-seat-code').fill(rejected);
  await page.locator('#restore-seat').click();
  await expect(page.locator('#seat-recovery-status')).toContainText('could not restore');
  expect(await page.evaluate(id => sessionStorage.getItem('pepe-poker:' + id), id)).toBe(original);
  expect(page.url()).not.toContain(original);
  await page.locator('#close-seat-recovery').click();
  await expect(page.locator('.your-seat')).toContainText('Original seat');
});

for (const failure of ['offline', '503', '409']) test(`a ${failure} pending receipt retry preserves a different active seat`, async ({ page, request }) => {
  let aborted = false;
  await page.route('**/api/pepe-poker', async route => {
    await route.fetch(); await route.abort(); aborted = true;
  });
  await page.goto('/pepe-poker/index.html');
  await page.getByLabel('Screen name').fill('Pending A');
  await page.getByRole('button', { name: 'Create table', exact: true }).click();
  await expect.poll(() => aborted).toBe(true);
  await page.unroute('**/api/pepe-poker');
  const host = await (await request.post('/api/pepe-poker', { data: { name: 'Active B' } })).json();
  const path = '/api/pepe-poker/' + host.state.id;
  await request.post(path + '/join', { data: { name: 'Guest B' } });
  await request.post(path + '/deal', { headers: { authorization: 'Bearer ' + host.token }, data: {} });
  const code = 'PP1.' + Buffer.from(JSON.stringify({ room: host.state.id, token: host.token })).toString('base64url');
  await page.locator('#seat-recovery').click();
  await page.locator('#restore-seat-code').fill(code); await page.locator('#restore-seat').click();
  await expect(page.locator('.your-seat')).toContainText('Active B');
  const url = page.url();
  await page.route('**/api/pepe-poker', route => failure === 'offline' ? route.abort() : route.fulfill({ status: Number(failure), json: { error: 'Receipt unavailable' } }));
  await page.locator('#retry-seat').click();
  await expect(page.locator('#notice')).toContainText('current seat is unchanged');
  expect(page.url()).toBe(url);
  await expect(page.locator('.your-seat')).toContainText('Active B');
  await expect(page.locator('#call')).toBeVisible(); await expect(page.locator('#call')).toBeEnabled();
  expect(await page.evaluate(id => sessionStorage.getItem('pepe-poker:' + id), host.state.id)).toBe(host.token);
  await page.locator('#call').click();
  await expect.poll(async () => (await (await request.get(path)).json()).state.revision).toBe(3);
});

test('blocked session storage keeps a lost create receipt recoverable in memory', async ({ page }) => {
  await page.addInitScript(() => { const native = Storage.prototype.setItem; Storage.prototype.setItem = function(key, value) {
    if (this === sessionStorage) throw new DOMException('Blocked', 'SecurityError');
    return native.call(this, key, value);
  }; });
  let aborted = false;
  await page.route('**/api/pepe-poker', async route => { await route.fetch(); await route.abort(); aborted = true; });
  await page.goto('/pepe-poker/index.html');
  await page.getByLabel('Screen name').fill('Memory receipt');
  await page.getByRole('button', { name: 'Create table', exact: true }).click();
  await expect.poll(() => aborted).toBe(true);
  await expect(page.locator('#pending-seat')).toContainText('keep this tab open');
  await page.unroute('**/api/pepe-poker'); await page.locator('#retry-seat').click();
  await expect(page.locator('.your-seat')).toContainText('Memory receipt');
  await expect(page.locator('#pending-seat')).toBeHidden();
});

for (const dismiss of ['Done', 'Escape']) test(`a delayed seat restore dismissed with ${dismiss} cannot replace the current seat`, async ({ page, request }) => {
  const current = await create(page, 'Keep current');
  const original = await page.evaluate(id => sessionStorage.getItem('pepe-poker:' + id), current);
  const other = await (await request.post('/api/pepe-poker', { data: { name: 'Delayed other' } })).json();
  const code = 'PP1.' + Buffer.from(JSON.stringify({ room: other.state.id, token: other.token })).toString('base64url');
  let release, started = false;
  const ready = new Promise(resolve => { release = resolve; });
  await page.route('**/api/pepe-poker/' + other.state.id, async route => { started = true; const response = await route.fetch(); await ready; await route.fulfill({ response }); });
  await page.locator('#seat-recovery').click(); await page.locator('#restore-seat-code').fill(code);
  await page.locator('#restore-seat').click(); await expect.poll(() => started).toBe(true);
  if (dismiss === 'Done') await page.locator('#close-seat-recovery').click(); else await page.keyboard.press('Escape');
  await expect(page.locator('#seat-recovery-dialog')).not.toBeVisible();
  release();
  await expect(page.locator('#restore-seat')).toBeEnabled();
  await expect(page.locator('.your-seat')).toContainText('Keep current');
  expect(new URL(page.url()).searchParams.get('room')).toBe(current);
  expect(await page.evaluate(id => sessionStorage.getItem('pepe-poker:' + id), current)).toBe(original);
  expect(await page.evaluate(id => sessionStorage.getItem('pepe-poker:' + id), other.state.id)).toBeNull();
});
