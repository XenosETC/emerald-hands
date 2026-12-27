import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,TROOPS} from '../campaign.js';
import {createBattle,stepBattle,ability,MANA} from '../combat.js';
import {issueOrder} from '../formation.js';

for (const type of Object.keys(TROOPS)) {
  test(type+' closes distance and deals damage without orders with Crown idle',()=>{
    const b=createBattle({...newCampaign(),army:[type],armyXp:[0]},'hunt');
    const [,ally,enemy]=b.units;
    b.units=[b.hero,ally,enemy];
    enemy.speed=0;
    const start=ally.x;
    assert.equal(b.order,'attack');
    for(let frame=0;frame<1200&&!ally.swing;frame++) stepBattle(b,1/60);
    assert.ok(ally.x>start+300);
    assert.equal(ally.enemyId,enemy.id);
    assert.ok(ally.swing>0);
    assert.equal(enemy.max-enemy.hp,ally.damage);
    assert.equal(b.hero.swing,0);
    assert.equal(b.attack,false);
  });
}

test('The starting warband defends on its own, advances under Follow and disengages on Retreat',()=>{
  for (const order of ['hold','follow','retreat']) {
    const b=createBattle(newCampaign(),'hunt');
    issueOrder(b,order);
    const allies=b.units.filter(u=>u.team===0&&!u.hero);
    let moved=false,attacked=false;
    for(let i=0;i<720;i++){
      stepBattle(b,1/60);
      moved ||= allies.some(u=>u.moving);
      attacked ||= allies.some(u=>u.swing>0);
    }
    assert.equal(attacked,order!=='retreat',order);
    if(order!=='hold')assert.ok(moved,order);
    assert.equal(b.hero.swing,0);
  }
});

test('Crown waits for the player even with a vulnerable enemy in reach',()=>{
  const b=createBattle({...newCampaign(),army:[]},'hunt');
  const enemy=b.units[1];
  b.units=[b.hero,enemy];
  Object.assign(enemy,{x:b.hero.x+45,y:b.hero.y,cd:10});
  const start=[b.hero.x,b.hero.y];
  for (let i=0;i<90;i++) stepBattle(b,1/60);
  assert.deepEqual([b.hero.x,b.hero.y],start);
  assert.equal(enemy.hp,enemy.max);
  assert.equal(b.hero.swing,0);
  b.targetId=enemy.id;
  b.attack=true;
  stepBattle(b,1/60);
  assert.equal(enemy.hp,enemy.max-b.hero.damage);
});

test('WASD interrupts a clicked pursuit without auto-attacking the nearest enemy',()=>{
  const b=createBattle({...newCampaign(),army:[]},'hunt');
  const enemy=b.units[1];
  Object.assign(enemy,{x:b.hero.x+45,y:b.hero.y,cd:10});
  b.targetId=enemy.id;
  b.attack=true;
  stepBattle(b,1/60,{a:true});
  assert.equal(b.targetId,null);
  assert.equal(b.attack,false);
  assert.equal(enemy.hp,enemy.max);
  stepBattle(b,1/60,{' ':true});
  assert.equal(enemy.hp,enemy.max-b.hero.damage);
});

test('Mana is battle-local and only spent on successful spells',()=>{
  const state=newCampaign();
  const b=createBattle(state,'hunt');
  assert.equal(ability(b,'q'),true);
  assert.equal(ability(b,'q'),false);
  assert.equal(b.hero.mp,MANA.capacity-MANA.q);
  b.hero.mp=MANA.e-1;
  assert.equal(ability(b,'e'),false);
  assert.equal(b.e,0);
  stepBattle(b,.25);
  assert.equal(b.hero.mp,MANA.e-1+MANA.recovery*.25);
  assert.equal(ability(b,'e'),true);
  assert.equal(createBattle(state,'hunt').hero.mp,MANA.capacity);
  assert.equal('mp' in state,false);
});
