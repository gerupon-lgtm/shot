import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight,VIEWS,ARMS,HULL_MAX} from '../src/flight.js';
import {flightSnapshot,restoreFlight} from '../src/logbook.js';
import {makeDemo,makeTitleMonitor,flyDemo,DEMO_REEL} from '../src/attract.js';
import {archiveAnswer,GATE_LANES,moonRoute,moonRouteGates,moonGuide,CAT_EXIT,catGreetingTime,pawCueTime,moonCatPose,moonCatPaw} from '../src/expedition.js';
import {MUSIC} from '../src/music.js';
import {OPERATIONS} from '../src/campaign.js';
import {World,projectPoint} from '../src/geometry.js';
import {drawMoonCat} from '../src/mooncat.js';

function reachMoonTower(seed,hp,legacy=true){
  const f=new Flight(3,'orbit','fan',1,seed),a=f.archive;
  for(let i=0;i<3;i++){
    f.t=a.until;f.advanceMission(1/60);
    f.p.x=GATE_LANES[a.row.signs.indexOf(archiveAnswer(a))];
    a.row.z=f.p.z;f.advanceMission(1/60);
  }
  f.p.hp=hp;
  if(legacy)delete a.moonTrail.route;
  return f;
}
function passTower(f,side){
  const trail=f.archive.moonTrail;
  f.p.x=trail.towerX+side*.28;
  while(!trail.passed){f.t+=1/60;f.advanceMission(1/60);}
  assert.notEqual(trail.readAt,null);
}
test('moon tablets favor straight routes and split each turn evenly',()=>{
  const counts={};
  for(let i=0;i<100;i++){
    const {route,side}=moonRoute((i+.5)/100),key=route+side;
    counts[key]=(counts[key]??0)+1;
  }
  assert.deepEqual(counts,{'side-1':35,'center-1':10,'arc-1':5,arc1:5,center1:10,side1:35});
});
test('the center route has a brief late correction window, including after a resume',()=>{
  const f=reachMoonTower(49,2,false),trail=f.archive.moonTrail;
  trail.route='center';trail.towerZ=f.p.z+.01;f.p.x=.30;
  f.advanceMission(.1);
  assert.equal(trail.passed,false);
  f.t+=.4;
  const resumed=restoreFlight(new Flight(3),flightSnapshot(f));
  resumed.p.x=0;resumed.advanceMission(.01);
  for(const run of [f,resumed]){run.t+=.45;run.advanceMission(.01);}
  assert.equal(f.moonGift,undefined);
  assert.ok(resumed.moonGift);
});
test('both half turns require the ordered gates and award longer cat support plus one hull',()=>{
  for(const view of VIEWS)for(const side of [-1,1])for(const correct of [false,true]){
    const f=reachMoonTower(49,2,false);
    f.setView(view.id);
    const trail=f.archive.moonTrail;
    Object.assign(trail,{route:'arc',side,towerZ:f.p.z+.22});
    const gates=moonRouteGates(trail);
    for(const [index,gate] of gates.entries()){
      f.p.x=gate.x*(index===1&&!correct?-1:1);
      const oldZ=trail.towerZ+gate.z;
      f.p.z=oldZ+.005;f.t+=.02;
      f.advanceMission(.02,f.p.x,oldZ-.005);
    }
    assert.equal(trail.passed,true);assert.equal(trail.reservesSent,0);
    assert.equal(f.p.hp,correct?3:2);
    if(correct){assert.equal(f.moonGift.kind,'cat');assert(f.moonGift.end-f.moonGift.at>=12);}
    else assert.equal(f.moonGift,undefined);
  }
});
test('the optional moon route pays exactly once, resumes the same draw, and skips repair at full health',()=>{
  const kinds=new Set(),sides=new Set();
  for(let seed=0;seed<72;seed++){
    const f=reachMoonTower(seed,2),side=f.archive.moonTrail.side;
    const resumed=restoreFlight(new Flight(3),flightSnapshot(f));
    passTower(resumed,side);passTower(f,side);
    assert.deepEqual(resumed.moonGift,f.moonGift);sides.add(side);kinds.add(f.moonGift.kind);
    const gift=f.moonGift;
    if(gift.kind==='repair')assert.equal(f.p.hp,HULL_MAX);
    if(gift.kind==='guard'){f.hurt();assert.equal(f.p.hp,2);}
    if(gift.kind==='power'){f.shoot();assert.equal(f.shots.filter(b=>b.kind==='starCannon').length,3);}
    if(gift.kind==='cat'){
      f.autoFire=false;f.step(1/60);assert.ok(!f.shots.some(b=>b.kind==='catBeam'));
      f.t=gift.at+catGreetingTime(gift);f.step(1/60);assert.equal(f.shots.filter(b=>b.kind==='catBeam').length,gift.largeCat?3:2);
    }
    const after=restoreFlight(new Flight(3),flightSnapshot(f));after.step(1/60);
    assert.equal(after.moonGift.at,gift.at);assert.equal(after.moonGift.kind,gift.kind);
    const full=reachMoonTower(seed,HULL_MAX);passTower(full,side);assert.notEqual(full.moonGift.kind,'repair');
    const miss=reachMoonTower(seed,2);passTower(miss,-side);
    assert.equal(miss.moonGift,undefined);assert.equal(miss.archive.misses,0);
    miss.t=miss.archive.until;miss.advanceMission(1/60);assert.equal(miss.archive.room,1);
  }
  assert.equal(sides.size,2);assert.deepEqual([...kinds].sort(),['cat','guard','power','repair']);
});
test('the moon patrol covers the gift on both routes, even after a Burst, then leaves the next inscription clear',()=>{
  for(const route of [-1,1]){
    const f=reachMoonTower(49,HULL_MAX);
    f.enemies=[];passTower(f,f.archive.moonTrail.side*route);
    const start=f.t,until=f.archive.until;
    assert.equal(until,start+8);assert.equal(Boolean(f.moonGift),route===1);
    assert.equal(f.archive.moonTrail.reservesSent,0);
    f.energy=200;f.burst();assert.ok(f.archive.passageLeader.dead);
    f.t=start+2.3;f.advanceMission(0);assert.equal(f.archive.moonTrail.reservesSent,0);
    f.t=start+2.41;f.advanceMission(0);assert.equal(f.archive.moonTrail.reservesSent,1);
    const r=restoreFlight(new Flight(3),flightSnapshot(f));
    for(const run of [f,r]){
      run.t=start+4.8;run.advanceMission(0);
      assert.equal(run.archive.phase,'passage');assert.equal(run.archive.moonTrail.reservesSent,1);
      const before=run.id;run.t=start+4.91;run.advanceMission(0);run.advanceMission(0);
      assert.equal(run.id,before+1);assert.equal(run.archive.moonTrail.reservesSent,2);
      const last=run.enemies.at(-1);assert.ok(last.towerGuard);
      run.hostileShot(last,run.p);run.hostileShot(run.p,run.p);
      run.t=until;run.advanceMission(0);
      assert.equal(run.archive.room,1);assert.equal(run.archive.phase,'read');
      assert.equal(run.archive.until,until+8);assert.equal(run.hostile.length,1);
      assert.ok(!run.hostile[0].towerGuard);
      const z=last.z;last.shot=0;run.step(1/60);
      assert.ok(last.z>z);assert.ok(!run.hostile.some(b=>b.towerGuard));
    }
    assert.deepEqual(flightSnapshot(r),flightSnapshot(f));
  }
});
test('the guard gift intercepts real fire and both moon weapons hit the tower patrol',()=>{
  for(const [roll,large] of [[0,false],[0,true],[.6,false],[.9,false]]){
    const f=reachMoonTower(13,4),random=f.runeRng,side=f.archive.moonTrail.side;
    f.enemies=[];f.p.inv=0;
    const rolls=[roll,large?0:.5];f.runeRng=()=>rolls.shift();
    passTower(f,side);f.runeRng=random;
    const gift=f.moonGift,attackGroups=new Set(),pulse=f.pulse.bind(f),hit=f.hit.bind(f);
    let hits=0;
    f.pulse=(...args)=>{
      const shot=pulse(...args);
      if(['catBeam','starCannon'].includes(shot.kind))attackGroups.add(shot.group);
      return shot;
    };
    f.hit=(e,amount,silent,charged,x,group)=>{
      if(e.towerGuard&&attackGroups.has(group))hits++;
      hit(e,amount,silent,charged,x,group);
    };
    let incoming=false;
    const frames=Math.floor(gift.kind==='guard'?4.9*60:7.9*60);
    for(let i=0;i<frames;i++){
      f.step(1/60);
      if(f.hostile.some(b=>b.towerGuard&&Math.hypot(b.x-f.p.x,b.z-f.p.z)<.08))incoming=true;
    }
    if(gift.kind==='guard'){assert.ok(incoming);assert.equal(f.hitsTaken,0);}
    else {assert.ok(['cat','power'].includes(gift.kind));assert.ok(hits>0,large?'large cat':gift.kind);}
  }
});
test('a rare tabby keeps one volley clock across camera changes and resume, including older small cats',()=>{
  for(const [roll,large] of [[.12499,true],[.125,false]]){
    const f=reachMoonTower(49,HULL_MAX),original=f.runeRng,draws=[0,roll];
    f.runeRng=()=>draws.shift();
    passTower(f,f.archive.moonTrail.side);f.runeRng=original;
    assert.deepEqual(draws,[]);assert.equal(f.moonGift.largeCat,large);
    if(!large)delete f.moonGift.largeCat; // v3.12.16 and .17 checkpoints
    f.t=f.moonGift.at+(large?1.86:.63);
    const greeting=moonCatPose(f);
    assert.ok(Math.cos(greeting.yaw)<0&&Math.sin(greeting.yaw)*(f.p.x-greeting.x)>0);
    const r=restoreFlight(new Flight(3),flightSnapshot(f)),end=r.moonGift.end;
    assert.deepEqual(moonCatPose(r),greeting);
    for(const view of VIEWS){r.setView(view.id);r.step(1/60);assert.ok(!r.shots.some(b=>b.kind==='catBeam'));}
    r.t=r.moonGift.at+catGreetingTime(r.moonGift);
    r.autoFire=false;r.enemies=[];r.hostile=[];r.beginCharge();r.step(1/60);
    const beams=r.shots.filter(b=>b.kind==='catBeam');
    assert.deepEqual(beams.map(b=>b.vx),large?[-.30,0,.30]:[0,0]);
    assert.ok(beams.every(b=>b.damage===(large?3.2:2.1)));
    const pose=moonCatPose(r);
    assert.equal(Math.abs(pose.yaw),0);assert.equal(pose.reach,1);
    for(const shot of beams){
      const paw=moonCatPaw(Math.sign(shot.vx)||(large?r.moonGift.side:Math.sign(shot.x-pose.x)),pose);
      const x=shot.x-(shot.z-shot.launchZ)*shot.vx/shot.vz;
      assert.ok(Math.abs(x-(pose.x+paw.x*pose.scale))<1e-8);
      assert.ok(Math.abs(shot.launchZ-(pose.z+paw.z*pose.scale))<1e-8);
      assert.ok(Math.abs(shot.launchHeight-(pose.rise+paw.y*pose.scale))<1e-8);
    }
    const shot=beams[0],target=r.spawn('scout',shot.x,shot.z+.025,{speed:0,hp:10,shot:Infinity});
    const next=r.moonGift.nextShot;
    for(const view of VIEWS){
      r.setView(view.id);r.step(1/60);assert.equal(r.moonGift.nextShot,next);assert.equal(r.moonGift.end,end);
    }
    assert.ok(target.hp<10);
    r.t=end;r.shots=[];r.step(1/60);assert.equal(r.shots.length,0);
  }
});
test('the giant tabby alternates its front paws while running alongside and firing',()=>{
  const f=reachMoonTower(49,2);passTower(f,f.archive.moonTrail.side);
  assert.ok(f.moonGift.largeCat);
  const poseAt=elapsed=>{f.t=f.moonGift.at+elapsed;return moonCatPose(f);};
  for(const phase of [1.4,catGreetingTime(f.moonGift)]){
    const poses=[phase,phase+Math.PI/14].map(poseAt);
    assert.ok(poses.every(pose=>pose.run===0));
    const [first,second]=poses.map(pose=>moonCatPaw(-1,pose).z-moonCatPaw(1,pose).z);
    assert.ok(first*second<0&&Math.abs(first-second)>.13);
    for(const pose of poses){
      const left=moonCatPaw(-1,pose),right=moonCatPaw(1,pose);
      assert.ok((left.y-right.y)*(left.z-right.z)<0);
    }
  }
  f.moonGift.largeCat=false;
  const pose=poseAt(2);
  assert.equal(moonCatPaw(-1,pose).z,moonCatPaw(1,pose).z);
});
test('both giant coats glance towards the pilot and fire beyond their forward-facing nose',()=>{
  const coats=new Set();
  for(const seed of [49,122]){
    const f=reachMoonTower(seed,2);passTower(f,f.archive.moonTrail.side);
    assert.ok(f.moonGift.largeCat);
    coats.add(f.moonGift.coat);
    // The nose is the triangle on the muzzle. Its centre and the actual paw mesh must
    // end up on the same side of the body as an outgoing beam, independent of camera.
    const colours=new Map();
    const recorder={model:()=>({face(points,colour){
      if(!colours.has(colour))colours.set(colour,[]);
      colours.get(colour).push(...points);
    }})};
    const nose=()=>colours.get('#7b4849')[2];
    const paws=()=>colours.get(f.moonGift.coat==='tabbyWhite'?'#fff9e9':'#ffe4b4');
    f.t=f.moonGift.at+1.86;
    assert.ok(Math.abs(f.moonGift.end-f.moonGift.at-catGreetingTime(f.moonGift)-(8-1.25))<1e-8);
    const poseAt=elapsed=>{f.t=f.moonGift.at+elapsed;return moonCatPose(f);};
    assert.equal(poseAt(.70).lookUp,0);
    const halfway=poseAt(1.25),held=poseAt(1.90);
    assert.ok(halfway.lookUp>0 && halfway.lookUp<held.lookUp && held.lookUp>.70);
    assert.equal(poseAt(2.40).lookUp,held.lookUp);
    assert.ok(poseAt(2.90).lookUp<held.lookUp);
    assert.equal(poseAt(catGreetingTime(f.moonGift)).lookUp,0);
    f.t=f.moonGift.at+1.86;
    const cat=f.moonCatPosition();
    drawMoonCat(recorder,f);const greeting=nose();
    assert.ok((greeting[0]-cat.x)*(f.p.x-cat.x)>0);
    f.t=f.moonGift.at+catGreetingTime(f.moonGift);
    f.autoFire=false;f.enemies=[];f.step(1/60);
    colours.clear();drawMoonCat(recorder,f);
    const firing=nose(),pose=moonCatPose(f);
    assert.ok(firing[2]>greeting[2]&&firing[2]>pose.z);
    for(const beam of f.shots.filter(b=>b.kind==='catBeam')){
      const x=beam.x-(beam.z-beam.launchZ)*beam.vx/beam.vz;
      assert.ok(beam.launchZ>firing[2]&&beam.z>beam.launchZ);
      assert.ok(paws().some(([px,py,pz])=>Math.abs(px-x)<.006&&Math.abs(pz-beam.launchZ)<.006));
    }
  }
  assert.deepEqual(coats,new Set(['ginger','tabbyWhite']));
});
test('a ground sighting is rare, survives resume and has no effect on the flight',()=>{
  for(const sector of [0,2]){
    const walks=[];
    for(let seed=0;seed<4096;seed++){
      const f=new Flight(sector,'orbit','fan',1,seed);
      if(f.catWalk)walks.push(f);
    }
    assert.ok(walks.length>225&&walks.length<480);
    assert.equal(new Set(walks.map(f=>f.catWalk.side)).size,2);
    const f=walks[0],plain=new Flight(sector,'orbit','fan',1,f.storySeed);
    plain.catWalk=null;f.autoFire=plain.autoFire=false;
    const step=flight=>{flight.p.inv=5;if(flight.ark)flight.ark.hp=flight.ark.max;flight.step(1/60);};
    while(f.t<f.catWalk.at+14){assert.equal(f.state,"flying");step(f);step(plain);}
    const restored=restoreFlight(new Flight(sector),flightSnapshot(f));
    assert.deepEqual(restored.catWalk,f.catWalk);
    f.catWalk=null;
    assert.deepEqual(flightSnapshot(f),flightSnapshot(plain));
  }
});
test('the large cat crosses above cockpit aim in portrait and landscape',()=>{
  const f=reachMoonTower(49,2);passTower(f,f.archive.moonTrail.side);
  assert.ok(f.moonGift.largeCat);
  const ctx={createLinearGradient:()=>({addColorStop(){}})};
  for(const [w,h] of [[385,575],[545,317]]){
    const project=(x,z,y)=>projectPoint('cockpit',x,z,w,h,f.p,y);
    const r=Math.min(w,h)*.027,aim={x:w/2,y:h*.47};
    for(const side of [-1,1]){
      f.moonGift.side=side;
      for(const elapsed of [.8,1.18,1.97]){
        f.t=f.moonGift.at+elapsed;
        for(let i=-47;i<=47;i++){
          f.p.x=i*.02;
          const box=drawMoonCat(new World(ctx,'cockpit',f.p,w,h,project),f);
          assert.ok(box.right>0&&box.left<w&&box.bottom>0&&box.top<h);
          assert.ok(box.right<aim.x-r||box.left>aim.x+r||box.bottom<aim.y-r||box.top>aim.y+r,JSON.stringify({w,h,side,elapsed,x:f.p.x,box}));
        }
      }
    }
  }
});
test('radar form fires alternating forward pulses without a lock, independently sweeps rear targets, then reverts',()=>{
  const f=new Flight();f.surfaceSite();const radar=f.ground.find(g=>g.kind==='radar');
  f.bombHit(radar);f.bombHit(radar);f.step(1/60);
  assert.deepEqual(f.shots.map(b=>b.kind),['wingPulse','wingPulse']);
  for(let i=0;i<15;i++)f.step(1/60);
  assert.equal(f.shots.length,4);
  assert.ok((f.shots[2].x-f.p.x)*(f.shots[3].x-f.p.x)<0);
  const left=f.spawn('scout',-.24,.12,{hp:20}),right=f.spawn('scout',.24,.12,{hp:20});
  for(let i=0;i<8;i++)f.step(1/60);
  assert.ok(left.hp<20&&right.hp<20&&f.lastSweep.rear);
  f.shots=[];f.autoFire=false;for(let i=0;i<10;i++)f.step(1/60);
  assert.equal(f.shots.length,0);
  f.fireHeld=true;f.beginCharge();f.step(.02);assert.equal(f.shots.length,0);
  f.cancelCharge();f.t=f.formEnd;f.step(.02);assert.ok(f.shots.every(b=>b.kind==='fan'));
});

