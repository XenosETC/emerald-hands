const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function game(blocked=false,raw=null){
 const saves=new Map([['emerald-arcade-v1','unrelated-arcade'],['emerald-arcade-pets-v1','unrelated-pet']]),nodes=new Map(),keyHandlers={};
 if(raw!==null)saves.set("satoshi-system-save-v1",raw);
 const node=()=>({dataset:{},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},setAttribute(){},addEventListener(){},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),appendChild(){},remove(){}});
 const window={setTimeout(){},addEventListener(){},AudioContext:class{constructor(){throw Error('no audio');}},EmeraldArcade:{isPaused:()=>false,isMuted:()=>false,beginSession(){throw Error('session unavailable');}}};
 const document={body:node(),activeElement:null,querySelector(selector){if(!nodes.has(selector))nodes.set(selector,node());return nodes.get(selector);},querySelectorAll:()=>[],createElement:node,addEventListener(type,handler){keyHandlers[type]=handler;}};
 const context=vm.createContext({window,document,localStorage:{getItem:key=>saves.get(key)??null,setItem:(key,value)=>{if(blocked)throw Error('quota');saves.set(key,value);},removeItem:key=>saves.delete(key)},confirm:()=>true});
 vm.runInContext(fs.readFileSync(path.join(__dirname,'../satoshi-system.js'),'utf8'),context);
 return {saves,nodes,window,keyHandlers,unblock(){blocked=false;},read:expression=>vm.runInContext(expression,context)};
}

test('a stale Satoshi tab cannot overwrite newer turns or purchases',()=>{
 const stale=game(),other=game();
 other.read('for(let i=0;i<8;i++)advanceTick();buy("relay")');
 const latest=other.saves.get('satoshi-system-save-v1');
 stale.saves.set('satoshi-system-save-v1',latest);
 stale.read('advanceTick();buy("routing");saveState()');
 assert.equal(stale.saves.get('satoshi-system-save-v1'),latest);
 assert.equal(stale.read('state.ticks'),0);
 assert.match(stale.nodes.get('#saveStatus').textContent,/Another tab/);
 assert.equal(game(false,latest).read('state.worlds.relay'),1);
});

test('Satoshi preserves pending local turns when another tab saves or resets',()=>{
 const h=game(true);h.read('advanceTick();advanceTick()');
 const other=game();other.read('advanceTick();advanceTick();advanceTick()');
 const latest=other.saves.get('satoshi-system-save-v1');h.saves.set('satoshi-system-save-v1',latest);
 h.unblock();assert.equal(h.read('saveState()'),false);
 assert.equal(h.read('state.ticks'),2);assert.equal(h.saves.get('satoshi-system-save-v1'),latest);
 const reset=game();reset.read('advanceTick()');reset.saves.delete('satoshi-system-save-v1');
 assert.equal(reset.read('saveState()'),false);assert.equal(reset.saves.has('satoshi-system-save-v1'),false);
});
test('Satoshi blocked writes and unavailable audio leave a balanced playable tab and warning',()=>{
 const h=game(true);
 assert.match(h.nodes.get('#saveStatus').textContent,/held only in this tab/);
 assert.doesNotThrow(()=>h.read('for(let i=0;i<8;i++)advanceTick();buy("relay")'));
 assert.equal(h.read('state.worlds.relay'),1);assert.equal(h.read('state.treasury'),0);
 assert.equal(h.read('window.__satoshiSystemDebug.invariantHolds()'),true);
 assert.equal(h.saves.get('emerald-arcade-v1'),'unrelated-arcade');
 assert.equal(h.saves.get('emerald-arcade-pets-v1'),'unrelated-pet');
});
test('Satoshi storage recovery saves current tab progress and clears the warning',()=>{
 const h=game(true);h.read('advanceTick();advanceTick()');
 h.unblock();h.read('saveState()');
 assert.equal(h.nodes.get('#saveStatus').textContent,'Saved on this device.');
 assert.equal(JSON.parse(h.saves.get('satoshi-system-save-v1')).ticks,2);
});


test('Satoshi fallback simulation preserves unreadable original saves through actions and save attempts',()=>{
 for(const raw of ['{broken','null','[]','"not-a-save"']) {
  const h=game(false,raw);
  assert.match(h.nodes.get('#saveStatus').textContent,/Original save cannot be read/);
  h.read('for(let i=0;i<8;i++)advanceTick();buy("relay");saveState()');
  assert.equal(h.read('state.worlds.relay'),1);
  assert.equal(h.read('window.__satoshiSystemDebug.invariantHolds()'),true);
  assert.equal(h.saves.get('satoshi-system-save-v1'),raw);
 }
});
test('Satoshi requires a fresh load after restoration so temporary progress cannot overwrite recovery',()=>{
 const h=game(false,'{broken');h.read('advanceTick()');
 const valid=game().saves.get('satoshi-system-save-v1');
 h.saves.set('satoshi-system-save-v1',valid);h.read('advanceTick();saveState()');
 assert.equal(h.saves.get('satoshi-system-save-v1'),valid);
 const fresh=game(false,valid);assert.equal(fresh.read('recoveryRequired'),false);
 fresh.read('advanceTick()');assert.equal(JSON.parse(fresh.saves.get('satoshi-system-save-v1')).ticks,1);
});


