import {TROOPS} from './campaign.js';
import {trainRegiment} from './regional-troops.js';

export const INCURSIONS={
 tide:{
  name:'Redwake Corsairs',from:'eastport',color:'#fc856d',origin:'eastport',
  tactic:'Watch both riverbanks. Boarding parties rush the flanks and the rams move 25% faster.',
  captain:'Admiral Rusk',leader:'spearman',escorts:['spearman','guard'],
  trophy:'Redwake spyglass',effect:'One extra turn of warning'
 },
 frost:{
  name:'The Pale Choir',from:'highpass',color:'#abe1ff',origin:'rimewall',
  tactic:'Hunt down the healers behind the ram. Choir archers outrange your line.',
  captain:'Cantor Isolde',leader:'shadowMage',escorts:['holyMage','archer'],
  trophy:'Winter bell',effect:'Defense towers deal 6 extra damage'
 },
 brass:{
  name:'Brass Legion',from:'cinderford',color:'#ffc167',origin:'keep',
  tactic:'Break the armored rams first. Each has 125 extra HP and deals 25 more gate damage.',
  captain:'Siegebreaker Orin',leader:'shadowKnight',escorts:['shadowKnight','guard'],
  trophy:'Brazen bulwark',effect:'Defensive gates gain 80 HP'
 }
};

function escort(b,type,i,leader=false){
 const t=b.incursion,host=INCURSIONS[t.id],{hp,damage,speed,range}=TROOPS[type];
 const id=1+Math.max(...b.units.map(u=>u.id),...b.reserves.map(u=>u.id));
 const x=t.id==='tide'?625:t.id==='frost'?1135:800;
 const u={id,team:1,type,origin:host.origin,x,y:leader?423:i?585:275,
  hp,max:hp,damage,speed,range,cd:0,swing:0,flash:0,moving:false,facing:-1};
 trainRegiment(u,true);
 if(leader){
  u.captain=host.captain;
  u.lord=true;
  u.hp=u.max=185+t.rank*40;
  u.damage+=4+t.rank;
  u.x=t.id==='frost'?1090:754;
 }else if(t.id==='tide')u.speed+=32;
 else if(t.id==='frost'&&type==='archer')u.range+=80;
 b.units.push(u);
}

// The ordinary defense controller still owns rams, gate damage and victory.
// Change each fresh wave once, including the first wave at muster.
export function stepIncursion(b){
 const t=b.incursion,d=b.defense;
 if(!t||!d?.ram||t.wave===d.wave)return;
 t.wave=d.wave;
 const host=INCURSIONS[t.id],ram=d.ram;
 if(t.id==='tide')ram.speed*=1.25;
 if(t.id==='brass'){
  ram.hp+=125;
  ram.max=ram.hp;
  ram.damage+=25;
 }
 if(t.order==='sabotage'){
  ram.hp-=80;
  ram.max=ram.hp;
 }else host.escorts.forEach((type,i)=>escort(b,type,i));
 if(d.wave===3)escort(b,host.leader,0,true);
}
