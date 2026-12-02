import test from 'node:test';
import assert from 'node:assert/strict';
import {AIR,EYE_OFFSET,NEAR,focalLength,World,projectPoint,dragTarget,equipmentButtonPosition} from '../src/geometry.js';
import {aircraft,installation,railLandmarks} from '../src/models.js';
import {RAIL} from '../src/campaign.js';
import {cockpitHitFrame,cockpitEdgeGlow} from '../src/avionics.js';
import {flightSnapshot} from '../src/logbook.js';
import {Flight,VIEWS,WALL_HALF_DEPTH,PILOT_BULLET_BOX} from '../src/flight.js';

test('all cameras separate a roof from the floor at the same ground position',()=>{
  for(const {id} of VIEWS){
    const p={x:.14,z:.3},at=y=>projectPoint(id,.05,.65,390,650,p,y);
    assert(at(.22).y<at(0).y,id);
  }
});

test('the equipment button follows every view and fits the field near the flight limits',()=>{
  const width=94,height=44,clearance=30;
  for(const [w,h] of [[400,690],[528,286],[324,185]]){
    for(const {id} of VIEWS){
      for(const x of [-.94,0,.94])for(const z of [.065,.20,.65]){
        const pilot={x,z},p=projectPoint(id,x,z,w,h,pilot);
        const button=equipmentButtonPosition(id,{x:p.x/w,y:p.y/h,clearance},w,h,width,height);
        assert(button.x>=8&&button.x+width<=w-8,id);
        assert(button.y>=8&&button.y+height<=h-8,id);
        assert(button.x>=p.x+clearance*.6||button.x+width<=p.x-clearance*.6,id);
        if(id==='flank'&&p.x>=8+width+clearance*.65)assert(button.x+width<p.x);
      }
    }
  }
});

function geometryWorld(view,w,h,old=null,blend=1){
  const pilot={x:.03,z:.25},project=(x,z,y)=>projectPoint(view,x,z,w,h,pilot,y);
  const canvas={createLinearGradient:()=>({addColorStop(){}})};
  return new World(canvas,view,pilot,w,h,project,[],0,old,blend);
}
function silhouette(world){
  const points=world.layers.flatMap(layer=>layer.screen);
  const x=points.map(p=>p.x),y=points.map(p=>p.y);
  return (Math.max(...x)-Math.min(...x))/(Math.max(...y)-Math.min(...y));
}

test('cockpit shows the centre lane from either edge while the gun line stays centred',()=>{
  for(const [w,h] of [[348,510],[536,276],[1080,650]]){
    for(const x of [-.94,.94]){
      const pilot={x,z:.18},ahead=.85;
      const centre=projectPoint('cockpit',0,ahead,w,h,pilot);
      assert(centre.x>w*.05&&centre.x<w*.95,'route centre clears the cockpit frame');
      assert.equal(projectPoint('cockpit',x,ahead,w,h,pilot).x,w/2);
    }
  }
});

test('exterior drag follows the same screen displacement as the rendered flight plane',()=>{
  for(const view of ['orbit','dive','flank']){
    const start={x:-.52,z:.21},goal={x:.20,z:.64};
    const screen=p=>projectPoint(view,p.x,p.z,393,650);
    const a=screen(start),b=screen(goal);
    const target=dragTarget(view,start.x,start.z,(b.x-a.x)/393,(b.y-a.y)/650);
    assert(Math.hypot(target.x-goal.x,target.z-goal.z)<1e-8,view);
  }
});

test('ship and radar silhouettes keep their proportions on tall, wide and desktop fields',()=>{
  for(const view of ['orbit','dive','flank']){
    const ratios=[[370,680],[555,370],[1080,600]].map(([w,h])=>{
      const ship=geometryWorld(view,w,h),base=geometryWorld(view,w,h);
      aircraft(ship,{x:0,z:.49,kind:'player'},1,true);
      installation(base,{p:{x:0,z:.2},t:1},{x:0,z:.49,kind:'radar',hp:2});
      return [silhouette(ship),silhouette(base)];
    });
    for(const [i,reference] of ratios[0].entries()){
      assert(reference>.45&&reference<3,view+' recognisable silhouette');
      for(const actual of ratios.slice(1))assert(Math.abs(actual[i]-reference)<1e-8,view);
    }
  }
});

