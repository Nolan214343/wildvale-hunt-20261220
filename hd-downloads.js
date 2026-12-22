/* 高清资源进度与内容指纹缓存。下载量以实际读取的字节为准。 */
(() => {
  'use strict';
  const manifest=globalThis.WildvaleHDManifest,files=manifest.files,version=new URL(document.currentScript.src).searchParams.get('v'),cacheName='wildvale-hd-content-v1';
  const initial=manifest.initial.filter(file=>location.protocol!=='file:'||!file.endsWith('.glb')),all=Object.keys(files),loaded=new Map(),pending=new Map();
  let phase='idle',active=false,backgroundDone=false,renderTimer=0,backgroundJob=null,watchedController=null,backgroundRequested=false;
  const mb=bytes=>(bytes/1000000).toFixed(1)+' MB';
  const totalFor=list=>list.reduce((sum,file)=>sum+files[file].bytes,0);
  function summary(list){return {bytes:list.reduce((sum,file)=>sum+(loaded.get(file)||0),0),total:totalFor(list),completed:list.filter(file=>loaded.get(file)===files[file].bytes).length,count:list.length,partial:list.reduce((sum,file)=>sum+((loaded.get(file)||0)<files[file].bytes?(loaded.get(file)||0):0),0)};}
  function render(){renderTimer=0;const list=phase==='initial'||phase==='error'?initial:all,state=summary(list),percent=state.total?Math.floor(state.bytes/state.total*100):100;
    const label=phase==='error'?'下载未完成，可重新选择高清':phase==='initial'?'进入高清所需资源':state.completed===state.count?'完整高清包已下载':backgroundDone?'高清离线缓存待继续':'高清包后台下载';
    for(const node of document.querySelectorAll('[data-hd-download]')){const hud=node.hasAttribute('data-hd-download-hud');node.classList.toggle('hidden',!active||hud&&(phase!=='all'||backgroundDone||state.completed===state.count));const progress=node.querySelector('progress'),text=node.querySelector('[data-hd-download-label]');progress.max=Math.max(1,state.total);progress.value=state.bytes;text.textContent=`${label} · ${mb(state.bytes)} / ${mb(state.total)} · ${percent}%`;}
  }
  function schedule(){if(!renderTimer)renderTimer=setTimeout(render,80);}
  function mark(file,bytes,reset=false){if(!files[file])return;const value=Math.max(0,Math.min(files[file].bytes,Number(bytes)||0)),previous=loaded.get(file)||0;loaded.set(file,reset?value:Math.max(value,previous));if(active)schedule();}
  function complete(file){if(files[file])mark(file,files[file].bytes);}
  function stableUrl(file){const url=new URL(file,location.href);url.searchParams.set('asset',files[file].hash);return url.href;}
  function requestUrl(file){const url=new URL(stableUrl(file));if(version)url.searchParams.set('v',version);return url.href;}
  async function contentCache(){try{return window.caches&&await caches.open(cacheName);}catch(_){return null;}}
  async function verify(file,blob){const expected=files[file];if(blob.size!==expected.bytes)throw new Error('高清资源大小不匹配 '+file);if(globalThis.crypto?.subtle){const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()),hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');if(hash!==expected.hash)throw new Error('高清资源内容不匹配 '+file);}}
  // 新 Service Worker 尚在激活时，页面也可以直接复用上一版的已验证文件。
  async function reuseLegacy(file,cache,key){if(!cache||!globalThis.crypto?.subtle)return null;try{for(const name of await caches.keys())if(name.startsWith('wildvale-web-')){const url=new URL(file,location.href);url.searchParams.set('v',name.slice('wildvale-web-'.length));const response=await caches.match(url.href,{cacheName:name});if(!response?.ok)continue;const blob=await response.blob();try{await verify(file,blob);await cache.put(key,new Response(blob,{headers:{'Content-Type':response.headers.get('content-type')||blob.type,'Content-Length':String(blob.size)}}));return blob;}catch(_){}}}catch(_){}return null;}
  async function read(file){
    const cache=await contentCache(),key=stableUrl(file),cached=cache&&await cache.match(key);if(cached){complete(file);return cached.blob();}
    const legacy=await reuseLegacy(file,cache,key);if(legacy){complete(file);return legacy;}
    const response=await fetch(requestUrl(file));if(!response.ok)throw new Error('高清资源下载失败 '+file+' '+response.status);
    let blob;if(response.body){const reader=response.body.getReader(),chunks=[];let received=0;for(;;){const {value,done}=await reader.read();if(done)break;chunks.push(value);received+=value.byteLength;mark(file,received);}blob=new Blob(chunks,{type:response.headers.get('content-type')||''});}else blob=await response.blob();
    if(!cache||!await cache.match(key)){await verify(file,blob);if(cache)try{await cache.put(key,new Response(blob,{headers:{'Content-Type':blob.type||'application/octet-stream','Content-Length':String(blob.size)}}));}catch(_){} }
    complete(file);return blob;
  }
  function download(file){if(!files[file])return Promise.reject(new Error('未知高清资源 '+file));if(!pending.has(file)){const job=read(file).catch(error=>{mark(file,0,true);throw error;}).finally(()=>pending.delete(file));pending.set(file,job);}return pending.get(file);}
  function watch(){const controller=navigator.serviceWorker?.controller;if(controller!==watchedController){watchedController=controller;backgroundRequested=false;}controller?.postMessage({type:'watch-hd'});}
  function begin(){active=true;phase='initial';backgroundDone=false;render();watch();}
  function ready(){active=true;phase=location.protocol==='file:'?'initial':'all';backgroundDone=false;backgroundRequested=false;render();watch();}
  function background(){if(location.protocol==='file:')return;if(!backgroundJob)backgroundJob=(async()=>{for(let i=0;i<all.length;i+=2)await Promise.allSettled(all.slice(i,i+2).filter(file=>!loaded.has(file)||loaded.get(file)<files[file].bytes).map(download));backgroundDone=true;schedule();})().finally(()=>{backgroundJob=null;});return backgroundJob;}
  function failed(){phase='error';render();}
  function hide(){active=false;phase='idle';render();}
  if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener('message',event=>{const update=event.data;if(update?.version!==version)return;if(update.type==='hd-download-progress'){mark(update.file,update.loaded,update.reset===true);}else if(update.type==='cache-hd-progress'&&Array.isArray(update.files)){for(const [file,bytes] of update.files)mark(file,bytes,true);backgroundDone=Boolean(update.done);if(active&&phase==='all'&&!backgroundRequested){backgroundRequested=true;if(update.completed<update.total)navigator.serviceWorker.controller?.postMessage({type:'cache-hd'});}if(active)schedule();}});
  globalThis.WildvaleDownloads={begin,ready,failed,hide,watch,complete,background,download,arrayBuffer:async file=>(await download(file)).arrayBuffer(),snapshot:()=>({phase,active,initial:summary(initial),full:summary(all)})};
})();
