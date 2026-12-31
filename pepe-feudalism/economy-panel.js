import {heldForts} from './forts.js';
import {royalBanner} from './throne-panel.js';
import {
 GOODS,BUILDINGS,CAPACITY,ESCORT,FLEET,LOAD,season,specialty,routeName,production,
 marketQuote,tradeGood,buildingPlan,queueBuilding,canSpendGoods,caravanQuote,dispatchCaravan,recallCaravan
} from './economy.js';

const selectedCastle=new WeakMap();
const turns=n=>n+(n===1?' turn':' turns');
const coins=n=>n+' gold';
const total=s=>'Turn '+s.war.turn+' · '+coins(s.gold)+' · '+s.economy.caravans.length+'/'+FLEET+' caravans';
function add(parent,tag,text,cls){
 const el=document.createElement(tag);
 if(text)el.textContent=text;
 if(cls)el.className=cls;
 parent.append(el);
 return el;
}
function select(parent,title,ids,label){
 const field=add(parent,'label',title);
 const list=add(field,'select');
 list.setAttribute('aria-label',title);
 for(const id of ids)list.add(new Option(label(id),id));
 return list;
}

// Small enamel medallions drawn from the same paths at phone or desktop scale.
const badges={
 grain:[
  ['#e0a446','M12 39L37 8 16 42Z'],
  ['#ffd479','M31 18Q28 10 40 6Q41 15 31 18 M27 22Q20 17 29 8Q31 17 27 22 M22 28Q15 24 23 14Q26 22 22 28 M17 34Q10 29 17 20Q20 29 17 34'],
  ['#df9936','M28 22Q31 16 42 17Q36 25 28 22 M23 28Q27 22 38 23Q30 32 23 28 M18 34Q22 28 32 30Q25 39 18 34'],
  ['#f9e887','M11 36Q9 26 12 24Q16 31 15 36 M15 39Q26 34 28 37Q22 43 15 39']
 ],
 timber:[
  ['#84452a','M10 27L26 18Q34 19 33 28L17 37ZM20 34L34 23Q42 23 42 30L26 40ZM14 17L29 9Q36 8 37 16L22 26Z'],
  ['#cb8046','M10 27L26 18 29 20 14 30ZM20 34L34 23 38 25 24 36ZM14 17L29 9 34 10 18 20Z'],
  ['#f4c882','M9 33a5.5 6 0 1 0 11 0a5.5 6 0 1 0-11 0M19 36a5 5.5 0 1 0 10 0a5 5.5 0 1 0-10 0M13 22a6 6.5 0 1 0 12 0a6 6.5 0 1 0-12 0'],
  ['#a76b3d','M12 33a2 3 0 1 0 4 0a2 3 0 1 0-4 0M22 36a2 2.5 0 1 0 4 0a2 2.5 0 1 0-4 0M16 22a3 3.5 0 1 0 6 0a3 3.5 0 1 0-6 0']
 ],
 stone:[
  ['#71889a','M7 25L15 14 27 10 38 17 42 29 30 39 13 36Z'],
  ['#e1edf2','M7 25L15 14 27 10 38 17 24 26Z'],
  ['#a5bbca','M7 25L24 26 30 39 13 36Z'],
  ['#586d85','M7 25L15 14 22 17 14 22ZM30 39L32 30 41 26 42 29Z']
 ],
 iron:[
  ['#784437','M6 28L10 21 34 17 43 24 44 31 23 40 6 35Z'],
  ['#d98355','M6 28L10 21 24 24 23 32ZM6 28L23 32 23 40 6 35Z'],
  ['#b85e36','M10 19L14 13 31 8 38 13 39 20 22 27Z'],
  ['#ffdb9c','M14 13L31 8 38 13 22 19Z'],
  ['#eb995d','M10 19L14 13 22 19 22 27Z'],
  ['#ffd48c','M23 32L32 26 43 24 30 31Z']
 ]
};
function medallion(parent,good){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 50 50');
 svg.setAttribute('aria-hidden','true');
 for(const [fill,d] of badges[good]){
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',d);path.setAttribute('fill',fill);svg.append(path);
 }
 parent.append(svg);
}

