/* 高清资源进度与内容指纹缓存。下载量以实际读取的字节为准。 */
(() => {
  'use strict';
  const manifest=globalThis.WildvaleHDManifest,files=manifest.files,version=new URL(document.currentScript.src).searchParams.get('v'),cacheName='wildvale-hd-content-v1',transfer=globalThis.WildvaleHDTransfer;
  const initial=manifest.initial.filter(file=>location.protocol!=='file:'||!file.endsWith('.glb')),all=Object.keys(files),loaded=new Map(),pending=new Map();
  let phase='idle',active=false,backgroundDone=false,renderTimer=0,backgroundJob=null,watchedController=null,backgroundRequested=false,workerConfirmed=false,retryNotice='',retryFile='',failureNotice='';
  const mb=bytes=>(bytes/1000000).toFixed(1)+' MB';
  const totalFor=list=>list.reduce((sum,file)=>sum+files[file].bytes,0);
  function summary(list){return {bytes:list.reduce((sum,file)=>sum+(loaded.get(file)||0),0),total:totalFor(list),completed:list.filter(file=>loaded.get(file)===files[file].bytes).length,count:list.length,partial:list.reduce((sum,file)=>sum+((loaded.get(file)||0)<files[file].bytes?(loaded.get(file)||0):0),0)};}
  function render(){renderTimer=0;const list=phase==='initial'||phase==='error'?initial:all,state=summary(list),percent=state.total?Math.floor(state.bytes/state.total*100):100;
    const label=phase==='error'?(failureNotice||'下载未完成，可重新选择高清'):phase==='initial'?'进入高清所需资源':state.completed===state.count?'完整高清包已下载':backgroundDone?'高清离线缓存待继续':'高清包后台下载';
    for(const node of document.querySelectorAll('[data-hd-download]')){const hud=node.hasAttribute('data-hd-download-hud');node.classList.toggle('hidden',!active||hud&&(phase!=='all'||backgroundDone||state.completed===state.count));const progress=node.querySelector('progress'),text=node.querySelector('[data-hd-download-label]');progress.max=Math.max(1,state.total);progress.value=state.bytes;text.textContent=`${label} · ${mb(state.bytes)} / ${mb(state.total)} · ${percent}%${retryNotice&&state.completed!==state.count?' · '+retryNotice:''}`;}
  }
  function schedule(){if(!renderTimer)renderTimer=setTimeout(render,80);}
  function mark(file,bytes,reset=false){if(!files[file])return;const value=Math.max(0,Math.min(files[file].bytes,Number(bytes)||0)),previous=loaded.get(file)||0;loaded.set(file,reset?value:Math.max(value,previous));if(value===files[file].bytes&&retryFile===file)retryNotice=retryFile='';if(active)schedule();}
  function complete(file){if(files[file])mark(file,files[file].bytes);}
  function stableUrl(file){const url=new URL(file,location.href);url.searchParams.set('asset',files[file].hash);return url.href;}
  function requestUrl(file){const url=new URL(stableUrl(file));if(version)url.searchParams.set('v',version);return url.href;}
  async function contentCache(){try{return window.caches&&await caches.open(cacheName);}catch(_){return null;}}
  async function safeMatch(cache,key){try{return cache&&await cache.match(key);}catch(_){return null;}}
  // 新 Service Worker 尚在激活时，页面也可以直接复用上一版的已验证文件。
  async function reuseLegacy(file,cache,key){if(!cache||!globalThis.crypto?.subtle)return null;try{for(const name of await caches.keys())if(name.startsWith('wildvale-web-')){const url=new URL(file,location.href);url.searchParams.set('v',name.slice('wildvale-web-'.length));const response=await caches.match(url.href,{cacheName:name});if(!response?.ok)continue;const blob=await response.blob();try{await transfer.verify(file,blob);await cache.put(key,transfer.responseFor(file,blob));return blob;}catch(_){}}}catch(_){}return null;}
  function retry(update){retryFile=update.file;retryNotice=`${update.file.split('/').pop()} 切换${update.source}`;if(active)schedule();}
  async function read(file){
    const cache=await contentCache(),key=stableUrl(file),cached=await safeMatch(cache,key);if(cached){complete(file);return cached.blob();}
    const legacy=await reuseLegacy(file,cache,key);if(legacy){complete(file);return legacy;}
    const blob=await transfer.download(file,{root:location.href,url:requestUrl(file),version,throughWorker:workerConfirmed,onProgress:(bytes,reset)=>mark(file,bytes,reset),onRetry:retry});
    if(cache&&!await safeMatch(cache,key))try{await cache.put(key,transfer.responseFor(file,blob));}catch(_){}
    complete(file);return blob;
  }
  function download(file){if(!files[file])return Promise.reject(new Error('未知高清资源 '+file));if(!pending.has(file)){const job=read(file).catch(error=>{mark(file,0,true);throw error;}).finally(()=>pending.delete(file));pending.set(file,job);}return pending.get(file);}
  async function loadScript(file,loadedCheck){if(loadedCheck()){complete(file);return;}const integrity='sha256-'+btoa(String.fromCharCode(...files[file].hash.match(/../g).map(n=>parseInt(n,16)))),mirror=transfer.mirrorUrl(file,location.href),origin=new URL(file,location.href);origin.searchParams.set('v',version||'');const fresh=new URL(origin.href);fresh.searchParams.set('network','1');fresh.searchParams.set('retry','1');const routes=mirror?(workerConfirmed?[origin.href,mirror,fresh.href]:[mirror,origin.href,fresh.href]):[origin.href,fresh.href];let lastError;
    for(const [index,route] of routes.entries()){if(index)retry({file,source:route===mirror?'素材 CDN':'游戏官网直连'});
    try{await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src=route;if(location.protocol!=='file:'){script.integrity=integrity;script.crossOrigin='anonymous';}let timer;const finish=error=>{clearTimeout(timer);script.onload=script.onerror=null;if(error){script.remove();reject(error);}else resolve();};script.onload=()=>finish(loadedCheck()?null:new Error('脚本初始化失败'));script.onerror=()=>finish(new Error('脚本连接或校验失败'));timer=setTimeout(()=>finish(new Error('脚本下载超时')),25000);document.head.appendChild(script);});complete(file);return;}catch(error){lastError=error;}
  }throw new Error(`${file}：${lastError.message}`);}
  function watch(){const controller=navigator.serviceWorker?.controller;if(controller!==watchedController){watchedController=controller;backgroundRequested=false;workerConfirmed=false;}controller?.postMessage({type:'watch-hd'});}
  function begin(){active=true;phase='initial';backgroundDone=false;retryNotice=failureNotice='';render();watch();}
  function ready(){active=true;phase=location.protocol==='file:'?'initial':'all';backgroundDone=false;backgroundRequested=false;render();watch();}
  function background(){if(location.protocol==='file:')return;if(!backgroundJob)backgroundJob=(async()=>{for(let i=0;i<all.length;i+=2)await Promise.allSettled(all.slice(i,i+2).filter(file=>!loaded.has(file)||loaded.get(file)<files[file].bytes).map(download));backgroundDone=true;schedule();})().finally(()=>{backgroundJob=null;});return backgroundJob;}
  function failed(error){phase='error';failureNotice=error?.message||'下载未完成，可重新选择高清';render();}
  function hide(){active=false;phase='idle';render();}
  if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',event=>{const update=event.data;if(update?.version!==version)return;workerConfirmed=true;if(update.type==='hd-download-progress'){mark(update.file,update.loaded,update.reset===true);}else if(update.type==='hd-download-retry'){retry(update);}else if(update.type==='cache-hd-progress'&&Array.isArray(update.files)){for(const [file,bytes] of update.files)mark(file,bytes,true);backgroundDone=Boolean(update.done);if(active&&phase==='all'&&!backgroundRequested){backgroundRequested=true;if(update.completed<update.total)navigator.serviceWorker.controller?.postMessage({type:'cache-hd'});}if(active)schedule();}});
  globalThis.WildvaleDownloads={begin,ready,failed,hide,watch,complete,background,download,loadScript,arrayBuffer:async file=>(await download(file)).arrayBuffer(),snapshot:()=>({phase,active,initial:summary(initial),full:summary(all)})};
})();
