const { test, expect } = require('@playwright/test');

const coordinate = index => 'abcdefgh'[index % 8] + (8 - Math.floor(index / 8));
async function terminalFixture() {
  const { newGame, legalMoves, play } = await import('../../pepe-checkers/engine.mjs');
  const { encodeMatch } = await import('../../pepe-checkers/match-save.mjs');
  let game = newGame(), random = 1;
  const moves = [];
  for (let step = 0; step < 100; step++) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    const legal = legalMoves(game), move = legal[random % legal.length];
    const next = play(game, move.from, move.to);
    if (next.winner) return {
      raw: encodeMatch({ mode: 'local', difficulty: 'standard', moves, wins: { 1: 0, '-1': 0 }, draws: 0 }),
      move, winner: next.winner, length: moves.length + 1,
    };
    moves.push([move.from, move.to]); game = next;
  }
  throw new Error('Expected seeded legal match to finish');
}
async function prepare(page, fixture) {
  await page.addInitScript(raw => {
    localStorage.setItem('pepe-checkers:settings', JSON.stringify({ mode: 'local', difficulty: 'standard' }));
    if (!sessionStorage.getItem('checkers-fixture')) {
      localStorage.setItem('pepe-checkers:match', raw);
      sessionStorage.setItem('checkers-fixture', '1');
    }
    window.blockCheckersWrites = true;
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'pepe-checkers:match' && window.blockCheckersWrites) throw new DOMException('full', 'QuotaExceededError');
      return write.call(this, key, value);
    };
  }, fixture.raw);
  await page.goto('/pepe-checkers/index.html');
  const square = index => page.locator('#board').getByRole('button', { name: new RegExp('^' + coordinate(index) + '(?: |,)') });
  await square(fixture.move.from).click(); await square(fixture.move.to).click();
  await expect(page.locator('#turn-title')).toHaveText('Emerald wins');
  await page.locator('#match-options').click();
  await expect(page.locator('#save-status')).toContainText('Couldn’t update');
}

for (const viewport of [{ width: 320, height: 568 }, { width: 844, height: 390 }]) {
  test(`Checkers terminal result retries its save without restarting at ${viewport.width}px`, async ({ page }, info) => {
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.setViewportSize(viewport);
    const fixture = await terminalFixture(); await prepare(page, fixture);
    const retry = page.getByRole('button', { name: 'Retry saving match', exact: true });
    await expect(retry).toBeVisible();
    await retry.scrollIntoViewIfNeeded();
    await expect(retry).toBeInViewport({ ratio: 1 });
    expect((await retry.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await page.screenshot({ path: info.outputPath('result-save-pending.png') });
    expect(await page.evaluate(() => localStorage.getItem('pepe-checkers:match'))).toBe(fixture.raw);
    await retry.click(); await expect(retry).toBeVisible();
    await page.evaluate(() => window.blockCheckersWrites = false);
    await retry.click(); await expect(retry).toBeHidden();
    await expect(page.locator('#save-status')).toHaveText('Saved on this device.');
    await expect(page.locator('#close-match-options')).toBeFocused();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('pepe-checkers:match')));
    expect(stored.moves).toHaveLength(fixture.length); expect(stored.wins[fixture.winner]).toBe(1);
    await page.screenshot({ path: info.outputPath('result-save-recovered.png') });
    await page.reload(); await expect(page.locator('#turn-title')).toHaveText('Emerald wins');
    await expect(page.locator('#emerald-wins')).toHaveText('1 win');
    expect(errors).toEqual([]);
  });
}

test('Checkers retry preserves a different tab’s newer saved journal', async ({ page, context }) => {
  const fixture = await terminalFixture(); await prepare(page, fixture);
  await expect(page.getByRole('button', { name: 'Retry saving match', exact: true })).toBeVisible();
  const other = await context.newPage(); await other.goto('/');
  const newer = JSON.stringify({ version: 2, mode: 'local', difficulty: 'standard', moves: [[40, 33]], wins: { 1: 0, '-1': 0 }, draws: 0 });
  await other.evaluate(raw => localStorage.setItem('pepe-checkers:match', raw), newer);
  await expect(page.locator('#save-status')).toContainText('Another tab');
  await expect(page.getByRole('button', { name: 'Retry saving match', exact: true })).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('pepe-checkers:match'))).toBe(newer);
  await page.locator('#share-match').click();
  await expect(page.locator('#transcript-text')).toHaveValue(/Result: Emerald wins/);
});
