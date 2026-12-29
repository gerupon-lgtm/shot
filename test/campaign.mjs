import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight,BRIEFING_TIME,SECTORS,VIEWS} from '../src/flight.js';
import {wingmanPose,AID_EXIT_SECONDS,newRun,nextLeg,phaseOf,operationOf,operationBurstWindow,updateSupport,TIDE,RAIL,DECK} from '../src/campaign.js';
import {railGroundDistance,sceneryTime} from '../src/landscape.js';
import {flightSnapshot,restoreFlight} from '../src/logbook.js';
function frames(f,n){for(let i=0;i<n;i++)f.step(1/60);}
test('both archive routes visit eight distinct phases, and start a fresh chart on lap two',()=>{
  for(const solved of [true,false]){
    let run=newRun(0),s=0;
    const expected=[0,1,2,3,...(solved?[TIDE,RAIL]:[RAIL,TIDE]),DECK,4];
    for(const [k,sector] of expected.entries()){
      assert.equal(s,sector);
      const f=new Flight(s,'orbit','fan',1,10,{run});
      if(s===3)assert(f.aid);
      if(s===4)assert.equal(f.run.mira,true);
      assert.equal(phaseOf(f).split('-')[0],String(operationOf(s)+1));
      f.finish(s!==3||solved,'result',true);if(s===4){f.escaped=true;f.state='withdrawn';}
      const leg=nextLeg(f);s=leg.next;run=leg.run;
      if(k===7){assert.equal(s,0);assert(leg.summary);assert.equal(run.chart,false);assert.equal(run.mira,false);assert.equal(run.pursuit,true);}
    }
  }
});
test('only a successful mission repairs hull, and failure cannot strand a surviving escort',()=>{
  const f=new Flight(2);f.p.hp=2;f.strikeArk(100);assert.equal(f.state,'flying');assert(!f.ark);
  f.t=112;f.advanceMission(1/60);assert.equal(f.state,'withdrawn');assert.equal(f.nextSortie().hp,2);
  const g=new Flight(1);g.p.hp=2;g.t=144;g.advanceMission(1/60);assert.equal(g.nextSortie().hp,2);
  const h=new Flight(1);h.p.hp=2;h.finish(true,'ok');assert.equal(h.nextSortie().hp,3);
  const next=new Flight(2,'orbit','fan',1,1,h.nextSortie());
  assert.deepEqual(next.hullRepair,{at:0,amount:1});
  next.t=5;next.p.hp=4;
  assert.equal(next.repairHull(2),1);
  assert.equal(next.repairHull(2),0);
  assert.deepEqual(next.hullRepair,{at:5,amount:1});
});
test('a checkpoint restores shared enemy objects, volley sets and random streams',()=>{
  const f=new Flight(0);f.t=86;frames(f,4);f.shots=[];f.shoot();
  const h=restoreFlight(new Flight(0),JSON.parse(JSON.stringify(flightSnapshot(f))));
  assert.equal(h.boss,h.armor);assert.equal(h.boss.nodes[0].parent,h.boss);
  assert(h.shots[0].seen instanceof Set);assert.equal(h.shots[0].volley,h.shots[1].volley);
  assert.equal(h.rng(),f.rng());frames(f,15);frames(h,15);
  assert.deepEqual(h.p,f.p);assert.equal(h.shots.length,f.shots.length);
});
test('commander and train each have a real kill and escape outcome',()=>{
  for(const kill of [true,false]){
    const d=new Flight(DECK);d.deck.wave=6;d.t=10;d.advanceMission(0);assert(d.deck.commander);
    if(kill){for(let i=0;i<3;i++)d.hit(d.deck.commander,500);}else d.t=d.deck.departAt;
    d.advanceMission(0);assert.equal(d.state,kill?'clear':'withdrawn');
    const f=new Flight(RAIL);f.t=3;f.advanceMission(0);
    if(kill){
      for(let i=0;i<3;i++)f.hit(f.rail.gun,18,false,true);
      assert(f.rail.gun.dead);
      for(let i=0;i<4;i++)f.hit(f.rail.engine,18,false,true);
      f.advanceMission(0);assert.equal(f.rail.phase,'sprint');
      const hp=f.rail.engine.hp;
      f.hit(f.rail.engine,18,false,true);assert.equal(f.rail.engine.hp,hp);
      f.t=f.rail.volleyAt;f.advanceMission(0);
      f.t=f.rail.volley.fireAt;f.advanceMission(0);
      f.t=f.rail.volley.fireAt;f.advanceMission(0);
      assert(f.rail.recoilUntil>f.t);
      f.hit(f.rail.engine,18,false,true,f.rail.engine.x+.103);
      assert.equal(f.rail.engine.hp,hp);
      for(let i=0;i<4;i++)f.hit(f.rail.engine,18,false,true,f.rail.engine.x-.103);
      assert.equal(f.rail.ventSide,1);assert.equal(f.rail.engine.hp,f.rail.engine.max*.25);
      f.energy=100;f.burst();
      for(let i=0;i<4;i++)f.hit(f.rail.engine,18,false,true);
    }else f.t=104;
    f.advanceMission(0);assert.equal(f.state,kill?'clear':'withdrawn');
  }
});
test('the final deck commander has a larger hit area and retains its health fraction across updates',()=>{
  const f=new Flight(DECK);f.t=10;f.deck.wave=6;f.advanceMission(0);
  const commander=f.deck.commander;
  assert.equal(commander.max,66);
  assert.equal(commander.hp,66);
  f.autoFire=false;
  f.pulse(commander.x+.18,commander.z-.10,0,'wingPulse',3);
  f.pulse(commander.x+.12,commander.z-.10,0,'wingPulse',3);
  frames(f,1);
  assert.equal(commander.hp,66-3*.66);

  commander.max=44;commander.hp=22;
  const restore=flight=>restoreFlight(new Flight(DECK),JSON.parse(JSON.stringify(flightSnapshot(flight))));
  const updated=restore(f);
  assert.equal(updated.deck.commander,updated.enemies.find(e=>e.kind==='commander'));
  assert.equal(updated.deck.commander.max,66);
  assert.equal(updated.deck.commander.hp,33);
  assert.equal(restore(updated).deck.commander.hp,33);
});
test('a pilot with initial equipment can stop the strengthened commander on all difficulties even with max escorts',()=>{
  for(const [difficulty,durability] of [['easy',54],['normal',66],['hard',75]]){
    const f=new Flight(DECK,'orbit','seek',1,29,null,difficulty);
    f.t=10;f.deck.wave=6;f.deck.escaped=6;f.advanceMission(0);
    const commander=f.deck.commander;
    assert.equal(commander.max,durability);
    assert.equal(f.deck.escorts.length,6);
    f.beginCharge();
    while(f.state==='flying'&&f.t<f.deck.departAt){
      const target=f.deck.escorts.find(e=>!e.dead)||commander;
      const steer=Math.max(-1,Math.min(1,(target.x-f.p.x)*8));
      f.step(1/60,steer);
      if(f.charge>=1.65){f.releaseCharge();f.beginCharge();}
    }
    assert.equal(f.state,'clear');
    assert(f.t<f.deck.departAt);
  }
});
test('deck batteries fire on the marked position, and knocking out a mount cancels its pending rounds',()=>{
  const f=new Flight(DECK);f.autoFire=false;frames(f,180);
  const d=f.deck,volley=d.volley;assert(volley);
  const [left,right]=d.batteries;
  f.p.x=.8;assert.equal(volley.target.x,0);
  while(!left.dead)f.hit(left,12,false,true);
  const copy=restoreFlight(new Flight(DECK),JSON.parse(JSON.stringify(flightSnapshot(f))));
  assert.equal(copy.deck.volley.mounts[1].body,copy.deck.batteries[1]);
  f.t=volley.fireAt;f.advanceMission(0);
  assert.equal(f.hostile.length,0);
  f.t=volley.fireAt;f.advanceMission(0);
  assert.equal(f.hostile.length,5);assert(f.hostile.every(b=>b.x===right.x&&b.vx<0));
  assert(operationBurstWindow(f));
  f.energy=100;assert(f.burst());assert.equal(d.volley,null);assert.equal(f.hostile.length,0);
  assert.equal(operationBurstWindow(f),false);
  f.t+=2.8;f.advanceMission(0);assert.equal(d.volley,null);
});

