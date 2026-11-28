import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight,VIEWS,ARMS} from '../src/flight.js';
import {makeDemo,flyDemo} from '../src/attract.js';
import {archiveAnswer,GATE_LANES} from '../src/expedition.js';
import {MUSIC} from '../src/music.js';

test('the attract flight destroys the moving crown with real shots before 30 seconds',()=>{
  const d=makeDemo(4,'orbit','fan');
  const broken=[];
  for(let n=0;n<1800&&d.f.state==='flying';n++){
    const previous=d.f.boss.nodeIndex;flyDemo(d,1/60);
    if(previous!==d.f.boss.nodeIndex)broken.push(previous);
  }
  assert.deepEqual(broken,[0,1,2]);assert.equal(d.f.state,'clear');
  assert(d.f.boss.nodes.every(n=>Number.isFinite(n.shatteredAt)));
});
test('a missed gate repeats the pending seal and the second inscription reads backwards',()=>{
  for(const view of VIEWS){
    const f=new Flight(3,view.id,'seek',1,4402),d={f,age:0,outro:0};
    while(!f.archive.row)flyDemo(d,1/60);
    const a=f.archive;
    f.p.x=GATE_LANES[a.row.signs.findIndex(s=>s!==archiveAnswer(a))];
    a.row.z=f.p.z+.02;f.step(1/60);
    assert.equal(a.misses,1);assert.equal(a.step,0);assert.equal(a.phase,'read');
    while(a.room===0&&f.t<100)flyDemo(d,1/60);
    assert.equal(a.room,1);assert.equal(archiveAnswer(a),a.order[2]);
    while(f.state==='flying'&&f.t<150)flyDemo(d,1/60);
    assert.equal(f.state,'clear');assert.equal(f.mirrorWing,false);
  }
});
test('a clean cipher flight can carry its hidden wing into the crown sector',()=>{
  const f=new Flight(3,'cockpit','fan',1,62),d={f,age:0,outro:0};
  while(f.state==='flying'&&f.t<100){
    if(f.archive.room===1&&f.archive.step===2&&!f.charging)f.beginCharge();
    flyDemo(d,1/60);
  }
  assert.equal(f.mirrorWing,true);
  assert.equal(new Flight(4,'orbit','fan',1,42,{mirrorWing:true}).transformed,true);
});
test('new scores have independently scored routes and both boss fights are beatable with stock guns',()=>{
  assert.equal(MUSIC.length,5);
  for(const s of [3,4])assert(MUSIC[s].route.length>=16&&MUSIC[s].climax.length>=6);
  for(const difficulty of ['easy','normal','hard'])for(const {id:arm} of ARMS){
    const f=new Flight(4,'cockpit',arm,1,654,null,difficulty),d={f,age:0,outro:0};
    while(f.state==='flying'&&f.t<130)flyDemo(d,1/60);
    assert.equal(f.state,'clear',difficulty+' '+arm);
  }
});
