import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {createBattle,castClassSkill,stepBattle} from '../combat.js';
import {absorbBastion,stepClassSkills} from '../class-combat.js';
import {configureCommander,stepCommander} from '../commanders.js';
import {initUltimate,ultimateHint,castUltimate,addUltimateCharge,stepUltimate} from '../ultimates.js';

function arena(classId='warden',level=5){
  const state={...newCampaign(),level,classId,branch:1,army:[]};
  const b=createBattle(state,'hunt');
  initUltimate(b,state);
  b.units=[b.hero];
  return b;
}
function soldier(b,dx,extra={}){
  const u={id:b.units.length,x:b.hero.x+dx,y:b.hero.y,team:1,hp:200,max:200,...extra};
  b.units.push(u);
  return u;
}
function damage(b,source,unit,amount){
  assert.equal(source,b.hero);
  unit.hp=Math.max(0,unit.hp-amount);
}
function ready(b){
  b.ultimate.charge=100;
  assert.equal(ultimateHint(b),'');
  assert.equal(castUltimate(b,damage),true);
}
const phases=b=>b.effects.filter(e=>e.ultimateFx).map(e=>e.phase);

test('only a trained class at level five can charge an ultimate, and the meter is per battle',()=>{
  for(const b of [arena('vanguard',4),arena(null),arena('unknown'),arena('constructor')]){
    assert.equal(b.ultimate,null);
    assert.equal(addUltimateCharge(b,'skill'),false);
    assert.equal(castUltimate(b,damage),false);
  }
  const b=arena();
  assert.equal(b.ultimate.charge,0);
  assert.equal(addUltimateCharge(b,'constructor'),false);
  for(const event of ['strike','support','skill','dodge'])addUltimateCharge(b,event);
  assert.equal(b.ultimate.charge,80);
  assert.equal(castUltimate(b,damage),false);
  assert.deepEqual(b.effects,[]);
  addUltimateCharge(b,'interrupt');
  assert.equal(b.ultimate.charge,100);
  assert.equal(addUltimateCharge(b,'strike'),false);
  b.dash={};
  assert.equal(castUltimate(b,damage),false);
  b.dash=null;
  b.hero.mp=0;
  b.targetId=7;
  assert.equal(castUltimate(b,damage),true);
  assert.equal(b.ultimate.spent,true);
  assert.equal(b.ultimate.charge,0);
  assert.equal(b.hero.mp,0);
  assert.equal(b.targetId,7);
  assert.equal(b.order,'attack');
  assert.equal(addUltimateCharge(b,'interrupt'),false);
  assert.equal(castUltimate(b,damage),false);
  assert.equal(arena().ultimate.charge,0);
});

test('Anvilfall shields immediately, then staggers two concentric waves at the cast site',()=>{
  const b=arena('vanguard');
  const inner=soldier(b,245),outer=soldier(b,300),far=soldier(b,301);
  const pillar=soldier(b,60,{structure:true}),leader=soldier(b,170,{captain:'Pyre'});
  ready(b);
  assert.equal(absorbBastion(b.hero,40),0);
  assert.equal(b.hero.bastion.hp,50);
  b.hero.x+=420;
  stepUltimate(b,.39,damage);
  assert.equal(inner.hp,200);
  stepUltimate(b,.01,damage);
  assert.deepEqual([inner.hp,leader.hp,pillar.hp,outer.hp],[122,122,122,200]);
  assert.equal(leader.stagger,inner.stagger/2);
  assert.equal(pillar.stagger,undefined);
  stepUltimate(b,.70,damage);
  assert.deepEqual([inner.hp,outer.hp,far.hp],[66,144,200]);
  assert.ok(outer.stagger>0);
  assert.deepEqual(phases(b),['windup','impact','aftershock']);
  assert.ok(b.effects.every(e=>e.x===300&&e.toX===e.x&&e.y===e.toY));
  assert.equal(b.ultimate.active,null);
  stepClassSkills(b,6,damage);
  assert.equal(b.hero.bastion,null);
});

test('Anvilfall interrupts a live commander warning through the normal stagger rule',()=>{
  const b=arena('vanguard');
  const captain=soldier(b,140);
  configureCommander(b,'outpost');
  b.time=1.5;
  stepCommander(b,damage);
  assert.ok(b.commander.cast);
  ready(b);
  b.time+=.4;
  stepUltimate(b,.4,damage);
  assert.ok(captain.hp>0);
  stepCommander(b,damage);
  assert.equal(b.commander.cast,null);
  assert.equal(b.commander.record.interrupts,1);
});

