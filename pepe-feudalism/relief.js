import {TROOPS} from './campaign.js';
import {alliedSite} from './diplomacy.js';
import {trainRegiment,troopIdentity} from './regional-troops.js';
import {HOUSE_NAMES} from './rivalries.js';

const squads={
  outpost:['spearman','archer'],
  thornhold:['frogGuardian','holyMage'],
  rimewall:['holyKnight','archer'],
  keep:['shadowKnight','shadowMage']
};

export function reliefSource(state,attacker){
  const ally=alliedSite(state);
  return ally&&ally!==attacker&&state.war?.threat?.site===attacker&&state.owned?.includes(attacker)?ally:null;
}

export function reliefNames(side){
  return squads[side].map(type=>troopIdentity(type,side).troopName).join(' and ');
}

// These soldiers serve their own liege. Their posts sit outside Crown’s
// twelve ranks and their survivors never join the travelling army.
export function addVolunteers(b,side,types,slots){
  let id=1+Math.max(...b.units.map(u=>u.id));
  for(const [i,type] of types.entries()){
    const {hp,damage,range,speed}=TROOPS[type];
    const volunteer=slots[i];
    // Keep arriving defenders in front of the gate and below the HUD.
    const post=b.defense?{x:224,y:306+(volunteer-1)*121}:{x:60,y:245+(volunteer-1)*148};
    const unit={id:id++,team:0,type,origin:side,volunteer,hp,max:hp,damage,range,speed,
      ...post,cd:0,swing:0,flash:0,moving:false,facing:1};
    trainRegiment(unit);
    b.units.push(unit);
  }
}

export function sendRelief(b){
  const d=b.defense;
  if(b.result||b.practice||d?.wave!==2||!d.relief||d.aided)return;
  d.aided=true;
  addVolunteers(b,d.relief,squads[d.relief],[1,3]);
  b.effects.push({reinforcement:true,team:0,x:235,y:140,life:2,
    text:HOUSE_NAMES[d.relief]+' · 2 volunteers'});
}

export function reliefReport(d){
  return d.aided?' · '+HOUSE_NAMES[d.relief]+' sent 2 volunteers':'';
}
