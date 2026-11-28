import {drawVista} from './art.js?v=1.9.1';

const horizon=.225,contact=.805,depth=1.9;
const focalWidth=(w,h)=>Math.min(w*.9,h*1.20);
export function cockpitPoint(x,z,w,h,pilot){
  // A single perspective plane supplies position and apparent size, even while a gate passes the nose.
  const scale=1/Math.max(.36,1+depth*(z-pilot.z));
  return {x:w*.5+(x-pilot.x)*focalWidth(w,h)*scale,
    y:h*(horizon+(contact-horizon)*scale),s:1.42*scale};
}

// Dark bedrock, sunlit ridges, mineral veins, distant haze.
const worlds=[
  [[8,22,40],[72,91,132],[102,144,172],'#7885a3'],
  [[33,17,25],[115,67,59],[247,144,77],'#a07973'],
  [[6,25,43],[68,110,130],[148,208,211],'#82a2b7'],
  [[6,24,35],[47,92,99],[132,187,168],'#72a5a1'],
  [[22,18,36],[107,81,100],[223,165,112],'#aa8b96']
];
const tileSize=384,period=2.7,patterns=new WeakMap();
const table=new Float32Array(64*64);
let seed=738615;
for(let i=0;i<table.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;table[i]=seed/4294967296;}
function noise(u,v,frequency,offset){
  const x=u*frequency,y=v*frequency,ix=Math.floor(x),iy=Math.floor(y);
  let fx=x-ix,fy=y-iy;fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);
  const ax=((ix&(frequency-1))+offset)&63,bx=(((ix+1)&(frequency-1))+offset)&63;
  const ay=(((iy&(frequency-1))+offset)&63)*64,by=((((iy+1)&(frequency-1))+offset)&63)*64;
  const a=table[ay+ax]+(table[ay+bx]-table[ay+ax])*fx;
  const b=table[by+ax]+(table[by+bx]-table[by+ax])*fx;
  return a+(b-a)*fy;
}
function reliefMap(c,sector){
  let tiles=patterns.get(c);if(!tiles){tiles=new Map();patterns.set(c,tiles);}
  if(tiles.has(sector))return tiles.get(sector);
  const n=tileSize,layer=typeof OffscreenCanvas==='function'?new OffscreenCanvas(n,n):document.createElement('canvas');
  layer.width=n;layer.height=n;
  const ctx=layer.getContext('2d'),pixels=ctx.createImageData(n,n),out=pixels.data;
  const altitude=new Float32Array(n*n),veins=new Float32Array(n*n),offset=3+sector*11;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,k=y*n+x;
    const bend=noise(u,v,4,offset);
    const a=u+.17*bend,b=v+.12*noise(u,v,4,offset+2);
    const ridge=1-Math.abs(2*noise(a,b,8,offset+5)-1);
    const grain=noise(a,b,32,offset),small=noise(a,b,64,offset+7);
    altitude[k]=.48*bend+.34*ridge*ridge+.12*grain+.06*small;
    veins[k]=Math.abs(noise(a,b,4,offset+4)-.50);
  }
  const [base,sun,vein]=worlds[sector];
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=y*n+x,height=altitude[k],slope=altitude[((y+n-1)%n)*n+(x+n-1)%n]-height;
    const light=Math.max(0,Math.min(1,height*.73+slope*8-.15));
    const line=Math.max(0,1-veins[k]*(sector===1?74:122));
    const mineral=line*line*(sector===1?.76:sector===2?.45:.25);
    for(let j=0;j<3;j++){const rock=base[j]+(sun[j]-base[j])*light;out[k*4+j]=rock+(vein[j]-rock)*mineral;}
    out[k*4+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const pattern=c.createPattern(layer,'repeat');tiles.set(sector,pattern);return pattern;
}
function sky(c,f,w,height){
  // Distant ridges are effectively at infinity during a short thrust manoeuvre.
  const margin=w*.035,shift=f.view==='cockpit'?f.p.x*margin*.48:0;
  c.save();c.translate(-margin-shift,0);drawVista(c,w+2*margin,height,f.t,f.sector);c.restore();
}
export function landscape(c,f,w,h){
  const {view,t,sector,p}=f,fog=worlds[sector][3];
  if(view==='flank'){
    sky(c,f,w,h);
    const veil=c.createLinearGradient(0,0,0,h);veil.addColorStop(0,'#0d172529');veil.addColorStop(.64,'#1420311a');veil.addColorStop(1,'#0613209e');
    c.fillStyle=veil;c.fillRect(0,0,w,h);
    // Two slow banks of foreground vapour make lateral travel visible.
    for(let i=0;i<5;i++){
      const x=w*((i*.31+2-(t*(.008+i*.001))%1)%1.4-.2),y=h*(.62+.10*Math.sin(i*2.2)),r=Math.min(w,h)*.38;
      c.save();c.translate(x,y);c.scale(2.7,.42);const vapour=c.createRadialGradient(0,0,0,0,0,r);
      vapour.addColorStop(0,fog+'35');vapour.addColorStop(1,fog+'00');c.fillStyle=vapour;c.fillRect(-r,-r,2*r,2*r);c.restore();
    }
    return;
  }
  const pattern=reliefMap(c,sector),travel=t*.067;
  c.save();c.fillStyle=pattern;
  if(view==='orbit'){
    const kx=w*.445*period/tileSize,ky=h*.815*period/tileSize;
    // Texture v grows towards the viewer. This keeps the canyon fixed to world coordinates.
    const ox=w*.5,oy=h*(.915+.815*(travel%period));
    c.save();c.translate(ox,oy);c.scale(kx,ky);c.fillRect(-ox/kx,-oy/ky,w/kx,h/ky);c.restore();
  }else{
    const cockpit=view==='cockpit',level=cockpit?horizon:.19;
    const start=Math.ceil(h*(level+.034));
    c.fillStyle=fog;c.fillRect(0,0,w,h);sky(c,f,w,start);
    const maxBand=Math.max(2,Math.ceil(h/160));
    function distance(y){
      if(cockpit){const k=Math.max(.03,(y/h-horizon)/(contact-horizon));return p.z+(1/k-1)/depth;}
      const near=(Math.sqrt(.43*.43+4*.57*Math.max(0,y/h-.19)/.73)-.43)/1.14;
      return 1-near;
    }
    c.fillStyle=pattern;
    for(let y=start;y<h;){
      const band=Math.max(1,Math.min(maxBand,Math.ceil((y-start)/24),h-y));
      const z=distance(y),end=distance(y+band),mid=(y+band*.5)/h;
      const sx=cockpit?focalWidth(w,h)*(mid-horizon)/(contact-horizon):w*.47*(.24+.84*(1-(z+end)*.5));
      const kx=sx*period/tileSize,ky=band*period/((z-end)*tileSize);
      const u=(cockpit?p.x:0)/period*tileSize-w/(2*kx),v=(-(travel+z)/period%1)*tileSize;
      c.save();c.translate(-u*kx,y-v*ky);c.scale(kx,ky);c.fillRect(u,v,w/kx,band/ky+.015);c.restore();
      y+=band;
    }
    const mistTop=start-h*.115,mistBottom=h*.70,crest=(start-mistTop)/(mistBottom-mistTop);
    const mist=c.createLinearGradient(0,mistTop,0,mistBottom);
    mist.addColorStop(0,fog+'00');mist.addColorStop(crest*.64,fog+'59');mist.addColorStop(crest,fog);
    mist.addColorStop(crest+.16,fog+'85');mist.addColorStop(crest+.47,fog+'28');mist.addColorStop(1,fog+'00');
    c.fillStyle=mist;c.fillRect(0,mistTop,w,mistBottom-mistTop);
  }
  // Oblique sunlight ties terrain and structures together while preserving projectile contrast.
  const light=c.createRadialGradient(w*.18,h*.20,0,w*.18,h*.20,Math.max(w,h)*.9);
  light.addColorStop(0,fog+'32');light.addColorStop(.55,'#16223008');light.addColorStop(1,'#070f1b68');
  c.fillStyle=light;c.fillRect(0,0,w,h);c.restore();
}
