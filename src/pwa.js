const interval = 60_000;
const isVersion = version => /^\d+\.\d+\.\d+$/.test(version??'');
function newer(a,b){
  const parts=a.split('.').map(Number);
  const previous=b.split('.').map(Number);
  const first=parts.findIndex((part,i)=>part!==previous[i]);
  return first!==-1&&parts[first]>previous[first];
}
const workerVersion = worker => worker?new URL(worker.scriptURL).searchParams.get('v'):null;

export function connectPwa(version,workerPath,canReload,setReady){
  const serviceWorker=navigator.serviceWorker;
  if(!serviceWorker||!['https:','http:'].includes(location.protocol))return ()=>{};
  const workerUrl=new URL(workerPath,location.href);
  const manifestUrl=new URL('release.json',workerUrl);
  let registration,checking=false,lastCheck=-Infinity,controllerBuild=null,activating=null,reloading=false;
  const watched=new WeakSet();

  function apply(){
    if(reloading||document.hidden||!canReload())return;
    if(controllerBuild&&newer(controllerBuild,version)){
      const url=new URL(location.href);
      url.searchParams.set('v',controllerBuild);
      reloading=true;
      location.replace(url.href);
      return;
    }
    const waiting=registration?.waiting;
    const update=workerVersion(waiting);
    if(isVersion(update)&&!newer(version,update)&&waiting!==activating){
      activating=waiting;
      waiting.postMessage({type:'ACTIVATE_RELEASE',version:update});
    }
  }

  function inspectController(){
    const controller=serviceWorker.controller;
    if(!controller)return;
    const channel=new MessageChannel();
    const timeout=setTimeout(()=>channel.port1.close(),1500);
    channel.port1.onmessage=event=>{
      clearTimeout(timeout);
      channel.port1.close();
      if(serviceWorker.controller!==controller)return;
      const build=event.data?.version;
      if(!isVersion(build))return;
      controllerBuild=build;
      if(build===version){
        setReady();
        controller.postMessage({type:'RELEASE_IN_USE',version});
      }
      apply();
    };
    controller.postMessage({type:'RELEASE_STATUS'},[channel.port2]);
  }

  function watch(reg){
    registration=reg;
    if(!watched.has(reg)){
      watched.add(reg);
      const waitForInstall=()=>{
        reg.installing?.addEventListener('statechange',apply);
        apply();
      };
      reg.addEventListener('updatefound',waitForInstall);
      waitForInstall();
    }
    apply();
  }

  async function check(force=false){
    if(checking||document.hidden||(!force&&Date.now()-lastCheck<interval))return;
    checking=true;
    lastCheck=Date.now();
    try{
      const existing=await serviceWorker.getRegistration(workerUrl.href);
      if(existing)watch(existing);
      const endpoint=new URL(manifestUrl);
      endpoint.searchParams.set('check',String(Date.now()));
      let latest;
      const request=new AbortController();
      const timeout=setTimeout(()=>request.abort(),8000);
      try{
        const response=await fetch(endpoint,{cache:'no-store',signal:request.signal});
        if(response.ok)latest=(await response.json()).version;
      }catch{}finally{clearTimeout(timeout);}
      const target=isVersion(latest)&&newer(latest,version)?latest:version;
      const versions=[existing?.active,existing?.waiting,existing?.installing].map(workerVersion).filter(isVersion);
      if(navigator.onLine&&!versions.some(build=>build===target||newer(build,target))){
        const url=new URL(workerUrl);
        url.searchParams.set('v',target);
        watch(await serviceWorker.register(url.href,{updateViaCache:'none'}));
      }
      inspectController();
    }catch{
      // The current release remains usable after a failed or offline update check.
    }finally{
      checking=false;
    }
  }

  serviceWorker.addEventListener('controllerchange',inspectController);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden){apply();check(true);}
  });
  window.addEventListener('online',()=>check(true));
  window.addEventListener('pageshow',event=>{if(event.persisted)check(true);});
  setInterval(check,interval);
  inspectController();
  check(true);
  return apply;
}
