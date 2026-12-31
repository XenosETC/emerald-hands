import test from 'node:test';
import assert from 'node:assert/strict';
import {NODES} from '../world-data.js';
import {onLand} from '../exploration.js';
import {HOUSE_NAMES,LANDS,conflict,holdings,hydrateRivals,rivalArmySize,supportRival,tickRivals} from '../rivalries.js';

const houses=Object.keys(HOUSE_NAMES);
function game(claims=['outpost']){
  const s={claims,owned:['home'],gold:100,war:{turn:0,threat:null}};
  hydrateRivals(s);
  return s;
}

test('four inland borderlands leave landmarks and their hit targets clear',()=>{
  assert.equal(Object.keys(LANDS).length,4);
  for(const land of Object.values(LANDS)){
    assert.ok(onLand(land));
    assert.ok(NODES.every(node=>Math.hypot(node.x-land.x,node.y-land.y)>225));
  }
});

test('kingdoms wait for a first claim, then campaign independently even after a lost fort',()=>{
  const s=game([]);
  const untouched=structuredClone(s);
  assert.equal(tickRivals(s),'');
  assert.deepEqual(s,untouched);
  s.claims=['outpost'];
  assert.match(tickRivals(s),/Pale Host.*Briar Weald.*Briar Guard/);
  assert.equal(conflict(s).left,3);
  for(const left of [2,1]){
    assert.equal(tickRivals(s),'');
    assert.equal(conflict(s).left,left);
    assert.equal(holdings(s,'thornhold'),1);
  }
  assert.match(tickRivals(s),/Pale Host took Briar Weald/);
  assert.equal(conflict(s),null);
  assert.equal(holdings(s,'rimewall'),2);
  assert.equal(holdings(s,'thornhold'),0);
  assert.ok(s.rivals.power.outpost>s.rivals.power.rimewall);
  for(let i=0;i<12;i++)tickRivals(s);
  assert.equal(s.rivals.owners.wood,'thornhold');
  assert.equal(s.rivals.round,4);
  assert.equal(untouched.gold,s.gold);
  assert.deepEqual(s.war,untouched.war);
  assert.deepEqual(s.owned,untouched.owned);
  assert.deepEqual(s.claims,['outpost']);
});

test('backing either army decides the next settlement exactly once',()=>{
  for(const side of ['rimewall','thornhold'])for(const won of [true,false]){
    const s=game();
    assert.equal(supportRival(s,side,won),'');
    tickRivals(s);
    const b=conflict(s);
    assert.equal(supportRival(s,'outpost',won),'');
    assert.equal(supportRival(s,side,'false'),'');
    assert.equal(b.left,3);
    assert.ok(supportRival(s,side,won));
    assert.equal(supportRival(s,side,!won),'');
    assert.equal(b.left,1);
    tickRivals(s);
    const other=side===b.attacker?b.defender:b.attacker;
    assert.equal(s.rivals.owners.wood,won?side:other);
    assert.equal(s.rivals.log.length,1);
    assert.match(s.rivals.log[0],/Crown intervened/);
    assert.equal(conflict(s),null);
    assert.equal(supportRival(s,side,!won),'');
  }
});

test('ties go to the defending kingdom and an outmatched ally faces more enemies',()=>{
  const s=game();
  s.rivals.power.rimewall=7;
  tickRivals(s);
  assert.equal(conflict(s).attack,conflict(s).defense);
  assert.equal(rivalArmySize(conflict(s),'rimewall'),12);
  for(let i=0;i<3;i++)tickRivals(s);
  assert.equal(s.rivals.owners.wood,'thornhold');
  const b={attacker:'keep',defender:'outpost',attack:8,defense:11};
  assert.equal(rivalArmySize(b,'keep'),15);
  assert.equal(rivalArmySize(b,'outpost'),12);
});

test('a single ruler cannot attack itself or prevent other kingdoms from returning',()=>{
  const s=game();
  for(const id of Object.keys(LANDS))s.rivals.owners[id]='rimewall';
  tickRivals(s);
  const b=conflict(s);
  assert.notEqual(b.attacker,b.defender);
  assert.equal(LANDS[b.land].home,b.attacker);
  assert.ok(supportRival(s,b.attacker,true));
  tickRivals(s);
  assert.equal(holdings(s,b.attacker),1);
});

test('reloads keep forecasts deterministic and history bounded across a long campaign',()=>{
  const a=game();
  let b=game();
  const attackers=new Set(),theaters=new Set();
  for(let i=0;i<400;i++){
    tickRivals(a);
    tickRivals(b);
    b=JSON.parse(JSON.stringify(b));
    hydrateRivals(b);
    assert.deepEqual(a,b);
    assert.equal(houses.reduce((n,id)=>n+holdings(a,id),0),4);
    for(const p of Object.values(a.rivals.power))assert.ok(p>=4&&p<=12);
    const war=conflict(a);
    if(war){
      attackers.add(war.attacker);
      theaters.add(war.land);
    }
  }
  assert.equal(a.rivals.round,100);
  assert.equal(a.rivals.log.length,6);
  assert.deepEqual(attackers,new Set(houses));
  assert.deepEqual(theaters,new Set(Object.keys(LANDS)));
});

test('invalid saves cannot forge a victory, award a land to a stranger or inflate strength',()=>{
  const s=game();
  tickRivals(s);
  Object.assign(s.rivals.battle,{winner:'keep',defense:50000,attack:-1});
  Object.assign(s.rivals.power,{rimewall:NaN,keep:999,thornhold:-40});
  s.rivals.owners.fen='constructor';
  s.rivals.log=[null,{},'x'.repeat(181),'saved'];
  hydrateRivals(s);
  assert.equal(s.rivals.owners.fen,'outpost');
  assert.deepEqual(s.rivals.log,['saved']);
  assert.equal(conflict(s).winner,undefined);
  assert.equal(conflict(s).attack,12);
  assert.equal(conflict(s).defense,5);
  s.rivals.owners.wood='rimewall';
  hydrateRivals(s);
  assert.equal(conflict(s),null);
});
