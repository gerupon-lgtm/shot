import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight,VIEWS,WALL_SCROLL_SPEED} from '../src/flight.js';
import {AIR,World,projectPoint,dragTarget} from '../src/geometry.js';
import {routeGuides} from '../src/render.js';
import {LESSONS,TrainingFlight} from '../src/training.js';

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

test('the staggered openings give all four views a contact-free route at scroll speed',()=>{
  for(const {id} of VIEWS){
    const f=new TrainingFlight(LESSONS.findIndex(lesson=>lesson.id==='bulkhead'),id);
    fly(f,26,-1,0);
    fly(f,352,0,0);
    fly(f,52,1,0);
    fly(f,140,0,0);
    assert.equal(f.done,true,id);
    assert.equal(f.hitsTaken,0,id);
  }
});

test('the lengthwise wall blocks from either side without damage and allows sliding past its end',()=>{
  for(const {id} of VIEWS)for(const side of [-1,1]){
    const f=approach(id,side*.10,.4);
    f.walls=[{x:0,z:.4,halfWidth:.05,halfDepth:.18,touching:false}];
    f.p.hp=2;f.p.shield=1;f.gear.missile=1;
    fly(f,5,-side,0);
    assert(f.p.x*side>.05);
    assert.equal(f.wallContacts,1);
    fly(f,8,-side,.5);
    assert(f.p.x*side>.05);
    assert(f.p.z>.4);
    assert.equal(f.wallContacts,1);
    fly(f,45,0,1);
    fly(f,12,-side,0);
    assert(f.p.x*side<0);
    assert.equal(f.p.hp,2);
    assert.equal(f.p.shield,1);
    assert.equal(f.gear.missile,1);
    assert.equal(f.hitsTaken,0);
    assert.equal(f.p.inv,0);
  }
});

test('a fast diagonal, fast end entry, and scroll against the flight limit cannot tunnel',()=>{
  const lengthwise={x:0,z:.4,halfWidth:.05,halfDepth:.085,touching:false};
  const fromSide=approach('orbit',-.26,.39);
  fromSide.walls=[{...lengthwise}];
  fromSide.step(.45,1,.15);
  assert(fromSide.p.x<-.05);
  assert.equal(fromSide.wallContacts,1);
  const fromEnd=approach('cockpit',0,.16);
  fromEnd.walls=[{...lengthwise}];
  fromEnd.step(.55,0,1);
  assert(fromEnd.p.z<fromEnd.walls[0].z-lengthwise.halfDepth);
  assert.equal(fromEnd.wallContacts,1);
  const pinned=approach('cockpit',0,.065);
  pinned.walls=[{...lengthwise}];
  fly(pinned,120,0,-1);
  assert.equal(pinned.p.z,.065);
  assert(Math.abs(pinned.p.x)>.05);
  assert.equal(pinned.hitsTaken,0);
});

test('the opening directions agree with the view and touch controls in both orientations',()=>{
  const index=LESSONS.findIndex(lesson=>lesson.id==='bulkhead');
  for(const [w,h] of [[412,850],[850,412]])for(const {id} of VIEWS){
    const f=new TrainingFlight(index,id);
    const [entrance,,exit]=f.walls;
    const start=projectPoint(id,entrance.gap,.73,w,h,f.p);
    const end=projectPoint(id,exit.gap,.73,w,h,f.p);
    if(id==='flank'){
      assert(start.y<end.y);
      const target=dragTarget(id,entrance.gap,.73,0,(end.y-start.y)/h);
      assert(Math.abs(target.x-exit.gap)<1e-8);
      assert(projectPoint(id,exit.gap,.8,w,h,f.p).x>end.x);
      const project=(x,z,y)=>projectPoint(id,x,z,w,h,f.p,y);
      const world=new World(null,id,f.p,w,h,project);
      const model=world.model(0,.73);
      assert(model.project(entrance.gap,.73,AIR).y<model.project(exit.gap,.73,AIR).y);
      assert(world.depth(entrance.gap,AIR,.73)>world.depth(exit.gap,AIR,.73));
      assert(model.depth(entrance.gap,AIR,.73)>model.depth(exit.gap,AIR,.73));
    }else assert(start.x<end.x);
    assert(f.instruction(true).includes(id==='flank'?'上の入口':'左の入口'));
    f.t=(1.20-f.p.z)/WALL_SCROLL_SPEED;
    assert(f.instruction(true).includes(id==='flank'?'下の出口':'右の出口'));
  }
});

