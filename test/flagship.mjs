import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight, DIFFICULTIES, VIEWS} from '../src/flight.js';
import {project} from '../src/render.js';

function encounter(difficulty) {
  const flight=new Flight(0,'cockpit','fan',1,31,null,difficulty);
  flight.advanceMission=()=>{};
  flight.p.inv=200;
  flight.boss=flight.deployBattery('boss',0,1.08);
  return flight;
}
function frames(flight,count) {
  for(let i=0;i<count;i++)flight.step(1/60,0,0);
}

test('the flagship clock starts on arrival and ends each difficulty as an escape',()=>{
  for(const {id,escapeTime} of DIFFICULTIES){
    const f=encounter(id),b=f.boss;
    frames(f,60);
    assert.equal(b.deadline,null);
    f.hit(b.nodes[0],100,true,true);
    assert.equal(b.nodes[0].dead,false);
    while(b.deadline===null)frames(f,1);
    assert.equal(b.deadline-f.t,escapeTime);
    frames(f,escapeTime*60+1);
    assert.equal(f.escaped,true);
    assert.equal(f.state,'withdrawn');
    assert.equal(f.p.hp,5);
  }
});

test('fresh parts survive full charge and burst, cracks reward follow-up, the core opens in sequence',()=>{
  const f=encounter('normal'),b=f.boss;
  frames(f,90);
  f.hit(b,999,false,true);
  f.hit(b.nodes[1],999,true,true);
  assert.equal(b.hp,b.max);
  assert.equal(b.nodes[1].hp,b.nodes[1].max);
  f.energy=100;
  f.burst();
  assert.equal(b.nodeIndex,0);assert(b.jammedUntil>f.t);
  assert.equal(b.nodes[1].dead,false);
  for(const i of [0,1,2]){
    frames(f,26);
    f.hit(b,999,false,true);
    assert.equal(b.hp,b.max);
    const node=b.nodes[i];f.hit(node,18,false,true);assert(!node.dead);
    const hp=node.hp;f.hit(node,1);assert(Math.abs((hp-node.hp)-1.6)<1e-8);
    for(let n=0;n<3;n++)f.hit(node,18,false,true);
  }
  assert.equal(b.open,true);
  for(let remaining=2;remaining>=0;remaining--){
    for(let i=0;i<600&&!b.open;i++)frames(f,1);
    assert.equal(b.open,true);
    f.hit(b,18,false,true);assert.equal(b.plates,remaining+1);
    for(let n=0;n<4&&b.open;n++)f.hit(b,18,false,true);
    assert.equal(b.plates,remaining);
    if(remaining)assert.equal(b.dead,false);
  }
  assert.equal(b.dead,true);
  assert.equal(f.state,'clear');
});

test('the fourth view follows the pilot and keeps nearby targets larger',()=>{
  const f=encounter('normal'),pilot={x:-.2,z:.25};
  const front=project('cockpit',-.2,.85,400,700,pilot);
  const close=project('cockpit',-.2,.45,400,700,pilot);
  assert.equal(front.x,200);
  assert(close.s>front.s&&close.y>front.y);
  const frame=z=>project('cockpit',.04,.45,400,700,{x:pilot.x,z});
  const before=frame(.44999),crossing=frame(.45),after=frame(.45001);
  for(const k of ['x','y','s']){
    assert(before[k]<crossing[k]&&crossing[k]<after[k]);
    assert(Math.abs((crossing[k]-before[k])/(after[k]-crossing[k])-1)<.001);
  }
  assert(project('cockpit',-.2,.85,400,700,{x:0,z:.25}).x<front.x);
  f.setView('orbit');
  for(const view of VIEWS.slice(1)){f.cycleView();assert.equal(f.view,view.id);}
  f.cycleView();
  assert.equal(f.view,'orbit');
});
