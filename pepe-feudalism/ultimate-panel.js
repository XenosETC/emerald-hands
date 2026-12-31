import {ULTIMATES,ULTIMATE_GAIN,ULTIMATE_LEVEL} from './ultimates.js';
import {ultimateIcon} from './ultimate-art.js';
import {COMMANDERS} from './commanders.js';

const tactics={
  vanguard:'Let the front line close in. Cast during a commander’s windup to interrupt the spell and break its ward.',
  tideblade:'Pick a starting target near the middle of the formation. The last lightning strike bursts into nearby enemies.',
  warden:'Plant at the point where the lines meet. The tree stays in place when Crown moves.'
};

export function renderUltimate(root,{path,level,active,canTrain,opponent,onPractice}){
  const {name,description}=ULTIMATES[path.id];
  root.innerHTML=`
    <section class="ultimate-title">
      <div><small></small><strong></strong><span>Once per battle · No MP cost</span></div>
    </section>
    <p class="ultimate-power"></p>
    <h3>Build 100 charge</h3>
    <dl class="charge-table"></dl>
    <div class="path-detail"></div>`;
  const title=root.querySelector('.ultimate-title');
  title.prepend(ultimateIcon(path.id));
  title.querySelector('small').textContent=active&&level>=ULTIMATE_LEVEL?'Unlocked · G':'Level '+ULTIMATE_LEVEL+' · '+path.name;
  title.querySelector('strong').textContent=name;
  root.querySelector('.ultimate-power').textContent=description;
  root.querySelector('.path-detail').textContent=tactics[path.id];
  const table=root.querySelector('.charge-table');
  for(const [label,event] of [['Basic hit','strike'],['Q or E','support'],['Z, X or V','skill'],['Dodge a spell or siege shot','dodge'],['Interrupt a spell','interrupt']]){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=label;
    dd.textContent='+'+ULTIMATE_GAIN[event];
    table.append(dt,dd);
  }
  if(!canTrain)return;
  const b=document.createElement('button');
  b.type='button';b.className='try-ultimate';b.onclick=onPractice;
  b.textContent=opponent?'Challenge '+COMMANDERS[opponent].name:'Practice '+name;
  const p=document.createElement('p');
  p.textContent='Practice starts fully charged. Press G or tap the glowing skill to cast.';
  root.append(b,p);
}
