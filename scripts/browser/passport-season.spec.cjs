const {test,expect} = require("@playwright/test");

test.use({hasTouch:true,reducedMotion:"reduce",viewport:{width:320,height:568}});
async function freeze(page,iso) {
  await page.clock.install({time:new Date(Date.parse(iso)-60000)});
  await page.clock.pauseAt(new Date(iso));
}
const grantSix = () => {
  const {record} = ArcadeSeasons;
  record("sprint",15,{routes:[5,5,5]});
  record("relay",12,{streak:12,turns:2});
  record("echo",25,{perfect:5});
  record("keys",24,{centered:12,caught:12});
  record("expert",12,{perfect:12,chain:12});
  record("gauntlet",20,{lost:0});
  record("gauntlet",35,{lost:0});
};

test("the season badge and a large shard balance leave room for the hub controls",async ({page})=>{
  await page.goto("/");
  await page.evaluate(()=>{
    const profile=EmeraldArcade.load();
    profile.wallet.arcadeShards=999900000;
    EmeraldArcade.save(profile);
    ArcadeSeasons.record("echo",25,{perfect:5});
  });
  await page.reload();
  await expect(page.locator("#shardCount")).toHaveText("999.9M");
  await expect(page.locator("#seasonBadge")).toHaveText("1/6");
  for (const width of [320,390,568,901,1081,1280]) {
    await page.setViewportSize({width,height:700});
    const fits=await page.locator(".hub-nav .hub-wrap").evaluate(row=>{
      const brand=row.querySelector(".hub-brand").getBoundingClientRect();
      const tools=row.querySelector(".hub-tools").getBoundingClientRect();
      return tools.top<brand.bottom && tools.left>=brand.right && row.scrollWidth<=row.clientWidth;
    });
    expect(fits,"Header at "+width+"px").toBe(true);
  }
});

test("monthly board rolls over while open, keeps unlocked art, and handles all three themes",async ({page})=>{
  await freeze(page,"2026-12-31T23:59:58Z");
  await page.goto("/#passport");
  await expect(page.locator("#seasonName")).toHaveText("Moonlit Bloom");
  await page.evaluate(grantSix);
  await expect(page.locator(".season-done")).toHaveCount(6);
  await expect(page.locator("#starCount")).toContainText("0 / 18");
  await page.locator("#openSeasons").tap();
  await page.getByRole("button",{name:"Use foil"}).tap();
  await expect(page.locator("#coverStatus")).toContainText("Moonlit Bloom · Prismatic foil");
  await expect(page.locator("#saveCard")).toBeInViewport({ratio:1});
  await page.clock.runFor(2400);
  await expect(page.locator("#seasonName")).toHaveText("Sunforge");
  await expect(page.locator("#seasonCount")).toHaveText("0 / 6 goals");
  await expect(page.locator("#coverStatus")).toContainText("Moonlit Bloom · Prismatic foil");
  await page.getByRole("button",{name:"Close player card"}).tap();
  await expect(page.locator('[data-game="sprint"] small')).toContainText("on each route");
  await page.locator("#showLifetime").tap();
  await expect(page.locator("#seasonBoard")).toBeHidden();
  await expect(page.locator('[data-game="sprint"] small')).toContainText("Finish all three routes");
  await page.locator("#showSeason").tap();
  await page.evaluate(grantSix);
  await page.locator("#openSeasons").tap();
  await page.locator("#seasonNext").tap();
  await expect(page.locator("#collectionName")).toHaveText("Aurora Drift");
  await expect(page.locator("#collectionDate")).toContainText("February 2027");
  await expect(page.locator("#seasonCollection .earned")).toHaveCount(0);
  await page.locator("#seasonPrevious").tap();
  await expect(page.locator("#collectionName")).toHaveText("Sunforge");
  await page.getByRole("button",{name:"Use cover"}).tap();
  await expect(page.locator("#seasonCovers button:visible")).toHaveCount(2);
  await expect(page.locator("#coverStatus")).toContainText("Sunforge · Prismatic foil");
  await page.setViewportSize({width:568,height:320});
  await expect(page.locator("#saveCard")).toBeInViewport({ratio:1});
  await page.reload();
  await page.locator("#openCard").tap();
  await expect(page.locator("#coverStatus")).toContainText("Sunforge · Prismatic foil");
});

