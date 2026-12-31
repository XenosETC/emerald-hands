import {successionBonus} from './succession.js';
import {campaignTarget} from './expedition-status.js';
import {FORTS} from './forts.js';

export const TERMS={
  envoy:{cost:25,gain:20},
  truce:{cost:40,turns:4},
  alliance:{cost:65,turns:8,minimum:40,rivalCost:15},
  break:{cost:0,penalty:30}
};
export const envoyGain=(s,site)=>TERMS.envoy.gain+successionBonus(s,site).envoy+(s.throne?.law==='concord'?10:0);
export const RIVAL=-20;
const sites=Object.keys(FORTS);
const clamp=n=>Math.max(-100,Math.min(100,n));

// An army already at the frontier takes precedence over stale treaty data.
export function atPeace(s,site){
  const r=s.diplomacy?.[site];
  return sites.includes(site)&&site!==s.war?.threat?.site&&
    (r?.pact==='truce'||r?.pact==='alliance')&&Number.isInteger(r.turns)&&
    r.turns>0&&r.turns<=TERMS[r.pact].turns;
}

export function alliedSite(s){
  return sites.find(id=>atPeace(s,id)&&s.diplomacy[id].pact==='alliance')??null;
}

export function hydrateDiplomacy(s){
  const ally=alliedSite(s);
  s.diplomacy=Object.fromEntries(sites.map(id=>{
    const old=s.diplomacy?.[id];
    const active=atPeace(s,id)&&(old.pact==='truce'||id===ally);
    return [id,{
      standing:Number.isSafeInteger(old?.standing)?clamp(old.standing):0,
      pact:active?old.pact:null,turns:active?old.turns:0,sent:old?.sent===true
    }];
  }));
  return s;
}

// Committed terms last until expiry even when later actions sour relations.
export function changeStanding(s,site,delta){
  if(!sites.includes(site)||!Number.isSafeInteger(delta))return 0;
  if(!Number.isInteger(s.diplomacy?.[site]?.standing))hydrateDiplomacy(s);
  const r=s.diplomacy[site],before=r.standing;
  r.standing=clamp(before+delta);
  return r.standing-before;
}

// Call after the invasion roll. The last listed turn still protects its fort.
export function tickDiplomacy(s){
  if(sites.some(id=>!s.diplomacy?.[id]))hydrateDiplomacy(s);
  const ended=[];
  for(const site of sites){
    const r=s.diplomacy[site];
    r.sent=false;
    if(r.pact&&--r.turns===0){
      ended.push(FORTS[site].name+' '+r.pact+' expired.');
      r.pact=null;
    }
  }
  return ended.join(' ');
}

// The panel and the transaction use the same checks. Re-evaluate on click
// so a stale button cannot charge for a duplicate truce or a second envoy.
export function refusal(s,site,action,inTown=false){
  if(!sites.includes(site)||typeof action!=='string'||!Object.hasOwn(TERMS,action))return 'Unknown proposal';
  if(!inTown)return 'Visit a settlement';
  const r=s.diplomacy?.[site];
  if(!r)return 'No delegation';
  if(action==='break')return atPeace(s,site)?'':'No treaty to break';
  if(campaignTarget(s,site))return 'Recall your general first';
  if(!sites.some(id=>s.owned?.includes(id)||s.claims?.includes(id)))return 'Capture a fort first';
  if(s.war?.threat?.site===site)return 'Resolve the invasion first';
  if(action==='envoy'){
    if(sites.some(id=>s.diplomacy[id]?.sent))return 'Envoy returns next turn';
    if(r.standing>=100)return 'Standing at maximum';
  }else if(action==='truce'){
    if(atPeace(s,site))return 'Treaty already signed';
    if(r.standing<=RIVAL)return 'Need standing above '+RIVAL;
  }else{
    if(alliedSite(s))return 'One alliance at a time';
    if(!atPeace(s,site))return 'Sign a truce first';
    if(r.standing<TERMS.alliance.minimum)return 'Need '+(TERMS.alliance.minimum-r.standing)+' more standing';
  }
  if(!Number.isSafeInteger(s.gold)||s.gold<0)return 'Treasury unavailable';
  if(s.gold<TERMS[action].cost)return 'Need '+(TERMS[action].cost-s.gold)+' more gold';
  return '';
}

export function negotiate(s,site,action,inTown=false){
  if(refusal(s,site,action,inTown))return false;
  const r=s.diplomacy[site],terms=TERMS[action],name=FORTS[site].name;
  if(terms.cost)s.gold-=terms.cost;
  if(action==='envoy'){
    r.sent=true;
    const gain=changeStanding(s,site,envoyGain(s,site));
    s.journal=name+' received your envoy. Standing +'+gain+'.';
  }else if(action==='break'){
    const loss=changeStanding(s,site,-terms.penalty);
    s.journal='Crown broke the '+name+' '+r.pact+'. Standing '+loss+'.';
    r.pact=null;
    r.turns=0;
  }else{
    r.pact=action;
    r.turns=terms.turns;
    s.journal=name+' '+action+' signed for '+r.turns+' turns.';
    if(action==='alliance'){
      for(const id of sites)if(id!==site)changeStanding(s,id,-terms.rivalCost);
    }
  }
  return true;
}
