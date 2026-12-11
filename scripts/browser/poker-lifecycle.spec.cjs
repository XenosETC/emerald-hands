const {test,expect}=require('@playwright/test');
async function create(page,practice=false){
  await page.goto('/pepe-poker/index.html');await page.getByLabel('Screen name').fill('Lifecycle host');
  await page.getByRole('button',{name:practice?'Practice vs. Kekbot':'Create table',exact:true}).click();
  await expect(page.locator('.your-seat')).toHaveCount(1);
  const id=new URL(page.url()).searchParams.get('room');
  const token=await page.evaluate(id=>sessionStorage.getItem('pepe-poker:'+id),id);
  return {id,token};
}
test('expired table clears both reconnect stores and offers direct table setup',async({page})=>{
  const {id}=await create(page);
  await page.route('**/api/pepe-poker/'+id,r=>r.fulfill({status:404,json:{error:'Room not found. Check the invite link or create a table.'}}));
  await expect(page.locator('#room-status')).toHaveText('Table unavailable');
  expect(await page.evaluate(id=>sessionStorage.getItem('pepe-poker:'+id),id)).toBeNull();
  expect(await page.evaluate(id=>localStorage.getItem('pepe-poker:seat:'+id),id)).toBeNull();
  await page.locator('#connection-new-table').click();
  await expect(page.getByRole('button',{name:'Create table',exact:true})).toBeEnabled();await expect(page.getByLabel('Screen name')).toBeFocused();
});
test('temporary disconnection keeps identity and exposes an immediate retry',async({page})=>{
  const {id,token}=await create(page);let offline=true;
  await page.route('**/api/pepe-poker/'+id,r=>offline?r.abort():r.continue());
  await expect(page.locator('#table-connection')).toContainText('Connection lost');
  await expect(page.locator('#retry-connection')).toBeVisible();
  expect(await page.evaluate(id=>localStorage.getItem('pepe-poker:seat:'+id),id)).toBe(token);
  offline=false;await page.locator('#retry-connection').click();
  await expect(page.locator('#table-connection')).toHaveText('Connection restored.');
  await expect(page.locator('#connection-actions')).toBeHidden();await expect(page.locator('.your-seat')).toHaveCount(1);
});
test('a forbidden watch never erases the owning browser seat token',async({page,context})=>{
  const {id,token}=await create(page,true);
  await page.evaluate(({id,token})=>localStorage.setItem('pepe-poker:seat:'+id,token),{id,token});
  const watcher=await context.newPage();await watcher.goto(`/pepe-poker/index.html?room=${id}&watch=1`);
  await expect(watcher.locator('#room-status')).toHaveText('Table unavailable');
  expect(await page.evaluate(id=>localStorage.getItem('pepe-poker:seat:'+id),id)).toBe(token);
  await page.reload();await expect(page.locator('.your-seat')).toHaveCount(1);
});

for(const size of [{width:320,height:568},{width:844,height:390}])test(`eight-seat recovery keeps its escape visible at ${size.width}x${size.height}`,async({page,request},info)=>{
  await page.setViewportSize(size);const {id,token}=await create(page);
  for(let i=1;i<8;i++)expect((await request.post(`/api/pepe-poker/${id}/join`,{data:{name:'Guest '+i}})).ok()).toBe(true);
  await expect(page.locator('#seats .seat-name')).toHaveCount(8);
  await page.route('**/api/pepe-poker/'+id,r=>r.abort());await expect(page.locator('#table-connection')).toContainText('Connection lost');
  const button=await page.locator('#connection-new-table').boundingBox();expect(button.y).toBeGreaterThanOrEqual(0);expect(button.y+button.height).toBeLessThanOrEqual(size.height);
  expect(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight&&document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.screenshot({path:info.outputPath('eight-seat-recovery.png')});
  await page.locator('#connection-new-table').click();await expect(page.getByRole('button',{name:'Create table',exact:true})).toBeEnabled();
  expect(await page.evaluate(id=>localStorage.getItem('pepe-poker:seat:'+id),id)).toBe(token);
});
