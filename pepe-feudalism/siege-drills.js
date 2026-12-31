import {configureDefense,defenseReport} from './defense.js';
import {newCampaign} from './campaign.js';
import {hydrateAdventure} from './adventure.js';
import {createBattle} from './combat.js';
import {configureEncounter} from './encounters.js';
import {configureSiege,siegeReport} from './siege.js';
import {OFFICERS} from './officers.js';
import {FORTS} from './forts.js';
import {trialSet} from './legendary.js';
import {kits} from './class-kit.js';
import {ELITES} from './elite-regiments.js';

export const drillOrigins=['home','outpost','port','snowcastle','cinderford','mossford','sunspire'];
export const drillDefaults={mode:'attack',site:'outpost',classId:'vanguard',origin:'snowcastle',officer:'highpass',specialists:'ordinary'};

const troops=['guard','spearman','guard','archer','guard','archer','guard','spearman','archer','archer','spearman','holyMage'];

// Preserve the front and rear lines, the Sunspire healer and the 12-unit
// limit. A mixed formation takes the first seat from each specialty.
const slots={outpost:[1,7,10],highpass:[3,5,8],jadeforest:[8,9,5],keep:[0,2,4]};
export function drillRoster(origin,specialists='ordinary'){
 const army=[...troops],armyOrigins=troops.map(type=>type==='holyMage'?'sunspire':origin);
 const borrowed=[];
 if(specialists==='ordinary')return {army,armyOrigins,borrowed};
 if(typeof specialists!=='string'||(specialists!=='mixed'&&!Object.hasOwn(slots,specialists)))return null;
 for(const id of specialists==='mixed'?Object.keys(slots):[specialists]){
  const seats=specialists==='mixed'?slots[id].slice(0,1):slots[id];
  borrowed.push({id,count:seats.length});
  for(const i of seats){
   army[i]=ELITES[id].base;
   armyOrigins[i]=ELITES[id].origin;
  }
 }
 return {army,armyOrigins,borrowed};
}

// A fresh loan keeps practice consumables, deployment, kills and equipment
// completely separate from the player's campaign and their class training.
export function siegeDrill({site,classId,origin,officer,mode='attack',specialists}){
 if(!['attack','defend','veteran'].includes(mode))return null;
 if(!Object.hasOwn(FORTS,site)||!Object.hasOwn(kits,classId)||!drillOrigins.includes(origin))return null;
 if((officer===site&&mode==='attack')||officer!==null&&!Object.hasOwn(OFFICERS,officer))return null;
 const roster=drillRoster(origin,specialists);
 if(!roster)return null;
 const loan=trialSet(classId,3);
 if(officer&&!loan.legends.includes(OFFICERS[officer].relic))loan.legends.push(OFFICERS[officer].relic);
 const player=hydrateAdventure({...newCampaign(),...loan,level:6,wins:10,branch:1,ascension:1,augment:1,
  classLook:true,officers:officer?[officer]:[],officer,army:roster.army,armyXp:roster.army.map(()=>1),
  armyOrigins:roster.armyOrigins,
  inventory:['potion','potion','mana','mana']});
 player.armor=kits[classId].armor;
 player.weapon={vanguard:'mace',tideblade:'sword',warden:'spear'}[classId];
 const b=createBattle(player,site);
 b.destination=site;
 b.environment=siegeEnvironment(site);
 if(mode==='attack'){
  configureEncounter(b,site);
  configureSiege(b,site);
 }else{
  player.war.threat={strength:mode==='veteran'?2:1};
  configureDefense(b,player,site);
 }
 b.practice={siege:true,player,id:classId,used:[],trainingG:true};
 return b;
}
export function siegeEnvironment(id){
 return {rimewall:'winter',keep:'volcanic',thornhold:'forest',outpost:'field'}[id];
}
export function drillReport(b){
 if(!b.practice?.siege)return '';
 const outcome=b.result==='victory'?'Victory':b.result==='defeat'?'Defeat':'Practice ended';
 return [FORTS[b.destination].name+' · '+outcome,b.defense?defenseReport(b):siegeReport(b),
  b.officer?OFFICERS[b.officer.id].spell+' × '+b.officer.casts:'',
  'Campaign unchanged'].filter(Boolean).join(' · ');
}
