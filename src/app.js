import {Flight, SECTORS, ARMS, VIEWS, UPGRADES, ESCORT_TIME, EFFECT_TIME, DIFFICULTIES, difficultyFor} from './flight.js?v=1.8.0';
import {scene,poster,thumbnail,extraction,failureScene,project} from './render.js?v=1.8.0';
import {SoundEngine} from './audio.js?v=1.8.0';
import {TrainingFlight,LESSONS} from './training.js?v=1.8.0';
import {makeDemo,flyDemo} from './attract.js?v=1.8.0';
import {drawArchiveRibbon} from './spectacle.js?v=1.8.0';
import {SIGILS} from './expedition.js?v=1.8.0';
const $=q=>document.getElementById(q);
function setText(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value;}
const drawings={
 deck:'<path d="m3 10 9-6 9 6-9 6zM4 15l8 5 8-5"/>',
 gear:'<path d="m4 18 5-8 11-6-6 11-8 5 2-5zM11 12l2 2"/>',
 log:'<path d="M5 4h14v16H5zM8 8h8M8 12h8M8 16h5"/>',
 audio:'<path d="M3 9h4l5-4v14l-5-4H3zM15 8q4 4 0 8M18 5q7 7 0 14"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l5 6m0-6-5 6"/>',
 trophy:'<path d="M8 4h8v5a4 4 0 0 1-8 0zm0 2H4v2c0 3 2 4 5 4m7-6h4v2c0 3-2 4-5 4m-3 2v4m-4 2h8"/>',
 pad:'<path d="M7 7h10c2 0 3 1 4 5l1 4c0 3-2 4-5 1l-2-2H9l-2 2c-3 3-5 2-5-1l1-4c1-4 2-5 4-5zM6 11v4m-2-2h4m7-1h1m2 2h1"/>',
 view:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
 keyboard:'<path d="M2 6h20v13H2zM5 10h1m2 0h1m2 0h1m2 0h1m2 0h1M6 15h12"/>'
};
const gearKeys=['boost','missile','cannon','option','shield'];
const equipImages=[
  '<path d="m4 16 7-8 7 8m-14 5 7-8 7 8m-7-17v4"/>',
  '<path d="m6 16 1-6 8-6 5-1-1 5-6 8-6 1zm2-5-4 1-2 4 5-1m6 1-1 5 4-2 1-5M5 19l-2 2"/><circle cx="15.5" cy="7.5" r="1.7"/>',
  '<path d="M8 3h8v3H8zm2 3v8h4V6m-7 7-2 4v4h14v-4l-2-4m-9 4h8M3 8v3m-1.5-1.5h3M20 7v4m-2-2h4"/>',
  '<path d="m12 3-4 9 4-2 4 2zm-7 9-3 8 3-2 3 2zm14 0-3 8 3-2 3 2z"/>',
  '<path d="M12 2 21 6l-1 7c-.9 4-4.4 7-8 9-3.6-2-7.1-5-8-9L3 6z"/><path d="m7.5 11.5 3 3 6-6"/>'
];
gearKeys.forEach((key,i)=>drawings[key]=equipImages[i]);
drawings.wings='<path d="m12 5-2 7-7-3 3 6 5 2 1 4 1-4 5-2 3-6-7 3z"/><path d="M3 6 1 4m20 2 2-2"/>';
drawings.capsule='<path d="m6 3-3 4v10l3 4h12l3-4V7l-3-4zM9 16V8h4a2.5 2.5 0 0 1 0 5H9"/>';
function icon(key){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+drawings[key]+'</svg>';}
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const sound=new SoundEngine(),storeKey='arcade-flight-progress';
let book={},savedOK=true;
try{book=JSON.parse(localStorage.getItem(storeKey)||'{}')||{};if(typeof book!=='object'||Array.isArray(book))book={};}catch{book={};savedOK=false;}
const recordMap=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
book.sectors=recordMap(book.sectors);
book.recordsByDifficulty=recordMap(book.recordsByDifficulty);
let difficulty=difficultyFor(book.difficulty);
const records={normal:book.sectors};
for(const id of ['easy','hard'])records[id]=book.recordsByDifficulty[id]=recordMap(book.recordsByDifficulty[id]);
function remember(){try{localStorage.setItem(storeKey,JSON.stringify(book));savedOK=true;}catch{savedOK=false;}}
let selected=0,lap=1,view=VIEWS.some(x=>x.id===book.view)?book.view:'orbit',arm=ARMS.some(x=>x.id===book.arm)?book.arm:'fan',muted=book.muted===true;
let f=null,paused=false,tracked=false,last=performance.now(),acc=0,lastPoster=-1,drag=null,hudAfter=0;
let departure=null,lossTime=0;
let autoFire=book.autoFire===true,stick=null,gearTap=null,gearPress=null;
const padFeels=[{name:'精密',radius:1.17},{name:'標準',radius:1},{name:'機敏',radius:.79}];
let padFeel=Number.isInteger(book.padFeel)&&padFeels[book.padFeel]?book.padFeel:1;
let dialogPage='',preview=null,signalAfter=0;
const touch=()=>matchMedia('(any-pointer:coarse)').matches;
const isPractice=()=>f instanceof TrainingFlight;
const mixValue=(v,d)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):d;
let musicVol=mixValue(book.musicVol,.76),fxVol=mixValue(book.fxVol,.60);
sound.setMix(musicVol,fxVol);
const keys=new Set(),numeric=n=>String(Math.max(0,Math.floor(n||0))).padStart(6,'0');
const rec=(i,level=difficulty)=>records[level.id][SECTORS[i].id]||{};
const unlockLap=()=>1+Math.min(...SECTORS.slice(0,3).map((s,i)=>Number(rec(i).lap)||0));
function cardMarkup(s,i){
  return '<button class="card" data-sector="'+i+'"><canvas aria-hidden="true"></canvas><span class="cardtxt"><small>SECTOR 0'+(i+1)+'</small><strong>'+s.name+'</strong><em>'+s.type+'</em></span><span class="cardcheck"></span></button>';
}
$('cards').innerHTML=SECTORS.map(cardMarkup).join('');
const cameras=[
 '<path d="M4 3h20v16H4zM9 15l5-9 5 9-5-2z"/>',
 '<path d="M2 17l9-9h6l9 9M2 11l8-5m16 5-8-5M10 17l4-6 4 6-4-1z"/>',
 '<path d="M2 7h8M1 13h6m4-2 8-4 8 4-9 2-8 4 2-5z"/>',
 '<path d="m1 16 4-9 5-4h8l5 4 4 9M9 12h3m4 0h3m-5-4v3m0 2v3"/>'
];
const gunIcons=['<path d="m3 15 19-10M3 15l21-3M3 15l18 5"/>','<path d="M2 15 24 6M6 17l20-9"/>','<path d="M2 15C13 19 11 3 25 5M3 18c11 0 12-9 22-9"/>'];
function choice(key,id,name,art){
  return '<button type="button" class="choice" data-'+key+'="'+id+'" aria-pressed="false"><svg aria-hidden="true" viewBox="0 0 28 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">'+art+'</svg><b>'+name+'</b></button>';
}
$('views').innerHTML=VIEWS.map((v,i)=>choice('view',v.id,v.name,cameras[i])).join('');
$('mainArms').innerHTML=ARMS.map((a,i)=>choice('arm',a.id,a.name,gunIcons[i])).join('');
$('routeSelect').innerHTML=SECTORS.map((s,i)=>'<option value="'+i+'">0'+(i+1)+'　'+s.name+'　／ '+s.type+'</option>').join('');
const reel=[4,3,0],demoViews=['orbit','dive','flank'];
let reelIndex=0,demo=makeDemo(4,view,arm),previewChoice=false,demoClock=0;
function previewLoadout(){
  demo=makeDemo(selected,view,arm);demo.f.autoFire=true;
  demo.f.ranks[arm]=1;demo.f.gear.power=0;demo.f.shots=[];demo.f.fire=0;
  if(selected===0||selected===4){demo.f.p.z=.26;}
  previewChoice=true;demoClock=0;
}
function drawDemo(dt){
  demo.acc+=dt;while(demo.acc>=1/60){flyDemo(demo,1/60);demo.acc-=1/60;}
  const f=demo.f,s=SECTORS[f.sector];demoClock+=dt;
  if(f.state==='clear')extraction($('game'),f,demo.outro);else if(f.state==='lost')failureScene($('game'),f,demo.outro);else scene($('game'),f);
  setText('skyLabel','S0'+(f.sector+1)+' / '+s.en);
  setText('demoName',f.state==='clear'?'作戦完了':f.boss?(f.boss.ringed?'環蝕機アステリオン':'旗艦ヴェスパー'):s.name);
  setText('demoMode',previewChoice?'装備プレビュー　'+VIEWS.find(v=>v.id===f.view).name+' × '+ARMS.find(a=>a.id===f.arm).name:'自動デモ　'+s.type);
  if(f.archive)archiveHud(f);else $('archiveHud').hidden=true;
  if(demo.outro>2.6||demoClock>(previewChoice?9:65)){
    reelIndex=(reelIndex+1)%reel.length;previewChoice=false;demoClock=0;demo=makeDemo(reel[reelIndex],demoViews[reelIndex],reelIndex===1?'seek':'fan');
  }
}
function archiveHud(f){
  const a=f.archive;$('archiveHud').hidden=!a||f.state!=='flying';
  if(!a)return;
  const key=[a.room,a.step,...a.order].join('/');if($('inscription').dataset.pattern===key)return;$('inscription').dataset.pattern=key;
  $('archiveRead').textContent=a.room?'第二碑文　右から読む':'第一碑文　左から読む';
  $('inscription').setAttribute('aria-label',a.order.map(i=>SIGILS[i]).join('・')+'　解除 '+a.step+' / 3');
  drawArchiveRibbon($('inscription'),a);
}
$('routeSelect').onchange=e=>{if(!f){selected=Number(e.target.value);syncDeck();previewLoadout();}};
$('powergauge').innerHTML=UPGRADES.map((name,i)=>'<span title="'+name+'" aria-label="'+name+'">'+icon(gearKeys[i])+'</span>').join('');
function drawCards(){document.querySelectorAll('.card canvas').forEach((c,i)=>thumbnail(c,i));}
for(const level of DIFFICULTIES){
  $('level-'+level.id).onchange=event=>{
    if(f||!event.target.checked)return;
    difficulty=level;book.difficulty=level.id;lap=Math.min(lap,unlockLap());remember();syncDeck();
  };
}
function syncDeck(){
  for(const level of DIFFICULTIES)$('level-'+level.id).checked=level===difficulty;
  $('bestMode').textContent=difficulty.name+' · HI-SCORE';
  $('best').textContent=numeric(Math.max(0,...SECTORS.map((s,i)=>rec(i).best||0)));
  $('routeSelect').value=String(selected);
  $('cameraDetail').textContent=VIEWS.find(v=>v.id===view).detail;
  $('weaponDetail').textContent=ARMS.find(a=>a.id===arm).detail;
  $('lapButton').hidden=unlockLap()<2;$('lapButton').textContent='周回 '+lap+' ▾';
  document.querySelectorAll('.card').forEach((el,i)=>{el.classList.toggle('selected',i===selected);el.setAttribute('aria-pressed',i===selected);el.querySelector('.cardcheck').textContent=i===selected?'✓':rec(i).lap?'★':'';});
  for(const el of document.querySelectorAll('#setup .choice')){
    el.setAttribute('aria-pressed',String(el.dataset.view===view||el.dataset.arm===arm));
  }
  $('audioLabel').textContent='音の確認';$('audio').querySelector('.ico').innerHTML=icon(muted?'mute':'audio');sound.setMuted(muted);
}
function hull(){return Array.from({length:5},(_,i)=>'<i class="'+(i<f.p.hp?'':'off')+'"></i>').join('');}
function controlFace(id,title,detail,key,ready,disabled){
  const btn=$(id),face='<b>'+title+'</b><small>'+detail+(key?' <kbd>'+key+'</kbd>':'')+'</small>';
  const content=id==='activate'?$('equipFace'):btn;
  if(content.innerHTML!==face)content.innerHTML=face;
  btn.disabled=disabled;btn.classList.toggle('ready',ready&&!disabled);
  btn.setAttribute('aria-label',title+'　'+detail+(key?' '+key:''));
}
function syncControls(){
  const available=f.state==='flying'&&!paused;
  const allowed=name=>available&&(!isPractice()||f.accepts(name));
  const equip=f.slot>=0,full=equip&&f.equipmentFull();
  const symbol=equip?gearKeys[f.slot]:'capsule';
  if($('equipIcon').dataset.symbol!==symbol){$('equipIcon').dataset.symbol=symbol;$('equipIcon').innerHTML=icon(symbol);}
  const installed=f.lastEquip&&f.t-f.lastEquip.at<1.4,slot=installed?f.lastEquip.slot:f.slot,cue=$('gearCue');
  cue.hidden=!available||slot<0||isPractice()&&f.lesson.id!=='equipment';
  if(!cue.hidden){
    if(cue.dataset.slot!==String(slot)){cue.dataset.slot=String(slot);$('cueIcon').innerHTML=icon(gearKeys[slot]);}
    $('cueName').textContent=UPGRADES[slot]+(installed?' 装着':full?' 上限':'');
    cue.classList.toggle('installed',Boolean(installed));cue.classList.toggle('capped',!installed&&full);
  }
  controlFace('activate',equip?(full?'装備上限':'装備'):'P待ち',equip?UPGRADES[f.slot]:'Pを取って選択','C',equip,!allowed('equip')||!equip||full);
  const grade=f.charge>=1.65?'Ⅲ 最大':f.charge>=.85?'Ⅱ 貫通':'Ⅰ 充填';
  const charged=f.charging&&f.charge>=.22;
  controlFace('chargeBtn',f.charging?grade:'チャージ砲',charged?'離して発射':f.charging?'押し続ける':'長押しで充填','Space',charged,!allowed('charge'));
  $('chargeBtn').setAttribute('style','--charge:'+Math.min(100,f.charge/1.65*100)+'%');
  const burst=f.energy>=100&&f.cool<=0;
  controlFace('burstBtn',burst?'バースト発動':'バースト '+Math.floor(f.energy)+'%',burst?'敵弾を一掃':'かすめて充填','X',burst,!allowed('burst')||!burst);
  controlFace('swap','視点切替',VIEWS.find(v=>v.id===f.view).name,'V',false,!allowed('view'));
  $('pause').disabled=f.state!=='flying';
  $('autoFire').setAttribute('aria-pressed',String(autoFire));$('autoFire').disabled=!available;
  $('fireState').textContent=autoFire?'ON':'OFF';
  $('autoFire').title=autoFire?'自動連射を切る (F)':'自動連射を入れる (F)';
  for(const [i,c] of [...$('powergauge').children].entries())c.classList.toggle('active',i===f.slot);
}
const timerRows=new Map();
function syncEffectTimes(){
  const parent=$('effectTimes'),seen=new Set();
  function show(id,label,remaining,duration,tone){
    if(!(remaining>0))return;
    let row=timerRows.get(id);
    if(!row){
      row=document.createElement('div');row.dataset.effect=id;
      row.innerHTML='<span></span><b></b><i><i></i></i>';parent.append(row);timerRows.set(id,row);
    }
    row.className='timeRow '+tone;row.hidden=false;seen.add(id);
    row.querySelector('span').textContent=label;row.querySelector('b').textContent=(Math.ceil(Math.min(remaining,duration)*10-1e-8)/10).toFixed(1)+'秒';
    row.querySelector('i i').setAttribute('style','width:'+Math.min(100,remaining/duration*100)+'%');
  }
  if(f.boss?.deadline!=null&&!f.boss.dead)show('escape','旗艦離脱',f.boss.deadline-f.t,f.difficulty.escapeTime,f.boss.deadline-f.t<=10?'danger':'amber');
  $('formDetail').hidden=!f.transformed||paused||f.state!=='flying';
  if(!$('formDetail').hidden){
    const n=f.sweepTargets().length,last=f.lastSweep;
    $('beamHint').textContent=last&&f.t-last.at<.65?(last.rear?'後方へ照射':last.count===2?'2機同時照射':'ビーム照射'):n?'捕捉 '+n+'/2　射撃':'両翼ビーム　敵に接近';
  }
  show('form','遊撃形態',f.formEnd-f.t,EFFECT_TIME.form,'mint');
  show('echo','星を回収',f.echoEnd-f.t,EFFECT_TIME.stars,'mint');
  show('burstLock','バースト冷却',f.cool,1,'cool');
  const radar=f.ground.find(g=>g.kind==='radar'&&g.hp>0&&!g.sent);
  if(radar)show('scan','送信まで',radar.sendAt-f.t,EFFECT_TIME.scan,'amber');
  show('alert','敵機速射',f.alertEnd-f.t,EFFECT_TIME.alert,'danger');
  const e=f.armor,labels={aim:'敵の照準',lock:'発射まで',fire:'敵砲撃',vent:'反撃の窓'};
  if(e&&labels[e.mode])show('battery',labels[e.mode],e.clock,e.phaseSpan||e.clock,e.open?'mint':'amber');
  show('inv','自機無敵',f.p.inv,f.p.invSpan,'cool');
  if(f.ark)show('ark','ミラ無敵',f.ark.inv,.9,'cool');
  for(const [id,row] of timerRows)if(!seen.has(id))row.hidden=true;
  parent.hidden=!seen.size||f.state!=='flying';
}
function syncHud(){
  if(!f)return;
  $('score').textContent=numeric(f.score);$('hp').innerHTML=hull();$('hp').setAttribute('aria-label','耐久 '+f.p.hp+'/5');
  const bossFight=Boolean(f.boss),escort=Boolean(f.ark);
  archiveHud(f);
  const track=$('missionTrack');track.hidden=(isPractice()&&f.lesson.id!=='flagship')||(!escort&&!bossFight&&f.sector!==0);
  if(escort){
    const remaining=Math.max(0,Math.ceil(ESCORT_TIME-f.t));
    $('task').textContent='ミラ耐久 '+Math.ceil(Math.max(0,f.ark.hp)/f.ark.max*100)+'%　出口まで '+remaining+'秒';
    $('trackStart').textContent='ミラ';$('trackEnd').textContent='出口';
    track.classList.toggle('bossTrack',false);
    $('trackFill').setAttribute('style','width:'+f.escortProgress*100+'%');
  }else if(bossFight){
    const b=f.boss;
    $('task').textContent=b.dead?'旗艦撃破':(b.ringed?'ボス戦　環蝕機アステリオン':'ボス戦　旗艦ヴェスパー');
    const sealed=b.nodeIndex<3;
    $('trackStart').textContent=sealed?'封鎖解除':'中央装甲';$('trackEnd').textContent=(sealed?b.nodeIndex:b.plates)+' / 3';
    track.classList.toggle('bossTrack',true);
    $('trackFill').setAttribute('style','width:'+(sealed?b.nodeIndex/3*100:Math.max(0,b.hp/b.max*100))+'%');
  }else if(f.sector===0){
    $('task').textContent='旗艦到達まで '+Math.max(0,Math.ceil(68-f.t))+'秒';
    $('trackStart').textContent='航路';$('trackEnd').textContent='旗艦';track.classList.toggle('bossTrack',false);
    $('trackFill').setAttribute('style','width:'+Math.min(100,f.t/68*100)+'%');
  }else if(f.archive)$('task').textContent='封印解除 '+f.archive.step+' / 3';
  else if(f.sector===4)$('task').textContent='環蝕機まで '+Math.max(0,Math.ceil(23-f.t))+'秒';
  else $('task').textContent='炉心停止 '+f.cores+' / 3';
  const signal=f.items.some(it=>it.type==='rune');
  $('cipher').textContent=f.t<f.echoEnd?'緑の星を回収　残り'+Math.ceil(f.echoEnd-f.t)+'秒':f.secret?'中継器 3/3　通電完了':signal?'任意　電源の先の門へ　'+f.runes+'/3灯':f.runeN?'中継回路　'+f.runes+'/3灯':'S0'+(f.sector+1)+' / '+SECTORS[f.sector].en;
  const battery=f.armor,phase=battery?.mode;
  const double=battery&&(battery.kind==='boss'&&battery.plates===1||battery.kind==='core'&&f.cores===2);
  const salvo=double?(battery.followUp?'2射目　':'1射目　'):'';
  const wall=f.walls.find(w=>!w.checked&&w.z>f.p.z&&w.z-f.p.z<.4);
  const nearbyTorpedo=f.ark&&f.enemies.some(e=>!e.dead&&e.kind==='torpedo');
  const tactical=wall?'斜線の壁は被弾　矢印の通過口へ':battery?.valves?.some(v=>!v.dead)&&!battery.open?'左右の冷却弁を撃って装甲を開く':battery?.kind==='core'&&battery.open&&battery.valves?.every(v=>v.dead)?'冷却停止！　中央の炉心に集中砲火':
    f.ark&&f.t>=86?'出口が見えた　ミラが通過するまで護衛':f.ark&&f.ark.hp<5?'ミラのそばで船体を修復':nearbyTorpedo?'赤い魚雷をミラから遠いうちに撃墜':'';
  const prompt=phase==='aim'?salvo+'砲台が追尾中　射線が止まるまで引きつける':phase==='lock'?salvo+'射線固定！　帯の外へ回避':phase==='fire'?salvo+'砲撃中　帯の外を維持':phase==='vent'?'反撃！　放熱口を正面に捉えるか、溜め撃ち':'';
  $('weaponRead').textContent=(f.transformed?'遊撃形態':ARMS.find(a=>a.id===f.arm).name+' Lv.'+f.ranks[f.arm])+(f.p.shield?'　◆'+f.p.shield:'');
  $('flightView').textContent=VIEWS.find(v=>v.id===f.view).name;
  $('missionRead').textContent=f.difficulty.name+' · 周回 '+f.lap+' · '+SECTORS[f.sector].type;
  $('combo').hidden=f.streak<2;if(f.streak>=2){$('combo').textContent=f.streak+' CHAIN';$('combo').setAttribute('style','--chain:'+Math.min(100,f.comboTime/EFFECT_TIME.chain*100)+'%');}
  syncEffectTimes();
  const archiveHint=f.archive?(f.archive.room===1&&f.archive.step===2&&!f.archive.misses?'隠し碑文「溜めた光を最後の門へ」':f.noticeTime>0&&f.archive.misses&&f.notice.includes('再試行')?f.notice:f.archive.phase==='cross'?'碑文と同じ印の門を、機体で通過':'次に通る門の印を読もう'):'';
  const hint=archiveHint|| (f.t<f.echoEnd?'緑のひし形に近づいて回収':(phase==='lock'||phase==='fire')?prompt:tactical||prompt||(f.noticeTime>0?f.notice:''));
  $('notice').hidden=!hint||paused||f.state!=='flying';$('notice').textContent=hint;
  const hit=f.impact&&f.t-f.impact.at<.85;
  $('hitLabel').hidden=!hit||paused||isPractice()||f.state!=='flying';
  if(hit)$('hitLabel').textContent=f.impact.shield?'シールドで吸収':'被弾　耐久 '+f.p.hp+' / 5';
  const bossArrival=bossFight&&f.bossEntered!==null&&f.t-f.bossEntered<2.30;
  $('entryCard').classList.toggle('bossEntry',bossArrival);
  if(bossArrival){$('entrySector').textContent='BOSS BATTLE';$('entryName').textContent=f.boss.ringed?'環蝕機アステリオン':'旗艦ヴェスパー';$('entryGoal').textContent=f.boss.ringed?'回転する外環・中環・内環を破壊し、中心核を撃て':'① → ② → ③ を破壊し、中央の放熱口を開け';}
  $('entryCard').hidden=isPractice()||(!bossArrival&&f.t>2.25)||paused||f.state!=='flying';
  syncControls();
  if(isPractice()){
    $('missionRead').textContent='練習飛行';$('combo').hidden=true;$('notice').hidden=true;
    if(!bossFight)$('task').textContent='練習飛行　'+(f.index+1)+' / '+LESSONS.length;
    $('cipher').textContent=f.lesson.id==='flagship'?'旗艦演習':f.lesson.id==='circuit'?'中継器 '+f.runes+'灯':'被弾しても続けられます';
    $('lessonName').textContent=(f.done?'✓ ':'')+f.lesson.title;
    const instruction=f.instruction(touch());if($('lessonHint').textContent!==instruction)$('lessonHint').textContent=instruction;
    $('lessonResult').hidden=!f.done;
    $('nextLesson').textContent=f.index+1===LESSONS.length?SECTORS[selected].name+'へ出撃':'次の練習へ';
  }
}
const graphic=[
 '<path d="M4 22l22-13-4 9 19-9m-19 9 22 1m-22 0 17 9" />',
 '<path d="M3 25l15-9-3 7 30-12m-25 15 30-12" />',
 '<path d="m3 23 12-8-2 7c10 1 10-15 21-15h7m-27 17c12-2 13 7 23 3l8-4"/>'
];
function armsBody(){
  return '<p>出撃時の主砲を選択。同じ番号のチップを取ると、最大Lv.4まで育ちます。</p>'+ARMS.map((a,i)=>'<button data-arm="'+a.id+'" aria-pressed="'+(arm===a.id)+'" class="armChoice '+(arm===a.id?'selected':'')+'"><svg class="weaponart" viewBox="0 0 50 36" fill="none" stroke="currentColor" stroke-width="2">'+graphic[i]+'</svg><span><strong>'+String(i+1).padStart(2,'0')+'　'+a.name+' <em>'+a.en+'</em></strong><small>'+a.detail+'</small></span></button>').join('');
}
function guideBody(){
  return '<h3>まずは飛んでみる</h3><p>戦場を押し続けて連射、そのままドラッグで移動します。横置きでは左のパッドでも操縦できます。PCはZ長押しで射撃。「自動連射」（F）をONにすると、指を離しても連射します。機雷は撃つと周囲を巻き込んで連鎖します。橙の敵弾と隔壁を避け、宙域ごとの任務を達成してください。</p>'+
    '<div class="helpRow"><span>移動</span><span>WASD / 矢印<br>スマホは画面をドラッグ</span></div><div class="helpRow"><span>チャージ砲</span><span>Space長押し → 離して発射</span></div><div class="helpRow"><span>視点 / バースト / ポーズ</span><span>V / X / P</span></div>'+
    '<h3>難易度</h3><p>出撃前に選べます。Easyは敵弾が遅く、砲撃をかわす時間と反撃の隙が長め。Hardは敵弾が速く、回避と反撃の判断が早く求められます。練習飛行は全員共通です。</p>'+ 
    '<h3>装備を育てる</h3><p>橙の「P」で次の装備が点灯します。自機のそばに出た絵と右のボタンは同じ候補です。ボタンか C キーで装着。スマホでは移動中に別の指で戦場を軽くタップしても装着できます。緑の番号チップは主砲を切り替え、同じ番号ならレベルが上がります。</p>'+
    '<div class="gearLegend">'+UPGRADES.map((n,i)=>'<span>'+icon(gearKeys[i])+n+'</span>').join('')+'</div><h3>操縦席と巨大旗艦</h3><p>操縦席は機首からの眺めです。横移動して敵を中央の照準に合わせます。左下のレーダーは上が前方、下が後方。旗艦では照準枠が示す部位を①→②→③の順に破壊し、時間内に中央装甲を3枚破壊してください。</p><h3>敵の大砲を逆手に取る</h3><p>砲台の点線は自機を追います。線が止まったら帯の外へ。砲撃が終わったら、光る放熱口を正面に0.5秒捉えると通常弾が通ります。2段階以上のチャージ砲なら一発で装甲を貫けます。無傷でかわして放熱口を壊すと、砲列の弾が消え、周囲の敵も爆発に巻き込まれます。敵弾をかすめるか、反撃を決めるとバーストが充填されます。</p>'+
    '<h3>宙域ごとの攻め方</h3><p>迎撃では金色の輪が隊長機の印です。先に撃墜すると、線でつながった僚機に爆発が伝わります。鋳造炉では青緑の点の間を抜け、炉心の左右の冷却弁を撃ってください。両方を壊すと装甲が5秒間開きます。護衛ではミラへ向かう赤い魚雷を遠くで落とすと盾を1枚獲得します。盾は2枚までで、1枚につき攻撃を1回防ぎます。</p>'+
    '<h3>地上への投弾</h3><p>地上砲座や燃料庫が接近すると自機の前に丸い照準が出ます。施設に重なって金色になったら連射で投弾。燃料庫に命中すると隣の砲座やレーダーも誘爆します。</p>'+ 
    '<h3>レーダー送信と遊撃形態</h3><p>アンテナが現れてから送信まで6秒。その前にレーダー基地を爆撃して壊すと翼が開き、12秒間、左右それぞれで近くの敵を1機ずつ照準します。水色の点線が射程です。枠が付いた敵は、機首を向け直さず後方にも撃てます。射撃を押すか自動連射をONにして、敵の間へ飛び込んでください。チャージ砲と地上への投弾も使えます。送信されると敵機が8秒間速射します。その間に送信元を壊せば解除できます。</p>'+
    '<h3>探査宙域</h3><p>鏡潮の書庫では、碑文を読み、同じ絵の門の中央に機体を通します。第二書庫は右から読みます。失敗した列はもう一度現れます。環蝕の天蓋では、外環・中環・内環の回転軸を順に撃ち、中心核を狙ってください。どちらもデッキで最初から選べます。</p>'+
    '<h3>隔壁</h3><p>背景の岩壁や地上施設には、機体が重なっても通れます。赤橙の斜線が入った隔壁に触れると被弾します。緑の矢印と「通過口」のある隙間に機体の中心を合わせてください。</p>'+
    '<h3>任意の中継回路</h3><p>「電源」から伸びる線をたどり、つながっている門に機体を通してください。3灯点けば星図を解読。8秒間だけ、敵弾が近づいて回収できる緑の星に変わります。ほかの門を選んでも、次の回路で続きを狙えます。</p>'+
    '<p class="note">視点は自由に変更できます。スマホでは片方の指で画面をドラッグしながら、もう片方で下のボタンを操作できます。</p>';
}
function recordsBody(){
  return '<h3>'+difficulty.name+' の航行記録</h3>'+SECTORS.map((s,i)=>{const r=rec(i);return '<div class="recrow"><div><strong>'+s.name+'</strong><small>'+s.type+' · '+(r.mirrorWing?'隠し装備・反照翼発見':r.secret?'星図解読済み':i===4?'環蝕機決戦':'星図未解読')+'</small></div><span>'+numeric(r.best)+'<br>'+(r.lap?'周回 '+r.lap+' クリア':'未クリア')+'</span></div>';}).join('')+
    '<p class="note">同じ難易度で基本の3宙域をクリアすると次の周回が開きます。スコア・クリア・発見は難易度ごとに、このブラウザーに保存されます。</p>'+(!savedOK?'<p class="storageNote">このブラウザーでは記録を保存できません。</p>':'');
}
function showDialog(name){
  if(name==='deck'){if($('dialog').open)$('dialog').close();return;}
  if(f&&f.state==='flying'&&!paused)pauseGame();
  if(dialogPage==='sound'&&name!=='sound')stopPreview();
  dialogPage=name;
  const titles={install:['OFFLINE FLIGHT','ホーム画面に追加'],hangar:['LOADOUT','格納庫'],guide:['FLIGHT MANUAL','遊び方'],records:['FLIGHT LOG','航行記録'],school:['FLIGHT SCHOOL','練習飛行'],sound:['SOUND CHECK','音の確認']};
  $('modalTag').textContent=titles[name][0];$('modalTitle').textContent=titles[name][1];
  $('audioControls').hidden=name!=='sound';$('modalBody').hidden=name==='sound';
  $('modalBody').innerHTML=(name==='install'?installHelp():name==='school'?lessonList():name==='hangar'?armsBody():name==='guide'?guideBody():name==='records'?recordsBody():'')+
    (name==='school'?'<div class="modalfoot"><button class="secondary" data-drill="sortie">本編へ出撃</button></div>':'<div class="modalfoot"><button class="primary" data-close>閉じる</button></div>');
  if(name==='sound')drawSound();
  if(!$('dialog').open)$('dialog').showModal();
}
document.addEventListener('click',e=>{
  const open=e.target.closest('[data-open]'),v=e.target.closest('[data-view]'),s=e.target.closest('[data-sector]'),a=e.target.closest('[data-arm]');
  if(open)showDialog(open.dataset.open);
  if(v&&!f){view=v.dataset.view;book.view=view;remember();syncDeck();previewLoadout();}
  if(s&&!f){selected=Number(s.dataset.sector);syncDeck();previewLoadout();}
  if(a){arm=a.dataset.arm;book.arm=arm;remember();syncDeck();previewLoadout();if(a.closest('dialog')){showDialog('hangar');$('modalBody').querySelector('[data-arm="'+arm+'"]').focus();}}
  if(e.target.closest('[data-close]'))$('dialog').close();
  const drill=e.target.closest('[data-drill]');if(drill){
    $('dialog').close();
    if(drill.dataset.drill==='sortie')start(selected);
    else startPractice(Number(drill.dataset.drill));
  }
});
$('close').onclick=()=>$('dialog').close();
$('dialog').addEventListener('click',e=>{if(e.target!==$('dialog'))return;const r=$('dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('dialog').close();});
let installPrompt=null,offlineReady=false;
function installHelp(){
  if(location.protocol==='file:')return '<p>ホーム画面への追加は公開版で使えます。</p><p><a href="https://gerupon-lgtm.github.io/shot/">公開版を開く</a></p>';
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent));
  return '<p>'+(standalone?'ホーム画面から起動しています。':apple?'共有メニューを開き「ホーム画面に追加」を選んでください。':'ブラウザーのメニューから「アプリをインストール」または「ホーム画面に追加」を選べます。対応ブラウザーで利用できます。')+'</p><p id="offlineState">'+(offlineReady?'オフライン起動の準備ができました。':navigator.serviceWorker?'初回のオフライン準備には接続が必要です。':'このブラウザーではオフライン保存を利用できません。')+'</p>';
}
if('serviceWorker' in navigator&&['https:','http:'].includes(location.protocol)){
  navigator.serviceWorker.register(document.documentElement.dataset.worker+'?v=1.8.0',{updateViaCache:'none'}).then(()=>navigator.serviceWorker.ready).then(()=>{
    offlineReady=true;if(dialogPage==='install'&&$('offlineState'))$('offlineState').textContent='オフライン起動の準備ができました。';
  }).catch(()=>{});
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
window.addEventListener('appinstalled',()=>{installPrompt=null;$('installGame').textContent='インストール済み';});
$('installGame').onclick=async()=>{
  if(installPrompt){const request=installPrompt;installPrompt=null;await request.prompt();await request.userChoice;}
  else showDialog('install');
};
function lessonList(){
  const completed=Array.isArray(book.training)?book.training:[];
  return '<p>機体を動かして、一つずつ試せます。初めてなら「動いて撃つ」から。気になる練習だけ選ぶこともできます。</p><div class="lessonList">'+LESSONS.map((l,i)=>
    '<button data-drill="'+i+'"><span>'+String(i+1).padStart(2,'0')+'</span><b>'+l.title+'</b><small>'+(completed.includes(l.id)?'修了':'練習する')+'</small></button>').join('')+'</div>';
}
function drawSound(){
  const s=sound.musicSignal();
  $('signalState').textContent=s.label;$('audioMeter').value=s.level;
  $('flightSoundLabel').textContent=s.label;
  $('flightMeter').setAttribute('style','--level:'+Math.round(s.level*100)+'%');
  $('previewBgm').textContent=preview?(s.label==='BGM 再生待ち'||sound.failed?'再生をやり直す':'試聴を止める'):(muted?'消音を解除してBGMを試聴':'BGMだけ試聴');
  $('muteAll').textContent=muted?'消音を解除':'全体を消音';
  $('musicMix').value=Math.round(musicVol*100);$('effectMix').value=Math.round(fxVol*100);
  $('musicValue').textContent=Math.round(musicVol*100)+'%';$('fxValue').textContent=Math.round(fxVol*100)+'%';
}
function stopPreview(){
  if(!preview)return;
  sound.setPlaying(false);sound.setLevel(preview.level);sound.step=preview.step;sound.boss=preview.boss;sound.pendingClimax=preview.pending;sound.setView(preview.view);
  preview=null;sound.setMuted(muted);
}
$('previewBgm').onclick=()=>{
  if(preview&&sound.ctx?.state==='running'&&!sound.failed){stopPreview();drawSound();return;}
  if(!preview){
    preview={level:sound.level,step:sound.step,boss:sound.boss,pending:sound.pendingClimax,view:sound.view};
    if(sound.ctx)sound.stopVoices(sound.fx);
    sound.setLevel(isPractice()?0:selected);
    // Begin on the main theme for an immediately recognisable listening check.
    sound.step=4*16;
  }
  if(muted){muted=false;book.muted=false;remember();}
  sound.setMuted(false);const unlocking=sound.unlock();sound.setPlaying(true);drawSound();unlocking.then(drawSound);
};
$('muteAll').onclick=()=>{
  if(preview)stopPreview();muted=!muted;book.muted=muted;remember();syncDeck();drawSound();
};
for(const id of ['musicMix','effectMix'])$(id).addEventListener('input',()=>{
  musicVol=Number($('musicMix').value)/100;fxVol=Number($('effectMix').value)/100;
  sound.setMix(musicVol,fxVol);book.musicVol=musicVol;book.fxVol=fxVol;remember();drawSound();
});
$('audio').onclick=$('flightAudio').onclick=()=>showDialog('sound');
$('dialog').addEventListener('close',()=>{if(!$('dialog').open){stopPreview();dialogPage='';}});
$('practice').onclick=()=>showDialog('school');
$('lessonMenu').onclick=()=>showDialog('school');
$('repeatLesson').onclick=()=>startPractice(f.index);
$('nextLesson').onclick=()=>{if(!isPractice()||!f.done)return;if(f.index+1<LESSONS.length)startPractice(f.index+1);else start(selected);};
$('lapButton').onclick=()=>{lap=lap%unlockLap()+1;syncDeck();};
function activeUI(on){
  document.body.classList.toggle('flying',on);
  $('mask').classList.toggle('departing',false);$('mask').classList.toggle('lost',false);$('mask').classList.toggle('aboveWreck',false);departure=null;lossTime=0;
  $('hitLabel').hidden=true;$('entryCard').hidden=true;
  ['titleblock','standby','sectorhud','setup','shade','demoCaption'].forEach(id=>$(id).hidden=on);
  $('inHud').hidden=!on;$('pilotRail').hidden=!on;$('battlebar').hidden=!on;$('mask').hidden=true;
  $('trainer').hidden=!isPractice();document.body.classList.toggle('training',isPractice());
  $('archiveHud').hidden=true;
  if(!on){$('gearCue').hidden=true;$('combo').hidden=true;$('notice').hidden=true;}
}
function start(i=selected,carry=null){
  stopPreview();sound.setPlaying(false);const unlocked=sound.unlock();keys.clear();drag=null;selected=i;tracked=false;paused=false;acc=0;last=performance.now();
  const routeSeed=(i+1)*73856093 + lap*19349663;
  f=new Flight(i,carry?.view||view,carry?.arm||arm,lap,routeSeed,carry,difficulty.id);f.autoFire=autoFire;resetStick();activeUI(true);
  f.popup(autoFire?'自動連射 ON':touch()?'押して連射、そのままドラッグで移動':'Z長押しで連射 · Fで自動連射',3.4);
  $('entrySector').textContent='SECTOR 0'+(i+1)+' / '+SECTORS[i].en+' · '+f.difficulty.name;$('entryName').textContent=SECTORS[i].name;
  $('entryGoal').textContent=['隊長機を狙い、旗艦を撃破','冷却弁を撃ち、炉心3基を停止','ミラが出口を通るまで約95秒、船体を守れ','碑文と同じ印の門を順にくぐれ','三重環の回転軸を破壊し、中心核を狙え'][i];
  if(sound.ctx)sound.stopVoices(sound.fx);sound.setLevel(i,false);sound.setView(f.view);
  const sortie=f,begin=()=>{if(f===sortie&&live())sound.startRoute();};
  if(sound.ctx?.state==='running')begin();else unlocked.then(begin);
  syncHud();scene($('game'),f);window.scrollTo(0,0);
  document.activeElement?.blur();
}
function startPractice(index){
  const initialView=isPractice()?f.view:view;
  stopPreview();sound.unlock();keys.clear();drag=null;paused=false;tracked=false;acc=0;last=performance.now();
  const continuing=isPractice();f=new TrainingFlight(index,initialView);f.autoFire=autoFire;resetStick();activeUI(true);
  if(!continuing)sound.setLevel(0);
  sound.setView(f.view);sound.setPlaying(true);syncHud();scene($('game'),f);window.scrollTo(0,0);document.activeElement?.blur();
}
$('launch').onclick=()=>start();
function action(label,callback,primary=false){
  const b=document.createElement('button');b.className=primary?'primary':'ghost';b.textContent=label;b.onclick=callback;$('resultActions').append(b);
}
function resetStick(){
  gearTap=null;stick=null;$('movePad').classList.toggle('touching',false);$('stickRing').setAttribute('style','');$('padKnob').setAttribute('style','transform:translate(0,0)');
}
function clearInput(){keys.clear();drag=null;gearPress=null;resetStick();if(f){f.fireHeld=false;f.cancelCharge();}}
function pauseGame(){
  if(!f||f.state!=='flying'||paused)return;paused=true;clearInput();sound.setPlaying(false);sound.silenceCue();
  $('resultTag').textContent='PAUSED';$('resultTitle').textContent='一時停止';$('resultInfo').textContent=isPractice()?'練習飛行':SECTORS[f.sector].name+' · '+f.difficulty.name;
  $('resultActions').replaceChildren();$('resultStats').replaceChildren();action('飛行を再開',resume,true);action('遊び方',()=>showDialog('guide'));
  if(touch()){
    const label=()=>'パッド感度　'+padFeels[padFeel].name+' ▸';
    const b=document.createElement('button');b.className='ghost';b.textContent=label();
    b.onclick=()=>{padFeel=(padFeel+1)%padFeels.length;book.padFeel=padFeel;remember();b.textContent=label();};
    $('resultActions').append(b);
  }
  if(isPractice())action('練習一覧',()=>showDialog('school'));
  action('音の確認',()=>showDialog('sound'));action('デッキに戻る',toDeck);
  $('mask').hidden=false;syncHud();
}
function resume(){if(!paused||!f||$('dialog').open)return;paused=false;last=performance.now();acc=0;$('mask').hidden=true;clearInput();sound.unlock();sound.setPlaying(true);syncHud();document.activeElement?.blur();}
function saveRecord(clear){
  if(isPractice())return;
  const id=SECTORS[f.sector].id,old=rec(f.sector,f.difficulty);records[f.difficulty.id][id]={...old,best:Math.max(old.best||0,f.score),lap:Math.max(old.lap||0,clear?lap:0),secret:Boolean(old.secret||f.secret),mirrorWing:Boolean(old.mirrorWing||f.mirrorWing)};
  remember();
}
function end(){
  if(tracked)return;tracked=true;clearInput();const clear=f.state==='clear';saveRecord(clear);
  $('mask').classList.toggle('departing',clear);$('mask').classList.toggle('lost',!clear);$('mask').hidden=false;
  const impact=f.endPoint||f.p;
  $('mask').classList.toggle('aboveWreck',!clear&&project(f.view,impact.x,impact.z,1,1,f.p).y>.52);
  $('resultTag').textContent=clear?['FLAGSHIP DESTROYED','REACTORS OFFLINE','CONVOY ARRIVED','ARCHIVE DECODED','ECLIPSE BROKEN'][f.sector]:'GAME OVER';$('resultTitle').textContent=clear?'任務達成':'作戦終了';$('resultInfo').textContent=f.reason;
  $('resultStats').innerHTML='<span>'+f.difficulty.name+'</span><span>SCORE '+numeric(f.score)+'</span><span>反撃 '+f.counters+'回</span><span>'+f.bestCombo+' CHAIN</span>'+(f.secret?'<span>星図解読</span>':'');
  $('resultActions').replaceChildren();
  if(clear){
    const all=unlockLap()>lap;
    const next=f.sector>=3?(f.sector===3?4:0):f.sector<2?f.sector+1:all?0:SECTORS.slice(0,3).findIndex((s,i)=>(rec(i).lap||0)<lap);
    const carry={arm:f.arm,view:f.view,gear:f.gear,ranks:f.ranks,shield:f.p.shield,slot:f.slot,energy:f.energy,mirrorWing:f.mirrorWing};
    const newLap=f.sector===2&&all;
    const go=()=>{if(!departure)return;if(f.sector===4){toDeck();return;}if(newLap)lap++;start(next,carry);};
    departure={time:0,next:f.sector===4?'フライトデッキ':SECTORS[next].name,go};action(f.sector===4?'帰投する':'すぐに出発',go,true);
    $('resultTitle').textContent=['旗艦撃破！　ステージクリア','炉心停止！　ステージクリア',newLap?'ミラ脱出！　基本3宙域クリア':'ミラ脱出！　ステージクリア','鏡潮の書庫　解読完了','環蝕機撃破！　天蓋突破'][f.sector];
  }else if(isPractice())action('もう一度練習',()=>startPractice(f.index),true);
  else action('再出撃',()=>start(f.sector),true);
  if(f.escaped)$('resultTitle').textContent='時間切れ　旗艦離脱';
  action('デッキに戻る',toDeck);syncHud();sound.setPlaying(false);
}
function toDeck(){sound.silenceCue();if(sound.ctx)sound.stopVoices(sound.fx);clearInput();f=null;paused=false;tracked=false;sound.setPlaying(false);activeUI(false);syncDeck();drawCards();previewLoadout();drawDemo(0);window.scrollTo(0,0);}
const live=()=>f&&f.state==='flying'&&!paused&&!$('dialog').open;
const can=control=>live()&&(!isPractice()||f.accepts(control));
function shift(){if(!can('view'))return;drag=null;resetStick();f.cycleView();sound.setView(f.view);syncHud();}
$('swap').onclick=shift;$('burstBtn').onclick=()=>{if(can('burst')){f.burst();syncHud();}};
function installGear(){if(can('equip')&&f.upgrade())syncHud();}
function toggleFire(){
  if(!live())return;
  autoFire=!autoFire;book.autoFire=autoFire;f.autoFire=autoFire;remember();syncHud();
}
$('autoFire').onclick=toggleFire;
$('pause').onclick=()=>paused?resume():pauseGame();
$('chargeBtn').addEventListener('pointerdown',e=>{if(!can('charge'))return;e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);f.beginCharge();});
$('chargeBtn').addEventListener('pointerup',()=>{if(live())f.releaseCharge();});
$('chargeBtn').addEventListener('pointercancel',()=>f?.cancelCharge());
$('chargeBtn').addEventListener('click',e=>{if(e.detail===0&&can('charge')){if(f.charging)f.releaseCharge();else f.beginCharge();}});
function dragOrigin(e){
  return {id:e.pointerId,px:e.clientX,py:e.clientY,x:f.p.x,z:f.p.z,tx:f.p.x,tz:f.p.z};
}
function moveDrag(e){
  if(!live()||drag?.id!==e.pointerId)return;e.preventDefault();
  const r=$('screen').getBoundingClientRect(),dx=(e.clientX-drag.px)/r.width,dy=(e.clientY-drag.py)/r.height;
  const flank=f.view==='flank',gain=e.pointerType==='touch'?1.45:1;
  drag.tx=drag.x+(flank?-dy/.363:dx/(f.view==='dive'?.47*(.24+.84*(1-drag.z)):.445))*gain;
  drag.tz=drag.z+(flank?dx/.85:-dy/(f.view==='dive'?.73*(.43+1.14*(1-drag.z)):.815))*gain;
}
const gearButton=$('activate');
gearButton.addEventListener('pointerdown',e=>{
  if(e.button!==0||gearPress||!can('equip'))return;
  e.preventDefault();gearButton.setPointerCapture(e.pointerId);
  gearPress={origin:dragOrigin(e),slot:f.slot,moved:false,overlay:getComputedStyle(gearButton).position==='absolute'};
});
gearButton.addEventListener('pointermove',e=>{
  if(gearPress?.origin.id!==e.pointerId||!live())return;
  const start=gearPress.origin;
  if(!gearPress.moved&&Math.hypot(e.clientX-start.px,e.clientY-start.py)>10){
    gearPress.moved=true;
    if(gearPress.overlay&&!drag&&!stick)drag=start;
  }
  if(gearPress.moved)moveDrag(e);
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])gearButton.addEventListener(event,e=>{
  if(gearPress?.origin.id!==e.pointerId)return;
  const press=gearPress;gearPress=null;
  if(drag?.id===e.pointerId)drag=null;
  if(event==='pointerup'&&!press.moved&&f?.slot===press.slot)installGear();
});
gearButton.addEventListener('click',e=>{if(e.detail===0)installGear();});
const pad=$('movePad');
pad.addEventListener('pointerdown',e=>{
  if(!live()||stick||drag||e.button!==0)return;
  e.preventDefault();pad.setPointerCapture(e.pointerId);
  const rect=pad.getBoundingClientRect();
  stick={id:e.pointerId,x:e.clientX,y:e.clientY,h:0,v:0,rect,radius:Math.max(35,Math.min(53,rect.width*.36))*padFeels[padFeel].radius};
  pad.classList.toggle('touching',true);drawStick(0,0);
});
function drawStick(h,v){
  const x=stick.x-stick.rect.left,y=stick.y-stick.rect.top;
  $('stickRing').setAttribute('style','left:'+x+'px;top:'+y+'px');
  $('padKnob').setAttribute('style','transform:translate('+Math.round(h*18)+'px,'+Math.round(v*18)+'px)');
}
pad.addEventListener('pointermove',e=>{
  if(!live()||stick?.id!==e.pointerId)return;
  e.preventDefault();
  const dx=e.clientX-stick.x,dy=e.clientY-stick.y,d=Math.hypot(dx,dy),r=stick.radius;
  const nx=d?dx/d:0,ny=d?dy/d:0;
  const n=Math.max(0,Math.min(1,(d-5)/(r-5))),speed=n*(.30+.70*n);
  stick.h=nx*speed;stick.v=-ny*speed;
  if(d>r){stick.x=e.clientX-nx*r;stick.y=e.clientY-ny*r;}
  drawStick(nx*Math.min(1,d/r),ny*Math.min(1,d/r));
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(event,e=>{if(stick?.id===e.pointerId)resetStick();});
$('screen').addEventListener('pointerdown',e=>{
  if(!live()||e.button!==0)return;
  if(drag||stick){
    if(e.pointerType==='touch'&&!gearTap&&f.slot>=0&&!f.equipmentFull()&&can('equip')){
      gearTap={id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,slot:f.slot};$('screen').setPointerCapture(e.pointerId);e.preventDefault();
    }
    return;
  }
  e.preventDefault();const s=$('screen');s.setPointerCapture(e.pointerId);
  drag=dragOrigin(e);
});
$('screen').addEventListener('pointermove',e=>{
  if(gearTap?.id===e.pointerId&&Math.hypot(e.clientX-gearTap.x,e.clientY-gearTap.y)>10)gearTap=null;
  moveDrag(e);
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])$('screen').addEventListener(event,e=>{
  if(gearTap?.id===e.pointerId){
    const tap=gearTap;gearTap=null;
    if(event==='pointerup'&&(drag||stick)&&f?.slot===tap.slot&&e.timeStamp-tap.at<=300&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<=10)installGear();
  }
  if(drag?.id===e.pointerId){drag=null;gearTap=null;}
});
window.addEventListener('keydown',e=>{
  if(!f&&e.code==='Enter'&&!e.repeat&&!$('dialog').open&&[document.body,document.documentElement].includes(document.activeElement)){e.preventDefault();start();return;}
  if(!f||$('dialog').open||e.metaKey||e.ctrlKey||e.altKey)return;
  const known=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space','KeyZ','KeyF','KeyV','KeyC','KeyX','KeyP','Escape'];
  if(!known.includes(e.code))return;
  if(paused&&e.code!=='KeyP'&&e.code!=='Escape')return;
  if(f.state!=='flying')return;e.preventDefault();
  if(e.repeat)return;
  if(e.code==='KeyP'||e.code==='Escape'){paused?resume():pauseGame();return;}
  keys.add(e.code);if(e.code==='KeyF')toggleFire();if(e.code==='Space'&&can('charge'))f.beginCharge();if(e.code==='KeyV')shift();if(e.code==='KeyC')installGear();if(e.code==='KeyX'&&can('burst'))f.burst();
});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='Space'&&live()){e.preventDefault();f.releaseCharge();}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopPreview();if(live())pauseGame();}});
window.addEventListener('blur',()=>{if(live())pauseGame();});
window.addEventListener('resize',()=>{
  if(!f){drawCards();drawDemo(0);return;}
  clearInput();
  if(departure)extraction($('game'),f,departure.time);
  else if(f.state==='lost')failureScene($('game'),f,lossTime);
  else scene($('game'),f);
});
const has=(a,b)=>keys.has(a)||keys.has(b)?1:0,clip=n=>Math.max(-1,Math.min(1,n));
function tick(now){
  requestAnimationFrame(tick);
  if(now>=signalAfter&&(f||dialogPage==='sound')){drawSound();signalAfter=now+110;}
  const dt=Math.min(.08,Math.max(0,(now-last)/1000));last=now;
  if(f){
    if(live()){
      acc+=dt;
      while(acc>=1/60&&f.state==='flying'){
        let u=has('ArrowRight','KeyD')-has('ArrowLeft','KeyA'),v=has('ArrowUp','KeyW')-has('ArrowDown','KeyS');
        if(stick){u=stick.h;v=stick.v;}
        f.fireHeld=Boolean(drag||stick||keys.has('KeyZ'));
        let dx=f.view==='flank'?v:u,dz=f.view==='flank'?u:v;
        if(drag){dx=clip((drag.tx-f.p.x)*14);dz=clip((drag.tz-f.p.z)*24);}
        else if(!stick&&dx&&dz){dx*=.7071;dz*=.7071;}
        f.step(1/60,dx,dz);acc-=1/60;
      }
      if(now>=hudAfter){syncHud();hudAfter=now+90;}
      if(f.state==='flying'){
        const point=scene($('game'),f),cue=$('gearCue');
        if(!cue.hidden){
          cue.style.left=(point.x*100)+'%';cue.style.top=(point.y*100)+'%';
          cue.classList.toggle('left',point.x>.50);
        }
      }
    }
    const events=f.events.splice(0);
    if(isPractice()&&f.done&&!tracked){
      tracked=true;const ids=Array.isArray(book.training)?book.training:[];
      if(!ids.includes(f.lesson.id)){book.training=[...ids,f.lesson.id];remember();}
      syncHud();
    }
    if(!tracked&&f.state!=='flying')end();
    for(const event of events){if(tracked&&f.state!=='flying'&&!['clear','lose'].includes(event))continue;if(event==='boss')sound.setLevel(f.sector,true);else if(event==='discovery'){saveRecord(false);sound.effect('gate');}else sound.effect(event);}
    if(tracked&&f.state==='lost'&&!document.hidden&&lossTime<1.8){lossTime+=dt;failureScene($('game'),f,lossTime);}
    if(departure&&!document.hidden&&!$('dialog').open){
      departure.time+=dt;
      $('resultStats').setAttribute('style','--transfer:'+Math.max(0,(1-departure.time/4.5)*100)+'%');
      $('resultInfo').textContent=f.reason+'　｜　'+departure.next+'へ '+Math.max(0,Math.ceil(4.5-departure.time))+'秒';
      if(departure.time>=4.5)departure.go();else extraction($('game'),f,departure.time);
    }
  }else if(!document.hidden&&!$('dialog').open){drawDemo(dt);}
}
syncDeck();drawCards();drawDemo(0);requestAnimationFrame(tick);
