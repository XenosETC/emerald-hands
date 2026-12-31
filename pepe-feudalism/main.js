import {incursionBattle,incursionWarning} from './incursions.js';
import {musterMercenary} from './mercenaries.js';
import {convoyPoints,convoyAt,convoyImage} from './convoy-map.js';
import {rebelBattle,rebelWarning} from './rebellion.js';
import {musterThrone} from './throne.js';
import {throneHint} from './throne-battle.js';
import {campaignPoints,campaignAt,rebelAt,rebelPoint} from './campaign-map.js';
import {activePlot,intrigueWarning} from './intrigue.js';
import {camps,campAt} from './border-map.js';
import {borderBattle,rivalReason} from './border-battle.js';
import {LANDS,conflict} from './rivalries.js';
import {standards,armyPoint} from './war-art.js';
import {BANDS,occupied,advanceWar} from './warfare.js';
import {frontBattle,musterBand} from './war-battles.js';
import {defenseHint} from './defense.js';
import {FORTS} from './forts.js';
import {kingdomImage} from './kingdom-panel.js';
import {drillDefaults,siegeDrill,drillReport,siegeEnvironment} from './siege-drills.js';
import {configureSiege} from './siege.js';
import {siegeImage} from './siege-art.js';
import {dominionImage} from './dominion-art.js';
import {ultimateHint} from './ultimates.js';
import {ultimateImage} from './ultimate-art.js';
import {buildPad,updatePad} from './battle-pad.js';
import {inDanger,commanderReport} from './commanders.js';
import {practiceBattle,practiceHint} from './practice.js';
import {kits,kitWeapon,kitShield} from './class-kit.js';
import {FORD,fordVisible,fordOpen,startExploration,stepExploration,walkTo,stopWalking,resolvePatrol,nearbySite} from './exploration.js';
import {fordAt,fordImage,patrolAt} from './exploration-view.js';
import {enemyAtPoint} from './battle-targeting.js';
import {missionHint,missionProgress} from './missions.js';
import {missionProps} from './mission-art.js';
import {issueOrder,formationTarget} from './formation.js';
import {resolveBattle} from './battle-outcome.js';
import {crownAppearance} from './crown-equipped.js';
import {lootImage,potionImage} from './item-art.js';
import {battleControls,updateBattleControls} from './battle-controls.js';
import {chooseAscension,chooseAugment,chooseClass,chooseBranch,chooseMastery} from './classes.js';
import {spellArt} from './spell-art.js';
import {equipArmor,equipShield} from './equipment.js';
import {toggleLegend,activeMantle,activeLegends,weaponRank} from './legendary.js';
import {legendImage,evolutionImage,mantleImage} from './legend-art.js';
import {commanderMagic} from './commander-art.js';
import {nearbyInteraction} from './town-interaction.js';
import {newTownHero,stepTownHero,setTownDestination} from './town-movement.js';
import {townPeople,townPersonAt,residentImage} from './town-life.js';
import {createAudio} from './audio.js';
import {configureEncounter} from './encounters.js';
import {settlementTheme,settlementLandmarks,landmarkAt} from './settlements.js';
import {SAVE_KEY,TROOPS,reserveTroop,prioritizeTroop,dismissTroop,newCampaign,migrateSave,recruit,upgrade,canMarch,equipWeapon} from './campaign.js';
import {hydrateAdventure,allocate,abandonQuest,acceptQuest,claimQuest,sellItem,usePotion,buyDraught,QUESTS,points} from './adventure.js';
import {MANA,castClassSkill,classCastHint,createBattle,stepBattle,ability,collectObjective} from './combat.js';
import {troopImages,drawSoldier} from './troop-art.js';
import {drawTown,townScene,drawShield,drawHeldWeapon,armorImage,shieldImage,equipmentImage} from './art.js';
import {showBattleReport} from './feedback.js';
import {battleScenes,createBattleRenderer} from './scene.js';
import {renderScroll} from './panel.js';
import {NODES,ROADS,startTravel,stepTravel,drawWorld,mapImage,landmarks,uniqueLandmarks,camera,centerCamera,nodeAt,worldPoint,frameRoute} from './world.js';
let trial=null,advanced=false;
const drillOptions={...drillDefaults};
let exerciseResult='';
let gearTab='weapon';let walk=null,contact=null;let townHero;const sound=createAudio();window.addEventListener('pointerdown',sound.unlock,{capture:true});window.addEventListener('keydown',sound.unlock,{capture:true});
const $=id=>document.getElementById(id),canvas=$('game'),g=canvas.getContext('2d');
let state=newCampaign();try{const migrated=migrateSave(JSON.parse(localStorage.getItem(SAVE_KEY)));if(migrated)state=migrated;}catch{}
hydrateAdventure(state);if(!NODES.some(n=>n.id===state.location))state.location='home';
townHero=newTownHero(NODES.find(n=>n.id===state.location));
let selected=state.location,battle=null,paused=false,scroll=null,townMode=isSettlement(),townService='castle',travel=null,keys={},hover=null,last=0,acc=0,report=null,pauseBeforeScroll=false,drag=null,toastUntil=0;
const crown=new Image();crown.src='assets/crown-base-v2.png';
// Class training loads its own preview images. Rebuilding the scroll when the
// campaign sprite returns after practice would discard a newly picked trial.
function refreshArt(){
  if(scroll&&scroll!=='classes')ui();
}
crown.onload=refreshArt;
const renderBattle=createBattleRenderer(g,crown);
const touchLayout = matchMedia('(pointer: coarse), (max-width: 700px)');
if (touchLayout.matches) camera.zoom = 1;
centerOnCrown();
function isSettlement(){if(walk)return false;const n=NODES.find(n=>n.id===state.location);return !!n&&(!n.battle||state.owned.includes(n.id));}
function save(){if(battle?.practice)return;try{localStorage.setItem(SAVE_KEY,JSON.stringify(state));}catch{toast('Saving is unavailable in this browser.');}}
function toast(message){$('toast').textContent=message;$('toast').className='show';toastUntil=performance.now()+3200;}
function button(parent,label,fn,disabled=false){const b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.onclick=()=>{fn();if(battle&&!scroll)canvas.focus();};parent.append(b);return b;}
function openScroll(mode){if(battle?.practice)return;if(mode!=='classes')trial=null;if(!$('battle-report').hidden)return;if(contact&&mode!=='encounter')return;drag=null;keys={};if(walk)stopWalking(walk);townHero.path=[];townHero.target=null;townHero.moving=false;if(!scroll&&battle){pauseBeforeScroll=paused;paused=true;keys={};}if(mode==='forge'&&gearTab==='loot')gearTab='weapon';scroll=mode;sound.cue('scroll');ui();$('scroll-panel').scrollTop=0;$('close-scroll').focus();}
function closeScroll(){trial=null;if(contact){if(contact.index!==undefined)resolvePatrol(walk,contact.index,false);contact=null;}if(battle&&scroll)paused=pauseBeforeScroll;scroll=null;ui();canvas.focus();}
function mutate(fn){
 const panel=$('scroll-panel'),active=document.activeElement;
 const index=Array.from(panel.querySelectorAll('button')).indexOf(active);
 if(fn()===false){toast('This action is not available yet.');return;}
 sound.cue(scroll==='forge'?'forge':'reward');save();ui();
 if(scroll&&index>=0&&!panel.contains(document.activeElement)){
  const replacement=panel.querySelectorAll('button')[index];
  const target=replacement&&!replacement.disabled&&replacement.textContent===active.textContent?replacement:$('close-scroll');
  target.focus({preventScroll:true});
 }
}
function world(){
 if(battle||travel||!$('battle-report').hidden)return;
 if(walk)selected=state.location;
 walk=null;contact=null;keys={};drag=null;townMode=false;
 closeScroll();centerOnCrown();
}