function open(ctx,canEdit,kind,title){
 const {state:s,body,act,button}=ctx,current=season(s);
 royalBanner(body,kind,current.name+' · '+turns(current.left)+' left',title);
 const root=add(body,'section',null,'royal-trade');
 const nav=add(root,'div',null,'trade-tools');
 add(nav,'strong',GOODS[current.demand].name+' in demand · +3 gold per unit');
 if(s.claims.length)button(nav,'Advance turn',act.waitTurn);
 if(s.economy.log.length)add(root,'p',s.economy.log.at(-1),'trade-news').setAttribute('role','status');
 if(!heldForts(s).length){
  add(root,'p','Hold one castle to gather supplies, import goods and send a caravan to Crownhaven. Construction pauses during an occupation.');
  button(root,'View territories',()=>act.council('council'));
 }else if(!canEdit)add(root,'p','Visit a friendly settlement to trade, build or send a caravan.');
 return root;
}
function history(root,s){
 if(s.economy.log.length<2)return;
 const box=add(root,'details');
 add(box,'summary','Earlier dispatches');
 for(const text of s.economy.log.slice(0,-1).reverse())add(box,'p',text);
}
function stockCard(parent,ctx,canEdit,good){
 const {state:s,button,act}=ctx,{name,site}=GOODS[good],quote=marketQuote(s,good);
 const n=s.economy.stock[good],perTurn=production(s,site);
 const card=add(parent,'article');
 card.dataset.good=good;
 if(season(s).demand===good)card.classList.add('in-demand');
 const head=add(card,'header');
 medallion(head,good);
 const detail=add(head,'div');
 add(detail,'strong',name);
 add(detail,'span',n+' / '+CAPACITY+' stored');
 const copy=add(card,'section');
 add(copy,'strong',routeName(site));
 const rate=perTurn?'+'+perTurn+' per turn':s.claims.includes(site)?'Occupied':'Import only';
 add(copy,'span',n===CAPACITY?'Stores full':rate+(perTurn&&s.incursions?.sacked?.[site]>0?' · recovering':''));
 const trade=action=>{
  if(tradeGood(s,good,action,canEdit))act.councilChanged(s.journal,'[data-good="'+good+'"]');
 };
 button(copy,'Buy 1 · '+coins(quote.buy),()=>trade('buy'),!canEdit||n===CAPACITY||s.gold<quote.buy);
 button(copy,'Sell 1 · '+coins(quote.sell),()=>trade('sell'),!canEdit||n===0);
}

function construction(root,ctx,canEdit,sites){
 const {state:s,act,button}=ctx;
 const yard=add(root,'section',null,'trade-yard');
 const title=add(yard,'div',null,'yard-heading');
 add(title,'h3','Castle construction');
 const selectSite=select(title,'Castle',sites,routeName);
 if(sites.includes(selectedCastle.get(s)))selectSite.value=selectedCastle.get(s);
 const detail=add(yard,'div');
 function refresh(){
  const site=selectSite.value,castle=s.economy.castles[site],p=castle.project;
  selectedCastle.set(s,site);
  detail.replaceChildren();
  if(p)add(detail,'p',BUILDINGS[p.kind].name+' under construction · '+turns(p.left)+' left','trade-news');
  else add(detail,'p','One crew per castle. Work pauses if this castle falls.');
  const grid=add(detail,'div',null,'trade-plans');
  const benefits={works:' extra '+specialty(site)+' per turn',market:' gold per crate on routes through this castle',ramparts:' gate HP here'};
  for(const [kind,spec] of Object.entries(BUILDINGS)){
   const rank=castle[kind],plan=buildingPlan(s,site,kind);
   const card=add(grid,'article');
   add(card,'strong',spec.name+' · '+(rank===2?'II':rank?'I':'Unbuilt'));
   add(card,'span','+'+spec.bonus*(plan?.tier??rank)+benefits[kind]);
   if(!plan){add(card,'small','Fully upgraded');continue;}
   if(p?.kind===kind){add(card,'small','Ready in '+turns(p.left));continue;}
   const cost=Object.entries(plan.cost).map(([key,n])=>n+' '+key).join(' · ');
   add(card,'small',cost+' · '+turns(plan.turns),canSpendGoods(s,plan.cost)?'':'trade-risk');
   button(card,(rank?'Upgrade ':'Build ')+spec.name+' · '+coins(plan.gold),()=>{
    if(queueBuilding(s,site,kind,canEdit))act.councilChanged();
   },!!p||!canEdit||s.gold<plan.gold||!canSpendGoods(s,plan.cost));
  }
 }
 selectSite.onchange=refresh;
 refresh();
 const occupied=s.claims.filter(id=>!sites.includes(id)&&s.economy.castles[id].project);
 for(const id of occupied)add(yard,'p',routeName(id)+' · '+BUILDINGS[s.economy.castles[id].project.kind].name+' paused during occupation.','trade-risk');
}

export function renderEconomy(ctx,canEdit){
 const {state:s,act,button}=ctx,sites=heldForts(s);
 const root=open(ctx,canEdit,'economy','The royal exchange');
 const grid=add(root,'div',null,'trade-stock');
 for(const good of Object.keys(GOODS))stockCard(grid,ctx,canEdit&&!!sites.length,good);
 if(sites.length){
  const links=add(root,'div',null,'trade-tools');
  add(links,'p','Imports cost 5 gold above the sale price. Missing local suppliers add 1 gold. Holding 12 or more lowers prices by 1.');
  button(links,'Plan a caravan',()=>act.council('caravans'));
  construction(root,ctx,canEdit,sites);
 }
 history(root,s);
 return total(s);
}

