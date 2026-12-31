import {officerRematch} from './officers.js';
import {missionProgress} from './missions.js';
import {regimentAt} from './regional-troops.js';

const troops=b=>b.units.filter(u=>u.team===0&&!u.hero&&!u.structure&&!u.reserve);
const survivors=b=>troops(b).filter(u=>u.hp>0);
const purge=b=>b.mission?.type==='purge'&&missionProgress(b).complete;

// Every chapter has a repeatable destination. Fronts are alternate paths
// so making peace or holding all the forts never strands a quest.
export const OATHS={
 outpost:{
  title:'The Broken Pike',
  vow:'I buried my standard in the briars. Bring it back and the river guard will answer.',
  ending:'Pyre plants the old standard at the ford. A wall of pikes rises behind him.',
  chapters:[
   {name:'The lost standard',target:'hunt',text:'Drive the raiders from Briar Forest.'},
   {name:'Fire in the reeds',target:'ashgrove',text:'Destroy both Emberheart Totems and win at Ashveil Grove.',check:purge,
    line:'The cloth still bears the heron. Now to stop the fires before they reach our reeds.'},
   {name:'The river holds',target:'jadeforest',text:'Defeat Varric in Jadefall Forest or defend a gate against three waves.',alternate:'defense'}
  ]
 },
 highpass:{
  title:'The Last Flight',
  vow:'A single arrow found its way back from Moonwell. I know the hand that fletched it.',
  ending:'Ylva draws a white arrow across the bow. From the ridge, a hundred bows answer.',
  chapters:[
   {name:'The signal',target:'ruins',text:'Win at Moonwell Ruins after Ylva fires Rime Volley.',check:b=>b.officer.casts>0},
   {name:'Cut the pursuit',target:'jadeforest',text:'Defeat Varric in Jadefall Forest or intercept an invading army on the road.',
    line:'A frost plume above the trees! My scouts live, but someone follows them.',alternate:'interception'},
   {name:'Bring them home',target:'ashgrove',text:'Win at Ashveil Grove with a deployed archer still alive.',
    check:b=>survivors(b).some(u=>u.type==='archer')}
  ]
 },
 jadeforest:{
  title:'A Cure for Thorns',
  vow:'I offered a root for every wound. Then I learned what the raiders had done to our healers.',
  ending:'The rescued herbalists tie white orchids to their staves. Varric kneels to receive the first.',
  chapters:[
   {name:'First, spare a life',target:'hunt',text:'Bring at least one soldier into Briar Forest. Win without losing a soldier.',
    check:b=>{const line=troops(b);return line.length>0&&line.every(u=>u.hp>0);}},
   {name:'The two cages',target:'elderwood',text:'Free both herbalists and win at Elderwood Grove.',
    line:'I know that scent. Someone has crushed a trail of orchid petals for us to follow.',
    check:b=>b.mission?.type==='rescue'&&missionProgress(b).complete},
   {name:'Winter bloom',target:'highpass',text:'Defeat Ylva at Highpass Shrine or hold a gate against three waves.',alternate:'defense'}
  ]
 },
 keep:{
  title:'The Ember Debt',
  vow:'The furnace fed on the names of my fallen. We must silence it before they can rest.',
  ending:'Ashfang opens his helm to the dawn. The last of his guard salute the living Crown.',
  chapters:[
   {name:'Quench the furnace',target:'ashgrove',text:'Destroy both Emberheart Totems and win at Ashveil Grove.',check:purge},
   {name:'The scattered guard',target:'ruins',text:'Win at Moonwell Ruins with a deployed Cinder Legion soldier alive, or capture a fort.',
    line:'A page survived the ashes. Every name on it belongs to my guard.',
    hint:'Recruit Cinder Legion soldiers at Cinderford or Ashfang Keep.',
    check:b=>survivors(b).some(u=>(u.regiment??regimentAt(u.origin))==='frontier'),alternate:'breach'},
   {name:'A debt in blood',target:'highpass',text:'Win at Highpass Shrine after Ashfang casts Night Harvest.',check:b=>b.officer.casts>0}
  ]
 }
};

// Store the current chapter only. Zero (or missing) means not accepted.
export const OATH_READY=4;
const unlocked=5;
const hired=(s,id)=>typeof id==='string'&&Object.hasOwn(OATHS,id)&&
 Array.isArray(s.officers)&&s.officers.includes(id);

export function oathStage(s,id){
 const stage=s.oaths?.[id];
 return hired(s,id)&&Number.isInteger(stage)&&stage>0&&stage<=unlocked?stage:0;
}

export function hydrateOaths(s){
 const clean={};
 for(const id of Object.keys(OATHS)){
  const stage=oathStage(s,id);
  if(stage)clean[id]=stage;
 }
 s.oaths=clean;
 return s;
}

export function oathObjective(s,id=s.officer){
 const stage=oathStage(s,id);
 return stage&&stage<OATH_READY?OATHS[id].chapters[stage-1]:null;
}

export const eliteUnlocked=(s,id)=>oathStage(s,id)===unlocked;

export function acceptOath(s,id,inTown=false){
 if(!inTown||!hired(s,id)||oathStage(s,id))return false;
 s.oaths??={};
 s.oaths[id]=1;
 s.journal=OATHS[id].title+' · '+oathObjective(s,id).text;
 return true;
}

export function claimOath(s,id,inTown=false){
 if(!inTown||oathStage(s,id)!==OATH_READY)return false;
 s.oaths[id]=unlocked;
 s.journal=OATHS[id].title+' fulfilled. The regiment can now be recruited in Oaths.';
 return true;
}

// Called once for a settled victory. Use the officer who actually served
// and the battle roster, never the current recruits or uncalled reserves.
export function advanceOaths(s,b){
 const id=b.officer?.id;
 if(!id||s.officer!==id||b.practice||b.border||b.fieldEvent||b.throne||b.rebellion||b.result==='defeat'||officerRematch(b,id))return '';
 const step=oathObjective(s,id);
 if(!step)return '';
 if(!step.alternate||!b[step.alternate]){
  if(step.target!==b.destination)return '';
  if(step.check&&!step.check(b))return 'Oath pending · '+step.text;
 }
 const stage=s.oaths[id]++;
 const next=oathObjective(s,id);
 return OATHS[id].title+' · '+stage+'/3 · '+(next?next.text:'Claim your regiment in War council → Oaths.');
}
