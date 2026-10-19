import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
const result = ts.transpileModule(fs.readFileSync('lib/room-director.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
const {RoomDirector}=await import('data:text/javascript;base64,'+Buffer.from(result.outputText).toString('base64'));
const frame=(time,x=0,y=0)=>({time,url:'test-fixture.png',rootX:x,rootY:y});
const bridge={kind:'transition',duration:.5,loop:false,frames:[frame(0),frame(.5,0,30)],next:'float'};
const clips={
 walk:{kind:'walk',duration:1,loop:true,frames:[frame(0),frame(.25,10),frame(.5,20),frame(.75,30),frame(1,40)],floatExits:[{time:.25,bridge:'lift'},{time:.5,bridge:'lift'},{time:.75,bridge:'lift'},{time:1,bridge:'lift'}]},
 lift:bridge,
 float:{kind:'float',duration:1,loop:true,frames:[frame(0),frame(1)]},
};
// Request at many phases: reaches a bridge within 250ms, without resetting position.
for(let phase=0;phase<1;phase+=.037){
 const d=new RoomDirector({initial:'walk',clips},()=>.5);
 for(let t=0;t<phase;t+=.001)d.update(Math.min(.001,phase-t));
 const x=d.pose().x;d.requestFloat();
 let waited=0;
 while(d.pose().clip==='walk' && waited<.251){d.update(.001);waited+=.001;}
 assert.equal(d.pose().clip,'lift'); assert.ok(waited<=.251); assert.ok(d.pose().x>=x);
 for(let t=0;t<.6;t+=.01)d.update(.01);
 assert.equal(d.pose().clip,'float');assert.equal(d.pose().floatRequested,false);
 assert.ok(Number.isFinite(d.pose().x) && Number.isFinite(d.pose().y));
}
const walking=new RoomDirector({initial:'walk',clips});
let last=0;for(let i=0;i<300;i++){const p=walking.update(.02);assert.ok(p.x>=last);last=p.x;}
assert.throws(()=>new RoomDirector({initial:'walk',clips:{}}),/not available/);
assert.throws(()=>new RoomDirector({initial:'walk',clips:{walk:{...clips.walk,next:'absent'}}}),/Missing target/);
console.log('PASS: queued phase exits, no world-position reset, floating arrival, loop root continuity, missing-asset rejection. Synthetic fixtures only; real video motion is still pending.');
