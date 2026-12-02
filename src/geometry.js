// World coordinates are x (across the route), y (height), z (along the route).
export const AIR=.24;
export const EYE_OFFSET=.13;
export const NEAR=.045;
export const SKYLINE=.35;
export const DROP=(.805-SKYLINE)*EYE_OFFSET;
// A shorter lens includes more of the route beside the pilot, with the gun line centred.
export const focalLength=(w,h)=>Math.min(w*.56,h*.96)/1.5;
// The route fills the playable rectangle. A rigid object uses a single pixel scale on all axes.
export const modelUnit=(w,h)=>Math.min(w*.52,h*.69,355);
export const chaseZoom=z=>Math.max(.38,.56+.50*(1-z));
const sidePitch=.53,sideLift=Math.sqrt(1-sidePitch**2);
const topPitch=.94,topLift=Math.sqrt(1-topPitch**2);
export function sideViewFraction({view,old,blend}){
  if(!old)return view==='flank'?1:0;
  return (view==='flank'?blend:0)+(old==='flank'?1-blend:0);
}
export function cockpitPoint(x,z,w,h,pilot,y=AIR){
  const focal=focalLength(w,h),d=Math.max(NEAR,z-pilot.z+EYE_OFFSET);
  return {x:w*.5+(x-pilot.x)*focal/d,y:h*SKYLINE+(h*DROP+(AIR-y)*focal)/d,s:.85/d};
}
export function projectPoint(view,x,z,w,h,pilot,y=AIR){
  const lift=y-AIR;
  if(view==='cockpit')return cockpitPoint(x,z,w,h,pilot,y);
  const unit=modelUnit(w,h);
  if(view==='flank')return {x:w*(.075+.85*z),y:h*(.54+.30*x)-lift*unit*sideLift,s:.87+x*.07};
  if(view==='dive'){
    const near=1-z,k=chaseZoom(z);
    return {x:w*(.5+x*k*.47),y:h*(.19+.73*near*(.43+.57*near))-
      lift*unit*.80*k,s:k};
  }
  return {x:w*(.5+.445*x),y:h*(.915-.815*z)-lift*unit*topLift,s:.83};
}
export function equipmentButtonPosition(view,point,w,h,width,height,thumb=null){
  const margin=8,px=point.x*w,py=point.y*h,gap=point.clearance+12;
  const fit=(n,max)=>Math.max(margin,Math.min(max-margin,n));
  const left=fit(px-gap-width,w-width),right=fit(px+gap,w-width);
  const preferLeft=px-margin-width>=point.clearance*.65;
  const above=fit(Math.min(py-16,point.hitTop??py)-height-6,h-height);
  const below=fit(py+Math.max(20,point.clearance),h-height);
  const xs=preferLeft?[left,right]:[right,left];
  const first={x:xs[0],y:above};
  if(!thumb)return first;
  // A right thumb can cover the label from below even when its contact point misses the button.
  function clearance({x,y}){
    const dx=Math.max(x-thumb.x,thumb.x-x-width,0);
    const dy=Math.max(y-thumb.y,thumb.y-y-height,0);
    return Math.hypot(dx,dy);
  }
  let best=first,bestGap=clearance(first);
  for(const y of [above,below])for(const x of xs){
    const candidate={x,y},distance=clearance(candidate);
    if(distance>=36)return candidate;
    if(distance>bestGap){best=candidate;bestGap=distance;}
  }
  return best;
}
// Touch displacements are fractions of the field. Cockpit uses a relative control stick.
export function dragTarget(view,x,z,dx,dy){
  if(view==='flank')return {x:x+dy/.30,z:z+dx/.85};
  if(view!=='dive')return {x:x+dx/.445,z:z-dy/.815};
  const origin=projectPoint(view,x,z,1,1);
  const near=(Math.sqrt(Math.max(0,.43**2+4*.57*(origin.y+dy-.19)/.73))-.43)/1.14;
  const targetZ=1-near;
  return {x:(origin.x+dx-.5)/(.47*chaseZoom(targetZ)),z:targetZ};
}
function order(view,x,y,z,w,h){
  if(view==='cockpit')return z;
  const unit=modelUnit(w,h);
  if(view==='flank')return -h*.30*x/unit*sideLift/sidePitch-y*sidePitch;
  if(view==='orbit')return h*.815*z/unit*topLift/topPitch-y*topPitch;
  return -h*.73*(1-z)*(.43+.57*(1-z))/unit*.80/.60-y*.60*chaseZoom(z);
}
// Screen and depth axes come from the same camera angle. Local lengths never depend on
// how far apart two gameplay lanes happen to be on a phone or a desktop.
function modelFrame(view,cx,cz,cy,w,h,pilot){
  if(view==='cockpit')return {project:(x,z,y)=>cockpitPoint(x,z,w,h,pilot,y),depth:(x,y,z)=>z};
  const centre=projectPoint(view,cx,cz,w,h,pilot,cy),side=view==='flank';
  const scale=modelUnit(w,h)*(view==='dive'?chaseZoom(cz):1);
  const pitch=side?sidePitch:view==='dive'?.60:topPitch,lift=side?sideLift:view==='dive'?.80:topLift;
  const originDepth=order(view,cx,cy,cz,w,h);
  return {
    project(x,z,y){
      const across=side?z-cz:x-cx,along=side?cx-x:z-cz;
      return {x:centre.x+across*scale,y:centre.y-scale*(along*pitch+(y-cy)*lift),s:centre.s};
    },
    depth(x,y,z){return originDepth+((side?cx-x:z-cz)*lift-(y-cy)*pitch)*(view==='dive'?chaseZoom(cz):1);}
  };
}
function clipped(points,z,above){
  const output=[];let prev=points.at(-1),inside=above?prev[2]>=z:prev[2]<=z;
  for(const next of points){
    const keep=above?next[2]>=z:next[2]<=z;
    if(keep!==inside){
      const u=(z-prev[2])/(next[2]-prev[2]);
      output.push([prev[0]+(next[0]-prev[0])*u,prev[1]+(next[1]-prev[1])*u,z]);
    }
    if(keep)output.push(next);prev=next;inside=keep;
  }
  return output;
}
const tones=new Map();
function shade(color,light){
  let ramp=tones.get(color);
  if(!ramp){ramp=[];tones.set(color,ramp);}
  const k=Math.min(42,Math.max(10,Math.round(light*32)));
  if(!ramp[k]){
    const n=parseInt(color.slice(1),16),rgb=[n>>16,(n>>8)&255,n&255];
    ramp[k]='rgb('+rgb.map(v=>Math.min(255,Math.round(v*k/32))).join(',')+')';
  }
  return ramp[k];
}
export class World {
  constructor(c,view,pilot,w,h,project,walls=[],half=0,old=null,blend=1){
    this.c=c;this.view=view;this.w=w;this.h=h;this.project=project;this.layers=[];
    this.old=old;this.blend=blend;this.pilot=pilot;this.cameraZ=pilot.z-EYE_OFFSET;
    this.planes=view==='cockpit'?walls.flatMap(b=>{
      const depth=b.halfDepth??half;
      return [b.z-depth,b.z+depth];
    }):[];
  }
  depth(x,y,z){
    const d=order(this.view,x,y,z,this.w,this.h);
    return this.old&&this.blend<1?d*this.blend+order(this.old,x,y,z,this.w,this.h)*(1-this.blend):d;
  }
  model(x,z,y=AIR,measure=false){
    const model=Object.create(this);
    if(measure)model.bounds={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
    if(this.view==='cockpit'&&(!this.old||this.blend>=1))return model;
    const frame=v=>modelFrame(v,x,z,y,this.w,this.h,this.pilot);
    const to=frame(this.view);
    model.project=to.project;model.depth=to.depth;
    if(this.old&&this.blend<1){
      const from=frame(this.old),t=this.blend;
      model.project=(x,z,y)=>{
        const a=from.project(x,z,y),b=to.project(x,z,y);
        return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,s:a.s+(b.s-a.s)*t};
      };
      model.depth=(x,y,z)=>from.depth(x,y,z)*(1-t)+to.depth(x,y,z)*t;
    }
    return model;
  }
  // A support has one end bolted to the hull and the other to a target on the route.
  joint(hull,pod,ax,az,bx,bz){
    if(this.view==='cockpit'&&(!this.old||this.blend>=1))return this;
    const dx=bx-ax,dz=bz-az,length2=dx*dx+dz*dz;
    const along=(x,z)=>Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/length2));
    const joint=Object.create(this);
    joint.project=(x,z,y)=>{
      const u=along(x,z),a=hull.project(x,z,y),b=pod.project(x,z,y);
      return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u};
    };
    joint.depth=(x,y,z)=>{const u=along(x,z);return hull.depth(x,y,z)*(1-u)+pod.depth(x,y,z)*u;};
    return joint;
  }
  at(x,z,y,paint,bias=0){
    if(this.view==='cockpit'&&z<this.cameraZ+NEAR)return;
    let depth=this.depth(x,y,z)+bias;
    if(this.view==='cockpit'&&this.blend>=1){
      for(const plane of this.planes){
        if(z>plane)depth=Math.max(depth,plane+.00001);
        if(z<plane)depth=Math.min(depth,plane-.00001);
      }
    }
    this.layers.push({depth,paint});
  }
  breakApart(origin,u){
    for(const layer of this.layers){
      const pts=layer.screen;if(!pts)continue;
      const centre=pts.reduce((a,p)=>[a[0]+p.x,a[1]+p.y],[0,0]).map(v=>v/pts.length);
      const dx=centre[0]-origin.x,dy=centre[1]-origin.y,angle=u*Math.sin(dx*.11+dy*.07)*.56;
      const co=Math.cos(angle),si=Math.sin(angle);
      for(const p of pts){
        const x=p.x-centre[0],y=p.y-centre[1];
        p.x=centre[0]+dx*u*.62+co*x-si*y;p.y=centre[1]+dy*u*.62+si*x+co*y+u*u*this.h*.07;
      }
    }
  }
  face(points,color,lit=true,bias=0,solid=false,finish=null){
    const [a,b,c]=points,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2];
    const vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
    const normalLength=Math.hypot(nx,ny,nz)||1;
    const light=.78+.46*(-.46*nx+.72*ny-.52*nz)/normalLength;
    const fill=lit?shade(color,light):color;
    let pieces=[points];
    if(this.view==='cockpit'){
      const near=this.cameraZ+NEAR;
      if(points.every(p=>p[2]<near))return;
      if(points.some(p=>p[2]<near))pieces=[clipped(points,near,true)];
      for(const plane of this.planes){
        const next=[];
        for(const part of pieces){
          if(part.some(p=>p[2]<plane-1e-6)&&part.some(p=>p[2]>plane+1e-6))
            next.push(clipped(part,plane,false),clipped(part,plane,true));
          else next.push(part);
        }
        pieces=next;
      }
    }
    for(const part of pieces){
      if(part.length<3)continue;
      const screen=[];let depth=0,minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
      for(const [x,y,z] of part){
        const p=this.project(x,z,y);screen.push(p);depth+=this.depth(x,y,z);
        minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);
      }
      if(maxX<0||maxY<0||minX>this.w||minY>this.h)continue;
      if(solid&&this.blend>=1){
        let area=0,prev=screen.at(-1);
        for(const p of screen){area+=prev.x*p.y-prev.y*p.x;prev=p;}
        if(area<=0)continue;
      }
      if(this.bounds){
        const box=this.bounds;
        box.left=Math.min(box.left,minX);box.right=Math.max(box.right,maxX);
        box.top=Math.min(box.top,minY);box.bottom=Math.max(box.bottom,maxY);
      }
      let paint=fill;
      if(lit&&(maxX-minX)*(maxY-minY)>120){
        const c=this.c,gradient=c.createLinearGradient(minX,minY,maxX,minY+(maxY-minY)*.84);
        gradient.addColorStop(0,shade(color,light+.17));gradient.addColorStop(.42,shade(color,light+.035));
        gradient.addColorStop(.63,fill);gradient.addColorStop(1,shade(color,light-.16));paint=gradient;
      }
      const detail=finish&&part===points&&screen.length===4&&(maxX-minX)*(maxY-minY)>135;
      this.layers.push({depth:depth/part.length+bias,screen,fill:paint,finish:detail?finish:null});
    }
  }
  flush(){
    const c=this.c;this.layers.sort((a,b)=>b.depth-a.depth);
    for(const row of this.layers){
      if(row.paint){c.save();row.paint();c.restore();continue;}
      c.fillStyle=row.fill;c.beginPath();c.moveTo(row.screen[0].x,row.screen[0].y);
      for(let i=1;i<row.screen.length;i++)c.lineTo(row.screen[i].x,row.screen[i].y);
      c.closePath();c.fill();
      if(row.finish)panelDetail(c,row.screen,row.finish);
    }
  }
}
// Decals belong to the painted face, so a panel seam or porthole cannot float over another deck.
function panelDetail(c,points,finish){
  const [a,b,d,e]=points;
  const at=(u,v)=>{const ax=a.x+(e.x-a.x)*u,ay=a.y+(e.y-a.y)*u;
    return [ax+(b.x+(d.x-b.x)*u-ax)*v,ay+(b.y+(d.y-b.y)*u-ay)*v];};
  const stripe=(u0,v0,u1,v1,color)=>{
    c.beginPath();c.moveTo(...at(u0,v0));c.lineTo(...at(u1,v0));c.lineTo(...at(u1,v1));c.lineTo(...at(u0,v1));c.closePath();c.fillStyle=color;c.fill();
  };
  stripe(.02,.05,.98,.10,'#18243189');stripe(.01,.88,.99,.92,'#e4edf04d');
  if(finish==='tank'){stripe(.02,.62,.98,.69,'#e7c1949c');return;}
  stripe(.07,.20,.93,.71,'#263242a3');stripe(.085,.24,.915,.65,'#465260db');
  stripe(.095,.60,.905,.625,'#b5bcb971');
  const count=finish==='hull'?6:3;
  for(let j=0;j<count;j++){
    const u=.12+j*.76/count;
    stripe(u,.35,u+.49/count,.46,'#172331');stripe(u+.012,.365,u+.43/count,.41,finish==='hull'?'#f8cf91':'#85adb0');
  }
}
// Profiles run counterclockwise on the x/z floor, as viewed from below.
export function loft(world,bottom,top,coat,roof=coat,finish=null){
  const n=top.length;
  for(let i=0;i<n;i++){const j=(i+1)%n;world.face([bottom[i],top[i],top[j],bottom[j]],coat,true,0,true,finish);}
  world.face(top.slice().reverse(),roof,true,0,true);world.face(bottom,coat,true,0,true);
}
export function box(g,x,z,halfX,halfZ,low,high,coat,roof=coat,finish=null){
  const ring=y=>[[x-halfX,y,z-halfZ],[x+halfX,y,z-halfZ],[x+halfX,y,z+halfZ],[x-halfX,y,z+halfZ]];
  loft(g,ring(low),ring(high),coat,roof,finish);
}
export function drum(g,x,z,radius,low,high,coat,roof=coat,sides=12,topRadius=radius,finish=null){
  const ring=(r,y)=>Array.from({length:sides},(_,i)=>{const a=i*Math.PI*2/sides;return [x+Math.cos(a)*r,y,z+Math.sin(a)*r];});
  loft(g,ring(radius,low),ring(topRadius,high),coat,roof,finish);
}
