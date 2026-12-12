import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
import {VERSION} from '../src/flight.js';
import {DECK,TIDE,RAIL} from '../src/campaign.js';

const read = path => readFileSync(new URL('../'+path,import.meta.url));
const release = JSON.parse(read('release.json'));

test('each release lists the exact served bytes and uses one version for worker and UI',()=>{
  assert.equal(release.version,VERSION);
  const audio=readdirSync(new URL('../soundtrack/',import.meta.url))
    .filter(name=>name.endsWith('.mp3')).sort().map(name=>'soundtrack/'+name);
  const html=read('index.html').toString();
  assert.deepEqual(read('play.html'),read('index.html'));
  const embedded=html.match(/<script id="recordedSoundtrack" type="application\/json">([^<]+)<\/script>/);
  if(embedded){
    const clips=JSON.parse(embedded[1]);
    assert.deepEqual(Object.keys(clips).map(key=>'soundtrack/'+key+'.mp3'),audio);
    for(const [key,encoded] of Object.entries(clips)){
      assert.deepEqual(Buffer.from(encoded,'base64'),read('soundtrack/'+key+'.mp3'),key);
    }
  }
  assert.deepEqual(Object.keys(release.assets),['index.html','manifest.webmanifest',
    'icons/flight-192.png','icons/flight-512.png',...(embedded?[]:audio)]);
  for(const [path,integrity] of Object.entries(release.assets)){
    assert.equal(integrity,'sha256-'+createHash('sha256').update(read(path)).digest('base64'),path);
  }
  assert.ok(read('index.html').toString().includes('<b>v'+VERSION+'</b>'));
  assert.ok(read('sw.js').toString().startsWith("const BUILD='"+VERSION+"';"));
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.ok(manifest.icons.every(icon=>icon.src.endsWith('?v='+VERSION)));
});

test('the offline script parses and its modules initialize in dependency order',()=>{
  const html=read('index.html').toString();
  const script=html.match(/<script>([\s\S]+?)<\/script>/)[1];
  new vm.Script(script);
  // Browser UI wiring starts here. Everything before it should run without the DOM.
  const ui=script.indexOf('const appModule=');
  assert.ok(ui>0);
  const flight=vm.runInNewContext(script.slice(0,ui)+'\nflightModule');
  assert.equal(flight.VERSION,VERSION);
});

test('direct starts resolve to the correct sectors in the offline HTML',()=>{
  const html=read('index.html').toString();
  const block=html.match(/const campaignModule=\(\(\)=>\{[\s\S]+?\n\}\)\(\);/);
  assert.ok(block,'campaign module in the published build');
  const gates=html.match(/const gatesModule=\(\(\)=>\{[\s\S]+?\n\}\)\(\);/);
  assert.ok(gates,'gate module in the published build');
  const catwalk=html.match(/const catwalkModule=\(\(\)=>\{[\s\S]+?\n\}\)\(\);/);
  assert.ok(catwalk,'cat events in the published build');
  const campaign=vm.runInNewContext([gates[0],catwalk[0],block[0],'campaignModule'].join('\n'));
  assert.deepEqual([campaign.DECK,campaign.TIDE,campaign.RAIL],[DECK,TIDE,RAIL]);
});

function worker(scope,version=VERSION){
  const listeners={};
  const cacheName='sikumi-flight:'+new URL(scope).pathname+':';
  const added=[],deleted=[];
  const state={release,windows:[{id:'one'}],skips:0,claim:0,fetches:[]};
  const entries=new Map();
  const cache={
    open:async()=>({
      addAll:async requests=>{added.push(...requests);},
      put:async (url,response)=>{entries.set(String(url),response);},
      match:async url=>entries.get(url.url??String(url))?.clone(),
      add:async request=>{added.push(request);entries.set(request.url,new Response());}
    }),
    keys:async()=>[cacheName+'3.8.1',cacheName+VERSION,cacheName+'8.0.0','unrelated'],
    delete:async key=>{deleted.push(key);},
    match:async (url,options)=>({url:String(url),cache:options.cacheName})
  };
  vm.runInNewContext(read('sw.js').toString(),{
    URL,Request,Response,AbortSignal,caches:cache,
    fetch:async url=>{state.fetches.push(String(url));return {ok:true,json:async()=>state.release};},
    self:{
      location:new URL('sw.js?v='+version,scope),
      registration:{scope},
      addEventListener:(name,listener)=>{listeners[name]=listener;},
      skipWaiting:async()=>{state.skips++;},
      clients:{claim:async()=>{state.claim++;},matchAll:async()=>state.windows}
    }
  });
  const fire=(name,event={})=>new Promise((resolve,reject)=>{
    try{listeners[name]({waitUntil:resolve,respondWith:resolve,...event});}
    catch(error){reject(error);}
  });
  return {added,deleted,state,fire,cacheName};
}

