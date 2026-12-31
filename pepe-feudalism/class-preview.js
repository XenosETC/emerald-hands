import {STAGES} from './commander-phases.js';
import {renderUltimate} from './ultimate-panel.js';
import {COMMANDERS} from './commanders.js';
import {commanderPortrait} from './commander-portraits.js';
import {legendImage,evolutionImage,mantleImage,drawMantle,drawEquippedLegends} from './legend-art.js';
import {weaponName,LEGEND_SETS,trialSet,activeLegends,activeMantle,MANTLES} from './legendary.js';
import {renderAscension} from './ascension-panel.js';
import {heroStats} from './hero-stats.js';
import {kits,drawRegalia,kitWeapon,kitShield} from './class-kit.js';
import {loadArt} from './atlas.js';
import {crownAppearance, equippedPose, drawCrownFrame} from './crown-equipped.js';
import {ARMOR} from './equipment.js';
import {CLASSES,CLASS_LEVELS,classLoadout} from './classes.js';
import {previewSpell} from './spell-art.js';

const rules={
  faultLine:' Captains recover twice as fast.',
  briarRing:' Rooted foes can still attack. Captains recover twice as fast.',
  warHorn:' Captains resist knockback.',
  undertow:' Captains resist the pull.'
};

const poses = ['Ready','Step','Strike','Stride'];
const art = new Map();
function getImage(file) {
  if (!art.has(file) || (art.get(file).complete && !art.get(file).naturalWidth)) art.set(file,loadArt(file));
  return art.get(file);
}

function drawLoadout(canvas,kit,index,borrowed,rank=1) {
  const g=canvas.getContext('2d');
  const appearance=crownAppearance(kit);
  const crown=getImage(appearance.src.slice('assets/'.length));
  const pose=equippedPose(index,appearance.key);
  g.clearRect(0,0,canvas.width,canvas.height);
  if (!crown.naturalWidth) return;
  g.save();
  g.translate(index===2?298:276,350);
  g.scale(2,2);
  if(borrowed)drawMantle(g,MANTLES[borrowed.weapon].forms[rank-1],pose);
  drawCrownFrame(g,crown,pose,.25);
  const angle=index===2?1.33:.53;
  if(borrowed)drawEquippedLegends(g,borrowed,pose,angle,rank);
  else drawRegalia(g,kit,pose,angle);
  g.restore();
}

function trainingHint(state,path,active,canTrain){
  if(!canTrain)return 'Visit a settlement to train or change a skill.';
  if(!active)return state.classId
    ? 'Switching resets X, V and their upgrades. Retrain for free.'
    : 'Your first skill is ready to learn. Training is free.';
  if(state.level<CLASS_LEVELS.branch)return 'Reach level 2 to choose your X skill.';
  if(!state.branch)return 'Select one branch for X. You can change it for free in town.';
  if(state.level<CLASS_LEVELS.mastery)return 'Level 3 unlocks a mastery for Z or X.';
  if(state.level>=CLASS_LEVELS.ascension&&!state.ascension)return 'Open V · Ascension to learn a third skill.';
  if(state.level<CLASS_LEVELS.both)return state.mastery
    ? 'You can change your mastery here. Level 5 unlocks both.'
    : 'Choose a mastery. Level 5 unlocks both.';
  return 'Z and X mastered. '+(!state.ascension?'Choose your V skill.':state.level<6?'Choose a V augment at level 6.':'V augments are available.');
}

