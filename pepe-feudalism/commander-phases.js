import {TROOPS} from './campaign.js';

// Stage numbers describe the encounter. The separate phase pointer still
// alternates between the two spells of that stage on each successful cast.
export const STAGES={
  outpost:[{
    threshold:.6,name:'Furnace Guard',
    summon:{name:'Ember Lancer',type:'spearman',count:2,speed:110,range:78},
    spells:[
      {name:'Twin Brands',pattern:'brands',hint:'Leave both circles',damage:40,warning:1.7},
      {name:'Firebreak',pattern:'firebreak',hint:'Step sideways into a gap',damage:46,warning:1.65}
    ]
  }],
  highpass:[{
    threshold:.6,name:'Frozen Hunt',
    summon:{name:'Frost Ranger',type:'archer',count:2,range:295},
    spells:[
      {name:'Glacier Fan',pattern:'fan',hint:'Move up or down',damage:30,drain:16,warning:1.7},
      {name:'Deep Whiteout',pattern:'blizzard',hint:'Enter the small clear circle',damage:40,drain:20,warning:2.05}
    ]
  }],
  jadeforest:[{
    threshold:.6,name:'Thorn Court',
    summon:{name:'Thorn Keeper',type:'holyMage',count:1,hp:88,damage:11},
    spells:[
      {name:'Vine Cage',pattern:'cage',hint:'Step between the vines',damage:32,leech:16,warning:1.7},
      {name:'Scarlet Grove',pattern:'grove',hint:'Avoid all three patches',damage:41,leech:26,warning:1.85}
    ]
  }],
  keep:[{
    threshold:.6,name:'Dusk Guard',
    summon:{name:'Dusk Knight',type:'shadowKnight',count:1},
    spells:[
      {name:'Dusk Cross',pattern:'dusk',hint:'Step diagonally into a gap',damage:46,warning:1.8},
      {name:'Narrow Eclipse',pattern:'penumbra',hint:'Stand between the rings',damage:59,warning:2.05}
    ]
  },{
    threshold:.3,name:'Last Stand',
    summon:{name:'Dusk Knight',type:'shadowKnight',count:1,speed:103},
    spells:[
      {name:'Crownfall',pattern:'crownfall',hint:'Step diagonally inside the ring',damage:52,warning:1.9},
      {name:'Last Eclipse',pattern:'totality',hint:'Step up or down into the ring',damage:62,warning:2.1}
    ]
  }]
};

function threshold(c,unit){
  const next=STAGES[c.id][c.stage-1];
  return next?Math.floor(unit.max*next.threshold):0;
}

// Several soldiers and a spell can land on the same frame. Stop at the
// next health boundary until stepCommander has queued its wave once.
export function commanderDamage(b,unit,damage){
  const c=b.commander;
  if(!c||c.caster!==unit.id)return damage;
  if(b.time<c.wardUntil)return 0;
  return Math.min(damage,Math.max(0,unit.hp-threshold(c,unit)));
}

function reserve(b,spec){
  const {type,name}=spec,base=TROOPS[type],hp=spec.hp??base.hp;
  return {
    team:1,type,origin:b.enemyOrigin,summonId:b.commander.id,summonName:name,
    hp,max:hp,damage:spec.damage??base.damage,range:spec.range??base.range,
    speed:spec.speed??base.speed,cd:0,flash:0,swing:0,moving:false,facing:-1
  };
}

export function advanceStage(b,c,unit){
  if(unit.hp>threshold(c,unit))return;
  const {name,summon}=STAGES[c.id][c.stage-1];
  c.stage++;
  c.stageSince=b.time;
  c.stageName=name;
  c.summoned+=summon.count;
  // A short ward lets the commander begin the new pattern under heavy fire.
  // A warning already on the ground keeps its zones and full reaction time.
  c.wardUntil=Math.max(b.time,c.cast?.impact??0)+2.6;
  if(!c.cast)c.next=b.time+.4;
  c.feedback={text:name+' · '+summon.count+' × '+summon.name,until:b.time+1.5};
  // Keep the shared arrival queue, unit ID allocator and 12-enemy field cap.
  // This also prevents victory before the last summoned unit has fought.
  b.enemyReserves??=[];
  for(let i=0;i<summon.count;i++)b.enemyReserves.unshift(reserve(b,summon));
  b.enemyReinforcementCd=Math.min(b.enemyReinforcementCd??0,.65);
}
