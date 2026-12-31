import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {hydrateOfficers,loyaltyFor} from '../officers.js';
import {hydrateGovernors,issueEdict,appointGovernor,recallGovernor,tickGovernors} from '../governors.js';
import {hydrateDiplomacy,tickDiplomacy,negotiate,alliedSite} from '../diplomacy.js';
import {activePlot,answerPlot,disgraceReason,goldAtRisk,hydrateIntrigue,intrigueWarning,pardon,tickIntrigue} from '../intrigue.js';

function campaign(extra={}){
 const s={...newCampaign(),gold:300,war:{turn:0},owned:['home','outpost'],claims:['outpost'],
  officers:['outpost'],officerLoyalty:{outpost:{score:36}},governors:{outpost:{id:'outpost',edict:'levy'}},...extra};
 hydrateOfficers(s);
 hydrateGovernors(s);
 hydrateDiplomacy(s);
 hydrateIntrigue(s);
 return s;
}
const ally=()=>campaign({diplomacy:{outpost:{standing:37,pact:'alliance',turns:8}},
 officerLoyalty:{outpost:{score:90}}});
function tick(s){
 s.war.turn++;
 tickGovernors(s);
 const news=tickIntrigue(s);
 tickDiplomacy(s);
 return news;
}

test('the treasury is safe through two warnings and a reload, then the governor deserts',()=>{
 const s=campaign({gold:600});
 const soldiers=structuredClone(s.army);
 assert.match(tick(s),/2 turns left/);
 assert.equal(goldAtRisk(s),100);
 assert.match(tick(s),/1 turn left/);
 assert.equal(s.gold,600);
 const restored=campaign(JSON.parse(JSON.stringify(s)));
 assert.deepEqual(restored.intrigue,s.intrigue);
 assert.match(tick(restored),/100 gold/);
 assert.equal(restored.gold,500);
 assert.equal(activePlot(restored),null);
 assert.deepEqual(restored.governors,{});
 assert.deepEqual(restored.owned,s.owned);
 assert.deepEqual(restored.claims,s.claims);
 assert.deepEqual(restored.army,soldiers);
 assert.deepEqual(restored.officers,['outpost']);
 assert.equal(disgraceReason(restored,'outpost'),'Disgraced for 2 turns');
 assert.equal(appointGovernor(restored,'outpost','outpost',true),false);
 tick(restored);
 assert.equal(disgraceReason(restored,'outpost'),'Disgraced for 1 turn');
 tick(restored);
 assert.equal(disgraceReason(restored,'outpost'),'');
 assert.equal(appointGovernor(restored,'outpost','outpost',true),true);
 assert.equal(activePlot(restored),null);
 assert.match(tick(restored),/2 turns left/);
 assert.equal(restored.gold,500);
});

test('a settlement, recall and a reform are all valid counterplay with separate costs',()=>{
 const s=campaign();
 tick(s);
 assert.equal(answerPlot(s,'settle',false),false);
 assert.equal(answerPlot(s,'truce',true),false);
 assert.equal(answerPlot(s,'settle',true),true);
 assert.equal(answerPlot(s,'settle',true),false);
 assert.equal(s.gold,255);
 assert.equal(loyaltyFor(s,'outpost').score,50);
 assert.equal(s.governors.outpost.edict,'levy');
 assert.equal(tick(s),'');
 const recalled=campaign({gold:0});
 tick(recalled);
 assert.equal(answerPlot(recalled,'settle',true),false);
 assert.equal(answerPlot(recalled,'recall',true),true);
 assert.equal(disgraceReason(recalled,'outpost'),'');
 assert.equal(recalled.gold,0);
 assert.equal(activePlot(recalled),null);
 const reform=campaign();
 tick(reform);
 assert.equal(issueEdict(reform,'outpost','embassy',true),true);
 tick(reform);
 assert.equal(loyaltyFor(reform,'outpost').score,31);
 assert.equal(activePlot(reform),null);
 assert.equal(reform.gold,300);
});

