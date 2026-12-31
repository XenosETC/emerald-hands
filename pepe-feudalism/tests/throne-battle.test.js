import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {createBattle,stepBattle,ability} from '../combat.js';
import {configureSiege} from '../siege.js';
import {inDanger} from '../commanders.js';
import {THRONE_STAGES,throneBattle,stepThrone,throneDamage,throneHint} from '../throne-battle.js';

const dt=1/60;
const force=['guard','holyKnight','guard','shadowKnight','holyMage','archer'];
const campaign=()=>hydrateAdventure({...newCampaign(),level:8,wins:14,upgrade:3,
  armors:['basalt'],armor:'basalt',shields:['holy'],shield:'holy',attributes:{STR:5,VIT:5,DEX:4},
  owned:['home','outpost','thornhold','rimewall','keep'],
  army:[...force,...force],armyXp:Array(12).fill(2),armyOrigins:Array(12).fill('home')});
const captain=b=>b.units.find(u=>u.id===b.throne.caster);
const foes=b=>b.units.filter(u=>u.team===1&&u.hp>0);

test('Throne encounters use fresh units and never write to the campaign during battle',()=>{
  const s=campaign(),before=structuredClone(s);
  for(const invalid of [null,undefined,'0',1.1,-1,3])assert.equal(throneBattle(s,invalid),null);
  for(const [stage,title] of THRONE_STAGES.entries()){
    const b=throneBattle(s,stage),pristine=throneBattle(s,stage);
    assert.equal(b.throne.title,title);
    assert.equal(b.order,'attack');
    assert.equal(b.site,'hunt');
    assert.ok(throneHint(b));
    for(let i=0;i<150;i++)stepBattle(b,dt);
    assert.equal(b.hero.x,300);
    assert.equal(b.hero.y,420);
    assert.ok(b.units.some(u=>u.team===0&&!u.hero&&u.moving));
    assert.deepEqual(throneBattle(s,stage),pristine);
    assert.deepEqual(s,before);
  }
});

test('a quick wipe at the ford calls the flankers before victory can fire',()=>{
  const b=throneBattle(campaign(),0);
  for(const u of foes(b))u.hp=0;
  stepBattle(b,dt);
  assert.equal(b.result,null);
  assert.equal(b.throne.summoned,2);
  assert.equal(foes(b).length,2);
  assert.ok(foes(b).every(u=>u.x<b.hero.x&&u.summonName==='Ford Cutters'));
  for(const u of foes(b))u.hp=0;
  stepBattle(b,dt);
  assert.equal(b.result,'victory');
  assert.equal(b.throne.summoned,2);
});

test('silencing the siege tower before breach prevents the Bell Guard response',()=>{
  const s=campaign(),ordinary=createBattle(s,'hunt');
  configureSiege(ordinary,'keep');
  const template=structuredClone(ordinary.siege.spec);
  for(const broken of [true,false]){
    const b=throneBattle(s,1);
    assert.ok(b.siege.gate.max>ordinary.siege.gate.max);
    assert.notEqual(b.siege.spec,ordinary.siege.spec);
    b.siege.gate.hp=0;
    if(broken)b.siege.tower.hp=0;
    for(let i=0;i<60;i++)stepBattle(b,dt);
    assert.ok(b.breach);
    assert.equal(b.throne.summoned,broken?0:2);
    assert.equal(b.throne.cast.name,'Toll of Iron');
    assert.equal(foes(b).filter(u=>u.summonName==='Bell Guard').length,broken?0:2);
  }
  assert.deepEqual(ordinary.siege.spec,template);
});

