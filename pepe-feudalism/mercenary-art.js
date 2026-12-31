import {loadArt,drawSprite} from './atlas.js';

export const companyImage=loadArt('legendary-company-v1.webp');
// Keep both ends of Vesper's bow, Brann's hammer and Nyx's flame in frame.
export const companyFrames={
 brann:[23,0,617,606],
 vesper:[649,31,541,575],
 orchid:[19,622,601,620],
 nyx:[630,617,584,625]
};
const faces={
 brann:[148,0,345,345],
 vesper:[762,12,343,343],
 orchid:[146,612,332,332],
 nyx:[745,611,341,341]
};
export function mercenaryPortrait(id){
 const c=document.createElement('canvas');
 c.width=c.height=256;
 c.setAttribute('aria-hidden','true');
 const paint=()=>drawSprite(c.getContext('2d'),companyImage,faces[id],128,128,256,256);
 if(companyImage.naturalWidth)paint();
 else companyImage.addEventListener('load',paint,{once:true});
 return c;
}