export function renderClassPreview(root,{state={level:1},canTrain=false,onClass,onBranch,onMastery,onOutfit,onPractice,trial,onAscension,onAugment,advanced=false,setAdvanced}={}){
  root.innerHTML=`
    <div class="path-tabs" role="group" aria-label="Class preview"></div>
    <section class="path-training">
      <div><strong></strong><p aria-live="polite"></p></div>
      <button type="button"></button>
    </section>
    <div class="path-body">
      <section class="path-portrait">
        <canvas class="path-hero" width="610" height="390"></canvas>
        <div class="pose-tabs" role="group" aria-label="Crown pose"></div>
        <p class="path-role"></p>
        <p class="path-kit"></p>
        <div class="path-outfit"><button type="button"></button></div>
        <section class="practice-box trial-box" hidden>
          <strong>Commander trials</strong>
          <div class="trial-opponents" role="group" aria-label="Practice opponent"></div>
          <p class="trial-rules"></p>
          <div class="trial-phases" role="group" aria-label="Starting phase"></div>
          <div class="loan-ranks" role="group" aria-label="Trial weapon and armor rank"></div>
          <p class="trial-info"></p>
        </section>
        <section class="practice-box base-practice">
          <strong>Practice arena</strong>
          <p>Try either branch at level 5 with loaned gear and potions. Your campaign stays unchanged.</p>
          <div class="practice-choices"></div>
        </section>
      </section>
      <section class="path-tree">
        <div class="tier-tabs">
          <button type="button">Z + X · Skills</button>
          <button type="button">V · Ascension</button>
          <button type="button">G · Ultimate</button>
        </div>
        <div class="ultimate-tree" hidden></div>
        <div class="ascension-tree" hidden></div>
        <div class="base-tree">
        <div class="path-skills" role="group" aria-label="Inspect skills">
          <div class="path-trunk"></div>
          <div class="path-forks"></div>
        </div>
        <div class="path-branch" role="group" aria-label="Choose a level 2 skill"></div>
        <div class="path-detail" aria-live="polite">
          <strong></strong>
          <p class="path-effect"></p>
          <p class="path-boost"></p>
        </div>
        <h3>Level 3 · Mastery</h3>
        <div class="path-mastery" role="group" aria-label="Choose a mastery"></div>
        <p class="path-cap"></p></div>
      </section>
    </div>`;
  const find=selector=>root.querySelector(selector);
  const hero=find('.path-hero'),train=find('.path-training button');
  const current=classLoadout(state);
  let pathIndex=Math.max(0,CLASSES.findIndex(p=>p.id===(trial?.id??current?.id)));
  let poseIndex=0,skillIndex=trial?.branch??(current?.x?state.branch:0);
  let opponent=trial?.opponent??null;
  let rank=trial?.rank??1,stage=trial?.stage??1;
  const phases=['I','II','III'].map((name,i)=>makeButton('.trial-phases','Phase '+name,()=>{
    stage=i+1;
    render();
  }));
  advanced=Number(advanced);
  const ranks=['I','II','III'].map((name,i)=>makeButton('.loan-ranks','Rank '+name,()=>{
    rank=i+1;
    render();
  }));
  let vChoice=trial?.ascension||state.ascension||1;
  const tiers=[...root.querySelectorAll('.tier-tabs button')];
  tiers.forEach((b,i)=>b.onclick=()=>{
    advanced=i;setAdvanced(advanced);render();
  });
  function makeButton(selector,label,onClick){
    const b=document.createElement('button');
    b.type='button';
    b.textContent=label;
    b.onclick=onClick;
    find(selector).append(b);
    return b;
  }
  const tabs=CLASSES.map(({id,name},i)=>{
    const b=makeButton('.path-tabs',name,()=>{
      pathIndex=i;
      vChoice=current?.id===id?state.ascension||1:1;
      skillIndex=current?.id===id&&current.x?state.branch:0;
      render();
    });
    const icon=document.createElement('span');
    icon.style.backgroundPositionX=(50*i)+'%';
    b.prepend(icon);
    b.dataset.active=String(id===current?.id);
    return b;
  });
  const poseButtons=poses.map((name,i)=>makeButton('.pose-tabs',name,()=>{poseIndex=i;render();}));
  const nodes=[0,1,2].map(i=>makeButton(i?'.path-forks':'.path-trunk','',()=>{
    skillIndex=i;
    render();
    const path=CLASSES[pathIndex],skill=path.skills[i],kit=kits[path.id];
    // On phones keep the spell and the tapped node in view together.
    const panel=root.closest('#scroll-panel');
    if(panel){
      const top=hero.getBoundingClientRect().top;
      const detail=find('.base-tree .path-detail').getBoundingClientRect();
      const view=panel.getBoundingClientRect();
      if(top<view.top||detail.bottom>view.bottom){
        panel.scrollTop+=Math.min(top,detail.top)-view.top-12;
      }
    }
    previewSpell(hero,skill.icon,()=>drawLoadout(hero,kit,poseIndex));
  }));
  const branches=[1,2].map(i=>{
    const b=makeButton('.path-branch','',()=>onBranch(i));
    b.dataset.branch=i;
    return b;
  });
  const masteries=[1,2].map(i=>{
    const b=makeButton('.path-mastery','',()=>onMastery(i));
    b.dataset.mastery=i;
    return b;
  });
  const outfit=find('.path-outfit button');
  outfit.onclick=()=>onOutfit(!state.classLook);
  const opponents=Object.entries(COMMANDERS).map(([id,spec])=>{
    const b=makeButton('.trial-opponents','',()=>{
      opponent=opponent===id?null:id;
      stage=1;
      render();
    });
    b.dataset.opponent=id;
    b.setAttribute('aria-label',spec.name);
    b.title=spec.name;
    b.append(commanderPortrait(id));
    return b;
  });
  const drills=[1,2].map(i=>makeButton('.practice-choices','',()=>onPractice(CLASSES[pathIndex].id,i)));
  train.onclick=()=>onClass(CLASSES[pathIndex].id);

  function render(){
    hero.dataset.animation='';
    const path=CLASSES[pathIndex],kit=kits[path.id];
    const active=current?.id===path.id;
    const loan=advanced&&canTrain&&opponent?trialSet(path.id,rank):null;
    const borrowed=loan?activeLegends(loan):null;
    const branch=active&&current.x?state.branch:0;
    const selected=path.skills[skillIndex];
    find('.ascension-tree').hidden=advanced!==1;
    find('.ultimate-tree').hidden=advanced!==2;
    find('.base-tree').hidden=advanced!==0;
    tiers.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===advanced)));
    if(advanced===2)renderUltimate(find('.ultimate-tree'),{
      path,active,level:state.level,canTrain,opponent,
      onPractice:()=>onPractice(path.id,branch||vChoice,vChoice,
        active&&state.ascension===vChoice&&state.augment||1,opponent,rank,stage)
    });
    if(advanced===1)renderAscension(find('.ascension-tree'),{
      state,path,active,canTrain,choice:vChoice,opponent,rank,stage,onAscension,onAugment,onPractice,
      onSelect:i=>{
        vChoice=i;render();
        previewSpell(hero,path.ascensions[i-1].icon,()=>drawLoadout(hero,kit,poseIndex,borrowed,rank));
      }
    });
    find('.path-body').dataset.class=path.id;
    find('.path-training strong').textContent='Level '+state.level+' · '+(current?.name??'No class chosen');
    find('.path-training p').textContent=trainingHint(state,path,active,canTrain);
    train.dataset.train=path.id;
    train.textContent=active?'Trained as '+path.name:'Train as '+path.name;
    train.disabled=active||!canTrain;
    for(const [group,value] of [[tabs,pathIndex],[poseButtons,poseIndex],[nodes,skillIndex]]){
      group.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===value)));
    }
    nodes.forEach((b,i)=>{
      const skill=path.skills[i];
      const icon=document.createElement('span');
      icon.style.backgroundPosition=(50*i)+'% '+(50*pathIndex)+'%';
      const key=document.createElement('small');
      key.textContent=i?'X · Lv 2':'Z · Lv 1';
      b.replaceChildren(icon,skill.name,key);
      b.dataset.learned=String(active&&(!i||branch===i));
    });
    branches.forEach((b,i)=>{
      const chosen=branch===i+1;
      const name=path.skills[i+1].name;
      b.textContent=chosen?'Learned':state.level<CLASS_LEVELS.branch?'Level 2':'Learn';
      b.setAttribute('aria-label',(chosen?'Learned ':'Learn ')+name);
      b.setAttribute('aria-pressed',String(chosen));
      b.disabled=chosen||!active||!canTrain||state.level<CLASS_LEVELS.branch;
    });
    const cooldown=Number((selected.cooldown*Math.max(.5,1-heroStats(state).wisdom*.02)).toFixed(2));
    find('.base-tree .path-detail strong').textContent=selected.name+' · '+selected.cost+' MP · '+cooldown+'s';
    const upgraded=active&&(!skillIndex?current.z.upgraded:branch===skillIndex&&current.x.upgraded);
    find('.path-effect').textContent=(upgraded?'Base · ':'')+selected.description+(rules[selected.id]??'');
    find('.path-boost').textContent=(upgraded?'Mastered · ':'Mastery · ')+selected.upgrade;
    masteries.forEach((b,i)=>{
      const chosen=active&&!!(i?current.x:current.z)?.upgraded;
      const skill=i?path.skills[branch||skillIndex]:path.skills[0];
      const slot=i?'X':'Z';
      const label=(chosen?'Mastered ':'Master ')+slot;
      b.textContent=label;
      b.setAttribute('aria-label',label);
      const name=document.createElement('small');
      name.textContent=i&&!branch?'Choose a branch':skill.name;
      b.append(name);
      b.title=i&&!branch?'Learn a branch first':skill.name+' · '+skill.upgrade;
      b.setAttribute('aria-pressed',String(chosen));
      b.disabled=chosen||!canTrain||!branch||state.level<CLASS_LEVELS.mastery;
    });
    find('.path-cap').textContent=active&&current.x?.upgraded&&current.z.upgraded
      ? '◆ Both masteries active' : 'Level 5 · Both masteries';
    find('.path-role').textContent=path.role;
    find('.path-kit').textContent=borrowed
      ?'Trial gear · '+[...loan.legends.map(id=>weaponName(loan,id)),activeMantle(loan).name].join(' · ')
      :ARMOR[kit.armor].name+' · '+kit.gear+'. Appearance only.';
    find('.path-outfit').hidden=!active||!canTrain;
    outfit.textContent=state.classLook?'Show equipped gear':'Wear class outfit';
    outfit.setAttribute('aria-pressed',String(!!state.classLook));
    find('.base-practice').hidden=!canTrain||advanced;
    find('.trial-box').hidden=!canTrain||!advanced;
    for(const b of opponents)b.setAttribute('aria-pressed',String(b.dataset.opponent===opponent));
    const boss=COMMANDERS[opponent];
    find('.trial-phases').hidden=!boss;
    phases.forEach((b,i)=>{
      b.hidden=!boss||i>STAGES[opponent].length;
      b.setAttribute('aria-pressed',String(i+1===stage));
      b.title=b.hidden?'':i?STAGES[opponent][i-1].name:'Opening';
    });
    find('.loan-ranks').hidden=!boss;
    ranks.forEach((b,i)=>b.setAttribute('aria-pressed',String(i+1===rank)));
    const wave=stage>1?STAGES[opponent][stage-2]:null;
    find('.trial-rules').textContent=wave?
      wave.name+' · '+wave.summon.name+' · '+wave.spells.map(s=>s.name).join(' / '):
      boss?boss.name+' · '+boss.description:
      'Pick a commander to borrow '+LEGEND_SETS[path.id].name+', or spar with scouts.';
    find('.trial-info').textContent=(boss?'Tap the portrait again for scouts. ':'')+
      'Level 6 · '+path.skills[branch||vChoice].name+' · '+path.ascensions[vChoice-1].name+'. Your campaign stays unchanged.';
    drills.forEach((btn,i)=>{btn.textContent='Try '+path.skills[i+1].name;});
    hero.setAttribute('aria-label',path.name+' / '+poses[poseIndex]);
    drawLoadout(hero,kit,poseIndex,borrowed,rank);
  }
  render();
  const images=[legendImage,evolutionImage,mantleImage,kitWeapon,kitShield,...Object.values(kits).map(kit=>getImage(crownAppearance(kit).src.slice('assets/'.length)))];
  Promise.all(images.map(image=>image.decode())).then(()=>{
    if(hero.isConnected){
      // Decode only fills in the portrait. Keep focused controls and choices.
      const path=CLASSES[pathIndex];
      const borrowed=advanced&&canTrain&&opponent?activeLegends(trialSet(path.id)):null;
      drawLoadout(hero,kits[path.id],poseIndex,borrowed,rank);
      hero.dataset.loaded='true';
    }
  }).catch(()=>{
    if(hero.isConnected)find('.path-kit').textContent='Preview unavailable. Reopen the scroll to retry.';
  });
}
