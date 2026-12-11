import assert from "node:assert/strict";
import test from "node:test";
import {captureRoutes} from "./engine.mjs";
import {lessons,initialPosition,assessLesson,readPractice,writePractice,practiceKey} from "./training.mjs";
test("every authored lesson has a legal complete solution and preserves its starting board",()=>{
  for(const lesson of lessons){const game=initialPosition(lesson),before=structuredClone(game);
    const solutions=captureRoutes(game).filter(route=>assessLesson(lesson,route.path.map(m=>[m.from,m.to])).state==="solved");
    assert.ok(solutions.length>0,lesson.id);assert.deepEqual(game,before);
    assert.equal(assessLesson(lesson,[]).state,"playing");
    assert.equal(assessLesson(lesson,[[0,63]]).state,"retry");
  }
});
test("practice refuses a half-finished chain and respects crowning's turn boundary",()=>{
  assert.equal(assessLesson(lessons[1],[[42,28]]).state,"playing");
  assert.equal(assessLesson(lessons[1],[[42,28],[28,14]]).state,"solved");
  assert.equal(assessLesson(lessons[2],[[17,3]]).state,"solved");
  assert.equal(assessLesson(lessons[2],[[17,3],[3,21]]).state,"retry");
});
test("read-the-reply lesson distinguishes a recapturable landing from its safe alternative",()=>{
  assert.equal(assessLesson(lessons[4],[[42,28]]).state,"retry");
  assert.equal(assessLesson(lessons[4],[[42,24]]).state,"solved");
});
test("practice progress is versioned, bounded and written only to its independent key",()=>{
  const saved=new Map([["pepe-checkers:match","untouched"]]);const storage={getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)};
  assert.equal(writePractice(storage,["chain","chain","invented"]),true);assert.deepEqual(readPractice(storage),["chain"]);
  assert.equal(saved.get("pepe-checkers:match"),"untouched");assert.equal(saved.size,2);
  saved.set(practiceKey,'{"version":99,"completed":["chain"]}');assert.deepEqual(readPractice(storage),[]);
  saved.set(practiceKey,"broken");assert.deepEqual(readPractice(storage),[]);
});
test("unavailable practice storage does not block playing a lesson",()=>{
  const storage={getItem(){throw Error("denied")},setItem(){throw Error("full")}};
  assert.deepEqual(readPractice(storage),[]);assert.equal(writePractice(storage,["chain"]),false);
  assert.equal(assessLesson(lessons[0],[[42,28]]).state,"solved");
});
