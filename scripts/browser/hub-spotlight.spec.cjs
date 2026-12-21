const { test, expect } = require("@playwright/test");

test("challenge instructions, keyboard selection and exact return links for each mode", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  const hero = page.locator(".hub-hero");
  const slide = hero.locator(".spotlight:visible");
  await expect(slide).toContainText("Key Rush");
  const next = hero.getByRole("button", {name: "Next challenge"});
  await next.click();
  await expect(slide).toContainText("Rift Run");
  await next.press("ArrowRight");
  await expect(slide).toContainText("Daily Vault");
  await page.keyboard.press("ArrowRight");
  await expect(slide).toContainText("Boss Gauntlet");
  await page.keyboard.press("ArrowRight");
  await expect(slide).toContainText("Secret Sprint");
  await page.keyboard.press("ArrowRight");
  await expect(slide).toContainText("Key Rush");

  for (const [title, mode, path, selected] of [
    ["Key Rush", "keys", "shard-rush.html", "#keysMode"],
    ["Rift Run", "rift", "emerald-galactic-heroes.html", "#riftMode"],
    ["Daily Vault", "daily", "shard-rush.html", "#dailyMode"],
  ]) {
    const href = path + "?mode=" + mode;
    await hero.getByRole("button", {name: "Show " + title}).click();
    await expect(slide.locator(".primary")).toHaveAttribute("href", href);
    const help = slide.getByText("How to play");
    await help.click();
    const dialog = page.getByRole("dialog", {name: title});
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("a")).toHaveAttribute("href", href);
    await page.keyboard.press("Escape");
    await expect(help).toBeFocused();
    await slide.locator(".primary").click();
    await expect(page.locator(selected)).toHaveAttribute("aria-pressed", "true");
    await page.goto("/");
    await expect(page.locator("#continueGame")).toHaveAttribute("href", href);
    await expect(page.locator("#recentGames a").first()).toHaveAttribute("href", href);
    await expect(page.locator("#recentGames a").first()).toContainText(title);
  }
  expect(errors).toEqual([]);
});

test("search shortcut, card details, mode updates and list preference survive reload and filter reset", async ({page}) => {
  await page.goto("/?campaign=night#games");
  await page.keyboard.press("/");
  const search = page.locator("#gameSearch");
  await expect(search).toBeFocused();
  await search.fill("key rush");
  await expect(page.locator(".game-card:visible")).toHaveCount(1);
  await page.getByRole("button", { name: "List view" }).click();
  await page.reload();
  await expect(page.locator(".game-card:visible .list-title")).toHaveText("Shard Rush");
  await expect(page.locator(".game-card:visible .game-stat")).toBeVisible();
  await page.locator("#clearLibraryFilters").click();
  expect([...new URL(page.url()).searchParams]).toEqual([["campaign","night"], ["view","list"]]);
  await page.getByRole("button", {name: "Cabinet view"}).click();
  expect(new URL(page.url()).searchParams.has("view")).toBe(false);
  await expect(page.locator(".game-card:visible")).toHaveCount(21);
  await page.goto("/shard-rush.html?mode=keys&other=123");
  await page.locator("#classicMode").click();
  await page.goto("/");
  await expect(page.locator("#continueGame")).toHaveAttribute("href", "shard-rush.html");
});

test.describe("phone spotlight and switcher", () => {
  test.use({ viewport: {width: 320,height: 568}, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
  test("pet stays within its lane, the switcher opens and the spotlight swipes", async ({page, context}) => {
    await page.goto("/");
    const pet = await page.locator(".arcade-pet-companion").boundingBox();
    const search = await page.locator("#gameSearch").boundingBox();
    expect(pet.y + pet.height).toBeLessThanOrEqual(search.y);
    const switcher = page.getByRole("button", { name: "Pet switcher" });
    await switcher.tap();
    const panel = await page.locator("#arcade-pet-picker").boundingBox();
    expect(panel.x).toBeGreaterThanOrEqual(0);
    expect(panel.y + panel.height).toBeLessThanOrEqual(568);
    await page.keyboard.press("Escape");
    await expect(switcher).toHaveAttribute("aria-expanded","false");
    const client = await context.newCDPSession(page);
    const swipe = (type, x) => client.send('Input.dispatchTouchEvent', {type,touchPoints:x ? [{x,y:205}] : []});
    await swipe("touchStart",236);
    await swipe("touchMove",120);
    await swipe("touchEnd");
    await client.detach();
    await expect(page.locator(".spotlight:visible")).toContainText("Rift Run");
    await expect(page.locator(".spotlight:visible").getByRole("link", { name: "Play Rift Run" }))
      .toHaveAttribute("href", "emerald-galactic-heroes.html?mode=rift");
    await expect(page.getByRole("button", {name:"Show Rift Run"})).toHaveAttribute("aria-pressed", "true");
    await page.locator(".spotlight:visible .instructions").tap();
    await expect(page.getByRole("dialog", { name:"Rift Run" })).toBeVisible();
  });

  test("touch controls open the selected challenge's instructions and remember mode changes", async ({page}) => {
    await page.goto("/");
    await page.getByRole("button", {name:"Next challenge"}).tap();
    await expect(page.locator(".spotlight:visible")).toContainText("Rift Run");
    await page.getByText("How to play").filter({visible:true}).tap();
    await expect(page.getByRole("dialog", {name:"Rift Run"})).toBeVisible();
    await page.getByRole("dialog").getByRole("link", {name:"Play Rift Run"}).tap();
    await expect(page.locator("#riftMode")).toHaveAttribute("aria-pressed", "true");
    await page.locator("#defenseMode").tap();
    await page.goto("/");
    await expect(page.locator("#continueGame")).toHaveAttribute("href", "emerald-galactic-heroes.html");
  });
});

test("a saved practice record appears on the board and the recent shelf without overwriting progress", async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem("shard-rush-keys-v1", "21");
    localStorage.setItem("emerald-library-v1", JSON.stringify({recent:[{id:"rush",mode:"keys",at:100}]}));
  });
  await page.goto("/");
  await expect(page.locator("#key-rush .challenge-record")).toContainText("21/24");
  await expect(page.locator("#recentGames")).toContainText("Best 21/24");
  expect(await page.evaluate(() => localStorage.getItem("shard-rush-keys-v1"))).toBe("21");
});
