import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight} from '../src/flight.js';
import {newRun,nextLeg,phaseOf,operationOf,TIDE,RAIL,DECK} from '../src/campaign.js';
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
      assert.equal(phaseOf(f).split('-')[0],String(operationOf(s)+1));
      f.finish(s!==3||solved,'result',true);if(s===4){f.escaped=true;f.state='withdrawn';}
      const leg=nextLeg(f);s=leg.next;run=leg.run;
      if(k===7){assert.equal(s,0);assert(leg.summary);assert.equal(run.chart,false);assert.equal(run.pursuit,true);}
    }
  }
});
test('only a successful mission repairs hull, and failure cannot strand a surviving escort',()=>{
  const f=new Flight(2);f.p.hp=2;f.strikeArk(100);assert.equal(f.state,'flying');assert(!f.ark);
  f.t=112;f.advanceMission(1/60);assert.equal(f.state,'withdrawn');assert.equal(f.nextSortie().hp,2);
  const g=new Flight(1);g.p.hp=2;g.t=144;g.advanceMission(1/60);assert.equal(g.nextSortie().hp,2);
  const h=new Flight(1);h.p.hp=2;h.finish(true,'ok');assert.equal(h.nextSortie().hp,3);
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
    }else f.t=104;
    f.advanceMission(0);assert.equal(f.state,kill?'clear':'withdrawn');
  }
});
test('archive escape, timed docking and observer removal affect only their intended encounters',()=>{
  const f=new Flight(3,'orbit','fan',1,10,{run:{...newRun(0),mira:true,visited:[2],pursuit:true}});
  frames(f,190);assert(f.aid.arrived&&f.pursuit.observer);
  f.p.x=f.aid.x;frames(f,27);assert(f.aid.joined);
  f.hit(f.pursuit.observer,20);frames(f,1);assert(f.pursuit.over);
  f.t=18;f.advanceMission(0);f.archive.misses=2;f.p.x=.93;f.archive.row.z=f.p.z;f.advanceMission(0);
  assert.equal(f.state,'withdrawn');
});
