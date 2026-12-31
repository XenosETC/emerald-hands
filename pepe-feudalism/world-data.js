// Shared map metadata. No renderer, images or browser state.
export const WORLD={width:3000,height:1800};
export const NODES=[
 {id:'home',name:'Crownhaven',x:850,y:1000,kind:'town',art:0},
 {id:'hunt',name:'Briar Forest',x:650,y:1220,kind:'forest',art:3,battle:'hunt'},
 {id:'mossford',name:'Mossford',x:1080,y:850,kind:'town',art:0},
 {id:'elderwood',name:'Elderwood Grove',x:1000,y:650,kind:'forest',art:3,battle:'hunt'},
 {id:'port',name:'Tideharbor',x:810,y:1540,kind:'port',art:2},
 {id:'ruins',name:'Moonwell Ruins',x:2120,y:1220,kind:'ruins',art:4,battle:'hunt'},
 {id:'sunspire',name:'Sunspire Castle',x:1640,y:870,kind:'castle',art:1},
 {id:'outpost',name:'Reedwatch',x:1920,y:1050,kind:'castle',art:1,battle:'outpost'},
 {id:'eastport',name:'Eastwatch Port',x:2672,y:1400,kind:'port',art:2},
 {id:'jadeforest',name:'Jadefall Forest',x:2510,y:960,kind:'forest',art:3,battle:'hunt'},
 {id:'frostford',name:'Frostford',x:1700,y:340,kind:'town',art:0,regionalArt:0},
 {id:'pearlport',name:'Pearlport',x:555,y:625,kind:'port',art:2,facing:-1},
 {id:'greenmere',name:'Greenmere',x:650,y:850,kind:'town',art:0},
 {id:'highpass',name:'Highpass Shrine',x:1460,y:420,kind:'ruins',art:4,battle:'hunt'},
 {id:'snowcastle',name:'Wintercrown Castle',x:1170,y:320,kind:'castle',art:1,regionalArt:1},
 {id:'cinderford',name:'Cinderford',x:2350,y:650,kind:'town',art:0,regionalArt:2},
 {id:'ashgrove',name:'Ashveil Grove',x:2250,y:940,kind:'forest',art:3,battle:'hunt'},
 {id:'rimewall',name:'Rimewall',x:2010,y:345,kind:'castle',art:1,battle:'rimewall'},
 {id:'thornhold',name:'Thornhold',x:1420,y:1220,kind:'castle',art:1,battle:'thornhold'},
 {id:'keep',name:'Ashfang Keep',x:2740,y:630,kind:'fortress',art:5,battle:'keep',corrupted:true}
];
