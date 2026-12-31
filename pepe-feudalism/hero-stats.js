import {ARMOR,SHIELDS} from './equipment.js';
import {WEAPONS} from './campaign.js';
import {legendBonuses} from './legendary.js';

export const BASE_MP=100;

export function heroStats(state){
  const weapon=WEAPONS[state.weapon??'sword'],a=state.attributes??{};
  const bonus=legendBonuses(state);
  const wisdom=(a.WIS??0)+bonus.wisdom;
  const recovery=Math.max(.5,1-wisdom*.02);
  const shieldHealth=SHIELDS[state.shield]?.health??0;
  return {
    armorReduction:(ARMOR[state.armor]?.reduction??0)+bonus.armor,
    shieldHealth,
    max:260+(state.level??1)*20+shieldHealth+(a.VIT??0)*12+bonus.health,
    maxMp:BASE_MP+bonus.mana,
    damage:weapon.damage+(state.upgrade??0)*12+(a.STR??0)*3+bonus.damage,
    range:weapon.range,
    speed:165+(a.DEX??0)*4+bonus.speed,
    attackCooldown:weapon.cooldown*Math.max(.5,1-(a.DEX??0)*.02)*(1-bonus.haste/100),
    wisdom,
    sweep:65+(a.INT??0)*5,
    rally:45+wisdom*4,
    sweepCooldown:5*recovery,
    rallyCooldown:9*recovery
  };
}
