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
