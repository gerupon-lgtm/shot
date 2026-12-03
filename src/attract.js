import {Flight,FLAGSHIP_APPROACH} from './flight.js?v=3.12.30';
import {archiveAnswer,GATE_LANES,CROWN_APPROACH,ARCHIVE_ROOMS,openArchivePassage} from './expedition.js?v=3.12.30';
const steer=(d,gain)=>Math.max(-1,Math.min(1,d*gain));
// Start just before the real tower crossing. This seed draws the giant tabby.
export function makeMoonCatDemo(view){
  const f=new Flight(3,view,'fan',1,68);
  f.attract=true;
  f.autoFire=false;
  f.archive.step=f.archive.bestStep=ARCHIVE_ROOMS[0].path.length;
  openArchivePassage(f);
  const trail=f.archive.moonTrail;
  f.p.x=trail.towerX+trail.side*.28;
  const approach=(trail.towerZ-f.p.z)/.17-.45;
  f.t+=approach;
  f.advanceMission(approach);
  f.p.inv=0;
  f.events.length=0;
  return f;
}
export function makeDemo(sector,view,arm){
  const f=new Flight(sector,view,arm,1,97311,null,'normal');
  f.attract=true;f.autoFire=true;f.gear.power=2;f.ranks[arm]=3;f.p.shield=2;
  // The demonstration begins at an authored checkpoint, then uses the normal flight model.
  if(sector===4||sector===0){
    f.t=(sector===4?CROWN_APPROACH:FLAGSHIP_APPROACH)-.01;f.raids=4;f.runeN=4;f.surfaceWave=5;f.nextWave=Infinity;
    f.p.z=.23;f.step(1/60);
  }else if(sector===2){f.t=22;f.nextWave=22;}
  else if(sector===1){f.t=6.8;f.nextWave=8;}
  return {f,age:0,outro:0,acc:0};
}
export function flyDemo(d,dt){
  const f=d.f;d.age+=dt;
  if(f.recovering){f.step(dt);f.events.length=0;return;}
  if(f.state!=='flying'){d.outro+=dt;return;}
  const b=f.boss||f.armor;
  let x=.52*Math.sin(d.age*.68),z=.22+.055*Math.sin(d.age*.9);
  if(b){
    const target=b.nodes?.[b.nodeIndex]||b;
    x=target.x;
    if(target!==b){
      if(b.ringed)x=b.x+Math.sin((f.t+.34)*.44+target.order*2.094)*(.62-target.order*.08);
      if(!f.charging&&!(f.t+.40<target.breachUntil))f.beginCharge();
      if(f.charging&&f.charge>=1.65&&f.nodeOpen(target)&&Math.abs(f.p.x-x)<.15)f.releaseCharge();
    }
    if(target===b&&['lock','fire'].includes(b.mode)){
      const lanes=f.fireLanes(b);
      const exits=[f.p.x,...lanes.flatMap(lane=>[lane-.19,lane+.19])].filter(lane=>Math.abs(lane)<.92&&lanes.every(l=>Math.abs(l-lane)>.15));
      exits.sort((a,c)=>Math.abs(a-f.p.x)+Math.abs(a-b.x)*.22-Math.abs(c-f.p.x)-Math.abs(c-b.x)*.22);
      x=exits[0]??x;
    }
    if(b.mode==='aim'&&!f.charging)f.beginCharge();
    if(f.charging&&b.open&&Math.abs(f.p.x-b.x)<.10)f.releaseCharge();
    if(b===f.boss&&f.energy>=100&&(b.mode==='lock'||b.salvoAt>f.t&&b.salvoAt-f.t<.65))f.burst();
  }else if(f.deck?.commander){x=f.deck.commander.x;}
  else if(f.deck?.group.some(e=>!e.dead)){x=f.deck.group.find(e=>!e.dead).x;}
  else if(f.rail?.engine){x=f.targetX(f.rail.gun.dead||f.rail.phase==='sprint'?f.rail.engine:f.rail.gun);}
  else if(f.tide){x=f.tide.center;}
  else if(f.archive?.row){
    const a=f.archive;x=GATE_LANES[a.row.signs.indexOf(archiveAnswer(a))];z=.28;
  }else if(f.archive?.moonTrail&&!f.archive.moonTrail.passed){
    x=f.archive.moonTrail.towerX+f.archive.moonTrail.side*.34;
  }else if(f.ark)x=f.ark.x;
  else if(f.charging&&!f.archive)f.releaseCharge();
  const crossing=f.archive?.row&&f.archive.row.z-f.p.z<.16;
  if(f.p.inv<.12){
    const incoming=f.hostile.filter(b=>Math.abs(b.x-f.p.x)<.44&&Math.abs(b.z-f.p.z)<.24);
    const nearby=f.enemies.filter(e=>!e.dead&&!e.battery&&Math.abs(e.x-f.p.x)<.40&&Math.abs(e.z-f.p.z)<.19);
    if(incoming.length||nearby.length){
      const aim=x;
      let best=-Infinity;
      for(const offset of [0,-.16,.16,-.33,.33]){
        const lane=Math.max(-.91,Math.min(.91,(crossing?aim:f.p.x)+offset));
        if(crossing&&Math.abs(lane-aim)>.19)continue;
        let clearance=3;
        for(const bullet of incoming)for(const ahead of [.09,.24,.39]){
          const px=f.p.x+Math.sign(lane-f.p.x)*Math.min(Math.abs(lane-f.p.x),ahead*.99);
          const d=Math.hypot((px-bullet.x-bullet.vx*ahead)/.065,(f.p.z-bullet.z-bullet.vz*ahead)/.044);
          clearance=Math.min(clearance,d);
        }
        for(const enemy of nearby){
          const dx=lane-enemy.x,dz=z-(enemy.z-enemy.speed*.3);
          clearance=Math.min(clearance,Math.hypot(dx/.14,dz/.08));
        }
        const exposed=b&&['lock','fire'].includes(b.mode)&&f.fireLanes(b).some(x=>Math.abs(lane-x)<.18);
        const score=clearance-Math.abs(lane-aim)*1.7-(exposed?6:0);
        if(score>best){best=score;x=lane;}
      }
      if(best<1.7&&f.energy>=100)f.burst();
    }
  }
  f.step(dt,steer(x-f.p.x,8),steer(z-f.p.z,8));f.events.length=0;
}
