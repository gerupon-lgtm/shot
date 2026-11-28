// World coordinates are x (across the route), y (height), z (along the route).
export const AIR=.24;
export const EYE_OFFSET=.13;
export const NEAR=.045;
export const SKYLINE=.35;
export const DROP=(.805-SKYLINE)*EYE_OFFSET;
export const focalLength=(w,h)=>Math.min(w*.56,h*.96);
export function cockpitPoint(x,z,w,h,pilot,y=AIR){
  const focal=focalLength(w,h),d=Math.max(NEAR,z-pilot.z+EYE_OFFSET);
  return {x:w*.5+(x-pilot.x)*focal/d,y:h*SKYLINE+(h*DROP+(AIR-y)*focal)/d,s:.85/d};
}
export function projectPoint(view,x,z,w,h,pilot,y=AIR){
  const lift=y-AIR;
  if(view==='cockpit')return cockpitPoint(x,z,w,h,pilot,y);
  if(view==='flank')return {x:w*(.075+.85*z+.025*lift),y:h*(.49-.363*x-.034*z-.52*lift),s:.87+x*.07};
  if(view==='dive'){
    const near=1-z,k=.24+.84*near;
    return {x:w*(.5+x*k*.47),y:h*(.19+.73*near*(.43+.57*near))-
      lift*Math.min(w*.72,h*.91)*Math.max(.20,k),s:.44+.67*near};
  }
  return {x:w*(.5+.445*x+.048*lift),y:h*(.915-.815*z-.29*lift),s:.83};
}
function order(view,x,y,z){
  if(view==='cockpit')return z;
  if(view==='flank')return 1.43*x-y-.03*z;
  if(view==='orbit')return .108*x+.356*z-y;
  return z-.65*y;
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
    this.old=old;this.blend=blend;this.cameraZ=pilot.z-EYE_OFFSET;
    this.planes=view==='cockpit'?walls.flatMap(b=>[b.z-half,b.z+half]):[];
  }
  depth(x,y,z){
    const d=order(this.view,x,y,z);
    return this.old&&this.blend<1?d*this.blend+order(this.old,x,y,z)*(1-this.blend):d;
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
        if(this.view==='flank'?area>=0:area<=0)continue;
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
