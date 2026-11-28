import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR,EYE_OFFSET,NEAR,World,projectPoint} from '../src/geometry.js';
import {VIEWS,WALL_HALF_DEPTH} from '../src/flight.js';

test('all cameras separate a roof from the floor at the same ground position',()=>{
  for(const {id} of VIEWS){
    const p={x:.14,z:.3},at=y=>projectPoint(id,.05,.65,390,650,p,y);
    assert(at(.22).y<at(0).y,id);
  }
});

test('faces crossing the eye plane are clipped and a rear label stays behind the bulkhead',()=>{
  const p={x:0,z:.35},near=p.z-EYE_OFFSET+NEAR,wall={z:.55},back=wall.z+WALL_HALF_DEPTH;
  const lens=(x,z,y)=>projectPoint('cockpit',x,z,390,650,p,y);
  const world=new World(null,'cockpit',p,390,650,lens,[wall],WALL_HALF_DEPTH);
  const paint=()=>{};
  world.at(0,near-.01,AIR,paint);
  assert.equal(world.layers.length,0);
  world.at(0,back+.002,AIR,paint,-.04);
  assert(world.layers[0].depth>back);
  const high=.24+650*(.805-.35)*EYE_OFFSET/(390*.56);
  world.face([[-.012,high,near-.10],[.03,high,near+.06],[0,high+.02,.72]],'#fff',false);
  const faces=world.layers.slice(1);
  assert(faces.length>=3);
  assert(faces.every(f=>f.screen.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y))));
  assert(faces.some(f=>f.depth>back)&&faces.some(f=>f.depth<wall.z-WALL_HALF_DEPTH));
});
