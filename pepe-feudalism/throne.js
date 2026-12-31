import {FORTS} from './forts.js';
import {activeCapital} from './capitals.js';
import {governorAt} from './governors.js';
import {loyaltyFor} from './officers.js';
import {addVolunteers} from './relief.js';
import {throneBattle,THRONE_STAGES} from './throne-battle.js';

const sites=Object.keys(FORTS);
export const LAWS={
 concord:{name:'Concord of the Marches',effect:'All future envoys gain 10 extra standing.',ending:'At the river crossing, four messengers lower their banners. The roads open to ambassadors again.'},
 bastion:{name:'The Iron Compact',effect:'Every defensive gate gains 100 HP.',ending:'The smiths melt the regent’s chains into hinges. From Reedwatch to Ashfang, every gate carries Crown’s mark.'}
};
export const LAST_STAGE=THRONE_STAGES.length;
const count=n=>Number.isSafeInteger(n)&&n>=0?Math.min(100000,n):0;

// The houses commit after the ford. Diplomatic changes cannot silently
// remove an earned checkpoint or replace a signed house on reload.
export function hydrateThrone(s){
 const old=s.throne??{};
 const seals=sites.filter(id=>Array.isArray(old.seals)&&old.seals.includes(id));
 const stage=s.claims?.includes('keep')&&seals.length>=2&&Number.isInteger(old.stage)&&old.stage>0&&old.stage<=LAST_STAGE?old.stage:0;
 const law=stage===LAST_STAGE&&typeof old.law==='string'&&Object.hasOwn(LAWS,old.law)?old.law:null;
 s.throne={stage,seals:stage?seals:[],law,losses:count(old.losses),
  wonTurn:stage===LAST_STAGE?count(old.wonTurn):0};
 return s.throne;
}

export function endorsement(s,site){
 if(!sites.includes(site))return '';
 if(site===s.capital&&activeCapital(s))return 'Seat of the Crown';
 const treaty=s.diplomacy?.[site];
 if(treaty?.pact==='alliance')return 'Ally';
 if(treaty?.standing>=20)return 'Standing '+treaty.standing;
 const id=governorAt(s,site);
 if(id&&loyaltyFor(s,id).score>=50)return 'Governor’s oath';
 return '';
}

export const swornHouses=s=>s.throne?.stage?[...s.throne.seals]:sites.filter(site=>endorsement(s,site));
export function throneBlock(s,inTown){
 if(s.throne?.stage>=LAST_STAGE)return 'The regent has fallen.';
 if(!s.claims?.includes('keep'))return 'Conquer Ashfang Keep to challenge the regent.';
 if(s.rebellion)return 'End the civil war before leaving the realm.';
 if(!activeCapital(s))return s.capital?'Retake your capital or move the court.':'Choose a capital to rally your forces.';
 if(swornHouses(s).length<2)return 'Win the support of at least two houses.';
 if(!inTown)return 'Return to a friendly settlement to muster.';
 return '';
}

export function musterThrone(s,inTown=false){
 if(!s.throne||throneBlock(s,inTown))return null;
 const b=throneBattle(s,s.throne.stage);
 if(!b)return null;
 const seals=swornHouses(s);
 b.throne.seals=seals;
 b.throne.turn=s.war.turn;
 if(seals.length>=3){
  for(const u of [...b.units,...b.reserves]){
   if(u.team!==0||u.hero||u.structure)continue;
   u.max+=20;u.hp+=20;
  }
 }
 if(seals.length===4)addVolunteers(b,'thornhold',['frogGuardian','holyMage'],[1,3]);
 return b;
}

export function currentThrone(s,b){
 const t=b.throne;
 return !!t&&!b.practice&&s.throne?.stage===t.stage&&t.stage<LAST_STAGE&&t.turn===s.war.turn&&
  Array.isArray(t.seals)&&t.seals.join('|')===swornHouses(s).join('|');
}

export function settleThrone(s,b,won){
 const t=s.throne,stage=t.stage;
 if(!won){
  t.losses++;
  return 'The army withdrew. Regroup at a settlement and retry '+THRONE_STAGES[stage]+'.';
 }
 if(stage===0)t.seals=[...b.throne.seals];
 t.stage++;
 if(t.stage===LAST_STAGE){
  t.wonTurn=s.war.turn+1;
  return 'Regent Malach has fallen. The Emerald Throne is yours. Return to the Throne council to proclaim your first law.';
 }
 return (stage===0?t.seals.length+' houses sealed the pact. ':'The inner gates lie open. ')+
  'Next battle · '+THRONE_STAGES[t.stage]+'.';
}

export function proclaimLaw(s,law,inTown=false){
 if(!inTown||s.throne?.stage!==LAST_STAGE||s.throne.law||typeof law!=='string'||!Object.hasOwn(LAWS,law))return false;
 s.throne.law=law;
 s.journal=LAWS[law].name+' proclaimed on turn '+s.war.turn+'. '+LAWS[law].effect;
 return true;
}
