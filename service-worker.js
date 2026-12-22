/* 程序按发布版本缓存，高清大文件按内容指纹缓存，避免每次修改游戏都重复下载。 */
const CACHE_VERSION='15027ef311fdcb34';
const CACHE_PREFIX='wildvale-web-';
const CACHE_NAME=CACHE_PREFIX+CACHE_VERSION;
const HD_CACHE='wildvale-hd-content-v1';
const root=new URL('./',self.location.href);
importScripts(new URL('hd-assets.js?v='+CACHE_VERSION,root).href);
const manifest=self.WildvaleHDManifest.files,hdFiles=Object.keys(manifest);
const files=['index.html','style.css','visual-textures.js','visuals.js','world.js','weather.js','fauna.js','factory.js','hd-assets.js','hd-downloads.js','game.js','vendor/three.min.js','vendor/LICENSE.txt'];
const urls=files.map(file=>{const url=new URL(file,root);url.searchParams.set('v',CACHE_VERSION);return url;});
const assets=new Map(urls.map(url=>[url.pathname,url.href])),hdPaths=new Map(hdFiles.map(file=>[new URL(file,root).pathname,file]));
const indexUrl=urls[0];
const progress=new Map(),subscribers=new Map(),pending=new Map();let hdCacheJob=null;
function keyFor(file){const url=new URL(file,root);url.searchParams.set('asset',manifest[file].hash);return url.href;}
function broadcast(message){for(const client of subscribers.values())try{client.postMessage(message);}catch(_){} }
function reportFile(file,loaded,reset=false){progress.set(file,loaded);broadcast({type:'hd-download-progress',version:CACHE_VERSION,file,loaded,total:manifest[file].bytes,reset});}
async function snapshot(done=false,client=null){const cache=await caches.open(HD_CACHE),keys=new Set((await cache.keys()).map(request=>request.url));for(const file of hdFiles)if(keys.has(keyFor(file)))progress.set(file,manifest[file].bytes);
  const completed=hdFiles.filter(file=>keys.has(keyFor(file))).length,message={type:'cache-hd-progress',version:CACHE_VERSION,completed,total:hdFiles.length,files:[...progress],done};if(client)client.postMessage(message);else broadcast(message);}
async function verify(file,blob){if(blob.size!==manifest[file].bytes)throw new Error('高清资源大小不匹配 '+file);const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()),hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');if(hash!==manifest[file].hash)throw new Error('高清资源内容不匹配 '+file);}
function responseFor(blob,type){return new Response(blob,{headers:{'Content-Type':type||blob.type||'application/octet-stream','Content-Length':String(blob.size)}});}
async function fetchHD(file,cache){
  const response=await fetch(new Request(keyFor(file),{cache:'default'}));if(!response.ok)throw new Error('高清资源下载失败 '+file+' '+response.status);
  const type=response.headers.get('content-type')||'',chunks=[];let loaded=0,last=0,blob;
  if(response.body){const reader=response.body.getReader();for(;;){const {value,done}=await reader.read();if(done)break;chunks.push(value);loaded+=value.byteLength;progress.set(file,loaded);const now=Date.now();if(now-last>100){reportFile(file,loaded);last=now;}}blob=new Blob(chunks,{type});}else blob=await response.blob();
  await verify(file,blob);const result=responseFor(blob,type);await cache.put(keyFor(file),result.clone());reportFile(file,blob.size);return result;
}
async function getHD(file){const cache=await caches.open(HD_CACHE),cached=await cache.match(keyFor(file));if(cached){reportFile(file,manifest[file].bytes);return cached;}
  if(!pending.has(file)){const job=fetchHD(file,cache).catch(error=>{reportFile(file,0,true);throw error;}).finally(()=>pending.delete(file));pending.set(file,job);}return (await pending.get(file)).clone();}

self.addEventListener('message',event=>{
  if(!['watch-hd','cache-hd'].includes(event.data?.type))return;if(event.source?.id)subscribers.set(event.source.id,event.source);
  if(event.data.type==='watch-hd'){event.waitUntil(snapshot(false,event.source));return;}
  // 直接访问和后台缓存共用同一份任务，避免同一模型重复下载。
  if(!hdCacheJob)hdCacheJob=(async()=>{await snapshot(false);for(let i=0;i<hdFiles.length;i+=2){await Promise.allSettled(hdFiles.slice(i,i+2).map(file=>getHD(file)));await snapshot(false);}await snapshot(true);})().catch(()=>{}).finally(()=>{hdCacheJob=null;});
  event.waitUntil(hdCacheJob);
});

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);await cache.addAll(urls.map(url=>new Request(url.href,{cache:'default'})));await self.skipWaiting();})());
});

// 从旧版程序缓存中核对原高清文件内容，完全一致的文件直接迁移，无须重新联网下载。
async function migrate(oldName,content){const old=await caches.open(oldName);for(const request of await old.keys()){
  const file=hdPaths.get(new URL(request.url).pathname);if(!file||await content.match(keyFor(file)))continue;try{const response=await old.match(request);if(!response?.ok)continue;const blob=await response.blob();await verify(file,blob);await content.put(keyFor(file),responseFor(blob,response.headers.get('content-type')));}catch(_){}
}}
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{const content=await caches.open(HD_CACHE);for(const name of await caches.keys())if(name.startsWith(CACHE_PREFIX)&&name!==CACHE_NAME){await migrate(name,content);await caches.delete(name);}await self.clients.claim();})());
});

self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);if(request.method!=='GET'||url.origin!==root.origin)return;
  if(request.mode!=='navigate'&&url.searchParams.has('v')&&url.searchParams.get('v')!==CACHE_VERSION)return;
  const file=hdPaths.get(url.pathname);if(file){if(url.searchParams.has('asset')&&url.searchParams.get('asset')!==manifest[file].hash)return;event.respondWith(getHD(file));return;}
  const target=request.mode==='navigate'&&(url.pathname===root.pathname||url.pathname===indexUrl.pathname)?indexUrl.href:assets.get(url.pathname);if(!target)return;
  event.respondWith((async()=>{const cache=await caches.open(CACHE_NAME),cached=await cache.match(target);if(cached)return cached;const response=await fetch(target);if(response.ok)await cache.put(target,response.clone());return response;})());
});
