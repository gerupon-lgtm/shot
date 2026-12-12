import {archiveGateZ,ARCHIVE_HALF,RETREAT_EDGE,MOON_EDGE,FLIGHT_EDGE,crossingX} from './gates.js?v=3.12.86';
export const SIGILS=['月','翼','星'];
export const GATE_LANES=[-.64,0,.64];
export const CROWN_APPROACH=50;
export const MOON_GIFTS={
  cat:{name:'隠れ猫の援護機',seconds:8},repair:{name:'耐久フル回復',seconds:0},
  guard:{name:'月光の無敵',seconds:5},power:{name:'三連星砲',seconds:8}
};
export function moonGiftName(gift){return gift.largeCat?'巨大猫の援護':MOON_GIFTS[gift.kind].name;}
// Local model coordinates are x across, y above the flight plane and +z forward.
const SMALL_CAT_GREETING=1.25,LARGE_CAT_GREETING=3.35;
export function catGreetingTime(gift){return gift.largeCat?LARGE_CAT_GREETING:SMALL_CAT_GREETING;}
export function pawCueTime(gift){return gift.at+catGreetingTime(gift);}
export const PAW_EARLY=.20,PAW_LATE=.65;
export const CAT_EXIT=1.65;
function easeCat(value){
  const u=Math.min(1,Math.max(0,value));
  return u*u*(3-2*u);
}
export function giantCatPosition(f){
  const gift=f.moonGift,age=f.t-gift.at;
  const approach=easeCat(age/.98);
  const exit=Math.min(1,Math.max(0,(f.t-gift.end)/CAT_EXIT));
  const outward=-gift.side;
  const lane=Math.max(-.38,Math.min(.38,-1.25*f.p.x+outward*.55));
  const x=f.p.x+lane;
  const besidePilot=f.p.z+.30;
  const crossing=easeCat((.54-Math.abs(lane))/.39);
  return {
    x:x+outward*(.20*(1-approach)+5.0*exit*exit),
    z:-.79+(besidePilot+.79)*approach+1.82*exit*exit,
    lift:.07+.30*crossing+.54*exit*exit
  };
}
export function moonCatPose(f){
  const {x,z,lift=0}=f.moonCatPosition(),gift=f.moonGift,age=f.t-gift.at;
  const large=gift.largeCat,end=catGreetingTime(gift);
  // The giant first draws alongside. Let the pilot see the turn, the held gaze and the return.
  const start=large?.78:0,turned=large?1.72:.32,returnAt=large?2.45:.81;
  const glance=easeCat((age-start)/(turned-start))*(1-easeCat((age-returnAt)/(end-returnAt)));
  const lookUp=large?.76*glance:0;
  const extendPawsAt=large?returnAt:.83;
  // Keep turning over the same shoulder if the pilot crosses directly behind the cat.
  const side=gift.side;
  const bearing=Math.PI-Math.atan2(side*(f.p.x-x),Math.max(.03,z-f.p.z));
  const yaw=side*Math.max(1.65,Math.min(2.76,bearing))*glance;
  const run=gift.largeCat?1-easeCat((age-.75)/.50)+easeCat((f.t-gift.end)/.32):0;
  const stride=age*14,forelegGait=large?.50+.50*run:0;
  return {x,z,lift,scale:gift.largeCat?.238:.046,rise:lift+.012*Math.sin(age*4)+run*.028*Math.abs(Math.sin(stride)),yaw,lookUp,run,stride,forelegGait,
    reach:easeCat((age-extendPawsAt)/(end-extendPawsAt))};
}
export function moonCatPaw(side,{reach,stride=0,forelegGait=0}){
  const step=Math.sin(stride)*side;
  return {x:side*.42,y:-.23+.13*reach+forelegGait*.19*Math.max(0,step),
    z:.62+.55*reach-forelegGait*.32*step};
}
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
  Object.assign(f.archive,{room,order,stones,step:0,bestStep:0,missesAtEntry:f.archive.misses,
    row:null,reinforcementAt:null,passageLeader:null,phase:'read',until:f.t+(room===0?6.2:8)});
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
  if(a.room===1){
    for(const flank of [-1,1])f.spawn('wing',flank*.83,.99,{pattern:'cross',speed:.155,shot:.6});
    a.reinforcementAt=f.t+1.6;
    return;
  }
  if(a.room===2){
    for(const flank of [-1,1])f.spawn('gun',flank*.70,1.05,{speed:.13,shot:flank===side?.52:1.06});
    a.reinforcementAt=f.t+1.3;
    return;
  }
  for(let i=0;i<count;i++){
    const x=side*(i%2?-.78:.80-i*.13);
    f.spawn('wing',x,.94+i*.055,{pattern,speed:.105+(i%2)*.018,shot:.85+i*.38});
  }
}
function archiveReinforcement(f,a){
  const side=a.serial%2?-1:1;
  const count=f.difficulty.id==='easy'?2:3;
  for(let i=0;i<count;i++){
    if(a.room===1)f.spawn(i===0?'gun':'wing',side*(.80-i*.23),1.01+i*.06,
      {speed:.15,shot:.48+i*.24});
    else f.spawn('wing',side*(.80-i*.25),.98+i*.07,
      {pattern:'curve',phase:i*.5,speed:.20,shot:.28+i*.28});
  }
  a.reinforcementAt=null;
}
const MOON_PASS_GRACE=.8;
const MOON_ARC_CAT_SECONDS=12;
export function moonRoute(roll){
  const side=roll<.5?-1:1;
  const distance=Math.min(roll,1-roll);
  const route=distance<.35?'side':distance<.45?'center':'arc';
  return {side,route};
}
export function moonRouteLabel(trail,view){
  if(trail.route==='arc')return trail.side<0?'時計回り':'反時計回り';
  if(trail.route==='center')return '中央を通過';
  if(view==='flank')return trail.side<0?'上側を通過':'下側を通過';
  return trail.side<0?'左側を通過':'右側を通過';
}
export function moonRouteGates(trail){
  return [{x:0,z:-.22,width:.24},{x:trail.side*.29,z:0,width:.15},{x:0,z:.22,width:.24}];
}
export function moonGuide(trail,pilot,view){
  if(!trail||trail.readAt==null||trail.passed)return null;
  const index=trail.arcGates??0;
  const gate=trail.route==='arc'?moonRouteGates(trail)[index]:null;
  if(trail.route==='arc'&&!gate)return null;
  const z=trail.towerZ+(gate?.z??0),x=trail.towerX+(gate?.x??0);
  const half=gate?.width??MOON_EDGE;
  let left=x-half,right=x+half;
  if(!gate&&trail.route!=='center'){
    if(trail.side<0){right=left;left=-FLIGHT_EDGE;}
    else{left=right;right=FLIGHT_EDGE;}
  }
  const sideRoute=!gate&&trail.route!=='center';
  const below=pilot.x<left||sideRoute&&trail.side>0&&pilot.x===left;
  const above=pilot.x>right||sideRoute&&trail.side<0&&pilot.x===right;
  const direction=below?1:above?-1:0;
  const steering=view==='flank'?['上へ','高さが合った','下へ']:['左へ','横位置が合った','右へ'];
  return {left,right,z,label:gate&&pilot.z>z+.015?'目印を通り過ぎた':(gate?(index+1)+'/3　':'')+steering[direction+1]};
}
const MOON_RESERVES_AT=[2.4,4.9];
function passageWave(f){
  const a=f.archive,towerGuard=Boolean(a.moonTrail),side=towerGuard?a.moonTrail.side:1;
  const leader=f.spawn('wing',side*.42,.91,{leader:true,hp:3,pattern:'cross',towerGuard});
  for(const dx of [-.22,.22])f.spawn('scout',leader.x+dx,1.01,{command:leader,pattern:'cross',towerGuard});
  a.passageLeader=leader;a.passageAt=f.t;
}
function moonReserve(f,index){
  const side=f.archive.moonTrail.side*(index%2?-1:1),level=f.difficulty.id;
  f.spawn('gun',side*.55,1.0,{pattern:'cross',speed:.155,shot:.63,towerGuard:true});
  if(level==='hard'||(level==='normal'&&index===0))f.spawn('hunter',-side*.27,1.07,{pattern:'cross',speed:.17,shot:1.34,towerGuard:true});
}
function passage(f){
  const a=f.archive;
  a.phase='passage';a.until=f.t+(a.room===0?15:7);a.passageAt=f.t;
  const repaired=a.misses===a.missesAtEntry&&f.repairHull(1)>0;
  if(a.room===0){
    a.moonTrail={at:f.t,...moonRoute(f.runeRng()),stoneX:f.p.x,stoneZ:f.p.z+.24,
      towerX:0,towerZ:1.52,readAt:null,passed:false};
    signal(f,(repaired?'完全解読・耐久＋1':'書庫開放！')+'　小さな石板に航路の印',3.2);
  }else{
    passageWave(f);
    signal(f,(repaired?'完全解読・耐久＋1':'書庫開放！')+'　金色の隊長機を狙え',5.5);
  }
  f.chargeBurst(25);f.event('break');
}
function moonPass(f,dt,previousX,previousZ){
  const trail=f.archive.moonTrail;
  const oldZ=trail.towerZ;
  trail.stoneZ-=dt*.17;trail.towerZ-=dt*.17;
  if(trail.readAt===null&&trail.stoneZ<=f.p.z+.18){
    trail.readAt=f.t;f.event('radar');
  }
  if(trail.passed)return;
  const before=previousZ-oldZ,after=f.p.z-trail.towerZ;
  if(trail.route==='arc'){
    const gates=moonRouteGates(trail);
    for(let index=0;index<gates.length;index++){
      const gate=gates[index];
      if(before>=gate.z||after<gate.z)continue;
      const x=crossingX(previousX,f.p.x,before-gate.z,after-gate.z)-trail.towerX;
      if((trail.arcGates??0)===index&&Math.abs(x-gate.x)<=gate.width)trail.arcGates=index+1;
    }
    if(after>=gates.at(-1).z)finishMoonPass(f,trail,trail.arcGates===gates.length);
    return;
  }
  if(after<0&&trail.crossedAt==null)return;
  const inLane=x=>trail.route==='center'?Math.abs(x-trail.towerX)<=MOON_EDGE:
    (x-trail.towerX)*trail.side>MOON_EDGE;
  if(trail.crossedAt==null){
    const x=crossingX(previousX,f.p.x,before,after)??f.p.x;
    if(!trail.route){finishMoonPass(f,trail,inLane(x));return;}
    trail.crossedAt=f.t;
    trail.onRoute=inLane(x);
  }
  if(after>=0&&f.t-trail.crossedAt<=MOON_PASS_GRACE)trail.onRoute||=inLane(f.p.x);
  if(f.t-trail.crossedAt>=MOON_PASS_GRACE)finishMoonPass(f,trail,trail.onRoute);
}
function finishMoonPass(f,trail,success){
  trail.passed=true;
  if(success){
    const arc=trail.route==='arc';
    if(arc)f.archive.arcSolved=true;
    const pool=Object.keys(MOON_GIFTS).filter(kind=>kind!=='repair'||f.p.hp<f.maxHull);
    const kind=arc?'cat':pool[Math.floor(f.runeRng()*pool.length)],gift=MOON_GIFTS[kind];
    const largeCat=kind==='cat'&&f.runeRng()<1/8;
    const duration=(arc?MOON_ARC_CAT_SECONDS:gift.seconds)+(largeCat?LARGE_CAT_GREETING-SMALL_CAT_GREETING:0);
    f.moonGift={kind,largeCat,at:f.t,end:f.t+duration,side:trail.side,nextShot:f.t,
      fromX:trail.towerX,fromZ:trail.towerZ};
    if(largeCat){
      const coatRoll=Math.imul(f.storySeed^(f.storySeed>>>16),0x45d9f3b)>>>31;
      f.moonGift.coat=coatRoll?'tabbyWhite':'ginger';
    }
    const repaired=arc&&f.repairHull(1)>0;
    if(kind==='repair')f.repairHull(f.maxHull);
    if(kind==='guard')f.p.inv=f.p.invSpan=Math.max(f.p.inv,gift.seconds);
    f.emit(f.p.x,f.p.z,'#ffe6a3',24);f.event('discovery');
    signal(f,'月の塔を解読！　'+moonGiftName(f.moonGift)+(duration?' '+duration.toFixed(1).replace(/\.0$/,'')+'秒':'')+(repaired?'・耐久＋1':''),4);
  }else signal(f,'月の塔を通過　次の書庫へ',2.4);
  passageWave(f);
  // Start the same patrol after any route is resolved.
  trail.reservesSent=0;
  f.archive.until=f.t+8;
  f.spawn('gun',-trail.side*.55,.91,{pattern:'cross',speed:.13,shot:.60,towerGuard:true});
}
export const STAR_CHART_GATES=[
  {x:-.53,label:'先制攻撃',color:'#b5ffe3',use:'shortcut'},
  {x:.53,label:'補給要請',color:'#ffe6a7',use:'dispatch'}
];

