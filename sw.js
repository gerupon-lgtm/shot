const BUILD='3.6.1';
const base=new URL('./',self.registration.scope);
const prefix='sikumi-flight:'+base.pathname+':';
const cacheName=prefix+BUILD;
const shell=new URL('index.html?v='+BUILD,base).href;
const soundtrack=[
  ...Array.from({length:9},(_,i)=>String(i).padStart(2,'0')),
  ...Array.from({length:8},(_,i)=>'jingle-'+String(i+1).padStart(2,'0'))
].map(key=>new URL('soundtrack/'+key+'.mp3?v='+BUILD,base).href);
const assets=[shell,...soundtrack,...['manifest.webmanifest','icons/flight-192.png','icons/flight-512.png'].map(p=>new URL(p+'?v='+BUILD,base).href)];
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll(assets.map(url=>new Request(url,{cache:'reload'})));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const names=await caches.keys();
    await Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==cacheName).map(n=>caches.delete(n)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const url=new URL(event.request.url);
  if(url.origin!==base.origin)return;
  if(event.request.mode==='navigate'&&(url.pathname===base.pathname||url.pathname===new URL('index.html',base).pathname)){
    event.respondWith((async()=>{
      try{const response=await fetch(event.request,{cache:'no-cache'});if(response.ok)return response;}catch{}
      return (await (await caches.open(cacheName)).match(shell))||Response.error();
    })());
  }else if(assets.includes(url.href)){
    event.respondWith((async()=>(await (await caches.open(cacheName)).match(url.href))||fetch(event.request))());
  }
});
