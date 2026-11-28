import test from 'node:test';
import assert from 'node:assert/strict';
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
