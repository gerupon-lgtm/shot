import {AIR} from './geometry.js?v=3.12.18';

// A single tabby in world coordinates. Its face tilts up and back towards the pilot,
// so the forehead, muzzle and ears remain visible from above and from the cockpit.
function buildTabby(){
  const faces=[],tau=Math.PI*2;
  const fur='#d8914f',cream='#ffe4b4',stripe='#945332',ink='#293340';
  const identity=(x,y,z)=>[x,y,z];
  const add=(points,color,lit=true,solid=false)=>faces.push({points,color,lit,solid});
  function oval(x,y,z,rx,ry,rz,color,pose=identity){
    const parts=10,rings=[];
    for(let j=1;j<5;j++){
      const lat=Math.PI*(j/5-.5);
      rings.push(Array.from({length:parts},(_,i)=>{
        const a=tau*i/parts;
        return pose(x+rx*Math.cos(lat)*Math.cos(a),y+ry*Math.sin(lat),z+rz*Math.cos(lat)*Math.sin(a));
      }));
    }
    for(let i=0;i<parts;i++){
      const k=(i+1)%parts;
      add([pose(x,y-ry,z),rings[0][i],rings[0][k]],color,true,true);
      for(let j=1;j<rings.length;j++)add([rings[j-1][i],rings[j][i],rings[j][k],rings[j-1][k]],color,true,true);
      add([rings[3][i],pose(x,y+ry,z),rings[3][k]],color,true,true);
    }
  }
  // A section perpendicular to each segment gives the tail thickness even in profile.
  const tail=[[0,.10,.62,.19],[-.07,.22,.91,.18],[-.29,.40,1.12,.16],
    [-.52,.64,1.22,.15],[-.66,.88,1.14,.14],[-.72,1.03,.96,.125],[-.67,1.09,.84,.10],[-.61,1.07,.81,.035]];
  const rings=tail.map(([x,y,z,r],i)=>{
    const next=tail[Math.min(tail.length-1,i+1)],prev=tail[Math.max(0,i-1)];
    const dx=next[0]-prev[0],dy=next[1]-prev[1],dz=next[2]-prev[2];
    const len=Math.hypot(dx,dy,dz),flat=Math.hypot(dy,dz),uy=dz/flat,uz=-dy/flat;
    return Array.from({length:8},(_,j)=>{
      const a=r*Math.cos(j*tau/8),b=r*Math.sin(j*tau/8);
      return [x-b*flat/len,y+a*uy-b*dx*uz/len,z+a*uz+b*dx*uy/len];
    });
  });
  for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++){
    const k=(i+1)%8;
    add([rings[j-1][i],rings[j-1][k],rings[j][k],rings[j][i]],j===7?cream:j%2?fur:stripe);
  }

  oval(0,.03,.21,.46,.49,.69,fur);
  for(const s of [-1,1]){
    oval(s*.34,-.21,.42,.26,.30,.36,fur);
    oval(s*.32,-.42,-.30,.155,.23,.26,cream);
    oval(s*.38,-.39,.50,.17,.16,.23,cream);
  }
  oval(0,.11,-.27,.38,.40,.35,cream);

  const head=(x,y,z)=>{
    const up=y*.825-z*.565,front=y*.565+z*.825;
    return [x*.95-front*.312,.48+up,-.46+x*.312+front*.95];
  };
  oval(0,0,0,.57,.46,.44,fur,head);
  function patch(points,color){add(points.map(p=>head(...p)),color,false);}
  for(const s of [-1,1]){
    const tip=[s*.50,.76,.07],outer=[s*.55,.16,-.11],inner=[s*.17,.31,-.22],back=[s*.38,.20,.24];
    patch([outer,inner,tip],'#e9a863');patch([outer,tip,back],stripe);patch([inner,back,tip],fur);
    patch([[s*.46,.62,.012],[s*.46,.26,-.14],[s*.255,.32,-.197]],'#f1a29a');
  }
  // Markings hug the ellipsoidal face instead of turning to face the camera.
  const skin=(u,v)=>head(.57*u,.46*v,-.45*Math.sqrt(Math.max(.018,1-u*u-v*v)));
  function mark(points,color){add(points.map(([u,v])=>skin(u,v)),color,false);}
  for(const s of [-1,1]){
    mark([[s*.72,.15],[s*.52,.29],[s*.25,.16],[s*.38,-.007],[s*.60,.018]],ink);
    mark([[s*.63,.13],[s*.48,.195],[s*.34,.13],[s*.45,.047],[s*.56,.06]],'#abd9a9');
    mark([[s*.50,.19],[s*.53,.12],[s*.49,.045],[s*.46,.12]],ink);
    mark([[s*.11,.83],[s*.25,.84],[s*.21,.45]],stripe);
    mark([[s*.61,.59],[s*.72,.49],[s*.41,.35]],stripe);
    oval(s*.16,-.15,-.35,.18,.126,.105,cream,head);
    for(const h of [-.03,.07]){
      patch([[s*.28,-.15+h,-.44],[s*.76,-.13+2*h,-.37],[s*.28,-.125+h,-.44]],'#684534');
    }
  }
  patch([[-.081,-.07,-.463],[.081,-.07,-.463],[0,-.146,-.478]],'#7b4849');
  return faces;
}
const tabby=buildTabby();
export function drawMoonCat(world,f){
  const {x,z,lift=0}=f.moonCatPosition(),gift=f.moonGift;
  const scale=gift.largeCat?.119:.046;
  const rise=lift+.012*Math.sin((f.t-gift.at)*4);
  const g=world.model(x,z,AIR+lift,true);
  for(const {points,color,lit,solid} of tabby){
    g.face(points.map(([u,v,d])=>[x+scale*u,AIR+rise+scale*v,z+scale*d]),color,lit,0,solid);
  }
  return g.bounds;
}
