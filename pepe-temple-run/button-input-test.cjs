const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),source=fs.readFileSync(__dirname+'/game.js','utf8');
function fixture(){const nodes=new Map(),keys={},calls=[],buttons=['left','jump','slide','right'].map(action=>({dataset:{action},handlers:{},addEventListener(type,fn){this.handlers[type]=fn;},closest(selector){return selector==='button,a'?this:null;}}));const element=id=>{if(!nodes.has(id))nodes.set(id,{hidden:false,style:{},handlers:{},addEventListener(type,fn){this.handlers[type]=fn;},setAttribute(){},click(){this.onclick?.();}});return nodes.get(id);};const canvas={getContext:()=>({}),getBoundingClientRect:()=>({width:0,height:0}),addEventListener(){},setPointerCapture(){}},window={templeCharacter:{loaded:true},TempleTurns:{reset(){},input(action){calls.push(action);},diagnostics(){}},addEventListener(type,fn){keys[type]=fn;}};vm.runInNewContext(source,{window,document:{querySelector:()=>canvas,querySelectorAll:()=>buttons,getElementById:element,addEventListener(){}},Image:class{},ResizeObserver:class{observe(){}},localStorage:{getItem:()=>null,setItem(){}},requestAnimationFrame(){},performance:{now:()=>0},devicePixelRatio:1});element('start').onclick();return {buttons,calls,keys,element,read:()=>window.templeRunDiagnostics()};}
const pointer=(extra={})=>({button:0,isPrimary:true,preventDefault(){},...extra});
for(const extra of [{button:2},{isPrimary:false}]){const f=fixture();f.buttons[3].handlers.pointerdown(pointer(extra));assert.equal(f.calls.length,0);assert.equal(f.read().lane,1);}
{const f=fixture(),b=f.buttons[3];b.handlers.pointerdown(pointer());b.handlers.click({detail:1});assert.deepEqual(f.calls,['right'],'Mouse click duplicates pointer action');assert.equal(f.read().lane,2);}
for(const index of [0,1,2,3]){const f=fixture(),b=f.buttons[index];b.handlers.click({detail:0});assert.deepEqual(f.calls,[b.dataset.action],'Keyboard click does not activate once');}
for(const key of [' ','Enter']){const f=fixture(),b=f.buttons[0];let prevented=false;f.keys.keydown({key,target:b,repeat:false,preventDefault(){prevented=true;}});assert.equal(prevented,false,'Global handler blocks native button key');assert.equal(f.calls.length,0);assert.equal(f.read().action,'','Space on focused left button invents jump');b.handlers.click({detail:0});assert.deepEqual(f.calls,['left']);assert.equal(f.read().lane,0);}
for(const key of [' ','Enter']){const f=fixture();let prevented=false;f.keys.keydown({key,target:f.buttons[0],repeat:true,preventDefault(){prevented=true;}});assert.equal(prevented,true,'Held button key repeats native activation');assert.equal(f.calls.length,0);}
{const f=fixture();f.keys.keydown({key:'Escape',repeat:false,preventDefault(){}});for(const b of f.buttons){b.handlers.pointerdown(pointer());b.handlers.click({detail:0});}assert.equal(f.calls.length,0);assert.equal(f.read().state,'paused');assert.equal(f.read().lane,1);}
for(const extra of [{button:2},{isPrimary:false}]){const f=fixture();f.element('pause').handlers.pointerdown(pointer(extra));assert.equal(f.read().state,'running','Non-primary Pause press changes the game');}
{const f=fixture(),button=f.element('pause');button.handlers.pointerdown(pointer());assert.equal(f.read().state,'paused','Pause must not depend on a compatibility click after a swipe');button.onclick({detail:1});assert.equal(f.read().state,'paused','Pointer click resumes the game twice');button.handlers.pointerdown(pointer());button.onclick({detail:1});assert.equal(f.read().state,'running','Resume pointer toggles more than once');button.onclick({detail:0});assert.equal(f.read().state,'paused','Keyboard/assistive Pause click does not activate');button.onclick({detail:0});assert.equal(f.read().state,'running');}
console.log('BUTTON INPUT UNIT PASS: real handlers, primary-left pointer only, mouse dedup, detail0 keyboard activation, native-key yield, paused guard, immediate Pause pointer and single-toggle keyboard/click behavior');
for(const modifier of ['ctrlKey','altKey','metaKey','isComposing'])for(const key of ['ArrowRight',' ','Escape','Enter','w','p']){
 const f=fixture(),before=JSON.stringify(f.read());let prevented=false;
 f.keys.keydown({key,[modifier]:true,repeat:false,preventDefault(){prevented=true;}});
 assert.equal(prevented,false,modifier+' browser/composition input was prevented');assert.equal(JSON.stringify(f.read()),before);assert.deepEqual(f.calls,[]);
}
for(const key of [' ','Enter'])for(const tag of ['button','a']){
 const f=fixture();let prevented=false;const target={closest(selector){return selector==='button,a'?{tagName:tag.toUpperCase()}:null;}};
 f.keys.keydown({key,target,repeat:false,preventDefault(){prevented=true;}});
 assert.equal(prevented,false,'Header/link native activation was prevented');assert.equal(f.read().action,'');assert.deepEqual(f.calls,[]);
}
{const f=fixture();f.keys.keydown({key:' ',repeat:false,preventDefault(){}});assert.equal(f.read().action,'jump');}
console.log('KEY OWNERSHIP PASS: modifier/composition input untouched, header/link native activation retained, ordinary Space still jumps');
for(const key of ['ArrowRight','ArrowDown',' ','Enter','Escape','p']){
 const f=fixture();let prevented=false;const target={closest(selector){return selector==='select,input,textarea'?{}:null;}};
 f.keys.keydown({key,target,repeat:false,preventDefault(){prevented=true;}});
 assert.equal(prevented,false,'Graphics/form keyboard was hijacked');assert.equal(f.read().lane,1);assert.equal(f.read().action,'');assert.equal(f.read().state,'running');assert.deepEqual(f.calls,[]);
}
