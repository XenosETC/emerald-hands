import {CAPITALS,activeCapital,establishCapital,capitalCost,MOVE_COST} from './capitals.js';
import {FORTS} from './forts.js';
import {standard} from './war-art.js';
import {HOUSE_NAMES} from './rivalries.js';

function add(parent,tag,text){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 parent.append(el);
 return el;
}

export function renderCapitals({body,state:s,act,button},canEdit){
 const cost=capitalCost(s);
 const hint=add(body,'p','Choose one seat of power. Your first choice is free. Moving costs '+MOVE_COST+' gold. Occupation suspends its bonus until you retake the city.');
 hint.className='capital-hint';
 const grid=add(body,'div');
 grid.className='capital-grid';
 for(const [id,capital] of Object.entries(CAPITALS)){
  const held=s.owned.includes(id),chosen=s.capital===id,fort=FORTS[id];
  const card=add(grid,'article');
  card.dataset.capital=id;
  if(chosen)card.className='capital-chosen';
  const head=add(card,'header');
  head.append(standard(id));
  const title=add(head,'div');
  add(title,'small',HOUSE_NAMES[id]+' · '+capital.seat);
  add(title,'h3',fort.name);
  const detail=add(card,'section');
  add(detail,'strong',capital.landmark);
  add(detail,'p',capital.perk);
  if(!held){
   add(detail,'small',chosen?'Capital occupied · bonus suspended':s.claims.includes(id)?'Lost to the enemy':'Outside your realm');
   button(detail,'Find '+fort.name,()=>act.track(id));
  }else if(chosen){
   add(detail,'strong','Royal capital · active');
   button(detail,'Visit royal court',()=>act.council('court'));
  }else{
   add(detail,'small',!canEdit?'Visit a settlement':cost>s.gold?'Need '+(cost-s.gold)+' more gold':'Under Crown’s banner');
   const label=cost?'Move here · '+cost+' gold':'Crown '+fort.name;
   button(detail,label,()=>{
    if(establishCapital(s,id,canEdit))act.councilChanged(s.journal,'[data-capital="'+id+'"]');
   },!canEdit||s.gold<cost);
  }
 }
 return (s.capital?FORTS[s.capital].name+(activeCapital(s)?' · royal capital':' · occupied'):'No capital chosen')+' · '+s.gold+' gold';
}
