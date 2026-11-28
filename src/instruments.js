// A struck or plucked string excites many modes. Upper modes fade sooner than the fundamental.
const tau=2*Math.PI;
function ring(out,rate,hz,amplitude,decay,phase=0){
  if(hz>=rate*.46||Math.abs(amplitude)<.00025)return;
  const angle=tau*hz/rate,d=Math.exp(-decay/rate),feedback=2*d*Math.cos(angle),d2=d*d;
  let previous=amplitude*Math.sin(phase-angle)/d,current=amplitude*Math.sin(phase);
  const limit=Math.min(out.length,Math.ceil(rate*8/decay));
  for(let i=0;i<limit;i++){
    out[i]+=current;
    const next=feedback*current-d2*previous;previous=current;current=next;
  }
}
export function instrumentBank(ctx){
  const rate=Math.min(32000,ctx.sampleRate);
  let seed=72913;
  const noise=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1;};
  const make=seconds=>ctx.createBuffer(1,Math.ceil(rate*seconds),rate);
  function finish(out,attack,level){
    let peak=.001;
    for(let i=0;i<out.length;i++){
      out[i]*=Math.min(1,i/(rate*attack),(out.length-1-i)/(rate*.018));peak=Math.max(peak,Math.abs(out[i]));
    }
    for(let i=0;i<out.length;i++)out[i]*=level/peak;
  }
  function piano(root,firm){
    const buffer=make(3.65),out=buffer.getChannelData(0),hz=440*2**((root-69)/12);
    const stiffness=.000075+.00011*2**((root-68)/17);
    const strings=root<44?[-.5,.5]:[-1.35,0,1.65];
    for(let k=1;k<=19;k++){
      const partial=hz*k*Math.sqrt((1+stiffness*k*k)/(1+stiffness));
      const strike=Math.sin(Math.PI*k*.129);
      const body=.85+.36*Math.exp(-((partial-720)**2)/145000);
      const weight=body*strike*Math.exp(-(firm?.090:.165)*k)/k**1.13;
      for(const cents of strings){
        const decay=.71+hz*.0005+k*(firm?.39:.51)+k*k*.011;
        ring(out,rate,partial*2**(cents/1200),weight/(strings.length),decay*(cents===0?.79:1.16),k*.19);
      }
    }
    // A short felt-on-wire attack radiates through the board, outside the tuned string modes.
    ring(out,rate,117,.026,33);ring(out,rate,294,.013,49);ring(out,rate,620,.013,78);
    let felt=0;
    const count=Math.round(rate*.036);
    for(let i=0;i<count;i++){felt+=.13*(noise()-felt);out[i]+=(firm?.063:.038)*felt*(1-i/count)**3;}
    finish(out,firm?.0022:.004,.87);
    return {root,buffer};
  }
  function pluck(root,bass){
    const buffer=make(bass?2.8:2.45),out=buffer.getChannelData(0),hz=440*2**((root-69)/12);
    const position=bass?.215:.158;
    for(let k=1;k<=21;k++){
      const weight=Math.sin(Math.PI*k*position)*Math.sin(Math.PI*k*(bass?.19:.37))/(k**(bass?1.48:1.65));
      ring(out,rate,hz*k*Math.sqrt(1+.000023*(k*k-1)),weight,.95+k*(bass?.66:.50),Math.PI*.48);
    }
    // Guitar air and top resonances and the muted finger contact on the bass string.
    for(const [f,a,d] of (bass?[[97,.021,22],[240,.012,47]]:[[104,.065,13],[208,.043,17],[386,.023,26]]))ring(out,rate,f,a,d);
    finish(out,bass?.006:.003,bass?.9:.81);
    return {root,buffer};
  }
  function rideCymbal(accent,alternate){
    const buffer=make(1.42),out=buffer.getChannelData(0);
    // All four strokes excite the same plate. Moving the tip changes which modes ring.
    const position=(accent?.68:.61)+(alternate?.021:0);
    let seed=16821;
    const random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<52;i++){
      const f=1100+((i+.7*random())/52)**1.4*10450;
      const body=Math.min(1,(f/2750)**1.8);
      const strength=.027*body*(.25+.75*Math.sin(position*(i+1)*1.74)**2);
      const decay=3.6+.00055*f+random()*3.1,phase=random()*tau;
      ring(out,rate,f,strength,decay,phase);
      ring(out,rate,f*(1.0013+.0022*random()),strength*.58,decay*1.15,phase+1.1);
    }
    // The wash blooms after the tip hits. Keep the short wooden contact in front of it.
    const bloom=Math.round(.050*rate);
    for(let i=0;i<bloom;i++)out[i]*=.06+.94*i/bloom;
    const strike=accent?1.04:1;
    for(const [f,amp,decay] of [[2287,.11,74],[3123,.29,56],[4017,.24,69],[5279,.13,93],[6891,.10,123]]){
      ring(out,rate,f,amp*strike,decay*(alternate?1.1:1),position*f*.04);
    }
    let low=0,high=0;
    for(let i=0;i<out.length;i++){
      const t=i/rate,s=random()*2-1;
      low+=.32*(s-low);high+=.85*(s-high);
      out[i]+=(high-low)*(.59*Math.exp(-t*(accent?315:355))+.045*Math.exp(-t*9));
    }
    finish(out,.0008,.82);
    return buffer;
  }
  function drum(kind,alternate=0){
    const times={kick:.48,snare:.42,rim:.18,hat:.31,crash:1.9};
    const buffer=make(times[kind]),out=buffer.getChannelData(0);
    const modes={kick:[[52,.76,13],[81,.25,23],[132,.10,35]],
      snare:[[178,.43,20],[283,.25,26],[381,.14,34],[533,.11,42]],
      rim:[[459,.38,53],[824,.35,50],[1360,.24,65],[2055,.14,83]],
      hat:[[3130,.12,34],[4236,.14,40],[5561,.16,33],[8117,.10,47]],
      crash:[[316,.09,4],[523,.09,3],[910,.12,4],[1340,.11,4],[2039,.14,5],[3007,.10,6]]};
    for(const [f,amp,decay] of modes[kind])ring(out,rate,f*(1+alternate*.008),amp,decay,noise()*.8);
    const cymbal=kind==='hat'||kind==='crash';
    if(cymbal){
      const count=kind==='hat'?18:48;
      for(let n=0;n<count;n++){
        const f=1000+((noise()+1)*.5)**.72*11500;
        ring(out,rate,f,(kind==='crash'?.085:.036)*(.65+noise()*.34),
          (kind==='hat'?26:3.7)+f*.0008,noise()*3);
      }
    }
    let prev=0,low=0,mid=0;
    for(let i=0;i<out.length;i++){
      const t=i/rate,v=noise();low+=.24*(v-low);mid+=.65*(v-mid);
      if(kind==='snare')out[i]+=(mid-low)*1.9*Math.exp(-t*17)*(1+.2*Math.cos(tau*174*t)*Math.exp(-t*20));
      else if(kind==='kick')out[i]+=.36*Math.sin(tau*(49*t+1.32*(1-Math.exp(-57*t))))*Math.exp(-t*16)+low*.20*Math.exp(-110*t);
      else if(kind==='rim')out[i]+=(v-low)*.34*Math.exp(-100*t);
      else out[i]+=(v-prev)*.18*Math.exp(-t*(kind==='hat'?28:5));
      prev=v;
    }
    finish(out,kind==='crash'?.015:.001,.88);return buffer;
  }
  const pianoRoots=[43,50,57,64,70,76,83,90],guitarRoots=[43,50,57,64,71,78];
  return {piano:pianoRoots.map(n=>piano(n,false)),pianoFirm:pianoRoots.map(n=>piano(n,true)),
    guitar:guitarRoots.map(n=>pluck(n,false)),bass:[29,36,43,50,57].map(n=>pluck(n,true)),
    kitKick:drum('kick'),kitSnare:drum('snare'),snareGhost:drum('snare',1),rim:drum('rim'),
    kitHat:drum('hat'),hatTip:drum('hat',1),ride:rideCymbal(false,false),rideAlt:rideCymbal(false,true),
    rideEdge:rideCymbal(true,false),rideEdgeAlt:rideCymbal(true,true),crash:drum('crash')};
}
