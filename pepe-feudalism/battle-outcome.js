import {settleMercenary} from './mercenaries.js';
import {currentIncursion,resolveIncursion} from './incursions.js';
import {currentRebel,resolveRebellion} from './rebellion.js';
import {currentThrone,settleThrone,LAST_STAGE} from './throne.js';
import {governorIncome} from './governors.js';
import {capitalIncome} from './capitals.js';
import {currentBorder,settleBorder} from './border-battle.js';
import {LANDS} from './rivalries.js';
import {advanceOaths} from './oaths.js';
import {changeStanding} from './diplomacy.js';
import {advanceWar,resolveFront,occupied} from './warfare.js';
import {defenseReport} from './defense.js';
import {kingdomIncome} from './kingdom.js';
import {advanceOfficer,officerName,officerAvailable} from './officers.js';
import {siegeReport} from './siege.js';
import {FORTS,heldForts} from './forts.js';
import {garrisonIncome} from './dominion.js';
import {commanderReport} from './commanders.js';
import {WEAPONS,settle} from './campaign.js';
import {QUESTS,markQuestVictory,lootBattle} from './adventure.js';
import {ARMOR,SHIELDS,awardArmor,awardEquipment} from './equipment.js';
import {awardWeapon} from './gear-progression.js';
import {recordBattle} from './chronicle.js';
import {missionReport} from './missions.js';
import {battleRoll} from './battle-roll.js';
import {ENCOUNTERS} from './encounters.js';
import {FORD} from './exploration.js';
import {NODES} from './world-data.js';
import {MANTLES,advanceMantle,LEGENDS,awardLegends,advanceWeapon} from './legendary.js';
import {CLASS_LEVELS} from './classes.js';

