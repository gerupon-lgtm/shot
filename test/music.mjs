import test from 'node:test';
import assert from 'node:assert/strict';
import {MUSIC,OPENING_MUSIC} from '../src/music.js';
import {SoundEngine} from '../src/audio.js';
import {instrumentBank} from '../src/instruments.js';

test('saved volume settings preserve the reference mix and give independent gain up to 100%',()=>{
  const engine=new SoundEngine();
  const gains=(bgm,fx)=>{
    engine.setMix(bgm,fx);
    return [engine.bgmGain,engine.fxGain];
  };
  assert.deepEqual([engine.bgmGain,engine.fxGain],[.76,.60]);
  assert.deepEqual(gains(.5,.5),[.5,.5]);
  assert.deepEqual(gains(.76,.60),[.76,.60]);
  const [musicMax,fxMax]=gains(1,1);
  assert.ok(Math.abs(20*Math.log10(musicMax)-12)<.001);
  assert.ok(Math.abs(20*Math.log10(fxMax)-6)<.001);
  assert.deepEqual(gains(-.1,1.1),[0,fxMax]);
  assert.deepEqual(gains(1,0),[musicMax,0]);
  let last=[0,0];
  for(let step=1;step<=100;step++){
    const current=gains(step/100,step/100);
    assert.ok(current.every((gain,index)=>gain>last[index]));
    last=current;
  }
});

test('piano key-down and key-up follow every written note, including rests and repeats',()=>{
  const engine=new SoundEngine();
  for(const [level,score] of [...MUSIC,OPENING_MUSIC].entries()){
    engine.opening=score===OPENING_MUSIC;
    engine.level=engine.opening?0:level;
    const unit=15/score.bpm;
    for(const boss of (engine.opening?[false]:[false,true])){
      engine.boss=boss;
      const phrase=boss?score.climax:score.route;
      const repeat=boss?0:score.repeatFrom;
      const bars=[...phrase,...phrase.slice(repeat)];
      for(const scene of ['', 'read','station'])for(const solo of [true,false]){
        engine.sceneTone=scene;engine.previewSolo=solo;
        for(const [barIndex,bar] of bars.entries())for(let n=0;n<16;n++){
          const step=barIndex*16+n,at=step*unit+1;
          const output=[];
          engine.voice=event=>output.push(event);
          engine.beat(score,step,at,unit);
          const lead=solo?output:output.filter(e=>e.type==='piano'||e.type==='pianoFirm');
          const note=bar.lead[n];
          assert.equal(lead.length,note?1:0);
          if(note){
            assert.ok(['piano','pianoFirm'].includes(lead[0].type));
            assert.equal(lead[0].at,at);
            assert.equal(lead[0].dur,note.len*unit);
            assert.equal(lead[0].from,440*2**((note.note-69)/12));
          }
        }
      }
    }
  }
});

test('launch and clearance quote the first and last bar of each stage theme',()=>{
  const engine=new SoundEngine();
  engine.ctx={state:'running',currentTime:1};
  for(const [level,score] of MUSIC.entries()){
    engine.level=level;
    const theme=score.route.filter(bar=>bar.part==='drive'),unit=15/score.bpm;
    for(const kind of ['launch','clear']){
      const bar=kind==='launch'?theme[0]:theme.at(-1);
      const notes=bar.lead.flatMap((note,step)=>[{...note,step}]);
      const played=[];
      engine.voice=e=>{if(e.type==='pianoFirm')played.push(e);};
      const end=engine.jingle(kind);
      assert.equal(played.length,notes.length);
      for(const [i,note] of notes.entries()){
        assert.equal(played[i].from,440*2**((note.note-69)/12));
        assert.equal(played[i].at,1.012+note.step*unit);
        const hold=kind==='clear'&&i===notes.length-1?6:0;
        assert.equal(played[i].dur,(note.len+hold)*unit);
        assert.ok(played[i].at+played[i].dur<=end);
      }
    }
  }
});

test('acoustic instruments produce finite waveforms and distinct touch layers',()=>{
  const bank=instrumentBank({sampleRate:48000,createBuffer(channels,length){
    const data=new Float32Array(length);
    return {getChannelData:()=>data};
  }});
  for(const voice of Object.values(bank)){
    for(const buf of (Array.isArray(voice)?voice.map(s=>s.buffer):[voice])){
      let peak=0;
      for(const v of buf.getChannelData(0))peak=Math.max(peak,Math.abs(v));
      assert.ok(peak>.6&&peak<1);
    }
  }
  for(const [i,soft] of bank.piano.entries()){
    const firm=bank.pianoFirm[i];
    assert.equal(soft.root,firm.root);
    assert.notDeepEqual(soft.buffer.getChannelData(0).slice(0,1200),firm.buffer.getChannelData(0).slice(0,1200));
  }
});

test('a withdrawal plays only its recorded cue or the standalone three-note alternative',()=>{
  for(const recorded of [true,false]){
    const sound=new SoundEngine(recorded?'soundtrack/':null);
    sound.ctx={state:'running',currentTime:1};
    const notes=[];sound.voice=note=>notes.push(note);
    sound.effect('withdraw');
    assert.equal(notes.length,recorded?0:3);
  }
});

