import {archiveGateZ,FLIGHT_EDGE,RELAY_INLET,ARCHIVE_HALF,RETREAT_EDGE} from './gates.js?v=3.14.0';
import {STAR_CHART_GATES} from './expedition.js?v=3.14.0';
import {drawVista, drawHero, drawJetTrails} from './art.js?v=3.14.0';
import {ARMS,SECTORS,EFFECT_TIME,ESCORT_TIME,exitBoostProgress,BOMB_LOCK,MINE_BLAST,WALL_HALF_DEPTH,WALL_SCROLL_SPEED} from './flight.js?v=3.14.0';
import {targetCallout,fieldTag,sweepDisplay,cockpitGlass,flightRadar,drawStarFragment,cockpitHitFrame,drawCockpitHitFrame,drawCockpitBombSight} from './avionics.js?v=3.14.0';
import {archiveScene,moonInscription} from './spectacle.js?v=3.14.0';
import {landscape} from './landscape.js?v=3.14.0';
import {AIR,NEAR,World,projectPoint,modelUnit} from './geometry.js?v=3.14.0';
import {bulkhead,installation,hasInstallationLabel,mothership,batteryModel,weakPoint,aircraft,sweptFighter,moonLandmarks,ordnance,ruins,gatePosts,relayModel,railwayCar,deckBattery,operationAim,operationLandscape,railLandmarks} from './models.js?v=3.14.0';
import {CAT_EXIT,GATE_LANES} from './expedition.js?v=3.14.0';
import {COMMANDER_HULL,wingmanPose} from './campaign.js?v=3.14.0';
import {groundCatPose} from './catwalk.js?v=3.14.0';
import {drawMoonCat,drawWalkingCat,drawPawRing} from './mooncat.js?v=3.14.0';
const TAU=Math.PI*2;
function path(c,pts,col,stroke){
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  if(col){c.fillStyle=col;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}
}
function line(c,a,b,color,width=1){c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}
export function routeGuides(world,route,travel,focus=0){
  const y=AIR;
  for(let i=1;i<route.length;i++){
    const [x0,z0]=route[i-1],[x1,z1]=route[i];
    const dx=x1-x0,dz=z1-z0,distance=Math.hypot(dx,dz);
    const steps=Math.ceil(distance/.105);
    const ux=dx/distance,uz=dz/distance;
    for(let j=0;j<steps;j++){
      const t=(j+.5)/steps,x=x0+dx*t,z=z0+dz*t-travel;
      if(z<-.1||z>1.6)continue;
      const point=(along,across)=>[x+ux*along+uz*across,y,z+uz*along-ux*across];
      world.face([point(-.022,-.036),point(.028,0),point(-.022,.036),point(-.01,0)],!focus||focus===i?'#82f6cc':'#477a76',false);
    }
  }
}
function oval(c,x,y,rx,ry,color,stroke){
  c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);
  if(color){c.fillStyle=color;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}
}
export function fit(canvas) {
  const rect=canvas.getBoundingClientRect(),w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height)),d=Math.min(window.devicePixelRatio||1,1.6);
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
  const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);return {c,w,h,rect};
}
export function poster(canvas,sec,t) {
  const {c,w,h}=fit(canvas);drawVista(c,w,h,t,sec);
  const mobile=w<620;
  c.save();c.translate(w*(mobile?.71:.755),h*(mobile?.42:.59)+Math.sin(t*.7)*2.8);
  c.rotate(-.18);drawHero(c,0,0,Math.min(w/(mobile?460:610),h/200)*1.45,t);c.restore();
}
export function thumbnail(canvas,sec){
  const {c,w,h}=fit(canvas);drawVista(c,w,h,0,sec);
}
export function project(view,x,z,w,h,pilot={x:0,z:.2},y=AIR){
  return projectPoint(view,x,z,w,h,pilot,y);
}
function airframe(c,kind,t,flash){
  const pilot=kind==='player',heavy=kind==='hunter',scout=kind==='scout';
  const reach=pilot?1.16:heavy?1.12:scout?.76:1.05;
  const nose=pilot?1.44:heavy?1.00:scout?1.18:1.05;
  const tail=heavy?.76:scout?.39:.62;
  const accent=pilot?'#73e9f0':heavy?'#ff995b':scout?'#ffad79':'#f6a5bf';
  const coat=c.createLinearGradient(-reach,-1,reach,.9);
  coat.addColorStop(0,flash?'#fff7dc':pilot?'#e3f4f0':'#efd2c4');
  coat.addColorStop(.37,flash?'#fff2cc':pilot?'#8cabb7':heavy?'#af735b':'#ac8297');
  coat.addColorStop(.49,pilot?'#c2d2d6':'#d8afad');coat.addColorStop(.55,pilot?'#506b7c':'#65596f');
  coat.addColorStop(1,pilot?'#20394e':'#40364c');
  for(const side of [-1,1]){
    c.save();c.scale(side,1);
    const glow=c.createRadialGradient(.24,tail,0,.24,tail,.65);
    glow.addColorStop(0,pilot?'#74e6eec9':'#ffae79ab');glow.addColorStop(1,pilot?'#66dfff00':'#fb945500');
    c.fillStyle=glow;c.fillRect(-.4,tail-.5,1.29,1.15);
    c.fillStyle=coat;c.beginPath();c.moveTo(.10,-nose*.64);
    c.bezierCurveTo(.29,-.36,.49,scout?-.24:0,reach,heavy?-.17:tail*.59);
    c.lineTo(reach-.06,tail+.10);c.lineTo(.39,tail-.20);c.lineTo(.31,tail+.14);c.lineTo(.16,tail+.14);c.closePath();c.fill();
    c.lineWidth=.038;c.strokeStyle='#f0f5efbe';c.beginPath();c.moveTo(.19,-.5);c.quadraticCurveTo(.54,.12,reach,.34);c.stroke();
    path(c,[[.34,.07],[reach-.14,tail*.67],[reach-.19,tail*.84],[.41,.21]],pilot?'#405f70':'#644a5e');
    path(c,[[reach-.29,tail*.54],[reach-.15,tail*.62],[reach-.18,tail*.73],[reach-.32,tail*.63]],accent);
    path(c,[[.16,.09],[.30,.02],[.36,tail],[.19,tail+.10]],'#263340');
    const flame=c.createLinearGradient(0,tail,0,tail+.67);
    flame.addColorStop(0,'#fafbea');flame.addColorStop(.28,accent);flame.addColorStop(1,pilot?'#55c8ee00':'#ee9c6d00');
    c.fillStyle=flame;c.beginPath();c.moveTo(.186,tail+.02);c.lineTo(.35,tail+.02);
    c.quadraticCurveTo(.31,tail+.40,.25,tail+.57+.07*Math.sin(t*24));c.closePath();c.fill();c.restore();
  }
  c.fillStyle=coat;c.beginPath();c.moveTo(0,-nose);
  c.bezierCurveTo(-.12,-nose*.91,-.29,-.31,-.23,.40);c.lineTo(-.15,tail+.08);c.lineTo(.15,tail+.08);
  c.bezierCurveTo(.31,.12,.21,-.82,0,-nose);c.fill();
  const glass=c.createLinearGradient(-.15,-.64,.17,-.19);glass.addColorStop(0,'#efffff');
  glass.addColorStop(.22,pilot?'#8cdce2':'#e8bbad');glass.addColorStop(.5,'#365563');glass.addColorStop(1,'#152331');
  c.fillStyle=glass;c.beginPath();c.moveTo(0,-nose*.69);c.bezierCurveTo(-.13,-.61,-.20,-.18,-.10,-.09);
  c.quadraticCurveTo(0,-.04,.12,-.14);c.quadraticCurveTo(.14,-.46,0,-nose*.69);c.fill();
  c.lineWidth=.042;c.strokeStyle='#d4dee4';c.beginPath();c.moveTo(-.11,.23);c.lineTo(0,.16);c.lineTo(.11,.23);c.stroke();
}
function sprite(c,x,y,size,angle,kind,t,flash=false,open=false){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);c.lineWidth=.085;
  const enemy=flash?'#fff5df':'#eb927f';
  if(kind==='mine'){
    c.rotate(t*.65);for(let i=0;i<6;i++){c.rotate(Math.PI/3);path(c,[[-.12,-.45],[-.1,-1.13],[.10,-1.13],[.16,-.4]],'#a77660');}
    oval(c,0,0,.65,.65,'#59374b','#ffb766');oval(c,0,0,.24,.24,'#ffe79d');
  }else if(kind==='torpedo'){
    path(c,[[0,-1.12],[-.27,-.52],[-.27,.39],[-.56,.81],[.56,.81],[.27,.39],[.27,-.52]],'#dc736c','#ffcc97');
    path(c,[[-.17,.72],[0,1.55],[.17,.72]],'#ffba70');
  }else if(kind==='gun'){
    for(const side of [-1,1]){
      path(c,[[side*.28,-.28],[side*.84,-.54],[side*.89,.40],[side*.64,.67],[side*.36,.38]],flash?'#ffe6bf':'#917b91','#c4a5a5');
      path(c,[[side*.62,-.24],[side*.77,-.3],[side*.73,-1.14],[side*.56,-1.10]],'#494052','#d3b6a5');
    }
    path(c,[[-.44,-.51],[0,-.71],[.44,-.51],[.55,.34],[.22,.77],[-.22,.77],[-.55,.34]],'#514d69','#ae9cb2');
    oval(c,0,0,.28,.31,flash?'#fffadd':'#e5a075','#f6d5a9');
  }else if(kind==='scout'){
    airframe(c,kind,t,flash);
  }else if(kind==='core'){
    c.rotate(-angle);const outer=open?'#ffcf65':'#91b2c8';
    for(let i=0;i<8;i++){c.rotate(TAU/8);path(c,[[-.38,-.63],[-.3,-1.12],[.30,-1.12],[.37,-.63]],'#2c4252',outer);}
    oval(c,0,0,.66,.66,open?'#ad583f':'#34424f',outer);oval(c,0,0,open?.32:.18,open?.32:.18,open?'#fff1a4':'#b4ced5');
  }else if(kind==='ark'){
    path(c,[[0,-1],[-.57,-.58],[-.65,.83],[-.37,1],[.42,1],[.65,.8],[.56,-.6]],'#78919b','#bde6e1');
    for(const side of [-1,1]){c.fillStyle='#344b61';c.fillRect(side*.49-.12,-.44,.24,1.11);c.fillStyle='#58e9e1';c.fillRect(side*.49-.09,.72,.18,.37);}
    c.fillStyle='#dfa75c';c.fillRect(-.19,-.42,.38,1.04);c.fillStyle='#8df4e9';c.fillRect(-.19,-.70,.38,.24);
  }else if(kind==='boss'){
    path(c,[[-1.7,-.24],[-1.1,-.53],[-.71,-.46],[-.44,-.97],[0,-1.13],[.45,-.97],[.7,-.46],[1.1,-.53],[1.7,-.24],[1.45,.54],[.83,.71],[.49,.47],[.25,.92],[-.25,.92],[-.49,.47],[-.83,.71],[-1.45,.54]],'#554c6c',enemy);
    for(const side of [-1,1]){path(c,[[.55*side,-.28],[1.55*side,-.19],[1.25*side,.39],[.72*side,.52]],'#9d8391');
      for(let i=0;i<3;i++){c.fillStyle='#ffd38c';c.fillRect(side*(.8+i*.18)-.045,-.11,.09,.29);}}
    oval(c,0,0,.42,.56,'#34394f','#f8be9c');oval(c,0,.04,.21,.3,'#fff0b3');
  }else{
    airframe(c,kind,t,flash);
  }
  c.restore();
}
function surfaceInstallations(c,f,world,labels,pilot){
  const ahead=f.surfacePreviewLead;
  if(!f.lesson&&Number.isFinite(ahead)&&ahead>0){
    for(const site of f.surfaceLayout(ahead))installation(world,f,site);
  }
  const visibleSites=[];
  for(const g of f.ground){
    const before=world.layers.length,base=installation(world,f,g);
    if(g.hp>0&&(g.kind!=='relay'||g.revealed)&&world.layers.length>before){
      const center=base.project(g.x,g.z,.018);
      if(center.x>=0&&center.x<=world.w&&center.y>=0&&center.y<=world.h)visibleSites.push(g);
    }
    if(hasInstallationLabel(g)){
      const label=()=>{
        const q=base.project(g.x,g.z-.083,.027),alert=f.radarAlert&&f.alertSource===g;
        if(!Number.isFinite(base.bounds.bottom))return;
        fieldTag(c,q,world.w,world.h,g.kind==='fuel'?'燃料タンク':g.kind==='hangar'?'整備庫':g.kind==='relay'?'中継器':alert?'通信中':g.sent?'送信済':'レーダー',
          alert?'#ff977f':'#ffe4a0',pilot,{object:base.bounds,width:58,radius:12});
      };
      if(f.view==='cockpit')world.at(g.x,g.z-.083,.13,label,-.012);
      else labels.push(label);
    }
  }
  return visibleSites;
}
function surfaceWeapons(c,f,P,unit,world,visibleSites){
  if(!visibleSites.length&&!f.bombs.length)return;
  const sight=f.bombSight;
  const bombFrame=()=>[[-1,-1],[1,-1],[1,1],[-1,1]]
    .map(([x,z])=>P(sight.x+x*BOMB_LOCK.x,sight.z+z*BOMB_LOCK.z,.018));
  const cockpit=f.view==='cockpit';
  const armed=f.lockedGround(sight,visibleSites);
  if(visibleSites.length&&!cockpit)world.at(sight.x,sight.z,.02,()=>{
    const q=P(sight.x,sight.z,.018),r=Math.max(6,unit*q.s*.79),color=armed?'#ffe098':'#aaceb9bd';
    const topDown=f.view==='orbit';
    if(f.lesson?.id==='radar'&&!armed){
      const a=P(f.p.x,f.p.z,AIR);
      c.save();c.setLineDash([3,5]);line(c,a,q,'#adffef',1.5);c.restore();
      c.strokeStyle='#aeffed';c.beginPath();c.arc(q.x,q.y,9,0,Math.PI*2);c.stroke();
    }
    if(armed){
      const corners=bombFrame();
      c.lineWidth=1.4;
      if(topDown){
        c.strokeStyle=color;c.beginPath();
        for(const corner of corners){
          c.moveTo(corner.x+Math.sign(q.x-corner.x)*3,corner.y);
          c.lineTo(corner.x,corner.y);
          c.lineTo(corner.x,corner.y+Math.sign(q.y-corner.y)*3);
        }
        c.stroke();
      }else{
        path(c,corners.map(p=>[p.x,p.y]),null,color);
      }
    }
    line(c,{x:q.x-3,y:q.y},{x:q.x+3,y:q.y},color,1.4);
    line(c,{x:q.x,y:q.y-3},{x:q.x,y:q.y+3},color,1.4);
    if(armed){c.textAlign='center';c.font='bold 10px sans-serif';c.fillStyle=color;c.fillText(f.firing?'投弾':'射撃で投弾',q.x,q.y-r-3);}
  },-.016);
  for(const b of f.bombs){
    const u=Math.min(1,b.age/.3),z=b.from+(b.z-b.from)*u,y=AIR*(1-u);
    world.at(b.x,z,y,()=>{const q=P(b.x,z,y);oval(c,q.x,q.y,3.6,3.1,'#ffda91','#654937');});
  }
  if(cockpit&&visibleSites.length&&f.state==='flying'){
    return {centre:P(sight.x,sight.z,.018),frame:bombFrame(),locked:f.lockedGround(sight)};
  }
}
function exitBeacon(c,f,P,unit,w,h,pilot){
  if(f.t<f.escapeEnd-(f.arkLost?8:14))return;
  const gate=f.exitGate,q=P(gate.x,gate.z),s=unit*q.s;
  const l=P(gate.x-.24,gate.z),r=P(gate.x+.24,gate.z);
  const spread=Math.hypot(l.x-r.x,l.y-r.y),cross=Math.atan2(r.y-l.y,r.x-l.x);
  c.save();c.translate(q.x,q.y);c.rotate(cross);
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);const ex=spread/2;
    path(c,[[ex-4,-s*.95],[ex+s*.4,-s*1.45],[ex+s*.72,-s*.83],[ex+s*.72,s*.77],[ex+s*.26,s*1.18],[ex-4,s*.74]],'#284c50','#97f7d6');
    line(c,{x:ex-2,y:-s*.68},{x:ex-2,y:s*.58},'#dcffe9',3);c.restore();
  }
  c.setLineDash([3,6]);line(c,{x:-spread/2+4,y:0},{x:spread/2-4,y:0},'#acffdfb8',2);c.setLineDash([]);c.restore();
  fieldTag(c,q,w,h,'出口ゲート','#bcffdf',pilot,{radius:f.view==='flank'?spread*.5+s:s*1.4});
}
function beamHeight(shot,z){
  if(!shot.launchHeight)return AIR;
  const descent=Math.max(0,z-shot.launchZ)/.23;
  return AIR+shot.launchHeight*Math.max(0,1-descent);
}
// Rigid models and route positions use different lens scales outside Cockpit.
function catBeamPoints(world,P,b){
  const muzzleX=b.x-(b.z-b.launchZ)*b.vx/b.vz,origin=b.catOrigin;
  const y=beamHeight(b,b.launchZ),p=P(muzzleX,b.launchZ,y);
  const anchor=world.model(origin.x,origin.z,AIR+origin.lift).project(muzzleX,b.launchZ,y);
  function point(z){
    const q=P(muzzleX+(z-b.launchZ)*b.vx/b.vz,z,beamHeight(b,z));
    const blend=Math.max(0,1-(z-b.launchZ)/.22);
    return {x:q.x+(anchor.x-p.x)*blend,y:q.y+(anchor.y-p.y)*blend};
  }
  return [point(Math.max(b.launchZ,b.z-.12)),point(b.z)];
}
// The tide uses sustained steering. Mark the current neutral point behind the action.
function drawHelm(c,rect,steer){
  const {x,y,h,v,radius:r}=steer,tip={x:h*r,y:-v*r};
  c.save();c.translate(x-rect.left,y-rect.top);
  c.lineWidth=1.3;
  oval(c,0,0,r,r,null,'#cfffff68');
  for(const d of [-1,1]){
    line(c,{x:d*r,y:0},{x:d*(r-7),y:0},'#ddfff7cc',2);
    line(c,{x:0,y:d*r},{x:0,y:d*(r-7)},'#ddfff7cc',2);
  }
  line(c,{x:0,y:0},tip,'#adffedc9',2);
  oval(c,0,0,5,5,'#072028b0','#efffff');
  if(h||v)oval(c,tip.x,tip.y,7,7,'#83f3dba1','#d8fff2');
  c.restore();
}
export function scene(canvas,f,departure=f.recovering?f.t-f.clearAt:0,controls){
  const {c,w,h,rect}=fit(canvas), t=f.t,v=f.view;
  const progress=f.oldView?Math.min(1,(t-f.shiftAt)/.42):1,blend=progress*progress*(3-2*progress);
  const P=(x,z,y=AIR)=>{const b=project(v,x,z,w,h,f.p,y);if(blend>=1)return b;const a=project(f.oldView,x,z,w,h,f.p,y);return {x:a.x+(b.x-a.x)*blend,y:a.y+(b.y-a.y)*blend,s:a.s+(b.s-a.s)*blend};};
  const unit=Math.max(9,Math.min(20,w*.028,h*.040));
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bank=reducedMotion?0:f.bank,pitch=reducedMotion?0:f.pitch;
  landscape(c,f,w,h);
  if(f.tide&&controls?.steer)drawHelm(c,rect,controls.steer);
  const world=new World(c,v,f.p,w,h,P,f.walls,WALL_HALF_DEPTH,f.oldView,blend);
  if(f.rail){
    railLandmarks(world,f);
    world.flush();world.layers.length=0;
  }
  operationLandscape(world,f);
  const walk=groundCatPose(f),gift=f.moonGift;
  const moonCat=gift?.kind==='cat'&&t<gift.end+(gift.largeCat?CAT_EXIT:0);
  for(const it of f.items)if(it.type==='rune'){
    relayModel(world,it,t,!!f.lesson);
    if(it.powered)world.at(it.inlet,it.z-RELAY_INLET,AIR,()=>{const q=P(it.inlet,it.z-RELAY_INLET);c.fillStyle='#ffdd8e';c.font='bold 10px sans-serif';c.textAlign='center';c.fillText('電源',q.x,q.y-5);});
  }
  const inAir=(e,draw,bias=0)=>world.at(e.x,e.z,AIR,draw,bias);
  const labels=[],pl=P(f.p.x,f.p.z);
  const wideCraft=f.transformed||f.gear.option>0;
  const hitFrame=v==='cockpit'&&f.state==='flying'&&f.p.hp>0?cockpitHitFrame(P,f.p):null;
  const hitBounds=hitFrame?{
    left:Math.min(...hitFrame.map(q=>q.x)),right:Math.max(...hitFrame.map(q=>q.x)),
    top:Math.min(...hitFrame.map(q=>q.y)),bottom:Math.max(...hitFrame.map(q=>q.y))
  }:null;
  const clearance=Math.max(modelUnit(w,h)*(wideCraft?.18:.13)+6,hitBounds?Math.max(pl.x-hitBounds.left,hitBounds.right-pl.x)+3:0);
  const pilot=v==='cockpit'?{left:w*.36,right:w*.64,top:h*.47-9,bottom:h*.47+9,hitBounds}:
    {left:pl.x-clearance,right:pl.x+clearance,top:pl.y-clearance,bottom:pl.y+clearance};
  const hud=controls?.gearBounds;
  if(hud?.width)pilot.gearBounds={left:hud.left-rect.left,right:w,top:0,bottom:hud.bottom-rect.top};
  ruins(world,f);
  const visibleSites=surfaceInstallations(c,f,world,labels,pilot);
  if(f.archive?.moonTrail)moonLandmarks(world,f.archive.moonTrail,t);
  if(walk||moonCat){
    // Finish the ground and its callouts before either cat draws or fades.
    world.flush();world.layers.length=0;
    for(const label of labels)label();
    labels.length=0;
  }
  const groundCatBounds=drawWalkingCat(world,walk);
  operationAim(world,f);
  const groundSight=surfaceWeapons(c,f,P,unit,world,visibleSites);
  const activeGift=gift&&gift.end>t?gift.kind:'';
  const catBounds=moonCat?drawMoonCat(world,f):groundCatBounds;
  if(gift&&t-gift.at<.62&&gift.kind!=='cat'){
    const u=(t-gift.at)/.62,q=P(gift.fromX+(f.p.x-gift.fromX)*u,gift.fromZ+(f.p.z-gift.fromZ)*u,AIR+.035);
    labels.push(()=>{
      const r=unit*.91;
      oval(c,q.x,q.y,r,r,'#193d48','#ffdf91');
      c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.round(r*1.5)+'px sans-serif';
      c.fillStyle='#ffebac';c.fillText({guard:'◇',repair:'+',power:'✦'}[gift.kind],q.x,q.y);
    });
  }
  if(f.archive?.row)for(const [i,x] of GATE_LANES.entries())gatePosts(world,x,archiveGateZ(f.archive.row),ARCHIVE_HALF,['#f4c887','#8eddd8','#baa8ef'][f.archive.row.signs[i]]);
  if(f.archive?.phase==='dispatch'){
    const z=f.archive.choiceZ;
    for(const {x,color,label} of STAR_CHART_GATES){
      gatePosts(world,x,z,.24,color);
      world.at(x,z,AIR,()=>fieldTag(c,P(x,z,AIR),w,h,label+(x<0?'・連結前':'・修理'),color,pilot,{width:108,radius:10}));
    }
  }
  if(f.sector===2&&f.t>=ESCORT_TIME-14)gatePosts(world,f.exitGate.x,f.exitGate.z,.24,'#b1ffde');
  if(f.ark||f.arkLost)world.at(f.exitGate.x,f.exitGate.z,AIR,()=>exitBeacon(c,f,P,unit,w,h,pilot));
  if(f.archive)world.at(0,f.archive.row?archiveGateZ(f.archive.row):f.p.z,AIR,()=>archiveScene(c,P,f,w,h));
  let bossBounds=null;
  if(f.boss&&!f.boss.dead){
    const start=world.layers.length;
    mothership(world,f.boss,t,f.escaped?departure:0);
    if(world.layers.length>start){
      bossBounds={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
      for(let i=start;i<world.layers.length;i++)for(const p of world.layers[i].screen??[]){
        bossBounds.left=Math.min(bossBounds.left,p.x);bossBounds.right=Math.max(bossBounds.right,p.x);
        bossBounds.top=Math.min(bossBounds.top,p.y);bossBounds.bottom=Math.max(bossBounds.bottom,p.y);
      }
    }
  }
  if(f.transformed)sweepDisplay(c,P,f,unit);
  if(f.marker){
    const q=P(f.marker.x,f.marker.z),radius=Math.max(12,unit*.90);
    c.lineWidth=2;c.setLineDash([5,4]);
    const range=f.markerRange;
    if(range){
      const outline=Array.from({length:36},(_,i)=>{
        const angle=i*TAU/36,p=P(f.marker.x+range.x*Math.cos(angle),f.marker.z+range.z*Math.sin(angle));
        return [p.x,p.y];
      });
      path(c,outline,null,'#83ffe1');
    }else oval(c,q.x,q.y,radius,radius,null,'#83ffe1');
    c.setLineDash([]);
    fieldTag(c,q,w,h,f.marker.label,'#a5ffe4',pilot,{width:60,radius:radius+4});
  }
  const battery=f.armor;
  for(const e of f.enemies){
    if(e.dead)continue;
    const linked=e.command&&!e.command.dead?e.command:e.kind==='valve'?e.parent:null;
    if(linked)line(c,P(e.x,e.z),P(linked.x,linked.z),e.command?'#ffd78265':'#83e3dd80',1.6);
  }
  if(battery&&['aim','lock','fire'].includes(battery.mode)){
    const firing=battery.mode==='fire',tracking=battery.mode==='aim';
    for(const x of f.fireLanes(battery)){
      // Split the beam in world space, so it emerges from the doorway as it crosses the wall.
      for(let z=.015;z<.98;z+=.06){
        const end=Math.min(.98,z+.06),edge=.102;
        const band=(left,right,col)=>world.face([[x+left,AIR,z],[x+right,AIR,z],[x+right,AIR,end],[x+left,AIR,end]],col,false,-.0002);
        band(-edge,edge,firing?'#ffb6719e':tracking?'#d894f31c':'#ffc1772e');
        if(!tracking||Math.round(z/.06)%2===0)for(const side of [-edge,edge])band(side-.003,side+.003,tracking?'#d68ee7':'#ffcc85');
        if(firing)band(-.009,.009,'#fff1b9');
      }
    }
  }
  const retreat=f.archive?.row&&f.archive.misses-f.archive.missesAtEntry>=2;
  if(retreat){const z=archiveGateZ(f.archive.row),x=(RETREAT_EDGE+FLIGHT_EDGE)/2;gatePosts(world,x,z,(FLIGHT_EDGE-RETREAT_EDGE)/2,'#ffcb8d');world.at(x,z,AIR,()=>{const q=P(x,z);c.fillStyle='#ffdb9a';c.textAlign='right';c.font='bold 11px sans-serif';c.fillText('退避',q.x,q.y-8);});}
  const wingman=wingmanPose(f);
  if(wingman){
    const a=f.aid,{x,z,boost:thrust}=wingman;
    const cockpitWeight=(v==='cockpit'?blend:0)+(f.oldView==='cockpit'?1-blend:0);
    aircraft(world,{kind:'player',x,z,scale:(1-.50*cockpitWeight)*(1-.45*thrust),
      flyout:thrust,pitch:thrust*1.6,bank:a.inbound?-a.entrySide*.22*(1-t/a.at):0},t,true);
    if(a.arrived&&!a.departed)world.at(x,z,AIR,()=>{const q=P(x,z);c.fillStyle='#b6ffe0';c.textAlign='center';c.font='bold 10px sans-serif';c.fillText(a.joined?'ミラ隊・合体':'◇ ミラ援護機',q.x,q.y-15);});
  }
  const rescue=f.miraFlyby,flyby=t-rescue?.at;
  if(flyby>=0&&flyby<1.36){
    const x=rescue.x+rescue.side*(flyby<.55?.14+(.55-flyby)*1.65:.14+(flyby-.55)*1.10);
    const z=rescue.z+.20+(flyby-.55)*.55;
    aircraft(world,{kind:'player',x,z},t,true);
  }
  const observer=f.pursuit;
  if(observer?.armed){
    const x=observer.x,on=f.t>=observer.fire;
    world.face([[x-.092,AIR,0],[x+.092,AIR,0],[x+.092,AIR,1.33],[x-.092,AIR,1.33]],on?'#ffc57cba':'#ffab684d',false);
  }
  if(v==='orbit'&&f.enemies.some(e=>e.kind==='mine'&&!e.dead)){
    // The ends of an induction link must both correspond to visible enemies.
    const visible=f.enemies.filter(e=>{
      if(e.dead)return false;
      const p=P(e.x,e.z);
      return p.x>=0&&p.x<=w&&p.y>=0&&p.y<=h;
    });
    c.setLineDash([3,5]);
    visible.forEach((mine,i)=>{
      if(mine.kind!=='mine')return;
      for(const [j,target] of visible.entries()){
        if(target.kind==='mine'&&j<=i)continue;
        if(Math.abs(target.x-mine.x)<MINE_BLAST.x&&Math.abs(target.z-mine.z)<MINE_BLAST.z)
          line(c,P(mine.x,mine.z),P(target.x,target.z),'#e1b07d66');
      }
    });
    c.setLineDash([]);
  }else if(v==='dive'){
    const aim=f.enemies.filter(e=>e.z>f.p.z+.07&&Math.abs(e.x-f.p.x)<.12).sort((a,b)=>a.z-b.z)[0];
    if(aim){const q=P(aim.x,aim.z),r=unit*q.s*1.5;
      for(const dx of [-1,1])for(const dy of [-1,1]){const p={x:q.x+dx*r,y:q.y+dy*r};
        line(c,p,{x:p.x-dx*r*.41,y:p.y},'#a2ffcb');line(c,p,{x:p.x,y:p.y-dy*r*.41},'#a2ffcb');}}
  }
  if(f.bulkheadRoute){
    const d=(t-(f.bulkheadRouteAt??0))*WALL_SCROLL_SPEED;
    routeGuides(world,f.bulkheadRoute,d,f.lesson?(f.p.z+d<f.bulkheadRoute[1][1]?1:f.p.z+d<f.bulkheadRoute[2][1]?2:3):0);
  }
  for(const wall of f.walls){
    bulkhead(world,wall);
    if(wall.halfWidth!==undefined)continue;
    const z=wall.z-WALL_HALF_DEPTH-.006;
    world.at(wall.gap,z,AIR,()=>{
      const q=P(wall.gap,z),arrow=P(wall.gap,z+.035);
      c.save();c.translate(q.x,q.y);c.rotate(Math.atan2(arrow.y-q.y,arrow.x-q.x));c.strokeStyle='#a2ffdb';c.lineWidth=2;
      for(const offset of [-3,3]){c.beginPath();c.moveTo(offset-2,-4);c.lineTo(offset+2,0);c.lineTo(offset-2,4);c.stroke();}
      c.restore();
      fieldTag(c,q,w,h,wall.label??'通過口','#b6ffe0',pilot,{width:48,radius:12});
    });
  }
  for(const it of f.items)if(it.type!=='rune')inAir(it,()=>{const p=P(it.x,it.z),r=Math.max(8,Math.min(v==='cockpit'?15:Infinity,unit*p.s*.87));
    const color=it.type==='repair'?'#aaffcf':it.type==='chip'?'#8bf6cc':'#ffc567';
    c.save();if(v==='cockpit'&&Math.abs(p.x-w/2)<w*.19&&Math.abs(p.y-h*.47)<h*.23)c.globalAlpha=.58;c.translate(p.x,p.y);c.lineWidth=1.5;
    path(c,[[-r,-r*.52],[-r*.65,-r*.84],[r*.68,-r*.84],[r,-r*.48],[r,r*.5],[r*.65,r*.84],[-r*.7,r*.84],[-r,r*.52]],'#222c39',color);
    c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.round(r*1.45)+'px monospace';c.fillStyle=color;
    c.fillText(it.type==='repair'?'+':it.type==='chip'?String(ARMS.findIndex(a=>a.id===it.arm)+1):'P',0,1);c.restore();});
  for(const e of f.enemies){
    if(e.dead||f.escaped&&(e.kind==='boss'||e.kind==='bossNode'))continue;
    if(controls?.occlusion&&pilot.gearBounds){
      const q=P(e.x,e.z),r=Math.max(9,unit*q.s*(e.kind==='boss'?2.3:1.15));
      if(q.x+r>pilot.gearBounds.left&&q.y-r<pilot.gearBounds.bottom&&q.x-r<w&&q.y+r>0)
        controls.occlusion.push({x:rect.left+q.x,y:rect.top+q.y,r});
    }
    const special=e.kind==='valve'||e.kind==='bossNode';
    let batteryBody;
    if(special)weakPoint(world,e,e.kind==='valve'||f.nodeOpen(e));
    else if(e.battery&&e.kind!=='boss')batteryBody=batteryModel(world,e);
    else if(e.kind==='mine'||e.kind==='torpedo')ordnance(world,e,t);
    else if(e.kind==='engine'||e.kind==='railgun')railwayCar(world,e,t,f.rail?.recoilUntil>t,f.rail?.ventSide);
    else if(e.kind==='deckFlak'||e.kind==='tideFlak')deckBattery(world,e,(f.deck||f.tide)?.volley,t);
    else if(!e.battery)aircraft(world,e,t);
    inAir(e,()=>{
      const p=P(e.x,e.z),big=e.kind==='core'||e.kind==='boss',s=unit*p.s*(big?2.45:1);
      if(f.rail?.phase==='catPlay'&&(e===f.rail.engine||e===f.rail.gun))return;
      if(['engine','railgun','observer','commander','deckFlak','tideFlak'].includes(e.kind)){
        const open=e.kind==='engine'&&(f.rail.recoilUntil>t||f.rail.phase==='chase'&&f.rail.gun.dead);
        if(e.kind==='engine'&&f.rail.phase==='sprint'&&open){
          const q=P(f.targetX(e),e.z);
          c.lineWidth=1.6;oval(c,q.x,q.y,Math.max(8,s*.46),Math.max(8,s*.46),null,'#a5ffe7');
        }
        const name={engine:open?'放熱口 OPEN':'機関車・装甲',railgun:f.rail?.phase==='sprint'?'切離済':'列車砲',observer:e.repairDrone?'整備ドローン':'観測機',commander:'指揮機',deckFlak:'砲座',tideFlak:'潮流砲台'}[e.kind];
        const radius=e.kind==='commander'?s*COMMANDER_HULL.halfWidth/.077:s;
        fieldTag(c,p,w,h,name,open?'#93ffe4':'#ffe5ae',pilot,{width:84,radius:Math.max(13,radius),above:true,progress:e.hp/e.max});
        return;
      }
      if(e.kind==='bossNode'){
        if(f.nodeOpen(e)){c.lineWidth=1.5;oval(c,p.x,p.y,9,9,null,'#ffcf78');}
        return;
      }
      if(e.kind==='valve'){
        const r=Math.max(5,s*.65);
        for(let i=0;i<3;i++){const a=t*3+i*TAU/3;line(c,p,{x:p.x+Math.cos(a)*r,y:p.y+Math.sin(a)*r},'#97f4db',1.7);}
        c.textAlign='center';c.font='bold 10px sans-serif';c.fillStyle='#afffe7';c.fillText('冷却弁',p.x,p.y+r+11);return;
      }
      if(e.leader){
        const r=s*1.45;c.lineWidth=2;oval(c,p.x,p.y,r,r,null,'#ffcc74');
        path(c,[[p.x-r*.50,p.y-r*1.46],[p.x,p.y-r],[p.x+r*.50,p.y-r*1.46]],null,'#ffe69d');
        c.font='bold 11px sans-serif';c.textAlign='center';c.fillStyle='#ffe59b';c.fillText('隊長',p.x,p.y+r+12);
      }
      if(e.battery){const r=s*.85,closed=!e.open;
        if(closed){c.lineWidth=2.0;oval(c,p.x,p.y,r*1.13,r,'#acc3ed18','#a2bad5');}
        else{c.lineWidth=2;oval(c,p.x,p.y,r*.72,r*.72,'#ffac6233','#ffcb7d');oval(c,p.x,p.y,r*.26,r*.26,'#fff1b5');}
        const caption=e.open?(e.focus>=.5?'照準一致':'放熱口　狙え'):e.mode==='fire'?'発射':e.mode==='lock'?'射線固定':e.kind==='core'?'炉心':e.kind==='boss'?'旗艦ヴェスパー':'重装砲';
        if(e.kind==='boss')return;
        fieldTag(c,p,w,h,caption,closed?'#c4d3de':'#ffe1a3',pilot,
          {object:batteryBody.bounds,width:87,radius:s*1.24,progress:e.open?e.focus/.5:undefined});}
      if(e.kind==='torpedo'&&f.ark){const dest=P(f.ark.x,f.ark.z);c.setLineDash([2,7]);line(c,p,dest,'#ec978357',1);c.setLineDash([]);}
      if(big){const bw=s*2.3;c.fillStyle='#243040';c.fillRect(p.x-bw/2,p.y-s*1.22,bw,3);c.fillStyle=e.kind==='core'&&!e.open?'#8aa2b6':'#f4b295';c.fillRect(p.x-bw/2,p.y-s*1.22,bw*e.hp/e.max,3);}
    },-.038);
  }
  for(const b of f.shots)inAir(b,()=>{const special=b.kind==='starCannon'||b.kind==='catBeam';
    const tailZ=b.z-(b.kind==='lance'||special?.12:b.grade?.16:b.kind==='wingPulse'?.064:.037);
    const [u,v0]=b.catOrigin?catBeamPoints(world,P,b):[P(b.x-b.vx*.048,tailZ,beamHeight(b,tailZ)),P(b.x,b.z,beamHeight(b,b.z))];
    if(b.kind==='pawRing'){
      const mid=P(b.x,b.z),edge=P(b.x+b.radius,b.z);
      drawPawRing(c,v0,Math.max(13,Math.min(46,Math.hypot(edge.x-mid.x,edge.y-mid.y))),t-b.at);
      return;
    }
    const color=b.kind==='starCannon'?'#ccadff':b.kind==='catBeam'?'#ffe398':b.grade?'#c1ffde':b.kind==='lance'?'#ad9dff':b.kind==='seek'?'#85f8c2':b.kind==='missile'?'#ffd69a':'#7ef8ff';
    const sw=b.grade?unit*(.21+b.grade*.23):Math.max(2.2,unit*(special?.33:.16));
    c.lineCap='round';line(c,u,v0,color+'65',sw*2.05);line(c,u,v0,color,sw);if(b.grade)line(c,u,v0,'#f4ffed',sw*.41);c.lineCap='butt';});
  const cockpitShots=hitFrame?[]:null;
  const glassContacts=v==='cockpit'?[]:null;
  for(const b of f.hostile){
    if(v==='cockpit'&&b.z<world.cameraZ+NEAR)continue;
    const p=P(b.x,b.z),r=Math.max(3.7,unit*.31*p.s);
    const starSize=f.echoActive?Math.max(8,Math.min(20,r*1.85)):0;
    const paint=()=>{
      // Share the actual projected position, including the blend during view changes.
      const radius=starSize?starSize*1.23:r+1;
      controls?.contacts?.push({x:rect.left+p.x,y:rect.top+p.y,r:radius});
      if(glassContacts)glassContacts.push({x:p.x,y:p.y,r:radius});
      if(starSize){
        drawStarFragment(c,p,starSize,f.echoWarning);
        return;
      }
      if(v==='cockpit'||v==='flank')line(c,p,P(b.x+b.vx*.15,b.z+b.vz*.15),'#eea38155',1);
      if(cockpitShots&&b.life>0)cockpitShots.push(p);
      oval(c,p.x,p.y,r*1.65,r*1.65,'#fb675743');oval(c,p.x,p.y,r,r,'#f79562','#ffdc99');oval(c,p.x,p.y,r*.44,r*.44,'#fff4cd');
    };
    if(catBounds&&p.x+r>=catBounds.left&&p.x-r<=catBounds.right&&p.y+r>=catBounds.top&&p.y-r<=catBounds.bottom)labels.push(paint);
    else inAir(b,paint);
  }
  const boost=exitBoostProgress(f);
  if(f.ark?.hp>0&&boost?.kind!=='mira'){
    const a=f.ark,az=a.z+departure*.17,p=P(a.x,az);
    aircraft(world,{x:a.x,z:az,kind:'ark'},t,true);
    world.at(a.x,az,AIR,()=>{
    if(departure>0)for(const side of [-.027,.027]){
      line(c,P(a.x+side,az-.02),P(a.x+side,az-.045-.08*departure),'#98ffe8b0',2);
    }
    c.textAlign='center';c.font='bold 11px sans-serif';c.fillStyle='#adf8e7';c.fillText('ミラ'+(a.guard?'　盾×'+a.guard:''),p.x,p.y-unit*1.72);
    if(a.guard){c.lineWidth=1.5;oval(c,p.x,p.y,unit*1.9,unit*1.9,'#6effd915','#8ae8d7');}
    const bx=p.x-18,by=p.y+unit*1.68;c.fillStyle='#273b49';c.fillRect(bx,by,36,3);c.fillStyle='#87eadc';c.fillRect(bx,by,36*a.hp/a.max,3);
    if(f.repairingMira){const q=P(f.p.x,f.p.z);line(c,p,q,'#8cf8cd',1.5);}
    },-.05);
  }
  const s=unit*(v==='dive'?1.35:1.04);
  if(v!=='cockpit'&&f.p.hp>0){
    if(f.p.inv>0&&activeGift!=='guard'&&Math.floor(t*15)%3===1)
      inAir(f.p,()=>oval(c,pl.x,pl.y,s*1.18,s*1.18,'#63e9c916','#adffff'));
    if(f.transformed)sweptFighter(world,f,bank,pitch);
    else aircraft(world,{x:f.p.x,z:f.p.z,kind:'player',paint:f.paint,bank,pitch},t,true);
    for(let i=0;i<f.gear.option;i++){
      const x=f.p.x+(i===0?-.13:.13),z=f.p.z-.032;
      world.at(x,z,AIR,()=>{const q=P(x,z);oval(c,q.x,q.y,s*.27,s*.27,'#d4fbf7','#5bcabb');});
    }
  }
  if(f.p.shield)inAir(f.p,()=>oval(c,pl.x,pl.y,s*1.34,s*1.34,'#63e9c90c','#83e9cf'),-.031);
  if(activeGift==='guard'&&(gift.end-t>1.3||Math.floor(t*9)%2===0)){
    const r=hitBounds?(hitBounds.right-hitBounds.left)*.66:Math.max(s*1.7,clearance);
    inAir(f.p,()=>oval(c,pl.x,pl.y,r,r*.86,'#93eaff17','#a0f1ff'),-.043);
  }
  for(const link of f.links){
    world.at(link.toX,link.toZ,AIR,()=>{
    const origin=P(link.x+(link.toX<link.x?-.06:.06),link.z),q=P(link.toX,link.toZ);
    c.globalAlpha=Math.max(0,1-(t-link.at)/.18);
    line(c,origin,q,'#68cfdb',4);line(c,origin,q,'#d5fff1',1.4);c.globalAlpha=1;});
  }
  for(const a of f.spark)inAir(a,()=>{const q=P(a.x,a.z);c.globalAlpha=Math.min(1,a.life*3);c.fillStyle=a.color;c.fillRect(q.x,q.y,3,2.2);});
  for(const b of f.blasts)inAir(b,()=>{const q=P(b.x,b.z),u=b.age/.38,r=(.3+u)*(b.large?2.7:1.35)*unit*q.s;
    c.globalAlpha=1-u;c.lineWidth=(1-u)*2.6+.5;oval(c,q.x,q.y,r,r*.83,null,b.large?'#ffd479':'#ffac95');
    if(u<.28)oval(c,q.x,q.y,r*.67,r*.52,'#fff2bc');});
  world.flush();
  if(boost?.kind==='mira'&&boost.progress<1){
    const origin=P(f.ark.x,f.ark.z),u=boost.progress,travel=u*u;
    const limit=v==='flank'?{x:w+16,y:origin.y}:{x:origin.x,y:-16};
    const x=origin.x+(limit.x-origin.x)*travel,y=origin.y+(limit.y-origin.y)*travel;
    const radius=unit*1.45*(1-.61*u),angle=v==='flank'?Math.PI/2:0;
    const tail=radius*(.65+2*u);
    c.save();c.globalAlpha=Math.min(1,(1-u)*5);
    line(c,{x,y},v==='flank'?{x:x-tail,y}:{x,y:y+tail},'#8dffe2',Math.max(1,radius*.18));
    sprite(c,x,y,radius,angle,'ark',t);c.restore();
  }
  for(const label of labels){c.save();label();c.restore();}
  if(v==='cockpit')cockpitGlass(c,w,h,f,bank,pitch,glassContacts);
  if(v==='cockpit'||v==='flank')flightRadar(c,w,h,f);
  if(groundSight)drawCockpitBombSight(c,w,h,groundSight.centre,groundSight.frame,groundSight.locked);
  moonInscription(c,P,f,w,h);
  if(v==='cockpit'){
    const wall=f.walls.find(b=>b.gap!==undefined&&b.z>=f.p.z-WALL_HALF_DEPTH&&b.z<f.p.z+.64);
    if(wall){
      const opening=P(wall.gap,wall.z);
      if(opening.x<12||opening.x>w-12){
        const right=opening.x>w/2,x=right?w-39:39,y=h*.66;
        const label=wall.label??'通過口';
        fieldTag(c,{x,y},w,h,right?label+' →':'← '+label,'#b1ffe0',pilot,{width:63,radius:7});
      }
    }
  }
  targetCallout(c,P,f,w,h,pilot,bossBounds);
  if(f.charging){const q=P(f.p.x,f.p.z+.052),r=3+f.charge*unit*.51;oval(c,q.x,q.y,r*1.5,r*1.5,'#a8ebff44');oval(c,q.x,q.y,r,r,f.charge>=1.65?'#fff3ae':'#95f8fa');}
  if(f.state==='flying'&&f.impact&&t-f.impact.at<.62){
    const a=(t-f.impact.at)/.62,q=P(f.impact.x,f.impact.z),r=unit*(1.1+a*3.2);
    const col=f.impact.shield?'#9df7ff':'#ff816e';c.globalAlpha=1-a;c.lineWidth=2+(1-a)*3;
    oval(c,q.x,q.y,r,r,null,col);
    for(let i=0;i<8;i++){const angle=i*TAU/8+.22,dx=Math.cos(angle),dy=Math.sin(angle);
      line(c,{x:q.x+dx*(r+2),y:q.y+dy*(r+2)},{x:q.x+dx*(r+unit*.7),y:q.y+dy*(r+unit*.7)},col,2);}
    c.strokeStyle=col;c.lineWidth=5;c.strokeRect(2,2,w-4,h-4);c.globalAlpha=1;
  }
  if(f.burstFx>0){const r=(.66-f.burstFx)*Math.max(w,h)*2;c.lineWidth=3+f.burstFx*5;oval(c,pl.x,pl.y,r,r,null,'#9bfff5');}
  if(f.chargeGlow>0){c.fillStyle='rgba(126,241,223,'+f.chargeGlow*.46+')';c.fillRect(0,0,w,h);}
  if(f.state==='flying'&&f.counterFx>0){const r=(.71-f.counterFx)*Math.max(w,h)*1.7;c.lineWidth=2+f.counterFx*3;oval(c,P(0,.80).x,P(0,.80).y,r,r*.66,null,'#ffd998');}
  if(f.recovering&&t-f.clearAt<1.46)clearEffects(c,w,h,f,t-f.clearAt);
  if(hitFrame)drawCockpitHitFrame(c,hitFrame,pl,blend,cockpitShots);
  return {x:pl.x/w,y:pl.y/h,clearance};
}

function wreck(c,q,size,elapsed,kind,angle,reduced){
  const u=Math.min(1,elapsed/1.40),ship=kind==='boss'?size*.062:size*.044;
  c.save();
  const flare=Math.max(0,1-Math.abs(elapsed-.43)/.66);
  if(flare>0){
    const radius=ship*(1.15+flare*(kind==='boss'?4.9:2.7)),light=c.createRadialGradient(q.x,q.y,0,q.x,q.y,radius);
    light.addColorStop(0,'rgba(255,240,186,.83)');light.addColorStop(.28,'rgba(255,154,65,.52)');
    light.addColorStop(.58,'rgba(203,64,55,.25)');light.addColorStop(1,'rgba(130,48,64,0)');
    c.globalAlpha=(reduced?.45:.86)*flare;c.fillStyle=light;c.fillRect(q.x-radius,q.y-radius,2*radius,2*radius);
    if(kind==='boss'){
      const sweep=size*(.035+.57*flare);
      path(c,[[q.x-sweep,q.y],[q.x,q.y-ship*.22*flare],[q.x+sweep,q.y],[q.x,q.y+ship*.22*flare]],'#fff2b7');
      c.lineWidth=1.5;oval(c,q.x,q.y,ship*(1+8*u),ship*(.35+3*u),null,'#ffd0a0');
    }
    c.globalAlpha=1;
  }
  for(let i=0;kind!=='boss'&&i<4;i++){
    const side=i%2?1:-1,up=i<2?-1:1;
    c.save();c.translate(q.x+side*ship*u*(reduced?.4:2.3),q.y+up*ship*u*(reduced?.25:1.7));
    c.rotate(angle+side*up*u*(reduced?0:.63));c.globalAlpha=Math.max(0,1-u);
    c.beginPath();c.rect(side>0?0:-ship*2,up>0?0:-ship*2,ship*2,ship*2);c.clip();
    sprite(c,0,0,ship,0,kind,elapsed);c.restore();
  }
  for(let i=0;i<(reduced?2:5);i++){
    const age=elapsed-i*.145;if(age<0||age>.75)continue;
    const k=age/.75,rx=q.x+Math.sin(i*2.65)*ship*.83,ry=q.y+Math.cos(i*3.9)*ship*.62;
    c.globalAlpha=(1-k)*.82;c.lineWidth=1+(1-k)*4;
    oval(c,rx,ry,ship*(.15+2.75*k),ship*(.12+2.05*k),null,'#ffc775');
    oval(c,rx,ry,ship*(1-k)*.88,ship*(1-k)*.64,'#fff1bd');
  }
  if(!reduced)for(let i=0;i<25;i++){
    const a=i*2.401,length=ship*(1+(i%7)*.54)*u*(kind==='boss'?3.75:2.3),dx=Math.cos(a),dy=Math.sin(a);
    c.globalAlpha=(1-u)*.95;
    line(c,{x:q.x+dx*length,y:q.y+dy*length},{x:q.x+dx*(length+ship*.37),y:q.y+dy*(length+ship*.37)},i%3?'#ffaf70':'#e4f2ed',1+i%3);
  }
  c.restore();
}
export function failureScene(canvas,f,t){
  if(f.escaped){scene(canvas,f,t);return;}
  scene(canvas,f);
  const {c,w,h}=fit(canvas),p=f.endPoint||f.p;
  const q=project(f.view,p.x,p.z,w,h,f.p),ark=f.ark&&f.ark.hp<=0;
  c.fillStyle='rgba(19,6,18,'+Math.min(.52,t*.29)+')';c.fillRect(0,0,w,h);
  wreck(c,q,Math.min(w,h),t,ark?'ark':'player',f.view==='flank'?Math.PI/2:0,matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function clearEffects(c,w,h,f,elapsed){
  if(f.ark)return;
  const target=f.endPoint||f.boss||{x:0,z:.84},q=project(f.view,target.x,target.z,w,h,f.p);
  if(f.boss){
    const lens=(x,z,y)=>project(f.view,x,z,w,h,f.p,y),world=new World(c,f.view,f.p,w,h,lens);
    c.save();c.globalAlpha=Math.max(0,1-elapsed/1.1);mothership(world,f.boss,(f.clearAt??f.t)+elapsed);
    world.breakApart(q,Math.min(1,elapsed/1.1)*(matchMedia('(prefers-reduced-motion: reduce)').matches?.25:1));
    world.flush();c.restore();
  }
  if(f.archive){const radius=Math.min(w,h)*(.08+elapsed*.64);for(let i=0;i<4;i++)oval(c,q.x,q.y,radius*(1-i*.12),radius*(1-i*.12),null,['#9dffee','#81a5ff','#ddb5ff','#ffcd8c'][i]);}
  else if(f.boss||f.sector===1)wreck(c,q,Math.min(w,h),elapsed,f.boss?'boss':'core',f.view==='flank'?Math.PI*1.5:Math.PI,matchMedia('(prefers-reduced-motion: reduce)').matches);
}
// The cruise has no fixed endpoint: it can last through a slow audio load.
// Bank slightly in flight, then level the wings and extend the exhaust on the last chord.
function clearFlyby(c,w,h,t,boost,tide){
  if(boost>=1)return;
  const cruise=1-Math.exp(-t/5),glide=1-boost;
  const travel=.20*cruise+1.04*boost*boost;
  const x=w*((tide?.34:.36)+travel),slope=Math.min(tide?.27:.21,.39*h/w);
  const y=h*(.55+.024*Math.sin(t*1.85)*glide)-w*travel*slope;
  const scale=Math.min(w/465,h/160)*(.98-.16*cruise-.36*boost);
  const length=70+Math.min(1,boost*1.6)*172;
  if(x-length*scale>w)return;
  c.save();c.translate(x,y);c.rotate(-Math.atan(slope)+.042*Math.cos(t*1.85)*glide);
  c.scale(scale,scale);
  drawJetTrails(c,length);
  drawHero(c,0,0,1,t);
  c.restore();
}
export function extraction(canvas,f,elapsed,boost=0,room=Infinity){
  const age=elapsed;
  if(f.clearAt!=null)elapsed+=1.46;
  const {c,w,h}=fit(canvas);
  if(elapsed<1.46&&f.state==='withdrawn'){scene(canvas,f,f.escaped?elapsed:0);return;}
  if(elapsed<1.46){
    scene(canvas,f,f.ark?elapsed:0);
    clearEffects(c,w,h,f,elapsed);
    return;
  }
  drawVista(c,w,h,elapsed,f.sector);
  const u=Math.min(1,elapsed/4.5);
  c.fillStyle='rgba(5,15,27,.29)';c.fillRect(0,0,w,h);
  for(let i=0;i<54;i++){
    const x=((i*177+231)%991)/991*w,y=((i*83+131)%971)/971*h;
    const xx=((x-elapsed*(38+(i%7)*17))%w+w)%w;
    line(c,{x:xx,y},{x:xx+(i%5+1)*(1+3*u),y:y-1},'#a3d9ec72',1);
  }
  if(f.ark?.hp>0&&f.clearAt==null)sprite(c,w*(.29+.57*u),h*(.47-.19*u),Math.min(w,h)*.037,Math.PI/2,'ark',elapsed);
  if(f.clearAt!=null){
    clearFlyby(c,w,Math.min(h,room),age,boost,!!f.tide);
    return;
  }
  c.save();c.translate(w*(.18+.66*u),h*(.62-.29*u));c.rotate(-.17);
  drawHero(c,0,0,Math.min(w/465,h/220)*(1.1-.5*u),elapsed);c.restore();
}
