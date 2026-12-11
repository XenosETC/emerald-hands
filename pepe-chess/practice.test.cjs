const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');
function load(){const context={window:{}};for(const file of ['vendor/chess-1.4.0.js','practice-model.js'])runInNewContext(readFileSync(join(__dirname,file),'utf8'),context);return {model:context.window.PepeChessPractice,Chess:context.window.PepeChessRules.Chess};}

test('every Chess practice position is playable and has a verified legal solution',()=>{
  const {model,Chess}=load();
  for(const lesson of model.lessons){const game=new Chess(lesson.fen),before=game.fen();
    assert.equal(game.isGameOver(),false,lesson.id);
    assert.ok(game.moves({verbose:true}).some(move=>model.assess(lesson,{from:move.from,to:move.to,...(move.promotion?{promotion:move.promotion}:{})}).state==='solved'),lesson.id);
    assert.equal(game.fen(),before);
  }
});
test('mate lesson rejects a legal check without mate, and capture lesson requires the knight',()=>{
  const {model}=load();assert.equal(model.assess(model.lessons[0],{from:'g6',to:'h7'}).state,'retry');
  assert.equal(model.assess(model.lessons[0],{from:'g6',to:'g7'}).state,'solved');
  assert.equal(model.assess(model.lessons[1],{from:'c3',to:'d5'}).state,'solved');
  assert.equal(model.assess(model.lessons[1],{from:'c3',to:'b5'}).state,'retry');
});
test('escape accepts legal king moves and rejects castling while checked',()=>{
  const {model}=load();assert.equal(model.assess(model.lessons[2],{from:'e1',to:'d2'}).state,'solved');
  assert.equal(model.assess(model.lessons[2],{from:'e1',to:'c1'}).state,'invalid');
});
test('all four promotions solve the pawn lesson and castling moves both pieces',()=>{
  const {model,Chess}=load();for(const promotion of ['q','r','b','n'])assert.equal(model.assess(model.lessons[3],{from:'a7',to:'a8',promotion}).state,'solved');
  const result=model.assess(model.lessons[4],{from:'e1',to:'g1'});assert.equal(result.state,'solved');const game=new Chess(result.fen);assert.equal(game.get('f1').type,'r');assert.equal(game.get('g1').type,'k');
});
test('practice progress filters bad data, stays independent and tolerates storage failures',()=>{
  const {model}=load(),data=new Map([['emerald-pepe-chess-match-v1','keep-match']]);const storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
  assert.equal(model.save(storage,['mate','mate','bad']),true);assert.equal(JSON.stringify(model.read(storage)),JSON.stringify(['mate']));assert.equal(data.get('emerald-pepe-chess-match-v1'),'keep-match');assert.equal(data.size,2);
  data.set(model.key,'broken');assert.equal(model.read(storage).length,0);data.set(model.key,'{"version":2,"completed":["mate"]}');assert.equal(model.read(storage).length,0);
  const blocked={getItem(){throw Error('denied')},setItem(){throw Error('full')}};assert.equal(model.read(blocked).length,0);assert.equal(model.save(blocked,['mate']),false);
});
