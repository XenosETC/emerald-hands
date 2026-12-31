import {loadArt,drawSprite} from './atlas.js';
import {heldForts} from './forts.js';
import {PROJECTS,claimCount,projectStatus,upgradeKingdom,kingdomIncome} from './kingdom.js';

export const kingdomImage=loadArt('kingdom-v1.webp');
// The brazier flame rises to the foot of the barracks in the 1254px sheet.
const buildings=[[18,12,598,550],[617,16,637,539],[20,597,634,613],[770,558,326,666]];

const notes={
  masonry:'Strengthen every gate when defending a fortress.',
  barracks:'Train every soldier, including reserves, for extra health.',
  trade:'Collect gold for each fort you hold after a victory.',
  beacons:'Gain warning turns for new invasions. Current deadlines stay fixed.'
};
const numerals=['','I','II','III'];

function add(parent,tag,text=''){
  const el=document.createElement(tag);
  el.textContent=text;
  parent.append(el);
  return el;
}

function drawBuilding(header,frame){
  const canvas=add(header,'canvas');
  canvas.width=canvas.height=210;
  canvas.setAttribute('aria-hidden','true');
  function paint(){
    drawSprite(canvas.getContext('2d'),kingdomImage,buildings[frame],105,105,200,200);
  }
  if(kingdomImage.naturalWidth)paint();
  else kingdomImage.addEventListener('load',paint,{once:true});
}

function projectCard(parent,state,id,canEdit,onChange){
  const {frame,name,values,unit}=PROJECTS[id];
  const {tier,cost,missing,shortfall,ready}=projectStatus(state,id);
  const card=add(parent,'article');
  card.dataset.project=id;
  card.tabIndex=-1;
  card.setAttribute('aria-label',name+' · '+(tier?'Tier '+numerals[tier]:'Unbuilt'));
  const header=add(card,'header');
  drawBuilding(header,frame);
  const info=add(header,'div');
  add(info,'small',tier?'Tier '+numerals[tier]:'Unbuilt');
  add(info,'h3',name);
  add(info,'p',notes[id]);
  const tiers=add(card,'ol');
  tiers.setAttribute('aria-label',name+' upgrades');
  for(let i=1;i<values.length;i++){
    const entry=add(tiers,'li');
    entry.dataset.built=i<=tier;
    if(i===tier)entry.setAttribute('aria-current','step');
    add(entry,'b',numerals[i]);
    add(entry,'span','+'+values[i]+' '+(id==='beacons'&&values[i]===1?'turn':unit));
  }

  const buy=add(card,'button');
  buy.type='button';
  buy.disabled=!canEdit||!ready;
  if(!cost)buy.textContent=name+' complete';
  else if(!canEdit)buy.textContent='Visit a settlement';
  else if(missing)buy.textContent='Capture '+missing+' more fort'+(missing===1?'':'s')+' · '+cost+' gold';
  else if(shortfall)buy.textContent='Need '+shortfall+' more gold · '+cost+' total';
  else buy.textContent=(tier?'Upgrade ':'Build ')+name+' · '+cost+' gold';
  buy.onclick=()=>{
    if(tier!==projectStatus(state,id).tier||!upgradeKingdom(state,id,canEdit))return;
    const body=parent.parentElement;
    onChange();
    const updated=body?.querySelector('[data-project="'+id+'"]');
    (updated?.querySelector('button:enabled')??updated)?.focus({preventScroll:true});
  };
}

export function renderKingdom(body,state,onChange,canEdit=true){
  const summary=add(body,'div');
  summary.className='kingdom-summary';
  summary.setAttribute('role','status');
  const count=claimCount(state);
  add(summary,'span',count+(count===1?' fort captured':' forts captured'));
  add(summary,'span',heldForts(state).length+' held');
  add(summary,'strong','Trade · +'+kingdomIncome(state)+' gold per victory');
  const grid=add(body,'div');
  grid.className='kingdom-grid';
  for(const id of Object.keys(PROJECTS))projectCard(grid,state,id,canEdit,onChange);
}
