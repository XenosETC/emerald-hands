import {atPeace,changeStanding} from './diplomacy.js';
import {conflict,LANDS,rivalArmySize,supportRival} from './rivalries.js';
import {BANDS} from './warfare.js';
import {createBattle} from './combat.js';
import {addVolunteers} from './relief.js';
import {musterBand} from './war-battles.js';

const other=(clash,side)=>clash.attacker===side?clash.defender:clash.attacker;
export function rivalReason(state,side){
 const clash=conflict(state);
 if(!clash||clash.winner||![clash.attacker,clash.defender].includes(side))return 'No battle to join';
 const t=state.war?.threat;
 if(t?.left===1)return 'Your fort needs a defense now';
 if(t?.site===side)return 'This army is invading your fort';
 if(atPeace(state,other(clash,side)))return 'A treaty protects the opposing side';
 return '';
}

export function borderBattle(state,side){
 if(rivalReason(state,side))return null;
 const clash=conflict(state),opponent=other(clash,side);
 const b=createBattle(state,'hunt');
 b.border={side,opponent,land:clash.land,round:state.rivals.round};
 b.destination=clash.land;
 b.environment=LANDS[clash.land].environment;
 musterBand(b,opponent,rivalArmySize(clash,side)===15);
 // A local detachment occupies its own formation posts and returns home
 // afterwards. It cannot earn ranks or displace Crown's waiting reserves.
 addVolunteers(b,side,BANDS[side].line.slice(0,3),[1,2,3]);
 return b;
}

export function currentBorder(state,b){
 const clash=conflict(state),{side,opponent,land,round}=b.border;
 return clash?.land===land&&state.rivals.round===round&&!rivalReason(state,side)&&other(clash,side)===opponent;
}

export function settleBorder(state,b,won){
 const {side,opponent}=b.border;
 const result=supportRival(state,side,won);
 if(!result)return '';
 const gain=changeStanding(state,side,won?30:10);
 const loss=changeStanding(state,opponent,-15);
 return result+' Standing · '+BANDS[side].name+' +'+gain+' / '+BANDS[opponent].name+' '+loss+'.';
}
