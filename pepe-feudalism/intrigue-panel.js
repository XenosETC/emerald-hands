import {activePlot,answerPlot,disgraceReason,goldAtRisk,pardon,TERMS_OF_COURT as rules} from './intrigue.js';
import {commanderPortrait} from './commander-portraits.js';
import {standard} from './war-art.js';
import {officerName,loyaltyFor} from './officers.js';
import {FORTS} from './forts.js';
import {HOUSE_NAMES} from './rivalries.js';
import {alliedSite,TERMS} from './diplomacy.js';

function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 parent.append(el);
 return el;
}

const rumors={
 outpost:'The river collectors have begun sealing the tax chests with a heron instead of a crown.',
 highpass:'Our sentries found the winter guard charting a route around the toll gates.',
 jadeforest:'A second set of accounts was hidden inside the apothecary’s ledger.',
 keep:'The furnace guard took the treasury keys. Their horses are already saddled.'
};
const turns=n=>n===1?'1 turn':n+' turns';

function plotCard(ctx,root,p,canEdit){
 const {state:s,button,act}=ctx;
 const box=add(root,'article',null,'plot-case');
 const header=add(box,'header');
 const governor=p.kind==='governor';
 const name=governor?officerName(p.id):HOUSE_NAMES[p.site];
 header.append(governor?commanderPortrait(p.id):standard(p.site));
 const text=add(header,'div');
 add(text,'small',(governor?'Treasury plot':'Alliance in peril')+' · '+turns(p.left)+' left');
 add(text,'h3',name);
 add(text,'p',governor?FORTS[p.site].name+' · Loyalty '+loyaltyFor(s,p.id).score:
  FORTS[p.site].name+' · Standing '+s.diplomacy[p.site].standing);
 const copy=add(box,'section');
 add(copy,'blockquote',governor?rumors[p.id]:'The relief column is turning back. Our envoy was told to take the alliance banner down.');
 add(copy,'p',governor?
  'If ignored, the governor flees with a quarter of the treasury, up to 100 gold ('+goldAtRisk(s)+' now). The post falls vacant and the officer is disgraced for two turns.':
  'If ignored, the alliance breaks. Crown loses 20 standing with this house, the extra 15 HP per soldier and the relief squad.');
 add(copy,'p',governor?
  'Restore loyalty above '+rules.loyalty+' before the deadline. The Embassy edict can help.':
  'Restore standing to at least '+rules.standing+' before the deadline. An envoy may be enough.');
 const options=add(copy,'div',null,'plot-actions');
 const answer=choice=>{
  if(answerPlot(s,choice,canEdit))act.councilChanged(s.journal,'.intrigue-board');
 };
 const price=rules.settlement;
 button(options,(governor?'Restore loyalty':'Restore standing')+' to 50 · '+price+' gold',()=>answer('settle'),!canEdit||s.gold<price);
 if(governor)button(options,'Recall governor',()=>answer('recall'),!canEdit);
 else button(options,'Accept truce · '+turns(Math.min(TERMS.truce.turns,s.diplomacy[p.site].turns)),()=>answer('truce'),!canEdit);
 if(!canEdit)add(copy,'p','Return to a settlement to give orders. Road travel costs no turns.');
 else if(s.gold<price)add(copy,'p','The second option is free. The treasury needs '+(price-s.gold)+' more gold to pay.');
 if(!governor)add(copy,'small','A truce preserves peace but ends military support.');
}

function watchList(ctx,root){
 const {state:s,button,act}=ctx;
 const ally=alliedSite(s);
 const watch=add(root,'section',null,'plot-watch');
 add(watch,'h3','Court loyalties');
 const grid=add(watch,'div',null,'watch-grid');
 const entry=(portrait,site,name,label,risk)=>{
  const row=add(grid,'article');
  row.append(portrait);
  const copy=add(row,'div');
  add(copy,'strong',name);
  add(copy,'span',FORTS[site].name+' · '+label);
  if(risk)add(copy,'small','At risk');
 };
 for(const site of Object.keys(FORTS)){
  const id=s.governors?.[site]?.id;
  if(!id)continue;
  const score=loyaltyFor(s,id).score;
  entry(commanderPortrait(id),site,officerName(id),'Loyalty '+score,score<=rules.loyalty);
 }
 if(ally){
  const r=s.diplomacy[ally];
  entry(standard(ally),ally,HOUSE_NAMES[ally],'Standing '+r.standing,r.standing<rules.standing);
 }
 if(!grid.children.length)add(watch,'p','Appoint a governor or secure an alliance to bring a new voice to court.');
 const links=add(watch,'div',null,'plot-actions');
 button(links,'Visit royal court',()=>act.council('court'));
 button(links,'Review treaties',()=>act.council('treaties'));
}

export function renderIntrigue(ctx,canEdit){
 const {state:s,body,button,act}=ctx;
 const p=activePlot(s);
 const root=add(body,'section',null,'intrigue-board');
 if(p)plotCard(ctx,root,p,canEdit);
 else{
  const intro=add(root,'article',null,'plot-intro');
  add(intro,'h3','No active plot');
  add(intro,'p','Governors may steal at '+rules.loyalty+' loyalty or less. Allies below '+rules.standing+' standing may break a long alliance early. You get two turns to respond. Only one plot can advance at a time.');
 }
 for(const id of s.officers){
  const status=disgraceReason(s,id);
  if(!status)continue;
  const row=add(root,'article',null,'plot-pardon');
  row.append(commanderPortrait(id));
  const copy=add(row,'div');
  add(copy,'strong',officerName(id));
  add(copy,'p',status+'. A disgraced governor may raise a rebel army when released. Pardon them now to avert the revolt. Loyalty stays at '+loyaltyFor(s,id).score+'.');
  button(copy,'Pardon · '+rules.pardon+' gold',()=>{
   if(pardon(s,id,canEdit))act.councilChanged(s.journal,'.intrigue-board');
  },!canEdit||s.gold<rules.pardon);
 }
 if(s.claims.length)button(root,'Advance turn',act.waitTurn);
 watchList(ctx,root);
 if(s.intrigue.log.length){
  const notes=add(root,'section',null,'plot-log');
  add(notes,'h3','Private dispatches');
  for(const note of [...s.intrigue.log].reverse())add(notes,'p',note);
 }
 return 'Turn '+s.war.turn+' · '+s.gold+' gold · '+(p?turns(p.left)+' to intervene':'Court intelligence');
}
