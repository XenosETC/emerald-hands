import {drawSprite, loadArt} from './atlas.js';
import {crownAppearance, equippedPose, drawCrownFrame} from './crown-equipped.js';
import {ARMOR} from './equipment.js';

// Art direction only. These prototypes are intentionally outside the campaign
// catalogs, so inspecting one cannot buy, equip or serialize experimental gear.
const paths = [
  {
    name:'Vanguard', armor:'basalt', gear:'Ember Maul · Furnace Shield',
    weapon:[42,34,332,650], grip:.68, height:100, shield:[41,0,218,288],
    skills:[
      ['Fault Line','Slam the ground to stagger a line of attackers.'],
      ['Fireguard','Brace behind the shield and scorch nearby enemies.'],
      ['War Horn','Rally the front line and break a surrounding formation.']
    ]
  },
  {
    name:'Tideblade', armor:'leather', gear:'Sapphire Saber · Compass Buckler',
    weapon:[428,6,224,678], grip:.81, height:107, shield:[307,17,248,249],
    skills:[
      ['Wave Cut','Dash through a target with a sweeping cut.'],
      ['Triple Riposte','Counter an incoming blow with three quick slashes.'],
      ['Undertow','Pull nearby enemies together for a follow-up strike.']
    ]
  },
  {
    name:'Warden', armor:'jade', gear:'Lotus Scepter · Petal Shield',
    weapon:[770,13,210,671], grip:.74, height:115, shield:[582,0,260,288],
    skills:[
      ['Jade Spark','Cast a bolt that marks the first enemy it hits.'],
      ['Bloom','Heal allies around a marked target.'],
      ['Briar Ring','Root enemies around a marked target.']
    ]
  }
];
const poses = ['Ready','Step','Strike','Stride'];
const art = new Map();
function getImage(file) {
  if (!art.has(file) || (art.get(file).complete && !art.get(file).naturalWidth)) art.set(file,loadArt(file));
  return art.get(file);
}

function drawLoadout(canvas,kit,index) {
  const g=canvas.getContext('2d');
  const appearance=crownAppearance(kit);
  const crown=getImage(appearance.src.slice('assets/'.length));
  const weapon=getImage('class-weapons-v1.webp');
  const shield=getImage('class-shields-v1.webp');
  const pose=equippedPose(index,appearance.key);
  g.clearRect(0,0,canvas.width,canvas.height);
  if (!crown.naturalWidth) return;
  g.save();
  g.translate(index===2?298:276,350);
  g.scale(2,2);
  drawCrownFrame(g,crown,pose,.25);
  drawSprite(g,shield,kit.shield,...pose.shield,53,61);
  g.translate(...pose.hand);
  g.rotate(index===2?1.33:.53);
  drawSprite(g,weapon,kit.weapon,0,0,68,kit.height,kit.grip);
  g.restore();
}

export function renderClassPreview(root) {
  root.innerHTML=`
    <div class="path-tabs" role="group" aria-label="Class preview"></div>
    <div class="path-body">
      <section>
        <canvas class="path-hero" width="610" height="390"></canvas>
        <p class="path-kit"></p>
        <div class="pose-tabs" role="group" aria-label="Crown pose"></div>
      </section>
      <section class="path-skills">
        <h3>Starting skill</h3>
        <div class="path-trunk"></div>
        <h3>Choose a branch</h3>
        <div class="path-forks"></div>
        <p class="path-effect" aria-live="polite"></p>
      </section>
    </div>`;
  const find=selector=>root.querySelector(selector);
  const hero=find('.path-hero');
  let pathIndex=0,poseIndex=0,skillIndex=0;
  const makeButton=(selector,label,onClick)=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label;
    button.onclick=onClick;
    find(selector).append(button);
    return button;
  };
  const tabButtons=paths.map((kit,i)=>{
    const button=makeButton('.path-tabs',kit.name,()=>{pathIndex=i;skillIndex=0;render();});
    const icon=document.createElement('span');
    icon.style.backgroundPositionX=(50*i)+'%';
    button.prepend(icon);
    return button;
  });
  const poseButtons=poses.map((name,i)=>makeButton('.pose-tabs',name,()=>{poseIndex=i;render();}));
  const skillButtons=[0,1,2].map(i=>makeButton(i?'.path-forks':'.path-trunk','',()=>{skillIndex=i;render();}));
  function render() {
    const kit=paths[pathIndex];
    for (const [group,value] of [[tabButtons,pathIndex],[poseButtons,poseIndex],[skillButtons,skillIndex]]) {
      group.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===value)));
    }
    for (const [i,button] of skillButtons.entries()) {
      button.textContent=kit.skills[i][0];
      const icon=document.createElement('span');
      icon.style.backgroundPosition=(50*i)+'% '+(50*pathIndex)+'%';
      button.prepend(icon);
    }
    find('.path-effect').textContent=kit.skills[skillIndex][1];
    find('.path-kit').textContent=ARMOR[kit.armor].name+' · '+kit.gear;
    hero.setAttribute('aria-label',kit.name+' / '+poses[poseIndex]);
    drawLoadout(hero,kit,poseIndex);
  }
  render();
  const images=['class-weapons-v1.webp','class-shields-v1.webp',
    ...paths.map(kit=>crownAppearance(kit).src.slice('assets/'.length))].map(getImage);
  Promise.all(images.map(image=>image.decode())).then(()=>{
    if(hero.isConnected){render();hero.dataset.loaded='true';}
  }).catch(()=>{
    if(hero.isConnected)find('.path-kit').textContent='Preview unavailable. Reopen the scroll to retry.';
  });
}
