import {claimCount} from './kingdom.js';

// The houses keep their field armies even when Crown holds their castles.
// Border holdings never overwrite Crown's roads, claims or garrisons.
export const HOUSE_NAMES={
  outpost:'Iron Herons',thornhold:'Briar Guard',rimewall:'Pale Host',keep:'Ashfang Loyalists'
};
export const LANDS={
  wood:{name:'Briar Weald',x:420,y:1320,home:'thornhold',environment:'forest'},
  fen:{name:'Silver Fen',x:1160,y:1360,home:'outpost',environment:'field'},
  ridge:{name:'Wolf Ridge',x:815,y:350,home:'rimewall',environment:'winter'},
  scar:{name:'Ember Scar',x:2390,y:310,home:'keep',environment:'volcanic'}
};
const lands=Object.keys(LANDS);
const houses=['rimewall','outpost','keep','thornhold'];
const goals={
  rimewall:['wood','scar','fen'],outpost:['ridge','wood','scar'],
  keep:['fen','ridge','wood'],thornhold:['scar','fen','ridge']
};
const conditions=[
  {name:'Surprise march',attack:3,defense:0},
  {name:'Fortified camp',attack:0,defense:3},
  {name:'Night assault',attack:2,defense:0},
  {name:'Clear skies',attack:0,defense:0},
  {name:'Relief column',attack:0,defense:2}
];
const ready=s=>claimCount(s)>0;
const clamp=n=>Math.max(4,Math.min(12,n));
export const conflict=s=>s.rivals?.battle??null;
export function rivalArmySize(b,side){
  const lead=side===b.attacker?b.defense-b.attack:b.attack-b.defense;
  return lead>=3?15:12;
}
function count(owners,site){
  return lands.filter(id=>(owners?.[id]??LANDS[id].home)===site).length;
}
export const holdings=(s,site)=>count(s.rivals?.owners,site);

// Once a side commits, its rating stays fixed until the clash resolves.
// Rebuild the ratings from saved strategic data instead of trusting totals.
function forecast(r,attacker,land,left){
  const defender=r.owners[land],home=LANDS[land].home;
  const strength=id=>r.power[id]-Math.max(0,count(r.owners,id)-1);
  const weather=conditions[r.round%conditions.length];
  const attack=strength(attacker)+weather.attack+(attacker===home?2:0);
  const defense=strength(defender)+weather.defense+(defender===home?1:0);
  return {attacker,defender,land,left,attack,defense,condition:weather.name};
}

export function hydrateRivals(s){
  const old=s.rivals??{},t=old.battle;
  const r={
    round:Number.isSafeInteger(old.round)&&old.round>=0?old.round%1000000:0,
    owners:{},power:{},battle:null,
    log:Array.isArray(old.log)?old.log.filter(x=>typeof x==='string'&&x.length<=180).slice(-6):[]
  };
  for(const id of lands){
    const owner=old.owners?.[id];
    r.owners[id]=houses.includes(owner)?owner:LANDS[id].home;
  }
  for(const id of houses){
    const n=old.power?.[id];
    r.power[id]=Number.isInteger(n)?clamp(n):9;
  }
  if(ready(s)&&t&&lands.includes(t.land)&&houses.includes(t.attacker)&&
     r.owners[t.land]===t.defender&&t.defender!==t.attacker&&[1,2,3].includes(t.left)){
    r.battle=forecast(r,t.attacker,t.land,t.left);
  }
  s.rivals=r;
  return r;
}

function chooseBattle(s){
  const r=s.rivals;
  // A sole ruler cannot invade itself. Other houses retain a right of return.
  const attacker=houses.map((_,i)=>houses[(r.round+i)%houses.length])
    .find(id=>holdings(s,id)<lands.length);
  const home=lands.find(id=>LANDS[id].home===attacker);
  if(r.owners[home]!==attacker)return forecast(r,attacker,home,3);
  // Undercut the strongest rival. Prefer their homeland, then the house's
  // traditional enemies. Equal scores retain the declared priority order.
  const score=land=>holdings(s,r.owners[land])*2+Number(LANDS[land].home===r.owners[land]);
  const targets=goals[attacker].filter(id=>r.owners[id]!==attacker);
  return forecast(r,attacker,targets.sort((a,b)=>score(b)-score(a))[0],3);
}

// Called with the result of a live player battle, immediately before the
// campaign ticks. Never give time, income or new land for clicking a banner.
export function supportRival(s,side,won){
  const b=conflict(s);
  if(!b||b.winner||![b.attacker,b.defender].includes(side)||typeof won!=='boolean')return '';
  const opponent=b.attacker===side?b.defender:b.attacker;
  b.winner=won?side:opponent;
  b.left=1;
  return 'Crown '+(won?'won':'lost')+' the battle for '+LANDS[b.land].name+' alongside '+HOUSE_NAMES[side]+'.';
}

export function tickRivals(s){
  if(!ready(s))return '';
  const r=s.rivals??hydrateRivals(s);
  if(!r.battle){
    const b=r.battle=chooseBattle(s);
    return HOUSE_NAMES[b.attacker]+' march on '+LANDS[b.land].name+' against '+HOUSE_NAMES[b.defender]+'.';
  }
  const b=r.battle;
  if(--b.left>0)return '';
  const winner=b.winner??(b.attack>b.defense?b.attacker:b.defender);
  r.owners[b.land]=winner;
  for(const id of houses){
    const resting=id!==b.attacker&&id!==b.defender;
    r.power[id]=clamp(r.power[id]+(resting?2:b.mediated?0:id===winner?-3:-2));
  }
  const captured=winner===b.attacker;
  const result=b.mediated?'Crown brokered peace at '+LANDS[b.land].name+'. '+HOUSE_NAMES[winner]+' retain the camp.':
    HOUSE_NAMES[winner]+(captured?' took ':' held ')+LANDS[b.land].name+
    (captured?' from ':' against ')+HOUSE_NAMES[captured?b.defender:b.attacker]+'.';
  r.round=(r.round+1)%1000000;
  r.log=[...r.log,'Clash '+r.round+' · '+result+(b.winner&&!b.mediated?' Crown intervened.':'')].slice(-6);
  r.battle=null;
  return result;
}
