import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight, EFFECT_TIME, RADAR_REINFORCEMENT_DELAY} from '../src/flight.js';
import {flightSnapshot, restoreFlight} from '../src/logbook.js';
import {TrainingFlight} from '../src/training.js';

const ticks = (flight, count) => {
  for(let i=0;i<count;i++)flight.step(1/60);
};
const target = (flight,x,z,kind='scout') => flight.spawn(kind,x,z,{speed:0,shot:Infinity});
const practiceFreeFlight = () => {
  const flight=new Flight(0);
  flight.autoFire=false;
  return flight;
};

test('a charge shot shares its knockout bonus across frames and saved flights',()=>{
  const flight=practiceFreeFlight();
  for(const z of [.43,.59,.75])target(flight,0,z);
  flight.beginCharge();
  flight.charge=1;
  flight.releaseCharge();
  ticks(flight,8);
  assert.equal(flight.kills,1);
  const restored=restoreFlight(new Flight(0),JSON.parse(JSON.stringify(flightSnapshot(flight))));
  restored.items=[];
  ticks(restored,25);
  assert.equal(restored.kills,3);
  assert.equal(restored.multiKill.points,400);
  assert.equal(restored.score,745);
  assert.equal(restored.events.filter(event=>event==='multiKill').length,1);
});

test('Burst, a single wide volley, and single attacks all use the same bonus rule',()=>{
  const burst=practiceFreeFlight();
  target(burst,-.3,.45);
  target(burst,.3,.45);
  burst.energy=100;
  assert.ok(burst.burst());
  assert.equal(burst.multiKill.points,200);

  const wide=practiceFreeFlight();
  for(const x of [-.14,0,.14])target(wide,x,.62);
  wide.shoot();
  ticks(wide,24);
  assert.equal(wide.multiKill.points,400);

  const singles=practiceFreeFlight();
  singles.hit(target(singles,-.3,.55),1);
  singles.hit(target(singles,.3,.55),1);
  assert.equal(singles.streak,2);
  assert.equal(singles.multiKill,undefined);
});

test('chained explosions credit only targets actually destroyed',()=>{
  const flight=practiceFreeFlight();
  const leader=target(flight,0,.5,'wing');
  const wing=target(flight,-.3,.5);
  const other=target(flight,.3,.5);
  leader.leader=true;
  wing.command=other.command=leader;
  flight.hit(leader,3);
  flight.hit(other,1);
  ticks(flight,22);
  assert.equal(flight.kills,3);
  assert.equal(flight.multiKill.points,200);

  const ground=practiceFreeFlight();
  ground.surfaceSite();
  const fuel=ground.ground.find(site=>site.kind==='fuel');
  ground.bombHit(fuel);
  assert.equal(ground.multiKill.count,3);
  assert.equal(ground.multiKill.points,400);
});

test('radar begins transmission after five seconds and can still be stopped beforehand',()=>{
  const flight=practiceFreeFlight();
  flight.surfaceSite();
  const radar=flight.ground.find(site=>site.kind==='radar');
  assert.equal(radar.sendAt,5);
  flight.t=radar.sendAt-.01;
  flight.updateGround(0);
  assert.equal(radar.sent,false);
  flight.t=radar.sendAt;
  flight.updateGround(0);
  assert.equal(radar.sent,true);
  assert.ok(flight.radarAlert);

  const training=new TrainingFlight(6,'orbit');
  const practiceRadar=training.ground[0];
  assert.equal(practiceRadar.sendAt,EFFECT_TIME.scan);
  training.bombHit(practiceRadar);
  training.bombHit(practiceRadar);
  assert.ok(training.transformed);
});


test('radar calls one formation unless destroyed before it appears',()=>{
  for(const [difficulty,count] of [['easy',2],['normal',3],['hard',4]]){
    const f=new Flight(0,'orbit','fan',1,71,null,difficulty);
    f.autoFire=false;f.surfaceSite();
    const radar=f.ground.find(g=>g.kind==='radar');
    f.t=radar.sendAt;f.updateGround(0);
    assert.equal(radar.reinforceAt,f.t+RADAR_REINFORCEMENT_DELAY);

    const blocked=restoreFlight(new Flight(0,'orbit','fan',1,71,null,difficulty),flightSnapshot(f));
    const other=blocked.alertSource;
    blocked.bombHit(other);blocked.bombHit(other);
    blocked.t=radar.reinforceAt+1;blocked.updateGround(0);
    assert.equal(blocked.enemies.length,0);
    assert.equal(blocked.radarAlert,false);

    f.t=radar.reinforceAt-.01;f.updateGround(0);
    assert.equal(f.enemies.length,0);
    f.t=radar.reinforceAt;f.updateGround(0);
    assert.equal(f.enemies.length,count);
    assert.ok(f.enemies.some(e=>e.x<0)&&f.enemies.some(e=>e.x>0));
    f.updateGround(0);assert.equal(f.enemies.length,count);
    f.bombHit(radar);f.bombHit(radar);assert.equal(f.radarAlert,false);
    assert.equal(f.enemies.filter(e=>!e.dead).length,count);
  }
});
