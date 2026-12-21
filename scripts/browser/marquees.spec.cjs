const { test, expect } = require("@playwright/test");
const { games } = require("../../arcade-library.js");

for (const width of [320, 390, 1280]) {
  test(`cabinet names stay still and fit at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto("/");
    const title = page.locator('[data-cabinet="galaxy"] .cabinet-marquee');
    await title.scrollIntoViewIfNeeded();
    await expect(title).toHaveText("Emerald Galactic Heroes");
    await expect(title).toHaveCSS("animation-name", "none");
    await expect.poll(() => title.evaluate(node => node.scrollWidth <= node.clientWidth + 1 && node.scrollHeight <= node.clientHeight + 1)).toBe(true);
    await expect(page.locator(".marquee-track, .marquee-motion-toggle")).toHaveCount(0);
  });
}

test("every machine keeps its full name centered in the artwork across sizes and views", async ({ page }) => {
  await page.goto("/#games");
  const titles = Object.fromEntries(games.map(game => [game.id, game.title]));
  for (const width of [1440, 768, 541, 390, 320]) {
    await page.setViewportSize({ width, height: 820 });
    for (const view of ["grid", "list"]) {
      await page.locator('[data-view="' + view + '"]').click();
      const result = await page.locator(".cabinet").evaluateAll(cabinets => {
        const names = {}, failures = [];
        for (const cabinet of cabinets) {
          const id = cabinet.dataset.cabinet;
          const art = cabinet.querySelector("img").getBoundingClientRect();
          const heading = cabinet.querySelector("h2");
          names[id] = heading.textContent;
          const sign = heading.getBoundingClientRect();
          const mid = (sign.top + sign.height / 2 - art.top) / art.height;
          const lines = [...heading.querySelectorAll("svg text")];
          if (heading.ariaLabel !== names[id] || !lines.length || lines.length > 2 ||
              sign.width < art.width * .53 || sign.width > art.width * .62 ||
              Math.abs(sign.left + sign.right - art.left - art.right) > 1 ||
              mid < .065 || mid > .10 || sign.height > art.height * .095 ||
              lines.some(line => {
                const box = line.getBoundingClientRect();
                return box.left < sign.left - 1 || box.right > sign.right + 1;
              })) failures.push(id);
        }
        return { names, failures };
      });
      expect(result, width + "px " + view).toEqual({ names: titles, failures: [] });
    }
  }
});

test("the phone library fits five categories, captions, the companion and compact list cards", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#games");
  await expect(page.locator(".pet-lane .arcade-pet-sprite")).toHaveCSS("width", "64px");
  const pet = await page.locator(".pet-lane .arcade-pet-sprite").boundingBox();
  expect(pet.y + pet.height).toBeLessThanOrEqual((await page.locator(".game-search").boundingBox()).y);
  await expect(page.locator(".list-title:visible")).toHaveCount(games.length);
  const filters = page.locator(".game-filters button");
  await expect(filters).toHaveCount(5);
  for (const filter of await filters.all()) await expect(filter).toBeInViewport({ ratio: 1 });
  await filters.last().click();
  await expect(filters.last()).toHaveAttribute("aria-pressed", "true");
  await filters.first().click();
  await page.locator('[data-view="list"]').click();
  const overlaps = await page.locator(".game-card").evaluateAll(cards => cards.filter(card => {
    const rect = selector => card.querySelector(selector).getBoundingClientRect();
    const copy = rect(".game-body > p:not(.eyebrow,.game-stat,.control-label)");
    return copy.top < Math.max(rect(".cabinet").bottom, rect(".game-body a").bottom) - 1 ||
      rect(".game-body a").left < rect(".cabinet").right || card.scrollWidth > card.clientWidth + 1;
  }).map(card => card.querySelector("h2").textContent));
  expect(overlaps).toEqual([]);
});

test("challenge art sits above the instructions on small tablets", async ({ page }) => {
  await page.setViewportSize({width:704, height:820});
  await page.goto("/");
  for (const name of ["gauntlet", "sprint"]) {
    await page.locator('[data-slide="' + name + '"]').click();
    const slide = page.locator(".spotlight:visible");
    const art = await slide.locator(".challenge-art").boundingBox();
    expect(art.width).toBeGreaterThan(650);
    expect(art.y + art.height).toBeLessThan((await slide.locator("p").boundingBox()).y);
  }
});
