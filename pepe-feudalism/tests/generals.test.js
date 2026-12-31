import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave,recruit} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {appointOfficer} from '../officers.js';
import {appointGovernor} from '../governors.js';
import {changePost} from '../dominion.js';
import {refusal} from '../diplomacy.js';
import {advanceWar} from '../warfare.js';
import {createBattle} from '../combat.js';
import {resolveBattle} from '../battle-outcome.js';
import {frontBattle} from '../war-battles.js';
import {campaignAt,campaignPoints} from '../campaign-map.js';
import {dispatchGeneral,recallGeneral,detachedCount,forecastCampaign} from '../generals.js';

const save=s=>hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));
const game=(n=14,patch={})=>hydrateAdventure({...newCampaign(),owned:['home','outpost'],claims:['outpost','thornhold'],
 officers:['outpost','highpass'],legends:['crescentsaber'],gold:500,army:Array(n).fill('guard'),armyXp:Array(n).fill(2),
 armyOrigins:Array(n).fill('outpost'),...patch});
const raid={id:'outpost',site:'rimewall',mission:'raid',indices:[0,1,2,3]};
const liberation={id:'highpass',site:'thornhold',mission:'liberate',indices:[0,1,2,3,4,5]};

test('dispatch checks real troops, standing orders, campaign slots and treaty restrictions',()=>{
 const s=game();
 assert.equal(dispatchGeneral(s,raid),false);
 for(const indices of [[0],[1,1],[1,-1],[1,40],[1,2,3,4,5,6,7]])assert.equal(dispatchGeneral(s,{...raid,indices},true),false);
 assert.equal(dispatchGeneral(s,{...liberation,site:'keep'},true),false);
 assert.equal(s.gold,500);
 assert.equal(s.army.length,14);
 assert.ok(dispatchGeneral(s,raid,true));
 assert.match(refusal(s,'rimewall','truce',true),/Recall/);
 assert.equal(appointGovernor(s,'outpost','outpost',true),false);
 assert.equal(appointOfficer(s,'outpost',true),false);
 assert.equal(dispatchGeneral(s,{...raid,id:'highpass'},true),false);
 assert.ok(dispatchGeneral(s,liberation,true));
 assert.equal(detachedCount(s),10);
 assert.equal(s.gold,460);
 const points=campaignPoints(s);
 for(const p of points)assert.equal(campaignAt(s,p),p.order);
 assert.equal(new Set(points.map(p=>p.order.id)).size,2);
 assert.equal(createBattle(s,'hunt').units.filter(u=>u.team===0&&!u.hero).length,4);
});

test('two campaigns advance through Crown battles, returning elite veterans and reopening a lost road',()=>{
 const s=game();
 s.army[0]='spearman';s.armyOrigins[0]='elite-outpost';
 s.garrison.thornhold={type:'archer',origin:'home',xp:2,role:'support'};
 assert.ok(dispatchGeneral(s,raid,true));
 assert.ok(dispatchGeneral(s,liberation,true));
 const b=createBattle(s,'hunt');b.destination='hunt';
 resolveBattle(s,b,true);
 const after=save(s);
 assert.deepEqual(after.expeditions.map(e=>e.left),[1,2]);
 const {wins,gold}=after;
 const strength=after.rivals.power.rimewall;
 assert.match(advanceWar(after),/supplies raided/);
 assert.equal(after.rivals.power.rimewall,strength-3);
 assert.equal(after.armyXp[after.armyOrigins.indexOf('elite-outpost')],3);
 assert.equal(after.expeditions[0].left,1);
 assert.match(advanceWar(after),/liberated/);
 assert.ok(after.owned.includes('thornhold'));
 assert.equal(after.army.length,14);
 assert.equal(after.gold,gold);
 assert.equal(after.wins,wins);
 assert.ok(changePost(after,'thornhold','recall',true));
 assert.equal(after.army.length,15);
 assert.deepEqual(save(after).expeditions,[]);
});

