import {Flight, UPGRADES, EFFECT_TIME, WALL_SCROLL_SPEED, HULL_MAX} from './flight.js?v=3.12.13';

export const LESSONS=[
  {id:'flight',title:'動いて撃つ',success:'正面の敵に連射が命中しました。自動連射は飛行中にも切り替えられます。'},
  {id:'charge',title:'一発で貫く',success:'一発が列を貫きました。溜めている間は通常弾が止まり、離した瞬間に発射します。'},
  {id:'counter',title:'かわして反撃',success:'無傷でかわして放熱口を破壊。これが反撃成功です。周囲の弾が消え、Burstも溜まります。'},
  {id:'equipment',title:'装備を選ぶ',success:'橙のPは装備を選ぶためのカプセル。緑の番号は主砲のチップ。同じ番号を取ると主砲が育ちます。'},
  {id:'burst',title:'敵弾を力にする',success:'弾のすぐ脇を抜けると充填。満タンで放つBurstは、周囲の敵と敵弾をまとめて消せます。'},
  {id:'circuit',title:'電源の先を読む',success:'中継器に通電しました。本編では3灯で、8秒間だけ敵弾が回収できる星片に変わります。'},
  {id:'radar',title:'レーダーを止めて変形',success:'送信を阻止して遊撃形態に変形。左右・後方にも届く近距離ビームで、両側の敵を仕留めました。'},
  {id:'flagship',title:'巨大旗艦の弱点を狙う',success:'①・②の副砲、③の発電器、中央の装甲3枚を時間内に破壊しました。'},
  {id:'bulkhead',title:'鋳造炉の隔壁を抜ける',success:'隔壁区画を通過しました。'}
];
const bulkheadEntrance={gap:-.49,z:.73,width:.64,label:'入口'};
const bulkheadDivider={x:0,z:.91,halfWidth:.053,halfDepth:.19};
const bulkheadExit={gap:.49,z:1.46,width:.64,label:'出口'};
const dividerEnd=bulkheadDivider.z+bulkheadDivider.halfDepth;
// Connecting staggered openings, with room to turn after the divider clears.
const bulkheadRoute=[
  [bulkheadEntrance.gap,.53],[bulkheadEntrance.gap,dividerEnd+.025],
  [bulkheadExit.gap,bulkheadExit.z-.075],[bulkheadExit.gap,bulkheadExit.z+.07]
];

