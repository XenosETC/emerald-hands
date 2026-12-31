// Read-only checks shared by the roster, the court and the treaty screen.
// Keep these independent of combat and campaign setup.
const orders=s=>Array.isArray(s.expeditions)?s.expeditions:[];
export const generalDuty=(s,id)=>orders(s).some(e=>e?.id===id)?'Leading a campaign':'';
export const campaignTarget=(s,site)=>orders(s).some(e=>e?.site===site);
export const detachedCount=s=>orders(s).reduce((n,e)=>n+(Array.isArray(e?.troops)?e.troops.length:0),0);
