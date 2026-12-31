import {FORTS,heldForts} from './forts.js';
import {officerName,loyaltyFor} from './officers.js';
import {commanderPortrait} from './commander-portraits.js';
import {standard} from './war-art.js';
import {dutyReason} from './duties.js';
import {TERMS_OF_COURT,activePlot} from './intrigue.js';
import {
 EDICTS,SPECIALTIES,governorAt,governorEffects,governorIncome,
 appointGovernor,issueEdict,recallGovernor
} from './governors.js';

function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 parent.append(el);
 return el;
}

const signed=n=>n>0?'+'+n:'−'+Math.abs(n);
function terms(effects){
 const {gate,gold,loyalty,standing}=effects;
 const recurring=[loyalty&&signed(loyalty)+' loyalty',standing&&signed(standing)+' standing'].filter(Boolean);
 return [
  gate&&'+'+gate+' gate HP',gold&&'+'+gold+' gold per win',
  recurring.length&&recurring.join(' and ')+' per turn'
 ].filter(Boolean).join(' · ');
}

function seat(ctx,site,canEdit,available){
 const {state:s,act,button}=ctx;
 const fort=FORTS[site],held=s.owned.includes(site),id=governorAt(s,site);
 const card=add(ctx.grid,'article');
 card.dataset.seat=site;
 card.dataset.held=held;
 card.setAttribute('aria-label',fort.name);
 const header=add(card,'header');
 const icon=id?commanderPortrait(id):standard(site);
 icon.setAttribute('aria-hidden','true');
 header.append(icon);
 const heading=add(header,'div');
 add(heading,'small',fort.region);
 add(heading,'h3',fort.name);
 add(heading,'span',id?officerName(id):held?'Vacant seat':s.claims.includes(site)?'Under occupation':'Outside the realm');
 const section=add(card,'section');
 if(!held){
  add(section,'p',s.claims.includes(site)?'Reclaim this fort to restore its court.':'Capture this fortress to appoint its first governor.');
  button(section,(s.claims.includes(site)?'Retake ':'Scout ')+fort.name,()=>act.track(site));
  return;
 }
 const selector='[data-seat="'+site+'"]';
 function refresh(success,focus){
  if(!success)return;
  act.councilChanged(s.journal,selector);
  ctx.body.querySelector(selector+' '+focus)?.focus({preventScroll:true});
 }
 if(!id){
  if(!canEdit){add(section,'p','Appoint a governor at a settlement.');return;}
  if(!available.length){
   add(section,'p',s.officers.length?'All commanders have duties or are unavailable. Recall one to reserve.':'Hire a defeated commander, then stand them down to reserve.');
   button(section,'Manage commanders',()=>act.council('officers'));
   return;
  }
  const select=add(section,'select');
  select.setAttribute('aria-label','Governor of '+fort.name);
  for(const candidate of available)select.add(new Option(officerName(candidate)+' · '+loyaltyFor(s,candidate).score+' loyalty',candidate));
  const preview=add(section,'p');
  const update=()=>{
   const trait=SPECIALTIES[select.value];
   preview.textContent=trait.name+' · '+terms(trait)+'. Starts with Walls.';
  };
  select.onchange=update;
  update();
  button(section,'Appoint governor',()=>refresh(appointGovernor(s,site,select.value,canEdit),'[aria-pressed=true]'));
  return;
 }

 const {score,tier}=loyaltyFor(s,id),edict=s.governors[site].edict;
 const summary=add(section,'div',null,'seat-summary');
 add(summary,'strong',SPECIALTIES[id].name);
 add(summary,'span',score+' loyalty · '+tier);
 const choices=add(section,'div',null,'edict-choices');
 for(const [key,spec] of Object.entries(EDICTS)){
  const order=button(choices,spec.name,()=>refresh(issueEdict(s,site,key,canEdit),'[aria-pressed=true]'),!canEdit);
  order.setAttribute('aria-pressed',String(key===edict));
  order.title=terms(governorEffects(id,key));
 }
 const effects=governorEffects(id,edict);
 add(section,'p',terms(effects));
 const plot=activePlot(s),plotting=plot?.kind==='governor'&&plot.site===site;
 if(plotting||score+effects.loyalty<=TERMS_OF_COURT.loyalty){
  add(section,'p',plotting?'Plot uncovered. Recall this governor or resolve the plot in Intrigue.':
   'At risk of betrayal. Embassy rebuilds loyalty each turn.','court-risk');
 }
 button(section,'Recall governor',()=>refresh(recallGovernor(s,site,canEdit),'select'),!canEdit);
}

export function renderCourt(ctx,canEdit){
 const {body,state:s,button,act}=ctx;
 const held=heldForts(s),count=held.filter(site=>governorAt(s,site)).length;
 const available=s.officers.filter(id=>!dutyReason(s,id));
 const hall=add(body,'header',null,'royal-hall');
 add(hall,'small','The Emerald Crown');
 add(hall,'h3','Provincial governors');
 add(hall,'p',!held.length?'Win a fortress to open its seat. Each governor must be a hired commander in reserve.':
  canEdit?'Appoint a reserve commander. Their specialty applies alongside one edict. Recall them to serve elsewhere.':
   'Visit a settlement to change governors and edicts.');
 const tools=add(body,'div',null,'court-tools');
 const guide=add(tools,'details');
 add(guide,'summary','Edicts and loyalty');
 for(const spec of Object.values(EDICTS))add(guide,'p',spec.name+' · '+terms(spec));
 add(guide,'p','Standing applies to the local house. At '+TERMS_OF_COURT.loyalty+' loyalty or lower, a governor can plot against Crown. An ally below '+TERMS_OF_COURT.standing+' standing can turn against you.');
 button(tools,activePlot(s)?'Review plot':'Check intrigue',()=>act.council('intrigue'));
 if(s.claims.length)button(tools,'Advance turn',act.waitTurn);
 const grid=add(body,'div',null,'court-grid');
 const vacant=Object.keys(FORTS).filter(site=>!held.includes(site));
 for(const site of [...held,...vacant])seat({...ctx,grid},site,canEdit,available);
 return 'Turn '+s.war.turn+' · '+(held.length?count+'/'+held.length+' seats filled':'No seats held')+' · '+available.length+' in reserve · +'+governorIncome(s)+' gold per victory';
}
