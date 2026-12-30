import {Flight, VERSION, SECTORS, BRIEFING_TIME, ARMS, VIEWS, UPGRADES, FLAGSHIP_APPROACH, ESCORT_TIME, EFFECT_TIME, STAR_POINTS, EXIT_BOOST_TIME, exitBoostProgress, RADAR_REINFORCEMENT_DELAY, DIFFICULTIES, HULL_MAX, BURST_MAX, difficultyFor} from './flight.js?v=3.14.1';
import {scene,extraction,failureScene,project} from './render.js?v=3.14.1';
import {drawFinale} from './finale.js?v=3.14.1';
import {dragTarget} from './geometry.js?v=3.14.1';
import {SoundEngine,DEFAULT_BGM_VOLUME,DEFAULT_FX_VOLUME} from './audio.js?v=3.14.1';
import {TrainingFlight,LESSONS} from './training.js?v=3.14.1';
import {makeDemo,makeTitleMonitor,flyDemo,DEMO_REEL} from './attract.js?v=3.14.1';
import {drawArchiveRibbon} from './spectacle.js?v=3.14.1';
import {SIGILS, ARCHIVE_ROOMS, CROWN_APPROACH, moonGiftName, archiveStoneIndex} from './expedition.js?v=3.14.1';
import {OPERATIONS,tideProgress,AID_SECONDS,DECK,TIDE,nextLeg,phaseOf,operationOf,operationBurstWindow} from './campaign.js?v=3.14.1';
import {flightSnapshot,restoreFlight,putEntry} from './logbook.js?v=3.14.1';
import {MUSIC} from './music.js?v=3.14.1';
import {connectPwa} from './pwa.js?v=3.14.1';
const $=q=>document.getElementById(q);
const RADIO_REVEAL_DELAY=.24;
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
 charge:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="1"/>',
 burst:'<path d="m3 14 5 1-1-7 5 4 3-9 2 9 5-2-3 6 3 2-6 1-3 3-4-3-6 1 3-3z"/>',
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
const recordedClips=$('recordedSoundtrack')?JSON.parse($('recordedSoundtrack').textContent):null;
const soundtrackBase=location.protocol==='file:'&&!recordedClips?null:new URL('soundtrack/',new URL(document.documentElement.dataset.worker,location.href));
const sound=new SoundEngine(soundtrackBase,VERSION,recordedClips),storeKey='arcade-flight-progress';
let book={},savedOK=true;
try{book=JSON.parse(localStorage.getItem(storeKey)||'{}')||{};if(typeof book!=='object'||Array.isArray(book))book={};}catch{book={};savedOK=false;}
const recordMap=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
book.sectors=recordMap(book.sectors);
book.recordsByDifficulty=recordMap(book.recordsByDifficulty);
const newPilot=!book.difficulty&&!book.training&&!book.flown&&!Object.keys(book.sectors).length&&!readStore('sikumi-resume-v3',null)&&!readStore('sikumi-sortie-v3:normal:normal',[]).length;
let difficulty=difficultyFor(newPilot?'easy':book.difficulty),logLevel=null,returnLeg=null;
const dailyGoals=[['かすり15回','grazes',15],['30機撃破','kills',30],['最大CHAIN 8','bestCombo',8]];
const dayNumber=()=>Math.floor((Date.now()+9*3600000)/86400000);
const goalToday=()=>dailyGoals[dayNumber()%dailyGoals.length];
const challenges={sprint:'90秒スコアアタック',rush:'ボス連戦'};
const paints=[null,['#743851','#ffb3a5'],['#384687','#d4c4ff']];
const album=readStore('flight-album-v1',[]);
const memories=Array.isArray(album)?album.filter(m=>typeof m?.label==='string'):[];
const encounterKeys=new Set(memories.filter(m=>readStore('encounter:'+m.label,null)).map(m=>m.label));
function collect(label,body=''){
  if(!label||memories.some(m=>m.label===label&&(m.body===body||label.startsWith('勲章'))))return;
  memories.push({label,body});writeStore('flight-album-v1',memories);
}
function safeLabel(str){return String(str).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');}
function gallery(){
 const badges=memories.filter(m=>m.label.startsWith('勲章')).length;
 return '<label class="gunGuard"><input type="checkbox" id="guardGun" '+(book.guardGun!==false?'checked':'')+'> 弱い主砲に持ち替えず、予備を強化</label><h3>機体カラー</h3><div class="logTabs">'+['標準','珊瑚','藤色'].map((n,i)=>'<button data-color="'+i+'" aria-pressed="'+((book.paint||0)===i)+'" '+(i>badges?'disabled':'')+'>'+n+(i>badges?'・勲章'+i+'個':'')+'</button>').join('')+'</div>'+
 '<h3>出撃の思い出</h3><p>任務達成で視点別の勲章、無傷で特別な勲章を獲得。受信した通信や発見もここに残ります。</p>'+
 memories.slice().reverse().map((m,i)=>{
   const number=memories.slice(0,memories.length-i).filter(x=>x.label.startsWith('猫の目撃')).length;
   return '<details class="sortieLog"><summary>'+safeLabel(m.label.startsWith('猫の目撃')?'猫の目撃記録 No.'+String(number).padStart(3,'0')+'　'+m.label.slice(5):m.label)+'</summary><p>'+safeLabel(m.body)+'</p>'+(encounterKeys.has(m.label)?'<button class="secondary" data-replay="'+(memories.length-1-i)+'">演出を再生</button>':'')+'</details>'}).join('');
}
const records={normal:book.sectors};
for(const id of ['easy','hard'])records[id]=book.recordsByDifficulty[id]=recordMap(book.recordsByDifficulty[id]);
function remember(){try{localStorage.setItem(storeKey,JSON.stringify(book));savedOK=true;}catch{savedOK=false;}}
let selected=0,lap=1,view=VIEWS.some(x=>x.id===book.view)?book.view:'orbit',arm=ARMS.some(x=>x.id===book.arm)?book.arm:'fan',muted=book.muted===true;
let f=null,paused=false,tracked=false,last=performance.now(),acc=0,lastPoster=-1,drag=null,hudAfter=0;
let chargePointer=null;
let finale=null,flyby=null;
let departure=null,pilotExitTime=0,lossTime=0,lastShownRadio=null,lastAudibleRadio=null,lastBriefingFlight=null,radioFlash=null;
let autoFire=book.autoFire!==false,stick=null,gearTap=null,gearPress=null;
const padFeels=[{name:'精密',radius:1.17},{name:'標準',radius:1},{name:'機敏',radius:.79}];
let padFeel=Number.isInteger(book.padFeel)&&padFeels[book.padFeel]?book.padFeel:1;
let dialogPage='',preview=null,signalAfter=0;
let openingWanted=false;
const touch=()=>matchMedia('(any-pointer:coarse)').matches;
const isPractice=()=>f instanceof TrainingFlight;
const mixValue=(v,d)=>Number.isFinite(v)?Math.max(0,Math.min(1,v)):d;
let musicVol=mixValue(book.musicVol,DEFAULT_BGM_VOLUME),fxVol=mixValue(book.fxVol,DEFAULT_FX_VOLUME);
sound.setMix(musicVol,fxVol);
const keys=new Set(),numeric=n=>String(Math.max(0,Math.floor(n||0))).padStart(6,'0');
const rec=(i,level=difficulty)=>records[level.id][SECTORS[i].id]||{};
const journalPrefix='sikumi-sortie-v3:',resumeKey='sikumi-resume-v3';
let launchMode='normal',sortie=null,entry=null,recordTab='normal',checkpointAt=0;
function readStore(key,otherwise){try{return JSON.parse(localStorage.getItem(key))??otherwise;}catch{return otherwise;}}
function writeStore(key,value){try{if(value===null)localStorage.removeItem(key);else localStorage.setItem(key,JSON.stringify(value));return true;}catch{savedOK=false;return false;}}
function journal(mode,level=difficulty.id){
  return readStore(journalPrefix+mode+':'+level,[]);
}
function latestCheckpoint(){return readStore(resumeKey,null);}
const storyHistoryKey='sikumi-flight-history-v1';
function storyHistory(){
  const saved=readStore(storyHistoryKey,{});
  return {archive:Array.isArray(saved.archive)?saved.archive:[],heard:Array.isArray(saved.heard)?saved.heard:[]};
}
function recordArchiveAttempt(won){
  if(f.archive.room<1&&!won&&!f.archive.arcSolved)return;
  const history=storyHistory();
  const attempts=history.archive.filter(attempt=>attempt.id!==sortie.id+':'+f.lap);
  attempts.push({id:sortie.id+':'+f.lap,won,arc:f.archive.arcSolved===true,secondRetry:f.archive.secondRetry===true});
  history.archive=attempts.slice(-6);writeStore(storyHistoryKey,history);
}
function rememberCall(id){
  const history=storyHistory();
  if(!history.heard.includes(id)){history.heard.push(id);writeStore(storyHistoryKey,history);}
  f.storyMemory.heard=history.heard;
}
let pendingFirstSave=null;
function ownsCheckpoint(){
  const saved=latestCheckpoint();
  return saved?saved.sortie.id===sortie.id:pendingFirstSave===sortie.id;
}
function updateCheckpoint(value){
  if(ownsCheckpoint()&&writeStore(resumeKey,value))pendingFirstSave=null;
}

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
$('routeSelect').add(new Option('通常出撃','normal'));
const freeGroup=document.createElement('optgroup');freeGroup.label='自由出撃　作戦を選ぶ';
OPERATIONS.forEach(op=>freeGroup.append(new Option(op.name+' ・'+['旗艦攻略','護衛と書庫','発艦阻止','環の破壊'][OPERATIONS.indexOf(op)],String(op.start))));
$('routeSelect').append(freeGroup);
for(const [key,label] of Object.entries(challenges))$('routeSelect').add(new Option(label,key));
const DEMO_IDLE_MS=12000;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
const demoEffects=new Set(['shot','chargeReady','chargeFire','chargeFull','hit','down','beam','lock','phaseAlert','burst','gate','radar','break','shift','damage','pickup','wingPulse','discovery','multiKill']);
let reelIndex=0,demo=makeTitleMonitor(view,arm),lastDeckInput=performance.now(),demoActive=false;
const attractScreen=$('attractScreen'),titleSurfaces=document.querySelectorAll('header.top,main');
let titleFocus=null,demoWakeLock=null,demoWakePending=false;
function resetTitleMonitor(){
  demo=makeTitleMonitor(view,arm);
}
async function keepDemoScreenAwake(){
  if(!demoActive||document.hidden||!navigator.wakeLock||demoWakeLock||demoWakePending)return;
  demoWakePending=true;
  try{
    const lock=await navigator.wakeLock.request('screen');
    if(!demoActive||document.hidden){
      await lock.release();
    }else if(!lock.released){
      demoWakeLock=lock;
      lock.addEventListener('release',()=>{if(demoWakeLock===lock)demoWakeLock=null;},{once:true});
    }
  }catch{
    // The browser can decline to keep the screen awake.
  }finally{
    demoWakePending=false;
  }
}
function releaseDemoScreen(){
  const lock=demoWakeLock;
  demoWakeLock=null;
  if(lock&&!lock.released)lock.release().catch(()=>{});
}
window.addEventListener('pagehide',releaseDemoScreen);
function stopAttract(){
  if(!demoActive)return;
  demoActive=false;lastDeckInput=performance.now();
  releaseDemoScreen();
  document.body.classList.remove('attracting');
  attractScreen.hidden=true;
  for(const surface of titleSurfaces)surface.inert=false;
  if(!document.hidden)titleFocus?.focus({preventScroll:true});
  titleFocus=null;
  if(sound.ctx)sound.stopVoices(sound.fx);
  resetTitleMonitor();openingLabel();
}
function beginDemoClip(index){
  reelIndex=index;
  const clip=DEMO_REEL[reelIndex];
  demo=makeDemo(clip.sector,clip.view,clip.arm,clip);
  keepDemoScreenAwake();
}
function startAttract(){
  openingWanted=false;sound.setPlaying(false);sound.silenceCue();
  titleFocus=document.activeElement;
  demoActive=true;document.body.classList.add('attracting');openingLabel();
  for(const surface of titleSurfaces)surface.inert=true;
  attractScreen.hidden=false;attractScreen.focus({preventScroll:true});
  beginDemoClip(0);
}
function demoEffect(event){
  if(demoEffects.has(event))sound.effect(event==='discovery'?'gate':event);
}
function returnToTitle(){
  if(!demoActive)return;
  if(!muted&&sound.ctx?.state!=='running')sound.unlock();
  stopAttract();drawDemo(0);
}
attractScreen.addEventListener('click',returnToTitle);
function noteDeckInput(event){
  if(f||!event.isTrusted)return;
  if(demoActive){
    if(event.type==='keydown'){
      event.preventDefault();event.stopImmediatePropagation();
      if(!event.repeat)returnToTitle();
    }
    return;
  }
  lastDeckInput=performance.now();
  if($('standby').contains(event.target))return;
  if(!muted&&sound.ctx?.state!=='running'&&(event.type==='click'||event.type==='keydown'))sound.unlock();
}
for(const event of ['pointerdown','keydown','click','wheel'])
  document.addEventListener(event,noteDeckInput,true);
function previewLoadout(){
  stopAttract();lastDeckInput=performance.now();
  demo=makeTitleMonitor(view,arm,selected);
}
function drawDemo(dt){
  const wait=Math.max(0,DEMO_IDLE_MS-(performance.now()-lastDeckInput));
  if(!demoActive&&wait===0&&!document.hidden&&!$('dialog').open&&(!openingWanted||muted))startAttract();
  const previewChoice=demo.previewUntil!=null;
  if(!demoActive)$('demoLaunch').hidden=!previewChoice;
  if(demoActive||previewChoice||!reduceMotion.matches){
    demo.acc+=dt;
    while(demo.acc>=1/60){flyDemo(demo,1/60,demoActive?demoEffect:undefined);demo.acc-=1/60;}
  }
  const f=demo.f,s=SECTORS[f.sector],canvas=$(demoActive?'attractGame':'game');
  if(!f.controllable&&(f.state==='clear'||f.state==='withdrawn'))extraction(canvas,f,demo.outro);
  else if(f.state==='lost')failureScene(canvas,f,demo.outro);
  else scene(canvas,f);
  if(demoActive){
    if(demo.outro>1.6||demo.age>=DEMO_REEL[reelIndex].seconds)beginDemoClip((reelIndex+1)%DEMO_REEL.length);
    return;
  }
  setText('skyLabel',OPERATIONS[operationOf(f.sector)].name+' / '+s.en);
  setText('demoName',f.state==='clear'?'作戦完了':f.boss?(f.boss.ringed?'環蝕機アステリオン':'旗艦ヴェスパー'):s.name);
  setText('demoMode',previewChoice?'装備プレビュー　'+VIEWS.find(v=>v.id===f.view).name+' × '+ARMS.find(a=>a.id===f.arm).name:'');
  if(f.archive)archiveHud(f);else $('archiveHud').hidden=true;
  if(demo.outro>1.6||(previewChoice&&demo.age>=demo.previewUntil))resetTitleMonitor();
}
function showMissionOrder(order){
  const target=$('entryGoal'),split=order.indexOf('を')+1;
  if(split===0||split===order.length){target.textContent=order;return;}
  const subject=document.createElement('span'),action=document.createElement('span');
  subject.className=action.className='briefPhrase';
  subject.textContent=order.slice(0,split);action.textContent=order.slice(split);
  target.replaceChildren(subject,document.createElement('wbr'),action);
}
function archiveHud(f){
  const a=f.archive;$('archiveHud').hidden=!a||f.briefingRemaining>0||a.phase==='dispatch'||Boolean(a.moonTrail)||f.state!=='flying'||(a.welcomed&&f.t<15);
  if(!a)return;
  const room=ARCHIVE_ROOMS[a.room],key=[a.room,a.step,...a.stones.map(stone=>stone.join(''))].join('/');
  if($('inscription').dataset.pattern===key)return;
  $('inscription').dataset.pattern=key;
  const stone=archiveStoneIndex(a),position=['左','中央','右'][stone];
  const rule=stone===undefined?'三つの封印を解除':a.room===2?'月・翼・星のうち、枠にない印の門へ':
    a.stones[stone].length?'枠に描かれた印と同じ門へ':'ほかの2枚にない印の門へ';
  $('archiveRead').textContent=room.name;
  $('archiveFocus').textContent=position?position+'の石板を読む':'解読完了';
  $('archiveRule').textContent=rule;
  $('inscription').setAttribute('aria-label','石板を読む順は'+room.read+'。'+
    a.stones.map(s=>s.length?s.map(i=>SIGILS[i]).join('と'):'欠けた石').join('、')+'。解除 '+a.step+' / 3');
  drawArchiveRibbon($('inscription'),a);
}
$('routeSelect').onchange=e=>{if(!f){launchMode=challenges[e.target.value]?e.target.value:e.target.value==='normal'?'normal':'free';selected=launchMode==='free'?Number(e.target.value):0;syncDeck();previewLoadout();}};
$('powergauge').innerHTML=UPGRADES.map((name,i)=>'<span title="'+name+'" aria-label="'+name+'">'+icon(gearKeys[i])+'<i class="gearLevel" aria-hidden="true"><i></i><i></i></i></span>').join('');
for(const level of DIFFICULTIES){
  $('level-'+level.id).onchange=event=>{
    if(f||!event.target.checked)return;
    difficulty=level;book.difficulty=level.id;remember();syncDeck();
    const saved=launchMode==='normal'&&latestCheckpoint();
    if(saved&&difficultyFor(saved.sortie.level)!==level)chooseSortie(saved);
  };
}
function syncDeck(){
  const first=newPilot&&!book.flown;
  $('practice').classList.toggle('recommended',first);
  setText('practice',first?'初めての練習':'練習飛行');
  const dailyBest=readStore('daily:'+difficulty.id,null);
  setText('dailyBest',dailyBest?.day===dayNumber()?'本日 '+numeric(dailyBest.score):goalToday()[0]);
  for(const level of DIFFICULTIES)$('level-'+level.id).checked=level===difficulty;
  const runs=journal(launchMode).filter(r=>!r.continues&&(launchMode!=='free'||r.op===operationOf(selected)));
  $('bestMode').textContent=difficulty.name+(launchMode==='normal'?' · 最長連続':challenges[launchMode]?' · 挑戦 BEST':' · 作戦 BEST');
  $('best').textContent=launchMode==='normal'?Math.max(0,...runs.map(r=>r.longest||0))+'面':numeric(Math.max(0,...runs.map(r=>r.score)));
  $('routeSelect').value=launchMode==='free'?String(selected):launchMode;
  setText('routeBrief',launchMode==='sprint'?'日替わり目標　'+goalToday()[0]:launchMode==='rush'?'ヴェスパー → アステリオン':launchMode==='normal'?'全4作戦を通して飛ぶ':'選んだ作戦の冒頭から飛ぶ');
  const saved=launchMode==='normal'&&latestCheckpoint();
  const archive=storyHistory().archive,visitsArchive=launchMode==='normal'||selected===2;
  $('archiveHintOption').hidden=!visitsArchive||archive.filter(attempt=>attempt.secondRetry).length<2;
  $('reconOption').hidden=launchMode!=='normal'||archive.filter(attempt=>attempt.won||attempt.arc).length<2;
  $('flightOptions').hidden=$('archiveHintOption').hidden&&$('reconOption').hidden;
  const sameLevel=saved&&difficultyFor(saved.sortie.level)===difficulty;
  setText('launchLabel',challenges[launchMode]?'挑戦する':launchMode==='free'?'作戦に出撃':saved?(sameLevel?'再開／新規':'出撃を選ぶ'):'出撃する');
  $('cameraDetail').textContent=VIEWS.find(v=>v.id===view).detail;
  $('weaponDetail').textContent=ARMS.find(a=>a.id===arm).detail;
  $('lapButton').hidden=true;
  for(const el of document.querySelectorAll('#setup .choice')){
    el.setAttribute('aria-pressed',String(el.dataset.view===view||el.dataset.arm===arm));
  }
  sound.setMuted(muted);syncSoundSwitch();
}
function syncSoundSwitch(){
  const symbol=icon(muted?'mute':'audio'), button=$('soundToggle');
  button.setAttribute('aria-pressed',String(!muted));
  const waiting=f&&!muted&&sound.ctx?.state!=='running';
  button.setAttribute('aria-label',waiting?'ゲーム音の再生を試す':'ゲーム音');
  setText('soundState',muted?'OFF':waiting?'待機':'ON');
  button.querySelector('.ico').innerHTML=symbol;
  openingLabel();
}
function changeMute(value){
  muted=value;book.muted=value;remember();sound.setMuted(value);syncSoundSwitch();
}
function openingPlaying(){
  return openingWanted&&!muted&&sound.opening&&sound.playing&&!sound.failed&&sound.ctx?.state==='running';
}
function openingLabel(){
  const playing=openingPlaying();
  $('standby').setAttribute('aria-pressed',String(playing));
  setText('openingLabel',musicVol===0?'♪ BGM音量 0・設定':
    !openingWanted||muted?'♪ オープニング再生':
    !playing?'♪ タップで再開':
    !soundtrackBase?'♪ 音源なし・停止':
    sound.trackRetry!==null?'♪ 再接続待ち・停止':
    !sound.track&&sound.timer===null?'♪ 読み込み中…':'♫ オープニング停止');
}
function playOpening(){
  if(f||demoActive||preview||!openingWanted||muted||document.hidden||!musicVol)return;
  // Keep the request even when resume() must wait for a user gesture.
  if(!sound.opening||!sound.playing)sound.startOpening();
  if(sound.ctx?.state!=='running'||sound.failed)sound.unlock();
  openingLabel();
}
$('standby').onclick=()=>{
  if(!musicVol){showDialog('volume');return;}
  if(openingPlaying()){
    openingWanted=false;sound.setPlaying(false);sound.silenceCue();openingLabel();return;
  }
  openingWanted=true;
  if(muted)changeMute(false);
  playOpening();
};
const hullSegments=Array.from($('hullSegments').children);
function syncHull(){
  const hp=f.p.hp,repair=f.hullRepair,meter=$('hp');
  setText('hullRead','耐久 '+hp+'/'+HULL_MAX);
  meter.setAttribute('aria-valuenow',String(hp));
  meter.classList.toggle('critical',hp<=1);
  hullSegments.forEach((segment,i)=>segment.classList.toggle('off',i>=hp));
  const recovering=Boolean(repair&&f.t-repair.at<1.8);
  if(recovering)setText('hullRecovery','耐久＋'+repair.amount);
  $('hullRecovery').hidden=!recovering;
}
function controlFace(id,title,detail,key,ready,disabled){
  const btn=$(id),face='<b>'+title+'</b><small>'+detail+(key?' <kbd>'+key+'</kbd>':'')+'</small>';
  const content=btn.querySelector('.attackCopy')??btn;
  if(content.innerHTML!==face)content.innerHTML=face;
  btn.disabled=disabled;btn.classList.toggle('ready',ready&&!disabled);
  btn.setAttribute('aria-label',title+'　'+detail+(key?' '+key:''));
}
let gearBounds;
function syncControls(){
  gearBounds=null;
  const available=f.controllable&&!paused;
  const allowed=name=>available&&(!f.recovering||['view','equip'].includes(name))&&(!isPractice()||f.accepts(name));
  const equip=f.slot>=0,full=equip&&f.equipmentFull();
  const mobileGear=controlLayout!=='desktop',canEquip=allowed('equip')&&equip&&!full;
  const installed=f.lastEquip&&f.t-f.lastEquip.at<1.4,slot=installed?f.lastEquip.slot:f.slot,cue=$('gearCue');
  const confirmed=mobileGear&&available&&installed&&!equip;
  const symbol=confirmed?gearKeys[slot]:equip?gearKeys[f.slot]:'capsule';
  for(const glyph of gearIcons){
    if(glyph.dataset.symbol!==symbol){glyph.dataset.symbol=symbol;glyph.innerHTML=icon(symbol);}
  }
  cue.hidden=!available||slot<0||mobileGear||(isPractice()&&f.lesson.id!=='equipment');
  if(!cue.hidden){
    if(cue.dataset.slot!==String(slot)){cue.dataset.slot=String(slot);$('cueIcon').innerHTML=icon(gearKeys[slot]);}
    $('cueName').textContent=UPGRADES[slot]+(installed?' 装着':full?' 上限':'');
    cue.classList.toggle('installed',Boolean(installed));cue.classList.toggle('capped',!installed&&full);
  }
  nearEquip.hidden=!mobileGear||(!canEquip&&!confirmed);
  gearButton.hidden=mobileGear&&nearEquip.hidden;
  for(const btn of gearButtons)btn.classList.toggle('installed',Boolean(confirmed));
  if(mobileGear){
    const name=confirmed?'装着済':equip?UPGRADES[f.slot]:'';
    setText('equipFace',name);
    setText('nearEquipFace',name);
    for(const btn of gearButtons){
      btn.setAttribute('aria-label',confirmed?UPGRADES[slot]+' 装着済':name?name+'を装備':'装備');
      btn.disabled=!canEquip;
      btn.classList.toggle('ready',canEquip);
    }
  }else{
    controlFace('activate',equip?(full?'装備上限':'装備'):'P待ち',equip?UPGRADES[f.slot]:'Pを取って選択','C',equip,!canEquip);
  }
  const tip=available?f.weaponTip:null;
  const suggestCharge=tip?.button==='charge',suggestBurst=tip?.button==='burst';
  $('chargeBtn').classList.toggle('lessonPrompt',suggestCharge);
  $('burstBtn').classList.toggle('lessonPrompt',suggestBurst);
  const grade=f.charge>=1.65?'Ⅲ 最大':f.charge>=.85?'Ⅱ 貫通':'Ⅰ 充填';
  const charged=f.charging&&f.charge>=.22;
  const pawCue=f.pawCue;
  const pawHint=pawCue==='ready'&&charged?'今！ 離して連携':pawCue?(charged?'前足が光ったら離す':'猫と連携　長押し'):'';
  $('chargeBtn').classList.toggle('pawReady',pawCue==='ready');
  const b=f.boss,target=b?.nodes?.[b.nodeIndex]||b;
  const armorTarget=target&&!b.dead&&b.mode!=='arrive'&&(target!==b||b.open);
  controlFace('chargeBtn',f.charging?grade:'Charge Shot',paused?'一時停止中':isPractice()&&!f.accepts('charge')?'この練習では使いません':suggestCharge?tip.label:pawHint?pawHint:charged?'離して発射':f.charging?'押し続ける':armorTarget?'Ⅱ以上で装甲破断':'長押しで充填','Space',charged,!allowed('charge'));
  $('chargeBtn').setAttribute('style','--charge:'+Math.min(100,f.charge/1.65*100)+'%');
  const stock=f.burstStock,purge=f.canPurge,burst=(stock>0||purge)&&f.cool<=0;
  const barrage=operationBurstWindow(f)||b&&!b.dead&&(b.mode==='lock'||b.mode==='fire'||(b.salvoAt>f.t&&b.salvoAt-f.t<1.5&&(b.ringed||b.mode==='shield')));
  const reserve=stock<BURST_MAX&&stock>0&&f.burstPercent>0?f.burstPercent+'% · ':'';
  const burstHint=f.cool>0?'冷却中':barrage?'砲撃を止める':'敵弾を一掃';
  controlFace('burstBtn',purge?'装備パージ':stock?'Burst '+stock+'/'+BURST_MAX:'Burst '+f.burstPercent+'%',paused?'一時停止中':isPractice()&&!f.accepts('burst')?'この練習では使いません':purge?'ミサイルを放棄':suggestBurst?tip.label:stock?reserve+burstHint:'かすめて充填','X',burst,!allowed('burst')||!burst);
  controlFace('swap','視点切替',VIEWS.find(v=>v.id===f.view).name,'V',false,!allowed('view'));
  $('pause').disabled=!f.controllable;
  $('autoFire').setAttribute('aria-pressed',String(autoFire));$('autoFire').disabled=!available;
  $('fireState').textContent=autoFire?'ON':'OFF';
  $('autoFire').title=autoFire?'自動連射を切る (F)':'自動連射を入れる (F)';
  for(const [i,c] of [...$('powergauge').children].entries()){
    const level=f.equipmentLevel(i),max=f.equipmentFull(i);
    c.classList.toggle('active',i===f.slot);c.classList.toggle('capped',max);
    if(c.dataset.level!==String(level))c.dataset.level=String(level);
    const label=UPGRADES[i]+' '+level+'/2'+(max?' 上限':'');
    if(c.title!==label){c.title=label;c.setAttribute('aria-label',label);}
  }
  const indicator=$('gearStatus');
  indicator.hidden=!allowed('equip')||(!equip&&!installed);
  if(!indicator.hidden){
    setText('gearStatus',equip?UPGRADES[f.slot]+(full?'　上限':'　装備可'):UPGRADES[f.lastEquip.slot]+'　装着');
    indicator.classList.toggle('ready',canEquip);
  }
  $('activate').classList.toggle('capped',full);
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
  if(f.aid?.arrived&&!f.aid.departed)show('ally',f.aid.joined?'合体火力':'僚機援護',f.aid.end-f.t,AID_SECONDS,'mint');
  if(f.deck?.commander)show('launchClock','指揮機離陸',f.deck.departAt-f.t,19/f.difficulty.fireRate,'amber');
  if(f.deck?.group[0]?.onDeck&&!f.deck.group[0].dead)show('launchWave','隊長機発艦',f.deck.launch-f.t,5.8/f.difficulty.fireRate,'amber');
  if(f.rail?.recoilUntil>f.t)show('railVent','放熱口開放',f.rail.recoilUntil-f.t,Math.max(3,3.4*f.difficulty.openingTime),'mint');
  if(f.sector===1&&f.t>126)show('forgeClose','防護扉閉鎖',144-f.t,18,'danger');
  if(f.rail?.phase==='coupling')show('couple','砲車連結',f.rail.deadline-f.t,16,'amber');
  if(f.boss?.deadline!=null&&!f.boss.dead)show('escape','旗艦離脱',f.boss.deadline-f.t,f.difficulty.escapeTime,f.boss.deadline-f.t<=10?'danger':'amber');
  const boss=f.boss,weak=boss?.nodes?.[boss.nodeIndex]||boss;
  if(boss){show('jam','砲撃停止',boss.jammedUntil-f.t,3,'mint');show('breach','装甲破断',weak.breachUntil-f.t,3,'mint');}
  $('formDetail').hidden=!f.transformed||paused||f.state!=='flying';
  if(!$('formDetail').hidden){
    const n=f.sweepTargets().length,last=f.lastSweep;
    $('beamHint').textContent=last&&f.t-last.at<.65?(last.rear?'後方へ照射':last.count===2?'2機同時照射':'ビーム照射'):n?'捕捉 '+n+'/2　射撃':'前方連射＋近距離ビーム';
  }
  show('form','遊撃形態',f.formEnd-f.t,EFFECT_TIME.form,'mint');
  show('echo',f.echoWarning?'敵弾復帰':'星の回収',f.echoEnd-f.t,EFFECT_TIME.stars,f.echoWarning?'amber':'mint');
  show('burstLock','Burst冷却',f.cool,1,'cool');
  const radar=f.ground.find(g=>g.kind==='radar'&&g.hp>0&&!g.sent);
  if(radar&&radar.sendAt-f.t<=EFFECT_TIME.scan)show('scan','送信まで',radar.sendAt-f.t,EFFECT_TIME.scan,'amber');
  const arrival=f.alertSource?.hp>0?f.alertSource.reinforceAt:null;
  if(arrival!=null)show('alert','敵増援まで',arrival-f.t,RADAR_REINFORCEMENT_DELAY,'danger');
  else if(f.alertSource?.reinforcedAt!=null&&f.radarAlert&&f.t-f.alertSource.reinforcedAt<1.5)
    show('alert','敵増援到着',f.alertSource.reinforcedAt+1.5-f.t,1.5,'danger');
  else show('alert','敵機速射',f.alertEnd-f.t,EFFECT_TIME.alert,'danger');
  const e=f.armor,labels={aim:'敵の照準',lock:'発射まで',fire:'敵砲撃',vent:'反撃の窓'};
  if(e&&labels[e.mode])show('battery',labels[e.mode],e.clock,e.phaseSpan||e.clock,e.open?'mint':'amber');
  const gift=f.moonGift;
  if(gift&&gift.end>f.t&&gift.kind!=='guard'){
    const label=gift.kind==='cat'?(gift.largeCat?'巨大猫援護':'猫の援護'):moonGiftName(gift);
    show('moonGift',label,gift.end-f.t,gift.end-gift.at,'mint');
  }
  show('inv',gift?.kind==='guard'&&f.t<gift.end?'月光の無敵':'自機無敵',f.p.inv,f.p.invSpan,'cool');
  if(f.ark)show('ark','ミラ無敵',f.ark.inv,.9,'cool');
  for(const [id,row] of timerRows)if(!seen.has(id))row.hidden=true;
  parent.hidden=!seen.size||f.state!=='flying';
}
function flashMessage(target,briefing=false){
  radioFlash?.cancel();
  const card=target===$('radioCall'),style=getComputedStyle(target);
  const shadow=style.boxShadow==='none'?'':', '+style.boxShadow;
  const idle={backgroundColor:style.backgroundColor,boxShadow:'inset 0 0 0 0 transparent'+shadow};
  const ring=card?style.borderLeftColor:'#a5f6e7';
  const lit={
    backgroundColor:target.classList.contains('chatterCall')?'#644a2b':briefing?'#2c6676':'#28636d',
    boxShadow:'inset 0 0 0 '+(briefing?4:3)+'px '+ring+shadow
  };
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!briefing){
    const beacon=$('radioBeacon');
    for(const animation of beacon.getAnimations())animation.cancel();
    if(!card){
      const frames=reduced?[{opacity:1},{opacity:1}]:[{opacity:1},{opacity:0}];
      beacon.animate(frames,{duration:reduced?650:420,easing:'ease-out'});
    }
  }
  if(reduced){
    radioFlash=target.animate?.([lit,lit],{duration:720});
    return;
  }
  // Separate the two flashes with a fully dark interval.
  const pulse=(on,off)=>[
    {...on,offset:0},
    {...on,offset:.17,easing:'ease-out'},
    {...off,offset:.32},
    {...off,offset:.49},
    {...on,offset:.54},
    {...on,offset:.74,easing:'ease-out'},
    {...off,offset:1}
  ];
  const timing={duration:briefing?1160:720};
  radioFlash=target.animate?.(pulse(lit,idle),timing);
  if(briefing)$('briefingBeacon').animate?.(pulse({opacity:1},{opacity:0}),timing);
}
function syncHud(){
  if(!f)return;
  $('score').textContent=numeric(f.previousScore+f.score);syncHull();
  const bossFight=Boolean(f.boss),escort=f.sector===2;
  const selectingRoute=f.archive?.phase==='dispatch';
  const routeWait=selectingRoute?Math.ceil((f.archive.choiceOpensAt??0)-f.t):0;
  archiveHud(f);
  const track=$('missionTrack');track.hidden=(isPractice()&&f.lesson.id!=='flagship')||(!escort&&!bossFight&&f.sector!==0);
  $('task').classList.toggle('repairing',f.repairingMira);
  if(escort){
    const remaining=Math.max(0,Math.ceil(f.escapeEnd-f.t));
    let status='緊急離脱';
    if(f.ark){
      const {hp,max}=f.ark;
      // Reserve 100% for completed repairs.
      const pct=hp>=max?100:Math.min(99,Math.ceil(hp/max*100));
      status=(f.repairingMira?'ミラ ＋修復中 ':'ミラ耐久 ')+pct+'%';
    }
    $('task').textContent=status+(window.innerWidth<360?'　出口 ':'　出口まで ')+remaining+'秒';
    $('trackStart').textContent=f.arkLost?'退避':'ミラ';$('trackEnd').textContent='出口';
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
    $('task').textContent='旗艦到達まで '+Math.max(0,Math.ceil(FLAGSHIP_APPROACH-f.t))+'秒';
    $('trackStart').textContent='航路';$('trackEnd').textContent='旗艦';track.classList.toggle('bossTrack',false);
    $('trackFill').setAttribute('style','width:'+Math.min(100,f.t/FLAGSHIP_APPROACH*100)+'%');
  }else if(selectingRoute)$('task').textContent=routeWait>0?'航路選択まで '+routeWait+'秒':'進む門を選べ';
  else if(f.archive)$('task').textContent='書庫 '+(f.archive.room+1)+'/3　封印 '+f.archive.step+'/3';
  else if(f.sector===4)$('task').textContent='環蝕機まで '+Math.max(0,Math.ceil(CROWN_APPROACH-f.t))+'秒';
  else if(f.deck)$('task').textContent=f.deck.commander?'指揮機を離陸前に撃破':'発艦阻止　甲板 '+Math.min(6,f.deck.wave)+'/6';
  else if(f.rail?.phase==='catPlay')$('task').textContent=f.catWalk.brokenAt!=null?'装甲列車撃破':'巨大猫が装甲列車にじゃれている';
  else if(f.rail)$('task').textContent=(f.rail.phase==='sprint'?'機関車が単独逃走':f.rail.phase==='coupling'?'補給駅・先回り':'装甲列車を追跡')+'　坑口まで '+Math.max(0,Math.ceil((f.rail.exitAt??104)-f.t))+'秒';
  else if(f.tide)$('task').textContent=(f.tide.inStream?'順流・加速':'帯外・減速')+'　航程 '+Math.floor(100*tideProgress(f))+'%';
  else $('task').textContent='炉心停止 '+f.cores+' / 3';
  const signal=f.items.some(it=>it.type==='rune');
  const starHint=f.echoWarning?'あと'+f.echoSeconds+'秒で敵弾に戻る':'★ 回収OK　1個 +'+STAR_POINTS+'点';
  $('cipher').classList.toggle('collectStars',f.echoActive);
  $('cipher').classList.toggle('starsEnding',f.echoWarning);
  $('cipher').textContent=selectingRoute?'操縦できます':f.echoActive?starHint:f.secret?'中継器 3/3　通電完了':signal?'任意　電源の先の門へ　'+f.runes+'/3灯':f.runeN?'中継回路　'+f.runes+'/3灯':'PHASE '+phaseOf(f)+' / '+SECTORS[f.sector].en;
  if(!signal&&f.runeN&&f.runes+4-f.runeN<3&&!f.secret)$('cipher').textContent='中継終了　主作戦へ';
  const battery=f.armor,phase=battery?.mode;
  const double=battery&&(battery.kind==='boss'&&battery.plates===1||battery.kind==='core'&&f.cores===2);
  const salvo=double?(battery.followUp?'2射目　':'1射目　'):'';
  const wall=f.walls.find(w=>w.halfWidth===undefined&&w.z>=f.p.z-.06&&w.z-f.p.z<.4);
  const nearbyTorpedo=f.ark&&f.enemies.some(e=>!e.dead&&e.kind==='torpedo');
  if(f.challenge==='sprint'){
      setText('task','残り '+Math.max(0,Math.ceil(90-f.t))+'秒　撃破 '+f.kills);
      setText('trackStart','開始');setText('trackEnd','90秒');$('trackFill').style.width=Math.min(100,f.t/90*100)+'%';
    }
  const tactical=f.t-(f.wallContactAt??-Infinity)<.85?'隔壁の端を回って通過':wall?'斜線の壁は被弾　矢印の通過口へ':battery?.valves?.some(v=>!v.dead)&&!battery.open?'左右の冷却弁を撃って装甲を開く':battery?.kind==='core'&&battery.open&&battery.valves?.every(v=>v.dead)?'冷却停止！　中央の炉心に集中砲火':
    f.arkLost?'出口ゲートへ　到達で離脱':f.ark&&f.t>=ESCORT_TIME-14?'出口が見えた　ミラが通過するまで護衛':f.ark&&f.ark.hp<5&&!f.repairingMira?'ミラのそばで船体を修復':nearbyTorpedo?'赤い魚雷をミラから遠いうちに撃墜':'';
  const prompt=phase==='aim'?salvo+'砲台が追尾中　射線が止まるまで引きつける':
    phase==='vent'?'反撃！　放熱口を正面に捉えるか、溜め撃ち':'';
  $('weaponRead').textContent=(f.moonGift?.kind==='power'&&f.t<f.moonGift.end?'三連星砲':f.transformed?'Wing Beam':ARMS.find(a=>a.id===f.arm).name+' Lv.'+f.ranks[f.arm])+(f.p.shield?'　◆'+f.p.shield:'');
  $('flightView').textContent=VIEWS.find(v=>v.id===f.view).name;
  $('missionRead').textContent=f.difficulty.name+' · '+(challenges[f.challenge]|| (sortie?.mode==='free'?'自由':sortie?.mode==='retry'?'再挑戦':'周回 '+f.lap)+' · PHASE '+phaseOf(f));
  const reward=f.multiKill,multi=reward&&f.t<reward.until;
  const combo=$('combo');
  combo.hidden=!(multi||f.streak>=2);
  combo.classList.toggle('multiKill',Boolean(multi));
  $('comboPoints').hidden=!multi;
  if(multi){
    setText('comboLabel',reward.count+'体まとめ撃破');
    setText('comboPoints','+'+reward.points.toLocaleString('ja-JP'));
  }else if(f.streak>=2){
    setText('comboLabel',f.streak+' CHAIN');
    combo.style.setProperty('--chain',Math.min(100,f.comboTime/EFFECT_TIME.chain*100)+'%');
  }
  syncEffectTimes();
  const a=f.archive;
  let archiveHint='';
  if(a){
    if(a.phase==='dispatch')archiveHint='左　先制攻撃 ／ 右　補給要請';
    else if(f.t<a.feedbackUntil)archiveHint=a.feedback;
    else if(a.moonTrail)archiveHint=!a.moonTrail.passed?'石板の航路をたどれ':
      a.passageLeader?.dead&&a.moonTrail.reservesSent!=null?'左右から守備隊が接近':'金色の隊長機を狙え';
    else if(a.room===2&&a.step===2&&!a.misses)archiveHint='隠し碑文「溜めた光を最後の門へ」';
    else archiveHint=ARCHIVE_ROOMS[a.room].hint;
  }
  const volley=f.deck?.volley||f.rail?.volley||f.tide?.volley;
  const sprint=f.rail?.phase==='sprint';
  const urgent=f.pursuit?.armed?'旗艦砲を回避':f.rail?.shotUntil>f.t?'列車砲を回避':
    volley?'照準から離脱':sprint&&f.rail.recoilUntil>f.t?'機関車を撃て':
    phase==='lock'?salvo+'帯の外へ':phase==='fire'?salvo+'帯の外を維持':
    f.moonGift?.pawFiredAt!=null&&f.t-f.moonGift.pawFiredAt<1.4?'猫と連携！':'';
  if(a?.welcomed&&f.t<15)archiveHint=f.aid&&!f.aid.departed?(f.t<5.5?'こちらミラ。今度はこちらが援護します':f.aid.joined?'合体　正面へ集中射撃':'僚機の翼灯に並ぶと合体'):'迎撃隊を突破して書庫へ';
  if(a?.row&&a.misses-a.missesAtEntry>=2)archiveHint='印の門で再挑戦　退避は端の灯へ';
  const hint=f.echoWarning?'もうすぐ敵弾に戻る　★から離れよう':
    f.echoActive?'通電完了　緑の★に近づいて回収しよう':
    sprint?'側砲の発射後、緑の放熱口を狙え':archiveHint||tactical||prompt||(f.noticeTime>0?f.notice:'');
  const radio=f.radio;
  const hasCall=radio&&f.t>=radio.at+RADIO_REVEAL_DELAY&&f.t<radio.until&&!paused&&(f.state==='flying'||radio.incident&&f.recovering);
  const call=$('radioCall'),chatter=Boolean(hasCall&&radio.storyId);
  const routeCall=Boolean(hasCall&&(selectingRoute||radio.incident));
  call.classList.toggle('routeCall',routeCall);
  call.classList.toggle('chatterCall',chatter);
  call.hidden=!hasCall;
  if(!paused&&lastShownRadio&&(!hasCall||lastShownRadio!==radio)){
    sound.effect('radioEnd');lastShownRadio=null;
  }
  if(hasCall&&lastShownRadio!==radio){
    if(!isPractice()&&!f.challenge)collect((chatter?'雑談　':'通信　')+radio.sender,radio.message);
    const text=radio.message.replace(/。+(?:[ \t]*\n[ \t]*)?/gu,'\n').trimEnd();
    setText('radioSender',chatter?'雑談　'+radio.sender:radio.sender);
    setText('radioLine',text+(radio.over?'　……オーバー':''));
    lastShownRadio=radio;flashMessage(chatter||routeCall?call:$('flightInfo'));
    if(radio.storyId&&f.storyMemory)rememberCall(radio.storyId);
  }
  if(hasCall&&lastAudibleRadio!==radio&&(muted||sound.ctx?.state==='running')){
    lastAudibleRadio=radio;sound.effect(chatter?'chatterText':'radioText');
  }
  const hit=f.impact&&f.t-f.impact.at<(f.impact.loss?1.9:.85);
  $('hitLabel').hidden=!hit||paused||isPractice()||f.state!=='flying';
  if(hit)setText('hitLabel',f.impact.shield?'盾で吸収':f.impact.loss?'損傷 '+f.impact.loss:'被弾');
  const bossArrival=bossFight&&f.bossEntered!==null&&f.t-f.bossEntered<2.30;
  const flying=!paused&&f.state==='flying';
  const entry=flying&&!isPractice()&&(f.briefingRemaining>0||(bossArrival&&!hasCall&&!urgent));
  $('entryCard').classList.toggle('bossEntry',bossArrival);
  $('entryCard').classList.toggle('missionBriefing',f.briefingRemaining>0);
  if(bossArrival){setText('entrySector','BOSS BATTLE');setText('entryName',f.boss.ringed?'環蝕機アステリオン':'旗艦ヴェスパー');setText('entryGoal',f.boss.ringed?'回転する外環・中環・内環を破壊し、中心核を撃て':'① → ② → ③ を破壊し、中央の放熱口を開け');}
  $('entryCard').hidden=!entry;
  if(entry&&f.briefingRemaining>0&&BRIEFING_TIME-f.briefingRemaining>=.6&&lastBriefingFlight!==f){
    lastBriefingFlight=f;flashMessage($('flightInfo'),true);
  }
  $('eventCard').hidden=!urgent||!flying||isPractice()||entry;
  setText('eventText',urgent);
  $('notice').hidden=f.recovering?(paused||hasCall):!hint||!flying||entry||hasCall||Boolean(urgent);
  const recoveryHint=f.items.length?'作戦完了　アイテム回収中':'作戦完了　まもなく離脱';
  setText('notice',f.recovering?recoveryHint:hint);
  syncControls();
  if(isPractice()){
    $('missionRead').textContent='練習飛行';$('combo').hidden=!multi;$('notice').hidden=true;
    if(!bossFight)$('task').textContent='練習飛行　'+(f.index+1)+' / '+LESSONS.length;
    $('cipher').textContent=f.lesson.id==='flagship'?'旗艦演習':f.lesson.id==='circuit'?'中継器 '+f.runes+'灯':'被弾しても続けられます';
    const next=f.nextIndex;
    setText('lessonName',f.special?'EX　視点切替と装備パージ':(f.done?'達成　':'')+(f.index+1)+' / '+LESSONS.length+'　'+f.lesson.title);
    const preview=!returnLeg&&!f.special&&f.done&&next!==null?' 次は「'+LESSONS[next].title+'」。':'';
    setText('lessonHint',f.instruction(f.lesson.id==='equipment'?controlLayout!=='desktop':touch())+preview);
    $('lessonResult').hidden=!f.outcome;
    if(f.outcome){
      const final=next===null;
      setText('nextLesson',f.special?'再演習':returnLeg&&f.done?'元の面を再挑戦':final?'本編へ出撃':(f.done?'次へ':'再挑戦')+'（'+f.secondsToTransfer+'秒）');
      $('lessonDeck').hidden=!final&&!f.special;
      $('repeatLesson').hidden=returnLeg&&f.done||f.special||!f.done;
      $('earlyLaunch').hidden=!f.done||!!returnLeg||f.index!==2;
      setText('earlyLaunch',difficulty.name+'で出撃');
    }
    if(f.lesson.id==='bulkhead'){
      setText('task','隔壁の通過');
      setText('cipher','接触 '+(f.hitsTaken+f.wallContacts)+'回');
    }
  }
}
const graphic=[
 '<path d="M4 22l22-13-4 9 19-9m-19 9 22 1m-22 0 17 9" />',
 '<path d="M3 25l15-9-3 7 30-12m-25 15 30-12" />',
 '<path d="m3 23 12-8-2 7c10 1 10-15 21-15h7m-27 17c12-2 13 7 23 3l8-4"/>'
];
function armsBody(){
  return '<p>出撃時の主砲を選択。同じ番号のチップを取ると、最大Lv.4まで育ちます。</p>'+ARMS.map((a,i)=>'<button data-arm="'+a.id+'" aria-pressed="'+(arm===a.id)+'" class="armChoice '+(arm===a.id?'selected':'')+'"><svg class="weaponart '+(view==='flank'?'':'upward')+'" viewBox="0 0 50 36" fill="none" stroke="currentColor" stroke-width="2">'+graphic[i]+'</svg><span><strong>'+String(i+1).padStart(2,'0')+'　'+a.name+'</strong><small>'+a.detail+'</small></span></button>').join('');
}
function guideBody(){
  return '<h3>出撃と航行記録</h3><p>通常出撃は第1面から4作戦8面を巡ります。自由出撃は選んだ作戦の冒頭から。成績は難易度・出撃方法別です。任務に失敗しても生還すれば次へ進み、達成時だけ耐久が1回復します。作戦の区切りで帰還して通しの記録を確定できます。</p><h3>まずは飛んでみる</h3><p>初期設定では出撃すると自動で連射します。「自動連射」ボタン（PCはFキー）で切り替えられ、選んだ設定は次の出撃にも引き継がれます。OFFのときは戦場を押し続けるか、PCでZキーを押し続けると射撃します。移動はドラッグ、横置きでは左のパッドでも操縦できます。機雷は撃つと周囲を巻き込んで連鎖します。橙の敵弾と隔壁を避け、宙域ごとの任務を達成してください。</p>'+
    '<div class="helpRow"><span>移動</span><span>WASD / 矢印<br>スマホは画面をドラッグ</span></div><div class="helpRow"><span>Charge Shot</span><span>Space長押し → 離して発射</span></div><div class="helpRow"><span>視点 / Burst / ポーズ</span><span>V / X / P</span></div>'+
    '<h3>視点と操舵</h3><p>視点切替（PCはV）を短く押すと次の視点へ。長押し中は真上から見渡し、離すと元に戻ります。移動中も別の指で切り替えられます。</p><p>潮流回廊では指をずらしたまま舵を保ちます。輪の中心へ戻すか指を離すと舵が中央に戻ります。青い帯を外れると減速し、横流れの向きは区間ごとに変わります。</p>'+
    '<h3>音量設定</h3><p>タイトル画面の「音量設定」、または飛行中の「ポーズ → 音量設定」で、BGMと効果音を試聴しながら個別に調整できます。設定は自動で保存されます。</p>'+
    '<h3>難易度</h3><p>出撃前に選べます。Easyは敵弾が遅く、砲撃をかわす時間と反撃の隙が長め。Hardは敵弾が速く、回避と反撃の判断が早く求められます。練習飛行は全員共通です。</p>'+ 
    '<h3>装備を育てる</h3><p>橙の「P」で次の装備が点灯します。右上の装備表示に装備名と「装備可」が出ます。スマホでは戦闘画面の右下と自機の左上に同じ装備名が出ます。どちらかに触れると装着します。移動中は別の指で戦場を軽くタップしても装着できます。PCでは装備ボタンか C キーで装着。任務達成後は3.2秒間、自機を動かして残ったアイテムの回収や装備ができます。緑の番号チップは主砲を切り替え、同じ番号ならレベルが上がります。上限の装備は灰色の鍵付きです。シールドがない状態で被弾すると、最も育った装備が1段階損傷します。装備がなければ使用中の主砲が1段階下がります。Pや同じ番号のチップで再強化できます。</p>'+
    '<div class="gearLegend">'+UPGRADES.map((n,i)=>'<span>'+icon(gearKeys[i])+n+'</span>').join('')+'</div><h3>Cockpitと巨大旗艦</h3><p>Cockpitでは機首から前方を見ます。横移動して敵を中央の照準に合わせます。画面下の水色の四隅が、敵弾の当たる範囲です。敵弾が近づくと、その側の辺が光ります。弾の中心が四隅の内側に入ると命中します。左下のレーダーでは赤い丸が敵機、黄色い点が敵弾、緑の★が回収できる星のかけらです。Cockpitでは上が進行方向です。Side（横視点）では戦闘画面と同じく右が進行方向で、目印の上・下も画面と一致します。月の塔では、Easyで通過範囲と操縦方向を案内します。Normal・Hardでは塔と通過線の位置が分かります。航路は石板の印を読んでください。旗艦では照準枠が示す部位を①→②→③の順に破壊し、時間内に中央装甲を3枚破壊してください。</p><h3>敵の大砲を逆手に取る</h3><p>砲台の点線は自機を追います。線が止まったら帯の外へ。砲撃が終わったら、光る放熱口を正面に0.5秒捉えると通常弾が通ります。Ⅱ以上のCharge Shotで装甲が割れると、3秒間は通常弾で追撃できます。旗艦の斉射直前にBurstを放つと、敵弾が消え、敵砲が3秒停止します。無傷でかわして放熱口を壊すと、砲列の弾が消え、周囲の敵も爆発に巻き込まれます。敵弾をかすめたり砲座を破壊したりするとBurstが充填されます。最大2回分を貯められ、1回ずつ使えます。</p>'+
    '<h3>宙域ごとの攻め方</h3><p>迎撃では金色の輪が隊長機の印です。先に撃墜すると、線でつながった僚機に爆発が伝わります。鋳造炉では青緑の誘導灯に沿って隔壁を回り、炉心の左右の冷却弁を撃ってください。両方を壊すと装甲が5秒間開きます。護衛ではミラへ向かう赤い魚雷を遠くで落とすと盾を1枚獲得します。盾は2枚までで、1枚につき攻撃を1回防ぎます。傷ついたミラのそばで「＋修復中」が出ている間は船体が回復します。</p>'+
    '<h3>地上への投弾</h3><p>攻撃できる地上施設が画面に見えたら、自機の前の小さな「＋」を施設に合わせます。投弾できる位置に入ると、金色の枠が点灯します。自動連射ONならそのまま投弾します。OFFなら射撃を押し続けてください。燃料庫に命中すると隣の砲座やレーダーも誘爆します。</p>'+
    '<h3>通信と航路の選択</h3><p>通信欄に味方のヒントや雑談が入ることがあります。通常出撃では、星図を解読したあと、左の「先制攻撃」で連結前の列車を攻撃するか、右の「補給要請」で後の発艦甲板に修理キットを届けてもらえます。鉄路の燃料タンクと整備庫を残すと、次の作戦で敵が補給を受けます。</p>'+
    '<h3>レーダー送信と遊撃形態</h3><p>レーダー基地が送信すると、敵が速射を始め、2.5秒後に増援が到着します。出現前に発信元を壊せば増援を阻止できます。送信前にレーダー基地を破壊すると、サイベリアンが12秒間、後退翼の遊撃形態に変形します。射撃中は前方へ左右交互に連射し、近くの敵には左右各1機までWing Beamも照射します。水色の点線が射程です。枠が付いた敵は、機首を向け直さず後方にも撃てます。射撃を押すか自動連射をONにして、敵の間へ飛び込んでください。Charge Shotと地上への投弾も使えます。送信されると敵機が8秒間速射します。その間に送信元を壊せば解除できます。</p>'+
    '<h3>猫との連携</h3><p>猫が援護に来たら、Charge Shotを長押し。前足が光ったときに離すと、一度だけ大きな肉球の輪が加わります。タイミングがずれても通常の溜め撃ちと猫の援護はそのままです。</p>'+
    '<h3>発艦阻止</h3><p>敵機の発艦を阻止すると青白い誘導灯が順に消えます。橙の矢印が残った位置から、最後に指揮機の護衛が発進します。</p>'+
    '<h3>探査宙域</h3><p>碑文には月・翼・星の3種類の印があります。第一書庫は左から、第二は右から読み、欠けた石には残る1種類を補います。第三は各石に刻まれていない印を、中央→左→右の順に選びます。門の中央を通ると判定。別の門なら今の書庫の一手目へ、門に入らなければその一手をやり直します。第一・第二書庫を一度も間違えずに抜けると耐久が1回復します。第一書庫の出口では、小さな石板に月と矢印が浮かびます。矢印が示す左・中央・右（Sideでは上・中央・下）で月の塔を通ると、隠れ猫の援護機、耐久全回復、無敵、三連星砲のどれかが自動で発動します。円弧の矢印が出たら、塔の手前から光る目印を順にくぐって半周します。成功すると猫の援護が長く続き、耐久が1回復します。耐久満タンなら全回復は抽選されません。通常の猫の援護は登場から8秒です。合流時にこちらを振り向いてから前足で撃ちます。隠れ猫を引いたときの8分の1で、巨大なトラ猫が後方から駆けてきます。茶トラのほかに、白い胸と赤い首輪のキジ白もいます。巨大猫の援護は登場から10.1秒です。自機の横で顔を上げてゆっくり振り返り、前方3方向に撃ったあと、機体を追い越して走り去ります。環蝕の天蓋では、外環・中環・内環の回転軸を順に撃ち、中心核を狙ってください。書庫は鏡潮航路の中で訪れます。連続して誤ると、端に「退避」の灯が現れます。</p>'+
    '<h3>隔壁</h3><p>背景の岩壁や地上施設には、機体が重なっても通れます。赤橙の斜線部分は、機体の中心が前・後ろ・横のどこから触れても被弾します。緑の矢印と「通過口」のある隙間に機体の中心を合わせてください。</p>'+
    '<h3>任意の中継回路</h3><p>金色の光が電源からどの門へ届くかを見て、その門の青緑の線を機体の中心で横切ってください。3灯点けば通電完了。敵弾が'+EFFECT_TIME.stars+'秒間だけ緑の★に変わります。近づくと回収でき、1個につき'+STAR_POINTS+'点です。オレンジの輪が出たら、もうすぐ敵弾に戻ります。ほかの門を選んでも、次の回路で続きを狙えます。</p>'+
    '<p class="note">視点は自由に変更できます。スマホでは片方の指で画面をドラッグしながら、もう片方で下のボタンを操作できます。</p>';
}
document.addEventListener('change',e=>{
  if(e.target.id==='guardGun'){book.guardGun=e.target.checked;remember();}
});
function recordsBody(){
  const difficulty=logLevel||difficultyFor(book.difficulty||(newPilot?'easy':'normal'));
  const tabs=[['normal','通常出撃'],['free','自由出撃'],['old','これまでの宙域記録']];
  const nav='<div class="logTabs">'+DIFFICULTIES.map(d=>'<button data-read="'+d.id+'" aria-pressed="'+(d===difficulty)+'">'+d.name+'</button>').join('')+'</div><div class="logTabs">'+tabs.map(([id,name])=>'<button data-log="'+id+'" aria-pressed="'+(recordTab===id)+'">'+name+'</button>').join('')+'</div>';
  if(recordTab==='old')return nav+SECTORS.slice(0,5).map((s,i)=>{const r=rec(i,difficulty);return '<div class="recrow"><div><strong>'+s.name+'</strong></div><span>'+numeric(r.best)+(r.lap?'　周回 '+Number(r.lap):'')+'</span></div>';}).join('');
  const log=journal(recordTab,difficulty.id).slice().reverse().sort((a,b)=>Number(!!a.continues)-Number(!!b.continues)),rows=[];
  let continued=null;
  for(const r of log){
    if(continued!==!!r.continues){
      continued=!!r.continues;
      rows.push('<h3>コンティニュー'+(continued?'あり':'なし')+'</h3>');
    }
    const route=r.phases.map(p=>'<li>PHASE '+p.phase+'　'+SECTORS[p.sector].name+'　'+safeLabel(p.reason)+(p.detail?'<br>'+safeLabel(p.detail):'')+'</li>').join('');
    rows.push('<details class="sortieLog"><summary><b>'+(recordTab==='normal'?'通常出撃':OPERATIONS[r.op].name)+'</b>　'+(r.continues?'再挑戦 '+r.continues+'回　':'')+r.status+'　'+numeric(r.score)+'</summary><p>'+difficulty.name+'　最長連続 '+r.longest+'面</p><ol>'+route+'</ol></details>');
  }
  const challengesRow=Object.entries(challenges).map(([key,label])=>{
    const entries=journal(key,difficulty.id);
    return entries.length?'<p>'+label+'　BEST '+numeric(Math.max(...entries.map(r=>r.score)))+'</p>':'';
  }).join('');
  return nav+challengesRow+'<h3>'+difficulty.name+' の記録</h3>'+ (rows.join('')||'<p>この難易度の航行記録はまだありません。</p>');
}
function showDialog(name){
  if(name==='deck'){if($('dialog').open)$('dialog').close();return;}
  if(f&&f.controllable&&!paused)pauseGame();
  if(preview&&dialogPage!==name)stopPreview();
  dialogPage=name;
  const titles={continue:['RESUME','中断した通常出撃'],install:['OFFLINE FLIGHT','ホーム画面に追加'],hangar:['LOADOUT','格納庫'],guide:['FLIGHT MANUAL','遊び方'],records:['FLIGHT LOG','航行記録'],school:['FLIGHT SCHOOL','練習飛行'],volume:['AUDIO','音量設定'],sound:['SOUND CHECK','音の確認']};
  $('modalTag').textContent=titles[name][0];$('modalTitle').textContent=titles[name][1];
  const audioPanel=name==='volume'||name==='sound';
  $('audioControls').hidden=!audioPanel;$('modalBody').hidden=audioPanel;
  $('soundDetails').hidden=name!=='sound';
  $('modalBody').innerHTML=(name==='install'?installHelp():name==='school'?lessonList():name==='hangar'?armsBody()+gallery():name==='guide'?guideBody():name==='records'?recordsBody():'')+
    (name==='school'?'<div class="modalfoot"><button class="secondary" data-drill="sortie">本編へ出撃</button></div>':'<div class="modalfoot"><button class="primary" data-close>閉じる</button></div>');
  if(audioPanel)drawSound();
  if(!$('dialog').open)$('dialog').showModal();
}
document.addEventListener('click',e=>{
  const open=e.target.closest('[data-open]'),v=e.target.closest('[data-view]'),a=e.target.closest('[data-arm]');
  if(!f&&(open||v||a))sound.effect('select');
  const log=e.target.closest('[data-log]');if(log){recordTab=log.dataset.log;showDialog('records');}
  if(open){logLevel=difficulty;showDialog(open.dataset.open);}
  if(e.target.dataset.replay)playEncounter(e.target,memories[Number(e.target.dataset.replay)].label);
  if(e.target.dataset.read){logLevel=difficultyFor(e.target.dataset.read);showDialog('records');}
  if(e.target.dataset.color){book.paint=Number(e.target.dataset.color);remember();showDialog('hangar');}
  if(v&&!f){view=v.dataset.view;book.view=view;remember();syncDeck();previewLoadout();}
  if(a){arm=a.dataset.arm;book.arm=arm;remember();syncDeck();previewLoadout();if(a.closest('dialog')){showDialog('hangar');$('modalBody').querySelector('[data-arm="'+arm+'"]').focus();}}
  if(e.target.closest('[data-close]'))$('dialog').close();
  const drill=e.target.closest('[data-drill]');if(drill){
    $('dialog').close();
    if(drill.dataset.drill==='special'){startPractice(7,false,true);return;}
    if(drill.dataset.drill==='sortie'){toDeck();launch();}
    else startPractice(Number(drill.dataset.drill));
  }
});
$('close').onclick=()=>$('dialog').close();
$('dialog').addEventListener('click',e=>{if(e.target!==$('dialog'))return;const r=$('dialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('dialog').close();});
let installPrompt=null,offlineReady=false;
function installHelp(){
  if(location.protocol==='file:')return '<p>ホーム画面への追加は公開版で使えます。</p><p><a href="https://danmac.sikumilab.com/">公開版を開く</a></p>';
  const standalone=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.maxTouchPoints>1&&/Macintosh/.test(navigator.userAgent));
  return '<p>'+(standalone?'ホーム画面から起動しています。':apple?'共有メニューを開き「ホーム画面に追加」を選んでください。':'ブラウザーのメニューから「アプリをインストール」または「ホーム画面に追加」を選べます。対応ブラウザーで利用できます。')+'</p><p id="offlineState">'+(offlineReady?'オフライン起動の準備ができました。':navigator.serviceWorker?'初回のオフライン準備には接続が必要です。':'このブラウザーではオフライン保存を利用できません。')+'</p>';
}
const applyPwaUpdate=connectPwa(VERSION,document.documentElement.dataset.worker,()=>!f&&!$('dialog').open,()=>{
  offlineReady=true;
  if(dialogPage==='install'&&$('offlineState'))$('offlineState').textContent='オフライン起動の準備ができました。';
});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
window.addEventListener('appinstalled',()=>{installPrompt=null;$('installGame').textContent='インストール済み';});
$('installGame').onclick=async()=>{
  if(installPrompt){const request=installPrompt;installPrompt=null;await request.prompt();await request.userChoice;}
  else showDialog('install');
};
function lessonList(){
  const completed=Array.isArray(book.training)?book.training:[];
  return '<p>各課題は Wide Lv.1 で開始。初めてなら「動いて撃つ」から。課題を達成すると、5秒後に次の練習へ進みます。途中の課題からでも始められます。</p><div class="lessonList">'+LESSONS.map((l,i)=>
    '<button data-drill="'+i+'"><span>'+String(i+1).padStart(2,'0')+'</span><b>'+l.title+'</b><small>'+(completed.includes(l.id)?'修了':'練習する')+'</small></button>').join('')+'<button data-drill="special"><span>EX</span><b>視点切替と装備パージ</b><small>特別演習</small></button></div><p>EXでは指定視点で旗艦の部位を攻撃。Burstが空のとき、ミサイル装備を一度だけ放棄して周囲の弾を消せます。</p>';
}
function drawSound(){
  $('musicMix').value=Math.round(musicVol*100);$('effectMix').value=Math.round(fxVol*100);
  $('musicValue').textContent=Math.round(musicVol*100)+'%';$('fxValue').textContent=Math.round(fxVol*100)+'%';
  $('muteAll').textContent=muted?'消音を解除':'全体を消音';
  $('previewBgm').textContent=preview?'試聴を止める':muted?'消音を解除してBGMを試聴':'BGMを試聴';
  $('previewFx').textContent=muted?'消音を解除して効果音を試聴':'効果音を試聴';
  if(dialogPage!=='sound')return;
  const part=$('previewPart'),hasBoss=Boolean(SECTORS[f?.sector??selected].boss);
  part.options[1].disabled=!hasBoss;
  if(!hasBoss)part.value='route';
  if(preview?.ends&&sound.ctx.currentTime>=preview.ends)stopPreview();
  for(const btn of document.querySelectorAll('[data-listen]'))btn.setAttribute('aria-pressed',String(btn.dataset.listen===preview?.stem));
  const label={solo:'主旋律だけ',band:'バンド全体',ride:'ライドだけ'}[preview?.stem];
  setText('auditionState',sound.failed?'音声を開始できません。もう一度再生してください。':preview?.stem?'試聴中　'+label:'');
  const s=sound.musicSignal();
  $('signalState').textContent=s.label;$('audioMeter').value=s.level;
  $('previewBgm').textContent=preview?(s.label==='BGM 再生待ち'||sound.failed?'再生をやり直す':'試聴を止める'):(muted?'消音を解除してBGMを試聴':'BGMだけ試聴');
}
function stopPreview(returnToOpening=true){
  if(!preview)return;
  const prior=preview;preview=null;
  sound.setPlaying(false);sound.setLevel(prior.level);sound.step=prior.step;sound.trackOffset=prior.offset;sound.boss=prior.boss;
  sound.pendingClimax=prior.pending;sound.sceneTone=prior.scene;sound.setView(prior.view);
  sound.setMuted(muted);if(returnToOpening)playOpening();
  if(dialogPage==='volume')drawSound();
}
async function previewScene(stem=null){
  stopPreview(false);
  const prior=preview={level:sound.level,step:sound.step,boss:sound.boss,pending:sound.pendingClimax,view:sound.view,scene:sound.sceneTone,stem};
  if(muted)changeMute(false);
  sound.setPlaying(false);
  prior.offset=sound.trackOffset;
  if(dialogPage==='volume')drawSound();
  const ok=await sound.unlock();
  if(preview!==prior)return;
  if(!ok){stopPreview(false);drawSound();return;}
  sound.stopVoices(sound.fx);sound.setLevel(stem?0:f?.sector??selected);
  if(stem){
    sound.useRecordedTrack=false;
    const ride=stem==='ride',steps=(ride?2:8)*16;
    sound.setView('orbit');sound.previewSolo=stem==='solo';sound.previewRide=ride;
    sound.step=(ride?6:4)*16;sound.previewStopStep=sound.step+steps;
    prior.ends=sound.nextBeat+steps*15/MUSIC[0].bpm+(ride?.95:.115);
    sound.setPlaying(true);
  }else{
    if(dialogPage==='sound'&&SECTORS[sound.level].boss&&$('previewPart').value==='boss')sound.trackReady=sound.playCues(['boss']);
    sound.setPlaying(true);
  }
  drawSound();
}
for(const btn of document.querySelectorAll('[data-listen]'))btn.onclick=()=>previewScene(btn.dataset.listen);
$('previewPart').onchange=()=>{if(preview)previewScene();};
$('previewBgm').onclick=()=>{if(preview){stopPreview();drawSound();}else previewScene();};
$('previewFx').onclick=async()=>{
  if(muted)changeMute(false);
  drawSound();
  if(await sound.unlock()&&$('dialog').open&&!$('audioControls').hidden)sound.effect('equip');
};
sound.onStateChange=syncSoundSwitch;
window.addEventListener('online',()=>sound.retryTrackNow());
function toggleSound(event){
  if(event.currentTarget===$('soundToggle')&&!muted&&sound.ctx?.state!=='running'){
    sound.unlock();
    return;
  }
  if(preview)stopPreview();
  changeMute(!muted);
  if(!muted){if(f)sound.unlock();else playOpening();}
  if(!$('audioControls').hidden)drawSound();
}
$('muteAll').onclick=$('soundToggle').onclick=toggleSound;
for(const id of ['musicMix','effectMix'])$(id).addEventListener('input',()=>{
  musicVol=Number($('musicMix').value)/100;fxVol=Number($('effectMix').value)/100;
  if(!musicVol&&openingWanted){
    openingWanted=false;
    if(!f&&!preview&&sound.opening)sound.setPlaying(false);
  }
  openingLabel();
  sound.setMix(musicVol,fxVol);book.musicVol=musicVol;book.fxVol=fxVol;remember();drawSound();
});
$('dialog').addEventListener('close',()=>{if(!$('dialog').open){stopPreview();dialogPage='';applyPwaUpdate();}});
$('practice').onclick=()=>showDialog('school');
$('lessonMenu').onclick=()=>showDialog('school');
$('repeatLesson').onclick=()=>{if(isPractice()&&f.done)startPractice(f.index,false,f.special);};
$('lessonDeck').onclick=toDeck;
$('earlyLaunch').onclick=()=>{
 toDeck();launchMode='normal';selected=0;launch();
};
$('nextLesson').onclick=()=>{
  if(!live()||!isPractice()||!f.outcome)return;
  if(f.special){startPractice(7,false,true);return;}if(returnLeg&&f.done){const back=returnLeg;returnLeg=null;back();return;}if(f.nextIndex===null){toDeck();launch();}else startPractice(f.nextIndex,true);
};

let returningFromFlight=false;
function holdFlightHistory(){
  if(touch()&&!history.state?.sikumiFlight)history.pushState({sikumiFlight:true},'');
}
window.addEventListener('popstate',event=>{
  const returning=returningFromFlight;
  returningFromFlight=false;
  if(!touch()||!f?.controllable||event.state?.sikumiFlight)return;
  holdFlightHistory();
  if(returning)return;
  if($('dialog').open)$('dialog').close();
  pauseGame();
});

function activeUI(on){
  finale=null;flyby=null;
  $('mask').classList.remove('flyby');
  $('cabinet').classList.remove('finale');$('clearSky').hidden=true;
  if(on){stopAttract();holdFlightHistory();}
  else if(history.state?.sikumiFlight){
    returningFromFlight=true;
    history.back();
  }
  lastShownRadio=null;radioFlash?.cancel();
  for(const animation of $('radioBeacon').getAnimations())animation.cancel();
  document.body.classList.toggle('flying',on);
  syncVisibleHeight();
  $('mask').classList.toggle('departing',false);$('mask').classList.toggle('lost',false);$('mask').classList.toggle('aboveWreck',false);departure=null;pilotExitTime=0;lossTime=0;sound.setExitBoost();
  $('hitLabel').hidden=true;$('entryCard').hidden=true;$('eventCard').hidden=true;
  ['titleblock','standby','sectorhud','setup','shade','demoCaption'].forEach(id=>$(id).hidden=on);
  $('inHud').hidden=!on;$('pilotRail').hidden=!on;$('battlebar').hidden=!on;$('mask').hidden=true;
  $('trainer').hidden=!isPractice();document.body.classList.toggle('training',isPractice());
  const panel=on&&!isPractice();
  $('flightInfo').hidden=!panel;
  $('cabinet').classList.toggle('archiveMission',panel&&Boolean(f.archive));
  const archive=$('archiveHud');
  archive.hidden=true;
  if(panel)$('flightInfo').prepend(archive);
  else $('screen').insertBefore(archive,$('inHud'));
  if(!on){for(const btn of gearButtons)btn.hidden=true;$('gearCue').hidden=true;$('combo').hidden=true;$('notice').hidden=true;$('radioCall').hidden=true;}
}
function start(i=selected,carry=null,seed=null,cues=['launch'],snapshot=null){
  stopPreview();sound.setPlaying(false);sound.unlock();keys.clear();drag=null;tracked=false;paused=false;acc=0;last=performance.now();
  const routeSeed=seed??Math.floor(Math.random()*0x100000000);
  entry={i,carry,seed:routeSeed,lap,arm:carry?.arm||arm,view:carry?.view||view};
  f=new Flight(i,carry?.view||view,carry?.arm||arm,lap,routeSeed,carry,difficulty.id);
  if(snapshot)restoreFlight(f,snapshot);else f.briefingRemaining=BRIEFING_TIME;
  f.paint=paints[book.paint];
  f.protectGun=book.guardGun!==false;
  if(!snapshot&&!challenges[sortie?.mode]){
    if(lap===1&&i===OPERATIONS[sortie.op]?.start)f.planSighting(sortie.sightingAttempt);
    f.introEasy=i===0&&lap===1&&!!sortie.introEasy;
    f.autoRescue=f.introEasy;
  }
  if(!book.flown){book.flown=true;book.difficulty=difficulty.id;remember();}
  if(challenges[sortie?.mode]){f.challenge=sortie.mode;f.catWalk=null;if(f.challenge==='sprint')f.daily=dailyGoals[sortie.day%dailyGoals.length];}
  f.storyEnabled=sortie?.mode==='normal'||sortie?.mode==='free';
  f.storyMode=sortie?.mode;
  f.storyMemory=sortie?.storyMemory??{};
  f.storyMemory.heard=storyHistory().heard;
  lastShownRadio=null;lastAudibleRadio=null;
  f.autoFire=autoFire;resetStick();activeUI(true);syncSoundSwitch();
  if(!snapshot)f.popup(f.tide&&touch()?'指をずらしたまま舵を保つ　輪の中心で中立':autoFire?'自動連射 ON':touch()?'押して連射、そのままドラッグで移動':'Z長押しで連射 · Fで自動連射',3.4);
  $('entryName').textContent=SECTORS[i].name;
  $('entrySector').textContent='メインクーン司令部 / PHASE '+phaseOf(f);
  showMissionOrder(f.challenge==='sprint'?'90秒間生き残れ　今日の目標 '+f.daily[0]:f.challenge==='rush'?'旗艦二連戦　弱点を順番に破壊せよ':SECTORS[i].order);
  if(sound.ctx)sound.stopVoices(sound.fx);sound.setLevel(i);sound.setView(f.view);
  sound.startRoute(cues);
  syncHud();drawFlight();checkpointAt=f.t+5;window.scrollTo(0,0);
  document.activeElement?.blur();
}
function startPractice(index,continuing=false,special=false){
  if(!book.difficulty){book.difficulty=difficulty.id;remember();}
  finishViewPress(viewPress?.id);
  const previous=isPractice()?f:null,initialView=previous?.view??view;
  stopPreview();sound.unlock();
  if(!continuing)clearInput();
  paused=false;tracked=false;acc=0;last=performance.now();
  const previousSector=previous?.sector;
  f=new TrainingFlight(index,initialView,continuing?previous:null);
  if(special){returnLeg=null;f.special=true;f.gear.missile=1;f.energy=0;}
  f.autoFire=autoFire;activeUI(true);syncSoundSwitch();
  chargePointer=null;
  $('lessonHintMeasure').replaceChildren(...f.chargeHintSamples(touch()).map(text=>{
    const line=document.createElement('p');line.textContent=text;return line;
  }));
  if(previousSector!==f.sector){sound.setPlaying(false);sound.setLevel(f.sector);}
  sound.setView(f.view);sound.setPlaying(true);syncHud();drawFlight();window.scrollTo(0,0);document.activeElement?.blur();
}
function createSortie(previous=null){
  const i=launchMode==='normal'?0:selected;
  const memory={
    heard:storyHistory().heard,
    archiveHint:!$('archiveHintOption').hidden&&$('archiveHintChoice').checked,
    recon:!$('reconOption').hidden&&$('reconChoice').checked
  };
  const fresh={id:crypto.randomUUID?.()||String(Date.now())+'-'+Math.random(),mode:launchMode,op:operationOf(i),level:difficulty.id,phases:[],longest:0,score:0,storyMemory:memory};
  const seed=Math.floor(Math.random()*0x100000000);
  const eligible=i===0||i===2;
  if(eligible&&!memories.some(m=>m.label.startsWith('猫の目撃')&&!m.label.includes('列車')))
    fresh.sightingAttempt=Math.min(5,(book.sightingAttempts||0)+1);
  fresh.introEasy=i===0&&difficulty.id==='easy'&&!book.easyIntroduction&&!journal(launchMode,'easy').some(r=>r.phases?.some(p=>p.sector===0));
  if(launchMode==='normal'){
    const current=latestCheckpoint();
    if(current?.sortie.id!==previous?.sortie.id){
      if(current)chooseSortie(current);else{$('dialog').close();syncDeck();}
      return;
    }
    // Replace the single resume slot in one write, after the player chooses a fresh sortie.
    const first={i,carry:null,seed,lap:1,arm,view};
    const stored=writeStore(resumeKey,{entry:first,sortie:fresh,stamp:Date.now()});
    if(!stored&&previous){
      setText('resumeInfo','新しい出撃を保存できませんでした。中断データはそのままです。');
      return;
    }
    pendingFirstSave=stored?null:fresh.id;
    if(previous){
      const level=difficultyFor(previous.sortie.level).id,log=journal('normal',level);
      const old=log.find(row=>row.id===previous.sortie.id);
      if(old?.status==='航行中'){
        old.status='中断終了';writeStore(journalPrefix+'normal:'+level,log);
      }
    }
  }
  if($('dialog').open)$('dialog').close();
  lap=1;sortie=fresh;
  if(fresh.sightingAttempt)book.sightingAttempts=fresh.sightingAttempt;
  if(fresh.introEasy)book.easyIntroduction=true;
  remember();
  const stock=launchMode==='free'&&i!==0?{ranks:{[arm]:2},gear:{power:1},energy:35}:null;
  start(i,stock,seed);saveCheckpoint();
}
function saveCheckpoint(){
  if(sortie?.mode!=='normal'||!f||isPractice()||!f.controllable)return;
  // A held overhead view must not become the pilot's saved camera.
  const saved=viewPress?.restore?{...f,view:viewPress.restore,oldView:null}:f;
  updateCheckpoint({entry,sortie,stamp:Date.now(),flight:flightSnapshot(saved)});
}
function resumeSaved(saved,restart){
  difficulty=difficultyFor(saved.sortie.level);sortie=saved.sortie;sortie.level=difficulty.id;
  if(book.difficulty!==difficulty.id){book.difficulty=difficulty.id;remember();}
  const s=saved.entry;lap=s.lap;arm=s.arm;view=s.view;
  const snapshot=restart?null:saved.flight;
  start(s.i,s.carry,s.seed,snapshot?[]:['launch'],snapshot);
  // Older checkpoints discarded Mira's result after the archive.
  if(f.run.visited.includes(2)&&(sortie.phases??[]).some(phase=>phase.lap===lap&&phase.sector===2&&phase.won))f.run.mira=true;
  if(s.carry?.run?.visited.includes(2)&&f.run.mira)s.carry.run.mira=true;
  f.autoFire=autoFire;clearInput();f.events=[];checkpointAt=f.t+5;
  syncHud();drawFlight();saveCheckpoint();
}
function lapWeapons(container,nextEntry,launchWith){
  const line=document.createElement('p');line.textContent='周回 '+nextEntry.lap+' の主砲を選んで出撃';container.append(line);
  const group=document.createElement('div');group.className='lapWeapons';container.append(group);
  for(const gun of ARMS){
    const current=gun.id===nextEntry.arm,btn=document.createElement('button');
    btn.type='button';btn.className=current?'primary':'secondary';
    btn.textContent=gun.name+' Lv.'+(nextEntry.carry.ranks[gun.id]||1)+(current?'（現在）':'');
    btn.onclick=()=>{nextEntry.arm=nextEntry.carry.arm=gun.id;launchWith();};group.append(btn);
  }
}
function chooseSortie(saved){
  showDialog('continue');
  const level=difficultyFor(saved.sortie.level),same=level===difficulty;
  const body=$('modalBody'),info=document.createElement('p'),choices=document.createElement('div');
  info.id='resumeInfo';choices.className='resumeChoices';body.replaceChildren(info,choices);
  const location=SECTORS[saved.entry.i].name+'・'+saved.entry.lap+'周目';
  info.textContent='中断中の出撃は '+level.name+'（'+location+'）です。'+
    (same?'':'デッキで選んだ難易度は '+difficulty.name+' です。');
  function button(text,primary,click){
    const b=document.createElement('button');b.type='button';b.className=primary?'primary':'secondary';
    b.textContent=text;b.onclick=click;choices.append(b);
  }
  function currentSave(){
    const current=latestCheckpoint();
    if(!current){$('dialog').close();syncDeck();return null;}
    if(current.sortie.id!==saved.sortie.id||current.entry.seed!==saved.entry.seed||current.chooseArm!==saved.chooseArm){
      chooseSortie(current);return null;
    }
    return current;
  }
  function resumeChoice(restart){
    const current=currentSave();if(!current)return;
    if(current.chooseArm){
      choices.replaceChildren();
      lapWeapons(choices,current.entry,()=>{
        const latest=currentSave();if(!latest)return;
        latest.entry.arm=latest.entry.carry.arm=current.entry.arm;
        $('dialog').close();resumeSaved(latest,true);
      });
    }else{
      $('dialog').close();resumeSaved(current,restart||!current.flight);
    }
  }
  const canRestartPhase=same&&saved.flight&&!saved.chooseArm;
  const phaseFirst=canRestartPhase&&Date.now()-saved.stamp>30*60*1000;
  if(phaseFirst)button('このPHASEの入口から',true,()=>resumeChoice(true));
  button(level.name+' で続きをプレイ',!phaseFirst,()=>resumeChoice(false));
  if(canRestartPhase&&!phaseFirst)button('このPHASEの入口から',false,()=>resumeChoice(true));
  button('中断を破棄して '+difficulty.name+' で最初から',false,()=>{
    const current=currentSave();if(current)createSortie(current);
  });
  const note=document.createElement('p');
  note.textContent='最初から始めると、初期装備・スコア0で1面から出撃します。これまでの航行記録は残ります。';
  body.append(note);
}
function launch(){
  if(challenges[launchMode]){startChallenge(launchMode);return;}
  const saved=launchMode==='normal'&&latestCheckpoint();
  if(saved)chooseSortie(saved);else createSortie();
}
$('launch').onclick=launch;
$('dailyLaunch').onclick=()=>startChallenge('sprint');
$('demoLaunch').onclick=()=>{launchMode='free';selected=OPERATIONS[operationOf(demo.f.sector)].start;syncDeck();createSortie();};
function action(label,callback,primary=false){
  const b=document.createElement('button');b.className=primary?'primary':'ghost';b.textContent=label;b.onclick=callback;$('resultActions').append(b);
}
function resetStick(){
  gearTap=null;stick=null;$('movePad').classList.toggle('touching',false);$('stickRing').setAttribute('style','');$('padKnob').setAttribute('style','transform:translate(0,0)');
}
function clearInput(){
  finishViewPress(viewPress?.id);
  keys.clear();drag=null;gearPress=null;chargePointer=null;resetStick();
  if(f){f.fireHeld=false;f.cancelCharge();}
}
function pauseGame(){
  if(!f||!f.controllable||paused)return;paused=true;clearInput();saveCheckpoint();sound.setPlaying(false);sound.silenceCue();
  $('resultTag').textContent='PAUSED';$('resultTitle').textContent='一時停止';$('resultInfo').textContent=isPractice()?'練習飛行':SECTORS[f.sector].name+' · '+f.difficulty.name;
  $('resultActions').replaceChildren();$('resultStats').replaceChildren();action('飛行を再開',resume,true);action('遊び方',()=>showDialog('guide'));
  if(touch()){
    const label=()=>'パッド感度　'+padFeels[padFeel].name+' ▸';
    const b=document.createElement('button');b.className='ghost';b.textContent=label();
    b.onclick=()=>{padFeel=(padFeel+1)%padFeels.length;book.padFeel=padFeel;remember();b.textContent=label();};
    $('resultActions').append(b);
  }
  if(isPractice())action('練習一覧',()=>showDialog('school'));
  action('音量設定',()=>showDialog('volume'));action(sortie?.mode==='normal'&&!isPractice()?'中断してデッキへ':'デッキに戻る',toDeck);
  $('mask').hidden=false;syncHud();
}
function resume(){if(!paused||!f||$('dialog').open)return;paused=false;last=performance.now();acc=0;$('mask').hidden=true;clearInput();sound.unlock();sound.setPlaying(true);syncHud();document.activeElement?.blur();}
function writeFlight(status){
  if(!sortie||sortie.mode==='retry'||isPractice()||(sortie.mode==='normal'&&!ownsCheckpoint()))return;
  sortie.status=status;sortie.stamp=Date.now();
  const log=journal(sortie.mode,sortie.level);putEntry(log,sortie);writeStore(journalPrefix+sortie.mode+':'+sortie.level,log);
}
function renderFinale(){
  drawFinale($('game'),$('clearSky'),finale.time,finale.full,reduceMotion.matches);
}
reduceMotion.addEventListener('change',()=>{if(finale)renderFinale();});
// The last chord of the clear jingle starts 2.22 s before the audio ends.
// Keep the starfield clock independent of the boost and the next sortie timer.
function advanceFlyby(dt){
  pilotExitTime+=dt;
  if(flyby.audioEnd===null)return; // Still loading: cruise until playback is scheduled.
  if(flyby.audioEnd>0&&sound.ctx?.state==='running'){
    const remaining=flyby.audioEnd-sound.ctx.currentTime;
    flyby.boost=Math.max(flyby.boost,Math.min(1,1-remaining/2.22));
  }else if(f.tide||pilotExitTime>1.1){
    // Silent, interrupted or unavailable cue: finish without adding a wait.
    flyby.boost=Math.min(1,flyby.boost+dt/(f.tide?EXIT_BOOST_TIME.pilot:1.8));
  }
}
function drawClearExit(){
  const room=$('mask').querySelector('.resultbox').offsetTop;
  extraction($('game'),f,pilotExitTime,flyby.boost,room);
}
function beginFinale(full,summary){
  finale={time:0,full};
  $('cabinet').classList.add('finale');
  $('clearSky').hidden=false;
  setText('clearTitle',full?'ALL CLEAR':'STAGE CLEAR');
  const emblem=$('clearEmblem');
  emblem.replaceChildren();
  for(let i=0;i<8;i++){
    const star=document.createElement('span');
    star.textContent=i<summary.successes?'★':'☆';
    star.style.setProperty('--star',i);
    emblem.append(star);
  }
  setText('resultTag','PHASE '+phaseOf(f)+'  /  ECLIPSE CROWN');
  const points=document.createElement('strong'),record=document.createElement('span');
  points.textContent=numeric(f.previousScore+f.score);
  record.textContent=f.difficulty.name+'　周回 '+f.lap+'　任務 '+summary.successes+'/8';
  $('resultStats').replaceChildren(points,record);
  renderFinale();
}
function end(){
  if(tracked)return;tracked=true;clearInput();
  const won=f.state==='clear',lost=f.state==='lost',training=isPractice();
  if(f.challenge){finishChallenge(won);return;}
  const mode=sortie?.mode,leg=nextLeg(f),phase=phaseOf(f),op=operationOf(f.sector);
  const boundary=Boolean(leg.summary)||operationOf(leg.next)!==op;
  const carry={...f.nextSortie(),run:leg.run};
  const previousRuns=journal(mode,f.difficulty.id).filter(r=>!!r.continues===!!sortie?.continues&&r.id!==sortie?.id&&(mode==='normal'||r.op===op));
  const best=Math.max(0,...previousRuns.map(r=>mode==='normal'?r.longest||0:r.score||0));
  if(!training&&sortie&&mode!=='retry'){
    if(won){
      collect('勲章　'+VIEWS.find(v=>v.id===f.view).name+' で任務達成',SECTORS[f.sector].name);
      if(!f.hitsTaken)collect('勲章　無被弾',SECTORS[f.sector].name);
      if(f.sector===2)collect('ミラ救出','蒼晶の回廊を護衛して突破');
    }
    const idx=(f.lap-1)*8+f.run.visited.length;
    const result={id:idx,phase,sector:f.sector,lap:f.lap,won,reason:f.reason,score:f.score,detail:flightStats(f)};
    if(f.archive)recordArchiveAttempt(won);
    putEntry(sortie.phases,result);sortie.longest=Math.max(sortie.longest,(leg.summary||leg.run).longest);
    sortie.score=f.previousScore+f.score;
    writeFlight(lost?'撃墜':mode==='free'&&boundary?(won?'作戦達成':'任務失敗'):'航行中');
  }
  const stop=lost||training||mode==='retry'||mode==='free'&&boundary;
  const nextLap=f.lap+(leg.summary?1:0);
  const nextEntry={i:leg.next,carry,seed:Math.floor(Math.random()*0x100000000),lap:nextLap,arm:f.arm,view:f.view};
  if(mode==='normal'&&!training){
    updateCheckpoint(stop?null:{entry:nextEntry,sortie,stamp:Date.now(),chooseArm:Boolean(leg.summary)});
  }
  // A replay can inherit all seven previous wins but never awards a lap.
  const summary=mode==='normal'?leg.summary:null;
  const fullClear=won&&summary?.successes===8;
  const resultCue=lost?'lose':fullClear?'all':won?'clear':'withdraw';
  const transfer=won&&!stop&&!boundary;
  const report=f.reason+(carry.hullGain>0?'　耐久＋'+carry.hullGain:'');
  sound.setPlaying(false);
  let cueEnd=0,cueReady=training;
  // Capture this result only. A late load must never change a subsequent flyby.
  const flightOut={audioEnd:null,boost:0};
  if(!training){
    sound.silenceCue();
    sound.playCues([resultCue]).then(end=>{
      cueEnd=end;cueReady=true;
      // playCues includes the pause after the music for the next stage.
      flightOut.audioEnd=end?sound.cueEnd:0;
    });
  }
  const launchNext=()=>{
    lap=nextLap;start(nextEntry.i,carry,nextEntry.seed);saveCheckpoint();
    if(!transfer)return;
    const result=f.rail?(f.run.chart?'書庫の星図で補給駅に先回り。連結前の砲車を狙え。':f.run.convoySupplied?'星図は輸送班へ。出発した装甲列車を追う。':'書庫を退避。出発した装甲列車を追う。'):report;
    if(f.rail)showMissionOrder(f.run.chart?'連結前の砲車を狙え':'装甲列車を追撃せよ');
    f.popup(result,3);
  };
  const queueDeparture=(go,delay,next)=>{departure={time:0,go,delay,next,lost,remainingCue:()=>{
    if(!cueReady)return Infinity;
    return sound.ctx?.state==='running'?Math.max(0,cueEnd-sound.ctx.currentTime):0;
  }};};
  const nextName=SECTORS[leg.next].name;
  if(transfer)queueDeparture(launchNext,.8,nextName);
  $('mask').classList.toggle('departing',won);$('mask').classList.toggle('lost',lost);$('mask').hidden=false;
  $('resultTag').textContent=lost?'GAME OVER':summary?'FLIGHT COMPLETE':transfer?'MISSION RESULT':mode==='retry'?'REPLAY':'OPERATION LOG';
  $('resultTitle').textContent=lost?'自機撃墜':!won?'任務失敗':summary?(fullClear?'全8任務達成':'一周航行完了'):transfer?SECTORS[f.sector].name:OPERATIONS[op].name+'　作戦終了';
  $('resultInfo').textContent=f.reason;
  $('resultStats').replaceChildren();
  const rows=(sortie?.phases||[]).filter(row=>row.lap===f.lap&&operationOf(row.sector)===op);
  for(const row of rows){const line=document.createElement('span');line.textContent=(row.won?'✓ ':'◇ ')+row.phase+' '+SECTORS[row.sector].name;$('resultStats').append(line);}
  const stat=document.createElement('span');stat.textContent=(sortie?.continues?'再挑戦 '+sortie.continues+'回　':'')+(mode==='retry'?'記録外':f.difficulty.name)+'　'+numeric(f.previousScore+f.score)+(summary?'　任務 '+summary.successes+'/8':'');$('resultStats').append(stat);
  $('resultActions').replaceChildren();
  const retryEntry=entry;
  const retryPhase=()=>{
    const current=latestCheckpoint();
    if(mode==='normal'&&current&&current.sortie.id!==sortie.id){
      toDeck();chooseSortie(current);return;
    }
    if(!sortie.continues&&sortie.status==='航行中')writeFlight('任務失敗');
    const phases=sortie.phases.slice(0,-1);
    const id=sortie.continues?sortie.id:crypto.randomUUID?.()||String(Date.now())+'-'+Math.random();
    sortie={...sortie,id,phases,score:retryEntry.carry?.score||0,continues:(sortie.continues||0)+1};
    if(mode==='normal'){
      const stored=writeStore(resumeKey,{entry:retryEntry,sortie,stamp:Date.now()});
      pendingFirstSave=stored?null:id;
    }
    lap=retryEntry.lap;arm=retryEntry.arm;view=retryEntry.view;
    start(retryEntry.i,retryEntry.carry,retryEntry.seed);saveCheckpoint();
  };
  if(!won&&!training)action('もう一度（コンティニュー）',retryPhase,true);
  if(!stop&&!transfer){
    if(leg.summary){
      if(!soundtrackBase&&won)sound.effect('lapComplete');
      lapWeapons($('resultActions'),nextEntry,()=>queueDeparture(launchNext,0,nextName));
    }else{
      const nextOperation=OPERATIONS[operationOf(leg.next)].name;
      if(won)queueDeparture(launchNext,8,nextOperation);
      action(won?'次の作戦へ':'未達成のまま次へ',()=>{if(won)departure.delay=0;else launchNext();},won);
    }
    action('ここで帰還・記録確定',()=>{writeFlight('帰還');if(sortie?.mode==='normal')updateCheckpoint(null);toDeck();sound.effect('recall');});
  }else if(stop){

    if(!training){
      const hint=flightAdvice(f),value=mode==='normal'?sortie.longest:sortie.score;
      const record=mode==='retry'?'記録外':!previousRuns.length?'初記録':value>best?'自己新記録':value===best?'自己ベストタイ':'自己ベストまで '+(best-value)+(mode==='normal'?'面':'点');
      const detail=document.createElement('details');
      const summary=document.createElement('summary');summary.textContent=(mode==='normal'?'連続達成 '+value+'面':'作戦スコア')+'　'+record+'　戦績';
      detail.append(summary,flightStats(f));$('resultStats').append(detail);
      if(lost){
        $('resultInfo').textContent=hint.text;
        if(hint.lesson!=null)action('練習'+String(hint.lesson+1).padStart(2,'0')+'で試す',()=>{
          returnLeg=retryPhase;
          startPractice(hint.lesson);
        });
      }
    }
    if(training)action('もう一度練習',()=>startPractice(f.index));
    action('デッキに戻る',toDeck,won);
  }
  if(won&&!training&&f.sector===4&&summary)beginFinale(fullClear,summary);
  else if(won&&!training&&f.clearAt!=null){
    flyby=flightOut;
    $('mask').classList.add('flyby');
    $('inHud').hidden=true;
    drawClearExit();
  }
  else if(!lost)extraction($('game'),f,f.clearAt!=null?0:1.55);
  if(f.points?.parts||f.points?.plates||f.points?.boss){
    const row=document.createElement('span');row.className='bonusLine';row.textContent=bonusLine(f);$('resultStats').append(row);
  }
  syncHud();
}
function toDeck(){returnLeg=null;sortie=null;lap=1;sound.silenceCue();if(sound.ctx)sound.stopVoices(sound.fx);clearInput();f=null;paused=false;tracked=false;sound.setPlaying(false);activeUI(false);syncDeck();previewLoadout();drawDemo(0);playOpening();window.scrollTo(0,0);applyPwaUpdate();}
const live=()=>f&&f.controllable&&!paused&&!$('dialog').open;
const can=control=>live()&&(!f.recovering||['view','equip'].includes(control))&&(!isPractice()||f.accepts(control));
let viewPress=null,keyView;
function shift(temporaryView){
  if(temporaryView===f.view)return;
  // Rebase absolute control on the finger's last position. Never drop its capture or fire.
  if(drag&&!drag.steer){
    drag.px=drag.lastX??drag.px;drag.py=drag.lastY??drag.py;
    drag.x=drag.tx=f.p.x;drag.z=drag.tz=f.p.z;
  }
  // A peek and its return are immediate, even when the button is released quickly.
  if(temporaryView){f.setView(temporaryView);f.oldView=null;}else f.cycleView();
  sound.setView(f.view);if(live())syncHud();
}
function beginViewPress(id){
  if(viewPress||!can('view'))return false;
  viewPress={id,timer:setTimeout(()=>{
    if(!can('view'))return;
    viewPress.restore=f.view;shift('orbit');
  },350)};
  return true;
}
function finishViewPress(id,accepted=false){
  if(!viewPress||viewPress.id!==id)return;
  const {timer,restore}=viewPress;
  clearTimeout(timer);viewPress=null;
  if(restore)shift(restore);
  else if(accepted&&can('view'))shift();
}
const viewButton=$('swap'), viewHome=viewButton.parentElement;
const gearButton=$('activate'), gearHome=gearButton.parentElement, screen=$('screen');
const nearEquip=$('nearEquip'),gearButtons=[gearButton,nearEquip],gearIcons=[$('equipIcon'),$('nearEquipIcon')];
const portraitControls=matchMedia('(orientation:portrait) and (max-width:620px), (orientation:portrait) and (pointer:coarse)');
const landscapeControls=matchMedia('(orientation:landscape) and (any-pointer:coarse), (orientation:landscape) and (max-width:1050px) and (max-height:620px)');
let controlLayout;
function placeFlightControls(){
  const layout=portraitControls.matches?'portrait':landscapeControls.matches?'landscape':'desktop';
  if(layout===controlLayout)return;
  if(f)clearInput();
  controlLayout=layout;
  const focused=document.activeElement, pilot=$('pilotRail');
  const pause=$('pause'), audio=$('soundToggle');
  if(layout==='portrait'){
    pilot.prepend(pause,viewButton);
    pilot.append(audio);
  }else{
    (layout==='landscape'?pilot:viewHome).prepend(viewButton);
    pilot.append(pause);
    $('battlebar').prepend(audio);
  }
  const gearParent=layout==='desktop'?gearHome:screen;
  if(gearButton.parentElement!==gearParent)gearParent.append(gearButton);
  if(f&&f.controllable){
    syncControls();
    if(live())drawFlight();
  }
  if(document.activeElement!==focused)focused?.focus({preventScroll:true});
}
portraitControls.addEventListener('change',placeFlightControls);
landscapeControls.addEventListener('change',placeFlightControls);
placeFlightControls();
// A second finger does not dispatch a click while the pilot is steering.
viewButton.addEventListener('pointerdown',e=>{
  if(e.button!==0||!beginViewPress(e.pointerId))return;
  e.preventDefault();viewButton.setPointerCapture(e.pointerId);
});
viewButton.addEventListener('pointerup',e=>{
  const r=viewButton.getBoundingClientRect();
  finishViewPress(e.pointerId,e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom);
});
for(const type of ['pointercancel','lostpointercapture'])viewButton.addEventListener(type,e=>finishViewPress(e.pointerId));
viewButton.addEventListener('contextmenu',e=>e.preventDefault());
viewButton.onclick=e=>{if(nonPointerClick(e)&&!viewPress&&can('view'))shift();};
function nonPointerClick(e){return e.detail===0&&!e.pointerType&&!e.sourceCapabilities?.firesTouchEvents;}
function fireBurst(){if(can('burst')&&f.burst())syncHud();}
const burstButton=$('burstBtn');
let lastBurstPointer='mouse';
burstButton.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  lastBurstPointer=e.pointerType;
  if(lastBurstPointer!=='mouse'){e.preventDefault();fireBurst();}
});
burstButton.addEventListener('click',e=>{
  // Touch already fired on contact. Mouse, keyboard and assistive clicks still work.
  if(nonPointerClick(e)||(e.pointerType||lastBurstPointer)==='mouse')fireBurst();
});
function installGear(){if(can('equip')&&f.upgrade())syncHud();}
function toggleFire(){
  if(!live())return;
  autoFire=!autoFire;book.autoFire=autoFire;f.autoFire=autoFire;remember();syncHud();
}
$('autoFire').onclick=toggleFire;
$('pause').onclick=()=>paused?resume():pauseGame();
const chargeButton=$('chargeBtn');
chargeButton.addEventListener('pointerdown',e=>{
  if(e.button!==0||chargePointer!==null||!can('charge'))return;
  e.preventDefault();chargePointer=e.pointerId;chargeButton.setPointerCapture(e.pointerId);f.beginCharge();
});
chargeButton.addEventListener('pointerup',e=>{
  if(e.pointerId!==chargePointer)return;
  chargePointer=null;if(live())f.releaseCharge();
});
function cancelPointerCharge(e){
  if(e.pointerId!==chargePointer)return;
  chargePointer=null;f?.cancelCharge();
}
chargeButton.addEventListener('pointercancel',cancelPointerCharge);
chargeButton.addEventListener('lostpointercapture',cancelPointerCharge);
chargeButton.addEventListener('click',e=>{
  if(nonPointerClick(e)&&can('charge')){if(f.charging)f.releaseCharge();else f.beginCharge();}
});
function dragOrigin(e){
  const {pointerId:id,clientX:px,clientY:py}=e;
  if(f.tide){
    const width=$('screen').clientWidth;
    const radius=Math.max(35,Math.min(53,width*.14))*padFeels[padFeel].radius;
    return {id,px,py,steer:{x:px,y:py,h:0,v:0,radius}};
  }
  return {id,px,py,x:f.p.x,z:f.p.z,tx:f.p.x,tz:f.p.z};
}
function moveDrag(e){
  if(!live()||drag?.id!==e.pointerId)return;e.preventDefault();
  if(drag.steer){updateSteering(drag.steer,e);return;}
  drag.lastX=e.clientX;drag.lastY=e.clientY;
  const r=$('screen').getBoundingClientRect(),dx=(e.clientX-drag.px)/r.width,dy=(e.clientY-drag.py)/r.height;
  const gain=e.pointerType==='touch'?1.45:1;
  const target=dragTarget(f.view,drag.x,drag.z,dx*gain,dy*gain);
  drag.tx=target.x;drag.tz=target.z;
}
function pressGear(e){
  const button=e.currentTarget;
  e.stopPropagation();
  if(e.button!==0||button.disabled||!can('equip'))return;
  e.preventDefault();
  const direct=e.pointerType!=='mouse',onScreen=button.parentElement===screen;
  if(!direct&&gearPress)return;
  if(!gearPress&&(!direct||(onScreen&&!drag&&!stick))){
    // Keep steering on the flight surface if the same finger swipes after equipping.
    (direct?screen:button).setPointerCapture(e.pointerId);
    gearPress={origin:dragOrigin(e),slot:f.slot,moved:false,installOnRelease:!direct,
      overlay:getComputedStyle(button).position==='absolute'};
  }
  if(direct)installGear();
}
const cabinet=$('cabinet');
cabinet.addEventListener('pointermove',e=>{
  if(gearPress?.origin.id!==e.pointerId||!live())return;
  e.stopPropagation();
  const start=gearPress.origin;
  if(!gearPress.moved&&Math.hypot(e.clientX-start.px,e.clientY-start.py)>10){
    gearPress.moved=true;
    if(gearPress.overlay&&!drag&&!stick)drag=start;
  }
  if(gearPress.moved)moveDrag(e);
},true);
for(const event of ['pointerup','pointercancel','lostpointercapture'])cabinet.addEventListener(event,e=>{
  if(gearPress?.origin.id!==e.pointerId)return;
  const press=gearPress;
  e.stopPropagation();gearPress=null;
  if(drag?.id===e.pointerId){drag=null;gearTap=null;}
  if(press.installOnRelease&&event==='pointerup'&&!press.moved&&f?.slot===press.slot&&
    Math.hypot(e.clientX-press.origin.px,e.clientY-press.origin.py)<=10)installGear();
},true);
for(const btn of gearButtons){
  btn.addEventListener('pointerdown',pressGear);
  btn.addEventListener('click',e=>{if(nonPointerClick(e))installGear();});
}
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
function updateSteering(control,e){
  control.view=f.view;
  const dx=e.clientX-control.x,dy=e.clientY-control.y,d=Math.hypot(dx,dy),r=control.radius;
  const nx=d?dx/d:0,ny=d?dy/d:0;
  const n=Math.max(0,Math.min(1,(d-5)/(r-5))),speed=n*(.30+.70*n);
  control.h=nx*speed;control.v=-ny*speed;
  if(d>r){control.x=e.clientX-nx*r;control.y=e.clientY-ny*r;}
  return {x:nx*Math.min(1,d/r),y:ny*Math.min(1,d/r)};
}
pad.addEventListener('pointermove',e=>{
  if(!live()||stick?.id!==e.pointerId)return;
  e.preventDefault();
  const {x,y}=updateSteering(stick,e);
  drawStick(x,y);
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
const movementKeys=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD'];
window.addEventListener('keydown',e=>{
  if(!f&&e.code==='Enter'&&!e.repeat&&!$('dialog').open&&[document.body,document.documentElement].includes(document.activeElement)){e.preventDefault();launch();return;}
  if(!f||!f.controllable||$('dialog').open||e.metaKey||e.ctrlKey||e.altKey)return;
  if(!movementKeys.includes(e.code)&&!['Space','KeyZ','KeyF','KeyV','KeyC','KeyX','KeyP','Escape'].includes(e.code))return;
  if(paused&&e.code!=='KeyP'&&e.code!=='Escape')return;
  e.preventDefault();
  if(e.repeat)return;
  if(e.code==='KeyP'||e.code==='Escape'){paused?resume():pauseGame();return;}
  if(e.code==='KeyV'){beginViewPress(e.code);return;}
  if(movementKeys.includes(e.code))keyView=f.view;
  keys.add(e.code);if(e.code==='KeyF')toggleFire();if(e.code==='Space'&&can('charge'))f.beginCharge();if(e.code==='KeyC')installGear();if(e.code==='KeyX')fireBurst();
});
window.addEventListener('keyup',e=>{
  if(e.code==='KeyV')finishViewPress(e.code,true);
  if(movementKeys.includes(e.code))keyView=f?.view;
  keys.delete(e.code);if(e.code==='Space'&&live()){e.preventDefault();f.releaseCharge();}
});
// A touch release (or a key press) can resume audio after a device interruption.
function recoverFlightAudio(event){
  if($('soundToggle').contains(event.target))return;
  if(!muted&&live()&&sound.ctx?.state!=='running')sound.unlock();
}
document.addEventListener('pointerup',recoverFlightAudio,true);
document.addEventListener('click',recoverFlightAudio,true);
document.addEventListener('keydown',recoverFlightAudio,true);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    stopPreview();if(live())pauseGame();
    if(!f){stopAttract();sound.setPlaying(false);sound.silenceCue();}
  }else if(!f){lastDeckInput=performance.now();playOpening();}
});
window.addEventListener('pageshow',event=>{
  if(event.persisted&&!f&&!document.hidden){lastDeckInput=performance.now();playOpening();}
});
window.addEventListener('storage',event=>{
  if(event.key!==resumeKey)return;
  if(event.newValue)pendingFirstSave=null;
  if(!f)syncDeck();
});
window.addEventListener('pagehide',saveCheckpoint);
window.addEventListener('blur',()=>{if(live())pauseGame();});
// Browser chrome and standalone status bars can leave less space than the layout viewport.
const portraitDeck=matchMedia('(orientation:portrait) and (max-width:1024px)');
function syncVisibleHeight(){
  const root=document.documentElement,viewport=window.visualViewport;
  if(!landscapeControls.matches&&(f||!portraitDeck.matches)){
    root.style.removeProperty('--game-visible-height');return;
  }
  if(viewport&&viewport.scale!==1)return;
  const height=Math.floor(viewport?.height??window.innerHeight);
  if(height>0)root.style.setProperty('--game-visible-height',height+'px');
}
syncVisibleHeight();
new ResizeObserver(syncVisibleHeight).observe(document.documentElement);
window.visualViewport?.addEventListener('resize',syncVisibleHeight);
window.addEventListener('pageshow',syncVisibleHeight);
window.addEventListener('resize',()=>{
  syncVisibleHeight();
  if(!f){drawDemo(0);return;}
  gearBounds=null;
  clearInput();
  if(finale)renderFinale();
  else if(flyby)drawClearExit();
  else if(departure&&!departure.lost)extraction($('game'),f,departure.time);
  else if(f.state==='lost')failureScene($('game'),f,lossTime);
  else scene($('game'),f);
});
const has=(a,b)=>keys.has(a)||keys.has(b)?1:0,clip=n=>Math.max(-1,Math.min(1,n));
// Make just the overlapping pixels transparent. The button remains a single,
// stationary hit area and objects behind a wall stay behind it.
function revealContacts(el,contacts,soft=false){
  const holes=[];
  if(contacts?.length&&!el.hidden){
    const box=el.getBoundingClientRect();
    for(const {x,y,r} of contacts){
      if(x+r+2<box.left||x-r-2>box.right||y+r+2<box.top||y-r-2>box.bottom)continue;
      holes.push('radial-gradient(circle at '+(x-box.left).toFixed(1)+'px '+(y-box.top).toFixed(1)+'px,'+(soft?'#0005':'transparent')+' '+r+'px,#000 '+(r+2)+'px)');
    }
  }
  if(holes.length)el.style.setProperty('--contacts',holes.join(','));
  else el.style.removeProperty('--contacts');
}
function drawFlight(){
  const cue=$('gearCue'),contacts=nearEquip.hidden&&cue.hidden?null:[];
  // Measure the equipment and alerts only after HUD changes, alongside the canvas layout read.
  gearBounds??=$('powergauge').parentElement.getBoundingClientRect();
  if(!isPractice()&&!f.challenge&&(f.catWalk||f.moonGift))trackDiscovery(f);
  const occlusion=[];
  const point=scene($('game'),f,undefined,{steer:drag?.steer,contacts,gearBounds,occlusion});
  revealContacts($('powergauge').parentElement,occlusion,true);
  if(!nearEquip.hidden){
    nearEquip.style.setProperty('--ship-x',point.x*100+'%');
    nearEquip.style.setProperty('--ship-y',point.y*100+'%');
    nearEquip.style.setProperty('--ship-gap',point.clearance+'px');
    for(const btn of gearButtons)revealContacts(btn,contacts);
  }
  if(!cue.hidden){
    cue.style.left=point.x*100+'%';
    cue.style.top=point.y*100+'%';
    cue.style.setProperty('--gear-gap',point.clearance+'px');
    cue.classList.toggle('left',point.x>.50);
    revealContacts(cue,contacts);
  }
}
function tick(now){
  requestAnimationFrame(tick);
  if(now>=signalAfter&&dialogPage==='sound'){drawSound();signalAfter=now+110;}
  const dt=Math.min(.08,Math.max(0,(now-last)/1000));last=now;
  if(f){
    if(live()){
      const starSeconds=f.echoSeconds;
      acc+=dt;
      while(acc>=1/60&&f.controllable){
        let u=has('ArrowRight','KeyD')-has('ArrowLeft','KeyA'),v=has('ArrowUp','KeyW')-has('ArrowDown','KeyS');
        const steering=stick||drag?.steer;
        if(steering){u=steering.h;v=steering.v;}
        f.fireHeld=Boolean(drag||stick||keys.has('KeyZ'));
        // Keep a held direction in world space until the pilot changes the input.
        const side=(steering?.view??keyView)==='flank';
        let dx=side?-v:u,dz=side?u:v;
        if(drag&&!steering){dx=clip((drag.tx-f.p.x)*14);dz=clip((drag.tz-f.p.z)*24);}
        else if(!steering&&dx&&dz){dx*=.7071;dz*=.7071;}
        f.step(1/60,dx,dz);acc-=1/60;
      }
      // Do not leave a pickup prompt on screen after enemy bullets become dangerous again.
      if(now>=hudAfter||starSeconds!==f.echoSeconds){syncHud();hudAfter=now+90;}
      if(f.controllable)drawFlight();
    }
    sound.setRadarAlarm(Boolean(live()&&!f.recovering&&f.radarAlert&&f.alertSource?.hp>0));
    sound.sceneTone=f.rail?.phase==='coupling'?'station':f.archive?.phase==='read'&&(!f.archive.welcomed||f.t>=15)?'read':'';
    const flown=f,events=f.events.splice(0);
    if(live()&&!isPractice()&&f.t>=checkpointAt){saveCheckpoint();checkpointAt=f.t+5;}
    if(isPractice()&&!f.special&&f.done&&!tracked){
      tracked=true;const ids=Array.isArray(book.training)?book.training:[];
      if(!ids.includes(f.lesson.id)){book.training=[...ids,f.lesson.id];remember();}
      syncHud();
    }
    if(live()&&isPractice()&&!f.special&&f.outcome&&f.t>=f.transferAt&&!(returnLeg&&f.done)){
      startPractice(f.nextIndex,true);
      return;
    }
    if(!tracked&&!f.controllable)end();
    for(const event of events){if(flown!==f)continue;if(tracked&&f.state!=='flying'&&!['clear','lose','withdraw','multiKill'].includes(event))continue;if(event==='boss'){
        if(soundtrackBase){if(!isPractice())sound.playBossCue();}
        else sound.setLevel(f.sector,true);
      }else{
        sound.effect(event==='discovery'?'gate':event);
      }}
    if(tracked&&f.state==='lost'&&!document.hidden&&lossTime<1.8){lossTime+=dt;failureScene($('game'),f,lossTime);}
    const showingExit=!paused&&!document.hidden&&!$('dialog').open;
    if(finale&&showingExit&&!reduceMotion.matches){
      finale.time+=dt;
      renderFinale();
    }
    const pilotLeaving=flyby&&f.tide;
    if(showingExit&&flyby&&(!reduceMotion.matches||pilotLeaving)){
      advanceFlyby(dt);
      drawClearExit();
    }
    sound.setExitBoost(showingExit?exitBoostProgress(f,pilotExitTime):null);
    if(departure&&showingExit){
      departure.time+=dt;
      const remaining=Math.max(departure.delay-departure.time,departure.remainingCue(),
        pilotLeaving?EXIT_BOOST_TIME.pilot-pilotExitTime:0);
      if(remaining<=0)departure.go();
      else{
        const finite=Number.isFinite(remaining);
        const seconds=finite?' '+Math.ceil(remaining)+'秒':'';
        $('resultStats').style.setProperty('--transfer',(finite?100*departure.time/(departure.time+remaining):0)+'%');
        $('resultInfo').textContent=finale?'周回 '+(f.lap+1)+' へ'+seconds:f.reason+'　｜　'+departure.next+'へ'+seconds;
        if(!finale&&!departure.lost&&!flyby)extraction($('game'),f,departure.time);
      }
    }
  }else if(!document.hidden&&!$('dialog').open){drawDemo(dt);}
}
syncDeck();drawDemo(0);requestAnimationFrame(tick);
if(new URLSearchParams(location.search).get('listen')==='1')showDialog('sound');

