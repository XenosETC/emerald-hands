import {drawSprite,loadArt} from './atlas.js';

export const lootImage = loadArt('loot-v2.webp');
const loot = {jade:[57,17,211,266],steel:[315,47,270,229],potion:[637,16,192,265]};

export function drawItem(g,id) {
  drawSprite(g,lootImage,loot[id],32,35,58,62);
}
