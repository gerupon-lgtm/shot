import {SWEEP_RANGE,PILOT_BULLET_BOX,ESCORT_TIME} from './flight.js?v=3.13.1';
import {FLIGHT_EDGE,ARCHIVE_HALF,archiveGateZ} from './gates.js?v=3.13.1';
import {GATE_LANES,STAR_CHART_GATES,moonGuide} from './expedition.js?v=3.13.1';
import {tideExitZ} from './campaign.js?v=3.13.1';

const TAU=Math.PI*2;
const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
function stroke(c,points,color,width=1,close=false){
  c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));
  if(close)c.closePath();c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function panel(c,points,fill,edge){
  c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();
  c.fillStyle=fill;c.fill();if(edge){c.lineWidth=1;c.strokeStyle=edge;c.stroke();}
}
function circle(c,p,r,color,outline){
  c.beginPath();c.arc(p.x,p.y,r,0,TAU);if(color){c.fillStyle=color;c.fill();}
  if(outline){c.strokeStyle=outline;c.lineWidth=1.4;c.stroke();}
}
function overlap(x,y,width,height,box){
  if(!box)return 0;
  return Math.max(0,Math.min(x+width,box.right+5)-Math.max(x,box.left-5))*
    Math.max(0,Math.min(y+height,box.bottom+5)-Math.max(y,box.top-5));
}
function calloutPosition(p,width,height,w,h,r,pilot,object,above=false,top=4){
  const edge=4, minY=Math.min(top,h-height-edge);
  const preferredX=p.x-width/2, preferredY=above?p.y-r-height:p.y+r;
  const place=(x,y)=>({x:clamp(x,edge,w-width-edge),y:clamp(y,minY,h-height-edge)});
  const first=place(preferredX,preferredY);
  const anchor={left:p.x-r+2,right:p.x+r-2,top:p.y-r+2,bottom:p.y+r-2};
  const obstruction=({x,y})=>(overlap(x,y,width,height,pilot)+overlap(x,y,width,height,pilot?.hitBounds))*32+
    overlap(x,y,width,height,pilot?.gearBounds)*24+
    overlap(x,y,width,height,anchor)*12+overlap(x,y,width,height,object)*3;
  if(!obstruction(first))return first;
  const xs=[preferredX,p.x-r-width-4,p.x+r+4,edge,w-width-edge];
  const ys=[preferredY,p.y-r-height-4,p.y+r+4,minY,h-height-edge];
  for(const box of [object,pilot,pilot?.hitBounds,pilot?.gearBounds]){
    if(!box)continue;
    xs.push(box.left-width-6,box.right+6);
    ys.push(box.top-height-6,box.bottom+6);
  }
  let best=first,bestCost=Infinity;
  for(const x of xs)for(const y of ys){
    const candidate=place(x,y);
    const distance=Math.hypot(candidate.x-first.x,candidate.y-first.y);
    const cost=obstruction(candidate)+distance*.5;
    if(cost<bestCost){best=candidate;bestCost=cost;}
  }
  return best;
}
function outlinedText(c,text,x,y,width){
  c.strokeStyle='#07111af2';c.lineWidth=2.6;c.lineJoin='round';
  c.strokeText(text,x,y,width);c.fillText(text,x,y,width);
}
function guideLine(c,p,x,y,width,height,radius,tone){
  const join={x:clamp(p.x,x,x+width),y:clamp(p.y,y,y+height)};
  const dx=join.x-p.x,dy=join.y-p.y,reach=Math.max(Math.abs(dx),Math.abs(dy));
  if(reach>radius)stroke(c,[{x:p.x+dx*radius/reach,y:p.y+dy*radius/reach},join],tone+'a6',1);
}
export function fieldTag(c,p,w,h,text,tone,pilot,{object,width=74,radius=12,above=false,progress}={}){
  if(w<24||h<29||p.x<-radius||p.x>w+radius||p.y<-radius||p.y>h+radius)return;
  c.save();
  c.font='bold 11px sans-serif';
  width=Math.min(width,w-8,Math.max(progress==null?0:44,Math.ceil(c.measureText(text).width)+12));
  const height=progress==null?17:21;
  const {x,y}=calloutPosition(p,width,height,w,h,radius,pilot,object,above);
  guideLine(c,p,x,y,width,height,Math.max(5,radius-4),tone);
  c.fillStyle='#101c264d';c.fillRect(x,y,width,height);
  c.fillStyle=tone;c.textAlign='center';c.textBaseline='alphabetic';
  outlinedText(c,text,x+width/2,y+12,width-6);
  if(progress!=null){
    c.fillStyle='#35465192';c.fillRect(x+7,y+16,width-14,2);
    c.fillStyle=tone;c.fillRect(x+7,y+16,(width-14)*clamp(progress,0,1),2);
  }
  c.restore();
}
export function targetCallout(c,P,f,w,h,pilot,hull){
  const b=f.boss;if(!b||b.dead||f.state!=='flying'||b.mode==='arrive')return;
  const e=b.nodes[b.nodeIndex]||b,opened=e===b?b.open:f.nodeOpen(e),q=P(e.x,e.z);
  const gutter=9,tx=clamp(q.x,gutter,w-gutter),ty=clamp(q.y,gutter,h-gutter);
  const coreOrders={aim:'射線を誘導',lock:'射線から離脱',fire:'主砲を回避',rest:'次の開口を待て'};
  const title=e===b?(opened?'放熱口を撃て':coreOrders[b.mode]||'開口を待て'):
    !opened?'次の標的':(b.ringed?['① 外環を撃て','② 中環を撃て','③ 内環を撃て']:['① 副砲を撃て','② 副砲を撃て','③ 発電器を撃て'])[e.order];
  const breached=f.t<e.breachUntil,jammed=f.t<b.jammedUntil;
  const tone=breached||jammed?'#93ffe2':opened?'#ffda88':'#a9c4d3', rad=clamp(Math.min(w,h)*.042,12,22);
  const boxW=Math.min(105,w-8),boxH=34;
  c.save();c.lineWidth=1.8;c.strokeStyle=tone;
  for(const sx of [-1,1])for(const sy of [-1,1]){
    c.beginPath();c.moveTo(tx+sx*(rad-6),ty+sy*rad);c.lineTo(tx+sx*rad,ty+sy*rad);c.lineTo(tx+sx*rad,ty+sy*(rad-6));c.stroke();
  }
  if((f.attract&&!f.showcase)||boxW<24||h<boxH+8){c.restore();return;}
  const anchor={x:tx,y:ty};
  const {x,y}=calloutPosition(anchor,boxW,boxH,w,h,rad+9,pilot,hull,false,Math.min(74,h*.27));
  guideLine(c,anchor,x,y,boxW,boxH,rad,tone);
  panel(c,[{x,y},{x:x+boxW-6,y},{x:x+boxW,y:y+6},{x:x+boxW,y:y+boxH},{x,y:y+boxH}],'#101c264d',tone+'a6');
  c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=tone;c.font='8px monospace';
  const tip=f.weaponTip;
  const part=e===b?'中央装甲　残り'+b.plates+'枚':['① 副砲','② 副砲','③ 発電器'][e.order];
  if(tip)c.font='bold 9px sans-serif';
  outlinedText(c,tip?part:e===b?'CORE  /  '+b.plates+' PLATES':'TARGET  0'+(e.order+1)+' / 03',x+6,y+10,boxW-12);
  const salvo=b.salvoAt>f.t&&b.salvoAt-f.t<1.5&&(b.ringed||b.mode==='shield');
  c.font='bold 11px sans-serif';outlinedText(c,tip?tip.label:jammed?'砲撃停止':salvo?(f.energy>=100?'斉射前　Burst':'斉射接近'):breached?'装甲破断・追撃':title,x+6,y+24,boxW-12);
  const hp=e===b?(b.hp-(b.plates-1)*b.plateHP)/b.plateHP:e.hp/e.max;
  c.fillStyle='#35465192';c.fillRect(x+6,y+28,boxW-12,3);c.fillStyle=tone;c.fillRect(x+6,y+28,(boxW-12)*clamp(hp,0,1),3);c.restore();
}
export function sweepDisplay(c,P,f,unit){
  const {x,z}=f.p,targets=f.sweepTargets();c.save();
  c.setLineDash([3,6]);
  for(const side of [-1,1]){
    const arc=[];for(let i=0;i<=26;i++){const a=-1.43+i*2.86/26;arc.push(P(x+side*Math.cos(a)*SWEEP_RANGE.x,z+Math.sin(a)*SWEEP_RANGE.z));}
    stroke(c,arc,'#76e7dc73',1.1);
  }
  c.setLineDash([]);
  for(const e of targets){
    const p=P(e.x,e.z),sg=e.x<x?-1:1,r=clamp(unit*p.s*1.25,8,22);
    const from=P(x+sg*.075,z);c.setLineDash([2,6]);stroke(c,[from,p],'#95f8e38c',1.2);c.setLineDash([]);
    for(const s of [-1,1])stroke(c,[{x:p.x+s*(r-4),y:p.y-r*.56},{x:p.x+s*r,y:p.y-r*.56},{x:p.x+s*r,y:p.y+r*.56},{x:p.x+s*(r-4),y:p.y+r*.56}],'#adffea',1.7);
  }
  c.restore();
}
// Project the same four world-space boundaries tested against each hostile projectile centre.
export function cockpitHitFrame(P,p){
  const {halfWidth,halfDepth}=PILOT_BULLET_BOX;
  const left=p.x-halfWidth,right=p.x+halfWidth,front=p.z+halfDepth,back=p.z-halfDepth;
  return [P(left,front),P(right,front),P(right,back),P(left,back)];
}
// Each projectile lights its nearest finite edge. Several projectiles can light different edges.
export function cockpitEdgeGlow(frame,shots){
  const span=Math.hypot(frame[1].x-frame[0].x,frame[1].y-frame[0].y);
  const reach=clamp(span*.38,17,34);
  const glow=[0,0,0,0];
  for(const shot of shots){
    let nearest=-1, nearestSq=reach*reach;
    for(let i=0;i<frame.length;i++){
      const a=frame[i],b=frame[(i+1)%frame.length],dx=b.x-a.x,dy=b.y-a.y;
      const along=clamp(((shot.x-a.x)*dx+(shot.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
      const ex=shot.x-a.x-along*dx,ey=shot.y-a.y-along*dy,distanceSq=ex*ex+ey*ey;
      if(distanceSq<nearestSq){nearest=i;nearestSq=distanceSq;}
    }
    if(nearest>=0){
      const strength=Math.min(1,(1-Math.sqrt(nearestSq)/reach)*1.3);
      glow[nearest]=Math.max(glow[nearest],strength);
    }
  }
  return glow;
}
function cornerTip(corner,towards,length){
  const dx=towards.x-corner.x,dy=towards.y-corner.y;
  const t=Math.min(.5,length/(Math.hypot(dx,dy)||1));
  return {x:corner.x+dx*t,y:corner.y+dy*t};
}
export function drawCockpitHitFrame(c,frame,centre,opacity,shots){
  c.save();c.globalAlpha*=opacity;c.lineJoin='round';c.lineCap='round';
  const span=Math.hypot(frame[1].x-frame[0].x,frame[1].y-frame[0].y);
  const length=clamp(span*.12,6,11);
  for(let i=0;i<frame.length;i++){
    const corner=frame[i];
    const mark=[cornerTip(corner,frame[(i+3)%4],length),corner,cornerTip(corner,frame[(i+1)%4],length)];
    stroke(c,mark,'#0a252dd6',3.2);
    stroke(c,mark,'#a6d8d4',1.45);
  }
  const wing=[[-7,2],[-2,.8],[0,-2],[2,.8],[7,2]].map(([x,y])=>({x:centre.x+x,y:centre.y+y}));
  stroke(c,wing,'#10282fdf',3.2);
  stroke(c,wing,'#d2f1e8',1.35);
  const glow=cockpitEdgeGlow(frame,shots);
  for(let i=0;i<glow.length;i++){
    if(!glow[i])continue;
    const a=frame[i],b=frame[(i+1)%frame.length];
    const light=c.createLinearGradient(a.x,a.y,b.x,b.y);
    light.addColorStop(0,'#9de2cb88');light.addColorStop(.2,'#acffdb');
    light.addColorStop(.8,'#bfffe2');light.addColorStop(1,'#9de2cb88');
    c.save();c.globalAlpha*=glow[i];
    stroke(c,[a,b],'#132b31',4.2);stroke(c,[a,b],light,2.25);
    c.restore();
  }
  c.restore();
}
export function drawCockpitBombSight(c,w,h,centre,frame,locked){
  const tone=locked?'#ffe195':'#defbf1';
  const radius=locked?9:7;
  c.save();
  c.lineJoin='round';
  c.lineCap='round';
  const outline='#091820';
  for(let i=0;i<frame.length;i++){
    const corner=frame[i],length=locked?13:9;
    const mark=[cornerTip(corner,frame[(i+3)%4],length),corner,cornerTip(corner,frame[(i+1)%4],length)];
    stroke(c,mark,outline,5);
    stroke(c,mark,tone,locked?2.6:1.7);
  }
  const diamond=[[0,-radius],[radius,0],[0,radius],[-radius,0]]
    .map(([dx,dy])=>({x:centre.x+dx,y:centre.y+dy}));
  panel(c,diamond,locked?'#43341ce6':'#0c232bdc');
  stroke(c,diamond,outline,5,true);
  stroke(c,diamond,tone,2.2,true);
  if(locked)circle(c,centre,2.6,tone);

  const label=locked?'投弾圏内':'爆撃照準';
  c.font='bold 13px sans-serif';
  const width=Math.ceil(c.measureText(label).width)+14;
  const top=Math.min(...frame.map(p=>p.y)),bottom=Math.max(...frame.map(p=>p.y));
  const right=Math.max(...frame.map(p=>p.x));
  const below=bottom+27<=h;
  const x=clamp(below?centre.x-width/2:right+8,4,w-width-4);
  const y=clamp(below?bottom+4:Math.max(top,centre.y-10),4,h-24);
  c.fillStyle='#0a1722ec';c.fillRect(x,y,width,20);
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=tone;
  c.fillText(label,x+width/2,y+10);
  c.restore();
}
export function cockpitGlass(c,w,h,f,bank=0,pitch=0,contacts=[]){
  const cx=w*.5,y=h*.47,r=clamp(Math.min(w,h)*.027,6,14),tint='#a3edcf';
  c.save();
  const edge=c.createRadialGradient(cx,h*.43,Math.min(w,h)*.20,cx,h*.45,Math.max(w,h)*.75);
  edge.addColorStop(0,'#789fb300');edge.addColorStop(.72,'#476a7e0e');edge.addColorStop(1,'#09111c85');
  c.fillStyle=edge;c.fillRect(0,0,w,h);
  // Cut only the window posts, keeping the depth order of shots, stars and walls.
  // Clip separately so intersecting circles stay clear where they overlap.
  for(const {x,y,r} of contacts){
    const side=Math.min(x,w-x);
    if(side>w*.235+r||side< -r||y< -r||y>h+r)continue;
    c.beginPath();c.rect(0,0,w,h);c.moveTo(x+r,y);c.arc(x,y,r,0,TAU);c.clip('evenodd');
  }
  for(const s of [-1,1]){
    const a=s<0?0:w;
    // Side posts converge toward the brow. Keep the centre of the windscreen clear.
    const glass=(x,v)=>({x:a-s*w*x,y:h*v});
    const metal=c.createLinearGradient(a,0,a-s*w*.17,0);
    metal.addColorStop(0,'#070d15');metal.addColorStop(.38,'#384a56');metal.addColorStop(.57,'#75858a');metal.addColorStop(.66,'#29353e');metal.addColorStop(1,'#111d28');
    c.save();c.translate(a,0);c.scale(-s,1);c.beginPath();c.moveTo(0,h*.66);
    c.bezierCurveTo(w*.012,h*.80,w*.075,h*.88,w*.235,h*.977);
    c.lineTo(w*.225,h);c.lineTo(0,h);c.closePath();c.restore();c.fillStyle=metal;c.fill();
    panel(c,[[0,.04],[.078,0],[.101,0],[.027,.113],[.012,.48],[0,.57]].map(p=>glass(...p)),'#1b303dee','#556f78');
    stroke(c,[[.086,0],[.019,.106],[.006,.46]].map(p=>glass(...p)),'#9babb0',1);
    panel(c,[[0,.58],[.012,.55],[.029,.71],[.122,.84],[.16,.87],[.155,.9],[.104,.88],[.012,.75]].map(p=>glass(...p)),'#203039e6','#5e777c');
    for(let i=0;i<3;i++)stroke(c,[glass(.032+i*.021,.77+i*.03),glass(.04+i*.021,.773+i*.03)],'#a9c6c0',1.3);
    stroke(c,[glass(.018,.80),glass(.07,.882),glass(.196,.967)],'#a3c5cb66',1.0);
    stroke(c,[{x:cx+s*r*.55,y},{x:cx+s*r*1.8,y},{x:cx+s*r*2.65,y:y-3}],tint,1.3);
  }
  circle(c,{x:cx,y},2,null,tint);
  const tilt=bank*Math.min(w,h)*.028,level=y+pitch*h*.024;
  for(const s of [-1,1]){
    const a={x:cx+s*w*.08,y:level+s*tilt};
    const b={x:cx+s*w*.15,y:level+s*tilt*1.65};
    stroke(c,[a,b,{x:b.x,y:b.y+5}],'#89cbb094');
  }
  c.restore();
}
export function radarPosition(view,x,z,pilotZ,frame){
  const lane=(x+FLIGHT_EDGE)/(2*FLIGHT_EDGE);
  const depth=(z-pilotZ+.42)/1.30;
  return view==='flank'
    ?{x:frame.left+depth*frame.width,y:frame.top+lane*frame.height}
    :{x:frame.left+lane*frame.width,y:frame.top+(1-depth)*frame.height};
}
const RADAR_ENEMY='#ff5260',RADAR_SHOT='#ffe450',STAR_MINT='#5bffac';
const starPoints=Array.from({length:10},(_,i)=>{
  const angle=i*Math.PI/5,r=i%2?.47:1;
  return [r*Math.sin(angle),-r*Math.cos(angle)];
});
// Keep the same silhouette on the radar and in the playfield. Only the rim warns of expiry.
export function drawStarFragment(c,p,r,warning,radar=false){
  c.save();
  if(!radar){
    circle(c,p,r*1.23,warning?'#ff9a352b':'#52ffa633',warning?'#ffb350':null);
  }
  c.beginPath();
  for(let i=0;i<starPoints.length;i++){
    const [dx,dy]=starPoints[i],x=p.x+r*dx,y=p.y+r*dy;
    if(i)c.lineTo(x,y);else c.moveTo(x,y);
  }
  c.closePath();c.lineJoin='round';
  c.lineWidth=radar?1.3:3;c.strokeStyle='#07322e';c.stroke();
  c.fillStyle=STAR_MINT;c.fill();
  if(!radar){
    c.lineWidth=1;c.strokeStyle='#e2ffeb';c.stroke();
  }
  c.restore();
}
export function flightRadar(c,w,h,f){
  if(f.attract&&!f.showcase)return;
  const width=clamp(w*.29,94,146),height=clamp(h*.30,74,108);
  const x=8,y=Math.min(h-height-3,Math.max(69,h-height-8-(f.lesson&&w>h?Math.min(66,h*.20):0)));
  const trail=f.archive?.moonTrail,guide=moonGuide(trail,f.p,f.view);
  const textHint=guide&&f.difficulty.id==='easy';
  const left=x+7,right=x+width-7,top=y+15,bottom=y+height-(textHint?17:7);
  const span=right-left,side=f.view==='flank';
  const frame={left,top,width:span,height:bottom-top};
  const pos=(x,z)=>radarPosition(f.view,x,z,f.p.z,frame);
  const segment=(lo,hi,z,color,weight=2)=>stroke(c,[pos(lo,z),pos(hi,z)],color,weight);
  const area=(lo,hi,near,far,color)=>{
    const a=pos(lo,far),b=pos(hi,near);
    c.fillStyle=color;
    c.fillRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(a.x-b.x),Math.abs(a.y-b.y));
  };
  c.save();
  c.fillStyle='#081922eb';c.fillRect(x,y,width,height);
  c.strokeStyle=textHint?'#f6d28a':'#6da995';c.lineWidth=1;c.strokeRect(x+.5,y+.5,width-1,height-1);
  c.fillStyle='#d5f4e9';c.font='bold 10px sans-serif';c.textAlign='left';c.textBaseline='top';
  c.fillText(guide?'月の塔':'レーダー',left,y+3,span-40);
  if(f.echoActive){
    drawStarFragment(c,{x:right-33,y:y+8},4.6,false,true);
    c.fillStyle=f.echoWarning?'#ffbf68':STAR_MINT;
    c.fillText(f.echoWarning?'注意':'回収',right-24,y+3,24);
  }else{
    circle(c,{x:right-35,y:y+8},2.5,RADAR_ENEMY);
    c.fillStyle='#ff9494';c.fillText('敵',right-30,y+3,10);
    c.fillStyle=RADAR_SHOT;c.fillRect(right-16,y+6.5,3,3);
    c.fillText('弾',right-10,y+3,10);
  }
  c.save();c.beginPath();c.rect(left,top,span,bottom-top);c.clip();
  const back=f.p.z-.42,front=f.p.z+.88;
  stroke(c,[pos(0,back),pos(0,front)],'#37605d');
  segment(-FLIGHT_EDGE,FLIGHT_EDGE,f.p.z,'#416660',1);
  for(const wall of f.walls){
    if(wall.halfWidth!==undefined){
      area(wall.x-wall.halfWidth,wall.x+wall.halfWidth,wall.z-wall.halfDepth,wall.z+wall.halfDepth,'#788c98');
    }else{
      const half=wall.width/2;
      segment(-FLIGHT_EDGE,wall.gap-half,wall.z,'#899ea7');
      segment(wall.gap+half,FLIGHT_EDGE,wall.z,'#ba9359');
    }
  }
  for(const site of f.ground){
    if(site.hp<=0||site.kind==='relay'&&!site.revealed)continue;
    const p=pos(site.x,site.z);
    c.fillStyle='#b4b7dc';c.fillRect(p.x-2,p.y-2,4,4);
  }
  if(f.archive?.row){
    for(const lane of GATE_LANES)segment(lane-ARCHIVE_HALF,lane+ARCHIVE_HALF,archiveGateZ(f.archive.row),'#82e5c9',2.3);
  }
  if(f.archive?.phase==='dispatch'){
    for(const gate of STAR_CHART_GATES)segment(gate.x-.24,gate.x+.24,f.archive.choiceZ,gate.color);
  }
  if(f.tide){
    if(f.tide.width){
      area(f.tide.center-f.tide.width,f.tide.center+f.tide.width,back,front,'#48bdad26');
    }
    segment(-FLIGHT_EDGE,FLIGHT_EDGE,tideExitZ(f),'#9fffe2',2.5);
  }
  if(f.ark?.hp>0){
    if(f.t>=ESCORT_TIME-14)segment(f.exitGate.x-.24,f.exitGate.x+.24,f.exitGate.z,'#9fffe2',2.5);
    circle(c,pos(f.ark.x,f.ark.z),2.7,'#9fffe2');
  }
  const locks=f.transformed?f.sweepTargets():[];
  for(const e of f.enemies){
    if(e.dead)continue;
    const p=pos(e.x,e.z),target=f.boss&&(f.boss.nodes?.[f.boss.nodeIndex]||f.boss)===e;
    circle(c,p,target?3:2.2,RADAR_ENEMY,target?'#ffd5d2':null);
    if(locks.includes(e))circle(c,p,4.6,null,'#ff948b');
  }
  c.fillStyle=RADAR_SHOT;
  for(const shot of f.hostile){
    if(Math.abs(shot.x-f.p.x)>.82||Math.abs(shot.z-f.p.z)>.7)continue;
    const p=pos(shot.x,shot.z);
    if(f.echoActive)drawStarFragment(c,p,3.5,false,true);
    else c.fillRect(p.x-1.25,p.y-1.25,2.5,2.5);
  }
  if(guide){
    const z=Math.max(f.p.z-.28,Math.min(f.p.z+.85,guide.z));
    if(textHint){
      segment(guide.left,guide.right,z,'#0a1319',6);
      segment(guide.left,guide.right,z,'#ffe395',3);
    }else{
      segment(-FLIGHT_EDGE,FLIGHT_EDGE,z,'#9ac9bc',1.5);
      const tower=pos(trail.towerX,trail.towerZ);
      circle(c,tower,3,'#081922','#b9e4d8');
    }
  }
  const p=pos(f.p.x,f.p.z);
  const pilot=side
    ?[{x:p.x+5,y:p.y},{x:p.x-3,y:p.y-4},{x:p.x-3,y:p.y+4}]
    :[{x:p.x,y:p.y-5},{x:p.x-4,y:p.y+3},{x:p.x+4,y:p.y+3}];
  panel(c,pilot,'#c3fff0','#172a30');
  c.restore();
  if(textHint){
    c.fillStyle='#ffe395';
    c.fillText(guide.label,left,bottom+4,span);
  }
  c.restore();
}
