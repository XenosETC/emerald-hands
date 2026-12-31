import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {ability,createBattle,stepBattle} from '../combat.js';
import {configureDefense,defenseHint,defenseReport} from '../defense.js';
import {issueOrder} from '../formation.js';
import {enemyAtPoint} from '../battle-targeting.js';
import {selectedEnemyInfo} from '../battle-markers.js';

const sites=['outpost','rimewall','thornhold','keep'];
const army=['guard','spearman','archer','guard','guard','archer'];
function defense(site='outpost',strength=1,options={}){
  const player={...newCampaign(),classId:'vanguard',branch:1,level:6,wins:10,
    armor:'basalt',upgrade:1,weapon:'mace',army,armyXp:army.map(()=>1),
    armyOrigins:army.map(()=>'home'),war:{threat:{strength}},...options};
  const b=createBattle(player,'hunt');
  assert.ok(configureDefense(b,player,site));
  return b;
}
function advance(b,n){
  for(let i=0;i<n;i++)stepBattle(b,1/60);
}
const attackers=b=>b.units.filter(u=>u.team===1&&u.hp>0);

test('all four forts field trained escorts and stronger veteran assaults',()=>{
  for(const site of sites){
    const b=defense(site),veteran=defense(site,2);
    assert.equal(attackers(veteran).length,attackers(b).length+1);
    assert.ok(veteran.defense.ram.max>b.defense.ram.max);
    assert.ok(veteran.defense.ram.damage>b.defense.ram.damage);
    assert.ok(attackers(b).every(u=>u.origin===site&&(u.regiment||u.structure)));
    assert.equal(b.units.filter(u=>u.team===0).length,army.length+1);
    assert.equal(configureDefense(b,{},site),false);
    const r=b.defense.ram;
    b.targetId=enemyAtPoint(b.units,{x:r.x,y:r.y-56}).id;
    assert.equal(selectedEnemyInfo(b).structure,'ram');
    advance(b,35);
    assert.ok(r.x<1118);
    assert.ok(b.hero.moving);
  }
});

test('the wall and tower reflect masonry and posted crew without deploying the garrison',()=>{
  const normal=defense();
  for(const [rank,hp] of [240,320,400,500].entries()){
    const b=defense('outpost',1,{kingdom:{masonry:rank},garrison:{outpost:{xp:2}}});
    assert.equal(b.defense.max,hp);
    assert.equal(b.defense.gate,hp);
    assert.equal(b.units.length,normal.units.length);
    assert.ok(b.defense.tower.period<normal.defense.tower.period);
    issueOrder(b,'retreat');
    b.defense.ram.x=669;
    advance(b,1);
    assert.equal(b.defense.ram.max-b.defense.ram.hp,24);
    assert.ok(b.effects.some(e=>e.arrow));
  }
});

test('a ram strike can be stopped with Sweep before it lands and builds charge',()=>{
  const b=defense(),d=b.defense;
  issueOrder(b,'retreat');
  d.ram.x=191;d.ram.y=420;
  advance(b,1);
  assert.ok(d.cast);
  assert.match(defenseHint(b),/Deal 65 damage/);
  assert.ok(ability(b,'q'));
  advance(b,1);
  assert.equal(d.interrupts,1);
  assert.equal(b.ultimate.charge,45);
  assert.equal(d.cast,null);
  advance(b,115);
  assert.equal(d.gate,d.max);
  assert.equal(d.interrupts,1);
});

test('a destroyed gate ends the battle independently of Crown health',()=>{
  const b=defense();
  issueOrder(b,'retreat');
  for(const enemy of attackers(b))if(!enemy.structure)enemy.hp=0;
  advance(b,1500);
  assert.equal(b.result,'defeat');
  assert.equal(b.defense.gate,0);
  assert.equal(b.defense.hits,3);
  assert.ok(b.hero.hp>0);
  assert.match(defenseReport(b),/^Gate breached/);
  const time=b.time;advance(b,60);
  assert.equal(b.time,time);
});

test('lulls preserve orders and injuries, wave reinforcements spawn once, and Crown death has priority',()=>{
  const b=defense('keep');
  issueOrder(b,'hold');
  b.hero.hp-=51;
  for(const enemy of attackers(b))enemy.hp=0;
  advance(b,60);
  assert.equal(b.result,null);
  assert.equal(b.defense.wave,1);
  assert.equal(b.defense.ram,null);
  assert.match(defenseHint(b),/Wave 2/);
  advance(b,80);
  assert.equal(b.defense.wave,2);
  assert.equal(attackers(b).length,5);
  assert.ok(attackers(b).some(u=>u.type==='shadowKnight'));
  assert.equal(b.order,'hold');
  assert.equal(b.hero.hp,b.hero.max-51);
  assert.equal(new Set(b.units.map(u=>u.id)).size,b.units.length);
  b.hero.hp=0;advance(b,1);
  assert.equal(b.result,'defeat');
  assert.match(defenseReport(b),/^Crown fell/);
});

test('Crown can rescue all four castles by focusing three successive rams',()=>{
  for(const site of sites){
    const b=defense(site);
    for(let i=0;i<60*80&&!b.result;i++){
      const target=b.defense.ram??attackers(b)[0];
      if(target){b.attack=true;b.targetId=target.id;}
      if(target&&Math.hypot(target.x-b.hero.x,target.y-b.hero.y)<130)ability(b,'q');
      stepBattle(b,1/60);
    }
    assert.equal(b.result,'victory',site);
    assert.equal(b.defense.wave,3);
    assert.equal(b.defense.ramsLost,3);
    assert.ok(b.defense.gate>0);
    assert.match(defenseReport(b),/^Gate held/);
  }
});
