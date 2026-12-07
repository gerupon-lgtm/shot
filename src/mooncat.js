import {AIR} from './geometry.js?v=3.12.47';

import {moonCatPose,moonCatPaw} from './expedition.js?v=3.12.47';

// The body, forelegs and head share a forward axis but can move independently.
function buildTabby(){
  const faces=[],tau=Math.PI*2;
  const fur='#d8914f',cream='#ffe4b4',stripe='#945332',ink='#293340';
  let part='body';
  const identity=(x,y,z)=>[x,y,z];
  const add=(points,color,lit=true,solid=false)=>faces.push({points,color,lit,solid,part});
  function oval(x,y,z,rx,ry,rz,color,pose=identity){
    const pads=part==='foreleg',parts=pads?12:10,bands=pads?6:5,rings=[];
    for(let j=1;j<bands;j++){
      const lat=Math.PI*(j/bands-.5);
      rings.push(Array.from({length:parts},(_,i)=>{
        const a=tau*i/parts;
        return pose(x+rx*Math.cos(lat)*Math.cos(a),y+ry*Math.sin(lat),z+rz*Math.cos(lat)*Math.sin(a));
      }));
    }
    for(let i=0;i<parts;i++){
      const k=(i+1)%parts;
      add([pose(x,y-ry,z),rings[0][i],rings[0][k]],color,true,true);
      for(let j=1;j<rings.length;j++)add([rings[j-1][i],rings[j][i],rings[j][k],rings[j-1][k]],color,true,true);
      add([rings.at(-1)[i],pose(x,y+ry,z),rings.at(-1)[k]],color,true,true);
    }
  }
  // A section perpendicular to each segment gives the tail thickness even in profile.
  part='tail';
  const tail=[[0,.10,.62,.19],[-.07,.22,.91,.18],[-.29,.40,1.12,.16],
    [-.62,.45,1.22,.15],[-.82,.59,1.14,.14],[-.89,.72,.96,.125],[-.83,.78,.84,.10],[-.76,.76,.81,.035]];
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

  part='body';
  oval(0,.03,.21,.46,.49,.69,fur);
  // Taper the tabby's markings around the back so they can also be read from above.
  for(const z of [-.05,.20,.46]){
    const skin=(angle,along)=>{
      const ring=Math.sqrt(1-((along-.21)/.69)**2);
      return [.467*ring*Math.sin(angle),.03+.498*ring*Math.cos(angle),along];
    };
    for(const side of [-1,1]){
      const angles=[.07,.39,.72,1.05,1.33];
      for(let i=1;i<angles.length;i++){
        const edge=(angle,sign)=>skin(side*angle,z-.10*Math.sin(angle)+sign*.049*(1-angle/1.33));
        const a=angles[i-1],b=angles[i];
        add([edge(a,-1),edge(a,1),edge(b,1),edge(b,-1)],stripe,false);
      }
    }
  }
  part='hindleg';
  for(const s of [-1,1]){
    oval(s*.34,-.21,.42,.26,.30,.36,fur);
    oval(s*.38,-.39,.50,.17,.16,.23,cream);
  }
  part='body';
  oval(0,.11,-.27,.38,.40,.35,cream);

  // Rotate the original sculpt so the neck leads and the curled tail trails the ship.
  for(const face of faces)face.points=face.points.map(([x,y,z])=>[-x,y,-z]);
  for(const side of [-1,1]){
    part='foreleg';
    const {x}=moonCatPaw(side,{reach:1});
    oval(x,.06,.40,.14,.15,.43,fur);
    oval(x,0,.80,.16,.14,.20,cream);
  }

  part='head';
  const head=(x,y,z)=>[-x,y*.90-z*.436,-y*.436-z*.90];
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
  const pose=moonCatPose(f),{x,z,lift,rise,scale,yaw,lookUp,reach,run,stride}=pose;
  const gait=f.moonGift.largeCat?.28+.72*run:0;
  const cos=Math.cos(yaw),sin=Math.sin(yaw);
  const leftPaw=moonCatPaw(-1,pose),rightPaw=moonCatPaw(1,pose);
  const pawHeight=-.23+.13*reach;
  const nodCos=Math.cos(lookUp),nodSin=Math.sin(lookUp);
  const g=world.model(x,z,AIR+lift,true);
  const body=([u,v,d])=>[x+scale*u,AIR+rise+scale*v,z+scale*d];
  const parts={body,
    hindleg:([u,v,d])=>{
      const step=Math.sin(stride+Math.sign(u)*.7);
      return body([u,v+gait*.13*Math.max(0,step),d+gait*.29*step]);
    },
    tail:([u,v,d])=>body([-f.moonGift.side*u+gait*.13*Math.sin(stride*.5)*Math.max(0,-d-.60),v,d]),
    head:([u,v,d])=>{
      const forward=d*nodCos-v*nodSin;
      return body([u*cos+forward*sin,.50+v*nodCos+d*nodSin,.47+forward*cos-u*sin]);
    },
    foreleg:([u,v,d])=>{
      const paw=u<0?leftPaw:rightPaw;
      const lift=Math.max(0,Math.min(1,d))*(paw.y-pawHeight);
      return body([u,pawHeight+v+lift,.21+d*(paw.z-.21)]);
    }};
  for(const {points,color,lit,solid,part} of tabby){
    g.face(points.map(parts[part]),color,lit,0,solid);
  }
  return g.bounds;
}
