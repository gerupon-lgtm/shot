import {Flight, UPGRADES, EFFECT_TIME, WALL_SCROLL_SPEED, HULL_MAX} from './flight.js?v=3.13.2';

export const LESSONS=[
  {id:'flight',title:'動いて撃つ',success:'正面の敵に連射が命中しました。自動連射は飛行中にも切り替えられます。'},
  {id:'charge',title:'一発で貫く',success:'一発が列を貫きました。溜めている間は通常弾が止まり、離した瞬間に発射します。'},
  {id:'counter',title:'かわして反撃',success:'無傷でかわして放熱口を破壊。これが反撃成功です。周囲の弾が消え、Burstも溜まります。'},
  {id:'equipment',title:'装備を選ぶ',success:'橙のPは装備を選ぶためのカプセル。緑の番号は主砲のチップ。同じ番号を取ると主砲が育ちます。'},
  {id:'burst',title:'敵弾を力にする',success:'弾のすぐ脇を抜けると充填。満タンで放つBurstは、周囲の敵と敵弾をまとめて消せます。'},
  {id:'circuit',title:'電源の先を読む',success:'中継器に通電しました。本編では3灯で、敵弾が'+EFFECT_TIME.stars+'秒間だけ緑の★に変わります。近づいて回収しましょう。'},
  {id:'radar',title:'レーダーを止めて変形',success:'送信を阻止して遊撃形態に変形。左右・後方にも届く近距離ビームで、両側の敵を仕留めました。'},
  {id:'flagship',title:'巨大旗艦の弱点を狙う',success:'①・②の副砲、③の発電器、中央の装甲3枚を時間内に破壊しました。'},
  {id:'bulkhead',title:'鋳造炉の隔壁を抜ける',success:'隔壁区画を通過しました。'}
];
// Labels share the existing target plate and attack buttons; the longer instruction is in the trainer.
const weaponTips={
  charge:{button:'charge',label:'チャージ長押し',hint:'{charge}を長押し。枠の部位に機首を合わせ、Ⅱで離すと装甲を割れます。'},
  drillCharge:{button:'charge',label:'チャージ長押し',hint:'標的は縦に3機。列に機首を合わせ、{charge}を長押ししてⅡで離そう。'},
  counterCharge:{button:'charge',label:'放熱口にチャージ',hint:'放熱口が開いた！　光る部分に機首を合わせ、{charge}をⅡまで溜めて離そう。'},
  hold:{button:'charge',label:'Ⅱまで長押し',hint:'そのまま押し続けよう。Ⅱまで溜めると貫通弾になります。'},
  wait:{button:'charge',label:'溜めたまま待つ',hint:'そのまま押し続けて、弱点が開くのを待とう。'},
  aim:{button:'charge',label:'狙いを合わせる',hint:'Ⅱ以上に充填済み。押したまま移動して、標的が機首の正面に来たら離そう。'},
  release:{button:'charge',label:'いま離して発射',hint:'標的は正面。いま{charge}を離して、溜めた一発を当てよう。'},
  burst:{button:'burst',label:'いまBurstで防ぐ',hint:'砲撃が来る！　{burst}と敵弾が消えます。敵砲が3秒止まるので、枠の弱点を狙えます。'},
  clear:{button:'burst',label:'Burstで弾消し',hint:'敵弾が迫っています。{burst}と周囲の弾が消えます。枠の弱点に狙いを戻そう。'},
  avoidSalvo:{button:null,label:'斉射をかわす',hint:'副砲が一斉に撃ちます。弾の列をかわして、次のチャージを狙おう。'},
  drillBurst:{button:'burst',label:'いまBurstを使う',hint:'1回分が溜まりました。{burst}と、正面の3機をまとめて攻撃できます。'},
  follow:{button:null,label:'通常弾で追撃',hint:'装甲が割れた！　枠に機首を合わせたまま、{fire}。'},
  dodge:{button:null,label:'射線から離れる',hint:'砲撃の帯から離れよう。かわしたら、中央の放熱口に機首を戻そう。'}
};
const earlyCharge='まだⅠ。次はⅡまで溜めよう。';
const bulletContact='弾の中心に触れました。次の弾は少し横へずれて見送ろう。';
function weaponHint(tip,touch,autoFire){
  const fire=autoFire?'自動連射で追撃しよう':touch?'画面を押し続けて追撃しよう':'Zを押し続けて追撃しよう';
  return tip.hint.replace('{charge}',touch?'「Charge Shot」':'Spaceキー')
    .replace('{burst}',touch?'「Burst」をタップする':'Xキーを押す').replace('{fire}',fire);
}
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
  get markerRange(){
    if(this.lesson.id==='flight')return {x:.15,z:.15/1.7};
    if(this.lesson.id==='radar')return {x:.12,z:.12/1.6};
    return null;
  }
  reachedMarker(){
    const range=this.markerRange,m=this.marker;
    return m&&range&&Math.hypot((this.p.x-m.x)/range.x,(this.p.z-m.z)/range.z)<1;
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
      this.lesson.id==='counter'?'帯の中で被弾。次は、点線が実線に変わったら帯の外へ。':bulletContact;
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
  get requiredView(){return ['flank','dive','cockpit','orbit'][this.boss?.nodeIndex??0];}
  get canPurge(){return this.special&&this.gear.missile>0&&!this.burstStock&&!this.outcome;}
  burst(){
    if(!this.canPurge)return super.burst();
    if(this.cool>0)return false;
    this.gear.missile=0;
    this.p.inv=this.p.invSpan=1.1;
    this.hostile=this.hostile.filter(b=>Math.hypot(b.x-this.p.x,b.z-this.p.z)>.32);
    this.emit(this.p.x,this.p.z,'#ffdc91',18);this.event('burst');return true;
  }
  hit(e,amount,chain=false,charged=false,impactX=null,group){
    if(this.special&&this.view!==this.requiredView&&(e.kind==='bossNode'||e.kind==='boss'))return;
    if(this.lesson.id==='charge'&&!charged)return;
    if(this.lesson.id==='counter'&&e.battery&&e.open&&!e.clean)return;
    super.hit(e,amount,chain,charged,impactX,group);
  }
  releaseCharge(){
    if(this.charging&&this.lesson.id==='charge')this.retry=this.charge<.85?earlyCharge:'';
    super.releaseCharge();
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
      if(this.reachedMarker()){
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
      else if(this.phase==='approach'&&this.reachedMarker()){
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
      if(!this.items.length){this.circuitHelp=true;this.retry='もう一度。金色の「電源」を見つけて、線が交差した先までたどろう。';this.runeGate();}
    }
  }
  get weaponTip(){
    if(this.outcome||this.special&&this.view!==this.requiredView)return null;
    const id=this.lesson.id;
    if(id==='burst')return this.phase==='ready'&&this.burstStock&&this.cool<=0?weaponTips.drillBurst:null;
    let target,open=true,chargeTip;
    if(id==='flagship'){
      const boss=this.boss;
      if(!boss||boss.dead)return null;
      target=boss.nodes[boss.nodeIndex]??boss;
      open=target===boss?boss.open:this.nodeOpen(target);
      const salvo=boss.mode==='shield'&&boss.salvoAt>this.t&&boss.salvoAt-this.t<=1.8;
      const beam=boss.mode==='lock'||boss.mode==='fire';
      if(this.burstStock>0&&this.cool<=0&&boss.mode!=='arrive'&&!(this.t<boss.jammedUntil)){
        if(salvo||beam)return weaponTips.burst;
        let near=0;
        for(const shot of this.hostile){
          const dx=shot.x-this.p.x,dz=shot.z-this.p.z;
          if(Math.abs(dx)<.24&&Math.abs(dz)<.23&&dx*shot.vx+dz*shot.vz<0)near++;
          if(near===2)return weaponTips.clear;
        }
      }
      if(beam)return weaponTips.dodge;
      if(salvo)return weaponTips.avoidSalvo;
      if(open&&!this.charging&&this.t<target.breachUntil)return weaponTips.follow;
      chargeTip=weaponTips.charge;
    }else if(id==='charge'){
      target=this.enemies.find(e=>!e.dead);
      chargeTip=weaponTips.drillCharge;
    }else if(id==='counter'&&this.armor?.open&&this.armor.clean){
      target=this.armor;
      chargeTip=weaponTips.counterCharge;
    }else return null;
    if(!target)return null;
    if(!this.charging)return chargeTip;
    if(this.charge<.85)return weaponTips.hold;
    if(!open)return weaponTips.wait;
    const aligned=Math.abs(target.x-this.p.x)<.14&&target.z>=this.p.z+.02;
    return aligned?weaponTips.release:weaponTips.aim;
  }
  chargeHintSamples(touch){
    if(!this.accepts('charge'))return [];
    const tips=weaponTips,shared=[tips.hold,tips.aim,tips.release];
    if(this.lesson.id==='charge'){
      const drill=weaponHint(tips.drillCharge,touch,false);
      return [...shared.map(t=>weaponHint(t,touch,false)),earlyCharge+' '+drill,bulletContact+' '+drill];
    }
    if(this.lesson.id==='counter')return [...shared,tips.counterCharge].map(t=>weaponHint(t,touch,false));
    const flagship=[...shared,tips.wait,tips.charge,tips.burst,tips.clear,tips.avoidSalvo,tips.dodge,tips.follow];
    return flagship.map(t=>weaponHint(t,touch,false)).concat(
      [...shared,tips.wait,tips.charge,tips.follow,tips.avoidSalvo,tips.dodge].map(t=>'砲撃停止中。'+weaponHint(t,touch,false)));
  }
  instruction(touch){
    if(this.outcome==='retry')return '旗艦が離脱しました。もう一度、①から弱点を狙おう。';
    const tip=this.weaponTip;
    if(tip){
      const stopped=this.boss&&this.t<this.boss.jammedUntil?'砲撃停止中。':'';
      const retry=tip===weaponTips.drillCharge&&this.retry?this.retry+' ':'';
      return stopped+retry+weaponHint(tip,touch,this.autoFire);
    }
    if(this.special&&!this.outcome){
      const label={flank:'Side',dive:'Chase',cockpit:'Cockpit',orbit:'Top-Down'}[this.requiredView];
      return this.view===this.requiredView?label+'　光る部位を狙おう。'+(this.canPurge?'装備パージで近くの敵弾を消せます。':''):label+' に視点を切り替えて、光る部位を攻撃しよう。';
    }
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
    const move=touch?'画面をドラッグ':'矢印キーかWASD';
    const cross=this.view==='flank'?'上下':'左右';
    switch(this.lesson.id){
      case 'flight':return this.marker?move+'で、水色の「ここへ」に機体を重ねよう。手を離すと止まります。':(this.autoFire?'敵を正面に捉えよう。自動連射中です。':touch?'敵を正面に捉え、戦場または移動パッドを押し続けて連射しよう。':'敵を正面に捉え、Zを押し続けて連射しよう。');
      case 'counter':{
        const e=this.armor;
        if(!e)return '';
        if(e.mode==='vent')return e.clean?'いまが反撃の隙。光る放熱口を正面に捉え、照準の帯が満ちるまで撃とう。':this.retry;
        if(e.mode==='lock'||e.mode==='fire')return '射線が固定された！　'+cross+'に移動して、帯の外で砲撃をやり過ごそう。';
        return this.retry||'砲台の点線は機体を追います。引きつけて、線が止まる瞬間を見よう。';
      }
      case 'equipment':
        if(this.phase==='chip')return '装備を取り付けました。次は緑の「1」に触れて、主砲のレベルを上げよう。';
        if(this.phase==='equip')return '今は「'+(UPGRADES[this.slot]||'加速')+'」。'+(touch?'右下か自機近く、どちらかの装備名をタップする':'Cキーを押す')+'と装着。次のPを取ると候補が一つ進みます。';
        return '橙色の「P」に近づいて回収しよう。装備候補が一つ進みます。';
      case 'burst':
        return this.retry||'練習用に91%充填済み。水色の目印に移動し、橙の弾を機体のすぐ脇に通そう。';
      case 'radar':
        if(this.phase==='approach')return '後退翼展開。前方へ連射！　「ここへ」に移動すると、近くの敵には左右のビームも届きます。';
        if(this.phase==='sweep')return '後ろの2機を捕捉！　機首はそのまま、'+(this.autoFire?'自動連射を続けよう。':touch?'押し続けてビームを撃とう。':'Zを押し続けてビームを撃とう。');
        return this.retry||(this.view==='cockpit'?'ひし形の爆撃照準':'機体の先の＋')+'をレーダー基地に重ね、'+(this.autoFire?'送信前に爆撃しよう。':touch?'画面か移動パッドを押し続けよう。':'Zを押し続けよう。');
      case 'circuit':return this.retry||'金色の「電源」から光が流れる線をたどり、つながった門に機体を通そう。本編では任意です。';
    }
  }
}
