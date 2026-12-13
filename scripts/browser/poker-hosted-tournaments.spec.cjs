const { test, expect } = require('@playwright/test');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { mkdtemp, rm } = require('node:fs/promises');
const { randomBytes } = require('node:crypto');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');

test('a standalone persistent host restores mobile tournament authority, a lost registration and the same seating preview', async ({ browser }, info) => {
  const probe = require('node:net').createServer();
  probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
  const port = probe.address().port; await new Promise(resolve => probe.close(resolve));
  const directory = await mkdtemp(join(tmpdir(), 'poker-hosted-tournament-'));
  const baseURL = `http://127.0.0.1:${port}`;
  const directorAccess = 'private-pilot-test-access';
  let child;
  async function start() {
    child = spawn(process.execPath, ['scripts/dev-server.mjs'], {
      cwd: resolve(__dirname, '../..'), windowsHide: true,
      env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), PEPE_POKER_DATA_DIR: directory, PEPE_POKER_EPHEMERAL: '0', PEPE_POKER_STANDALONE: '1', PEPE_POKER_TOURNAMENT_CREATION_KEY: directorAccess },
      stdio: ['ignore', 'pipe', 'pipe']
    });
    await new Promise((resolve, reject) => {
      let output = '';
      const timeout = setTimeout(() => reject(new Error('Persistent host startup timed out')), 10000);
      child.stdout.on('data', data => { output += data; if (output.includes('Emerald Arcade:')) { clearTimeout(timeout); resolve(); } });
      child.stderr.on('data', () => {});
      child.once('exit', code => { clearTimeout(timeout); reject(new Error('Persistent host exited: ' + code)); });
    });
  }
  async function stop() {
    if (child && child.exitCode === null) { const stopped = once(child, 'exit'); child.kill(); await stopped; }
  }
  const host = await browser.newContext({ baseURL, viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  const guest = await browser.newContext({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  try {
    await start();
    expect(await (await host.request.get('/healthz')).json()).toEqual({ status: 'ready', poker: { durable: true } });
    expect((await host.request.post('/api/pepe-poker-tournaments', { data: { name: 'Blocked event', seatKey: randomBytes(32).toString('base64url') } })).status()).toBe(403);
    const page = await host.newPage();
    await page.goto('/pepe-poker/tournaments.html');
    await page.getByLabel('Event name').fill('Persistent Pepes');
    await page.getByLabel('Director access key (if required by host)').fill(directorAccess);
    await page.getByRole('button', { name: 'Create event', exact: true }).click();
    await expect(page.locator('#your-role')).toContainText('director');
    expect(await page.locator('#director-key').inputValue()).toBe('');
    expect(await page.evaluate(() => JSON.stringify({ session: { ...sessionStorage }, local: { ...localStorage } }))).not.toContain(directorAccess);
    const id = new URL(page.url()).searchParams.get('event');
    const hostToken = await page.evaluate(id => sessionStorage.getItem('pepe-poker:tournament-seat:' + id), id);
    const headers = { authorization: 'Bearer ' + hostToken }, path = '/api/pepe-poker-tournaments/' + id;
    await page.getByLabel('Screen name').fill('Director Pepe');
    await page.getByRole('button', { name: 'Register as a player', exact: true }).click();
    await expect(page.locator('#your-role')).toContainText('director and registered');
    for (let player = 2; player <= 8; player++) {
      expect((await host.request.post(path + '/join', { data: { name: 'Pepe ' + player, seatKey: randomBytes(32).toString('base64url') } })).ok()).toBe(true);
    }
    const guestPage = await guest.newPage();
    await guestPage.goto('/pepe-poker/tournaments.html?event=' + id);
    await expect(guestPage.getByRole('button', { name: 'Register as a player', exact: true })).toBeEnabled();
    let accepted, aborted = false;
    await guestPage.route('**' + path + '/join', async route => {
      const response = await route.fetch(); accepted = await response.json();
      expect(response.ok()).toBe(true); await route.abort(); aborted = true;
    });
    await guestPage.getByLabel('Screen name').fill('Mobile ninth');
    await guestPage.getByRole('button', { name: 'Register as a player', exact: true }).click();
    await expect(guestPage.locator('#pending-request')).toBeVisible();
    await expect.poll(() => aborted).toBe(true);
    await expect(page.locator('#event-summary')).toContainText('9 of 16');
    await page.getByRole('button', { name: 'Close registration & preview seats' }).click();
    await expect(page.locator('#seating-panel')).toBeVisible();
    const before = (await (await host.request.get(path, { headers })).json()).state;
    expect(before.persistence.durable).toBe(true);
    expect(before.plan.map(table => table.entrants.length)).toEqual([5, 4]);
    await stop(); await start();
    const directorReceipt = await host.request.post('/api/pepe-poker-tournaments', { data: { name: 'Persistent Pepes', seatKey: hostToken } });
    expect(directorReceipt.status()).toBe(200);
    const recoveredDirector = await directorReceipt.json();
    expect(recoveredDirector.recovered).toBe(true); expect(recoveredDirector.state.id).toBe(id);
    await page.reload();
    await expect(page.locator('#your-role')).toContainText('director and registered as Director Pepe · Table 1, seat 1');
    await expect(page.locator('.preview-table')).toHaveCount(2);
    await guestPage.unroute('**' + path + '/join'); await guestPage.reload();
    await expect(guestPage.locator('#pending-request')).toContainText('Mobile ninth');
    await guestPage.locator('#recover-pending').click();
    await expect(guestPage.locator('#your-role')).toContainText('Mobile ninth · Table 1, seat 5');
    await expect(guestPage.locator('#pending-request')).toBeHidden();
    await expect(guestPage.locator('#director-controls')).toBeHidden();
    expect(await guestPage.evaluate(id => sessionStorage.getItem('pepe-poker:tournament-seat:' + id), id)).toBe(accepted.token);
    const after = (await (await host.request.get(path, { headers })).json()).state;
    expect(after.plan).toEqual(before.plan); expect(after.entrants).toEqual(before.entrants);
    expect(after.entrantCount).toBe(9); expect(after.host).toBe(true); expect(after.index).toBe(0);
    const publicState = await (await guest.request.get(path)).json();
    for (const secret of ['tokenHash', 'directorHash', hostToken, accepted.token]) expect(JSON.stringify(publicState)).not.toContain(secret);
    for (const module of ['/pepe-poker/tournaments-api.mjs', '/pepe-poker/tournament-model.mjs', '/scripts/dev-server.mjs']) expect((await host.request.get(module)).status()).toBe(404);
    for (const active of [page, guestPage]) {
      expect(active.url()).not.toContain(hostToken); expect(active.url()).not.toContain(accepted.token);
      expect(await active.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(active.locator('#seating-panel')).toContainText('tournament hands not started');
    }
    await guestPage.screenshot({ path: info.outputPath('restored-mobile-tournament.png'), fullPage: true });
  } finally { await host.close(); await guest.close(); await stop(); await rm(directory, { recursive: true, force: true }); }
});
