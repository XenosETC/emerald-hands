// The tower aims at Crown's position once per volley. The warning and hit
// test share a radius, a fixed point and the battle's simulation clock.
const warning=1.7;
export function stepVolley(b,damage){
  const v=b.volley;
  if(!v)return;
  const warden=b.units.find(u=>u.id===v.warden);
  if(!warden?.hp){b.volley=null;return;}
  if(!v.target){
    if(b.time>=v.next)v.target={x:b.hero.x,y:b.hero.y,radius:94,impact:b.time+warning};
    return;
  }
  const {x,y,radius,impact}=v.target;
  if(b.time<impact)return;
  if(Math.hypot(b.hero.x-x,b.hero.y-y)<=radius)damage(b,warden,b.hero,34);
  else b.effects.push({x:b.hero.x,y:b.hero.y-95,text:'DODGED',life:.55});
  v.target=null;
  v.next=b.time+4;
  v.landing={x,y,impact};
}

export function drawVolley(g,b){
  const v=b.volley;
  if(!v)return;
  const aim=v.target??v.landing;
  if(!aim)return;
  const {x,y,radius,impact}=aim;
  const remaining=impact-b.time;
  if(remaining<-.55)return;
  g.save();
  if(v.target){
    g.fillStyle='#a516184e';g.strokeStyle='#821519';g.lineWidth=6;
    g.beginPath();g.arc(x,y,radius,0,Math.PI*2);g.fill();g.stroke();
    g.strokeStyle='#ffce76';g.lineWidth=3;
    g.beginPath();g.arc(x,y,radius,-Math.PI/2,Math.PI*(1.5-2*remaining/warning));g.stroke();
    g.strokeStyle='#fffaad';g.setLineDash([8,6]);
    g.beginPath();g.arc(x,y,radius*remaining/warning,0,Math.PI*2);g.stroke();g.setLineDash([]);
  }
  if(remaining<.55){
    const t=Math.min(1,1-remaining/.55);
    g.globalAlpha=remaining>0?1:1+remaining/.55;
    for(const [dx,dy] of [[0,0],[-58,23],[54,28],[-39,-47],[30,-58],[5,67]]){
      const endX=x+dx,endY=y+dy;
      const px=895+(endX-895)*t,py=83+(endY-83)*t-4*t*(1-t)*175;
      g.save();g.translate(px,py);g.rotate(Math.atan2(endY-83+700*(2*t-1),endX-895));
      g.strokeStyle='#362316';g.lineWidth=3;
      g.beginPath();g.moveTo(-29,0);g.lineTo(0,0);g.stroke();
      g.fillStyle='#872315';g.fillRect(-31,-3,8,6);
      g.fillStyle='#1d2b30';g.beginPath();g.moveTo(0,0);g.lineTo(-8,-4);g.lineTo(-8,4);g.closePath();g.fill();
      g.restore();
    }
  }
  g.restore();
}
