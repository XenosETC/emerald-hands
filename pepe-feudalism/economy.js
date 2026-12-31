import {FORTS,heldForts} from './forts.js';
import {changeStanding,RIVAL} from './diplomacy.js';

export const GOODS={
 grain:{name:'Grain',site:'outpost',price:4,wanted:'rimewall'},
 timber:{name:'Timber',site:'thornhold',price:5,wanted:'keep'},
 stone:{name:'Stone',site:'rimewall',price:6,wanted:'outpost'},
 iron:{name:'Iron',site:'keep',price:7,wanted:'thornhold'}
};
export const BUILDINGS={
 works:{name:'Works',gold:35,cost:{timber:1,iron:1},bonus:1},
 market:{name:'Market',gold:40,cost:{grain:2,timber:2},bonus:2},
 ramparts:{name:'Ramparts',gold:50,cost:{stone:3,iron:1},bonus:60}
};
export const CAPACITY=24,LOAD=3,ESCORT=9,FLEET=2;
const seasons=[
 {name:'Spring thaw',demand:'timber'},
 {name:'Summer muster',demand:'stone'},
 {name:'Autumn forges',demand:'iron'},
 {name:'Winter stores',demand:'grain'}
];
const sites=Object.keys(FORTS),goods=Object.keys(GOODS),kinds=Object.keys(BUILDINGS);
const held=(s,site)=>sites.includes(site)&&s.owned?.includes(site);
const known=(s,site)=>held(s,site)||(sites.includes(site)&&s.claims?.includes(site));
const bounded=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
const validGold=s=>Number.isSafeInteger(s.gold)&&s.gold>=0;
const record=(keys,value)=>Object.fromEntries(keys.map(key=>[key,value(key)]));
const duration=to=>to==='home'?2:3;
export const routeName=site=>site==='home'?'Crownhaven':FORTS[site].name;
export const specialty=site=>goods.find(good=>GOODS[good].site===site);

// Only cargo and time already invested persist. Reconstruct prices, benefits
// and endpoint risks from the campaign so reloading cannot renew a quote.
export function hydrateEconomy(s){
 const old=s.economy??{};
 const stock=record(goods,key=>bounded(old.stock?.[key],CAPACITY)?old.stock[key]:0);
 const castles=record(sites,site=>{
  const saved=known(s,site)?old.castles?.[site]:null;
  const building=record(kinds,key=>bounded(saved?.[key],2)?saved[key]:0);
  const p=saved?.project;
  building.project=p&&kinds.includes(p.kind)&&building[p.kind]<2&&p.left>0&&bounded(p.left,2+building[p.kind])?
    {kind:p.kind,left:p.left}:null;
  return building;
 });
 const caravans=[];
 for(const c of Array.isArray(old.caravans)?old.caravans:[]){
  if(caravans.length>=FLEET)break;
  if(!c||!held(s,c.from)||!(c.to==='home'||held(s,c.to))||c.to===c.from||
    !bounded(c.id,10000000)||c.id===0||caravans.some(v=>v.id===c.id||v.from===c.from)||
    c.good!==specialty(c.from)||typeof c.escort!=='boolean'||c.total!==duration(c.to)||
    !bounded(c.left,c.total)||!c.left||!bounded(c.cargo,LOAD)||!c.cargo||
    c.cargo<LOAD-(c.total-c.left)||c.escort&&c.cargo!==LOAD)continue;
  const {id,from,to,good,total,left,cargo,escort}=c;
  caravans.push({id,from,to,good,total,left,cargo,escort});
 }
 const serial=Math.max(bounded(old.serial,10000000)?old.serial:0,...caravans.map(c=>c.id));
 const log=Array.isArray(old.log)?old.log.filter(line=>typeof line==='string'&&line.length<=240).slice(-8):[];
 s.economy={stock,castles,caravans,serial,log};
 return s.economy;
}

