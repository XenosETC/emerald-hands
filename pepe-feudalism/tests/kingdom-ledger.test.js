import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {changes,LEDGER_LIMIT} from '../ledger.js';
import {tradeGood} from '../economy.js';
import {advanceWar} from '../warfare.js';
import {convoyAt,convoyPoints} from '../convoy-map.js';
import {campaignPoints,rebelPoint} from '../campaign-map.js';
import {armyPoint} from '../war-art.js';
import {INCURSIONS} from '../incursion-battle.js';

const game=()=>hydrateAdventure({...newCampaign(),gold:100,owned:['home','keep','outpost','thornhold','rimewall']});
const reload=s=>hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));

test('open spending survives reload and harvest closes the ledger exactly once per turn',()=>{
 let s=game();
 assert.equal(tradeGood(s,'grain','buy',true),true);
 s=reload(s);
 assert.deepEqual(changes(s)[0].delta,{gold:-9,grain:1,timber:0,stone:0,iron:0});
 advanceWar(s);
 assert.deepEqual(changes(s)[1].delta,{gold:-9,grain:3,timber:2,stone:2,iron:2});
 for(let i=0;i<24;i++)advanceWar(s);
 assert.equal(s.ledger.length,LEDGER_LIMIT);
 assert.deepEqual(reload(s).ledger,s.ledger);
 s.ledger=[null,{turn:1500,gold:1234},{turn:s.war.turn,gold:-1}];
 const loaded=reload(s);
 assert.equal(loaded.gold,s.gold);
 assert.deepEqual(loaded.economy.stock,s.economy.stock);
 assert.equal(loaded.ledger.length,1);
 assert.equal(changes(loaded)[0].delta.gold,0);
});

test('foreign hosts, occupied cities, two caravans and general markers remain separately selectable',()=>{
 const s=game();
 s.war.threat={site:'keep',total:3,left:2};
 s.rebellion={site:'thornhold',left:1};
 s.expeditions=[{from:'home',site:'outpost',total:3,left:2},{from:'home',site:'keep',total:3,left:2}];
 s.economy.caravans=[{id:1,from:'outpost',to:'keep',total:3,left:3},{id:2,from:'keep',to:'outpost',total:3,left:3}];
 for(const id of Object.keys(INCURSIONS)){
  const t=s.incursions.threat={id,site:'outpost',total:3,left:3};
  for(const left of [3,2,1]){
   t.left=left;
   for(const c of s.economy.caravans)c.left=left;
   const points=convoyPoints(s);
   assert.equal(points.length,3);
   for(const p of points){
    assert.equal(convoyAt(s,p).order,p.order);
    for(const q of [...points,...campaignPoints(s),armyPoint(s.war.threat),rebelPoint(s.rebellion)]){
     if(q!==p)assert.ok(Math.hypot(q.x-p.x,q.y-p.y)>125);
    }
   }
  }
 }
});
