import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {createBattle,stepBattle,castClassSkill} from '../combat.js';
import {COMMANDERS,inDanger} from '../commanders.js';
import {configureEncounter} from '../encounters.js';

const advance=(b,seconds,keys={})=>{
  for(let i=0;i<Math.round(seconds*60);i++)stepBattle(b,1/60,keys);
};
function duel(id,loadout={}){
  const state={...newCampaign(),army:[],...loadout};
  const b=createBattle(state,['outpost','keep'].includes(id)?id:'hunt');
  configureEncounter(b,id);
  const caster=b.units.find(u=>u.id===b.commander.caster);
  b.units=[b.hero,caster];
  b.enemyReserves=[];
  caster.speed=0;
  caster.cd=60;
  return {b,caster};
}

const dodgeKeys={
  circle:{a:true},wall:{a:true},fangs:{w:true},shelter:{d:true},
  lash:{w:true},orchard:{s:true},cross:{a:true,w:true},eclipse:{s:true}
};

for(const [id,spec] of Object.entries(COMMANDERS)){
  test(id+' keeps the roster and alternates both spells on the battle clock',()=>{
    const {b,caster}=duel(id);
    assert.equal(caster.captain,spec.name);
    for(const spell of spec.spells){
      advance(b,b.commander.next-b.time+.05);
      const c=b.commander.cast;
      assert.equal(c.name,spell.name);
      assert.equal(c.impact,c.started+spell.warning);
      assert.ok(inDanger(c.zones,b.hero));
      const frozen=structuredClone(c.zones);
      const start=b.hero.hp;
      advance(b,.8,dodgeKeys[c.pattern]);
      assert.deepEqual(c.zones,frozen);
      assert.ok(!inDanger(c.zones,b.hero));
      advance(b,c.impact-b.time+.05);
      assert.equal(b.hero.hp,start);
      assert.equal(b.commander.feedback.text,'Dodged');
      assert.equal(b.commander.cast,null);
      b.hero.x=300;b.hero.y=420;
    }
    assert.equal(b.commander.phase,1);
    assert.equal(b.result,null);
  });
  test(id+' resolves one hit per cast including overlaps and elemental effects',()=>{
    const {b,caster}=duel(id);
    caster.hp-=50;
    for(const spell of spec.spells){
      advance(b,b.commander.next-b.time+.1);
      const c=b.commander.cast;
      const before=caster.hp,health=b.hero.hp;
      advance(b,c.impact-b.time-.05);
      assert.equal(b.hero.hp,health);
      advance(b,.05);
      if(b.commander.cast)advance(b,1/60);
      assert.equal(b.hero.hp,health-spell.damage);
      if(spell.drain)assert.equal(b.hero.mp,100-spell.drain);
      if(spell.leech)assert.equal(caster.hp,before+spell.leech);
      advance(b,.5);
      assert.equal(b.hero.hp,health-spell.damage);
    }
  });
}

test('the casting soldier can be interrupted with Fault Line and defeated during a later cast',()=>{
  const {b,caster}=duel('outpost',{classId:'vanguard'});
  advance(b,1.5);
  assert.ok(b.commander.cast);
  caster.x=b.hero.x+150;caster.y=b.hero.y;
  assert.equal(castClassSkill(b,'z'),true);
  advance(b,.1);
  assert.equal(b.commander.cast,null);
  assert.equal(b.commander.feedback.text,'Interrupted');
  advance(b,2.9);
  assert.ok(b.commander.cast);
  caster.hp=0;
  advance(b,1/60);
  assert.equal(b.result,'victory');
  assert.equal(b.commander.cast,null);
  assert.equal(b.commander.defeated,true);
  assert.equal(b.hero.hp,b.hero.max);
});

test('parry, armor, fireguard and full absorption apply before spell riders',()=>{
  const {b,caster}=duel('highpass',{classId:'tideblade',branch:1,level:2});
  advance(b,1.5);
  const initial=caster.hp;
  assert.ok(castClassSkill(b,'x'));
  advance(b,1.8);
  assert.equal(b.hero.hp,b.hero.max);
  assert.equal(b.commander.feedback.text,'Parried');
  assert.ok(caster.hp<initial);
  const shield=duel('outpost',{classId:'vanguard',branch:1,level:2}).b;
  shield.hero.armorReduction=3;
  advance(shield,1.5);
  assert.ok(castClassSkill(shield,'x'));
  advance(shield,1.9);
  assert.equal(shield.hero.hp,shield.hero.max-15);
  const ice=duel('highpass').b;
  ice.hero.bastion={hp:50};
  advance(ice,3.3);
  assert.equal(ice.hero.hp,ice.hero.max);
  assert.equal(ice.hero.mp,ice.hero.maxMp);
  assert.equal(ice.commander.feedback.text,'Blocked');
});

test('recorded commander effects never increase army sizes or leak into the ford or normal hunts',()=>{
  for(const [id,count,reserves] of [['keep',11,13],['outpost',8,8],['jadeforest',6,0],['highpass',5,0],['willow',6,0],['hunt',5,0]]){
    const state=newCampaign(),b=createBattle(state,['keep','outpost'].includes(id)?id:'hunt');
    const allies=b.units.filter(u=>u.team===0);
    configureEncounter(b,id);
    assert.deepEqual(b.units.filter(u=>u.team===0),allies);
    assert.equal(b.units.filter(u=>u.team===1).length,count);
    assert.equal(b.enemyReserves.length,reserves);
    assert.equal(!!b.commander,!!COMMANDERS[id]);
    assert.equal(!!b.volley,id==='willow');
    if(COMMANDERS[id])assert.equal(b.units.filter(u=>u.captain).length,1);
  }
});
