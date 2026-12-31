import {FORTS} from './forts.js';
import {officerName,loyaltyFor,adjustLoyalty} from './officers.js';
import {changeStanding} from './diplomacy.js';
import {dutyReason,disperseFollowers} from './duties.js';
import {disgraceReason} from './intrigue.js';

export const SPECIALTIES={
 outpost:{name:'Gatewright',gate:30},
 highpass:{name:'Envoy',standing:2},
 jadeforest:{name:'Steward',loyalty:2},
 keep:{name:'Treasurer',gold:6}
};

export const EDICTS={
 walls:{name:'Walls',gate:75},
 levy:{name:'Levy',gold:18,loyalty:-8,standing:-3},
 embassy:{name:'Embassy',loyalty:3,standing:4}
};

const seats=Object.keys(FORTS);
const valid=(table,key)=>typeof key==='string'&&Object.hasOwn(table,key);
const held=(s,site)=>seats.includes(site)&&s.owned?.includes(site);
const hired=(s,id)=>valid(SPECIALTIES,id)&&s.officers?.includes(id);

// A campaign and an active commission have priority over a corrupt duplicate
// appointment. Read only the earlier duties here, before installing any seats.
export function hydrateGovernors(s){
 const source=s.governors,governors={},assigned=new Set();
 for(const site of seats){
  const {id,edict}=source?.[site]??{};
  if(!held(s,site)||!hired(s,id)||assigned.has(id)||id===s.officer)continue;
  if(disgraceReason(s,id)||(Array.isArray(s.expeditions)&&s.expeditions.some(e=>e?.id===id)))continue;
  governors[site]={id,edict:valid(EDICTS,edict)?edict:'walls'};
  assigned.add(id);
 }
 s.governors=governors;
 return s;
}

export function governorAt(s,site){
 const id=s.governors?.[site]?.id;
 return held(s,site)&&hired(s,id)?id:null;
}

export function governorSeat(s,id){
 return hired(s,id)?seats.find(site=>governorAt(s,site)===id)??null:null;
}

export function governorEffects(id,edict){
 const trait=SPECIALTIES[id],order=EDICTS[edict];
 const sum=field=>(trait?.[field]??0)+(order?.[field]??0);
 return {gate:sum('gate'),gold:sum('gold'),standing:sum('standing'),loyalty:sum('loyalty')};
}

function current(s,site){
 const id=governorAt(s,site);
 return id?governorEffects(id,s.governors[site].edict):null;
}

export function governorDefense(s,site){
 return current(s,site)?.gate??0;
}

export function governorIncome(s){
 return seats.reduce((total,site)=>total+(current(s,site)?.gold??0),0);
}

export function appointGovernor(s,site,id,inTown=false){
 if(!inTown||!held(s,site)||!hired(s,id)||governorAt(s,site)||dutyReason(s,id))return false;
 s.governors??={};
 s.governors[site]={id,edict:'walls'};
 disperseFollowers(s,id);
 s.journal=officerName(id)+' now governs '+FORTS[site].name+'. The Walls edict is in force.';
 return true;
}

export function issueEdict(s,site,edict,inTown=false){
 if(!inTown||!governorAt(s,site)||!valid(EDICTS,edict)||s.governors[site].edict===edict)return false;
 s.governors[site].edict=edict;
 s.journal=FORTS[site].name+' enacted '+EDICTS[edict].name+'.';
 return true;
}

export function recallGovernor(s,site,inTown=false){
 const id=governorAt(s,site);
 if(!inTown||!id)return false;
 delete s.governors[site];
 if(s.intrigue?.plot?.kind==='governor'&&s.intrigue.plot.site===site)s.intrigue.plot=null;
 s.journal=officerName(id)+' returned from '+FORTS[site].name+' to reserve.';
 return true;
}

// The battle settlement pays income. Waiting at court changes relations and
// loyalty only. A fallen seat must be vacated before the intrigue check.
export function tickGovernors(s){
 const news=[];
 for(const site of seats){
  const id=s.governors?.[site]?.id;
  if(!id)continue;
  const effects=current(s,site);
  if(!effects){
   delete s.governors[site];
   if(hired(s,id))news.push(officerName(id)+' withdrew from '+FORTS[site].name+'.');
   continue;
  }
  if(effects.standing)changeStanding(s,site,effects.standing);
  if(effects.loyalty){
   const before=loyaltyFor(s,id).tier;
   adjustLoyalty(s,id,effects.loyalty);
   const after=loyaltyFor(s,id);
   if(before!==after.tier)news.push(officerName(id)+' · '+after.tier+' ('+after.score+' loyalty).');
  }
 }
 return news.join(' ');
}
