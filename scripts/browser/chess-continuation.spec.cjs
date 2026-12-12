const {test,expect}=require('@playwright/test');

for(const viewport of [{width:320,height:568},{width:844,height:390}]){
  test(`Chess replay describes the displayed turn and result at ${viewport.width}px`,async({page},info)=>{
    await page.setViewportSize(viewport);
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.goto('/pepe-chess/index.html');
    const square=name=>page.locator(`[data-square="${name}"]`);
    for(const [from,to] of [['f2','f3'],['e7','e5'],['g2','g4'],['d8','h4']]){
      await square(from).click();await square(to).click();
    }
    await expect(page.locator('#match-status')).toHaveText('Checkmate. Black wins.');
    const saved=await page.evaluate(()=>localStorage.getItem('emerald-pepe-chess-match-v1'));
    await page.locator('#review-start').click();
    await expect(square('f2')).toHaveAccessibleName('f2, White pawn');
    await expect(page.locator('#match-status')).toHaveText('Review · White to move.');
    await page.screenshot({path:info.outputPath('starting-position-review.png')});
    for(const expected of ['Review · Black to move.','Review · White to move.','Review · Black to move.','Review · Checkmate. Black wins.']){
      await page.locator('#review-next').click();await expect(page.locator('#match-status')).toHaveText(expected);
    }
    await page.locator('#review-live').click();await expect(page.locator('#match-status')).toHaveText('Checkmate. Black wins.');
    expect(await page.evaluate(()=>localStorage.getItem('emerald-pepe-chess-match-v1'))).toBe(saved);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
    expect(errors).toEqual([]);
  });
}

test('Chess final replay retains the history required for threefold draws',async({page})=>{
  await page.goto('/pepe-chess/index.html');
  for(let cycle=0;cycle<2;cycle++)for(const [from,to]of[['g1','f3'],['g8','f6'],['f3','g1'],['f6','g8']]){
    await page.locator(`[data-square="${from}"]`).click();await page.locator(`[data-square="${to}"]`).click();
  }
  await expect(page.locator('#match-status')).toHaveText('Draw by threefold repetition.');
  const saved=await page.evaluate(()=>localStorage.getItem('emerald-pepe-chess-match-v1'));
  await page.locator('#review-start').click();await expect(page.locator('#match-status')).toHaveText('Review · White to move.');
  for(let ply=0;ply<8;ply++)await page.locator('#review-next').click();
  await expect(page.locator('#match-status')).toHaveText('Review · Draw by threefold repetition.');
  await page.locator('#review-live').click();await expect(page.locator('#match-status')).toHaveText('Draw by threefold repetition.');
  expect(await page.evaluate(()=>localStorage.getItem('emerald-pepe-chess-match-v1'))).toBe(saved);
});
