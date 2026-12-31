import {gateStrength} from './fortifications.js';
import {TROOPS} from './campaign.js';
import {OFFICERS,officerName,officerProgress,loyaltyFor,adjustLoyalty} from './officers.js';
import {FORTS} from './forts.js';
import {NODES} from './world-data.js';
import {atPeace,changeStanding} from './diplomacy.js';
import {holdings,hydrateRivals,HOUSE_NAMES} from './rivalries.js';
import {regimentAt,troopIdentity} from './regional-troops.js';
import {eliteId} from './elite-regiments.js';
import {dutyReason,disperseFollowers} from './duties.js';
import {campaignTarget,detachedCount} from './expedition-status.js';

export {campaignTarget,detachedCount,generalDuty} from './expedition-status.js';
export const SUPPLIES=20;
export const MISSIONS={
  raid:{name:'Raid supply lines',turns:2,stages:['On the march','Strike supply wagons']},
  relief:{name:'Break an invasion',turns:1,stages:['Cut off the invaders']},
  liberate:{name:'Liberate a fort',turns:3,stages:['On the march','Breach the walls','Storm the keep']}
};
const isFort=site=>typeof site==='string'&&Object.hasOwn(FORTS,site);
const knownOfficer=(s,id)=>typeof id==='string'&&Object.hasOwn(OFFICERS,id)&&s.officers?.includes(id);
const isMission=mission=>typeof mission==='string'&&Object.hasOwn(MISSIONS,mission);
const validCount=n=>n>=2&&n<=6;
const knownNode=id=>NODES.some(n=>n.id===id);
const enemyPower=(s,site)=>s.rivals?.power?.[site]??9;

function cleanTroop(t){
  if(typeof t?.type!=='string'||!Object.hasOwn(TROOPS,t.type))return null;
  const {type,origin,xp}=t;
  if(!Number.isInteger(xp)||xp<0||xp>3)return null;
  if(!knownNode(origin)&&!eliteId(type,origin))return null;
  return {type,origin,xp};
}

export function troopAt(s,i){
  return cleanTroop({type:s.army[i],origin:s.armyOrigins[i],xp:s.armyXp[i]});
}

function note(s,text){
  s.campaignLog=[...(s.campaignLog??[]),text].slice(-6);
  return text;
}

function returnTroops(s,troops,promote=false){
  for(const {type,xp,origin} of troops){
    s.army.push(type);
    s.armyXp.push(Math.min(3,xp+Number(promote)));
    s.armyOrigins.push(origin);
  }
}

function targetReason(s,mission,site){
  if(!isFort(site)||!isMission(mission))return 'Select a campaign';
  if(mission==='relief')return s.war?.threat?.site===site&&s.owned.includes(site)?'':'No invasion here';
  if(atPeace(s,site))return 'A treaty protects this house';
  if(mission==='raid')return enemyPower(s,site)<=4?'Supply lines already broken':'';
  if(!s.claims?.includes(site))return 'Crown must conquer this fort first';
  return s.owned.includes(site)?'Already held by Crown':'';
}

export function hydrateGenerals(s){
  const old=Array.isArray(s.expeditions)?s.expeditions:[];
  s.expeditions=[];
  s.campaignLog=Array.isArray(s.campaignLog)?s.campaignLog.filter(x=>typeof x==='string'&&x.length<=360).slice(-6):[];
  const seen=new Set(),targets=new Set();
  for(const e of old.slice(0,2)){
    if(!knownOfficer(s,e?.id)||!isFort(e.site)||!isMission(e.mission)||!Array.isArray(e.troops))continue;
    if(seen.has(e.id)||targets.has(e.site)||!validCount(e.troops.length))continue;
    const {id,mission,site,left}=e,total=MISSIONS[mission].turns;
    if(!Number.isInteger(left)||left<1||left>total)continue;
    const troops=e.troops.map(cleanTroop);
    if(troops.some(t=>!t)||s.army.length+detachedCount(s)+troops.length>36)continue;
    seen.add(id);targets.add(site);
    // A legitimate detachment no longer has orders if its commander was
    // reassigned or its objective changed. Never strand it outside the army.
    if(s.officer===id||!s.claims?.length||targetReason(s,mission,site)){
      returnTroops(s,troops);
      continue;
    }
    s.expeditions.push({id,mission,site,from:knownNode(e.from)?e.from:'home',troops,total,left});
  }
  return s;
}

export function dispatchReason(s,{id,mission,site,indices},inTown=false){
  if(!inTown)return 'Visit a settlement to dispatch troops';
  if(!s.claims?.length)return 'Capture your first fort to open campaigns';
  if(!knownOfficer(s,id))return 'Hire a commander first';
  if(s.expeditions.length>=2)return 'Both campaign slots are occupied';
  const unavailable=dutyReason(s,id);
  if(unavailable)return unavailable;
  if(campaignTarget(s,site))return 'Another general is already marching there';
  const reason=targetReason(s,mission,site);
  if(reason)return reason;
  if(mission==='relief'&&s.war.threat.left<=1)return 'Too late to dispatch. Crown must defend.';
  if(!Array.isArray(indices)||!validCount(indices.length)||new Set(indices).size!==indices.length||
    indices.some(i=>!Number.isInteger(i)||i<0||i>=s.army.length||!troopAt(s,i)))return 'Select 2 to 6 different soldiers';
  if(!Number.isSafeInteger(s.gold)||s.gold<SUPPLIES)return 'Need '+SUPPLIES+' gold for supplies';
  return '';
}