test('inscriptions can be deduced from visible clues; a wrong plate resets only its vault',()=>{
  for(const seed of [18,342,9182,60719]){
    const f=new Flight(3,'orbit','fan',1,seed),a=f.archive;
    function enter(choice){
      f.t=a.until;f.advanceMission(1/60);
      const path=[[0,1,2],[2,1,0],[1,0,2]][a.room],stone=a.stones[path[a.step]];
      const pooled=a.stones.flat(),missing=marks=>[0,1,2].find(id=>!marks.includes(id));
      const solved=a.room===2?missing(stone):stone[0]??missing(pooled);
      assert.equal(solved,archiveAnswer(a));
      const lane=a.row.signs.indexOf(choice==='wrong'?(solved+1)%3:solved);
      f.p.x=choice==='gap'?-.32:GATE_LANES[lane];
      a.row.z=f.p.z+.02;f.advanceMission(1/60);
    }
    for(let room=0;room<3;room++){
      assert.equal(a.room,room);
      enter();enter();const score=f.score,order=[...a.order];
      enter('gap');assert.equal(a.step,2);
      enter('wrong');assert.equal(a.step,0);assert.equal(a.room,room);assert.deepEqual(a.order,order);
      enter();enter();assert.equal(f.score,score);enter();
      if(room<2){assert.equal(a.phase,'passage');f.t=a.until;f.advanceMission(1/60);}
    }
    assert.equal(f.state,'clear');assert.equal(f.mirrorWing,false);
  }
});

