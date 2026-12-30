import {MUSIC,OPENING_MUSIC} from './music.js?v=3.14.1';
import {instrumentBank} from './instruments.js?v=3.14.1';
import {TRACK_FRAMES,TRACK_GAIN,CUE_GAIN,CUES} from './soundtrack.js?v=3.14.1';
export const DEFAULT_BGM_VOLUME = .76;
export const DEFAULT_FX_VOLUME = .60;

function mixGain(value, standard, extraDb) {
  const level = Math.max(0, Math.min(1, value));
  const upperRange = Math.max(0, level - standard) / (1 - standard);
  return level * 10 ** (extraDb * upperRange / 20);
}

// Pass ordinary samples through. Round off only peaks above the knee when effects coincide.
function protectPeaks(ctx, source) {
  const input = ctx.createGain();
  input.gain.value = .25;
  const shaper = ctx.createWaveShaper();
  const curve = new Float32Array(8193);
  const knee = .70, ceiling = .86;
  for (let i = 0; i < curve.length; i++) {
    const x = 4 * (2 * i / (curve.length - 1) - 1);
    const excess = Math.abs(x) - knee;
    curve[i] = excess <= 0 ? x : Math.sign(x) * (knee + (ceiling - knee) * Math.tanh(excess / (ceiling - knee)));
  }
  shaper.curve = curve;
  shaper.oversample = '2x';
  source.connect(input).connect(shaper).connect(ctx.destination);
}

const CUE_GAP = .30;
const INTRO_WINDOW_MS = 1500;
const TRACK_RETRY_MS = [1000, 2000, 4000, 8000, 15000];
const VIEW_FILTER = { orbit: 12200, dive: 9700, flank: 13400, cockpit: 10800 };
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
function glide(param, target, now, rate = .025) {
  param.cancelScheduledValues(now);
  param.setTargetAtTime(target, now, rate);
}

export class SoundEngine {
  constructor(soundtrackBase = null, soundtrackVersion = null, recordedClips = null) {
    this.soundtrackBase = soundtrackBase;
    this.soundtrackVersion = soundtrackVersion;
    this.recordedClips = recordedClips;
    this.clips = new Map();
    this.trackOffset = 0;
    this.trackRequest = 0;
    this.trackRetry = null;
    this.retryStep = 0;
    this.cueRequest = 0;
    this.cueQueue = Promise.resolve(0);

    this.ctx = null;
    this.muted = false;
    this.radarAlarm=null;
    this.playing = false;
    this.level = 0;
    this.boss = false;
    this.previewSolo = false;
    this.view = 'orbit';
    this.step = 0;
    this.timer = null;
    this.voices = new Set();
    this.lastFx = new Map();
    this.setMix(DEFAULT_BGM_VOLUME, DEFAULT_FX_VOLUME); this.failed=false;this.lastSignal=-Infinity;
  }