function bonusLine(s){
  const p=s.points||{};
  return [['部位',p.parts],['装甲',p.plates],['撃破',p.boss],['速攻',p.speed],['無被弾',p.clean]]
    .filter(([,v])=>v).map(([k,v])=>k+' +'+v).join('　');
}
function flightStats(s){
  return '最大CHAIN '+s.bestCombo+' ／ かすり '+s.grazes+' ／ 被弾 '+s.damage+' ／ 盾吸収 '+(s.hitsTaken-s.damage)+' ／ Burst '+s.burstsUsed+' ／ まとめ撃破 +'+(s.points?.multi||0)+' ／ かすり +'+(s.points?.graze||0)+'　'+bonusLine(s);
}
function flightAdvice(s){
  const goal=s.boss?(s.boss.nodeIndex<3?'封鎖解除 '+s.boss.nodeIndex+'/3':'残り装甲 '+s.boss.plates+'枚'):
    s.sector===0?'旗艦まであと'+Math.ceil(FLAGSHIP_APPROACH-s.t)+'秒':SECTORS[s.sector].name;
  const tips={beam:['砲台の帯で被弾。点線が止まったら帯の外へ。',2],
    bullet:['敵弾に被弾。弾の隙間へ移動しよう。',4],
    contact:['敵機と接触。正面から撃って距離を取ろう。',0],
    wall:['隔壁に接触。壁の端を回り込もう。',8],
    salvo:['斉射で被弾。予告線の外へ移動しよう。',2]};
  const [tip,lesson]=tips[s.lastDamage]||['',null];
  return {text:goal+'　'+tip,lesson:s.boss&&!s.boss.ringed&&s.lastDamage==='bullet'?7:lesson};
}
function startChallenge(mode,carry=null){
  lap=1;sortie={mode,level:difficulty.id,phases:[],op:0};
  const stock=mode==='rush'?{ranks:{[arm]:4},energy:100,gear:{power:1,missile:1}}:null;
  sortie.day=dayNumber();
  start(carry?4:0,carry||stock,mode==='sprint'?Math.imul(sortie.day,2654435761)>>>0:32412);
}
function finishChallenge(won){
  const mode=f.challenge,score=f.score+f.previousScore;
  sound.setPlaying(false);sound.effect(won?'clear':'lose');
  if(mode==='rush'&&won&&f.sector===0){startChallenge(mode,f.nextSortie());return;}
  $('mask').hidden=false;$('mask').classList.toggle('lost',!won);
  setText('resultTag',challenges[mode]);setText('resultTitle',won?'挑戦達成':'挑戦終了');
  const log=journal(mode,f.difficulty.id),best=Math.max(0,...log.map(r=>r.score));
  let today=0;
  if(mode==='sprint'){
    const key='daily:'+difficulty.id,old=readStore(key,null);
    today=Math.max(score,old?.day===sortie.day?old.score:0);
    if(!old||old.day<=sortie.day)writeStore(key,{score:today,day:sortie.day});
  }
  log.push({score,stamp:Date.now()});log.sort((a,b)=>b.score-a.score);
  writeStore(journalPrefix+mode+':'+f.difficulty.id,log.slice(0,10));
  const daily=f.daily&&won&&f[f.daily[1]]>=f.daily[2];
  if(daily)collect('日替わり目標達成',new Date(sortie.day*86400000).toISOString().slice(0,10)+'　'+f.daily[0]);
  setText('resultInfo',f.reason+'　'+difficulty.name+(f.daily?' ／ '+f.daily[0]+(daily?' 達成':' 未達'):''));
  setText('resultStats',numeric(score)+'　'+(mode==='sprint'?'当日 '+numeric(today)+'　':'')+'歴代 '+numeric(Math.max(score,best))+(score>best?' 新記録':''));
  const details=document.createElement('details'),title=document.createElement('summary');
  title.textContent='戦績を見る';details.append(title,flightStats(f));$('resultStats').append(details);
  $('resultActions').replaceChildren();
  action('もう一度挑戦',()=>startChallenge(mode),true);action('デッキに戻る',toDeck);
}
function trackDiscovery(s){
  const w=s.catWalk,g=s.moonGift;
  if(w&&s.t>=w.at+(w.activity==='train'?0:4)&&s.t<w.at+24){
    const title={sand:w.eagerSand?'両前足で砂かけ':'砂かけ',train:'巨大猫と列車',stroll:'散歩',toy:'レーダーに夢中'}[w.activity];
    if(title&&(w.activity!=='train'||w.approachSide)){
      const key='猫の目撃　'+(w.activity==='toy'&&!w.target?'散歩':title);
      if(!memories.some(m=>m.label===key))collect(key,SECTORS[s.sector].name+'にて猫を確認。所属不明。'+(w.activity==='train'?'装甲列車に接近。':'敵対行動なし。'));saveEncounter(key,s);
    }
    if(w.brokenAt!=null)collect('列車転覆事件','薄明の鉄路　巨大猫が装甲列車を撃破');
  }
  if(g?.kind==='cat'&&s.t<g.end){
    const key=g.largeCat?'巨大猫の援護':'猫の援護';
    collect(key,SECTORS[s.sector].name);saveEncounter(key,s);
    if(g.pawFiredAt!=null){collect('肉球の連携攻撃','両前足が光った瞬間に発射成功');saveEncounter('肉球の連携攻撃',s);}
  }
}

