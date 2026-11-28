import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight,VIEWS} from '../src/flight.js';

function approach(view,x,z){
  const f=new Flight(1,view);
  f.advanceMission=()=>{};
  Object.assign(f.p,{x,z,inv:0,shield:0});
  f.walls=[{gap:0,z:.40,width:.64,touching:false}];
  return f;
}
function fly(f,frames,dx,dz){
  for(let i=0;i<frames;i++)f.step(1/60,dx,dz);
}
test('the forge bulkhead can be crossed in either direction and hit after a safe passage',()=>{
  for(const {id} of VIEWS){
    const front=approach(id,.50,.32);
    fly(front,11,0,1);assert.equal(front.hitsTaken,1);
    const gap=approach(id,0,.32);
    fly(gap,16,0,1);assert.equal(gap.hitsTaken,0);
    fly(gap,25,0,-1);assert.equal(gap.hitsTaken,0);
    const rear=approach(id,.29,.32);
    fly(rear,16,0,1);assert.equal(rear.hitsTaken,0);
    fly(rear,10,1,0);assert.equal(rear.hitsTaken,0);
    fly(rear,27,0,-1);assert.equal(rear.hitsTaken,1);
  }
});
test('touching the side of the opening hits once per contact',()=>{
  for(const side of [-1,1]){
    const f=approach('cockpit',side*.30,.40);
    // Match the scrolling wall so the ship slides along its opening.
    const drift=-.145/(1.12*.60);
    fly(f,3,side,drift);assert.equal(f.hitsTaken,1);
    fly(f,110,0,drift);assert.equal(f.hitsTaken,1);
    fly(f,4,-side,drift);assert.equal(f.hitsTaken,1);
    fly(f,4,side,drift);assert.equal(f.hitsTaken,2);
  }
});
