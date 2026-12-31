import {drawSprite,loadArt} from './atlas.js';

// Optional cosmetic layer. Weapon techniques and stat calculations always
// come from actual equipment, including when wearing a class outfit.
export const kits={
  vanguard:{
    armor:'basalt',gear:'Ember Maul · Furnace Shield',
    weapon:[42,34,332,650],grip:.79,height:100,shield:[41,0,218,288]
  },
  tideblade:{
    armor:'leather',gear:'Sapphire Saber · Compass Buckler',
    weapon:[428,6,224,678],grip:.81,height:107,shield:[307,17,248,249]
  },
  warden:{
    armor:'jade',gear:'Lotus Scepter · Petal Shield',
    weapon:[770,13,210,671],grip:.84,height:115,shield:[582,0,260,288]
  }
};
export const kitWeapon=loadArt('class-weapons-v1.webp');
export const kitShield=loadArt('class-shields-v1.webp');

export function drawRegalia(g,kit,pose,angle=.53,relics=null){
  g.save();
  if(!relics?.shield)drawSprite(g,kitShield,kit.shield,...pose.shield,53,61);
  g.translate(...pose.hand);
  g.rotate(angle);
  if(!relics?.weapon)drawSprite(g,kitWeapon,kit.weapon,0,0,68,kit.height,kit.grip);
  g.restore();
}
