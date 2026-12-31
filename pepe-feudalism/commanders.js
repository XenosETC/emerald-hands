import {STAGES,advanceStage} from './commander-phases.js';
export {commanderDamage} from './commander-phases.js';

// A commander is a member of the ordinary enemy roster. Warnings are fixed
// snapshots of the ground, so Crown can dodge by mouse, touch or keyboard.
export const COMMANDERS={
  outpost:{
    name:'Marshal Pyre',
    description:'Leave Scorch Brand and sidestep Furnace Wall. At 60% HP, Pyre calls two fast Ember Lancers and ignites both flanks.',
    spells:[
      {name:'Scorch Brand',hint:'Leave the burning circle',damage:36,warning:1.7,pattern:'circle'},
      {name:'Furnace Wall',hint:'Move left or right',damage:44,warning:1.55,pattern:'wall'}
    ]
  },
  highpass:{
    name:'Ylva Frostveil',
    description:'Move vertically past Ice Fangs and shelter in the clear circle during Whiteout. Frost drains MP. At 60% HP, two Frost Rangers join and the shelter shrinks.',
    spells:[
      {name:'Ice Fangs',hint:'Move up or down',damage:28,drain:12,warning:1.75,pattern:'fangs'},
      {name:'Whiteout',hint:'Reach the clear circle',damage:38,drain:18,warning:2.1,pattern:'shelter'}
    ]
  },
  jadeforest:{
    name:'Varric the Thorn',
    description:'Dodge Briar Lash vertically and leave both Blood Orchard patches. Hits heal Varric. At 60% HP, a Thorn Keeper heals his allies and a third patch appears.',
    spells:[
      {name:'Briar Lash',hint:'Move up or down',damage:30,leech:12,warning:1.6,pattern:'lash'},
      {name:'Blood Orchard',hint:'Avoid both thorn patches',damage:38,leech:24,warning:1.8,pattern:'orchard'}
    ]
  },
  keep:{
    name:'Lord Ashfang',
    description:'Dodge Shadow Cross diagonally and stand between the Eclipse rings. At 60% and 30% HP, a Dusk Knight joins and the gaps narrow.',
    spells:[
      {name:'Shadow Cross',hint:'Move diagonally',damage:42,warning:1.7,pattern:'cross'},
      {name:'Eclipse',hint:'Stand between the rings',damage:56,warning:2.1,pattern:'eclipse'}
    ]
  }
};

export function configureCommander(b,id){
  const spec=COMMANDERS[id];
  if(!spec)return;
  const enemies=b.units.filter(u=>u.team===1&&!u.structure);
  // Keep Varric and Ashfang intact; promote a rear soldier elsewhere without
  // expanding the troop count or changing the reserve queue.
  const caster=enemies.find(u=>u.captain)??enemies.at(-1);
  if(!caster)return;
  if(!caster.captain){
    caster.captain=spec.name;
    caster.hp=caster.max=id==='outpost'?166:142;
  }
  caster.commanderId=id;
  b.commander={
    id,caster:caster.id,stage:1,stageName:'Opening',stageSince:0,wardUntil:0,summoned:0,
    phase:1,next:1.4,cast:null,feedback:null,landing:null,
    record:{dodges:0,blocks:0,interrupts:0,hits:0}
  };
}

export function commanderSpell(c){
  const spec=c.stage>1?STAGES[c.id][c.stage-2]:COMMANDERS[c.id];
  return spec.spells[c.phase-1];
}

const disk=(x,y,r)=>({shape:'disk',x,y,r});
const band=(x,y,w,h)=>({shape:'band',x,y,w,h});
function zonesFor(b,pattern){
  const {x,y}=b.hero;
  const towardCenter=x<600?1:-1;
  const outside=r=>({shape:'outside',x,y,r});
  const cross=w=>[band(x,415,w,440),band(600,y,1200,w)];
  switch(pattern){
    case 'circle':return [disk(x,y,99)];
    case 'wall':return [band(x,415,148,440)];
    case 'brands':return [disk(x,y,110),disk(x+towardCenter*208,y,96)];
    case 'firebreak':return [band(x,415,166,440),disk(x-235,y,64),disk(x+235,y,64)];
    case 'fangs':return [-154,0,154].map(dx=>disk(x+dx,y,75));
    case 'shelter':return [{shape:'outside',x:x+(x<600?155:-155),y,r:95}];
    case 'fan':return [-2,-1,0,1,2].map(i=>disk(x+i*180,y+Math.sign(i)*50,88));
    case 'blizzard':return [{shape:'outside',x:x+towardCenter*175,y,r:72}];
    case 'lash':return [band(600,y,1200,120)];
    case 'cage':return [band(600,y,1200,142),disk(x,y-205,48),disk(x,y+205,48)];
    case 'grove':
    case 'orchard':{
      const allies=b.units.filter(u=>u.team===0&&!u.hero&&u.hp>0);
      const distance=u=>Math.hypot(x-u.x,y-u.y);
      const nearest=allies.sort((a,c)=>distance(a)-distance(c))[0];
      const other=nearest??{x:x+(x<600?168:-168),y};
      const zones=[disk(x,y,88),disk(other.x,other.y,88)];
      // Mirror the mark across Crown. This always leaves a perpendicular exit.
      if(pattern==='grove')zones.push(disk(2*x-other.x,2*y-other.y,88));
      return zones;
    }
    case 'cross':return cross(116);
    case 'eclipse':return [disk(x,y,84),outside(190)];
    case 'dusk':return [...cross(138),...[-165,165].flatMap(dx=>[-165,165].map(dy=>disk(x+dx,y+dy,52)))];
    case 'penumbra':return [disk(x,y,105),outside(174)];
    case 'crownfall':return [...cross(148),outside(166)];
    case 'totality':return [disk(x,y,115),outside(170),band(600,y,1200,80)];
  }
}

