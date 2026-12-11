// Decorative motion uses flight time, so pausing or restoring also pauses the paws.
export const SURFACE_DRIFT=.045;
const clamp=x=>Math.min(1,Math.max(0,x));
function smooth(x){const u=clamp(x);return u*u*(3-2*u);}
const STOP=4.4,DISH_HOLD=3.9;
export const SAND_PERIOD=.88;
const FIRST_SCRAPES=3,LAST_SCRAPES=2,SAND_PAUSE=.40;
const SAND_HOLD=.82+(FIRST_SCRAPES+LAST_SCRAPES)*SAND_PERIOD+SAND_PAUSE+.42;

// Seconds into the current scrape. Both the paw and its spray follow these two runs.
export function sandStrokeTime(time){
  if(time<0)return -1;
  const firstEnd=FIRST_SCRAPES*SAND_PERIOD;
  if(time<firstEnd)return time%SAND_PERIOD;
  const second=time-firstEnd-SAND_PAUSE;
  return second>=0&&second<LAST_SCRAPES*SAND_PERIOD?second%SAND_PERIOD:-1;
}

// Contact times are shared by the forelegs and the grains thrown from them.
function alternatingScrapes(start,count,interval){
  return Array.from({length:count},(_,i)=>({at:start+i*interval,interval,side:i%2?1:-1}));
}
const firstRun=alternatingScrapes(.24,6,.34);
const lastContact=firstRun.at(-1);
const thinkAt=lastContact.at+1.12*lastContact.interval;
const thinkUntil=thinkAt+.76;
const secondRun=alternatingScrapes(thinkUntil+.65*.235,10,.235);
const eagerScrapes=[...firstRun,...secondRun];
const EAGER_HOLD=.82+secondRun.at(-1).at+.72+.42;
function sandHold(w){return w.eagerSand?EAGER_HOLD:SAND_HOLD;}

