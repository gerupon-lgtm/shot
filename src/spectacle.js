import {GATE_LANES,SIGILS,ARCHIVE_ROOMS,archiveStoneIndex} from './expedition.js?v=1.9.1';
const tau=Math.PI*2;
function face(c,pts,fill,edge){
  c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.closePath();
  c.fillStyle=fill;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=1;c.stroke();}
}
function ray(c,a,b,color,width=1){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
}
function glow(c,x,y,r,stops){
  const g=c.createRadialGradient(x,y,.1,x,y,r);
  stops.forEach(([t,color])=>g.addColorStop(t,color));c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
export function sectorScenery(c,f,P,w,h){
  if(f.sector<3)return;
  const archive=f.sector===3,t=f.t, tint=archive?'#50d6bb':'#df9655';
  c.save();
  // Fly over successive ruins. All architecture shares the playfield projection.
  for(let i=0;i<13;i++){
    const side=i%2?1:-1,x=side*(.83+(i*7%5)*.043),z=1.16-((t*.055+i*.103)%1.29),u=.13+(i%4)*.025;
    const pt=(a,b)=>P(x+side*a,z+b);
    face(c,[pt(-.035,-u),pt(-.09,.02),pt(.01,u),pt(.06,u*.8),pt(.045,-u)],archive?'#144454':'#49313b','#52616a');
    face(c,[pt(-.035,-u),pt(-.09,.02),pt(.01,u),pt(-.013,.01)],archive?'#2b6771':'#72524c');
    ray(c,pt(-.052,-u*.5),pt(-.045,u*.49),tint,1.4);
    if(!archive)for(let j=0;j<4;j++)ray(c,pt(.008,-u*.6+j*u*.3),pt(.035,-u*.6+j*u*.3),'#cb9869',1.2);
  }
  if(!archive&&!f.boss){
    const q=P(.51,1.38),r=Math.min(w,h)*.18;
    glow(c,q.x,q.y,r*1.45,[[0,'#ffb97855'],[.60,'#f5a65a42'],[.8,'#ff944217'],[1,'#ffaa4400']]);
    c.fillStyle='#272335';c.beginPath();c.arc(q.x,q.y,r,0,tau);c.fill();c.strokeStyle='#eeb783';c.lineWidth=1.6;c.stroke();
    c.beginPath();c.ellipse(q.x,q.y,r*1.43,r*.26,-.30,0,tau);c.strokeStyle='#dbae876b';c.stroke();
  }
  c.restore();
}
export function crownHull(c,P,b,t,escape=0){
  const at=(x,z)=>P(b.x+x,b.z+z+escape*escape*.57);
  const ringPoint=(a,r,height=0)=>at(Math.cos(a)*r,Math.sin(a)*r*.45-.015+height);
  c.save();
  const q=at(0,0),size=Math.max(28,Math.min(220,Math.hypot(at(.47,0).x-q.x,at(.47,0).y-q.y)));
  glow(c,q.x,q.y,size*1.35,[[0,'#ffed9459'],[.44,'#dd67405a'],[1,'#c12b3400']]);
  const bands=[{r:1.29,in:.96,n:24,k:.067},{r:.96,in:.68,n:18,k:-.115},{r:.68,in:.38,n:12,k:.14}];
  for(const [j,band] of bands.entries()){
    const {r,in:inner,n,k}=band,broken=b.nodeIndex>j;
    const alloy=c.createLinearGradient(q.x-size*2.3,q.y-size,q.x+size*2.1,q.y+size*.8);
    alloy.addColorStop(0,'#374c66');alloy.addColorStop(.25,'#8b9ba3');alloy.addColorStop(.41,'#e9daca');
    alloy.addColorStop(.49,'#b3a7a3');alloy.addColorStop(.72,j===1?'#73798e':'#9e8277');alloy.addColorStop(1,'#493e53');
    for(let i=0;i<n;i++){
      const a=i*tau/n+t*k,b0=a+.018,d=a+tau/n-.027,m=(b0+d)/2;
      const age=broken?Math.max(0,t-(b.nodes[j].shatteredAt??t)):0;
      const eject=broken&&i%3!==1;
      if(eject&&age>1.25)continue;
      c.save();
      if(eject){
        const delta=ringPoint(m,r+age*(.4+(i%5)*.12),-age*age*.32),base=ringPoint(m,r);
        c.translate(delta.x-base.x,delta.y-base.y);c.globalAlpha=Math.max(0,1-age/1.25);
      }
      const node=(angle,rad)=>ringPoint(angle,rad);
      // Recess the belly of every tile below its armour. Windows follow the visible lip.
      const depth=.042+j*.012;
      face(c,[node(b0,r),node(d,r),ringPoint(d,r,-depth),ringPoint(b0,r,-depth)],i%2?'#392b38':'#423040','#695457');
      for(let lamp=0;lamp<3;lamp++){
        const angle=b0+.037+lamp*(d-b0)*.25;
        ray(c,ringPoint(angle,r,-depth*.54),ringPoint(angle+.019,r,-depth*.54),broken?'#ac6e49':'#ffd888',1.6);
      }
      face(c,[node(b0,r-.035),node(b0+.014,r),node(d-.018,r),node(d,r-.035),node(d-.012,inner),node(b0+.02,inner)],broken?'#35313e':alloy,broken?'#685562':'#c5bec580');
      face(c,[node(b0+.027,r-.035),node(d-.026,r-.035),node(d-.061,inner+.052),node(b0+.047,inner+.052)],broken?'#282935':'#3f3b4a');
      face(c,[node(b0+.03,r-.04),node(m+.015,r-.045),node(m-.014,inner+.060),node(b0+.05,inner+.06)],broken?'#453641':'#626173');
      const ridge=inner+(r-inner)*.62;
      ray(c,node(b0+.046,ridge),node(d-.04,ridge),broken?'#58505b':'#9296a1',1.05);
      for(let vent=0;vent<4;vent++){
        const va=b0+.045+vent*(d-b0)*.14;
        ray(c,node(va,r-.06),node(va+.02,r-.09),broken?'#3a333b':'#171f32',1.7);
      }
      if(i%3===1){
        face(c,[node(m-.034,inner+.07),node(m+.029,inner+.07),node(m+.023,ridge),node(m-.025,ridge)],broken?'#554551':'#8d8f99','#a8a1a0');
        ray(c,node(m,inner+.09),node(m,ridge-.014),broken?'#8f5252':'#a8f6df',1.6);
      }
      ray(c,node(m-.052,inner+.061),node(m+.015,inner+.061),broken?'#bf6949':j===1?'#7ff2e4':'#ffad61',2);
      if(j===0&&i%3===0){
        face(c,[node(m-.032,r-.055),node(m,r+.15),node(m+.034,r-.055)],broken?'#634851':'#d2b595','#bfaeae');
        if(!broken)ray(c,node(m,r+.033),node(m,r+.14),'#89e7de',2);
      }
      c.restore();
    }
  }
  for(const n of b.nodes){
    if(n.dead)continue;
    const ang=Math.atan2(n.dz/.45,n.dx),start=at(n.dx,n.dz);
    const tip=ringPoint(ang,bands[n.order].in+.04);
    ray(c,start,tip,'#172332',5);ray(c,start,tip,n.order===b.nodeIndex?'#eec276':'#737d84',1.5);
  }
  const core=(a,r)=>at(Math.cos(a)*r,Math.sin(a)*r*.60);
  for(let i=0;i<8;i++){
    const a=i*tau/8+t*.18,open=b.open?.16:0;
    face(c,[core(a,.37),core(a+.70,.37),core(a+.79,.115+open),core(a+.48,.07+open)],b.open?'#b26a50':'#706c78','#c6aa91');
  }
  for(let i=0;i<14;i++){
    const a=i*tau/14-t*.60;
    face(c,[core(a,.155),core(a+.28,.16),core(a+.64,.065),core(a+.32,.052)],b.open?'#e9bd75':'#698798','#84a19f');
  }
  glow(c,q.x,q.y,size*(b.open?.59:.32),[[0,b.open?'#fff5b6':'#9ce8ec'],[.18,b.open?'#ffb663cc':'#68bcc9b0'],[1,'#d9634900']]);
  c.restore();
}
export function sigil(c,id,x,y,r,color){
  c.save();c.translate(x,y);c.scale(r,r);c.strokeStyle=color;c.fillStyle=color;c.lineWidth=.15;c.lineJoin='round';c.lineCap='round';
  c.beginPath();
  if(id===0){c.arc(0,0,.78,.36*Math.PI,1.68*Math.PI);c.quadraticCurveTo(-.46,.12,.33,.71);c.fill();}
  else if(id===1){for(let j=0;j<3;j++){c.moveTo(-.84+j*.18,-.55+j*.35);c.lineTo(0,.06+j*.28);c.lineTo(.84-j*.18,-.55+j*.35);}c.stroke();}
  else{for(let j=0;j<8;j++){const a=j*Math.PI/4,r0=j%2?.26:.88;c[j?'lineTo':'moveTo'](Math.sin(a)*r0,-Math.cos(a)*r0);}c.closePath();c.fill();}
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
      const z=a.row.z,pt=(dx,dz)=>P(x+dx,z+dz),p=pt(0,0),left=pt(-.245,0),right=pt(.245,0);
      const mark=a.row.signs[i],color=['#ffce84','#91e4e6','#c2b4ff'][mark];
      const r=Math.max(9,Math.min(24,w*.033*p.s));
      ray(c,left,right,color+'6e',3);
      for(const sign of [-1,1]){
        face(c,[pt(sign*.24,-.024),pt(sign*.24,.056),pt(sign*.196,.095),pt(sign*.177,.05),pt(sign*.196,-.03)],'#27434f',color);
      }
      c.beginPath();c.arc(p.x,p.y,r,0,tau);c.fillStyle='#111b2be8';c.fill();c.strokeStyle=color;c.lineWidth=1.6;c.stroke();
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
