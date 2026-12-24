/* 程序按发布版本缓存，高清大文件按内容指纹缓存，避免每次修改游戏都重复下载。 */
const CACHE_VERSION='889383e519e4d2a8';
const CACHE_PREFIX='wildvale-web-';
const CACHE_NAME=CACHE_PREFIX+CACHE_VERSION;
const HD_CACHE='wildvale-hd-content-v1';
const root=new URL('./',self.location.href);
importScripts(new URL('hd-assets.js?v='+CACHE_VERSION,root).href,new URL('hd-transfer.js?v='+CACHE_VERSION,root).href);
const transfer=self.WildvaleHDTransfer;
const manifest=self.WildvaleHDManifest.files,coreManifest=self.WildvaleHDManifest.core,hdFiles=Object.keys(manifest);
const files=['index.html','style.css','visual-textures.js','visuals.js','world.js','weather.js','fauna.js','housing.js','factory.js','boats.js','hd-assets.js','hd-transfer.js','hd-downloads.js','tool-models.js','material-icons.js','navigation-icons.js','equipment-icons.js','jump-audio.js','game.js','vendor/three.min.js','vendor/LICENSE.txt'];
const urls=files.map(file=>{const url=new URL(file,root);url.searchParams.set('v',CACHE_VERSION);return url;});
const assets=new Map(urls.map(url=>[url.pathname,url.href])),hdPaths=new Map(hdFiles.map(file=>[new URL(file,root).pathname,file])),corePaths=new Map(Object.keys(coreManifest).map(file=>[new URL(file,root).pathname,file]));
const indexUrl=urls[0];
const progress=new Map(),subscribers=new Map(),pending=new Map();let hdCacheJob=null;
function keyFor(file){const url=new URL(file,root);url.searchParams.set('asset',manifest[file].hash);return url.href;}
function broadcast(message){for(const client of subscribers.values())try{client.postMessage(message);}catch(_){} }
function reportFile(file,loaded,reset=false){progress.set(file,loaded);broadcast({type:'hd-download-progress',version:CACHE_VERSION,file,loaded,total:manifest[file].bytes,reset});}
async function snapshot(done=false,client=null){const cache=await caches.open(HD_CACHE),keys=new Set((await cache.keys()).map(request=>request.url));for(const file of hdFiles)if(keys.has(keyFor(file)))progress.set(file,manifest[file].bytes);
  const missing=hdFiles.filter(file=>!keys.has(keyFor(file)));
  const message={type:'cache-hd-progress',version:CACHE_VERSION,completed:hdFiles.length-missing.length,total:hdFiles.length,files:[...progress],done};if(client)client.postMessage(message);else broadcast(message);return missing;}
async function fetchHD(file,cache){
  let last=0;const blob=await transfer.download(file,{root:root.href,url:keyFor(file),version:CACHE_VERSION,onProgress:(loaded,reset)=>{progress.set(file,loaded);const now=Date.now();if(reset||now-last>100||loaded===manifest[file].bytes){reportFile(file,loaded,reset);last=now;}},onRetry:update=>broadcast({type:'hd-download-retry',version:CACHE_VERSION,...update})});
  const result=transfer.responseFor(file,blob);if(cache)try{await cache.put(keyFor(file),result.clone());}catch(_){}reportFile(file,blob.size);return result;
}
async function getHD(file){let cache=null,cached=null;try{cache=await caches.open(HD_CACHE);cached=await cache.match(keyFor(file));}catch(_){}if(cached){reportFile(file,manifest[file].bytes);return cached;}
  if(!pending.has(file)){const job=fetchHD(file,cache).catch(error=>{reportFile(file,0,true);throw error;}).finally(()=>pending.delete(file));pending.set(file,job);}return (await pending.get(file)).clone();}

