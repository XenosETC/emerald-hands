import {ELITES,eliteId} from './elite-regiments.js';
import {TROOPS,RANKS} from './campaign.js';
export function battleRoll(units,won){
 const types=Object.entries(TROOPS).map(([type,t])=>[type,t.name,null]);
 for(const [id,e] of Object.entries(ELITES))types.push([e.base,e.name,id]);
 return types.map(([type,name,elite])=>{
  const troops=units.filter(u=>!u.hero&&u.team===0&&!u.volunteer&&u.type===type&&eliteId(type,u.origin)===elite),living=troops.filter(u=>u.hp>0);
  return {name,deployed:troops.filter(u=>!u.reserve).length,reserve:living.filter(u=>u.reserve).length,promoted:won?living.filter(u=>!u.reserve&&(u.xp??0)<3).length:0,lost:troops.length-living.length,survived:living.length,ranks:RANKS.map((name,rank)=>({name,count:living.filter(u=>Math.min(3,(u.xp??0)+(won&&!u.reserve?1:0))===rank).length})).filter(r=>r.count)};
 }).filter(row=>row.lost||row.survived);
}
