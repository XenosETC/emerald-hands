import {FORTS} from './forts.js';
import {OFFICERS,OFFICER_SEATS,officerName,officerProgress,loyaltyFor,adjustLoyalty,officerLoss} from './officers.js';
import {changeStanding} from './diplomacy.js';
import {TROOPS} from './campaign.js';
import {createBattle} from './combat.js';
import {configureCommander} from './commanders.js';
import {trainRegiment} from './regional-troops.js';

export const REBEL_LIMIT=10;
export const MUSTER_TURNS=3;
export const REBEL_HOSTS={
 outpost:{
  name:'The Broken Spears',motto:'Our families guard this crossing. We will decide who passes.',
  line:['guard','spearman','spearman','guard','archer','spearman','archer'],leader:'guard',
  tactic:'Pikemen screen the archers. Flank the line before Pyre calls his lancers.'
 },
 highpass:{
  name:'The White Flight',motto:'A court that forgets the mountain watch will winter alone.',
  line:['holyKnight','guard','archer','spearman','archer','archer','archer'],leader:'archer',
  tactic:'Close on the archers. Keep room to enter the shelter when Whiteout falls.'
 },
 jadeforest:{
  name:'The Thorn Pact',motto:'The groves belong to the hands that heal them.',
  line:['frogGuardian','spearman','archer','guard','spearman','holyMage','archer'],leader:'guard',
  tactic:'Cut down the healer behind the guardian before the Thorn Keeper arrives.'
 },
 keep:{
  name:'The Cinder Guard',motto:'No crown commands the furnace while my banner burns.',
  line:['shadowKnight','guard','archer','spearman','guard','shadowMage','spearman'],leader:'shadowKnight',
  tactic:'Silence the mage. Keep an escape route through the Eclipse rings.'
 }
};

const seats=Object.keys(FORTS);
const hired=(s,id)=>typeof id==='string'&&Object.hasOwn(OFFICERS,id)&&s.officers?.includes(id);
const free=(s,id)=>hired(s,id)&&s.officer!==id&&!s.expeditions?.some(e=>e.id===id)&&
 !seats.some(site=>s.governors?.[site]?.id===id);
const reserve=(s,id)=>free(s,id)&&!s.intrigue?.disgrace?.[id];
const knownSeat=(s,site)=>seats.includes(site)&&s.claims?.includes(site);
const held=(s,site)=>s.owned.includes(site);
const turnCount=n=>n+(n===1?' turn':' turns');
const localStanding=(s,site)=>s.diplomacy?.[site]?.standing??0;
function validRebellion(s,r){
 return r&&reserve(s,r.id)&&knownSeat(s,r.site)&&['desertion','loyalty'].includes(r.cause)&&
  Number.isInteger(r.left)&&r.left>=0&&r.left<=MUSTER_TURNS&&
  held(s,r.site)===(r.left>0)&&s.war?.threat?.site!==r.site;
}

export function hydrateRebellion(s){
 const r=s.rebellion,g=s.rebelGrudge;
 s.rebellion=validRebellion(s,r)?{id:r.id,site:r.site,cause:r.cause,left:r.left}:null;
 s.rebelGrudge=g&&free(s,g.id)&&knownSeat(s,g.site)&&g.id!==s.rebellion?.id?
  {id:g.id,site:g.site}:null;
 const pardons=s.rebelPardons;
 s.rebelPardons={};
 for(const id of s.officers??[]){
  if(pardons?.[id]===true&&loyaltyFor(s,id).score<=REBEL_LIMIT)s.rebelPardons[id]=true;
 }
 s.rebelLog=Array.isArray(s.rebelLog)?s.rebelLog.filter(x=>typeof x==='string'&&x.length<=350).slice(-6):[];
 return s;
}

export function rebelDuty(s,id){
 return s.rebellion&&s.rebellion.id===id?'In revolt · visit Civil war':'';
}

export function rebelWarning(s){
 const r=s.rebellion;
 if(!r)return '';
 const name=officerName(r.id),seat=FORTS[r.site].name;
 return r.left?name+' marches on '+seat+' · '+turnCount(r.left)+' to stop the revolt.':
  name+' controls '+seat+'. Reclaim it in Civil war.';
}

function log(s,text){
 s.rebelLog=[...(s.rebelLog??[]),'Turn '+(s.war?.turn??0)+' · '+text].slice(-6);
 return text;
}

function finish(s,score,reason){
 const {id,site,left}=s.rebellion;
 if(!left&&!held(s,site))s.owned.push(site);
 adjustLoyalty(s,id,score-loyaltyFor(s,id).score);
 s.rebellion=null;
 const result=FORTS[site].name+(left?' secured.':' reclaimed.'+(s.garrison?.[site]?' Garrison freed.':''));
 return log(s,reason+' '+result+' '+officerName(id)+' returns to reserve with '+score+' loyalty.');
}

