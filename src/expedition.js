export const SIGILS=['月','翼','星'];
export const GATE_LANES=[-.64,0,.64];
export const CROWN_APPROACH=50;
export const ARCHIVE_ROOMS=[
  {name:'欠けた石板',path:[0,1,2],read:'左 → 中 → 右',hint:'石板は左から。月・翼・星が1回ずつ並ぶ'},
  {name:'鏡文字の間',path:[2,1,0],read:'右 → 中 → 左',hint:'石板は右から。月・翼・星が1回ずつ並ぶ'},
  {name:'双影の間',path:[1,0,2],read:'中 → 左 → 右',hint:'石板を読む順は中央→左→右。門は印で選ぶ'}
];
function shuffle(f){
  const marks=[0,1,2];
  for(let i=2;i>0;i--){const j=Math.floor(f.runeRng()*(i+1));[marks[i],marks[j]]=[marks[j],marks[i]];}
  return marks;
}
function enterRoom(f,room){
  const order=shuffle(f),blank=Math.floor(f.runeRng()*3);
  // In the last vault both engravings are evidence. Each missing sign is unique per stone.
  const stones=order.map((sign,i)=>room===2?shuffle(f).filter(mark=>mark!==sign):i===blank?[]:[sign]);
  Object.assign(f.archive,{room,order,stones,step:0,bestStep:0,missesAtEntry:f.archive.misses,row:null,phase:'read',until:f.t+(room===0?6.2:8)});
}

export function startArchive(f){
  f.archive={misses:0,serial:0,feedback:'',feedbackUntil:0};
  enterRoom(f,0);
}
export function archiveStoneIndex(a){return ARCHIVE_ROOMS[a.room].path[a.step];}
export function archiveAnswer(a){return a.order[archiveStoneIndex(a)];}
function signal(f,text,seconds){
  f.archive.feedback=text;f.archive.feedbackUntil=f.t+seconds;
}
function sendGates(f){
  const a=f.archive;
  a.row={z:1.06,signs:shuffle(f)};
  a.serial++;
  a.phase='cross';
  const side=a.serial%2?-1:1;
  const hard=f.difficulty.id==='hard',easy=f.difficulty.id==='easy';
  const pattern=['v','cross','curve'][(a.step+a.room)%3];
  const count=easy?2:hard?4:3;
  for(let i=0;i<count;i++){
    const x=side*(i%2?-.78:.80-i*.13);
    f.spawn(i===0&&a.room>0?'gun':'wing',x,.94+i*.055,
      {pattern,speed:.105+(i%2)*.018,shot:.85+i*.38});
  }
}
function passage(f){
  const a=f.archive,side=a.room===0?-1:1;
  const leader=f.spawn('wing',side*.42,.91,{leader:true,hp:3,pattern:'cross'});
  for(const dx of [-.22,.22])f.spawn('scout',leader.x+dx,1.01,{command:leader,pattern:'cross'});
  a.phase='passage';a.until=f.t+7;
  const repaired=a.misses===a.missesAtEntry&&f.p.hp<5;
  if(repaired)f.p.hp++;
  signal(f,(repaired?'完全解読・耐久＋1':'書庫開放！')+'　金色の隊長機を狙え',5.5);
  f.chargeBurst(25);f.event('break');
}
function archiveRun(f,dt){
  const a=f.archive;
  if(f.t<15&&!f.lesson&&f.run.visited.includes(2)){
    if(!a.welcomed){a.welcomed=true;f.deployBattery('gun',0,1.04);for(const side of [-1,1])f.spawn('wing',side*.7,.91,{pattern:'v'});a.until=18;}
    return;
  }
  if(a.welcomed&&!a.approachDone){
    a.approachDone=true;
    if(f.armor?.kind==='gun'){f.armor.dead=true;f.armor=null;}
  }
  if(a.phase==='passage'){
    if(f.t>=a.until){enterRoom(f,a.room+1);if(a.room===2){f.finalBeat=true;f.event('phaseAlert');}}
    return;
  }
  if(a.phase!=='cross'){
    if(f.t>=a.until)sendGates(f);
    return;
  }
  a.row.z-=dt*.123;
  if(a.row.z>f.p.z+.025)return;
  const slot=GATE_LANES.findIndex(x=>Math.abs(x-f.p.x)<.25);
  if(a.misses-a.missesAtEntry>=2&&f.p.x>.89){f.finish(false,'書庫は未解読　退避路から離脱',true);return;}
  const correct=slot>=0&&a.row.signs[slot]===archiveAnswer(a);
  a.contact={x:slot<0?f.p.x:GATE_LANES[slot],z:a.row.z,at:f.t,correct,missed:slot<0};
  a.row=null;
  if(correct){
    a.step++;f.event('gate');f.emit(f.p.x,f.p.z,'#aaffde',18);
    if(a.step>a.bestStep){a.bestStep=a.step;f.score+=350;f.chargeBurst(9);}
    if(a.step===3){
      if(a.room===ARCHIVE_ROOMS.length-1){
        f.secret=true;f.mirrorWing=a.misses===0&&f.charging&&f.charge>=.85;
        if(f.mirrorWing){f.score+=2400;f.emit(f.p.x,f.p.z,'#ffdb9a',36);}
        f.finish(true,f.mirrorWing?'反照翼を発見！　次の宙域へ遊撃形態で突入':'星図解読　潮流の近道から補給駅へ先回り');return;
      }
      passage(f);return;
    }
    signal(f,'封印解除　'+a.step+' / 3',1.6);
  }else{
    a.misses++;f.event('deflect');
    if(slot>=0)a.step=0;
    signal(f,a.misses-a.missesAtEntry>=2?'再挑戦は印の門へ　右端は退避路':slot<0?'門を通過できず　同じ一手をもう一度':'違う印！　この書庫の一手目へ',3);
  }
  a.phase='read';a.until=f.t+(correct?1.85:3.5);
}
function ringRun(f){
  if(!f.boss){
    if(!f.armor&&f.t>=f.nextWave&&f.t<CROWN_APPROACH-5)f.formation();
    if(f.armor)f.nextWave=f.t+3;
    if(f.t>=f.nextSurfaceTime)f.surfaceSite();
    if(f.raids===0&&f.t>=23&&f.t<CROWN_APPROACH-4){
      f.raids++;f.deployBattery('gun',-.42,1.04);
      f.popup('環状防衛線　主砲をかわして放熱口を狙え',3);
    }
    if(f.t<CROWN_APPROACH)return;
    if(f.armor){f.armor.dead=true;f.armor=null;}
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
