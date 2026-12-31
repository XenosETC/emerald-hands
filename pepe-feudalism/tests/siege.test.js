import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {createBattle,stepBattle} from '../combat.js';
import {configureEncounter} from '../encounters.js';
import {issueOrder} from '../formation.js';
import {walkStep} from '../battle-pad.js';
import {enemyAtPoint} from '../battle-targeting.js';
import {selectedEnemyInfo} from '../battle-markers.js';
import {configureSiege,siegeHint,siegeReport} from '../siege.js';

function siege(site='outpost'){
  const b=createBattle(newCampaign(),site);
  b.destination=site;
  configureEncounter(b,site);
  assert.ok(configureSiege(b,site));
  return b;
}

function advance(b,frames,keys){
  for(let i=0;i<frames;i++)stepBattle(b,1/60,keys);
}

function select(b,unit){
  const target=enemyAtPoint(b.units,{x:unit.x,y:unit.y-75});
  assert.equal(target,unit);
  b.targetId=target.id;b.attack=true;
  assert.equal(selectedEnemyInfo(b).structure,unit.structure);
}

test('automatic soldiers escort the ram, breach once, then face the complete garrison',()=>{
  for(const site of ['outpost','rimewall','thornhold','keep']){
    const b=siege(site);
    const s=b.siege,garrison=s.garrison.map(u=>u.id);
    assert.equal(configureSiege(b,site),false);
    assert.equal(b.commander,null);
    assert.equal(b.enemyReserves.length,0);
    assert.ok(b.units.filter(u=>u.team===1).every(u=>u.structure));
    for(let i=0;i<1500&&b.siege;i++)stepBattle(b,1/60);
    assert.ok(b.breach,site);
    assert.equal(b.hero.x,300);
    assert.ok(b.breach.ramHits>=1);
    assert.equal(b.result,null);
    assert.deepEqual(b.units.filter(u=>u.team===1).map(u=>u.id),garrison);
    assert.equal(b.enemyReserves,s.reserves);
    assert.equal(new Set(b.units.map(u=>u.id)).size,b.units.length);
    assert.equal(b.commander,s.commander);
    assert.match(siegeReport(b),/Gate breached/);
    assert.equal(configureSiege(b,site),false);
    if(b.commander){
      assert.equal(b.commander.cast,null);
      assert.ok(b.commander.next>b.time+1);
      advance(b,90);
      assert.ok(b.commander.cast);
    }
  }
});

test('Crown can walk the ram faster, or leave it safely behind when withdrawing',()=>{
  const fast=siege(),ordinary=siege();
  advance(fast,90,{d:true});advance(ordinary,90);
  assert.ok(fast.siege.ram.x>ordinary.siege.ram.x);
  issueOrder(ordinary,'retreat');
  advance(ordinary,90);
  const x=ordinary.siege.ram.x;
  advance(ordinary,90);
  assert.equal(ordinary.siege.ram.escorted,false);
  assert.equal(ordinary.siege.ram.x,x);
  assert.match(siegeHint(ordinary),/near the ram/);
  assert.match(siegeReport(ordinary),/Gate held/);
});

test('targeting a tower stops its bombardment while the same army attacks the gate',()=>{
  const b=siege(),s=b.siege;
  select(b,s.tower);
  advance(b,380);
  assert.equal(s.tower.hp,0);
  assert.equal(s.cast,null);
  assert.ok(s.gate.hp<s.gate.max);
  assert.equal(b.hero.hp,b.hero.max);
  select(b,s.gate);
  for(let i=0;i<650&&b.siege;i++)stepBattle(b,1/60);
  assert.equal(b.breach.towerDestroyed,true);
  assert.equal(b.targetId,null);
  assert.equal(b.attack,false);
  assert.match(siegeReport(b),/Tower silenced/);
});

test('a fixed ballista warning at each fortress is escapable in one touch step',()=>{
  for(const [site,dx,dy] of [['outpost',0,1],['rimewall',-1,0],['thornhold',0,-1],['keep',1,0]]){
    const b=siege(site);
    advance(b,80);
    const zones=structuredClone(b.siege.cast.zones);
    walkStep(b,dx,dy);
    advance(b,80);
    assert.deepEqual(b.siege.cast.zones,zones);
    assert.match(siegeHint(b),/Safe/);
    advance(b,20);
    assert.equal(b.siege.dodges,1);
    assert.equal(b.siege.hits,0);
    assert.equal(b.hero.hp,b.hero.max);
  }
});

test('Rimewall drains mana and Thornhold repairs its gate only on damaging hits',()=>{
  const winter=siege('rimewall'),jade=siege('thornhold'),shield=siege('rimewall');
  jade.siege.gate.hp-=50;
  shield.hero.bastion={hp:50,life:4};
  for(const b of [winter,jade,shield])advance(b,180);
  assert.ok(winter.hero.mp<winter.hero.maxMp-20);
  assert.equal(shield.hero.mp,shield.hero.maxMp);
  assert.equal(jade.siege.gate.hp,jade.siege.gate.max-10);
});

test('walls stop movement, never enter practice or hunts, and cannot override defeat',()=>{
  const hunt=createBattle(newCampaign(),'hunt');
  configureEncounter(hunt,'hunt');
  assert.equal(configureSiege(hunt,'hunt'),false);
  hunt.practice={};
  assert.equal(configureSiege(hunt,'outpost'),false);
  const b=siege();
  issueOrder(b,'retreat');
  advance(b,245,{d:true});
  assert.ok(b.hero.x<b.siege.gate.x);
  b.hero.hp=1;
  advance(b,170);
  assert.equal(b.result,'defeat');
  assert.equal(b.breach,undefined);
});

test('an empty courtyard calls the next reserve early without speeding up contested waves',()=>{
  const b=siege();
  b.siege.gate.hp=0;
  advance(b,1);
  const initial=b.enemyReserves.length;
  assert.ok(initial>1);
  advance(b,26);
  assert.equal(b.enemyReserves.length,initial);
  for(const unit of b.units)if(unit.team===1)unit.hp=0;
  advance(b,26);
  assert.equal(b.enemyReserves.length,initial-1);
  assert.equal(b.result,null);
  advance(b,26);
  assert.equal(b.enemyReserves.length,initial-1);
});

test('dodging a siege volley charges G once and both structures break once',()=>{
  const b=createBattle({...newCampaign(),classId:'vanguard',level:5},'outpost');
  b.destination='outpost';configureEncounter(b,b.destination);configureSiege(b);
  advance(b,85);
  assert.ok(b.siege.cast);
  walkStep(b,1,0);
  advance(b,105);
  assert.equal(b.siege.dodges,1);
  assert.equal(b.ultimate.charge,25);
  b.siege.tower.hp=0;advance(b,3);
  b.siege.gate.hp=0;advance(b,3);
  assert.deepEqual(b.effects.filter(e=>e.siegeBreak).map(e=>e.siegeBreak),['tower','gate']);
});
