import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {createBattle,stepBattle} from '../combat.js';
import {configureEncounter} from '../encounters.js';
import {commanderDamage,commanderReport,commanderSpell,inDanger,stepCommander} from '../commanders.js';
import {STAGES} from '../commander-phases.js';
import {walkStep} from '../battle-pad.js';

function arena(id){
  const b=createBattle({...newCampaign(),army:[]},['outpost','keep'].includes(id)?id:'hunt');
  configureEncounter(b,id);
  const c=b.commander;
  const caster=b.units.find(u=>u.id===c.caster);
  return {b,c,caster};
}

function advance(b,seconds,keys={}){
  for(let i=0;i<Math.round(seconds*60);i++)stepBattle(b,1/60,keys);
}

function crossThreshold(b,caster){
  const hit=commanderDamage(b,caster,10000);
  caster.hp-=hit;
  assert.ok(caster.hp>0);
  assert.equal(commanderDamage(b,caster,10000),0,'a second same-frame hit cannot skip the gate');
  stepCommander(b);
}

for(const [id,stages] of Object.entries(STAGES)){
  test(id+' calls its own reserve once at each stage and never resets after healing',()=>{
    const {b,c,caster}=arena(id);
    const initial=b.enemyReserves.slice();
    let calls=0;
    for(const [i,spec] of stages.entries()){
      crossThreshold(b,caster);
      calls+=spec.summon.count;
      assert.equal(c.stage,i+2);
      assert.equal(c.stageName,spec.name);
      assert.equal(caster.hp,Math.floor(caster.max*spec.threshold));
      assert.equal(c.summoned,calls);
      assert.equal(b.enemyReserves.length,initial.length+calls);
      assert.deepEqual(b.enemyReserves.slice(calls),initial);
      assert.equal(b.enemyReserves[0].summonId,id);
      assert.equal(b.enemyReserves[0].summonName,spec.summon.name);
      assert.equal(b.enemyReserves[0].type,spec.summon.type);
      assert.equal(commanderDamage(b,caster,8),0);
      assert.match(commanderReport(c),new RegExp('Stage '+c.stage));
      caster.hp=caster.max;
      b.time=c.wardUntil;
      assert.equal(commanderDamage(b,caster,8),8);
      stepCommander(b);
      assert.equal(c.stage,i+2);
      assert.equal(c.summoned,calls);
      assert.equal(c.cast.name,spec.spells[0].name);
      c.cast=null;
    }
    assert.equal(commanderDamage(b,caster,10000),caster.hp);
  });
}

test('a real lethal strike triggers a new cast and victory waits for both Frost Rangers',()=>{
  const {b,c,caster}=arena('highpass');
  b.units=[b.hero,caster];
  Object.assign(caster,{x:b.hero.x+42,y:b.hero.y});
  b.hero.damage=10000;
  advance(b,.1,{' ':true});
  assert.equal(c.stage,2);
  assert.ok(caster.hp>0);
  advance(b,.6);
  assert.equal(c.cast.name,'Glacier Fan');
  assert.equal(b.units[2].summonName,'Frost Ranger');
  assert.equal(b.enemyReserves.length,1);
  advance(b,2);
  assert.equal(c.record.hits,1);
  caster.hp=0;
  b.units[2].hp=0;
  advance(b,.2);
  assert.equal(b.result,null);
  assert.equal(c.defeated,true);
  advance(b,1);
  assert.equal(b.units[3].summonName,'Frost Ranger');
  assert.equal(b.units[3].team,1);
  assert.notEqual(b.units[2].id,b.units[3].id);
  assert.equal(b.result,null);
  b.units[3].hp=0;
  advance(b,.1);
  assert.equal(b.result,'victory');
});

test('a stage change cannot retarget a warning already in progress',()=>{
  const {b,c,caster}=arena('keep');
  b.time=c.next;
  stepCommander(b);
  const warning=structuredClone(c.cast);
  b.hero.x+=140;
  b.hero.y-=140;
  crossThreshold(b,caster);
  assert.deepEqual(c.cast,warning);
  assert.equal(c.stage,2);
  b.time=warning.impact;
  stepCommander(b);
  assert.equal(c.feedback.text,'Dodged');
  assert.equal(c.phase,2);
  assert.equal(commanderSpell(c).name,'Narrow Eclipse');
  b.time=c.next;
  stepCommander(b);
  assert.equal(c.cast.name,'Narrow Eclipse');
  assert.ok(c.cast.impact<c.wardUntil);
  assert.equal(commanderDamage(b,caster,15),0);
  caster.stagger=.3;
  stepCommander(b);
  assert.equal(c.cast,null);
  assert.equal(c.record.interrupts,1);
  assert.equal(c.feedback.text,'Interrupted · Ward broken');
  assert.equal(commanderDamage(b,caster,15),15);
  assert.equal(c.stage,2);
});

test('a full Keep frontline delays the Dusk Knight without losing any of its regular reserves',()=>{
  const {b,caster}=arena('keep');
  const living=()=>b.units.filter(u=>u.team===1&&u.hp>0);
  b.enemyReinforcementCd=0;
  advance(b,.1);
  assert.equal(living().length,12);
  crossThreshold(b,caster);
  advance(b,.8);
  assert.equal(living().length,12);
  assert.equal(b.enemyReserves[0].summonId,'keep');
  living().at(-1).hp=0;
  advance(b,.1);
  assert.equal(living().length,12);
  assert.equal(b.enemyReserves.length,12);
  assert.equal(living().at(-1).summonName,'Dusk Knight');
  assert.equal(new Set(b.units.map(u=>u.id)).size,b.units.length);
});

test('each advanced warning has a one-tap escape, even at the four edges of the field',()=>{
  const names=new Set();
  for(const [id,stages] of Object.entries(STAGES)){
    const {b,c}=arena(id);
    for(const [i,stage] of stages.entries()){
      c.stage=i+2;
      for(const [j,spec] of stage.spells.entries()){
        names.add(spec.name);
        for(const x of [35,137,300,599,601,1050,1165]){
          for(const y of [230,315,420,525,600]){
            c.phase=j+1;c.cast=null;b.time=c.next;
            Object.assign(b.hero,{x,y});
            stepCommander(b);
            const {zones,warning,name}=c.cast;
            assert.equal(name,spec.name);
            assert.ok(inDanger(zones,b.hero),name+' must mark Crown at cast time');
            assert.ok(warning*b.hero.speed>=145);
            let safe=false;
            for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
              if(!dx&&!dy)continue;
              walkStep(b,dx,dy);
              const distance=Math.hypot(b.target.x-x,b.target.y-y);
              // move() stops 4 paces before its destination.
              const fraction=distance>4?1-4/distance:0;
              const end={x:x+(b.target.x-x)*fraction,y:y+(b.target.y-y)*fraction};
              safe||=!inDanger(zones,end);
            }
            assert.ok(safe,name+' at '+x+', '+y);
          }
        }
      }
    }
  }
  assert.equal(names.size,10);
});
