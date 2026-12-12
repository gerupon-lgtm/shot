import {Flight,FLAGSHIP_APPROACH} from './flight.js?v=3.12.82';
import {archiveAnswer,GATE_LANES,CROWN_APPROACH,moonGuide} from './expedition.js?v=3.12.82';
const steer=(d,gain)=>Math.max(-1,Math.min(1,d*gain));
export const DEMO_REEL=[
  {sector:0,view:'orbit',arm:'lance',seconds:16},
  {sector:3,view:'flank',arm:'seek',seconds:18,seed:97317,moon:true},
  {sector:5,view:'cockpit',arm:'lance',seconds:15},
  {sector:4,view:'dive',arm:'fan',seconds:18},
];
export function makeDemo(sector,view,arm,clip){
  const f=new Flight(sector,view,arm,1,clip?.seed??97311,null,'normal');
  f.showcase=Boolean(clip);
  f.attract=true;f.autoFire=true;f.gear.power=2;f.ranks[arm]=3;f.p.shield=2;
  // The demonstration begins at an authored checkpoint, then uses the normal flight model.
  if(sector===4||sector===0){
    f.t=(sector===4?CROWN_APPROACH:FLAGSHIP_APPROACH)-.01;f.raids=4;f.runeN=4;f.surfaceWave=5;f.nextWave=Infinity;
    f.p.z=.23;f.step(1/60);
  }else if(sector===2){f.t=22;f.nextWave=22;}
  else if(sector===1){f.t=6.8;f.nextWave=8;}
  if(clip?.moon){
    const a=f.archive;
    for(let i=0;i<3;i++){
      f.t=a.until;f.advanceMission(1/60);
      f.p.x=GATE_LANES[a.row.signs.indexOf(archiveAnswer(a))];
      a.row.z=f.p.z;f.advanceMission(1/60);
    }
  }
  f.events.length=0;
  return {f,age:0,outro:0,acc:0};
}
export function makeTitleMonitor(view,arm,previewSector=null){
  const demo=makeDemo(previewSector??4,view,arm),f=demo.f;
  if(previewSector!==null){
    // Preview the starting loadout, without any shots from the upgraded ship.
    f.ranks[arm]=1;f.gear.power=0;f.shots=[];f.fire=0;
    if(previewSector===0||previewSector===4)f.p.z=.26;
  }
  // At 5.5 seconds both sides are firing on every selectable route.
  for(let i=0;i<5.5*60;i++)flyDemo(demo,1/60);
  if(previewSector!==null)demo.previewUntil=demo.age+9;
  return demo;
}
export function flyDemo(d,dt,onEffect){
  const f=d.f;d.age+=dt;
  const finish=()=>{
    if(onEffect)for(const event of f.events)onEffect(event);
    f.events.length=0;
  };
  if(f.recovering){f.step(dt);finish();return;}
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
    const trail=f.archive.moonTrail,guide=moonGuide(trail,f.p,f.view);
    if(trail.route==='arc')x=guide?(guide.left+guide.right)/2:trail.towerX;
    else x=trail.towerX+(trail.route==='center'?0:trail.side*.34);
  }else if(f.ark)x=f.ark.x;
  else if(f.charging&&!f.archive)f.releaseCharge();
  const crossing=f.archive?.row&&f.archive.row.z-f.p.z<.16;
  const guidingMoon=f.showcase&&f.archive?.moonTrail&&!f.archive.moonTrail.passed;
  if(guidingMoon)z=.43;
  if(f.p.inv<.12&&!guidingMoon){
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
  f.step(dt,steer(x-f.p.x,8),steer(z-f.p.z,8));finish();
}
