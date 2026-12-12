import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight,VIEWS,TRAIN_VENT_OFFSET,BOMB_LOCK} from '../src/flight.js';
import {World,AIR,projectPoint} from '../src/geometry.js';
import {RELAY_HALF,RELAY_INLET,ARCHIVE_HALF,RETREAT_EDGE,FLIGHT_EDGE,archiveGateZ} from '../src/gates.js';
import {relayModel} from '../src/models.js';
import {flightSnapshot,restoreFlight} from '../src/logbook.js';
import {RAIL,TIDE,TIDE_LENGTH,tideExitZ,tideProgress} from '../src/campaign.js';

const dt=1/60;
function circuit(slot,shift=1,view='flank'){
  const f=new Flight(0,view,'fan',1,78);f.autoFire=false;
  const random=f.runeRng,roll=[((slot+shift)%3+.5)/3,shift===1?.1:.8];
  f.runeRng=()=>roll.shift();f.runeGate();f.runeRng=random;
  return f;
}
function place(f,distance){
  for(const it of f.items)it.z=f.p.z+distance;
}
function centre(points){
  const sum=points.reduce(([x,z],[px,,pz])=>[x+px,z+pz],[0,0]);
  return sum.map(v=>v/points.length);
}
test('each visible circuit joins its source to the scored threshold in every camera and orientation',()=>{
  for(const [w,h] of [[545,333],[385,595]])for(const {id} of VIEWS){
    for(const shift of [1,2])for(let slot=0;slot<3;slot++){
      const f=circuit(slot,shift,id),gate=f.items[slot];
      assert.ok(gate.powered);
      const P=(x,z,y)=>projectPoint(id,x,z,w,h,f.p,y);
      const world=new World(null,id,f.p,w,h,P),wires=[],thresholds=[],lights=[];
      world.face=(points,color)=>{
        if(color==='#a8c9c5')wires.push(points);
        if(color==='#83e0d299')thresholds.push(points);
      };
      world.at=(x,z,y)=>lights.push([x,z,y]);
      relayModel(world,gate,1/1.1-1e-8);
      assert.ok(wires.length&&wires.every(points=>points.every(p=>p[1]===AIR)));
      const first=wires[0],last=wires.at(-1);
      assert.ok(Math.abs((first[0][0]+first[3][0])/2-gate.inlet)<1e-9);
      assert.ok(Math.abs((first[0][2]+first[3][2])/2-gate.z+RELAY_INLET)<1e-9);
      const end=centre([last[1],last[2]]);
      assert.ok(Math.abs(end[0]-gate.x)<1e-9&&Math.abs(end[1]-gate.z)<1e-9);
      assert.equal(thresholds.length,1);
      const corners=thresholds[0],xs=corners.map(p=>p[0]);
      assert.deepEqual([Math.min(...xs),Math.max(...xs)],[gate.x-RELAY_HALF,gate.x+RELAY_HALF]);
      const [x,z,y]=lights[0],dot=P(x,z,y),opening=P(gate.x,gate.z,AIR);
      assert.ok(Math.hypot(dot.x-opening.x,dot.y-opening.y)<.001);
      f.p.x=end[0];place(f,.04);f.step(dt);assert.equal(f.runes,0);
      for(let i=0;i<20;i++)f.step(dt);
      assert.equal(f.runes,1);assert.equal(f.items.length,0);
    }
  }
});
test('a relay uses the location at crossing, including reverse, edges, a missed row and a mid-approach save',()=>{
  for(const sign of [-1,1])for(const offset of [0,RELAY_HALF-.001,RELAY_HALF+.001]){
    const f=circuit(1);f.p.x=sign*offset;place(f,.02);f.step(dt);
    const r=restoreFlight(new Flight(0),flightSnapshot(f));
    for(const run of [f,r]){
      for(let i=0;i<25;i++)run.step(dt);
      assert.equal(run.runes,offset>RELAY_HALF?0:1);
      assert.equal(run.items.length,offset>RELAY_HALF?3:0);
    }
  }
  for(const direction of [-1,1]){
    const f=circuit(1);f.p.x=.15;place(f,direction*.003);
    f.step(.12,1,direction);
    assert.ok(f.p.x>RELAY_HALF);assert.equal(f.runes,1);
  }
  const wrong=circuit(1);place(wrong,.002);wrong.p.x=wrong.items[0].x;
  wrong.step(dt);assert.equal(wrong.runes,0);assert.equal(wrong.items.length,0);
});
test('picking up each type of drop and intercepting an enemy bullet use the pilot flight plane',()=>{
  for(const {id} of VIEWS){
    for(const type of ['repair','chip','cap']){
      const f=new Flight(0,id);f.p.hp=2;f.autoFire=false;
      f.items=[{x:0,z:f.p.z+.16*dt,type,arm:'fan',life:1}];
      f.step(dt);assert.equal(f.items.length,0);
      assert.equal(type==='repair'?f.p.hp:type==='chip'?f.ranks.fan:f.slot,type==='repair'?3:type==='chip'?2:0);
    }
    const f=new Flight(0,id);f.p.inv=0;f.hostile=[{x:f.p.x,z:f.p.z,vx:0,vz:0,life:1}];
    f.step(dt);assert.equal(f.hitsTaken,1);
  }
});
test('archive flight line, escape mouth, ground lock, train vent and current exit use their actual limits',()=>{
  for(const {id} of VIEWS){
    const a=new Flight(3,id),row=a.archive;
    row.phase='cross';row.row={z:a.p.z+.03,signs:[0,1,2]};
    assert.ok(archiveGateZ(row.row)>a.p.z);a.advanceMission(dt);assert.ok(row.row);
    row.misses=2;a.p.x=(FLIGHT_EDGE+RETREAT_EDGE)/2;
    a.advanceMission(.04);assert.equal(a.state,'withdrawn');
    assert.ok(.64+ARCHIVE_HALF<=RETREAT_EDGE);
    const g=new Flight(0,id),s=g.bombSight;
    g.ground=[{hp:2,x:s.x+BOMB_LOCK.x-.001,z:s.z+BOMB_LOCK.z-.001}];assert.ok(g.lockedGround(s));
    g.ground[0].x+=.002;assert.ok(!g.lockedGround(s));
    const train=new Flight(RAIL,id);train.t=2;train.advanceMission(0);
    const rail=train.rail,engine=rail.engine;rail.phase='sprint';rail.ventSide=1;rail.recoilUntil=10;
    train.advanceMission=()=>{};const hp=engine.hp;
    train.pulse(engine.x+TRAIN_VENT_OFFSET+.075,engine.z-.03,0,'lance',1,{kills:0});
    train.step(dt);assert.ok(engine.hp<hp);
    const tide=new Flight(TIDE,id);tide.p.x=-.92;tide.t=2;tide.advanceMission(dt);
    tide.tide.distance=TIDE_LENGTH-.001;tide.advanceMission(dt);assert.equal(tide.state,'clear');
  }
});


