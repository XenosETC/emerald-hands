const { test, expect } = require("@playwright/test");
const key = "emerald-pets-echo-v1";
const petKey = "emerald-arcade-pets-v1";
test.use({ hasTouch:true, reducedMotion:"reduce", viewport:{width:320,height:568} });

async function ready(page, query = "") {
  await page.clock.install({ time:new Date("2026-12-10T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-10T12:01:00Z"));
  await page.goto("/etc-pets.html" + query);
}

const best = page => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const data = page => page.evaluate(k => [localStorage.getItem(k), localStorage.getItem("emerald-arcade-v1")], petKey);
const phase = (page, name) => expect(page.locator("#echoGrove")).toHaveAttribute("data-phase", name);

// Learn the sequence solely from the glowing pads. No fixture control over
// scores or random notes. Also check that every visual cue has a text label.
async function observe(page, round, slow = false) {
  const sequence = [];
  const pace = slow ? 1350 : 850 - round * 50;
  await phase(page, "watch");
  await page.clock.runFor(560);
  for (let i = 0; i < 3 + round; i++) {
    const pad = page.locator('[data-lit="note"]');
    const digit = await pad.getAttribute("data-note");
    expect(digit).not.toBe(sequence.at(-1));
    await expect(page.locator("#echoHint")).toContainText(digit + " · ");
    sequence.push(digit);
    await page.clock.runFor(pace);
  }
  await phase(page, "repeat");
  return sequence;
}

test("play 25 notes by touch and keyboard, save a perfect echo and retry without touching pet or arcade progress", async ({page}, info) => {
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(k => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({
      schemaVersion:3, selected:"wojak", unlocked:["pepe","wojak"],
      inventory:{bambooShoots:4,bambooSticks:2},
    }));
  }, petKey);
  await ready(page, "?challenge=echo");
  await expect(page.locator("#echoName")).toHaveText("Pocket Wojak");
  await expect(page.locator("#echoAction")).toBeInViewport({ratio:1});
  const before = await data(page);
  for (let round = 0; round < 5; round++) {
    await page.locator("#echoAction").tap();
    await page.keyboard.press("4");
    const sequence = await observe(page, round);
    for (const digit of sequence) {
      if (round % 2) await page.keyboard.press(digit);
      else await page.locator('[data-note="' + digit + '"]').tap();
    }
    if (round < 4) {
      await phase(page, "between");
      expect(await best(page)).toBeNull();
    }
  }
  await phase(page, "done");
  await expect(page.locator("#echoCall")).toHaveText("Perfect melody!");
  expect(await best(page)).toEqual({ best:25, pet:"wojak" });
  expect(await data(page)).toEqual(before);
  await page.screenshot({path:info.outputPath("echo-perfect.png")});
  await page.locator("#echoAction").tap();
  await expect(page.locator("#echoScore")).toHaveText("0 / 25");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/etc-pets\.html$/);
  await expect(page.locator("#openEcho")).toBeFocused();
  await page.reload();
  await page.locator("#openEcho").tap();
  await expect(page.locator("#echoBest")).toContainText("25/25");
  expect(errors).toEqual([]);
});

test("a slow cue can be paused, replayed, interrupted and finished on a rotated phone", async ({page}, info) => {
  await ready(page, "?campaign=demo");
  await page.locator("#openEcho").tap();
  await expect(page).toHaveURL(/campaign=demo&challenge=echo/);
  await page.locator("#echoSlow").tap();
  await page.locator("#echoAction").tap();
  await page.clock.runFor(710);
  await page.keyboard.press("p");
  await page.clock.runFor(7000);
  await phase(page, "paused");
  await page.setViewportSize({width:568,height:320});
  await page.addStyleTag({ content:"* {font-family:Verdana,sans-serif!important}" });
  await page.locator("#echoAction").tap();
  const sequence = await observe(page, 0, true);
  await expect(page.locator("#echoAction")).toBeInViewport({ratio:1});
  await page.locator("#echoAction").tap();
  expect(await observe(page, 0, true)).toEqual(sequence);
  await page.keyboard.press(sequence[0]);
  await expect(page.locator("#echoAction")).toBeDisabled();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await phase(page, "paused");
  await page.keyboard.press(sequence[1]);
  await page.locator("#echoAction").tap();
  await expect(page.locator("#echoScore")).toHaveText("1 / 25");
  await page.keyboard.press(sequence[1] === "1" ? "2" : "1");
  await page.keyboard.press(sequence[2]);
  await phase(page, "between");
  await expect(page.locator("#echoScore")).toHaveText("2 / 25");
  await page.screenshot({path:info.outputPath("echo-rotated.png")});
  await page.locator("#closeEcho").tap();
  await expect(page).toHaveURL(/etc-pets\.html\?campaign=demo$/);
  expect(await best(page)).toBeNull();
  expect(await page.evaluate(() => window.EmeraldArcade.isPaused())).toBe(false);
  await page.locator('[data-action="play"]').tap();
  await expect(page.locator("#joyLabel")).toHaveText("92%");
});

test("a full device keeps the result for the visit and ignores a corrupt best", async ({page}) => {
  await page.addInitScript(k => {
    localStorage.setItem(k, JSON.stringify({ best:999, pet:"pepe" }));
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key,value) {
      if (key === k) throw new DOMException("Full", "QuotaExceededError");
      return write.call(this,key,value);
    };
  },key);
  await ready(page, "?challenge=echo");
  await expect(page.locator("#echoBest")).not.toContainText("999");
  for (let round = 0; round < 5; round++) {
    await page.locator("#echoAction").tap();
    const sequence = await observe(page, round);
    for (const digit of sequence) await page.keyboard.press(digit === "1" ? "2" : "1");
  }
  await expect(page.locator("#echoBest")).toHaveText("Best this visit · 0/25");
  expect(await best(page)).toEqual({best:999,pet:"pepe"});
});

test("a wide-font shop receipt leaves the selected supply and shortcut bar visible", async ({page}) => {
  await page.goto("/etc-pets.html");
  await page.addStyleTag({content:"* {font-family:Verdana,sans-serif!important}"});
  await page.locator("#openShop").tap();
  await page.locator('[data-shop-jump="supplies"]').tap();
  const button = page.locator('button[data-supply="shoot"]');
  await page.keyboard.press("Enter");
  await expect(page.locator("#shopShootBalance")).toHaveText("3");
  await expect(button).toBeFocused();
  await expect(button).toBeInViewport({ratio:1});
  await expect(page.locator(".shop-context")).toBeInViewport({ratio:1});
  expect(await page.locator(".panel-content").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});
