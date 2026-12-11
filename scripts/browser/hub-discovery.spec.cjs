const {test,expect}=require('@playwright/test');
const gameCard=(page,id)=>page.locator('.game-card').filter({has:page.locator(`.game-body>a[href="${id}"]`)});

test('retry saves temporary favorites without changing another star or overwriting another tab history',async({page,context},info)=>{
  await page.setViewportSize({width:320,height:568});
  await page.addInitScript(()=>{
    window.blockLibraryWrites=true;
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){if(key==='emerald-library-v1'&&window.blockLibraryWrites)throw new DOMException('full','QuotaExceededError');return write.call(this,key,value);};
  });
  await page.goto('/?q=chess#games');
  await gameCard(page,'pepe-chess/index.html').locator('.favorite-game').click();
  await expect(page.locator('#libraryNotice')).toContainText('Changes work in this tab');
  const retry=page.getByRole('button',{name:'Retry saving favorites',exact:true});await expect(retry).toBeVisible();
  await retry.scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('favorite-retry-pending-phone.png')});
  const other=await context.newPage();await other.goto('/');
  await other.evaluate(()=>localStorage.setItem('emerald-library-v1',JSON.stringify({version:1,favorites:['pepePoker'],recent:[{id:'paradox',at:Date.now()}]})));
  await expect(page.locator('#favoriteCount')).toHaveText('2');
  await page.evaluate(()=>window.blockLibraryWrites=false);await retry.click();
  await expect(page.locator('#libraryNotice')).toHaveText('Saved on this device.');await expect(retry).toBeHidden();await expect(page.locator('#favoritesOnly')).toBeFocused();
  const stored=await page.evaluate(()=>JSON.parse(localStorage.getItem('emerald-library-v1')));
  expect(stored.favorites.sort()).toEqual(['pepeChess','pepePoker']);expect(stored.recent[0].id).toBe('paradox');
  await page.screenshot({path:info.outputPath('favorite-retry-phone.png')});await page.reload();
  await expect(gameCard(page,'pepe-chess/index.html').locator('.favorite-game')).toHaveAttribute('aria-pressed','true');
});

for(const size of [{width:320,height:568},{width:1440,height:900}]){
  test(`empty collection recovery clears filters and returns keyboard focus at ${size.width}px`,async({page})=>{
    await page.setViewportSize(size);await page.goto('/?q=not-a-real-game&favorites=1&genre=strategy&touch=1&sort=recent&campaign=night#games');
    await expect(page.locator('#emptyLibrary')).toBeVisible();await expect(page.locator('#pickGame')).toBeDisabled();
    await page.locator('#resetFilters').click();await expect(page.locator('.game-card:visible')).toHaveCount(21);
    await expect(page.locator('#gameSearch')).toBeFocused();await expect(page.locator('#emptyLibrary')).toBeHidden();
    const url=new URL(page.url());expect(url.searchParams.get('campaign')).toBe('night');expect(url.searchParams.has('q')).toBe(false);expect(url.searchParams.has('favorites')).toBe(false);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  });
}

test('removing a filtered favorite moves focus to the collection control',async({page})=>{
  await page.setViewportSize({width:320,height:568});await page.addInitScript(()=>localStorage.setItem('emerald-library-v1',JSON.stringify({version:1,favorites:['pepeChess'],recent:[]})));
  await page.goto('/?favorites=1#games');const star=gameCard(page,'pepe-chess/index.html').locator('.favorite-game');await star.focus();await page.keyboard.press('Enter');
  await expect(page.locator('#emptyLibrary')).toBeVisible();await expect(page.locator('#favoritesOnly')).toBeFocused();
  await page.locator('#resetFilters').click();await expect(gameCard(page,'pepe-chess/index.html').locator('.favorite-game')).toHaveAttribute('aria-pressed','false');
});

for(const width of [320,1440])test(`cross-tab save removal clears campaign and match summaries without resetting search at ${width}px`,async({page,context},info)=>{
  await page.setViewportSize({width,height:width===320?568:900});
  await page.addInitScript(()=>{
    localStorage.setItem('emerald-pepe-paradox-campaign-v1',JSON.stringify({version:1,current:'1-2',completed:['1-1'],claimed:{'1-1':8},shards:8,owned:[],inProgress:null}));
    localStorage.setItem('pepe-checkers:match',JSON.stringify({version:2,mode:'local',difficulty:'standard',moves:[[40,33],[17,24]],wins:{1:0,'-1':0},draws:0}));
  });
  await page.goto('/?q=paradox#games');
  const paradox=page.locator('[data-save-summary="paradox"]'),checkers=page.locator('[data-save-summary="pepeCheckers"]');
  await expect(paradox).toContainText('Stage 2/5');await expect(checkers).toContainText('2 saved moves');
  const shelf=page.locator('#recentGames');await expect(shelf.locator('[data-continue-id="paradox"]')).toHaveCount(1);await expect(shelf.locator('[data-continue-id="pepeCheckers"]')).toHaveCount(1);
  await shelf.locator('[data-continue-id="pepeCheckers"]').scrollIntoViewIfNeeded();await page.screenshot({path:info.outputPath('saved-progress-shelf.png')});
  const other=await context.newPage();await other.goto('/');
  await other.evaluate(()=>{localStorage.removeItem('emerald-pepe-paradox-campaign-v1');localStorage.setItem('pepe-checkers:match','broken');});
  await expect(paradox).toContainText('No saved progress on this device');await expect(checkers).toContainText('Saved progress could not be read');
  await expect(page.locator('#recentSection')).toBeHidden();await expect(page.locator('#gameSearch')).toHaveValue('paradox');await expect(page.locator('.game-card:visible')).toHaveCount(1);
  expect(await page.evaluate(()=>localStorage.getItem('pepe-checkers:match'))).toBe('broken');
  await page.screenshot({path:info.outputPath('cleared-save-phone.png')});
});
