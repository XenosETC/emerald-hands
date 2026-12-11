(()=>{'use strict';
const E=KekEngine,c=document.querySelector('canvas'),g=c.getContext('2d'),$=id=>document.getElementById(id);g.imageSmoothingEnabled=false;
let s=E.create(),last=0,accumulator=0,best=0,audio=null,sound=false;const held=new Set(),touch=new Map(),pending=new Set();try{const v=Number(localStorage.getItem('kontra-kek-wars-best-v1'));best=Number.isFinite(v)&&v>=0?v:0;}catch{}
function tone(freq,duration=.06,type='square',volume=.025){if(!sound)return;try{audio??=new AudioContext();audio.resume();const o=audio.createOscillator(),v=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(30,freq*.4),audio.currentTime+duration);v.gain.setValueAtTime(volume,audio.currentTime);v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(v);v.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);}catch{}}
function rect(x,y,w,h,col){g.fillStyle=col;g.fillRect(Math.round(x),Math.round(y),w,h);}function text(t,x,y,col='#dce7c0',size=12){g.fillStyle=col;g.font=`bold ${size}px monospace`;g.fillText(t,Math.round(x),Math.round(y));}
function frog(x,y,face=1,enemy=false,walk=0,aim=0){KekArt.actor(g,x,y,face,enemy,s.player.stride||walk,aim,{...s.player,time:s.time,weaponMods:s.weaponMods});}
function background(){if(s.mission===3)KekRift.background(g,s);else if(s.mission===2)KekFoundry.background(g,s);else KekArt.sky(g,s);}
function render(){g.save();if(s.shake>0&&s.mode==='playing')g.translate(Math.sin(s.time*130)*s.shake*15,Math.cos(s.time*110)*s.shake*10);background();if(s.mission===1)KekScenery(g,s);g.save();g.translate(-Math.round(s.camera),0);
for(const f of s.platforms){rect(f.x,f.y,f.w,10,s.mission===2?'#a3bdb4':'#a5a06b');rect(f.x,f.y+10,f.w,12,s.mission===2?'#3f616b':'#4b6448');for(let x=f.x+10;x<f.x+f.w;x+=35){rect(x,f.y+22,5,E.GROUND-f.y-22,'#354d39');rect(x,f.y-5,12,5,s.mission===2?'#9cb1a5':'#637d44');rect(x+5,f.y+2,18,2,s.mission===2?'#223f49':'#64784d');}}
for(let i=0;i<9;i++){let x=330+i*390;rect(x,368,32,30,'#746c45');rect(x+3,371,26,3,'#b0a06b');rect(x+13,372,4,22,'#3f5037');}
rect(3260,180,10,218,'#6a7951');g.save();g.translate(3270,180);g.transform(1,Math.sin(s.time*3)*.04,0,1,0,0);rect(0,0,85,45,'#b9804a');rect(0,2,85,3,'#d8b075');text('KEK',15,31,'#243b2c',24);g.restore();
for(const e of s.enemies)if(e.hp>0&&!['active','reward'].includes(s.surge.status)){if(s.mission===3){KekRift.enemy(g,e,s);}else if(s.mission===2){KekFoundry.enemy(g,e,s);}else if(e.type==='turret'){KekArt.turret(g,e,s);}else KekArt.actor(g,e.x+(e.hitDirection||0)*(e.stagger||0)*35,e.y-6,e.x>s.player.x?-1:1,true,s.time*7,Math.atan2(s.player.y+20-e.y-21,Math.abs(s.player.x-e.x)),{...e,time:s.time,vx:Math.abs(e.x-s.player.x)>200&&!e.stagger?27:0});if(e.cool<.35){text('!',e.x+8,e.y-10,'#ffc477',18);}}
for(const a of s.pickups)if(!a.used){const y=a.y+Math.sin(s.time*3)*4;rect(a.x-3,y-3,30,30,'#304f39');rect(a.x,y,24,24,a.type==='S'?'#d8c477':'#b3d18b');rect(a.x+2,y+2,20,2,'#edf2c0');rect(a.x+2,y+21,20,2,'#839b67');text(a.type,a.x+6,y+18,'#21352d',18);}
KekReactorArt(g,s);if(s.mission===3)KekRift.boss(g,s);else if(s.mission===2)KekFoundry.boss(g,s);else KekArt.boss(g,s);
if(s.mission===3)KekRift.hazards(g,s);else if(s.mission===2)KekFoundry.hazards(g,s);else for(const h of s.hazards||[]){const x=h.x-h.w/2;rect(x,395,h.w,3,'#f3a464');if(h.timer>0){text('▼ MORTAR',x,332,'#ffc27b',11);g.strokeStyle='#e3a56b';g.strokeRect(x,350,h.w,45);rect(x,344,h.w*Math.min(1,h.timer/1.05),3,'#ffd08c');}else{rect(x,349,h.w,49,'#f0af67');rect(x+15,315,h.w-30,83,'#ffe4a0');}}
const p=s.player;
if(p.dashTime>0){for(let i=1;i<5;i++){g.globalAlpha=.32-i*.06;frog(p.x-p.face*i*17,p.y,p.face,false,s.time*15);}g.globalAlpha=1;}
if(!p.inv||Math.floor(p.inv*12)%2===0){const aim=p.aim||0;frog(p.x,p.y,p.face,false,p.grounded&&p.vx?s.time*15:0,aim);}
KekArt.projectiles(g,s);KekArt.effects(g,s);for(const a of s.particles){g.globalAlpha=Math.min(1,a.life*3);rect(a.x,a.y,3,3,a.color);}g.globalAlpha=1;g.restore();
if(s.boss.active&&s.boss.hp>0){rect(250,24,460,24,'#12231e');rect(254,28,452*s.boss.hp/s.boss.max,16,s.boss.phase===2?'#df8058':'#ce9860');text(`${E.mission(s).boss} / PHASE ${s.boss.phase||1}`,365,20,'#edce96',12);if(s.boss.cool<.8)text(s.mission>=2?(s.boss.intent||'CHARGING'):s.boss.attack%2?'MORTAR LOCK — MOVE OR JUMP':'VOLLEY — EVADE',350,70,'#ffd18a',13);}else{text(s.mission===3?'03 / THE SHATTERED GROVE':s.mission===2?(p.x<2040?'01 / ASHEN FOUNDRY':'02 / REACTOR APPROACH'):p.x<1700?'01 / OCCUPIED SWAMP':'02 / RUINED OUTPOST',26,30,'#c1cd9c',11);text(`${Math.min(100,Math.floor(p.x/E.mission(s).bossTrigger*100))}% TO FORTRESS`,26,47,'#8fa986',10);}
// Mission route, dash charge and chain timer stay readable during combat.
rect(26,450,225,4,'#465c45');rect(26,450,225*Math.min(1,p.x/s.width),4,'#d4c584');for(const x of [E.mission(s).checkpoint,E.mission(s).bossCheckpoint])rect(26+225*x/s.width,447,4,10,s.checkpoint>=x?'#d3e9a0':'#6e8064');
text(p.dashCool>0?'DASH RECHARGING':'SHIFT / DASH READY',310,451,p.dashCool>0?'#99ab8b':'#c6e8a0',10);rect(310,459,150,3,'#435940');rect(310,459,150*(1-(p.dashCool||0)/(s.upgrades.includes('coil')?1.25:1.6)),3,'#b7db8a');
if(s.combo>0){text(`CHAIN ×${s.combo}`,570,451,'#ffe0a0',14);rect(570,459,95*(s.chain/3),3,'#e9b970');}
if(s.realmArrival>0){rect(280,92,425,48,'#172a36');text('ENTERING REALM 0'+s.mission+' / '+E.mission(s).title,300,121,'#c5e8c2',14);}if(s.boss.phaseBanner>0){text(E.mission(s).boss+' / PHASE TWO',365,91,'#f1bf8c',13);}if(s.boss.exposed&&s.boss.active){text('CORE EXPOSED / PUSH ATTACK',350,68,'#cdeeb9',11);}if(s.surge.notice>0){rect(285,154,410,35,'#173c3d');text('WEAPON UPGRADE / '+s.weaponMods.join(' + ').toUpperCase(),305,176,'#dbefb7',13);}if(s.banner>0){rect(300,100,360,47,'#142a25');text('CHECKPOINT / ARMOR + SUPPLIES',324,129,'#cdeaa1',14);}
text(`GRENADES ${'◆'.repeat(p.grenades) || '—'}`,780,455,'#e6c285',12);g.restore();
const nearSurge=KekReactor.nearby(s),inSurge=s.mission===2&&s.surge.status==='active';$('surge-controls').hidden=!(nearSurge||inSurge);$('surge-inspect').hidden=!nearSurge;$('surge-withdraw').hidden=!inSurge;if(inSurge){const index=Math.min(2,s.surge.cleared.findIndex(v=>!v)<0?2:s.surge.cleared.findIndex(v=>!v)),gate=KekReactor.gateState(s.surge.time,index);$('surge-control-label').textContent='GATE '+(index+1)+' / '+(gate.state==='startup'?'READY':gate.canCross?'CROSS':'WAIT')+' / '+gate.remaining.toFixed(1)+'s';}else $('surge-control-label').textContent='OPTIONAL ROUTE / SAFE BYPASS STAYS OPEN';$('health').textContent='ARMOR '+ '♥'.repeat(Math.max(0,p.hp))+'♡'.repeat(5-Math.max(0,p.hp));$('swap').disabled=s.weapons.length<2;$('weapon').textContent=p.weapon+(s.weaponMods.length?'+'+(s.weaponMods[0]==='rails'?'RAILS':'OC'):'')+(s.weapons.length>1?' / Q':'');$('score').textContent=String(s.score).padStart(6,'0');$('best').textContent='BEST '+String(best).padStart(6,'0');$('objective').textContent=inSurge?'REACTOR SURGE / '+s.surge.passed+' OF 3':s.boss.active?'03 / DESTROY '+E.mission(s).boss:s.mission>=2?'REALM 0'+s.mission+' / '+E.mission(s).title:p.x>1700?'02 / CLEAR THE OUTPOST':'01 / BREACH THE JUNGLE';$('dash-state').textContent=p.dashCool>0?'DASH '+p.dashCool.toFixed(1)+'s':'DASH READY';$('chain-state').textContent=s.combo?'CHAIN ×'+s.combo:'BUILD YOUR CHAIN';}
function overlay(){
  const on=s.mode!=='playing',m=E.mission(s);$('operation').textContent='OPERATION: '+m.title;$('realm-boss-tip').innerHTML=s.mission===3?'Hold jump over advancing root waves.<br>Leave spore marks. Attack when petals open.':'Jump low rails. Stay below high rails.<br>Dodge missile locks and phase-two attacks.';$('overlay').dataset.state=s.mode;$('realm-route').textContent='REALM 0'+s.mission+' / '+m.title+'  ·  SWAMP → STORMFORGE → JADE RIFT';$('overlay').hidden=!on;$('pause').textContent=s.mode==='paused'?'RESUME ▶':'PAUSE Ⅱ';
  $('mission-choices').hidden=s.mode!=='ready';const next=KekMissions.next(s.mission);$('realm-upgrades').hidden=s.mode!=='won'||!next;document.querySelectorAll('[data-reward]').forEach(b=>{b.disabled=!!s.rewardClaimed||(b.dataset.reward==='pulse'?s.weapons.includes('PULSE'):s.upgrades.includes('coil'));});$('upgrade-note').textContent=s.rewardClaimed?'UPGRADE EQUIPPED / '+s.rewardClaimed.toUpperCase():'Optional realm-clear upgrade / carries forward';
  document.querySelectorAll('[data-mission]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.mission)===s.mission)));
  $('surge-rewards').hidden=s.mode!=='surge-reward';$('surge-bypass').hidden=s.mode!=='surge-offer';$('start').hidden=s.mode==='surge-reward';if(!on)return;
  const content={
    ready:[`MISSION 0${s.mission} / ${m.location}`,s.mission===3?'BEYOND THE<br>JADE RIFT.':s.mission===2?'INTO THE<br>STORMFORGE.':'WELCOME TO<br>THE RESISTANCE.',s.mission===3?'Cross the shattered grove.<br>Silence the Rift Bloom.':s.mission===2?'Breach the rain-soaked foundry.<br>Shut down the Tempest Warden.':'Breach the jungle. Break the siege engine.<br>Bring the swamp home.','DEPLOY OPERATIVE →'],
    'surge-offer':['OPTIONAL ROUTE / REACTOR SURGE','TIME THE<br>CONDUITS.','Use the marked waiting pads. Cross on green; wait on amber.<br>Dash is available as a fallback. Damage carries back.<br>Withdraw anytime. Reward: a campaign weapon upgrade.','ENTER REACTOR SURGE →'],
    'surge-reward':['REACTOR SURGE / COMPLETE','REACTOR STABILIZED.','Choose one weapon upgrade. It survives checkpoint retries<br>and carries into Jade Rift. A fresh run resets the reward.',''],
    paused:['TAKE A BREATHER','MISSION PAUSED','Your checkpoint and mission progress stay here.','RESUME MISSION →'],
    dead:['OPERATIVE DOWN','THE RESISTANCE<br>NEEDS YOU.',s.saved?'Retry from the last transmitter. Score and enemies return to the checkpoint.':'Watch enemy warnings. Jump low beams; dash through fire.',s.saved?'RETRY CHECKPOINT →':'REDEPLOY →'],
    won:[next?'REALM CLEAR / '+m.title:'CAMPAIGN COMPLETE',next?'REALM LIBERATED.':'THE RIFT IS SEALED.',`Score ${s.score} · ${s.kills} hostiles defeated<br>`+(next?'NEXT: '+next.location+'. Carry your kit and refill supplies.':'Three realms. The resistance lives.'),next?'CONTINUE / REALM 0'+next.id+' →':'REPLAY JADE RIFT →']
  }[s.mode];
  ['tag','title','message','start'].forEach((id,i)=>$(id).innerHTML=content[i]);
  if(s.mode==='won')$('tag').textContent+=(s.player.hp>=4?' / RANK S':s.player.hp>=2?' / RANK A':' / RANK B');
}
function clear(){held.clear();touch.clear();pending.clear();}
function start(){
  if(s.mode==='surge-reward')return;
  document.activeElement?.blur();
  if(s.mode==='surge-offer')E.enterSurge(s);else if(s.mode==='paused')s.mode='playing';
  else if(s.mode==='dead')s=E.retry(s);
  else if(s.mode==='won'&&KekMissions.next(s.mission))s=E.advance(s);
  else{s=E.create(s.mission);s.mode='playing';}
  clear();accumulator=0;overlay();tone(350,.15);
}
function pause(){if(s.mode==='playing'){s.mode='paused';clear();}else if(s.mode==='paused'){clear();s.mode='playing';}overlay();}
$('start').onclick=start;$('restart').onclick=()=>{s=E.create(s.mission);start();};$('pause').onclick=pause;$('sound').onclick=()=>{sound=!sound;$('sound').textContent=sound?'SOUND ON':'SOUND OFF';$('sound').setAttribute('aria-pressed',String(sound));tone(500,.1);};
document.querySelectorAll('[data-mission]').forEach(b=>b.onclick=()=>{s=E.create(Number(b.dataset.mission));clear();overlay();});
document.querySelectorAll('[data-reward]').forEach(b=>b.onclick=()=>{E.reward(s,b.dataset.reward);overlay();});$('swap').onclick=()=>E.swap(s);
$('surge-inspect').onclick=()=>{if(E.inspectSurge(s)){clear();overlay();}};$('surge-bypass').onclick=()=>{E.leaveSurge(s);clear();overlay();};$('surge-withdraw').onclick=()=>{E.leaveSurge(s);clear();overlay();};document.querySelectorAll('[data-surge-reward]').forEach(b=>b.onclick=()=>{E.claimSurge(s,b.dataset.surgeReward);clear();overlay();});
const controls=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','Space','KeyZ','KeyJ','KeyX','KeyK','KeyC','ShiftLeft','ShiftRight'];
addEventListener('keydown', event => {
  const { code, repeat, target } = event;
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
    target?.isContentEditable || target?.closest?.('input, textarea, select')) return;
  // Let focused controls handle their native activation before any game shortcut.
  if ((code === 'Enter' || code === 'Space') && target?.closest?.('button, a')) return;
  if (controls.includes(code)) {
    if (s.mode !== 'playing') return;
    event.preventDefault();
    held.add(code);
    if (!repeat) pending.add(code);
  }
  if (repeat) return;
  if (code === 'Escape' || code === 'KeyP') pause();
  if (code === 'KeyE') {
    event.preventDefault();
    if (E.inspectSurge(s)) { clear(); overlay(); }
  }
  if (code === 'KeyQ') { event.preventDefault(); E.swap(s); }
  if (code === 'Enter' && s.mode !== 'playing') { event.preventDefault(); start(); }
});
addEventListener('keyup',event=>held.delete(event.code));
addEventListener('blur',()=>{clear();if(s.mode==='playing')pause();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&s.mode==='playing')pause();});
document.querySelectorAll('[data-key]').forEach(b=>{b.addEventListener('pointerdown',e=>{if(e.button!==0||s.mode!=='playing')return;e.preventDefault();b.setPointerCapture(e.pointerId);touch.set(e.pointerId,b.dataset.key);pending.add(b.dataset.key);});for(const name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,e=>touch.delete(e.pointerId));});
function input(){const has=(...keys)=>keys.some(k=>held.has(k)||pending.has(k)||[...touch.values()].includes(k));return {left:has('ArrowLeft','KeyA'),right:has('ArrowRight','KeyD'),up:has('ArrowUp','KeyW'),down:has('ArrowDown','KeyS'),jump:has('Space','KeyZ'),fire:has('KeyJ','KeyX'),dash:has('ShiftLeft','ShiftRight'),grenade:has('KeyK','KeyC')};}
function frame(now){const dt=Math.min(.1,(now-(last||now))/1000);last=now;if(s.mode==='playing'){accumulator+=dt;while(accumulator>=1/120&&s.mode==='playing'){const inputFrozen=s.hitstop>0;E.update(s,1/120,input());if(!inputFrozen)pending.clear();accumulator-=1/120;}for(const event of s.events){if(event==='shot')tone(s.player.shotStyle==='rails'?245:s.player.shotStyle==='overclock'?340:170,s.player.shotStyle==='rails'?.06:.035,s.player.shotStyle==='rails'?'triangle':'sawtooth',.014);if(event==='bloom-phase')tone(310,.3,'triangle',.035);if(event==='pierce')tone(660,.05,'triangle',.02);if(event==='boom')tone(65,.3,'sawtooth',.07);if(event==='pickup')tone(750,.2);if(event==='checkpoint')tone(1000,.3);if(event==='dash')tone(280,.16,'sawtooth');if(event==='warning')tone(500,.2);if(event==='hurt')tone(80,.2,'sawtooth');if(event==='hit')tone(420,.025,'triangle',.018);if(event==='kill')tone(90,.13,'sawtooth',.035);if(event==='jump')tone(200,.08,'triangle',.015);if(event==='land')tone(60,.06,'triangle',.02);if(event==='win')tone(900,.5);}s.events=[];if(s.mode==='surge-reward'){clear();overlay();}if(s.mode==='won'||s.mode==='dead'){best=Math.max(best,s.score);try{localStorage.setItem('kontra-kek-wars-best-v1',String(best));}catch{}clear();overlay();}}if(s.mode==='won'||s.mode==='dead')E.settle(s,dt);render();requestAnimationFrame(frame);}
window.kekDiagnostics=()=>({mission:s.mission,bossName:E.mission(s).boss,width:s.width,mode:s.mode,x:s.player.x,y:s.player.y,hp:s.player.hp,surge:{...s.surge},weaponMods:[...s.weaponMods],completedEvents:[...s.completedEvents],weapon:s.player.weapon,weapons:[...s.weapons],upgrades:[...s.upgrades],grenades:s.player.grenades,score:s.score,kills:s.kills,bossHp:s.boss.hp,pose:{stride:s.player.stride||0,recoil:s.player.recoil||0,land:s.player.land||0,aim:s.player.aim||0,grounded:s.player.grounded},effects:(s.effects||[]).length,effectKinds:[...new Set((s.effects||[]).map(f=>f.kind))],combat:{...s.combat},shotStyle:s.player.shotStyle||'standard',gates:s.mission===2&&s.surge.status==='active'?KekReactor.GATES.map((x,i)=>({x,...KekReactor.gateState(s.surge.time,i)})):[],hitstop:s.hitstop||0,bossActive:s.boss.active,bossPhase:s.boss.phase||1,bossOpen:s.boss.bloomOpen||0,bossExposed:!!s.boss.exposed,bossIntent:s.boss.intent||'',checkpoint:s.checkpoint,combo:s.combo||0,dashCool:s.player.dashCool||0,hazards:(s.hazards||[]).map(h=>({x:h.x,y:h.y,h:h.h,high:!!h.high,kind:h.kind,w:h.w,vx:h.vx||0,timer:h.timer})),time:s.time,bullets:s.bullets.length,enemies:s.enemies.filter(e=>e.hp>0).map(e=>({type:e.type,x:e.x,y:e.y,hp:e.hp,state:e.state||'patrol',animStride:e.animStride||0,leap:e.leap||0,land:e.land||0,recoil:e.recoil||0,lock:e.lock?{...e.lock}:null,landingX:e.landingX})),threats:s.bullets.filter(b=>b.owner==='enemy').map(b=>({x:b.x,y:b.y}))});overlay();requestAnimationFrame(frame);
})();