test('an incomplete or inconsistent release cannot take control',async()=>{
  const first=worker('https://example.test/');
  first.state.release={...release,version:'3.8.1'};
  await assert.rejects(first.fire('install'),/mismatch/);
  assert.equal(first.added.length,0);
  assert.equal(first.state.skips,0);
  const mismatched=worker('https://example.test/','3.8.1');
  await assert.rejects(mismatched.fire('install'),/URL/);
  assert.equal(mismatched.state.fetches.length,0);
});

test('a prepared update waits for the client, and serves exact versions during migration',async()=>{
  for(const scope of ['https://danmac.sikumilab.com/','https://example.test/shot/']){
    const env=worker(scope);
    await env.fire('install');
    assert.equal(env.added.length,Object.keys(release.assets).filter(path=>!path.startsWith('soundtrack/')).length);
    const first=env.added[0];
    assert.equal(first.url,scope+'index.html?v='+VERSION);
    assert.equal(first.integrity,release.assets['index.html']);
    assert.equal(env.state.skips,0);
    await env.fire('message',{data:{type:'ACTIVATE_RELEASE',version:VERSION}});
    assert.equal(env.state.skips,1);
    await env.fire('activate');
    assert.equal(env.state.claim,1);

    const root=await env.fire('fetch',{request:{method:'GET',mode:'navigate',url:scope+'?v=3.8.1'}});
    assert.equal(root.url,scope+'index.html?v='+VERSION);
    assert.equal(root.cache,env.cacheName+VERSION);
    const asset=await env.fire('fetch',{request:new Request(scope+'soundtrack/00.mp3?v=3.8.1')});
    assert.equal(asset.cache,env.cacheName+'3.8.1');
    env.state.windows.push({id:'two'});
    const report={data:{type:'RELEASE_IN_USE',version:VERSION},source:{id:'one'}};
    await env.fire('message',report);
    assert.deepEqual(env.deleted,[]);
    assert.equal(env.added.length,Object.keys(release.assets).length);
    env.state.windows.pop();
    await env.fire('message',report);
    assert.deepEqual(env.deleted,[env.cacheName+'3.8.1']);
  }
});

test('the page waits until the deck is safe before activating and reloading',async()=>{
  const releaseBuild = parts => parts.join('.');
  const current=releaseBuild([3,9,0]),next=releaseBuild([3,9,1]);
  const host='https://danmac.sikumilab.com/';
  const url=version=>host+'sw.js?v='+version;
  const messages=[],replaced=[],ws={};
  let safe=false;
  class StatusChannel{
    port1={close(){}};
    port2={postMessage:data=>queueMicrotask(()=>this.port1.onmessage({data}))};
  }
  const controller={
    scriptURL:url(current),
    postMessage(data,[port]=[]){
      if(data.type==='RELEASE_STATUS')port.postMessage({version:current});
    }
  };
  const waiting={
    scriptURL:url(next),
    postMessage(data){
      messages.push(data.type);
      serviceWorker.controller=waiting;
      registration.active=waiting;
      registration.waiting=null;
      serviceWorker.onchange();
    }
  };
  const registration={active:controller,waiting:null,addEventListener(){}};
  const serviceWorker={
    controller,
    addEventListener(name,cb){assert.equal(name,'controllerchange');this.onchange=cb;},
    async getRegistration(){return registration;},
    async register(script,opts){
      assert.equal(script,url(next));
      assert.equal(opts.updateViaCache,'none');
      registration.waiting=waiting;
      return registration;
    }
  };
  const originalPost=waiting.postMessage;
  waiting.postMessage=function(data,[port]=[]){
    if(data.type==='RELEASE_STATUS')port.postMessage({version:next});
    else originalPost.call(this,data);
  };
  const env={
    URL,MessageChannel:StatusChannel,AbortController,setTimeout,clearTimeout,
    setInterval:()=>0,navigator:{serviceWorker,onLine:true},
    window:{addEventListener:(name,cb)=>{ws[name]=cb;}},
    document:{hidden:false,addEventListener:(name,cb)=>{ws[name]=cb;}},
    location:{href:host,protocol:'https:',replace:url=>replaced.push(url)},
    fetch:async url=>{
      assert.equal(url.pathname,'/release.json');
      assert.ok(url.searchParams.has('check'));
      return {ok:true,json:async()=>({version:next})};
    }
  };
  vm.runInNewContext(read('src/pwa.js').toString().replace('export function','function')+
    '\nglobalThis.apply=connectPwa('+JSON.stringify(current)+',"./sw.js",()=>canReload(),()=>{});',
    {...env,canReload:()=>safe,globalThis:env});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(registration.waiting,waiting);
  assert.deepEqual(messages,[]);
  assert.deepEqual(replaced,[]);
  safe=true;
  env.apply();
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(messages,['ACTIVATE_RELEASE']);
  assert.deepEqual(replaced,[host+'?v='+next]);
});