// Field fights use hunt rules for casualties, experience and loot. Their
// results never claim a town, a contract target or a regional equipment drop.
export function resolveBattle(state,battle,won){
  if(battle.practice)return null;
  const {destination,fieldEvent,site}=battle;
  const front=!battle.incursion&&!!(battle.defense||battle.interception);
  if(battle.incursion&&!currentIncursion(state,battle))return null;
  if(battle.border&&!currentBorder(state,battle))return null;
  if(battle.rebellion&&!currentRebel(state,battle))return null;
  if(battle.throne&&!currentThrone(state,battle))return null;
  const expedition=front||battle.incursion||battle.border||battle.rebellion||battle.throne;
  const retake=occupied(state,destination);
  if(front&&state.war?.threat?.site!==destination)return null;
  const units=[...battle.units,...(battle.reserves??[])].filter(u=>!u.volunteer);
  const survivors=units.filter(u=>!u.hero&&u.team===0&&u.hp>0);
  const before=state.gold,oldLevel=state.level;
  const newlyReady=won&&!fieldEvent&&!expedition
    ? QUESTS.filter(q=>q.target===destination&&state.quests[q.id]==='active') : [];
  const summary={
    won,mission:missionReport(battle,won),
    name:battle.throne?battle.throne.title:(battle.rebellion||battle.incursion)?battle.encounter:battle.border?LANDS[battle.border.land].name:fieldEvent?ENCOUNTERS[destination].name:NODES.find(n=>n.id===destination).name,
    survivors:survivors.length,losses:state.army.length-survivors.length,
    promotions:won?survivors.filter(u=>u.xp<3&&!u.reserve).length:0
  };
  if(battle.commander||battle.throne)summary.spells=commanderReport(battle.commander??battle.throne);
  if(battle.breach||battle.siege)summary.siege=siegeReport(battle);
  if(battle.defense)summary.defense=defenseReport(battle);
  const commission=officerName(destination)&&!officerAvailable(state,destination);
  const settled=settle(state,expedition?'hunt':site,won,survivors,!fieldEvent&&!expedition);
  if(won){
    // Count the weapon carried into battle, before awarding any new relic.
    const evolution=settled&&advanceWeapon(state);
    if(evolution)summary.evolution=evolution;
    const armor=settled&&advanceMantle(state);
    if(armor)summary.armorEvolution=armor;
    const officer=settled&&advanceOfficer(state,battle);
    if(officer)summary.officer=officer;
    const oath=settled&&advanceOaths(state,battle);
    if(oath)summary.oath=oath;
    if(settled){
      summary.trade=kingdomIncome(state);
      summary.governors=governorIncome(state);
      summary.capital=capitalIncome(state);
      state.gold+=summary.trade+summary.governors+summary.capital;
    }
    if(settled&&garrisonIncome(state)){
      summary.tribute=garrisonIncome(state);
      state.gold+=summary.tribute;
    }
    if(!expedition&&settled&&FORTS[site]){
      const penalty=changeStanding(state,site,-10);
      const road=NODES.find(n=>n.id===FORTS[site].road[1]).name;
      summary.conquest=summary.name+' captured · Road to '+road+' opened. Assign a garrison in the War council.';
      if(retake)summary.conquest=summary.name+' reclaimed · Road to '+road+' reopened.'+
        (state.garrison?.[site]?' Your posted soldier is free and back on duty.':'');
      if(penalty)summary.conquest+=' Local standing '+penalty+'.';
    }
    state.gold+=summary.mission?.bonus??0;
    summary.loot=lootBattle(state,site);
    if(!fieldEvent&&!expedition){
      markQuestVictory(state,destination);
      summary.equipment=awardEquipment(state,site);
      summary.armorLoot=awardArmor(state,site);
      summary.weaponLoot=awardWeapon(state,destination);
      summary.legendLoot=awardLegends(state,destination);
      summary.mantleLoot=summary.legendLoot.map(id=>MANTLES[id]?.name).filter(Boolean);
      if(commission&&officerAvailable(state,destination))summary.recruit=officerName(destination);
    }else if(destination===FORD.id){
      state.fordCleared=true;
      summary.roadOpened=true;
    }
  }
  if(settled){
    if(battle.mercenary)summary.mercenary=settleMercenary(state,battle,won);
    if(battle.incursion)summary.incursion=resolveIncursion(state,battle,won);
    if(battle.border)summary.border=settleBorder(state,battle,won);
    if(battle.rebellion)summary.rebellion=resolveRebellion(state,battle,won);
    if(battle.throne)summary.throne=settleThrone(state,battle,won);
    const notice=front?resolveFront(state,battle,won):advanceWar(state);
    if(notice)summary.war=notice;
    if(state.rivals?.battle?.left===3){
      const {land}=state.rivals.battle;
      summary.borderNews='A border war has begun at '+LANDS[land].name+'. Choose a side in War council → Border wars.';
    }
    if(summary.conquest)summary.unified=heldForts(state).length===Object.keys(FORTS).length;
  }
  summary.gold=state.gold-before;
  if(won){
    const objective=summary.roadOpened?'The road to Tideharbor is open. ':
      summary.mission?summary.mission.text+'. ':'';
    state.journal='Victory at '+summary.name+'! '+(summary.gold>=0?'+':'')+summary.gold+' gold. '+objective+summary.survivors+' soldiers returned.';
  }
  summary.roll=battleRoll(units,won);
  summary.quests=newlyReady.map(q=>({name:q.name,reward:q.reward,town:NODES.find(n=>n.id===q.board).name}));
  summary.newPoints=Math.max(0,state.level-oldLevel)*2;
  if(summary.newPoints){
    summary.training={
      [CLASS_LEVELS.branch]:'New branch available. Visit Class training in a settlement to choose your X skill.',
      [CLASS_LEVELS.mastery]:'Mastery unlocked. Improve your Z or X skill in Class training.',
      [CLASS_LEVELS.ascension]:'Ascension unlocked. Visit Class training to choose a new spell for V.',
      [CLASS_LEVELS.both]:'Both masteries unlocked. Train a class to charge your G ultimate in battle.',
      [CLASS_LEVELS.augment]:'Spell augments unlocked. Visit Class training to specialize your V spell.'
    }[state.level];
  }
  summary.keepCaptured=won&&!expedition&&!retake&&destination==='keep';
  summary.campaignComplete=!!(won&&battle.throne&&state.throne.stage===LAST_STAGE);
  if(summary.incursion||summary.throne||summary.rebellion)state.journal=[summary.incursion,summary.throne,summary.rebellion,summary.war].filter(Boolean).join(' ').slice(0,1000);
  const gear=[
    ...(summary.equipment??[]).map(id=>SHIELDS[id].name),
    ...(summary.armorLoot??[]).map(id=>ARMOR[id].name),
    ...(summary.weaponLoot??[]).map(id=>WEAPONS[id].name),
    ...(summary.legendLoot??[]).map(id=>LEGENDS[id].name),
    ...(summary.mantleLoot??[]),
    ...(summary.armorEvolution?.upgraded?[summary.armorEvolution.name]:[]),
    ...(summary.evolution?.upgraded?[summary.evolution.name]:[])
  ];
  recordBattle(state,summary,gear.join(', '));
  return summary;
}