test('the rail side guns fire in staggered rounds and Burst opens the counterattack window',()=>{
  const f=new Flight(RAIL);f.t=3;f.advanceMission(0);
  f.rail.engine.hp=f.rail.engine.max*.5;f.advanceMission(0);
  assert.equal(f.rail.phase,'sprint');
  f.t=f.rail.volleyAt;f.advanceMission(0);
  f.t=f.rail.volley.fireAt;f.advanceMission(0);
  assert.equal(f.hostile.length,5);
  assert(f.hostile.every(b=>b.x<f.rail.engine.x));
  f.t=f.rail.volley.fireAt;f.advanceMission(0);
  assert.equal(f.hostile.length,10);
  assert(f.hostile.slice(5).every(b=>b.x>f.rail.engine.x));
  f.energy=170;assert(f.burst());assert.equal(f.energy,70);assert.equal(f.hostile.length,0);
  assert(f.rail.recoilUntil>=f.t+3);
});

test('thicker equipment adds projectiles to both operations without cutting the warning or Burst pause',()=>{
  const loadouts=[null,{ranks:{fan:3},gear:{missile:1,power:1,option:1}},
    {ranks:{fan:4},gear:{speed:2,missile:2,power:2,option:2},shield:2}];
  for(const [difficulty,counts] of [['easy',[3,5,5]],['normal',[5,7,7]],['hard',[5,7,9]]])
  for(const sector of [DECK,RAIL]){
    let previousDelay=Infinity;
    for(const [tier,carry] of loadouts.entries()){
      const f=new Flight(sector,'orbit','fan',1,29,carry,difficulty);
      f.t=2;f.advanceMission(0);
      const station=f.deck||f.rail;
      if(f.rail){f.rail.engine.hp=f.rail.engine.max*.5;f.advanceMission(0);}
      f.t=station.volleyAt;f.advanceMission(0);
      const volley=station.volley;
      assert(Math.abs(volley.fireAt-f.t-1.45*f.difficulty.lockTime)<1e-8);
      f.t=volley.fireAt;f.advanceMission(0);
      assert.equal(f.hostile.length,counts[tier]);
      f.t=volley.fireAt;f.advanceMission(0);
      assert.equal(f.hostile.length,2*counts[tier]);
      const delay=station.volleyAt-f.t;
      assert(delay<=previousDelay);
      previousDelay=delay;
      f.energy=200;assert(f.burst());assert.equal(f.energy,100);
      assert.equal(f.hostile.length,0);
      f.t+=2.95;f.advanceMission(0);assert.equal(station.volley,null);
    }
  }
});

