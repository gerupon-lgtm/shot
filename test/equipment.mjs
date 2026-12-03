import test from 'node:test';
import assert from 'node:assert/strict';
import {flightSnapshot,restoreFlight} from '../src/logbook.js';
import {Flight} from '../src/flight.js';

test('shield absorbs the hit, then each unprotected hit removes exactly one upgrade',()=>{
  const f=new Flight(0);
  Object.assign(f.gear,{speed:1,missile:2,power:2,option:2});f.p.shield=2;f.ranks.fan=4;
  const hit=()=>{f.p.inv=0;f.hurt();};
  assert.equal(f.equipmentFull(4),true);
  hit();assert.equal(f.equipmentFull(4),false);assert.equal(f.p.hp,5);assert.equal(f.gear.option,2);
  f.hurt();assert.equal(f.p.shield,1);
  hit();hit();assert.equal(f.p.hp,4);assert.equal(f.gear.option,1);assert.equal(f.gear.power,2);
  assert.equal(f.ranks.fan,4);assert.equal(f.equipmentFull(3),false);
  f.slot=3;assert(f.upgrade());assert(f.equipmentFull(3));assert.equal(f.slot,-1);
});

test('stock gun is the floor, chip ranks can be rebuilt and next sector carries actual loadout and score',()=>{
  const f=new Flight(3,'dive','seek');f.ranks.seek=2;f.p.inv=0;f.hurt();
  assert.equal(f.ranks.seek,1);f.p.inv=0;f.hurt();assert.equal(f.ranks.seek,1);
  f.chip('seek');f.gear.power=1;f.slot=4;f.p.shield=1;f.score=2450;f.energy=53;
  f.state='clear';
  const next=new Flight(4,f.view,f.arm,1,62,f.nextSortie());
  assert.equal(next.p.hp,4);assert.equal(next.p.shield,1);assert.equal(next.slot,4);
  assert.equal(next.gear.power,1);assert.equal(next.ranks.seek,2);assert.equal(next.energy,53);
  assert.equal(next.score,0);assert.equal(next.previousScore,2450);next.score=700;
  assert.equal(next.nextSortie().score,3150);
});

test('the last core drops a collectible capsule before departure, including after a saved recovery',()=>{
  const f=new Flight(1,'orbit','fan',1,29);
  f.p.x=-.9;f.p.hp=2;f.cores=2;
  f.items.push({x:.9,z:.9,type:'chip',arm:'lance',life:.001},
    {x:.8,z:.84,type:'repair',life:.001},
    {x:0,z:.5,type:'rune',row:1,powered:true,life:3});
  f.hostileShot({x:f.p.x,z:f.p.z+.03},f.p);
  const last=f.spawn('core',.82,.86,{hp:1});
  f.hit(last,100);
  const score=f.score;
  assert.equal(f.state,'clear');assert.ok(f.controllable);
  assert.equal(f.items.filter(it=>it.type==='cap').length,1);
  assert.equal(f.hostile.length,0);
  f.step(1/60,1,0);assert.ok(f.p.x>-.9);assert.equal(f.p.hp,2);
  const restored=restoreFlight(new Flight(1),flightSnapshot(f));
  for(const run of [f,restored]){
    for(let i=0;i<170;i++)run.step(1/60,i<110?1:-1,.2);
    assert.ok(run.recovering);
    assert.equal(run.items.length,0);assert.equal(run.runes,0);
    assert.equal(run.p.hp,3);assert.equal(run.arm,'lance');
    assert.equal(run.score,score+80);assert.equal(run.slot,0);
    assert.ok(run.upgrade());
    while(run.controllable)run.step(1/60);
    assert.equal(run.state,'clear');
    const carry=run.nextSortie();assert.equal(carry.hp,4);
    assert.equal(carry.gear.speed,1);assert.equal(carry.arm,'lance');
    assert.equal(carry.score,score+80);
    const stop=run.t;run.step(1,1,1);assert.equal(run.t,stop);
    run.finish(true,'repeat');assert.equal(run.score,score+80);
  }
  for(const survived of [true,false]){
    const lost=new Flight();lost.finish(false,'abort',survived);
    assert.equal(lost.controllable,false);
  }
});
