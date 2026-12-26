const { test, expect } = require('@playwright/test');
const { byId } = require('../../arcade-library.js');

const profile = page => page.evaluate(() => localStorage.getItem('emerald-arcade-v1'));
const badge = (page, slug) => page.locator(`[data-badge="${slug}"]`);
const feature = page => page.getByRole('region', { name: 'Featured badge' });

test('reward notifications use a single gem and the same badge crest as the cabinet', async ({ page }) => {
  await page.goto('/#progress');
  await page.evaluate(() => {
    window.EmeraldArcade.recordAndNotify('unstableLaunch', { played: true, lockedPrice: 45000, peakPrice: 1500000 });
  });
  const gem = page.locator('.arcade-toast').filter({ hasText: 'Arcade Shards' }).locator('img');
  await expect(gem).toHaveAttribute('src', 'assets/emerald-arcade/gem.svg');
  await expect.poll(() => gem.evaluate(node => node.naturalWidth)).toBeGreaterThan(0);
  const crest = page.locator('.arcade-toast').filter({ hasText: 'Emerald Singularity' }).locator('svg path');
  const path = await crest.getAttribute('d');
  expect(path).toBeTruthy();
  await page.reload();
  await page.locator('.badge-panel summary').click();
  await expect(badge(page, 'emerald-singularity').locator('svg path')).toHaveAttribute('d', path);
});

test('badge hunt compares recorded runs, routes every badge and leaves the profile alone', async ({ page }) => {
  await page.goto('/#progress');
  await page.evaluate(() => {
    window.EmeraldArcade.record('rush', { played: true, score: 8820, combo: 5 });
    window.EmeraldArcade.record('unstableLaunch', { played: true, lockedPrice: 45000, peakPrice: 1500000 });
  });
  const before = await profile(page);
  await page.reload();
  const balance = JSON.parse(before).wallet.arcadeShards;
  await expect(page.locator('#arcadeShards')).toHaveText(balance.toLocaleString());
  await expect(page.locator('#shardCount')).toHaveText(String(balance));
  await expect(feature(page).getByRole('heading')).toHaveText('Shard Stacker');
  await expect(feature(page).locator('progress')).toHaveJSProperty('value', 0.98);
  await expect(feature(page).getByRole('link')).toHaveAttribute('href', byId('rush').path);
  await feature(page).getByRole('button', { name: 'Next badge' }).press('Enter');
  await expect(feature(page).getByRole('heading')).toHaveText('Combo Runner');
  await expect(feature(page)).toContainText('Top run ×5');
  await feature(page).getByRole('button', { name: 'Previous badge' }).press('Space');
  await expect(feature(page).getByRole('heading')).toHaveText('Shard Stacker');

  await page.locator('.badge-panel summary').click();
  await expect(page.locator('#badgeList .badge-tile')).toHaveCount(19);
  const links = await page.locator('#badgeList a').evaluateAll(nodes => nodes.map(node => node.getAttribute('href')));
  expect(links).toEqual(['hands', 'rush', 'hands', 'rush', 'galaxy', 'galaxy', 'hands', 'galaxy',
    'pepeRun', 'spaceUnchained', 'towerDefense', 'pepeWars', 'rumble', 'paradox', 'unstableLaunch',
    'rocketSimulator', 'unstableLaunch', 'pets', 'pets'].map(id => byId(id).path));
  await page.getByRole('button', { name: 'Locked 17' }).click();
  await expect(badge(page, 'beyond-canon')).toContainText('Best lock $45,000');
  await expect(badge(page, 'emerald-singularity')).toBeHidden();
  await page.getByRole('button', { name: 'Earned 2' }).click();
  await expect(page.locator('#badgeList .badge-tile:visible')).toHaveCount(2);
  await expect(badge(page, 'emerald-singularity')).toBeVisible();
  await expect(badge(page, 'beyond-canon')).toBeHidden();
  expect(await profile(page)).toBe(before);
});

test.describe('phone badge cabinet', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

  test('a first play via the featured game unlocks a badge and returns to a new goal', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/#progress');
    await expect(feature(page).getByRole('heading')).toHaveText('Emerald Pilot');
    await feature(page).getByRole('button', { name: 'Previous badge' }).tap();
    await expect(feature(page).getByRole('heading')).toHaveText('Bamboo Disciple');
    await feature(page).getByRole('button', { name: 'Next badge' }).tap();
    await expect(feature(page).getByRole('heading')).toHaveText('Emerald Pilot');
    await page.locator('.badge-panel summary').tap();
    await page.getByRole('button', { name: 'Earned 0' }).tap();
    await expect(page.locator('.badge-empty')).toContainText('No badges earned');
    await feature(page).getByRole('link').tap();
    await expect(page).toHaveURL(/emerald-hands\.html$/);
    await page.waitForLoadState('domcontentloaded');
    await page.locator('#shardButton').tap();
    await expect.poll(async () => JSON.parse(await profile(page))?.badges).toContain('emerald-pilot');
    await page.goBack();
    await expect(page.locator('#arcadeBadges')).toHaveText('1');
    await expect(feature(page).getByRole('heading')).toHaveText('Shard Stacker');
    if (!await page.locator('.badge-panel').evaluate(panel => panel.open)) {
      await page.locator('.badge-panel summary').tap();
    }
    await page.getByRole('button', { name: 'Earned 1' }).tap();
    await expect(badge(page, 'emerald-pilot')).toBeVisible();
    await expect(badge(page, 'shard-stacker')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(errors).toEqual([]);
  });
});

test('cross-tab unlocks keep the active filter, handle completion and ignore unknown slugs', async ({ page, context }) => {
  await page.goto('/#progress');
  const other = await context.newPage();
  await other.goto('/');
  await other.evaluate(() => {
    const api = window.EmeraldArcade;
    const badges = api.badges.slice(0, -1).map(entry => entry.slug);
    api.save({ ...api.load(), badges: [...badges, 'unknown-slug'] });
  });
  await expect(feature(page).getByRole('heading')).toHaveText('Bamboo Disciple');
  await expect(feature(page).getByRole('button')).toHaveCount(0);
  await page.locator('.badge-panel summary').click();
  await page.getByRole('button', { name: 'Locked 1' }).click();
  await badge(page, 'bamboo-disciple').focus();
  await other.evaluate(() => window.EmeraldArcade.record('pets', { trained: 2, played: true }));
  await expect(page.locator('#badgeSummary')).toHaveText('19 / 19 earned');
  await expect(feature(page)).toContainText('Collection complete');
  await expect(page.getByRole('button', { name: 'Locked 0' })).toBeFocused();
  await expect(page.locator('.badge-empty')).toContainText('every badge');
  await other.evaluate(() => localStorage.removeItem('emerald-arcade-v1'));
  await expect(page.locator('#arcadeBadges')).toHaveText('0');
  await expect(page.getByRole('button', { name: 'Locked 19' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#badgeList .badge-tile:visible')).toHaveCount(19);
});

test('the arcade challenge links to the right game each UTC day without stealing focus', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-17T23:55:00Z') });
  await page.goto('/#progress');
  const link = page.locator('#dailyChallenge a');
  await link.focus();
  await expect(link).toHaveAttribute('href', byId('rumble').path);
  await page.clock.fastForward(301000);
  await expect(link).toHaveAttribute('href', byId('pepeRun').path);
  await expect(link).toBeFocused();
});
