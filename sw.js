const BUILD='3.12.41';
const base=new URL('./',self.registration.scope);
const prefix='sikumi-flight:'+base.pathname+':';
const cacheName=prefix+BUILD;
const index=new URL('index.html',base);
const versioned=(path,version)=>new URL(path+'?v='+version,base);
const shell=versioned('index.html',BUILD);
const release=versioned('release.json',BUILD);
const isAudio=path=>path.startsWith('soundtrack/');
const assetRequest=([path,integrity],signal)=>new Request(versioned(path,BUILD),{
  cache:'reload',mode:'same-origin',integrity,signal
});
let audioWarmup=null;

async function warmAudio(){
  const cache=await caches.open(cacheName);
  const manifest=await cache.match(release);
  if(!manifest)return false;
  const {assets}=await manifest.json();
  const audio=Object.entries(assets).filter(([path])=>isAudio(path));
  let ready=true;
  const signal=AbortSignal.timeout(20000);
  for(let i=0;i<audio.length;i+=3){
    await Promise.all(audio.slice(i,i+3).map(async entry=>{
      try{
        const request=assetRequest(entry,signal);
        if(!await cache.match(request))await cache.add(request);
      }catch{ready=false;}
    }));
  }
  return ready;
}

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    if(new URL(self.location.href).searchParams.get('v')!==BUILD)
      throw new Error('Worker build does not match its URL');
    const response=await fetch(release,{cache:'reload'});
    if(!response.ok)throw new Error('Release manifest unavailable');
    const {version,assets}=await response.json();
    if(version!==BUILD||!assets?.['index.html'])throw new Error('Release build mismatch');
    const cache=await caches.open(cacheName);
    const core=Object.entries(assets).filter(([path])=>!isAudio(path));
    await cache.addAll(core.map(entry=>assetRequest(entry)));
    await cache.put(release,new Response(JSON.stringify({version,assets}),{
      headers:{'Content-Type':'application/json'}
    }));
  })());
});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{
  const {type,version}=event.data??{};
  if(type==='ACTIVATE_RELEASE'&&version===BUILD){
    event.waitUntil(self.skipWaiting());
  }else if(type==='RELEASE_STATUS'){
    event.ports[0]?.postMessage({version:BUILD});
  }else if(type==='RELEASE_IN_USE'&&version===BUILD){
    event.waitUntil((async()=>{
      // Audio can be retried without blocking activation of a complete game shell.
      audioWarmup??=warmAudio().catch(()=>false).finally(()=>{audioWarmup=null;});
      if(!await audioWarmup)return;
      const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
      // Other open games may still use a different release's music and icons.
      if(windows.length!==1||windows[0].id!==event.source?.id)return;
      const current=BUILD.split('.').map(Number);
      const older=name=>{
        if(!name.startsWith(prefix))return false;
        const version=name.slice(prefix.length);
        if(!/^\d+\.\d+\.\d+$/.test(version))return false;
        const parts=version.split('.').map(Number);
        const first=current.findIndex((part,i)=>part!==parts[i]);
        return first!==-1&&parts[first]<current[first];
      };
      await Promise.all((await caches.keys()).filter(older).map(name=>caches.delete(name)));
    })());
  }
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==base.origin)return;
  if(event.request.mode==='navigate'&&(url.pathname===base.pathname||url.pathname===index.pathname)){
    event.respondWith((async()=>(
      await caches.match(shell,{cacheName})||
      await fetch(event.request,{cache:'reload'})
    ))());
    return;
  }
  const version=url.searchParams.get('v');
  const relative=url.pathname.slice(base.pathname.length);
  if(url.pathname.startsWith(base.pathname)&&/^\d+\.\d+\.\d+$/.test(version??'')&&
     /^(manifest\.webmanifest|icons\/flight-(192|512)\.png|soundtrack\/[\w-]+\.mp3)$/.test(relative)){
    event.respondWith((async()=>(
      await caches.match(url.href,{cacheName:prefix+version})||
      await fetch(event.request,{cache:'reload'})
    ))());
  }
});
