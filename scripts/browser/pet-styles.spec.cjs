const {test,expect}=require('@playwright/test');
test.use({hasTouch:true,reducedMotion:"reduce",viewport:{width:320,height:568}});

test("previewing a locked style or future stage is free, training evolves the equipped crest",async ({page})=>{
  await page.goto("/etc-pets.html#wardrobe");
  const data=()=>page.evaluate(()=>["emerald-arcade-v1","emerald-arcade-pets-v1"].map(k=>localStorage.getItem(k)));
  const before=await data();
  await expect(page.locator("#applyStyle")).toBeInViewport({ratio:1});
  await page.locator('#styleChoices [data-style="bloom"]').tap();
  await page.locator('.style-tiers [data-stage="3"]').tap();
  await expect(page.locator("#stylePreview .pet-regalia")).toHaveAttribute("data-stage","3");
  await expect(page.locator("#applyStyle")).toBeHidden();
  await expect(page.locator("#earnStyle")).toBeVisible();
  await page.setViewportSize({width:568,height:320});
  await page.locator('#styleChoices [data-style="emerald"]').tap();
  await expect(page.locator("#applyStyle")).toBeInViewport({ratio:1});
  await page.locator("#applyStyle").tap();
  expect(await data()).toEqual(before);
  await expect(page.locator("#stylePreview .pet-regalia")).toHaveAttribute("data-stage","1");
  await page.locator("#closeWardrobe").tap();
  await page.setViewportSize({width:320,height:568});
  await expect(page.locator('.sanctuary-resident .pet-regalia')).toHaveAttribute("data-stage","1");
  await page.locator('[data-action="train"]').tap();
  await expect(page.locator("#petActionStatus")).toContainText("evolved to stage 2");
  await expect(page.locator('.sanctuary-resident .pet-regalia')).toHaveAttribute("data-stage","2");
  await page.locator("#openEcho").tap();
  await expect(page.locator("#echoPet .pet-regalia")).toHaveAttribute("data-stage","2");
  await page.locator("#closeEcho").tap();
  await page.goto("/#passport");
  await expect(page.locator(".passport-pet .pet-regalia")).toHaveAttribute("data-stage","2");
  await expect(page.locator(".arcade-pet-sprite .pet-regalia").first()).toHaveAttribute("data-stage","2");
  await page.locator(".pet-lane .arcade-pet-companion").evaluate(el=>el.style.setProperty("--pet-x","100%"));
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await page.locator("#passportWardrobe").tap();
  await expect(page.locator("#styleProgress")).toContainText("80 training XP");
  await page.locator("#applyStyle").tap();
  await expect(page.locator(".sanctuary-resident .pet-regalia")).toHaveCount(0);
});

test("an unwritable wardrobe shows a useful error and never falsely equips the preview",async ({page})=>{
  await page.addInitScript(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v) {
      if (k==="emerald-pet-styles-v1") throw new Error("quota");
      write.call(this,k,v);
    };
  });
  await page.goto("/etc-pets.html#wardrobe");
  await page.locator("#applyStyle").tap();
  await expect(page.locator("#styleMessage")).toContainText("Check device storage");
  await expect(page.locator("#applyStyle")).toContainText("Equip stage");
  await page.locator("#closeWardrobe").tap();
  await expect(page.locator(".sanctuary-resident .pet-regalia")).toHaveCount(0);
});
