import {defenseHint} from './defense.js';
import {COMMANDERS,commanderSpell,inDanger} from './commanders.js';
import {siegeHint} from './siege.js';

// A tap sets a short walking target. It uses the same speed, movement limits,
// dash rules and enemy targeting as tapping a clear patch of ground.
const directions=[
  ['↖','up left',-1,-1],['↑','up',0,-1],['↗','up right',1,-1],
  ['←','left',-1,0],['■','stop',0,0],['→','right',1,0],
  ['↙','down left',-1,1],['↓','down',0,1],['↘','down right',1,1]
];

export function walkStep(b,dx,dy){
  const length=Math.hypot(dx,dy);
  b.attack=false;b.targetId=null;
  b.target=length?{
    x:Math.max(35,Math.min(1165,b.hero.x+dx*145/length)),
    y:Math.max(230,Math.min(600,b.hero.y+dy*145/length))
  }:null;
}

export function buildPad(root,b,button,paused){
  root.replaceChildren();
  root.hidden=!b;
  if(!b)return;
  const pad=document.createElement('div');
  pad.className='walk-buttons';
  for(const [glyph,label,dx,dy] of directions){
    const key=button(pad,glyph,()=>walkStep(b,dx,dy),paused);
    key.setAttribute('aria-label',dx||dy?'Step '+label:'Stop Crown');
  }
  const prompt=document.createElement('div');
  prompt.className='walk-prompt';
  prompt.innerHTML='<strong></strong><span></span><progress max="1" aria-label="Time until impact" hidden></progress>';
  root.append(pad,prompt);
}

export function updatePad(root,b,paused){
  const c=b.commander,cast=c?.cast??b.siege?.cast??b.defense?.cast;
  const prompt=root.lastElementChild;
  const [title,text,meter]=prompt.children;
  const danger=cast&&(!!b.defense||inDanger(cast.zones,b.hero));
  const stage=c?.stage>1&&!c.defeated?['','','II · ','III · '][c.stage]:'';
  const next=paused?'Paused':b.defense?'Wave '+b.defense.wave+' · Gate '+b.defense.gate+' HP':stage+(cast?.name??(b.siege?'Outer gate':c&&!c.defeated?COMMANDERS[c.id].name:'Move Crown'));
  const advice=paused?'Resume to move.':b.defense?defenseHint(b):b.siege?siegeHint(b):cast?(danger?cast.hint:c.wardUntil>b.time?'Safe · Stagger to break ward':'Safe here · hold still'):
    c?.feedback?.until>b.time?c.feedback.text:
    b.volley?.target?'Leave the red circle':c&&!c.defeated?'Next · '+commanderSpell(c).name:
    'Tap an arrow to step. Tap a foe to attack.';
  if(title.textContent!==next)title.textContent=next;
  if(text.textContent!==advice)text.textContent=advice;
  const tone=cast&&!paused?(danger?'danger':'safe'):'idle';
  if(prompt.dataset.tone!==tone)prompt.dataset.tone=tone;
  if(meter.hidden===!!cast)meter.hidden=!cast;
  if(cast)meter.value=Math.max(0,(cast.impact-b.time)/cast.warning);
}
