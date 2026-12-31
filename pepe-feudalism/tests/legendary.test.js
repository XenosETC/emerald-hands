import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {chooseClass} from '../classes.js';
import {heroStats} from '../hero-stats.js';
import {hydrateLegendary,LEGENDS,legendDrops,toggleLegend,activeLegends} from '../legendary.js';
import {resolveBattle} from '../battle-outcome.js';
import {createBattle,ability} from '../combat.js';
import {configureEncounter} from '../encounters.js';
import {NODES} from '../world-data.js';

const fresh=()=>hydrateLegendary(hydrateAdventure(newCampaign()));
function fight(state,destination,won,extra={}){
  const site=NODES.find(n=>n.id===destination)?.battle??'hunt';
  const b=createBattle(state,site);
  b.destination=destination;
  configureEncounter(b,destination);
  return resolveBattle(state,Object.assign(b,extra),won);
}

test('these four commander battles award all six relics, even without a class or bag space',()=>{
  const state=fresh();
  state.inventory=Array(60).fill('potion');
  for(const [destination,expected] of [
    ['outpost',['forgehammer']],['highpass',['crescentsaber']],
    ['jadeforest',['wildscepter']],['keep',['furnaceshield','tideshell','heartleaf']]
  ]){
    assert.deepEqual(legendDrops(state,destination),expected);
    const result=fight(state,destination,true);
    assert.deepEqual(result.legendLoot,expected);
    assert.deepEqual(result.loot,[]);
    assert.deepEqual(legendDrops(state,destination),[]);
    for(const id of expected)assert.ok(state.history.at(-1).gear.includes(LEGENDS[id].name));
  }
  assert.deepEqual(fight(state,'highpass',true).legendLoot,[]);
  assert.deepEqual(state.legends,Object.keys(LEGENDS));
  assert.deepEqual(state.relics,[]);
  assert.equal(state.weapon,'sword');
  assert.equal(state.shield,null);
  assert.equal(state.inventory.length,60);
});

test('withdrawal, practice, patrols and ordinary victories do not drop relics',()=>{
  const state=fresh();
  const initial=structuredClone(state);
  assert.equal(fight(state,'highpass',true,{practice:{}}),null);
  assert.deepEqual(state,initial);
  fight(state,'outpost',false);
  fight(state,'raiders',true,{fieldEvent:{index:1}});
  fight(state,'hunt',true);
  assert.deepEqual(state.legends,[]);
});

test('level milestones call out the next training choice on the victory report',()=>{
  const state=fresh();
  for(const [level,match] of [[2,/branch/],[3,/Mastery/],[4,/Ascension/],[5,/both/i],[6,/augments/]]){
    assert.equal(fight(state,'hunt',true).training,undefined);
    assert.match(fight(state,'hunt',true).training,match);
    assert.equal(state.level,level);
  }
});

test('legacy conquests are restored and malformed or unowned selections cannot give stats',()=>{
  const state=hydrateLegendary({...newCampaign(),owned:['home','outpost','keep'],
    classId:'warden',legends:['__proto__','forgehammer','forgehammer',null,['wildscepter']],
    relics:['constructor','wildscepter','forgehammer','forgehammer']});
  assert.deepEqual(state.legends,['forgehammer','furnaceshield','tideshell','heartleaf']);
  assert.deepEqual(state.relics,['forgehammer']);
  assert.equal(toggleLegend(state,'constructor'),false);
  assert.equal(toggleLegend(state,'wildscepter'),false);
  assert.equal(toggleLegend(state,'forgehammer'),false);
  assert.equal(heroStats(state).maxMp,100);
  assert.deepEqual(activeLegends(state),{weapon:null,shield:null});
  assert.deepEqual(hydrateLegendary({...newCampaign(),owned:['home','outpost']}).legends,['forgehammer']);
});

test('switching classes suspends their set bonuses and remembers each selection across reload',()=>{
  const state=fresh();
  state.legends=Object.keys(LEGENDS);
  chooseClass(state,'vanguard');
  assert.equal(toggleLegend(state,'forgehammer'),true);
  assert.equal(toggleLegend(state,'furnaceshield'),true);
  chooseClass(state,'tideblade');
  assert.deepEqual(activeLegends(state),{weapon:null,shield:null});
  toggleLegend(state,'tideshell');
  const loaded=hydrateLegendary(hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(state)))));
  assert.deepEqual(activeLegends(loaded),{weapon:null,shield:'tideshell'});
  chooseClass(loaded,'vanguard');
  assert.deepEqual(activeLegends(loaded),{weapon:'forgehammer',shield:'furnaceshield'});
  toggleLegend(loaded,'forgehammer');
  assert.deepEqual(activeLegends(loaded),{weapon:null,shield:'furnaceshield'});
  assert.equal(loaded.legends.length,6);
});

test('relics layer over existing weapons, armor and shields and apply to real battle stats',()=>{
  const state=fresh();
  Object.assign(state,{weapon:'spear',armor:'jade',shield:'oak',legends:Object.keys(LEGENDS)});
  const base=heroStats(state);
  chooseClass(state,'vanguard');
  toggleLegend(state,'forgehammer');
  assert.equal(heroStats(state).max,base.max);
  toggleLegend(state,'furnaceshield');
  let b=createBattle(state,'hunt');
  assert.equal(b.hero.damage,base.damage+10);
  assert.equal(b.hero.armorReduction,base.armorReduction+2);
  assert.equal(b.hero.hp,base.max+60);
  assert.equal(b.hero.weapon,'spear');
  assert.equal(b.hero.range,base.range);
  chooseClass(state,'tideblade');
  toggleLegend(state,'crescentsaber');
  toggleLegend(state,'tideshell');
  b=createBattle(state,'hunt');
  assert.equal(b.hero.hp,base.max);
  assert.equal(b.hero.damage,base.damage+8);
  assert.equal(b.hero.speed,base.speed+18);
  assert.equal(b.hero.attackCooldown,base.attackCooldown*.88);
  chooseClass(state,'warden');
  toggleLegend(state,'wildscepter');
  toggleLegend(state,'heartleaf');
  b=createBattle(state,'hunt');
  assert.equal(b.hero.hp,base.max+40);
  assert.equal(b.hero.mp,125);
  assert.equal(b.hero.maxMp,125);
  b.hero.hp-=100;
  ability(b,'e');
  assert.equal(b.hero.hp,b.hero.max-35);
  assert.equal(b.e,8.1);
  assert.equal(state.attributes.WIS,0);
  assert.equal(state.spentPoints,0);
  assert.equal(state.gold,140);
});
