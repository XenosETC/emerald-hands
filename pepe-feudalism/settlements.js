import {CAPITALS} from './capitals.js';
// Shared scene definitions keep painted building labels and mouse targets aligned.
export function settlementTheme(node){
  if(node?.id==='cinderford')return 'frontier';
  if(node?.id==='frostford')return 'winterVillage';
  if(node?.id==='snowcastle'||node?.id==='rimewall')return 'winterCastle';
  if(node?.corrupted)return 'corrupted';
  if(node?.kind==='port')return 'port';
  if(['castle','fortress'].includes(node?.kind))return 'castle';
  return node?.id==='home'?'capital':'village';
}
// Painted thresholds in 1200 x 640 world units. Keep them independent of CSS scaling.
// Rows contain the hall, barracks, smithy hearth, quest board and exit in that order.
const capitals={
  outpost:[CAPITALS.outpost.seat,'Reed Barracks','River Forge','Quay Quest Board','Heron Gate'],
  thornhold:[CAPITALS.thornhold.seat,'Briar Barracks','Bloom Forge','Rose Quest Board','Jade Gate'],
  rimewall:[CAPITALS.rimewall.seat,'Ice Barracks','Frost Forge','Spire Quest Board','Glacier Gate'],
  keep:[CAPITALS.keep.seat,'Wolf Barracks','Cinder Forge','Ash Quest Board','Blackstone Gate']
};
const entrances = {
  outpost:       [[600,160],[272,300],[990,302],[510,475],[1012,535]],
  thornhold:     [[600,162],[270,302],[992,299],[509,466],[1010,534]],
  capital:       [[600,150],[272,310],[1020,275],[568,405],[1010,528]],
  port:          [[648,140],[344,316],[970,288],[530,470],[1008,520]],
  village:       [[603,165],[275,316],[998,298],[505,451],[996,526]],
  castle:        [[607,174],[275,306],[990,302],[510,460],[1023,532]],
  frontier:      [[607,173],[186,336],[1019,304],[532,440],[1023,526]],
  winterCastle:  [[607,175],[281,300],[964,274],[540,447],[1048,512]],
  winterVillage: [[611,165],[260,340],[982,290],[504,460],[1020,512]],
  corrupted:     [[601,162],[255,304],[950,297],[548,442],[1006,524]]
};

export function settlementLandmarks(node){
  const theme=settlementTheme(node);
  const coords=entrances[node?.id]??entrances[theme];
  const names=capitals[node?.id]??{frontier:['Frontier Hall','Ashroad Barracks','Emberworks Forge','Scout Quest Board','Basalt Gate'],winterVillage:['Frostford Hall','Northern Barracks','Hearth Smithy','Winter Quest Board','Pine Gate'],winterCastle:['Wintercrown Hall','Snowguard Barracks','Royal Forge','Castle Quest Board','Mountain Gate'],corrupted:['Ashfang Citadel','Basalt Barracks','Cinder Forge','Citadel Quest Board','Blackstone Gate'],capital:['Crown Hall','Reed Barracks','Ember Forge','Quest Board','March Gate'],port:['Harbormaster','Marine Barracks','Shipwright Forge','Dockside Quest Board','Coastal Gate'],village:['Village Hall','Militia Barracks','Village Smithy','Village Quest Board','Forest Gate'],castle:['Royal Keep','Castle Barracks','Castle Forge','Courtyard Quest Board','Great Gate']}[theme];
  return ['castle','barracks','forge','market','gate'].map((id,i)=>({id,name:names[i],x:coords[i][0],y:coords[i][1]}));
}

// Both the painted entrance and the entire caption are clickable.
export function landmarkAt(node,p) {
  return settlementLandmarks(node).find(({x,y}) =>
    Math.abs(x-p.x) <= 89 && p.y >= y-63 && p.y <= y+86);
}

export function serviceDestination(place) {
  const offset = place.id === 'questgiver' ? 0 : 60;
  return {x:Math.min(1040,place.x), y:Math.max(275,Math.min(555,place.y+offset))};
}