test('each plate releases a combat wave scaled to its difficulty',()=>{
  for(const [id,count] of [['easy',2],['normal',3],['hard',4]]){
    const f=new Flight(3,'flank','lance',1,912,null,id);
    f.t=f.archive.until;f.advanceMission(1/60);
    assert.equal(f.archive.phase,'cross');assert.equal(f.enemies.length,count);
  }
});

test('the title monitor opens mid-volley and both sides keep firing in each view and loadout',()=>{
  for(const view of VIEWS)for(const arm of ARMS){
    const demo=makeTitleMonitor(view.id,arm.id),f=demo.f;
    assert.equal(f.view,view.id);assert.equal(f.arm,arm.id);
    assert.equal(f.attract,true);assert.equal(f.showcase,false);
    assert.ok(f.shots.length&&f.hostile.length);
    assert.deepEqual(f.events,[]);
    const events=new Set(),initialX=f.p.x;
    let laterVolley=false;
    for(let i=0;i<12*60;i++){
      flyDemo(demo,1/60,event=>events.add(event));
      if(i>300&&f.shots.length&&f.hostile.length)laterVolley=true;
    }
    assert.notEqual(f.p.x,initialX);
    assert.ok(laterVolley);
    for(const event of ['shot','chargeFull','hit'])assert.ok(events.has(event),event);
    assert.deepEqual(f.events,[]);
  }
});

