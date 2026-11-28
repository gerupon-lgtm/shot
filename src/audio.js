import {MUSIC,OPENING_MUSIC} from './music.js?v=3.2.0';
import {instrumentBank} from './instruments.js?v=3.2.0';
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
    this.arrangement = 'breaks';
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
        this.bank=instrumentBank(ctx);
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
    const instrument=this.bank?.[type];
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
    const play=(note,steps,amp,type,pan=0,cutoff=0,delay=0,hold=.48,attack=.008)=>
      this.voice({at:at+delay,from:hz(note),dur:steps*u,amp,type,pan,cutoff,hold,attack,bus:this.music});
    const drum=opts=>this.voice({at,bus:this.music,...opts});
    if(this.sceneTone==='station'||this.sceneTone==='read'){
      if(n===0)play(b.bass,10,.12,'triangle',0,500,0,.4,.09);
      if(this.sceneTone==='station'&&[0,3,8,11].includes(n))drum({noise:'bandpass',cutoff:n%2?1090:810,dur:.035,amp:.14,pan:n%2?.28:-.28});
      if(this.sceneTone==='read'&&n===8)play(b.chord[2]+12,5,.15,'tine',.2,3200,0,.32,.006);
      return;
    }
    // The counterline enters after the opening phrase and recedes in puzzle rooms.
    if(!this.boss&&part==='lift'&&(n===0||n===8)){
      const pitch=b.chord[n===0?2:1]+12;
      play(pitch,7.2,.087,'strings',-.49,1800,0,.73,.16);
      play(pitch+.055,6.8,.047,'strings',.44,1990,.025,.67,.19);
    }
    if(this.boss&&((bar%2===0&&n===0)||(bar%2===1&&n===11))){
      play(b.chord[1]+12,4.5,.17,'horn',-.32,2800,0,.70,.052);
      play(b.chord[0],4.9,.12,'horn',.24,1450,.018,.65,.062);
    }
    if(this.boss&&n===0&&bar%4===0)drum({noise:'highpass',cutoff:5300,dur:6*u,amp:.16,pan:-.34,attack:.03});
    if(this.liftBeat!==null&&step>=this.liftBeat&&n%4===0){
      this.liftBeat=null;play(b.chord[2]+12,6,.28,'pick',-.2,3300);play(b.chord[1]+12,5,.16,'tine',.28,2800,.04);
    }
    const breaks=this.arrangement==='breaks',intro=part==='intro'||this.opening&&bar<4;
    const fill=bar%4===3,active=this.boss||hot,answer=bar%4>=2;
    const swing=breaks?0:(n%2?.10*u:0);
    const key=(m,len,amp,pan=0,late=0)=>play(m,len,amp,'tine',pan,4400,swing+late,.45,.004);
    const guitar=(m,len,amp,pan,late=0)=>play(m,len,amp,'pick',pan,breaks?2400:3400,late+swing,.6,.003);
    const hit=(type,dur,amp,pan=0,late=0)=>this.voice({type,at:at+late,dur,amp,pan,attack:.001,hold:.68,bus:this.music});
    const lead=b.lead[n];
    if(lead){
      const length=Math.min(lead.len*.91,8.5);
      if(breaks){
        guitar(lead.note,length,.34,-.08);
        if(lead.len>=4&&answer)guitar(lead.note,1.9,.079,.55,2.75*u);
      }else{
        key(lead.note,length,.35,.07);
        if(lead.len>=4)key(lead.note,2.9,.072,-.47,2.5*u);
      }
    }
    const chord=b.chord,third=chord[1],color=chord[3]??chord[2];
    if(breaks){
      // Leave the centre free between the low pocket and the off-beat chord.
      if((spacious?[0,10]:bar%2?[0,5,9,14]:[0,3,8,11]).includes(n)){
        const note=b.bass+(n===14&&fill?-1:n===11?7:0);
        play(note,n===0?4.8:2.25,.40,'fret',0,1700,0,.78,.004);
        if(n===0)play(note,3.7,.12,'sine',0,230,0,.55,.011);
      }
      if((intro?[9]:spacious?[1,10]:[2,10,15]).includes(n)){
        key(third+12,n===10?3.7:1.6,.125,-.43);
        key(color+12,n===10?3.4:1.7,.11,.34,.009);
      }
      if((spacious?[0]:fill?[0,6,10,15]:[0,3,10]).includes(n))hit('kitKick',.25,.76);
      if((spacious?[12]:[4,12]).includes(n))hit('kitSnare',.24,.61,.07,.008);
      if(!intro&&!spacious&&(fill?[7,11,13,14]:[7,15]).includes(n))hit('kitSnare',.082,n===14?.25:.14,-.18);
      if(!intro||n%4===2){
        if(n%2===0||fill&&n>12)hit('kitHat',n===6||n===14?.21:.062,n%4===2?.29:.16,n%4?.36:.20);
      }
    }else{
      if((spacious?[0,9]:bar%2?[0,5,8,14]:[0,6,9,13]).includes(n)){
        const note=b.bass+(n===14&&fill?-1:n===6?7:n===13?12:0);
        play(note,spacious?6:n===0?4.7:2.9,.45,'fret',-.04,1850,swing,.76,.004);
      }
      if((spacious?[0,10]:[2,7,11]).includes(n)){
        [third,chord[2],color+(color===chord[2]?12:0)].forEach((p,i)=>guitar(p+12,n===7?1.35:3.8,.14-i*.017,(i-1)*.35,.009*i));
      }
      if(answer&&(!lead||lead.len<3)&&[5,10,14].includes(n))key((n===5?color:third)+12,2,.13,-.35);
      if((spacious?[0]:fill?[0,7,10]:[0,6,11]).includes(n))hit('kitKick',.30,.69);
      if((spacious?[12]:[4,12]).includes(n))hit('kitSnare',.26,.57,.14,.017);
      if(fill&&n===15)hit('kitSnare',.09,.21,-.15);
      if(n%2===0&&!intro||n===2||n===10)hit('kitHat',n===10?.20:.075,n%4?.25:.13,-.38,swing);
    }
    if(active&&fill&&n===15)hit('kitKick',.16,.45,0,.012);
  }

  silenceCue(){
    if(this.ctx&&this.cues)this.stopVoices(this.cues);
    this.cueEnd=0;
  }
  startOpening(withIdent){
    this.setPlaying(false);this.setLevel(0);this.opening=true;this.setView('orbit');
    const at=this.ctx.currentTime+.025;
    if(withIdent){
      const stamp=this.arrangement==='breaks'?[[0,38,.77,0],[.145,57,.42,-.35],[.43,64,.71,.19]]:[[0,50,1.1,-.18],[.042,60,.97,.28],[.087,64,1.03,-.10],[.52,69,.68,.27]];
      for(const [offset,note,length,pan] of stamp){
        this.voice({at:at+offset,from:hz(note),dur:length,amp:.26,type:this.arrangement==='breaks'?'pick':'tine',pan,hold:.59,bus:this.cues});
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
    const breaks=this.arrangement==='breaks';
    for(const [step,note,len] of phrase)sound(step,note,len*1.12,.31,breaks?'pick':'tine',-.13,kind==='lose'?1300:3800);
    if(kind==='launch'){
      sound(0,-12,8,.39,'fret',0,1700);
      sound(7,7,4,.16,breaks?'tine':'pick',-.38,2350);
      sound(7.14,14,4,.10,breaks?'tine':'pick',.32,2650);
      this.voice({at,dur:.28,amp:.72,type:'kitKick',hold:.7,bus:this.cues});
      this.voice({at:at+(breaks?10:12)*u,dur:.16,amp:.29,type:'kitSnare',hold:.5,bus:this.cues});
    }
    const last=phrase.at(-1);
    for(const [i,interval] of (kind==='lose'?[-12,-6,3]:kind==='clear'?[-12,4,11,14]:[-12,7]).entries())
      sound(last[0]+i*.12,interval,last[2],.13,kind==='lose'?'fret':'tine',(i-1)*.22,kind==='lose'?1100:2550);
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
      case 'shot': hiss(.026,.095,2600);tone(240,98,.064,.10,'sine');break;
      case 'chargeReady': phrase([67,74,86],.04,.16,.15,'sine'); break;
      case 'chargeFire': hiss(.14,.30,1990);tone(221,49,.23,.39,'triangle');hiss(.08,.14,3100,'highpass',.06);break;
      case 'chargeFull': hiss(.10,.48,2170);tone(171,43,.42,.48,'sine');hiss(.32,.25,1100,'bandpass',.035);tone(360,90,.17,.14,'triangle',.08,.22);break;
      case 'hit': hiss(.053, .195, 3300); tone(224, 105, .049, .14); break;
      case 'down': hiss(.23, .38, 1030, 'lowpass'); tone(155, 36, .27, .34); break;
      case 'pickup': tone(hz(74),0,.17,.22,'tine',0,-.16);tone(hz(81),0,.21,.13,'tine',.047,.20);break;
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

