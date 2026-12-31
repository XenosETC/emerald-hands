import {reigningName} from './succession.js';
import {envoyGain} from './diplomacy.js';
import {FORTS} from './forts.js';
import {BANDS} from './warfare.js';
import {standard} from './war-art.js';
import {reliefNames} from './relief.js';
import {TERMS,RIVAL,alliedSite,refusal,negotiate} from './diplomacy.js';

function add(parent,tag,text){
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  parent.append(el);
  return el;
}

const signed=n=>n>0?'+'+n:String(n);
function relationship(state,site,r){
  if(state.war.threat?.site===site)return 'Invading';
  if(r.pact){
    const name=r.pact==='alliance'?'Alliance':'Truce';
    return name+' · '+r.turns+(r.turns===1?' turn left':' turns left');
  }
  if(r.standing<=RIVAL)return 'Rivals';
  return r.standing>=TERMS.alliance.minimum?'Friendly':'Neutral';
}

function delegation(grid,site,{state,body,act,button},canEdit){
  const r=state.diplomacy[site],band=BANDS[site];
  const card=add(grid,'article');
  card.dataset.faction=site;
  card.setAttribute('aria-label',band.name);
  card.tabIndex=-1;
  const header=add(card,'header');
  const crest=standard(site);
  crest.setAttribute('aria-hidden','true');
  header.append(crest);
  const title=add(header,'div');
  add(title,'small',FORTS[site].name+' · '+reigningName(state,site));
  add(title,'h3',band.name);
  add(title,'span',relationship(state,site,r));
  const section=add(card,'section');
  const info=add(section,'div');
  info.className='standing';
  add(info,'strong','Standing '+signed(r.standing));
  const scale=add(info,'div');
  scale.setAttribute('aria-hidden','true');
  scale.style.setProperty('--rank',(r.standing+100)/2+'%');
  const offers=add(section,'div');
  offers.className='treaty-offers';
  function offer(action,name){
    const reason=refusal(state,site,action,canEdit);
    const cost=TERMS[action].cost;
    const label=cost?name+' · '+cost+' gold':name+' · −'+TERMS.break.penalty+' standing';
    const control=button(offers,label,()=>{
      if(!negotiate(state,site,action,canEdit))return;
      act.councilChanged(state.journal,'[data-faction="'+site+'"]');
      // The council rebuilds after an order. Keep keyboard focus on this
      // delegation without snapping a phone back to the first faction.
      body.querySelector('[data-faction="'+site+'"]')?.focus({preventScroll:true});
    },!!reason);
    control.dataset.proposal=action;
    if(reason)add(control,'small',reason);
  }
  add(section,'small','Envoy · +'+envoyGain(state,site)+' standing');
  offer('envoy','Send envoy');
  if(!r.pact)offer('truce','Sign truce');
  if(r.pact==='truce')offer('alliance','Form alliance');
  if(r.pact==='alliance')add(offers,'strong','Wave 2 · '+reliefNames(site));
  if(r.pact)offer('break','Break '+r.pact);
}

export function renderDiplomacy(ctx,canEdit){
  const {body,state}=ctx;
  const {truce,alliance,envoy}=TERMS;
  const brief=add(body,'div');
  brief.className='treaty-brief';
  add(brief,'p','Send one envoy per turn for at least +'+envoy.gain+' standing. A '+truce.turns+'-turn truce stops new invasions and blocks your siege of that fort.');
  add(brief,'p','At '+alliance.minimum+' standing, upgrade a truce to an '+alliance.turns+'-turn alliance. Your soldiers gain 15 HP. Two allies join wave 2 of gate defenses. Other factions lose '+alliance.rivalCost+' standing.');
  const details=add(brief,'details');
  add(details,'summary','How battles affect standing');
  add(details,'p','Back a faction in a border war for +30 on victory or +10 on defeat. Its opponent loses 15. Capturing a faction’s fort costs 10 standing. Rivals at '+RIVAL+' or lower refuse new truces.');
  const grid=add(body,'div');
  grid.className='treaty-grid';
  for(const site of Object.keys(FORTS))delegation(grid,site,ctx,canEdit);
  const ally=alliedSite(state);
  return state.gold+' gold · '+(ally?'Allied with '+BANDS[ally].name:'One alliance at a time');
}
