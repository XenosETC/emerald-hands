const {test,expect}=require('@playwright/test');
async function start(page,size={width:1440,height:900}){
  await page.setViewportSize(size);await page.goto('/pepe-tower-defense.html');await page.locator('#startButton').click();
}
for(const size of [{width:320,height:568},{width:844,height:390},{width:1440,height:900}]){
  test(`placement and move cancellation work from focused controls at ${size.width}px`,async({page},info)=>{
    await start(page,size);const pad=page.locator('[data-pad="0"]');
    await page.locator('#planPlacementButton').click();await pad.click();
    await expect(page.locator('#placementPanel')).toBeVisible();await page.locator('#confirmPlacementButton').focus();
    await page.keyboard.press('Escape');await expect(page.locator('#placementPanel')).toBeHidden();await expect(pad).toBeFocused();
    await expect(page.locator('#shardLabel')).toHaveText('180');
    await pad.click();await page.locator('#confirmPlacementButton').click();await expect(page.locator('#shardLabel')).toHaveText('105');await expect(pad).toBeFocused();
    await page.locator('#moveTowerButton').click();await expect(page.locator('#cancelMoveButton')).toBeVisible();
    await page.keyboard.press('Escape');await expect(page.locator('#cancelMoveButton')).toBeHidden();await expect(pad).toBeFocused();
    await expect(page.locator('#shardLabel')).toHaveText('105');await expect(page.locator('#towerPanelTitle')).toContainText('Pepe Blaster');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
    if(size.width===320)expect((await page.locator('#gameCanvas').boundingBox()).width).toBeGreaterThanOrEqual(210);
    await page.screenshot({path:info.outputPath('tower-controls.png')});
  });
}
test('placement cancel button returns focus without charging for its preview',async({page})=>{
  await start(page);await page.locator('#planPlacementButton').click();const pad=page.locator('[data-pad="1"]');await pad.click();
  await page.locator('#cancelPlacementButton').click();await expect(page.locator('#placementPanel')).toBeHidden();await expect(pad).toBeFocused();
  await expect(page.locator('#shardLabel')).toHaveText('180');
});
test('real wave resolves, pause holds combat and the build checkpoint resumes',async({page})=>{
  test.setTimeout(90000);const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.clock.install();await start(page);
  await page.locator('[data-pad="0"]').click();await page.locator('[data-pad="1"]').click();await expect(page.locator('#shardLabel')).toHaveText('30');
  await page.locator('#speedButton').click();await page.locator('#waveButton').click();await page.clock.runFor(2000);
  await page.evaluate(()=>window.EmeraldArcade.setPaused(true));const score=await page.locator('#scoreLabel').textContent();await page.clock.runFor(1500);await expect(page.locator('#scoreLabel')).toHaveText(score);
  await page.evaluate(()=>window.EmeraldArcade.setPaused(false));
  for(let i=0;i<8&&!(await page.locator('#campaignLabel').textContent()).startsWith('1 /');i++)await page.clock.runFor(10000);
  await expect(page.locator('#campaignLabel')).toContainText('1 / 50');await expect(page.locator('#waveButton')).toBeVisible();
  const report=(await page.locator('#waveReportSummary').textContent()).match(/(\d+) defeated · (\d+) breached/);
  expect(report).not.toBeNull();expect(Number(report[1])).toBeGreaterThan(0);expect(Number(report[1])+Number(report[2])).toBe(12);
  const checkpoint=await page.locator('#checkpointHint').textContent();expect(checkpoint).toContain('wave 2');
  await page.reload();await page.locator('#resumeDefenseButton').click();await expect(page.locator('#waveLabel')).toHaveText('2');
  await expect(page.locator('[data-pad="0"]')).toHaveAccessibleName(/Pepe Blaster/);expect(errors).toEqual([]);
});