test('all loadout previews start in combat with the selected level-one shot for nine seconds',()=>{
  for(const {start} of OPERATIONS)for(const view of VIEWS)for(const arm of ARMS){
    const demo=makeTitleMonitor(view.id,arm.id,start),f=demo.f;
    assert.equal(f.sector,start);assert.equal(f.ranks[arm.id],1);
    assert.equal(f.gear.power,0);
    assert.ok(f.shots.length&&f.hostile.length);
    assert.ok(Math.abs(demo.previewUntil-demo.age-9)<1e-6);
  }
});

test('the attract flight destroys the moving crown with real shots before 30 seconds',()=>{
  const d=makeDemo(4,'orbit','fan');
  const broken=[];
  for(let n=0;n<1800&&d.f.state==='flying';n++){
    const previous=d.f.boss.nodeIndex;flyDemo(d,1/60);
    if(previous!==d.f.boss.nodeIndex)broken.push(previous);
  }
  assert.deepEqual(broken,[0,1,2]);assert.equal(d.f.state,'clear');
  assert(d.f.boss.nodes.every(n=>Number.isFinite(n.shatteredAt)));
});
test('every view can fly the archive and read the second inscription backwards',()=>{
  for(const view of VIEWS){
    const f=new Flight(3,view.id,'seek',1,4402),d={f,age:0,outro:0};
    while(!f.archive.row)flyDemo(d,1/60);
    const a=f.archive;
    f.p.x=GATE_LANES[a.row.signs.findIndex(s=>s!==archiveAnswer(a))];
    a.row.z=f.p.z+.02;f.step(1/60);
    assert.equal(a.misses,1);assert.equal(a.step,0);assert.equal(a.phase,'read');
    while(a.room===0&&f.t<100)flyDemo(d,1/60);
    assert.equal(a.room,1);assert.equal(archiveAnswer(a),a.order[2]);
    while(f.state==='flying'&&f.t<150)flyDemo(d,1/60);
    assert.equal(f.state,'clear');assert.equal(f.mirrorWing,false);
  }
});
test('a clean cipher flight can carry its hidden wing into the crown sector',()=>{
  const f=new Flight(3,'cockpit','fan',1,62),d={f,age:0,outro:0};
  while(f.state==='flying'&&f.t<165){
    if(f.archive.room===2&&f.archive.step===2&&!f.charging)f.beginCharge();
    flyDemo(d,1/60);
  }
  assert.equal(f.mirrorWing,true);
  assert.equal(new Flight(4,'orbit','fan',1,42,f.nextSortie()).transformed,true);
});
test('new scores have independently scored routes and both boss fights are beatable with stock guns',()=>{
  assert.equal(MUSIC.length,8);
  for(const s of [3,4])assert(MUSIC[s].route.length>=16&&MUSIC[s].climax.length>=6);
  for(const difficulty of ['easy','normal','hard'])for(const {id:arm} of ARMS){
    const f=new Flight(4,'cockpit',arm,1,654,null,difficulty),d={f,age:0,outro:0};
    while(f.state==='flying'&&f.t<130)flyDemo(d,1/60);
    assert.equal(f.state,'clear',difficulty+' '+arm);
  }
});