// Replay a scene from its local starting state, isolated from live scores and saves.
const encounterAttempts=new Set();
function saveEncounter(key,s){
  if(encounterKeys.has(key)||encounterAttempts.has(key))return;
  encounterAttempts.add(key);
  const value=JSON.stringify({sector:s.sector,level:s.difficulty.id,snapshot:flightSnapshot(s)});
  if(value.length>160000)return;
  try{localStorage.setItem('encounter:'+key,value);encounterKeys.add(key);}catch{}
}
function playEncounter(button,key){
  $('modalBody').querySelector('.encounter')?.remove();
  const saved=readStore('encounter:'+key,null);
  if(!saved)return;
  const canvas=document.createElement('canvas');
  canvas.className='encounter';canvas.style.cssText='display:block;width:100%;height:min(45dvh,340px);margin:8px 0';
  const replay=restoreFlight(new Flight(saved.sector,'orbit','fan',1,1,null,saved.level),saved.snapshot);
  replay.view='orbit';replay.oldView=null;replay.autoFire=false;replay.fireHeld=false;replay.cancelCharge();
  replay.p.inv=40;replay.storyEnabled=false;
  button.after(canvas);canvas.scrollIntoView({block:'nearest'});
  let last=performance.now(),elapsed=0,frames=0;
  function paint(now){
    if(!canvas.isConnected||!$('dialog').open)return;
    elapsed+=Math.min(100,now-last);last=now;
    while(frames<elapsed*.06&&replay.controllable){replay.step(1/60,0,0);frames++;replay.events.length=0;}
    scene(canvas,replay);
    if(replay.controllable&&frames<1440)requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}
