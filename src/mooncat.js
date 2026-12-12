import {SAND_PERIOD,sandStrokeTime} from './catwalk.js?v=3.12.86';
import {AIR,World} from './geometry.js?v=3.12.86';

import {moonCatPose,moonCatPaw,pawCueTime,PAW_EARLY,PAW_LATE} from './expedition.js?v=3.12.86';

// The body, forelegs and head share a forward axis but can move independently.
function buildTabby(pied=false,walking=false){
  const faces=[],tau=Math.PI*2;
  const fur=pied?'#847c6d':'#d8914f',cream=pied?'#fff9e9':'#ffe4b4';
  const stripe=pied?'#302d2c':'#945332',ink='#293340';
  let part='body';
  const identity=(x,y,z)=>[x,y,z];
  const add=(points,color,lit=true,solid=false)=>faces.push({points,color,lit,solid,part});
  function oval(x,y,z,rx,ry,rz,color,pose=identity){
    const pads=part==='foreleg',parts=pads?12:10,bands=pads?6:5,rings=[];
    const coatAt=(band,i)=>{
      if(typeof color!=='function')return color;
      const lat=Math.PI*((band+.5)/bands-.5),a=tau*(i+.5)/parts;
      return color(Math.cos(lat)*Math.cos(a),Math.sin(lat),Math.cos(lat)*Math.sin(a));
    };
    for(let j=1;j<bands;j++){
      const lat=Math.PI*(j/bands-.5);
      rings.push(Array.from({length:parts},(_,i)=>{
        const a=tau*i/parts;
        return pose(x+rx*Math.cos(lat)*Math.cos(a),y+ry*Math.sin(lat),z+rz*Math.cos(lat)*Math.sin(a));
      }));
    }
    for(let i=0;i<parts;i++){
      const k=(i+1)%parts;
      add([pose(x,y-ry,z),rings[0][i],rings[0][k]],coatAt(0,i),true,true);
      for(let j=1;j<rings.length;j++)add([rings[j-1][i],rings[j][i],rings[j][k],rings[j-1][k]],coatAt(j,i),true,true);
      add([rings.at(-1)[i],pose(x,y+ry,z),rings.at(-1)[k]],coatAt(bands-1,i),true,true);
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
    add([rings[j-1][i],rings[j-1][k],rings[j][k],rings[j][i]],j===7?(pied?stripe:cream):j%2?fur:stripe);
  }

  part='body';
  const bodyCoat=(_u,v,d)=>v<-.46&&d<.42?cream:v>.63?stripe:fur;
  oval(0,.03,.21,.46,.49,.69,pied?bodyCoat:fur);
  // Taper the tabby's markings around the back so they can also be read from above.
  const skinBack=(angle,along)=>{
    const ring=Math.sqrt(1-((along-.21)/.69)**2);
    return [.467*ring*Math.sin(angle),.03+.498*ring*Math.cos(angle),along];
  };
  if(pied){
    const back=[-.39,-.23,.02,.26,.52,.72,.84];
    for(let i=1;i<back.length;i++)for(const s of [-1,1]){
      const a=back[i-1],b=back[i];
      const width=z=>.50+.25*Math.cos(5*z);
      add([skinBack(0,a),skinBack(s*width(a),a),skinBack(s*width(b),b),skinBack(0,b)],stripe,false);
    }
  }
  for(const z of (pied?[-.22,.06,.36,.61]:[-.05,.20,.46])){
    for(const side of [-1,1]){
      const angles=pied?[.08,.45,.85,1.25,1.62]:[.07,.39,.72,1.05,1.33];
      for(let i=1;i<angles.length;i++){
        const edge=(angle,sign)=>skinBack(side*angle,z-(pied?.18:.10)*Math.sin(angle)+sign*(pied?.098:.049)*(1-angle/angles.at(-1)));
        const a=angles[i-1],b=angles[i];
        add([edge(a,-1),edge(a,1),edge(b,1),edge(b,-1)],stripe,false);
      }
    }
  }
  part='hindleg';
  if(!walking)for(const s of [-1,1]){
    oval(s*.34,-.21,.42,.26,.30,.36,fur);
    oval(s*.38,-.39,.50,.17,.16,.23,cream);
  }
  part='body';
  oval(0,.11,-.27,pied?.414:.38,pied?.45:.40,pied?.43:.35,cream);

  // Rotate the original sculpt so the neck leads and the curled tail trails the ship.
  for(const face of faces)face.points=face.points.map(([x,y,z])=>[-x,y,-z]);
  if(walking){
    for(const side of [-1,1])for(const fore of [false,true]){
      part=fore?'foreleg':'hindleg';
      const x=side*(fore?.25:.29),z=fore?.34:-.43;
      oval(x,-.23,z,.145,.25,.16,fur);
      oval(x,-.48,z,.10,.19,.11,cream);
      oval(x,-.65,z+.05,.12,.085,.155,cream);
    }
  }else for(const side of [-1,1]){
    part='foreleg';
    const {x}=moonCatPaw(side,{reach:1});
    oval(x,.06,.40,.14,.15,.43,fur);
    oval(x,0,.80,.16,.14,.20,cream);
  }

  if(pied){
    part='body';
    // A slanted neckband wraps down over the white bib. The bell hangs at the front.
    const collar=(i,h)=>{const a=tau*i/16;return [.405*Math.cos(a),.27-.16*Math.sin(a)+h,.37+.38*Math.sin(a)];};
    for(let i=0;i<16;i++)add([collar(i,0),collar(i+1,0),collar(i+1,.088),collar(i,.088)],'#b73e39',false);
    oval(0,.066,.756,.074,.076,.052,'#dfcb9e');
  }
  part='head';
  const head=(x,y,z)=>[-x,y*.90-z*.436,-y*.436-z*.90];
  const headCoat=(u,v,d)=>v<-.18&&d<.15?cream:v>.44&&Math.abs(u)<.4?stripe:fur;
  oval(0,0,0,.57,.46,.44,pied?headCoat:fur,head);
  function patch(points,color){add(points.map(p=>head(...p)),color,false);}
  for(const s of [-1,1]){
    const tip=[s*.50,.76,.07],outer=[s*.55,.16,-.11],inner=[s*.17,.31,-.22],back=[s*.38,.20,.24];
    patch([outer,inner,tip],pied?'#ac9a7e':'#e9a863');patch([outer,tip,back],stripe);patch([inner,back,tip],fur);
    patch([[s*.46,.62,.012],[s*.46,.26,-.14],[s*.255,.32,-.197]],'#f1a29a');
  }
  // Markings hug the ellipsoidal face instead of turning to face the camera.
  const skin=(u,v)=>head(.57*u,.46*v,-.45*Math.sqrt(Math.max(.018,1-u*u-v*v)));
  function mark(points,color){add(points.map(([u,v])=>skin(u,v)),color,false);}
  if(pied){
    mark([[-.19,-.30],[-.13,.08],[.025,.57],[.12,.32],[.13,.08],[.22,-.30]],cream);
    for(const s of [-1,1])mark([[s*.92,-.09],[s*.80,-.22],[s*.46,-.26],[s*.57,-.17]],stripe);
  }
  for(const s of [-1,1]){
    mark([[s*.72,.15],[s*.52,.29],[s*.25,.16],[s*.38,-.007],[s*.60,.018]],ink);
    mark([[s*.63,.13],[s*.48,.195],[s*.34,.13],[s*.45,.047],[s*.56,.06]],pied?'#b3cb83':'#abd9a9');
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
const tabbyWhite=buildTabby(true);
const walkingTabby=buildTabby(true,true);
// Reuse the moon tower cat, seen from the front on the far side of the planet.
const greeting=tabbyWhite.filter(face=>face.part==='head'||face.part==='foreleg');
export function drawReturningCat(c,w,h,t,horizon){
  const age=t%11;
  if(age<2||age>9.4)return;
  const smooth=x=>{const p=Math.min(1,Math.max(0,x));return p*p*(3-2*p);};
  const peek=smooth((age-2)/1.40)*smooth((9.4-age)/1.20);
  const look=smooth((age-3.5)/.85)*smooth((7.75-age)/1.1);
  const wave=smooth((age-4.4)/.52)*smooth((7-age)/.54);
  const size=Math.min(w*.183,h*.15),x=.73*w,y=horizon(.73);
  const g=new World(c,'flank',{z:0},w,h,(u,d,v)=>({x:x+u*size,y:y-v*size}));
  g.depth=(u,v,d)=>d;
  const height=-.89+1.215*peek+.025*Math.sin(t*3.1);
  const pitch=-.42+.15*look,yaw=.10+.24*look,tilt=.12*look+.04*Math.sin(t*2.5);
  const cp=Math.cos(pitch),sp=Math.sin(pitch),cy=Math.cos(yaw),sy=Math.sin(yaw);
  const cr=Math.cos(tilt),sr=Math.sin(tilt);
  const head=([u,v,d])=>{
    const up=v*cp+d*sp,forward=d*cp-v*sp,across=-u*cy-forward*sy;
    return [across*cr-up*sr,height+across*sr+up*cr,u*sy-forward*cy];
  };
  // The chin is hidden by the same curved rim the paws hold on to.
  function clipRim(overlap){
    c.beginPath();c.moveTo(0,0);c.lineTo(w,0);
    for(let i=64;i>=0;i--)c.lineTo(w*i/64,horizon(i/64)+overlap);
    c.closePath();c.clip();
  }
  c.save();clipRim(0);
  for(const face of greeting)if(face.part==='head'){
    g.face(face.points.map(head),face.color,face.lit,0,face.solid);
  }
  g.flush();g.layers.length=0;c.restore();

  for(const side of [-1,1]){
    const grab=smooth((age-2.34-side*.10)/.32)*smooth((8.97-age+side*.08)/.32);
    if(!grab)continue;
    const lift=side===1?wave:0,angle=1.5*lift;
    const swing=lift*(.48+.23*Math.sin((age-4.95)*7.6));
    const ca=Math.cos(angle),sa=Math.sin(angle),cs=Math.cos(swing),ss=Math.sin(swing);
    const base=side*.42-.075*lift,rim=(y-horizon((x+base*size)/w))/size;
    const paw=([u,v,d])=>{
      const length=d-.10,high=length*sa+v*ca,across=-u-base;
      return [base+grab*(across*cs+high*ss),rim+grab*(high*cs-across*ss-.065*lift),v*sa-length*ca];
    };
    c.save();clipRim(.18*size*(1-lift));
    for(const face of greeting)if(face.part==='foreleg'&&face.points[0][0]*side<0){
      g.face(face.points.map(paw),face.color,face.lit,0,face.solid);
    }
    g.flush();g.layers.length=0;c.restore();
    if(lift>.45){
      const [u,v]=paw([-.42,0,.8]);
      c.save();c.translate(x+u*size,y-v*size);c.rotate(swing);
      c.scale(size,size*smooth((lift-.45)/.55));c.fillStyle='#de9189';
      for(const [a,b,r] of [[0,.035,.067],[-.082,-.04,.029],[0,-.081,.034],[.082,-.04,.029]]){
        c.beginPath();c.arc(a,b,r,0,2*Math.PI);c.fill();
      }
      c.restore();
    }
  }
}

// A four-point glint reads differently from a round projectile, even on a small display.
function pawGlint(c,x,y,r){
  c.beginPath();
  c.moveTo(x,y-r);
  for(const sign of [1,-1]){
    c.quadraticCurveTo(x+sign*.12*r,y-sign*.16*r,x+sign*.8*r,y);
    c.quadraticCurveTo(x+sign*.12*r,y+sign*.16*r,x,y+sign*r);
  }
  c.closePath();c.fillStyle='#ffffe8';c.fill();
}
function lightPaws(g,pose,paws,f){
  const gift=f.moonGift,dt=f.t-pawCueTime(gift),lead=PAW_EARLY;
  if(!Number.isFinite(dt)||dt<-lead||dt>PAW_LATE||!g.at)return;
  const fade=gift.pawFiredAt==null?1:1-(f.t-gift.pawFiredAt)/.13;
  if(fade<=0)return;
  const peak=Math.max(0,1-Math.abs(dt)/.27);
  const alpha=Math.min(1,(dt+lead)/.08,(PAW_LATE-dt)/.11,fade)*(.64+.36*peak);
  const size=(gift.largeCat?8:4.5)*(1+.45*peak);
  for(const paw of paws){
    const x=pose.x+pose.scale*paw.x,y=AIR+pose.rise+pose.scale*paw.y,z=pose.z+pose.scale*paw.z;
    // Use the same rigid projection as the paw and beam, also during a camera change.
    g.at(x,z,y,()=>{
      const c=g.c,p=g.project(x,z,y),r=size*1.85;
      const halo=c.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
      halo.addColorStop(0,'#fff9c9');halo.addColorStop(.42,'#ffcc639c');halo.addColorStop(1,'#ffae3600');
      c.globalAlpha*=alpha;c.fillStyle=halo;c.fillRect(p.x-r,p.y-r,2*r,2*r);
      pawGlint(c,p.x,p.y,size);
    },-pose.scale*1.5);
  }
}

// Keep the hit radius legible. The central pad and toes are translucent.
export function drawPawRing(c,p,r,age){
  if(!(r>0))return;
  const tau=2*Math.PI,pop=Math.max(0,1-age/.15);
  c.save();c.translate(p.x,p.y);
  c.beginPath();c.arc(0,0,r,0,tau);
  c.lineWidth=Math.min(4,r*.19);c.strokeStyle='#ffe49952';c.stroke();
  c.lineWidth=Math.min(1.8,r*.075);c.strokeStyle='#fff1b8';c.stroke();
  const spin=age*3-.8;
  for(const side of [-1,1])pawGlint(c,side*r*Math.cos(spin),side*r*Math.sin(spin),Math.min(5,.19*r));
  const k=r*(1-.26*pop*pop);
  c.scale(k,k);c.beginPath();
  c.moveTo(0,.56);
  c.bezierCurveTo(-.17,.56,-.42,.78,-.50,.49);
  c.bezierCurveTo(-.57,.28,-.34,.21,-.25,.04);
  c.bezierCurveTo(-.14,-.14,.14,-.14,.25,.04);
  c.bezierCurveTo(.34,.21,.57,.28,.50,.49);
  c.bezierCurveTo(.42,.78,.17,.56,0,.56);
  c.closePath();
  const toe=(x,y,width,height,angle)=>{
    c.moveTo(x+width*Math.cos(angle),y+width*Math.sin(angle));
    c.ellipse(x,y,width,height,angle,0,tau);
  };
  for(const s of [-1,1]){
    toe(s*.23,-.52,.163,.23,s*.16);
    toe(s*.59,-.19,.14,.20,s*.48);
  }
  c.fillStyle='#ff8fa57a';c.fill();c.lineWidth=Math.min(.072,2/k);
  c.strokeStyle='#ffe1d9';c.stroke();c.restore();
}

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
  const coat=f.moonGift.coat==='tabbyWhite'?tabbyWhite:tabby;
  for(const {points,color,lit,solid,part} of coat){
    g.face(points.map(parts[part]),color,lit,0,solid);
  }
  lightPaws(g,pose,[leftPaw,rightPaw],f);
  return g.bounds;
}

// A little fan of grains lifts at the end of each backward scrape.
function drawScrapedSand(g,point,elapsed,pawSide,eager=false){
  if(elapsed<0||elapsed>.64)return;
  const count=eager?17:11;
  for(let i=0;i<count;i++){
    const u=(elapsed-(i%4)*.025)/.54;
    if(u<0||u>=1)continue;
    const across=pawSide*(eager?.41+.38*u:.28)+(i%5-2)*.13*u;
    const back=.48-(1.0+(i%4)*.24)*(eager?1.55:1)*u;
    const y=-.68+(.28+(i%3)*.15)*(eager?1.45:1)*4*u*(1-u);
    const r=(.036+(i%3)*.016)*(eager?1.18:1)*(1-.6*u);
    g.face([point(across-r,y,back),point(across+r,y,back+.02),
      point(across,y+r*1.4,back-r)],i%3===0?'#b39c7a':'#dac7a0',false);
  }
}
export function drawWalkingCat(world,pose){
  if(!pose)return;
  const {x,z,scale,heading,stride,gait,bow,scratch,tap,pawSide,anchor,blend}=pose;
  // When flying over the cat, it passes below the cockpit's field of view.
  const forward=Math.max(0,Math.min(1,(z-world.cameraZ-.25)/.24));
  const visibility=view=>view==='cockpit'?forward:1;
  const cameraAlpha=world.old?visibility(world.old)*(1-world.blend)+visibility(world.view)*world.blend:visibility(world.view);
  if(cameraAlpha<=0)return;
  const cos=Math.cos(heading),sin=Math.sin(heading),height=pose.altitude+scale*.73;
  // At contact the cat and the object use one projection for all four cameras.
  const g=anchor?world.model(x+(anchor.x-x)*blend,z+(anchor.z-z)*blend,height+(pose.anchorY-height)*blend,true)
    :world.model(x,z,height);
  const point=(u,v,d)=>[x+scale*(u*cos+d*sin),height+scale*v,z+scale*(d*cos-u*sin)];
  const shadow=Array.from({length:18},(_,i)=>{
    const a=i*2*Math.PI/18;return point(.48*Math.cos(a),-.73,.97*Math.sin(a));
  });
  g.face(shadow,'#0a111c66',false);
  const eager=pose.eager,think=eager?.think??0;
  const lean=eager?scratch*(1-think):0;
  const bob=.025*gait*Math.cos(2*stride)+(eager ? .05*(eager.left.lift+eager.right.lift) : 0);
  const pitch=-.30*bow-.15*lean+.54*think;
  const pitchCos=Math.cos(pitch),pitchSin=Math.sin(pitch);
  const yaw=.38*think*pawSide,roll=.26*think*pawSide;
  const yawCos=Math.cos(yaw),yawSin=Math.sin(yaw),rollCos=Math.cos(roll),rollSin=Math.sin(roll);
  const scrapeTime=eager?-1:sandStrokeTime(pose.dustAge+.39);
  const sweep=scrapeTime<0?0:scratch*Math.sin(2*Math.PI*scrapeTime/SAND_PERIOD);
  if(eager){
    for(const {age,side} of eager.sprays)drawScrapedSand(g,point,age,side,true);
  }else if(scratch)drawScrapedSand(g,point,sandStrokeTime(pose.dustAge),pawSide);
  function leg([u,v,d],fore){
    const pivot=fore?.34:-.43,phase=stride+(u<0?Math.PI:0)+(fore?0:1.65);
    const working=fore&&Math.sign(u)===pawSide;
    const angle=.49*gait*Math.sin(phase)+(working?.89*sweep-1.86*tap:0);
    const co=Math.cos(angle),si=Math.sin(angle);
    const dy=v+.08,dz=d-pivot;
    const walkLift=.055*gait*Math.max(0,-Math.cos(phase));
    if(eager&&fore){
      const paw=u<0?eager.left:eager.right;
      const foot=Math.max(0,Math.min(1,-dy/.57));
      return point(u+Math.sign(u)*.16*foot*scratch,
        -.08+dy*co-dz*si+walkLift+paw.lift*foot-.10*lean*(1-foot),
        pivot+dy*si+dz*co+paw.reach*foot);
    }
    return point(u,-.08+dy*co-dz*si+walkLift,pivot+dy*si+dz*co);
  }
  const parts={
    body:([u,v,d])=>point(u,v+bob-.18*d*lean,d),
    head:([u,v,d])=>{
      const forward=d*pitchCos-v*pitchSin,up=v*pitchCos+d*pitchSin;
      const across=u*rollCos-up*rollSin;
      return point(across*yawCos+forward*yawSin,
        up*rollCos+u*rollSin+.43+bob-.10*bow-.08*lean+.22*think,
        .50+forward*yawCos-across*yawSin+.025*gait*Math.sin(stride));
    },
    tail:([u,v,d])=>point(u+.13*Math.sin(stride*.5)*Math.max(0,-d-.55),v+bob,d),
    foreleg:p=>leg(p,true),hindleg:p=>leg(p,false)
  };
  for(const {points,color,lit,solid,part} of walkingTabby)g.face(points.map(parts[part]),color,lit,0,solid);
  // Keep an opaque cat in the depth pass with moving objects such as the train.
  if(anchor&&blend>.5&&pose.alpha*cameraAlpha>.999)return g.bounds;
  // Remaining ground scenes sit behind gameplay objects.
  const c=world.c;c.save();c.globalAlpha*=pose.alpha*cameraAlpha;
  world.flush();world.layers.length=0;c.restore();
}
