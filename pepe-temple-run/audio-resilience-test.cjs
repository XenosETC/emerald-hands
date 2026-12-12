const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
function fixture(AudioContext){
 const nodes=new Map(),listeners={};let callback,now=0;
 const canvas={getContext:()=>({}),getBoundingClientRect:()=>({width:0,height:0}),addEventListener(){},focus(){}};
 const element=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,style:{},addEventListener(){},setAttribute(){},focus(){}});return nodes.get(id);};
 const window={AudioContext,templeCharacter:{loaded:true},addEventListener:(name,fn)=>listeners[name]=fn};
 const context={window,document:{querySelector:()=>canvas,getElementById:element,querySelectorAll:()=>[],addEventListener(){}},Image:class{},ResizeObserver:class{observe(){}},localStorage:{getItem:()=>null,setItem(){}},performance:{now:()=>now},requestAnimationFrame:fn=>callback=fn,devicePixelRatio:1};
 vm.runInNewContext(fs.readFileSync(__dirname+'/turns.js','utf8'),context);
 vm.runInNewContext(fs.readFileSync(__dirname+'/game.js','utf8'),context);
 return {element,read:()=>window.templeRunDiagnostics(),advance(seconds){for(let i=0;i<seconds*60;i++){now+=1000/60;callback(now);}}};
}

{const f=fixture(class{constructor(){throw Error('audio unavailable');}});
 assert.doesNotThrow(()=>f.element('sound').onclick(),'optional audio must not interrupt a button or gameplay');
 assert.doesNotThrow(()=>f.element('start').onclick());
 f.advance(1);assert.equal(f.read().state,'running');assert.ok(f.read().distance>20);
 assert.equal(f.element('sound').textContent,'Sound off');}

{let voices=0;
 const parameter={setValueAtTime(){},exponentialRampToValueAtTime(){}};
 const f=fixture(class{currentTime=0;destination={};resume(){return Promise.resolve();}createGain(){return {gain:parameter,connect(){}};}createOscillator(){return {frequency:parameter,connect(){},stop(){},start(){if(++voices>=3)throw Error('output device lost');}};}});
 f.element('sound').onclick();f.element('start').onclick();
 assert.doesNotThrow(()=>f.advance(7),'a pickup tone failure must not terminate the animation callback');
 assert.equal(f.read().state,'dead','normal missed-bridge collision still resolves');
 assert.ok(f.read().jade>0,'pickup processing continues after sound fails');
 assert.equal(f.element('sound').textContent,'Sound off');
 f.element('start').onclick();f.advance(1);assert.equal(f.read().state,'running');}

{const parameter={setValueAtTime(){},exponentialRampToValueAtTime(){}};
 const f=fixture(class{currentTime=0;destination={};resume(){return Promise.reject(Error('audio policy denied'));}createGain(){return {gain:parameter,connect(){}};}createOscillator(){return {frequency:parameter,connect(){},start(){},stop(){}};}});
 f.element('sound').onclick();f.element('start').onclick();f.advance(1);
 assert.equal(f.read().state,'running');assert.ok(f.read().distance>20);
 // An unhandled resume rejection would fail this script under Node's default policy.
}
console.log('AUDIO RESILIENCE PASS: blocked constructor, rejected resume, device loss on pickup, native collision and replay continue silently');
