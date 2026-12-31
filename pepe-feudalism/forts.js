// Only the original river crossing blocks the campaign finale. The other
// two strongholds are independent fronts that can support the final assault.
export const FORTS={
 outpost:{
  name:'Reedwatch',region:'River March',gold:140,road:['outpost','mossford'],
  warning:'Dodge the ballista and its sweeping bolts.',
  support:'Shield drill · Foot soldiers gain 15 HP.',perk:'vigor'
 },
 thornhold:{
  name:'Thornhold',region:'Jade March',gold:165,road:['thornhold','home'],
  warning:'Leave the thorn patches. Break through a line of Jade Sentinels and their healer.',
  support:'Trail guides · Every soldier moves 12 faster.',perk:'speed'
 },
 rimewall:{
  name:'Rimewall',region:'Winter Watch',gold:180,road:['rimewall','keep'],
  warning:'Sidestep the ice barrage. Winter archers cover a vanguard of armored knights.',
  support:'Fletchers · Ranged soldiers gain 35 reach.',perk:'range'
 },
 keep:{
  name:'Ashfang Keep',region:'Cinder Legion',gold:240,road:['keep','eastport'],
  warning:'Escape the triple salvo. Save your ultimate for Ashfang’s last stand.',
  support:'Ember forge · Every soldier gains 3 attack.',perk:'damage'
 }
};
export function lockedReason(state,id){
 return id==='keep'&&!state.claims?.includes('keep')&&!state.owned.includes('outpost')?'Take Reedwatch before besieging Ashfang Keep.':'';
}
export const heldForts=state=>Object.keys(FORTS).filter(id=>state?.owned?.includes(id));
