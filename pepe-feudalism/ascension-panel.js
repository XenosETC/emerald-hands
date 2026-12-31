import {heroStats} from './hero-stats.js';
import {ascensionIcon} from './spell-art.js';

// Selecting an icon previews it. Only explicit training buttons write choices.
export function renderAscension(root,{state,path,active,canTrain,choice,onSelect,onAscension,onAugment,onPractice,opponent,rank,stage}){
  const learned=active?state.ascension??0:0;
  const selected=path.ascensions[choice-1];
  const unlocked=active&&canTrain&&state.level>=4;
  const explain=!canTrain?'Return to a settlement to train.':!active?'Train as '+path.name+' first.':
    state.level<4?'Choose a V skill at level 4.':!learned?'Learn one V skill. Retraining is free.':
    'Changing V clears its augment. Retrain for free in town.';
  const cooldown=Number((selected.cooldown*Math.max(.5,1-heroStats(state).wisdom*.02)).toFixed(2));
  root.innerHTML=`
    <h3>Level 4 · Ascension</h3>
    <div class="ascension-nodes"></div>
    <div class="path-detail" aria-live="polite"><strong></strong><p></p></div>
    <button type="button" class="learn-v"></button>
    <p class="v-requirement"></p>
    <h3>Level 6 · Choose an augment</h3>
    <div class="augment-nodes"></div>
    <p class="v-note"></p>`;
  const find=selector=>root.querySelector(selector);
  path.ascensions.forEach((skill,i)=>{
    const node=document.createElement('button');
    node.type='button';node.dataset.skill=skill.id;
    node.setAttribute('aria-pressed',String(i+1===choice));
    node.onclick=()=>onSelect(i+1);
    node.append(ascensionIcon(skill.icon),skill.name);
    if(i+1===learned)node.dataset.learned='true';
    find('.ascension-nodes').append(node);
  });
  find('.path-detail strong').textContent=selected.name+' · '+selected.cost+' MP · '+cooldown+'s';
  find('.path-detail p').textContent=selected.description;
  const learn=find('.learn-v');
  learn.disabled=!unlocked||learned===choice;
  learn.textContent=(learned===choice?'Learned · ':'Learn ')+selected.name;
  learn.onclick=()=>onAscension(choice);
  find('.v-requirement').textContent=explain;
  selected.augments.forEach((aug,i)=>{
    const chosen=learned===choice&&state.augment===i+1;
    const b=document.createElement('button');
    b.type='button';b.dataset.augment=i+1;
    b.setAttribute('aria-pressed',String(chosen));
    const name=document.createElement('strong');
    name.textContent=(chosen?'✓ ':'')+aug.name;
    const text=document.createElement('small');
    text.textContent=aug.description;
    b.append(name,text);b.onclick=()=>onAugment(i+1);
    b.disabled=chosen||!unlocked||learned!==choice||state.level<6;
    find('.augment-nodes').append(b);
  });
  find('.v-note').textContent=state.level<6?'Train one augment at level 6.':
    learned!==choice?'Learn '+selected.name+' to train an augment.':
    state.augment?selected.augments[state.augment-1].name+' active. Choose the other effect to switch.':
    'Choose one effect to enhance your V skill.';
  if(canTrain){
    const box=document.createElement('section');
    box.className='trial-mode';
    const title=document.createElement('strong');
    title.textContent=opponent?'Enter trial with '+selected.name:'Practice '+selected.name;
    box.append(title);
    const choices=document.createElement('div');
    choices.className='practice-choices';
    selected.augments.forEach((aug,i)=>{
      const b=document.createElement('button');
      b.type='button';
      b.className='try-v';
      b.textContent=aug.name;
      b.setAttribute('aria-label',title.textContent+' · '+aug.name);
      b.onclick=()=>onPractice(path.id,(active&&state.branch)||choice,choice,i+1,opponent,rank,stage);
      choices.append(b);
    });
    box.append(choices);
    find('.v-note').after(box);
  }
}
