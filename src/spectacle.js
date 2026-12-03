import {archiveGateZ,ARCHIVE_HALF} from './gates.js?v=3.12.26';
import {GATE_LANES,SIGILS,ARCHIVE_ROOMS,archiveStoneIndex} from './expedition.js?v=3.12.26';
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
export function moonInscription(c,P,f,w,h){
  const trail=f.archive?.moonTrail;
  if(!trail||trail.readAt===null||trail.passed||f.t-trail.readAt>3.1)return;
  const sideView=f.view==='flank',stone=P(trail.stoneX,trail.stoneZ,.027);
  const pilot=P(f.p.x,f.p.z),r=Math.max(10,Math.min(15,w*.034,h*.050));
  const x=Math.max(r*2.4,Math.min(w-r*2.4,stone.x+(stone.x>w*.5?-1:1)*r*2.5));
  const y=Math.max(h*.23,Math.min(h*.77,Math.min(stone.y,pilot.y)-r*3));
  c.save();
  if(stone.x>=0&&stone.x<=w&&stone.y>=0&&stone.y<=h&&trail.stoneZ>=f.p.z-.12)
    ray(c,{x,y},stone,'#85e7de9e',1);
  c.fillStyle='#10282eee';c.strokeStyle='#84e7da';c.lineWidth=1.5;
  const halfW=(sideView?1.32:2.1)*r,halfH=(sideView?1.87:1.12)*r;
  c.fillRect(x-halfW,y-halfH,halfW*2,halfH*2);c.strokeRect(x-halfW,y-halfH,halfW*2,halfH*2);
  const dx=sideView?0:trail.side*r,dy=sideView?trail.side*r*.87:0;
  sigil(c,0,x-dx,y-dy,r,'#a7fff0');
  c.translate(x+dx,y+dy);if(sideView)c.rotate(Math.PI/2);
  c.beginPath();c.moveTo(0,-r*.80);c.lineTo(r*.57,-r*.13);c.lineTo(r*.19,-r*.13);
  c.lineTo(r*.19,r*.72);c.lineTo(-r*.19,r*.72);c.lineTo(-r*.19,-r*.13);c.lineTo(-r*.57,-r*.13);
  c.closePath();c.fillStyle='#a7fff0';c.fill();c.restore();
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
