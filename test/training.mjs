import test from 'node:test';
import assert from 'node:assert/strict';
import {LESSONS,TrainingFlight} from '../src/training.js';

function fly(flight,frames,dx=0,dz=0){
  for(let i=0;i<frames;i++)flight.step(1/60,dx,dz);
}

test('the first target leads to five seconds of controllable flight before the charge exercise',()=>{
  const f=new TrainingFlight(0,'orbit');
  fly(f,28,1);
  while(!f.done&&f.t<4)fly(f,1);
  assert.ok(f.done);
  assert.equal(f.secondsToTransfer,5);
  assert.equal(f.nextIndex,1);
  const x=f.p.x;
  fly(f,60,-1,1);
  assert.ok(f.p.x<x);
  assert.equal(f.secondsToTransfer,4);
  const due=f.transferAt;
  f.endLesson();
  assert.equal(f.transferAt,due);
  fly(f,241);
  assert.equal(f.secondsToTransfer,0);
  const next=new TrainingFlight(f.nextIndex,f.view,f);
  assert.deepEqual([next.p.x,next.p.z,next.sceneryOffset],[f.p.x,f.p.z,f.t]);
  assert.ok(next.enemies.every(e=>e.z>next.p.z));
});

test('flagship timeout retries the same lesson and the final exercise waits for the pilot',()=>{
  const flagship=new TrainingFlight(LESSONS.findIndex(l=>l.id==='flagship'),'cockpit');
  flagship.boss.deadline=.05;
  fly(flagship,4);
  assert.equal(flagship.outcome,'retry');
  assert.equal(flagship.done,false);
  assert.equal(flagship.nextIndex,flagship.index);
  assert.equal(flagship.secondsToTransfer,5);
  assert.equal(flagship.state,'flying');
  const last=new TrainingFlight(LESSONS.length-1,'orbit');
  fly(last,800);
  assert.ok(last.done);
  assert.equal(last.nextIndex,null);
  const x=last.p.x;
  fly(last,350,1);
  assert.ok(last.p.x>x);
  assert.equal(last.state,'flying');
  assert.equal(last.transferAt,Infinity);
});
