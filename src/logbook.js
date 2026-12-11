import {commanderDurability} from './campaign.js?v=3.12.73';

// Rebuild shared targets and projectile hit sets when a suspended flight resumes.
export function flightSnapshot(f){
  const ids=new Map(),objects=[];
  function encode(value){
    if(typeof value==='number'&&!Number.isFinite(value))return {number:String(value)};
    if(value===null||typeof value!=='object')return value;
    if(ids.has(value))return {ref:ids.get(value)};
    const id=objects.length;ids.set(value,id);
    const kind=value instanceof Set?'set':Array.isArray(value)?'list':'object';
    const row={kind,values:null};objects.push(row);
    row.values=kind==='object'?Object.fromEntries(Object.entries(value).filter(([,v])=>typeof v!=='function').map(([k,v])=>[k,encode(v)])):Array.from(value,encode);
    return {ref:id};
  }
  encode(f);
  return {objects,random:[f.rng.state(),f.fxRng.state(),f.runeRng.state()]};
}
export function restoreFlight(f,snapshot){
  const difficulty=f.difficulty;
  // Flights saved before cat encounters have no planned sighting to resume.
  if(!Object.hasOwn(snapshot.objects[0].values,'catWalk'))f.catWalk=null;
  const items=snapshot.objects.map(row=>row.kind==='list'?[]:row.kind==='set'?new Set():{});
  items[0]=f;
  const decode=v=>v&&typeof v==='object'?(Object.hasOwn(v,'ref')?items[v.ref]:Number(v.number)):v;
  snapshot.objects.forEach((row,i)=>{
    const dst=items[i];
    if(row.kind==='object')for(const [k,v] of Object.entries(row.values)){if(k!=='__proto__')dst[k]=decode(v);}
    else for(const v of row.values){if(row.kind==='set')dst.add(decode(v));else dst.push(decode(v));}
  });
  [f.rng,f.fxRng,f.runeRng].forEach((r,i)=>r.restore(snapshot.random[i]));
  const oldArmor=f.difficulty.nodeHP==null;
  f.difficulty=difficulty;
  if(oldArmor){
    for(const e of f.enemies){
      if(e.kind==='bossNode'||e.kind==='valve'){
        const max=e.kind==='valve'?12:f.partStrength('node',e.order);
        e.hp=max*e.hp/e.max;e.max=max;
      }else if(e.battery&&['boss','core'].includes(e.kind)){
        const strength=e.kind==='boss'?f.partStrength('plate'):15;
        e.hp*=strength/e.plateHP;e.max*=strength/e.plateHP;e.plateHP=strength;
        if(e.kind==='boss'&&e.mode==='shield'&&!e.ringed)e.salvoAt=f.t+5;
      }
    }
  }
  const commander=f.deck?.commander;
  if(commander&&!commander.dead&&commander.max>0){
    const max=commanderDurability(f);
    if(commander.max<max){
      commander.hp*=max/commander.max;
      commander.max=max;
    }
  }
  return f;
}
export function putEntry(log,entry){
  const index=log.findIndex(row=>row.id===entry.id);
  if(index<0)log.push(entry);else log[index]=entry;
}
