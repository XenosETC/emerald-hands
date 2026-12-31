import {FORTS} from './forts.js';

// House rulers are independent of the officers Crown can hire. Only the
// office is saved. Names, titles and reign effects come from this roster.
export const HOUSES={
 outpost:{
  founder:{name:'Lady Iona',title:'Keeper of the Weirs',description:'Her pilots guard the ferry into Reedwatch.'},
  marshal:{name:'Ser Talon',title:'Pike of the Fen',description:'He would arm the ferrymen and close the river.'},
  envoy:{name:'Dame Lark',title:'Mistress of Tolls',description:'She would reopen the ferry to foreign merchants.'}
 },
 thornhold:{
  founder:{name:'Elder Rowan',title:'Warden of the Bower',description:'He keeps the old compact between the forest clans.'},
  marshal:{name:'Briar Queen Nessa',title:'The Red Thorn',description:'Her hunters would drive outsiders from the Weald.'},
  envoy:{name:'Sage Linden',title:'Voice of the Grove',description:'He offers sanctuary to travelers under a shared truce.'}
 },
 rimewall:{
  founder:{name:'Jarl Haldor',title:'Lord of Wolf Ridge',description:'His oath binds the winter keeps together.'},
  marshal:{name:'Astrid Vale',title:'The Ice Spear',description:'She calls the mountain riders back to the passes.'},
  envoy:{name:'Eirik Snow',title:'The Hearthkeeper',description:'He offers winter grain stores to neighboring houses.'}
 },
 keep:{
  founder:{name:'Regent Vael',title:'Bearer of the Coal Seal',description:'The regent commands the loyalists beyond Ashfang Keep.'},
  marshal:{name:'Duke Caldus',title:'The Black Anvil',description:'He promises every smith a place in the legion.'},
  envoy:{name:'Lady Sera',title:'The Amber Hand',description:'She would trade the foundry’s steel for safe roads.'}
 }
};

export const SUCCESSION={turns:3,cost:35,envoyBonus:10,
 marshal:{backed:35,independent:-10},envoy:{backed:15,independent:5}};
const sites=Object.keys(HOUSES);
const heir=id=>id==='marshal'||id==='envoy';
const started=s=>sites.some(id=>(Array.isArray(s.claims)&&s.claims.includes(id))||
 (Array.isArray(s.owned)&&s.owned.includes(id)));
export const successionPaused=s=>s.throne?.stage===1||s.throne?.stage===2;
const roundOf=s=>Number.isSafeInteger(s.rivals?.round)&&s.rivals.round>=0?s.rivals.round:0;
const camps=(s,site)=>Object.values(s.rivals?.owners??{}).filter(id=>id===site).length;
const strength=(s,site)=>s.rivals?.power?.[site]??9;

export function reigningLeader(s,site){
 if(!sites.includes(site))return null;
 const office=s.succession?.reigns?.[site];
 return HOUSES[site][heir(office)?office:'founder'];
}
export const reigningName=(s,site)=>reigningLeader(s,site)?.name??'';

// Applied to future invasion columns and new envoys only. A change of
// monarch never upgrades troops already on the road or cancels a pact.
export function successionBonus(s,site){
 const office=sites.includes(site)?s.succession?.reigns?.[site]:null;
 return {veterans:office==='marshal',envoy:office==='envoy'?SUCCESSION.envoyBonus:0};
}

export function hydrateSuccession(s){
 const old=s.succession??{},reigns={};
 for(const site of sites){
  const office=old.reigns?.[site];
  if(heir(office)&&started(s))reigns[site]=office;
 }
 let contest=null;
 const c=old.contest;
 if(c&&started(s)&&sites.includes(c.site)&&!reigns[c.site]&&
    Number.isInteger(c.left)&&c.left>=1&&c.left<=SUCCESSION.turns){
  contest={site:c.site,left:c.left,backed:heir(c.backed)?c.backed:null};
 }
 // An old campaign joins the next vote. Loading never replays a past coronation.
 const log=Array.isArray(old.log)?old.log.filter(x=>typeof x==='string'&&x.length<=250).slice(-12):[];
 s.succession={reigns,contest,round:roundOf(s),log};
 return s.succession;
}

