import {ultimateIcon} from './ultimate-art.js';
import {ULTIMATES,ultimateHint} from './ultimates.js';
import {ascensionIcon} from './spell-art.js';
import {MANA,classCastHint} from './combat.js';
import {canUsePotion,POTIONS} from './adventure.js';
import {ORDER_TEXT} from './orders.js';
import {missionProgress} from './missions.js';

const shared={q:{name:'Sweep',cost:MANA.q},e:{name:'Rally',cost:MANA.e}};
const consumables=[['potion','quick-heal','R'],['mana','quick-mana','T']];
const $=id=>document.getElementById(id);

function group(root,name,label){
  const box=document.createElement('div');
  box.className=name;
  box.setAttribute('role','group');
  box.setAttribute('aria-label',label);
  root.append(box);
  return box;
}

function hotkey(b,key,name,detail){
  b.classList.add('hotkey');
  const letter=document.createElement('kbd');
  letter.textContent=key.toUpperCase();
  const label=document.createElement('strong');
  label.textContent=name;
  const text=document.createElement('small');
  text.textContent=detail;
  b.replaceChildren(letter,label,text);
  b.setAttribute('aria-label',letter.textContent+' / '+name);
}

export function battleControls(root,state,battle,paused,button,act){
  const orders=group(root,'battle-orders','Warband orders');
  for(const [i,order] of ['follow','hold','attack','retreat'].entries()){
    const b=button(orders,(i+1)+' / '+order,()=>act.setOrder(order),paused);
    b.title=ORDER_TEXT[order];b.setAttribute('aria-pressed',String(battle.order===order));
    if(battle.order===order)b.className='active-order';
  }
  const spells=group(root,'battle-spells','Crown abilities');
  for(const key of ['q','e','z','x','v']){
    const skill=shared[key]??battle.loadout?.[key];
    if(!skill)continue;
    const b=button(spells,'',()=>act.cast(key));
    b.id='ability-'+key;
    hotkey(b,key,skill.name,skill.cost+' MP');
    if(skill.icon!==undefined){
      const icon=document.createElement('i');
      icon.style.backgroundPosition=(skill.icon%3*50)+'% '+(Math.floor(skill.icon/3)*50)+'%';
      if(skill.icon>=9){
        icon.style.background='#0a2426';icon.append(ascensionIcon(skill.icon));
      }
      b.prepend(icon);
      if(skill.upgraded)b.classList.add('mastered');
    }
  }
  if(battle.ultimate){
    const id=battle.ultimate.id;
    const b=button(spells,'',()=>act.cast('g'));
    b.id='ability-g';
    hotkey(b,'g',ULTIMATES[id].name,'');
    b.dataset.path=id;
    const icon=document.createElement('i');
    icon.append(ultimateIcon(id));b.prepend(icon);
  }
  const bag=group(root,'battle-bag','Potions');
  for(const [id,selector,key] of consumables){
    const item=POTIONS[id],count=state.inventory.filter(s=>s===id).length;
    const b=button(bag,'',()=>act.drink(id));
    b.id=selector;
    hotkey(b,key,item.stat.toUpperCase(),'× '+count);
    b.setAttribute('aria-label',key+' / '+item.name+' ('+count+')');
    b.title='Restore '+item.restore+' '+item.stat.toUpperCase();
    b.prepend(document.createElement('i'));
  }
  const extra=group(root,'battle-other','Battle actions');
  button(extra,paused?'Resume battle':'Pause battle',act.togglePause).id='pause-battle';
  if(battle.objective||battle.mission?.type==='rescue'){
    button(extra,battle.objective?'F / Recover cargo':'F / Free herbalist',act.collect).id='objective-action';
  }
  button(extra,battle.practice?'End practice':'Withdraw',act.withdraw);
  updateBattleControls(state,battle,paused);
}

export function updateBattleControls(state,battle,paused){
  const ultimate=$('ability-g');
  if(ultimate){
    const {id,charge,spent}=battle.ultimate;
    const label=spent?'Used':charge===100?'Ready':charge+'%';
    if(ultimate.lastElementChild.textContent!==label){
      ultimate.lastElementChild.textContent=label;
      ultimate.dataset.state=spent?'spent':charge===100?'ready':'charging';
      ultimate.style.setProperty('--charge',charge+'%');
      ultimate.setAttribute('aria-label','G / '+ULTIMATES[id].name+' / '+label);
    }
    ultimate.disabled=paused||spent;
    const hint=ultimateHint(battle)||ULTIMATES[id].description;
    if(ultimate.title!==hint)ultimate.title=hint;
  }
  const objective=$('objective-action');
  if(objective){
    const p=missionProgress(battle);
    objective.disabled=paused||!!p?.complete;
    if(p)objective.textContent='F / Free herbalist ('+p.completed+'/'+p.total+')';
  }
  const pause=$('pause-battle');
  const label=paused?'Resume battle':'Pause battle';
  if(pause.textContent!==label)pause.textContent=label;
  for(const [id,selector] of consumables)$(selector).disabled=paused||!canUsePotion(state,battle,id);
  for(const key of ['q','e','z','x','v']){
    const b=$('ability-'+key);
    if(!b)continue;
    const skill=shared[key]??battle.loadout[key];
    const hint=shared[key]?'':classCastHint(battle,key);
    const waiting=battle[key]>0;
    const short=battle.hero.mp<skill.cost;
    b.disabled=paused||waiting||short;
    // Contextual requirements stay tappable so touch players can see the reason.
    const requirement=!!hint&&!waiting&&!short&&!paused;
    b.classList.toggle('needs-target',requirement);
    const detail=waiting?battle[key].toFixed(1)+'s':skill.cost+' MP';
    const title=hint||skill.name+' · '+skill.cost+' MP';
    if(b.title!==title)b.title=title;
    const text=b.lastElementChild;
    if(text.textContent!==detail)text.textContent=detail;
  }
}
