import {hydrateEconomy} from './economy.js';
import {hydrateLedger} from './ledger.js';
import {hydrateMercenaries} from './mercenaries.js';
import {hydrateIncursions} from './incursions.js';
import {hydrateThrone} from './throne.js';
import {hydrateRebellion} from './rebellion.js';
import {hydrateSuccession} from './succession.js';
import {hydrateGenerals} from './generals.js';
import {hydrateGovernors} from './governors.js';
import {hydrateIntrigue} from './intrigue.js';
import {hydrateCapital} from './capitals.js';
import {hydrateRivals} from './rivalries.js';
import {hydrateDiplomacy} from './diplomacy.js';
import {hydrateOaths} from './oaths.js';
import {hydrateWar} from './warfare.js';
import {hydrateKingdom} from './kingdom.js';
import {FORTS} from './forts.js';
import {hydrateOfficers} from './officers.js';
import {hydrateGarrison} from './dominion.js';
import {hydrateLegendary} from './legendary.js';
import {hydrateClass} from './classes.js';
import {hydrateChronicle} from './chronicle.js';
import {hydrateEquipment} from './equipment.js';
export const ATTRIBUTES={STR:'Melee damage +3',DEX:'Movement +4; attack recovery -2%',VIT:'Maximum health +12',INT:'Sweep damage +5',WIS:'Rally healing +4; ability recovery -2%'};
export const DRAUGHT_PRICE=25;
export const INVENTORY_CAP=60;
export const POTIONS={
  potion:{name:'Healing Draught',value:20,stat:'hp',max:'max',restore:80,description:'Restore up to 80 HP in battle.'},
  mana:{name:'Mana Draught',value:20,stat:'mp',max:'maxMp',restore:50,description:'Restore up to 50 MP in battle.'}
};
export const ITEMS={
  jade:{name:'Jade Fragment',value:12,description:'Recovered from an old battlefield. Sell at a town market.'},
  steel:{name:'Tempered Steel',value:18,description:'A useful smithing salvage. Trade it for gold.'},
  ...POTIONS
};
export const QUESTS=[
 {id:'greenroad',board:'greenmere',target:'elderwood',name:'The Gatherers’ Road',text:'Free both trapped herbalists and clear the Elderwood raiders. Report to Greenmere.',reward:55},
 {id:'pearlpass',board:'pearlport',target:'highpass',name:'Salt for the Snowbound',text:'Clear Highpass Shrine so Pearlport’s salt caravans can reach the northern villages. Return to Pearlport.',reward:60},
 {id:'pass',board:'snowcastle',target:'highpass',name:'The Broken Pass',text:'Clear raiders from Highpass Shrine and report to Wintercrown Castle.',reward:65},
 {id:'ashveil',board:'cinderford',target:'ashgrove',name:'Smoke on the Forest Road',text:'Destroy both healing totems and defeat the Ashveil raiders. Return to Cinderford before marching toward the volcano.',reward:70},
 {id:'briar',board:'home',target:'hunt',name:'Raiders in the Briar',text:'Clear the forest raiders and report to Crown Hall.',reward:45},
 {id:'elder',board:'mossford',target:'elderwood',name:'The Elderwood Watch',text:'Free both trapped herbalists and defeat the Elderwood raiders. Return to Mossford.',reward:65},
 {id:'relic',board:'port',target:'ruins',name:'The Lost Harbor Cargo',text:'Defeat the Moonwell guards, approach the marked cargo and press F to recover it. Return to Tideharbor.',reward:70},
 {id:'crossing',board:'sunspire',target:'outpost',name:'Secure the Crossing',text:'Capture Reedwatch. Report to Sunspire Castle.',reward:90},
 {id:'jade',board:'eastport',target:'jadeforest',name:'Shadows of Jadefall',text:'Defeat Varric the Thorn and his Jadefall war camp. Bring a reinforced warband, then return to Eastwatch Port.',reward:80},
 {id:'river',board:'outpost',target:'jadeforest',name:'Patrol the Eastern Road',text:'Clear Jadefall and return to Reedwatch.',reward:60},
 {id:'peace',board:'keep',target:'ruins',name:'Peace in the Marches',text:'Clear the Moonwell raiders and report to the captured keep.',reward:75},
 {id:'rimewall',board:'snowcastle',target:'rimewall',name:'Shatter the Ice Gate',text:'Seize Rimewall and open the northern road to Ashfang Keep. Return to Wintercrown Castle.',reward:95},
 {id:'thornhold',board:'mossford',target:'thornhold',name:'The Briar Banner',text:'Breach the living walls of Thornhold and claim the road to Crownhaven. Report to Mossford.',reward:85},
 {id:'crown',board:'frostford',target:'keep',name:'Break the Ashfang Banner',text:'Defeat Lord Ashfang and conquer his volcanic keep after taking Reedwatch. Return to Frostford.',reward:120}
];
export function hydrateAdventure(s){
 s.claims=Object.keys(FORTS).filter(id=>s.owned?.includes(id)||(Array.isArray(s.claims)&&s.claims.includes(id)));
 hydrateKingdom(s);hydrateWar(s);hydrateDiplomacy(s);hydrateRivals(s);
 hydrateEquipment(s);hydrateChronicle(s);hydrateClass(s);hydrateLegendary(s);
 s.attributes=Object.fromEntries(Object.keys(ATTRIBUTES).map(k=>[k,Number.isInteger(s.attributes?.[k])&&s.attributes[k]>=0&&s.attributes[k]<=50?s.attributes[k]:0]));
 s.spentPoints=Object.values(s.attributes).reduce((a,b)=>a+b,0);
 if(s.spentPoints>2*(s.level-1)){s.attributes=Object.fromEntries(Object.keys(ATTRIBUTES).map(k=>[k,0]));s.spentPoints=0;}
 s.inventory=Array.isArray(s.inventory)?s.inventory.filter(i=>typeof i==='string'&&Object.hasOwn(ITEMS,i)).slice(0,INVENTORY_CAP):[];
 s.quests=Object.fromEntries(QUESTS.filter(q=>['active','ready','completed'].includes(s.quests?.[q.id])).map(q=>[q.id,s.quests[q.id]]));
 for(const q of QUESTS)if(s.quests[q.id]==='active'&&conquestSatisfied(s,q))s.quests[q.id]='ready';
 hydrateOfficers(s);hydrateOaths(s);hydrateGarrison(s);
 hydrateGenerals(s);hydrateGovernors(s);hydrateIntrigue(s);hydrateCapital(s);
 hydrateRebellion(s);hydrateSuccession(s);hydrateThrone(s);
 hydrateEconomy(s);hydrateMercenaries(s);hydrateIncursions(s);hydrateLedger(s);
 s.location=typeof s.location==='string'?s.location:'home';return s;
}
export function points(s){return Math.max(0,2*(s.level-1)-(s.spentPoints??0));}
export function allocate(s,key){if(!Object.hasOwn(ATTRIBUTES,key)||points(s)<1||s.attributes[key]>=50)return false;s.attributes[key]++;s.spentPoints++;return true;}
export function conquestSatisfied(s,q){return ['outpost','keep','rimewall','thornhold'].includes(q.target)&&(s.owned.includes(q.target)||!!s.claims?.includes(q.target));}
export function acceptQuest(s,id,location){const q=QUESTS.find(q=>q.id===id);if(!q||q.board!==location||s.quests[id])return false;const already=conquestSatisfied(s,q);if(!already&&Object.values(s.quests).filter(v=>v==='active').length>=3)return false;s.quests[id]=already?'ready':'active';return true;}
export function markQuestVictory(s,target){for(const q of QUESTS)if(q.target===target&&s.quests[q.id]==='active')s.quests[q.id]='ready';}
export function claimQuest(s,id,location){const q=QUESTS.find(q=>q.id===id);if(!q||q.board!==location||s.quests[id]!=='ready')return false;s.quests[id]='completed';s.gold+=q.reward;return true;}
export function lootBattle(s,site){const loot=site==='keep'?['steel','jade','potion']:['jade',site==='hunt'?'potion':'steel'];const added=loot.slice(0,Math.max(0,INVENTORY_CAP-s.inventory.length));s.inventory.push(...added);return added;}
export function sellItem(s,index){const item=s.inventory[index];if(!ITEMS[item])return false;s.gold+=ITEMS[item].value;s.inventory.splice(index,1);return true;}
// Existing campaigns and the original quick-heal action use "potion".
export function canUsePotion(s,b,id='potion'){
  const hero=b?.hero;
  if(!hero||b.result||!(hero.hp>0)||!Object.hasOwn(POTIONS,id)||!s.inventory.includes(id))return false;
  const {stat,max}=POTIONS[id];
  return Number.isFinite(hero[stat])&&Number.isFinite(hero[max])&&hero[stat]<hero[max];
}

export function usePotion(s,b,id='potion'){
  if(!canUsePotion(s,b,id))return false;
  const {stat,max,restore}=POTIONS[id],hero=b.hero;
  const amount=Math.min(restore,hero[max]-hero[stat]);
  hero[stat]+=amount;
  s.inventory.splice(s.inventory.indexOf(id),1);
  b.effects?.push({potionFx:id,x:hero.x,y:hero.y,amount,life:.75,duration:.75});
  return true;
}

export function buyDraught(s,inSettlement,id='potion'){
  if(!inSettlement||typeof id!=='string'||!Object.hasOwn(POTIONS,id))return false;
  if(s.gold<DRAUGHT_PRICE||s.inventory.length>=INVENTORY_CAP)return false;
  s.gold-=DRAUGHT_PRICE;
  s.inventory.push(id);
  return true;
}

export function abandonQuest(s,id){if(s.quests[id]!=='active')return false;delete s.quests[id];s.journal='Contract abandoned without payment. You can take it again at its issuing settlement.';return true;}
