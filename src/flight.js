import {SURFACE_DRIFT,planGroundCat,reportTrainCat} from './catwalk.js?v=3.14.1';
import {FLIGHT_EDGE,PILOT_START_Z,RELAY_HALF,crossingX} from './gates.js?v=3.14.1';
import {advanceExpedition,startArchive,giantCatPosition,moonCatPose,moonCatPaw,pawCueTime,PAW_EARLY,PAW_LATE} from './expedition.js?v=3.14.1';
import {COMMANDER_HULL,DECK,newRun,setupOperation,applyTideCurrent,advanceOperation,updateSupport,disruptOperation,railInstallations,updateStory} from './campaign.js?v=3.14.1';
export const VERSION = '3.14.1';
export const DIFFICULTIES = [
  {id:'easy',name:'Easy',fireRate:1,projectileSpeed:1,lockTime:1,openingTime:1,escapeTime:90,nodeHP:22,plateHP:22,
    fireGain:.50,projectileGain:.24,fanPairsAt:[.46],volleyRest:2.6},
  {id:'normal',name:'Normal',fireRate:1.26,projectileSpeed:1.15,lockTime:.88,openingTime:.95,escapeTime:82,nodeHP:30,plateHP:28,
    fireGain:.72,projectileGain:.21,fanPairsAt:[.46],volleyRest:2.2},
  {id:'hard',name:'Hard',fireRate:1.48,projectileSpeed:1.29,lockTime:.76,openingTime:.88,escapeTime:72,nodeHP:36,plateHP:34,
    fireGain:.83,projectileGain:.18,fanPairsAt:[.30,.75],volleyRest:0}
];
export function difficultyFor(id){return DIFFICULTIES.find(level=>level.id===id)||DIFFICULTIES[1];}
export const ESCORT_TIME = 112;
export const WALL_HALF_DEPTH=.014;
export const WALL_SCROLL_SPEED=.145;
export const HULL_MAX=5;
export const BOMB_LOCK={x:.105,z:.075};
export const MINE_BLAST={x:.42,z:.20};
export const TRAIN_VENT_OFFSET=.103;
export const PILOT_BULLET_BOX={halfWidth:.045,halfDepth:.026};
export const BURST_UNIT=100;
export const BURST_MAX=2;
const MIN_FLIGHT_Z=.065;
export const FLAGSHIP_APPROACH=86;
const CORE_APPROACH=[10,42,76];
const FORGE_SECOND_MAZE=4;
const SURFACE_TIMES=[[3,22,40,55,71],[1,16,34,54,69],[8,30,52,74,92],[],[3,24]];

