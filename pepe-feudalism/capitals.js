import {FORTS} from './forts.js';

export const MOVE_COST=75;
export const CAPITALS={
 outpost:{seat:'Heron Hall',landmark:'River Exchange',perk:'Collect 15 extra gold after each campaign victory.',income:15},
 thornhold:{seat:'Rose Court',landmark:'Orchid Sanctuary',perk:'Once per battle, heal the first wounded ally below half health by up to 55 HP.',heal:55},
 rimewall:{seat:'Frost Throne',landmark:'Signal Spire',perk:'Give every gate in the kingdom 90 extra HP during defensive sieges.',gate:90},
 keep:{seat:'Wolf Throne',landmark:'War Foundry',perk:'All your soldiers, including reserves, gain 3 damage in battle.',damage:3}
};

export function hydrateCapital(s){
 const id=s.capital;
 s.capital=typeof id==='string'&&Object.hasOwn(CAPITALS,id)&&s.claims?.includes(id)?id:null;
}

export const capitalCost=s=>s.capital?MOVE_COST:0;
export const activeCapital=s=>s.owned?.includes(s.capital)?CAPITALS[s.capital]:null;
export const capitalIncome=s=>activeCapital(s)?.income??0;
export const capitalGate=s=>activeCapital(s)?.gate??0;

export function establishCapital(s,id,inTown=false){
 if(!inTown||typeof id!=='string'||!Object.hasOwn(CAPITALS,id)||!s.owned.includes(id)||id===s.capital)return false;
 const cost=capitalCost(s);
 if(!Number.isSafeInteger(s.gold)||s.gold<cost)return false;
 s.gold-=cost;
 s.capital=id;
 s.journal=FORTS[id].name+' is the royal capital. '+CAPITALS[id].perk;
 return true;
}

export function musterCapital(b,s){
 const seat=activeCapital(s);
 if(!seat||b.practice||b.capital)return;
 b.capital=s.capital;
 if(seat.damage)for(const u of [...b.units,...b.reserves]){
  if(u.team===0&&!u.hero&&!u.structure&&u.hp>0)u.damage+=seat.damage;
 }
}

export function stepCapital(b){
 if(b.capital!=='thornhold'||b.sanctuaryUsed)return;
 const u=b.units.find(t=>t.team===0&&!t.structure&&t.hp>0&&t.hp<t.max/2);
 if(!u)return;
 const healed=Math.min(CAPITALS.thornhold.heal,u.max-u.hp);
 u.hp+=healed;
 b.sanctuaryUsed=true;
 b.effects.push({x:u.x,y:u.y-45,text:'Sanctuary +'+Math.ceil(healed),healing:true,life:.9});
}
