import {deflateSync} from 'node:zlib';
import {writeFileSync,mkdirSync} from 'node:fs';
// Rasterise the original flight insignia, including the safe margin of a maskable icon.
const points=[
  [[.24,.67],[.43,.44],[.50,.19],[.57,.44],[.76,.67],[.55,.58],[.50,.78],[.45,.58]],
  [[.50,.23],[.50,.58],[.28,.645],[.445,.46]],
  [[.50,.31],[.543,.49],[.50,.55],[.457,.49]],
  [[.47,.68],[.50,.86],[.53,.68],[.50,.73]]
];
function inside(x,y,p){
  let value=false;
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const [a,b]=p[i],[c,d]=p[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)value=!value;
  }
  return value;
}
const table=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
function chunk(type,data){
  const head=Buffer.from(type),out=Buffer.alloc(12+data.length);out.writeUInt32BE(data.length);
  head.copy(out,4);data.copy(out,8);let hash=0xffffffff;
  for(const byte of out.subarray(4,-4))hash=table[(hash^byte)&255]^(hash>>>8);
  out.writeUInt32BE((hash^0xffffffff)>>>0,out.length-4);return out;
}
export function writeIcons(){
  const dir=new URL('../icons/',import.meta.url);mkdirSync(dir,{recursive:true});
  for(const size of [192,512]){
    const rows=Buffer.alloc((size*3+1)*size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=(x+.5)/size,v=(y+.5)/size,d=Math.hypot(u-.5,v-.5);
      const halo=Math.max(0,1-d*1.7);
      let col=[8+halo*11,18+halo*25,33+halo*25];
      if(Math.abs(d-.328)<.005||Math.abs(d-.347)<.002)col=[59,111,124];
      if(inside(u,v,points[0]))col=[255,194,108];
      if(inside(u,v,points[1]))col=[212,245,232];
      if(inside(u,v,points[2]))col=[76,209,204];
      if(inside(u,v,points[3]))col=[107,242,225];
      const i=y*(size*3+1)+1+x*3;col.forEach((a,j)=>rows[i+j]=a);
    }
    const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(size,0);ihdr.writeUInt32BE(size,4);ihdr[8]=8;ihdr[9]=2;
    writeFileSync(new URL('flight-'+size+'.png',dir),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ihdr),chunk('IDAT',deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]));
  }
}
