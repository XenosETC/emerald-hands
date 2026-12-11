const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
function game() {
 const nodes=new Map(), rewards=[];
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})}, {get:(o,k)=>o[k]||(()=>{}),set:(o,k,v)=>(o[k]=v,true)});
 function node(){const events={};return {value:'',hidden:false,textContent:'',innerHTML:'',style:{},dataset:{},classList:{add(){},remove(){},toggle(){}},setAttribute(){},focus(){this.focused=true;},addEventListener(t,f){(events[t]||=[]).push(f);},emit(t,e={}){for(const f of events[t]||[]) f({target:this,preventDefault(){},...e});},querySelector:find,querySelectorAll:()=>[],getContext:()=>ctx};}
 function find(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);}
 const canvas=find('#rumbleCanvas');canvas.width=1280;canvas.height=720;
 find('#p1Character').value='crown';find('#p2Character').value='corrupt';
 const modes=['pvp','tournament'].map(mode=>Object.assign(node(),{dataset:{mode}}));
 const document=Object.assign(node(),{body:node(),querySelector:find,querySelectorAll:s=>s==='[data-mode]'?modes:[],createElement:node});
 const window=Object.assign(node(),{location:{search:''},EmeraldArcade:{load:()=>({badges:[]}),beginSession(){},recordAndNotify:(...args)=>{rewards.push(args);return {};}}});
 const context=vm.createContext({window,document,location:window.location,performance:{now:()=>0},URLSearchParams,Image:class{complete=false;naturalWidth=0;addEventListener(){}},requestAnimationFrame(){},setInterval(){},clearInterval(){},setTimeout(){},Math,console});
 const source=fs.readFileSync(path.join(__dirname,'..','pepe-relic-rumble.js'),'utf8');
 // The gateway exists only in this in-memory test copy of the actual controller.
 vm.runInContext(source.replace(/\}\)\(\);\s*$/,'window.__testRun=code=>eval(code);})();'),context);
 const run=code=>vm.runInContext('window.__testRun('+JSON.stringify(code)+')',context);
 return {run,window,document,nodes,modes,rewards};
}
test('equal-health timeout and double knockout draw without wins or rewards',()=>{
 for(const health of [100,0]) {const g=game();g.run('showRosterStep("pvp");launchSelectedFight();roundTime=0;fighters.forEach(f=>f.health='+health+');update(0)');assert.equal(g.run('gameState'),'round-over');assert.equal(g.run('fighters[0].wins+fighters[1].wins'),0);assert.equal(g.rewards.length,0);assert.match(g.nodes.get('#stateLabel').textContent,/Draw/);g.run('update(2.3)');assert.equal(g.run('gameState'),'playing');assert.equal(g.run('roundTime'),60);}
});
test('completed match records once and focuses replay; replay resets scores',()=>{
 const g=game();g.run('showRosterStep("pvp");launchSelectedFight()');
 for(let i=0;i<3;i++) g.run('endRound(fighters[0]);update(2.3)');
 assert.equal(g.run('gameState'),'match-over');assert.equal(g.rewards.length,1);g.run('endRound(fighters[0])');assert.equal(g.rewards.length,1);
 assert.equal(g.nodes.get('#launchButton').focused,true);g.nodes.get('#launchButton').emit('click');assert.equal(g.run('fighters[0].wins'),0);assert.equal(g.run('gameState'),'playing');
});
test('paused input, blur and setup clear held keys and buffered presses',()=>{
 const g=game();g.run('showRosterStep("pvp");launchSelectedFight()');g.window.emit('keydown',{code:'KeyF'});assert.equal(g.run('keys.size'),1);
 g.window.emit('emeraldarcade:pause');assert.equal(g.run('keys.size+pressed.size'),0);
 g.window.EmeraldArcade.isPaused=()=>true;g.window.emit('keydown',{code:'KeyF'});assert.equal(g.run('keys.size'),0);
 g.window.EmeraldArcade.isPaused=()=>false;g.window.emit('keydown',{code:'KeyD'});g.run('openSetup()');assert.equal(g.run('keys.size+pressed.size'),0);
 g.window.emit('keydown',{code:'KeyF'});assert.equal(g.run('keys.size'),0);
});
test('launch cannot replace an active match or select locked Berserk',()=>{
 const g=game();g.run('showRosterStep("pvp");p1Character.value="berserk";launchSelectedFight()');assert.equal(g.run('gameState'),'idle');
 g.run('p1Character.value="crown";launchSelectedFight();fighters[0].health=50;launchSelectedFight()');assert.equal(g.run('fighters[0].health'),50);
});
test('tournament wins advance through three bouts and completion awards one champion record',()=>{
 const g=game();g.run('showRosterStep("tournament");launchSelectedFight()');
 for(let bout=0;bout<3;bout++) {
  g.run('endRound(fighters[0]);update(2.3);endRound(fighters[0])');
  if(bout<2){g.run('update(2.9)');if(bout===1){assert.equal(g.run('gameState'),'domain-ceremony');g.nodes.get('#domainCeremonyButton').emit('click');g.run('update(3.3)');}}
 }
 assert.equal(g.run('gameState'),'match-over');assert.equal(g.rewards.length,1);assert.equal(g.rewards[0][1].tournamentWon,true);assert.equal(g.nodes.get('#domainCeremonyButton').focused,true);
});
test('unavailable domain audio does not block launch or ceremony',()=>{
 const g=game();g.window.AudioContext=class{constructor(){throw Error('blocked audio');}};g.run('showRosterStep("tournament");launchSelectedFight();activateKekDomainFinal()');assert.equal(g.run('gameState'),'domain-ceremony');
});
test('CPU tournament victory records a loss without a champion unlock',()=>{
 const g=game();g.run('showRosterStep("tournament");launchSelectedFight();endRound(fighters[1]);update(2.3);endRound(fighters[1])');
 assert.equal(g.run('gameState'),'match-over');assert.equal(g.rewards.length,1);assert.equal(g.rewards[0][1].tournamentWon,false);assert.equal(g.rewards[0][1].wins,0);
});