test('the giant tabby enters from behind and keeps running beyond every camera after its last volley',()=>{
  const f=reachMoonTower(49,2);passTower(f,f.archive.moonTrail.side);
  const gift=f.moonGift,c={createLinearGradient:()=>({addColorStop(){}})};
  const poseAt=age=>{f.t=gift.at+age;return moonCatPose(f);};
  const size=poseAt(2).scale,end=gift.end-gift.at;
  gift.largeCat=false;assert.ok(size>=5*poseAt(2).scale);gift.largeCat=true;
  for(const side of [-1,1]){
    gift.side=side;
    for(const view of VIEWS)for(const [w,h] of [[385,575],[545,317]]){
      const visible=age=>{
        poseAt(age);
        const project=(x,z,y)=>projectPoint(view.id,x,z,w,h,f.p,y);
        const box=drawMoonCat(new World(c,view.id,f.p,w,h,project),f);
        return Number.isFinite(box.left);
      };
      assert.ok(poseAt(0).z<f.p.z && poseAt(.9).z>f.p.z);
      assert.equal(visible(0),false,view.id);
      assert.ok(visible(2)&&visible(end),view.id);
      assert.ok(poseAt(end+.4).z>poseAt(end).z);
      assert.equal(visible(end+CAT_EXIT-.01),false,view.id);
    }
  }
});