function explore(){
 if(battle||travel||!$('battle-report').hidden)return;
 if(walk){world();return;}
 world();
 walk=startExploration(state);
 selected=state.location;
 camera.zoom=Math.max(camera.zoom,touchLayout.matches?1:.74);
 if(state.location==='home'&&fordVisible(state))camera.zoom=Math.min(.86,camera.zoom);
 centerOnCrown();ui();canvas.focus();
}

function directWalk(target,site=null){
 if(!walk||scroll||battle||!$('battle-report').hidden)return;
 keys={};canvas.focus();
 if(!walkTo(walk,target,site))toast('Open water. Choose a point inland.');
}

function overArmy(p){
 const threat=state.war.threat;
 if(!threat)return false;
 const army=armyPoint(threat),point=worldPoint(p);
 return Math.abs(point.x-army.x)<83&&Math.abs(point.y-army.y+19)<55;
}
function explorePoint(p){
 const ground=worldPoint(p);
 const patrol=patrolAt(ground,walk,camera.zoom);
 if(patrol)return directWalk(patrol);
 const site=fordAt(ground,state)?FORD:nodeAt(p);
 directWalk(site??ground,site?.id);
}

function visitSite(){
 if(!walk||scroll||battle||!$('battle-report').hidden)return;
 const site=nearbySite(walk,state);
 if(!site)return;
 if(site.id===FORD.id){
   if(fordOpen(state))return toast('The Crownhaven–Tideharbor road is open.');
   contact=FORD;openScroll('encounter');return;
 }
 walk=null;keys={};
 selected=state.location=site.id;
 save();centerOnCrown();sound.cue('arrival');openScroll('location');
}

function updateVisit(){
 const b=$('visit-site');
 if(!b||!walk)return;
 const site=nearbySite(walk,state);
 const label=site?'Visit '+site.name:'Approach a site';
 if(b.textContent!==label){b.textContent=label;b.disabled=!site;}
}

function updateWalk(dt){
 const result=stepExploration(walk,keys,dt);
 if(!drag&&(walk.moving||result))centerOnCrown();
 if(result?.kind==='coast')toast('Coastline reached. Steer inland to continue.');
 if(result?.kind==='arrive')return visitSite();
 if(result?.kind==='encounter'){contact=result.patrol;openScroll('encounter');}
 updateVisit();
}