test('detached troops keep their slots. Recall returns full ranks once, without free supplies',()=>{
 const s=game(36);
 assert.ok(dispatchGeneral(s,raid,true));
 s.garrison.outpost={type:'archer',origin:'home',xp:2,role:'support'};
 assert.equal(recruit(s,'spearman'),false);
 assert.equal(changePost(s,'outpost','recall',true),false);
 assert.ok(recallGeneral(s,'outpost'));
 assert.equal(recallGeneral(s,'outpost'),false);
 assert.equal(s.gold,480);
 assert.deepEqual(s.armyXp,Array(36).fill(2));
 assert.equal(save(s).army.length,36);
});

test('failed expeditions take forecast casualties once and defending a gate advances orders',()=>{
 const s=game(4,{army:Array(4).fill('spearman'),armyXp:[0,0,0,0],armyOrigins:Array(4).fill('home')});
 advanceWar(s);advanceWar(s);
 assert.ok(dispatchGeneral(s,{...liberation,indices:[0,1]},true));
 resolveBattle(s,frontBattle(s,'defend'),true);
 assert.equal(s.expeditions[0].left,2);
 advanceWar(s);
 const prediction=forecastCampaign(s,s.expeditions[0]);
 assert.equal(prediction.won,false);
 assert.equal(prediction.casualties.length,2);
 assert.match(advanceWar(s),/Repulsed/);
 assert.equal(s.army.length,2);
 assert.equal(s.owned.includes('thornhold'),false);
 assert.equal(s.officerLoyalty.highpass.score,45);
 assert.equal(save(s).army.length,2);
});

test('orders expire safely when a target changes hands or conflicting data is loaded',()=>{
 const s=game();
 assert.ok(dispatchGeneral(s,liberation,true));
 s.owned.push('thornhold');
 assert.match(advanceWar(s),/turned back/);
 assert.equal(s.army.length,14);
 assert.ok(dispatchGeneral(s,raid,true));
 s.expeditions.push(structuredClone(s.expeditions[0]));
 const single=save(s);
 assert.equal(single.expeditions.length,1);
 single.officer='outpost';
 const home=save(single);
 assert.equal(home.expeditions.length,0);
 assert.equal(home.army.length,14);
 assert.deepEqual(save({...s,expeditions:[null,{...s.expeditions[0],troops:[{},{}]}]}).expeditions,[]);
});

test('relief gains help from fortifications, returns after a siege and cannot repel the same invasion twice',()=>{
 const s=game(),order={...raid,mission:'relief',site:'outpost',id:'highpass'};
 assert.equal(dispatchGeneral(s,order,true),false);
 advanceWar(s);advanceWar(s);
 assert.ok(appointGovernor(s,'outpost','outpost',true));
 assert.ok(changePost(s,'outpost','station',true,0));
 assert.ok(dispatchGeneral(s,order,true));
 const reloaded=save(s);
 assert.equal(forecastCampaign(reloaded,reloaded.expeditions[0]).walls,2);
 const notice=advanceWar(reloaded);
 assert.match(notice,/Invasion broken/);
 assert.doesNotMatch(notice,/until capture/);
 assert.equal(reloaded.war.threat,null);
 assert.equal(reloaded.war.repelled,1);
 assert.equal(reloaded.war.peace,2);
 assert.equal(reloaded.army.length,13);
 const result=resolveBattle(s,frontBattle(s,'defend'),true);
 assert.match(result.war,/turned back/);
 assert.equal(s.war.repelled,1);
 assert.equal(s.army.length,13);
});

test('a failed relief force neither resets the siege clock nor permits a last-turn dispatch',()=>{
 const s=game(),order={...raid,mission:'relief',site:'outpost',indices:[0,1]};
 advanceWar(s);advanceWar(s);advanceWar(s);
 assert.ok(dispatchGeneral(s,order,true));
 assert.match(advanceWar(s),/Repulsed/);
 assert.equal(s.war.threat.left,1);
 assert.equal(dispatchGeneral(s,order,true),false);
 assert.equal(s.army.length,12);
 assert.equal(s.gold,480);
});