export function canSpendGoods(s,cost){
 if(!cost||typeof cost!=='object'||Array.isArray(cost)||!s.economy?.stock)return false;
 const items=Object.entries(cost);
 return items.length>0&&items.every(([key,n])=>goods.includes(key)&&bounded(n,CAPACITY)&&n>0&&
   bounded(s.economy.stock[key],CAPACITY)&&s.economy.stock[key]>=n);
}
export function spendGoods(s,cost){
 if(!canSpendGoods(s,cost))return false;
 for(const [key,n] of Object.entries(cost))s.economy.stock[key]-=n;
 return true;
}

export function buildingRank(s,site,kind){
 const rank=s.economy?.castles?.[site]?.[kind];
 return held(s,site)&&kinds.includes(kind)&&bounded(rank,2)?rank:0;
}
export const castleDefense=(s,site)=>buildingRank(s,site,'ramparts')*BUILDINGS.ramparts.bonus;
export function production(s,site){
 if(!held(s,site))return 0;
 return 2+buildingRank(s,site,'works')*BUILDINGS.works.bonus-(s.incursions?.sacked?.[site]>0?1:0);
}
export function season(s,offset=0){
 const turn=(s.war?.turn??0)+offset;
 return {...seasons[Math.floor(turn/3)%seasons.length],left:3-turn%3};
}
export function marketQuote(s,good){
 if(!goods.includes(good))return null;
 const item=GOODS[good];
 const sell=item.price+(season(s).demand===good?3:0)+(held(s,item.site)?0:1)-(s.economy?.stock[good]>=12?1:0);
 return {buy:sell+5,sell};
}

function log(s,text){
 s.economy.log=[...s.economy.log,'Turn '+(s.war?.turn??0)+' · '+text].slice(-8);
 return text;
}
export function tradeGood(s,good,action,inTown=false){
 if(!inTown||!heldForts(s).length||!validGold(s)||!['buy','sell'].includes(action))return false;
 const quote=marketQuote(s,good),stock=s.economy?.stock;
 if(!quote||!bounded(stock?.[good],CAPACITY))return false;
 const buying=action==='buy',price=quote[action],gold=s.gold+(buying?-price:price);
 const amount=stock[good]+(buying?1:-1);
 if(!bounded(amount,CAPACITY)||!Number.isSafeInteger(gold)||gold<0)return false;
 s.gold=gold;
 stock[good]=amount;
 s.journal=(buying?'Bought':'Sold')+' 1 '+good+' for '+price+' gold.';
 return true;
}

export function buildingPlan(s,site,kind){
 if(!sites.includes(site)||!kinds.includes(kind))return null;
 const tier=buildingRank(s,site,kind)+1;
 if(tier>2)return null;
 const spec=BUILDINGS[kind],cost=record(Object.keys(spec.cost),key=>tier*spec.cost[key]);
 return {tier,cost,gold:spec.gold*tier,turns:1+tier};
}
export function queueBuilding(s,site,kind,inTown=false){
 if(!inTown||!held(s,site)||!validGold(s))return false;
 const castle=s.economy?.castles[site],plan=buildingPlan(s,site,kind);
 if(!castle||castle.project||!plan||s.gold<plan.gold||!spendGoods(s,plan.cost))return false;
 s.gold-=plan.gold;
 castle.project={kind,left:plan.turns};
 s.journal=log(s,BUILDINGS[kind].name+' '+plan.tier+' started at '+FORTS[site].name+'.');
 return true;
}

function hazard(s,site){
 if(site==='home')return '';
 if(s.rebellion?.site===site)return 'Revolt';
 if(s.war?.threat?.site===site||s.incursions?.threat?.site===site)return 'Invasion';
 const diplomacy=s.diplomacy?.[site];
 if(!diplomacy?.pact&&diplomacy?.standing<=RIVAL)return 'Hostile house';
 return '';
}

