import {royalBanner} from './throne-panel.js';
import {standard} from './war-art.js';
import {FORTS} from './forts.js';
import {GOODS} from './economy.js';
import {INCURSIONS,PREPARATIONS,prepareIncursion,canPrepare,incursionGate,spoils,plunder,nextIncursion} from './incursions.js';

function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 if(cls)el.className=cls;
 parent.append(el);
 return el;
}
const turns=n=>n+(n===1?' turn':' turns');
const ranks=['','Vanguard','Veterans','Grand army'];

function preparations(root,{act,button,state:s},canEdit){
 const t=s.incursions.threat;
 if(t.order){
  const p=PREPARATIONS[t.order];
  add(root,'p',p.name+' · '+p.effect,'incursion-order');
  return;
 }
 const section=add(root,'section');
 add(section,'h3','Prepare the defense');
 add(section,'p',canEdit?'Choose one preparation or fight immediately. Preparations cost no turns.':
  'Return to a settlement to prepare. You can still fight now.');
 const grid=add(section,'div',null,'incursion-options');
 for(const [key,p] of Object.entries(PREPARATIONS)){
  const card=add(grid,'div');
  add(card,'strong',p.name);
  add(card,'p',p.effect);
  const price=p.cost?Object.entries(p.cost).map(([id,n])=>n+' '+GOODS[id].name.toLowerCase()).join(' + '):p.gold+' gold';
  const choose=()=>{if(prepareIncursion(s,key,canEdit))act.councilChanged(s.journal,'.incursions');};
  const action=button(card,'Spend '+price,choose,!canPrepare(s,key,canEdit));
  action.setAttribute('aria-label',p.name+' · '+price);
 }
 const stock=Object.keys(GOODS).map(id=>GOODS[id].name+' '+s.economy.stock[id]);
 add(section,'p',[s.gold+' gold',...stock].join(' · '),'incursion-stock');
 button(section,'Visit market',()=>act.council('economy'));
}

function defense(root,ctx,canEdit){
 const {state:s,button,act}=ctx,t=s.incursions.threat,host=INCURSIONS[t.id];
 const siege=add(root,'article',null,'incursion-siege');
 const head=add(siege,'header');
 head.append(standard(t.site));
 const copy=add(head,'div');
 add(copy,'small',FORTS[t.site].name+' · '+ranks[t.rank]+' · '+incursionGate(s,t)+' gate HP');
 add(copy,'h3',t.left===1?'Final turn to defend':turns(t.left)+' until the sack');
 const progress=add(copy,'div',null,'incursion-clock');
 progress.setAttribute('aria-hidden','true');
 for(let i=0;i<t.total;i++)add(progress,'i',null,i<t.total-t.left?'spent':'');
 const field=add(siege,'div');
 add(field,'strong','Three waves · '+host.captain+' leads the last');
 add(field,'p',host.tactic);
 add(field,'p','Victory earns an extra '+spoils(t)+' gold and 10 standing. Retreat, defeat or delay beyond the deadline costs 10 standing'+
  (t.order==='evacuate'?'.':', up to '+plunder(t)+' gold and one fewer local good per turn for three turns.')+' You keep the fort.');
 const nav=add(field,'nav');
 button(nav,'Repel invaders',act.fightIncursion);
 button(nav,'Show invaders',act.showIncursion);
 preparations(root,ctx,canEdit);
}

function trophies(root,c,t){
 const section=add(root,'section');
 add(section,'h3','Spoils of defense · '+c.trophies.length+'/3');
 add(section,'p','Defeat each host once to earn permanent advantages against foreign invasions. Every three wins raise the next army’s strength, up to the grand army.');
 const list=add(section,'div',null,'incursion-options');
 for(const [id,host] of Object.entries(INCURSIONS)){
  const won=c.trophies.includes(id);
  const card=add(list,'div',null,won?'claimed':t?.id===id?'invading':'');
  add(card,'small',won?'✓ Secured':t?.id===id?'On the march':'Unclaimed');
  add(card,'strong',host.trophy);
  add(card,'p',host.effect+'.');
  add(card,'span',host.name);
 }
}

export function renderIncursions(ctx,canEdit){
 const {state:s,body,act,button}=ctx,c=s.incursions,t=c.threat;
 royalBanner(body,'incursions','Beyond the Marches',t?INCURSIONS[t.id].name:'Foreign invasions');
 const root=add(body,'section',null,'incursions');
 if(s.throne.stage!==3){
  const panel=add(root,'section');
  add(panel,'h3','The far shore');
  add(panel,'p','Once Crown claims the Emerald Throne, three foreign armies will challenge your reign. Their first expedition arrives four turns after the coronation. Build ramparts and keep supplies in reserve.');
  button(panel,'View the throne campaign',()=>act.council('throne'));
  trophies(root,c);
  return 'Defeat Regent Malach to begin the defense of the realm.';
 }
 if(t)defense(root,ctx,canEdit);
 else{
  const notice=add(root,'section');
  const left=c.nextTurn-s.war.turn,next=nextIncursion(c);
  add(notice,'small',ranks[next.rank]+' · '+INCURSIONS[next.id].name);
  add(notice,'h3',left>0?'Next expedition in '+turns(left):'Waiting for an open front');
  add(notice,'p',INCURSIONS[next.id].tactic);
  add(notice,'p','Foreign armies can raid any held fort, even under treaty. They avoid forts already facing a revolt or a domestic invasion.');
  button(notice,'Build defenses',()=>act.council('economy'));
 }
 for(const [site,left] of Object.entries(c.sacked))
  add(root,'p',FORTS[site].name+' is recovering · Reduced production for '+turns(left)+'.','incursion-order');
 const controls=add(root,'nav');
 button(controls,'Advance turn',act.waitTurn);
 if(s.war.threat)button(controls,'Review domestic front',()=>act.council('fronts'));
 trophies(root,c,t);
 if(c.log.length){
  const log=add(root,'section');
  add(log,'h3','Coastal dispatches');
  for(const text of [...c.log].reverse())add(log,'p',text);
 }
 return 'Turn '+s.war.turn+' · '+c.victories+' repelled · '+c.losses+' sacks';
}
