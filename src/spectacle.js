import {archiveGateZ,ARCHIVE_HALF} from './gates.js?v=3.12.87';
import {GATE_LANES,SIGILS,ARCHIVE_ROOMS,archiveStoneIndex,moonRouteGates,moonRouteLabel} from './expedition.js?v=3.12.87';
const tau=Math.PI*2;
function face(c,pts,fill,edge){
  c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();
  c.fillStyle=fill;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=1;c.stroke();}
}
function ray(c,a,b,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
}
export function sigil(c,id,x,y,r,color){
  c.save();c.translate(x,y);c.scale(r,r);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=.15;c.lineJoin='round';c.lineCap='round';
  c.beginPath();
  if(id===0){c.arc(0,0,.78,.36*Math.PI,1.68*Math.PI);c.quadraticCurveTo(-.46,.12,.33,.71);c.fill();}
  else if(id===1){for(let j=0;j<3;j++){c.moveTo(-.84+j*.18,-.55+j*.35);c.lineTo(0,.06+j*.28);c.lineTo(.84-j*.18,-.55+j*.35);}c.stroke();}
  else{for(let j=0;j<8;j++){const a=j*Math.PI/4,r0=j%2?.26:.88;c[j?'lineTo':'moveTo'](Math.sin(a)*r0,-Math.cos(a)*r0);}c.closePath();c.fill();}
  c.restore();
}
function moonArrow(c,x,y,color,angle=0){
  c.save();c.translate(x,y);c.rotate(angle);
  c.lineWidth=2.8;c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(0,8);c.lineTo(0,-8);c.moveTo(-5,-3);c.lineTo(0,-8);c.lineTo(5,-3);c.stroke();
  c.restore();
}
export function moonInscription(c,P,f,w,h){
  const trail=f.archive?.moonTrail;
  if(!trail||trail.readAt===null||trail.passed)return;
  const textHint=f.difficulty.id==='easy';
  const arc=trail.route==='arc',color=arc?'#ffda92':'#a7fff0';
  const stone=P(trail.stoneX,trail.stoneZ,.027);
  const x=w*.5,y=Math.max(40,h*.22);
  const width=arc?146:124,height=arc?76:64;
  c.save();
  if(arc&&trail.towerZ<=1.08){
    const gates=moonRouteGates(trail);
    for(const [index,gate] of gates.entries()){
      const z=trail.towerZ+gate.z,mid=trail.towerX+gate.x;
      if(z<f.p.z)continue;
      const p=P(mid,z),left=P(mid-gate.width,z),right=P(mid+gate.width,z);
      if(p.x<0||p.x>w||p.y<0||p.y>h)continue;
      const active=textHint&&index===(trail.arcGates??0);
      ray(c,left,right,'#10222e',active?6:4);
      ray(c,left,right,active?color:'#b0c7c5',active?2.6:1.25);
      const marks=[{x:p.x,y:p.y-9},{x:p.x+9,y:p.y},{x:p.x,y:p.y+9},{x:p.x-9,y:p.y}];
      face(c,marks,'#112632',active?color:'#b0c7c5');
      c.font='bold 11px sans-serif';c.textAlign='center';c.textBaseline='middle';
      c.fillStyle=active?color:'#d6e8e5';c.fillText(String(index+1),p.x,p.y);
    }
  }
  if(f.t-trail.readAt<2.8&&stone.x>=0&&stone.x<=w&&stone.y>=0&&stone.y<=h&&trail.stoneZ>=f.p.z-.12)
    ray(c,{x,y:y+height/2},stone,'#85e7de9e',1);
  c.fillStyle='#10242ff2';c.fillRect(x-width/2,y-height/2,width,height);
  c.strokeStyle=color;c.lineWidth=1.4;c.strokeRect(x-width/2,y-height/2,width,height);
  c.font='bold 13px sans-serif';c.textAlign='center';c.textBaseline='middle';
  c.fillStyle=color;c.fillText(textHint?moonRouteLabel(trail,f.view):'月の塔',x,y-height/2+13);
  // Side flies to the right. Rotate the path, keeping the moon and text upright.
  const flank=f.view==='flank',side=trail.side;
  if(arc){
    const cy=y+10;
    sigil(c,0,x,cy,12,color);
    c.save();c.translate(x,cy);
    if(flank)c.rotate(Math.PI/2);
    c.beginPath();c.moveTo(0,20);c.bezierCurveTo(side*31,20,side*31,-20,0,-20);
    c.strokeStyle=color;c.lineWidth=2.4;c.stroke();
    moonArrow(c,side*3,-20,color,-side*Math.PI/2);
    c.restore();
    c.font='bold 10px sans-serif';
    c.fillText(String(trail.arcGates??0)+' / 3',flank?x+46:x-side*43,flank?cy:y+18);
  }else if(flank){
    const center=trail.route==='center',dx=center?12:0,dy=center?0:side*10;
    sigil(c,0,x-dx,y+9-dy,10,color);
    moonArrow(c,x+dx,y+9+dy,color,Math.PI/2);
  }else if(trail.route==='center'){
    sigil(c,0,x,y+20,10,color);moonArrow(c,x,y-1,color);
  }else{
    sigil(c,0,x,y+9,12,color);moonArrow(c,x+side*25,y+9,color);
  }
  c.restore();
}
export function archiveScene(c,P,f,w,h){
  const a=f.archive;if(!a)return;
  c.save();
  // The seal opens away from the pilot, or folds shut at the rejected gate.
  const contact=a.contact,age=contact?f.t-contact.at:1;
  if(contact&&!contact.missed&&age<.8){
    const u=age/.8,p=P(contact.x,contact.z),r=Math.min(w,h)*.052*p.s;
    c.save();c.translate(p.x,p.y);c.globalAlpha=1-u;c.rotate(u*(contact.correct?.6:-.5));
    c.strokeStyle=contact.correct?'#a1ffe3':'#ff987e';c.lineWidth=2;
    const span=r*(contact.correct?.8+1.4*u:1.6-1.2*u);
    for(let j=0;j<4;j++){
      c.rotate(Math.PI/2);c.beginPath();c.moveTo(-span*.45,-span);c.lineTo(0,-span*1.2);c.lineTo(span*.45,-span);c.stroke();
    }
    c.restore();
  }
  if(a.row){
    for(const [i,x] of GATE_LANES.entries()){
      const z=archiveGateZ(a.row),pt=(dx,dz)=>P(x+dx,z+dz),p=pt(0,0),left=pt(-ARCHIVE_HALF,0),right=pt(ARCHIVE_HALF,0);
      const mark=a.row.signs[i],color=['#ffce84','#91e4e6','#c2b4ff'][mark];
      const r=Math.max(9,Math.min(24,w*.033*p.s));
      ray(c,left,right,color+'6e',3);
      for(const sign of [-1,1]){
        face(c,[pt(sign*.24,-.024),pt(sign*.24,.056),pt(sign*.196,.095),pt(sign*.177,.05),pt(sign*.196,-.03)],'#27434f',color);
      }
      c.beginPath();c.arc(p.x,p.y,r,0,tau);c.fillStyle='#111b2b66';c.fill();c.strokeStyle=color;c.lineWidth=1.6;c.stroke();
      sigil(c,mark,p.x,p.y,r*.80,color);
      c.font='bold 10px sans-serif';c.textAlign='center';c.fillStyle=color;c.fillText(SIGILS[mark],p.x,p.y+r+11);
    }
  }
  c.restore();
}
export function drawArchiveRibbon(canvas,a){
  const c=canvas.getContext('2d'),w=300,h=64;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
  c.clearRect(0,0,w,h);
  for(const [i,marks] of a.stones.entries()){
    const x=50+i*100,y=27;
    const current=i===archiveStoneIndex(a);
    c.fillStyle=current?'#453921':'#19303c';c.fillRect(x-43,3,86,49);
    c.strokeStyle=current?'#ffd387':'#70948f';c.lineWidth=current?4:1.5;c.strokeRect(x-43,3,86,49);
    if(marks.length===0){
      c.strokeStyle='#cead83';c.setLineDash([4,4]);c.strokeRect(x-14,y-13,28,26);c.setLineDash([]);
      c.fillStyle='#f4d4a1';c.font='bold 22px sans-serif';c.textAlign='center';c.fillText('?',x,y+8);
    }else{
      marks.forEach((mark,j)=>sigil(c,mark,x+(marks.length===2?(j-.5)*37:0),y,marks.length===2?14:18,'#d4eee3'));
    }
    const solved=ARCHIVE_ROOMS[a.room].path.indexOf(i)<a.step;
    c.fillStyle=solved?'#8bf3c1':'#425660';c.fillRect(x-30,57,60,3);
    if(current){
      c.fillStyle='#ffd387';c.beginPath();c.moveTo(x-7,64);c.lineTo(x,54);c.lineTo(x+7,64);c.fill();
    }
  }
}
