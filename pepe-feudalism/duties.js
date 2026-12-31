import {FORTS} from './forts.js';

// Kept independent of appointment and campaign code so every entry point
// agrees on which officers are away, including the Oaths assignment shortcut.
export function dutyReason(s,id){
 if(!id)return 'Choose a commander';
 if(s.rebellion?.id===id)return 'In revolt · visit Civil war';
 if(s.officer===id)return 'Serving with Crown';
 if(s.intrigue?.disgrace?.[id]>0)return 'Disgraced · visit Intrigue';
 if(s.expeditions?.some(e=>e.id===id))return 'Leading a campaign';
 const seat=Object.keys(FORTS).find(site=>s.governors?.[site]?.id===id);
 return seat?'Governing '+FORTS[seat].name:'';
}

// Taking a post disperses followers even when a different host is in revolt.
export function disperseFollowers(s,id){
 if(s.rebelGrudge?.id===id)s.rebelGrudge=null;
}
