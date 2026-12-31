const {test,expect}=require('@playwright/test');
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);
const button=(page,name)=>page.getByRole('button',{name,exact:true});

test.use({hasTouch:true,viewport:{width:320,height:640}});
test('commendation restores a shaken officer, deducts once and survives a reload',async({page},info)=>{
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  await page.evaluate(()=>{
    const s=window.feudalismDiagnostics().campaign;
    Object.assign(s,{gold:150,legends:['forgehammer','crescentsaber'],officers:['outpost','highpass'],
      officer:'outpost',officerLoyalty:{outpost:{score:30},highpass:{score:80}}});
    localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(s));
  });
  async function open(){
    await page.reload();await ready(page);
    await button(page,'War council').tap();
    await button(page,'Commanders').tap();
  }
  await open();
  const pyre=page.locator('[data-officer="outpost"]');
  await expect(pyre).toContainText('Shaken · 30/100');
  await expect(pyre).toContainText('Deal 19 damage');
  await expect(page.locator('[data-officer="highpass"]')).toContainText('Sworn · 80/100');
  await expect(page.locator('.officer-commendation')).toContainText('Marshal Pyre · Reedwatch');
  await expect(page.locator('.loyalty-status')).toContainText('30/100 loyalty');
  expect(await page.locator('#scroll-panel').evaluate(el=>el.scrollWidth<=el.clientWidth+1)).toBe(true);
  await page.screenshot({path:info.outputPath('loyalty-phone.png')});
  await button(page,'Commend +15 · 40 gold').tap();
  await expect(button(page,'Win to commend again')).toBeDisabled();
  await expect(page.locator('.loyalty-status')).toContainText('45/100 loyalty');
  await expect(pyre).toContainText('Steady · 45/100');
  await expect(pyre).toContainText('Deal 24 damage');
  await page.setViewportSize({width:1440,height:960});
  await open();
  await expect(button(page,'Win to commend again')).toBeDisabled();
  const state=await page.evaluate(()=>window.feudalismDiagnostics().campaign);
  expect(state.gold).toBe(110);
  expect(state.officerLoyalty.outpost).toEqual({score:45,commended:true});
  await page.screenshot({path:info.outputPath('loyalty-desktop.png')});
  expect(errors).toEqual([]);
});