export class TrainingFlight extends Flight{
  constructor(index,view,previous=null){
    super(LESSONS[index].id==='bulkhead'?1:0,view,'fan',1,29347+index);
    this.lesson=LESSONS[index];this.index=index;this.outcome=null;this.transferAt=Infinity;this.phase='';this.marker=null;this.retry='';this.spawnAt=0;
    this.sceneryOffset=previous?previous.sceneryOffset+previous.t:0;
    if(previous){
      this.p.x=previous.p.x;this.p.z=previous.p.z;
      this.bank=previous.bank;this.pitch=previous.pitch;
    }
    this.p.inv=0;this.noticeTime=0;
    switch(this.lesson.id){
      case 'flight':this.marker={x:.53,z:.25,label:'ここへ'};break;
      case 'charge':{
        const first=Math.max(.52,this.p.z+.14),last=Math.max(.86,first+.21);
        for(const z of [first,(first+last)/2,last])this.stationary('scout',0,z);
        break;
      }
      case 'counter':this.deployBattery('gun',.12,.84);break;
      case 'equipment':this.phase='pickup';break;
      case 'burst':this.energy=91;this.phase='graze';this.spawnAt=1.0;break;
      case 'circuit':this.runeGate();break;
      case 'radar':if(!previous)this.p.z=.37;this.practiceRadar();break;
      case 'flagship':this.boss=this.deployBattery('boss',0,1.08);this.bossEntered=this.t;this.energy=100;break;
      case 'bulkhead':
        this.bulkheadOffset=Math.max(0,this.p.z-.20);
        this.walls=[bulkheadEntrance,bulkheadDivider,bulkheadExit].map(wall=>({...wall,z:wall.z+this.bulkheadOffset,touching:false}));
        this.bulkheadRoute=bulkheadRoute.map(([x,z])=>[x,z+this.bulkheadOffset]);
        break;
    }
  }
  get done(){return this.outcome==='passed';}
  get nextIndex(){
    if(this.outcome==='retry')return this.index;
    return this.index+1<LESSONS.length?this.index+1:null;
  }
  get secondsToTransfer(){return Math.max(0,Math.ceil(this.transferAt-this.t-1e-8));}
  finish(win,reason,survived=false){
    if(this.lesson?.id==='flagship'){this.endLesson(win?'passed':'retry');return;}
    super.finish(win,reason,survived);
  }
  practiceRadar(){
    this.marker=null;this.wingTargets=[];
    this.phase='scan';this.enemies=[];this.ground=[];this.alertEnd=0;this.formEnd=0;this.retry='';
    this.ground.push({kind:'radar',x:0,z:Math.min(.88,this.p.z+.43),hp:2,flash:0,sent:false,sendAt:this.t+EFFECT_TIME.scan});
  }
  stationary(kind,x,z){return this.spawn(kind,x,z,{speed:0,shot:Infinity});}
  // Practice uses the same ship, projectiles, gates and hit detection as a sortie.
  // Only the encounters and the cost of a failed attempt are different.
  advanceMission(){}
  damageEquipment(){return '';}
  hurt(amount){
    if(this.outcome||this.p.inv>0)return;
    super.hurt(amount);this.p.hp=HULL_MAX;
    this.retry=this.lesson.id==='bulkhead'?'隔壁に接触。青緑の誘導灯をたどろう。':
      this.lesson.id==='counter'?'帯の中で被弾。次は、点線が実線に変わったら帯の外へ。':'弾の中心に触れました。次の弾は少し横へずれて見送ろう。';
  }
  updateBattery(e,dt){
    const before=e.mode;
    super.updateBattery(e,dt);
    if(before!==e.mode){
      if(e.mode==='lock')e.clock=1.4;
      if(e.mode==='vent')e.clock=4;
      if(e.mode==='aim')this.retry='';
    }
  }
  hit(e,amount,chain=false,charged=false,impactX=null,group){
    if(this.lesson.id==='charge'&&!charged)return;
    if(this.lesson.id==='counter'&&e.battery&&e.open&&!e.clean)return;
    super.hit(e,amount,chain,charged,impactX,group);
  }
  releaseCharge(){
    const amount=this.charge;
    super.releaseCharge();
    if(this.lesson.id==='charge'&&amount<.85)this.retry='まだⅠです。ⅡまたはⅢと表示されてから離そう。';
  }
  accepts(control){
    if(control==='view')return true;
    if(this.outcome)return false;
    if(control==='charge')return ['charge','counter','flagship'].includes(this.lesson.id);
    if(control==='burst')return this.lesson.id==='flagship'||this.lesson.id==='burst'&&this.phase==='ready';
    return control==='equip'&&this.lesson.id==='equipment'&&this.phase==='equip';
  }
  endLesson(outcome='passed'){
    if(this.outcome)return;
    this.outcome=outcome;
    if(this.nextIndex!==null)this.transferAt=this.t+5;
    this.marker=null;this.retry='';this.cancelCharge();
    // The pilot keeps flying while the range is cleared for the next exercise.
    this.hostile=[];this.enemies=[];this.ground=[];this.items=[];this.walls=[];this.pendingHits=[];
    this.boss=null;this.armor=null;this.bulkheadRoute=null;
    if(this.done)this.event('gate');
  }
  step(dt,dx,dz){
    super.step(dt,dx,dz);
    if(this.outcome)return;
    const {id}=this.lesson;
    if(id==='bulkhead'){
      if(this.p.z+this.t*WALL_SCROLL_SPEED-this.bulkheadOffset>bulkheadExit.z+.045)this.endLesson();
    }else if(id==='flight'){
      if(this.marker&&Math.hypot(this.p.x-this.marker.x,(this.p.z-this.marker.z)*1.7)<.15){
        this.stationary('scout',this.marker.x,.76);this.marker=null;this.phase='aim';
      }
      if(this.kills>0)this.endLesson();
    }else if(id==='charge'){
      if(this.kills===3)this.endLesson();
    }else if(id==='counter'){
      if(this.counters>0)this.endLesson();
    }else if(id==='equipment'){
      if(this.phase==='pickup'&&this.slot>=0){this.phase='equip';this.spawnAt=this.t+1.5;}
      if(this.phase==='equip'&&(Object.values(this.gear).some(n=>n>0)||this.p.shield>0)){
        this.phase='chip';this.spawnAt=this.t+.35;this.items=[];
      }
      if(this.t>=this.spawnAt&&!this.items.length){
        if(this.phase==='chip')this.items.push({x:-.40,z:.60,type:'chip',arm:'fan',life:12});
        else this.capsule(this.slot<0?.48:-.44,.63);
        this.spawnAt=this.t+2.2;
      }
      if(this.ranks.fan>1)this.endLesson();
    }else if(id==='burst'){
      if(this.phase==='graze'&&this.energy>=100){
        this.retry='';this.phase='ready';this.hostile=[];this.marker=null;
        for(const x of [-.58,0,.58])this.stationary('wing',x,.68);
      }else if(this.phase==='graze'&&this.t>=this.spawnAt&&!this.hostile.length){
        const lane=this.p.x;
        this.hostile.push({x:lane,z:Math.max(.85,this.p.z+.35),vx:0,vz:-.30,life:6});
        this.marker={x:lane+(lane>0?-.081:.081),z:this.p.z,label:'かすめる'};
        this.spawnAt=this.t+2.6;
      }
      if(this.burstsUsed>0)this.endLesson();
    }else if(id==='radar'){
      if(this.phase==='scan'&&this.transformed){
        this.phase='approach';this.marker={x:this.p.x<0?.26:-.26,z:.52,label:'ここへ'};
      }else if(this.phase==='approach'&&!this.transformed)this.practiceRadar();
      else if(this.phase==='approach'&&Math.hypot(this.p.x-this.marker.x,(this.p.z-this.marker.z)*1.6)<.12){
        this.phase='sweep';this.marker=null;this.retry='';
        const z=Math.max(.06,this.p.z-.12);
        this.wingTargets=[this.stationary('wing',Math.max(-.92,this.p.x-.35),z),this.stationary('wing',Math.min(.92,this.p.x+.35),z)];
      }else if(this.phase==='scan'&&this.ground.some(g=>g.sent)){
        this.phase='alert';this.retry='位置を送信された！　「敵機速射」の間に基地を壊すと通信が切れます。';
      }else if(this.phase==='alert'&&!this.radarAlert)this.practiceRadar();
      else if(this.phase==='sweep'){
        if(this.wingTargets.every(e=>e.dead))this.endLesson();
        else if(!this.transformed)this.practiceRadar();
      }
    }else if(id==='circuit'){
      if(this.runes){this.endLesson();return;}
      // Each attempt gets a fresh, readable circuit. Missing one has no penalty.
      if(!this.items.length){this.retry='もう一度。金色の「電源」を見つけて、線が交差した先までたどろう。';this.runeGate();}
    }
  }
  instruction(touch){
    if(this.outcome==='retry')return '旗艦が離脱しました。もう一度、①から弱点を狙おう。';
    if(this.lesson.id==='bulkhead'){
      if(this.done)return this.lesson.success+' 接触 '+(this.hitsTaken+this.wallContacts)+'回。';
      if(this.t-(this.wallContactAt??-Infinity)<.85)return '隔壁に接触。壁の端を回ろう。';
      if(this.impact&&this.t-this.impact.at<.85)return this.retry;
      const distance=this.p.z+this.t*WALL_SCROLL_SPEED-this.bulkheadOffset;
      const sideView=this.view==='flank';
      if(distance<bulkheadEntrance.z+.03)return '青緑の灯に沿って、'+(sideView?'上':'左')+'の入口へ。';
      if(distance<dividerEnd+.015)return '壁の端まで、入口と同じ側を進もう。';
      return '壁を回り込んで、'+(sideView?'下':'右')+'の出口へ。';
    }
    if(this.done)return this.lesson.success;
    const move=touch?'画面をドラッグ':'矢印キーかWASD',charge=touch?'「Charge Shot」を押し続け':'Spaceを押し続け';
    const cross=this.view==='flank'?'上下':'左右';
    switch(this.lesson.id){
      case 'flight':return this.marker?move+'で、水色の「ここへ」に機体を重ねよう。手を離すと止まります。':(this.autoFire?'敵を正面に捉えよう。自動連射中です。':touch?'敵を正面に捉え、戦場または移動パッドを押し続けて連射しよう。':'敵を正面に捉え、Zを押し続けて連射しよう。');
      case 'charge':return this.charging?(this.charge>=.85?'いま離そう。溜めた弾が、並んだ標的を貫きます。':'そのまま押し続けよう。表示がⅡになると貫通できます。'):(this.retry||'貫通弾用の標的が3機。'+charge+'、Ⅱが出たら標的の列に向けて離そう。');
      case 'counter':{
        const e=this.armor;
        if(!e)return '';
        if(e.mode==='vent')return e.clean?'いまが反撃の隙。光る放熱口を正面に捉え、照準の帯が満ちるまで撃とう。':this.retry;
        if(e.mode==='lock'||e.mode==='fire')return '射線が固定された！　'+cross+'に移動して、帯の外で砲撃をやり過ごそう。';
        return this.retry||'砲台の点線は機体を追います。引きつけて、線が止まる瞬間を見よう。';
      }
      case 'equipment':
        if(this.phase==='chip')return '装備を取り付けました。次は緑の「1」に触れて、主砲のレベルを上げよう。';
        if(this.phase==='equip')return '今は「'+(UPGRADES[this.slot]||'加速')+'」。'+(touch?'自機のそばの装備名をタップする':'Cキーを押す')+'と装着。次のPを取ると候補が一つ進みます。';
        return '橙色の「P」に近づいて回収しよう。装備候補が一つ進みます。';
      case 'burst':
        if(this.phase==='ready')return '100%になりました。'+(touch?'「Burst」をタップ':'Xキーを押す')+'して、3機をまとめて撃破しよう。';
        return this.retry||'練習用に91%充填済み。水色の目印に移動し、橙の弾を機体のすぐ脇に通そう。';
      case 'flagship':return this.boss.nodeIndex<3?'照準枠で示す部位を①→②→③の順に撃とう。枠は次の弱点へ移ります。':'中央の装甲が開いたら攻撃。閉じたら射線をかわそう。';
      case 'radar':
        if(this.phase==='approach')return 'Wing Beam起動。水色の点線が射程です。「ここへ」に移動して両側の敵を迎えよう。';
        if(this.phase==='sweep')return '後ろの2機を捕捉！　機首はそのまま、'+(this.autoFire?'自動連射を続けよう。':touch?'押し続けてビームを撃とう。':'Zを押し続けてビームを撃とう。');
        return this.retry||'自機の少し先にある爆撃照準をレーダー基地に重ね、'+(this.autoFire?'送信前に爆撃しよう。':touch?'画面か移動パッドを押し続けよう。':'Zを押し続けよう。');
      case 'circuit':return this.retry||'金色の「電源」から光が流れる線をたどり、つながった門に機体を通そう。本編では任意です。';
    }
  }
}
