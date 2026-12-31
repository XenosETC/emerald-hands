import {alliedSite} from './diplomacy.js';
import {FORTS,heldForts} from './forts.js';

// Each tier replaces the previous bonus. Capture history unlocks construction,
// while current territory determines how many markets pay out.
const costs=[90,170,260];
export const PROJECTS={
  masonry:{name:'Masonry',frame:0,values:[0,80,160,260],unit:'gate HP'},
  barracks:{name:'Barracks',frame:1,values:[0,8,16,25],unit:'HP each'},
  trade:{name:'Trade',frame:2,values:[0,5,9,14],unit:'gold'},
  beacons:{name:'Beacons',frame:3,values:[0,1,2,3],unit:'turns'}
};

export function claimCount(state){
  const claims=Array.isArray(state.claims)?state.claims:[];
  const owned=Array.isArray(state.owned)?state.owned:[];
  return Object.keys(FORTS).filter(id=>claims.includes(id)||owned.includes(id)).length;
}

function tierOf(state,id){
  const rank=state.kingdom?.[id];
  return Number.isInteger(rank)&&rank>0&&rank<=costs.length?rank:0;
}

export function hydrateKingdom(state){
  const claims=claimCount(state);
  state.kingdom=Object.fromEntries(Object.keys(PROJECTS).map(id=>{
    const rank=tierOf(state,id);
    return [id,rank<=claims?rank:0];
  }));
  return state;
}

export function projectStatus(state,id){
  if(typeof id!=='string'||!Object.hasOwn(PROJECTS,id))return null;
  const tier=tierOf(state,id),cost=costs[tier]??0;
  const missing=cost?Math.max(0,tier+1-claimCount(state)):0;
  const shortfall=Number.isSafeInteger(state.gold)?Math.max(0,cost-state.gold):cost;
  return {tier,cost,missing,shortfall,ready:cost>0&&!missing&&!shortfall};
}

export function upgradeKingdom(state,id,inSettlement=false){
  const project=projectStatus(state,id);
  if(!inSettlement||!project?.ready)return false;
  state.gold-=project.cost;
  state.kingdom??={};
  state.kingdom[id]=project.tier+1;
  state.journal=PROJECTS[id].name+' reached tier '+state.kingdom[id]+' for '+project.cost+' gold.';
  return true;
}

const bonus=(state,id)=>PROJECTS[id].values[tierOf(state,id)];
export const gateBonus=state=>bonus(state,'masonry');
export const allianceBonus=state=>alliedSite(state)?15:0;
export const soldierBonus=state=>bonus(state,'barracks');
export const warningBonus=state=>bonus(state,'beacons');
export const kingdomIncome=state=>heldForts(state).length*bonus(state,'trade');

// Apply once at muster, after regional and garrison training. A reserve
// soldier keeps these stats when called into the line.
export function applyKingdom(battle,state){
  const extra=soldierBonus(state)+allianceBonus(state);
  if(!extra||battle.practice||battle.barracksBonus)return;
  battle.barracksBonus=extra;
  for(const unit of [...battle.units,...battle.reserves]){
    if(unit.team!==0||unit.hero||unit.structure||unit.hp<=0)continue;
    unit.hp+=extra;
    unit.max+=extra;
  }
}
