import {gateStrength} from './fortifications.js';
import {FORTS,heldForts} from './forts.js';
import {BANDS,occupied} from './warfare.js';
import {standard} from './war-art.js';
import {warningBonus} from './kingdom.js';
import {NODES} from './world-data.js';
import {OFFICER_SEATS,officerName} from './officers.js';
import {reliefSource,reliefNames} from './relief.js';

function line(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 parent.append(el);
 return el;
}
const turns=n=>n+(n===1?' turn':' turns');

export function renderFronts({body,state,button,act}){
 const w=state.war,t=w.threat,held=heldForts(state);
 const overview=line(body,'section',null,'campaign-front');
 const header=line(overview,'header'),details=line(header,'div');
 if(t){
  const {site}=t,army=BANDS[site],fort=FORTS[site];
  header.prepend(standard(site));
  line(details,'small',(t.strength===2?'Veteran':'Regular')+' invasion · '+turns(t.left)+' left');
  line(details,'h3',army.name+' → '+fort.name);
  line(details,'p',army.tactic);
  if(t.reinforced)line(details,'p','Two border camps supply this invasion. Expect two extra escorts on the road or one more pikeman per wave.');
  const bar=line(overview,'div',null,'march-track');
  for(let i=0;i<t.total;i++)line(bar,'span',null,i<t.total-t.left+1?'advanced':'');
  const field=line(overview,'div',null,'front-options');
  const first=line(field,'div');
  line(first,'strong','Intercept on the road');
  line(first,'p',t.left>1?((t.strength===2?15:12)+(t.reinforced?2:0))+' foes, led by '+army.leader+'. A failed ambush leaves one turn.':'The army has reached your walls. Only a defense can save the fort.');
  button(first,'Intercept army',()=>act.fightFront('intercept'),t.left===1);
  const second=line(field,'div');
  line(second,'strong','Defend the gate');
  line(second,'p','Three waves · '+gateStrength(state,site)+' gate HP · '+(state.garrison[site]?'Crewed tower':'Standard tower')+'. Destroy the rams. Retreat or defeat surrenders the fort.');
  const ally=reliefSource(state,site);
  if(ally)line(second,'p',BANDS[ally].name+' send relief in wave 2 · '+reliefNames(ally)+'.');
  button(second,'Defend '+fort.name,()=>act.fightFront('defend'));
  line(overview,'p','Crown returns here after the battle. Fallen troops and used potions stay lost. Fighting elsewhere costs one turn.');
  const actions=line(overview,'div',null,'front-actions');
  button(actions,'Show invasion',act.showFront);
  if(t.left>1&&state.officers.length)button(actions,'Send a general',()=>act.council('generals'));
  button(actions,t.left===1?'Yield '+fort.name:'Advance turn',act.waitTurn);
 }else{
  header.prepend(standard(w.last??'outpost'));
  line(details,'small',held.length?'Between invasions':'Campaign');
  line(details,'h3',held.length?'Scouts return in '+turns(w.peace):'Claim a foothold');
  line(details,'p',held.length?'New invasions give '+turns(3+warningBonus(state))+' of warning. Unstaffed forts draw attackers first.':'Capture a fort to start the war. You can rehearse a defense at any settlement.');
  if(held.length){
   line(overview,'p','Campaign battles advance the calendar. Travel, drills and time away are free. You can also advance here without earning gold.');
   button(overview,'Advance turn',act.waitTurn);
  }
 }
 const grid=line(body,'div',null,'faction-grid');
 for(const [id,band] of Object.entries(BANDS)){
  const card=line(grid,'article'),info=line(card,'div');
  card.prepend(standard(id));
  line(info,'strong',band.name);
  const captured=occupied(state,id);
  const status=captured?'Occupied':id===t?.site?'Under attack':state.owned.includes(id)?'Secured':'Unconquered';
  line(info,'span',FORTS[id].name+' · '+status);
  const commander=Object.keys(OFFICER_SEATS).find(key=>OFFICER_SEATS[key]===id);
  if(state.officers.includes(commander))line(info,'span',officerName(commander)+' · '+state.officerLoyalty[commander].score+' loyalty');
  if(captured&&state.garrison[id])line(info,'span','A soldier awaits rescue.');
  if(!state.owned.includes(id))button(info,(captured?'Retake ':'Scout ')+FORTS[id].name,()=>act.track(id));
  else if(id===t?.site)line(info,'span','Marching from '+NODES.find(n=>n.id===band.from).name);
 }
 if(w.log.length){
  const log=line(body,'section',null,'war-log');
  line(log,'strong','War dispatches');
  for(const event of [...w.log].reverse())line(log,'p',event);
 }
 return 'Turn '+w.turn+' · '+w.repelled+' repelled · '+w.losses+' lost · '+held.length+'/4 forts held';
}