function eagerSandPose(time){
  const still={reach:0,lift:0};
  const pose={left:still,right:still,sprays:[],think:0};
  pose.think=smooth((time-thinkAt)/.19)*smooth((thinkUntil-time)/.16);
  for(const {at,interval,side} of eagerScrapes){
    const phase=(time-at)/interval;
    if(phase>=-.65&&phase<=1.12){
      // Reach forward in the air, rake backwards at ground level, then gather the paw.
      const reach=.62*smooth((phase+.65)/.65)-1.13*smooth(phase/.58)+.51*smooth((phase-.58)/.54);
      const lift=.30*Math.sin(Math.PI*clamp((phase+.65)/.65))+.15*Math.sin(Math.PI*clamp((phase-.58)/.54));
      pose[side<0?'left':'right']={reach,lift};
    }
    const age=time-at-.29*interval;
    if(age>=0&&age<.66)pose.sprays.push({side,age});
  }
  return pose;
}
const SHOVES=[2.8,5.0,7.25],BREAK_AT=8.32;
const CALLS=[
  ['偵察二番機','本部、とんでもないことが起こった！\n巨大猫が装甲列車を転がして壊した！'],
  ['メインクーン軍・三番機','こっちからも見えた！\nおい、今の撮ったやついるか？'],
  ['メインクーン司令部','全機、いっぺんにしゃべるな！\n……二番機、その映像は残しておけ']
];
const CALL_SECONDS=4.2;
export function planGroundCat(f){
  const w=f.catWalk;
  if(!w||f.lesson||f.t<w.at)return;
  if(w.activity==='sand'&&!w.patchChosen){
    const stopX=w.lane+w.side*1.90*(STOP/14-.5),stopZ=1.55-2.15*STOP/14;
    const ahead=f.nextSurfaceTime-f.t;
    const sites=ahead>=0&&ahead<STOP+sandHold(w)?[...f.ground,...f.surfaceLayout(ahead)]:f.ground;
    const clear=offset=>sites.every(site=>Math.abs(site.x-stopX-offset)>.34||
      Math.abs(site.z-SURFACE_DRIFT*(w.at+STOP-f.t)-stopZ)>.29);
    w.lane+=[0,w.side*.44,-w.side*.44,w.side*.82,-w.side*.82].find(clear)??0;
    w.patchChosen=true;
  }
  if(w.activity!=='toy')return;
  if(w.target===undefined){
    // Only a dish actually on the ground can attract the cat.
    w.target=f.ground.find(g=>g.kind==='radar'&&g.hp>0&&g.z>.53)??null;
    if(w.target){
      w.targetZ=w.target.z+SURFACE_DRIFT*(f.t-w.at);
      w.side=w.target.x>=0?1:-1;
    }
  }
  if(w.target&&w.target.hp<=0&&w.stoppedAt==null)w.stoppedAt=f.t;
}
function extension(time){
  // Look, lift the paw, tap, then draw it back.
  if(time<-.52||time>.36)return 0;
  return smooth((time+.52)/.52)*(1-smooth(time/.36));
}
export function dishReaction(f,site){
  const w=f.catWalk;
  if(w?.target!==site||site.hp<=0)return 0;
  const since=f.t-w.at-STOP-.82;
  if(since<0||since>3.5)return 0;
  const t=since-Math.min(2,Math.floor(since/1.04))*1.04;
  return w.side*Math.sin(t*17)*Math.exp(-4*t)*.70;
}
function shoveDistance(age){
  return SHOVES.reduce((sum,at)=>sum+smooth((age-at)/.92),0);
}
export function reportTrainCat(f){
  const w=f.catWalk;
  if(w?.brokenAt==null)return;
  const index=Math.floor((f.t-w.brokenAt)/CALL_SECONDS);
  if(index<0||index>=CALLS.length||index===w.report)return;
  w.report=index;
  f.transmit(...CALLS[index],CALL_SECONDS,{over:index!==1});
  f.radio.incident=true;
}
export function playWithTrain(f){
  const w=f.catWalk,r=f.rail;
  if(w?.activity!=='train'||f.lesson||!r.engine||r.engine.dead)return false;
  const age=f.t-w.at;
  if(age<0)return false;
  if(!w.approachSide)w.approachSide=r.engine.x<0?1:-1;
  if(age<SHOVES[0])return false;
  const e=r.engine,g=r.gun;
  if(!w.start){
    w.start={x:e.x,z:e.z,gx:g.x,gz:g.z};
    w.side=w.approachSide;r.phase='catPlay';r.volley=null;r.shotUntil=0;
    w.shoves=0;
  }
  const count=SHOVES.filter(at=>age>=at).length;
  if(count>w.shoves){w.shoves=count;f.event('railClack');}
  const roll=shoveDistance(age),gunRoll=shoveDistance(age-.13);
  e.x=w.start.x+w.side*.25*roll;e.z=w.start.z-.074*roll;
  e.catRoll=-w.side*roll*Math.PI*.76;
  e.hp=Math.min(e.hp,Math.max(1,e.max*(1-roll*.30)));
  if(!g.dead){
    g.x=w.start.gx+w.side*.22*gunRoll;g.z=w.start.gz-.065*gunRoll;
    g.catRoll=-w.side*gunRoll*Math.PI*.67;
  }
  if(age>=BREAK_AT){
    for(const car of [e,g])if(!car.dead){
      car.hp=0;car.dead=true;
      f.blasts.push({x:car.x,z:car.z,age:0,large:true});
      f.emit(car.x,car.z,'#ffc184',18);
    }
    w.brokenAt=f.t;f.event('railBreak');
    f.finish(true,'巨大猫が装甲列車を転がして撃破');
    f.endPoint={x:e.x,z:e.z};f.recoveryEnd=f.t+CALLS.length*CALL_SECONDS+.25;
    reportTrainCat(f);
  }
  return true;
}
function trainPose(f,w,age){
  const e=f.rail?.engine;
  if(!e||age>BREAK_AT+3||e.dead&&w.brokenAt==null)return null;
  const side=w.approachSide??(e.x<0?1:-1);
  const exit=Math.max(0,age-BREAK_AT);
  // The car rolls away first. The cat follows it and catches up before the next tap.
  const gap=shoveDistance(age)-shoveDistance(age-.47);
  const entry=(1-smooth(age/2.45))*.99;
  const x=e.x-side*(.32+entry+.25*gap)+side*exit*.66;
  const z=e.z+.024-.12*entry+exit*.16;
  const tap=Math.max(...SHOVES.map(at=>extension(age-at)));
  const moving=clamp(entry*3+gap*2+exit*2);
  return {x,z,heading:side*Math.PI/2,scale:.29,altitude:.025,anchor:e,anchorY:.24,
    blend:smooth(age/2.45)*(1-smooth(exit/1.2)),tap,pawSide:side,stride:age*5,gait:moving,
    bow:.5*(1-moving),scratch:0,dustAge:-1,alpha:Math.min(1,age,3-exit)};
}
export function groundCatPose(f){
  const w=f.catWalk;if(!w||f.lesson)return null;
  const age=f.t-w.at;if(age<0)return null;
  if(w.activity==='train')return trainPose(f,w,age);
  const toy=w.activity==='toy'&&w.target;
  const hold=w.activity==='sand'?sandHold(w):toy?Math.min(DISH_HOLD,Math.max(0,(w.stoppedAt??Infinity)-w.at-STOP)):0;
  const elapsed=age-STOP,paused=Math.min(hold,Math.max(0,elapsed));
  const moving=age-paused,remaining=14-moving;
  if(remaining<=0)return null;
  const rest=smooth(elapsed/.42)*smooth((hold-elapsed)/.42);
  const side=w.side,vx=side*1.90/14,vz=-2.15/14+SURFACE_DRIFT;
  const heading=Math.atan2(vx,vz),scale=.185;
  let x=w.lane+vx*(moving-7),z=1.55+vz*moving-SURFACE_DRIFT*age;
  if(toy){
    const sin=Math.sin(heading),cos=Math.cos(heading);
    x=w.target.x-scale*(side*.25*cos+1.12*sin)+vx*(moving-STOP);
    z=w.targetZ-SURFACE_DRIFT*age-scale*(1.12*cos-side*.25*sin)+vz*(moving-STOP);
  }
  const beat=elapsed-.82;
  const tap=toy?Math.max(...[0,1.04,2.08].map(at=>extension(beat-at)))*rest:0;
  return {x,z,heading,scale,altitude:0,anchor:toy?w.target:null,anchorY:0,
    blend:toy?smooth((age-1)/2)*(1-smooth((elapsed-hold)/2)):0,tap,pawSide:side,
    stride:moving*4.7,gait:1-rest,bow:rest,scratch:w.activity==='sand'?rest:0,
    dustAge:w.activity==='sand'?beat:-1,eager:w.eagerSand&&rest>0?eagerSandPose(beat):null,
    alpha:Math.min(1,age,remaining)};
}
