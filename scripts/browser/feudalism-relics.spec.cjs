const {test,expect}=require('@playwright/test');
const {writeFileSync}=require('node:fs');

const sets=[
  ['vanguard','forgehammer','furnaceshield','basalt'],
  ['tideblade','crescentsaber','tideshell','leather'],
  ['warden','wildscepter','heartleaf','jade']
];
const read=page=>page.evaluate(()=>window.feudalismDiagnostics());
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const ready=page=>page.waitForFunction(()=>window.feudalismDiagnostics?.().artLoaded);

// Use the live campaign's actual gear, sprites and attack angles to inspect
// idle, both steps and the strike side by side at a readable size.
async function inspectPoses(page,info,name){
  const sheet=await page.evaluate(async()=>{
    const {campaign,crownArt}=window.feudalismDiagnostics();
    const {drawCrownFrame,equippedPose}=await import('./crown-equipped.js');
    const {CROWN_POSES}=await import('./crown-poses.js');
    const {kits}=await import('./class-kit.js');
    const {weaponSwing}=await import('./motion.js');
    const crown=new Image();
    crown.src=crownArt.source;
    crown.weaponRank=crownArt.weaponRank;
    await crown.decode();
    const canvas=document.createElement('canvas');
    canvas.width=4*360;canvas.height=266;
    const g=canvas.getContext('2d',{willReadFrequently:true});
    const changes=[];
    for(let i=0;i<4;i++){
      const pose=crownArt.look?equippedPose(i,crownArt.look):CROWN_POSES[i];
      g.save();
      g.translate(i*360+158,245);
      g.scale(1.35,1.35);
      // Compare the dressed frame against Crown alone at each equipment socket.
      const patch=([x,y])=>g.getImageData(Math.round(i*360+158+1.35*x)-2,Math.round(245+1.35*y)-2,5,5).data;
      crown.regalia=crown.relics=null;
      drawCrownFrame(g,crown,pose,.25);
      const hand=patch(pose.hand),shield=patch(pose.shield);
      const mouth=i===2&&crownArt.look==='worn-jade'?patch([-5,-81]):null;
      crown.regalia=campaign.classLook?kits[campaign.classId]:null;
      crown.relics=crownArt.relics;
      g.save();
      g.resetTransform();
      g.clearRect(i*360,0,360,canvas.height);
      g.restore();
      drawCrownFrame(g,crown,pose,.25,0,weaponSwing(campaign.weapon,i===2?.75:null));
      const changed=(before,after)=>before.some((value,i)=>value!==after[i]);
      changes.push({
        hand:changed(hand,patch(pose.hand)),
        shield:changed(shield,patch(pose.shield)),
        mouth:!!mouth&&changed(mouth,patch([-5,-81]))
      });
      g.restore();
    }
    return {changes,png:canvas.toDataURL().split(',')[1]};
  });
  writeFileSync(info.outputPath(name+'.png'),Buffer.from(sheet.png,'base64'));
  expect(sheet.changes).toEqual(Array(4).fill({hand:true,shield:true,mouth:false}));
  await page.locator('#character-toggle').click();
  const portrait=page.locator('.crown-profile canvas');
  await expect(portrait).toBeVisible();
  const metrics=await portrait.evaluate(canvas=>{
    const {width:w,height:h}=canvas;
    const pixels=canvas.getContext('2d').getImageData(0,0,w,h).data;
    let edge=0,painted=0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(pixels[4*(y*w+x)+3]<128)continue;
      painted++;
      if(!x||!y||x===w-1||y===h-1)edge++;
    }
    return {edge,painted};
  });
  expect(metrics.painted).toBeGreaterThan(10000);
  expect(metrics.edge).toBe(0);
  await page.locator('#close-scroll').click();
}

for(const [id,weapon,shield,armor] of sets){
  test(id+' equips both legendary pieces with and without the class outfit',async({page},info)=>{
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    await page.setViewportSize({width:1440,height:900});
    await page.goto('/pepe-feudalism/index.html');
    await ready(page);
    await page.evaluate(legends=>{
      const state=window.feudalismDiagnostics().campaign;
      state.wins=4;state.level=3;state.legends=legends;
      localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(state));
    },sets.flatMap(([,weapon,shield])=>[weapon,shield]));
    await page.reload();await ready(page);
    await button(page,'Train a class').click();
    await page.locator('.path-tabs button').filter({hasText:new RegExp(id,'i')}).click();
    await page.locator('[data-train="'+id+'"]').click();
    await page.locator('#close-scroll').click();
    await page.locator('#inventory-toggle').click();
    await button(page,'Legendary gear').click();
    await expect(page.locator('[data-toggle-relic]')).toHaveCount(2);
    for(const item of [weapon,shield]){
      const control=page.locator('[data-toggle-relic="'+item+'"]');
      await control.click();
      await expect(control).toHaveAttribute('aria-pressed','true');
    }
    await expect(page.locator('.legend-set[data-complete=true]')).toHaveAttribute('data-path',id);
    await page.screenshot({path:info.outputPath(id+'-legendary.png')});
    await page.reload();await ready(page);
    expect((await read(page)).campaign).toMatchObject({classId:id,weapon:'sword',relics:[weapon,shield]});
    expect((await read(page)).crownArt).toMatchObject({relics:{weapon,shield},source:'assets/crown-base-v2.png'});
    await inspectPoses(page,info,id+'-base');
    await button(page,'Class training').click();
    await button(page,'Wear class outfit').click();
    await page.reload();await ready(page);
    expect((await read(page)).campaign.classLook).toBe(true);
    expect((await read(page)).crownArt).toMatchObject({relics:{weapon,shield},source:'assets/crown-worn-'+armor+'-v1.png'});
    await inspectPoses(page,info,id+'-outfit');
    await page.locator('#inventory-toggle').click();
    await button(page,'Legendary gear').click();
    await page.locator('[data-toggle-relic="'+weapon+'"]').click();
    expect((await read(page)).crownArt.relics).toEqual({weapon:null,shield});
    await page.locator('[data-toggle-relic="'+shield+'"]').click();
    await page.locator('#close-scroll').click();
    expect((await read(page)).crownArt.relics).toBeNull();
    await inspectPoses(page,info,id+'-class-kit');
    expect(errors).toEqual([]);
  });
}

test('rank II and III weapon grips meet Crown’s hands in every class pose',async({page},info)=>{
  test.setTimeout(70000);
  await page.goto('/pepe-feudalism/index.html');await ready(page);
  for(const [id,weapon,shield] of sets){
    for(const [rank,wins] of [[2,2],[3,5]]){
      await page.evaluate(({id,weapon,shield,wins})=>{
        const player=window.feudalismDiagnostics().campaign;
        Object.assign(player,{classId:id,level:6,wins:10,classLook:true,legends:[weapon,shield],
          relics:[weapon,shield],weaponWins:{[weapon]:wins}});
        localStorage.setItem('pepe-feudalism-campaign-v1',JSON.stringify(player));
      },{id,weapon,shield,wins});
      await page.reload();await ready(page);
      expect((await read(page)).crownArt.weaponRank).toBe(rank);
      await inspectPoses(page,info,id+'-rank-'+rank);
    }
  }
});
