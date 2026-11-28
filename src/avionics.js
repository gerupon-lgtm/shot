import {SWEEP_RANGE} from './flight.js?v=1.9.1';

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
export function flagshipHull(c,P,b,age,escape=0){
  const dz=escape*escape*.57, origin=(x,z)=>P(b.x+x,b.z+z+dz);
  const orbit=Math.sin(age*4)*.008, lit=b.nodeIndex===3;
  c.save();
  for(const sign of [-1,1]){
    const at=(x,z)=>origin(x*sign,z), plate=(pts,fill,edge)=>panel(c,pts.map(p=>at(...p)),fill,edge);
    const shot=b.nodes[sign<0?0:1],burnt=shot.dead;
    plate([[.02,.23],[.45,.24],[.57,.17],[1.04,.14],[1.19,.025],[1.30,-.075],[1.15,-.14],[.70,-.11],[.42,-.16],[.12,-.12]],'#21293d','#7887a2');
    plate([[.07,.15],[.47,.21],[.58,.13],[1.06,.105],[1.20,-.043],[.87,-.025],[.61,.008],[.27,-.065],[.08,-.07]],burnt?'#46414c':'#596781','#9aa8b6');
    plate([[.21,.128],[.46,.154],[.55,.081],[.73,.06],[.61,.016],[.27,-.025]],'#343d55','#78889d');
    plate([[.75,.005],[1.16,-.04],[1.24,-.085],[1.12,-.113],[.82,-.076]],'#382f45','#796775');
    plate([[.18,-.035],[.40,-.07],[.53,-.145],[.45,-.168],[.24,-.108]],'#606b7c','#899baa');
    for(let i=0;i<7;i++){
      const x=.72+i*.053;stroke(c,[at(x,.067),at(x+.017,.022)],'#222d41',2);
      stroke(c,[at(.27+i*.085,-.074),at(.29+i*.085,-.076)],burnt?'#634b50':'#f6bb79',1.8);
    }
    for(const x of [.33,.73,.88]){
      plate([[x-.038,.11],[x+.047,.111],[x+.04,.165],[x-.027,.17]],'#212a37','#869bad');
      plate([[x-.025,.16],[x+.035,.157],[x+.015,.215+orbit],[x-.01,.23+orbit]],'#72ccdf');
    }
    if(burnt)for(let k=0;k<3;k++)stroke(c,[at(.52+k*.04,-.105),at(.54+k*.05,-.05),at(.52+k*.065,-.01)],'#b4694f',1.3);
  }
  const body=(pts,fill,edge)=>panel(c,pts.map(p=>origin(...p)),fill,edge);
  body([[-.23,.17],[-.11,.30],[.10,.30],[.24,.17],[.18,-.13],[.08,-.24],[-.08,-.24],[-.18,-.13]],'#354059','#9ea7af');
  body([[-.16,.12],[-.09,.25],[.08,.25],[.16,.12],[.12,.02],[-.12,.02]],'#727e91','#b9c4cd');
  body([[-.099,.16],[-.06,.218],[.062,.218],[.1,.16]],'#192e40','#8dc9cf');
  for(let i=-2;i<=2;i++)stroke(c,[origin(i*.025,.177),origin(i*.025+.01,.197)],'#91f3e9',1.4);
  for(const sign of [-1,1]){
    body([[sign*.055,-.075],[sign*.14,-.045],[sign*.103,-.167],[sign*.042,-.189]],lit?'#926956':'#586074','#a4a8b0');
  }
  c.restore();
}
export function flagshipNode(c,P,e,unit,open){
  const p=P(e.x,e.z),r=clamp(unit*p.s,7,17),active=open?'#ffda86':'#8594a2';
  c.save();c.translate(p.x,p.y);c.strokeStyle='#7a859a';c.lineWidth=1.4;
  c.fillStyle=e.flash?'#fff2c2':'#243145';c.fillRect(-r,-r*.73,r*2,r*1.46);c.strokeRect(-r,-r*.73,r*2,r*1.46);
  if(e.order<2){for(const side of [-1,1]){const q=P(e.x+side*.034,e.z-.075);stroke(c,[{x:side*r*.4,y:0},{x:q.x-p.x,y:q.y-p.y}],active,3);}}
  circle(c,{x:0,y:0},r*.66,'#192432',active);
  if(open){circle(c,{x:0,y:0},r*.26,e.flash?'#fff':'#ffe3a7');}
  else{c.strokeStyle='#9aabba';c.beginPath();c.arc(0,0,3,Math.PI,TAU);c.stroke();c.fillStyle='#a1adb9';c.fillRect(-3.5,0,7,4.5);}
  if(e.shot<.6&&e.parent.mode!=='arrive')circle(c,{x:0,y:r*.77},2.6,'#ff9272');
  c.restore();
}
export function targetCallout(c,P,f,w,h){
  const b=f.boss;if(!b||b.dead||f.state!=='flying'||b.mode==='arrive')return;
  const e=b.nodes[b.nodeIndex]||b,opened=e===b?b.open:f.nodeOpen(e),q=P(e.x,e.z);
  const gutter=9,tx=clamp(q.x,gutter,w-gutter),ty=clamp(q.y,gutter,h-gutter);
  const coreOrders={aim:'射線を誘導',lock:'射線から離脱',fire:'主砲を回避',rest:'次の開口を待て'};
  const title=e===b?(opened?'放熱口を撃て':coreOrders[b.mode]||'開口を待て'):
    !opened?'次の標的':(b.ringed?['① 外環を撃て','② 中環を撃て','③ 内環を撃て']:['① 副砲を撃て','② 副砲を撃て','③ 発電器を撃て'])[e.order];
  const tone=opened?'#ffda88':'#a9c4d3', rad=clamp(Math.min(w,h)*.042,12,22);
  const boxW=93,boxH=30,x=clamp(tx<w*.5?tx+rad+12:tx-rad-12-boxW,4,w-boxW-4);
  const y=clamp(ty+rad+10,Math.min(56,h*.19),h-boxH-6),join=x>tx?x:x+boxW;
  c.save();c.lineWidth=1.8;c.strokeStyle=tone;
  for(const sx of [-1,1])for(const sy of [-1,1]){
    c.beginPath();c.moveTo(tx+sx*(rad-6),ty+sy*rad);c.lineTo(tx+sx*rad,ty+sy*rad);c.lineTo(tx+sx*rad,ty+sy*(rad-6));c.stroke();
  }
  stroke(c,[{x:tx+(join>tx?rad:-rad),y:ty},{x:(tx+join)/2,y:ty},{x:join,y:y+7}],tone,1);
  panel(c,[{x,y},{x:x+boxW-6,y},{x:x+boxW,y:y+6},{x:x+boxW,y:y+boxH},{x,y:y+boxH}],'#101c26ec',tone);
  c.textAlign='left';c.textBaseline='alphabetic';c.fillStyle=tone;c.font='8px monospace';
  c.fillText(e===b?'CORE  /  '+b.plates+' PLATES':'TARGET  0'+(e.order+1)+' / 03',x+6,y+10);
  c.font='bold 11px sans-serif';c.fillText(title,x+6,y+24);c.restore();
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
export function cockpitGlass(c,w,h,f){
  const cx=w*.5,y=h*.47,r=clamp(Math.min(w,h)*.027,6,14),tint='#a3edcf';
  c.save();
  const edge=c.createRadialGradient(cx,h*.43,Math.min(w,h)*.20,cx,h*.45,Math.max(w,h)*.75);
  edge.addColorStop(0,'#789fb300');edge.addColorStop(.72,'#476a7e0e');edge.addColorStop(1,'#09111c85');
  c.fillStyle=edge;c.fillRect(0,0,w,h);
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
  // This near-field pip marks the craft's actual collision plane in the projection.
  const near=h*.805;
  for(const side of [-1,1])stroke(c,[{x:cx+side*9,y:near+3},{x:cx+side*4,y:near},{x:cx+side*2,y:near}],'#b7f2da',1.2);
  const tilt=f.bank*5;
  for(const s of [-1,1])stroke(c,[{x:cx+s*w*.08,y:y+s*tilt},{x:cx+s*w*.13,y:y+s*tilt*1.4}],'#89cbb094');
  // Plan-view radar stays fixed to the aircraft's heading, including contacts behind it.
  const rr=clamp(Math.min(w,h)*.072,19,32);
  const drillOffset=f.lesson&&w>h?Math.min(88,h*.23):0;
  const rc={x:rr+10,y:h-rr-10-drillOffset};
  c.font='bold 9px monospace';c.fillStyle='#b9edd9';c.textAlign='left';
  c.fillText('RDR',rc.x+rr+4,rc.y+2);
  circle(c,rc,rr,'#0b1e24e6','#6dac9c');circle(c,rc,rr*.53,null,'#355a54');
  stroke(c,[{x:rc.x,y:rc.y-rr},{x:rc.x,y:rc.y+rr}],'#385e55');
  stroke(c,[{x:rc.x-rr,y:rc.y},{x:rc.x+rr,y:rc.y}],'#385e55');
  const locks=f.transformed?f.sweepTargets():[];
  const blip=(x,z)=>{
    const dx=(x-f.p.x)/1.4,dy=(f.p.z-z)/1.12,k=(rr-3)/Math.max(1,Math.hypot(dx,dy));
    return {x:rc.x+dx*k,y:rc.y+dy*k};
  };
  c.fillStyle='#ffb194';
  for(const shot of f.hostile){
    if(Math.abs(shot.x-f.p.x)>.7||Math.abs(shot.z-f.p.z)>.52)continue;
    const p=blip(shot.x,shot.z);c.fillRect(p.x-1,p.y-1,2,2);
  }
  for(const e of f.enemies){if(e.dead)continue;
    const p=blip(e.x,e.z),target=f.boss&&(f.boss.nodes?.[f.boss.nodeIndex]||f.boss)===e;
    circle(c,p,target?2.9:1.65,target?'#ffe397':'#f49c81');
    if(locks.includes(e))circle(c,p,4,null,'#95f7db');
  }
  panel(c,[{x:rc.x,y:rc.y-3},{x:rc.x-2.6,y:rc.y+2},{x:rc.x+2.6,y:rc.y+2}],tint);
  c.restore();
}
