import {CLASSES} from './classes.js';
import {NODES} from './world-data.js';
import {LEGENDS,LEGEND_SETS,activeLegends,weaponProgress} from './legendary.js';
import {MANTLES,mantleProgress} from './legendary-armor.js';

const numerals=['','I','II','III'];

function append(parent,tag,text,style){
  const el=document.createElement(tag);
  if(text)el.textContent=text;
  if(style)el.className=style;
  parent.append(el);
  return el;
}

function renderEvolution(section,id,progress,drawLegend){
  const {rank,wins,next,current,upcoming}=progress;
  const strip=append(section,'div',null,'weapon-evolution');
  const label=append(strip,'div');
  append(label,'b',next?wins+' / '+next+' battles won':'Rank III · Fully evolved');
  if(!upcoming)return;
  const meter=append(label,'progress');
  meter.max=next;
  meter.value=wins;
  meter.setAttribute('aria-label',current.name+' victories toward rank '+numerals[rank+1]);
  const preview=append(strip,'canvas');
  preview.width=92;preview.height=116;
  preview.setAttribute('aria-hidden','true');
  drawLegend(preview.getContext('2d'),id,46,58,88,112,rank+1);
  const details=append(strip,'div');
  append(details,'b','Next · '+upcoming.name);
  append(details,'span',upcoming.description);
}

function renderMantle(section,armor,{state,canEquip,button,onToggle,drawLegend,track}){
  const progress=mantleProgress(state,armor.id);
  const item=append(section,'article',null,'mantle-item');
  item.dataset.mantle=armor.id;
  item.dataset.armorRank=progress?.rank??0;
  const path=append(item,'div',null,'mantle-path');
  path.setAttribute('role','group');
  path.setAttribute('aria-label','Preview armor ranks');
  const info=append(item,'div');
  const active=state.classId===armor.classId;
  const selected=state.mantles?.includes(armor.id);
  const status=!progress?'Unclaimed':!selected?'Owned':active?'Equipped':'Dormant';
  append(info,'small','Legendary armor · '+status+(progress?' · Rank '+numerals[progress.rank]:''));
  const details=append(info,'div');
  details.setAttribute('aria-live','polite');
  const title=append(details,'strong');
  const description=append(details,'p');
  function preview(form){
    title.textContent=(form.rank===(progress?.rank??1)?'':'Preview · ')+form.name;
    description.textContent=form.description+(form.rank===3?' Triggers once per battle when a hit leaves Crown at half HP or less.':'');
    for(const choice of path.children)choice.setAttribute('aria-pressed',String(Number(choice.dataset.rank)===form.rank));
  }
  for(const form of armor.forms){
    const choice=append(path,'button');
    choice.type='button';
    choice.dataset.rank=form.rank;
    choice.setAttribute('aria-label','Preview '+form.name);
    choice.onclick=()=>preview(form);
    const icon=append(choice,'canvas');
    icon.width=148;icon.height=134;
    icon.setAttribute('aria-hidden','true');
    drawLegend(icon.getContext('2d'),armor.id,74,67,144,130,form.rank);
    append(choice,'span',numerals[form.rank]);
  }
  preview(progress?.current??armor);
  if(progress){
    append(info,'p',progress.next?progress.wins+' / '+progress.next+' battles won · Next '+progress.upcoming.name:
      'Rank III · Fully evolved','mantle-progress');
    if(canEquip&&active){
      const action=button(info,(selected?'Remove ':'Equip ')+progress.current.name,()=>onToggle(armor.id));
      action.dataset.toggleMantle=armor.id;
      action.setAttribute('aria-pressed',String(!!selected));
    }
  }else{
    const weapon=LEGENDS[armor.weapon];
    const source=NODES.find(n=>n.id===weapon.source);
    append(info,'p','Earn with '+weapon.name+' at '+source.name+'.','mantle-progress');
    if(track)button(info,'Find '+armor.name,()=>track(source.id));
  }
}

export function renderLegends(root,options){
  const {state,canEquip,button,onToggle,drawLegend,track}=options;
  const owned=new Set(state.legends??[]);
  const slots=activeLegends(state);
  const trained=CLASSES.find(c=>c.id===state.classId);
  const listing=append(root,'div',null,'legends');
  const intro=append(listing,'header',null,'legend-progress');
  const unlocked=Object.keys(MANTLES).filter(weapon=>owned.has(weapon)).length;
  append(intro,'strong',(owned.size+unlocked)+' / '+(Object.keys(LEGENDS).length+Object.keys(MANTLES).length)+' relics');
  const instruction=!trained?'Train a class in town to equip its relics.':
    !canEquip?'Return to a settlement to change relics.':
    'Win battles with your weapon or mantle equipped to evolve it. Mantles fit over regular armor. Tap a rank to preview its perks.';
  append(intro,'p',instruction);

  // Present Crown's current set first without changing the catalog order.
  const order=trained?[trained,...CLASSES.filter(c=>c!==trained)]:CLASSES;
  for(const path of order){
    const set=LEGEND_SETS[path.id];
    const active=path===trained;
    const complete=!!(active&&slots.weapon&&slots.shield);
    const section=append(listing,'section',null,'legend-set');
    section.dataset.path=path.id;
    section.dataset.complete=String(complete);
    section.setAttribute('aria-label',path.name+' relics');
    const heading=append(section,'header');
    append(heading,'h3',set.name);
    append(heading,'span',path.name+(active?' · Current':''));
    const pair=append(section,'div',null,'legend-pair');

    let evolution;
    for(const relic of Object.values(LEGENDS).filter(item=>item.classId===path.id)){
      const equipped=slots[relic.slot]===relic.id;
      const found=owned.has(relic.id);
      const progress=found?weaponProgress(state,relic.id):null;
      const form=progress?.current??relic;
      if(progress)evolution={id:relic.id,progress};
      const source=NODES.find(n=>n.id===relic.source);
      const item=append(pair,'article',null,'legend-item');
      item.dataset.relic=relic.id;
      if(progress)item.dataset.weaponRank=progress.rank;
      const icon=append(item,'canvas');
      icon.width=176;icon.height=216;
      icon.setAttribute('aria-hidden','true');
      drawLegend(icon.getContext('2d'),relic.id,88,108,166,204,progress?.rank??1);
      const info=append(item,'div');
      const status=!found?'Unclaimed':equipped?'Equipped':
        state.relics?.includes(relic.id)?'Dormant':'Owned';
      append(info,'small',relic.slot+' · '+status+(progress?' · Rank\u00a0'+numerals[progress.rank]:''));
      append(info,'strong',form.name);
      append(info,'p',form.description);
      if(!found&&track){
        const locate=button(info,'Find '+source.name,()=>track(source.id));
        locate.setAttribute('aria-label','Find '+relic.name+' at '+source.name);
      }else if(!found){
        append(info,'p','Win at '+source.name+'.','legend-source');
      }else if(active&&canEquip){
        const action=button(info,(equipped?'Remove ':'Equip ')+form.name,()=>onToggle(relic.id));
        action.dataset.toggleRelic=relic.id;
        action.setAttribute('aria-pressed',String(equipped));
      }else if(!active){
        append(info,'p','Requires '+path.name+'.','legend-source');
      }
    }
    if(evolution)renderEvolution(section,evolution.id,evolution.progress,drawLegend);
    const footer=append(section,'footer');
    append(footer,'b',complete?'Set bonus active':'Equip weapon and shield');
    append(footer,'span',set.description);
    const armor=Object.values(MANTLES).find(item=>item.classId===path.id);
    renderMantle(section,armor,options);
  }
}