// Forecast the season at arrival. The UI and settlement both evaluate the
// current buildings, alliances and hazards, including changes in transit.
export function caravanQuote(s,{from,to,left=duration(to),cargo=LOAD,escort=false}={}){
 if(!sites.includes(from)||!(sites.includes(to)||to==='home')||from===to)return null;
 const good=specialty(from),arrival=season(s,left);
 const premium=GOODS[good].wanted===to?3:0;
 const demand=arrival.demand===good?3:0;
 const tolls=to==='home'?4:6;
 const markets=(buildingRank(s,from,'market')+buildingRank(s,to,'market'))*BUILDINGS.market.bonus;
 const ally=[from,to].some(id=>s.diplomacy?.[id]?.pact==='alliance')?2:0;
 const price=GOODS[good].price+tolls+premium+demand+markets+ally;
 const danger=[from,to].find(site=>hazard(s,site));
 const risk=danger?hazard(s,danger)+' at '+routeName(danger):'';
 const atRisk=risk&&!escort?Math.min(cargo,left):0;
 return {good,price,premium,demand,markets,ally,risk,atRisk,gross:cargo*price,projected:(cargo-atRisk)*price,
  arrival:arrival.name,total:duration(to)};
}
export function dispatchCaravan(s,order,inTown=false){
 const {from,to,escort=false}=order??{},e=s.economy;
 if(!inTown||!e||!held(s,from)||!(to==='home'||held(s,to))||to===from||typeof escort!=='boolean'||
   !validGold(s)||e.caravans.length>=FLEET||e.caravans.some(c=>c.from===from))return false;
 const good=specialty(from),cost=escort?ESCORT:0,total=duration(to);
 if(s.gold<cost||!spendGoods(s,{[good]:LOAD}))return false;
 s.gold-=cost;
 do{e.serial=e.serial%10000000+1;}while(e.caravans.some(c=>c.id===e.serial));
 e.caravans.push({id:e.serial,from,to,good,total,left:total,cargo:LOAD,escort});
 s.journal=log(s,routeName(from)+' sent '+LOAD+' '+good+' to '+routeName(to)+'.');
 return true;
}

function returnCargo(s,c,reason){
 const stock=s.economy.stock,n=Math.min(c.cargo,CAPACITY-stock[c.good]);
 stock[c.good]+=n;
 return log(s,routeName(c.to)+' · '+reason+'. Returned '+n+' '+c.good+
   (n<c.cargo?' ('+(c.cargo-n)+' lost to overflow)':'')+'.');
}
export function recallCaravan(s,id,inTown=false){
 if(!inTown||!s.economy)return false;
 const list=s.economy.caravans,index=list.findIndex(c=>c.id===id);
 if(index<0)return false;
 s.journal=returnCargo(s,list.splice(index,1)[0],'Caravan recalled');
 return true;
}

function advanceCaravan(s,c,news){
 if(!held(s,c.from)||!(c.to==='home'||held(s,c.to))){
  news.push(returnCargo(s,c,'Road closed'));
  return false;
 }
 c.left--;
 const quote=caravanQuote(s,c);
 if(quote.risk&&!c.escort){
  c.cargo--;
  news.push(log(s,quote.risk+' cost 1 '+c.good+(c.cargo?'.':' and the caravan dispersed.')));
  if(!c.cargo)return false;
 }
 if(c.left)return true;
 const payment=c.cargo*quote.price;
 if(!validGold(s)||!Number.isSafeInteger(s.gold+payment)){
  news.push(returnCargo(s,c,'Treasury full'));
  return false;
 }
 s.gold+=payment;
 const standing=c.to==='home'?0:changeStanding(s,c.to,3);
 news.push(log(s,routeName(c.to)+' received '+c.cargo+' '+c.good+' · +'+payment+' gold'+
   (standing?' · +'+standing+' standing':'')+'.'));
 return false;
}

// The war calendar is the sole clock. Lost castles keep paid projects on
// hold. A completed Works supplies its first extra unit on the next turn.
export function tickEconomy(s){
 const e=s.economy??hydrateEconomy(s),news=[];
 for(const site of heldForts(s)){
  const good=specialty(site),castle=e.castles[site],p=castle.project;
  e.stock[good]=Math.min(CAPACITY,e.stock[good]+production(s,site));
  if(!p||--p.left>0)continue;
  castle[p.kind]++;
  castle.project=null;
  news.push(log(s,FORTS[site].name+' completed '+BUILDINGS[p.kind].name+' '+castle[p.kind]+'.'));
 }
 e.caravans=e.caravans.filter(c=>advanceCaravan(s,c,news));
 return news.join(' ');
}
