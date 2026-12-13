const {test,expect}=require('@playwright/test');

test('late profile hydration preserves a newly typed table name',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('pepe-poker:table-profile',JSON.stringify({name:'Previous host'})));
  let resume;const ready=new Promise(resolve=>{resume=resolve;});
  await page.route('**/pepe-poker/table.js?*',async route=>{await ready;await route.continue();});
  await page.goto('/pepe-poker/index.html',{waitUntil:'commit'});
  await page.getByLabel('Screen name').fill('New host');resume();
  await expect(page.locator('#avatar-options input:checked')).toHaveCount(1);
  await expect(page.getByLabel('Screen name')).toHaveValue('New host');
  await page.getByRole('button',{name:'Create table',exact:true}).click();
  await expect(page.locator('.your-seat')).toContainText('New host');
});

async function seated(page,request){
  await page.goto('/pepe-poker/index.html');
  await page.getByLabel('Screen name').fill('Reconnect host');
  await page.getByRole('button',{name:'Create table',exact:true}).click();
  await expect(page.locator('.your-seat')).toHaveCount(1);
  const id=new URL(page.url()).searchParams.get('room');
  const token=await page.evaluate(id=>sessionStorage.getItem('pepe-poker:'+id),id);
  const headers={Authorization:'Bearer '+token};
  await request.post(`/api/pepe-poker/${id}/join`,{data:{name:'Reconnect guest'}});
  await request.post(`/api/pepe-poker/${id}/deal`,{headers,data:{}});
  await expect(page.locator('#call')).toBeVisible();
  return {id,token,headers};
}

for(const failure of ['lost response','server error','interrupted JSON'])test(`a committed action with ${failure} is read back without replay`,async({page,request})=>{
  const {id,token,headers}=await seated(page,request);
  const path='/api/pepe-poker/'+id;
  const before=(await (await request.get(path,{headers})).json()).state;
  let posts=0,offline=true;
  await page.route('**'+path,r=>offline?r.abort():r.continue());
  await page.route('**'+path+'/act',async r=>{
    posts++;
    const committed=await r.fetch();expect(committed.ok()).toBe(true);
    if(failure==='lost response')await r.abort();
    else if(failure==='server error')await r.fulfill({status:503,json:{error:'Response unavailable'}});
    else await r.fulfill({status:200,contentType:'application/json',body:'{"state":'});
  });
  await page.locator('#call').click();
  await expect(page.locator('#retry-connection')).toBeVisible();
  await expect(page.locator('#notice')).toContainText('not repeated automatically');
  await expect(page.locator('.room')).toHaveClass(/is-recovering/);
  const committed=(await (await request.get(path,{headers})).json()).state;
  expect(committed.revision).toBe(before.revision+1);
  expect(committed.turn).not.toBe(before.turn);
  offline=false;await page.locator('#retry-connection').click();
  await expect(page.locator('#table-connection')).toHaveText('Connection restored.');
  await expect(page.locator('.room')).not.toHaveClass(/is-recovering/);
  expect(posts).toBe(1);
  expect((await (await request.get(path,{headers})).json()).state.revision).toBe(committed.revision);
  expect(await page.evaluate(id=>sessionStorage.getItem('pepe-poker:'+id),id)).toBe(token);
});

test('durability and restored seat notices describe the current host',async({page,request})=>{
  const {id}=await seated(page,request);
  const restoredAt=Date.now();
  await page.route('**/api/pepe-poker/'+id,async r=>{
    const response=await r.fetch(),json=await response.json();
    json.state.persistence={durable:true,restoredAt};
    await r.fulfill({response,json});
  });
  await expect(page.locator('#durability-label')).toBeVisible();
  await expect(page.locator('#table-connection')).toContainText('Seat restored after host restart');
  await page.reload();
  await expect(page.locator('.your-seat')).toHaveCount(1);
  await expect(page.locator('#table-connection')).toContainText('Seat restored after host restart');
});

test('a durable host process restart restores the same private seat and live hand',async({browser},info)=>{
  const {spawn}=require('node:child_process');
  const {once}=require('node:events');
  const {mkdtemp,rm}=require('node:fs/promises');
  const {tmpdir}=require('node:os');
  const {join,resolve}=require('node:path');
  const probe=require('node:net').createServer();
  probe.listen(0,'127.0.0.1');await once(probe,'listening');
  const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
  const directory=await mkdtemp(join(tmpdir(),'pepe-reconnect-'));
  const root=resolve(__dirname,'../..'),base=`http://127.0.0.1:${port}`;
  let server;
  async function start(){
    server=spawn(process.execPath,['scripts/dev-server.mjs'],{cwd:root,windowsHide:true,env:{...process.env,HOST:'127.0.0.1',PORT:String(port),PEPE_POKER_DATA_DIR:directory,PEPE_POKER_EPHEMERAL:'0'},stdio:['ignore','pipe','pipe']});
    await new Promise((resolve,reject)=>{
      let output='';const timeout=setTimeout(()=>reject(new Error('Persistent host did not start: '+output)),10000);
      server.stdout.on('data',data=>{output+=data;if(output.includes('Emerald Arcade:')){clearTimeout(timeout);resolve();}});
      server.stderr.on('data',data=>{output+=data;});
      server.once('exit',code=>{clearTimeout(timeout);reject(new Error('Persistent host exited: '+code+' '+output));});
    });
  }
  async function stop(){if(server&&server.exitCode===null){const exited=once(server,'exit');server.kill();await exited;}}
  const context=await browser.newContext({baseURL:base,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  const page=await context.newPage();
  try{
    await start();
    const {id,token,headers}=await seated(page,context.request);
    const path='/api/pepe-poker/'+id;
    await page.locator('#time-bank').tap();
    await expect(page.locator('#time-bank')).toBeHidden();
    const before=(await (await context.request.get(path,{headers})).json()).state;
    expect(before.persistence.durable).toBe(true);
    await expect(page.locator('#durability-label')).toBeVisible();
    await stop();
    await expect(page.locator('#retry-connection')).toBeVisible();
    await expect(page.locator('.room')).toHaveClass(/is-recovering/);
    await start();
    await page.locator('#retry-connection').click();
    await expect(page.locator('#table-connection')).toContainText('Seat restored after host restart');
    const after=(await (await context.request.get(path,{headers})).json()).state;
    expect(after.id).toBe(before.id);expect(after.index).toBe(before.index);
    expect(after.revision).toBe(before.revision+1);
    expect(after.players).toEqual(before.players);
    expect(after.board).toEqual(before.board);expect(after.turn).toBe(before.turn);
    expect(after.canExtend).toBe(false);
    expect(after.deadline).toBeGreaterThan(before.deadline);
    expect(after.persistence.restoredAt).toBeGreaterThan(0);
    expect(await page.evaluate(id=>sessionStorage.getItem('pepe-poker:'+id),id)).toBe(token);
    await page.reload();await expect(page.locator('.your-seat')).toHaveCount(1);
    await expect(page.locator('#table-connection')).toContainText('Seat restored after host restart');
    const watcher=await context.newPage();await watcher.goto(`/pepe-poker/index.html?room=${id}&watch=1`);
    await expect(watcher.locator('.your-seat')).toHaveCount(0);
    const publicState=(await (await context.request.get(path)).json()).state;
    expect(publicState.players.every(player=>player.cards.every(card=>card===null))).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath('restored-mobile-table.png')});
    await page.locator('#call').click();
    await expect.poll(async()=>(await (await context.request.get(path,{headers})).json()).state.revision).toBe(after.revision+1);
  }finally{await context.close();await stop();await rm(directory,{recursive:true,force:true});}
});
