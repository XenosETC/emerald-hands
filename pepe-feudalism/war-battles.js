import {TROOPS} from './campaign.js';
import {trainRegiment} from './regional-troops.js';
import {BANDS} from './warfare.js';
import {createBattle} from './combat.js';
import {configureDefense} from './defense.js';
import {siegeEnvironment} from './siege-drills.js';

// A returning enemy army has its own captain. A recruited lord remains
// available to help retake their homeland without fighting their double.
export function musterBand(b,site,veteran=false,reinforced=false){
 const band=BANDS[site];
 const force=[...band.line,...band.line];
 if(veteran)force.push('guard','archer','guard');
 if(reinforced)force.push('spearman','archer');
 const allies=b.units.filter(u=>u.team===0);
 const first=1+Math.max(...allies.map(u=>u.id));
 const units=force.map((type,i)=>{
  const {hp,damage,range,speed}=TROOPS[type];
  const unit={id:first+i,team:1,type,origin:site,hp,max:hp,damage,range,speed,cd:0,
    x:850+i%3*85,y:270+Math.floor(i/3)*105,flash:0,swing:0,moving:false,facing:-1};
  if(i===0)Object.assign(unit,{captain:band.leader,hp:hp+85,max:hp+85,damage:damage+4});
  else trainRegiment(unit,true);
  return unit;
 });
 b.encounter=band.name;
 b.enemyOrigin=site;
 b.units=allies.concat(units.slice(0,9));
 b.enemyReserves=units.slice(9);
 b.enemyReinforcementCd=3;
}

export function frontBattle(state,action){
 const t=state.war?.threat;
 if(!t||!state.owned.includes(t.site)||!['defend','intercept'].includes(action))return null;
 if(action==='intercept'&&t.left===1)return null;
 const b=createBattle(state,'hunt');
 b.destination=t.site;
 b.environment=siegeEnvironment(t.site);
 if(action==='defend')configureDefense(b,state,t.site);
 else{
  b.interception=true;
  musterBand(b,t.site,t.strength===2,t.reinforced);
 }
 return b;
}
