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

test('flagship coaching tracks the open part, charge grade, aim and follow-up after a real hit',()=>{
  const f=new TrainingFlight(7,'orbit');
  f.autoFire=false;
  fly(f,90);
  const part=f.boss.nodes[0];
  assert.match(f.instruction(true),/「Charge Shot」を長押し/);
  assert.match(f.instruction(false),/Spaceキーを長押し/);
  f.beginCharge();fly(f,30);
  assert.match(f.weaponTip.label,/Ⅱまで/);
  fly(f,24);
  assert.match(f.weaponTip.label,/狙い/);
  f.p.x=part.x;
  assert.match(f.weaponTip.label,/離して/);
  f.releaseCharge();fly(f,30);
  assert.ok(part.breachUntil>f.t);
  assert.match(f.instruction(false),/Zを押し続けて追撃/);
  f.autoFire=true;
  assert.match(f.instruction(true),/自動連射で追撃/);
});

test('the flagship suggests an available Burst and switches back to targeting as soon as it fires',()=>{
  const f=new TrainingFlight(7,'cockpit');
  fly(f,90);
  f.boss.salvoAt=f.t+1.6;
  assert.match(f.instruction(true),/「Burst」をタップ/);
  assert.match(f.instruction(false),/Xキーを押す/);
  f.cool=.4;
  assert.equal(f.weaponTip.button,null);
  f.cool=0;
  assert.equal(f.burst(),true);
  assert.equal(f.burstStock,0);
  assert.match(f.instruction(true),/砲撃停止中。.*Charge Shot/);
  f.boss.salvoAt=Infinity;f.boss.jammedUntil=0;
  f.hostile=[-.04,.04].map(x=>({x,z:f.p.z+.12,vx:0,vz:-.2}));
  assert.notEqual(f.weaponTip.button,'burst');
  f.energy=100;f.cool=0;
  assert.match(f.weaponTip.label,/弾消し/);
  f.hostile.forEach(s=>s.vz=.2);
  assert.notEqual(f.weaponTip.button,'burst');
  f.endLesson('retry');
  assert.equal(f.weaponTip,null);
});