test('the tide exit has its own depth and clears when the pilot crosses it',()=>{
  for(const {id} of VIEWS){
    const f=new Flight(TIDE,id);
    f.tide.distance=TIDE_LENGTH-3;
    const exit=tideExitZ(f),progress=tideProgress(f);
    f.p.z=exit-.02;
    assert.equal(tideExitZ(f),exit);
    assert.ok(tideProgress(f)>progress);
    f.advanceMission(0);
    assert.equal(f.state,'flying');
    f.step(.05,0,1);
    assert.equal(f.state,'clear');
    assert.equal(tideProgress(f),1);
  }
});

test('star warnings sound at 3, 2 and 1 seconds before shots become harmful again',()=>{
  const flight=new Flight(0);
  flight.autoFire=false;flight.nextWave=Infinity;flight.raids=4;flight.surfaceWave=5;flight.t=10;flight.echoEnd=18;
  const ticks=[];
  for(let frame=0;frame<505;frame++){
    if(frame===470||frame===485){
      flight.p.inv=0;
      flight.hostile.push({x:flight.p.x,z:flight.p.z,vx:0,vz:0,life:1});
    }
    flight.step(1/60);
    if(flight.events.includes('echoWarning'))ticks.push({at:flight.t,left:flight.echoSeconds});
    flight.events.length=0;
  }
  assert.deepEqual(ticks.map(tick=>tick.left),[3,2,1]);
  for(const {at,left} of ticks)assert.ok(Math.abs(at-(18-left))<.02);
  assert.equal(flight.echoWarning,false);
  assert.equal(flight.p.hp,4);
});

test('ground installations approach during the briefing without starting the mission clock',()=>{
  const flight=new Flight(0);
  flight.briefingRemaining=4;
  const before=flight.surfaceLayout(flight.surfacePreviewLead)[0].z;
  flight.step(.5);
  assert.equal(flight.t,0);
  assert.equal(flight.ground.length,0);
  assert.ok(flight.surfaceLayout(flight.surfacePreviewLead)[0].z<before);
  for(let i=0;i<7;i++)flight.step(.5);
  assert.equal(flight.surfacePreviewLead,flight.nextSurfaceTime);
});

test('player shots move and expire while the star chart radio is on',()=>{
  const flight=new Flight(3);
  flight.t=40;flight.autoFire=false;
  Object.assign(flight.archive,{phase:'dispatch',choiceZ:1.16,choiceOpensAt:44});
  const bullet={z:.3,x:0,vx:0,vz:1,life:.2};
  flight.shots.push(bullet);
  flight.step(.1);
  assert.ok(bullet.z>.3);
  assert.ok(flight.shots.includes(bullet));
  flight.step(.1);
  assert.equal(flight.shots.length,0);
});

test('the third powered relay makes shots collectible for eight seconds, including the three-second warning',()=>{
  for(const {id} of VIEWS){
    const f=new Flight(0,id,'fan',1,78);
    f.autoFire=false;f.nextWave=Infinity;f.raids=4;f.surfaceWave=5;f.p.inv=0;
    for(let i=1;i<=3;i++){
      f.runeGate();
      f.p.x=f.items.find(it=>it.powered).x;
      place(f,.001);f.step(dt);
      assert.equal(f.runes,i);
      assert.equal(f.echoActive,i===3);
    }
    assert.equal(f.echoEnd-f.t,8);
    const score=f.score,hp=f.p.hp;
    function touch(){
      f.hostile.push({x:f.p.x,z:f.p.z,vx:0,vz:0,life:1});
      f.step(dt);
      assert.equal(f.hostile.length,0);
    }
    touch();
    assert.equal(f.echoWarning,false);
    assert.equal(f.score-score,125);assert.equal(f.p.hp,hp);
    f.t=f.echoEnd-3;touch();
    assert.equal(f.echoWarning,true);
    assert.equal(f.score-score,250);assert.equal(f.p.hp,hp);
    f.t=f.echoEnd-dt/2;touch();
    assert.equal(f.echoActive,false);assert.equal(f.echoWarning,false);
    assert.equal(f.score-score,250);assert.equal(f.p.hp,hp-1);
  }
});
