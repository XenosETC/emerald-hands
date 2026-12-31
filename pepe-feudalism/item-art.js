import {drawSprite,loadArt} from './atlas.js';

export const lootImage = loadArt('loot-v2.webp');
export const potionImage = loadArt('potions-v1.webp');
const loot = {jade:[57,17,211,266],steel:[315,47,270,229]};
export const potionFrames = {
  potion:[48,16,224,288],
  mana:[368,16,224,288]
};

export function drawItem(g,id) {
  if (Object.hasOwn(potionFrames,id)) {
    drawSprite(g,potionImage,potionFrames[id],32,35,58,62);
    return;
  }
  drawSprite(g,lootImage,loot[id],32,35,58,62);
}
