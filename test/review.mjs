import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight} from '../src/flight.js';
import {TrainingFlight} from '../src/training.js';

test('the sprint lasts 90 seconds, has no flagship and is scored once',()=>{
  const s=new Flight(0,'orbit','fan',1,32412);
  s.challenge='sprint';s.p.inv=100;
  for(let i=0;i<5399;i++)s.step(1/60,0,0);
  assert.equal(s.state,'flying');assert.equal(s.boss,null);
  for(let i=0;i<3;i++)s.step(1/60,0,0);
  assert.equal(s.state,'clear');assert.equal(s.controllable,false);
});
test('boss rush skips both approaches and deploys the intended boss',()=>{
  for(const sector of [0,4]){
    const s=new Flight(sector,'orbit','fan',1,3);
    s.challenge='rush';s.step(1/60,0,0);
    assert.equal(!!s.boss.ringed,sector===4);
    assert.equal(s.boss.nodes.length,3);
  }
});
test('only the EX drill gates damage by camera and offers a single local purge',()=>{
  const s=new TrainingFlight(7,'orbit');
  assert.ok(!s.canPurge);s.special=true;s.gear.missile=1;s.energy=0;
  s.hostile=[{x:s.p.x,z:s.p.z},{x:1,z:1}];
  assert.ok(s.burst());assert.equal(s.hostile.length,1);assert.ok(!s.burst());
  const n=s.boss.nodes[0],hp=n.hp;s.boss.nextNodeAt=0;
  s.hit(n,1);assert.equal(n.hp,hp);
  assert.match(s.instruction(true),/Side/);
  s.setView('flank');s.hit(n,1);assert.ok(n.hp<hp);
});
test('shields leave the last damage source untouched',()=>{
  const s=new Flight(0,'orbit','fan',1,55);
  s.p.inv=0;s.hurt(1,'beam');s.p.inv=0;s.p.shield=1;s.hurt(1,'bullet');
  assert.equal(s.lastDamage,'beam');assert.equal(s.damage,1);assert.equal(s.hitsTaken,2);
});

test('Mira loss opens a short exit and never extends the mission',()=>{
  for(const [at,end] of [[20,35],[110,112]]){
    const s=new Flight(2);s.t=at;s.ark.guard=0;s.strikeArk(99);
    assert.equal(s.escapeEnd,end);assert.match(s.radio.message,/緊急離脱/);
    s.t=end;s.advanceMission(1/60);assert.equal(s.state,'withdrawn');
  }
  const s=new Flight(2);s.t=20;s.strikeArk(99);s.t=30;
  Object.assign(s.p,s.exitGate);s.advanceMission(1/60);assert.equal(s.state,'withdrawn');
});
test('intro rescue consumes an available Burst just once',()=>{
  const s=new Flight(0);s.p.hp=1;s.p.inv=0;s.energy=100;s.autoRescue=true;
  s.hurt();assert.equal(s.p.hp,1);assert.equal(s.burstsUsed,1);
  s.p.inv=s.cool=0;s.hurt();assert.equal(s.state,'lost');
});
test('weaker chips upgrade reserves without switching unless protection is off',()=>{
  const s=new Flight(0,'orbit','fan');s.ranks.fan=4;s.protectGun=true;
  s.chip('seek');assert.equal(s.arm,'fan');assert.equal(s.ranks.seek,2);
  s.protectGun=false;s.chip('seek');assert.equal(s.arm,'seek');assert.equal(s.ranks.fan,4);
});
test('first encounters add only walks and do not change special scenes',()=>{
  const counts=[0,0,0,0,0];
  for(let seed=1;seed<=1000;seed++){
    const s=new Flight(0,'orbit','fan',1,Math.imul(seed,2654435761)>>>0),original=s.catWalk;
    for(let n=1;n<=5;n++){
      s.planSighting(n);if(s.catWalk)counts[n-1]++;
      if(original)assert.equal(s.catWalk,original);
      else if(s.catWalk)assert.equal(s.catWalk.activity,'stroll');
    }
  }
  counts.forEach((v,i)=>assert.ok(Math.abs(v-[150,250,400,600,800][i])<50));
});
test('daily formations do not drift after other random actions',()=>{
  const waves=[0,1].map(offset=>{
    const s=new Flight(0,'orbit','fan',1,150);
    s.challenge='sprint';if(offset)s.rng();s.nextWave=0;s.advanceMission(1/60);
    return s.enemies.map(e=>[e.kind,e.x,e.z]);
  });
  assert.ok(waves[0].length);assert.deepEqual(...waves);
});
test('flagship credits every node and plate before adding clear bonuses',()=>{
  const s=new Flight(0),b=s.boss=s.deployBattery('boss',0,.8);
  for(const n of b.nodes){
    b.nextNodeAt=0;
    for(let i=0;i<3;i++)s.hit(n,100,false,true);
    assert.ok(n.dead);
  }
  assert.equal(s.points.parts,1800);b.deadline=s.t+21.6;
  for(let i=0;i<3;i++){
    b.open=true;
    for(let k=0;k<3;k++)s.hit(b,100,false,true);
  }
  assert.deepEqual(s.points,{parts:1800,plates:3000,boss:3000,speed:2100,clean:3000});
});