test('tournament touch and keyboard share controls without releasing each other',()=>{
 const g=game();g.run('showRosterStep("tournament");launchSelectedFight();pressTouchCode("KeyD")');
 g.window.emit('keydown',{code:'KeyD'});g.run('releaseTouchCode("KeyD")');
 assert.equal(g.run('keys.has("KeyD")'),true);
 g.run('pressTouchCode("KeyD")');g.window.emit('keyup',{code:'KeyD'});
 assert.equal(g.run('keys.has("KeyD")'),true);
 g.run('resetInput()');assert.equal(g.run('keys.size+keyboardKeys.size+touchKeys.size+pressed.size'),0);
 g.window.EmeraldArcade.isPaused=()=>true;g.run('pressTouchCode("KeyF")');assert.equal(g.run('keys.size'),0);
 g.window.EmeraldArcade.isPaused=()=>false;g.run('openSetup();showRosterStep("pvp");launchSelectedFight();pressTouchCode("KeyF")');
 assert.equal(g.run('keys.size'),0,'touch controls belong to the solo tournament');
});

test('touch actions use the real jump, kick, block and charge mechanics',()=>{
 const g=game();g.run('showRosterStep("tournament");launchSelectedFight();pressTouchCode("KeyW");update(.016)');
 assert.equal(g.run('fighters[0].grounded'),false);
 g.run('resetRound();pressTouchCode("KeyG");update(.016)');assert.equal(g.run('fighters[0].action'),'kick');
 g.run('resetRound();fighters[0].energy=0;pressTouchCode("KeyH");update(.016)');assert.equal(g.run('fighters[0].block'),true);
 g.run('resetRound();fighters[0].energy=0;pressTouchCode("KeyS");update(.1)');assert.ok(g.run('fighters[0].energy')>0);
});

test('render rates keep the same real-time travel, jump and round clock',()=>{
 function sample(hz,jump=false){
  const g=game();
  g.run('showRosterStep("pvp");launchSelectedFight();fighters[0].x=200;fighters[1].x=1100;lastTime=0;lastRenderTime=0');
  g.window.emit('keydown',{code:jump?'KeyW':'KeyD'});
  g.run(`for(let frame=1;frame<=${hz*.3};frame++)loop(frame*1000/${hz})`);
  return JSON.parse(g.run('JSON.stringify({x:fighters[0].x,y:fighters[0].y,vy:fighters[0].vy,time:roundTime})'));
 }
 for(const jump of [false,true]){
  const baseline=sample(60,jump);
  assert.ok(Math.abs(baseline.time-59.7)<.001,'0.3 seconds means eighteen original combat ticks');
  for(const hz of [30,20,120]){
   const actual=sample(hz,jump);
   for(const property of ['x','y','vy','time'])assert.ok(Math.abs(actual[property]-baseline[property])<.001,`${jump?'jump':'movement'} ${property} differs at ${hz}Hz: ${actual[property]} vs ${baseline[property]}`);
  }
 }
});