self.addEventListener('message',event=>{
  if(event.data?.type==='game-version'){event.ports[0]?.postMessage({version:CACHE_VERSION});return;}
  if(!['watch-hd','cache-hd'].includes(event.data?.type))return;if(event.source?.id)subscribers.set(event.source.id,event.source);
  if(event.data.type==='watch-hd'){event.waitUntil(snapshot(false,event.source));return;}
  // 直接访问和后台缓存共用同一份任务，避免同一模型重复下载。
  if(!hdCacheJob)hdCacheJob=(async()=>{const missing=await snapshot(false);let checked=0;await transfer.cacheQueue(missing,async file=>{try{await getHD(file);}finally{if(++checked%12===0)await snapshot(false);}});await snapshot(true);})().catch(()=>{}).finally(()=>{hdCacheJob=null;});
  event.waitUntil(hdCacheJob);
});

// 版本更新时先校验并复用旧程序缓存中的基础材质和引擎，减少首次更新所需的公网请求。
async function coreResponse(file,url,oldNames=[]){if(coreManifest[file]){
    for(const name of oldNames){const old=new URL(file,root);old.searchParams.set('v',name.slice(CACHE_PREFIX.length));const response=await caches.match(old.href,{cacheName:name});if(!response?.ok)continue;try{const blob=await response.blob();await transfer.verify(file,blob);return transfer.responseFor(file,blob);}catch(_){}}
    const blob=await transfer.download(file,{root:root.href,url,version:CACHE_VERSION});return transfer.responseFor(file,blob);
  }let error;for(let attempt=0;attempt<2;attempt++){const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);try{const response=await fetch(url,{cache:attempt?'reload':'default',signal:controller.signal});if(!response.ok)throw new Error(`HTTP ${response.status}`);return response;}catch(e){error=e;}finally{clearTimeout(timer);}}throw error;
}
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME),oldNames=(await caches.keys()).filter(name=>name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME);for(let i=0;i<files.length;i+=3)await Promise.all(files.slice(i,i+3).map(async(file,j)=>{const url=urls[i+j].href;if(!await cache.match(url))await cache.put(url,await coreResponse(file,url,oldNames));}));await self.skipWaiting();})());
});

// 从旧版程序缓存中核对原高清文件内容，完全一致的文件直接迁移，无须重新联网下载。
async function migrate(oldName,content){const old=await caches.open(oldName);for(const request of await old.keys()){
  const file=hdPaths.get(new URL(request.url).pathname);if(!file||await content.match(keyFor(file)))continue;try{const response=await old.match(request);if(!response?.ok)continue;const blob=await response.blob();await transfer.verify(file,blob);await content.put(keyFor(file),transfer.responseFor(file,blob));}catch(_){}
}}
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{const content=await caches.open(HD_CACHE);for(const name of await caches.keys())if(name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME){await migrate(name,content);await caches.delete(name);}await self.clients.claim();})());
});

self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==root.origin)return;
  if(request.mode!=='navigate'&&url.searchParams.has('v')&&url.searchParams.get('v')!==CACHE_VERSION)return;
  // 导航优先检查服务器新页面，断网或超时才回退到完整的旧版离线缓存。
  if(request.mode==='navigate'&&(url.pathname===root.pathname||url.pathname===indexUrl.pathname)){
    event.respondWith((async()=>{const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);try{const response=await fetch(request,{cache:'no-store',signal:controller.signal});if(response.ok)return response;}catch(_){}finally{clearTimeout(timer);}const cache=await caches.open(CACHE_NAME),cached=await cache.match(indexUrl.href);return cached||Response.error();})());return;
  }
  const file=hdPaths.get(url.pathname);if(file){if(url.searchParams.get('network')==='1'||url.searchParams.has('asset')&&url.searchParams.get('asset')!==manifest[file].hash)return;event.respondWith(getHD(file));return;}
  const target=request.mode==='navigate'&&(url.pathname===root.pathname||url.pathname===indexUrl.pathname)?indexUrl.href:assets.get(url.pathname);if(!target)return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME),cached=await cache.match(target);if(cached)return cached;const file=corePaths.get(url.pathname),response=file?await coreResponse(file,target):await fetch(target);if(response.ok)await cache.put(target,response.clone());return response;})());
});
