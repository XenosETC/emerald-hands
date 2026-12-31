import {tickEconomy} from './economy.js';
import {closeLedger} from './ledger.js';
import {tickIncursions} from './incursions.js';
import {tickRebellion} from './rebellion.js';
import {tickSuccession,successionBonus} from './succession.js';
import {tickGovernors} from './governors.js';
import {tickGenerals} from './generals.js';
import {tickIntrigue} from './intrigue.js';
import {atPeace,tickDiplomacy} from './diplomacy.js';
import {HOUSE_NAMES,tickRivals,holdings} from './rivalries.js';
import {FORTS,heldForts} from './forts.js';
import {warningBonus} from './kingdom.js';
import {officerLoss} from './officers.js';

// Each army takes an existing road into its homeland. The seat determines
// both its doctrine on the field and the commander's regional allegiance.
export const BANDS={
 outpost:{name:HOUSE_NAMES.outpost,leader:'Captain Fen',from:'sunspire',color:'#75ecdf',frame:0,
  tactic:'River pikemen screen a line of archers.',line:['guard','spearman','spearman','archer','spearman','archer']},
 thornhold:{name:HOUSE_NAMES.thornhold,leader:'Briar Castellan',from:'ruins',color:'#b2eb79',frame:1,
  tactic:'Run down the healer behind the guardians.',line:['frogGuardian','spearman','guard','holyMage','archer','spearman']},
 rimewall:{name:HOUSE_NAMES.rimewall,leader:'The Ice Reeve',from:'frostford',color:'#93d5ff',frame:2,
  tactic:'Close the gap on the northern archers.',line:['holyKnight','archer','guard','archer','spearman','archer']},
 keep:{name:HOUSE_NAMES.keep,leader:'Ember Warlord',from:'cinderford',color:'#ffa563',frame:3,
  tactic:'Silence the Shadow Mages before the knights arrive.',line:['shadowKnight','guard','spearman','shadowMage','archer','guard']}
};
const ids=Object.keys(FORTS);
const count=n=>Number.isSafeInteger(n)&&n>=0?Math.min(n,100000):0;
export const occupied=(s,id)=>Object.hasOwn(FORTS,id)&&!!s.claims?.includes(id)&&!s.owned.includes(id);

export function hydrateWar(s){
 const w=s.war??{},t=w.threat;
 const valid=t&&ids.includes(t.site)&&s.owned?.includes(t.site)&&
  [1,2].includes(t.strength)&&Number.isInteger(t.total)&&t.total>=3&&t.total<=6&&
  Number.isInteger(t.left)&&t.left>0&&t.left<=t.total;
 s.war={turn:count(w.turn),peace:[1,2].includes(w.peace)?w.peace:2,
  raids:count(w.raids),repelled:count(w.repelled),losses:count(w.losses),
  last:ids.includes(w.last)?w.last:null,
  log:Array.isArray(w.log)?w.log.filter(x=>typeof x==='string'&&x.length<=380).slice(-6):[],
  threat:valid?{site:t.site,strength:t.strength,total:t.total,left:t.left,...(t.reinforced===true?{reinforced:true}:{})}:null};
 return s.war;
}

function record(w,text){
 w.log=[...w.log,('Turn '+w.turn+' · '+text).slice(0,380)].slice(-6);
 return text;
}

// Rotate targets before repeating one. Unstaffed forts attract armies first,
// then tribute posts, then posts on active military duty.
function nextTarget(s){
 const at=ids.indexOf(s.war.last);
 const choices=ids.slice(at+1).concat(ids.slice(0,at+1)).filter(id=>s.owned.includes(id)&&s.rebellion?.site!==id&&s.incursions?.threat?.site!==id&&!atPeace(s,id));
 const risk=id=>!s.garrison?.[id]?2:s.garrison[id].role==='tax'?1:0;
 if(choices.length>1&&choices.at(-1)===s.war.last)choices.pop();
 return choices.sort((a,b)=>risk(b)-risk(a))[0];
}

export function warningText(t){
 return BANDS[t.site].name+' at '+FORTS[t.site].name+' · '+
  (t.left===1?'Final turn. Defend now or lose the fort.':t.left+' turns until capture');
}
function conclude(w){
 w.last=w.threat.site;
 w.threat=null;
 w.peace=2;
}
function loseFort(s){
 const w=s.war,id=w.threat.site;
 w.losses++;
 s.owned=s.owned.filter(x=>x!==id);
 const change=officerLoss(s,id);
 conclude(w);
 const note=s.garrison?.[id]?' Your posted soldier is captive until you retake it.':'';
 return record(w,BANDS[id].name+' seized '+FORTS[id].name+'. Its road and benefits are lost.'+(s.capital===id?' The capital is occupied.':'')+note+(change?' '+change:''));
}

// Only a completed campaign engagement or an explicit advance consumes a
// turn. Travel, practice, idle time and closing the browser are free.
export function advanceWar(s){
 if(!heldForts(s).length&&!s.claims?.length)return '';
 const w=s.war??hydrateWar(s);
 w.turn++;
 return endTurn(s,advanceInvasion(s,w));
}

function endTurn(s,notice){
 // The invasion sees the treaties and supply lines held at the start of
 // the turn. A border victory affects the next army, never one in transit.
 const news=tickRivals(s);
 const threatened=s.war.threat;
 const orders=tickGenerals(s),court=tickGovernors(s),plot=tickIntrigue(s);
 for(const event of [orders,court,plot])if(event)record(s.war,event);
 const revolt=tickRebellion(s);
 const ended=tickDiplomacy(s);
 const succession=tickSuccession(s);
 // A sack costs a harvest before its duration ticks down. Newly targeted
 // provinces finish this turn's production before the invaders arrive.
 const trade=tickEconomy(s),invasion=tickIncursions(s);
 closeLedger(s);
 if(trade)record(s.war,trade);
 if(invasion)record(s.war,invasion);
 if(revolt)record(s.war,revolt);
 if(succession)record(s.war,succession);
 if(ended)record(s.war,ended);
 // A successful relief force supersedes the invasion countdown.
 return [threatened&&!s.war.threat?'':notice,invasion,revolt,plot,succession,orders,trade,court,news&&s.rivals.battle===null?news:'',ended].filter(Boolean).join(' ');
}

function advanceInvasion(s,w){
 if(!heldForts(s).length)return '';
 if(w.threat)return --w.threat.left>0?warningText(w.threat):loseFort(s);
 if(--w.peace>0)return '';
 const site=nextTarget(s),total=3+warningBonus(s);
 if(!site){
  w.peace=1;
  return s.rebellion?.left?'The rebels contest the only exposed fort.':'Treaties protect all held forts.';
 }
 w.raids++;
 const strength=successionBonus(s,site).veterans||(w.repelled>0&&w.raids%2===0)?2:1;
 w.threat={site,total,left:total,strength};
 if(holdings(s,site)>=2)w.threat.reinforced=true;
 w.peace=2;
 return record(w,warningText(w.threat));
}

export function resolveFront(s,b,won){
 const w=s.war,t=w?.threat;
 if(b.practice||!t||t.site!==b.destination||(!b.defense&&!b.interception))return '';
 w.turn++;
 if(!won){
  if(b.defense)return endTurn(s,loseFort(s));
  t.left=1;
  return endTurn(s,record(w,'Interception failed. '+warningText(t)));
 }
 w.repelled++;
 conclude(w);
 return endTurn(s,record(w,FORTS[t.site].name+' secured. '+BANDS[t.site].name+' defeated '+(b.defense?'at the walls.':'on the march.')));
}
