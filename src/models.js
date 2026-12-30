import {dishReaction} from './catwalk.js?v=3.14.0';
import {FLIGHT_EDGE,RELAY_HALF,RELAY_INLET,MOON_EDGE} from './gates.js?v=3.14.0';
import {AIR,box,drum,loft,sideViewFraction} from './geometry.js?v=3.14.0';
import {WALL_HALF_DEPTH,EFFECT_TIME,TRAIN_VENT_OFFSET} from './flight.js?v=3.14.0';
import {railGroundDistance,sceneryTime} from './landscape.js?v=3.14.0';
import {COMMANDER_HULL,ESCORT_BERTHS,ESCORT_LAUNCH_Z,ESCORT_FORM_TIME,tideExitZ} from './campaign.js?v=3.14.0';
import {sigil} from './spectacle.js?v=3.14.0';

const turn=2*Math.PI;
function front(g,x0,x1,lo,hi,z,ink,bias=-.0002){
  g.face([[x0,lo,z],[x0,hi,z],[x1,hi,z],[x1,lo,z]],ink,false,bias);
}
function shadow(g,x,z,rx,rz){
  for(const k of [1.16,1,.84]){
    const ring=Array.from({length:16},(_,i)=>{const a=i*turn/16;return [x+.022+rx*k*Math.cos(a),.001,z+.018+rz*k*Math.sin(a)];});
    g.face(ring,'#09121e27',false,.025);
  }
}
function capPlate(g,x,z,sx,sz,y,ink){
  const tip=Math.min(sx,sz)*.33;
  g.face([[x-sx+tip,y,z-sz],[x-sx,y,z-sz+tip],[x-sx,y,z+sz-tip],[x-sx+tip,y,z+sz],
    [x+sx-tip,y,z+sz],[x+sx,y,z+sz-tip],[x+sx,y,z-sz+tip],[x+sx-tip,y,z-sz]],ink,false,-.002);
}
const WALL_SECTION_TOP=.39;
export function bulkhead(world,b){
  // Side looks across the room. Show a shallow slice ending at the actual flight plane.
  // Keeping the floor-to-roof height here would hide part of the opening behind its near panel.
  const slice=sideViewFraction(world);
  const g=slice?{
    view:world.view,
    face(points,...surface){
      world.face(points.map(([x,y,z])=>{
        const cut=AIR+(Math.min(y,WALL_SECTION_TOP+.04)-WALL_SECTION_TOP)*.16;
        return [x,y+(cut-y)*slice,z];
      }),...surface);
    }
  }:world;
  if(b.halfWidth!==undefined){
    // Short faces preserve the drawing order as the cockpit moves alongside the wall.
    const count=Math.ceil(b.halfDepth*2/.085);
    const length=b.halfDepth*2/count;
    const top=g.view==='cockpit'?1.12:WALL_SECTION_TOP;
    for(let i=0;i<count;i++){
      const z=b.z-b.halfDepth+(i+.5)*length;
      box(g,b.x,z,b.halfWidth,length/2,0,top,'#586571','#a97e66','hull');
      const low=g.view==='cockpit'?.365:top+.002,high=low+.025;
      for(const side of [-1,1]){
        const x=b.x+side*(b.halfWidth+.001);
        g.face([[x,low,z-length*.42],[x,high,z-length*.42],
          [x,high,z+length*.42],[x,low,z+length*.42]],'#f1b976',false,-.0007);
      }
    }
    return;
  }
  const half=b.width/2,left=b.gap-half,right=b.gap+half;
  const z=b.z,d=WALL_HALF_DEPTH,near=z-d,far=z+d;
  const inside=g.view==='cockpit',top=inside?3.7:WALL_SECTION_TOP,end=inside?9:1.13;
  for(const side of [-1,1]){
    const edge=side<0?left:right;
    // The long outer panels close the entire foundry. The overhead views section the upper decks.
    let from=edge;
    while(Math.abs(from)<end-.001){
      // The opening may lie entirely on one side of the centre line.
      const next=side<0?Math.max(-end,from-(Math.abs(from)>1.6?3:.30)):
        Math.min(end,from+(Math.abs(from)>1.6?3:.30));
      const a=Math.min(from,next),c=Math.max(from,next),middle=(a+c)/2;
      box(g,middle,z,(c-a)/2,d,0,top,'#586571','#8295a1');
      if(!inside){
        const cap=top+.0005;
        g.face([[a,cap,near],[a,cap,far],[c,cap,far],[c,cap,near]],'#a97e66',false,-.002);
        for(let u=a+.012;u<c-.057;u+=.075){
          g.face([[u,cap,near],[u+.029,cap,near],[u+.055,cap,far],[u+.026,cap,far]],'#423d45',false,-.003);
        }
      }
      const s=near-.001;
      front(g,a+.009,c-.009,.018,.126,s,'#303e49');
      front(g,a+.018,c-.018,.145,.302,s,'#697987');
      front(g,a+.014,c-.014,.155,.178,s,'#bb8460');
      for(let j=a+.035;j<c-.04;j+=.09){
        g.face([[j,.155,s],[j+.020,.155,s],[j+.041,.178,s],[j+.021,.178,s]],'#352e32',false,-.0005);
      }
      front(g,a+.02,c-.02,.327,.350,s,'#36434c');
      if(inside){
        front(g,a+.012,c-.012,.40,.67,s,'#4d5c6a');front(g,a+.02,c-.02,.43,.452,s,'#778690');
        front(g,a+.01,a+.025,.08,1.32,s,'#354552');
        front(g,a+.035,a+.081,.56,.572,s,'#edaa69');
      }
      from=next;
    }
    const jamb=edge+side*.019;
    box(g,jamb,z,.019,d+.004,0,inside?.74:top+.016,'#273c43','#abc6bb');
    for(let i=0;i<(inside?7:4);i++){
      const y=.018+i*.098;
      front(g,jamb-.009,jamb+.009,y,y+.073,near-.005,'#a5ffe1');
      g.face([[edge,y,near],[edge,y+.073,near],[edge,y+.073,far],[edge,y,far]],'#61c8ae',false,-.001);
    }
  }
  if(inside){
    box(g,b.gap,z,half+.001,d,.74,top,'#485868','#697d87');
    front(g,left,right,.739,.759,near-.001,'#8bbeb3');
    for(let j=-2;j<=2;j++)front(g,b.gap+j*.103-.025,b.gap+j*.103+.025,.762,.772,near-.002,'#a7ffdb');
  }
}

