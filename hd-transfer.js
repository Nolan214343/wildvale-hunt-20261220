/* 高清素材统一存储在荒脊自己的发布仓库，分发线路切换时仍校验同一份文件。 */
(() => {
  'use strict';
  const manifest={...globalThis.WildvaleHDManifest.core,...globalThis.WildvaleHDManifest.files};
  const preferOrigin=root=>new URL(root).hostname==='wildvale-hunt-20261220.pages.dev';
  const isPublished=root=>preferOrigin(root)||['nolan214343.github.io','wildvale-hunt-20261220.jimmyc8888.chatgpt.site'].includes(new URL(root).hostname);
  function mirrorUrl(file,root){const entry=manifest[file];return entry?.mirror&&isPublished(root)&&globalThis.crypto?.subtle?`https://cdn.jsdelivr.net/gh/Nolan214343/wildvale-hunt-20261220@${entry.mirror}/${file}`:null;}
  function typeFor(file){return file.endsWith('.png')?'image/png':file.endsWith('.jpg')?'image/jpeg':file.endsWith('.ogg')?'audio/ogg':file.endsWith('.mp3')?'audio/mpeg':file.endsWith('.glb')?'model/gltf-binary':file.endsWith('.css')?'text/css':file.endsWith('.txt')?'text/plain':'application/javascript';}
  async function verify(file,blob){const expected=manifest[file];if(blob.size!==expected.bytes)throw new Error('文件长度不符');if(globalThis.crypto?.subtle){const digest=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()),hash=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('');if(hash!==expected.hash)throw new Error('文件内容校验失败');}}
  function responseFor(file,blob){return new Response(blob,{headers:{'Content-Type':typeFor(file),'Content-Length':String(blob.size)}});}
  function routes(file,{root,url,version,throughWorker=false}){
    const entry=manifest[file],canonical=new URL(url),retry=new URL(file,root);retry.searchParams.set('v',version||'');retry.searchParams.set('asset',entry.hash);retry.searchParams.set('network','1');retry.searchParams.set('retry','1');
    const mirrors=[],mirror=mirrorUrl(file,root);if(mirror){mirrors.push({url:mirror,source:'素材 CDN'});mirrors.push({url:`https://raw.githubusercontent.com/Nolan214343/wildvale-hunt-20261220/${entry.mirror}/${file}`,source:'素材仓库'});}
    const origin={url:canonical.href,source:'游戏官网'},fresh={url:retry.href,source:'游戏官网直连',reload:true};return throughWorker||preferOrigin(root)?[origin,...mirrors.slice(0,1),fresh,...mirrors.slice(1)]:mirrors.length?[mirrors[0],origin,...mirrors.slice(1),fresh]:[origin,fresh];
  }
  async function readRoute(file,route,onProgress){
    const controller=new AbortController();let timer,loaded=0;const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(),20000);};reset();
    try{const response=await fetch(route.url,{signal:controller.signal,cache:route.reload?'reload':'default'});if(!response.ok)throw new Error(`HTTP ${response.status}`);
      let blob;if(response.body){const reader=response.body.getReader(),chunks=[];for(;;){const {value,done}=await reader.read();if(done)break;reset();chunks.push(value);loaded+=value.byteLength;onProgress(loaded,false);}blob=new Blob(chunks,{type:typeFor(file)});}else{blob=await response.blob();loaded=blob.size;onProgress(loaded,false);}
      clearTimeout(timer);await verify(file,blob);return blob;
    }catch(error){if(controller.signal.aborted)throw new Error('连接或接收数据超时');throw error;}finally{clearTimeout(timer);}
  }
  async function download(file,options){const candidates=routes(file,options),onProgress=options.onProgress||(()=>{}),onRetry=options.onRetry||(()=>{});let lastError;
    for(const [index,route] of candidates.entries()){
      if(index){onProgress(0,true);onRetry({file,source:route.source,attempt:index+1,reason:lastError.message});}
      try{const blob=await readRoute(file,route,onProgress);onProgress(blob.size,false);return blob;}catch(error){lastError=error;}
    }
    onProgress(0,true);const error=new Error(`无法下载 ${file.split('/').pop()}（${lastError?.message||'连接失败'}）`);error.resource=file;throw error;
  }
  async function cacheQueue(files,read){
    const connection=globalThis.navigator?.connection;
    const jobs=connection?.saveData||['slow-2g','2g','3g'].includes(connection?.effectiveType)?2:3;
    let next=0;
    await Promise.all(Array.from({length:Math.min(jobs,files.length)},async()=>{
      while(next<files.length){
        const file=files[next++];
        try{await read(file);}catch(_){/* 单个失败文件可稍后重试，继续处理其他文件。 */}
      }
    }));
  }
  globalThis.WildvaleHDTransfer={download,verify,responseFor,mirrorUrl,preferOrigin,cacheQueue};
})();
