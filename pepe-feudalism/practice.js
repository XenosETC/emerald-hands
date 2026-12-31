import {ULTIMATES} from './ultimates.js';
import {STAGES,advanceStage} from './commander-phases.js';
import {COMMANDERS} from './commanders.js';
import {trialSet} from './legendary.js';
import {newCampaign} from './campaign.js';
import {hydrateAdventure} from './adventure.js';
import {createBattle} from './combat.js';
import {configureEncounter} from './encounters.js';
import {kits} from './class-kit.js';

// Training never receives the live campaign. Its troops, equipment and bag
// are disposable, and a drill ends before campaign rewards are evaluated.
export function practiceBattle(id,branch,ascension=0,augment=0,opponent=null,rank=1,stage=1){
  if(opponent&&(!Object.hasOwn(COMMANDERS,opponent)||![1,2].includes(ascension)))return null;
  if(!Object.hasOwn(kits,id)||![1,2].includes(branch))return null;
  const player=hydrateAdventure({
    ...newCampaign(),classId:id,branch,level:ascension?6:5,wins:ascension?10:8,ascension,augment,
    inventory:['potion','potion','mana','mana']
  });
  player.classLook=true;
  player.armor=kits[id].armor;
  player.weapon={vanguard:'mace',tideblade:'sword',warden:'spear'}[id];
  if(opponent){
    if(!Number.isInteger(stage)||stage<1||stage>1+STAGES[opponent].length)return null;
    return commanderTrial(player,opponent,rank,stage);
  }
  const b=createBattle(player,'hunt');
  if(b.ultimate)b.ultimate.charge=100;
  b.destination='scouts';
  b.environment='field';
  configureEncounter(b,b.destination);
  b.practice={player,id,branch,used:[]};
  // Place the line within casting range. A wounded volunteer lets Bloom
  // demonstrate healing as soon as the troops reach the first mark.
  for(const u of b.units){
    if(u.team===1){u.x-=330;u.y+=85;}
    else if(!u.hero&&b.loadout.x.id==='bloom')u.hp-=Math.floor(u.max*.4);
  }
  return b;
}

// Use the same enemies, reinforcement timing and spells as a campaign march.
function commanderTrial(player,opponent,rank,stage){
  const {classId:id,branch}=player;
  Object.assign(player,trialSet(id,rank));
  player.army=['guard','spearman','guard','archer','guard','archer','spearman','holyMage'];
  player.armyXp=player.army.map(()=>1);
  player.armyOrigins=player.army.map(()=>'home');
  const b=createBattle(player,['outpost','keep'].includes(opponent)?opponent:'hunt');
  if(b.ultimate)b.ultimate.charge=100;
  b.destination=opponent;
  b.environment={outpost:'fortress',keep:'volcanic',highpass:'winter',jadeforest:'forest'}[opponent];
  configureEncounter(b,opponent);
  if(stage>1){
    // Reuse the campaign transition so the matching reserves and ward are real.
    const c=b.commander,caster=b.units.find(u=>u.id===c.caster);
    for(const wave of STAGES[opponent].slice(0,stage-1)){
      caster.hp=Math.floor(caster.max*wave.threshold);
      advanceStage(b,c,caster);
    }
    c.next=1.4;
    c.wardUntil+=1;
  }
  b.practice={player,id,branch,used:[],opponent,rank,stage};
  return b;
}

export function practiceHint(b){
  const {used,opponent}=b.practice;
  if(b.ultimate?.active)return ULTIMATES[b.ultimate.id].name+' · Active';
  if(b.practice.trainingG&&b.ultimate?.charge===100)return 'G · '+ULTIMATES[b.ultimate.id].name;
  if(b.practice.siege)return b.siege?'Escort the ram · Break the gate':'Clear the courtyard';
  if(opponent){
    const c=b.commander;
    return c.defeated?'Commander defeated · Clear the field':COMMANDERS[opponent].name+' · '+c.record.dodges+' dodged';
  }
  if(b.loadout.v&&!used.includes('v'))return 'V · '+b.loadout.v.name;
  if(!used.includes('z'))return 'Z · '+b.loadout.z.name;
  if(!used.includes('x'))return 'X · '+b.loadout.x.name;
  return 'Skills cast · Finish the spar';
}
