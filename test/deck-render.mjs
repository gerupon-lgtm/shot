import test from 'node:test';
import assert from 'node:assert/strict';
import {DECK} from '../src/campaign.js';
import {Flight,VIEWS} from '../src/flight.js';
import {World,projectPoint} from '../src/geometry.js';
import {flightSnapshot,restoreFlight} from '../src/logbook.js';
import {operationAim,operationLandscape} from '../src/models.js';

test('the launch deck and its lights are painted before the captain, even during a camera turn',()=>{
  const f=new Flight(DECK);
  for(const [w,h] of [[406,630],[526,354]])for(const {id} of VIEWS){
    const c={createLinearGradient:()=>({addColorStop(){}})};
    const lens=(x,z,y)=>projectPoint(id,x,z,w,h,f.p,y);
    const world=new World(c,id,f.p,w,h,lens,[],0,'flank',id==='flank'?1:.5);
    const passes=[];
    world.flush=()=>passes.push(world.layers.length);
    operationLandscape(world,f);
    assert.equal(passes.length,2,id);
    assert(passes.every(count=>count>0),id);
    assert.equal(world.layers.length,0,'deck faces must not cover later targets in '+id);
  }
});

function traces(f){
  const faces=[];
  operationAim({face:points=>faces.push(points)},f);
  return faces;
}

test('each deck warning lasts until its final shot, including a single mount firing twice',()=>{
  for(const count of [1,2,3]){
    const f=new Flight(DECK);
    if(count===3)f.deck.wave=6;
    f.t=10;f.advanceMission(0);
    if(count===1)f.deck.batteries[0].dead=true;
    f.t=f.deck.volleyAt;f.advanceMission(0);
    const volley=f.deck.volley;
    assert.equal(volley.mounts.length,count);
    const right=volley.mounts.find(m=>m.body.x>0&&m.body.kind==='deckFlak');
    const one=traces({deck:{volley:{...volley,mounts:[right]}}});
    assert(one.length>0);
    assert.equal(traces(f).length,count*one.length);
    f.t=volley.fireAt;f.advanceMission(0);
    assert.deepEqual(traces(f),one);
    f.t=volley.fireAt;f.advanceMission(0);
    assert.equal(traces(f).length,0);
  }
});

test('only alternating pairs drop the first warning after round one',()=>{
  const body={x:.21,z:.87},mounts=[{body,offset:-.105},{body,offset:.105}];
  const volley={mounts,target:{x:0,z:.15},round:1};
  const both=traces({tide:{volley}});
  const last=traces({rail:{volley,phase:'sprint'}});
  assert.equal(both.length,2*last.length);
  assert.ok(last.length>0);
  assert.deepEqual(both.slice(last.length),last);
});

const resume=f=>restoreFlight(new Flight(DECK),JSON.parse(JSON.stringify(flightSnapshot(f))));
function deckLights(f){
  const strips=[],pads=[];
  operationLandscape({layers:[],flush(){},face(points,color){
    if(points.length!==8)return;
    const center=axis=>+((points[0][axis]+points[4][axis])/2).toFixed(4);
    const pos=[center(0),center(2)];
    if(points[0][1]===.061)strips.push(pos);
    if(color==='#ffa23f5c')pads.push(pos);
  }},f);
  return {strips,pads};
}

test('a stopped aircraft extinguishes its own strip from near to far, across a save',()=>{
  const f=new Flight(DECK);
  f.t=2.2;f.advanceMission(0);
  const plane=f.deck.group[1],lit=deckLights(f).strips;
  assert.equal(lit.length,30);
  f.hit(plane,100);f.advanceMission(0);
  assert.equal(deckLights(f).strips.length,29);
  f.t+=.27;
  const remaining=deckLights(f);
  assert.deepEqual(remaining.strips,lit.filter(([x,z])=>Math.abs(x-plane.x)>.001||z>.89));
  assert.deepEqual(deckLights(resume(f)),remaining);
  f.t+=.4;
  const after=deckLights(f);
  assert.equal(after.strips.length,24);
  delete f.deck.lanes;
  const old=resume(f);old.advanceMission(0);
  assert.deepEqual(deckLights(old),after);
});

test('the lit launch positions count escaped aircraft across waves and match the final escorts',()=>{
  const positions=f=>f.deck.escorts.map(e=>[e.x,e.z]);
  for(const escaped of [0,2,5,9]){
    const f=new Flight(DECK);
    for(let n=0;n<6;n++){
      f.t=f.deck.next;f.advanceMission(0);
      const keep=Math.max(0,escaped-n*5);
      for(const e of f.deck.group.slice(keep))e.dead=true;
      f.t=f.deck.launch;f.advanceMission(0);
      for(const e of f.deck.group)e.dead=true;
      f.advanceMission(0);
    }
    f.t=f.deck.next;
    const {pads,strips}=deckLights(f);
    assert.equal(strips.length,0);
    assert.equal(pads.length,Math.min(6,escaped));
    f.advanceMission(0);
    assert.deepEqual(positions(f),pads);
    f.t+=.25;f.advanceMission(0);
    const saved=resume(f);saved.advanceMission(0);
    assert.deepEqual(positions(saved),positions(f));
    f.t+=.5;f.advanceMission(0);
    assert.equal(deckLights(f).pads.length,0);
    assert.ok(f.deck.escorts.every(e=>e.nextFire>f.t));
    delete f.deck.escortLaunchAt;
    const old=resume(f);old.advanceMission(0);
    assert.deepEqual(positions(old),positions(f));
  }
});
