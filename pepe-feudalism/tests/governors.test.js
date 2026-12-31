import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {hydrateOfficers,appointOfficer,loyaltyFor} from '../officers.js';
import {hydrateDiplomacy} from '../diplomacy.js';
import {hydrateIntrigue,tickIntrigue} from '../intrigue.js';
import {FORTS} from '../forts.js';
import {
 appointGovernor,issueEdict,recallGovernor,governorAt,governorSeat,
 governorIncome,governorDefense,hydrateGovernors,tickGovernors
} from '../governors.js';

const leaders=['outpost','highpass','jadeforest','keep'];
function court(patch={}){
 const s={...newCampaign(),owned:['home',...Object.keys(FORTS)],officers:[...leaders],
  legends:['crescentsaber','wildscepter'],...patch};
 hydrateOfficers(s);
 hydrateDiplomacy(s);
 hydrateGovernors(s);
 hydrateIntrigue(s);
 return s;
}

test('only commissioned reserves can be appointed in a settlement',()=>{
 const s=court({officer:'keep',expeditions:[{id:'highpass'}],intrigue:{disgrace:{jadeforest:2}}});
 for(const id of ['keep','highpass','jadeforest','stranger','constructor'])assert.equal(appointGovernor(s,'rimewall',id,true),false,id);
 assert.equal(appointGovernor(s,'home','outpost',true),false);
 assert.equal(appointGovernor(s,'rimewall','outpost'),false);
 assert.ok(appointGovernor(s,'rimewall','outpost',true));
 assert.equal(governorAt(s,'rimewall'),'outpost');
 assert.equal(governorSeat(s,'outpost'),'rimewall');
 assert.equal(appointGovernor(s,'keep','outpost',true),false);
 assert.equal(appointOfficer(s,'outpost',true),false);
 assert.equal(issueEdict(s,'rimewall','levy'),false);
 assert.equal(issueEdict(s,'rimewall','constructor',true),false);
 assert.equal(recallGovernor(s,'rimewall'),false);
 assert.ok(recallGovernor(s,'rimewall',true));
 assert.equal(governorSeat(s,'outpost'),null);
 assert.ok(appointOfficer(s,'outpost',true));
});

test('each governor applies a distinct specialty to only their post',()=>{
 const s=court(),gold=s.gold;
 for(const [i,site] of Object.keys(FORTS).entries())assert.ok(appointGovernor(s,site,leaders[i],true));
 assert.equal(governorIncome(s),6);
 assert.equal(governorDefense(s,'outpost'),105);
 assert.equal(governorDefense(s,'rimewall'),75);
 assert.equal(governorDefense(s,'home'),0);
 assert.ok(issueEdict(s,'outpost','levy',true));
 assert.equal(governorDefense(s,'outpost'),30);
 assert.equal(governorIncome(s),24);
 assert.ok(issueEdict(s,'thornhold','embassy',true));
 tickGovernors(s);
 assert.equal(s.gold,gold);
 assert.equal(loyaltyFor(s,'outpost').score,42);
 assert.equal(s.diplomacy.outpost.standing,-3);
 assert.equal(s.diplomacy.thornhold.standing,6);
 assert.equal(loyaltyFor(s,'highpass').score,53);
 assert.equal(loyaltyFor(s,'jadeforest').score,52);
 assert.equal(loyaltyFor(s,'keep').score,50);
});

test('a levy can trigger a plot and recall quashes it even after reappointment',()=>{
 const s=court();
 appointGovernor(s,'outpost','outpost',true);
 issueEdict(s,'outpost','levy',true);
 for(let turn=0;turn<3;turn++){tickGovernors(s);tickIntrigue(s);}
 assert.equal(loyaltyFor(s,'outpost').score,26);
 assert.equal(s.intrigue.plot.kind,'governor');
 assert.ok(recallGovernor(s,'outpost',true));
 assert.equal(s.intrigue.plot,null);
 assert.ok(appointGovernor(s,'outpost','outpost',true));
 assert.equal(s.governors.outpost.edict,'walls');
 issueEdict(s,'outpost','embassy',true);
 for(let turn=0;turn<2;turn++){tickGovernors(s);tickIntrigue(s);}
 assert.equal(s.intrigue.plot,null);
 assert.equal(loyaltyFor(s,'outpost').score,32);
});

test('loss removes effects and a recapture does not silently reinstate a governor',()=>{
 const s=court();
 appointGovernor(s,'outpost','keep',true);
 s.owned.splice(s.owned.indexOf('outpost'),1);
 assert.equal(governorIncome(s),0);
 assert.equal(governorDefense(s,'outpost'),0);
 assert.match(tickGovernors(s),/withdrew/);
 assert.deepEqual(s.governors,{});
 s.owned.push('outpost');
 assert.equal(governorAt(s,'outpost'),null);
 assert.ok(appointOfficer(s,'keep',true));
});

test('legacy or conflicting seat data does not duplicate a duty or resurrect a fallen fort',()=>{
 assert.deepEqual(court().governors,{});
 const s=court({governors:{
  outpost:{id:'keep',edict:'levy',bonus:9999},thornhold:{id:'keep',edict:'walls'},
  keep:{id:'jadeforest',edict:'invalid'},rimewall:{id:'intruder'},home:{id:'outpost'}
 }});
 assert.deepEqual(s.governors,{outpost:{id:'keep',edict:'levy'},keep:{id:'jadeforest',edict:'walls'}});
 const clone=JSON.parse(JSON.stringify(s));
 hydrateGovernors(clone);
 assert.deepEqual(clone.governors,s.governors);
 clone.officer='keep';
 clone.expeditions=[{id:'jadeforest'}];
 hydrateGovernors(clone);
 assert.deepEqual(clone.governors,{});
 assert.deepEqual(court({owned:['home'],governors:s.governors}).governors,{});
 assert.deepEqual(court({officers:['outpost'],governors:s.governors}).governors,{});
 assert.deepEqual(court({governors:s.governors,intrigue:{disgrace:{keep:1}}}).governors,{keep:{id:'jadeforest',edict:'walls'}});
});