export function dispatchGeneral(s,order,inTown=false){
  if(dispatchReason(s,order,inTown))return false;
  const {id,mission,site,indices}=order,total=MISSIONS[mission].turns;
  const troops=indices.map(i=>troopAt(s,i));
  for(const i of [...indices].sort((a,b)=>b-a)){
    s.army.splice(i,1);s.armyOrigins.splice(i,1);s.armyXp.splice(i,1);
  }
  const from=knownNode(s.location)?s.location:'home';
  s.expeditions.push({id,mission,site,from,troops,total,left:total});
  disperseFollowers(s,id);
  s.gold-=SUPPLIES;
  s.journal=note(s,officerName(id)+' leads '+troops.length+' soldiers to '+FORTS[site].name+' · '+total+' turns.');
  return true;
}

export function recallGeneral(s,id){
  const index=s.expeditions.findIndex(e=>e.id===id);
  if(index<0)return false;
  const [e]=s.expeditions.splice(index,1);
  returnTroops(s,e.troops);
  s.journal=note(s,officerName(id)+' recalled. All '+e.troops.length+' soldiers returned. Supplies spent.');
  return true;
}

// Use the same live calculation at dispatch, on the march and on arrival.
// No reroll on reload. The least experienced regulars are exposed first.
export function forecastCampaign(s,{id,site,mission,troops}){
  const leader=OFFICERS[id],rank=officerProgress(s,id).rank;
  const morale=loyaltyFor(s,id).tier;
  const command=rank+(morale==='Sworn'?2:morale==='Shaken'?-2:0);
  let melee=false,ranged=false,favored=0;
  const line=troops.map((t,i)=>{
    if(TROOPS[t.type].range>=150)ranged=true;
    else melee=true;
    if(leader.regiments.includes(regimentAt(t.origin)))favored++;
    const quality=eliteId(t.type,t.origin)?2:TROOPS[t.type].role?1:0;
    return {i,quality,xp:t.xp};
  });
  const formation=melee&&ranged?2:0;
  const relief=mission==='relief',threat=s.war?.threat;
  const walls=relief?Math.floor((gateStrength(s,site)-240)/75)+(s.garrison?.[site]?1:0):0;
  const attack=command+formation+favored+walls+line.reduce((n,t)=>n+3+t.quality+t.xp,0);
  const defense=relief?20+(threat?.strength===2?5:0)+(threat?.reinforced?2:0):
    enemyPower(s,site)+holdings(s,site)+(mission==='raid'?2:10);
  const margin=attack-defense,won=margin>=0;
  const lost=margin>=3?0:margin>=-3?1:2;
  const casualties=line.sort((a,b)=>a.quality-b.quality||a.xp-b.xp||a.i-b.i).slice(0,lost).map(t=>t.i);
  return {attack,defense,command,formation,favored,walls,won,casualties};
}

function resolve(s,e){
  const {id,mission,site,troops}=e;
  const {won,casualties}=forecastCampaign(s,e);
  const survivors=troops.filter((_,i)=>!casualties.includes(i));
  const fallen=casualties.map(i=>troopIdentity(troops[i].type,troops[i].origin).troopName);
  const promotions=won?survivors.filter(t=>t.xp<3).length:0;
  returnTroops(s,survivors,won);
  const loyalty=adjustLoyalty(s,id,won?5:-5);
  let result='Repulsed at '+FORTS[site].name;
  if(won){
    changeStanding(s,site,-10);
    if(mission==='relief'){
      const w=s.war;
      w.repelled++;
      w.last=site;
      w.threat=null;
      w.peace=2;
      result=FORTS[site].name+' secured. Invasion broken before the gates';
    }else if(mission==='liberate'){
      s.owned.push(site);
      result=FORTS[site].name+' liberated. Road reopened'+(s.garrison?.[site]?' and garrison freed':'');
    }else{
      const r=s.rivals??hydrateRivals(s),before=r.power[site];
      r.power[site]=Math.max(4,before-3);
      // Refresh the border forecast now, exactly as a reload would.
      hydrateRivals(s);
      result=HOUSE_NAMES[site]+' supplies raided. Strength '+before+' → '+r.power[site];
    }
  }
  return officerName(id)+' · '+result+'. '+survivors.length+' returned, '+promotions+' promoted. '+
    (fallen.length?'Lost '+fallen.join(', ')+'. ':'')+loyalty;
}

// Called once per campaign turn after invasions and border battles resolve.
// Returning troops join the end of Crown's line and never enter an ongoing fight.
export function tickGenerals(s){
  const active=[],notices=[];
  for(const e of s.expeditions??[]){
    const reason=targetReason(s,e.mission,e.site);
    if(reason){
      returnTroops(s,e.troops);
      notices.push(note(s,officerName(e.id)+' turned back. '+reason+'. All troops returned.'));
    }else if(--e.left===0)notices.push(note(s,resolve(s,e)));
    else active.push(e);
  }
  s.expeditions=active;
  return notices.join(' ');
}