function forecast(parent,s,c){
 const q=caravanQuote(s,c),cargo=c.cargo??LOAD;
 const box=add(parent,'div',null,'trade-quote');
 add(box,'strong',q.arrival+' · '+coins(q.projected)+' expected');
 const extras=[];
 if(q.demand)extras.push('season +'+q.demand);
 if(q.premium)extras.push('local demand +'+q.premium);
 if(q.markets)extras.push('markets +'+q.markets);
 if(q.ally)extras.push('ally +'+q.ally);
 add(box,'span',cargo+' '+q.good+' × '+coins(q.price)+(extras.length?' ('+extras.join(', ')+')':''));
 if(q.risk)add(box,'span',q.risk+(c.escort?' · Escorted':' · One crate lost per exposed turn'),'trade-risk');
 else add(box,'span',c.escort?'Escorted · cargo protected':'Road clear · unescorted');
 if(c.to!=='home')add(box,'span','Delivery grants up to 3 standing at '+routeName(c.to)+'.');
}
function onRoad(root,ctx,c,canEdit){
 const {state:s,button,act}=ctx;
 const card=add(root,'article',null,'trade-route');
 const heading=add(card,'header');
 medallion(heading,c.good);
 const detail=add(heading,'div');
 add(detail,'strong',routeName(c.from)+' → '+routeName(c.to));
 add(detail,'span',turns(c.left)+' left · '+c.cargo+' of '+LOAD+' crates');
 forecast(card,s,c);
 const menu=add(card,'div',null,'trade-actions');
 button(menu,'Show caravan',()=>act.showCaravan(c.id));
 button(menu,'Recall caravan',()=>{
  const excess=Math.max(0,s.economy.stock[c.good]+c.cargo-CAPACITY);
  const note=(c.escort?' The escort fee is spent.':'')+(excess?' Lose '+excess+' '+c.good+' to overflow.':'');
  if(note&&!confirm('Recall this caravan?'+note))return;
  if(recallCaravan(s,c.id,canEdit))act.councilChanged();
 },!canEdit);
}
function routePlan(root,ctx,canEdit,sites){
 const {state:s,act,button}=ctx,e=s.economy;
 const available=sites.filter(id=>!e.caravans.some(c=>c.from===id));
 if(!available.length||e.caravans.length>=FLEET)return;
 const card=add(root,'section',null,'trade-yard');
 add(card,'h3','Commission a caravan');
 const grid=add(card,'div',null,'trade-order'),fields=add(grid,'div');
 const stock=id=>e.stock[specialty(id)];
 const origin=select(fields,'Origin',available,id=>routeName(id)+' · '+stock(id)+' '+specialty(id));
 origin.value=available.find(id=>stock(id)>=LOAD)??available[0];
 const destination=select(fields,'Destination',[],routeName);
 const option=add(fields,'label',null,'trade-escort');
 const escort=add(option,'input');
 escort.type='checkbox';
 add(option,'span','Hire escort · '+coins(ESCORT));
 const preview=add(grid,'div');
 function refresh(){
  const from=origin.value,to=destination.value,order={from,to,escort:escort.checked};
  preview.replaceChildren();
  add(preview,'strong',routeName(from)+' → '+routeName(to)+' · '+turns(caravanQuote(s,order).total));
  forecast(preview,s,order);
  const blocked=!canEdit?'Visit a settlement':stock(from)<LOAD?'Need '+(LOAD-stock(from))+' more '+specialty(from):
   order.escort&&s.gold<ESCORT?'Need '+coins(ESCORT-s.gold)+' for escort':'';
  if(blocked)add(preview,'span',blocked,'trade-risk');
  button(preview,'Dispatch caravan',()=>{
   if(dispatchCaravan(s,order,canEdit))act.councilChanged();
  },!!blocked);
 }
 function chooseOrigin(){
  const preferred=GOODS[specialty(origin.value)].wanted;
  destination.replaceChildren(new Option(routeName('home'),'home'));
  for(const site of sites)if(site!==origin.value)
   destination.add(new Option(routeName(site)+(site===preferred?' · demand +3':''),site));
  refresh();
 }
 origin.onchange=chooseOrigin;
 destination.onchange=escort.onchange=refresh;
 chooseOrigin();
}
export function renderCaravans(ctx,canEdit){
 const {state:s,button,act}=ctx,root=open(ctx,canEdit,'caravans','The caravan roads');
 const sites=heldForts(s);
 if(s.economy.caravans.length){
  const grid=add(root,'div',null,'trade-active');
  for(const c of s.economy.caravans)onRoad(grid,ctx,c,canEdit);
 }
 if(sites.length)routePlan(root,ctx,canEdit,sites);
 const info=add(root,'div',null,'trade-tools');
 add(info,'p','Send 3 local goods per wagon. Up to two can travel at once, each from a different castle. Forecasts show the payout before escort fees.');
 button(info,'Market and castles',()=>act.council('economy'));
 const box=add(root,'details');
 add(box,'summary','Road hazards and trading terms');
 add(box,'p','An invasion, revolt or hostile house without a treaty at either end costs one crate per turn. Escort guards protect the entire load. Losing a castle closes the road and returns the remaining cargo up to storage capacity.');
 add(box,'p','Each crate earns its base price plus 4 gold at Crownhaven or 6 at another castle. Add 3 for seasonal demand, 3 for the preferred destination, 2 per market rank and 2 for an allied endpoint. Forecasts assume current risks and treaties continue.');
 history(root,s);
 return total(s);
}
