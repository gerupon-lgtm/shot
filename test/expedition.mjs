import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight,VIEWS,ARMS} from '../src/flight.js';
import {makeDemo,flyDemo} from '../src/attract.js';
import {archiveAnswer,GATE_LANES} from '../src/expedition.js';
import {MUSIC} from '../src/music.js';

test('inscriptions can be deduced from visible clues; a wrong plate resets only its vault',()=>{
  for(const seed of [18,342,9182,60719]){
    const f=new Flight(3,'orbit','fan',1,seed),a=f.archive;
    function enter(choice){
      f.t=a.until;f.advanceMission(1/60);
      const path=[[0,1,2],[2,1,0],[1,0,2]][a.room],stone=a.stones[path[a.step]];
      const pooled=a.stones.flat(),missing=marks=>[0,1,2].find(id=>!marks.includes(id));
      const solved=a.room===2?missing(stone):stone[0]??missing(pooled);
      assert.equal(solved,archiveAnswer(a));
      const lane=a.row.signs.indexOf(choice==='wrong'?(solved+1)%3:solved);
      f.p.x=choice==='gap'?-.32:GATE_LANES[lane];
      a.row.z=f.p.z+.02;f.advanceMission(1/60);
    }
    for(let room=0;room<3;room++){
      assert.equal(a.room,room);
      enter();enter();const score=f.score,order=[...a.order];
      enter('gap');assert.equal(a.step,2);
      enter('wrong');assert.equal(a.step,0);assert.equal(a.room,room);assert.deepEqual(a.order,order);
      enter();enter();assert.equal(f.score,score);enter();
      if(room<2){assert.equal(a.phase,'passage');f.t=a.until;f.advanceMission(1/60);}
    }
    assert.equal(f.state,'clear');assert.equal(f.mirrorWing,false);
  }
});

test('each plate releases a combat wave scaled to its difficulty',()=>{
  for(const [id,count] of [['easy',2],['normal',3],['hard',4]]){
    const f=new Flight(3,'flank','lance',1,912,null,id);
    f.t=f.archive.until;f.advanceMission(1/60);
    assert.equal(f.archive.phase,'cross');assert.equal(f.enemies.length,count);
  }
});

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
test('every view can fly the archive and read the second inscription backwards',()=>{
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
  while(f.state==='flying'&&f.t<165){
    if(f.archive.room===2&&f.archive.step===2&&!f.charging)f.beginCharge();
    flyDemo(d,1/60);
  }
  assert.equal(f.mirrorWing,true);
  assert.equal(new Flight(4,'orbit','fan',1,42,f.nextSortie()).transformed,true);
});
test('new scores have independently scored routes and both boss fights are beatable with stock guns',()=>{
  assert.equal(MUSIC.length,8);
  for(const s of [3,4])assert(MUSIC[s].route.length>=16&&MUSIC[s].climax.length>=6);
  for(const difficulty of ['easy','normal','hard'])for(const {id:arm} of ARMS){
    const f=new Flight(4,'cockpit',arm,1,654,null,difficulty),d={f,age:0,outro:0};
    while(f.state==='flying'&&f.t<130)flyDemo(d,1/60);
    assert.equal(f.state,'clear',difficulty+' '+arm);
  }
});
