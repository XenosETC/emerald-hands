const { test, expect } = require('@playwright/test');

test('practice seats, hole cards, pot and board keep separate space after dealing and rotating', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/pepe-poker/index.html');
  await page.fill('#name', 'Alexander the Great');
  await page.click('#practice');
  await page.click('#deal');
  await expect(page.locator('#call')).toBeVisible();

  async function checkTable(width, height) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const table = box('.table');
      const bot = box('.seat:not(.open):not(.your-seat)');
      const hero = box('.your-seat');
      const felt = box('.felt');
      const controls = box('#actions');
      const fits = (parent, child) => child.left >= parent.left - 1 && child.right <= parent.right + 1 &&
        child.top >= parent.top - 1 && child.bottom <= parent.bottom + 1;
      return fits(table, bot) && fits(table, hero) && fits(table, felt) &&
        bot.bottom <= felt.top && felt.bottom <= hero.top &&
        fits(hero, box('.your-seat .cards')) && fits(bot, box('.seat:not(.open):not(.your-seat) .cards')) &&
        fits(felt, box('#pot')) && fits(felt, box('#board')) &&
        (hero.right <= controls.left || hero.bottom <= controls.top) &&
        document.documentElement.scrollWidth <= innerWidth;
    }), { message: 'table geometry at ' + width + ' x ' + height }).toBe(true);
  }

  for (const [w,h] of [[320,568],[390,844],[568,320],[667,375],[844,390],[1366,768]]) await checkTable(w,h);
  await page.click('#fold');
  await expect(page.locator('#deal')).toBeVisible();
  await checkTable(568,320);
  await checkTable(320,568);
});
