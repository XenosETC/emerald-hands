import {loadArt,drawSprite} from './atlas.js';

export const commanderImage=loadArt('commanders-v1.webp');
// Measured full silhouettes and tighter head-and-shoulders crops for small cards.
export const commanderFrames={
  outpost:[60,0,480,595], highpass:[650,15,492,580],
  jadeforest:[68,625,497,611], keep:[625,620,565,616]
};
const portraits={
  outpost:[131,1,338,338], highpass:[737,28,329,329],
  jadeforest:[112,623,373,373], keep:[736,623,359,359]
};
export function drawPortrait(g,id,x,y,size){
  drawSprite(g,commanderImage,portraits[id],x,y,size,size);
}

export function commanderPortrait(id){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=160;
  canvas.className='commander-portrait';
  canvas.setAttribute('aria-hidden','true');
  const paint=()=>drawPortrait(canvas.getContext('2d'),id,80,80,160);
  if(commanderImage.naturalWidth)paint();
  else commanderImage.addEventListener('load',paint,{once:true});
  return canvas;
}