function returnHome(){
 showBattleReport(null);report=null;world();
 if(state.location==='home')enterTown();
 else beginTravel('home');
}
function centerOnCrown(){const p=travel??walk??NODES.find(n=>n.id===state.location);centerCamera(p.x,p.y);}
function beginTravel(id){if(battle||travel||walk)return;const t=startTravel(state.location,id,state);if(!t){toast('Crown is already here.');return;}travel=t;selected=id;townMode=false;report=null;showBattleReport(null);closeScroll();ui();}
function enterTown(){if(!isSettlement()||travel)return;townMode=true;townHero=newTownHero(NODES.find(n=>n.id===state.location));townService='castle';openScroll('hall');}
function approachService(place){service(place.id==='questgiver'?'market':place.id);}
function service(id){if(!isSettlement()||battle||travel)return;const mode={castle:'hall',market:'board',gate:'world',barracks:'barracks',forge:'forge'}[id]??id;if(mode==='world'){world();return;}townService=id;sound.cue(mode==='forge'?'forge':'service');openScroll(mode);}
function togglePause(){if(!battle||scroll)return;paused=!paused;keys={};ui();}
function setOrder(order){if(!battle||paused)return;issueOrder(battle,order);ui();}
function drink(id){
 if(!battle||paused)return;
 if(usePotion(battle.practice?.player??state,battle,id)){
   sound.cue('rally');save();ui();
 }else toast(id==='mana'?'Carry a mana draught and spend MP first.':'Carry a healing draught and use it when wounded.');
}
function train(fn,id){
 trial=null;
 if(!isSettlement()||battle||travel)return;
 mutate(()=>fn(state,id));
}
function cast(key) {
 if (!battle || paused) return;
 if(key==='g'){
   if(!castClassSkill(battle,key))toast(ultimateHint(battle));
   return;
 }
 if(key==='z'||key==='x'||key==='v'){
   if(!castClassSkill(battle,key))toast(classCastHint(battle,key));
   else if(battle.practice&&!battle.practice.used.includes(key))battle.practice.used.push(key);
   return;
 }
 if (battle.hero.mp < MANA[key]) toast('Need ' + MANA[key] + ' MP');
 else ability(battle,key);
}
function updateVitals(hero) {
 const hp = Math.ceil(hero.hp), mp = Math.floor(hero.mp);
 $('health').value=hero.hp/hero.max;
 $('mana').value=hero.mp/hero.maxMp;
 $('hp-text').textContent='HP '+hp+'/'+hero.max;
 $('mp-text').textContent='MP '+mp+'/'+hero.maxMp;
}
function leaveIncursion(){
 return state.incursions.threat?.left!==1||confirm(incursionWarning(state)+' Leave the fort to the invaders?');
}
function march(event=null){
 const n=event?{...event,battle:'hunt'}:NODES.find(n=>n.id===state.location);
 if(!n?.battle||!canMarch(state,n.battle)||travel||!leaveIncursion())return;
 const threat=state.war.threat;
 if(threat?.left===1&&!confirm('This battle will cost you '+FORTS[threat.site].name+'. Fight here anyway?'))return;
 if(!event&&state.rebellion?.site===n.id&&!state.rebellion.left){
  deployExpedition(rebelBattle(state));return;
 }
 contact=null;report=null;showBattleReport(null);closeScroll();
 battle=createBattle(state,n.battle);
 battle.fieldEvent=event;
 battle.destination=n.id;
 if(occupied(state,n.id))musterBand(battle,n.id,true);
 else configureEncounter(battle,n.id);
 if(n.battle!=='hunt')configureSiege(battle,n.id);
 if(n.id==='ruins'&&state.quests.relic==='active'){
   battle.objective={x:970,y:490,unlocked:false,collected:false,name:'Stolen harbor cargo'};
 }
 battle.environment=event?.environment??siegeEnvironment(n.id)??(n.id==='highpass'?'winter':
   n.kind==='forest'?'forest':n.kind==='ruins'?'ruins':'field');

 musterMercenary(battle,state);
 townMode=false;paused=false;keys={};ui();canvas.focus();
}

