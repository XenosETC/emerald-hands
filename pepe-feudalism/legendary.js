import {activeMantle,hydrateMantles,findMantle,toggleMantle,loanMantle} from './legendary-armor.js';
export {activeMantle,advanceMantle,MANTLES,triggerMantle} from './legendary-armor.js';

// Keep ownership and equipment keyed by the original relic ID across ranks.
// Switching classes keeps other sets dormant until Crown returns.
function relic(id, classId, slot, icon, name, source, description, bonus) {
  return {id, classId, slot, icon, name, source, description, bonus};
}

export const LEGENDS={
  forgehammer:relic('forgehammer','vanguard','weapon',0,'Heartforge Maul','outpost',
    '+10 basic attack damage.',{damage:10}),
  crescentsaber:relic('crescentsaber','tideblade','weapon',1,'Moonwake Saber','highpass',
    '12% shorter basic attack cooldown.',{haste:12}),
  wildscepter:relic('wildscepter','warden','weapon',2,'Wildroot Scepter','jadeforest',
    '+25 maximum MP.',{mana:25}),
  furnaceshield:relic('furnaceshield','vanguard','shield',3,'Cinderwall','keep',
    'Reduce each hit by 2 damage, down to 1.',{armor:2}),
  tideshell:relic('tideshell','tideblade','shield',4,'Tideglass Buckler','keep',
    '+18 movement speed.',{speed:18}),
  heartleaf:relic('heartleaf','warden','shield',5,'Heartleaf Aegis','keep',
    '+40 maximum HP.',{health:40})
};

export const LEGEND_SETS={
  vanguard:{name:'The Living Forge',description:'+60 maximum HP.',bonus:{health:60}},
  tideblade:{name:'The Rising Tide',description:'+8 basic attack damage.',bonus:{damage:8}},
  warden:{name:'The Evergreen Court',description:'+5 Wisdom in battle. Rally heals 20 more HP. Skill cooldowns recover faster up to the usual limit.',bonus:{wisdom:5}}
};

// Each rank replaces its predecessor's bonuses. Only the equipped victory
// count is saved, so descriptions, effects and artwork always agree.
const winMarks=[0,2,5];
const finalMark=winMarks.at(-1);
const weaponRanks={
  forgehammer:[
    LEGENDS.forgehammer,
    {name:'Embercrest Maul',description:'+15 basic attack damage and 1 armor.',bonus:{damage:15,armor:1}},
    {name:'Caldera Maul',description:'+20 basic attack damage and 2 armor.',bonus:{damage:20,armor:2}}
  ],
  crescentsaber:[
    LEGENDS.crescentsaber,
    {name:'Riptide Saber',description:'16% shorter basic attack cooldown and +6 movement speed.',bonus:{haste:16,speed:6}},
    {name:'Tempest Saber',description:'20% shorter basic attack cooldown and +12 movement speed.',bonus:{haste:20,speed:12}}
  ],
  wildscepter:[
    LEGENDS.wildscepter,
    {name:'Verdant Scepter',description:'+35 maximum MP and 2 Wisdom.',bonus:{mana:35,wisdom:2}},
    {name:'Worldtree Scepter',description:'+45 maximum MP and 4 Wisdom.',bonus:{mana:45,wisdom:4}}
  ]
};

const catalog=Object.values(LEGENDS);
const has=(list,id)=>Array.isArray(list)&&list.includes(id);

function winsFor(state,id){
  if(!Object.hasOwn(weaponRanks,id)||!has(state.legends,id))return 0;
  const wins=state.weaponWins?.[id];
  return Number.isSafeInteger(wins)&&wins>0?Math.min(wins,finalMark):0;
}

export function weaponRank(state,id){
  const wins=winsFor(state,id);
  return winMarks.filter(mark=>wins>=mark).length;
}

function weaponForm(state,id){
  return Object.hasOwn(weaponRanks,id)?weaponRanks[id][weaponRank(state,id)-1]:null;
}

export function weaponName(state,id){
  return weaponForm(state,id)?.name??LEGENDS[id]?.name??'';
}

export function weaponProgress(state,id){
  if(!Object.hasOwn(weaponRanks,id))return null;
  const rank=weaponRank(state,id);
  return {rank,wins:winsFor(state,id),next:winMarks[rank]??null,
    current:weaponRanks[id][rank-1],upcoming:weaponRanks[id][rank]??null};
}

// Only called once a campaign victory settles. Practice has no progression.
export function advanceWeapon(state){
  const {weapon:id}=activeLegends(state);
  if(!id)return null;
  const before=weaponRank(state,id);
  state.weaponWins??={};
  state.weaponWins[id]=Math.min(finalMark,winsFor(state,id)+1);
  const {rank,wins,next,current}=weaponProgress(state,id);
  return {id,name:current.name,rank,upgraded:rank>before,wins,next};
}

export function hydrateLegendary(state){
  // Castles cannot be fought twice. Grant their relics to older saves too.
  state.legends=catalog.filter(item=>has(state.legends,item.id)||
    (['outpost','keep'].includes(item.source)&&has(state.owned,item.source)))
    .map(item=>item.id);
  state.relics=state.legends.filter(id=>has(state.relics,id));
  state.weaponWins=Object.fromEntries(Object.keys(weaponRanks)
    .map(id=>[id,winsFor(state,id)]).filter(([,wins])=>wins>0));
  hydrateMantles(state);
  return state;
}

export function legendDrops(state,destination){
  return catalog.filter(item=>item.source===destination&&!has(state.legends,item.id))
    .map(item=>item.id);
}

export function awardLegends(state,destination){
  const ids=legendDrops(state,destination);
  if(ids.length){
    state.legends??=[];
    state.legends.push(...ids);
  }
  return ids;
}

// The settlement controller guards location and battle state, as for training.
export function toggleLegend(state,id){
  if(findMantle(id))return toggleMantle(state,id);
  if(typeof id!=='string'||!Object.hasOwn(LEGENDS,id)||!has(state.legends,id)||
    state.classId!==LEGENDS[id].classId)return false;
  state.relics??=[];
  if(state.relics.includes(id))state.relics=state.relics.filter(item=>item!==id);
  else state.relics.push(id);
  return true;
}

export function trialSet(classId,rank=1){
  const legends=catalog.filter(item=>item.classId===classId).map(item=>item.id);
  const weapon=legends.find(id=>LEGENDS[id].slot==='weapon');
  const loan={classId,legends,relics:[...legends]};
  if(weapon&&[2,3].includes(rank))loan.weaponWins={[weapon]:winMarks[rank-1]};
  loanMantle(loan,weapon,rank);
  return loan;
}

export function activeLegends(state){
  const slots={weapon:null,shield:null};
  for(const item of catalog){
    if(item.classId===state.classId&&has(state.relics,item.id)&&has(state.legends,item.id)){
      slots[item.slot]=item.id;
    }
  }
  return slots;
}

export function legendBonuses(state){
  const {weapon,shield}=activeLegends(state);
  const bonus={health:0,armor:0,damage:0,speed:0,haste:0,mana:0,wisdom:0};
  const set=weapon&&shield?LEGEND_SETS[state.classId]:null;
  for(const entry of [weaponForm(state,weapon),LEGENDS[shield],set,activeMantle(state)]){
    if(entry)for(const [key,amount] of Object.entries(entry.bonus))bonus[key]+=amount;
  }
  return bonus;
}
