const { test, expect } = require('@playwright/test');

const key='pepe-temple-relay-v1';
const classic='pepe-temple-run-v1';
test.use({hasTouch:true,reducedMotion:'reduce',viewport:{width:320,height:568}});

async function open(page, path='?challenge=relay') {
  await page.clock.install({time:new Date('2026-12-03T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-12-03T00:01:00Z'));
  await page.route('**/pepe-temple-run/character.js*',route=>route.abort());
  await page.route('https://fonts.googleapis.com/**',route=>route.abort());
  await page.goto('/pepe-temple-run/index.html'+path);
  await page.clock.runFor(240);
  await expect(page.locator('#start')).toBeEnabled();
}

test('Jade Relay uses visible touch cues for all twelve seals, pause, retry and isolated best',async({page},info)=>{
  test.setTimeout(120000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const original=JSON.stringify({best:933,note:'preserve'});
  await page.addInitScript(([id,value])=>localStorage.setItem(id,value),[classic,original]);
  await open(page);
  await expect(page.locator('#title')).toHaveText('Jade Relay');
  await expect(page.locator('#start')).toBeInViewport({ratio:1});
  await page.locator('#start').tap();
  await page.clock.runFor(1200);
  await page.locator('#pause').tap();
  const frozen=await page.evaluate(()=>templeRunDiagnostics().distance);
  await page.clock.runFor(1200);
  expect(await page.evaluate(()=>templeRunDiagnostics().distance)).toBe(frozen);
  expect(await page.evaluate(id=>localStorage.getItem(id),key)).toBeNull();
  await page.locator('#start').tap();
  const guide=page.locator('#relayTrack');
  const seen=new Set();
  for(let step=0;step<195;step++){
    await page.clock.runFor(225);
    if(await page.locator('#relayReport').isVisible())break;
    const cue=await guide.getAttribute('data-cue');
    if(!cue)continue;
    const control=page.locator('[data-action="'+cue+'"]');
    await expect(control).toBeInViewport({ratio:1});
    const label=await control.getAttribute('aria-label');
    if(!seen.has(label)&&label==='Turn left now')await page.screenshot({path:info.outputPath('turn.png')});
    seen.add(label);
    await control.tap();
  }
  expect([...seen]).toEqual(expect.arrayContaining(['Jump','Slide','Move left','Move right','Turn left now','Turn right now']));
  await expect(page.locator('#title')).toHaveText('Perfect relay!');
  await expect(page.locator('#relayReport b')).toHaveText(['4/4','4/4','4/4']);
  await expect(page.locator('#record-status')).toContainText('12/12');
  await expect(page.locator('#start')).toBeInViewport({ratio:1});
  await page.screenshot({path:info.outputPath('finish.png')});
  expect(await page.evaluate(id=>localStorage.getItem(id),classic)).toBe(original);
  expect(await page.evaluate(id=>JSON.parse(localStorage.getItem(id)),key)).toEqual({best:12});
  await page.locator('#start').tap();
  await page.clock.runFor(42000);
  await expect(page.locator('#title')).toHaveText('0/12 seals');
  await expect(page.locator('#record-status')).toContainText('12/12');
  expect(await page.evaluate(id=>JSON.parse(localStorage.getItem(id)),key)).toEqual({best:12});
  await page.setViewportSize({width:568,height:320});
  await page.clock.runFor(120);
  await expect(page.locator('#relayMode')).toBeInViewport({ratio:1});
  await page.locator('#relayMode').tap();
  await expect(page.locator('#best')).toContainText('933');
  await expect(page).toHaveURL(/pepe-temple-run\/index.html$/);
  await page.locator('#start').tap();
  await page.clock.runFor(6800);
  await expect(page.locator('#title')).toContainText('Bridge missed');
  expect(errors).toEqual([]);
});

test('manual keyboard launch and blocked relay storage leave the original record alone',async({page})=>{
  test.setTimeout(90000);
  await page.addInitScript(([relay,normal])=>{
    localStorage.setItem(normal,'{bad-record');
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(id,value){
      if(id===relay)throw new DOMException('Storage full','QuotaExceededError');
      return write.call(this,id,value);
    };
  },[key,classic]);
  await open(page,'?campaign=ember');
  await expect(page.locator('#record-actions')).toBeVisible();
  await page.locator('#relayMode').press('Enter');
  await expect(page).toHaveURL(/campaign=ember&challenge=relay/);
  await expect(page.locator('#record-actions')).toBeHidden();
  await page.locator('#start').press('Enter');
  await page.clock.runFor(3250);
  await page.keyboard.press('ArrowUp');
  await page.clock.runFor(37000);
  await expect(page.locator('#title')).toHaveText('1/12 seals');
  await expect(page.locator('#record-status')).toContainText('This visit · 1/12');
  await page.locator('#relayMode').tap();
  await expect(page.locator('#record-actions')).toBeVisible();
  await expect(page).toHaveURL(/campaign=ember$/);
  expect(await page.evaluate(id=>localStorage.getItem(id),classic)).toBe('{bad-record');
  expect(await page.evaluate(id=>localStorage.getItem(id),key)).toBeNull();
});