test('moon guidance follows the revealed path and converts left or right to side-view height',()=>{
  const pilot={x:0,z:.2};
  const trail={route:'side',towerX:0,towerZ:.7,side:-1,readAt:null};
  assert.equal(moonGuide(trail,pilot,'flank'),null);
  trail.readAt=1;
  assert.equal(moonGuide(trail,pilot,'flank').label,'上へ');
  assert.equal(moonGuide(trail,pilot,'cockpit').label,'左へ');
  assert.equal(moonGuide({...trail,side:1},pilot,'flank').label,'下へ');
  trail.route='arc';trail.arcGates=1;
  const next=moonGuide(trail,pilot,'flank');
  assert.equal(next.label,'2/3　上へ');
  assert.ok(next.left<-.29&&next.right>-.29);
  assert.equal(moonGuide(trail,{x:-.29,z:.2},'flank').label,'2/3　高さが合った');
  assert.equal(moonGuide(trail,{x:-.29,z:.75},'flank').label,'目印を通り過ぎた');
  assert.equal(moonGuide({...trail,passed:true},pilot,'cockpit'),null);
});

test('the attract reel shows combat, a completed moon arc and use of the full flight simulation',()=>{
  for(const clip of DEMO_REEL){
    const demo=makeDemo(clip.sector,clip.view,clip.arm,clip),events=new Set();
    for(let frame=0;frame<clip.seconds*60;frame++)flyDemo(demo,1/60,event=>events.add(event));
    assert.ok(events.has('shot'));
    assert.equal(demo.f.showcase,true);
    if(clip.moon){
      assert.equal(demo.f.archive.arcSolved,true);
      assert.equal(demo.f.moonGift.kind,'cat');
    }
    if(demo.f.boss)assert.ok(demo.f.boss.nodeIndex>=2);
    if(demo.f.deck)assert.ok(demo.f.deck.wave>=2);
  }
});

