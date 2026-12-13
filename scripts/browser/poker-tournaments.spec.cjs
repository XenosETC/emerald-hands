const { test, expect } = require('@playwright/test');
const { randomBytes } = require('node:crypto');
const key = () => randomBytes(32).toString('base64url');
const api = '/api/pepe-poker-tournaments';
test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });

async function create(page, name = 'Private Pepes') {
  await page.goto('/pepe-poker/tournaments.html');
  await page.getByLabel('Event name').fill(name);
  await page.getByRole('button', { name: 'Create event', exact: true }).click();
  await expect(page.locator('#your-role')).toContainText('director');
  const id = new URL(page.url()).searchParams.get('event');
  const token = await page.evaluate(id => sessionStorage.getItem('pepe-poker:tournament-seat:' + id), id);
  return { id, token, headers: { authorization: 'Bearer ' + token } };
}

test('a director can register and preview sixteen balanced mobile seats without starting hands', async ({ page, request }, info) => {
  const { id, token, headers } = await create(page);
  await page.getByLabel('Screen name').fill('Director Pepe');
  await page.getByRole('button', { name: 'Register as a player', exact: true }).click();
  await expect(page.locator('#your-role')).toContainText('director and registered as Director Pepe');
  expect(await page.evaluate(id => sessionStorage.getItem('pepe-poker:tournament-seat:' + id), id)).toBe(token);
  const path = api + '/' + id;
  for (let player = 2; player <= 16; player++) {
    expect((await request.post(path + '/join', { data: { name: 'Pepe ' + player, seatKey: key() } })).ok()).toBe(true);
  }
  await expect(page.locator('#event-summary')).toContainText('16 of 16');
  expect((await request.post(path + '/join', { data: { name: 'Overflow Pepe', seatKey: key() } })).ok()).toBe(false);
  await page.getByRole('button', { name: 'Close registration & preview seats' }).click();
  await expect(page.locator('#event-stage')).toContainText('Registration closed');
  await expect(page.locator('.preview-table')).toHaveCount(2);
  await expect(page.locator('.preview-table').nth(0).locator('li')).toHaveCount(8);
  await expect(page.locator('.preview-table').nth(1).locator('li')).toHaveCount(8);
  await expect(page.locator('#your-role')).toContainText('Table 1, seat 1');
  await expect(page.locator('#seating-panel')).toContainText('tournament hands not started');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(page.url()).not.toContain(token);
  expect(await page.locator('#event-invite').inputValue()).not.toContain(token);
  const publicState = await (await request.get(path)).json();
  expect(JSON.stringify(publicState)).not.toContain('tokenHash');
  expect(JSON.stringify(publicState)).not.toContain('directorHash');
  const before = (await (await request.get(path, { headers })).json()).state;
  await page.reload();
  await expect(page.locator('#your-role')).toContainText('director and registered');
  await expect(page.locator('.preview-table')).toHaveCount(2);
  expect((await (await request.get(path, { headers })).json()).state.plan).toEqual(before.plan);
  await page.screenshot({ path: info.outputPath('sixteen-player-mobile-preview.png'), fullPage: true });
});

