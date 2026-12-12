import test from 'node:test';
import assert from 'node:assert/strict';
import {moonInscription} from '../src/spectacle.js';

// Read the rendered directions without assuming a particular position or icon size.
function tablet(view,route,side,id){
  const trail={route,side,towerZ:1.2,readAt:0,arcGates:1};
  const f={view,archive:{moonTrail:trail},difficulty:{id},t:4};
  const stack=[],labels=[];
  let x=0,y=0,angle=0,moon,arrow,bend;
  const point=(dx,dy)=>[x+dx*Math.cos(angle)-dy*Math.sin(angle),y+dx*Math.sin(angle)+dy*Math.cos(angle)];
  const c={
    save(){stack.push([x,y,angle]);},restore(){[x,y,angle]=stack.pop();},
    translate(dx,dy){[x,y]=point(dx,dy);},rotate(a){angle+=a;},
    fillText(s){labels.push(s);},arc(){moon=[x,y];},
    bezierCurveTo(dx,dy){bend=point(dx,dy);},
    lineTo(){arrow={x,y,angle};},
    beginPath(){},closePath(){},fill(){},stroke(){},fillRect(){},strokeRect(){},
    scale(){},moveTo(){},quadraticCurveTo(){}
  };
  moonInscription(c,()=>({x:0,y:0}),f,412,630);
  const forward=[Math.round(Math.sin(arrow.angle)),-Math.round(Math.cos(arrow.angle))||0];
  const cross=view==='flank'?1:0;
  const offset=(bend??[arrow.x,arrow.y])[cross]-moon[cross];
  return {labels,forward,lane:Math.sign(Math.round(offset))||0};
}

test('moon tablet aligns all five paths with the current view and preserves puzzle hints',()=>{
  for(const view of ['orbit','dive','flank','cockpit'])for(const id of ['easy','normal','hard']){
    const sideView=view==='flank',ahead=sideView?[1,0]:[0,-1];
    const title=text=>id==='easy'?text:'月の塔';
    assert.deepEqual(tablet(view,'center',1,id),{labels:[title('中央を通過')],forward:ahead,lane:0});
    for(const side of [-1,1]){
      const lane=sideView?(side<0?'上':'下'):(side<0?'左':'右');
      assert.deepEqual(tablet(view,'side',side,id),{labels:[title(lane+'側を通過')],forward:ahead,lane:side});
      assert.deepEqual(tablet(view,'arc',side,id),{
        labels:[title(side<0?'時計回り':'反時計回り'),'1 / 3'],
        forward:sideView?[0,-side]:[-side,0],lane:side
      });
    }
  }
});
