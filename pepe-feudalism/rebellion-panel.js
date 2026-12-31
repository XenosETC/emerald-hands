import {FORTS} from './forts.js';
import {commanderPortrait} from './commander-portraits.js';
import {officerName,officerProgress,loyaltyFor} from './officers.js';
import {dutyReason} from './duties.js';
import {COMMANDERS} from './commanders.js';
import {REBEL_HOSTS,REBEL_LIMIT,MUSTER_TURNS,rebelTerms,reconcileRebel} from './rebellion.js';

function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 if(cls)el.className=cls;
 parent.append(el);
 return el;
}
const turns=n=>n+(n===1?' turn':' turns');

function warCard(root,{state:s,button,act},canEdit){
 const {id,site,left,cause}=s.rebellion;
 const host=REBEL_HOSTS[id],name=officerName(id),fort=FORTS[site];
 const card=add(root,'article',null,'rebel-host');
 card.dataset.rebel=id;
 const head=add(card,'header');
 head.append(commanderPortrait(id));
 const heading=add(head,'div');
 add(heading,'small',host.name+' · Rank '+officerProgress(s,id).rank);
 add(heading,'h3',name);
 add(heading,'span',(left?'Marching on ':'Occupying ')+fort.name+' · '+loyaltyFor(s,id).score+' loyalty');
 const body=add(card,'section');
 add(body,'blockquote','“'+host.motto+'”');
 add(body,'strong',left?turns(left)+' until seizure':fort.name+' is under rebel rule');
 const track=add(body,'div',null,'rebel-clock');
 track.setAttribute('aria-hidden','true');
 for(let i=0;i<MUSTER_TURNS;i++)add(track,'i',null,i<MUSTER_TURNS-left?'reached':'');
 if(left){
  add(body,'p',(cause==='desertion'?'The former governor has armed the deserters. ':'A reserve commander has turned against Crown. ')+
   'If the rebels reach the gate, the road closes and the garrison becomes captive.'+
   (site===s.capital?' You will also lose the capital bonus.':''));
 }else{
  add(body,'p','The occupiers have recruited two extra soldiers. Reclaim the city by force, send a general to liberate it or negotiate their surrender.'+
   (s.garrison?.[site]?' Your posted soldier is still inside.':''));
 }
 const orders=add(body,'div',null,'rebel-orders');
 const battle=add(orders,'div');
 add(battle,'strong','Challenge the commander');
 add(battle,'p',host.tactic);
 const brief=add(battle,'details');
 add(brief,'summary','Spells and reinforcements');
 add(brief,'p',COMMANDERS[id].description);
 add(battle,'p','Victory returns the commander to reserve at 35 loyalty. Casualties persist. A retreat costs a turn.');
 button(battle,'Fight '+name,act.fightRebel);
 const offer=add(orders,'div');
 const prices=rebelTerms(s),standing=s.diplomacy[site].standing;
 add(offer,'strong','Negotiate a surrender');
 add(offer,'p','An amnesty restores loyalty to 55. Local support restores it to 45. Both end the war immediately.');
 add(offer,'p',fort.name+' · '+standing+' standing');
 const resolve=choice=>{
  if(reconcileRebel(s,choice,canEdit))act.councilChanged(s.journal,'.civil-war');
 };
 button(offer,'Offer amnesty · '+prices.gold+' gold',()=>resolve('gold'),!canEdit||s.gold<prices.gold);
 button(offer,'Call in favors · '+prices.standing+' standing',()=>resolve('standing'),!canEdit||standing<prices.standing);
 if(!canEdit)add(offer,'p','Visit a settlement to negotiate. Travel costs no turns.');
 if(!left)button(body,'Open generals',()=>act.council('generals'));
}

function reserveList(root,{state:s,button,act}){
 const box=add(root,'section',null,'rebel-watch');
 add(box,'h3','Officers to watch');
 const grid=add(box,'div',null,'rebel-roster');
 for(const id of s.officers){
  if(s.rebellion?.id===id)continue;
  const row=add(grid,'article');
  row.append(commanderPortrait(id));
  const copy=add(row,'div');
  const duty=dutyReason(s,id),{score}=loyaltyFor(s,id);
  const angry=!duty&&!s.rebelPardons[id]&&(score<=REBEL_LIMIT||s.rebelGrudge?.id===id);
  add(copy,'strong',officerName(id));
  add(copy,'span',score+' loyalty · '+(duty||(s.rebelPardons[id]?'Pardoned':'Reserve')));
  if(angry)add(copy,'small','May rebel next turn');
 }
 if(!grid.children.length)add(box,'p',s.rebellion?'No other officers serve Crown.':'Hire a defeated rival to begin building your court.');
 button(box,'Review commanders',()=>act.council('officers'));
}

export function renderRebellion(ctx,canEdit){
 const {state:s,button,act,body}=ctx;
 const root=add(body,'section',null,'civil-war');
 const r=s.rebellion,grudge=s.rebelGrudge;
 if(r)warCard(root,ctx,canEdit);
 if(grudge){
  const panel=add(root,'article',null,'rebel-grudge');
  const left=s.intrigue.disgrace[grudge.id];
  add(panel,'h3',officerName(grudge.id)+' gathers supporters');
  add(panel,'p',left?'Disgrace ends in '+turns(left)+'. A pardon can still stop this uprising.':
   'The former governor waits for an undefended seat. Assign them to a duty to disperse their followers.');
  if(left)button(panel,'Pardon in Intrigue',()=>act.council('intrigue'));
 }
 if(!r&&!grudge){
  const panel=add(root,'article',null,'rebel-peace');
  add(panel,'h3','No civil war');
  add(panel,'p','A reserve commander at '+REBEL_LIMIT+' loyalty or less can rebel. A governor who stole from the treasury may rise after disgrace ends. Pardon them in Intrigue before then.');
  add(panel,'p','A revolt gives you '+turns(MUSTER_TURNS)+' to intervene. Only one rebel army can march at a time.');
 }
 const nav=add(root,'nav');
 if(r)button(nav,'Show rebels',act.showRebels);
 if(!grudge||!s.intrigue.disgrace[grudge.id])button(nav,'Review intrigue',()=>act.council('intrigue'));
 if(s.claims.length)button(nav,'Advance turn',act.waitTurn);
 reserveList(root,ctx);
 if(s.rebelLog.length){
  const history=add(root,'section',null,'rebel-history');
  add(history,'h3','War dispatches');
  for(const text of [...s.rebelLog].reverse())add(history,'p',text);
 }
 return 'Turn '+s.war.turn+' · '+s.gold+' gold · '+(r?r.left?turns(r.left)+' to intervene':'Rebel occupation':'Court watch');
}