test('Satoshi guided goal starts with the first world and completes through earned clicks and purchases',()=>{
 const h=game();assert.match(h.read('goalAdvice()'),/Relay Moon/);
 const result=h.read(`(()=>{const plan=['routing','routing','routing','relay','merchant','resilience','expansion','forge'];let index=0;for(let ticks=0;ticks<500&&!state.goalComplete;ticks++){advanceTick();while(index<plan.length && unlockState(plan[index]).unlocked && state.treasury>=costFor(plan[index]))buy(plan[index++]);if(!window.__satoshiSystemDebug.invariantHolds())throw Error('ledger');}return {ticks:state.ticks,complete:state.goalComplete,steps:goalSteps().filter(step=>step.done).length,coverage:reserveCoverage()}})()`);
 assert.equal(result.complete,true);assert.ok(result.ticks<=150);assert.equal(result.steps,5);assert.ok(result.coverage>=3);
 assert.equal(h.nodes.get('#goalProgress').value,5);
 assert.equal(h.nodes.get('#goalTitle').textContent,'Genesis Orbit complete');
 assert.equal(h.saves.get('emerald-arcade-v1'),'unrelated-arcade');
});


test('Satoshi completion record retry refreshes once without another played-game count',()=>{
 const h=game();const calls=[];
 h.window.EmeraldArcade.recordAndNotify=()=>{throw Error('blocked');};
 h.read("const goalPlan=['routing','routing','routing','relay','merchant','resilience','expansion','forge'];let goalIndex=0;for(let i=0;i<500&&!state.goalComplete;i++){advanceTick();while(goalIndex<goalPlan.length&&unlockState(goalPlan[goalIndex]).unlocked&&state.treasury>=costFor(goalPlan[goalIndex]))buy(goalPlan[goalIndex++]);}");
 assert.equal(h.read('state.goalComplete'),true);assert.equal(h.read('state.arcadeRecorded'),false);
 assert.equal(h.nodes.get('#retryArcadeRecord').hidden,false);
 h.window.EmeraldArcade.recordAndNotify=(game,payload)=>calls.push({game,payload});
 assert.equal(h.read('recordCompletion(false)'),true);h.read('saveState();render()');
 assert.equal(h.nodes.get('#retryArcadeRecord').hidden,true);
 assert.equal(h.read('recordCompletion(false)'),false);assert.equal(calls.length,1);
 assert.equal(calls[0].game,'satoshiSystem');assert.equal(calls[0].payload.played,false);
 assert.equal(JSON.parse(h.saves.get('satoshi-system-save-v1')).arcadeRecorded,true);
});


test('Satoshi previous checkpoint survives unchanged saves and repairs corruption while retaining replaced data',()=>{
 const h=game();h.read('advanceTick();advanceTick()');
 const backup=h.saves.get('satoshi-system-save-v1-previous');
 assert.equal(JSON.parse(backup).ticks,1);
 h.read('saveState()');assert.equal(h.saves.get('satoshi-system-save-v1-previous'),backup);
 h.saves.set('satoshi-system-save-v1','{damaged');h.read('saveState()');
 assert.equal(h.read('restorePreviousSave().ok'),true);
 assert.equal(h.saves.get('satoshi-system-save-v1-before-restore'),'{damaged');
 assert.equal(h.read('restorePreviousSave().ok'),false);
 assert.equal(h.saves.get('satoshi-system-save-v1-before-restore'),'{damaged');
 assert.equal(h.saves.get('satoshi-system-save-v1'),backup);
 h.read('saveState()');assert.equal(h.saves.get('satoshi-system-save-v1'),backup);
 const fresh=game(false,backup);assert.equal(fresh.read('state.ticks'),1);
 assert.equal(h.saves.get('emerald-arcade-v1'),'unrelated-arcade');
});
test('Satoshi restore rejects invalid ledgers and blocked preservation writes',()=>{
 const h=game();assert.equal(h.read('restorePreviousSave().ok'),false);
 h.read('advanceTick();advanceTick()');const before=h.saves.get('satoshi-system-save-v1');
 h.read('localStorage.setItem=()=>{throw Error("quota")};');
 assert.equal(h.read('restorePreviousSave().ok'),false);
 assert.equal(h.saves.get('satoshi-system-save-v1'),before);
 const bad=JSON.parse(h.saves.get('satoshi-system-save-v1-previous'));bad.treasury+=1;
 h.saves.set('satoshi-system-save-v1-previous',JSON.stringify(bad));
 assert.equal(h.read('readBackup()'),null);
});


test('Satoshi Space on disclosure controls does not route a game tick',()=>{
 const h=game();
 h.keyHandlers.keydown({code:'Space',repeat:false,target:{closest(){return {};}}});
 assert.equal(h.read('state.ticks'),0);
 h.keyHandlers.keydown({code:'Space',repeat:false,preventDefault(){}});
 assert.equal(h.read('state.ticks'),1);
});
