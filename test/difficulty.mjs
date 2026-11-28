import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight, DIFFICULTIES} from '../src/flight.js';

function sample(id) {
  const game = new Flight(0,'orbit','fan',1,123,null,id);
  game.advanceMission = () => {};
  game.p.inv = 60;
  game.autoFire = false;
  const scout = game.spawn('gun',0,.68,{speed:0,shot:.5});
  game.hostileShot(scout,game.p);
  const speed = Math.hypot(game.hostile[0].vx,game.hostile[0].vz);
  let shots = 0;
  game.hostileShot = () => {shots++;};
  for (let i=0; i<600; i++) game.step(1/60);
  const boss = game.deployBattery('boss',.2,.82);
  Object.assign(boss,{mode:'aim',clock:0});
  game.updateBattery(boss,1/60);
  const warning = boss.clock;
  Object.assign(boss,{mode:'fire',clock:0});
  game.updateBattery(boss,1/60);
  return {shots,speed,warning,opening:boss.clock};
}

test('Easy uses the previous Normal bullet pace and Normal remains the default', () => {
  const easy=sample('easy');
  assert.equal(easy.speed,.295);
  assert.equal(easy.warning,.70);
  assert.equal(easy.opening,2.75);
  const normal = sample('normal');
  assert.deepEqual(sample(undefined),normal);
  assert.deepEqual(sample('obsolete'),normal);
});
test('Difficulty changes the live firing pattern and counter window', () => {
  const [easy,normal,hard] = DIFFICULTIES.map(d=>sample(d.id));
  for (const key of ['shots','speed']) assert(easy[key]<normal[key] && normal[key]<hard[key],key);
  for (const key of ['warning','opening']) assert(easy[key]>normal[key] && normal[key]>hard[key],key);
});