test('multi-hit damage stops at each boundary, stagger breaks the ward and waves do not repeat',()=>{
  const b=throneBattle(campaign(),2),t=b.throne,u=captain(b);
  b.hero.x=u.x-56;b.hero.y=u.y;
  b.attributes.INT=200;
  for(const phase of [2,3]){
    b.q=0;
    assert.ok(ability(b,'q'));
    assert.equal(u.hp,Math.floor(u.max*(phase===2?.68:.32)));
    assert.equal(throneDamage(b,u,9999),0);
    stepBattle(b,dt);
    assert.equal(t.phase,phase);
    assert.equal(t.summoned,2*(phase-1));
    assert.equal(throneDamage(b,u,9999),0);
    for(let i=0;i<45&&!t.cast;i++)stepBattle(b,dt);
    assert.ok(t.cast);
    u.stagger=.3;
    stepBattle(b,dt);
    assert.equal(t.cast,null);
    assert.equal(t.wardUntil,0);
    assert.equal(t.record.interrupts,phase-1);
    assert.ok(throneDamage(b,u,30)>0);
    u.stagger=0;
  }
  assert.equal(new Set(b.units.map(u=>u.id)).size,b.units.length);
  assert.equal(foes(b).filter(u=>u.summonName==='Mirror Blades').length,2);
  assert.equal(foes(b).filter(u=>u.summonName==='Crown Hunters').length,2);
  assert.ok(foes(b).length<=12);
});

test('all five royal casts mark fixed ground, leave an escape from every corner and hit once',()=>{
  const names=new Set();
  for(const [stage,phase] of [[0,1],[1,1],[2,1],[2,2],[2,3]]){
    for(const x of [35,600,1165])for(const y of [230,415,600]){
      const b=throneBattle(campaign(),stage),t=b.throne;
      if(b.siege){b.siege.gate.hp=0;stepBattle(b,dt);}
      Object.assign(b.hero,{x,y});
      t.phase=phase;
      b.time=t.next;
      let hits=0;
      const damage=()=>hits++;
      stepThrone(b,dt,damage);
      const cast=t.cast;
      names.add(cast.name);
      assert.ok(inDanger(cast.zones,b.hero));
      const safe={x:x>600?x-110:x+110,y};
      if(stage===0||stage===2&&phase===3)safe.y+=y>415?-108:108;
      if(stage===0)safe.x=x;
      if(stage===2&&phase===1){safe.x=x;safe.y+=y>415?-125:125;}
      if(stage===2&&phase===2)safe.x=x<600?x+182:x-182;
      assert.ok(!inDanger(cast.zones,safe),cast.name);
      assert.ok(Math.hypot(safe.x-x,safe.y-y)<cast.warning*b.hero.speed);
      b.time=cast.impact-.01;
      stepThrone(b,dt,damage);
      assert.equal(hits,0);
      if(y===415)Object.assign(b.hero,safe);
      b.time=cast.impact;
      stepThrone(b,dt,damage);
      stepThrone(b,dt,damage);
      assert.equal(hits,y===415?0:1);
      assert.equal(t.record.dodges,y===415?1:0);
    }
  }
  assert.equal(names.size,5);
});

test('a veteran warband can finish every chapter with ordinary pursuit and basic attacks',()=>{
  for(const stage of [0,1,2]){
    const b=throneBattle(campaign(),stage);
    const casts=new Set();
    for(let i=0;i<60*65&&!b.result;i++){
      if(b.time>4&&b.targetId===null){
        const enemies=foes(b),distance=u=>Math.hypot(u.x-b.hero.x,u.y-b.hero.y);
        const target=enemies.find(u=>u.pretender)??enemies.find(u=>u.structure==='ballista')??
          enemies.sort((a,c)=>distance(a)-distance(c))[0];
        if(target){b.targetId=target.id;b.attack=true;}
      }
      stepBattle(b,dt,{' ':true});
      if(b.throne.cast)casts.add(b.throne.cast.name);
    }
    assert.equal(b.result,'victory',b.throne.title);
    assert.equal(foes(b).length,0);
    if(stage===2)assert.deepEqual([...casts],['Royal Tithe','Mirror Edict','Shattered Diadem']);
    const after=structuredClone(b.throne);
    stepBattle(b,dt);
    assert.deepEqual(b.throne,after);
  }
});
