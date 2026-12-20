const { test, expect } = require("@playwright/test");
const { games } = require("../../arcade-library.js");

async function expectCenterAccessible(locator) {
  await locator.scrollIntoViewIfNeeded();
  expect(await locator.evaluate(element => {
    const box = element.getBoundingClientRect();
    const target = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return target === element || element.contains(target);
  })).toBe(true);
}

for (const width of [320, 768, 1440]) {
  test("all 21 cabinet games retain usable controls at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const cards = page.locator(".game-card");
    await expect(cards).toHaveCount(21);
    for (const game of games) {
      const card = cards.filter({ has: page.locator('.game-body > a[href="' + game.path + '"]') });
      await expect(card).toHaveCount(1);
      await expect(card.getByRole("heading", { name: game.title, exact: true })).toBeVisible();
      const art = card.locator(".cabinet-art");
      await art.scrollIntoViewIfNeeded();
      expect(await art.evaluate(async image => {
        await image.decode();
        return image.naturalWidth > 0 && image.naturalHeight > image.naturalWidth;
      })).toBe(true);
      const cabinetEntry = card.getByRole("link", { name: "Open " + game.title, exact: true });
      await expect(cabinetEntry).toHaveAttribute("href", game.path);
      await expectCenterAccessible(cabinetEntry);
      const play = card.locator(".game-body > a");
      await expect(play).toHaveAttribute("href", game.path);
      await expectCenterAccessible(play);
      const favorite = card.locator(".favorite-game");
      await expectCenterAccessible(favorite);
      await expect(favorite).toHaveAttribute("aria-pressed", "false");
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("cabinet search and favorites retain the selected game", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("searchbox", { name: "Search games" }).fill("pepe chess");
  const chess = page.locator(".game-card:visible");
  await expect(chess).toHaveCount(1);
  await expect(chess.getByRole("heading", { name: "Pepe Chess", exact: true })).toBeVisible();
  await chess.locator(".favorite-game").click();
  await page.getByRole("searchbox", { name: "Search games" }).fill("");
  await page.getByRole("checkbox", { name: /^Favorites/ }).check();
  await expect(chess).toHaveCount(1);
  await expect(chess.getByRole("heading", { name: "Pepe Chess", exact: true })).toBeVisible();
  await page.reload();
  await expect(chess.locator(".favorite-game")).toHaveAttribute("aria-pressed", "true");
  await chess.locator(".favorite-game").click();
  await expect(chess).toHaveCount(0);
  await expect(page.locator("#emptyLibrary")).toBeVisible();
});

test("the chess cabinet artwork opens its playable board", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?q=pepe%20chess");
  await page.getByRole("link", { name: "Open Pepe Chess", exact: true }).click();
  await expect(page).toHaveURL(/\/pepe-chess\/index\.html$/);
  await expect(page.getByRole("heading", { name: "Pepe Chess", exact: true })).toBeVisible();
});

test("long cabinet titles stay fully visible with either motion preference", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await page.goto("/?q=kontra");
  const heading = page.getByRole("heading", { name: "KONTRA: The Kek Wars", exact: true });
  await heading.scrollIntoViewIfNeeded();
  for (const reducedMotion of ["no-preference", "reduce"]) {
    await page.emulateMedia({ reducedMotion });
    await expect(heading).toHaveText("KONTRA: The Kek Wars");
    await expect(heading).toHaveCSS("animation-name", "none");
    await expect.poll(() => heading.evaluate(el =>
      el.scrollWidth <= el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1
    )).toBe(true);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test.describe("phone cabinet controls", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("saving a cabinet and following its play link work independently", async ({ page }) => {
    await page.goto("/?q=pepe%20chess");
    const card = page.locator(".game-card:visible");
    const favorite = card.getByRole("button", { name: "Save Pepe Chess to favorites" });
    await favorite.tap();
    await expect(card.locator(".favorite-game")).toHaveAttribute("aria-pressed", "true");
    expect(new URL(page.url()).pathname).toBe("/");
    expect(new URL(page.url()).searchParams.get("q")).toBe("pepe chess");

    const artwork = card.getByRole("link", { name: "Open Pepe Chess", exact: true });
    await artwork.focus();
    await page.keyboard.press("Tab");
    const play = card.locator(".game-body > a");
    await expect(play).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(card.locator(".favorite-game")).toBeFocused();
    await page.keyboard.press("Space");
    await expect(card.locator(".favorite-game")).toHaveAttribute("aria-pressed", "false");

    await play.tap();
    await expect(page).toHaveURL(/\/pepe-chess\/index\.html$/);
    await expect(page.getByRole("heading", { name: "Pepe Chess", exact: true })).toBeVisible();
  });
});