  async unlock() {
    try {
      if (!this.ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio){this.failed=true;return false;}
        const ctx = new Audio({ latencyHint: 'interactive' });
        this.ctx = ctx;
        this.bank=instrumentBank(ctx);
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : .72;
        this.music = ctx.createGain();
        this.music.gain.value = this.playing ? this.bgmGain : 0;
        this.timbre = ctx.createBiquadFilter();
        this.timbre.type = 'lowpass';
        this.timbre.Q.value = .4;
        this.timbre.frequency.value = VIEW_FILTER[this.view];
        this.cues=ctx.createGain();this.cues.gain.value=this.bgmGain;
        this.fx = ctx.createGain();
        this.fx.gain.value = this.fxGain;
        const limit = ctx.createDynamicsCompressor();
        limit.threshold.value = -13;
        limit.ratio.value = 4;
        this.analyser=ctx.createAnalyser();this.analyser.fftSize=512;
        this.samples=new Float32Array(this.analyser.fftSize);
        this.music.connect(this.timbre).connect(this.analyser).connect(this.master);
        this.fx.connect(this.master);
        this.cues.connect(this.timbre);
        // Quiet early reflections from a small live room, only on music and musical cues.
        const room=ctx.createConvolver(),ir=ctx.createBuffer(2,Math.ceil(ctx.sampleRate*.23),ctx.sampleRate);
        let roomSeed=9441;
        for(let channel=0;channel<2;channel++){
          const data=ir.getChannelData(channel);let shade=0;
          for(let i=Math.round(ctx.sampleRate*(.014+.003*channel));i<data.length;i++){
            roomSeed=(Math.imul(1664525,roomSeed)+1013904223)>>>0;
            shade+=.18*(roomSeed/2147483648-1-shade);
            data[i]=.010*shade*Math.exp(-i/(ctx.sampleRate*.055));
          }
          for(const [delay,strength] of [[.010,.32],[.019,.18],[.033,.13],[.049,.09]])
            data[Math.round(ctx.sampleRate*(delay+.002*channel))]+=strength;
        }
        room.normalize=false;room.buffer=ir;
        const reflections=ctx.createGain();reflections.gain.value=.29;
        this.timbre.connect(room).connect(reflections).connect(this.analyser);
        this.master.connect(limit);
        protectPeaks(ctx, limit);
        const samples = Math.ceil(ctx.sampleRate * .55);
        this.noiseBuffer = ctx.createBuffer(1, samples, ctx.sampleRate);
        const buf = this.noiseBuffer.getChannelData(0);
        let seed = 341209;
        for (let i = 0; i < samples; ++i) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          buf[i] = seed / 2147483648 - 1;
        }
        ctx.onstatechange = () => {
          if(ctx.state==='running')this.failed=false;
          else if(!this.routeIntro)this.silenceCue();
          this.syncClock();
          this.onStateChange?.();
        };
      }
      if (this.ctx.state !== 'running') await this.ctx.resume();
      this.syncClock();
      this.failed=false;this.onStateChange?.();return this.ctx.state === 'running';
    } catch {
      this.failed=true;
      if(this.ctx&&!this.noiseBuffer){
        const partial=this.ctx;this.ctx=null;this.master=null;this.music=null;this.fx=null;this.timbre=null;this.analyser=null;
        if(partial.state!=='closed')try{await partial.close();}catch{}
      }
      this.onStateChange?.();
      return false;
    }
  }

  setMix(bgm,fx){
    this.bgmGain = mixGain(bgm, DEFAULT_BGM_VOLUME, 12);
    this.fxGain = mixGain(fx, DEFAULT_FX_VOLUME, 6);
    if(this.music)glide(this.music.gain,this.playing?this.bgmGain:0,this.ctx.currentTime);
    if(this.cues)glide(this.cues.gain,this.bgmGain,this.ctx.currentTime);
    if(this.fx)glide(this.fx.gain,this.fxGain,this.ctx.currentTime);
  }
  musicSignal(){
    if(this.muted)return {label:'全体を消音中',level:0};
    if(this.failed)return {label:'音声を起動できません',level:0};
    if(!this.playing&&!(this.ctx&&this.ctx.currentTime<this.cueEnd))return {label:'BGM 停止中',level:0};
    if(!this.analyser||this.ctx.state!=='running')return {label:'BGM 再生待ち',level:0};
    if(this.bgmGain===0)return {label:'BGM 音量0',level:0};
    this.analyser.getFloatTimeDomainData(this.samples);
    let sum=0;for(const v of this.samples)sum+=v*v;
    const rms=Math.sqrt(sum/this.samples.length);
    if(rms>.0005)this.lastSignal=this.ctx.currentTime;
    return {label:this.ctx.currentTime-this.lastSignal<1?'BGM 出力中':'BGM 信号待ち',level:Math.min(1,Math.sqrt(rms)*2.2)};
  }

  setRadarAlarm(active){
    const ctx=this.ctx;
    if(active&&ctx?.state==='running'&&!this.muted){
      if(this.radarAlarm)return;
      const oscillator=ctx.createOscillator(),sweep=ctx.createOscillator();
      const depth=ctx.createGain(),level=ctx.createGain(),t=ctx.currentTime;
      oscillator.type='triangle';oscillator.frequency.value=650;
      sweep.frequency.value=1.1;depth.gain.value=170;
      level.gain.setValueAtTime(0,t);level.gain.linearRampToValueAtTime(.105,t+.045);
      sweep.connect(depth).connect(oscillator.frequency);oscillator.connect(level).connect(this.fx);
      oscillator.onended=()=>{oscillator.disconnect();level.disconnect();depth.disconnect();sweep.disconnect();};
      this.radarAlarm={oscillator,sweep,level};
      oscillator.start(t);sweep.start(t);
    }else if(this.radarAlarm){
      const {oscillator,sweep,level}=this.radarAlarm,t=ctx.currentTime;
      this.radarAlarm=null;
      level.gain.cancelScheduledValues(t);level.gain.setTargetAtTime(0,t,.008);
      oscillator.stop(t+.04);sweep.stop(t+.04);
    }
  }
  setExitBoost(frame){
    const ctx=this.ctx;
    if(!frame||frame.progress>=1||this.muted||ctx?.state!=='running'){
      if(this.exitBoost){
        const {sources,level}=this.exitBoost,time=ctx.currentTime;
        glide(level.gain,0,time,.009);
        for(const source of sources)source.stop(time+.04);
        this.exitBoost=null;
      }
      return;
    }
    const time=ctx.currentTime,u=frame.progress,mira=frame.kind==='mira';
    if(!this.exitBoost){
      const noise=ctx.createBufferSource(),motor=ctx.createOscillator(),filter=ctx.createBiquadFilter();
      const level=ctx.createGain(),motorMix=ctx.createGain();
      noise.buffer=this.noiseBuffer;noise.loop=true;filter.type='bandpass';filter.Q.value=.65;
      level.gain.value=0;motor.type='triangle';motorMix.gain.value=.18;
      noise.connect(filter).connect(level);motor.connect(motorMix).connect(level);
      level.connect(this.fx);
      noise.onended=()=>{noise.disconnect();filter.disconnect();};
      motor.onended=()=>{motor.disconnect();motorMix.disconnect();level.disconnect();};
      noise.start(time);motor.start(time);
      this.exitBoost={sources:[noise,motor],filter,motor,level};
    }
    const {filter,motor,level}=this.exitBoost;
    const rise=Math.min(1,u/.20),distance=Math.max(0,(u-.20)/.80);
    const thrust=.25+.75*rise;
    glide(level.gain,(mira?.43:.48)*thrust*(1-distance)**1.3,time,.025);
    glide(filter.frequency,(mira?330:620)+(mira?1700:2400)*rise*(1-.76*distance),time);
    glide(motor.frequency,(mira?104:155)+(mira?250:340)*rise*(1-.68*distance),time);
  }
  setMuted(value) {
    if(value&&!this.muted)this.silenceCue();
    this.muted = !!value;
    if(this.muted)this.setRadarAlarm(false);
    if (this.master) glide(this.master.gain, this.muted ? 0 : .72, this.ctx.currentTime);
    this.syncClock();
  }

  setPlaying(value) {
    value = !!value;
    if(!value)this.setRadarAlarm(false);
    if (this.playing === value) return;
    this.playing = value;
    if (!value) this.stopTrack();
    if (this.music) {
      glide(this.music.gain, value ? this.bgmGain : 0, this.ctx.currentTime, .012);
      if (!value) this.stopVoices();
    }
    this.syncClock();
  }

  setLevel(index, boss=false) {
    if (boss) { this.pendingClimax=true; return; }
    this.stopTrack();this.trackOffset=0;this.trackReady=null;this.useRecordedTrack=true;this.silenceCue();this.musicEntry=0;this.previewSolo=false;this.previewRide=false;this.previewStopStep=null;
    this.level=index;this.opening=false;this.sceneTone='';this.liftBeat=null; this.step=0; this.boss=false; this.pendingClimax=false;this.lastSignal=-Infinity;
    if(this.ctx){this.stopVoices();this.nextBeat=this.ctx.currentTime+.035;}
  }
  setView(value) {
    this.view = Object.hasOwn(VIEW_FILTER, value) ? value : 'orbit';
    if (this.timbre) glide(this.timbre.frequency, VIEW_FILTER[this.view], this.ctx.currentTime, .1);
  }

  stopVoices(bus=this.music) {
    const t = this.ctx.currentTime;
    for (const voice of this.voices) {
      if (voice.bus !== bus) continue;
      voice.gain.gain.cancelScheduledValues(t);
      voice.gain.gain.setTargetAtTime(.0001, t, .008);
      try { voice.source.stop(t + .04); } catch { /* Already stopped. */ }
    }
  }

  loadClip(key) {
    if(!this.clips.has(key)){
      const pending=this.clipBytes(key).then(bytes=>this.ctx.decodeAudioData(bytes)).catch(error=>{
        this.clips.delete(key);
        throw error;
      });
      this.clips.set(key,pending);
    }
    return this.clips.get(key);
  }

  async clipBytes(key){
    const encoded=this.recordedClips?.[key];
    if(encoded)return Uint8Array.from(atob(encoded),byte=>byte.charCodeAt(0)).buffer;
    const url=new URL(key+'.mp3',this.soundtrackBase);
    if(this.soundtrackVersion)url.searchParams.set('v',this.soundtrackVersion);
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),key.startsWith('jingle-')?8000:30000);
    try{
      const response=await fetch(url,{signal:controller.signal});
      if(!response.ok)throw new Error('Soundtrack HTTP '+response.status);
      return await response.arrayBuffer();
    }finally{clearTimeout(timeout);}
  }

  cueKey(name) {
    return 'jingle-'+String(CUES[name]).padStart(2,'0');
  }

  withdrawPhrase(at,bus){
    for(const [i,note] of [63,58,55].entries()){
      this.voice({at:at+i*.14,from:hz(note),dur:.22,amp:.19,type:'guitar',pan:(i-1)*.22,bus});
    }
    return at+.50;
  }

  playCues(names, after = 0, deadline = Infinity, launchFallback = false) {
    if(!this.soundtrackBase||!this.ctx||this.ctx.state!=='running'||this.muted||!names.length)
      return Promise.resolve(after);
    const request=this.cueRequest;
    const notBefore=Math.max(after,this.ctx.currentTime+CUE_GAP);
    const ready=Promise.all(names.map(name=>this.loadClip(this.cueKey(name)).catch(()=>null)));
    let loaded=Promise.all([this.cueQueue,ready]);
    if(Number.isFinite(deadline)){
      let timeout;
      const expired=new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),Math.max(0,deadline-performance.now()));});
      loaded=Promise.race([loaded,expired]).finally(()=>clearTimeout(timeout));
    }
    this.cueQueue=loaded.then(result=>{
      if(request!==this.cueRequest||this.muted||this.ctx.state!=='running')return 0;
      const available=result&&performance.now()<=deadline;
      if(!available&&!launchFallback)return 0;
      const [end,buffers]=available?result:[0,[]];
      let finish=end;
      for(const [index,name] of names.entries()){
        const start=Math.max(this.ctx.currentTime+.015,finish+CUE_GAP,notBefore);
        const buffer=buffers[index];
        if(!buffer){
          if(name==='launch'&&launchFallback)finish=this.synthJingle('launch',start);
          if(name==='withdraw'&&available)finish=this.withdrawPhrase(start,this.cues);
          continue;
        }
        this.playClip(buffer,this.cues,start,CUE_GAIN[name]);
        finish=start+buffer.duration;
      }
      this.cueEnd=Math.max(this.cueEnd||0,finish);
      return finish;
    });
    return this.cueQueue.then(end=>end?end+CUE_GAP:0);
  }

  playBossCue() {
    if(!this.ctx||this.ctx.state!=='running'||this.muted)return;
    this.stopTrack();
    this.trackReady=this.playCues(['boss']);
    this.syncClock();
  }

  playClip(buffer,bus,start,level,loopEnd=0,offset=0) {
    const source=this.ctx.createBufferSource();
    const gain=this.ctx.createGain();
    source.buffer=buffer;
    source.loop=loopEnd>0;
    if(loopEnd)source.loopEnd=loopEnd;
    gain.gain.value=level;
    source.connect(gain).connect(bus);
    const voice={source,bus,gain};
    if(!loopEnd)this.voices.add(voice);
    source.onended=()=>{
      this.voices.delete(voice);
      source.disconnect();
      gain.disconnect();
    };
    source.start(start,offset);
    return voice;
  }

  stopTrack() {
    this.trackRequest++;this.trackPending=0;
    clearTimeout(this.trackRetry);this.trackRetry=null;this.retryStep=0;
    if(!this.track)return;
    const {source,gain,start,offset,length}=this.track;
    const time=this.ctx.currentTime;
    this.trackOffset=(offset+Math.max(0,time-start))%length;
    gain.gain.setTargetAtTime(0,time,.008);
    source.stop(time+.035);
    this.track=null;
  }

  retryTrackNow() {
    if(this.trackRetry===null)return;
    clearTimeout(this.trackRetry);this.trackRetry=null;
    this.syncClock();
  }

  async startTrack() {
    if(this.track||this.trackPending||this.trackRetry!==null)return;
    const index=this.opening?0:this.level+1;
    const request=++this.trackRequest;
    this.trackPending=request;
    const current=()=>request===this.trackRequest&&this.playing&&!this.muted&&this.ctx?.state==='running';
    try{
      const [buffer,after]=await Promise.all([
        this.loadClip(String(index).padStart(2,'0')),
        this.trackReady||this.musicEntry
      ]);
      if(!current())return;
      const length=Math.min(TRACK_FRAMES[index]/44100,buffer.duration);
      const start=Math.max(this.ctx.currentTime+.025,after||0);
      const offset=this.trackOffset%length;
      this.track={...this.playClip(buffer,this.music,start,TRACK_GAIN,length,offset),start,offset,length};
      this.retryStep=0;
    }catch{
      if(!current())return;
      // Keep the selected master. A late response must never switch the score.
      const delay=TRACK_RETRY_MS[Math.min(this.retryStep++,TRACK_RETRY_MS.length-1)];
      this.trackRetry=setTimeout(()=>this.retryTrackNow(),delay);
    }finally{
      if(this.trackPending===request){
        this.trackPending=0;
        if(this.opening)this.onStateChange?.();
      }
    }
  }

  syncClock() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.playing || this.muted) {
      if (this.timer !== null) clearInterval(this.timer);
      this.timer = null;
      this.stopTrack();
      return;
    }
    const intro=this.routeIntro;
    if(intro){
      this.routeIntro=null;
      if(performance.now()<=intro.deadline){
        if(this.soundtrackBase)this.trackReady=this.playCues(intro.cues,0,performance.now()+INTRO_WINDOW_MS,true);
        else if(intro.cues.includes('launch'))this.musicEntry=this.jingle('launch')||0;
      }
    }
    // Only the explicit instrument audition may use the synthesizer.
    if(this.useRecordedTrack!==false){
      if(this.soundtrackBase)this.startTrack();
      return;
    }
    if (this.timer !== null) return;
    this.nextBeat = Math.max(this.ctx.currentTime + .035,this.musicEntry||0);
    this.schedule();
    this.timer = setInterval(() => this.schedule(), 32);
  }

  schedule() {
    const now = this.ctx.currentTime;
    // Drop elapsed beats after background timer throttling instead of stacking old notes.
    if (this.nextBeat < now) this.nextBeat = now + .02;
    const score = this.opening?OPENING_MUSIC:MUSIC[this.level];
    const unit = 15 / score.bpm;
    while (this.nextBeat < now + .13 && (this.previewStopStep==null||this.step<this.previewStopStep)) {
      if(this.pendingClimax && this.step%16===0){this.boss=true;this.step=0;this.pendingClimax=false;}
      this.beat(score, this.step++, this.nextBeat, unit);
      this.nextBeat += unit;
    }
  }

  voice({ at, dur, amp, bus, type = 'sine', from, to, pan = 0, noise, cutoff, attack = .005, hold = 0, release = .09 }) {
    const ctx = this.ctx;
    if (!ctx || this.voices.size >= 80 || dur <= 0) return;
    if(this.previewRide&&bus===this.music&&!type.startsWith('ride'))return;
    const instrument=this.bank?.[type];
    const isKey=type==='piano'||type==='pianoFirm';
    const end = at + dur + (isKey ? .115 : 0);
    const source = noise||instrument ? ctx.createBufferSource() : ctx.createOscillator();
    if(instrument){
      if(Array.isArray(instrument)){
        const midi=69+12*Math.log2(from/440);
        const nearest=instrument.reduce((a,b)=>Math.abs(b.root-midi)<Math.abs(a.root-midi)?b:a);
        source.buffer=nearest.buffer;source.playbackRate.value=from/hz(nearest.root);
      }else{source.buffer=instrument;}
    }else if (noise) {
      source.buffer = this.noiseBuffer;
      source.loop = true;
    } else {
      source.type = type;
      source.frequency.setValueAtTime(from, at);
      if (to) source.frequency.exponentialRampToValueAtTime(to, end);
    }
    const nodes = [source];
    if (noise || cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = noise || 'lowpass';
      const top=Math.min(cutoff || 2400, ctx.sampleRate / 2 - 1);
      filter.frequency.value=top;
      filter.Q.value = .65;
      nodes.push(filter);
    }
    const gain = ctx.createGain();
    if(instrument){
      // The generated waveform already contains the hammer, pick or stick attack.
      gain.gain.setValueAtTime(amp,at);
      gain.gain.setValueAtTime(amp,isKey?at+dur:end-Math.min(dur*.38,release));
    }else{
      gain.gain.setValueAtTime(.0001, at);
      gain.gain.exponentialRampToValueAtTime(amp, at + Math.min(dur * .35, attack));
      if(hold>0){gain.gain.exponentialRampToValueAtTime(Math.max(.00012,amp*hold),Math.max(at+attack+.001,end-Math.min(dur*.43,release)));}
    }
    gain.gain.exponentialRampToValueAtTime(.0001, end);
    nodes.push(gain);
    if (pan && ctx.createStereoPanner) {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      nodes.push(stereo);
    }
    for (let i = 1; i < nodes.length; ++i) nodes[i - 1].connect(nodes[i]);
    nodes[nodes.length - 1].connect(bus);
    const entry = { source, bus, gain };
    this.voices.add(entry);
    source.onended = () => {
      this.voices.delete(entry);
      for (const node of nodes) node.disconnect();
    };
    source.start(at);
    source.stop(end + .015);
  }

  beat(score,step,at,u){
    const n=step%16,bar=Math.floor(step/16);
    const sequence=this.boss?score.climax:score.route;
    const index=this.boss?bar%sequence.length:bar<sequence.length?bar:score.repeatFrom+(bar-score.repeatFrom)%(sequence.length-score.repeatFrom);
    const b=sequence[index],part=b.part,chord=b.chord;
    const quiet=this.sceneTone==='read'||this.sceneTone==='station';
    const intro=part==='intro'||this.opening&&bar<4,spacious=part==='bridge'||part==='turn';
    const intense=this.boss||part==='peak'||part==='lift',fill=bar%4===3;
    const note=(pitch,start,dur,amp,type,pan,cutoff)=>this.voice({at:start,from:hz(pitch),dur,amp,type,pan,cutoff,bus:this.music});
    const lead=b.lead[n];
    if(lead){
      // These are key-down and key-up, exactly as written in the score. The damper tail lives in voice().
      const strong=!quiet&&(this.boss||part==='peak'||lead.len>=4&&!intro&&!spacious);
      const level=(quiet?.24:.40)*(n%4===0?1:n%2===0?.94:.89);
      note(lead.note,at,lead.len*u,level,strong?'pianoFirm':'piano',.055,0);
    }
    if(this.previewSolo)return;
    const drum=(name,amp,dur,pan=0,late=0)=>this.voice({at:at+late,dur,amp,type:name,pan,bus:this.music,attack:.001,hold:.86});
    if(quiet){
      if(n===0)note(b.bass,at,8*u,.19,'bass',0,1500);
      if(this.sceneTone==='station'&&(n===3||n===11))drum('rim',.16,.12,-.25);
      return;
    }
    const heavy=[1,4,7].includes(this.level)&&!this.opening;
    const bassPattern=spacious?[0,10]:heavy?[0,6,11]:bar%2?[0,5,8,14]:[0,6,9,13];
    if(bassPattern.includes(n)){
      const next=sequence[index+1]??sequence[this.boss?0:score.repeatFrom];
      const target=fill&&n===14?next.bass-1:b.bass+(n===6?7:n===13?12:0);
      const duration=spacious?6.8:n===0?4.5:n===14?1.6:2.7;
      note(target,at+(n%2?.004:0),duration*u,n===0?.46:.37,'bass',-.04,3900);
    }
    const comp=spacious?[2,11]:intro?[7]:heavy?[3,10]:bar%2?[2,7,13]:[2,9,14];
    if(comp.includes(n)){
      const tones=[chord[1],chord[3]??chord[2],chord.length>4?chord[4]:chord[0]+12];
      // Compact voicings around middle C leave the upper register to the right hand of the piano.
      const voicing=[...new Set(tones.map(p=>p<55?p+12:p))].sort((a,b)=>a-b);
      for(const [i,p] of voicing.entries()){
        note(p,at+.009*i+(n%2?.006:0),(spacious?4.7:n===7?1.35:2.6)*u,.165-i*.014,'guitar',-.35+i*.065,6500);
      }
    }
    if((spacious?[0]:heavy?[0,6,11]:fill?[0,7,10]:[0,6,11]).includes(n))drum('kitKick',.72,.38);
    const backbeat=spacious?[12]:heavy?[8]:[4,12];
    if(backbeat.includes(n))drum(intro||spacious?'rim':'kitSnare',spacious?.36:.55,.32,.08,.010);
    if(!spacious&&!intro&&(n===15&&fill||n===7&&bar%2===1))drum('snareGhost',.16,.14,-.045,.014);
    if(intense&&n===0&&bar%4===0)drum('crash',.30,1.45,.32);
    if(!intro&&n%2===0||intro&&(n===2||n===10)){
      const accent=n%4===0,ride=intense||!heavy&&!intro&&bar%4>=2;
      if(ride){
        const alternate=(Math.floor(n/4)+bar)%3===1;
        const stroke=accent?(alternate?'rideEdgeAlt':'rideEdge'):(alternate?'rideAlt':'ride');
        drum(stroke,accent?.19:.124,1.12,.38,accent?0:.007);
      }else{
        drum(accent?'kitHat':'hatTip',accent?.24:.15,n===10?.20:.10,-.26,n%4===2?.007:0);
      }
    }
    if(this.liftBeat!=null&&step>=this.liftBeat&&n%4===0){this.liftBeat=null;drum('crash',.35,1.24,.35);}
  }

  silenceCue(){
    this.routeIntro=null;this.trackReady=null;this.musicEntry=0;
    this.cueRequest++;
    this.cueQueue=Promise.resolve(0);
    if(this.ctx&&this.cues){
      if([...this.voices].some(voice=>voice.bus===this.cues))
        this.cueFadeUntil=this.ctx.currentTime+CUE_GAP;
      this.stopVoices(this.cues);
    }
    this.cueEnd=0;
  }
  startOpening(){
    this.setPlaying(false);this.setLevel(0);this.opening=true;this.setView('orbit');
    // A title tap can request music before the browser has enabled audio.
    this.musicEntry=Math.max((this.ctx?.currentTime??0)+.025,this.cueFadeUntil||0);
    this.setPlaying(true);
  }
  jingle(kind,delay=0){
    if(!this.ctx||this.ctx.state!=='running'||this.muted)return;
    this.silenceCue();
    this.cueEnd=this.synthJingle(kind,this.ctx.currentTime+.012+delay);
    return this.cueEnd;
  }
  synthJingle(kind,at){
    const score=MUSIC[this.level],theme=score.route.filter(bar=>bar.part==='drive');
    const root=theme[0].chord[0],third=theme[0].chord[1]-root,u=15/score.bpm;
    // The launch quotes the hook. Clearance plays its answer with a held final note.
    const bar=kind==='launch'?theme[0]:theme.at(-1);
    const phrase=kind==='lose'?[[0,12,4],[4,7,4],[8,third,6],[16,0,9]]:
      bar.lead.flatMap((event,step)=>[[step,event.note-root,event.len]]);
    const last=phrase.at(-1);
    if(kind==='clear')last[2]+=6;
    const sound=(offset,note,len,amp,type,pan,filter)=>this.voice({at:at+offset*u,from:hz(root+note),dur:len*u,
      amp,type,pan,cutoff:filter,hold:.56,attack:.012,bus:this.cues});
    for(const [step,note,len] of phrase)sound(step,note,len,.40,kind==='lose'?'piano':'pianoFirm',.055,0);
    if(kind==='launch'){
      sound(0,-12,8,.39,'bass',0,4200);
      sound(7,7,4,.16,'guitar',-.38,5350);
      sound(7.14,14,4,.10,'guitar',-.25,5650);
      this.voice({at,dur:.28,amp:.72,type:'kitKick',hold:.7,bus:this.cues});
      this.voice({at:at+12*u,dur:.22,amp:.29,type:'kitSnare',bus:this.cues});
    }
    for(const [i,interval] of (kind==='clear'?[-12,third,7,14]:[-12,7]).entries())
      sound(last[0]+i*.12,interval,last[2],.13,kind==='lose'?'bass':'guitar',(i-1)*.22,kind==='lose'?2100:5250);
    return at+(last[0]+last[2]+1)*u;
  }
  startRoute(cues=['launch']){
    this.routeIntro=cues.length&&!this.muted?{cues,deadline:performance.now()+INTRO_WINDOW_MS}:null;
    this.setPlaying(true);
  }

  effect(name) {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = this.ctx.currentTime;
    const limit = { shot: .087, hit: .052, down: .07, damage: .13 }[name] || .025;
    if (now - (this.lastFx.get(name) ?? -Infinity) < limit) return;
    this.lastFx.set(name, now);
    const tone = (from, to, dur, amp, type = 'sine', delay = 0, pan = 0, cutoff = 0) =>
      this.voice({ at: now + delay, from, to, dur, amp, type, pan, cutoff, bus: this.fx });
    const hiss = (dur, amp, cutoff, type = 'bandpass', delay = 0) =>
      this.voice({ at: now + delay, dur, amp, cutoff, noise: type, bus: this.fx });
    const phrase = (notes, gap, dur, amp, type = 'guitar') =>
      notes.forEach((midi, i) => tone(hz(midi), 0, dur, amp, type, i * gap, (i % 3 - 1) * .22));
    switch (name) {
      case 'select':tone(490,635,.045,.085,'sine');break;
      case 'handover':tone(316,474,.16,.18,'triangle');break;
      case 'recall':phrase([74,69,62],.095,.17,.18,'piano');break;
      case 'lapComplete':phrase([62,69,76,77,81],.13,.28,.22,'pianoFirm');break;
      case 'radio':
        hiss(.13,.53,1580);hiss(.05,.34,3900,'highpass',.1);
        tone(980,650,.14,.28,'square',.017,0,1750);break;
      case 'radioText':
        hiss(.034,.36,3650);tone(1450,1020,.072,.32,'triangle',0,0,2700);break;
      case 'chatterText':
        tone(760,760,.09,.25,'triangle');
        tone(1120,1070,.13,.22,'triangle',.085);
        hiss(.04,.14,2600);break;
      case 'radioEnd':
        tone(1540,1460,.087,.25,'square',0,0,2400);
        hiss(.056,.39,2250,'bandpass',.075);
        hiss(.023,.16,4150,'highpass',.093);break;
      case 'jam': tone(600,105,.40,.21,'triangle');break;
      case 'pierce': hiss(.10,.18,2800);tone(955,300,.18,.19,'triangle');break;
      case 'dock':tone(133,386,.28,.23,'triangle');tone(390,783,.26,.17,'sawtooth',.13,.24,1400);break;
      case 'railQuiet':this.sceneTone='station';break;
      case 'railClack':tone(120,61,.18,.26);hiss(.11,.13,1100);break;
      case 'railBreak':this.sceneTone='';this.liftBeat=Math.ceil(this.step/4)*4;tone(124,39,.35,.46);hiss(.23,.37,1720);break;
      case 'deckReady':phrase([62,69,74],.055,.11,.14);break;
      case 'withdraw':if(!this.soundtrackBase)this.withdrawPhrase(now,this.fx);break;
      case 'transform': tone(191,762,.32,.26,'sawtooth',0,-.22,1650);tone(571,1142,.20,.19,'triangle',.16,.35);break;
      case 'revert': tone(688,344,.20,.17,'triangle');break;
      case 'radar': tone(440,452,.11,.18,'square',0,0,1200);tone(560,575,.15,.18,'square',.17,0,1250);break;
      case 'sweep': tone(642,218,.12,.14,'sawtooth',0,0,1320);break;
      case 'wingPulse':tone(540,252,.075,.092,'triangle');break;
      case 'echoWarning':tone(920,740,.12,.21,'triangle',0,0,1900);break;
      case 'starCannon':tone(344,103,.12,.15,'triangle');hiss(.045,.08,1850);break;
      case 'bombDrop': tone(318,103,.15,.14,'triangle',0,0,1100);break;
      case 'shot': hiss(.026,.095,2600);tone(240,98,.064,.10,'sine');break;
      case 'chargeReady': phrase([67,74,86],.04,.16,.15,'sine'); break;
      case 'pawLink': phrase([79,86,91],.072,.19,.15,'sine'); break;
      case 'chargeFire': hiss(.14,.30,1990);tone(221,49,.23,.39,'triangle');hiss(.08,.14,3100,'highpass',.06);break;
      case 'chargeFull': hiss(.10,.48,2170);tone(171,43,.42,.48,'sine');hiss(.32,.25,1100,'bandpass',.035);tone(360,90,.17,.14,'triangle',.08,.22);break;
      case 'hit': hiss(.053, .195, 3300); tone(224, 105, .049, .14); break;
      case 'down': hiss(.23, .38, 1030, 'lowpass'); tone(155, 36, .27, .34); break;
      case 'equip': hiss(.055,.25,3100);tone(410,145,.065,.17,'triangle');break;
      case 'pickup': tone(hz(74),0,.17,.22,'guitar',0,-.16);tone(hz(81),0,.21,.13,'guitar',.047,.20);break;
      case 'shift':
        if (this.view === 'flank') phrase([76, 83, 79], .045, .19, .24, 'sine');
        else tone(this.view === 'dive' ? 1280 : 225, this.view === 'dive' ? 205 : 1310, .34, .25, 'sine');
        hiss(.26, .18, 1720); break;
      case 'deflect': tone(430,290,.055,.07,'triangle');break;
      case 'aim': tone(330,390,.13,.10); break;
      case 'lock': tone(540,760,.13,.15,'triangle'); break;
      case 'beam': hiss(.34,.36,1750);tone(192,56,.38,.28,'sawtooth',0,0,950); break;
      case 'phaseAlert':hiss(.11,.27,2400);tone(610,280,.15,.16,'triangle',0,0,1600);break;
      case 'opening': tone(627,950,.14,.12); break;
      case 'graze': tone(1200,880,.045,.063); break;
      case 'break': hiss(.46,.45,970,'lowpass');tone(160,39,.49,.4);phrase([62,69,74],.060,.26,.16);break;
      case 'burstReady': phrase([69,76,81],.06,.21,.16);break;
      case 'gate': phrase([63, 70, 77, 82], .082, .29, .19, 'sine'); break;
      case 'burst': hiss(.48, .57, 1800, 'lowpass'); tone(320, 32, .51, .42); tone(1550, 180, .31, .16, 'triangle'); break;
      case 'multiKill':hiss(.095,.30,3350);tone(960,510,.10,.24,'triangle',.012);break;
      case 'commandBreak': tone(370,72,.28,.35,'sawtooth',0,-.28,1400);hiss(.16,.32,2100);break;
      case 'guard': tone(380,760,.22,.24,'triangle');tone(1140,1520,.19,.13,'sine',.10,.3);break;
      case 'arkDamage': tone(520,275,.20,.24,'square',0,.20,1050);break;
      case 'damage':
        if(this.playing){
          glide(this.music.gain,this.bgmGain*.39,now,.013);
          this.music.gain.setTargetAtTime(this.bgmGain,now+.15,.082);
        }
        hiss(.10,.62,3100);tone(192,39,.37,.56,'sine');tone(440,79,.22,.27,'sawtooth',.02,-.26,1660);
        tone(350,274,.095,.18,'square',.19,.32,920);break;
      case 'clear':
        if(this.level!==2){
          for(let i=0;i<3;i++){hiss(.28+i*.12,.49,1720-i*375,'lowpass',i*.21);tone(140-i*22,35,.39,.43,'sine',i*.21,(i-1)*.46);}
        }
        if(!this.soundtrackBase)this.jingle('clear',this.level===2?.06:.74);break;
      case 'lose':
        hiss(.48,.53,1460,'lowpass');tone(153,32,.65,.48);if(!this.soundtrackBase)this.jingle('lose',.37);break;
    }
  }
}

