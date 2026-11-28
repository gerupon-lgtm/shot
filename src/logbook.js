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
  const items=snapshot.objects.map(row=>row.kind==='list'?[]:row.kind==='set'?new Set():{});
  items[0]=f;
  const decode=v=>v&&typeof v==='object'?(Object.hasOwn(v,'ref')?items[v.ref]:Number(v.number)):v;
  snapshot.objects.forEach((row,i)=>{
    const dst=items[i];
    if(row.kind==='object')for(const [k,v] of Object.entries(row.values)){if(k!=='__proto__')dst[k]=decode(v);}
    else for(const v of row.values){if(row.kind==='set')dst.add(decode(v));else dst.push(decode(v));}
  });
  [f.rng,f.fxRng,f.runeRng].forEach((r,i)=>r.restore(snapshot.random[i]));
  return f;
}
export function putEntry(log,entry){
  const index=log.findIndex(row=>row.id===entry.id);
  if(index<0)log.push(entry);else log[index]=entry;
}