test('a fully equipped Normal pilot can dodge the deck salvo and release a full charge before the next lock',()=>{
  const loadout={ranks:{fan:4},gear:{speed:2,missile:2,power:2,option:2},shield:2};
  const f=new Flight(DECK,'orbit','fan',1,29,loadout);
  f.autoFire=false;f.t=2;f.advanceMission(0);
  f.t=f.deck.volleyAt;f.advanceMission(0);
  f.t=f.deck.volley.fireAt;f.advanceMission(0);
  f.t=f.deck.volley.fireAt;f.advanceMission(0);
  f.p.inv=0;
  f.beginCharge();
  for(let tick=0;tick<102;tick++)f.step(1/60,tick<28?-1:0);
  assert.equal(f.hitsTaken,0);
  assert.equal(f.deck.volley,null);
  f.releaseCharge();
  assert(f.shots.some(shot=>shot.kind==='charge'&&shot.grade===3));
});

test('Mira drops once after aid when damaged; final rescue is independent and waits for quiet',()=>{
  const escorted={...newRun(0),mira:true};
  const archive=new Flight(3,'orbit','fan',1,708,{run:escorted,hp:3});
  archive.t=3;updateSupport(archive,1/60);
  archive.t=archive.aid.end;updateSupport(archive,1/60);updateSupport(archive,1/60);
  assert.equal(archive.items.filter(i=>i.type==='repair').length,1);
  const finale=new Flight(4,'orbit','fan',1,1792,{run:escorted,hp:2});
  updateSupport(finale,1/60);assert.equal(finale.miraRescueChecked,undefined);
  finale.p.hp=1;finale.boss={mode:'fire'};updateSupport(finale,1/60);
  assert.equal(finale.miraRescueChecked,true);assert.equal(finale.miraFlyby.at,undefined);
  finale.boss.mode='vent';updateSupport(finale,1/60);finale.t+=.6;updateSupport(finale,1/60);
  const restored=restoreFlight(new Flight(4),JSON.parse(JSON.stringify(flightSnapshot(finale))));
  restored.t+=1;updateSupport(restored,1/60);
  const kits=restored.items.filter(i=>i.type==='repair');assert.equal(kits.length,1);
  restored.boss=null;restored.advanceMission=()=>{};
  Object.assign(kits[0],{x:restored.p.x,z:restored.p.z});
  restored.step(1/60);
  assert.equal(restored.p.hp,2);assert.equal(restored.hullRepair.amount,1);
  assert(!restored.items.some(i=>i.type==='repair'));
  for(const run of [newRun(0),escorted]){
    const f=new Flight(4,'orbit','fan',1,1792,{run,hp:1});
    f.miraRepairRoll=.9;updateSupport(f,1/60);f.miraRepairRoll=0;
    if(run.mira)updateSupport(f,1/60);
    assert.equal(f.miraFlyby,undefined);
  }
});

