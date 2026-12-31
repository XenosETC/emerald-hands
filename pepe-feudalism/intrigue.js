import {adjustLoyalty,loyaltyFor,OFFICERS,officerName} from './officers.js';
import {FORTS} from './forts.js';
import {alliedSite,changeStanding,TERMS} from './diplomacy.js';
import {HOUSE_NAMES} from './rivalries.js';

export const TERMS_OF_COURT={warning:2,disgrace:2,loyalty:30,standing:35,settlement:45,pardon:35};
const rules=TERMS_OF_COURT;
const hasSite=site=>typeof site==='string'&&Object.hasOwn(FORTS,site);
const hired=(s,id)=>typeof id==='string'&&Object.hasOwn(OFFICERS,id)&&
  Array.isArray(s.officers)&&s.officers.includes(id);
const turns=n=>n===1?'1 turn':n+' turns';
const validTimer=(n,max)=>Number.isSafeInteger(n)&&n>0&&n<=max;
const canPay=(s,cost)=>Number.isSafeInteger(s.gold)&&s.gold>=cost;

export function disgraceReason(s,id){
 const left=s.intrigue?.disgrace?.[id];
 if(!hired(s,id)||!validTimer(left,rules.disgrace))return '';
 return 'Disgraced for '+turns(left);
}

function scheming(s,site,id){
 return hasSite(site)&&s.owned?.includes(site)&&hired(s,id)&&s.governors?.[site]?.id===id&&
  !disgraceReason(s,id)&&loyaltyFor(s,id).score<=rules.loyalty;
}

// Recheck the actual post or treaty whenever the council opens. Recalling
// a governor, losing a fort or repairing trust can avert a plot elsewhere.
export function activePlot(s){
 const p=s.intrigue?.plot;
 if(!p||!hasSite(p.site)||!validTimer(p.left,rules.warning))return null;
 const {kind,site,left}=p;
 if(kind==='governor'&&scheming(s,site,p.id))return {kind,site,id:p.id,left};
 if(kind==='alliance'&&alliedSite(s)===site){
  const r=s.diplomacy[site];
  if(r.standing<rules.standing&&r.turns>left)return {kind,site,left};
 }
 return null;
}

export function hydrateIntrigue(s){
 const old=s.intrigue??{},disgrace={};
 for(const id of Object.keys(OFFICERS)){
  if(!disgraceReason(s,id)||s.officer===id)continue;
  if(Array.isArray(s.expeditions)&&s.expeditions.some(e=>e?.id===id))continue;
  disgrace[id]=old.disgrace[id];
 }
 const log=Array.isArray(old.log)?old.log.filter(note=>typeof note==='string'&&note.length<=300).slice(-6):[];
 s.intrigue={plot:activePlot(s),disgrace,log};
 return s;
}

function record(s,text){
 s.intrigue.log=[...s.intrigue.log,'Turn '+(s.war?.turn??0)+' · '+text].slice(-6);
 return text;
}

export function intrigueWarning(s){
 const p=activePlot(s);
 if(!p)return '';
 const danger=p.kind==='governor'?officerName(p.id)+' plots theft at '+FORTS[p.site].name:
  HOUSE_NAMES[p.site]+' threaten to betray Crown';
 return danger+' · '+turns(p.left)+' left. Visit Intrigue.';
}

function startPlot(s){
 // A treaty must have time for both warning turns and an early break.
 const ally=alliedSite(s),pact=s.diplomacy?.[ally];
 if(pact&&pact.standing<rules.standing&&pact.turns>=rules.warning+2)
  return {kind:'alliance',site:ally,left:rules.warning};
 for(const site of Object.keys(FORTS)){
  const id=s.governors?.[site]?.id;
  if(scheming(s,site,id))return {kind:'governor',site,id,left:rules.warning};
 }
 return null;
}

export const goldAtRisk=s=>canPay(s,0)?Math.min(100,Math.floor(s.gold/4)):0;

function betray(s,p){
 if(p.kind==='governor'){
  const taken=goldAtRisk(s);
  s.gold-=taken;
  delete s.governors[p.site];
  s.intrigue.disgrace[p.id]=rules.disgrace;
  s.rebelGrudge={id:p.id,site:p.site};
  return officerName(p.id)+' deserted '+FORTS[p.site].name+' with '+taken+' gold. '+disgraceReason(s,p.id)+'.';
 }
 const pact=s.diplomacy[p.site];
 pact.pact=null;
 pact.turns=0;
 changeStanding(s,p.site,-20);
 return HOUSE_NAMES[p.site]+' betrayed Crown. Alliance and relief ended. Standing now '+pact.standing+'.';
}

// Called exactly once by the campaign clock, before treaty expiration.
// Only one petition can be pending. Never resolve a newly reported plot.
export function tickIntrigue(s){
 if(!s.intrigue)hydrateIntrigue(s);
 const court=s.intrigue,news=[];
 for(const id of Object.keys(court.disgrace)){
  if(--court.disgrace[id]>0)continue;
  delete court.disgrace[id];
  news.push(record(s,officerName(id)+' finished their term of disgrace.'));
 }
 const p=activePlot(s);
 if(p&&p.left===1){
  court.plot=null;
  news.push(record(s,betray(s,p)));
 }else{
  court.plot=p?{...p,left:p.left-1}:startPlot(s);
  if(court.plot)news.push(record(s,intrigueWarning(s)));
 }
 return news.join(' ');
}

export function answerPlot(s,choice,inTown=false){
 const p=activePlot(s);
 if(!p||!inTown)return false;
 const governor=p.kind==='governor',name=governor?officerName(p.id):HOUSE_NAMES[p.site];
 let text;
 if(choice==='settle'){
  if(!canPay(s,rules.settlement))return false;
  s.gold-=rules.settlement;
  if(governor)adjustLoyalty(s,p.id,50-loyaltyFor(s,p.id).score);
  else changeStanding(s,p.site,50-s.diplomacy[p.site].standing);
  text=name+' accepted '+rules.settlement+' gold. '+(governor?'Loyalty':'Standing')+' restored to 50.';
 }else if(choice==='recall'&&governor){
  delete s.governors[p.site];
  text=name+' returned the seal of '+FORTS[p.site].name+'. The governor’s seat is open.';
 }else if(choice==='truce'&&!governor){
  const pact=s.diplomacy[p.site];
  pact.pact='truce';
  pact.turns=Math.min(pact.turns,TERMS.truce.turns);
  text=name+' agreed to a truce for '+turns(pact.turns)+'. Allied relief ended.';
 }else return false;
 s.intrigue.plot=null;
 s.journal=record(s,text);
 return true;
}

export function pardon(s,id,inTown=false){
 if(!inTown||!disgraceReason(s,id)||!canPay(s,rules.pardon))return false;
 s.gold-=rules.pardon;
 if(s.rebelGrudge?.id===id)s.rebelGrudge=null;
 (s.rebelPardons??={})[id]=true;
 delete s.intrigue.disgrace[id];
 s.journal=record(s,officerName(id)+' received a pardon and may serve again. Loyalty unchanged.');
 return true;
}