// An invasion and a rising never race for the same gate. A former governor
// prefers the seat they robbed. Other rebels rally in their own homeland.
function muster(s){
 const g=s.rebelGrudge;
 if(g&&!free(s,g.id))s.rebelGrudge=null;
 const angry=id=>reserve(s,id)&&loyaltyFor(s,id).score<=REBEL_LIMIT&&!s.rebelPardons?.[id];
 const id=g&&reserve(s,g.id)?g.id:s.officers?.find(angry);
 if(!id)return '';
 const desertion=id===g?.id;
 const site=[desertion?g.site:null,OFFICER_SEATS[id],s.capital,...seats]
  .find(key=>knownSeat(s,key)&&held(s,key)&&s.war?.threat?.site!==key&&s.incursions?.threat?.site!==key);
 if(!site)return '';
 if(desertion)s.rebelGrudge=null;
 s.rebellion={id,site,left:MUSTER_TURNS,cause:desertion?'desertion':'loyalty'};
 return log(s,rebelWarning(s));
}

function occupy(s){
 const {site,id}=s.rebellion;
 s.owned=s.owned.filter(key=>key!==site);
 s.war.losses++;
 if(s.governors)delete s.governors[site];
 const plot=s.intrigue?.plot;
 if(plot?.kind==='governor'&&plot.site===site)s.intrigue.plot=null;
 const loss=officerLoss(s,site);
 return log(s,officerName(id)+' seized '+FORTS[site].name+'. The road closes.'+
  (s.capital===site?' Capital bonus suspended.':'')+(s.garrison?.[site]?' Garrison captured.':'')+
  (loss?' '+loss:'')+' Fight or negotiate in Civil war.');
}

// Run after invading armies, returning generals, governors and intrigue.
// A newly raised banner always gets all three turns, even on a battle turn.
export function tickRebellion(s){
 for(const id of Object.keys(s.rebelPardons??{})){
  if(loyaltyFor(s,id).score>REBEL_LIMIT||s.rebelGrudge?.id===id)delete s.rebelPardons[id];
 }
 const r=s.rebellion;
 if(!r)return muster(s);
 if(!r.left&&held(s,r.site))return finish(s,35,'The rebel army dispersed.');
 if(!validRebellion(s,r)){
  s.rebellion=null;
  return log(s,'The rebel army scattered before it could take the gate.');
 }
 if(!r.left)return '';
 if(--r.left===0)return occupy(s);
 return log(s,rebelWarning(s));
}

export function rebelTerms(s){
 const occupied=s.rebellion?.left===0;
 return {gold:occupied?130:70,standing:occupied?45:25};
}

export function reconcileRebel(s,choice,inTown=false){
 const r=s.rebellion;
 if(!inTown||!validRebellion(s,r))return false;
 const price=rebelTerms(s);
 if(choice==='gold'){
  if(!Number.isSafeInteger(s.gold)||s.gold<price.gold)return false;
  s.gold-=price.gold;
  s.journal=finish(s,55,'Amnesty granted for '+price.gold+' gold.');
 }else if(choice==='standing'){
  if(localStanding(s,r.site)<price.standing)return false;
  changeStanding(s,r.site,-price.standing);
  s.journal=finish(s,45,'Local leaders brokered peace for '+price.standing+' standing.');
 }else return false;
 return true;
}

// The commander keeps their portrait, spell patterns, wards and phase
// summons. Seizing a seat recruits two additional soldiers to the retinue.
export function rebelBattle(s){
 const r=s.rebellion;
 if(!validRebellion(s,r))return null;
 const {site,id,left}=r,host=REBEL_HOSTS[id],rank=officerProgress(s,id).rank;
 const b=createBattle(s,'hunt');
 b.destination=site;
 b.rebellion={id,site,left,turn:s.war.turn};
 b.encounter=host.name;
 b.environment={outpost:'field',thornhold:'forest',rimewall:'winter',keep:'volcanic'}[site];
 b.enemyOrigin=OFFICER_SEATS[id];
 b.units=b.units.filter(u=>u.team===0);
 const first=1+Math.max(...b.units.map(u=>u.id),...b.reserves.map(u=>u.id));
 const line=left?[...host.line]:[...host.line,'guard','archer'];
 line.push(host.leader);
 for(const [i,type] of line.entries()){
  const {hp,damage,speed,range}=TROOPS[type];
  const u={id:first+i,team:1,type,origin:b.enemyOrigin,x:810+(i%3)*92,y:258+Math.floor(i/3)*94,
   hp,max:hp,damage,speed,range,cd:0,swing:0,flash:0,moving:false,facing:-1};
  if(i===line.length-1){
   u.captain=officerName(id);
   u.hp=u.max=170+30*rank+(left?0:55);
   u.damage+=rank*2;
   u.x=1110;u.y=416;
  }else trainRegiment(u,true);
  b.units.push(u);
 }
 configureCommander(b,id);
 return b;
}

export function currentRebel(s,b){
 const r=s.rebellion,t=b?.rebellion;
 return !!(t&&!t.resolved&&!b.practice&&validRebellion(s,r)&&r.id===t.id&&r.site===t.site&&
  r.site===b.destination&&t.left===r.left&&s.war.turn===t.turn);
}

export function resolveRebellion(s,b,won){
 if(!currentRebel(s,b))return '';
 b.rebellion.resolved=true;
 if(won)return finish(s,35,REBEL_HOSTS[s.rebellion.id].name+' surrendered.');
 return log(s,officerName(s.rebellion.id)+' held the field. The civil war continues.');
}