function archiveRun(f,dt,previousX,previousZ){
  const a=f.archive;
  if(a.phase==='dispatch'){
    const previous=a.choiceZ;
    const announcing=f.t<a.choiceOpensAt;
    a.choiceZ-=dt*(announcing?.032:.17);
    if(announcing)return;
    const x=crossingX(previousX,f.p.x,previousZ-previous,f.p.z-a.choiceZ);
    const gate=x===null?null:STAR_CHART_GATES.find(g=>Math.abs(g.x-x)<.24);
    if(gate||a.choiceZ<=-.12){
      f.chartUse=gate?.use??'shortcut';
      f.finish(true,f.chartUse==='dispatch'?'星図を輸送班へ送信　装甲列車の追撃へ':a.clearReason);
    }
    return;
  }
  if(f.t<15&&!f.lesson&&f.run.visited.includes(2)){
    if(!a.welcomed){a.welcomed=true;f.deployBattery('gun',0,1.04);for(const side of [-1,1])f.spawn('wing',side*.7,.91,{pattern:'v'});a.until=18;}
    if(f.storyEnabled&&f.run.archiveAmbush&&f.t>=6.5&&!a.ambushAt&&!(f.radio?.until>f.t)){
      const text=f.aid?'入口に敵影　私が引きつける　その間に書庫へ':'観測機の報告が届いた　入口に待ち伏せが来る';
      if(f.transmit(f.aid?'援護機・ミラの操縦士':'偵察班',text,3.2,{ambient:true}))a.ambushAt=f.t+1;
    }
    if(a.ambushAt&&f.t>=a.ambushAt&&!a.ambushSent){
      a.ambushSent=true;
      for(const side of [-1,1])f.spawn('wing',side*.81,1.06,{archiveAmbush:true,pattern:'cross',speed:.19,shot:.85});
    }
    return;
  }
  if(a.welcomed&&!a.approachDone){
    a.approachDone=true;
    if(f.armor?.kind==='gun'){f.armor.dead=true;f.armor=null;}
  }
  if(a.phase==='passage'){
    if(a.moonTrail)moonPass(f,dt,previousX,previousZ);
    const trail=a.moonTrail,patrol=trail?.reservesSent!=null;
    if(patrol&&trail.reservesSent<MOON_RESERVES_AT.length&&f.t<a.until
      &&f.t-a.passageAt>=MOON_RESERVES_AT[trail.reservesSent]){
      moonReserve(f,trail.reservesSent++);
    }
    if(f.t>=a.until||(!patrol&&a.passageLeader?.dead&&f.t>=a.passageAt+(trail?3.2:1.6))){
      if(patrol)f.hostile=f.hostile.filter(shot=>!shot.towerGuard);
      a.moonTrail=null;
      enterRoom(f,a.room+1);if(a.room===2){f.finalBeat=true;f.event('phaseAlert');}
    }
    return;
  }
  if(a.phase!=='cross'){
    if(f.t>=a.until)sendGates(f);
    return;
  }
  if(a.reinforcementAt!=null&&f.t>=a.reinforcementAt)archiveReinforcement(f,a);
  const oldZ=archiveGateZ(a.row);
  a.row.z-=dt*[.123,.133,.149][a.room];
  const gateZ=archiveGateZ(a.row);
  if(gateZ>f.p.z)return;
  const x=crossingX(previousX,f.p.x,previousZ-oldZ,f.p.z-gateZ)??f.p.x;
  const slot=GATE_LANES.findIndex(lane=>Math.abs(lane-x)<=ARCHIVE_HALF);
  if(a.misses-a.missesAtEntry>=2&&x>RETREAT_EDGE){f.finish(false,'書庫は未解読　退避路から離脱',true);return;}
  const correct=slot>=0&&a.row.signs[slot]===archiveAnswer(a);
  a.contact={x:slot<0?x:GATE_LANES[slot],z:gateZ,at:f.t,correct,missed:slot<0};
  a.row=null;
  if(correct){
    a.step++;f.event('gate');f.emit(f.p.x,f.p.z,'#aaffde',18);
    if(a.step>a.bestStep){a.bestStep=a.step;f.score+=350;f.chargeBurst(9);}
    if(a.step===3){
      if(a.room===ARCHIVE_ROOMS.length-1){
        f.secret=true;f.mirrorWing=a.misses===0&&f.charging&&f.charge>=.85;
        if(f.mirrorWing){f.score+=2400;f.emit(f.p.x,f.p.z,'#ffdb9a',36);}
        const result=f.mirrorWing?'反照翼を発見！　次の宙域へ遊撃形態で突入':'星図解読　潮流の近道から補給駅へ先回り';
        if(f.storyEnabled&&f.storyMode==='normal'){
          a.phase='dispatch';a.choiceZ=1.16;a.choiceOpensAt=f.t+4;a.clearReason=result;
          f.hostile=[];f.pendingHits=[];f.enemies=[];f.armor=null;
          f.transmit('作戦管制','左は先制攻撃　連結前の列車を叩ける\n右は補給要請　発艦甲板で修理キット',5.5,{over:true});
        }else f.finish(true,result);
        return;
      }
      passage(f);return;
    }
    signal(f,'封印解除　'+a.step+' / 3',1.6);
  }else{
    a.misses++;if(a.room===1)a.secondRetry=true;f.event('deflect');
    if(slot>=0)a.step=0;
    signal(f,a.misses-a.missesAtEntry>=2?'再挑戦は印の門へ　退避は端の灯へ':slot<0?'門を通過できず　同じ一手をもう一度':'違う印！　この書庫の一手目へ',3);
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
    const count=9+f.extraFanShots*2,speed=f.enemyProjectileSpeed;
    for(let k=0;k<count;k++){
      const lane=k*8/(count-1);
      if(lane>gap+.5&&lane<gap+2.5)continue;
      const angle=(lane-4)*.205;
      f.hostile.push({x:b.x,z:b.z-.09,vx:Math.sin(angle)*.35*speed,vz:-Math.cos(angle)*.26*speed,life:4});
    }
    b.salvoAt=f.t+(4.2+.42*b.nodeIndex)/f.enemyFireRate;
  }
}
export function advanceExpedition(f,dt,previousX,previousZ){
  if(f.sector===3)archiveRun(f,dt,previousX,previousZ);else ringRun(f);
}