export const RADAR_REINFORCEMENT_DELAY=2.5;
export const SWEEP_RANGE={x:.75,z:.48};
export const EXIT_BOOST_TIME={mira:2.4,pilot:1.45};
export function exitBoostProgress(f,exitTime=0){
  if(f.clearAt==null||f.state!=='clear')return null;
  const elapsed=Math.max(0,f.t-f.clearAt);
  if(f.ark?.hp>0)return {kind:'mira',progress:Math.min(1,elapsed/EXIT_BOOST_TIME.mira)};
  if(f.tide){
    const recovery=f.recoveryEnd-f.clearAt;
    return {kind:'pilot',progress:Math.min(1,(Math.min(elapsed,recovery)+exitTime)/(recovery+EXIT_BOOST_TIME.pilot))};
  }
  return null;
}
export const EFFECT_TIME = {form:12, scan:5, alert:8, stars:8, chain:2.35};
export const STAR_POINTS=125;
const ECHO_WARNING_SECONDS=3;
export const BRIEFING_TIME=4;
export const SECTORS = [
  {id:'vesper-ring', boss:true, name:'紫環の外縁', en:'VESPER RING', type:'迎撃', order:'旗艦ヴェスパーを撃破せよ',goal:'金色の隊長機を先に落とすと、僚機が連鎖爆発。敵編隊を突破して旗艦ヴェスパーへ。', color:'#9c97ff'},
  {id:'cinder-forge', name:'熔星の鋳造炉', en:'CINDER FORGE', type:'施設攻略', order:'炉心3基を停止せよ',goal:'隔壁の切れ目を抜けて炉心3基を停止。左右の冷却弁を撃てば、装甲をこじ開けられる。', color:'#ffa369'},
  {id:'azure-vault', name:'蒼晶の回廊', en:'AZURE VAULT', type:'護衛', order:'輸送船ミラを護衛せよ',goal:'ミラが約'+ESCORT_TIME+'秒で出口ゲートに到達する。船体を守り、ゲート通過を見届けよう。', color:'#79eee3'},
  {id:'mirror-archive',name:'鏡潮の書庫',en:'MIRROR ARCHIVE',type:'碑文解読',order:'三つの書庫を解読せよ',goal:'三つの書庫を突破する。欠けた印、鏡文字、二つの影を読み解き、守備隊をかわして門を選ぼう。',color:'#7ef5d9'},
  {id:'eclipse-crown',boss:true,name:'環蝕の天蓋',en:'ECLIPSE CROWN',type:'超大型決戦',order:'環蝕機アステリオンを撃破せよ',goal:'軌道都市を抜け、三重の環をまとう環蝕機アステリオンと決戦。',color:'#ffb56d'},
  {id:'vector-slip',name:'黎明の発艦甲板',en:'DAWN SLIPWAY',type:'発艦阻止',order:'指揮機の発艦を阻止せよ',goal:'両側の砲座が狙う。砲座を壊して射線を減らすか、先に金色の隊長機を撃つ。最後に指揮機の発艦を止めろ。',color:'#ffc98c'},
  {id:'tidal-pass',name:'潮流回廊',en:'TIDAL PASS',type:'潮流航行',order:'出口ビーコンを通過せよ',goal:'青い順流で加速。横流れと砲台の斉射をかわし、出口ビーコンまで飛べ。',color:'#83eee7'},
  {id:'iron-meridian',name:'薄明の鉄路',en:'IRON MERIDIAN',type:'装甲列車',order:'機関車を止めよ',goal:'砲車を壊すか、発射直後の機関車を狙う。機関車が単独で逃げ始めたら、斉射をかわして光る放熱口を順に撃て。',color:'#f5ad86'}
];
export const VIEWS = [
  {id:'orbit', name:'Top-Down', detail:'上から編隊と弾の隙間を読む'},
  {id:'dive', name:'Chase', detail:'後方から遠近を読み、奥へ飛ぶ'},
  {id:'flank', name:'Side', detail:'横から高低差を読み、右へ飛ぶ'},
  {id:'cockpit',name:'Cockpit',detail:'機首から敵を捉え、後方はレーダーで読む'}
];
export const ARMS = [
  {id:'fan', name:'Wide', detail:'扇状の3連射。横に広がった編隊に強い。'},
  {id:'lance', name:'Lance', detail:'一直線の貫通光線。敵が重なる瞬間を狙う。'},
  {id:'seek', name:'Seeker', detail:'敵を追う双発弾。回避や護衛に集中できる。'}
];
export const UPGRADES = ['加速','ミサイル','主砲強化','分身機','シールド'];
const GEAR_FIELDS=['speed','missile','power','option'];
const clamp = (n,l,h)=>Math.max(l,Math.min(h,n));
// Clip the ship's motion to the wall's depth before checking either solid panel.
function touchesWall(wall,x0,z0,x1,z1){
  const depth=WALL_HALF_DEPTH;
  if(Math.min(z0,z1)>depth||Math.max(z0,z1)<-depth)return false;
  const dz=z1-z0;
  let enter=0,exit=1;
  if(dz!==0){
    const a=(-depth-z0)/dz,b=(depth-z0)/dz;
    enter=Math.max(0,Math.min(a,b));exit=Math.min(1,Math.max(a,b));
  }
  const dx=x1-x0,lo=Math.min(x0+dx*enter,x0+dx*exit),hi=Math.max(x0+dx*enter,x0+dx*exit);
  const half=wall.width/2;
  return lo<=wall.gap-half||hi>=wall.gap+half;
}
// Find when the moving ship is inside each axis of the wall, including its scroll.
function wallAxis(start,end,half){
  if(start===end)return Math.abs(start)<=half?[-Infinity,Infinity]:[Infinity,-Infinity];
  const a=(-half-start)/(end-start),b=(half-start)/(end-start);
  return [Math.min(a,b),Math.max(a,b)];
}
function blockLengthwiseWall(wall,p,previousX,previousZ,drift,forwardLimit){
  const x=previousX-wall.x,z=previousZ-wall.z;
  wall.z-=drift;
  const [inX,outX]=wallAxis(x,p.x-wall.x,wall.halfWidth);
  const [inZ,outZ]=wallAxis(z,p.z-wall.z,wall.halfDepth);
  const contact=Math.max(inX,inZ,0)<=Math.min(outX,outZ,1);
  const first=contact&&!wall.touching;
  wall.touching=contact;
  if(!contact)return false;
  const gap=.00001;
  const front=wall.z+(z<0?-1:1)*(wall.halfDepth+gap);
  // Along a face, retain the component parallel to it. At the field limit,
  // the advancing end can only ease the ship out to the nearest side.
  if(inZ>inX&&Math.abs(z)>=wall.halfDepth&&front>=MIN_FLIGHT_Z&&front<=forwardLimit)p.z=front;
  else p.x=wall.x+(x<=0?-1:1)*(wall.halfWidth+gap);
  return first;
}
const near = (a,b,x,z)=>Math.abs(a.x-b.x)<x && Math.abs(a.z-b.z)<z;
function random(seed) {
  let state=seed>>>0;
  const next=()=>{state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296;};
  next.state=()=>state;next.restore=value=>{state=value>>>0;};return next;
}
function forgeMaze(seed,lap){
  const rng=random(seed^0x16c6b8c5);
  const turns=lap>1?2:1;
  let side=rng()<.5?-1:1;
  let depth=1.31+rng()*.10;
  let lane=side*(.41+rng()*.12);
  const gate=(gap,z,label)=>({gap,z,width:.64,label,touching:false});
  const walls=[gate(lane,depth,'入口')],route=[[lane,depth-.20]];
  for(let turn=0;turn<turns;turn++){
    const length=.32+rng()*.10;
    walls.push({x:(rng()-.5)*.09,z:depth+length/2,halfWidth:.053,halfDepth:length/2,touching:false});
    const end=depth+length;
    route.push([lane,end+.025]);
    side=-side;lane=side*(.41+rng()*.12);
    depth=end+.36+rng()*.08;
    walls.push(gate(lane,depth,turn===turns-1?'出口':'通過口'));
    route.push([lane,depth-.075]);
  }
  route.push([lane,depth+.07]);
  return {walls,route};
}
export class Flight {
  constructor(sector=0, view='orbit', arm='fan', lap=1, seed=Date.now(), carry=null, difficultyId='normal') {
    this.difficulty=difficultyFor(difficultyId);
    this.sector=sector; this.view=view; this.arm=arm; this.lap=lap;
    this.rng=random(seed);this.fxRng=random(seed^5003);this.runeRng=random(seed^0x6b77);
    this.storySeed=seed>>>0;
    // Scenery has its own roll so a sighting never shifts waves or puzzle rewards.
    const scenery=random(seed^Math.imul(sector+1,0x751ce629));
    this.catWalk=(sector===0||sector===2)&&scenery()<1/12
      ?{at:14+scenery()*22,side:scenery()<.5?-1:1,lane:(scenery()-.5)*.48,activity:['stroll','sand','toy'][Math.floor(scenery()*3)]}:null;
    if(this.catWalk?.activity==='sand'&&scenery()<.5)this.catWalk.eagerSand=true;
    if(sector===7&&scenery()<1/128)this.catWalk={at:18+scenery()*10,activity:'train'};
    this.miraRepairRoll=random(seed^Math.imul(sector+1,0x9e3779b1))();
    this.t=0; this.frame=0;this.briefingRemaining=0;this.briefingElapsed=0;this.bank=0;this.pitch=0; this.state='flying'; this.id=0;
    this.previousScore=carry?.score??0;this.run=carry?.run||newRun(sector);
    this.p={x:0,z:PILOT_START_Z,hp:carry?.hp??HULL_MAX,inv:2.3,invSpan:2.3,shield:carry?.shield||0};
    if(carry?.hullGain>0)this.hullRepair={at:0,amount:carry.hullGain};
    this.gear={speed:0,missile:0,power:0,option:0,...carry?.gear};
    this.slot=carry?.slot??-1; this.cool=0;this.energy=clamp(carry?.energy??0,0,BURST_UNIT*BURST_MAX);this.burstFx=0;this.fire=0;this.missile=0;
    this.armor=null;this.raids=0;this.hitsTaken=0;this.wallContacts=0;this.burstsUsed=0;this.counters=0;this.grazes=0;this.counterFx=0;
    this.ranks={fan:1,lance:1,seek:1,...carry?.ranks};this.charging=false;this.charge=0;this.chargeGlow=0;
    this.score=0;this.kills=0;this.streak=0;this.comboTime=0;this.bestCombo=0;this.damage=0;
    this.enemies=[];this.shots=[];this.hostile=[];this.items=[];this.walls=[];this.spark=[];this.blasts=[];this.pendingHits=[];
    this.wave=0;this.nextWave=1.5;this.wallN=0;this.runeN=0;this.runes=0;
    this.secret=false;this.echoEnd=0;this.cores=0;this.nextCore=18;this.boss=null;this.finalBeat=false;
    this.ark=sector===2?{x:0,z:.39,hp:8,max:8,inv:0,guard:0}:null;
    this.impact=null;this.endPoint=null;
    this.autoFire=true;this.fireHeld=false;
    this.lastEquip=null;this.formEnd=carry?.mirrorWing?EFFECT_TIME.form:0;this.alertEnd=0;this.alertSource=null;this.links=[];
    this.ground=[];this.bombs=[];this.surfaceWave=0;this.bombReady=0;
    this.bossEntered=null;
    if(sector===1){
      this.nextCore=CORE_APPROACH[0];
      this.forgeMaze=forgeMaze(seed,lap);
      this.secondForgeMaze=forgeMaze(seed^0x58da6e47,lap);
    }
    if(sector===3)startArchive(this);
    setupOperation(this);
    this.torpedoWaves=0;
    this.events=[];this.notice='';this.noticeTime=0;this.popup('自動射撃開始',2);
  }
  get recovering(){return this.state==='clear' && this.t < this.recoveryEnd;}
  get controllable(){return this.state==='flying' || this.recovering;}
  get firing(){return (this.autoFire||this.fireHeld)&&!this.charging;}
  get combatPressure(){
    if(this.lesson||this.attract)return 0;
    const {speed,missile,power,option}=this.gear;
    const rank=this.ranks[this.arm]-1;
    return clamp((rank*1.2+speed*.45+missile*.85+power+option+this.p.shield*.30)/10.8,0,1);
  }
  get enemyFireRate(){return this.difficulty.fireRate*(1+this.difficulty.fireGain*this.combatPressure);}
  get enemyProjectileSpeed(){return this.difficulty.projectileSpeed*(1+this.difficulty.projectileGain*this.combatPressure);}
  get burstStock(){return Math.floor(this.energy/BURST_UNIT);}
  get burstPercent(){return Math.floor(100*(this.energy%BURST_UNIT)/BURST_UNIT);}
  get transformed(){return this.t<this.formEnd;}
  get maxHull(){return HULL_MAX;}
  get radarAlert(){return this.t<this.alertEnd;}
  get echoActive(){return this.t<this.echoEnd;}
  get echoSeconds(){return Math.max(0,Math.ceil(this.echoEnd-this.t));}
  get echoWarning(){return this.echoActive&&this.echoSeconds<=ECHO_WARNING_SECONDS;}
  planSighting(attempt){
    if(!attempt||this.sector!==0&&this.sector!==2)return;
    const chance=[.15,.25,.40,.60,.80][Math.min(4,attempt-1)];
    const roll=random(this.storySeed^Math.imul(this.sector+1,0x751ce629));
    // Only promote misses to a walk. Rare behaviours use the original roll.
    if(roll()<chance&&!this.catWalk)
      this.catWalk={at:12+roll()*6,side:roll()<.5?-1:1,lane:(roll()-.5)*.48,activity:'stroll'};
    this.catHint=attempt===1;
  }
  addPoints(category,amount){
    this.points??={};
    this.points[category]=(this.points[category]||0)+amount;
    this.score+=amount;
  }
  get escapeEnd(){return this.retreatAt??ESCORT_TIME;}
  get escortProgress(){return Math.min(1,this.t/this.escapeEnd);}
  get repairingMira(){
    return this.state==='flying'&&!!this.ark&&this.ark.hp>0&&this.ark.hp<this.ark.max&&near(this.ark,this.p,.24,.14);
  }
  get exitGate(){return {x:0,z:this.arkLost?Math.max(.46,.84-.047*Math.max(0,this.t-this.escapeEnd+8)):.79};}
  lockedGround(sight,sites=this.ground){return sites.some(g=>g.hp>0&&near(g,sight,BOMB_LOCK.x,BOMB_LOCK.z));}
  get bombSight(){return {x:this.p.x,z:Math.min(1,this.p.z+.25)};}
  popup(s,time=3){this.notice=s;this.noticeTime=time;}
  transmit(sender,message,duration=4,{over=false,ambient=false}={}){
    if(ambient&&this.radio?.until>this.t)return false;
    this.radio={sender,message,over,at:this.t,until:this.t+duration};this.event('radio');
    return true;
  }
  event(k){this.events.push(k);}
  cycleView(){this.setView(VIEWS[(VIEWS.findIndex(v=>v.id===this.view)+1)%VIEWS.length].id);}
  setView(v){if(v!==this.view&&VIEWS.some(x=>x.id===v)){this.oldView=this.view;this.view=v;this.shiftAt=this.t-(this.briefingRemaining>0?.42:0);this.event('shift');}}
  emit(x,z,color,n=9){for(let i=0;i<n;i++)this.spark.push({x,z,vx:(this.fxRng()-.5)*.7,vz:(this.fxRng()-.5)*.34,life:.27+this.fxRng()*.36,color});}
  capsule(x,z){this.items.push({x,z,type:'cap',life:12});}
  dropRepair(x=this.p.x,z=this.p.z){
    const side=x>.5?-1:1;
    this.items.push({x:clamp(x+side*.14,-.80,.80),z:z+.20,type:'repair',life:6});
  }
  beginCharge(){if(this.state==='flying'&&!this.charging){this.charging=true;this.charge=0;}}
  cancelCharge(){this.charging=false;this.charge=0;}
  get pawCue(){
    const g=this.moonGift;
    if(g?.kind!=='cat'||g.pawFiredAt!=null||this.t>=g.end)return '';
    const cue=pawCueTime(g);
    if(this.t>cue+PAW_LATE)return '';
    if(this.t>=cue-PAW_EARLY)return 'ready';
    return this.t>=cue-1.6?'prepare':'';
  }
  releaseCharge(){
    if(!this.charging)return;
    const amount=this.charge;this.cancelCharge();if(amount<.22||this.state!=='flying')return;
    const grade=amount>=1.65?3:amount>=.85?2:1;
    const group={kills:0};
    this.shots.push({x:this.p.x,z:this.p.z+.045,vx:0,vz:1.85,kind:'charge',grade,damage:[0,4,9,18][grade],
      group,seen:new Set(),life:1.2});
    this.chargeGlow=grade*.085;this.event(grade===3?'chargeFull':'chargeFire');
    if(this.pawCue==='ready'){
      const g=this.moonGift,cat=moonCatPose(this);
      const left=moonCatPaw(-1,cat),right=moonCatPaw(1,cat);
      // When the paws have passed the far edge, form the ring inside the playable lane.
      const z=Math.min(.85,cat.z+(left.z+right.z)*.5*cat.scale);
      const ring=this.pulse(cat.x,z,0,'pawRing',4+2*grade,group);
      ring.vz=.78;ring.life=1.5;ring.at=this.t;ring.radius=.17;
      ring.launchZ=z;ring.launchHeight=cat.rise+(left.y+right.y)*.5*cat.scale;
      ring.catOrigin={x:cat.x,z:cat.z,lift:cat.lift};
      g.pawFiredAt=this.t;
      this.event('pawLink');
    }
  }
  chip(id){
    if(this.protectGun&&this.ranks[id]<this.ranks[this.arm]){
      this.ranks[id]++;
      this.popup('予備強化　'+ARMS.find(a=>a.id===id).name+' Lv.'+this.ranks[id],2);
      this.event('pickup');return;
    }
    if(this.arm===id)this.ranks[id]=Math.min(4,this.ranks[id]+1);
    this.arm=id;const weapon=ARMS.find(a=>a.id===id);this.popup(weapon.name+' Lv.'+this.ranks[id],2.2);this.event('pickup');
  }
  equipmentLevel(slot){return slot===4?this.p.shield:this.gear[GEAR_FIELDS[slot]]??0;}
  equipmentFull(slot=this.slot){return this.equipmentLevel(slot)>=2;}
  nextSortie(){
    const hullGain=this.state==='clear'?Math.min(1,HULL_MAX-this.p.hp):0;
    return {arm:this.arm,view:this.view,gear:{...this.gear},ranks:{...this.ranks},hp:this.p.hp+hullGain,hullGain,
      shield:this.p.shield,slot:this.slot,energy:this.energy,mirrorWing:this.mirrorWing,score:this.previousScore+this.score};
  }
  upgrade(){
    if(!this.controllable||this.slot<0)return false;
    const field=GEAR_FIELDS[this.slot];
    if(this.equipmentFull()){this.popup('装備上限 · 次のカプセルで選択を進めよう',2);return false;}
    if(field)this.gear[field]++;else this.p.shield=2;
    this.lastEquip={slot:this.slot,at:this.t};this.popup(UPGRADES[this.slot]+' 装備',2);this.slot=-1;this.event('equip');return true;
  }
  burst(){
    if(this.burstStock<1||this.cool>0||this.state!=='flying')return false;
    this.energy-=BURST_UNIT;
    this.burstsUsed++;this.cool=1;this.burstFx=.65;this.hostile=[];this.event('burst');
    disruptOperation(this);
    const b=this.boss;
    if(b&&!b.dead&&b.mode!=='arrive'){
      b.jammedUntil=this.t+3;
      b.salvoAt=Math.max(b.salvoAt??0,b.jammedUntil+1.5);
      if(b.nodeIndex<b.nodes.length){
        for(const n of b.nodes)n.shot=Math.max(n.shot,1.1);
      }else{
        b.mode='vent';b.clock=b.phaseSpan=Math.max(b.open?b.clock:0,3);
        b.open=true;b.focus=.52;b.clean=false;
      }
      this.event('jam');
    }
    const group={kills:0};
    for(const e of [...this.enemies])if(!e.dead&&!e.battery)this.hit(e,6,false,false,null,group);
    if(this.p.inv<.7){this.p.inv=this.p.invSpan=.7;}return true;
  }
  chargeBurst(amount){
    const before=this.burstStock;
    this.energy=clamp(this.energy+amount,0,BURST_UNIT*BURST_MAX);
    if(this.burstStock>before)this.event('burstReady');
  }
  deployBattery(kind,x,z){
    const e=this.spawn(kind,x,z);e.battery=true;e.plates=kind==='boss'?3:1;
    e.plateHP=kind==='boss'?this.partStrength('plate'):kind==='core'?15:6;e.max=e.hp=e.plates*e.plateHP;
    e.mode='arrive';e.clock=1.45;e.cycle=0;e.open=false;e.lockX=this.p.x;e.followUp=false;this.armor=e;
    if(kind==='boss'){
      e.entryHits=this.hitsTaken;e.nodeIndex=0;e.nextNodeAt=Infinity;e.deadline=null;
      e.nodes=[[-.59,-.115],[.59,-.115],[0,-.205]].map(([dx,dz],i)=>
        this.spawn('bossNode',x+dx,z+dz,{parent:e,dx,dz,order:i,hp:this.partStrength('node',i),max:this.partStrength('node',i),speed:0,shot:2.5+i*1.6}));
    }
    if(kind==='core')this.coolingValves(e);
    return e;
  }
  partStrength(part,order=0){
    const base=part==='plate'?this.difficulty.plateHP:this.difficulty.nodeHP+(order===2?4:0);
    return base+Math.min(5,this.lap-1)*2;
  }
  coolingValves(e){
    e.valves=[-1,1].map(side=>this.spawn('valve',e.x+side*.29,e.z-.10,{parent:e,side,hp:12,max:12,speed:0}));
  }
  nodeOpen(e){return e.order===e.parent.nodeIndex&&this.t>=e.parent.nextNodeAt;}
  onTrainVent(e,x,charged){return Math.abs(x-this.targetX(e))<=(charged?.155:.087);}
  targetX(e){return e.kind==='engine'&&this.rail?.phase==='sprint'?e.x+this.rail.ventSide*TRAIN_VENT_OFFSET:e.x;}
  fireLanes(e){
    const secondary=e.kind==='boss'&&e.plates===2||e.kind==='core'&&this.cores===1||this.lap>1&&e.cycle%2===0;
    return secondary?[e.lockX,e.lockX+(e.lockX>0?-.50:.50)]:[e.lockX];
  }
  updateBattery(e,dt){
    e.z=Math.max(.84,e.z-.22*dt);e.clock-=dt;
    if(e.open){
      const aiming=Math.abs(this.p.x-e.x)<=.16;
      e.focus=aiming?Math.min(.52,e.focus+dt):Math.max(0,e.focus-4*dt);
    }
    if(e.mode==='arrive'||e.mode==='aim'){
      if(e.mode==='aim')e.lockX=this.p.x;
      e.x+=clamp(e.base+.20*Math.sin(e.age*.85)-e.x,-.55,.55)*dt;
    }
    if(e.mode==='fire'&&this.fireLanes(e).some(x=>Math.abs(this.p.x-x)<.102)){
      e.clean=false;this.hurt(1,'beam');
    }
    if(e.nodes&&e.nodeIndex<e.nodes.length&&(e.mode==='arrive'||e.mode==='shield')){
      if(e.mode==='arrive'&&e.clock<=0){
        e.mode='shield';e.nextNodeAt=this.t;e.deadline=this.t+this.difficulty.escapeTime;
        if(!e.ringed)e.salvoAt=this.t+5;
        this.popup((e.ringed?'外環の回転軸へ　離脱まで ':'①の副砲を狙え　離脱まで ')+this.difficulty.escapeTime+'秒',3);
      }
      if(!e.ringed&&e.mode==='shield'&&this.t>=e.salvoAt){
        for(const n of e.nodes.filter(n=>!n.dead))this.hostileFan(n,this.p,3+this.extraFanShots,.24);
        e.salvoAt=this.t+8/this.enemyFireRate;this.event('beam');
      }
      return;
    }
    if(e.clock>0)return;
    switch(e.mode){
      case 'arrive':case 'rest':
        e.mode='aim';e.clock=1.02;e.open=false;e.cycle++;e.lockX=this.p.x;e.followUp=false;this.event('aim');break;
      case 'aim':
        e.mode='lock';e.lockX=this.p.x;e.clock=(e.followUp?.62:e.kind==='boss'?.70:.81)*this.difficulty.lockTime;
        if(!e.followUp){e.clean=true;e.hitsAtLock=this.hitsTaken;e.burstsAtLock=this.burstsUsed;}
        this.event('lock');break;
      case 'lock':e.mode='fire';e.clock=.43;this.event('beam');break;
      case 'fire':
        if(!e.followUp&&(e.kind==='boss'&&e.plates===1||e.kind==='core'&&this.cores===2)){
          e.followUp=true;e.mode='aim';e.clock=.85;e.lockX=this.p.x;this.event('aim');break;
        }
        e.open=true;e.mode='vent';e.clock=2.75*this.difficulty.openingTime;e.focus=0;
        e.clean=e.clean&&e.hitsAtLock===this.hitsTaken&&e.burstsAtLock===this.burstsUsed;
        if(e.clean){this.event('opening');this.chargeBurst(7);}
        break;
      case 'vent':
        e.open=false;e.mode='rest';e.clock=1.15;e.hp=Math.min(e.plates*e.plateHP,e.hp+1);
        if(e.valves?.every(v=>v.dead))this.coolingValves(e);
        this.hostileFan(e,this.p,3+this.extraFanShots,.20+.08*this.combatPressure);
        break;
    }
  }
  destroyPlate(e,amount,charged,group){
    if((e.nodes&&e.nodeIndex<e.nodes.length)||!e.open||e.focus<.5&&!charged){
      if(this.t>(e.lastDeflect??-1)+.23){this.emit(e.x,e.z-.03,'#a6c5df',3);e.lastDeflect=this.t;this.event('deflect');}
      return false;
    }
    const floor=(e.plates-1)*e.plateHP;
    const armored=e.kind==='boss'||e.kind==='core';
    const breached=this.t<e.breachUntil;
    if(armored&&charged){e.breachUntil=this.t+3;this.event('pierce');}
    const impact=armored?Math.min(e.plateHP*.48,amount*(charged?1.35:breached?1.45:1)):amount;
    e.hp=Math.max(floor,e.hp-impact*(e.clean||this.t<e.jammedUntil||charged?1:.48));e.flash=.11;
    if(e.hp>floor){this.event('hit');return false;}
    if(e.kind==='boss')this.addPoints('plates',1000);
    e.plates--;e.open=false;e.mode='rest';e.clock=1.3;
    if(e.clean){
      this.counters++;this.chargeBurst(65);this.score+=650*this.counters;
      this.counterFx=.70;this.event('break');this.popup('反撃成功！　砲列の弾を消去',2.2);
      for(const b of this.hostile)this.emit(b.x,b.z,'#ffdd92',2);
      this.hostile=[];
      for(const other of this.enemies)if(!other.dead&&!other.battery&&Math.abs(other.z-e.z)<.58)
        this.pendingHits.push({target:other,when:this.t+.06+Math.abs(other.x-e.x)*.20,damage:5,group});
    }
    this.emit(e.x,e.z,'#ffe09b',24);this.blasts.push({x:e.x,z:e.z,age:0,large:true});
    if(e.plates>0){
      e.base=[-.46,.45,0][e.plates-1]*(e.kind==='boss'?.40:1);
      for(const x of [-.75,.75])this.spawn('wing',x,1.02,{pattern:'cross'});
      return false;
    }
    for(const part of e.valves||e.nodes||[])part.dead=true;
    this.armor=null;return true;
  }
  spawn(kind,x,z,params={}) {
    const hard=Math.min(5,this.lap-1), hp=({scout:1,wing:2,gun:4,hunter:2,mine:1,torpedo:2,boss:62+8*hard,core:15+2*hard})[kind];
    const e={id:++this.id,kind,x,base:x,z,age:0,phase:this.rng()*Math.PI*2,hp,max:hp,shot:.78+this.rng()*.97,
      speed:.115+hard*.009,dead:false,flash:0,...params};
    this.enemies.push(e);return e;
  }
  formation(){
    const n=this.wave++, kind=(n+this.lap-1)%6, center=(this.rng()-.5)*.65, side=(n+this.lap)%2?-1:1;
    if(this.sector===0&&n%3===0){
      const leader=this.spawn('wing',center,.96,{leader:true,pattern:'v',hp:3});
      for(const k of [-2,-1,1,2])this.spawn('scout',center+k*.21,1+Math.abs(k)*.052,{command:leader,pattern:'v'});
      this.popup('金色の隊長機を先に撃つと、僚機も連鎖爆発',2.8);
      this.nextWave=this.t+4.7;return;
    }
    if(this.sector===1){
      const gap=(n+this.lap)%4;
      for(let k=0;k<4;k++)if(k!==gap)this.spawn('mine',(k-1.5)*.41,1+Math.abs(gap-k)*.045,{speed:.095});
      if(n%2)this.spawn('gun',(gap-1.5)*.41,1.13);
      if(this.cores>0&&n%3===2){
        for(const x of [-.75,.75])this.spawn('wing',x,1.04,{pattern:'cross'});
        this.popup('迎撃機が交差　機雷の誘爆を狙え',2.5);
      }
      this.nextWave=this.t+6;return;
    }
    if(this.sector===2){
      for(let k=0;k<(n%2?3:2);k++)this.spawn(n%2?'wing':'hunter',side*(.84-k*.16),.97+k*.075,
        {pattern:n%2?'cross':'',speed:n%2?.16:.105});
      this.nextWave=this.t+(this.finalBeat?4.2:5.8);return;
    }
    if(kind===0||kind===3){for(let i=-2;i<=2;i++)this.spawn(kind===0?'scout':'wing',center+i*.28,1.02+Math.abs(i)*.045,{pattern:'v'});}
    else if(kind===1){for(let i=0;i<5;i++)this.spawn('scout',side*.57,1.02+i*.085,{pattern:'curve',phase:i*.32});}
    else if(kind===2){for(let i=0;i<5;i++)this.spawn('mine',-.72+i*.36,.98+Math.sin(i)*.03,{speed:.068});this.popup('機雷列接近 · 撃ち抜いて誘爆',3);}
    else if(kind===4){for(let i=-1;i<=1;i++)this.spawn(this.sector===2?'hunter':'gun',i*.58,1.03+Math.abs(i)*.07);}
    else{for(let i=0;i<6;i++)this.spawn('wing',i%2?.7:-.7,1.04+Math.floor(i/2)*.13,{pattern:'cross',phase:i%2?1:-1});}
    this.nextWave=this.t+Math.max(2.9,(this.finalBeat?4.4:4.8)+(kind===2?.8:0)-Math.min(5,this.lap-1)*.28);
  }
  addWall(){
    if(this.wallN===0||this.wallN===FORGE_SECOND_MAZE){
      const maze=this.wallN===0?this.forgeMaze:this.secondForgeMaze;
      this.walls.push(...maze.walls.map(wall=>({...wall})));
      this.bulkheadRoute=maze.route;this.bulkheadRouteAt=this.t;
      this.wallN++;
      this.popup('仕切りに沿って進み、青緑の誘導灯をたどって出口へ',4);
      return;
    }
    const gaps=[-.49,.48,0];this.walls.push({z:1.38,gap:gaps[(this.wallN+this.sector+this.lap-1)%3],width:.64,touching:false});
    this.wallN++;this.popup('隔壁に触れると被弾　矢印のある隙間を通過',3);
  }
  runeGate(){
    const row=this.runeN++, source=Math.floor(this.runeRng()*3),shift=1+Math.floor(this.runeRng()*2);
    for(let i=0;i<3;i++){
      const inlet=(i+shift)%3;
      this.items.push({type:'rune',x:(i-1)*.62,z:1.03,inlet:(inlet-1)*.62,powered:inlet===source,row,life:15});
    }
    this.popup('任意の中継回路　電源から線をたどり、その先の門をくぐる',4.8);
  }
  sweepTargets(){
    const targets=[null,null],distances=[Infinity,Infinity];
    for(const e of this.enemies){
      if(e.dead||e.battery&&!e.open||e.kind==='bossNode'&&!this.nodeOpen(e))continue;
      const dx=e.x-this.p.x,dz=e.z-this.p.z,side=dx<0?0:1;
      const d=Math.hypot(dx/SWEEP_RANGE.x,dz/SWEEP_RANGE.z);
      if(d<=1&&d<distances[side]){targets[side]=e;distances[side]=d;}
    }
    return targets.filter(Boolean);
  }
  shootSweep(){
    const targets=this.sweepTargets(),group={kills:0};
    for(const e of targets){
      this.links.push({x:this.p.x,z:this.p.z,toX:this.targetX(e),toZ:e.z,at:this.t});
      this.hit(e,1.55+.22*this.gear.power+.11*(this.ranks[this.arm]-1),false,false,null,group);
    }
    if(targets.length)this.lastSweep={at:this.t,count:targets.length,rear:targets.some(e=>e.z<this.p.z)};
    this.sweepReady=this.t+(targets.length?.36:.10);
    if(targets.length)this.event('sweep');
  }
  pulse(x,z,angle,kind,damage,group){
    const shot={x,z,vx:angle,vz:1.65,kind,damage,group,seen:new Set(),life:1.1};
    this.shots.push(shot);return shot;
  }
  shootWing(){
    const side=this.wingSide||-1,group={kills:0};
    const damage=1+.18*this.gear.power+.10*(this.ranks[this.arm]-1);
    if(!this.wingSide)this.pulse(this.p.x-side*.034,this.p.z+.05,0,'wingPulse',damage,group);
    this.pulse(this.p.x+side*.034,this.p.z+.05,0,'wingPulse',damage,group);
    this.wingSide=-side;this.fire=.105;this.event('wingPulse');
    if(this.t>=(this.sweepReady??0))this.shootSweep();
  }
  moonCatPosition(){
    const gift=this.moonGift,u=clamp((this.t-gift.at)/.55,0,1);
    if(gift.largeCat)return giantCatPosition(this);
    const x=clamp(this.p.x-.19*gift.side,-.93,.93);
    return {x:gift.fromX+(x-gift.fromX)*u,z:gift.fromZ+(this.p.z+.12-gift.fromZ)*u};
  }
  shoot(){
    if(this.moonGift?.kind==='power'&&this.t<this.moonGift.end){
      const group={kills:0};
      for(const side of [-1,0,1])this.pulse(this.p.x+side*.045,this.p.z+.05,side*.24,'starCannon',3.8,group);
      this.fire=.15;this.event('starCannon');return;
    }
    if(this.transformed){this.shootWing();return;}
    const volley=new Set(),group={kills:0};
    const {x,z}=this.p,g=this.gear,rank=this.ranks[this.arm],damage=1+g.power*.27+(rank-1)*.11;
    const add=(ox,angle,kind,power=damage)=>this.shots.push({x:x+ox,z:z+.036,vx:angle,vz:kind==='lance'?1.65:1.17,
      kind,damage:power,volley,group,seen:new Set(),life:1.55});
    if(this.arm==='fan'){const n=2+rank;for(let i=0;i<n;i++)add(0,(i/(n-1)-.5)*(.55+.13*rank),'fan');this.fire=.285;}
    else if(this.arm==='lance'){(rank>=3?[-.05,.05]:[0]).forEach(a=>add(a,0,'lance',damage*1.20));this.fire=.275-(rank-1)*.009;}
    else{const n=2+Math.floor(rank/2);for(let i=0;i<n;i++){let a=(i/(n-1)-.5)*.12;add(a,a*3,'seek',damage*.78);}this.fire=.32;}
    if(g.option){add(-.13,0,'option',damage*.55);if(g.option>1)add(.13,0,'option',damage*.55);}
    if(g.missile&&this.missile<=0){add(.05,0,'missile',1.45);if(g.missile>1)add(-.05,0,'missile',1.45);this.missile=1.10;}
    this.event('shot');
  }
  get nextSurfaceTime(){
    if(this.introEasy)return [12,38,61,73][this.surfaceWave]??Infinity;
    if(this.rail&&this.storyEnabled)return [2,9][this.surfaceWave]??Infinity;
    return SURFACE_TIMES[this.sector]?.[this.surfaceWave]??Infinity;
  }
  get surfacePreviewLead(){return this.nextSurfaceTime-this.t+this.briefingRemaining;}
  surfaceLayout(secondsAhead=0){
    const index=this.surfaceWave,side=(index+this.sector)%2?1:-1;
    const x=side*(index%3===0?.32:.59);
    const advance=secondsAhead*SURFACE_DRIFT;
    if(this.rail&&this.storyEnabled)return railInstallations(this,advance);
    return [{kind:'turret',x,z:.98+advance,hp:2,shot:2.3,flash:0},
      {kind:'fuel',x:x+side*.23,z:.91+advance,hp:1,shot:2.3,flash:0},
      {kind:'radar',x:x+side*.12,z:.86+advance,hp:2,flash:0,sendAt:this.t+secondsAhead+EFFECT_TIME.scan,sent:false}];
  }
  surfaceSite(){
    if(this.surfaceWave===0&&!this.rail)this.popup('レーダー基地接近　送信前に爆撃すると変形',3.5);
    this.ground.push(...this.surfaceLayout());
    this.surfaceWave++;
  }
  bombHit(g,group={kills:0}){
    if(g.hp<=0)return;
    if(g.kind==='relay'&&!g.revealed){
      g.revealed=true;g.flash=.25;this.event('radar');
      this.popup('地中中継器が露出　もう一撃で通信記録を回収',3);
      return;
    }
    g.hp--;g.flash=.20;this.emit(g.x,g.z,'#ffc97e',5);
    if(g.hp){this.event('hit');return;}
    this.blasts.push({x:g.x,z:g.z,age:0,large:true});this.event('down');this.score+=g.kind==='fuel'?170:260;
    this.creditGroup(group);
    if(g.kind==='radar'){
      if(!g.sent){
        this.formEnd=this.t+EFFECT_TIME.form;this.wingSide=0;this.sweepReady=0;this.fire=0;this.event('transform');
        this.emit(this.p.x,this.p.z,'#abedff',19);this.popup('送信阻止！　後退翼展開・前方連射＋自動照準',3.4);
      }else if(this.alertSource===g&&this.radarAlert){
        this.alertEnd=this.t;
        this.popup(g.reinforceAt!=null?'増援要請を遮断　敵の速射も解除':'レーダー沈黙　敵の速射を解除',2.6);
      }
    }
    if(g.kind==='relay'){
      this.deckIntel=true;
      this.transmit('偵察班','中継器の記録を回収　発艦甲板で使えるぞ',4);
    }
    if(g.kind==='fuel'){
      if(g.supply)this.deckFuelStopped=true;
      this.popup('燃料庫に命中　周囲に誘爆',1.8);
      for(const other of this.ground)if(other.hp>0&&(other.kind!=='relay'||other.revealed)&&near(g,other,.34,.17)){other.hp=1;this.bombHit(other,group);}
      this.hostile=this.hostile.filter(b=>!near(g,b,.35,.20));
    }
  }
  updateGround(dt){
    if(!this.ground.length&&!this.bombs.length){this.bombReady=0;return;}
    const drift=SURFACE_DRIFT,sight=this.bombSight;
    for(const g of this.ground){
      g.z-=drift*dt;g.flash=Math.max(0,g.flash-dt);
      if(g.hp<=0)continue;
      if(g.kind==='relay'&&!g.revealed&&near(g,this.p,.29,.45)&&g.z>this.p.z&&!g.hinted){
        g.hinted=this.transmit('偵察班','今の雑音、そっちにも入った？\n近くの地表に反応あり　爆撃で調べて',3.4,{over:true,ambient:true});
      }
      if(g.kind==='radar'&&!g.sent&&this.t>=g.sendAt){
        g.sent=true;this.alertSource=g;this.alertEnd=this.t+EFFECT_TIME.alert;
        if(!this.lesson)g.reinforceAt=this.t+RADAR_REINFORCEMENT_DELAY;
        this.popup(this.lesson?'敵に位置が伝わった　レーダーを壊して速射を止めよう':'敵が増援を要請　出現前にレーダーを破壊せよ',3);
      }
      if(g.kind!=='turret')continue;
      g.shot-=dt*this.enemyFireRate;
      if(g.shot<=0&&g.z>this.p.z+.08&&g.z<.88){
        this.hostileFan(g,this.p,1+this.extraFanShots,.16);g.shot=2.85;g.flash=.19;
      }
    }
    this.bombReady=Math.max(0,this.bombReady-dt);
    if(this.firing&&this.bombReady===0&&this.lockedGround(sight)){
      this.bombs.push({x:this.p.x,from:this.p.z,z:sight.z,age:0});this.bombReady=.49;this.event('bombDrop');
    }
    for(const bomb of this.bombs){
      bomb.age+=dt;
      if(bomb.age<.3)continue;
      const target=this.ground.filter(g=>g.hp>0&&near(g,bomb,.12,.105))
        .sort((a,b)=>Math.hypot(a.x-bomb.x,a.z-bomb.z)-Math.hypot(b.x-bomb.x,b.z-bomb.z))[0];
      if(target)this.bombHit(target);
    }
    for(const g of this.ground){
      if(g.hp>0&&g.reinforceAt!=null&&this.t>=g.reinforceAt){
        g.reinforceAt=null;g.reinforcedAt=this.t;
        const side=g.x<0?-1:1;
        const count=this.difficulty.id==='easy'?2:this.difficulty.id==='hard'?4:3;
        for(let i=0;i<count;i++){
          const x=(i%2?-side:side)*(.80-Math.floor(i/2)*.22);
          this.spawn('wing',x,1.05+i*.042,{pattern:'cross',speed:.24,shot:.16+i*.18});
        }
        this.popup('敵の増援が到着　左右から迎撃機',2.6);
        this.event('phaseAlert');
      }
    }
    for(const g of this.ground){
      if(g.supply&&g.hp>0&&g.z<=-.07){
        if(g.kind==='fuel')this.deckFuel=true;
        if(g.kind==='hangar')this.deckRepair=true;
      }
    }
    this.bombs=this.bombs.filter(b=>b.age<.3);this.ground=this.ground.filter(g=>g.z>-.07);
  }
  hostileShot(e,target,spread=0){
    const dx=target.x-e.x,dz=target.z-e.z,mag=Math.hypot(dx*.58,dz)||1,rate=.295+.018*Math.min(6,this.lap-1),speed=this.enemyProjectileSpeed;
    const shot={x:e.x,z:e.z-.02,vx:(dx/mag*rate+spread)*speed,vz:dz/mag*rate*speed,life:7};
    if(e.towerGuard)shot.towerGuard=true;
    this.hostile.push(shot);
  }
  get extraFanShots(){
    const [first,second=Infinity]=this.difficulty.fanPairsAt,pressure=this.combatPressure;
    return pressure>=second?4:pressure>=first?2:0;
  }
  hostileFan(source,target,count,width){
    for(let i=0;i<count;i++)this.hostileShot(source,target,count===1?0:width*(2*i/(count-1)-1));
  }
  damageEquipment(){
    // On a tie, lose an offensive module before propulsion.
    let slot=-1;
    for(const candidate of [3,2,1,0]){
      if(this.equipmentLevel(candidate)>this.equipmentLevel(slot))slot=candidate;
    }
    if(slot>=0){
      const level=--this.gear[GEAR_FIELDS[slot]];
      return UPGRADES[slot]+(level?' Lv.'+level:' 解除');
    }
    if(this.ranks[this.arm]>1){
      const level=--this.ranks[this.arm];
      return ARMS.find(a=>a.id===this.arm).name+' Lv.'+level;
    }
    return '';
  }
  repairHull(amount){
    const gain=Math.min(amount,HULL_MAX-this.p.hp);
    if(gain>0){
      this.p.hp+=gain;
      this.hullRepair={at:this.t,amount:gain};
    }
    return gain;
  }
  hurt(amount=1,source=''){
    if(this.p.inv>0||this.state!=='flying')return;
    if(this.autoRescue&&!this.p.shield&&this.p.hp<=amount&&this.burst()){
      this.autoRescue=false;this.popup('緊急回避　自動Burst',2);return;
    }
    this.impact={x:this.p.x,z:this.p.z,at:this.t,shield:this.p.shield>0};
    this.hitsTaken++;
    if(this.p.shield)this.p.shield--;
    else{
      this.lastDamage=source;this.p.hp=Math.max(0,this.p.hp-amount);this.damage++;
      if(this.p.hp>0){
        this.impact.loss=this.damageEquipment();
        if(this.impact.loss)this.lastEquip=null;
      }
    }
    this.p.inv=this.p.invSpan=1.7;this.streak=0;this.emit(this.p.x,this.p.z,'#9bfff1',14);this.event('damage');
    if(this.p.hp<=0)this.finish(false,'自機の耐久が尽きた');
  }
  strikeArk(damage){
    if(this.state!=='flying')return;
    const a=this.ark;if(!a)return;
    if(a.guard){a.guard--;this.emit(a.x,a.z,'#87fff0',18);this.event('guard');this.popup('ミラの盾が攻撃を吸収',1.8);return;}
    a.hp=Math.max(0,a.hp-damage);this.emit(a.x,a.z,'#ffae82',14);this.event('arkDamage');
    if(a.hp<=0){this.ark=null;this.arkLost=true;this.retreatAt=Math.min(ESCORT_TIME,this.t+15);this.hostile=this.hostile.filter(b=>!b.torpedo);this.blasts.push({x:a.x,z:a.z,age:0,large:true});this.event('break');this.transmit('作戦管制','ミラの信号消失。作戦中止、出口へ緊急離脱！',5);}
  }
  creditGroup(group){
    const count=++group.kills;
    if(count<2)return;
    this.addPoints('multi',200);
    this.multiKill={count,points:200*(count-1),until:this.t+1.7};
    if(count===2)this.event('multiKill');
  }
  hit(e,amount,chain=false,charged=false,impactX=null,group={kills:0}){
    if(e.dead||this.state!=='flying')return;
    if(e.kind==='bossNode'&&!this.nodeOpen(e))return;
    if(this.rail?.phase==='catPlay'&&(e===this.rail.engine||e===this.rail.gun))return;
    const train=e.kind==='engine'?this.rail:null;
    const missesVent=train?.phase==='sprint'&&impactX!=null&&!this.onTrainVent(e,impactX,charged);
    if(train&&(train.phase==='coupling'||train.phase==='sprint'&&(!(this.t<train.recoilUntil)||missesVent))){
      if(this.t>(e.lastDeflect??-1)+.24){e.lastDeflect=this.t;this.emit(e.x,e.z,'#adc6d8',4);this.event('deflect');}
      return;
    }
    if(['bossNode','valve','railgun','engine','commander','deckFlak','tideFlak'].includes(e.kind)){
      if(charged){e.breachUntil=this.t+3;this.event('pierce');this.emit(e.x,e.z,'#81ffe1',12);}
      amount=Math.min(e.max*.48,amount*(charged?1.35:this.t<e.breachUntil?1.6:.66));
    }
    if(train?.phase==='chase'){
      if(!train.gun.dead&&!(this.t<train.recoilUntil))amount*=charged?.65:.12;
      amount=Math.min(amount,Math.max(0,e.hp-e.max*.5));
    }
    if(train?.phase==='sprint')amount=Math.min(amount,e.max*.145);
    if(train?.phase==='sprint'&&train.ventSide===-1&&e.hp-amount<=e.max*.25){
      amount=e.hp-e.max*.25;train.ventSide=1;train.recoilUntil=0;train.volley=null;train.volleyAt=this.t+1.9;
      this.emit(e.x-.103,e.z,'#9cffe4',20);this.chargeBurst(18);this.event('break');
      this.popup('第1放熱口破壊　次の斉射後、反対側を狙え',3);
    }
    if(e.kind==='commander'&&this.deck?.escorts.some(w=>!w.dead))amount*=charged?.85:.42;
    if(e.battery){if(!this.destroyPlate(e,amount,charged,group))return;}
    else{e.hp-=amount;e.flash=.1;if(e.hp>0)return;}
    e.dead=true;this.creditGroup(group);this.kills++;this.streak++;this.bestCombo=Math.max(this.bestCombo,this.streak);this.comboTime=EFFECT_TIME.chain;
    if(e.kind==='bossNode')this.addPoints('parts',e.order===2&&!e.parent.ringed?800:500);
    else if(e.kind==='boss'){
      this.addPoints('boss',3000);
      this.addPoints('speed',100*Math.max(0,Math.floor((e.deadline??this.t)-this.t)));
      if(e.entryHits===this.hitsTaken)this.addPoints('clean',3000);
    }else this.score+=Math.round(({core:1200,mine:150,gun:240,hunter:180}[e.kind]||100)*(1+.15*Math.min(15,this.streak-1)));
    this.emit(e.x,e.z,e.kind==='mine'?'#ffc86e':'#ff987e',e.kind==='boss'?50:12);
    if(e.kind==='engine'&&this.rail?.phase==='coupling')this.event('railBreak');
    this.blasts.push({x:e.x,z:e.z,age:0,large:['mine','core','boss','engine','railgun'].includes(e.kind)});
    this.event('down');
    if(e.kind==='deckFlak'||e.kind==='tideFlak'){this.popup((e.x<0?'左':'右')+'砲座停止　この方向からの斉射を解除',2);this.chargeBurst(10);}
    if(e.leader){
      const wing=this.enemies.filter(other=>other.command===e&&!other.dead);
      for(const [i,other] of wing.entries())this.pendingHits.push({target:other,when:this.t+.10+i*.13,damage:12,group});
      if(wing.length){this.chargeBurst(wing.length*4);this.popup('隊長機撃破　'+wing.length+'機が連鎖爆発',2);this.event('commandBreak');}
    }
    if(e.kind==='bossNode'){
      e.shatteredAt=this.t;const boss=e.parent;boss.nodeIndex++;boss.nextNodeAt=this.t+.42;this.chargeBurst(24);
      this.blasts.push({x:e.x,z:e.z,age:0,large:true});this.event('break');
      if(boss.nodeIndex===boss.nodes.length){
        boss.mode='vent';boss.open=true;boss.clean=true;boss.focus=0;boss.clock=boss.phaseSpan=3.3*this.difficulty.openingTime;
        this.popup(boss.ringed?'三重環崩落！　中心核が露出':'発電器破壊！　中央の放熱口が開いた',3);
      }else this.popup(boss.ringed?(boss.nodeIndex===1?'外環崩落　中環の回転軸へ':'中環崩落　内環の回転軸へ'):boss.nodeIndex===1?'①破壊　次は②の副砲':'②破壊　次は③の発電器',2.3);
      return;
    }
    if(e.kind==='valve'){
      const core=e.parent;
      if(!core.dead&&core.valves.every(v=>v.dead)){
        core.open=true;core.mode='vent';core.clock=core.phaseSpan=5;core.focus=.52;core.clean=true;
        this.popup('冷却停止　炉心を集中攻撃！',3);this.event('break');
      }
      return;
    }
    if(e.kind==='torpedo'&&this.ark&&e.z>this.ark.z+.19){
      this.ark.guard=Math.min(2,this.ark.guard+1);this.emit(this.ark.x,this.ark.z,'#8affde',12);
      this.popup('魚雷を早期撃墜　ミラの盾 '+this.ark.guard+'/2',2);this.event('guard');
    }
    if(e.kind==='boss'){this.finish(true,e.ringed?'環蝕機アステリオン撃破':'旗艦ヴェスパー撃破');return;}
    if(e.kind==='core'){this.cores++;this.nextCore=Math.max(this.t+14,CORE_APPROACH[this.cores]??Infinity);this.capsule(e.x,e.z);
      if(this.cores===3)this.finish(true,'3基の炉心を停止');else this.popup('炉心停止 '+this.cores+' / 3',2.6);return;}
    if(this.kills%7===3||e.kind==='hunter'&&this.kills%2===0){
      const id=this.kills%3===0?ARMS[(Math.floor(this.kills/7)+this.sector)%3].id:this.arm;
      this.items.push({x:e.x,z:e.z,type:'chip',arm:id,life:14});
    }else if(this.kills%5===1||e.kind==='gun')this.capsule(e.x,e.z);
    if(e.kind==='mine'){
      for(const other of this.enemies)if(!other.dead && other!==e && near(e,other,MINE_BLAST.x,MINE_BLAST.z))
        this.pendingHits.push({target:other,when:this.t+.072,damage:other.kind==='boss'?2:4,group});
      this.hostile=this.hostile.filter(b=>!near(e,b,.41,.20));
      if(!chain){this.chargeBurst(6);this.popup('機雷誘爆',1.3);}
    }
  }
  finish(win,reason,survived=false){
    if(this.state!=='flying')return;
    this.state=win?'clear':survived&&this.p.hp>0?'withdrawn':'lost';this.reason=reason;
    const target=win?(this.boss||this.ark||this.enemies.find(e=>e.kind==='core'&&e.dead)||this.p):(this.ark&&this.ark.hp<=0?this.ark:this.p);
    this.endPoint={x:target.x,z:target.z};
    if(win){
      this.score+=1000+this.p.hp*200;
      if(!this.lesson){
        this.clearAt=this.t;
        this.recoveryEnd=this.t+3.2;
        this.cancelCharge();
        this.hostile=[];this.pendingHits=[];
        this.items=this.items.filter(it=>it.type!=='rune'&&it.life>0&&it.z>-.1);
      }
    }
    this.event(win?'clear':this.state==='withdrawn'?'withdraw':'lose');
  }
  advanceMission(dt,previousX=this.p.x,previousZ=this.p.z){
    if(this.challenge==='sprint'){
      if(this.t>=90){this.finish(true,'90秒完走');this.recoveryEnd=this.t;return;}
      if(this.t>=this.nextWave){
        const savedRng=this.rng;
        this.rng=random(this.storySeed^Math.imul(this.wave+1,0x9e3779b1));
        this.formation();this.rng=savedRng;this.nextWave=this.t+4.6-this.t/50;

      }
      if(this.t>=this.nextSurfaceTime)this.surfaceSite();
      if(this.raids<3&&this.t>12+this.raids*30&&!this.armor){
        this.deployBattery('gun',[-.42,.42,0][this.raids++],1.04);
      }
      return;
    }
    if(this.challenge==='rush'&&!this.boss){
      const boss=this.boss=this.deployBattery('boss',0,1.08);
      if(this.sector===4)Object.assign(boss,{ringed:true,salvoAt:this.t+5.4,salvo:0});
      this.bossEntered=this.t;this.finalBeat=true;this.event('boss');
    }
    if(this.challenge==='rush'&&this.sector===0)return;
    if(this.sector>=DECK){advanceOperation(this,dt);return;}
    if(this.sector>=3){advanceExpedition(this,dt,previousX,previousZ);return;}
    const bossTime=FLAGSHIP_APPROACH;
    if(this.t>=this.nextSurfaceTime)this.surfaceSite();
    if(this.t>=this.nextWave && !(this.sector===0&&this.t>bossTime-4)&&!(this.sector===2&&this.t>ESCORT_TIME-8)){
      if(this.arkLost){this.spawn('wing',this.rng()*1.4-.7,1.04,{pattern:'curve'});this.nextWave=this.t+5;}
      else this.formation();
    }
    const wallDelay=this.lap>1?7*(Number(this.wallN>0)+Number(this.wallN>FORGE_SECOND_MAZE)):0;
    if(this.sector===1&&this.wallN<8 && this.t>3+this.wallN*10+wallDelay)this.addWall();
    if(!this.introEasy&&!this.secret&&this.runeN<4&&this.runes+4-this.runeN>=3 && this.t>14+this.runeN*12)this.runeGate();
    if(this.catHint&&!this.hintAt&&this.t>=4&&this.t<10&&this.transmit('偵察二番機','……今、地上に何かいたぞ',2.4,{ambient:true}))this.hintAt=this.t;
    if(this.hintAt&&this.t>=this.hintAt+2.4&&this.t<this.hintAt+4&&!this.hintReply)
      this.hintReply=this.transmit('偵察三番機','また猫か？',1.8,{ambient:true});
    if(this.hintReply&&!this.hintClosed&&this.t>=this.hintAt+4.3&&this.t<this.hintAt+6)
      this.hintClosed=this.transmit('メインクーン司令部','私語を慎め',1.7,{ambient:true});
    const raids=this.sector===0?(this.introEasy?[24,50,68]:[8,31,49,68]):[];
    if(this.raids<raids.length&&this.t>=raids[this.raids]&&!this.armor&&!this.boss){
      this.deployBattery('gun',this.raids%2?.46:-.46,1.04);this.raids++;
    }
    if(this.sector===0 && !this.boss && this.t>=bossTime){
      if(this.armor){this.armor.dead=true;this.armor=null;}
      this.boss=this.deployBattery('boss',0,1.08);this.bossEntered=this.t;this.finalBeat=true;this.popup('巨大旗艦接近　①から順に光る部位を壊せ',3);this.event('boss');}
    if(this.sector===1&&this.t>=144){this.finish(false,'防護扉が閉鎖　炉心停止 '+this.cores+'/3',true);return;}
    if(this.sector===1 && this.t>=this.nextCore && !this.armor){
      this.deployBattery('core',[-.50,.49,0][this.cores],1.05);this.nextCore=Infinity;this.popup('左右の冷却弁を撃て　炉心の装甲が開く',3);
      if(this.cores===2&&!this.finalBeat){this.finalBeat=true;this.event('phaseAlert');}
    }
    if(this.arkLost){
      this.retreatAt??=Math.min(ESCORT_TIME,this.t+15);
      if(this.t>=this.escapeEnd||this.t>=this.escapeEnd-8&&near(this.p,this.exitGate,.24,.075)){
        this.finish(false,'ミラ護衛失敗　自機は安全圏へ離脱',true);return;
      }
    }
    if(this.ark){
      const a=this.ark,gate=this.exitGate;
      if(this.t>=2.5&&!a.hailed){a.hailed=true;this.transmit('輸送船ミラ','こちらミラ。出口まで、護衛をお願いします。',4.2,{over:true});}
      else if(a.hp<a.max*.45&&!a.distress&&!this.repairingMira){a.distress=true;this.transmit('輸送船ミラ','船体損傷！　近くで修復をお願いします。');}
      else if(this.t>=ESCORT_TIME-7&&!a.atExit){a.atExit=true;this.transmit('輸送船ミラ','出口を確認。護衛機、ありがとう！');}
      const approach=clamp((this.t-(ESCORT_TIME-9))/9,0,1);
      const lane=approach*approach*(3-2*approach);
      a.x=Math.sin(this.t*.14)*.53*(1-lane);
      a.z=(.37+Math.sin(this.t*.2)*.035)*(1-lane)+gate.z*lane;
      a.inv=Math.max(0,a.inv-dt);
      if(dt>0&&this.repairingMira){
        a.hp=Math.min(a.max,a.hp+dt*.23);
        a.repaired=true;
      }
      if(!this.finalBeat&&this.t>=ESCORT_TIME-28){this.finalBeat=true;this.event('phaseAlert');this.popup('輸送船が最終航路へ · 追撃機接近',4);}
      if(this.finalBeat&&this.t<ESCORT_TIME-8 && this.frame%240===0)this.spawn('hunter',this.rng()*1.5-.75,1.07);
      const ambush=[4,17,31,45,60,74,89,102];
      if(this.torpedoWaves<ambush.length&&this.t>=ambush[this.torpedoWaves]){
        const side=this.torpedoWaves++%2===0?-1:1;
        for(const i of [0,1,2])this.spawn('torpedo',side*(.92-i*.20),.91+i*.045,{speed:.185*this.difficulty.projectileSpeed});
        this.popup('護衛要請　赤い追尾魚雷を撃ち落として！',3.8);this.event('lock');
        if(this.torpedoWaves===2)this.transmit('輸送船ミラ','追尾魚雷、接近！　こちらに届く前に迎撃を。');
      }
    }
  }
  updateItems(dt,previousX,previousZ,recovering){
    const p=this.p;
    for(const it of this.items){
      if(it.life<=0)continue;
      const oldZ=it.z;
      if(recovering){
        // Reach the pilot before departure, including a pilot still moving away.
        const pull=Math.min(1,dt/Math.max(dt,Math.min(.50,this.recoveryEnd-.75-this.t)));
        it.x+=(p.x-it.x)*pull;it.z+=(p.z-it.z)*pull;
      }else{
        it.life-=dt;it.z-=(it.type==='rune'?(this.lesson&&this.circuitHelp?.098:.145):.16)*dt;
        if(it.type==='cap'&&near(it,p,.37,.23)){it.x+=(p.x-it.x)*dt*3.9;it.z+=(p.z-it.z)*dt*3.9;}
      }
      if(it.type==='rune'){
        const x=crossingX(previousX,p.x,previousZ-oldZ,p.z-it.z);
        if(x===null||Math.abs(x-it.x)>RELAY_HALF)continue;
      }else if(!near(it,p,.12,.073))continue;
      if(it.type==='chip'){it.life=0;this.chip(it.arm);}
      else if(it.type==='cap'){it.life=0;this.lastEquip=null;this.slot=(this.slot+1)%UPGRADES.length;const capped=UPGRADES.every((_,i)=>this.equipmentFull(i));
        this.score+=capped?200:80;
        if(capped)this.popup('装備全強化　P +200',1);this.event('pickup');}
      else if(it.type==='repair'){if(this.repairHull(1)>0){it.life=0;this.event('pickup');}else if(recovering)it.life=0;}
      else{
        for(const other of this.items)if(other.type==='rune'&&other.row===it.row)other.life=0;
        if(it.powered){
          this.runes++;this.event('gate');this.score+=300;this.popup('中継器に通電　'+this.runes+' / 3灯',2.5);
          if(this.runes===3){this.secret=true;this.echoEnd=this.t+EFFECT_TIME.stars;this.score+=1800;this.repairHull(2);this.cool=0;this.popup('通電完了　'+EFFECT_TIME.stars+'秒間、敵弾が緑の★に変化',5);this.event('discovery');}
        }else{this.popup('この線は未接続　次の電源を探そう',2.5);}
      }}
    this.items=this.items.filter(it=>it.life>0&&it.z>-.1);
  }
  advanceFreeShots(dt){
    for(const b of this.shots){b.z+=b.vz*dt;b.x+=b.vx*dt;b.life-=dt;}
    this.shots=this.shots.filter(b=>b.life>0&&b.z<1.18);
  }
  step(dt,dx=0,dz=0){
    if(!this.controllable)return;
    const recovering=this.recovering;
    const briefing=this.briefingRemaining>0;
    const wasTransformed=this.transformed,previousStars=this.echoSeconds,p=this.p;
    if(briefing){
      this.briefingElapsed+=Math.min(dt,this.briefingRemaining);
      this.briefingRemaining=Math.max(0,this.briefingRemaining-dt-Number.EPSILON);
    }else{this.t+=dt;this.frame++;}
    // Play one beep per visible countdown change, including the first warning.
    if(!recovering&&this.echoWarning&&this.echoSeconds<previousStars)this.event('echoWarning');
    if(wasTransformed&&!this.transformed){this.popup('通常形態に復帰',1.5);this.event('revert');}
    if(this.links.length)this.links=this.links.filter(link=>this.t-link.at<.18);
    const due=this.pendingHits.filter(h=>h.when<=this.t);this.pendingHits=this.pendingHits.filter(h=>h.when>this.t);
    for(const h of due)this.hit(h.target,h.damage,true,false,null,h.group);
    for(const s of this.spark){s.life-=dt;s.x+=s.vx*dt;s.z+=s.vz*dt;}
    this.spark=this.spark.filter(s=>s.life>0);
    for(const b of this.blasts)b.age+=dt;this.blasts=this.blasts.filter(b=>b.age<.38);
    this.noticeTime-=dt;this.cool=Math.max(0,this.cool-dt);this.burstFx=Math.max(0,this.burstFx-dt);this.counterFx=Math.max(0,this.counterFx-dt);
    this.fire-=dt;this.missile-=dt;this.chargeGlow=Math.max(0,this.chargeGlow-dt);
    if(this.charging){const was=this.charge;this.charge=Math.min(1.7,this.charge+dt);if(was<1.65&&this.charge>=1.65)this.event('chargeReady');}
    if(!briefing)p.inv=Math.max(0,p.inv-dt);
    this.comboTime-=dt;if(this.comboTime<=0)this.streak=0;
    this.bank+=(dx-this.bank)*Math.min(1,dt*5);
    this.pitch+=(dz-this.pitch)*Math.min(1,dt*6);
    const speed=1.12+this.gear.speed*.23;
    const previousX=p.x,previousZ=p.z;
    p.x=clamp(p.x+dx*speed*dt,-FLIGHT_EDGE,FLIGHT_EDGE);const forwardLimit=this.view==='cockpit'?Math.max(.55,p.z):.71;
    p.z=clamp(p.z+dz*speed*.60*dt,MIN_FLIGHT_Z,forwardLimit);
    if(briefing){
      if(this.tide)applyTideCurrent(this,dt);
      if(this.fire<=0&&this.firing)this.shoot();
      this.advanceFreeShots(dt);
      return;
    }
    if(recovering){
      reportTrainCat(this);
      this.updateItems(dt,previousX,previousZ,true);
      for(const e of this.enemies)if(!e.dead){e.age+=dt;e.z+=dt*.78;}
      this.enemies=this.enemies.filter(e=>!e.dead&&e.z<1.4);
      for(const wall of this.walls)wall.z-=WALL_SCROLL_SPEED*dt;
      for(const site of this.ground)site.z-=dt*.16;
      this.advanceFreeShots(dt);
      return;
    }
    for(const wall of this.walls){
      if(wall.halfWidth!==undefined&&blockLengthwiseWall(wall,p,previousX,previousZ,WALL_SCROLL_SPEED*dt,forwardLimit)){
        this.wallContacts++;
        this.wallContactAt=this.t;
      }
    }
    this.advanceMission(dt,previousX,previousZ);
    if(!this.lesson&&this.state==='flying'){updateSupport(this,dt);updateStory(this);}
    if(this.state!=='flying')return;
    if(this.fire<=0&&this.firing)this.shoot();
    if(this.archive?.phase==='dispatch'){
      this.advanceFreeShots(dt);
      this.updateItems(dt,previousX,previousZ);
      return;
    }
    if(this.moonGift?.kind==='cat'&&this.t<this.moonGift.end&&this.t>=Math.max(pawCueTime(this.moonGift),this.moonGift.nextShot)){
      const cat=moonCatPose(this),group={kills:0},large=this.moonGift.largeCat;
      for(const side of (large?[-1,0,1]:[-1,1])){
        const paw=moonCatPaw(side||this.moonGift.side,cat);
        const shot=this.pulse(cat.x+paw.x*cat.scale,cat.z+paw.z*cat.scale,large?side*.30:0,'catBeam',large?3.2:2.1,group);
        shot.launchZ=shot.z;shot.launchHeight=cat.rise+paw.y*cat.scale;
        shot.catOrigin={x:cat.x,z:cat.z,lift:cat.lift};
      }
      this.moonGift.nextShot=this.t+(large?.31:.29);
    }
    this.updateGround(dt);
    planGroundCat(this);
    for(const e of this.enemies){
      if(e.dead)continue;e.age+=dt;e.flash=Math.max(0,e.flash-dt);
      if(e.towerGuard&&!this.archive?.moonTrail){
        e.z+=dt*.85;
        if(e.z>1.18)e.dead=true;
        continue;
      }
      if(e.kind==='bossNode'){
        e.x=e.parent.x+e.dx;e.z=e.parent.z+e.dz;
        if(e.parent.mode==='arrive'||this.t<e.parent.jammedUntil)continue;
        e.shot-=dt*this.enemyFireRate;
        if(e.shot<=0){this.hostileFan(e,p,1+this.extraFanShots,.20);e.shot=3.8;}
        continue;
      }
      if(e.kind==='valve'){e.x=e.parent.x+e.side*.29;e.z=e.parent.z-.10;continue;}
      if(['engine','railgun','observer','tideFlak'].includes(e.kind)||e.onDeck)continue;
      if(e.battery){const mode=e.mode;this.updateBattery(e,dt);if(mode!==e.mode)e.phaseSpan=e.clock;}else{
        e.z-=e.speed*dt;
        if(e.pattern==='v')e.x=e.base+Math.sin(e.age*1.2)*.17;
        if(e.pattern==='curve')e.x=e.base*.6+Math.sin(e.age*1.15+e.phase)*.49;
        if(e.pattern==='cross')e.x=e.base*Math.cos(e.age*.54);
        if(e.kind==='hunter'&&this.ark)e.x+=clamp(this.ark.x-e.x,-.6,.6)*dt;
        if(e.kind==='torpedo'&&this.ark){const a=this.ark;
          e.x+=clamp((a.x-e.x)*e.speed/Math.max(.04,e.z-a.z),-.8,.8)*dt;
          if(near(e,a,.17,.05)){e.dead=true;this.strikeArk(1.35);continue;}
        }
      }
      e.shot-=dt*this.enemyFireRate*(this.radarAlert?1.55:1);
      if(!e.battery&&e.z<.99&&e.z>.14&&e.shot<=0&&e.kind!=='mine'&&e.kind!=='torpedo'){
        const target=e.kind==='hunter'&&this.ark?this.ark:p;
        if(e.kind==='gun'||e.kind==='hunter'||e.id%2===0||this.radarAlert||this.extraFanShots){
          const split=!this.lesson&&this.sector===0&&this.difficulty.id==='normal'&&this.t>15&&e.id%10===0&&!e.splitVolley;
          if(split)e.splitVolley=true;
          this.hostileFan(e,target,1+this.extraFanShots+(split?2:0),split?.24:.095+.13*this.combatPressure);
          e.shot=e.kind==='hunter'?1.55:2.25;
        }
        else e.shot=2;
      }
      if(near(e,p,e.kind==='boss'?.15:.072,.043))this.hurt(1,'contact');
    }
    for(const b of this.shots){
      if(b.kind==='seek'||b.kind==='missile'){
        let nearest=null,best=Infinity;
        for(const e of this.enemies){if(e.dead||e.z<b.z-.015||e.battery&&!e.open||e.kind==='bossNode'&&!this.nodeOpen(e))continue;
          const d=Math.abs(e.x-b.x)*.55+(e.z-b.z);
          if(d<best){best=d;nearest=e;}}
        if(nearest)b.vx+=clamp((this.targetX(nearest)-b.x)*7-b.vx,-5,5)*dt;
      }
      const prev=b.z;b.x+=b.vx*dt;b.z+=b.vz*dt;b.life-=dt;
      for(const e of this.enemies){
        if(e.dead||b.seen.has(e.id))continue;const big=['boss','core','engine','railgun'].includes(e.kind);
        const hull=e.kind==='commander'?COMMANDER_HULL:null;
        const ring=b.kind==='pawRing'?b.radius:0;
        const halfDepth=(hull?.halfDepth??.047)+ring*.55,halfWidth=(hull?.halfWidth??(big?.16:.084))+ring;
        if(prev>e.z+halfDepth||b.z<e.z-halfDepth)continue;
        const onBody=Math.abs(b.x-e.x)<halfWidth+(b.grade||0)*.038;
        const vent=e.kind==='engine'&&this.rail?.phase==='sprint'&&this.onTrainVent(e,b.x,(b.grade||0)>=2);
        if(onBody||vent){
          b.seen.add(e.id);
          const main=b.kind==='fan'||b.kind==='lance'||b.kind==='seek';
          const overlap=main&&b.volley?.has(e.id);
          if(main)b.volley?.add(e.id);
          this.hit(e,b.damage*(overlap?.4:1),false,(b.grade||0)>=2,b.x,b.group??={kills:0});
          if(b.kind==='lance'?b.seen.size>=2+Math.floor(this.ranks.lance/2):b.kind!=='charge'&&!ring){b.life=0;break;}
        }
      }
    }
    if(this.state!=='flying')return;
    for(const b of this.hostile){b.x+=b.vx*dt;b.z+=b.vz*dt;b.life-=dt;
      if(this.echoActive){if(near(p,b,.22,.12)){this.score+=STAR_POINTS;b.life=0;this.emit(b.x,b.z,'#a4ffdb',4);this.event('gate');}}
      else if(near(p,b,PILOT_BULLET_BOX.halfWidth,PILOT_BULLET_BOX.halfDepth)){this.hurt(1,'bullet');b.life=0;}
      else if(this.ark&&near(this.ark,b,.095,.042)){if(this.ark.inv<=0){this.ark.inv=.9;this.strikeArk(1);}b.life=0;}
      else if(!b.grazed&&p.inv<=0){
        if(near(p,b,.105,.065))b.closePass=true;
        else if(b.closePass&&b.life>0){b.grazed=true;this.grazes++;this.addPoints('graze',10);this.chargeBurst(9);this.event('graze');this.emit(p.x,p.z,'#8ff8e9',3);}
      }}
    for(const wall of this.walls){
      if(wall.halfWidth!==undefined)continue;
      const startZ=previousZ-wall.z;
      wall.z-=WALL_SCROLL_SPEED*dt;
      const endZ=p.z-wall.z;
      if(!wall.touching&&touchesWall(wall,previousX,startZ,p.x,endZ))this.hurt(this.difficulty.id==='easy'?1:2,'wall');
      wall.touching=touchesWall(wall,p.x,endZ,p.x,endZ);
    }
    this.updateItems(dt,previousX,previousZ,this.recovering);
    this.enemies=this.enemies.filter(e=>!e.dead&&e.z>-.12);this.shots=this.shots.filter(b=>b.life>0&&b.z<1.18);
    this.hostile=this.hostile.filter(b=>b.life>0&&b.z>-.1&&b.z<1.18&&Math.abs(b.x)<1.25);
    if(this.boss?.deadline!=null&&!this.boss.dead&&this.t>=this.boss.deadline&&this.state==='flying'){
      this.escaped=true;this.finish(false,'撃破失敗　時間切れ・旗艦離脱',true);
    }
    if(this.ark&&this.ark.hp>0&&this.t>=ESCORT_TIME&&near(this.ark,this.exitGate,.02,.02)){
      this.finish(true,'輸送船ミラが出口ゲートを通過');
    }
    this.walls=this.walls.filter(w=>w.z+(w.halfDepth??0)>-.08);
  }
}
