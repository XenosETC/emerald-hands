const {test,expect}=require('@playwright/test');
const square=(page,name)=>page.locator(`#practice-board [data-square="${name}"]`);
async function move(page,from,to){await square(page,from).click();await square(page,to).click();}
for(const size of [{width:320,height:568},{width:844,height:390},{width:1440,height:900}])test(`five Chess practice lessons keep the match intact at ${size.width}px`,async({page},info)=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.setViewportSize(size);await page.goto('/pepe-chess/index.html');
  await page.locator('[data-square="e2"]').click();await page.locator('[data-square="e4"]').click();
  const saved=await page.evaluate(()=>localStorage.getItem('emerald-pepe-chess-match-v1'));
  await page.locator('#match-options').click();await page.getByRole('link',{name:'Practice five tactical lessons'}).click();
  await move(page,'g6','h7');await expect(page.locator('.response')).toHaveAttribute('data-state','retry');await page.locator('#retry').click();
  await move(page,'g6','g7');await expect(page.locator('.response')).toHaveAttribute('data-state','solved');
  await page.locator('#next').click();await move(page,'c3','d5');await expect(page.locator('#feedback')).toContainText('Queen captured');
  await page.locator('#next').click();await expect(square(page,'e1')).toHaveClass(/check/);await move(page,'e1','d2');
  await page.locator('#next').click();await move(page,'a7','a8');await expect(page.locator('#promote-dialog')).toBeVisible();
  await page.locator('#cancel-promotion').click();await expect(square(page,'a7')).toHaveAccessibleName('a7, White pawn');
  await move(page,'a7','a8');await page.locator('[data-promote="n"]').click();await expect(square(page,'a8')).toHaveAccessibleName('a8, White knight');
  await page.locator('#next').click();await page.locator('#hint').click();await expect(page.locator('#hint-dialog')).toBeVisible();await page.locator('#close-hint').click();await expect(page.locator('#hint')).toBeFocused();
  await move(page,'e1','g1');await expect(square(page,'f1')).toHaveAccessibleName('f1, White rook');await expect(page.locator('#progress')).toHaveText('5/5 complete');
  const board=await page.locator('#practice-board').boundingBox();expect(board.width).toBeGreaterThanOrEqual(190);expect(board.y+board.height).toBeLessThanOrEqual(size.height);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
  await page.screenshot({path:info.outputPath('chess-practice.png')});expect(await page.evaluate(()=>localStorage.getItem('emerald-pepe-chess-match-v1'))).toBe(saved);
  await page.reload();await expect(page.locator('#progress')).toHaveText('5/5 complete');expect(await page.evaluate(()=>localStorage.getItem('emerald-pepe-chess-match-v1'))).toBe(saved);expect(errors).toEqual([]);
});

test('Chess practice supports keyboard play and Escape cancels promotion without moving',async({page})=>{
  await page.goto('/pepe-chess/practice.html');await expect(square(page,'a1')).toHaveClass('dark');await expect(square(page,'a8')).toHaveClass('light');await square(page,'g6').focus();await page.keyboard.press('Enter');await page.keyboard.press('ArrowUp');await expect(square(page,'g7')).toBeFocused();await page.keyboard.press('Enter');await expect(page.locator('.response')).toHaveAttribute('data-state','solved');
  await page.selectOption('#lesson-choice','promotion');await move(page,'a7','a8');await page.keyboard.press('Escape');await expect(page.locator('#promote-dialog')).not.toBeVisible();await expect(square(page,'a7')).toHaveAccessibleName('a7, White pawn');
});
test('Chess practice keeps playing after completion storage fails',async({page})=>{
  await page.addInitScript(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='emerald-pepe-chess-practice-v1')throw new DOMException('full','QuotaExceededError');return original.call(this,key,value);};});
  await page.goto('/pepe-chess/practice.html');await move(page,'g6','g7');await expect(page.locator('#save-status')).toContainText('Complete for this visit');await page.locator('#next').click();await expect(page.locator('#lesson-name')).toHaveText("The knight's leap");
});