test('Tempest Chain refuses an empty cast, starts at the selected foe and bursts from its final strike',()=>{
  const b=arena('tideblade');
  const far=soldier(b,401);
  b.ultimate.charge=100;
  assert.match(ultimateHint(b),/400/);
  assert.equal(castUltimate(b,damage),false);
  assert.equal(b.ultimate.spent,false);
  assert.equal(b.ultimate.charge,100);
  const near=soldier(b,30),selected=soldier(b,300,{hp:5});
  b.targetId=selected.id;
  ready(b);
  assert.equal(selected.hp,0);
  assert.equal(far.hp,200);
  stepUltimate(b,.15,damage);
  assert.equal(far.hp,128);
  assert.equal(b.effects.at(-1).x,selected.x);
  assert.equal(b.effects.at(-1).toX,far.x);
  far.x+=160;
  const newcomer=soldier(b,401);
  stepUltimate(b,.3,damage);
  assert.equal(far.hp,128);
  assert.equal(newcomer.hp,73);
  assert.equal(near.hp,200);
  assert.deepEqual(phases(b),['arc','arc','arc','burst']);
});

test('Tempest Chain caps direct hits at six and each bolt lands only once across frame rates',()=>{
  for(const frames of [[1],Array(60).fill(1/60)]){
    const b=arena('tideblade');
    const enemies=Array.from({length:7},(_,i)=>soldier(b,20+i*100));
    ready(b);
    for(const dt of frames)stepUltimate(b,dt,damage);
    assert.deepEqual(enemies.map(e=>e.hp),[128,128,128,128,73,73,145]);
    assert.equal(phases(b).filter(p=>p==='arc').length,6);
    assert.equal(b.ultimate.active,null);
  }
});

test('Worldroot samples its planted radius each pulse, caps healing and never revives soldiers',()=>{
  const b=arena();
  b.hero.hp-=60;
  const injured=soldier(b,285,{team:0,hp:190}),dead=soldier(b,50,{team:0,hp:0});
  const entering=soldier(b,286),leaving=soldier(b,10);
  ready(b);
  stepUltimate(b,.35,damage);
  assert.equal(b.hero.max-b.hero.hp,36);
  assert.equal(injured.hp,200);
  assert.equal(dead.hp,0);
  assert.equal(entering.hp,200);
  assert.equal(leaving.hp,168);
  b.hero.x=700;
  entering.x=300;
  leaving.x=700;
  stepUltimate(b,4,damage);
  assert.equal(entering.hp,136);
  assert.equal(leaving.hp,168);
  assert.equal(b.hero.max-b.hero.hp,36);
  assert.equal(dead.hp,0);
  assert.deepEqual(phases(b),['tree','pulse','pulse','pulse']);
  assert.equal(b.ultimate.active,null);
});

test('no pending ultimate damage or meter gain can occur after defeat',()=>{
  const b=arena();
  const foe=soldier(b,30);
  ready(b);
  b.hero.hp=0;
  stepUltimate(b,5,damage);
  assert.equal(foe.hp,200);
  assert.equal(b.hero.hp,0);
  const ended=arena('tideblade');
  ended.result='victory';
  assert.equal(addUltimateCharge(ended,'strike'),false);
  ended.ultimate.charge=100;
  assert.equal(castUltimate(ended,damage),false);
});

test('a ward interrupt and a basic strike build charge on the real combat clock',()=>{
  const b=createBattle({...newCampaign(),level:6,classId:'vanguard',branch:1,ascension:2,army:[]},'hunt');
  configureCommander(b,'highpass');
  const caster=b.units.find(u=>u.commanderId);
  b.units=[b.hero,caster];
  caster.x=b.hero.x+30;caster.y=b.hero.y;caster.cd=100;
  b.commander.next=0;
  stepBattle(b,1/60);
  assert.ok(b.commander.cast);
  assert.equal(castClassSkill(b,'z'),true);
  stepBattle(b,1/60);
  assert.equal(b.commander.record.interrupts,1);
  assert.equal(b.commander.wardUntil,b.time);
  assert.equal(b.ultimate.charge,55);
  stepBattle(b,1/60,{' ':true});
  assert.equal(b.ultimate.charge,70);
  assert.equal(castClassSkill(b,'z'),false);
  assert.equal(b.ultimate.charge,70);
  b.ultimate.charge=100;
  assert.ok(castClassSkill(b,'g'));
  assert.ok(castClassSkill(b,'v'));
  assert.deepEqual(b.hero.bastion,{hp:90,life:6});
});
