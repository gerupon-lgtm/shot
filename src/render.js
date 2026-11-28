import {drawVista, drawHero} from './art.js?v=1.9.0';
import {ARMS,SECTORS,EFFECT_TIME,ESCORT_TIME} from './flight.js?v=1.9.0';
import {flagshipHull,flagshipNode,targetCallout,sweepDisplay,cockpitGlass} from './avionics.js?v=1.9.0';
import {sectorScenery,crownHull,archiveScene} from './spectacle.js?v=1.9.0';
const TAU=Math.PI*2;
const palette=['#a09af9','#ff965b','#7ce3df','#7be7cb','#eab178'];
const skies=[['#070b1c','#111c36','#293859'],['#120e1b','#292132','#4b3037'],['#04131d','#0c2739','#194853'],['#081322','#122e40','#205050'],['#140f23','#37263b','#694135']];
const stars=Array.from({length:95},(_,i)=>({x:((i*317+139)%983)/983,y:((i*i*31+43)%953)/953,r:i%9===0?1.7:.85}));
function path(c,pts,col,stroke){
  c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();
  if(col){c.fillStyle=col;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}
}
function line(c,a,b,color,width=1){c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();}
function oval(c,x,y,rx,ry,color,stroke){
  c.beginPath();c.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);
  if(color){c.fillStyle=color;c.fill();}if(stroke){c.strokeStyle=stroke;c.stroke();}
}
export function fit(canvas) {
  const rect=canvas.getBoundingClientRect(),w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height)),d=Math.min(window.devicePixelRatio||1,1.6);
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);}
  const c=canvas.getContext('2d');c.setTransform(d,0,0,d,0,0);return {c,w,h};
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
export function project(view,x,z,w,h,pilot={x:0,z:.2}){
  if(view==='cockpit'){
    const dz=z-pilot.z,k=1/(1+2.85*Math.max(0,dz));
    return {x:w*(.5+(x-pilot.x)*.90*k),y:h*(.225+.58*k+Math.max(0,-dz)*.95),s:.30+1.15*k};
  }
  if(view==='flank')return{x:w*(.075+.85*z),y:h*(.49-.363*x-.034*z),s:.87+x*.07};
  if(view==='dive'){const near=1-z,k=.24+.84*near;return{x:w*(.5+x*k*.47),y:h*(.19+.73*near*(.43+.57*near)),s:.44+.67*near};}
  return{x:w*(.5+x*.445),y:h*(.915-.815*z),s:.83};
}
function terrain(c,f,w,h,P){
  const {sector:s,view:v,t}=f,col=palette[s];
  if(v==='flank'){drawVista(c,w,h,t,s);c.fillStyle='rgba(1,8,16,.45)';c.fillRect(0,0,w,h);}
  else{
    const g=c.createLinearGradient(0,0,0,h);skies[s].forEach((color,i)=>g.addColorStop(i*.5,color));c.fillStyle=g;c.fillRect(0,0,w,h);
    for(const a of stars){let y=(a.y*h+t*(v==='dive'?3:13)*a.r)%h;c.fillStyle=a.r>1?'#7c98b6':'#52647d';c.fillRect(a.x*w,y,a.r,a.r);}
    if(v==='dive'||v==='cockpit'){
      const horizon=v==='cockpit'?h*.225:P(0,1).y;
      c.save();c.beginPath();c.rect(0,0,w,horizon+4);c.clip();drawVista(c,w,Math.max(horizon+4,h*.28),t,s);c.restore();
      c.fillStyle=col+'48';c.fillRect(0,horizon,w,1.5);
    }
    for(const side of [-1,1]){
      const points=[];
      for(let i=0;i<=46;i++){const z=1.14-i*.029,d=z-t*.14,a=Math.sin(d*17+s)*.061+Math.sin(d*44+side)*.041+Math.cos(d*81)*.019;
        const p=P(side*(.99+a),z);points.push([p.x,p.y]);}
      const edge=side===1?w:0;
      path(c,[[edge,points[0][1]],...points,[edge,points.at(-1)[1]]],s===1?'#432e3a':s===2?'#193842':'#27344e');
      c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle='#91a2b140';c.lineWidth=1.5;c.stroke();
    }
  }
  if(v!=='flank'){
    for(let x=-1;x<=1.05;x+=.25)line(c,P(x,-.05),P(x,1),col+'24');
    for(let i=0;i<18;i++){const z=((i/18+1-(t*.09)%1)%1);line(c,P(-1,z),P(1,z),col+'26');}
  }else{
    for(let i=0;i<18;i++){const k=((i/17+1-(t*.055)%1)%1);c.fillStyle='#a5dfef43';c.fillRect(w*k,(.14+(i*31%69)/100)*h,3+i%4,1);}
  }
}
function sprite(c,x,y,size,angle,kind,t,flash=false,open=false){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);c.lineWidth=.085;
  const bright=flash?'#fffceb':'#e4eff1',enemy=flash?'#fff5df':'#eb927f';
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
    path(c,[[0,-1.32],[.22,-.49],[.86,.21],[.83,.60],[.18,.39],[0,.78],[-.18,.39],[-.83,.60],[-.86,.21],[-.22,-.49]],flash?'#fff4cc':'#a86a73','#fac4a1');
    path(c,[[0,-1.1],[.11,-.24],[0,.31],[-.11,-.24]],'#ffdb99');
    for(const side of [-1,1])path(c,[[side*.31,.06],[side*.72,.31],[side*.65,.44],[side*.28,.23]],'#654565');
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
    let friendly=kind==='player',gun=kind==='gun',wing=kind==='wing',hunter=kind==='hunter';
    const a=friendly?'#c7e1df':gun?'#b29cc6':hunter?'#f2ab76':wing?'#db90bc':enemy;
    const b=friendly?'#487986':'#5c4c68';
    path(c,[[0,-1.22],[-.27,-.55],[-.34,-.04],[-1,.52],[-.91,.83],[-.27,.54],[-.21,.87],[.21,.87],[.27,.54],[.91,.83],[1,.52],[.34,-.04],[.27,-.55]],b,a);
    path(c,[[0,-1.16],[-.23,-.39],[-.18,.55],[0,.79],[.20,.49],[.22,-.39]],a);
    for(const side of [-1,1]){
      path(c,[[.27*side,-.03],[.89*side,.49],[.82*side,.60],[.29*side,.33]],friendly?'#eee6d0':a);
      c.fillStyle=friendly?'#edac56':'#f7cf89';c.fillRect(side*.68-.08,.42,.16,.12);
      path(c,[[side*.32-.08,.55],[side*.32+.08,.55],[side*.32,1.08+.12*Math.sin(t*35)]],friendly?'#57f6e7':'#eea384');
    }
    path(c,[[0,-.65],[-.13,-.19],[-.1,.03],[.11,.03],[.14,-.19]],friendly?'#25ced3':bright);
  }
  c.restore();
}
function surface(c,f,P,unit){
  if(!f.ground.length)return;
  const sight=f.bombSight,armed=f.ground.some(g=>g.hp>0&&Math.abs(sight.x-g.x)<.105&&Math.abs(sight.z-g.z)<.075);
  for(const g of f.ground){
    const q=P(g.x,g.z),size=unit*q.s;
    const footprint=(dx,dz)=>{const a=P(g.x+dx,g.z+dz);return [a.x,a.y];};
    c.save();
    path(c,[footprint(-.11,-.042),footprint(.11,-.042),footprint(.11,.042),footprint(-.11,.042)],'#343d40','#73827e');
    for(const offset of [-.085,.085])line(c,P(g.x+offset,g.z-.08),P(g.x+offset,g.z+.085),'#93908488',1.4);
    if(g.hp<=0){
      oval(c,q.x,q.y,size*.89,size*.44,'#1a1719','#6e5343');
      line(c,{x:q.x-size*.48,y:q.y+2},{x:q.x+size*.3,y:q.y-3},'#9b6a49',2);
    }else if(g.kind==='radar'){
      const k=size*.98,az=f.t*2.1,liveSignal=f.radarAlert&&f.alertSource===g,hot=liveSignal?'#ff977f':g.sent?'#a8bec4':'#ffe4a0';
      oval(c,q.x,q.y,k*.88,k*.39,'#263e49','#8abbc7');
      line(c,{x:q.x,y:q.y},{x:q.x,y:q.y-k*.89},'#c4d2c7',3);
      c.save();c.translate(q.x,q.y-k*.78);c.scale(.55+.45*Math.abs(Math.cos(az)),1);c.rotate(-.29);
      c.beginPath();c.arc(0,-k*.32,k*.85,0,Math.PI);c.lineTo(-k*.85,-k*.32);c.closePath();
      c.fillStyle='#526a79';c.fill();c.lineWidth=1.5;c.strokeStyle=hot;c.stroke();
      line(c,{x:0,y:k*.43},{x:0,y:-k*.73},hot,1.5);oval(c,0,-k*.73,2.2,2.2,hot);c.restore();
      c.textAlign='center';c.font='bold 10px sans-serif';c.fillStyle='#13212ce8';c.fillRect(q.x-25,q.y+3,50,13);c.fillStyle=hot;c.fillText(liveSignal?'通信中':g.sent?'送信済':'レーダー',q.x,q.y+13);
    }else if(g.kind==='fuel'){
      for(const offset of [-.038,.038]){
        const p=P(g.x+offset,g.z),w=size*.48,h=size*.76;
        c.fillStyle='#af7954';c.fillRect(p.x-w,p.y-h,w*2,h);
        oval(c,p.x,p.y-h,w,w*.42,'#dfb78a','#ffe2b1');line(c,{x:p.x-w,y:p.y-h*.47},{x:p.x+w,y:p.y-h*.47},'#533d39',2);
      }
    }else{
      const r=size*.85,dest=P(f.p.x,f.p.z),a=Math.atan2(dest.y-q.y,dest.x-q.x);
      path(c,Array.from({length:6},(_,i)=>[q.x+Math.cos(i*TAU/6)*r,q.y+Math.sin(i*TAU/6)*r*.72]),'#556467','#9fb4aa');
      oval(c,q.x,q.y-2,r*.55,r*.4,g.flash?'#ffce8d':'#748f8b');
      const tip={x:q.x+Math.cos(a)*r*1.37,y:q.y-2+Math.sin(a)*r*1.37};
      line(c,{x:q.x,y:q.y-2},tip,'#c4cabb',Math.max(3,size*.35));
    }
    c.restore();
  }
  const q=P(sight.x,sight.z),r=Math.max(6,unit*q.s*.79);
  c.lineWidth=1.6;c.setLineDash(armed?[]:[3,4]);oval(c,q.x,q.y,r,r*.72,null,armed?'#ffe098':'#98bba7bd');c.setLineDash([]);
  for(const side of [-1,1])line(c,{x:q.x+side*r*.58,y:q.y},{x:q.x+side*r*1.34,y:q.y},armed?'#ffe098':'#98bba7',1.4);
  if(armed){c.textAlign='center';c.font='bold 10px sans-serif';c.fillStyle='#ffdea0';c.fillText(f.firing?'投弾':'射撃で投弾',q.x,q.y-r-3);}
  for(const b of f.bombs){
    const u=b.age/.3,p=P(b.x,b.from+(b.z-b.from)*u),h=Math.sin(Math.PI*u)*unit*.74;
    oval(c,p.x,p.y,3,1.4,'#27312b');oval(c,p.x,p.y-h,3.5,2.8,'#ffd898','#5b4534');
  }
}
function exitBeacon(c,f,P,unit){
  if(!f.ark||f.t<ESCORT_TIME-14)return;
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
  c.textAlign='center';c.font='bold 12px sans-serif';const labelY=q.y+(f.view==='flank'?spread*.5+s*2:s*2.05);
  c.fillStyle='#122c32';c.fillRect(q.x-37,labelY-12,74,16);c.fillStyle='#bcffdf';c.fillText('出口ゲート',q.x,labelY);
}
export function scene(canvas,f,departure=0){
  const {c,w,h}=fit(canvas), t=f.t,v=f.view;
  const progress=f.oldView?Math.min(1,(t-f.shiftAt)/.42):1,blend=progress*progress*(3-2*progress);
  const P=(x,z)=>{const b=project(v,x,z,w,h,f.p);if(blend>=1)return b;const a=project(f.oldView,x,z,w,h,f.p);return {x:a.x+(b.x-a.x)*blend,y:a.y+(b.y-a.y)*blend,s:a.s+(b.s-a.s)*blend};};
  const angle=view=>view==='flank'?Math.PI/2:0;
  const unit=Math.max(9,Math.min(20,w*.028,h*.040)),direction=angle(f.oldView)+(angle(v)-angle(f.oldView))*blend;
  terrain(c,f,w,h,(x,z)=>project(v,x,z,w,h,f.p));
  sectorScenery(c,f,P,w,h);surface(c,f,P,unit);exitBeacon(c,f,P,unit);archiveScene(c,P,f,w,h);
  if(f.boss&&!f.boss.dead)(f.boss.ringed?crownHull:flagshipHull)(c,P,f.boss,t,f.escaped?departure:0);
  if(f.transformed)sweepDisplay(c,P,f,unit);
  if(f.marker){
    const q=P(f.marker.x,f.marker.z),radius=Math.max(12,unit*.90);
    c.lineWidth=2;c.setLineDash([5,4]);oval(c,q.x,q.y,radius,radius,null,'#83ffe1');c.setLineDash([]);
    const ax=Math.max(35,Math.min(w-35,q.x)),ay=q.y+radius+14;
    c.fillStyle='#0b2429e6';c.fillRect(ax-27,ay-12,54,17);c.textAlign='center';c.font='bold 12px sans-serif';c.fillStyle='#a5ffe4';c.fillText(f.marker.label,ax,ay);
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
      const edge=.102, bounds=[[x-edge,.015],[x+edge,.015],[x+edge,.98],[x-edge,.98]].map(([a,b])=>P(a,b));
      path(c,bounds.map(p=>[p.x,p.y]),firing?'#ffb6719e':tracking?'#d894f31c':'#ffc1772e');
      c.setLineDash(tracking?[5,7]:[]);
      for(const side of [-edge,edge])line(c,P(x+side,.015),P(x+side,.98),tracking?'#d68ee7':'#ffcc85',firing?2.5:1.2);
      c.setLineDash([]);if(firing)line(c,P(x,.015),P(x,.98),'#fff1b9',unit*.38);
    }
  }
  for(const it of f.items.filter(a=>a.type==='rune')){
    const start=P(it.inlet,it.z-.235),a=P(it.inlet,it.z-.183),b=P(it.x,it.z-.072),end=P(it.x,it.z);
    const glow=it.powered?'#a7eacb':'#648797';
    for(const [s,e] of [[start,a],[a,b],[b,end]]){line(c,s,e,'#0b1721',5);line(c,s,e,glow,1.7);}
    if(it.powered){
      const pulse=(t*1.5)%1;
      const pts=[start,a,b,end],i=Math.min(2,Math.floor(pulse*3)),k=pulse*3-i;
      oval(c,pts[i].x*(1-k)+pts[i+1].x*k,pts[i].y*(1-k)+pts[i+1].y*k,3.2,3.2,'#ffe39b');
      c.fillStyle='#182a2a';c.fillRect(start.x-13,start.y-7,26,14);c.strokeStyle='#edc578';c.strokeRect(start.x-13,start.y-7,26,14);
      c.fillStyle='#ffe8ad';c.textAlign='center';c.font='bold 11px sans-serif';c.fillText('電源',start.x,start.y+4);
    }else{c.fillStyle='#628190';c.fillRect(start.x-2,start.y-2,4,4);}
  }
  if(v==='orbit'){
    for(const e of f.enemies){if(e.kind!=='mine')continue;const q=P(e.x,e.z),r=P(e.x+.40,e.z+.18);
      c.lineWidth=1;c.setLineDash([3,5]);oval(c,q.x,q.y,Math.abs(q.x-r.x),Math.abs(q.y-r.y),null,'#e1b07d48');c.setLineDash([]);}
  }else if(v==='dive'){
    const aim=f.enemies.filter(e=>e.z>f.p.z+.07&&Math.abs(e.x-f.p.x)<.12).sort((a,b)=>a.z-b.z)[0];
    if(aim){const q=P(aim.x,aim.z),r=unit*q.s*1.5;
      for(const dx of [-1,1])for(const dy of [-1,1]){const p={x:q.x+dx*r,y:q.y+dy*r};
        line(c,p,{x:p.x-dx*r*.41,y:p.y},'#a2ffcb');line(c,p,{x:p.x,y:p.y-dy*r*.41},'#a2ffcb');}}
  }else{
    for(const b of f.hostile){const q=P(b.x,b.z),u=P(b.x+b.vx*.34,b.z+b.vz*.34);line(c,q,u,'#eea38155',1);}
  }
  for(const wall of f.walls){
    const half=wall.width/2,gapLeft=wall.gap-half,gapRight=wall.gap+half;
    for(const [l,r] of [[-1.07,gapLeft],[gapRight,1.07]]){
      const a=P(l,wall.z),e=P(r,wall.z);
      line(c,a,e,'#3a2630',unit*.96);line(c,a,e,'#be705d',unit*.68);
      const distance=Math.hypot(e.x-a.x,e.y-a.y),ux=(e.x-a.x)/distance,uy=(e.y-a.y)/distance;
      const thickness=unit*.32;
      for(let d=thickness*2;d<distance-thickness*2;d+=unit*.92){
        const x=a.x+ux*d,y=a.y+uy*d;
        line(c,{x:x-(ux-uy)*thickness,y:y-(uy+ux)*thickness},{x:x+(ux-uy)*thickness,y:y+(uy+ux)*thickness},'#432d36',unit*.27);
      }
    }
    for(const x of [gapLeft,gapRight]){const p=P(x,wall.z);oval(c,p.x,p.y,4,4,'#c0ffe6','#265b55');}
    const q=P(wall.gap,wall.z),arrow=P(wall.gap,wall.z+.035),angle=Math.atan2(arrow.y-q.y,arrow.x-q.x);
    c.save();c.translate(q.x,q.y);c.rotate(angle);c.strokeStyle='#a2ffdb';c.lineWidth=2;c.lineJoin='round';
    for(const offset of [-3,3]){c.beginPath();c.moveTo(offset-2,-4);c.lineTo(offset+2,0);c.lineTo(offset-2,4);c.stroke();}
    c.restore();
    if(!wall.checked){const label=P(wall.gap,wall.z-.055);
      c.textAlign='center';c.font='bold 10px sans-serif';c.fillStyle='#102a29ed';c.fillRect(label.x-19,label.y-6,38,13);
      c.fillStyle='#b6ffe0';c.fillText('通過口',label.x,label.y+4);}
  }
  for(const it of f.items){const p=P(it.x,it.z),r=Math.max(8,unit*p.s*.87);
    const color=it.type==='rune'?'#aee3ff':it.type==='chip'?'#8bf6cc':'#ffc567';
    c.save();c.translate(p.x,p.y);c.lineWidth=1.5;
    if(it.type==='rune'){
      c.lineWidth=2.4;c.strokeStyle='#a7d3cf';c.beginPath();c.moveTo(-r,r*.83);c.lineTo(-r,-r*.8);c.lineTo(r,-r*.8);c.lineTo(r,r*.83);c.stroke();
      c.fillStyle='#8cd2ca';c.fillRect(-r-2,r*.7,5,3);c.fillRect(r-2,r*.7,5,3);c.restore();continue;
    }
    else{path(c,[[-r,-r*.52],[-r*.65,-r*.84],[r*.68,-r*.84],[r,-r*.48],[r,r*.5],[r*.65,r*.84],[-r*.7,r*.84],[-r,r*.52]],'#222c39',color);}
    c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.round(r*1.45)+'px monospace';c.fillStyle=color;
    c.fillText(it.type==='chip'?String(ARMS.findIndex(a=>a.id===it.arm)+1):'P',0,1);c.restore();}
  const enemies=[...f.enemies].sort((a,b)=>b.z-a.z);
  for(const e of enemies){if(e.dead)continue;const p=P(e.x,e.z),big=e.kind==='core'||e.kind==='boss',s=unit*p.s*(big?2.45:1);
    if(f.escaped&&(e.kind==='boss'||e.kind==='bossNode'))continue;
    if(e.kind==='bossNode'){flagshipNode(c,P,e,unit,f.nodeOpen(e));continue;}
    if(e.kind==='valve'){
      const r=s*.78;
      oval(c,p.x,p.y,r,r,'#123d46','#a2ffee');c.lineWidth=2;
      for(let i=0;i<3;i++){const a=t*3+i*TAU/3;line(c,p,{x:p.x+Math.cos(a)*r*.78,y:p.y+Math.sin(a)*r*.78},'#8af4df',2);}
      c.textAlign='center';c.font='bold 11px sans-serif';c.fillStyle='#afffe7';c.fillText('冷却弁',p.x,p.y+r+12);continue;
    }
    if(e.kind!=='boss')sprite(c,p.x,p.y,s,direction+Math.PI,e.kind,t,e.flash>0,e.open);
    if(e.leader){
      const r=s*1.45;c.lineWidth=2;oval(c,p.x,p.y,r,r,null,'#ffcc74');
      path(c,[[p.x-r*.50,p.y-r*1.46],[p.x,p.y-r],[p.x+r*.50,p.y-r*1.46]],null,'#ffe69d');
      c.font='bold 11px sans-serif';c.textAlign='center';c.fillStyle='#ffe59b';c.fillText('隊長',p.x,p.y+r+12);
    }
    if(e.battery){const r=s*.85,closed=!e.open;
      if(closed){c.lineWidth=2.0;oval(c,p.x,p.y,r*1.13,r,'#acc3ed18','#a2bad5');}
      else{c.lineWidth=2;oval(c,p.x,p.y,r*.72,r*.72,'#ffac6233','#ffcb7d');oval(c,p.x,p.y,r*.26,r*.26,'#fff1b5');}
      c.font='bold 12px sans-serif';c.textAlign='center';c.fillStyle=closed?'#c4d3de':'#ffe1a3';
      const caption=e.open?(e.focus>=.5?'照準一致':'放熱口　狙え'):e.mode==='fire'?'発射':e.mode==='lock'?'射線固定':e.kind==='core'?'炉心':e.kind==='boss'?'旗艦ヴェスパー':'重装砲';
      if(e.kind==='boss')continue;
      const labelY=p.y+s*1.61;c.fillStyle='#09151ee0';c.fillRect(p.x-37,labelY-12,74,16);c.fillStyle=closed?'#c4d3de':'#ffe1a3';c.fillText(caption,p.x,labelY);
      if(e.open){c.fillStyle='#526369';c.fillRect(p.x-29,labelY+3,58,3);c.fillStyle='#8affc6';c.fillRect(p.x-29,labelY+3,58*Math.min(1,e.focus/.5),3);}}
    if(e.kind==='torpedo'&&f.ark){const dest=P(f.ark.x,f.ark.z);c.setLineDash([2,7]);line(c,p,dest,'#ec978357',1);c.setLineDash([]);}
    if(big){const bw=s*2.3;c.fillStyle='#243040';c.fillRect(p.x-bw/2,p.y-s*1.22,bw,3);c.fillStyle=e.kind==='core'&&!e.open?'#8aa2b6':'#f4b295';c.fillRect(p.x-bw/2,p.y-s*1.22,bw*e.hp/e.max,3);}}
  for(const b of f.shots){const v0=P(b.x,b.z),u=P(b.x-b.vx*.048,b.z-(b.kind==='lance'?.12:b.grade?.16:.037));
    const color=b.grade?'#c1ffde':b.kind==='lance'?'#ad9dff':b.kind==='seek'?'#85f8c2':b.kind==='missile'?'#ffd69a':'#7ef8ff';
    const sw=b.grade?unit*(.21+b.grade*.23):Math.max(2.2,unit*.16);
    c.lineCap='round';line(c,u,v0,color+'65',sw*2.05);line(c,u,v0,color,sw);if(b.grade)line(c,u,v0,'#f4ffed',sw*.41);c.lineCap='butt';}
  for(const b of f.hostile){const p=P(b.x,b.z),r=Math.max(3.7,unit*.31*p.s);
    if(f.t<f.echoEnd){path(c,[[p.x,p.y-r*1.6],[p.x+r,p.y],[p.x,p.y+r*1.6],[p.x-r,p.y]],'#afffe0','#65cfae');continue;}
    oval(c,p.x,p.y,r*1.65,r*1.65,'#fb675743');oval(c,p.x,p.y,r,r,'#f79562','#ffdc99');oval(c,p.x,p.y,r*.44,r*.44,'#fff4cd');}
  if(f.ark&&f.ark.hp>0){const a=f.ark,az=a.z+departure*.17,p=P(a.x,az);
    if(departure>0)for(const side of [-.027,.027]){
      line(c,P(a.x+side,az-.02),P(a.x+side,az-.045-.08*departure),'#98ffe8b0',2);
    }
    c.textAlign='center';c.font='bold 11px sans-serif';c.fillStyle='#adf8e7';c.fillText('ミラ'+(a.guard?'　盾×'+a.guard:''),p.x,p.y-unit*1.72);
    if(a.guard){c.lineWidth=1.5;oval(c,p.x,p.y,unit*1.9,unit*1.9,'#6effd915','#8ae8d7');}
    sprite(c,p.x,p.y,unit*p.s*1.45,direction,'ark',t);
    const bx=p.x-18,by=p.y+unit*1.68;c.fillStyle='#273b49';c.fillRect(bx,by,36,3);c.fillStyle='#87eadc';c.fillRect(bx,by,36*a.hp/a.max,3);
    if(Math.abs(a.x-f.p.x)<.24&&Math.abs(a.z-f.p.z)<.14&&a.hp<a.max){const q=P(f.p.x,f.p.z);line(c,p,q,'#8cf8cd',1.5);}}
  const pl=P(f.p.x,f.p.z),s=unit*(v==='dive'?1.35:1.04);
  if(f.p.shield){oval(c,pl.x,pl.y,s*1.34,s*1.34,'#63e9c90c','#83e9cf');}
  if(v!=='cockpit'&&f.p.hp>0&&!(f.p.inv>0&&Math.floor(t*15)%3===1)){
    if(f.transformed){
      const remaining=f.formEnd-f.t;
      const spread=Math.min(1,remaining/.27,(EFFECT_TIME.form-remaining)/.27),wing=1.15+spread*.96;
      c.save();c.translate(pl.x,pl.y);c.rotate(direction);c.scale(s,s);c.lineWidth=.072;
      for(const sign of [-1,1]){
        c.save();c.scale(sign,1);path(c,[[.15,-.38],[.67,-.18],[wing,-.35],[wing-.22,.22],[.67,.50],[.20,.90]],'#58879e','#aaeef6');
        path(c,[[.51,-.09],[wing-.18,-.22],[wing-.41,.01],[.62,.26]],'#d5f4ec');
        oval(c,wing-.25,.08,.15,.22,'#b6ffeb','#57dcb9');c.restore();
      }
      path(c,[[0,-1.36],[.32,-.46],[.26,.72],[0,.96],[-.26,.72],[-.32,-.46]],'#cbdcd8','#7ce4db');
      path(c,[[0,-.94],[.14,-.37],[0,.02],[-.14,-.37]],'#397c96');
      path(c,[[-.12,.75],[0,1.46+.11*Math.sin(t*24)],[.12,.75]],'#98ffda');c.restore();
    }else if(v==='flank')drawHero(c,pl.x,pl.y,s/34,t);else sprite(c,pl.x,pl.y,s,direction,'player',t);
    for(let i=0;i<f.gear.option;i++){const q=P(f.p.x+(i===0?-.13:.13),f.p.z-.032);oval(c,q.x,q.y,s*.27,s*.27,'#d4fbf7','#5bcabb');}
  }
  for(const link of f.links){
    const origin=P(link.x+(link.toX<link.x?-.06:.06),link.z),q=P(link.toX,link.toZ);
    c.globalAlpha=Math.max(0,1-(t-link.at)/.18);
    line(c,origin,q,'#68cfdb',4);line(c,origin,q,'#d5fff1',1.4);c.globalAlpha=1;
  }
  if(v==='cockpit')cockpitGlass(c,w,h,f);
  targetCallout(c,P,f,w,h);
  if(f.charging){const q=P(f.p.x,f.p.z+.052),r=3+f.charge*unit*.51;oval(c,q.x,q.y,r*1.5,r*1.5,'#a8ebff44');oval(c,q.x,q.y,r,r,f.charge>=1.65?'#fff3ae':'#95f8fa');}
  for(const a of f.spark){const q=P(a.x,a.z);c.globalAlpha=Math.min(1,a.life*3);c.fillStyle=a.color;c.fillRect(q.x,q.y,3,2.2);}c.globalAlpha=1;
  for(const b of f.blasts){const q=P(b.x,b.z),u=b.age/.38,r=(.3+u)*(b.large?2.7:1.35)*unit*q.s;
    c.globalAlpha=1-u;c.lineWidth=(1-u)*2.6+.5;oval(c,q.x,q.y,r,r*.83,null,b.large?'#ffd479':'#ffac95');
    if(u<.28)oval(c,q.x,q.y,r*.67,r*.52,'#fff2bc');c.globalAlpha=1;}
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
  return {x:pl.x/w,y:pl.y/h};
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
  for(let i=0;i<4;i++){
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
export function extraction(canvas,f,elapsed){
  const {c,w,h}=fit(canvas);
  if(elapsed<1.46){
    scene(canvas,f,f.ark?elapsed:0);
    if(!f.ark){
      const target=f.endPoint||f.boss||{x:0,z:.84},q=project(f.view,target.x,target.z,w,h,f.p);
      if(f.boss){c.save();c.globalAlpha=Math.max(0,1-elapsed/1.1);(f.boss.ringed?crownHull:flagshipHull)(c,(x,z)=>project(f.view,x,z,w,h,f.p),f.boss,f.t+elapsed);c.restore();}
      if(f.archive){const radius=Math.min(w,h)*(.08+elapsed*.64);for(let i=0;i<4;i++)oval(c,q.x,q.y,radius*(1-i*.12),radius*(1-i*.12),null,['#9dffee','#81a5ff','#ddb5ff','#ffcd8c'][i]);}
      else wreck(c,q,Math.min(w,h),elapsed,f.boss?'boss':'core',f.view==='flank'?Math.PI*1.5:Math.PI,matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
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
  if(f.ark) sprite(c,w*(.29+.57*u),h*(.47-.19*u),Math.min(w,h)*.037,Math.PI/2,'ark',elapsed);
  c.save();c.translate(w*(.18+.66*u),h*(.62-.29*u));c.rotate(-.17);
  drawHero(c,0,0,Math.min(w/465,h/220)*(1.1-.5*u),elapsed);c.restore();
}
