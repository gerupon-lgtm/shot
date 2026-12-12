import {drawHero,drawVista} from './art.js?v=3.12.82';
import {drawReturningCat} from './mooncat.js?v=3.12.82';
import {fit} from './render.js?v=3.12.82';

const tau=2*Math.PI,clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>1-(1-clamp(x))**3;
const fraction=x=>x-Math.floor(x);

function glow(c,x,y,r,colors){
  const light=c.createRadialGradient(x,y,0,x,y,r);
  colors.forEach((color,i)=>light.addColorStop(i/(colors.length-1),color));
  c.fillStyle=light;c.fillRect(x-r,y-r,r*2,r*2);
}

function dawn(c,w,h,t){
  // The ringed planet of the first mission comes back into view on the return flight.
  const size=Math.min(w,h),rise=ease(t/3.8);
  c.save();
  c.translate(-w*(.035+.014*Math.sin(.13*t)),h*(.05-.09*rise));
  drawVista(c,w*1.09,h*1.35,0,0);
  c.restore();
  const sky=c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#00091ed9');sky.addColorStop(.38,'#12113d36');
  sky.addColorStop(.63,'#5e288357');sky.addColorStop(.82,'#ff906d');
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  for(let i=1;i<=95;i++){
    const speed=1+i%7,x=fraction(i*.618-t*speed*.008)*w,y=fraction(i*.271)*h*.87;
    c.fillStyle=i%5?'#b7ecff':'#ffe7af';
    c.globalAlpha=(.22+.18*Math.sin(i*41+t*2))+.18*speed/7;
    c.fillRect(x,y,.35+speed*.22+speed*2*(1-rise),.6+speed*.10);
  }
  c.globalAlpha=1;
  // A curved, backlit horizon with two layers of lights passing below the formation.
  const horizon=x=>h*(.76+.08*(1-rise))+size*.42*(x-.35)**2;
  const sunX=.36*w,sunY=horizon(.36)-size*(.065*rise-.02);
  glow(c,sunX,sunY,size*.71,['#fffcd4','#ffad6ead','#ff613324','#ff643300']);
  glow(c,sunX,sunY,size*.16,['#ffffff','#fff8c5','#ffd46980','#ffab4300']);
  c.save();
  c.beginPath();c.moveTo(0,h);
  for(let i=0;i<=64;i++)c.lineTo(w*i/64,horizon(i/64));
  c.lineTo(w,h);c.closePath();
  const earth=c.createLinearGradient(0,horizon(.35),0,h);
  earth.addColorStop(0,'#e58b63');earth.addColorStop(.12,'#663c5b');
  earth.addColorStop(.34,'#232442');earth.addColorStop(1,'#071627');
  c.fillStyle=earth;c.fill();c.strokeStyle='#ffe0a9';c.lineWidth=1.5;c.stroke();c.clip();
  for(let i=0;i<180;i++){
    const distance=fraction(i*.02453),x=fraction(i*.382-t*(.018+.09*distance));
    const y=horizon(x)+size*(.005+.28*distance*distance);
    c.fillStyle=i%4?'#ffc384':'#9acaff';c.globalAlpha=.6*(1-distance);
    c.fillRect(x*w,y,1+fraction(i*.114)*4,1);
  }
  c.restore();
  c.save();c.translate(sunX,sunY);c.scale(1,.028);
  glow(c,0,0,size*.58,['#ffffeb','#ffde96a1','#ffbc6400']);c.restore();
  return horizon;
}

