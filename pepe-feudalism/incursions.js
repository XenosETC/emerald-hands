import {FORTS} from './forts.js';
import {warningBonus} from './kingdom.js';
import {changeStanding} from './diplomacy.js';
import {createBattle} from './combat.js';
import {configureDefense} from './defense.js';
import {gateStrength} from './fortifications.js';
import {canSpendGoods,spendGoods} from './economy.js';
import {INCURSIONS} from './incursion-battle.js';
export {INCURSIONS};

export const PREPARATIONS={
 stakes:{name:'Reinforce gate',cost:{timber:3,stone:2},effect:'Gain 220 gate HP for this siege.'},
 sabotage:{name:'Sabotage convoy',cost:{grain:3,iron:2},effect:'Remove both extra escorts per wave and cut 80 HP from each ram. The captain still fights.'},
 evacuate:{name:'Evacuate stores',gold:55,effect:'Gain two turns. Protect treasury and production even if the fort is sacked.'}
};
const sites=Object.keys(FORTS),hosts=Object.keys(INCURSIONS);
const crowned=s=>s.throne?.stage===3;
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const count=n=>integer(n,0,100000)?n:0;
const free=(s,site)=>sites.includes(site)&&s.owned?.includes(site)&&
 s.war?.threat?.site!==site&&s.rebellion?.site!==site;

function validThreat(s,t){
 return crowned(s)&&t&&hosts.includes(t.id)&&free(s,t.site)&&integer(t.rank,1,3)&&
  integer(t.total,3,9)&&integer(t.left,1,t.total)&&
  (t.order==null||typeof t.order==='string'&&Object.hasOwn(PREPARATIONS,t.order));
}

export function hydrateIncursions(s){
 const c=crowned(s)?s.incursions??{}:{},t=c.threat;
 const threat=validThreat(s,t)?{id:t.id,site:t.site,rank:t.rank,total:t.total,left:t.left,order:t.order??null}:null;
 const sacked={};
 for(const site of sites)if(integer(c.sacked?.[site],1,3))sacked[site]=c.sacked[site];
 const victories=count(c.victories),turn=s.war?.turn??0;
 const trophies=hosts.filter(id=>Array.isArray(c.trophies)&&c.trophies.includes(id)).slice(0,victories);
 s.incursions={threat,sacked,victories,trophies,losses:count(c.losses),
  last:sites.includes(c.last)?c.last:null,
  nextTurn:!crowned(s)||threat?null:integer(c.nextTurn,0,turn+4)?c.nextTurn:turn+4,
  log:Array.isArray(c.log)?c.log.filter(line=>typeof line==='string'&&line.length<=350).slice(-6):[]};
 return s.incursions;
}

export function incursionWarning(s){
 const t=s.incursions?.threat;
 if(!t)return '';
 return INCURSIONS[t.id].name+' at '+FORTS[t.site].name+' · '+
  (t.left===1?'Last turn to defend.':t.left+' turns to defend.');
}

function record(s,text,turn=s.war.turn){
 const c=s.incursions;
 c.log=[...c.log,'Turn '+turn+' · '+text].slice(-6);
 return text;
}

export function nextIncursion(c){
 return {id:hosts[(c.victories+c.losses)%hosts.length],rank:Math.min(3,1+Math.floor(c.victories/3))};
}

export const spoils=t=>35+t.rank*20;
export const plunder=t=>50+t.rank*15;
export const incursionGate=(s,t)=>gateStrength(s,t.site)+(s.incursions.trophies.includes('brass')?80:0)+(t.order==='stakes'?220:0);

