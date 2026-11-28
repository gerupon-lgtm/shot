import {Flight} from './flight.js?v=1.8.0';
import {archiveAnswer,GATE_LANES} from './expedition.js?v=1.8.0';
const steer=(d,gain)=>Math.max(-1,Math.min(1,d*gain));
export function makeDemo(sector,view,arm){
  const f=new Flight(sector,view,arm,1,97311,null,'normal');
  f.autoFire=true;f.gear.power=2;f.ranks[arm]=3;f.p.shield=3;
  // The demonstration begins at an authored checkpoint, then uses the normal flight model.
  if(sector===4||sector===0){
    f.t=sector===4?22.99:67.99;f.raids=3;f.runeN=4;f.surfaceWave=4;f.nextWave=Infinity;
    f.p.z=.23;f.step(1/60);
  }else if(sector===2){f.t=22;f.nextWave=22;}
  else if(sector===1){f.t=6.8;f.nextWave=8;}
  return {f,age:0,outro:0,acc:0};
}
export function flyDemo(d,dt){
  const f=d.f;d.age+=dt;
  if(f.state!=='flying'){d.outro+=dt;return;}
  const b=f.boss||f.armor;
  let x=.52*Math.sin(d.age*.68),z=.22+.055*Math.sin(d.age*.9);
  if(b){
    const target=b.nodes?.[b.nodeIndex]||b;
    x=target.x;
    if(target===b&&['lock','fire'].includes(b.mode))x=b.lockX+(b.lockX>0?-.47:.47);
    if(b.mode==='aim'&&!f.charging)f.beginCharge();
    if(f.charging&&b.open&&Math.abs(f.p.x-b.x)<.10)f.releaseCharge();
  }else if(f.archive?.row){
    const a=f.archive;x=GATE_LANES[a.row.signs.indexOf(archiveAnswer(a))];z=.28;
  }else if(f.ark)x=f.ark.x;
  if(!f.archive&&f.p.inv<.12){
    const incoming=f.hostile.filter(b=>Math.abs(b.x-f.p.x)<.44&&Math.abs(b.z-f.p.z)<.24);
    if(incoming.length){
      const aim=x;
      let best=-Infinity;
      for(const offset of [0,-.18,.18,-.35,.35]){
        const lane=Math.max(-.91,Math.min(.91,f.p.x+offset));
        let clearance=3;
        for(const bullet of incoming)for(const ahead of [.09,.24,.39]){
          const px=f.p.x+Math.sign(lane-f.p.x)*Math.min(Math.abs(lane-f.p.x),ahead*.99);
          const d=Math.hypot((px-bullet.x-bullet.vx*ahead)/.065,(f.p.z-bullet.z-bullet.vz*ahead)/.044);
          clearance=Math.min(clearance,d);
        }
        const score=clearance-Math.abs(lane-aim)*1.7;
        if(score>best){best=score;x=lane;}
      }
      if(best<1.05&&f.energy>=100)f.burst();
    }
  }
  f.step(dt,steer(x-f.p.x,8),steer(z-f.p.z,8));f.events.length=0;
}
