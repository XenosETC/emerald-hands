const {test,expect}=require('@playwright/test');

test('phone practice completes two real hands with bot river decisions and survives reconnect',async({page,request},info)=>{
  test.setTimeout(90000);
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.setViewportSize({width:390,height:844});
  await page.goto('/pepe-poker/index.html');
  await page.getByLabel('Screen name').fill('Depth player');
  await page.getByRole('button',{name:'Practice vs. Kekbot',exact:true}).click();
  await expect(page.locator('.your-seat')).toHaveCount(1);
  const id=new URL(page.url()).searchParams.get('room');
  const token=await page.evaluate(id=>sessionStorage.getItem('pepe-poker:'+id),id);
  const headers={Authorization:'Bearer '+token};
  const read=async()=>{const response=await request.get('/api/pepe-poker/'+id,{headers});expect(response.ok()).toBe(true);return (await response.json()).state;};
  const submit=async(selector,operation)=>{
    const [response]=await Promise.all([
      page.waitForResponse(response=>response.url().endsWith(`/api/pepe-poker/${id}/${operation}`)&&response.request().method()==='POST'),
      page.locator(selector).click(),
    ]);
    expect(response.ok()).toBe(true);
  };
  for(let hand=1;hand<=2;hand++){
    await submit('#deal','deal');
    let state=await read(),turns=0;
    while(state.turn!==-1&&turns++<50){
      if(state.turn===0){
        await expect(page.locator('#call')).toBeVisible();
        await submit('#call','act');
      }else await page.waitForTimeout(1000);
      state=await read();
    }
    expect(state.turn).toBe(-1);expect(state.hand).toBe(hand);
    expect(state.board).toHaveLength(5);
    expect(state.players.reduce((sum,p)=>sum+p.stack,0)).toBe(4000);
    await expect(page.locator('#deal')).toBeVisible();
    if(hand===1){await page.reload();await expect(page.locator('.your-seat')).toContainText('Depth player');}
  }
  await page.screenshot({path:info.outputPath('two-completed-practice-hands.png')});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight)).toBe(true);
  expect(errors).toEqual([]);
});

test('four-seat mobile hand preserves turns, privacy and chips across a midhand reload',async({page,request})=>{
  test.setTimeout(60000);
  await page.setViewportSize({width:844,height:390});
  await page.goto('/pepe-poker/index.html');
  await page.getByLabel('Screen name').fill('Four seat host');
  await page.getByRole('button',{name:'Create table',exact:true}).click();
  await expect(page.locator('.your-seat')).toHaveCount(1);
  const id=new URL(page.url()).searchParams.get('room');
  const token=await page.evaluate(id=>sessionStorage.getItem('pepe-poker:'+id),id);
  const tokens=[token],path='/api/pepe-poker/'+id;
  for(let seat=1;seat<4;seat++){
    const joined=await request.post(path+'/join',{data:{name:'Depth guest '+seat}});
    expect(joined.ok()).toBe(true);tokens.push((await joined.json()).token);
  }
  let response=await request.post(path+'/deal',{headers:{Authorization:'Bearer '+token},data:{}});
  expect(response.ok()).toBe(true);let state=(await response.json()).state,reloaded=false,steps=0;
  while(state.turn!==-1&&steps++<50){
    const seat=state.turn,revision=state.revision;
    if(seat===0){
      await expect(page.locator('#call')).toBeVisible();
      const [played]=await Promise.all([page.waitForResponse(r=>r.url().endsWith(path+'/act')&&r.request().method()==='POST'),page.locator('#call').click()]);
      expect(played.ok()).toBe(true);state=(await played.json()).state;
      const stale=await request.post(path+'/act',{headers:{Authorization:'Bearer '+token},data:{action:'call',revision}});
      expect(stale.status()).toBe(400);
    }else{
      response=await request.post(path+'/act',{headers:{Authorization:'Bearer '+tokens[seat]},data:{action:'call',revision}});
      expect(response.ok()).toBe(true);state=(await response.json()).state;
    }
    if(!reloaded&&state.board.length===3){
      await page.reload();await expect(page.locator('.your-seat')).toContainText('Four seat host');reloaded=true;
      const watcher=(await (await request.get(path)).json()).state;
      expect(watcher.players.every(player=>player.cards.every(card=>card===null))).toBe(true);
    }
  }
  expect(reloaded).toBe(true);expect(state.turn).toBe(-1);expect(state.board).toHaveLength(5);
  expect(state.players.reduce((sum,player)=>sum+player.stack,0)).toBe(8000);
  expect(state.players.every(player=>player.stats.played===1)).toBe(true);
});
