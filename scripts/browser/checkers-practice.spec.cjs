const {test,expect}=require('@playwright/test');
const cell=(page,index)=>page.locator(`#board button[data-index="${index}"]`);
async function jump(page,from,to){await cell(page,from).click();await cell(page,to).click();}
for(const size of [{width:320,height:568},{width:844,height:390},{width:1440,height:900}]){
  test(`five Checkers lessons teach legal turns and preserve the saved match at ${size.width}px`,async({page},info)=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize(size);
    await page.addInitScript(()=>localStorage.setItem('pepe-checkers:settings',JSON.stringify({mode:'local',difficulty:'standard'})));
    await page.goto('/pepe-checkers/index.html');
    await page.locator('#board').getByRole('button',{name:/^a3 /i}).click();await page.locator('#board').getByRole('button',{name:/^b4,/i}).click();
    const match=await page.evaluate(()=>localStorage.getItem('pepe-checkers:match'));
    await page.locator('#match-options').click();await page.getByRole('link',{name:'Practice five tactical lessons'}).click();
    await expect(page.locator('#lesson-title')).toHaveText('The forced jump');
    await jump(page,42,28);await expect(page.locator('.practice-feedback')).toHaveAttribute('data-state','solved');
    await page.locator('#next-lesson').click();await jump(page,42,28);await expect(page.locator('#practice-feedback')).toContainText('Jump again');await cell(page,14).click();
    await page.locator('#next-lesson').click();await jump(page,17,3);await expect(cell(page,3).locator('.piece')).toHaveClass(/king/);
    await page.locator('#next-lesson').click();await jump(page,28,46);
    await page.locator('#next-lesson').click();await jump(page,42,28);await expect(page.locator('.practice-feedback')).toHaveAttribute('data-state','retry');
    await page.locator('#retry-lesson').click();await page.locator('#lesson-hint').click();await expect(page.locator('#practice-hint')).toBeVisible();
    await page.locator('#close-practice-hint').click();await expect(page.locator('#lesson-hint')).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const board=await page.locator('#board').boundingBox();expect(board.width).toBeGreaterThanOrEqual(190);expect(board.y+board.height).toBeLessThanOrEqual(size.height);
    await jump(page,42,24);await expect(page.locator('#practice-progress')).toHaveText('5/5 complete');await page.screenshot({path:info.outputPath('practice-complete.png')});
    expect((await page.locator('#board').boundingBox()).width).toBeGreaterThanOrEqual(190);
    expect(await page.evaluate(()=>localStorage.getItem('pepe-checkers:match'))).toBe(match);
    await page.reload();await expect(page.locator('#practice-progress')).toHaveText('5/5 complete');
    expect(await page.evaluate(()=>localStorage.getItem('pepe-checkers:match'))).toBe(match);expect(errors).toEqual([]);
  });
}
test('Checkers practice keyboard selection and arrow navigation complete a jump',async({page})=>{
  await page.goto('/pepe-checkers/training.html');await cell(page,42).focus();await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp');await page.keyboard.press('ArrowRight');await expect(cell(page,28)).toBeFocused();await page.keyboard.press('Enter');
  await expect(page.locator('.practice-feedback')).toHaveAttribute('data-state','solved');
});
test('practice remains playable with blocked progress storage',async({page})=>{
  await page.addInitScript(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='pepe-checkers:practice-v1')throw new DOMException('full','QuotaExceededError');return original.call(this,key,value);};});
  await page.goto('/pepe-checkers/training.html');await jump(page,42,28);await expect(page.locator('#practice-save')).toContainText('Complete for this visit');
  await page.locator('#next-lesson').click();await expect(page.locator('#lesson-title')).toHaveText('Finish the chain');
});
