const {test,expect}=require('@playwright/test');
const petKey='emerald-arcade-pets-v1';
async function seed(page){
  await page.addInitScript(()=>{
    if(localStorage.getItem('sanctuary-reliability-seeded'))return;
    localStorage.setItem('sanctuary-reliability-seeded','1');
    localStorage.setItem('emerald-arcade-v1',JSON.stringify({schemaVersion:3,wallet:{arcadeShards:1000,lifetimeShards:1000}}));
    localStorage.setItem('emerald-arcade-pets-v1',JSON.stringify({schemaVersion:2,selected:'pepe',unlocked:['pepe','wojak','rumble-croakhound'],inventory:{bambooShoots:2,bambooSticks:1}}));
  });
}

test('a habitat purchase keeps keyboard focus on the equipped item',async({page})=>{
  await seed(page);await page.goto('/etc-pets.html');await page.locator('#openShop').click();
  await page.locator('button[data-habitat="moonlit"]').focus();await page.keyboard.press('Enter');
  await expect(page.locator('button[data-habitat="moonlit"]')).toHaveText('Equipped');
  await expect(page.locator('button[data-habitat="moonlit"]')).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(()=>EmeraldArcade.arcadeShardBalance())).toBe(920);
});

for(const size of [{width:320,height:568},{width:844,height:390},{width:1440,height:900}]){
  test(`shop context and shortcuts remain usable at ${size.width}x${size.height}`,async({page},info)=>{
    await page.setViewportSize(size);await seed(page);await page.goto('/etc-pets.html');await page.locator('#openShop').click();
    await expect(page.locator('#shopShardBalance')).toHaveText('1,000');
    await page.locator('[data-shop-jump="decorations"]').click();
    const lantern=page.locator('button[data-decoration="lantern"]');await expect(lantern).toBeFocused();await page.keyboard.press('Enter');
    await expect(lantern).toHaveText('Store');await expect(lantern).toBeFocused();await expect(page.locator('#shopShardBalance')).toHaveText('980');
    await page.locator('[data-shop-jump="supplies"]').click();await expect(page.locator('button[data-supply="shoot"]')).toBeFocused();await page.keyboard.press('Enter');
    await expect(page.locator('#shopShardBalance')).toHaveText('972');await expect(page.locator('#shopShootBalance')).toHaveText('3');
    await expect(page.locator('button[data-supply="shoot"]')).toBeFocused();
    const wallet=await page.locator('.shop-context').boundingBox();const dialog=await page.locator('#sanctuaryPanel').boundingBox();
    expect(wallet.y).toBeGreaterThanOrEqual(dialog.y);expect(wallet.y+wallet.height).toBeLessThanOrEqual(size.height);
    const content=await page.locator('.panel-content').boundingBox();const supply=await page.locator('button[data-supply="shoot"]').boundingBox();
    expect(supply.y).toBeGreaterThanOrEqual(wallet.y+wallet.height);expect(supply.y+supply.height).toBeLessThanOrEqual(content.y+content.height);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
    await page.screenshot({path:info.outputPath('shop-supplies-context.png')});
    await page.locator('#closePanel').click();await expect(page.locator('#openShop')).toBeFocused();await expect.poll(()=>page.evaluate(()=>EmeraldArcade.isPaused())).toBe(false);
    await expect(page.locator('#sanctuaryDecorations [data-placed-decoration="lantern"]')).toHaveCount(1);
    await page.reload();expect(await page.evaluate(()=>EmeraldArcade.arcadeShardBalance())).toBe(972);expect(await page.evaluate(()=>ArcadePet.load().inventory.bambooShoots)).toBe(3);
  });
}
