import test from 'node:test';
import assert from 'node:assert/strict';
import {DECK,RAIL,TIDE,nextLeg,updateStory} from '../src/campaign.js';
import {Flight} from '../src/flight.js';
import {flightSnapshot,restoreFlight} from '../src/logbook.js';

function sortieFlight(sector,seed=12,run){
  const flight=new Flight(sector,'orbit','fan',1,seed,run?{run}:null);
  flight.storyEnabled=true;
  flight.storyMode='normal';
  return flight;
}

test('the two star chart gates commit different routes after checkpoint restoration',()=>{
  for(const [x,use,next] of [[-.53,'shortcut',TIDE],[.53,'dispatch',RAIL],[0,'shortcut',TIDE]]){
    const live=sortieFlight(3);
    Object.assign(live.archive,{phase:'dispatch',choiceZ:live.p.z+.001,clearReason:'星図解読'});
    live.p.x=x;
    const flight=restoreFlight(sortieFlight(3),JSON.parse(JSON.stringify(flightSnapshot(live))));
    flight.advanceMission(.02);
    if(x===0)flight.advanceMission(10);
    assert.equal(flight.chartUse,use);
    const leg=nextLeg(flight);
    assert.equal(leg.next,next);
    assert.equal(leg.run.convoySupplied,use==='dispatch');
  }
});

test('a reported escort route creates the archive ambush with or without Mira',()=>{
  for(const rescue of [false,true]){
    const escort=sortieFlight(2);
    escort.t=16;updateStory(escort);
    escort.escortObserver.age=6.7;updateStory(escort);
    escort.state=rescue?'clear':'withdrawn';
    const run=nextLeg(escort).run;
    const archive=sortieFlight(3,12,run);
    archive.t=7;archive.advanceMission(0);
    assert.match(archive.radio.message,rescue?/私が引きつける/:/観測機の報告/);
    archive.t=8;archive.advanceMission(0);
    assert.equal(archive.enemies.filter(enemy=>enemy.archiveAmbush).length,2);
    assert.equal(Boolean(archive.aid),rescue);
  }
});

test('surviving fuel and hangar each pay off once at the flight deck',()=>{
  for(const survives of [false,true]){
    const rail=sortieFlight(RAIL,12);
    for(const time of [2,9]){rail.t=time;rail.surfaceSite();}
    const sites=rail.ground.filter(site=>site.supply);
    assert.equal(sites.length,2);
    if(!survives)for(const site of sites)while(site.hp>0)rail.bombHit(site);
    rail.state='clear';
    const run=nextLeg(rail).run;
    assert.equal(run.deckFuel,survives);
    assert.equal(run.deckRepair,survives);

    const deck=sortieFlight(DECK,12,run);
    deck.t=5;deck.advanceMission(0);
    const reserves=()=>deck.enemies.filter(enemy=>enemy.kind==='wing'&&enemy.pattern==='cross').length;
    assert.equal(reserves(),survives?3:0);
    deck.t=8;deck.advanceMission(0);
    assert.equal(reserves(),survives?3:0);
    deck.deck.escorts=[];
    const chief=deck.deck.commander=deck.spawn('commander',0,.85,{hp:60,max:100,onDeck:true,shot:Infinity});
    deck.advanceMission(0);
    assert.equal(Boolean(deck.deck.repairDrone),survives);
    if(survives){
      deck.deck.repairDrone.age=4;deck.advanceMission(0);deck.advanceMission(0);
      assert.equal(chief.hp,80);
    }
  }
});

test('the hidden relay is sparse, reachable by two hits, and stable through resume',()=>{
  const placed=[];
  for(let seed=0;seed<250;seed++){
    const rail=sortieFlight(RAIL,seed);
    rail.surfaceSite();rail.surfaceSite();
    const relays=rail.ground.filter(site=>site.kind==='relay');
    assert.ok(relays.length<=1);
    if(relays.length)placed.push({rail,relay:relays[0]});
  }
  assert.ok(placed.length>=18&&placed.length<=32);
  assert.ok(new Set(placed.map(({relay})=>relay.x)).size>=4);
  const {rail,relay}=placed[0];
  rail.bombHit(relay);
  assert.equal(rail.deckIntel,undefined);
  const loaded=restoreFlight(sortieFlight(RAIL),JSON.parse(JSON.stringify(flightSnapshot(rail))));
  loaded.bombHit(loaded.ground.find(site=>site.kind==='relay'));
  assert.equal(nextLeg(loaded).run.deckIntel,true);
});