// One hit per cast even if Crown stands in more than one warning area.
export function inDanger(zones,point){
  return zones.some(z=>{
    const dx=Math.abs(point.x-z.x),dy=Math.abs(point.y-z.y);
    if(z.shape==='band')return dx<=z.w/2&&dy<=z.h/2;
    const d=Math.hypot(dx,dy);
    return z.shape==='outside'?d>=z.r:d<=z.r;
  });
}

function feedback(b,c,text){
  c.feedback={text,until:b.time+1.35};
}

function impact(b,c,unit,damage){
  const cast=c.cast;
  c.cast=null;
  c.landing={...cast,at:b.time};
  const h=b.hero;
  if(!inDanger(cast.zones,h)){
    c.record.dodges++;
    return feedback(b,c,'Dodged');
  }
  const previous=h.hp,parrying=h.parry>0;
  damage(b,unit,h,cast.damage);
  if(parrying||h.hp===previous){
    c.record.blocks++;
    return feedback(b,c,parrying?'Parried':'Blocked');
  }
  c.record.hits++;
  if(cast.drain){
    const amount=Math.min(h.mp,cast.drain);
    h.mp-=amount;
    feedback(b,c,'Frost hit   −'+Math.ceil(amount)+' MP');
  }else if(cast.leech){
    const heal=Math.min(unit.max-unit.hp,cast.leech,previous-h.hp);
    unit.hp+=heal;
    if(heal>0)b.effects.push({x:unit.x,y:unit.y-84,text:'+'+heal,life:.6,healing:true});
    feedback(b,c,heal?'Varric recovered '+heal+' HP':'Briars hit');
  }else feedback(b,c,'Hit   −'+(previous-h.hp)+' HP');
}

export function stepCommander(b,damage){
  const c=b.commander;
  if(!c||c.defeated)return;
  const unit=b.units.find(u=>u.id===c.caster);
  if(!unit||unit.hp<=0){
    if(c.cast)c.record.interrupts++;
    feedback(b,c,c.cast?'Cast broken · Commander slain':'Commander slain');
    c.cast=null;c.defeated=true;
    return;
  }
  advanceStage(b,c,unit);
  // Stagger is an interrupt. A rooted commander can still cast, just like
  // other rooted soldiers can still attack.
  if(unit.stagger>0){
    if(c.cast){
      const warded=c.wardUntil>b.time;
      if(warded)c.wardUntil=b.time;
      c.cast=null;
      c.record.interrupts++;
      c.next=b.time+2.8;
      feedback(b,c,warded?'Interrupted · Ward broken':'Interrupted');
    }
    return;
  }
  if(c.cast){
    if(b.time<c.cast.impact)return;
    const changingStage=c.cast.stage<c.stage;
    unit.swing=.22;
    impact(b,c,unit,damage);
    c.phase=c.phase===1?2:1;
    const recovery=changingStage ? .4 : c.stage===3 ? 1.7 : c.stage===2 ? 2.1 : 2.85;
    c.next=b.time+recovery;
    return;
  }
  if(b.time<c.next)return;
  const spell=commanderSpell(c);
  c.cast={
    ...spell,stage:c.stage,zones:zonesFor(b,spell.pattern),started:b.time,impact:b.time+spell.warning,
    origin:{x:b.hero.x,y:b.hero.y}
  };
  unit.facing=b.hero.x<unit.x?-1:1;
  unit.moving=false;
}

export function commanderReport(c){
  if(!c?.record)return '';
  const {dodges,blocks,interrupts,hits}=c.record;
  const total=dodges+blocks+interrupts+hits;
  if(!total&&!c.summoned)return '';
  const name=c.captain??COMMANDERS[c.id].name;
  const stage=c.captain?c.phase:c.stage;
  const wave=c.summoned?' · Stage '+stage+' · '+c.summoned+' reinforcement'+(c.summoned===1?'':'s')+' called':'';
  return name+' · '+dodges+' dodged · '+blocks+' blocked · '+interrupts+' interrupted · '+hits+' hit'+wave;
}
