export const SIGILS=['月','翼','星'];
export const GATE_LANES=[-.64,0,.64];

export function startArchive(f){
  const first=Math.floor(f.runeRng()*3),direction=f.runeRng()<.5?1:2;
  f.archive={room:0,step:0,misses:0,phase:'read',until:f.t+5.2,
    order:[first,(first+direction)%3,(first+2*direction)%3],row:null,serial:0};
}
export function archiveAnswer(a){return a.order[a.room===0?a.step:2-a.step];}
function nextRoom(f){
  const a=f.archive;
  a.room++;a.step=0;a.order=[a.order[1],a.order[2],a.order[0]];
  a.phase='read';a.until=f.t+5.2;f.chargeBurst(25);
  f.popup('第二書庫　鏡文字は最後から読む',4);
}
function sendGates(f){
  const a=f.archive,shift=(a.serial+f.lap+a.room)%3;
  a.serial++;
  a.row={z:1.06,signs:[shift,(shift+1)%3,(shift+2)%3]};a.phase='cross';
}
function archiveRun(f,dt){
  if(!f.archive)startArchive(f);
  const a=f.archive;
  if(f.t>=f.nextWave){
    const x=f.wave++%2?.79:-.79;
    for(let j=0;j<2;j++)f.spawn('wing',x-j*Math.sign(x)*.20,1.05+j*.12,{pattern:'v',speed:.12});
    f.nextWave=f.t+(a.room?6.7:8.2);
  }
  if(a.phase!=='cross'){
    if(f.t>=a.until)sendGates(f);
    return;
  }
  a.row.z-=dt*.147;
  if(a.row.z>f.p.z+.025)return;
  const slot=GATE_LANES.findIndex(x=>Math.abs(x-f.p.x)<.25);
  const correct=slot>=0&&a.row.signs[slot]===archiveAnswer(a);
  a.row=null;
  if(correct){
    a.step++;f.event('gate');f.score+=350;f.emit(f.p.x,f.p.z,'#aaffde',18);f.chargeBurst(9);
    if(a.step===3){
      if(a.room===1){
        f.secret=true;f.mirrorWing=a.misses===0&&f.charging&&f.charge>=.85;
        if(f.mirrorWing){f.score+=2400;f.emit(f.p.x,f.p.z,'#ffdb9a',36);}
        f.finish(true,f.mirrorWing?'反照翼を発見！　次の宙域へ遊撃形態で突入':'二つの碑文を解読し、星図書庫を開放');return;
      }
      nextRoom(f);return;
    }
    f.popup('封印解除　'+a.step+' / 3',1.5);
  }else{
    a.misses++;f.event('deflect');f.popup(slot<0?'門の中央を通ろう　同じ封印を再試行':'鏡面が巻き戻った　同じ封印を再試行',2.2);
  }
  a.phase='read';a.until=f.t+(correct?1.15:2.8);
}
function ringRun(f){
  if(!f.boss){
    if(f.t>=f.nextWave&&f.t<19)f.formation();
    if(f.surfaceWave===0&&f.t>3)f.surfaceSite();
    if(f.t<23)return;
    const b=f.boss=f.deployBattery('boss',0,1.11);
    b.ringed=true;b.salvoAt=f.t+5.4;b.salvo=0;
    f.bossEntered=f.t;f.finalBeat=true;f.event('boss');
    f.popup('環蝕機アステリオン接近　外環から順に破壊',3);
  }
  const b=f.boss;
  if(b.dead||b.mode==='arrive')return;
  for(const n of b.nodes){
    const a=f.t*.44+n.order*2.094;
    n.dx=Math.sin(a)*(.62-n.order*.08);n.dz=-.16+Math.cos(a)*.09;
  }
  if(f.t>=b.salvoAt){
    // Each ring releases a fan with a moving opening, in world coordinates in every view.
    const gap=b.salvo++%7;
    for(let k=0;k<9;k++){
      if(k===gap+1||k===gap+2)continue;
      const angle=(k-4)*.205;
      f.hostile.push({x:b.x,z:b.z-.09,vx:Math.sin(angle)*.35*f.difficulty.projectileSpeed,vz:-Math.cos(angle)*.26*f.difficulty.projectileSpeed,life:4});
    }
    b.salvoAt=f.t+(4.2+.42*b.nodeIndex)/f.difficulty.fireRate;
  }
}
export function advanceExpedition(f,dt){
  if(f.sector===3)archiveRun(f,dt);else ringRun(f);
}
