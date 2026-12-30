import {playWithTrain} from './catwalk.js?v=3.14.0';
import {PILOT_START_Z} from './gates.js?v=3.14.0';

// Sector ids remain stable so earlier difficulty records and direct starts still work.
export const DECK=5;
// Five aircraft may launch in a single wave. The six escort berths count aircraft,
// not waves, and are shared by the deck lights and the final formation.
export const ESCORT_BERTHS=[-.23,.23,-.43,.43,-.63,.63];
export const ESCORT_LAUNCH_Z=.90;
export const ESCORT_FORM_TIME=.55;
export const COMMANDER_HULL={halfWidth:.150,halfDepth:.120,height:.034};
export function commanderDurability(f){return Math.ceil((f.partStrength('node')+14)*1.5);}
export const TIDE=6;
export const RAIL=7;
export const AID_SECONDS=12;
export const AID_EXIT_SECONDS=1.35;
export function wingmanPose(f){
  const a=f.aid;
  if(!a||(!a.arrived&&!a.inbound))return null;
  if(!a.departed)return {x:a.joined?f.p.x+.074:a.x,z:a.joined?f.p.z:a.z,boost:0};
  // Old saves with an already departed wingman have no exit to replay.
  if(!a.exit)return null;
  const u=(f.t-a.exit.at)/AID_EXIT_SECONDS;
  if(u>=1)return null;
  const boost=u*u;
  return {x:a.exit.x+a.exit.side*.16*u*(2-u),z:a.exit.z+.65*boost,boost};
}
const ARCHIVE_REPAIR_CHANCE=.05, FINAL_REPAIR_CHANCE=.25;
const MIRA_PILOT='援護機・ミラの操縦士';
const MIRA_MECHANIC='ミラ整備士・ナミ';
export const TIDE_LENGTH=106;
const TIDE_DEPTH_SCALE=.078;
export function tideGroundDistance(f){
  const departure=f.clearAt==null?0:(f.t-f.clearAt)*.78;
  return (f.tide.distance+departure)*TIDE_DEPTH_SCALE;
}
export function tideExitZ(f){
  return PILOT_START_Z+TIDE_LENGTH*TIDE_DEPTH_SCALE-tideGroundDistance(f);
}
export function tideProgress(f){
  return Math.max(0,Math.min(1,1-(tideExitZ(f)-f.p.z)/(TIDE_LENGTH*TIDE_DEPTH_SCALE)));
}
const TIDE_CENTERS=[-.27,.42,-.43,.49,-.46,.23];
export const OPERATIONS=[
  {name:'紫環突破',start:0,sectors:[0,1]},
  {name:'鏡潮航路',start:2,sectors:[2,3,TIDE,RAIL]},
  {name:'発艦阻止',start:DECK,sectors:[DECK]},
  {name:'環蝕決戦',start:4,sectors:[4]}
];
export function operationOf(sector){return OPERATIONS.findIndex(op=>op.sectors.includes(sector));}
export function phaseOf(f){
  const op=operationOf(f.sector),n=f.run.visited.filter(s=>operationOf(s)===op).length+1;
  return (op+1)+'-'+n;
}
export function newRun(start){
  return {start,visited:[],successes:0,streak:0,longest:0,chart:false,mira:false,pursuit:false};
}
export function nextLeg(f){
  const won=f.state==='clear',run={...f.run,visited:[...f.run.visited,f.sector]};
  if(f.sector===2){
    run.archiveAmbush=Boolean(f.archiveAmbush);
    run.mira=won;
    run.miraRepaired=won&&Boolean(f.ark?.repaired);
  }
  if(f.sector===3){
    run.chart=won&&f.chartUse!=='dispatch';
    run.convoySupplied=won&&f.chartUse==='dispatch';
    run.deckIntel=Boolean(f.deckIntel);
  }
  if(f.sector===RAIL){
    run.deckFuel=Boolean(f.deckFuel||f.ground?.some(g=>g.kind==='fuel'&&g.supply&&g.hp>0));
    run.deckFuelStopped=Boolean(f.deckFuelStopped);
    run.deckRepair=Boolean(f.deckRepair||f.ground?.some(g=>g.kind==='hangar'&&g.supply&&g.hp>0));
    run.deckIntel=Boolean(run.deckIntel||f.deckIntel);
  }
  run.pursuit=Boolean(f.escaped);
  run.successes+=Number(won);
  run.streak=won?run.streak+1:0;
  run.longest=Math.max(run.longest,run.streak);
  const order=[0,1,2,3,...(run.chart?[TIDE,RAIL]:[RAIL,TIDE]),DECK,4];
  const index=order.indexOf(f.sector);
  const next=[...order.slice(index+1),...order.slice(0,index+1)].find(n=>!run.visited.includes(n));
  if(next!==undefined)return {next,run,summary:null};
  const fresh=newRun(0);
  Object.assign(fresh,{streak:run.streak,longest:run.longest,pursuit:run.pursuit});
  return {next:0,run:fresh,summary:run};
}
export function setupOperation(f){
  if(f.sector===DECK)f.deck={wave:0,group:[],next:2,launch:0,spotted:0,disabled:0};
  if(f.sector===TIDE)f.tide={distance:0,push:0,center:0,phase:0,beacon:0};
  if(f.sector===RAIL)f.rail={ambush:f.run.chart,phase:'approach',next:4,convoys:0,fireAt:0,shotX:0,shotUntil:0,gun:null,engine:null,reached:false};
  if(f.run.pursuit)f.pursuit={observer:null,cycle:5,x:0,fire:0,armed:false,over:false};
  if(f.sector===3&&f.run.mira)f.aid={x:.48,z:.40,at:2,end:2+AID_SECONDS,joined:false,hold:0,shot:0,arrived:false};
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function railInstallations(f,advance=0){
  const index=f.surfaceWave,side=index===0?-1:1;
  const sites=index===0
    ?[{kind:'fuel',x:-.54,z:.95+advance,hp:1,flash:0,supply:true}]
    :[{kind:'hangar',x:.57,z:.94+advance,hp:3,flash:0,supply:true}];
  const seed=Math.imul(f.storySeed^(f.storySeed>>>16),0x45d9f3b)>>>0;
  if(seed%10===0&&(seed>>>5)%2===index){
    sites.push({kind:'relay',x:-side*(.35+.16*((seed>>>9)%3)),z:.84+advance,hp:1,flash:0});
  }
  return sites;
}

const CHATTER=[
  {id:'catSand',sender:'輸送班',text:'帰りに猫砂買ってきてって言われてた\n……これ全機に入ってる？',over:true},
  {id:'shift',sender:'整備班',text:'昨日も夜勤だったんだけどな\n今度は休憩室の椅子まで故障した'},
  {id:'catChair',sender:'整備班',text:'うちの猫、今朝また俺の椅子を取ってさ\n寝顔はうちの班でいちばんかわいい'},
  {id:'catFood',sender:'整備班',text:'ウチの子、カリカリは金のスプーンで\nパウチはト◯プバリュのが好きなんだよな'},
  {id:'catWater',sender:'整備班',text:'猫に水飲む機械を買ったんだけどさ\n今日も俺のコップから飲んでた'},
  {id:'catBox',sender:'輸送班',text:'ベッド買ったらすぐ入ってくれたよ\n……ベッドが届いた箱のほうに'},
  {id:'catPhoto',sender:'通信班',text:'司令の端末、待ち受けが猫になってた\nよく見たら副司令の端末も同じ猫'},
  {id:'dogLaundry',sender:'輸送班',text:'靴下が片方ずつなくなると思ったら\n犬の寝床に七枚あった'},
  {id:'birdCall',sender:'通信班',text:'うちのインコが「了解」だけ覚えた\nカゴに戻ってって言っても「了解」'},
  {id:'wrench',sender:'整備班',text:'誰か10ミリのソケット持ってない？\n昨日の予備も今朝の予備も見当たらない',over:true},
  {id:'report',sender:'管制補佐',text:'報告書を短くしろって言われてさ\nどこを削ったか別紙で出せって'},
  {id:'microwave',sender:'通信班',text:'休憩室のレンジ、また順番待ちだよ\n温めてる本人はもう帰ったって'},
  {id:'laundry',sender:'輸送班',text:'帰ったら洗濯物たたんどいてってさ\n今朝干したのも俺なんだけど'},
  {id:'shoppingList',sender:'輸送班',text:'買い物メモに「いつもの」ってある\n食パンか牛乳か、どっちだと思う？',over:true},
];
const CHATTER_FOLLOWUPS=[
  {id:'catSandReply',after:'catSand',sender:'輸送班',text:'この前はどうも\n猫砂は買えたけど銘柄が違うって顔された'},
  {id:'catFoodReply',after:'catFood',sender:'整備班',text:'この前のパウチ、まとめ買いしたんだ\n今日に限ってカリカリしか食べない'},
];
const CAT_SIGHTING={id:'giantCat',sender:'整備班',text:'今の猫、うちのに似てる\nいや、うちのはもう少し脚が長い'};
function quietChatter(f){
  const gift=f.moonGift;
  const cat=gift?.largeCat&&f.t>=gift.end+1.3&&f.t<gift.end+9;
  if(!(cat||(f.sector===TIDE&&f.t>=5&&f.t<15)||(f.rail?.phase==='coupling'&&f.t>=6)))return;
  if(f.chatterChecked||f.radio?.until>f.t||f.hostile.length||operationBurstWindow(f))return;
  f.chatterChecked=true;
  const roll=Math.imul(f.storySeed^(f.storySeed>>>14),0x27d4eb2d)>>>0;
  if(roll%12!==0)return;
  const heard=f.storyMemory?.heard??[];
  const options=[...CHATTER,...CHATTER_FOLLOWUPS.filter(call=>heard.includes(call.after))]
    .filter(call=>!heard.includes(call.id));
  if(!options.length)options.push(...CHATTER);
  const call=cat?CAT_SIGHTING:options[(roll>>>8)%options.length];
  if(f.transmit(call.sender,call.text,6.2,{over:call.over,ambient:true}))f.radio.storyId=call.id;
}

export function updateStory(f){
  if(!f.storyEnabled)return;
  if(f.ark&&f.t>=16&&!f.escortObserver){
    f.escortObserver=f.spawn('observer',.68,.85,{hp:4,max:4,speed:0,shot:Infinity});
    f.transmit('偵察班','右に観測機　書庫側へ報告される前に止められるか？',3.5,{over:true});
  }
  const observer=f.escortObserver;
  if(observer&&!observer.dead){
    observer.x=.68+.12*Math.sin(observer.age*1.9);
    observer.z=.84+Math.max(0,observer.age-4.8)*.20;
    if(observer.age>=6.6){observer.dead=true;f.archiveAmbush=true;}
  }

  if(f.archive?.room===1&&f.archive.phase==='read'&&f.storyMemory?.archiveHint&&!f.archiveHintSent){
    f.archiveHintSent=f.transmit('偵察班','第二書庫は右の石板から読める\n行けそうか？',3.8,{ambient:true,over:true});
  }

  if(f.archive?.welcomed&&f.storyMemory?.recon&&f.t>=8&&!f.reconTarget){
    f.reconTarget=f.spawn('observer',-.66,.77,{hp:5,max:5,speed:0,shot:Infinity});
    f.transmit('偵察班','追加任務の観測端末を発見　左奥だ\n破壊できれば甲板の砲撃順を読める',3.8);
  }
  if(f.reconTarget&&!f.reconClosed){
    if(f.reconTarget.dead){f.deckIntel=true;f.reconClosed=true;}
    else if(f.t>=14){f.reconTarget.dead=true;f.reconClosed=true;}
  }
  quietChatter(f);
}

function deckReinforcement(f){
  const d=f.deck;
  if(d.supplyReported||f.t<5)return;
  if(f.run.deckFuel||f.run.deckFuelStopped||f.run.convoySupplied){
    if(f.radio?.until>f.t)return;
    if(f.run.deckFuel){
      f.transmit('偵察班','鉄路の燃料が甲板に届いた　予備編隊が発艦する',3.6);
      for(const [i,x] of [-.71,0,.71].entries())f.spawn('wing',x,1.04+i*.06,{pattern:'cross',speed:.23,shot:1+i*.27});
    }
    if(!f.run.deckFuel&&f.run.deckFuelStopped)f.transmit('整備班','予備編隊は地上にいる　鉄路で燃料を止めたおかげだ',3.6);
    if(f.run.convoySupplied)d.friendlyDropAt=f.t+(f.run.deckFuel||f.run.deckFuelStopped?4.3:0);
  }
  d.supplyReported=true;
}

function deckSupport(f){
  const d=f.deck,chief=d.commander;
  deckReinforcement(f);
  if(d.friendlyDropAt!=null&&f.t>=d.friendlyDropAt&&!(f.radio?.until>f.t)){
    d.friendlyDropAt=null;f.dropRepair();
    f.transmit('輸送班','星図のおかげで抜けられた　修理キットを落とすよ',3.5);
  }
  if(!f.run.deckRepair||!chief||chief.hp<=0||chief.hp>chief.max*.65||d.repaired)return;
  if(!d.repairDrone){
    d.repairDrone=f.spawn('observer',.70,.98,{hp:5,max:5,speed:0,shot:Infinity,repairDrone:true});
    f.transmit('偵察班','鉄路の整備庫からドローンが来た　接続される前に撃て',4);
  }
  const drone=d.repairDrone;
  if(drone.dead){d.repaired=true;return;}
  const u=clamp(drone.age/4,0,1);
  drone.x=.70+(chief.x-.70)*u;drone.z=.98+(chief.z-.98)*u;
  if(u===1){
    chief.hp=Math.min(chief.max,chief.hp+Math.ceil(chief.max*.20));
    d.repaired=true;drone.dead=true;f.popup('敵の整備が完了　指揮機の耐久が回復',3);
  }
}
function finalMiraRepair(f){
  if(f.sector!==4||!f.run.mira)return;
  if(!f.miraRescueChecked&&f.p.hp===1){
    f.miraRescueChecked=true;
    if(f.miraRepairRoll<FINAL_REPAIR_CHANCE)f.miraFlyby={};
  }
  const rescue=f.miraFlyby;
  if(!rescue||rescue.dropped)return;
  if(rescue.at===undefined){
    if(['lock','fire'].includes(f.boss?.mode))return;
    rescue.at=f.t;rescue.x=f.p.x;rescue.z=f.p.z;rescue.side=f.p.x>.5?-1:1;
    f.transmit(MIRA_PILOT,'間に合いました。修理キットを落とします！',3);
  }else if(f.t-rescue.at>=.55){
    rescue.dropped=true;f.dropRepair(rescue.x,rescue.z);
  }
}
export function updateSupport(f,dt){
  const ship=f.ark;
  if(ship?.repaired&&!ship.namiHeard&&!ship.atExit){
    // Never cut off a warning. If contact ended during the call, thank the pilot instead.
    const message=f.repairingMira?'よし、つながった！　その距離でお願い！':'修復、助かったよ。ありがとう！';
    ship.namiHeard=f.transmit(MIRA_MECHANIC,message,3.2,{ambient:true});
  }
  const a=f.aid;
  // Use the first two seconds for the approach, without spending the support window.
  if(a&&!a.arrived&&f.t<a.end){
    if(a.rendezvousX==null){
      const side=f.p.x>0||f.view==='flank'&&f.p.x>-.25?-1:1;
      a.rendezvousX=f.view==='cockpit'?f.p.x+side*.19:side*.46;
      a.entrySide=side;
    }
    const remaining=clamp(1-f.t/a.at,0,1);
    a.inbound=remaining>0;
    a.x=a.rendezvousX+a.entrySide*.24*remaining*remaining;
    const target=clamp(f.p.z+.075,.18,.60);
    a.z=target-(target+.41)*remaining*remaining;
  }
  if(a&&f.t>=a.at&&f.t<a.end){
    if(!a.arrived){
      a.arrived=true;
      const thanks=f.run.miraRepaired?'さっきの修理のお返しです！':'護衛、ありがとう！';
      f.transmit(MIRA_MECHANIC,thanks+'\n援護機、発進！　翼の灯に並んで',4);
    }
    if(!a.joined){
      // A stable rendezvous for the player to fly to. The wingtip light marks the join point.
      a.z+=(clamp(f.p.z+.045,.12,.72)-a.z)*dt*2;
      a.hold=Math.abs(f.p.x-a.x)<.14&&Math.abs(f.p.z-a.z)<.10?a.hold+dt:0;
      if(a.hold>=.36){a.joined=true;f.event('dock');f.transmit(MIRA_PILOT,'接続完了。正面へ集中射撃！',3);}
    }else{a.x=f.p.x;a.z=f.p.z;}
    if(f.t>=a.shot&&(!a.joined||f.firing)){
      a.shot=f.t+(a.joined?.22:.45);
      const sideTarget=f.enemies.find(e=>e.archiveAmbush&&!e.dead&&e.z>a.z)||f.enemies.filter(e=>!e.dead&&e.z>a.z).sort((x,y)=>Math.abs(y.x-f.p.x)-Math.abs(x.x-f.p.x))[0];
      const vx=a.joined?0:sideTarget?clamp((sideTarget.x-a.x)*1.35/Math.max(.15,sideTarget.z-a.z),-1.2,1.2):-.38*Math.sign(a.x);
      const group={kills:0};
      for(const offset of [-.038,.038])f.shots.push({x:a.x+offset,z:a.z+.05,vx,vz:1.35,kind:'support',damage:a.joined?2.7:1,life:1.3,group,seen:new Set()});
    }
  }else if(a&&a.arrived&&!a.departed){
    const {x,z}=wingmanPose(f);
    a.exit={at:f.t,x,z,side:x>=f.p.x?1:-1};
    a.departed=true;a.joined=false;
    if(f.p.hp<5&&f.miraRepairRoll<ARCHIVE_REPAIR_CHANCE){
      f.dropRepair();f.transmit(MIRA_PILOT,'予備の修理キットです。使ってください！',3);
    }else f.transmit(MIRA_PILOT,'援護終了。ここで離れます。',3);
  }
  finalMiraRepair(f);
  const p=f.pursuit;
  if(!p||p.over)return;
  if(!p.observer&&f.t>=3){
    p.observer=f.spawn('observer',-.50,.86,{hp:7,max:7,speed:0,shot:Infinity});
    f.popup('旗艦の観測機　撃墜で追撃を解除',3);f.event('aim');
  }
  if(!p.observer)return;
  if(p.observer.dead){p.over=true;p.armed=false;p.fire=0;f.popup('観測機撃破　旗艦の追撃終了',3);return;}
  p.observer.x=-.10+Math.sin(f.t*.41)*.63;
  if(f.t>=p.cycle&&!p.armed){p.armed=true;p.x=f.p.x;p.fire=f.t+1.55/f.difficulty.fireRate;f.event('lock');}
  if(p.armed&&f.t>=p.fire){
    if(f.t-p.fire<.42){if(Math.abs(f.p.x-p.x)<.092)f.hurt(1,'salvo');}
    else{p.armed=false;p.cycle=f.t+7.2/f.difficulty.fireRate;}
  }
}
// The aim point stays fixed through both rounds. Destroyed mounts drop out of a live salvo.
function crossfire(f,station,mounts,period,staggered=false){
  if(f.t<(station.jamUntil??0))return;
  const v=station.volley;
  if(!v){
    if(!mounts.length||f.t<(station.volleyAt??2.6))return;
    station.volley={mounts,target:{x:f.p.x,z:f.p.z},fireAt:f.t+1.45*f.difficulty.lockTime,round:0};
    f.event('lock');return;
  }
  const live=v.mounts.filter(m=>!m.body.dead);
  if(!live.length){station.volley=null;station.volleyAt=f.t+1;return;}
  if(f.t<v.fireAt)return;
  const spread=staggered?(f.difficulty.id==='easy'?[-.095,0,.095]:[-.16,-.08,0,.08,.16]):
    v.round===0?f.difficulty.id==='easy'?[0]:[-.078,0,.078]:f.difficulty.id==='hard'?[-.14,0,.14]:[0];
  const firing=staggered&&v.mounts.length>1?v.mounts.filter((m,i)=>i%2===v.round&&!m.body.dead):live;
  for(const {body,offset} of firing){
    const source={x:body.x+offset,z:body.z};
    if(f.extraFanShots){
      const width=Math.max(.075,spread.at(-1))+.09*f.combatPressure;
      f.hostileFan(source,v.target,spread.length+f.extraFanShots,width);
    }else{
      for(const angle of spread)f.hostileShot(source,v.target,angle);
    }
    body.firedAt=f.t;
  }
  if(firing.length){f.event('beam');station.barrageUntil=f.t+(staggered?1.5:.9);}
  if(v.round===0){v.round=1;v.fireAt=f.t+(staggered?.67:.53);return;}
  // After the two volleys, leave time to start a charge before the next warning.
  const rest=staggered?f.difficulty.volleyRest:0;
  station.volley=null;station.volleyAt=f.t+Math.max(rest,period/f.enemyFireRate);
  if(station.phase==='sprint')station.recoilUntil=f.t+3.4*f.difficulty.openingTime;
}
export function disruptOperation(f){
  const station=f.deck||f.rail||f.tide;
  if(!station)return;
  station.volley=null;station.volleyAt=station.jamUntil=f.t+3;station.barrageUntil=0;
  if(f.rail){
    station.shotUntil=0;station.fireAt=Math.max(station.fireAt??0,f.t+3);
    if(station.phase!=='coupling')station.recoilUntil=Math.max(station.recoilUntil||0,f.t+3);
  }
  f.event('jam');
}
export function operationBurstWindow(f){
  const station=f.rail||f.deck;
  return Boolean(station&&(station.volley||station.shotUntil>f.t||station.barrageUntil>f.t));
}
function deckFlight(f){
  const d=f.deck;
  if(f.storyEnabled)deckSupport(f);
  // Advancing onto the second apron brings a fresh pair of batteries into range.
  const line=d.wave>=4?2:1;
  if(f.t>=1.3&&d.line!==line){
    for(const gun of d.batteries||[])gun.dead=true;
    d.line=line;d.volley=null;d.volleyAt=f.t+(line===1?1.4:1.9)-.75*f.combatPressure;
    const hp=Math.ceil(f.partStrength('node')*.58);
    d.batteries=[-1,1].map(side=>f.spawn('deckFlak',side*(line===1?.74:.65),line===1?.74:.69,
      {onDeck:true,hp,max:hp,speed:0,shot:Infinity}));
    if(line===2)f.popup('第2甲板　両舷の砲座が起動',3);
  }
  const live=d.group.filter(e=>!e.dead&&e.z>-.10);
  if(d.commander){
    const chief=d.commander;
    if(chief.dead){f.finish(true,'指揮機撃破　発艦阻止成功');return;}
    chief.x=.40*Math.sin(chief.age*.75);
    chief.z=.85+Math.max(0,f.t-(d.departAt-3))*.09;
    // Already-airborne escorts in older checkpoints have no launch timestamp.
    const u=d.escortLaunchAt==null?1:clamp((f.t-d.escortLaunchAt)/ESCORT_FORM_TIME,0,1);
    const rise=u*u*(3-2*u);
    for(const [i,w] of d.escorts.entries()){
      w.x=chief.x+(i%2?1:-1)*(.23+.14*Math.floor(i/2));w.z=chief.z-.17-.04*Math.floor(i/2);
      if(u<1){
        w.x=ESCORT_BERTHS[i]+(w.x-ESCORT_BERTHS[i])*rise;
        w.z=ESCORT_LAUNCH_Z+(w.z-ESCORT_LAUNCH_Z)*rise;
      }
      if(!w.dead&&f.t>=w.nextFire&&f.t>=(d.jamUntil??0)){
        f.hostileFan(w,f.p,1+f.extraFanShots,.16);w.nextFire=f.t+3.5/f.enemyFireRate;
      }
    }
    if(f.t>=d.departAt){f.finish(false,'指揮機が発艦　任務失敗',true);return;}
  }
  const mounts=(d.batteries||[]).filter(e=>!e.dead).map(body=>({body,offset:0}));
  if(d.commander)mounts.push({body:d.commander,offset:0});
  if(f.storyEnabled&&f.run.deckIntel&&!d.intelUsed&&mounts.length>=2&&!d.volley&&f.t>=d.volleyAt-1.1){
    const first=mounts[0].body.x<0?'左':'右';
    d.intelUsed=f.transmit('偵察班','通信記録を照合　最初に撃つ砲座は'+first+'側だ',3);
  }
  crossfire(f,d,mounts,d.commander?2.75:d.line===2?3.35:4.15,true);
  if(d.commander)return;
  const leader=d.group[0];
  // Keep the departing lights through the short gap after the last explosion.
  if(d.group.length){
    d.lanes??=d.group.map(e=>({x:e.base,offAt:e.dead||!e.onDeck?0:null})); // earlier save
    for(const [i,e] of d.group.entries())if(e.dead||!e.onDeck)d.lanes[i].offAt??=f.t;
  }
  if(leader?.dead&&leader.onDeck&&!leader.counted){leader.counted=true;d.disabled++;f.event('break');}
  if(d.group.length&&live.length===0){d.group=[];d.next=f.t+1.8;}
  if(!d.group.length&&f.t>=d.next){
    if(d.wave===6){
      const hull=commanderDurability(f);
      d.commander=f.spawn('commander',0,.85,{onDeck:true,hp:hull,max:hull,speed:0,shot:Infinity});
      d.departAt=f.t+19/f.difficulty.fireRate;d.escorts=[];d.escortLaunchAt=f.t;
      for(let i=0;i<Math.min(ESCORT_BERTHS.length,d.escaped||0);i++){
        d.escorts.push(f.spawn('wing',ESCORT_BERTHS[i],ESCORT_LAUNCH_Z,{onDeck:true,hp:3,max:3,nextFire:f.t+1+i*.41}));
      }
      f.popup('指揮機が始動　離陸前に仕留めろ',4);f.event('phaseAlert');return;
    }
    const n=d.wave++,base=[-.47,.22,0,.49,-.26,0][n%6],side=n%2?1:-1;
    const hp=Math.ceil(f.partStrength('node')*.34);
    const leader=f.spawn('wing',base,.81,{speed:0,shot:Infinity,hp,max:hp,leader:true,onDeck:true});
    d.group=[leader];d.spotted=n+1;d.launch=f.t+5.8/f.difficulty.fireRate;
    for(let i=1;i<=4;i++){
      const x=clamp(base+(n%3===1?side*.11*i:(i%2?1:-1)*Math.ceil(i/2)*.14),-.87,.87);
      d.group.push(f.spawn('scout',x,.83+(n%3===1?i*.045:Math.ceil(i/2)*.058),{command:leader,onDeck:true,speed:0,shot:Infinity}));
    }
    d.lanes=d.group.map(e=>({x:e.base}));
    if(d.wave===1)f.popup('金の隊長機を狙え　両脇の砲座は破壊可能',4);
    f.event('deckReady');return;
  }
  if(!live.length)return;
  if(f.t>=d.launch&&!(leader?.dead&&leader.onDeck)&&live.some(e=>e.onDeck)){
    d.escaped=(d.escaped||0)+live.length;
    for(const lane of d.lanes)lane.offAt??=f.t;
    for(const e of live){e.onDeck=false;e.speed=.21;e.pattern='v';e.shot=.6;}
    f.event('beam');
  }
}
const tideSection=u=>Math.min(TIDE_CENTERS.length-1,Math.floor(u.distance/18));
export function applyTideCurrent(f,dt){
  const u=f.tide,section=tideSection(u),clock=u.distance-section*18;
  const start=TIDE_CENTERS[Math.max(0,section-1)],end=TIDE_CENTERS[section];
  const blend=Math.min(1,clock/4);
  u.center=start+(end-start)*blend*blend*(3-2*blend);
  u.phase=section;u.width=section<2?.32:.26;u.direction=section%2?-1:1;
  u.inStream=Math.abs(f.p.x-u.center)<u.width;
  const current=f.difficulty.id==='easy'?.76:f.difficulty.id==='hard'?1.15:1;
  u.push=u.direction*(u.inStream?.56:.39)*current;
  f.p.x=clamp(f.p.x+u.push*dt,-.94,.94);
}

function tideFlight(f,dt){
  const u=f.tide,section=tideSection(u);
  if(u.defenseSection!==section){
    for(const gun of u.guns??[])gun.dead=true;
    const sides=section===0?[1]:section===1?[-1]:[-1,1];
    const hp=Math.ceil(f.partStrength('node')*.52);
    u.guns=sides.map(side=>f.spawn('tideFlak',side*.79,side===1?.78:.90,{hp,max:hp,speed:0}));
    u.defenseSection=section;u.volley=null;u.volleyAt=f.t+(section===0?2.8:1.7);
    if(section===0)f.popup('青い帯で加速　流される向きと逆に舵を保て',4);
    if(section===2)f.popup('左右の砲台が斉射　壊した側の弾が止まる',4);
    if(section===5){f.popup('出口の防衛線　赤い照準を外して突破',4);f.event('phaseAlert');}
  }
  applyTideCurrent(f,dt);
  u.distance+=dt*(u.inStream?1.88:.78);

  if(f.t>=f.nextWave){
    if(u.waveMine){
      for(const offset of [-.19,0,.19])
        f.spawn('mine',clamp(u.center+offset,-.74,.74),1.06+Math.abs(offset)*.20,{speed:.15});
    }else{
      for(const side of [-1,1]){
        const x=clamp(u.center+side*.34,-.84,.84);
        f.spawn('wing',x,1.01+(side===u.direction?.13:0),{pattern:'curve',phase:side*1.05,speed:.26,shot:.75});
      }
    }
    u.waveMine=!u.waveMine;
    f.nextWave=f.t+(section<2?6.6:5.0)/f.difficulty.fireRate;
  }
  crossfire(f,u,u.guns.filter(gun=>!gun.dead).map(body=>({body,offset:0})),section<2?4.5:section<5?3.65:2.85);
  if(section>u.beacon){u.beacon=section;f.chargeBurst(9);f.event('gate');}
  if(f.p.z>=tideExitZ(f))f.finish(true,'潮流回廊を突破　出口ビーコン通過');
}
function railFlight(f){
  const r=f.rail;
  if(r.phase==='approach'&&f.t>=2){
    r.phase=r.ambush?'coupling':'chase';r.deadline=f.t+(r.ambush?16:0);
    const armor=f.partStrength('node');
    r.engine=f.spawn('engine',.23,.95,{hp:armor+40,max:armor+40,speed:0,shot:Infinity});
    r.gun=f.spawn('railgun',r.ambush?-.82:.23,.68,{hp:armor+10,max:armor+10,speed:0,shot:Infinity});
    r.fireAt=f.t+(r.ambush?17:1.45);r.shotUntil=0;r.next=f.t+(r.ambush?18:7);r.volleyAt=f.t+2.6;r.exitAt=104;
    f.popup(r.ambush?'駅で連結中　露出した砲車を先に壊せ':'砲車を壊すか、砲撃直後の機関車を狙え',4);
    f.event(r.ambush?'railQuiet':'railClack');
  }
  if(!r.engine)return;
  const e=r.engine,g=r.gun;
  if(e.dead){f.finish(true,'機関車停止　'+(r.prevented?'補給駅に先回り':'装甲列車を捕捉'));return;}
  if(playWithTrain(f))return;
  if(f.t>=(r.exitAt??104)){f.finish(false,'装甲列車がトンネルへ離脱',true);return;}
  if(g.dead&&!r.gunBroken){
    r.gunBroken=true;r.prevented=r.phase==='coupling';f.event('railBreak');
    if(r.phase!=='sprint')f.popup(r.prevented?'連結阻止　機関車を直接狙える！':'列車砲を破壊　機関車が露出',2.8);
    r.shotUntil=0;
  }
  if(r.phase==='chase'&&e.hp<=e.max*.5){
    r.phase='sprint';r.sprintAt=f.t;r.sprintX=e.x;r.sprintGunZ=g.z;r.ventSide=-1;
    r.exitAt=Math.min(104,f.t+36*f.difficulty.openingTime);
    r.shotUntil=0;r.volley=null;r.volleyAt=f.t+1.4;r.recoilUntil=0;
    f.event('break');f.popup('機関車が単独逃走！　斉射後に点灯した放熱口を狙え',4);
  }
  if(r.phase==='sprint'){
    const age=f.t-r.sprintAt;
    e.x=r.sprintX*Math.exp(-age)+.58*Math.sin(age*.46);e.z=.91;
    if(!g.dead)g.z=r.sprintGunZ-age*.26;
  }else if(r.phase==='coupling'){
    e.x=.16+.17*Math.sin(f.t*.25);g.x=e.x-.96*clamp((r.deadline-f.t)/14,0,1);
    if(f.t>=r.deadline||g.dead){r.phase='chase';r.next=f.t+4;if(!g.dead){f.event('dock');f.popup('連結完了　列車が動き出す',2.5);}}
  }else{
    e.x=.54*Math.sin((f.t-2)*.205);e.z=.86+.035*Math.cos(f.t*.34);
    g.x=.54*Math.sin((f.t-2)*.205-.42);g.z=e.z-.24;
    if(!g.dead&&f.t>=r.fireAt&&f.t>=(r.jamUntil??0)){
      r.shotX=f.p.x;r.shotZ=f.p.z;r.shotUntil=f.t+1.6*f.difficulty.lockTime;r.fireAt=f.t+6.7/f.enemyFireRate;f.event('lock');
    }
    if(!g.dead&&r.shotUntil>0&&f.t>=r.shotUntil){
      const half=f.difficulty.id==='easy'?2:3;
      f.hostileFan(g,{x:r.shotX,z:r.shotZ??f.p.z},2*half+1+f.extraFanShots,half*.10+.08*f.combatPressure);
      f.event('beam');r.shotUntil=0;r.barrageUntil=f.t+1.5;r.recoilUntil=f.t+2.8*f.difficulty.openingTime;
    }
    if(f.t>=r.next){f.formation();r.next=f.t+7.5; r.convoys++;}
  }
  const sides=r.phase==='sprint'?[-.105,.105]:[(Math.floor(f.t/5)%2?1:-1)*.105];
  crossfire(f,r,sides.map(offset=>({body:e,offset})),r.phase==='sprint'?4.8:6.4,r.phase==='sprint');
}
export function advanceOperation(f,dt){
  if(f.sector===RAIL)railFlight(f);
  else if(f.sector===TIDE)tideFlight(f,dt);
  else deckFlight(f);
}