test('a mobile invite keeps director authority private and restores the player assignment after reload', async ({ page, browser, request }, info) => {
  const host = await create(page, 'Nine Pepes');
  const path = api + '/' + host.id;
  for (let player = 1; player <= 8; player++) expect((await request.post(path + '/join', { data: { name: 'Pepe ' + player, seatKey: key() } })).ok()).toBe(true);
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  try {
    const guest = await context.newPage();
    await guest.goto('/pepe-poker/tournaments.html?event=' + host.id);
    await expect(guest.locator('#director-controls')).toBeHidden();
    await guest.getByLabel('Screen name').fill('Mobile Pepe');
    await guest.getByRole('button', { name: 'Register as a player', exact: true }).click();
    await expect(guest.locator('#your-role')).toContainText('Mobile Pepe');
    const token = await guest.evaluate(id => sessionStorage.getItem('pepe-poker:tournament-seat:' + id), host.id);
    const before = (await (await request.get(path, { headers: host.headers })).json()).state;
    expect((await request.post(path + '/seat', { headers: { authorization: 'Bearer ' + token }, data: { revision: before.revision } })).status()).toBe(403);
    await page.getByRole('button', { name: 'Close registration & preview seats' }).click();
    await expect(guest.locator('.preview-table')).toHaveCount(2);
    await expect(guest.locator('.preview-table').nth(0).locator('li')).toHaveCount(5);
    await expect(guest.locator('.preview-table').nth(1).locator('li')).toHaveCount(4);
    await expect(guest.locator('#your-role')).toContainText('Table 1, seat 5');
    await guest.reload();
    await expect(guest.locator('#your-role')).toContainText('Mobile Pepe · Table 1, seat 5');
    await expect(guest.locator('#director-controls')).toBeHidden();
    expect(await guest.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally { await context.close(); }
});

test('an accepted lost event response recovers the original director after a mobile refresh', async ({ page, request }) => {
  let accepted, aborted = false;
  await page.route('**' + api, async route => {
    const response = await route.fetch(); accepted = await response.json();
    expect(response.status()).toBe(201); await route.abort(); aborted = true;
  });
  await page.goto('/pepe-poker/tournaments.html');
  await page.getByLabel('Event name').fill('Lost event');
  await page.getByRole('button', { name: 'Create event', exact: true }).click();
  await expect(page.locator('#pending-request')).toBeVisible();
  await expect.poll(() => aborted).toBe(true);
  await page.unroute('**' + api); await page.reload();
  await expect(page.locator('#pending-request')).toContainText('Lost event');
  await page.locator('#recover-pending').click();
  await expect(page.locator('#your-role')).toContainText('director');
  expect(new URL(page.url()).searchParams.get('event')).toBe(accepted.state.id);
  expect(await page.evaluate(id => sessionStorage.getItem('pepe-poker:tournament-seat:' + id), accepted.state.id)).toBe(accepted.token);
  const state = (await (await request.get(api + '/' + accepted.state.id)).json()).state;
  expect(state.entrantCount).toBe(0);
});

test('a lost player response recovers exactly one mobile registration after refresh', async ({ page, request }) => {
  const host = await (await request.post(api, { data: { name: 'Join receipts', seatKey: key() } })).json();
  const path = api + '/' + host.state.id;
  let accepted, aborted = false;
  await page.goto('/pepe-poker/tournaments.html?event=' + host.state.id);
  await expect(page.getByRole('button', { name: 'Register as a player', exact: true })).toBeEnabled();
  await page.route('**' + path + '/join', async route => {
    const response = await route.fetch(); accepted = await response.json();
    await route.abort(); aborted = true;
  });
  await page.getByLabel('Screen name').fill('Lost mobile player');
  await page.getByRole('button', { name: 'Register as a player', exact: true }).click();
  await expect(page.locator('#pending-request')).toBeVisible(); await expect.poll(() => aborted).toBe(true);
  await page.unroute('**' + path + '/join'); await page.reload();
  await page.locator('#recover-pending').click();
  await expect(page.locator('#your-role')).toContainText('Lost mobile player');
  expect((await (await request.get(path)).json()).state.entrants).toHaveLength(1);
  expect(await page.evaluate(id => sessionStorage.getItem('pepe-poker:tournament-seat:' + id), host.state.id)).toBe(accepted.token);
});

test('an uncertain seating response is read back after reconnect without a second director action', async ({ page, request }) => {
  const host = await create(page, 'Recover preview');
  const path = api + '/' + host.id;
  for (const name of ['First Pepe', 'Second Pepe']) expect((await request.post(path + '/join', { data: { name, seatKey: key() } })).ok()).toBe(true);
  await expect(page.locator('#prepare-seating')).toBeEnabled();
  let offline = true, actions = 0;
  await page.route('**' + path, route => offline ? route.abort() : route.continue());
  await page.route('**' + path + '/seat', async route => { actions++; const response = await route.fetch(); expect(response.ok()).toBe(true); await route.abort(); });
  await page.locator('#prepare-seating').click();
  await expect(page.locator('#notice')).toContainText('not repeated automatically');
  await expect(page.locator('#connection-actions')).toBeVisible();
  expect(actions).toBe(1);
  expect((await (await request.get(path, { headers: host.headers })).json()).state.status).toBe('seated');
  offline = false; await page.locator('#retry-connection').click();
  await expect(page.locator('#seating-panel')).toBeVisible();
  expect(actions).toBe(1);
});