test('a missing recorded withdrawal falls back to one timed phrase',async()=>{
  const sound=new SoundEngine('soundtrack/');
  sound.ctx={state:'running',currentTime:1};sound.cues={};
  sound.loadClip=async()=>{throw Error('clip unavailable')};
  const notes=[];sound.voice=note=>notes.push(note);
  const finish=await sound.playCues(['withdraw']);
  sound.effect('withdraw');
  assert.equal(notes.length,3);
  assert.ok(notes.every(note=>note.bus===sound.cues&&note.at+note.dur<finish));
});

test('an interrupted start retains the stage music and discards a late launch cue',()=>{
  const sound=new SoundEngine('soundtrack/'),intros=[];
  sound.ctx={state:'suspended',currentTime:0};
  sound.playCues=names=>{intros.push(...names);return Promise.resolve(0);};
  const music=[];sound.startTrack=()=>music.push(sound.level);
  sound.level=3;sound.startRoute();
  assert.equal(sound.playing,true);
  sound.routeIntro.deadline=performance.now()-1;
  sound.ctx.state='running';sound.syncClock();
  assert.deepEqual(intros,[]);assert.deepEqual(music,[3]);
  sound.setPlaying(false);sound.startRoute();
  assert.deepEqual(intros,['launch']);
});

test('muting drops an intro still decoding, and a new music request can start immediately',async()=>{
  const sound=new SoundEngine('soundtrack/');
  sound.ctx={state:'running',currentTime:1};sound.cues={};
  let ready;
  sound.loadClip=()=>new Promise(resolve=>{ready=resolve;});
  const played=[];sound.playClip=(...args)=>played.push(args);
  const queued=sound.playCues(['launch']);
  sound.trackPending=17;sound.setMuted(true);
  assert.equal(sound.trackPending,0);
  sound.setMuted(false);
  ready({duration:1});await queued;
  assert.deepEqual(played,[]);
});

test('an unread launch clip only holds the stage track until the intro deadline',async()=>{
  const sound=new SoundEngine('soundtrack/');
  sound.ctx={state:'running',currentTime:1};
  let ready;sound.loadClip=()=>new Promise(resolve=>{ready=resolve;});
  const played=[];sound.playClip=(...args)=>played.push(args);
  const queued=sound.playCues(['launch'],0,performance.now()+16);
  assert.equal(await queued,0);
  ready({duration:1});await Promise.resolve();
  assert.deepEqual(played,[]);
});

test('a delayed launch recording plays one generated cue, with no late duplicate',async()=>{
  const sound=new SoundEngine('soundtrack/');
  sound.ctx={state:'running',currentTime:1};sound.cues={};
  let finishLoading;
  sound.loadClip=()=>new Promise(resolve=>{finishLoading=resolve;});
  const notes=[],recorded=[];
  sound.voice=note=>notes.push(note);
  sound.playClip=(...args)=>recorded.push(args);
  const finished=await sound.playCues(['launch'],0,performance.now()+16,true);
  assert.ok(notes.length>0);
  assert.ok(finished>sound.ctx.currentTime);
  finishLoading({duration:1});
  await Promise.resolve();
  assert.deepEqual(recorded,[]);
});

test('every stage waits past the old deadline for its own recording',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  for(let i=0;i<8;i++){
    const s=new SoundEngine('soundtrack/');s.setLevel(i);
    s.ctx={state:'running',currentTime:1};s.playing=true;
    const played=[],keys=[];
    let ready;
    s.loadClip=key=>{keys.push(key);return new Promise(resolve=>{ready=resolve;});};
    s.playClip=b=>played.push(b.id);
    const loading=s.startTrack();
    t.mock.timers.tick(5000);
    await Promise.resolve();
    assert.equal(s.timer,null);assert.deepEqual(played,[]);
    ready({duration:30,id:i});await loading;
    s.syncClock();
    assert.deepEqual(keys,['0'+(i+1)]);assert.deepEqual(played,[i]);
    assert.equal(s.timer,null);
  }
});

test('a failed recording retries the same file and never schedules a synth',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const s=new SoundEngine('soundtrack/');s.setLevel(4);
  const keys=[];
  s.ctx={state:'running',currentTime:1,decodeAudioData:async()=>({duration:25})};
  s.playing=true;s.playClip=()=>({});
  s.clipBytes=async key=>{keys.push(key);if(keys.length===1)throw Error('offline');};
  await s.startTrack();
  assert.equal(s.timer,null);assert.ok(!s.track);
  t.mock.timers.tick(1000);
  await new Promise(resolve=>setImmediate(resolve));
  assert.ok(s.track);assert.deepEqual(keys,['05','05']);assert.equal(s.timer,null);
});

test('muting, stopping and changing stage cancel retries and stale audio',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  for(const stop of [s=>s.setMuted(true),s=>s.setPlaying(false),s=>s.setLevel(2)]){
    for(const offline of [true,false]){
      const s=new SoundEngine('soundtrack/');
      s.ctx={state:'running',currentTime:1};s.playing=true;
      let ready,attempts=0,played=0;
      s.loadClip=async()=>{attempts++;if(offline)throw Error('offline');return new Promise(r=>{ready=r;});};
      s.playClip=()=>played++;
      const loading=s.startTrack();
      if(offline)await loading;
      stop(s);ready?.({duration:30});await loading;
      t.mock.timers.tick(30000);
      assert.equal(s.trackRetry,null);assert.equal(attempts,1);assert.equal(played,0);
    }
  }
});

test('no master available in a standalone file means silence during flight',()=>{
  const s=new SoundEngine();s.ctx={state:'running',currentTime:1};
  s.setLevel(1);s.setPlaying(true);assert.equal(s.timer,null);assert.ok(!s.track);
});