test('an attack input survives a sub-tick frame and a long render gap has bounded catch-up',()=>{
 const g=game();g.run('showRosterStep("pvp");launchSelectedFight();lastTime=0;lastRenderTime=0');
 g.window.emit('keydown',{code:'KeyG'});
 g.run('loop(8)');assert.equal(g.run('fighters[0].action'),null);
 g.run('loop(17)');assert.equal(g.run('fighters[0].action'),'kick');
 const time=g.run('roundTime');g.run('loop(5017)');
 assert.ok(time-g.run('roundTime')<=.051,'returning from a long stall cannot simulate seconds of unseen fighting');
 g.run('combatAccumulator=.016;startFight()');
 assert.equal(g.run('combatAccumulator'),0,'a fresh fight never inherits a partial tick');
});

test('punch damage, knockback and recovery agree at low and high render rates',()=>{
 const samples=[];
 for(const hz of [60,30,20,120]){
  const g=game();g.run('showRosterStep("pvp");launchSelectedFight();fighters[0].x=500;fighters[1].x=630;lastTime=0;lastRenderTime=0');
  g.window.emit('keydown',{code:'KeyF'});
  g.run(`for(let frame=1;frame<=${hz*.4};frame++)loop(frame*1000/${hz})`);
  samples.push(g.run('JSON.stringify({health:fighters[1].health,x:fighters[1].x,y:fighters[1].y,action:fighters[0].action,time:roundTime})'));
 }
 assert.equal(JSON.parse(samples[0]).health,90,'the real punch lands once for existing damage');
 assert.equal(JSON.parse(samples[0]).action,null,'the punch completes recovery');
 for(const sample of samples)assert.equal(sample,samples[0]);
});

test('paused combat never advances simulation or accumulates a hidden burst',()=>{
 const g=game();g.run('showRosterStep("pvp");launchSelectedFight();lastTime=0;lastRenderTime=0');
 g.window.emit('keydown',{code:'KeyD'});g.run('loop(16)');
 g.window.EmeraldArcade.isPaused=()=>true;g.window.emit('emeraldarcade:pause');
 const before=g.run('JSON.stringify({x:fighters[0].x,y:fighters[0].y,time:roundTime})');
 g.run('loop(5000)');assert.equal(g.run('JSON.stringify({x:fighters[0].x,y:fighters[0].y,time:roundTime})'),before);
 g.window.EmeraldArcade.isPaused=()=>false;g.run('loop(5017)');
 assert.equal(g.run('fighters[0].x'),JSON.parse(before).x);
 assert.ok(JSON.parse(before).time-g.run('roundTime')<.02);
});

test('round and domain transitions keep the same elapsed duration at 20, 30 and 60Hz',()=>{
 const rounds=[],intros=[];
 for(const hz of [60,30,20]){
  const g=game();g.run('showRosterStep("pvp");launchSelectedFight();endRound(fighters[0]);lastTime=0;lastRenderTime=0');
  g.run(`for(let frame=1;frame<=${hz*2.3};frame++)loop(frame*1000/${hz})`);
  rounds.push(g.run('JSON.stringify({round,time:roundTime,state:gameState,wins:fighters[0].wins})'));
  g.run('activateKekDomainFinal()');g.nodes.get('#domainCeremonyButton').emit('click');
  g.run('lastTime=0;lastRenderTime=0;combatAccumulator=0');
  g.run(`for(let frame=1;frame<=${hz*3.5};frame++)loop(frame*1000/${hz})`);
  intros.push(g.run('JSON.stringify({state:gameState,time:roundTime,intro:kekDomainIntroTime})'));
 }
 for(const result of rounds)assert.equal(result,rounds[0]);
 assert.equal(JSON.parse(rounds[0]).round,2);
 for(const result of intros)assert.equal(result,intros[0]);
 assert.equal(JSON.parse(intros[0]).state,'playing');
});