test('an abandoned seat cannot steal and a stale case cannot be paid',()=>{
 const s=campaign();
 tick(s);
 assert.ok(recallGovernor(s,'outpost',true));
 assert.ok(appointGovernor(s,'outpost','outpost',true));
 assert.equal(activePlot(s),null);
 tick(s);
 s.owned=['home'];
 assert.equal(activePlot(s),null);
 assert.equal(answerPlot(s,'settle',true),false);
 tick(s);tick(s);
 assert.equal(s.gold,300);
 assert.deepEqual(s.intrigue.disgrace,{});
});

test('pardon restores service once without inflating loyalty or spending unavailable gold',()=>{
 const s=campaign({gold:100});
 tick(s);tick(s);tick(s);
 assert.equal(s.gold,75);
 const score=loyaltyFor(s,'outpost').score;
 assert.equal(pardon(s,'outpost',false),false);
 assert.equal(pardon(s,'outpost',true),true);
 assert.equal(pardon(s,'outpost',true),false);
 assert.equal(loyaltyFor(s,'outpost').score,score);
 assert.equal(s.gold,40);
 assert.equal(disgraceReason(s,'outpost'),'');
});

test('an ignored allied plot breaks the alliance early and damages standing once',()=>{
 const s=ally();
 assert.match(tick(s),/Iron Herons/);
 assert.equal(activePlot(s).kind,'alliance');
 assert.equal(alliedSite(s),'outpost');
 assert.match(tick(s),/1 turn left/);
 assert.match(tick(s),/betrayed Crown/);
 assert.equal(alliedSite(s),null);
 assert.equal(s.diplomacy.outpost.standing,8);
 assert.equal(s.diplomacy.outpost.turns,0);
 assert.equal(s.gold,300);
 assert.equal(tick(s),'');
 assert.equal(s.diplomacy.outpost.standing,5);
});

test('ordinary envoys, a charter, or a truce can avert an alliance plot',()=>{
 const s=ally();tick(s);
 assert.ok(negotiate(s,'outpost','envoy',true));
 assert.equal(intrigueWarning(s),'');
 tick(s);tick(s);
 assert.equal(alliedSite(s),'outpost');
 assert.equal(s.gold,275);
 const paid=ally();tick(paid);
 assert.ok(answerPlot(paid,'settle',true));
 assert.equal(paid.diplomacy.outpost.standing,50);
 assert.equal(alliedSite(paid),'outpost');
 const truce=ally();tick(truce);
 assert.ok(answerPlot(truce,'truce',true));
 assert.equal(truce.diplomacy.outpost.pact,'truce');
 assert.equal(truce.diplomacy.outpost.turns,4);
 assert.equal(truce.gold,300);
 assert.equal(intrigueWarning(truce),'');
});

test('old saves, bad timers, fabricated officers, and expiring alliances cannot trigger instant theft',()=>{
 const s=campaign({governors:{},officers:[]});
 const legacy=structuredClone(s);
 delete legacy.intrigue;
 for(let i=0;i<20;i++)assert.equal(tick(legacy),'');
 assert.deepEqual(legacy.intrigue,{plot:null,disgrace:{},log:[]});
 const cases=campaign({intrigue:{plot:{kind:'governor',site:'outpost',id:'outpost',left:0},
  disgrace:{highpass:2,outpost:99},log:[7,'x'.repeat(500),...Array(20).fill('Safe')]}});
 assert.equal(activePlot(cases),null);
 assert.deepEqual(cases.intrigue.disgrace,{});
 assert.equal(cases.intrigue.log.length,6);
 tick(cases);
 assert.equal(cases.gold,300);
 assert.equal(activePlot(cases).left,2);
 const fading=ally();
 fading.diplomacy.outpost.turns=3;
 tick(fading);
 assert.equal(activePlot(fading),null);
});
