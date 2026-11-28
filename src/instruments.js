// Synthesize the instruments once, then transpose nearby notes from the same strings.
// All excitation, resonances and drum transients are generated locally.
export function instrumentBank(ctx){
  const rate=Math.min(ctx.sampleRate,32000),bank={};
  const tau=2*Math.PI;
  let seed=9413;
  const noise=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2147483648-1;};
  function sample(seconds,tick){
    const buffer=ctx.createBuffer(1,Math.ceil(rate*seconds),rate),out=buffer.getChannelData(0);
    for(let i=0;i<out.length;i++)out[i]=tick(i,i/rate);
    return buffer;
  }
  const notes=[36,48,60,72,84];
  for(const name of ['pick','tine','fret']){
    bank[name]=notes.map(root=>{
      const hz=440*2**((root-69)/12),phase=tau*hz;
      if(name==='tine'){
        const buffer=sample(2.4,(_,t)=>{
          const p=phase*t,hammer=Math.exp(-42*t),body=Math.exp(-1.45*t);
          const mod=(1.6*hammer+.39*Math.exp(-4*t))*Math.sin(2.005*p);
          return (1-Math.exp(-230*t))*(.68*Math.sin(p+mod)*body+.17*Math.sin(4.014*p+.18)*Math.exp(-5*t)+.08*Math.sin(7.03*p)*hammer);
        });
        return {root,buffer};
      }
      const bass=name==='fret',delay=Math.round(rate/hz-.5),ring=new Float32Array(delay);
      let low=0;
      for(let i=0;i<delay;i++){
        const p=tau*i/delay;
        ring[i]=.55*Math.sin(p)+.27*Math.sin(2*p+.4)+.14*Math.sin(3*p)+noise()*(bass?.13:.62);
      }
      const buffer=sample(1.9,(i,t)=>{
        const index=i%delay,y=ring[index],next=ring[(index+1)%delay];
        ring[index]=(.52*y+.48*next)*(bass?.996:.992);
        low+=.12*(y-low);
        return Math.tanh((bass?1.35*low+.26*y:.88*y+.16*(y-low))*1.25)*(1-Math.exp(-550*t))*Math.exp(-(bass?.63:.45)*t);
      });
      return {root,buffer};
    });
  }
  let lastNoise=0;
  bank.kitKick=sample(.35,(_,t)=>.84*Math.sin(tau*(47*t+2.95*(1-Math.exp(-49*t))))*Math.exp(-13*t)+.23*noise()*Math.exp(-150*t));
  bank.kitSnare=sample(.29,(_,t)=>{
    const n=noise(),wire=n-lastNoise*.72;lastNoise=n;
    const shell=Math.sin(tau*(189*t+.20*(1-Math.exp(-57*t))))+.42*Math.sin(tau*318*t);
    return (.29*shell*Math.exp(-24*t)+.48*wire*Math.exp(-17*t))*(1-Math.exp(-1150*t));
  });
  bank.kitHat=sample(.24,(_,t)=>{
    const n=noise(),h=n-lastNoise;lastNoise=n;
    const metal=Math.sin(3371*tau*t+2.9*Math.sin(6121*tau*t));
    return (.21*h+.29*metal)*Math.exp(-21*t)*(1-Math.exp(-1000*t));
  });
  return bank;
}
