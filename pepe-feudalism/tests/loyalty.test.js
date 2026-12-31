import test from 'node:test';
import assert from 'node:assert/strict';
import {newCampaign} from '../campaign.js';
import {createBattle} from '../combat.js';
import {configureEncounter} from '../encounters.js';
import {configureSiege} from '../siege.js';
import {hydrateOfficers,appointOfficer,advanceOfficer,commendOfficer,loyaltyFor,officerLoss,
  stepOfficer,OFFICER_SEATS,OFFICERS} from '../officers.js';

const reload=state=>hydrateOfficers(JSON.parse(JSON.stringify(state)));
function company(id='outpost'){
  const state=hydrateOfficers({...newCampaign(),gold:1000,legends:[OFFICERS[id].relic]});
  assert.ok(appointOfficer(state,id,true));
  return state;
}

test('legacy commissions keep their rank and start at steady loyalty after losing a captured fort',()=>{
  const state=reload({...newCampaign(),claims:['outpost'],officers:['outpost','keep'],officer:'outpost',
    officerWins:{outpost:5},officerLoyalty:{keep:{score:100,commended:true}}});
  assert.deepEqual(state.officers,['outpost']);
  assert.equal(state.officerWins.outpost,5);
  assert.deepEqual(state.officerLoyalty,{outpost:{score:50,commended:false}});
  assert.match(officerLoss(state,'outpost'),/30 .*Shaken/);
  const officer=createBattle(reload(state),'hunt').officer;
  assert.equal(officer.rank,3);
  assert.equal(officer.power,29);
  state.officerLoyalty.outpost={score:'25',commended:'false'};
  assert.deepEqual(reload(state).officerLoyalty.outpost,{score:50,commended:false});
});

test('only the officer linked to a fallen fort loses loyalty, including in reserve',()=>{
  const state=company();
  for(const id of ['highpass','jadeforest','keep']){
    state.legends.push(OFFICERS[id].relic);
    assert.ok(appointOfficer(state,id,true));
  }
  assert.equal(officerLoss(state,'home'),'');
  for(const [id,site] of Object.entries(OFFICER_SEATS)){
    assert.equal(loyaltyFor(state,id).score,50);
    assert.match(officerLoss(state,site),/\(-20\)/);
    assert.equal(loyaltyFor(state,id).score,30);
    for(let i=0;i<3;i++)officerLoss(state,site);
    assert.equal(loyaltyFor(state,id).score,0);
  }
  assert.equal(reload(state).officer,'keep');
  assert.equal(reload(state).officers.length,4);
});

test('commendations cost actual gold and reopen on a serving win, never by rotating officers or practicing',()=>{
  const s=company('keep');
  const b=createBattle(s,'hunt');
  assert.equal(commendOfficer(s,'keep',false),false);
  assert.equal(commendOfficer(s,'highpass',true),false);
  s.gold=39;
  assert.equal(commendOfficer(s,'keep',true),false);
  s.gold=80;
  assert.equal(commendOfficer(s,'keep',true),true);
  assert.equal(s.gold,40);
  assert.equal(loyaltyFor(s,'keep').score,65);
  appointOfficer(s,'keep',true);appointOfficer(s,'keep',true);
  assert.equal(commendOfficer(reload(s),'keep',true),false);
  for(const props of [{practice:{defense:true}},{result:'defeat'},{commander:{id:'keep'}}]){
    assert.equal(advanceOfficer(s,{...b,...props}),'');
    assert.equal(commendOfficer(s,'keep',true),false);
  }
  assert.match(advanceOfficer(s,b),/Loyalty 70 \(\+5\)/);
  assert.ok(commendOfficer(s,'keep',true));
  assert.equal(s.gold,0);
  assert.equal(loyaltyFor(s,'keep').tier,'Sworn');
  assert.match(advanceOfficer(s,{...b,defense:{}}),/Loyalty 100 \(\+15\)/);
  s.gold=80;
  assert.equal(commendOfficer(s,'keep',true),false);
  assert.equal(s.gold,80);
});

test('an unpaid defense can restore loyalty, and spell power updates on the next battle',()=>{
  const s=company('jadeforest');
  s.gold=0;
  officerLoss(s,'thornhold');
  for(const [level,power] of [[30,18],[45,22],[60,22],[75,22],[90,26]]){
    // Hold rank constant to isolate the modifier on an actual Grove Pact heal.
    s.officerWins.jadeforest=0;
    const b=createBattle(s,'hunt');
    b.hero.hp-=90;
    stepOfficer(b,3,()=>assert.fail());
    assert.equal(b.officer.loyalty.score,level);
    assert.equal(b.hero.hp,b.hero.max-90+power);
    advanceOfficer(s,{...b,defense:{}});
    assert.equal(b.officer.power,power);
  }
  assert.equal(s.gold,0);
  assert.equal(loyaltyFor(s,'jadeforest').score,100);
});

test('a former rival sits out a hostile recapture even during the outer gate phase',()=>{
  const s=company();
  const b=createBattle(s,'outpost');
  b.destination='outpost';
  configureEncounter(b,'outpost');
  assert.ok(configureSiege(b,'outpost'));
  stepOfficer(b,7,()=>assert.fail());
  assert.equal(b.officer.casts,0);
  assert.equal(advanceOfficer(s,b),'');
  assert.equal(loyaltyFor(s,'outpost').score,50);
});
