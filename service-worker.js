/* 缓存经过版本校验的完整游戏资源，离线时也可加载相同版本。 */
const CACHE_VERSION='b7a61b16d6109499';
const CACHE_PREFIX='wildvale-web-';
const CACHE_NAME=CACHE_PREFIX+CACHE_VERSION;
const root=new URL('./',self.location.href);
const files=['index.html','style.css','visual-textures.js','visuals.js','world.js','weather.js','fauna.js','factory.js','game.js','vendor/three.min.js','vendor/LICENSE.txt'];
const urls=files.map(file=>{const url=new URL(file,root);url.searchParams.set('v',CACHE_VERSION);return url;});
const hdFiles=['hd-pack.js',...['pine','oak','aspen'].map(name=>'hd-textures/'+name+'_color.png'),...['cave','forest','rain','waves','thunder','footstep_grass_000','footstep_grass_001','footstep_concrete_000','footstep_concrete_001','footstep_snow_000','impactMining_000','impactMining_001','impactMetal_heavy_000','impactPunch_medium_000','impactSoft_heavy_000','roar_01','roar_02','roar_03','howl'].map(name=>'hd-audio/'+name+'.ogg')];
const hdUrls=hdFiles.map(file=>{const url=new URL(file,root);url.searchParams.set('v',CACHE_VERSION);return url;});
const assets=new Map([...urls,...hdUrls].map(url=>[url.pathname,url.href]));
const indexUrl=urls[0];

self.addEventListener('message',event=>{
  if(event.data?.type==='cache-hd')event.waitUntil((async()=>{const cache=await caches.open(CACHE_NAME);await cache.addAll(hdUrls.map(url=>new Request(url.href,{cache:'default'})));})().catch(()=>{}));
});

self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(CACHE_NAME);
    // 先完整写入新版本，再激活，避免不同版本的游戏程序混合。
    // 版本化地址可复用页面已经下载的 HTTP 缓存，避免首次安装重复下载引擎。
    await cache.addAll(urls.map(url=>new Request(url.href,{cache:'default'})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(CACHE_PREFIX)&&key!==CACHE_NAME)await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch',event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==root.origin)return;
  const target=request.mode==='navigate'&&(url.pathname===root.pathname||url.pathname===indexUrl.pathname)?indexUrl.href:assets.get(url.pathname);
  if(!target)return;
  if(request.mode!=='navigate'&&url.searchParams.has('v')&&url.searchParams.get('v')!==CACHE_VERSION)return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE_NAME),cached=await cache.match(target);
    if(cached)return cached;
    const response=await fetch(target);
    if(response.ok)await cache.put(target,response.clone());
    return response;
  })());
});
