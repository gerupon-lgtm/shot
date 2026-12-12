import test from 'node:test';
import assert from 'node:assert/strict';
import {Flight} from '../src/flight.js';
import {fieldTag,targetCallout,radarPosition,flightRadar} from '../src/avionics.js';

function recorder(){
  const fills=[],labels=[];
  const context={
    save(){},restore(){},beginPath(){this.points=[];},closePath(){},stroke(){},strokeText(){},
    strokeRect(){},rect(){},clip(){},
    arc(x,y,r){this.points.push({x:x-r,y:y-r},{x:x+r,y:y+r});},
    moveTo(x,y){this.points.push({x,y});},lineTo(x,y){this.points.push({x,y});},
    fill(){fills.push({color:this.fillStyle,points:this.points});},
    fillRect(x,y,w,h){fills.push({color:this.fillStyle,points:[{x,y},{x:x+w,y:y+h}]});},
    fillText(text){labels.push(text);},measureText(text){return {width:text.length*10};}
  };
  return {context,fills,labels};
}
function bounds(points){
  const x=points.map(p=>p.x),y=points.map(p=>p.y);
  return {left:Math.min(...x),right:Math.max(...x),top:Math.min(...y),bottom:Math.max(...y)};
}
function apart(a,b){
  return a.left>=b.right||a.right<=b.left||a.top>=b.bottom||a.bottom<=b.top;
}

test('a boss callout fits the field and clears both the hull and the pilot when space is available',()=>{
  const node={x:0,z:.7,order:0,hp:20,max:30};
  const f={boss:{nodes:[node],nodeIndex:0,mode:'shield',ringed:true},state:'flying',t:8,nodeOpen:()=>true};
  for(const [w,h] of [[380,650],[585,292],[133,155]]){
    const p={x:w*.54,y:h*.38};
    const hull={left:w*.1,right:w*.9,top:0,bottom:p.y+11};
    const pilot={left:p.x-31,right:p.x+31,top:p.y+12,bottom:p.y+46};
    const {context,fills,labels}=recorder();
    targetCallout(context,()=>p,f,w,h,pilot,hull);
    assert.deepEqual(labels,['TARGET  01 / 03','① 外環を撃て']);
    assert.equal(fills[0].color,'#101c264d');
    const box=bounds(fills[0].points);
    assert(apart(box,pilot),JSON.stringify({w,box,pilot}));
    assert(apart(box,hull),JSON.stringify({w,box,hull}));
    assert(box.left>=0&&box.top>=0&&box.right<=w&&box.bottom<=h);
  }
});

test('field tags move away from the player without hiding the marked object',()=>{
  const object={left:76,right:124,top:61,bottom:116};
  const pilot={left:71,right:133,top:117,bottom:150};
  const {context,fills,labels}=recorder();
  fieldTag(context,{x:100,y:105},200,190,'通信中','#ff977f',pilot,{object});
  assert.deepEqual(labels,['通信中']);
  assert.equal(fills[0].color,'#101c264d');
  const box=bounds(fills[0].points);
  assert(apart(box,pilot));
  assert(apart(box,object));
  assert(box.left>=0&&box.top>=0&&box.right<=200&&box.bottom<=190);
});

test('a tide gun name clears the equipment panel, including active alerts',()=>{
  const gearBounds={left:367,top:0,right:524,bottom:94};
  const pilot={left:410,right:464,top:218,bottom:276,gearBounds};
  const {context,fills}=recorder();
  fieldTag(context,{x:445,y:103},524,353,'潮流砲台','#ffe5ae',pilot,{radius:13,above:true,progress:1});
  const box=bounds(fills[0].points);
  assert(apart(box,gearBounds));
  assert(apart(box,pilot));
});

test('Side radar matches the screen, while Cockpit keeps forward at the top',()=>{
  const frame={left:8,top:12,width:124,height:76};
  for(const view of ['flank','cockpit']){
    const pilot=radarPosition(view,0,.4,.4,frame);
    const ahead=radarPosition(view,0,.8,.4,frame);
    const leftLane=radarPosition(view,-.4,.4,.4,frame);
    if(view==='flank'){
      assert.ok(ahead.x>pilot.x);
      assert.equal(ahead.y,pilot.y);
      assert.ok(leftLane.y<pilot.y);
      assert.equal(leftLane.x,pilot.x);
    }else{
      assert.ok(ahead.y<pilot.y);
      assert.equal(ahead.x,pilot.x);
      assert.ok(leftLane.x<pilot.x);
      assert.equal(leftLane.y,pilot.y);
    }
  }
});

test('radar distinguishes red enemies, yellow shots and collectible stars in both orientations',()=>{
  for(const view of ['flank','cockpit']){
    const f=new Flight(0,view);
    f.enemies=[{x:-.26,z:.4},{x:.28,z:.48},{x:.05,z:.7,dead:true}];
    f.boss=f.enemies[1];f.formEnd=20;
    f.hostile=[{x:.03,z:.54}];
    f.echoEnd=9;
    for(const [t,label] of [[1,'回収'],[5.99,'回収'],[6,'注意'],[7,'注意'],[8,'注意'],[9,'弾']]){
      f.t=t;
      const {context,fills,labels}=recorder();
      flightRadar(context,400,600,f);
      // Exclude the symbols in the header, which should agree with actual contacts.
      const contacts=fills.filter(mark=>bounds(mark.points).top>600-108-8+15);
      const count=color=>contacts.filter(mark=>mark.color===color).length;
      assert.ok(labels.includes(label));
      assert.equal(count('#ff5260'),2);
      assert.equal(count('#ffe450'),t===9?1:0);
      assert.equal(count('#5bffac'),t===9?0:1);
      if(t<9)assert.equal(contacts.find(mark=>mark.color==='#5bffac').points.length,10);
    }
  }
});
