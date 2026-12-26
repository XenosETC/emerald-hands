const {test,expect}=require("@playwright/test");
test.use({hasTouch:true,reducedMotion:"reduce",viewport:{width:320,height:568}});

test("a first boss win awards Bronze in the trial and links back to an equippable medal",async ({page})=>{
  test.setTimeout(75000);
  await page.clock.install({time:new Date("2026-12-10T12:00:00Z")});
  await page.clock.pauseAt(new Date("2026-12-10T12:01:00Z"));
  await page.goto("/#bossTrophies");
  await expect(page.locator("#bossEquip")).toBeDisabled();
  await page.locator("#bossPlay").tap();
  await expect(page.locator(".trophy-target")).toHaveAttribute("data-trial","20");
  await page.locator('[data-trial="20"]').tap();
  await page.locator("#speedButton").tap();
  await page.locator("#waveButton").tap();
  await page.locator("#bossCounter").tap();
  await page.clock.runFor(23500);
  await expect(page.locator("#trialTrophy")).toContainText("Bronze Goblin Warboss");
  await page.locator("#trialTrophy").tap();
  await expect(page.locator("#bossCount")).toContainText("1 / 4");
  await expect(page.locator("#bossTarget")).toContainText("2 more maps");
  await page.locator("#bossEquip").tap();
  await expect(page.locator("#featuredBoss")).toContainText("Goblin Warboss");
  await page.reload();
  await expect(page.locator("#bossEquip")).toHaveText("Unequip");
  await page.locator("#bossEquip").tap();
  await expect(page.locator("#featuredBoss")).toBeHidden();
  await expect(page.locator("#seasonCount")).toHaveText("1 / 6 goals");
});

test("an existing set of wins can be inspected, targeted on any map and upgraded without changing saves",async ({page})=>{
  await page.emulateMedia({reducedMotion:"no-preference"});
  await page.goto("/");
  await page.evaluate(()=>{
    for(const map of ArcadeChallenges.maps.slice(0,3)) ArcadeChallenges.recordTrial(map,35,1);
  });
  await page.goto("/index.html?trophy=tyrant#bossTrophies");
  await expect(page.locator('#bossTrophies [data-trophy="tyrant"]')).toHaveAttribute("data-rank","Silver");
  await expect(page.locator("#bossTarget")).toContainText("3 more maps");
  await page.locator("#bossRules").tap();
  await expect(page.locator("#bossRanks")).toBeVisible();
  await expect(page.locator("#bossRanks")).toContainText("Mythic");
  const medal=page.locator('#bossShelf [aria-pressed="true"] .boss-medal');
  await medal.evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(anim=>anim.finished)));
  expect(await page.locator("#bossTrophies").evaluate(panel=>{
    const bounds=panel.getBoundingClientRect();
    return {
      page:document.documentElement.scrollWidth-innerWidth,
      case:panel.scrollWidth-panel.clientWidth,
      clipped:[...panel.querySelectorAll("button,select,a,li")].filter(el=>{
        const rect=el.getBoundingClientRect();
        return rect.width && (rect.left<bounds.left || rect.right>bounds.right);
      }).map(el=>el.id||el.textContent),
    };
  })).toEqual({page:0,case:0,clipped:[]});
  await page.locator("#bossMap").selectOption("twinroot-grove");
  await page.locator("#bossPlay").tap();
  await expect(page.locator("#trialMap")).toContainText("Twinroot Grove");
  await expect(page.locator(".trophy-target")).toHaveAttribute("data-trial","35");
  expect(await page.evaluate(()=>Object.keys(ArcadeChallenges.snapshot().trials).length)).toBe(3);
});
