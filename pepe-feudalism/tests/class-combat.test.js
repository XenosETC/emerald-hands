import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {ability,castClassSkill,classCastHint,createBattle,stepBattle} from '../combat.js';

// Keep opponents stationary and alive unless a specific interaction needs
// movement, death or retaliation. Positions are offsets from Crown's feet.
function arena(classId,branch=1,level=2,mastery=0){
  const b=createBattle({...newCampaign(),army:[],classId,branch,level,mastery},'hunt');
  const enemy=b.units[1];
  b.units=[b.hero];
  const add=(dx,dy=0,overrides={})=>{
    const u={...enemy,id:b.units.length,x:b.hero.x+dx,y:b.hero.y+dy,
      hp:500,max:500,speed:0,range:0,...overrides};
    b.units.push(u);
    return u;
  };
  return {b,h:b.hero,add};
}

function advance(b,frames,keys={}){
  for(let i=0;i<frames;i++)stepBattle(b,1/60,keys);
}

function cast(b,key,icon){
  assert.equal(classCastHint(b,key),'');
  const before=b.hero.mp;
  assert.equal(castClassSkill(b,key),true);
  assert.equal(b.hero.mp,before-b.loadout[key].cost);
  assert.ok(b[key]>0);
  const effect=b.effects.find(e=>e.classFx===icon);
  assert.ok(effect);
  for(const key of ['x','y','toX','toY','duration','facing'])assert.ok(Number.isFinite(effect[key]));
  assert.equal(effect.life,effect.duration);
  return effect;
}

function blocked(b,key){
  const before=structuredClone(b);
  assert.ok(classCastHint(b,key));
  assert.equal(castClassSkill(b,key),false);
  assert.deepEqual(b,before);
}

test('old saves still use shared skills, no automatic class or cast',()=>{
  const b=createBattle(newCampaign(),'hunt');
  assert.equal(b.loadout,null);
  blocked(b,'z');blocked(b,'x');
  assert.ok(ability(b,'q'));assert.ok(ability(b,'e'));
  assert.equal(b.hero.mp,50);
});

test('class casts require a valid manual command, unlock, target, life, cooldown and MP',()=>{
  const {b,h,add}=arena('vanguard',1,1);
  blocked(b,'q');blocked(b,'x');
  add(305);add(60,0,{hp:0});blocked(b,'z');
  const enemy=add(75);
  advance(b,10);
  assert.equal(enemy.hp,500);assert.equal(h.mp,h.maxMp);
  h.mp=21;blocked(b,'z');
  h.mp=100;b.attributes={WIS:10};
  cast(b,'z',0);assert.equal(b.z,4);
  blocked(b,'z');
  advance(b,240);
  assert.equal(b.z,0);
  h.hp=0;blocked(b,'z');
  h.hp=h.max;b.result='victory';blocked(b,'z');
});

test('Fault Line follows a selected target, hits a narrow line, and limits crowd control on captains and structures',()=>{
  const {b,add}=arena('vanguard',1,3,1);
  const behind=add(-50),offAxis=add(100,60),foe=add(100);
  const captain=add(210,0,{captain:'Commander'}),totem=add(295,0,{structure:'emberTotem'});
  b.targetId=captain.id;
  const fx=cast(b,'z',0);
  assert.equal(fx.toX,600);
  assert.equal(behind.hp,500);assert.equal(offAxis.hp,500);
  assert.equal(foe.hp,426);assert.equal(captain.hp,426);assert.equal(totem.hp,426);
  assert.equal(foe.stagger,1.5);assert.equal(captain.stagger,.75);
  assert.equal(totem.stagger,undefined);
});

test('Fireguard halves damage and burns exactly four times in range, including the final pulse',()=>{
  const {b,h,add}=arena('vanguard',1,3,2);
  const attacker=add(105,0,{range:115,damage:16});
  const outside=add(180);
  cast(b,'x',1);
  advance(b,1);
  assert.equal(h.hp,h.max-8);
  attacker.range=0;
  advance(b,59);assert.equal(attacker.hp,481);
  advance(b,180);
  assert.equal(attacker.hp,424);assert.equal(outside.hp,500);
  assert.equal(h.fireguard,0);
  attacker.range=115;advance(b,1);assert.equal(h.hp,h.max-24);
});

test('War Horn grants a temporary bonus on normal attacks only and pushes back regular troops',()=>{
  const {b,h,add}=arena('vanguard',2);
  const ally=add(170,0,{team:0,range:80}),reserve=add(280,0,{team:0});
  const pushed=add(-140),captain=add(60,0,{captain:'Commander'}),foe=add(225);
  cast(b,'x',2);
  assert.equal(pushed.x,h.x-140);assert.equal(captain.x,h.x+60);
  assert.equal(h.warHorn,6);assert.equal(ally.warHorn,6);
  assert.equal(reserve.warHorn,undefined);
  advance(b,1,{' ':true});
  assert.ok(pushed.x<h.x-140&&pushed.x>h.x-225);
  advance(b,12);
  assert.equal(pushed.x,h.x-225);assert.equal(captain.x,h.x+60);
  assert.equal(captain.hp,500-h.damage-6);
  assert.equal(foe.hp,500-ally.damage-6);
  assert.ok(ability(b,'q'));assert.equal(captain.hp,500-h.damage-6-65);
  advance(b,347);assert.equal(ally.warHorn,0);assert.equal(h.warHorn,0);
  const before=captain.hp;advance(b,1,{' ':true});
  assert.equal(captain.hp,before-h.damage);
});

