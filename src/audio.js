import {MUSIC,OPENING_MUSIC} from './music.js?v=3.1.0';
const VIEW_FILTER = { orbit: 6900, dive: 3400, flank: 8600, cockpit: 5600 };
const hz = midi => 440 * 2 ** ((midi - 69) / 12);
// Harmonic amplitudes for bowed strings, stopped brass and an electric-piano tine.
const partials={strings:[1,.54,.42,.24,.29,.11,.15,.07,.09,.05],horn:[1,.86,.55,.36,.19,.10,.065,.025],keys:[1,.19,.36,.05,.13,.02,.035]};
function glide(param, target, now, rate = .025) {
  param.cancelScheduledValues(now);
  param.setTargetAtTime(target, now, rate);
}

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.playing = false;
    this.level = 0;
    this.boss = false;
    this.view = 'orbit';
    this.step = 0;
    this.timer = null;
    this.voices = new Set();
    this.lastFx = new Map();
    this.bgmVolume=.76; this.fxVolume=.60; this.failed=false;this.lastSignal=-Infinity;
  }

  async unlock() {
    try {
      if (!this.ctx) {
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio){this.failed=true;return false;}
        const ctx = new Audio({ latencyHint: 'interactive' });
        this.ctx = ctx;
        this.waves=Object.fromEntries(Object.entries(partials).map(([name,harmonics])=>{
          const imag=Float32Array.from([0,...harmonics]);return [name,ctx.createPeriodicWave(new Float32Array(imag.length),imag)];
        }));
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : .72;
        this.music = ctx.createGain();
        this.music.gain.value = this.playing ? this.bgmVolume : 0;
        this.timbre = ctx.createBiquadFilter();
        this.timbre.type = 'lowpass';
        this.timbre.Q.value = .4;
        this.timbre.frequency.value = VIEW_FILTER[this.view];
        this.cues=ctx.createGain();this.cues.gain.value=this.bgmVolume;
        this.fx = ctx.createGain();
        this.fx.gain.value = this.fxVolume;
        const limit = ctx.createDynamicsCompressor();
        limit.threshold.value = -13;
        limit.ratio.value = 4;
        this.analyser=ctx.createAnalyser();this.analyser.fftSize=512;
        this.samples=new Float32Array(this.analyser.fftSize);
        this.music.connect(this.timbre).connect(this.analyser).connect(this.master);
        this.fx.connect(this.master);
        this.cues.connect(this.timbre);
        this.master.connect(limit).connect(ctx.destination);
        const samples = Math.ceil(ctx.sampleRate * .55);
        this.noiseBuffer = ctx.createBuffer(1, samples, ctx.sampleRate);
        const buf = this.noiseBuffer.getChannelData(0);
        let seed = 341209;
        for (let i = 0; i < samples; ++i) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          buf[i] = seed / 2147483648 - 1;
        }
        ctx.onstatechange = () => this.syncClock();
      }
      if (this.ctx.state !== 'running') await this.ctx.resume();
      this.syncClock();
      this.failed=false;return this.ctx.state === 'running';
    } catch {
      this.failed=true;
      if(this.ctx&&!this.noiseBuffer){
        const partial=this.ctx;this.ctx=null;this.master=null;this.music=null;this.fx=null;this.timbre=null;this.analyser=null;
        if(partial.state!=='closed')try{await partial.close();}catch{}
      }
      return false;
    }
  }

  setMix(bgm,fx){
    this.bgmVolume=Math.max(0,Math.min(1,bgm));this.fxVolume=Math.max(0,Math.min(1,fx));
    if(this.music)glide(this.music.gain,this.playing?this.bgmVolume:0,this.ctx.currentTime);
    if(this.cues)glide(this.cues.gain,this.bgmVolume,this.ctx.currentTime);
    if(this.fx)glide(this.fx.gain,this.fxVolume,this.ctx.currentTime);
  }
  musicSignal(){
    if(this.muted)return {label:'全体を消音中',level:0};
    if(this.failed)return {label:'音声を起動できません',level:0};
    if(!this.playing&&!(this.ctx&&this.ctx.currentTime<this.cueEnd))return {label:'BGM 停止中',level:0};
    if(!this.analyser||this.ctx.state!=='running')return {label:'BGM 再生待ち',level:0};
    if(this.bgmVolume===0)return {label:'BGM 音量0',level:0};
    this.analyser.getFloatTimeDomainData(this.samples);
    let sum=0;for(const v of this.samples)sum+=v*v;
    const rms=Math.sqrt(sum/this.samples.length);
    if(rms>.0005)this.lastSignal=this.ctx.currentTime;
    return {label:this.ctx.currentTime-this.lastSignal<1?'BGM 出力中':'BGM 信号待ち',level:Math.min(1,Math.sqrt(rms)*2.2)};
  }

  setMuted(value) {
    this.muted = !!value;
    if (this.master) glide(this.master.gain, this.muted ? 0 : .72, this.ctx.currentTime);
    this.syncClock();
  }

  setPlaying(value) {
    value = !!value;
    if (this.playing === value) return;
    this.playing = value;
    if (this.music) {
      glide(this.music.gain, value ? this.bgmVolume : 0, this.ctx.currentTime, .012);
      if (!value) this.stopVoices();
    }
    this.syncClock();
  }

  setLevel(index, boss=false) {
    if (boss) { this.pendingClimax=true; return; }
    this.silenceCue();this.musicEntry=0;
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

  syncClock() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.playing || this.muted) {
      if (this.timer !== null) clearInterval(this.timer);
      this.timer = null;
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
    while (this.nextBeat < now + .13) {
      if(this.pendingClimax && this.step%16===0){this.boss=true;this.step=0;this.pendingClimax=false;}
      this.beat(score, this.step++, this.nextBeat, unit);
      this.nextBeat += unit;
    }
  }

  voice({ at, dur, amp, bus, type = 'sine', from, to, pan = 0, noise, cutoff, attack = .005, hold = 0, release = .09 }) {
    const ctx = this.ctx;
    if (!ctx || this.voices.size >= 80 || dur <= 0) return;
    const end = at + dur;
    const source = noise ? ctx.createBufferSource() : ctx.createOscillator();
    if (noise) {
      source.buffer = this.noiseBuffer;
      source.loop = true;
    } else {
      if(this.waves?.[type])source.setPeriodicWave(this.waves[type]);else source.type=type;
      source.frequency.setValueAtTime(from, at);
      if (to) source.frequency.exponentialRampToValueAtTime(to, end);
    }
    const nodes = [source];
    if (noise || cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = noise || 'lowpass';
      const top=Math.min(cutoff || 2400, ctx.sampleRate / 2 - 1);
      filter.frequency.value=top;
      if(type==='horn'){
        filter.frequency.setValueAtTime(top*.28,at);
        filter.frequency.exponentialRampToValueAtTime(top,at+dur*.29);
        filter.frequency.exponentialRampToValueAtTime(top*.65,end);
      }
      if(!noise&&bus===this.music&&type==='sawtooth'){
        filter.frequency.setValueAtTime(top,at);
        filter.frequency.exponentialRampToValueAtTime(top*.46,end);
      }
      filter.Q.value = .65;
      nodes.push(filter);
    }
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(amp, at + Math.min(dur * .35, attack));
    if(hold>0){gain.gain.exponentialRampToValueAtTime(Math.max(.00012,amp*hold),Math.max(at+attack+.001,end-Math.min(dur*.43,release)));}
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
    const b=sequence[index],part=b.part;
    const spacious=part==='bridge'||part==='turn', hot=part==='peak'||part==='lift';
    const forge=!this.opening&&[1,4,7].includes(this.level),convoy=this.opening||[2,3,6].includes(this.level);
    const play=(note,steps,amp,type,pan=0,cutoff=0,delay=0,hold=.48,attack=.008)=>
      this.voice({at:at+delay,from:hz(note),dur:steps*u,amp,type,pan,cutoff,hold,attack,bus:this.music});
    const drum=opts=>this.voice({at,bus:this.music,...opts});
    if(this.sceneTone==='station'||this.sceneTone==='read'){
      if(n===0)play(b.bass,10,.12,'triangle',0,500,0,.4,.09);
      if(this.sceneTone==='station'&&[0,3,8,11].includes(n))drum({noise:'bandpass',cutoff:n%2?1090:810,dur:.035,amp:.14,pan:n%2?.28:-.28});
      if(this.sceneTone==='read'&&n===8)play(b.chord[2]+12,5,.095,'keys',.2,2600,0,.21,.009);
      return;
    }
    // Leave space for the lead: long contrary voices in transit, short brass answers in battle.
    if(!this.boss&&(n===0||n===8)&&(convoy||hot||spacious)){
      const pitch=b.chord[(bar+(n===8?1:2))%b.chord.length]+12;
      play(pitch,7.8,.095,'strings',-.54,3200,0,.74,.12);
      play(pitch+.065,7.5,.057,'strings',.52,2850,.016,.65,.16);
    }
    if(!this.boss&&!forge&&[3,10,14].includes(n)&&(spacious||bar%4===2))
      play(b.chord[n===3?1:n===10?2:0]+12,3.3,.12,'keys',.30,4300,0,.19);
    if(this.boss){
      if((bar%2===0?[0,6,11]:[3,8,14]).includes(n)){
        const top=b.chord[n===0||n===8?2:1]+12,long=n===0||n===8;
        play(top,long?4.8:2.6,.18,'horn',-.32,3600,0,.72,.04);
        play(b.chord[0]+12,long?4.4:2.4,.105,'horn',.34,2700,.014,.64,.055);
      }
      if(n===0&&bar%4===0||bar%4===3&&(n===12||n===14)){
        const fundamental=hz(b.bass-12);
        drum({from:fundamental*1.38,to:fundamental,dur:4*u,amp:.32,type:'sine'});
        drum({from:fundamental*1.58,to:fundamental*1.50,dur:3*u,amp:.13,type:'triangle',pan:.19});
        if(n===0)drum({noise:'highpass',cutoff:4800,dur:5*u,amp:.18,pan:-.36,attack:.012});
      }
    }
    if(this.liftBeat!==null&&step>=this.liftBeat&&n%4===0){
      this.liftBeat=null;play(b.chord[0]+24,3.4,.21,'sawtooth',-.12,2050);play(b.chord[2]+24,4,.13,'triangle',.24,2400);
    }
    const m=b.lead[n];
    if(m){
      const len=m.len*(forge&&!spacious?.72:.91);
      // A dark pulse and a detuned reed share the cockpit, with a single timed echo in the convoy.
      play(m.note,len,this.opening?.19:forge?.148:.126,this.opening?'keys':forge?'sawtooth':convoy?'triangle':'square',-.16,forge?1220:convoy?3100:1580,0,.6,forge?.006:.018);
      play(m.note+(forge?-12:.07),len*.96,convoy?.074:.057,'sawtooth',.22,forge?820:hot?2600:1850,.008,.57,.022);
      if(convoy&&m.len>=3)play(m.note,Math.min(3.8,len),.042,'triangle',.53,1450,3*u,.29);
      if(hot&&m.len>=4){
        const harmony=b.chord.flatMap(p=>[p,p+12,p+24]).filter(p=>p<=m.note-3).sort((a,b)=>b-a)[0];
        if(harmony)play(harmony,len*.89,.064,'sawtooth',.36,1620,.015,.48);
      }
    }
    const rhythm=forge?[0,3,6,8,11,14]:convoy?[0,5,7,10,14]:[0,3,6,10,12,15];
    if((spacious?[0,7,11]:rhythm).includes(n)){
      const offset=n===14||n===15?(b.i%2?12:-1):n===6?(forge?6:7):n===7?7:0;
      const len=spacious?3.8:n===0?2.6:1.5;
      play(b.bass+offset,len,.29,'triangle',0,1300,0,.65);
      play(b.bass+offset+12,len*.82,.095,'sawtooth',-.05,forge?790:1090,0,.35);
    }
    const chops=spacious?[0,10]:forge?[3,9,14]:convoy?[2,10,15]:[2,7,13];
    if(chops.includes(n)){
      const voiced=[b.chord[1],b.chord[3]??b.chord[2],b.chord.at(-1)+(b.chord.length<4?12:0)];
      [...new Set(voiced)].forEach((p,i)=>play(p+12,spacious?6:forge?1.4:2.1,.055,i===1?'square':'sawtooth',
        (i-1)*.44,spacious?1530:forge?930:1980,i*.006,spacious?.40:.22));
    }
    if((hot||spacious)&&[5,9,14].includes(n)&&b.i%2===1){
      const offset=[5,9,14].indexOf(n);
      play(b.chord[(b.i+offset)%b.chord.length]+12,1.35,.061,'triangle',.47,2650,0,.2);
    }
    // Broken backbeat for escort, half-time machinery for the forge, driving straight rock for interception.
    const kicks=convoy?(b.i%2?[0,6,10,15]:[0,3,9,11]):forge?[0,6,11]:hot?[0,3,8,11,14]:[0,6,8,14];
    const snares=convoy?[4,12]:forge?[8]:[4,12];
    const sparse=part==='bridge'||part==='turn'&&b.i<2;
    if((sparse?[0]:kicks).includes(n)){
      drum({from:forge?146:128,to:44,dur:forge?.225:.15,amp:.58});
      drum({noise:'highpass',cutoff:2050,dur:.021,amp:.23});
    }
    if((sparse?[12]:snares).includes(n)){
      drum({noise:'bandpass',cutoff:forge?1310:2590,dur:forge?.24:.14,amp:.40,pan:.09});
      drum({from:forge?213:187,to:102,dur:.115,amp:.24,type:'triangle'});
    }
    const ghost=convoy?(b.i%2?[3,7,13]:[7,10,15]):forge?[3,6,14]:[10,15];
    if(!sparse&&ghost.includes(n))drum(forge?{from:n===14?344:513,to:185,type:'square',cutoff:1720,dur:.057,amp:.085,pan:-.30}
      :{noise:'bandpass',cutoff:1730,dur:.061,amp:convoy?.13:.078,pan:-.20});
    if(n%(sparse?4:2)===0||hot&&n===15)drum({noise:'highpass',cutoff:6060,dur:n===14?.126:.043,
      amp:n%4?.095:.062,pan:n%4?.34:.17});
    if(b.i%4===3&&[11,13,15].includes(n))drum({from:[201,155,108][[11,13,15].indexOf(n)],to:65,dur:.14,amp:.24,pan:(n-13)*.21});
  }

  silenceCue(){
    if(this.ctx&&this.cues)this.stopVoices(this.cues);
    this.cueEnd=0;
  }
  startOpening(withIdent){
    this.setPlaying(false);this.setLevel(0);this.opening=true;this.setView('orbit');
    const at=this.ctx.currentTime+.025;
    if(withIdent){
      for(const [offset,note,length,pan] of [[0,50,.50,-.22],[.19,57,.55,.20],[.44,64,.54,-.12],[.65,65,.74,.12]]){
        this.voice({at:at+offset,from:hz(note),dur:length,amp:.23,type:'keys',pan,hold:.26,bus:this.cues});
      }
      this.cueEnd=at+1.39;
    }
    this.musicEntry=withIdent?this.cueEnd:at;
    this.setPlaying(true);
  }
  jingle(kind,delay=0){
    if(!this.ctx||this.ctx.state!=='running'||this.muted)return;
    this.silenceCue();
    const root=[55,52,50,57,54,50,52,48][this.level],u=15/MUSIC[this.level].bpm;
    const at=this.ctx.currentTime+.012+delay;
    // Entries use the rhythmic cell of each sector. The clearance answers it in longer values.
    const entries=[
      [[0,0,2],[3,7,2],[6,13,1],[7,12,4],[12,19,3]],
      [[0,0,2],[3,0,2],[6,6,2],[9,7,3],[13,12,3]],
      [[0,0,3],[5,7,2],[8,14,4],[13,10,3]],
      [[0,0,3],[4,7,2],[7,14,2],[10,10,5]],
      [[0,0,2],[2,1,2],[5,7,4],[10,13,4],[15,12,3]],
      [[0,0,2],[3,3,1],[4,7,3],[8,10,2],[11,14,4]],
      [[0,4,5],[5,7,3],[9,14,4],[13,11,4]],
      [[0,0,2],[3,7,1],[5,1,2],[8,0,3],[12,10,4]]
    ];
    const endings=[
      [[0,7,3],[3,13,1],[4,12,5],[10,7,3],[14,19,9]],
      [[0,0,2],[3,6,2],[6,7,4],[12,10,3],[16,12,8]],
      [[0,14,5],[6,10,2],[9,7,3],[14,16,3],[18,14,8]],
      [[0,14,3],[4,7,3],[8,0,3],[12,12,8]],
      [[0,1,2],[3,7,3],[7,13,3],[11,12,4],[16,19,8]]
    ];
    const loss=[[0,12,3],[4,11,4],[9,6,5],[16,0,9]];
    const motif=[0,1,2,3,4,0,2,1][this.level];
    const phrase=kind==='launch'?entries[this.level]:kind==='clear'?endings[motif]:loss;
    const sound=(offset,note,len,amp,type,pan,filter)=>this.voice({at:at+offset*u,from:hz(root+note),dur:len*u,
      amp,type,pan,cutoff:filter,hold:.56,attack:.012,bus:this.cues});
    for(const [step,note,len] of phrase){
      sound(step,note,len,.24,kind==='launch'?'horn':'sawtooth',-.19,kind==='lose'?990:2650);
      sound(step,note+.065,len*.95,.12,'triangle',.24,2400);
    }
    if(kind==='launch'){
      sound(0,-12,9,.18,'strings',-.45,1800);sound(4,-5,8,.13,'strings',.44,2150);
      for(const [i,note] of [7,12,14].entries())sound(6+i*2,note+12,3,.10,'keys',.24-i*.20,3800);
      this.voice({at,from:hz(root-12)*1.42,to:hz(root-12),dur:5*u,amp:.32,bus:this.cues});
    }
    const last=phrase.at(-1);
    for(const [i,interval] of (kind==='lose'?[-12,-6,3]:kind==='clear'?[-12,4,11,14]:[-12,7]).entries())
      sound(last[0]+i*.12,interval,last[2],.097,'sawtooth',(i-1)*.22,kind==='lose'?820:1510);
    this.cueEnd=at+(last[0]+last[2]+1)*u;
    return this.cueEnd;
  }
  startRoute(){
    if(this.ctx&&this.ctx.state==='running'){
      this.musicEntry=this.jingle('launch')||this.ctx.currentTime+.035;
      this.nextBeat=this.musicEntry;
    }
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
    const phrase = (notes, gap, dur, amp, type = 'triangle') =>
      notes.forEach((midi, i) => tone(hz(midi), 0, dur, amp, type, i * gap, (i % 3 - 1) * .22));
    switch (name) {
      case 'select':tone(490,635,.045,.085,'sine');break;
      case 'handover':tone(316,474,.16,.18,'triangle');break;
      case 'recall':phrase([74,69,62],.095,.17,.16,'keys');break;
      case 'lapComplete':phrase([62,69,76,77,81],.13,.28,.20,'horn');break;
      case 'radio': hiss(.085,.13,2450);phrase([78,71,78],.095,.12,.23,'sine');break;
      case 'jam': tone(600,105,.40,.21,'triangle');break;
      case 'pierce': hiss(.10,.18,2800);tone(955,300,.18,.19,'triangle');break;
      case 'dock':tone(133,386,.28,.23,'triangle');tone(390,783,.26,.17,'sawtooth',.13,.24,1400);break;
      case 'railQuiet':this.sceneTone='station';break;
      case 'railClack':tone(120,61,.18,.26);hiss(.11,.13,1100);break;
      case 'railBreak':this.sceneTone='';this.liftBeat=Math.ceil(this.step/4)*4;tone(124,39,.35,.46);hiss(.23,.37,1720);break;
      case 'deckReady':phrase([62,69,74],.055,.11,.14);break;
      case 'withdraw':phrase([63,58,55],.14,.22,.19);break;
      case 'transform': tone(191,762,.32,.26,'sawtooth',0,-.22,1650);tone(571,1142,.20,.19,'triangle',.16,.35);break;
      case 'revert': tone(688,344,.20,.17,'triangle');break;
      case 'radar': tone(440,452,.11,.18,'square',0,0,1200);tone(560,575,.15,.18,'square',.17,0,1250);break;
      case 'sweep': tone(642,218,.12,.14,'sawtooth',0,0,1320);break;
      case 'bombDrop': tone(318,103,.15,.14,'triangle',0,0,1100);break;
      case 'shot': tone(810, 260, .045, .064, 'triangle'); break;
      case 'chargeReady': phrase([67,74,86],.04,.16,.15,'sine'); break;
      case 'chargeFire': tone(880,65,.28,.32,'sawtooth',0,0,1450); hiss(.20,.22,1800); break;
      case 'chargeFull': tone(1175,52,.49,.39,'sawtooth',0,0,1900); tone(138,36,.58,.42,'sine'); hiss(.40,.38,1750); break;
      case 'hit': hiss(.053, .195, 3300); tone(224, 105, .049, .14); break;
      case 'down': hiss(.23, .38, 1030, 'lowpass'); tone(155, 36, .27, .34); break;
      case 'pickup': phrase([76, 83, 88], .057, .16, .22); break;
      case 'shift':
        if (this.view === 'flank') phrase([76, 83, 79], .045, .19, .24, 'sine');
        else tone(this.view === 'dive' ? 1280 : 225, this.view === 'dive' ? 205 : 1310, .34, .25, 'sine');
        hiss(.26, .18, 1720); break;
      case 'deflect': tone(430,290,.055,.07,'triangle');break;
      case 'aim': tone(330,390,.13,.10); break;
      case 'lock': tone(540,760,.13,.15,'triangle'); break;
      case 'beam': hiss(.34,.36,1750);tone(192,56,.38,.28,'sawtooth',0,0,950); break;
      case 'opening': tone(627,950,.14,.12); break;
      case 'graze': tone(1200,880,.045,.063); break;
      case 'break': hiss(.46,.45,970,'lowpass');tone(160,39,.49,.4);phrase([62,69,74],.060,.26,.16);break;
      case 'burstReady': phrase([69,76,81],.06,.21,.16);break;
      case 'gate': phrase([63, 70, 77, 82], .082, .29, .19, 'sine'); break;
      case 'burst': hiss(.48, .57, 1800, 'lowpass'); tone(320, 32, .51, .42); tone(1550, 180, .31, .16, 'triangle'); break;
      case 'commandBreak': tone(370,72,.28,.35,'sawtooth',0,-.28,1400);hiss(.16,.32,2100);break;
      case 'guard': tone(380,760,.22,.24,'triangle');tone(1140,1520,.19,.13,'sine',.10,.3);break;
      case 'arkDamage': tone(520,275,.20,.24,'square',0,.20,1050);break;
      case 'damage':
        if(this.playing){
          glide(this.music.gain,this.bgmVolume*.39,now,.013);
          this.music.gain.setTargetAtTime(this.bgmVolume,now+.15,.082);
        }
        hiss(.10,.62,3100);tone(192,39,.37,.56,'sine');tone(440,79,.22,.27,'sawtooth',.02,-.26,1660);
        tone(350,274,.095,.18,'square',.19,.32,920);break;
      case 'clear':
        if(this.level!==2){
          for(let i=0;i<3;i++){hiss(.28+i*.12,.49,1720-i*375,'lowpass',i*.21);tone(140-i*22,35,.39,.43,'sine',i*.21,(i-1)*.46);}
        }
        this.jingle('clear',this.level===2?.06:.74);break;
      case 'lose':
        hiss(.48,.53,1460,'lowpass');tone(153,32,.65,.48);this.jingle('lose',.37);break;
    }
  }
}

