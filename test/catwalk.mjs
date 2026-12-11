import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight} from '../src/flight.js';
import {groundCatPose,dishReaction,sandStrokeTime} from '../src/catwalk.js';
import {flightSnapshot,restoreFlight} from '../src/logbook.js';
import {nextLeg} from '../src/campaign.js';

function advance(f,at){
  while(f.controllable&&f.t+1e-7<at){f.p.inv=20;f.step(1/60);}
}
const resume=f=>restoreFlight(new Flight(f.sector),flightSnapshot(f));

test('sand stays on the scrolling ground, only a live radar responds to the paw',()=>{
  const sand=new Flight(0,'orbit','fan',1,577);
  sand.autoFire=false;
  const t=sand.catWalk.at+5.5;
  advance(sand,t);const first=groundCatPose(sand);
  advance(sand,t+1);const second=groundCatPose(sand);
  assert.equal(first.x,second.x);assert.ok(Math.abs(first.z-second.z-.045)<.001);
  assert.equal(second.scratch,1);assert.equal(second.tap,0);
  const f=new Flight(0,'orbit','fan',1,579);f.autoFire=false;
  advance(f,f.catWalk.at+5.3);const r=resume(f),dish=r.catWalk.target;
  assert.ok(r.ground.includes(dish));assert.ok(groundCatPose(r).tap>.5);
  assert.notEqual(dishReaction(r,dish),0);assert.equal(dishReaction(r,{...dish}),0);
  r.bombHit(dish);r.bombHit(dish);r.step(1/60);
  assert.equal(groundCatPose(r).tap,0);assert.equal(dishReaction(r,dish),0);
  delete r.catWalk.activity;
  assert.equal(groundCatPose(r).gait,1); // Existing checkpoints used a plain walk.
});

test('the sand encounter rests on the same patch through five scrapes, then walks on',()=>{
  const f=new Flight(0,'flank','fan',1,577);
  const start=f.catWalk.at;
  function pose(age){f.t=start+age;return groundCatPose(f);}
  const stop=pose(5.22).x;
  for(const age of [5.42,6.30,7.18,8.46,9.34]){
    const p=pose(age);
    assert.ok(Math.abs(sandStrokeTime(p.dustAge)-.2)<1e-8);
    assert.equal(p.x,stop);assert.equal(p.gait,0);
  }
  assert.equal(sandStrokeTime(pose(8.0).dustAge),-1);
  assert.equal(pose(8.0).eager,null);
  assert.deepEqual(groundCatPose(resume(f)),groundCatPose(f));
  assert.equal(sandStrokeTime(pose(10.31).dustAge),-1);
  assert.notEqual(pose(11.1).x,stop);
});

test('both forepaws rake in turn, settle while the cat thinks, then resume faster',()=>{
  const f=new Flight(2,'flank','fan',1,1);
  assert.equal(f.catWalk.activity,'sand');assert.equal(f.catWalk.eagerSand,true);
  const hits=[],sprays=[],stopX=[],still={reach:0,lift:0};
  let previous=null,checkedPause=false;
  for(let frame=0;frame<=8*240;frame++){
    const time=frame/240;
    f.t=f.catWalk.at+4.4+time;
    const p=groundCatPose(f),e=p.eager;
    if(!e)continue;
    for(const side of ['left','right']){
      if(e[side].reach>.60&&(previous?.[side].reach??0)<=.60)hits.push({time,side});
    }
    for(const s of e.sprays)if(s.age<1/240)sprays.push(s.side<0?'left':'right');
    if(e.think>.9){
      assert.deepEqual(e.left,still);assert.deepEqual(e.right,still);
      if(!e.sprays.length&&!checkedPause){
        assert.deepEqual(groundCatPose(resume(f)),p);checkedPause=true;
      }
    }
    if(e.sprays.length||e.think>0)stopX.push(p.x);
    previous=e;
  }
  assert.ok(checkedPause);assert.equal(new Set(stopX).size,1);
  assert.equal(hits.length,16);
  const sides=hits.map(h=>h.side);
  assert.deepEqual(sides,Array.from({length:16},(_,i)=>i%2?'right':'left'));
  assert.deepEqual(sprays,sides);
  assert.ok(hits[6].time-hits[5].time>1);
  assert.ok(hits[7].time-hits[6].time<hits[1].time-hits[0].time);
  assert.notEqual(groundCatPose(f).x,stopX[0]);
});

test('three distinct rolls precede destruction, a single clear and three readable radio calls',()=>{
  const f=new Flight(7,'orbit','fan',1,672);f.autoFire=false;
  const at=f.catWalk.at;
  advance(f,at+3.85);const r=resume(f);
  const car=r.rail.engine;
  assert.ok(car.catRoll&&car.hp>0);assert.equal(r.catWalk.shoves,1);
  const firstX=car.x;
  advance(r,at+6.1);assert.equal(r.state,'flying');assert.equal(r.catWalk.shoves,2);
  assert.ok(Math.abs(firstX-car.x)>.23);
  advance(r,at+8.15);assert.equal(r.catWalk.shoves,3);assert.ok(car.hp>0);
  advance(r,at+8.5);assert.equal(r.state,'clear');assert.ok(car.dead&&r.rail.gun.dead);
  assert.equal(r.radio.sender,'偵察二番機');assert.match(r.radio.message,/とんでもないこと/);
  const last=resume(r),stamp=last.catWalk.brokenAt;
  advance(last,stamp+4.6);assert.equal(last.radio.sender,'メインクーン軍・三番機');
  advance(last,stamp+8.8);assert.equal(last.radio.sender,'メインクーン司令部');
  assert.ok(last.recoveryEnd>last.radio.until-.025);
  advance(last,last.recoveryEnd+.1);assert.ok(!last.controllable);
  assert.equal(last.events.filter(e=>e==='clear').length,1);
  assert.equal(nextLeg(last).run.successes,1);
});

test('a pilot who destroys the locomotive before the encounter gets the usual outcome',()=>{
  const f=new Flight(7,'orbit','fan',1,672);advance(f,4);f.rail.engine.dead=true;f.step(1/60);
  assert.equal(f.state,'clear');assert.equal(f.catWalk.brokenAt,undefined);
  assert.doesNotMatch(f.reason,/巨大猫/);
});

test('an older train checkpoint cannot inherit an encounter from the new constructor',()=>{
  const f=new Flight(7,'orbit','fan',1,672);
  advance(f,f.catWalk.at-1);
  const snapshot=flightSnapshot(f);
  delete snapshot.objects[0].values.catWalk;
  const r=restoreFlight(new Flight(7,'orbit','fan',1,672),snapshot);
  advance(r,f.catWalk.at+9);
  assert.equal(r.catWalk,null);assert.equal(r.state,'flying');assert.ok(!r.rail.engine.dead);
});
