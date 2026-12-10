import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldTag,targetCallout,radarPosition} from '../src/avionics.js';

function recorder(){
  const fills=[],labels=[];
  const context={
    save(){},restore(){},beginPath(){this.points=[];},closePath(){},stroke(){},strokeText(){},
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
