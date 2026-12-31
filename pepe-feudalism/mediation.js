import {atPeace,changeStanding} from './diplomacy.js';
import {conflict,HOUSE_NAMES} from './rivalries.js';
import {advanceWar} from './warfare.js';

export const PEACE_COST=55;

export function mediationReason(s,inTown){
 const clash=conflict(s);
 if(!clash||clash.winner)return 'No dispute to settle';
 if(!inTown)return 'Return to a settlement';
 const t=s.war.threat;
 if(t?.left===1)return 'Your fort needs a defense now';
 if(t?.site===clash.attacker)return 'The attackers are marching on Crown';
 if(!atPeace(s,clash.attacker)&&!(s.diplomacy?.[clash.attacker]?.standing>=20))
  return 'Need a treaty or 20 standing with '+HOUSE_NAMES[clash.attacker];
 if(!Number.isSafeInteger(s.gold)||s.gold<PEACE_COST)return 'Need '+PEACE_COST+' gold';
 return '';
}

// Resolve through the same campaign clock as field battles. Mediation grants
// neither combat rewards nor a victory, and both armies keep their strength.
export function mediate(s,inTown=false){
 if(mediationReason(s,inTown))return false;
 const clash=conflict(s);
 s.gold-=PEACE_COST;
 clash.mediated=true;
 clash.winner=clash.defender;
 clash.left=1;
 changeStanding(s,clash.defender,5);
 s.journal=advanceWar(s).slice(0,1000);
 return true;
}
