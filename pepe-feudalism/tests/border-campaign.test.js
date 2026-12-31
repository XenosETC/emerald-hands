import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign,migrateSave,canMarch} from '../campaign.js';
import {hydrateAdventure} from '../adventure.js';
import {changePost} from '../dominion.js';
import {advanceWar} from '../warfare.js';
import {borderBattle} from '../border-battle.js';
import {frontBattle} from '../war-battles.js';
import {negotiate} from '../diplomacy.js';
import {mediate} from '../mediation.js';
import {createBattle,stepBattle} from '../combat.js';
import {resolveBattle} from '../battle-outcome.js';
import {ELITES,recruitElite} from '../elites.js';
import {eliteStrike} from '../elite-regiments.js';
import {armySummary} from '../army-summary.js';

const load=s=>hydrateAdventure(migrateSave(JSON.parse(JSON.stringify(s))));
const game=patch=>hydrateAdventure({...newCampaign(),owned:['home','outpost'],gold:900,...patch});
const ids=Object.keys(ELITES);
const elites=()=>game({army:[],armyOrigins:[],armyXp:[],officers:ids,claims:['outpost','keep'],legends:['crescentsaber','wildscepter'],
 oaths:Object.fromEntries(ids.map(id=>[id,5]))});

test('truce protects both sides and the alliance bonus ends after its last full turn',()=>{
 const s=game({diplomacy:{rimewall:{standing:50}}});
 assert.ok(negotiate(s,'rimewall','truce',true));
 assert.equal(canMarch(s,'rimewall'),false);
 assert.ok(negotiate(s,'rimewall','alliance',true));
 advanceWar(s);
 assert.equal(borderBattle(s,'thornhold'),null);
 assert.ok(borderBattle(s,'rimewall'));
 const before=armySummary(s).health;
 const muster=createBattle(s,'hunt');
 assert.equal(before,muster.units.filter(u=>!u.hero&&!u.team).reduce((sum,u)=>sum+u.max,0));
 for(let i=0;i<7;i++)advanceWar(s);
 assert.equal(armySummary(s).health,before-15*s.army.length);
 assert.ok(canMarch(s,'rimewall'));
});

test('mediation costs one turn with no battle rewards, and cannot bypass a last stand',()=>{
 const s=game({});
 advanceWar(s);
 assert.equal(mediate(s,true),false);
 assert.ok(negotiate(s,'rimewall','envoy',true));
 const saved=load(s);
 saved.war.threat={site:'outpost',left:1,total:3,strength:1};
 assert.equal(mediate(saved,true),false);
 assert.equal(mediate(s,false),false);
 const stale=borderBattle(s,'thornhold');
 const before=s.gold;
 assert.equal(mediate(s,true),true);
 assert.equal(mediate(s,true),false);
 assert.equal(resolveBattle(s,stale,true),null);
 assert.equal(s.gold,before-55);
 assert.equal(s.wins,0);
 assert.equal(s.war.turn,2);
 assert.equal(s.rivals.owners.wood,'thornhold');
 assert.equal(s.diplomacy.thornhold.standing,5);
 assert.deepEqual(load(s).rivals,s.rivals);
});

test('captured camps supply the next invasion, frozen at dispatch through changes of control',()=>{
 const s=game({owned:['home','rimewall'],diplomacy:{rimewall:{pact:'truce',turns:4}}});
 for(let i=0;i<5;i++)advanceWar(s);
 assert.equal(s.rivals.owners.wood,'rimewall');
 assert.ok(s.war.threat.reinforced);
 s.rivals.owners.wood='thornhold';
 const retained=load(s);
 const road=frontBattle(retained,'intercept');
 assert.equal(road.enemyReserves.length,5);
 const gate=frontBattle(retained,'defend');
 assert.equal(gate.units.filter(u=>u.team&&!u.structure).length,4);
});

test('elite contracts remain gated and trained specialists survive posting and a battle',()=>{
 const s=elites();
 assert.equal(recruitElite(s,'outpost',false),false);
 assert.equal(recruitElite(game({}),'outpost',true),false);
 const treasury=s.gold;
 for(const id of ids)assert.ok(recruitElite(s,id,true),id);
 assert.equal(s.gold,treasury-Object.values(ELITES).reduce((sum,e)=>sum+e.cost,0));
 s.armyXp[0]=2;
 assert.ok(changePost(s,'outpost','station',true,0));
 const saved=load(s);
 assert.ok(changePost(saved,'outpost','recall',true));
 const b=createBattle(saved,'hunt');b.destination='hunt';
 const pike=b.units.find(u=>u.elite==='outpost');
 assert.equal(pike.armorReduction,3);
 assert.equal(pike.range,114);
 assert.equal(pike.xp,2);
 const report=resolveBattle(saved,b,true);
 assert.equal(report.roll.length,4);
 assert.ok(report.roll.some(row=>row.name==='Heron Phalanx'&&row.ranks[0].name==='Elite'));
 assert.deepEqual(load(saved).armyOrigins,saved.armyOrigins);
});

test('frost, ash and orchid effects apply only at the intended ranges and cadence',()=>{
 const s=elites();
 for(const id of ids)recruitElite(s,id,true);
 const b=createBattle(s,'hunt');
 const [archer,blade,healer]=['highpass','keep','jadeforest'].map(id=>b.units.find(u=>u.elite===id));
 const foes=b.units.filter(u=>u.team===1);
 const damage=(b,u,t,n)=>t.hp-=n;
 for(let i=0;i<2;i++)eliteStrike(b,archer,foes[0],damage);
 assert.ok(!foes[0].stagger);
 eliteStrike(b,archer,foes[0],damage);
 assert.equal(foes[0].stagger,1);
 foes.forEach((u,i)=>Object.assign(u,{x:800+30*i,y:400}));
 for(let i=0;i<3;i++)eliteStrike(b,blade,foes[0],damage);
 assert.deepEqual(foes.map(u=>u.max-u.hp),[0,14,14,0,0]);
 healer.x=b.hero.x-210;healer.y=b.hero.y;b.hero.hp-=50;
 stepBattle(b,1/60);
 assert.equal(b.hero.max-b.hero.hp,26);
 assert.equal(healer.healCd,4);
});