test('two Burst charges carry over, spend separately, and preserve partial charge',()=>{
  const f=new Flight(0);f.chargeBurst(140);assert.equal(f.burstStock,1);
  assert.equal(f.burstPercent,40);assert(f.burst());assert.equal(f.energy,40);
  assert(!f.burst());f.chargeBurst(200);assert.equal(f.burstStock,2);assert.equal(f.energy,200);
  const n=new Flight(1,'orbit','fan',1,10,f.nextSortie());
  assert(n.burst());assert.equal(n.burstStock,1);
  assert(!n.burst());n.cool=0;assert(n.burst());assert.equal(n.burstStock,0);
});
test('the station allows the gun to be disabled before coupling and the tunnel clock follows the engine',()=>{
  const f=new Flight(RAIL,'orbit','fan',1,13,{run:{...newRun(0),chart:true}});
  f.t=3;f.advanceMission(0);
  const r=f.rail,hp=r.engine.hp;
  f.hit(r.engine,100,false,true);assert.equal(r.engine.hp,hp);
  while(!r.gun.dead)f.hit(r.gun,15,false,true);
  f.advanceMission(0);assert(r.prevented);assert.equal(r.phase,'chase');
  for(let i=0;i<6;i++)f.hit(r.engine,20,false,true);
  f.advanceMission(0);assert.equal(r.phase,'sprint');assert(r.exitAt<104);
  f.t=r.exitAt;f.advanceMission(0);assert.equal(f.state,'withdrawn');
});
test('archive escape, timed docking and observer removal affect only their intended encounters',()=>{
  const f=new Flight(3,'orbit','fan',1,10,{run:{...newRun(0),mira:true,visited:[2],pursuit:true}});
  frames(f,190);assert(f.aid.arrived&&f.pursuit.observer);
  f.p.x=f.aid.x;frames(f,27);assert(f.aid.joined);
  f.hit(f.pursuit.observer,20);frames(f,1);assert(f.pursuit.over);
  f.t=18;f.advanceMission(0);f.archive.misses=2;f.p.x=.93;f.archive.row.z=f.p.z;f.advanceMission(0);
  assert.equal(f.state,'withdrawn');
});