function conclude(s,won,turn){
 const c=s.incursions,t=c.threat,{id,site}=t,host=INCURSIONS[id],name=FORTS[site].name;
 c.threat=null;
 c.last=site;
 c.nextTurn=turn+4;
 if(won){
  c.victories++;
  s.gold+=spoils(t);
  const delta=changeStanding(s,site,10);
  let reward='';
  if(!c.trophies.includes(id)){
   c.trophies.push(id);
   reward=' Trophies earned · '+host.trophy+'. '+host.effect+' against future incursions.';
  }
  return record(s,host.name+' repelled at '+name+'. +'+spoils(t)+' gold and +'+delta+' local standing.'+reward,turn);
 }
 c.losses++;
 const delta=changeStanding(s,site,-10);
 const safe=t.order==='evacuate';
 const cost=safe?0:Math.min(s.gold,plunder(t));
 s.gold-=cost;
 if(!safe)c.sacked[site]=3;
 return record(s,host.name+' sacked '+name+'. '+delta+' local standing. '+
  (safe?'Evacuated stores saved the treasury and workshops.':cost+' gold lost. Production falls by one for three turns.')+
  ' Crown keeps the fort.',turn);
}

// Resolve the previous turn's harvest first. A foreign host loots a seat
// rather than claiming it for a domestic house or taking over its treaties.
export function tickIncursions(s){
 if(!crowned(s))return '';
 const c=s.incursions??hydrateIncursions(s),turn=s.war.turn,t=c.threat;
 for(const site of Object.keys(c.sacked))if(--c.sacked[site]===0)delete c.sacked[site];
 if(t){
  if(!free(s,t.site)){
   c.threat=null;
   c.nextTurn=turn+4;
   return record(s,INCURSIONS[t.id].name+' withdrew from the contested fort.');
  }
  return --t.left===0?conclude(s,false,turn):incursionWarning(s);
 }
 c.nextTurn??=turn+4;
 if(turn<c.nextTurn)return '';
 const start=sites.indexOf(c.last)+1;
 const site=sites.slice(start).concat(sites.slice(0,start)).find(id=>free(s,id));
 if(!site)return '';
 const total=3+warningBonus(s)+(c.trophies.includes('tide')?1:0);
 c.threat={...nextIncursion(c),site,total,left:total,order:null};
 c.nextTurn=null;
 return record(s,incursionWarning(s));
}

export function canPrepare(s,order,inTown=false){
 const t=s.incursions?.threat;
 if(!inTown||!validThreat(s,t)||t.order||typeof order!=='string'||!Object.hasOwn(PREPARATIONS,order))return false;
 const p=PREPARATIONS[order];
 return p.cost?canSpendGoods(s,p.cost):Number.isSafeInteger(s.gold)&&s.gold>=p.gold&&t.total<=7;
}

export function prepareIncursion(s,order,inTown=false){
 if(!canPrepare(s,order,inTown))return false;
 const p=PREPARATIONS[order],t=s.incursions.threat;
 if(p.cost){
  if(!spendGoods(s,p.cost))return false;
 }else{
  s.gold-=p.gold;
  t.left+=2;
  t.total+=2;
 }
 t.order=order;
 s.journal=record(s,FORTS[t.site].name+' · '+p.name+'. '+p.effect);
 return true;
}

export function incursionBattle(s){
 const c=s.incursions,t=c?.threat;
 if(!validThreat(s,t))return null;
 const b=createBattle(s,'hunt');
 b.incursion={...t,turn:s.war.turn,wave:0};
 b.encounter=INCURSIONS[t.id].name+' · '+FORTS[t.site].name;
 b.environment={outpost:'field',thornhold:'forest',rimewall:'winter',keep:'volcanic'}[t.site];
 // Give the existing defense controller an isolated front. Its gate,
 // garrison and allied relief use this seat even during a second siege.
 const threat={site:t.site,strength:t.rank>1?2:1,reinforced:t.rank===3};
 configureDefense(b,{...s,war:{...s.war,threat}},t.site);
 b.defense.gate=b.defense.max=incursionGate(s,t);
 if(c.trophies.includes('frost'))b.defense.tower.power+=6;
 return b;
}

export function currentIncursion(s,b){
 const t=s.incursions?.threat,p=b?.incursion;
 return !!(p&&!p.resolved&&!b.practice&&validThreat(s,t)&&b.defense?.site===t.site&&b.destination===t.site&&
  s.war.turn===p.turn&&['site','id','left','total','order','rank'].every(key=>p[key]===t[key]));
}

export function resolveIncursion(s,b,won){
 if(!currentIncursion(s,b))return '';
 b.incursion.resolved=true;
 return conclude(s,won,s.war.turn+1);
}
