const { test, expect } = require('@playwright/test');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');

test('lost mobile create and join receipts recover across separate host restarts and finish the hand', async ({ browser }, info) => {
  const probe = require('node:net').createServer();
  probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  const directory = await mkdtemp(join(tmpdir(), 'poker-durable-seats-'));
  const baseURL = `http://127.0.0.1:${port}`;
  let child;
  async function start() {
    child = spawn(process.execPath, ['scripts/dev-server.mjs'], {
      cwd: resolve(__dirname, '../..'), windowsHide: true,
      env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), PEPE_POKER_DATA_DIR: directory, PEPE_POKER_EPHEMERAL: '0' },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await new Promise((resolve, reject) => {
      let output = '';
      const timeout = setTimeout(() => reject(new Error('Host startup timed out')), 10000);
      child.stdout.on('data', data => {
        output += data;
        if (output.includes('Emerald Arcade:')) { clearTimeout(timeout); resolve(); }
      });
      child.stderr.on('data', () => {});
      child.once('exit', code => { clearTimeout(timeout); reject(new Error('Host exited: ' + code)); });
    });
  }
  async function stop() {
    if (child && child.exitCode === null) { const done = once(child, 'exit'); child.kill(); await done; }
  }
  const host = await browser.newContext({ baseURL, viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  const guest = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    await start();
    const page = await host.newPage();
    let created;
    await page.route('**/api/pepe-poker', async route => {
      const response = await route.fetch(); created = await response.json();
      expect(response.status()).toBe(201); await route.abort();
    });
    await page.goto('/pepe-poker/index.html');
    await page.getByLabel('Screen name').fill('Restart host');
    await page.getByRole('button', { name: 'Create table', exact: true }).click();
    await expect(page.locator('#pending-seat')).toBeVisible();
    await expect.poll(() => Boolean(created)).toBe(true);
    await stop(); await start();
    await page.unroute('**/api/pepe-poker');
    await page.reload();
    await page.locator('#retry-seat').click();
    await expect(page.locator('.your-seat')).toContainText('Restart host');
    expect(new URL(page.url()).searchParams.get('room')).toBe(created.state.id);
    const path = '/api/pepe-poker/' + created.state.id;
    const headers = { authorization: 'Bearer ' + created.token };
    const guestPage = await guest.newPage();
    let joined;
    await guestPage.goto('/pepe-poker/index.html?room=' + created.state.id);
    await guestPage.route('**' + path + '/join', async route => {
      const response = await route.fetch(); joined = await response.json();
      expect(response.ok()).toBe(true); await route.abort();
    });
    await guestPage.getByLabel('Screen name').fill('Restart guest');
    await expect(guestPage.getByRole('button', { name: 'Join table', exact: true })).toBeEnabled();
    await guestPage.getByRole('button', { name: 'Join table', exact: true }).click();
    await expect(guestPage.locator('#pending-seat')).toBeVisible();
    await expect.poll(() => Boolean(joined)).toBe(true);
    expect((await host.request.post(path + '/deal', { headers, data: {} })).ok()).toBe(true);
    const guestHeaders = { authorization: 'Bearer ' + joined.token };
    const before = (await (await guest.request.get(path, { headers: guestHeaders })).json()).state;
    await stop(); await start();
    await guestPage.unroute('**' + path + '/join');
    await guestPage.reload(); await guestPage.locator('#retry-seat').click();
    await expect(guestPage.locator('.your-seat')).toContainText('Restart guest');
    await page.reload(); await expect(page.locator('.your-seat')).toContainText('Restart host');
    let state = (await (await guest.request.get(path, { headers: guestHeaders })).json()).state;
    expect(state.players).toHaveLength(2);
    expect(state.players[1].cards).toEqual(before.players[1].cards);
    expect(state.players[0].cards).toEqual([null, null]);
    expect(state.revision).toBe(before.revision + 1);
    await expect(page.locator('#call')).toBeVisible();
    await page.locator('#call').tap();
    await expect.poll(async () => (await (await guest.request.get(path, { headers: guestHeaders })).json()).state.turn).toBe(1);
    await expect(guestPage.locator('#call')).toBeVisible();
    await guestPage.locator('#call').tap();
    for (let actions = 0; actions < 12; actions++) {
      state = (await (await host.request.get(path, { headers })).json()).state;
      expect(state.players.reduce((sum, player) => sum + player.stack, 0) + state.pot).toBe(4000);
      if (state.turn === -1) break;
      const response = await host.request.post(path + '/act', { headers: state.turn === 0 ? headers : guestHeaders, data: { revision: state.revision, action: 'call' } });
      expect(response.ok()).toBe(true);
    }
    expect(state.turn).toBe(-1);
    expect(state.recentHands).toHaveLength(1);
    expect(state.players.reduce((sum, player) => sum + player.stack, 0)).toBe(4000);
    for (const active of [page, guestPage]) {
      expect(active.url().includes(created.token)).toBe(false);
      expect(active.url().includes(joined.token)).toBe(false);
      expect(await active.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await guestPage.screenshot({ path: info.outputPath('recovered-mobile-hand.png') });
  } finally { await host.close(); await guest.close(); await stop(); await rm(directory, { recursive: true, force: true }); }
});
