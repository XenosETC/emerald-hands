import {detachedCount} from './expedition-status.js';
import {eliteId} from './elite-regiments.js';
import {TROOPS} from './campaign.js';
import {NODES} from './world-data.js';
import {FORTS,heldForts} from './forts.js';

export function hydrateGarrison(state){
 const posts={};
 // A captured garrison remains attached to its fort until liberation.
 for(const id of Object.keys(FORTS)){
  if(!state.owned.includes(id)&&!state.claims?.includes(id))continue;
  const post=state.garrison?.[id];
  if(!post||typeof post.type!=='string'||!Object.hasOwn(TROOPS,post.type))continue;
  const {type,origin,xp,role}=post;
  if(!Number.isInteger(xp)||xp<0||xp>3||(!NODES.some(n=>n.id===origin)&&!eliteId(type,origin)))continue;
  posts[id]={type,origin,xp,role:role==='tax'?'tax':'support'};
 }
 state.garrison=posts;
 return state;
}

// A posted soldier leaves the travelling warband. Keep their origin and
// veterancy intact, even if they later return to a different formation.
export function changePost(state,id,action,inTown,index){
 if(!inTown||!Object.hasOwn(FORTS,id)||!state.owned.includes(id))return false;
 const post=state.garrison?.[id];
 if(action==='station'){
  if(post||!Number.isInteger(index)||index<0||index>=state.army.length)return false;
  state.garrison??={};
  state.garrison[id]={type:state.army.splice(index,1)[0],origin:state.armyOrigins.splice(index,1)[0],
   xp:state.armyXp.splice(index,1)[0],role:'support'};
 }else if(!post)return false;
 else if(action==='recall'){
  if(state.army.length+detachedCount(state)>=36)return false;
  state.army.push(post.type);
  state.armyOrigins.push(post.origin);
  state.armyXp.push(post.xp);
  delete state.garrison[id];
 }else if(action==='tax'||action==='support')post.role=action;
 else return false;
 return true;
}

export const tribute=post=>8+4*post.xp;
export function garrisonIncome(state){
 return heldForts(state).reduce((gold,id)=>{
  const post=state.garrison?.[id];
  return gold+(post?.role==='tax'?tribute(post):0);
 },0);
}

export function applyGarrison(b,state){
 const posts=heldForts(state).filter(id=>state.garrison?.[id]?.role==='support');
 if(!posts.length)return;
 for(const unit of [...b.units,...b.reserves]){
  if(unit.team!==0||unit.hero||unit.structure)continue;
  for(const id of posts){
   switch(FORTS[id].perk){
    case 'vigor':if(unit.range<150){unit.hp+=15;unit.max+=15;}break;
    case 'speed':unit.speed+=12;break;
    case 'range':if(unit.range>=150)unit.range+=35;break;
    case 'damage':unit.damage+=3;break;
   }
  }
 }
}
