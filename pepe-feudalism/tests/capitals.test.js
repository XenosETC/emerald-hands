import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {establishCapital,activeCapital,capitalIncome} from '../capitals.js';
import {appointGovernor,issueEdict} from '../governors.js';
import {advanceWar} from '../warfare.js';
import {frontBattle} from '../war-battles.js';
import {createBattle,stepBattle} from '../combat.js';
import {resolveBattle} from '../battle-outcome.js';

const save=s=>hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));
const game=(patch={})=>hydrateAdventure({...newCampaign(),owned:['home','outpost','thornhold','rimewall','keep'],
 gold:300,officers:['outpost'],...patch});
const hunt=s=>{
 const b=createBattle(s,'hunt');b.destination='hunt';
 return resolveBattle(s,b,true);
};

test('first seat is free, relocation costs once and the seat must be held',()=>{
 const s=game({owned:['home','outpost','thornhold'],capital:'keep'});
 assert.equal(s.capital,null);
 assert.equal(establishCapital(s,'keep',true),false);
 assert.equal(establishCapital(s,'outpost'),false);
 assert.ok(establishCapital(s,'outpost',true));
 assert.equal(establishCapital(s,'outpost',true),false);
 assert.equal(s.gold,300);
 assert.ok(establishCapital(s,'thornhold',true));
 assert.equal(s.gold,225);
 s.gold=74;
 assert.equal(establishCapital(s,'outpost',true),false);
 assert.equal(save(s).capital,'thornhold');
 assert.equal(activeCapital(save({...s,capital:'constructor'})),null);
});

test('governors and the River Exchange pay only on victories even without a trade upgrade',()=>{
 const s=game();
 assert.ok(establishCapital(s,'outpost',true));
 assert.ok(appointGovernor(s,'outpost','outpost',true));
 assert.ok(issueEdict(s,'outpost','levy',true));
 advanceWar(s);
 assert.equal(s.gold,300);
 const report=hunt(s);
 assert.equal(report.trade,0);
 assert.equal(report.governors,18);
 assert.equal(report.capital,15);
 assert.equal(report.gold,85+15+18);
 assert.equal(s.gold,418);
 assert.equal(s.war.turn,2);
});

test('occupation suspends a seat and vacates its governorship. Recapture restores the capital only',()=>{
 const s=game({owned:['home','outpost'],capital:'outpost'});
 assert.ok(appointGovernor(s,'outpost','outpost',true));
 for(let i=0;i<5;i++)advanceWar(s);
 assert.equal(capitalIncome(s),0);
 assert.deepEqual(s.governors,{});
 const occupied=save(s);
 assert.equal(occupied.capital,'outpost');
 const b=createBattle(occupied,'outpost');b.destination='outpost';
 resolveBattle(occupied,b,true);
 assert.equal(capitalIncome(occupied),15);
 assert.deepEqual(occupied.governors,{});
});

test('Signal Spire stacks with local Walls, Gatewright and masonry on a real gate',()=>{
 const s=game({capital:'rimewall',kingdom:{masonry:1}});
 assert.ok(appointGovernor(s,'outpost','outpost',true));
 advanceWar(s);advanceWar(s);
 const b=frontBattle(s,'defend');
 assert.equal(b.defense.max,240+90+75+30+80);
});

test('Orchid Sanctuary saves one wounded ally, never resurrects fallen troops or heals the enemy',()=>{
 const s=game({capital:'thornhold'}),b=createBattle(s,'hunt');
 const soldiers=b.units.filter(u=>!u.hero&&!u.team);
 soldiers[0].hp=0;soldiers[1].hp=5;
 const enemy=b.units.find(u=>u.team===1);
 enemy.hp=5;
 stepBattle(b,1/60);
 assert.equal(b.sanctuaryUsed,true);
 assert.equal(soldiers[0].hp,0);
 assert.equal(soldiers[1].hp,60);
 assert.equal(enemy.hp,5);
 b.hero.hp=10;
 stepBattle(b,1/60);
 assert.equal(b.hero.hp,10);
});

test('War Foundry reaches the reserve without buffing Crown or the enemy',()=>{
 const s=game({army:Array(14).fill('guard'),armyOrigins:Array(14).fill('home'),armyXp:Array(14).fill(1)});
 const ordinary=createBattle(s,'hunt');
 assert.ok(establishCapital(s,'keep',true));
 const b=createBattle(s,'hunt');
 assert.equal(b.reserves[0].damage,ordinary.reserves[0].damage+3);
 for(let i=0;i<b.units.length;i++){
  const u=b.units[i];
  assert.equal(u.damage,ordinary.units[i].damage+(!u.team&&!u.hero?3:0));
 }
});

test('treasury betrayal resolves on the campaign calendar and cannot charge again after reload',()=>{
 const s=game({officerLoyalty:{outpost:{score:35}}});
 assert.ok(appointGovernor(s,'outpost','outpost',true));
 assert.ok(issueEdict(s,'outpost','levy',true));
 advanceWar(s);advanceWar(s);
 assert.equal(s.intrigue.plot.left,1);
 const reloaded=save(s);
 assert.match(advanceWar(reloaded),/deserted/);
 assert.equal(reloaded.gold,225);
 assert.deepEqual(reloaded.governors,{});
 assert.equal(reloaded.intrigue.disgrace.outpost,2);
 const next=save(reloaded);
 advanceWar(next);
 assert.equal(next.gold,225);
 assert.equal(next.intrigue.disgrace.outpost,1);
});
