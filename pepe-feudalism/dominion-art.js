import {loadArt,drawSprite} from './atlas.js';
export const dominionImage=loadArt('dominion-v1.webp');
export const newCastles={rimewall:[12,0,597,616],thornhold:[647,0,599,616]};
export const bannerFrame=held=>[held?66:690,650,499,582];

export function drawBanner(g,n,held){
 drawSprite(g,dominionImage,bannerFrame(held),n.x+64,n.y-69,55,65);
}
