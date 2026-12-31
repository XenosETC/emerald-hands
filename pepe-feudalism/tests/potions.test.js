import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave} from '../campaign.js';
import {
  hydrateAdventure,canUsePotion,usePotion,buyDraught,sellItem
} from '../adventure.js';

const campaign=(inventory=[])=>hydrateAdventure({...newCampaign(),inventory});
const fight=()=>({hero:{x:350,y:410,hp:35,max:260,mp:0,maxMp:100},effects:[]});

test('legacy saves keep healing draughts and both potion types survive a round trip',()=>{
  assert.deepEqual(campaign().inventory,[]);
  const s=campaign(['potion','potion','steel','unknown','toString',['potion']]);
  assert.deepEqual(s.inventory,['potion','potion','steel']);
  assert.equal(buyDraught(s,true,'mana'),true);
  const saved=JSON.parse(JSON.stringify(s));
  const loaded=hydrateAdventure(migrateSave(saved));
  assert.deepEqual(loaded.inventory,['potion','potion','steel','mana']);
  assert.equal(loaded.gold,115);
});

test('trading mana observes town, funds, capacity and resale limits',()=>{
  const s=campaign(Array(59).fill('jade'));
  assert.equal(buyDraught(s,false,'mana'),false);
  for(const id of ['steel','constructor','unknown',null,['mana']]){
    assert.equal(buyDraught(s,true,id),false);
  }
  assert.equal(s.gold,140);
  s.gold=50;
  assert.equal(buyDraught(s,true,'mana'),true);
  assert.equal(s.inventory.length,60);
  assert.equal(buyDraught(s,true,'mana'),false);
  assert.equal(s.gold,25);
  assert.equal(sellItem(s,59),true);
  assert.equal(s.gold,45);
  s.gold=24;
  assert.equal(buyDraught(s,true,'mana'),false);
  assert.equal(s.inventory.length,59);
  assert.equal(s.gold,24);
});

test('each potion restores only its own stat and spends a single bottle',()=>{
  const s=campaign(['potion','mana','jade','mana']),b=fight();
  assert.equal(canUsePotion(s,b,'mana'),true);
  assert.equal(usePotion(s,b,'mana'),true);
  assert.equal(b.hero.mp,50);
  assert.equal(b.hero.hp,35);
  assert.deepEqual(s.inventory,['potion','jade','mana']);
  assert.deepEqual(b.effects[0],{potionFx:'mana',x:350,y:410,amount:50,life:.75,duration:.75});
  assert.equal(usePotion(s,b),true);
  assert.equal(b.hero.hp,115);
  assert.equal(b.hero.mp,50);
  assert.equal(b.effects[1].potionFx,'potion');
  assert.equal(b.effects[1].amount,80);
  assert.deepEqual(s.inventory,['jade','mana']);
});

test('a capped recovery reports the exact gain and a full bar wastes no bottles',()=>{
  const s=campaign(['mana','potion','potion','mana']),b=fight();
  b.hero.hp=231;
  b.hero.mp=87.5;
  for(const id of ['potion','mana']){
    assert.equal(usePotion(s,b,id),true);
    assert.equal(canUsePotion(s,b,id),false);
    assert.equal(usePotion(s,b,id),false);
  }
  assert.equal(b.hero.hp,b.hero.max);
  assert.equal(b.hero.mp,b.hero.maxMp);
  assert.deepEqual(s.inventory,['potion','mana']);
  assert.deepEqual(b.effects.map(f=>f.amount),[29,12.5]);
});

test('missing bottles, dead heroes and ended encounters cannot consume potions',()=>{
  const s=campaign(['mana','steel']),b=fight();
  assert.equal(usePotion(s,b),false);
  assert.equal(usePotion(s,b,'steel'),false);
  assert.equal(usePotion(s,null,'mana'),false);
  assert.equal(usePotion(s,{hero:{hp:10,max:100}},'mana'),false);
  b.result='victory';
  assert.equal(usePotion(s,b,'mana'),false);
  b.result=null;
  b.hero.hp=0;
  assert.equal(usePotion(s,b,'mana'),false);
  assert.deepEqual(s.inventory,['mana','steel']);
  assert.equal(b.hero.mp,0);
  assert.deepEqual(b.effects,[]);
});
