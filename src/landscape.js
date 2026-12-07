import {tideGroundDistance} from './campaign.js?v=3.12.44';
import {drawVista} from './art.js?v=3.12.44';
import {AIR,SKYLINE,DROP,EYE_OFFSET,focalLength,modelUnit,chaseZoom,projectPoint} from './geometry.js?v=3.12.44';

// Dark bedrock, sunlit ridges, mineral veins, distant haze.
const worlds=[
  [[8,22,40],[72,91,132],[102,144,172],'#7885a3'],
  [[33,17,25],[115,67,59],[247,144,77],'#a07973'],
  [[6,25,43],[68,110,130],[148,208,211],'#82a2b7'],
  [[6,24,35],[47,92,99],[132,187,168],'#72a5a1'],
  [[22,18,36],[107,81,100],[223,165,112],'#aa8b96'],
  [[21,25,41],[85,83,101],[229,164,91],'#aa9190'],
  [[6,32,48],[34,100,115],[82,211,200],'#78aeb5'],
  [[28,22,32],[111,77,73],[203,146,98],'#9b8a91']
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
export function sceneryTime(f){
  return f.t+(f.briefingElapsed??0)+(f.sceneryOffset??0);
}
// Scenery and distance posts share a ground speed, including during the train's sprint.
export function railGroundDistance(f){
  const sprintTime=Math.max(0,f.t-(f.rail.sprintAt??f.t));
  return .24*(sceneryTime(f)+sprintTime);
}
function reliefMap(c,sector,railBed){
  let tiles=patterns.get(c);if(!tiles){tiles=new Map();patterns.set(c,tiles);}
  const key=railBed?'rail-bed':sector;
  if(tiles.has(key))return tiles.get(key);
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
    if(railBed){
      // Broad rock shelves cross the flight path. All waves wrap at the tile edges.
      const turn=2*Math.PI;
      const strata=3*v+.42*Math.sin(turn*u)+.22*Math.sin(turn*(u+v))+.85*(bend-.5);
      const shelf=.5+.5*Math.sin(turn*strata);
      altitude[k]=.51*altitude[k]+.49*shelf*shelf*(3-2*shelf);
    }
    veins[k]=Math.abs(noise(a,b,4,offset+4)-.50);
  }
  const [base,sun,vein]=worlds[sector];
  const litRock=railBed?[150,115,97]:sun;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=y*n+x,height=altitude[k],slope=altitude[((y+n-1)%n)*n+(x+n-1)%n]-height;
    const light=Math.max(0,Math.min(1,railBed?height*1.32+slope*5-.23:height*.73+slope*8-.15));
    const line=Math.max(0,1-veins[k]*(sector===1?74:122));
    const mineral=line*line*(sector===1?.76:sector===2?.45:.25);
    for(let j=0;j<3;j++){const rock=base[j]+(litRock[j]-base[j])*light;out[k*4+j]=rock+(vein[j]-rock)*mineral;}
    out[k*4+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const pattern=c.createPattern(layer,'repeat');tiles.set(key,pattern);return pattern;
}
function sky(c,f,w,height,t){
  // Distant ridges are effectively at infinity during a short thrust manoeuvre.
  const margin=w*.035,shift=f.view==='cockpit'?f.p.x*margin*.48:0;
  c.save();c.translate(-margin-shift,0);drawVista(c,w+2*margin,height,t,f.sector);c.restore();
}
export function landscape(c,f,w,h){
  const {view,sector,p}=f,t=sceneryTime(f),fog=worlds[sector][3];
  const railBed=view==='orbit'&&Boolean(f.rail);
  const unit=modelUnit(w,h);
  const travel=railBed?railGroundDistance(f):f.tide?tideGroundDistance(f)+(f.briefingElapsed??0)*.045:t*.045;
  if(view==='flank'){
    const farGround=Math.min(h*.265,projectPoint(view,1.40,0,w,h,p,0).y-h*.015);
    sky(c,f,w,farGround*1.25,t);
    const pattern=reliefMap(c,sector,false),k=unit*period/tileSize;
    const ridge=w*.025,groundY=x=>farGround+h*(.008*Math.sin(x/unit*3+t*.09)+.006*Math.cos(x/unit*8+t*.20));
    c.save();c.beginPath();c.moveTo(0,h);
    for(let x=0;x<w+ridge;x+=ridge)c.lineTo(x,groundY(x));
    c.lineTo(w,h);c.closePath();c.clip();
    const ox=((.075-.85*travel)*w)%(k*tileSize),oy=projectPoint(view,0,0,w,h,p,0).y;
    c.save();c.translate(ox,oy);c.scale(k,k*.53);
    c.fillStyle=pattern;c.fillRect(-ox/k,-oy/(k*.53),w/k,h/(k*.53));c.restore();
    const haze=c.createLinearGradient(0,farGround-h*.015,0,h*.85);
    haze.addColorStop(0,fog+'b0');haze.addColorStop(.18,fog+'55');haze.addColorStop(.64,fog+'12');haze.addColorStop(1,fog+'00');
    c.fillStyle=haze;c.fillRect(0,0,w,h);c.restore();
    return;
  }
  const pattern=reliefMap(c,sector,railBed);
  c.save();c.fillStyle=pattern;
  if(view==='orbit'){
    const kx=unit*period/tileSize,ky=kx*.94;
    const ox=w*.5,oy=(projectPoint(view,0,0,w,h,p,0).y+h*.815*travel)%(ky*tileSize);
    c.save();c.translate(ox,oy);c.scale(kx,ky);c.fillRect(-ox/kx,-oy/ky,w/kx,h/ky);c.restore();
  }else{
    const cockpit=view==='cockpit',level=cockpit?SKYLINE:.19;
    const focal=focalLength(w,h),groundDrop=h*DROP+AIR*focal;
    const floorDrop=AIR*unit*.80;
    const start=Math.ceil(cockpit?h*(level+.034):h*level+floorDrop*.56+1);
    c.fillStyle=fog;c.fillRect(0,0,w,h);sky(c,f,w,start,t);
    const maxBand=Math.max(2,Math.ceil(h/160));
    function distance(y){
      if(cockpit)return p.z-EYE_OFFSET+groundDrop/(y-h*SKYLINE);
      // Invert the same Chase floor projection used for the feet of the buildings.
      const b=.73*.43*h+.50*floorDrop,a=.73*.57*h;
      const near=(Math.sqrt(b*b+4*a*(y-h*level-floorDrop*.56))-b)/(2*a);
      return 1-near;
    }
    c.fillStyle=pattern;
    for(let y=start;y<h;){
      const band=Math.max(1,Math.min(maxBand,Math.ceil((y-start)/24),h-y));
      const z=distance(y),end=distance(y+band),mid=(y+band*.5)/h;
      const sx=cockpit?focal*h*(mid-SKYLINE)/groundDrop:unit*chaseZoom((z+end)*.5);
      const repeatZ=cockpit?period:period*unit*.60/(h*.73);
      const kx=sx*period/tileSize,ky=band*repeatZ/((z-end)*tileSize);
      const u=(cockpit?p.x:0)/period*tileSize-w/(2*kx),v=(-(travel+z)/repeatZ%1)*tileSize;
      c.save();c.translate(-u*kx,y-v*ky);c.scale(kx,ky);c.fillRect(u,v,w/kx,(band+1)/ky);c.restore();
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