test('floor, collision centre and both ends of a boss support stay registered when switching views',()=>{
  const x=-.31,z=.47,compare=(a,b)=>assert(Math.hypot(a.x-b.x,a.y-b.y)<1e-8);
  for(const view of VIEWS.map(v=>v.id))for(const old of VIEWS.map(v=>v.id)){
    const w=390,h=680,t=.38,world=geometryWorld(view,w,h,old,t);
    for(const height of [0,AIR]){
      const from=geometryWorld(old,w,h).project(x,z,height),to=geometryWorld(view,w,h).project(x,z,height);
      compare(world.model(x,z,height).project(x,z,height),{x:from.x+(to.x-from.x)*t,y:from.y+(to.y-from.y)*t});
    }
    const hull=world.model(0,.84),pod=world.model(-.59,.725);
    const joint=world.joint(hull,pod,-.49,.91,-.59,.725);
    compare(joint.project(-.49,.91,AIR),hull.project(-.49,.91,AIR));
    compare(joint.project(-.59,.725,AIR),pod.project(-.59,.725,AIR));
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
  const high=.24+650*(.805-.35)*EYE_OFFSET/focalLength(390,650);
  world.face([[-.012,high,near-.10],[.03,high,near+.06],[0,high+.02,.72]],'#fff',false);
  const faces=world.layers.slice(1);
  assert(faces.length>=3);
  assert(faces.every(f=>f.screen.every(v=>Number.isFinite(v.x)&&Number.isFinite(v.y))));
  assert(faces.some(f=>f.depth>back)&&faces.some(f=>f.depth<wall.z-WALL_HALF_DEPTH));
});

test('trackside posts pass a stationary pilot in all views without changing the rail encounter',()=>{
  const fly=()=>new Flight(RAIL,'orbit','fan',1,97311,{energy:160},'normal');
  const original=fly(),marked=fly();
  const visible=new Map();
  for(let frame=0;frame<=900;frame++){
    original.step(1/60);marked.step(1/60);
    if(frame%60)continue;
    for(const [w,h] of [[390,560],[580,290]])for(const {id} of VIEWS){
      const key=[w,h,id].join('/'),world=geometryWorld(id,w,h);
      railLandmarks(world,marked);
      assert(world.layers.length>0,key);
      const vertices=world.layers.flatMap(row=>row.screen.map(p=>[p.x,p.y]));
      assert(vertices.flat().every(Number.isFinite),key);
      if(visible.has(key))assert.notDeepEqual(vertices,visible.get(key),key);
      visible.set(key,vertices);
    }
  }
  assert.deepEqual(flightSnapshot(marked),flightSnapshot(original));
});

test('the cockpit frame encloses exactly the hostile projectile centres that hit the pilot',()=>{
  const {halfWidth,halfDepth}=PILOT_BULLET_BOX;
  const epsilon=.0001;
  const xs=[-halfWidth-epsilon,-halfWidth+epsilon,0,halfWidth-epsilon,halfWidth+epsilon];
  const zs=[-halfDepth-epsilon,-halfDepth+epsilon,0,halfDepth-epsilon,halfDepth+epsilon];
  for(const [w,h,x,z] of [[348,510,-.7,.19],[536,276,.8,.52]]){
    for(const dx of xs)for(const dz of zs){
      const flight=new Flight(0,'cockpit','fan',1,7301);
      Object.assign(flight.p,{x,z,inv:0});
      const project=(x,z)=>projectPoint('cockpit',x,z,w,h,flight.p);
      const frame=cockpitHitFrame(project,flight.p),dot=project(x+dx,z+dz);
      const within=frame.every((a,i)=>{
        const b=frame[(i+1)%frame.length];
        return (b.x-a.x)*(dot.y-a.y)-(b.y-a.y)*(dot.x-a.x)>0;
      });
      const hp=flight.p.hp;
      flight.hostile.push({x:x+dx,z:z+dz,vx:0,vz:0,life:1});
      flight.step(1/60,0,0);
      assert.equal(flight.p.hp<hp,within,JSON.stringify({dx,dz,w,h}));
    }
  }
});

test('mobile equipment clears the cockpit hit frame even if the side spaces are too narrow',()=>{
  for(const [w,h] of [[240,280],[348,510],[536,276]]){
    const pilot={x:.35,z:.21},project=(x,z)=>projectPoint('cockpit',x,z,w,h,pilot);
    const frame=cockpitHitFrame(project,pilot),centre=project(pilot.x,pilot.z);
    const left=frame[3].x,right=frame[2].x,top=frame[0].y;
    const point={x:centre.x/w,y:centre.y/h,clearance:right-centre.x+3,hitTop:top};
    const button=equipmentButtonPosition('cockpit',point,w,h,98,44);
    assert(button.x>=right||button.x+98<=left||button.y+44<=top);
  }
});

test('cockpit proximity lights follow the nearest edge and fade on both screen orientations',()=>{
  for(const [w,h] of [[338,465],[518,265]]){
    const pilot={x:-.3,z:.4},project=(x,z)=>projectPoint('cockpit',x,z,w,h,pilot);
    const frame=cockpitHitFrame(project,pilot);
    const outside=(edge,distance)=>{
      const a=frame[edge],b=frame[(edge+1)%4],dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
      return {x:(a.x+b.x)/2+distance*dy/length,y:(a.y+b.y)/2-distance*dx/length};
    };
    for(let side=0;side<4;side++){
      const near=cockpitEdgeGlow(frame,[outside(side,2)]);
      const farther=cockpitEdgeGlow(frame,[outside(side,11)]);
      assert.deepEqual(near.map(value=>value>0),frame.map((_,i)=>i===side));
      assert(farther[side]>0 && farther[side]<near[side]);
      assert.deepEqual(cockpitEdgeGlow(frame,[outside(side,70)]),[0,0,0,0]);
    }
    const shots=[outside(1,2),outside(3,6),outside(1,15)];
    assert.deepEqual(cockpitEdgeGlow(frame,shots),[0,1,0,cockpitEdgeGlow(frame,[shots[1]])[3]]);
    assert.deepEqual(cockpitEdgeGlow(frame,[]),[0,0,0,0]);
  }
});

test('the plate sits above the left wing and clears a steering thumb on its preferred spot',()=>{
  for(const [w,h] of [[393,475],[504,270]])for(const {id} of VIEWS){
    const point={x:.56,y:.58,clearance:23},width=96,height=48;
    const locate=thumb=>equipmentButtonPosition(id,point,w,h,width,height,thumb);
    const first=locate(null);
    assert.ok(first.x+width<point.x*w&&first.y+height<point.y*h);
    const thumb={x:first.x+width/2,y:first.y+height/2},next=locate(thumb);
    const distance=Math.hypot(Math.max(next.x-thumb.x,thumb.x-next.x-width,0),Math.max(next.y-thumb.y,thumb.y-next.y-height,0));
    assert.ok(distance>=36);
    assert.ok(next.x>=8&&next.y>=8&&next.x+width<=w-8&&next.y+height<=h-8);
  }
});