test('each stage briefing leaves time to read and fly before hostiles or mission timers start',()=>{
  for(let sector=0;sector<SECTORS.length;sector++){
    const f=new Flight(sector,'orbit','fan',1,10);
    f.briefingRemaining=BRIEFING_TIME;
    f.step(1/60,1,0);
    assert.ok(f.p.x>0&&f.shots.length>0);
    assert.equal(sceneryTime(f),1/60);
    if(f.rail)assert.ok(railGroundDistance(f)>0);
    const resumed=restoreFlight(new Flight(sector),flightSnapshot(f));
    frames(resumed,Math.round(BRIEFING_TIME*60)-1);
    assert.equal(resumed.briefingRemaining,0);
    assert.equal(resumed.t,0);
    assert.equal(resumed.frame,0);
    assert.equal(resumed.enemies.length+resumed.hostile.length+resumed.ground.length,0);
    const before=sceneryTime(resumed);
    resumed.step(1/60);
    assert.equal(resumed.t,1/60);
    assert.ok(Math.abs(sceneryTime(resumed)-before-1/60)<1e-9);
  }
});


test('the opening current acts on the ship before the tide mission starts',()=>{
  for(const {id} of VIEWS){
    const f=new Flight(TIDE,id,'fan',1,42);
    f.briefingRemaining=BRIEFING_TIME;
    f.autoFire=false;
    f.step(1/60);
    assert.ok(f.p.x>0&&f.tide.push>0);
    const resumed=restoreFlight(new Flight(TIDE,id),flightSnapshot(f));
    const x=resumed.p.x;
    resumed.step(1/60,-1,0);
    assert.ok(resumed.p.x<x);
    assert.equal(resumed.t,0);
    assert.equal(resumed.tide.distance,0);
    assert.equal(resumed.tide.guns,undefined);
  }
});

test('the Mira indicator and hull repair use the same range and stop at full health',()=>{
  for(const {id} of VIEWS){
    const f=new Flight(2,id);
    const a=f.ark;
    f.t=2;f.advanceMission(0);
    f.p.x=a.x;f.p.z=a.z;
    assert.equal(f.repairingMira,false);
    a.hp=a.max-1;
    assert.equal(f.repairingMira,true);
    f.advanceMission(.5);
    const healed=a.hp;
    assert(healed>a.max-1);
    for(const [dx,dz] of [[-.241,0],[.241,0],[0,-.141],[0,.141]]){
      f.p.x=a.x+dx;f.p.z=a.z+dz;
      assert.equal(f.repairingMira,false);
      f.advanceMission(.5);assert.equal(a.hp,healed);
    }
    f.p.x=a.x;f.p.z=a.z;
    f.advanceMission(5);
    assert.equal(a.hp,a.max);
    assert.equal(f.repairingMira,false);
    f.strikeArk(100);
    assert.equal(f.repairingMira,false);
  }
});