test('Wave Cut moves Crown over time, strikes each crossed enemy once and releases control after the dash',()=>{
  const {b,h,add}=arena('tideblade');
  const first=add(75),second=add(230),side=add(125,85);
  b.targetId=second.id;b.attack=true;
  const fx=cast(b,'z',3);
  assert.equal(b.targetId,null);assert.equal(b.attack,false);
  assert.equal(h.x,300);assert.equal(fx.toX,592);
  advance(b,6);assert.ok(h.x>300&&h.x<592);
  advance(b,8);assert.equal(h.x,592);
  assert.equal(first.hp,444);assert.equal(second.hp,444);assert.equal(side.hp,500);
  advance(b,1,{a:true});assert.ok(h.x<592);
});

test('Wave Cut stops at the battlefield boundary and falls back to nearest when preferred target is out of range',()=>{
  const {b,h,add}=arena('tideblade',2,5);
  h.x=1100;
  const target=add(55);
  b.targetId=add(-350).id;
  cast(b,'z',3);advance(b,15);
  assert.equal(h.x,1165);assert.equal(target.hp,420);
});

test('Triple Riposte cancels one hit and delivers three timed counterstrikes to the attacker',()=>{
  const {b,h,add}=arena('tideblade',1,3,2);
  const attacker=add(90,0,{range:130});
  cast(b,'x',4);advance(b,1);
  assert.equal(h.hp,h.max);assert.equal(h.parry,0);
  assert.equal(attacker.hp,462);
  assert.ok(b.effects.some(e=>e.classFx===4&&e.counter));
  advance(b,8);assert.equal(attacker.hp,424);
  advance(b,8);assert.equal(attacker.hp,386);
  attacker.cd=0;advance(b,1);assert.equal(h.hp,h.max-attacker.damage);
});

test('a parry expires after three seconds and never redirects a counter after a kill',()=>{
  const {b,h,add}=arena('tideblade',1);
  const attacker=add(100,0,{range:0,hp:20}),other=add(180);
  cast(b,'x',4);advance(b,180);
  attacker.range=110;advance(b,1);assert.equal(h.hp,h.max-attacker.damage);
  attacker.range=0;advance(b,300);
  cast(b,'x',4);attacker.range=110;advance(b,20);
  assert.equal(attacker.hp,0);assert.equal(other.hp,500);
});

test('Undertow rejects empty casts, moves soldiers toward Crown and leaves captains and structures anchored',()=>{
  const {b,h,add}=arena('tideblade',2);
  add(270);blocked(b,'x');
  const soldier=add(-200),captain=add(190,0,{captain:'Commander'}),totem=add(120,0,{structure:'emberTotem'});
  cast(b,'x',5);
  advance(b,6);assert.ok(soldier.x>h.x-200&&soldier.x<h.x-62);
  advance(b,7);
  assert.equal(soldier.x,h.x-62);assert.equal(soldier.hp,468);
  assert.equal(captain.x,h.x+190);assert.equal(captain.hp,468);
  assert.equal(totem.x,h.x+120);assert.equal(totem.hp,468);
});

test('Jade Spark leaves a fixed mark after a kill, Bloom heals living allies near it without reviving casualties',()=>{
  const {b,h,add}=arena('warden',1,5);
  const target=add(420,0,{hp:65});
  const ally=add(390,90,{team:0,hp:500}),fallen=add(380,0,{team:0,hp:0});
  h.hp-=100;
  blocked(b,'x');cast(b,'z',6);
  assert.equal(target.hp,0);assert.equal(b.mark.x,720);
  blocked(b,'x');
  ally.hp=385;
  const fx=cast(b,'x',7);
  assert.equal(fx.toX,b.mark.x);
  assert.equal(ally.hp,465);assert.equal(fallen.hp,0);assert.equal(h.hp,h.max-100);
});

test('Briar Ring prevents movement, allows attacks, expires and never roots structures',()=>{
  const {b,h,add}=arena('warden',2,3,2);
  const target=add(140,0,{range:180}),soldier=add(205,0,{speed:80});
  const captain=add(120,80,{captain:'Commander'}),totem=add(110,-65,{structure:'emberTotem'});
  b.targetId=target.id;
  blocked(b,'x');cast(b,'z',6);cast(b,'x',8);
  assert.equal(target.hp,396);assert.equal(soldier.hp,446);
  assert.equal(target.root,3);assert.equal(captain.root,1.5);assert.equal(totem.root,undefined);
  const x=soldier.x;advance(b,100);
  assert.equal(soldier.x,x);assert.ok(h.hp<h.max);assert.equal(captain.root,0);
  advance(b,100);assert.ok(soldier.x<x);
});

test('expired marks require another Spark even if an enemy remains in the area',()=>{
  const {b,add}=arena('warden',2);
  add(400);cast(b,'z',6);advance(b,420);
  assert.equal(b.mark,null);
  blocked(b,'x');
});