function showFront(){
 if(!state.war.threat||travel||battle)return;
 const {site}=state.war.threat;
 world();selected=site;
 frameRoute(BANDS[site].from,site,state);
 ui();
}
function showRoute(kind,id){
 if(battle||travel)return;
 const p=convoyPoints(state).find(p=>p.kind===kind&&(kind==='incursions'||p.order.id===id));
 if(!p)return;
 world();camera.zoom=.85;centerCamera(p.x,p.y);
}
function showRebels(){
 if(!state.rebellion||battle||travel)return;
 const p=rebelPoint(state.rebellion);
 world();camera.zoom=.85;centerCamera(p.x,p.y);
}
function showCampaign(id){
 const point=campaignPoints(state).find(p=>p.order.id===id);
 if(!point||battle||travel)return;
 world();camera.zoom=.85;centerCamera(point.x,point.y);
}
function showRival(){
 const land=LANDS[conflict(state)?.land];
 if(!land||battle||travel)return;
 world();camera.zoom=.95;centerCamera(land.x,land.y-52);
}
function joinRival(id){
 if(battle||travel||scroll!=='rivals'||!leaveIncursion())return;
 deployExpedition(borderBattle(state,id));
}
// Show a receipt beside the order that created it, so the mobile toast
// cannot cover the next objective or the controls at the bottom of a card.
function councilChanged(message,selector){
 save();sound.cue('reward');ui();
 if(!message)return;
 const card=selector&&$('panel-body').querySelector(selector);
 if(!card){toast(message);return;}
 const receipt=document.createElement('div');
 receipt.className='council-receipt';
 receipt.setAttribute('role','status');
 receipt.textContent=message;
 card.append(receipt);
}
function waitTurn(){
 if(battle||travel||!['fronts','rivals','generals','court','intrigue','rebellion','succession','economy','ledger','caravans','incursions'].includes(scroll)||!leaveIncursion())return;
 const t=state.war.threat;
 if(t?.left===1&&!confirm('Yield '+FORTS[t.site].name+'? Its road and benefits close until recaptured.'))return;
 if(activePlot(state)?.left===1&&!confirm(intrigueWarning(state)+' Advance anyway?'))return;
 if(state.rebellion?.left===1&&!confirm(rebelWarning(state)+' Let them take the fort?'))return;
 const notice=advanceWar(state);
 if(notice)state.journal=notice.slice(0,1000);
 if(occupied(state,state.location))townMode=false;
 save();ui();$('scroll-panel').scrollTop=0;
}
function fightRebel(){
 if(battle||travel||scroll!=='rebellion'||!state.rebellion||!armyCanLeave())return;
 deployExpedition(rebelBattle(state));
}
function fightIncursion(){
 if(battle||travel||scroll!=='incursions'||!state.incursions.threat||!armyCanLeave(true))return;
 deployExpedition(incursionBattle(state));
}
function armyCanLeave(defending=false){
 if(!defending&&!leaveIncursion())return false;
 const t=state.war.threat;
 if(t?.left===1&&!confirm('Going to battle will surrender '+FORTS[t.site].name+'. Continue?'))return false;
 return activePlot(state)?.left!==1||confirm(intrigueWarning(state)+' Go to battle anyway?');
}
function fightThrone(){
 if(battle||travel||scroll!=='throne'||!isSettlement()||!armyCanLeave())return;
 deployExpedition(musterThrone(state,true));
}
function fightFront(action){
 if(battle||travel||scroll!=='fronts'||!leaveIncursion())return;
 deployExpedition(frontBattle(state,action));
}
function deployExpedition(engagement){
 if(!engagement)return;
 report=null;showBattleReport(null);closeScroll();
 battle=engagement;musterMercenary(battle,state);townMode=false;paused=false;keys={};acc=0;
 ui();canvas.focus();
}
function startPractice(id,branch,ascension=0,augment=0,opponent=null,rank=1,stage=1){
 if(!isSettlement()||battle||travel||scroll!=='classes')return;
 const drill=practiceBattle(id,branch,ascension,augment,opponent,rank,stage);
 if(!drill)return;
 drill.practice.trainingG=advanced===2;
 enterPractice(drill);
}
function startDrill(){
 if(!isSettlement()||battle||travel||scroll!=='drills')return;
 const drill=siegeDrill(drillOptions);
 if(drill)enterPractice(drill);
}
function enterPractice(drill){
 trial=null;scroll=null;battle=drill;paused=false;keys={};acc=0;
 $('toast').className='';
 ui();canvas.focus();
}
function finish(won){
 if(!battle)return;
 if(battle.practice?.siege){
   exerciseResult=drillReport(battle);
   battle=null;paused=false;keys={};acc=0;
   openScroll('drills');
   return;
 }
 if(battle.practice){
   const {id,branch,used}=battle.practice;
   trial={id,branch,used:used.length,won,ascension:battle.practice.player.ascension,
     opponent:battle.practice.opponent,rank:battle.practice.rank,stage:battle.practice.stage,ultimateUsed:!!battle.ultimate?.spent,spells:commanderReport(battle.commander)};
   battle=null;paused=false;keys={};acc=0;
   openScroll('classes');
   return;
 }
 sound.cue(won?'victory':'defeat');
 report=resolveBattle(state,battle,won);
 if(battle.fieldEvent)resolvePatrol(walk,battle.fieldEvent.index,won);
 $('toast').className='';
 battle=null;keys={};paused=false;scroll=null;selected=state.location;townMode=false;
 save();ui();
 showBattleReport(report,returnHome,()=>{
   gearTab=report.weaponLoot?.length?'weapon':report.armorLoot?.length?'armor':'shield';
   showBattleReport(null);openScroll('inventory');
 },mode=>{
   showBattleReport(null);report=null;
   if(isSettlement()){townMode=true;townHero=newTownHero(NODES.find(n=>n.id===state.location));}
   openScroll(mode);
 });
}
function reset(){if(!confirm('Replace only your Pepe Feudalism campaign?'))return;exerciseResult='';Object.assign(drillOptions,drillDefaults);state=hydrateAdventure(newCampaign());walk=null;contact=null;keys={};battle=null;travel=null;scroll=null;paused=false;report=null;selected='home';townHero=newTownHero();townMode=true;townService='castle';showBattleReport(null);save();ui();}
function ui(){
 const player=battle?.practice?.player??state;
 const outfit=player.classLook?kits[player.classId]:null;
 const appearance=crownAppearance(outfit??state),source=appearance.src;
 crown.regalia=outfit;
 const relics=activeLegends(player);
 crown.mantle=activeMantle(player);
 crown.weaponRank=weaponRank(player,relics.weapon);
 crown.relics=relics.weapon||relics.shield?relics:null;
 crown.bakedGear=!!outfit||appearance.baked;crown.wornArmor=appearance.worn;crown.renderSet=appearance.key;
 if(crown.getAttribute('src')!==source)crown.src=source;

 $('vitals').hidden=!battle;
 $('treasury').hidden=!!battle;
 if(battle) updateVitals(battle.hero);
 for(const el of document.querySelectorAll('#stage nav button:not(#map-toggle)'))el.disabled=!!battle?.practice;
 $('location').textContent=battle?.throne?battle.throne.title:(battle?.rebellion||battle?.incursion)?battle.encounter:battle?.practice?battle.loadout.name+' · Practice':battle?.border?LANDS[battle.border.land].name:battle?battle.fieldEvent||battle.interception?battle.encounter:NODES.find(n=>n.id===battle.destination).name:townMode?NODES.find(n=>n.id===state.location).name:'The Emerald Marches';$('treasury').textContent=`${state.gold} gold / Lv ${state.level}`;
 $('character-toggle').textContent=`Crown${points(state)?' / '+points(state)+' points':''}`;$('quests-toggle').textContent=`Quests / ${Object.values(state.quests).filter(x=>x==='active'||x==='ready').length}`;
 $('map-tools').hidden=townMode||!!battle;$('map-toggle').disabled=!!battle||!!travel;
 $('explore').disabled=!!travel;
 $('explore').textContent=walk?'Roads':'Explore';
 $('explore').title=walk?'Return to '+NODES.find(n=>n.id===state.location).name:'Explore on foot';
 $('explore').setAttribute('aria-pressed',String(!!walk));
 $('controls').replaceChildren();
 $('controls').classList.toggle('town-actions',townMode&&!battle);
 buildPad($('battle-pad'),battle,button,paused);
 if(battle)battleControls($('controls'),player,battle,paused,button,{
   cast,drink,togglePause,setOrder,withdraw:()=>finish(false),
   collect:()=>{if(!paused&&!collectObjective(battle))toast(missionHint(battle));}
 });
 else if(townMode){button($('controls'),state.classId?'Class training':'Train a class',()=>openScroll('classes'));button($('controls'),'Quest board',()=>service('board'));button($('controls'),'Barracks',()=>service('barracks'));button($('controls'),'Forge',()=>service('forge'));button($('controls'),'War council',()=>openScroll('council')).classList.toggle('under-attack',!!state.war.threat||!!activePlot(state)||!!state.rebellion||!!state.incursions.threat);button($('controls'),'March Gate',world);}
 else if(walk){
   button($('controls'),'Visit',visitSite).id='visit-site';
   updateVisit();
   if(fordVisible(state)&&!fordOpen(state)){
     button($('controls'),'Willow Ford',()=>directWalk(FORD,FORD.id)).id='walk-ford';
   }
 }
 else if(travel){const span=document.createElement('span');span.textContent=`Marching to ${NODES.find(n=>n.id===travel.to).name}`;$('controls').append(span);}else {
   const list = document.createElement('select');
   list.id='destinations';
   list.setAttribute('aria-label','Choose a destination');
   for (const node of [...NODES].sort((a,b)=>a.name.localeCompare(b.name))) {
     list.add(new Option(node.name,node.id,false,node.id===selected));
   }
   $('controls').append(list);
   button($('controls'),'Inspect',()=>{
     selected=list.value;
     frameRoute(state.location,selected,state);
     openScroll('location');
   });
   if(state.incursions.threat)button($('controls'),'Incursions',()=>openScroll('incursions')).className='under-attack';
   if(state.war.threat)button($('controls'),'Fronts',()=>openScroll('fronts')).className='under-attack';
   button($('controls'),'Current destination',()=>{selected=state.location;openScroll('location');});
 }
 renderScroll({state,crown,battle,scroll,selected,travel,gearTab,button,contact,act:{waitTurn,fightIncursion,showIncursion:()=>showRoute('incursions'),showCaravan:id=>showRoute('caravans',id),showRebels,fightRebel,fightThrone,showCampaign,showRival,joinRival,rivalReason:id=>rivalReason(state,id),showFront,fightFront,drillOptions,startDrill,exerciseResult,council:mode=>openScroll(mode),councilChanged,engage:()=>march(contact),evade:closeScroll,previewClasses:()=>openScroll('classes'),trial,onPractice:startPractice,advanced,setAdvanced:value=>{advanced=value;},
 onAscension:i=>train(chooseAscension,i),onAugment:i=>train(chooseAugment,i),
 legends:()=>openScroll('legends'),onToggle:id=>train(toggleLegend,id),onOutfit:value=>train((s,enabled)=>{s.classLook=enabled;},value),onClass:id=>{trial=null;train(chooseClass,id);},onBranch:i=>train(chooseBranch,i),onMastery:i=>train(chooseMastery,i),showCharacter:()=>openScroll('character'),chooseGearTab:id=>{gearTab=id;ui();$('panel-body').querySelector('.gear-tabs button[aria-pressed="true"]')?.focus({preventScroll:true});},serviceInventory:()=>openScroll('inventory'),soundEnabled:sound.snapshot().enabled,toggleSound:()=>{sound.toggle();ui();},inSettlement:isSettlement()&&!travel,buyDraught:id=>mutate(()=>buyDraught(state,isSettlement()&&!battle&&!travel,id)),allocate:key=>mutate(()=>allocate(state,key)),armor:id=>mutate(()=>!battle&&!travel&&equipArmor(state,id,isSettlement())),shield:id=>mutate(()=>!battle&&!travel&&equipShield(state,id,isSettlement())),equip:id=>mutate(()=>!battle&&!travel&&equipWeapon(state,id)),recruit:id=>mutate(()=>recruit(state,id)),reserve:index=>mutate(()=>reserveTroop(state,index,isSettlement()&&!battle&&!travel)),prioritize:index=>mutate(()=>prioritizeTroop(state,index,isSettlement()&&!battle&&!travel)),dismiss:index=>mutate(()=>dismissTroop(state,index,isSettlement()&&!battle&&!travel)),upgrade:()=>mutate(()=>upgrade(state)),sell:index=>mutate(()=>sellItem(state,index)),potion:id=>mutate(()=>usePotion(state,battle,id)),abandon:id=>mutate(()=>!battle&&!travel&&abandonQuest(state,id)),accept:id=>mutate(()=>acceptQuest(state,id,state.location)),claim:id=>mutate(()=>claimQuest(state,id,state.location)),track:id=>{if(battle||travel)return;world();selected=id;frameRoute(state.location,id,state);openScroll('location');},service,world,travel:beginTravel,enterTown,march,reset}});
}
for(const [id,mode]of [['character-toggle','character'],['inventory-toggle','inventory'],['quests-toggle','quests'],['army-toggle','army'],['settings-toggle','guide']])$(id).onclick=()=>scroll===mode?closeScroll():openScroll(mode);
$('explore').onclick=explore;
$('map-toggle').onclick=world;$('close-scroll').onclick=closeScroll;$('shade').onclick=closeScroll;
function zoom(delta){camera.zoom=Math.max(.35,Math.min(1.15,camera.zoom+delta));centerCamera(camera.x,camera.y);}
$('zoom-in').onclick=()=>zoom(.12);$('zoom-out').onclick=()=>zoom(-.12);$('overview').onclick=()=>{camera.zoom=.35;centerCamera(1500,900);};$('follow').onclick=centerOnCrown;
function point(e){const r=canvas.getBoundingClientRect(),scale=Math.min(r.width/1200,r.height/640),ox=(r.width-1200*scale)/2,oy=(r.height-640*scale)/2;return {x:(e.clientX-r.left-ox)/scale,y:(e.clientY-r.top-oy)/scale,scale};}
canvas.addEventListener('pointerdown',e=>{if(scroll||report&&!$('battle-report').hidden)return;const p=point(e);canvas.focus();if(battle){if(paused)return;const enemy=enemyAtPoint(battle.units,p);battle.attack=!!enemy;battle.targetId=enemy?.id??null;battle.target=enemy?null:{x:Math.max(35,Math.min(1165,p.x)),y:Math.max(230,Math.min(600,p.y))};}else if(townMode){const person=townPersonAt(NODES.find(n=>n.id===state.location),last/1000,p);if(person){approachService(person);return;}const place=landmarkAt(NODES.find(n=>n.id===state.location),p);if(place)approachService(place);else{setTownDestination(townHero,p);}}else{drag={start:p,last:p,moved:false};canvas.setPointerCapture(e.pointerId);}});
canvas.addEventListener('pointermove',e=>{const p=point(e);if(drag&&!townMode&&!battle){const dx=p.x-drag.last.x,dy=p.y-drag.last.y;if(Math.hypot(p.x-drag.start.x,p.y-drag.start.y)>8)drag.moved=true;if(drag.moved&&!travel)centerCamera(camera.x-dx/camera.zoom,camera.y-dy/camera.zoom);drag.last=p;}hover=townMode&&townPersonAt(NODES.find(n=>n.id===state.location),last/1000,p)?'market':townMode?landmarkAt(NODES.find(n=>n.id===state.location),p)?.id:null;canvas.style.cursor=hover||!townMode&&!battle&&(overArmy(p)||rebelAt(state,worldPoint(p))||campaignAt(state,worldPoint(p))||campAt(state,worldPoint(p))||nodeAt(p)||fordAt(worldPoint(p),state)||walk&&patrolAt(worldPoint(p),walk,camera.zoom))?'pointer':walk&&!battle?'crosshair':'default';});
canvas.addEventListener('pointerup',e=>{
 const click=drag&&!drag.moved;
 drag=null;
 if(!click||travel||scroll)return;
 const p=point(e);
 if(p.x<0||p.x>1200||p.y<0||p.y>640)return;
 if(overArmy(p)){openScroll('fronts');return;}
 if(rebelAt(state,worldPoint(p))){openScroll('rebellion');return;}
 if(campaignAt(state,worldPoint(p))){openScroll('generals');return;}
 const convoy=convoyAt(state,worldPoint(p));
 if(convoy){openScroll(convoy.kind);return;}
 if(campAt(state,worldPoint(p))){openScroll('rivals');return;}
 if(walk)return explorePoint(p);
 if(fordAt(worldPoint(p),state)){
   if(fordOpen(state))toast('The Crownhaven–Tideharbor road is open.');
   else {explore();directWalk(FORD,FORD.id);}
   return;
 }
 const node=nodeAt(p);
 if(node){selected=node.id;openScroll('location');}
});
for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=null;});
canvas.addEventListener('wheel',e=>{if(!battle&&!townMode&&!scroll){e.preventDefault();zoom(e.deltaY<0?.08:-.08);}},{passive:false});
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(k==='escape'){e.preventDefault();if(scroll)closeScroll();return;}
 if(scroll&&k==='tab'){
  const controls=[...$('scroll-panel').querySelectorAll('button:not(:disabled),select:not(:disabled),summary')],first=controls[0],end=controls.at(-1);
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();end.focus();}
  else if(!e.shiftKey&&document.activeElement===end){e.preventDefault();first.focus();}
  return;
 }
 // Native control activation and browser shortcuts must not also command Crown.
 if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.target?.closest?.('button,a,input,select,textarea,[contenteditable]'))return;
 if(['c','i','j','m'].includes(k)){
  e.preventDefault();if(k==='m')world();else{const mode={c:'character',i:'inventory',j:'quests'}[k];scroll===mode?closeScroll():openScroll(mode);}return;
 }
 if(scroll)return;
 if(walk&&!battle&&['w','a','s','d','f'].includes(k)){
   e.preventDefault();if(!$('battle-report').hidden)return;
   if(k==='f')visitSite();else keys[k]=true;
   return;
 }
 if(townMode&&!battle&&k==='f'){e.preventDefault();const near=nearbyInteraction(NODES.find(n=>n.id===state.location),townHero,last/1000);if(near)service(near.service);return;}
 if(townMode&&!battle&&['w','a','s','d'].includes(k)){e.preventDefault();keys[k]=true;return;}
 if(battle&&[' ','w','a','s','d','q','e','z','x','v','g','f','r','t','p','1','2','3','4'].includes(k)){
  e.preventDefault();keys[k]=true;if(['q','e','z','x','v','g'].includes(k))cast(k);
  if(k==='f'&&!paused&&!collectObjective(battle))toast(missionHint(battle));
  if(k==='r'||k==='t')drink(k==='r'?'potion':'mana');if(k==='p')togglePause();if('1234'.includes(k))setOrder(['follow','hold','attack','retreat'][Number(k)-1]);
 }else if(!battle&&!townMode&&['+','=','-'].includes(k))zoom(k==='-'?-.1:.1);
});
window.addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});window.addEventListener('blur',()=>{keys={};drag=null;if(battle){paused=true;if(scroll)pauseBeforeScroll=true;}});
function frame(time){const dt=Math.min((time-last)/1000,.1);last=time;if(travel&&!scroll){if(stepTravel(travel,dt)){state.location=travel.to;selected=travel.to;travel=null;save();sound.cue('arrival');toast(`Arrived at ${NODES.find(n=>n.id===state.location).name}`);openScroll('location');}else centerCamera(travel.x,travel.y);}
 if(battle&&!paused){acc+=dt;while(acc>=1/60&&battle){stepBattle(battle,1/60,keys);acc-=1/60;if(battle.result)finish(battle.result==='victory');}}else acc=0;
 if(townMode&&!battle&&!scroll)stepTownHero(townHero,dt,keys);
 if(walk&&!battle&&!scroll&&$('battle-report').hidden)updateWalk(dt);
 sound.update(battle??(townMode?{hero:townHero,effects:[]}:null),travel,time/1000,paused||!!scroll);
 if(battle){renderBattle(battle,paused);updateVitals(battle.hero);updateBattleControls(battle.practice?.player??state,battle,paused);}else if(townMode)drawTown(g,hover,townService,time/1000,NODES.find(n=>n.id===state.location),state,crown,townHero);else drawWorld(g,state,selected,travel,crown,time/1000,{drawShield,drawHeldWeapon,drawSoldier,walk});
 if(battle)updatePad($('battle-pad'),battle,paused);
 const castNotice=!paused&&(battle?.commander?.cast??battle?.siege?.cast);
 $('status').textContent=castNotice?(inDanger(castNotice.zones,battle.hero)?castNotice.hint:'Safe · hold still'):battle?.practice?(paused?'Practice paused':practiceHint(battle)):battle?`${battle.objective?.unlocked?'Recover marked cargo / F / ':''}${paused?'Paused / ':''}${battle.units.filter(u=>u.team===1&&u.hp>0).length} enemies on field`:travel?(scroll?'Travel paused / close scroll to continue':'Crown is traveling'):walk?(touchLayout.matches?'Tap land · Roads returns to your last stop':'WASD or click · F to visit · Roads returns to your last stop'):townMode?(nearbyInteraction(NODES.find(n=>n.id===state.location),townHero,time/1000)?.label?'F / '+nearbyInteraction(NODES.find(n=>n.id===state.location),townHero,time/1000).label:touchLayout.matches?'Tap a building or path':'Click a service • WASD or click to walk'):`At ${NODES.find(n=>n.id===state.location).name}`;
 if(!battle&&!travel&&!walk&&state.incursions.threat&&
  state.incursions.threat.left<=(state.war.threat?.left??Infinity)&&state.rebellion?.left!==1){
   const t=state.incursions.threat;
   $('status').textContent=FORTS[t.site].name+' · '+(t.left===1?'Repel invaders!':'Incursion in '+t.left);
 }else if(!battle&&!travel&&!walk&&state.war.threat){
   const t=state.war.threat;
   $('status').textContent=FORTS[t.site].name+' · '+(t.left===1?'Defend now!':t.left+' turns');
 }else if(!battle&&!travel&&!walk&&state.rebellion){
   $('status').textContent=FORTS[state.rebellion.site].name+(state.rebellion.left?' · Revolt in '+state.rebellion.left:' · Rebel rule');
 }else if(!battle&&!travel&&!walk&&activePlot(state)){
   $('status').textContent='Intrigue · '+(activePlot(state).left===1?'Final turn':'2 turns left');
 }else if(battle?.throne&&!paused)$('status').textContent=throneHint(battle);
 else if(battle?.defense&&!paused)$('status').textContent=defenseHint(battle);
 if(time>toastUntil)$('toast').className='';requestAnimationFrame(frame);
}
window.feudalismDiagnostics=()=>({crownArt:{mantle:crown.mantle,weaponRank:crown.weaponRank,relics:crown.relics,source:crown.getAttribute('src'),look:crown.renderSet,baked:!!crown.bakedGear},walk:walk?structuredClone(walk):null,contact:contact?.id??null,ford:fordVisible(state)?{...FORD,open:fordOpen(state)}:null,nearby:townMode?nearbyInteraction(NODES.find(n=>n.id===state.location),townHero,last/1000):null,townHero:townMode?structuredClone(townHero):null,townPeople:townMode?townPeople(NODES.find(n=>n.id===state.location),last/1000):[],audio:sound.snapshot(),settlementScene:settlementTheme(NODES.find(n=>n.id===state.location)),buildingTargets:settlementLandmarks(NODES.find(n=>n.id===state.location)),campaign:structuredClone(state),scroll,selected,paused,townMode,townService,report:report?structuredClone(report):null,travel:travel?structuredClone(travel):null,camera:{...camera},nodes:NODES.map(n=>({...n})),activeMarkers:QUESTS.filter(q=>state.quests[q.id]==='active').map(q=>q.target),battle:battle?{incursion:battle.incursion,mercenary:battle.mercenary,throne:battle.throne,rebellion:battle.rebellion,border:battle.border,defense:battle.defense,interception:battle.interception,officer:battle.officer,mantle:battle.mantle,mantleUsed:!!battle.mantleUsed,breach:battle.breach,siege:battle.siege?{gate:battle.siege.gate,tower:battle.siege.tower,ram:battle.siege.ram,cast:battle.siege.cast}:null,practice:!!battle.practice,loadout:battle.loadout,ultimate:battle.ultimate,v:battle.v,commander:battle.commander?structuredClone(battle.commander):null,z:battle.z,x:battle.x,mark:battle.mark??null,
 effects:battle.effects.filter(e=>e.classFx!==undefined||e.potionFx||e.ultimateFx).map(e=>({...e})),volley:battle.volley?.target?{...battle.volley.target}:null,targetId:battle.targetId,target:battle.target?{...battle.target}:null,time:battle.time,follow:battle.follow?{...battle.follow}:null,hold:{...battle.hold},encounter:battle.encounter??null,objective:battle.objective?{...battle.objective}:null,mission:battle.mission?structuredClone(battle.mission):null,missionProgress:missionProgress(battle),wardPulses:battle.effects.filter(e=>e.wardPulse).length,damageNumbers:battle.effects.filter(e=>e.damageNumber).map(e=>({source:e.source,text:e.text,x:e.x,y:e.y})),techniqueEffects:battle.effects.filter(e=>['STAGGER','PIERCE','CLEAVE'].includes(e.text)).map(e=>e.text),enemyReserves:battle.enemyReserves?.length??0,reserves:battle.reserves?.length??0,site:battle.site,destination:battle.destination,environment:battle.environment,attack:battle.attack,hero:{mp:battle.hero.mp,maxMp:battle.hero.maxMp,weapon:battle.hero.weapon,x:battle.hero.x,y:battle.hero.y,hp:battle.hero.hp,max:battle.hero.max,damage:battle.hero.damage,speed:battle.hero.speed,swing:battle.hero.swing},q:battle.q,e:battle.e,order:battle.order,targets:battle.units.filter(u=>u.team===1&&u.hp>0).map(u=>({id:u.id,x:u.x,y:u.y,hp:u.hp,max:u.max,structure:u.structure??null,pulseCd:u.pulseCd??null,type:u.type,summonName:u.summonName,summonId:u.summonId,stagger:u.stagger??0,captain:u.captain??null})),allies:battle.units.filter(u=>u.team===0&&!u.hero).map(u=>({id:u.id,type:u.type,xp:u.xp,origin:u.origin,elite:u.elite,volunteer:u.volunteer,mercenary:u.mercenary,hp:u.hp,max:u.max,x:u.x,y:u.y,enemyId:u.enemyId??null,post:u.formationPost,target:formationTarget(battle,u)}))}:null,assetLoaded:crown.complete&&crown.naturalWidth>0,artLoaded:[...(townMode?[townScene(NODES.find(n=>n.id===state.location))]:[]),missionProps,convoyImage,lootImage,potionImage,kitWeapon,kitShield,legendImage,evolutionImage,mantleImage,dominionImage,siegeImage,kingdomImage,standards,camps,commanderMagic,ultimateImage,...spellArt,crown,...Object.values(battleScenes),...troopImages,armorImage,shieldImage,equipmentImage,residentImage,mapImage,landmarks,uniqueLandmarks,fordImage].every(i=>i.complete&&i.naturalWidth>0)});
// A visitor may open the forge before the static inventory icons finish loading.
for (const image of [...troopImages,armorImage,shieldImage,equipmentImage,lootImage,potionImage,legendImage,evolutionImage,mantleImage,kingdomImage,residentImage]) {
  image.addEventListener('load',refreshArt,{once:true});
}
ui();requestAnimationFrame(frame);