function callCat(large){
  const f=reachMoonTower(49,HULL_MAX),original=f.runeRng,draws=[0,large?.01:.8];
  f.runeRng=()=>draws.shift();passTower(f,f.archive.moonTrail.side);f.runeRng=original;
  f.autoFire=false;f.enemies=[];f.hostile=[];f.shots=[];
  assert.equal(f.moonGift.largeCat,large);return f;
}
function release(f,amount=.9){f.beginCharge();f.charge=amount;f.releaseCharge();}
test('a timed release adds exactly one piercing paw ring in every view, including after a resume',()=>{
  for(const large of [false,true])for(const view of VIEWS){
    const original=callCat(large),t=pawCueTime(original.moonGift);
    const f=restoreFlight(new Flight(3),flightSnapshot(original));
    f.setView(view.id);f.t=t-.7;assert.equal(f.pawCue,'prepare');
    f.t=t-.19;assert.equal(f.pawCue,'ready');
    release(f,.18);assert.equal(f.shots.length,0);assert.equal(f.pawCue,'ready');
    f.t=t;release(f);
    assert.deepEqual(f.shots.map(s=>s.kind),['charge','pawRing']);
    const [charge,ring]=f.shots;
    assert.equal(charge.damage,9);assert.equal(ring.group,charge.group);
    assert.equal(f.pawCue,'');assert.equal(f.events.filter(e=>e==='pawLink').length,1);
    const resumed=restoreFlight(new Flight(3),flightSnapshot(f));
    resumed.t+=.4;release(resumed);
    assert.equal(resumed.shots.filter(s=>s.kind==='pawRing').length,1);
    assert.equal(resumed.shots.filter(s=>s.kind==='charge').length,2);
    resumed.step(1/60);
    assert.equal(resumed.shots.filter(s=>s.kind==='catBeam').length,large?3:2);
  }
});
test('early or late charges still fire, and neither miss interrupts cat support',()=>{
  for(const large of [false,true])for(const offset of [-.21,.66]){
    const f=callCat(large),t=pawCueTime(f.moonGift);
    f.t=t+offset;release(f,1.7);
    assert.deepEqual(f.shots.map(s=>s.kind),['charge']);assert.equal(f.shots[0].damage,18);
    assert.equal(f.moonGift.pawFiredAt,undefined);
    f.t=Math.max(t,f.t);f.step(1/60);
    assert.equal(f.shots.filter(s=>s.kind==='catBeam').length,large?3:2);
  }
});
test('a giant cat near the forward limit still forms a ring that hits two targets once each',()=>{
  const f=callCat(true);f.p.z=.7;f.t=pawCueTime(f.moonGift);release(f);
  const ring=f.shots.find(b=>b.kind==='pawRing');
  assert(ring.z<=.85);
  f.shots=[ring];f.moonGift.nextShot=f.t+1;
  const targets=[-.155,.155].map(dx=>f.spawn('wing',ring.x+dx,ring.z+.09,{hp:50,max:50,shot:Infinity,speed:0}));
  for(let i=0;i<4;i++)f.step(1/60);
  assert.equal(ring.seen.size,2);
  for(const e of targets)assert.equal(e.hp,50-ring.damage);
});