export function successionWarning(s){
 const c=s.succession?.contest;
 if(!c)return '';
 return FORTS[c.site].name+' succession · '+(c.left===1?'Final turn':c.left+' turns left')+
  (c.backed?' · '+HOUSES[c.site][c.backed].name+' backed':' · Choose an heir');
}

// The three electors follow the live border map and diplomacy. A player
// can sway the vote through those systems without spending on a claimant.
export function successionForecast(s){
 const c=s.succession?.contest;
 if(!c)return null;
 const {site}=c,r=s.diplomacy?.[site],power=strength(s,site),lands=camps(s,site);
 const friendly=r?.standing>=10||!!r?.pact;
 const votes=[
  {name:'Captains',reason:'Strength '+power+'/12',choice:power>=9?'marshal':'envoy'},
  {name:'Landowners',reason:lands===1?'1 camp':lands+' camps',choice:lands?'envoy':'marshal'},
  {name:'Guilds',reason:r?.pact?'Treaty in force':'Standing '+(r?.standing??0),choice:friendly?'envoy':'marshal'}
 ];
 const marshal=votes.filter(v=>v.choice==='marshal').length;
 return {votes,marshal,envoy:3-marshal,winner:c.backed??(marshal>=2?'marshal':'envoy')};
}

function record(s,message){
 const court=s.succession;
 court.log=[...court.log,'Turn '+(s.war?.turn??0)+' · '+message].slice(-12);
 return message;
}

export function backHeir(s,site,choice,inTown=false){
 const c=s.succession?.contest;
 if(!inTown||!c||c.site!==site||!sites.includes(site)||c.backed||!heir(choice)||
    !Number.isSafeInteger(s.gold)||s.gold<SUCCESSION.cost)return false;
 s.gold-=SUCCESSION.cost;
 c.backed=choice;
 s.journal=record(s,'Crown pledged '+SUCCESSION.cost+' gold to '+HOUSES[site][choice].name+'. The succession is settled at the end of the vote.');
 return true;
}

function coronation(s){
 const {site,backed}=s.succession.contest;
 const {winner}=successionForecast(s);
 const previous=reigningName(s,site);
 s.succession.reigns[site]=winner;
 s.succession.contest=null;
 // Older turn callers can reach the court before opening the treaty screen.
 s.diplomacy??={};
 const relation=s.diplomacy[site]??={standing:0,pact:null,turns:0,sent:false};
 const terms=SUCCESSION[winner];
 const delta=backed?terms.backed:terms.independent;
 relation.standing=Math.max(-100,Math.min(100,relation.standing+delta));
 const policy=winner==='marshal'?'New invasions field veterans.':'Envoys gain '+SUCCESSION.envoyBonus+' extra standing.';
 return record(s,reigningName(s,site)+' succeeds '+previous+' at '+FORTS[site].name+
  '. Standing now '+relation.standing+'. '+policy);
}

// After every second border clash, the weakest house still ruled by a
// founder faces a vote. Count completed clashes, never time spent in menus.
export function tickSuccession(s){
 const court=s.succession??hydrateSuccession(s);
 const round=roundOf(s),clashEnded=round!==court.round;
 court.round=round;
 if(!started(s))return '';
 if(court.contest)return --court.contest.left===0?coronation(s):'';
 if(!clashEnded||round%2!==0||successionPaused(s))return '';
 const eligible=sites.filter(site=>!court.reigns[site]);
 eligible.sort((a,b)=>strength(s,a)-strength(s,b)||camps(s,a)-camps(s,b));
 const site=eligible[0];
 if(!site)return '';
 court.contest={site,left:SUCCESSION.turns,backed:null};
 return record(s,reigningName(s,site)+' will step down. '+successionWarning(s)+'.');
}