// Staggered bursts. Each spark slows with drag and falls under gravity.
function salute(c,x,y,r,age,color){
  if(age<0||age>1.65)return;
  c.save();c.translate(x,y);c.globalCompositeOperation='lighter';
  c.globalAlpha=Math.max(0,1-age*3);
  if(c.globalAlpha>0)glow(c,0,0,r*.56,['#fffccc',color+'73',color+'00']);
  const radius=t=>1-Math.exp(-2.8*t);
  c.lineCap='round';c.strokeStyle=color;c.fillStyle='#fff6c9';
  for(let i=0;i<64;i++){
    const angle=i*tau/64+Math.sin(i*29)*.04,life=1.08+fraction(i*.317)*.56;
    if(age>=life)continue;
    const reach=r*(.73+.24*Math.sin(i*45.24)+.1*Math.cos(i*3.1));
    const dx=Math.cos(angle)*reach,dy=Math.sin(angle)*reach;
    const tx=dx*radius(age),ty=dy*radius(age)+r*.23*age*age,fade=clamp((life-age)*1.3);
    let x=tx,y=ty;
    for(let j=1;j<=4;j++){
      const past=Math.max(0,age-.065*j);
      const px=dx*radius(past),py=dy*radius(past)+r*.23*past*past;
      c.globalAlpha=fade*(1-j*.225);c.lineWidth=(1.55-.24*j)*Math.min(1.6,1+r/320);
      c.beginPath();c.moveTo(x,y);c.lineTo(px,py);c.stroke();
      x=px;y=py;
    }
    c.globalAlpha=fade;c.fillRect(tx-1,ty-1,2,2);
  }
  c.restore();
}

function jet(c,x,y,scale,angle,t){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);
  // The two exhausts stay attached to the nozzles on the profile sprite.
  for(const offset of [-6,8]){
    const trail=c.createLinearGradient(-310,0,-39,0);
    trail.addColorStop(0,'#53adff00');trail.addColorStop(.7,'#5bcaff5c');trail.addColorStop(1,'#b8ffff');
    c.fillStyle=trail;c.beginPath();c.moveTo(-310,offset-1);c.lineTo(-38,offset-1.6);
    c.lineTo(-38,offset+1.6);c.lineTo(-310,offset+1);c.fill();
  }
  glow(c,-49,0,38,['#51e7ffcf','#197aff42','#007cff00']);
  drawHero(c,0,0,1,t);c.restore();
}

export function drawFinale(canvas,sky,time,full,reduced){
  const {c,w:width,h:height}=fit(canvas);
  const w=sky.clientWidth,h=sky.clientHeight;
  c.fillStyle='#071421';c.fillRect(0,0,width,height);
  if(!w||!h)return;
  const t=reduced?6:time,size=Math.min(w,h);
  c.save();c.beginPath();c.rect(0,0,w,h);c.clip();
  const horizon=dawn(c,w,h,t);
  if(!reduced){
    const beat=t%8;
    salute(c,.17*w,.39*h,size*.17,beat-.47,'#ffbd5b');
    salute(c,.84*w,.53*h,size*.15,beat-1.25,'#72dcff');
    salute(c,.69*w,.34*h,size*.19,beat-3.55,'#ffcb77');
    if(full){
      salute(c,.26*w,.60*h,size*.24,beat-3.93,'#66dfee');
      salute(c,.13*w,.32*h,size*.15,beat-5.22,'#ffd07c');
      salute(c,.88*w,.64*h,size*.18,beat-5.64,'#ffc17c');
    }
  }
  drawReturningCat(c,w,h,t,horizon);
  const u=ease(t/2.05),scale=Math.min(w/326,h/224);
  if(full)for(const side of [-1,1]){
    const join=ease((t-1.26-side*.32)/1.88);
    const x=w*(.255+.025*Math.cos(t*.89+side)-.46*(1-join));
    const y=h*(.574+.154*side+.024*Math.sin(t*1.75+side)+side*.21*(1-join));
    jet(c,x,y,scale*.49,-.12-side*.29*(1-join)+.037*Math.cos(t*1.6),t+side*.14);
  }
  const x=w*((full?.58:.53)-.88*(1-u)+.04*Math.sin(.73*t));
  const y=h*(.54+.32*(1-u)+.027*Math.sin(t*1.62));
  jet(c,x,y,scale*(.66+.34*u+.035*Math.sin(t*.87)),-.115-.29*(1-u)+.046*Math.cos(t*1.62),t);
  c.restore();
}