function gunMount(g,x,z,base,angle,scale){
  drum(g,x,z,.075*scale,base,base+.049*scale,'#526076','#82949e',10,.060*scale);
  const c=Math.cos(angle),s=Math.sin(angle);
  const vertex=(u,y,v)=>[x+(u*c+v*s)*scale,base+y*scale,z+(-u*s+v*c)*scale];
  for(const u of [-.031,.031]){
    const section=y=>[[u-.013,y,.018],[u+.013,y,.018],[u+.013,y,.16],[u-.013,y,.16]].map(p=>vertex(...p));
    loft(g,section(.028),section(.052),'#899798','#b9c1b2');
    const tip=[vertex(u-.014,.027,.16),vertex(u+.014,.027,.16),vertex(u+.014,.053,.16),vertex(u-.014,.053,.16)];
    g.face(tip,'#273746',false,-.001);
  }
}
function dish(g,x,z,time,signal,nudge){
  const az=time*1.10+nudge,ca=Math.cos(az),sa=Math.sin(az),base=.159;
  function vertex(a,r){
    const u=Math.cos(a)*r,v=Math.sin(a)*r,depth=.034*(r/.108)**2;
    return [x+ca*u+sa*(depth*.82-v*.57),base+v*.82+depth*.57,z-sa*u+ca*(depth*.82-v*.57)];
  }
  const vertex0=vertex(0,0);
  for(let i=0;i<16;i++){
    const a=turn*i/16,b=turn*(i+1)/16,rim=vertex(a,.108),tip=vertex(b,.108);
    g.face([vertex0,vertex(a,.067),vertex(b,.067)],i%2?'#8099a0':'#6d8792');
    g.face([vertex(a,.067),rim,tip,vertex(b,.067)],i%2?'#b0c1bb':'#97adb0');
    g.face([rim,tip,vertex(b,.102),vertex(a,.102)],'#d9e2ce',false,-.001);
  }
  const pole=[x+sa*.073,base+.051,z+ca*.073];
  for(const a of [.6,2.6,4.7]){
    const p=vertex(a,.095),q=vertex(a+.045,.095);
    g.face([p,q,pole],'#e6cf9b',false,-.002);
  }
  drum(g,pole[0],pole[2],.009,pole[1]-.008,pole[1]+.008,signal,signal,6);
}
export function hasInstallationLabel(site){
  return site.hp>0&&(site.kind==='radar'||site.supply||site.kind==='relay'&&site.revealed);
}
export function installation(world,f,site){
  const {x,z,kind}=site;
  const g=world.model(x,z,0,hasInstallationLabel(site));
  if(kind==='relay'&&!site.revealed){
    if(z>f.p.z&&Math.abs(f.p.x-x)<.29&&z-f.p.z<.45){
      const glow=Math.sin(f.t*16)>0?'#b6ffe3':'#31565c';
      capPlate(g,x,z,.050,.004,.009,glow);
    }
    return g;
  }
  shadow(g,x,z,.148,.112);
  const pad=[[-.118,-.063],[-.096,-.084],[.091,-.084],[.118,-.057],
    [.118,.060],[.095,.083],[-.094,.083],[-.118,.061]];
  hull(g,x,z,pad,0,.018,'#343f4c','#65747a',.96);
  capPlate(g,x,z,.092,.064,.019,'#394a52');
  for(const side of [-1,1]){
    capPlate(g,x+side*.096,z-.040,.006,.014,.020,'#d7ae71');
    capPlate(g,x+side*.096,z+.035,.006,.009,.020,'#a7ccc7');
  }
  if(site.hp<=0){
    drum(g,x,z,.072,.016,.025,'#443c3b','#242b2e',9,.056);
    box(g,x-.048,z+.021,.016,.019,.016,.047,'#685351');return g;
  }
  if(kind==='radar'){
    box(g,x,z,.080,.056,.016,.072,'#586b78','#adbdb7','base');
    for(const side of [-1,1])box(g,x+side*.088,z,.010,.051,.015,.045,'#a38d74');
    front(g,x-.050,x+.050,.036,.053,z-.057,'#8ac9c7');
    drum(g,x,z,.041,.072,.139,'#485c69','#9aa6a0',8,.023);
    dish(g,x,z,f.t,site.sent?'#7f939d':'#ffd381',dishReaction(f,site));
  }else if(kind==='hangar'){
    box(g,x,z,.098,.066,.016,.080,'#4d6c74','#a7c1bc');
    front(g,x-.060,x+.060,.024,.064,z-.067,'#28404b');
    capPlate(g,x,z,.060,.012,.081,'#b2efd3');
    capPlate(g,x,z,.012,.045,.081,'#b2efd3');
  }else if(kind==='relay'){
    drum(g,x,z,.037,.016,.147,'#2f6972','#aeffe1',8,.028);
    capPlate(g,x,z,.051,.008,.129,'#83fed2');
  }else if(kind==='fuel'){
    for(const side of [-1,1]){
      const cx=x+side*.047;
      drum(g,cx,z,.042,.016,.110,'#ad7655','#d9b38b',14,.042,'tank');
      drum(g,cx,z,.044,.044,.052,'#6e625c','#83807a',14);
      drum(g,cx,z,.043,.104,.131,'#d6a77a','#edd3a1',14,.019);
    }
  }else{
    drum(g,x,z,.082,.016,.077,'#607a78','#99aaa0',8,.071);
    gunMount(g,x,z,.077,Math.atan2(f.p.x-x,f.p.z-z),.83);
  }
  return g;
}
function hull(g,x,z,outline,bottom,top,coat,roof,taper=.84,finish=null){
  const base=outline.map(([u,v])=>[x+u,bottom,z+v]);
  const deck=outline.map(([u,v])=>[x+u*taper,top,z+v*taper]);loft(g,base,deck,coat,roof,finish);
}
function cruiser(g,b,z){
  const x=b.x;
  for(const side of [-1,1]){
    const points=[[.06,-.142],[.39,-.162],[.68,-.098],[1.12,-.139],[1.29,-.071],[1.15,.105],[.71,.195],[.36,.226],[.08,.149]];
    const wing=points.map(([u,v])=>[side*u,v]);if(side<0)wing.reverse();
    hull(g,x,z,wing,AIR-.092,AIR+.063,'#545870','#91a1b1',.94,'hull');
    for(let i=0;i<6;i++){
      const px=x+side*(.34+i*.137),pz=z+.006+.017*Math.sin(i*2);
      capPlate(g,px,pz,.056,.071,AIR+.065,'#657584');
      capPlate(g,px,pz,.047,.059,AIR+.067,i%2?'#94a2a8':'#85949f');
      capPlate(g,px,pz-.035,.037,.004,AIR+.068,'#465666');
      capPlate(g,px,pz+.034,.027,.004,AIR+.069,i%2?'#bcd7c9':'#dfa86a');
    }
    for(let i=0;i<8;i++){
      const px=x+side*(.34+.099*i),pz=z-.127+.025*Math.sin(i*.7);
      box(g,px,pz,.026,.010,AIR-.044,AIR-.027,'#f0b573','#ffd298');
    }
    const pod=x+side*.81;
    hull(g,pod,z+.045,[[-.22,-.090],[.14,-.09],[.20,-.03],[.14,.12],[-.14,.14],[-.20,.07]],AIR+.045,AIR+.113,'#4b5b70','#8493a1');
    for(let i=0;i<4;i++)box(g,pod+(i-1.5)*.058,z+.053,.013,.060,AIR+.110,AIR+.12,'#455262','#4a6075');
  }
  hull(g,x,z,[[-.12,-.24],[.12,-.24],[.24,-.07],[.24,.18],[.105,.31],[-.105,.31],[-.24,.18],[-.24,-.07]],AIR-.114,AIR+.13,'#4c5e76','#a4b1ba',.84,'hull');
  box(g,x,z+.088,.135,.083,AIR+.13,AIR+.204,'#62758a','#bfc6c3');
  front(g,x-.109,x+.109,AIR+.157,AIR+.180,z+.004,'#85cfda');
  box(g,x,z+.12,.075,.061,AIR+.204,AIR+.242,'#586478','#9baab2');
  for(let i=-3;i<=3;i++)front(g,x+i*.030-.008,x+i*.030+.008,AIR+.153,AIR+.183,z+.003,'#293e53');
  for(const side of [-1,1]){
    const cx=x+side*.15;
    box(g,cx,z-.09,.038,.087,AIR+.098,AIR+.149,'#4a5b71','#9daab1');
    for(let i=0;i<4;i++)capPlate(g,cx,z-.142+i*.031,.026,.006,AIR+.15,'#435563');
  }
  const near=z-.245;
  for(let i=-2;i<=2;i++){
    const ax=x+i*.039;
    front(g,ax-.014,ax+.014,AIR-.078,AIR+.052,near,'#2a3a4b');
    front(g,ax-.006,ax+.006,AIR-.047,AIR+.036,near-.001,b.open?'#ffd786':'#71969e');
  }
}
function carrierRing(g,b,z,time){
  const radii=[1.18,.85,.53],levels=[-.052,.036,.106],counts=[22,18,14];
  for(let ring=0;ring<3;ring++){
    const gone=b.nodes[ring].dead,age=gone?time-(b.nodes[ring].shatteredAt??time):0;
    if(gone&&age>1.25)continue;
    const outer=radii[ring],inner=outer-(ring===2?.23:.27),n=counts[ring];
    for(let j=0;j<n;j++){
      const a=turn*j/n+time*[.068,-.108,.14][ring]+.008,end=a+turn/n-.023,mid=(a+end)*.5;
      const lift=AIR+levels[ring]+(gone?age*.32*Math.sin(j*3):0);
      const dx=gone?Math.cos(mid)*age*.72:0,dz=gone?Math.sin(mid)*age*.33:0;
      const pt=(ang,r,y)=>[b.x+dx+r*Math.cos(ang),y+.17*r*Math.sin(ang),z+dz+.62*r*Math.sin(ang)];
      const section=(y,rin,rout)=>[pt(a,rin,y),pt(a,rout,y),pt(end,rout,y),pt(end,rin,y)];
      const top=lift+.096,bottom=lift-.071,bevel=lift+.065;
      loft(g,section(bottom,inner+.012,outer-.015),section(bevel,inner,outer),gone?'#4f4a55':'#655d71','#80868a');
      loft(g,section(bevel,inner,outer),section(top,inner+.014,outer-.027),'#b5aea9',ring===1?'#adb7bd':'#bbac9d');
      g.face([pt(a+.022,inner+.042,top+.002),pt(end-.022,inner+.042,top+.002),pt(end-.022,outer-.041,top+.002),pt(a+.022,outer-.041,top+.002)],'#536172',false,-.002);
      for(let k=0;k<3;k++){
        const aa=a+.042+k*(end-a)*.25;
        g.face([pt(aa,inner+.067,top+.004),pt(aa+.026,inner+.067,top+.004),pt(aa+.037,outer-.066,top+.004),pt(aa+.010,outer-.060,top+.004)],'#8a9aa2',false,-.003);
      }
      // Recessed service bays lie on the chord of the vertical armour face.
      const fascia=(u,y)=>{const l=pt(a,outer,y),r=pt(end,outer,y);return l.map((v,k)=>v+(r[k]-v)*u);};
      const bay=(l,r,y0,y1,color,bias)=>g.face([fascia(l,y0),fascia(l,y1),fascia(r,y1),fascia(r,y0)],color,false,bias);
      bay(.10,.90,lift-.045,lift+.045,'#293344',-.002);
      bay(.15,.85,lift+.031,lift+.038,'#c0b1a0',-.003);
      for(let k=0;k<2;k++){
        const u=.22+k*.36;
        bay(u,u+.17,lift-.009,lift+.009,ring===1?'#8ee2d8':'#ffcb83',-.004);
      }
    }
  }
  drum(g,b.x,z,.29,AIR-.083,AIR+.112,'#474c61','#9095a2',12,.252,'hull');
  drum(g,b.x,z,.15,AIR+.112,AIR+.204,'#746273','#aaa8ad',10,.075);
}
export function mothership(world,b,time,escape=0){
  const z=b.z+escape*escape*.57;
  const g=world.model(b.x,z);
  shadow(g,b.x,z+.08,b.ringed?.91:1.04,b.ringed?.28:.23);
  if(b.ringed)carrierRing(g,b,z+.34,time);else cruiser(g,b,z+.21);
  for(const node of b.nodes){
    if(node.dead)continue;
    const startX=b.x+node.dx*.86,startZ=z+.075,endX=b.x+node.dx,endZ=z+node.dz;
    const dx=endX-startX,dz=endZ-startZ,len=Math.hypot(dx,dz)||1;
    const link=world.joint(g,world.model(endX,endZ),startX,startZ,endX,endZ);
    const pt=(u,side,y)=>[startX+u*dx-side*dz/len,y,startZ+u*dz+side*dx/len];
    const rib=y=>[pt(0,-.050,y),pt(1,-.028,y),pt(1,.028,y),pt(0,.050,y)];
    loft(link,rib(AIR-.046),rib(AIR-.008),'#364357','#62727e');
    for(const u of [.13,.38,.63]){
      link.face([pt(u,-.027,AIR-.007),pt(u+.12,-.024,AIR-.007),pt(u+.12,.024,AIR-.007),pt(u,.027,AIR-.007)],'#344650',false,-.004);
      link.face([pt(u+.02,-.014,AIR-.006),pt(u+.06,-.014,AIR-.006),pt(u+.06,.014,AIR-.006),pt(u+.02,.014,AIR-.006)],
        node.order===b.nodeIndex?'#efba78':'#86a4a9',false,-.006);
    }
  }
  port(g,b.x,z-.044,AIR,.092,b.open,time);
}
function port(g,x,z,y,r,open,t){
  const pt=(i,radius,depth)=>{const a=turn*i/12;return [x+radius*Math.cos(a),y+radius*Math.sin(a),z+depth];};
  const inner=open?.66:.24;
  for(let j=0;j<12;j++){
    g.face([pt(j,r*.87,.034),pt(j+1,r*.87,.034),pt(j+1,r,0),pt(j,r,0)],'#687b89');
    g.face([pt(j,r,0),pt(j+1,r,0),pt(j+1,r*inner,-.007),pt(j,r*inner,-.007)],j%2?'#445463':'#7c8991');
  }
  const points=Array.from({length:12},(_,j)=>pt(j,r*inner,-.008));
  g.face(points,open?'#ffc17b':'#628c94',false,-.002);
  if(open)g.face(Array.from({length:12},(_,j)=>pt(j,r*(.35+.045*Math.sin(t*8)),-.010)),'#fff4c9',false,-.003);
}
export function batteryModel(world,e){
  const {x,z}=e;
  const g=world.model(x,z,AIR,true);
  if(e.kind==='core'){
    shadow(g,x,z,.23,.17);
    drum(g,x,z,.185,.004,.12,'#465564','#849294',10,.165);
    drum(g,x,z,.162,.12,AIR+.045,'#596777','#9caaad',10,.134);
    for(let i=0;i<8;i++){const a=i*turn/8;
      box(g,x+.145*Math.cos(a),z+.145*Math.sin(a),.029,.030,.041,AIR+.022,'#687986','#a3aca6');}
    port(g,x,z-.149,AIR-.016,.069,e.open,e.age);
  }else{
    drum(g,x,z,.115,AIR-.056,AIR+.024,'#665167','#ab8490',8,.088);
    gunMount(g,x,z,AIR+.025,Math.PI,.86);
  }
  return g;
}
export function weakPoint(world,e,live){
  const {x,z}=e,r=e.kind==='valve'?.047:.064;
  const g=world.model(x,z);
  drum(g,x,z,r,AIR-.031,AIR+.032,'#546270','#839a9e',10);
  if(e.kind==='bossNode'&&e.order<2&&!e.parent.ringed)gunMount(g,x,z,AIR+.029,Math.PI,.62);
  drum(g,x,z,r*.56,AIR+.032,AIR+.047,'#847967',live?'#ffe29b':'#a5b3bc',10);
  if(e.kind==='bossNode')port(g,x,z-r,AIR+.005,r*.67,live,e.age);
}
function aircraftPose(g,x,z,bank,pitch){
  if(!bank&&!pitch)return g;
  const roll=-bank*.48,angle=-pitch*.23;
  const cr=Math.cos(roll),sr=Math.sin(roll),cp=Math.cos(angle),sp=Math.sin(angle);
  return {face(points,...style){
    const rotated=points.map(([px,py,pz])=>{
      const u=px-x,v=py-AIR,d=pz-z;
      const across=u*cr-v*sr,up=u*sr+v*cr;
      return [x+across,AIR+up*cp-d*sp,z+d*cp+up*sp];
    });
    return g.face(rotated,...style);
  }};
}
export function aircraft(world,e,t,ally=false){
  const {x,z,kind}=e,sg=ally?1:-1;
  const commander=kind==='commander',heavy=commander||kind==='gun'||kind==='hunter',ark=kind==='ark';
  const model=world.model(x,z),g=aircraftPose(model,x,z,e.bank??0,e.pitch??0);
  if(e.flyout){
    // Extend the climb beyond the perspective horizon, blending through camera cuts.
    const project=model.project,side=sideViewFraction(world);
    model.project=(px,pz,py)=>{
      const q=project(px,pz,py);
      q.x+=world.w*side*e.flyout;
      q.y-=world.h*(1-side)*e.flyout;
      return q;
    };
  }
  const size=e.scale??1;
  const span=commander?COMMANDER_HULL.halfWidth:ark?.077:kind==='player'?.084*size:heavy?.077:kind==='scout'?.046:.060;
  const length=commander?COMMANDER_HULL.halfDepth:ark?.109:kind==='player'?.099*size:heavy?.058:.069;
  const ht=commander?COMMANDER_HULL.height:ark?.031:heavy?.023:.015*size;
  const coat=ally?(e.paint?.[0]||'#385764'):e.flash>0?'#ffe5bd':commander?'#4d3b3e':heavy?'#775364':'#785467';
  const roof=ally?(e.paint?.[1]||'#98b9c7'):e.flash>0?'#fff9d9':commander?'#b78965':heavy?'#cf9282':'#cb97ab';
  const outline=ark?[[-.68,-1],[.68,-1],[.93,.35],[.52,.91],[0,1],[-.52,.91],[-.93,.35]]:
    [[-.26,-.86],[0,-.65],[.26,-.86],[.37,-.27],[1,-.72],[.94,-.20],[.25,.46],[0,1],[-.25,.46],[-.94,-.20],[-1,-.72],[-.37,-.27]];
  const plan=outline.map(([u,v])=>[u*span,v*length*sg]);if(sg<0)plan.reverse();
  shadow(model,x,z,span*.86,length*.65);
  hull(g,x,z,plan,AIR-ht,AIR+ht,coat,roof,.83);
  const deck=(u,v,y)=>[x+sg*u*span,AIR+y,z+sg*v*length];
  const spine=[[-.26,-.68],[.26,-.68],[.20,.40],[0,.97],[-.20,.40]];
  loft(g,spine.map(([u,v])=>deck(u,v,ht)),spine.map(([u,v])=>deck(u*.73,v,ht*1.76)),
    ally?'#487080':'#805661',ally?'#d4e5df':'#efd3b2');
  const glass=[[-.14,-.16],[.14,-.16],[.12,.35],[0,.60],[-.12,.35]];
  loft(g,glass.map(([u,v])=>deck(u,v,ht*1.78)),glass.map(([u,v])=>deck(u*.78,v*.90,ht*2.22)),
    '#203947',ally?'#458d9f':'#82565e');
  for(const side of [-1,1]){
    g.face([deck(side*.39,-.33,ht+.001),deck(side*.80,-.56,ht+.001),deck(side*.77,-.43,ht+.001),
      deck(side*.37,-.16,ht+.001)],ally?'#3c687d':commander?'#ffda83':heavy?'#dc935f':'#945c75',false,-.003);
    if(!ark){
      const fin=[deck(side*.40,-.66,ht),deck(side*.40,-.22,ht),deck(side*.44,-.65,ht*2.85)];
      g.face(fin,ally?'#5b8899':'#9b687a',false,-.0015);
    }
    const cx=x+side*span*.27,tail=z-sg*length*.77;
    const exhaust=.38+.1*Math.sin(t*28)+Math.max(0,e.pitch??0)*.72;
    g.face([[cx-span*.11,AIR,tail],[cx+span*.11,AIR,tail],[cx,AIR-.002,tail-sg*length*exhaust]],ally?'#76eee9':'#ffb584',false,-.001);
  }
}
export function sweptFighter(world,f,bank=0,pitch=0){
  const {x,z}=f.p,model=world.model(x,z),g=aircraftPose(model,x,z,bank,pitch);
  const open=Math.min(1,(f.formEnd-f.t)/.27,(EFFECT_TIME.form-f.formEnd+f.t)/.27);
  const nose=.108+.045*open,tip=.085+.048*open,tail=-.063-.048*open;
  shadow(model,x,z,.085,.11);
  hull(g,x,z,[[-.024,-.079],[.024,-.079],[.023,.033],[0,nose],[-.023,.033]],
    AIR-.012,AIR+.017,'#405366','#c8d7df',.94);
  for(const side of [-1,1]){
    const point=(across,along,height)=>[x+side*across,AIR+height,z+along];
    const root=point(.015,.060,.010),tipPoint=point(tip,tail,0),heel=point(.025,-.035,.010);
    const ridge=point(.054,-.025,.020);
    g.face([root,ridge,tipPoint],side<0?'#aec4d5':'#d5e0e5',false);
    g.face([ridge,heel,tipPoint],'#516d84',false);
    g.face([root,heel,ridge],'#718fa3',false);
    g.face([point(.018,-.070,.009),point(.077,-.070,.007),point(.091,-.077,.007),point(.021,-.088,.009)],'#93a9bb',false);
    const engineX=x+side*.027;
    hull(g,engineX,z-.054,[[-.010,-.037],[.010,-.037],[.010,.026],[0,.045],[-.010,.026]],
      AIR-.006,AIR+.020,'#324858','#768fa1');
    const glow=.025+.008*Math.sin(f.t*32);
    g.face([point(.017,-.088,0),point(.037,-.088,0),point(.027,-.091-glow,0)],'#72f1e7',false);
    g.face([point(0,nose,.017),point(.016,.039,.018),point(0,.057,.029)],side<0?'#ecf3f4':'#8da8bc',false);
  }
  hull(g,x,z,[[-.014,-.010],[.014,-.010],[.014,.026],[0,.063],[-.014,.026]],
    AIR+.018,AIR+.032,'#315665','#68c2c8',.76);
}
function moonMark(g,x,z,y,r,frontFace=false){
  g.at(x,z,y,()=>{
    const centre=g.project(x,z,y),right=g.project(x+r,z,y);
    const down=frontFace?g.project(x,z,y-r):g.project(x,z-r,y);
    const c=g.c;
    c.transform(right.x-centre.x,right.y-centre.y,down.x-centre.x,down.y-centre.y,centre.x,centre.y);
    sigil(c,0,0,0,1,'#97fff1');
  },-.014);
}
export function moonLandmarks(world,trail,t){
  const {stoneX,stoneZ,towerX,towerZ}=trail;
  if(stoneZ>-.09){
    const g=world.model(stoneX,stoneZ,0);
    box(g,stoneX,stoneZ,.025,.031,0,.016,'#49575a','#778d89');
    capPlate(g,stoneX,stoneZ,.019,.025,.017,'#36535b');
    moonMark(g,stoneX,stoneZ,.019,.018);
  }
  if(t-trail.at<1.6||towerZ<-.16||towerZ>1.18)return;
  for(const side of [-1,1]){
    const edge=towerX+side*MOON_EDGE;
    ribbon(world,edge,towerZ,edge+side*.055,towerZ,.006,AIR,'#b0d9ca');
  }
  const g=world.model(towerX,towerZ,0);
  drum(g,towerX,towerZ,.108,0,.030,'#43535c','#798e93',10);
  drum(g,towerX,towerZ,.078,.030,.122,'#536974','#8eabb0',8,.067);
  drum(g,towerX,towerZ,.084,.122,.148,'#516977','#8dabae',10);
  drum(g,towerX,towerZ,.062,.148,.153,'#335968','#264759',12);
  // In cockpit the front medallion remains legible as the roof foreshortens.
  moonMark(g,towerX,towerZ,.155,.057);
  moonMark(g,towerX,towerZ-.074,.077,.036,true);
}
export function ordnance(world,e,t){
  const g=world.model(e.x,e.z);
  if(e.kind==='torpedo'){
    const {x,z}=e;
    hull(g,x,z,[[-.016,-.054],[0,-.076],[.016,-.054],[.021,.021],[.029,.046],[-.029,.046]],AIR-.014,AIR+.016,'#99584e','#e9a37d',.65);
    return;
  }
  const {x,z}=e,n=8,ring=(y,r)=>Array.from({length:n},(_,i)=>{const a=turn*i/n+t*.6;return [x+r*Math.cos(a),y,z+r*Math.sin(a)];});
  loft(g,ring(AIR-.031,.016),ring(AIR,.051),'#805b60','#c38464');loft(g,ring(AIR,.051),ring(AIR+.035,.021),'#b88068','#f8c985');
  for(let i=0;i<6;i++){
    const a=i*turn/6+t*.6;
    g.face([[x+.040*Math.cos(a-.15),AIR-.010,z+.040*Math.sin(a-.15)],[x+.078*Math.cos(a),AIR+.005,z+.078*Math.sin(a)],[x+.040*Math.cos(a+.15),AIR+.010,z+.040*Math.sin(a+.15)]],'#eac08c',false);
  }
}
export function ruins(world,f){
  if(f.sector!==3&&f.sector!==4)return;
  for(let i=0;i<13;i++){
    const side=i%2?1:-1,x=side*(1.05+(i%4)*.066),z=1.40-((sceneryTime(f)*.055+i*.134)%1.65),height=.12+(i%4)*.085;
    if(world.view==='cockpit'&&z+.07<world.cameraZ)continue;
    const g=world.model(x,z,0);
    const archive=f.sector===3,stone=archive?'#39616c':'#695660';
    box(g,x,z,.077,.068,0,.027,stone,'#7d9391');
    if(archive){
      const base=[[x-.040,.027,z-.044],[x+.042,.027,z-.044],[x+.046,.027,z+.040],[x-.044,.027,z+.044]];
      const top=base.map(([a,,b])=>[x+(a-x)*.56,height,z+(b-z)*.56]);loft(g,base,top,stone,'#93b5ad');
      g.face([top[0],top[1],[x+.012,height+.065,z+.012]],'#88b4ad');
      g.face([top[1],top[2],[x+.012,height+.065,z+.012]],'#547f84');
    }else{
      box(g,x,z,.052,.048,.025,height,stone,'#ad9485');
      for(let k=.058;k<height-.025;k+=.049)front(g,x-.038,x+.038,k,k+.012,z-.049,'#d6ac79');
    }
  }
}
function ribbon(g,x1,z1,x2,z2,width,y,color){
  const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz)||1,a=width*dz/len,b=-width*dx/len;
  g.face([[x1-a,y,z1-b],[x2-a,y,z2-b],[x2+a,y,z2+b],[x1+a,y,z1+b]],color,false);
}
export function relayModel(world,it,t,training=false){
  const {x,z,inlet}=it,sourceZ=z-RELAY_INLET;
  const points=[[inlet,sourceZ],[inlet,z-.183],[x,z-.072],[x,z]];
  for(let i=1;i<points.length;i++){
    const [a,b]=points[i-1],[c,d]=points[i];
    // Short strokes keep a crossing wire from hiding the pulse near either end.
    const count=Math.ceil(Math.hypot(c-a,d-b)/.08);
    for(let j=0;j<count;j++){
      const u=j/count,v=(j+1)/count;
      ribbon(world,a+(c-a)*u,b+(d-b)*u,a+(c-a)*v,b+(d-b)*v,.006,AIR,'#a8c9c5');
    }
  }
  gatePosts(world,x,z,RELAY_HALF,'#83e0d2');
  const g=world.model(inlet,sourceZ,AIR);
  box(g,inlet,sourceZ,.049,.035,AIR-.035,AIR,'#3e505c',it.powered?'#dcaa67':'#74858a');
  if(it.powered){
    drum(g,inlet,sourceZ,.026,AIR,AIR+.016,'#b88148','#ffe9a4',8);
    const u=t*1.1%1,k=Math.floor(u*3),v=u*3-k,[a,b]=points[k],[c,d]=points[k+1];
    const px=a+(c-a)*v,pz=b+(d-b)*v;
    world.at(px,pz,AIR,()=>{
      const ctx=world.c,q=world.project(px,pz,AIR),r=Math.max(3,Math.min(5,q.s*4));
      if(training){
        for(let j=1;j<=12;j++){
          const s=u*3-j*.05;if(s<0)break;
          const i=Math.floor(s),[x,z]=points[i],[xx,zz]=points[i+1];
          const p=world.project(x+(xx-x)*(s-i),z+(zz-z)*(s-i),AIR);
          ctx.beginPath();ctx.arc(p.x,p.y,r*(1-j/15),0,turn);ctx.fillStyle='#ffda60';ctx.fill();
        }
      }
      ctx.beginPath();ctx.arc(q.x,q.y,r,0,turn);ctx.fillStyle='#ffe1a0';ctx.fill();
      ctx.strokeStyle='#825a33';ctx.lineWidth=1;ctx.stroke();
    },-.045);
  }
}
export function deckBattery(world,e,volley,t){
  const {x,z}=e,g=world.model(x,z,AIR),aim=volley?.target;
  const angle=Math.atan2((aim?.x??0)-x,(aim?.z??.18)-z);
  const dx=Math.sin(angle),dz=Math.cos(angle),glow=t-e.firedAt<.14?'#fff1be':aim?'#ff995d':'#978779';
  shadow(g,x,z,.10,.095);
  const tide=e.kind==='tideFlak';
  box(g,x,z,.107,.092,.055,.102,tide?'#3e6373':'#4b5361',tide?'#7ab4b9':'#90969c');
  drum(g,x,z,.081,.101,AIR-.005,'#685b63',e.flash?'#ffe5ae':'#ad8c75',8);
  for(const side of [-1,1]){
    const px=x+side*dz*.026,pz=z-side*dx*.026;
    const rail=(length,y)=>[-1,1].map(s=>[px+dx*length+s*dz*.011,y,pz+dz*length-s*dx*.011]);
    const [a,b]=rail(0,AIR),[c,d]=rail(.106,AIR),[h,j]=rail(.106,AIR-.023);
    g.face([a,b,d,c],'#c3c7c2',false);g.face([a,c,h],'#626873',false);g.face([c,d,j,h],glow,false);
  }
}
function aimTrace(world,x,z,target){
  const dx=target.x-x,dz=target.z-z;
  for(let i=0;i<12;i++){
    const a=i/12,b=(i+.66)/12;
    ribbon(world,x+a*dx,z+a*dz,x+b*dx,z+b*dz,.004,AIR+.004,'#ffb37db5');
  }
  for(const side of [-1,1]){
    ribbon(world,target.x+side*.056,target.z,target.x+side*.095,target.z,.008,AIR+.005,'#ffe6ad');
    ribbon(world,target.x,target.z+side*.031,target.x,target.z+side*.055,.006,AIR+.005,'#ffe6ad');
  }
}
export function railwayCar(world,e,t,recoil,ventSide){
  const {x,z}=e,engine=e.kind==='engine',g=world.model(x,z,AIR);
  const roll=e.catRoll;
  shadow(g,x,z,.13,.17);
  if(roll){
    const face=g.face.bind(g),cx=Math.cos(roll),sx=Math.sin(roll);
    const bottom=AIR-.095,pivot=AIR-.005;
    const lift=.13*Math.abs(sx)+.09*Math.abs(cx)+bottom-pivot;
    g.face=(points,...style)=>face(points.map(([px,y,pz])=>[
      x+(px-x)*cx-(y-pivot)*sx,pivot+lift+(px-x)*sx+(y-pivot)*cx,pz
    ]),...style);
  }
  const ink=e.flash>0?'#ffedcb':engine?'#698390':'#92716b',roof=engine?'#b6d1d1':'#d1a07d';
  box(g,x,z,.128,.132,AIR-.089,AIR-.045,'#343e4b','#697078');
  for(const side of [-1,1])for(const k of [-1,0,1]){
    box(g,x+side*.12,z+k*.085,.022,.03,AIR-.095,AIR-.045,'#484b52','#a2a19b');
  }
  box(g,x,z,.118,.127,AIR-.042,AIR+.022,ink,roof);
  if(engine){
    box(g,x,z+.047,.087,.055,AIR+.023,AIR+.085,ink,roof);
    front(g,x-.070,x+.070,AIR+.034,AIR+.063,z-.009,'#8ce8db');
    for(const side of [-1,1]){
      const open=recoil&&(ventSide==null||ventSide===side);
      const vx=x+side*TRAIN_VENT_OFFSET,port=roll?g:world.model(vx,z,AIR);
      const collar=world.joint(g,port,x+side*.063,z,vx,z);
      box(collar,(x+side*.063+vx)/2,z,Math.abs(vx-x-side*.063)/2,.039,AIR-.019,AIR,'#454951','#687d84');
      for(let i=0;i<4;i++)box(port,vx,z+(i-1.5)*.018,.020,.005,AIR-.012,AIR,'#454951',open?'#8ffff0':'#5b616b');
      box(g,x+side*.110,z-.075,.010,.045,AIR+.021,AIR+.050,'#526170',t-e.firedAt<.16?'#ffe697':'#c49870');
    }
  }else{
    drum(g,x,z,.081,AIR+.023,AIR+.077,ink,roof,10);
    const lift=recoil?.027:0;
    for(const side of [-1,1]){
      box(g,x+side*.029,z-.082,.015,.099,AIR+.063+lift,AIR+.088+lift,'#555760','#c9b28f');
      front(g,x+side*.029-.013,x+side*.029+.013,AIR+.066+lift,AIR+.084+lift,z-.182,'#ffb670');
    }
  }
  for(const side of [-1,1])capPlate(g,x+side*.100,z-.104,.008,.016,AIR+.024,engine?'#a1ffdd':'#ffd18d');
}
// Trackside distance posts pass the pilot at fixed intervals. Their locations stay
// fixed on the ground even as the train changes lateral position on a bend.
export function railLandmarks(world,f){
  const spacing=.46;
  const distance=railGroundDistance(f);
  const first=Math.floor((distance-.55)/spacing);
  for(let i=first;i<first+7;i++){
    const z=.30+i*spacing-distance;
    if(z<-.23||z>2.55)continue;
    const side=i%2===0?-1:1;
    const x=side*(.66+.12*Math.sin(i*1.84));
    const g=world.model(x,z,0),height=.17;
    // A single low sun casts all shadows in the same direction.
    g.face([[x-.05,.002,z+.024],[x+.05,.002,z+.024],
      [x+.27,.002,z-.105],[x+.19,.002,z-.112]],'#11182b83',false,.08);
    box(g,x,z,.066,.046,.003,.024,'#575d65','#797c7b');
    box(g,x,z,.014,.013,.024,height,'#59616a','#859095');
    box(g,x,z,.058,.020,.102,height,'#5e6a72','#abb3b1');
    front(g,x-.045,x+.045,.133,.148,z-.021,'#c4c4b4');
    // The pale lip is visible from directly above as well as from the cockpit.
    capPlate(g,x,z,.043,.008,height+.002,'#c4c4b4');
  }
}
export function operationAim(world,f){
  const volley=f.deck?.volley||f.rail?.volley||f.tide?.volley;
  // The deck and escaping train alternate by original mount index.
  // A lone mount or a simultaneous volley fires from the same positions twice.
  const alternating=f.deck||f.rail?.phase==='sprint';
  if(volley)for(const [i,{body,offset}] of volley.mounts.entries()){
    if(body.dead||(alternating&&volley.round===1&&volley.mounts.length>1&&i%2===0))continue;
    aimTrace(world,body.x+offset,body.z,volley.target);
  }
  const r=f.rail;
  if(r&&r.shotUntil>f.t&&r.gun&&!r.gun.dead)aimTrace(world,r.gun.x,r.gun.z,{x:r.shotX,z:r.shotZ??f.p.z});
}
export function operationLandscape(world,f){
  const t=sceneryTime(f);
  if(f.rail){
    const r=f.rail,center=f.catWalk?.start?.x??r.engine?.x??0;
    const trackX=z=>r.phase==='chase'? .54*Math.sin((f.t-2)*.205+(z-r.engine.z)*1.75):center;
    for(let i=0;i<18;i++){
      const z=-.15+i*.11;
      for(const dir of [-1,1])ribbon(world,trackX(z)+dir*.103,z,trackX(z+.11)+dir*.103,z+.11,.010,.008,'#b0a898');
      const crossZ=z-(t*(r.phase==='coupling'?.008:r.phase==='sprint'?.48:.24))%.11;
      ribbon(world,trackX(crossZ)-.15,crossZ,trackX(crossZ)+.15,crossZ,.012,.006,'#625f62');
    }
    const remaining=(r.exitAt??104)-f.t;
    if(remaining<24){
      const z=1.65-(24-remaining)*.032;
      for(const s of [-1,1])box(world,center+s*.45,z,.08,.10,0,.62,'#4c5365','#9898a1');
      box(world,center,z,.53,.10,.58,.69,'#52586b','#a29491');
    }
  }
  if(f.deck){
    // The wide deck face has a single average depth. Finish it, then its markings,
    // before drawing the batteries, airborne units and labels in any view.
    box(world,0,.94,.92,.22,.002,.058,'#1c293b','#273b50');
    world.flush();world.layers.length=0;
    for(const side of [-1,1]){
      capPlate(world,side*.897,.94,.010,.214,.059,'#456270');
      capPlate(world,side*.855,.729,.046,.005,.059,'#65828c');
    }
    for(const z of [.84,.96,1.08])capPlate(world,0,z,.904,.002,.059,'#32495c');
    // A running strip under each waiting aircraft goes dark from near to far.
    for(const lane of f.deck.lanes??[])for(let i=0;i<6;i++){
      const delay=lane.offAt==null?Infinity:lane.offAt+i*.12-f.t;
      if(delay<=0)continue;
      const hot=delay<.12||lane.offAt==null&&Math.floor(t*6)%6===i;
      const z=.755+i*.058;
      if(hot)capPlate(world,lane.x,z,.028,.025,.060,'#94e7ff58');
      capPlate(world,lane.x,z,.013,.017,.061,hot?'#ecfffb':'#83c6cd');
    }
    // Each escaped plane reserves one amber launch pad, until it joins the commander.
    const d=f.deck,launching=d.escortLaunchAt!=null&&f.t-d.escortLaunchAt<ESCORT_FORM_TIME;
    for(const [i,x] of ESCORT_BERTHS.entries()){
      const z=ESCORT_LAUNCH_Z,lit=i<(d.escaped||0)&&(!d.commander||launching);
      capPlate(world,x,z,.061,.031,.062,lit?'#ffa23f5c':'#182e42');
      if(!lit)continue;
      for(const s of [-1,1]){
        ribbon(world,x+s*.048,z+.016,x,z-.014,.010,.063,launching?'#fff3ae':'#ffad4b');
      }
    }
    world.flush();world.layers.length=0;
  }
  if(f.tide){
    const u=f.tide,sign=u.direction??1,width=u.width??.32,center=u.center;
    const left=center-width,right=center+width;
    ribbon(world,center,-.15,center,1.46,width,AIR,'#2d85842a');
    for(const edge of [left,right]){
      ribbon(world,edge,-.15,edge,1.46,.008,AIR,'#3b827e72');
    }
    for(let i=0;i<10;i++){
      const z=1.44-((i*.16+t*.23)%1.6);
      for(const edge of [left,right]){
        ribbon(world,edge,z,edge,z+.067,.008,AIR,'#8edbd4a8');
      }
      const tip=center+sign*.060;
      for(const tail of [-.029,.029]){
        ribbon(world,center-sign*.028,z+tail,tip,z,.008,AIR,'#a9e7d4d0');
      }
    }
    // Low-contrast traces drift across the whole viewport, including outside the fast lane.
    for(let i=0;i<25;i++){
      const x=sign*(-1.10+((i*.367+t*.37)%2.20));
      const z=-.12+(i%9)*.177;
      const inStream=x>left&&x<right;
      const color=inStream?'#7ecfc979':'#b6a18857';
      ribbon(world,x-sign*.106,z-.012,x+sign*.039,z+.011,.005,.027,color);
      if(!inStream)ribbon(world,x+sign*.039,z+.011,x+sign*.004,z+.030,.005,.027,color);
    }
    const exit=tideExitZ(f);
    if(exit<=1.52)gatePosts(world,0,exit,FLIGHT_EDGE,'#bcffe9');
  }
  if(f.sector===1&&f.t>122){
    const close=Math.min(1,(f.t-122)/22),gap=1-close,z=1.01;
    for(const s of [-1,1]){
      const x=s*(gap+.56);box(world,x,z,.56,.03,.005,.56,'#63525a','#c1a392');
      front(world,x-.50,x+.50,.28,.305,z-.031,'#f8a969');
    }
  }
}
export function gatePosts(world,x,z,half,color){
  // The illuminated threshold and its two inner edges use the same route projection as the pilot.
  ribbon(world,x-half,z,x+half,z,.004,AIR,color+'99');
  for(const side of [-1,1]){
    const edge=x+side*half,px=edge+side*.012;
    box(world,px,z,.012,.023,AIR-.040,AIR,'#345963','#94b8af');
    ribbon(world,edge,z-.024,edge,z+.024,.003,AIR,color);
  }
}
