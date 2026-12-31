import {ELITES,eliteRegion,eliteId,trainElite} from './elite-regiments.js';
// Soldiers retain their home regiment through promotions and transfers.
export const REGIMENTS={
 river:{name:'Reedwatch Garrison',color:'#a4b677',names:['Reedwatch Pikeman','River Bowman','River Guard'],kit:'Reed cloaks, marsh leather and bronze river shields.'},
 crown:{name:'Emerald Crown',color:'#d4b457',names:['Reed Spearman','Marsh Archer','Crown Guard'],kit:'Reed spears, marsh bows and gilded shields.'},
 coast:{name:'Harbor Watch',color:'#67c4cf',names:['Harbor Pikeman','Coast Bowman','Tide Guard'],kit:'Boarding pikes, sea bows and blue harbor livery.'},
 winter:{name:'Winter Watch',color:'#d9edf4',names:['Frost Spearman','Snow Ranger','Winter Sentinel'],kit:'Fur-lined armor, pale cloaks and cold-weather weapons.'},
 frontier:{name:'Cinder Legion',color:'#e49651',names:['Cinder Pikeman','Ash Ranger','Basalt Guard'],kit:'Ash-colored armor, ember sashes and basalt shields.'},
 jade:{name:'Jade March',color:'#88bd76',names:['Jade Spearman','Grove Archer','Jade Sentinel'],kit:'Forest-green livery and jade-trimmed armor.'},
 sun:{name:'Sunspire Order',color:'#edcf80',names:['Sunspire Lancer','Dawn Bowman','Sun Guard'],kit:'Golden crests and sun-colored standards.'}
};
export function regimentAt(id){
  const region=eliteRegion(id);
  if(region)return region;
  if(id==='outpost')return 'river';
  if(['port','eastport','pearlport'].includes(id))return 'coast';
  if(['frostford','snowcastle','rimewall'].includes(id))return 'winter';
  if(['cinderford','keep'].includes(id))return 'frontier';
  if(['mossford','greenmere','thornhold'].includes(id))return 'jade';
  return id==='sunspire'?'sun':'crown';
}
export function troopIdentity(type,origin='home'){const regiment=regimentAt(origin),r=REGIMENTS[regiment],unit=ELITES[eliteId(type,origin)];
  if(unit)return {...r,regiment,troopName:unit.name,elite:unit};
  return {...r,regiment,troopName:({holyKnight:'Holy Knight',holyMage:'Holy Mage',shadowKnight:'Shadow Knight',shadowMage:'Shadow Mage',frogGuardian:'Frog Guardian'})[type]??r.names[{spearman:0,archer:1,guard:2}[type]??0]};}

export function troopAvailable(type,location){
  if(['holyKnight','holyMage'].includes(type))return ['sunspire','snowcastle','rimewall'].includes(location);
  if(['shadowKnight','shadowMage'].includes(type))return ['cinderford','keep'].includes(location);
  if(type==='frogGuardian')return ['home','mossford','greenmere','thornhold'].includes(location);
  return true;
}

// Ordinary encounters retain their original enemy stats. Fort garrisons
// can opt in for defending soldiers after the encounter sets their origin.
const training={
  crown:{text:'+1 armor',armorReduction:1},
  river:{text:'+16 reach',range:16},
  coast:{text:'+15 speed',speed:15},
  winter:{text:'+36 ranged reach or +9 melee reach',range:9,ranged:36},
  frontier:{text:'+2 damage',damage:2},
  jade:{text:'+7 speed and +1 damage',speed:7,damage:1},
  sun:{text:'+2 armor and −6 speed',armorReduction:2,speed:-6}
};
export function regimentTrait(origin){return training[regimentAt(origin)].text;}

export function trainRegiment(unit,enemy=false){
  if(unit.team!==(enemy?1:0)||unit.hero||unit.structure||unit.captain||unit.commanderId||unit.regiment)return;
  trainElite(unit);
  unit.regiment=regimentAt(unit.origin);
  const t=training[unit.regiment];
  if(t.armorReduction)unit.armorReduction=(unit.armorReduction??0)+t.armorReduction;
  if(t.range)unit.range+=t.ranged&&unit.range>=150?t.ranged:t.range;
  if(t.speed)unit.speed+=t.speed;
  if(t.damage)unit.damage+=t.damage;
}