test("a season goal below the lifetime record still gets a return recap",async ({page})=>{
  await freeze(page,"2026-12-10T12:00:00Z");
  await page.goto("/#passport");
  await page.evaluate(()=>{
    localStorage.setItem("emerald-rift-v1",JSON.stringify({expert:{score:50000,perfect:12,cleared:12,maxCleared:12}}));
    ArcadeSeasons.record("echo",20);
  });
  await expect(page.locator("#starCount")).toContainText("3 / 18");
  await page.locator('.passport-tile[data-game="expert"]').tap();
  await expect(page.locator("#expertMode")).toHaveAttribute("aria-pressed","true");
  await page.evaluate(()=>ArcadeSeasons.record("expert",7,{perfect:2,chain:2}));
  await page.getByRole("link",{name:"Return to Arcade Passport"}).tap();
  await expect(page.locator("#passportRecap")).toContainText("2/6 season goals");
  await expect(page.locator("#passportRecap")).toContainText("Moonlit Bloom style unlocked");
  await expect(page.locator("#nextSeasonGame")).toHaveAttribute("href",/pepecoin-run\.html\?challenge=sprint&from=passport$/);
  await expect(page.locator("#starCount")).toContainText("3 / 18");
  await page.locator("#passportRecap button").tap();
  await page.getByRole("link",{name:"Wardrobe",exact:true}).tap();
  await expect(page.locator("#petWardrobe")).toBeVisible();
  await expect(page.locator('#styleChoices [data-style="bloom"]')).toHaveAttribute("aria-pressed","true");
  await page.locator("#applyStyle").tap();
  await page.locator("#closeWardrobe").tap();
  await page.getByRole("link",{name:"Return to Arcade Passport"}).tap();
  await expect(page.locator(".passport-pet .pet-regalia")).toHaveAttribute("data-style","bloom");
});

test("trophy, trained companion and foil survive a PNG export and update across tabs",async ({page,context})=>{
  await page.goto("/#passport");
  const source = await context.newPage();
  await source.goto("/");
  await source.evaluate(grantSix);
  await expect(page.locator("#seasonCount")).toContainText("6 / 6");
  await source.evaluate(()=>{
    for (const map of ArcadeChallenges.maps) ArcadeChallenges.recordTrial(map,35,0);
    const pets=ArcadePet.load();
    pets.stats.pepe.strengthXp=90;
    localStorage.setItem("emerald-arcade-pets-v1",JSON.stringify(pets));
    ArcadePetStyles.equip("pepe",ArcadeSeasons.snapshot().theme);
  });
  await expect(page.locator('.passport-pet .pet-regalia')).toHaveAttribute("data-stage","3");
  await page.locator('#bossTrophies [data-trophy="tyrant"]').tap();
  await page.locator("#bossEquip").tap();
  await expect(page.locator("#featuredBoss")).toContainText("Mythic");
  await page.locator("#bossPreview").tap();
  await page.locator("#seasonCovers button:visible").tap();
  await expect(page.locator("#playerArt")).toHaveAttribute("aria-label",/stage 3.*Mythic Jade Tyrant/);
  await expect(page.locator("#saveCard")).toBeEnabled();
  const pending=page.waitForEvent("download");
  await page.locator("#saveCard").tap();
  const bytes=require("node:fs").readFileSync(await (await pending).path());
  expect(bytes.readUInt32BE(16)).toBe(960);
  expect(bytes.readUInt32BE(20)).toBe(1200);
  // Check the actual foil, pet and medal pixels independently of the accessible text.
  const pixels=()=>page.evaluate(()=>{
    const ctx=document.getElementById("playerArt").getContext("2d");
    return [[6,6,18,18],[570,135,300,300],[460,1050,120,110]].map(box=>
      ctx.getImageData(...box).data.reduce((sum,n)=>sum+n,0));
  });
  const before=await pixels();
  await source.evaluate(()=>localStorage.removeItem("emerald-boss-trophy-v1"));
  await expect(page.locator("#playerArt")).not.toHaveAttribute("aria-label",/Mythic/);
  await expect(page.locator("#saveCard")).toBeEnabled();
  const after=await pixels();
  // Repeated graphics rasterization can round the same gradient by a fraction of a percent.
  const difference=(a,b)=>Math.abs(1-a/b);
  expect(difference(after[2],before[2])).toBeGreaterThan(.05);
  for(const i of [0,1]) expect(difference(after[i],before[i])).toBeLessThan(.005);
  await source.evaluate(()=>localStorage.removeItem("emerald-pet-styles-v1"));
  await expect(page.locator("#playerArt")).not.toHaveAttribute("aria-label",/stage 3/);
  await expect(page.locator("#saveCard")).toBeEnabled();
  expect(difference((await pixels())[1],before[1])).toBeGreaterThan(.01);
  await source.evaluate(()=>localStorage.removeItem("emerald-seasons-v1"));
  await expect(page.locator("#coverStatus")).toContainText("Stormwire");
  await expect(page.locator("#saveCard")).toBeEnabled();
  expect(difference((await pixels())[0],before[0])).toBeGreaterThan(.1);
  await source.close();
});