test('Nami waits for an open channel, greets a real repair once and remembers it at the next launch',()=>{
  for(const stay of [true,false]){
    const f=new Flight(2,'orbit','fan',1,8);
    f.t=8;f.ark.hp=6;f.ark.hailed=true;f.advanceMission(0);
    f.p.x=f.ark.x;f.p.z=f.ark.z;
    f.transmit('作戦管制','警告',.5);
    f.advanceMission(.2);updateSupport(f,.2);
    assert.equal(f.radio.sender,'作戦管制');assert(f.ark.hp>6);
    if(!stay)f.p.x=-.8;
    f.t+=.51;updateSupport(f,.01);
    assert.equal(f.radio.sender,'ミラ整備士・ナミ');
    assert.match(f.radio.message,stay?/その距離/:/助かった/);
    const resumed=restoreFlight(new Flight(2),flightSnapshot(f));
    resumed.radio=null;resumed.t+=4;resumed.p.x=resumed.ark.x;
    resumed.advanceMission(.1);updateSupport(resumed,.1);
    assert.equal(resumed.radio,null);
    resumed.finish(true,'ok');
    const {run,next}=nextLeg(resumed);
    const a=new Flight(next,'flank','fan',1,8,{run});
    frames(a,126);assert(a.aid.arrived);
    assert.equal(a.radio.sender,'ミラ整備士・ナミ');
    assert.match(a.radio.message,/修理のお返し/);
    a.p.x=a.aid.x;a.p.z=a.aid.z;frames(a,30);
    assert(a.aid.joined);assert.match(a.radio.sender,/操縦士/);
  }
});
test('an undamaged Mira thanks the escort instead, a lost Mira sends no aid',()=>{
  for(const won of [true,false]){
    const f=new Flight(2);
    if(!won){f.ark.repaired=true;f.strikeArk(100);}
    f.finish(won,'ok',true);
    const {run,next}=nextLeg(f);
    assert(!run.miraRepaired);
    const a=new Flight(next,'orbit','fan',1,9,{run});frames(a,140);
    if(won){assert(a.aid.arrived);assert.match(a.radio.message,/護衛、ありがとう/);assert.doesNotMatch(a.radio.message,/修理/);}
    else {assert(!a.aid);assert(!a.radio?.sender.includes('ナミ'));}
  }
});

test('Mira wingman flies in continuously before the 12 second support window, including a resume',()=>{
  for(const {id} of VIEWS){
    const make=()=>new Flight(3,id,'fan',1,10,{run:{...newRun(0),mira:true,visited:[2]}});
    let f=make();
    frames(f,1);
    assert(f.aid.inbound&&f.aid.z<-.35);
    for(let i=1;i<126;i++){
      const {x,z}=f.aid;
      if(i===55)f=restoreFlight(make(),flightSnapshot(f));
      frames(f,1);
      assert(Math.hypot(f.aid.x-x,f.aid.z-z)<.02);
      if(f.t<2){
        assert(!f.aid.arrived&&!f.aid.joined);
        assert(!f.shots.some(b=>b.kind==='support'));
      }
    }
    assert(f.aid.arrived&&!f.aid.inbound);
    assert.equal(f.aid.end-f.aid.at,12);
    assert(f.shots.some(b=>b.kind==='support'));
  }
});

test('Mira separates from either formation and accelerates independently after firing stops',()=>{
  for(const joined of [false,true]){
    const make=()=>new Flight(3,'orbit','fan',1,10,{run:{...newRun(0),mira:true,visited:[2]}});
    const f=make();f.t=3;updateSupport(f,1/60);
    f.aid.joined=joined;
    const before=wingmanPose(f);
    f.shots=[];f.t=f.aid.end;updateSupport(f,1/60);
    assert.deepEqual(wingmanPose(f),before);
    assert(f.aid.departed&&!f.aid.joined);
    f.p.x=-.9;f.p.z=.7;
    f.t+=.3;updateSupport(f,1/60);
    const mid=wingmanPose(f);
    assert(mid.z>before.z&&mid.x>=before.x);
    const resumed=restoreFlight(make(),flightSnapshot(f));
    assert.deepEqual(wingmanPose(resumed),mid);
    f.t+=.3;updateSupport(f,1/60);
    assert(wingmanPose(f).z-mid.z>mid.z-before.z);
    assert.equal(f.shots.length,0);
    f.t=f.aid.end+AID_EXIT_SECONDS+.01;
    assert.equal(wingmanPose(f),null);
    delete f.aid.exit;assert.equal(wingmanPose(f),null);
  }
});
