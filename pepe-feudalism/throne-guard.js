import {loadArt,drawSprite} from './atlas.js';

// One transparent sheet. Keep the full scepter and the edges of both capes.
export const guardImage=loadArt('throne-guard-v1.webp');
export const guardFrames=[[10,103,524,727],[534,77,595,753],[1129,31,624,799]];
const portraits=[[94,100,383,383],[639,81,387,387],[1251,31,429,429]];

export function guardPortrait(stage){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=180;
 canvas.setAttribute('aria-hidden','true');
 const paint=()=>drawSprite(canvas.getContext('2d'),guardImage,portraits[stage],90,90,182,182);
 if(guardImage.naturalWidth)paint();
 else guardImage.addEventListener('load',paint,{once:true});
 return canvas;
}