test('seeded forge mazes vary by sortie and every tested loop has room to turn without upgrades',()=>{
  for(const lap of [1,2]){
    const shapes=new Set(),secondShapes=new Set();
    for(const seed of [0,101,708,4419,17293,717973,0x5a3fc7d4,0xc63d5f1a]){
      for(const section of [0,4]){
        const f=new Flight(1,'cockpit','fan',lap,seed),restarted=new Flight(1,'cockpit','fan',lap,seed);
        f.wallN=restarted.wallN=section;f.advanceMission=()=>{};f.addWall();f.p.inv=0;
        restarted.addWall();
        assert.deepEqual(f.walls,restarted.walls);
        (section===0?shapes:secondShapes).add(JSON.stringify(f.walls));
        assert.equal(f.walls.length,lap===1?3:5);
        const [entrance,...rest]=f.walls;
        const move=(target)=>{
          for(let i=0;i<60&&Math.abs(target-f.p.x)>.018;i++)fly(f,1,Math.sign(target-f.p.x),0);
        };
        move(entrance.gap);
        for(let i=0;i<rest.length;i+=2){
          const divider=f.walls.find(w=>w.halfWidth!==undefined&&w.z+w.halfDepth>=f.p.z);
          for(let tick=0;tick<1500&&divider.z+divider.halfDepth>f.p.z-.02;tick++)fly(f,1,0,0);
          move(rest[i+1].gap);
        }
        fly(f,250,0,0);
        assert.equal(f.hitsTaken,0,seed+' lap '+lap+' section '+section);
        assert.equal(f.wallContacts,0,seed+' lap '+lap+' section '+section);
      }
    }
    assert.equal(shapes.size,8);
    assert.equal(secondShapes.size,8);
  }
});

test('following the displayed Side beacons clears both forge mazes on a phone in either orientation',()=>{
  for(const [w,h] of [[545,333],[385,595]])for(const lap of [1,2])for(const wallIndex of [0,4]){
    for(const seed of [293,717973,0xc63d5f1a]){
      const f=new Flight(1,'flank','fan',lap,seed);
      f.wallN=wallIndex;f.advanceMission=()=>{};f.autoFire=false;f.p.inv=0;f.addWall();
      const project=(x,z,y)=>projectPoint('flank',x,z,w,h,f.p,y);
      const lights=[];
      // Sample each on-screen section and undo its scroll to reconstruct the painted route.
      for(let i=1;i<f.bulkheadRoute.length;i++){
        const [a,b]=f.bulkheadRoute.slice(i-1,i+1);
        const travel=a[1]-.1,offset=.85*w*travel;
        routeGuides({view:'flank',face(points){
          const [left,tip,right]=points.map(([x,y,z])=>project(x,z,y));
          lights.push({x:offset+(left.x+right.x)*.28+tip.x*.44,y:(left.y+right.y)*.28+tip.y*.44});
        }},[a,b],travel);
      }
      lights.sort((a,b)=>a.x-b.x);
      let next=0;
      for(let frame=0;frame<1800&&f.walls.length;frame++){
        const pilot=project(f.p.x,f.p.z,AIR),scroll=f.t*WALL_SCROLL_SPEED;
        const at=pilot.x+.85*w*scroll;
        while(next<lights.length-1&&lights[next].x<at)next++;
        const a=lights[Math.max(0,next-1)],b=lights[next];
        const t=b.x===a.x?0:Math.max(0,Math.min(1,(at-a.x)/(b.x-a.x)));
        const y=a.y+(b.y-a.y)*t;
        const target=dragTarget('flank',f.p.x,f.p.z,0,(y-pilot.y)/h);
        f.step(1/60,Math.max(-1,Math.min(1,(target.x-f.p.x)*14)),0);
      }
      assert.equal(f.walls.length,0);assert.equal(f.hitsTaken,0);assert.equal(f.wallContacts,0);
    }
  }
});
