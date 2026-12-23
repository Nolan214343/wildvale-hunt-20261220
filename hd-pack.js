/* 高清材质包。模型细节及环境效果只在选中高清时创建。 */
(() => {
  'use strict';
  const T=THREE, V=window.Valley, G=window.WildvaleVisuals;
  const TAU=Math.PI*2, clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const random=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const treeModels=new Map(),originalMaterials=new Map(),originalModels=new WeakMap();
  let enabled=false, environment=null, reflectionTarget=null, mirror=null, reflectionFrame=0, beam=null, dust=null,spotlight=null,rainEffects=null,activeWorld=null;
  let performanceTier=0,lastReflectionAt=-Infinity,lastReflectionPosition=point(),reflectionVisible=false;
  const treeDistances=[[22,33,44],[18,28,38],[13,21,30],[9,16,24],[6,12,19]],animalDistance=[65,58,48,38,29],reflectionSizes=[512,384,320,256,192];
  const waterFrustum=new T.Frustum(),waterViewProjection=new T.Matrix4();
  function setPerformance(tier){if(performanceTier!==tier){performanceTier=tier;lastReflectionAt=-Infinity;}}
  let wet=0,waterCount=0,treeCount=0,treeLodCounts=[0,0,0,0],treeTriangles=0,treeFullTriangles=0,treeCullMs=0;
  const version=new URL(document.currentScript.src).search,clips=new Map(),audioSources=new Map();
  const audioRng=random(97182),voices=new Set(),audioRetry=new Map(),decodedClips=new Set();let ambienceToken=0,voiceToken=0,currentAmbience='',lastPosition=null,stepDistance=0,stepIndex=0;
  async function decodeClip(context,name){
    // MP3 在较旧的苹果浏览器也可解码，保留原 OGG 作为备用线路。
    for(const ext of ['mp3','ogg']){const file='hd-audio/'+name+'.'+ext;if(!WildvaleHDManifest.files[file])continue;try{return await context.decodeAudioData(await WildvaleDownloads.arrayBuffer(file));}catch(_){}}
    return null;
  }
  function clip(context,name){
    if(!clips.has(name)){
      if((audioRetry.get(name)||0)>performance.now())return Promise.resolve(null);
      const job=decodeClip(context,name).then(buffer=>{if(!buffer){clips.delete(name);audioRetry.set(name,performance.now()+10000);}else{audioRetry.delete(name);decodedClips.add(name);}return buffer;});
      clips.set(name,job);
    }return clips.get(name);
  }
  function disconnectVoice(voice){voice.source.disconnect();voice.gain.disconnect();voices.delete(voice);}
  async function playClip(context,name,volume,rate=1,loop=false,token=ambienceToken,onFailure){
    if(!enabled||context?.state!=='running')return;
    const requestedAt=performance.now(),session=voiceToken,buffer=await clip(context,name);
    if(!enabled||document.hidden||context.state!=='running'||session!==voiceToken||loop&&token!==ambienceToken)return;
    if(!buffer){if(loop)currentAmbience='';else if(performance.now()-requestedAt<500)onFailure?.();return;}
    if(!loop&&(performance.now()-requestedAt>450||voices.size>=12))return;
    let voice;try{const source=context.createBufferSource(),gain=context.createGain();voice={source,gain};source.buffer=buffer;source.playbackRate.value=rate;source.loop=loop;gain.gain.value=volume;source.connect(gain).connect(context.destination);source.onended=()=>{disconnectVoice(voice);if(audioSources.get(name)===voice)audioSources.delete(name);};
      source.start();voices.add(voice);if(loop)audioSources.set(name,voice);
    }catch(_){if(voice)disconnectVoice(voice);if(loop)currentAmbience='';else onFailure?.();}
  }
  function stopAmbience(all=true){ambienceToken++;if(all)voiceToken++;for(const voice of all?[...voices]:[...audioSources.values()]){try{voice.source.stop();}catch(_){}disconnectVoice(voice);}audioSources.clear();currentAmbience='';lastPosition=null;stepDistance=0;}
  function audioTick(context,pos,playing,condition,covered,inWater,walking){
    if(!enabled||!playing||context?.state!=='running'){if(currentAmbience||lastPosition)stopAmbience();return;}
    const region=V.biomeAt(pos.x,pos.z),desired=covered?'cave':condition.id==='rain'||condition.id==='storm'?'rain':inWater||V.seaBiomes.includes(region)||region==='coast'?'waves':region==='forest'||region==='riparian'?'forest':'';
    if(desired!==currentAmbience){if(currentAmbience)stopAmbience(false);if(desired&&(audioRetry.get(desired)||0)<=performance.now()){currentAmbience=desired;playClip(context,desired,desired==='rain'?.15:.095,1,true,ambienceToken);}}
    if(!walking){lastPosition=null;stepDistance=0;return;}if(lastPosition){const distance=Math.hypot(pos.x-lastPosition.x,pos.z-lastPosition.z);if(distance<3)stepDistance+=distance;else stepDistance=0;}
    lastPosition=pos.clone();if(stepDistance<1.75||inWater)return;stepDistance%=1.75;
    const surface=covered||['rock','volcano'].includes(region)?'concrete':region==='frost'?'snow':'grass',name='footstep_'+surface+'_'+(surface==='snow'?'000':stepIndex++%2?'001':'000');playClip(context,name,.21,.92+audioRng()*.13);
  }
  function cue(context,freq,volume,mining,beast,firearm,onFailure){if(!enabled||context?.state!=='running')return false;let name,rate=.88+audioRng()*.15;if(freq===49)name='thunder';else if(freq===83&&beast?.species){const id=beast.species.model||beast.species.id,groups={croc:'roar_01',sail:'roar_01',drake:'roar_01',rock:'roar_02',ape:'roar_02',bear:'roar_02',horn:'howl',ibex:'howl',boar:'howl',wyvern:'roar_03',angler:'roar_03',leviathan:'roar_03',whale:'roar_03'};name=groups[id]||'roar_03';rate=.70+(id.length%5)*.09;}
    else if(mining&&freq===570)name='impactMetal_heavy_000';else if(mining&&freq<180)name='impactMining_'+(stepIndex++%2?'001':'000');else if(freq===75&&firearm)return false;else if(freq<140)name=freq<70?'impactSoft_heavy_000':'impactPunch_medium_000';else return false;if(!decodedClips.has(name)){clip(context,name);return false;}playClip(context,name,Math.min(.48,volume*2.2),rate,false,ambienceToken,onFailure);return true;}

  // 直接构建三角网格，树皮的纵向纹理沿枝干走向展开。
  class MeshBuilder {
    constructor(){this.p=[];this.uv=[];this.c=[];}
    triangle(a,b,c,colorA,colorB=colorA,colorC=colorA,uvA=[0,0],uvB=[1,0],uvC=[.5,1]){
      this.p.push(...a,...b,...c);this.c.push(...colorA,...colorB,...colorC);this.uv.push(...uvA,...uvB,...uvC);
    }
    tube(start,end,r1,r2,sides,shade,rng){
      const a=point(...start),b=point(...end),direction=b.clone().sub(a).normalize(),u=point(0,0,1).cross(direction).normalize();if(u.lengthSq()<.1)u.set(1,0,0);
      const v=direction.clone().cross(u),rings=[[],[]],length=a.distanceTo(b);
      for(let side=0;side<=sides;side++){
        const angle=TAU*side/sides,variance=.91+.13*Math.sin(angle*3+start[1]*13)+.045*rng(),normal=u.clone().multiplyScalar(Math.cos(angle)).addScaledVector(v,Math.sin(angle));
        rings[0].push(a.clone().addScaledVector(normal,r1*variance).toArray());rings[1].push(b.clone().addScaledVector(normal,r2*variance).toArray());
      }
      for(let i=0;i<sides;i++){const q=i/sides,q2=(i+1)/sides,s=shade.map(c=>c*(.88+.18*rng()));this.triangle(rings[0][i],rings[0][i+1],rings[1][i],s,s,s,[q,0],[q2,0],[q,length*4]);this.triangle(rings[0][i+1],rings[1][i+1],rings[1][i],s,s,s,[q2,0],[q2,length*4],[q,length*4]);}
    }
    geometry(){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));g.computeVertexNormals();g.computeBoundingSphere();return g;}
  }
  function leaf(builder,base,angle,length,width,shade){
    const x=Math.cos(angle),z=Math.sin(angle),tip=[base[0]+x*length,base[1]-length*.19,base[2]+z*length],center=[base[0]+x*length*.45,base[1]+width*.25,base[2]+z*length*.45];
    const left=[center[0]-z*width,center[1]-width*.24,center[2]+x*width],right=[center[0]+z*width,center[1]-width*.24,center[2]-x*width],light=shade.map(c=>c*1.13);
    builder.triangle(base,left,center,shade,shade,light);builder.triangle(left,tip,center,shade,shade,light);builder.triangle(base,center,right,shade,light,shade);builder.triangle(center,tip,right,light,shade,shade);
  }
  function leafCard(builder,base,end,width,roll,shade){
    const a=point(...base),b=point(...end),axis=b.clone().sub(a).normalize(),side=point(0,1,0).cross(axis).normalize().applyAxisAngle(axis,roll).multiplyScalar(width*.5);
    const left=a.clone().sub(side).toArray(),right=a.clone().add(side).toArray(),topLeft=b.clone().sub(side).toArray(),topRight=b.clone().add(side).toArray();
    builder.triangle(left,right,topLeft,shade,shade,shade,[0,0],[1,0],[0,1]);builder.triangle(right,topRight,topLeft,shade,shade,shade,[1,0],[1,1],[0,1]);
  }
  function treeModel(kind,variant){
    const key=kind+variant;if(treeModels.has(key))return treeModels.get(key);
    const rng=random(74329+variant*1973+kind.length*313),lowRng=random(91371+variant),wood=new MeshBuilder(),green=new MeshBuilder(),lowWood=new MeshBuilder(),lowGreen=new MeshBuilder(),coarseWood=new MeshBuilder(),coarseGreen=new MeshBuilder(),bendX=(rng()-.5)*.12,bendZ=(rng()-.5)*.12;
    const bark=[.52,.37,.24],pine=kind==='forest',palm=kind==='island';
    const trunk=t=>[bendX*t*t,t,bendZ*t*t];
    for(let i=0;i<8;i++){const t=i/8,u=(i+1)/8;wood.tube(trunk(t),trunk(u),.038*Math.pow(1-t,.7)+.002,.038*Math.pow(1-u,.7)+.001,9,bark,rng);}
    for(let i=0;i<4;i++){const t=i/4,u=(i+1)/4;lowWood.tube(trunk(t),trunk(u),.038*Math.pow(1-t,.7)+.002,.038*Math.pow(1-u,.7)+.001,5,bark,lowRng);}
    for(let i=0;i<2;i++){const t=i/2,u=(i+1)/2;coarseWood.tube(trunk(t),trunk(u),.038*Math.pow(1-t,.7)+.002,.038*Math.pow(1-u,.7)+.001,4,bark,lowRng);}
    for(let i=0;i<6;i++){const a=i*TAU/6+rng()*.7;wood.tube([Math.cos(a)*.08,-.014,Math.sin(a)*.08],trunk(.12),.011,.028,6,bark,rng);}
    const levels=pine?9:palm?1:5;
    for(let l=0;l<levels;l++){
      const t=palm?.93:pine?.27+l*.073:.43+l*.095;
      const branches=palm?8+variant%3:pine?5+Math.floor(rng()*3):4+Math.floor(rng()*3);
      for(let j=0;j<branches;j++){
        const angle=(j/branches*TAU+l*2.399)+rng()*.38;
        const base=trunk(t),radius=(palm?.33:pine?.31*(1-t)*1.43:.21+.05*Math.sin(l))* (.76+rng()*.48);
        const end=[base[0]+Math.cos(angle)*radius,base[1]+(palm?.10:pine?-.045:.16),base[2]+Math.sin(angle)*radius];
        wood.tube(base,end,(pine?.009:.014)*(1-t*.3),.0025,6,bark,rng);lowWood.tube(base,end,(pine?.009:.014)*(1-t*.3),.0025,4,bark,lowRng);
        if(j%2===0)coarseWood.tube(base,end,(pine?.009:.014)*(1-t*.3),.0025,3,bark,lowRng);
        if(palm){for(let n=0;n<6;n++){const f=n/6,stem=base.map((value,i)=>value+(end[i]-value)*f);leaf(coarseGreen,stem,angle+(n%2?1:-1)*1.1,.14,.033,[.25,.47,.14]);}}
        else{const tip=[end[0]+Math.cos(angle)*.065,end[1]+.04,end[2]+Math.sin(angle)*.065],shade=[.82,.82,.82];leafCard(coarseGreen,base,tip,pine?.21:.29,.18,shade);leafCard(coarseGreen,base,tip,pine?.19:.26,1.28,shade);}
        for(let k=1;k<=5;k++){
          const f=k/5,stem=base.map((n,i)=>n+(end[i]-n)*f);
          for(const side of [-1,1]){
            const a=angle+side*(pine?1.0:palm?1.1:1.4)+(rng()-.5)*.45;
            const length=(pine?.10:palm?.14:.10)*(.8+rng()*.65)*(1-f*.46),branchTip=[stem[0]+Math.cos(a)*length,stem[1]+(pine?-.014:.035),stem[2]+Math.sin(a)*length];
            if(!palm)wood.tube(stem,branchTip,.0025,.0008,4,bark,rng);
            if(palm){for(let n=0;n<8;n++){const q=n/8,leafBase=stem.map((value,i)=>value+(branchTip[i]-value)*q),shade=[.18+rng()*.13,.38+rng()*.13,.09+rng()*.13],length=.085+rng()*.025;leaf(green,leafBase,a+(n%2?1:-1)*1.1,length,.015,shade);if(n%4<2&&k%2===1)leaf(lowGreen,leafBase,a+(n%2?1:-1)*1.1,length*1.1,.024,shade);}}
            else{const d=point(...branchTip).sub(point(...stem)).normalize(),tip=point(...branchTip).addScaledVector(d,pine?.045:.072).toArray(),shade=.76+rng()*.24,roll=.15+rng()*.36,roll2=1.1+rng()*.6;leafCard(green,stem,tip,pine?.105:.15,roll,[shade,shade,shade]);leafCard(green,stem,tip,pine?.100:.14,roll2,[shade*.94,shade*.94,shade*.94]);if(k%2===1)leafCard(lowGreen,stem,tip,pine?.155:.21,roll2,[shade,shade,shade]);}
          }
        }
      }
    }
    const model={wood:wood.geometry(),green:green.geometry(),lowWood:lowWood.geometry(),lowGreen:lowGreen.geometry(),coarseWood:coarseWood.geometry(),coarseGreen:coarseGreen.geometry()};treeModels.set(key,model);return model;
  }
  // 使用高清树干的真实网格投影斧痕，适配树干弯曲、倾斜、粗细及种子变体。
  const scarProbe=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({side:T.DoubleSide})),scarRay=new T.Raycaster();let scarTree=null;
  function treeScarPoint(tree,angle,y){if(scarTree!==tree){scarTree=tree;const seed=(Math.imul(Math.floor(tree.x*100),73856093)^Math.imul(Math.floor(tree.z*100),19349663))>>>0,rng=random(seed);scarProbe.geometry=treeModel(V.biomeAt(tree.x,tree.z),seed%12).wood;scarProbe.rotation.set((rng()-.5)*.095,tree.angle,(rng()-.5)*.095);scarProbe.scale.set(tree.h*(.82+rng()*.33),tree.h,tree.h*(.82+rng()*.33));scarProbe.updateMatrixWorld(true);}
    const direction=point(Math.sin(angle),0,Math.cos(angle)),radius=tree.h*.095,origin=direction.clone().multiplyScalar(radius);origin.y=y;scarRay.set(origin,direction.clone().negate());scarRay.far=radius*2;const hit=scarRay.intersectObject(scarProbe,false).find(item=>item.point.dot(direction)>-.02&&Math.hypot(item.point.x,item.point.z)<tree.h*.075);return hit?hit.point.addScaledVector(direction,.006):null;
  }
  const barkMaterial=G.windMaterial(new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.92}),true),windDepths=new WeakMap();
  const leafMaterials=new Map(),leafTextures=new Map(),leafNormals=new Map(),billboardGeometries=new Map();let billboardMaterial=null,preloadJob=null,hunterReady=false,nextAssetRetry=0;
  const forestReady=()=>leafTextures.size===3&&Boolean(billboardMaterial||new URLSearchParams(location.search).has('forestAtlasReview'));
  function makeLeafNormal(texture){const canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(texture.image,0,0,256,256);const pixels=ctx.getImageData(0,0,256,256),out=ctx.createImageData(256,256),sample=(x,y)=>{const i=(Math.max(0,Math.min(255,y))*256+Math.max(0,Math.min(255,x)))*4;return (pixels.data[i]*.2+pixels.data[i+1]*.7+pixels.data[i+2]*.1)/255;};for(let y=0;y<256;y++)for(let x=0;x<256;x++){const dx=(sample(x+1,y)-sample(x-1,y))*2,dy=(sample(x,y+1)-sample(x,y-1))*2,length=Math.hypot(dx,dy,1),i=(y*256+x)*4;out.data.set([Math.round(128-127*dx/length),Math.round(128+127*dy/length),Math.round(128+127/length),255],i);}ctx.putImageData(out,0,0);return new T.CanvasTexture(canvas);}
  async function loadTexture(file){const loader=new T.TextureLoader();if(location.protocol==='file:'){const texture=await loader.loadAsync(file+version);WildvaleDownloads.complete(file);return texture;}const blob=await WildvaleDownloads.download(file),url=URL.createObjectURL(blob);try{return await loader.loadAsync(url);}finally{URL.revokeObjectURL(url);}}
  async function loadBillboards(){if(billboardMaterial||new URLSearchParams(location.search).has('forestAtlasReview'))return;const [color,normal]=await Promise.all(['color','normal'].map(kind=>loadTexture('hd-textures/forest-billboard_'+kind+'.png')));color.colorSpace=T.SRGBColorSpace;color.anisotropy=4;normal.anisotropy=4;billboardMaterial=G.windMaterial(new T.MeshStandardMaterial({map:color,normalMap:normal,normalScale:new T.Vector2(.65,.65),alphaTest:.43,roughness:.93,side:T.FrontSide}),true);}
  function preload(){if(preloadJob)return preloadJob;
    const loadLibrary=async()=>{await WildvaleDownloads.loadScript('hd-models.js',()=>!!window.WildvaleLibrary);await window.WildvaleLibrary.preload();hunterReady=true;};
    preloadJob=Promise.allSettled([loadLibrary(),loadBillboards(),...['pine','oak','aspen'].map(async type=>{if(leafTextures.has(type))return;const texture=await loadTexture('hd-textures/'+type+'_color.png');texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;leafTextures.set(type,texture);leafNormals.set(type,makeLeafNormal(texture));})]).then(results=>{const failed=results.filter(result=>result.status==='rejected');for(const result of failed)console.warn('高清素材稍后重试：',result.reason);return {complete:failed.length===0};}).finally(()=>{preloadJob=null;nextAssetRetry=performance.now()+12000;});return preloadJob;
  }
  // 单份素材连接失败时仍允许进入高清光影，森林与角色在素材到达后自动使用原有高精度资源。
  function retryMissingAssets(){if(!preloadJob&&performance.now()>=nextAssetRetry&&(!forestReady()||!hunterReady))preload();}
  function leafMaterial(kind){
    const type=kind==='forest'?'pine':kind==='island'?'palm':kind==='riparian'?'aspen':'oak';if(leafMaterials.has(type))return leafMaterials.get(type);
    const options={color:0xffffff,vertexColors:true,roughness:.86,side:T.DoubleSide};
    if(type!=='palm'){options.map=leafTextures.get(type);options.normalMap=leafNormals.get(type);options.normalScale=new T.Vector2(.60,.60);options.alphaTest=.42;}
    const material=G.windMaterial(new T.MeshStandardMaterial(options),true);leafMaterials.set(type,material);return material;
  }
  // 使用同一批程序树网格和真实叶片图，在隔离的检查入口烘焙远景树色彩及视空间法线图。
  function bakeForestAtlas(){
    if(!new URLSearchParams(location.search).has('forestAtlasReview'))throw new Error('森林图集检查入口无效');
    const size=192,kinds=['forest','grass','riparian','island'],color=document.createElement('canvas'),normal=document.createElement('canvas');
    for(const canvas of [color,normal]){canvas.width=size*3;canvas.height=size*kinds.length;}
    const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});renderer.setSize(size,size,false);renderer.setClearColor(0x000000,0);renderer.toneMapping=T.NoToneMapping;
    const stage=new T.Scene(),camera=new T.OrthographicCamera(-.675,.675,1.225,-.075,.1,5);camera.position.set(0,0,3);camera.lookAt(0,0,0);
    function normalMaterial(map,side){return new T.ShaderMaterial({side,uniforms:{leaf:{value:map||null},cutout:{value:map?1:0}},vertexShader:'varying vec3 n;varying vec2 uv0;void main(){n=normalize(normalMatrix*normal);uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'varying vec3 n;varying vec2 uv0;uniform sampler2D leaf;uniform float cutout;void main(){if(cutout>.5&&texture2D(leaf,uv0).a<.42)discard;vec3 v=normalize(n)*(gl_FrontFacing?1.:-1.);gl_FragColor=vec4(v*.5+.5,1.);}',toneMapped:false});}
    for(let row=0;row<kinds.length;row++)for(let col=0;col<3;col++){
      const kind=kinds[row],model=treeModel(kind,col*4),leaf=leafMaterial(kind),wood=new T.Mesh(model.wood,new T.MeshBasicMaterial({map:V.p.bark.map,vertexColors:true})),foliage=new T.Mesh(model.green,new T.MeshBasicMaterial({map:leaf.map,vertexColors:true,side:T.DoubleSide,alphaTest:leaf.alphaTest}));stage.add(wood,foliage);
      renderer.render(stage,camera);color.getContext('2d').drawImage(renderer.domElement,col*size,row*size);
      wood.material.dispose();foliage.material.dispose();wood.material=normalMaterial(null,T.FrontSide);foliage.material=normalMaterial(leaf.map,T.DoubleSide);renderer.render(stage,camera);normal.getContext('2d').drawImage(renderer.domElement,col*size,row*size);
      wood.material.dispose();foliage.material.dispose();stage.remove(wood,foliage);
    }
    renderer.dispose();return {color:color.toDataURL('image/png'),normal:normal.toDataURL('image/png')};
  }
  function billboardGeometry(kind,variant){const row=kind==='forest'?0:kind==='riparian'?2:kind==='island'?3:1,col=Math.floor(variant/4),key=row+'|'+col;if(billboardGeometries.has(key))return billboardGeometries.get(key);const geometry=new T.PlaneGeometry(1.35,1.30).translate(0,.575,0),uv=geometry.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,(col+uv.getX(i))/3,1-(row+1-uv.getY(i))/4);billboardGeometries.set(key,geometry);return geometry;}
  function treeMesh(chunk,geometry,material,count,shadow=false){const mesh=new T.InstancedMesh(geometry,material,count);mesh.name=shadow?'树木阴影代理':'森林细节层级';mesh.count=0;mesh.castShadow=shadow;mesh.receiveShadow=!shadow;mesh.frustumCulled=shadow;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);chunk.root.add(mesh);
    if(shadow){if(!windDepths.has(material))windDepths.set(material,G.windMaterial(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:material.map,alphaTest:material.alphaTest,side:material.side}),true));mesh.customDepthMaterial=windDepths.get(material);let count=0;mesh.onBeforeRender=()=>{count=mesh.count;mesh.count=0;};mesh.onAfterRender=()=>{mesh.count=count;};}return mesh;}
  function prepareChunk(chunk){
    if(chunk.hd)return;
    const trunks=chunk.instances.filter(b=>b.mesh.material===V.p.bark),old=[];
    for(const b of chunk.instances){if(b.mesh.material===V.p.bark||[V.p.pine,V.p.pineLight].includes(b.mesh.material)||b.mesh.material===V.p.grass&&b.mesh.geometry===V.geo.body)old.push(b.mesh);}
    const groups=new Map();for(const bucket of trunks)for(const record of bucket.records){
      const [x,y,z]=record.pos,kind=V.biomeAt(x,z),seed=(Math.imul(Math.floor(x*100),73856093)^Math.imul(Math.floor(z*100),19349663))>>>0,variant=seed%12,key=kind+'|'+variant;
      if(!groups.has(key))groups.set(key,{kind,variant,records:[]});groups.get(key).records.push(record);
    }
    for(const group of groups.values()){
      const model=treeModel(group.kind,group.variant),leaf=leafMaterial(group.kind),n=group.records.length;
      group.levels=[[model.wood,model.green],[model.lowWood,model.lowGreen],[model.coarseWood,model.coarseGreen]].map(([wood,green])=>[treeMesh(chunk,wood,barkMaterial,n),treeMesh(chunk,green,leaf,n)]);
      group.levels.push(billboardMaterial?[treeMesh(chunk,billboardGeometry(group.kind,group.variant),billboardMaterial,n)]:[]);
      group.shadows=[treeMesh(chunk,model.lowWood,barkMaterial,n,true),treeMesh(chunk,model.lowGreen,leaf,n,true)];group.transforms=group.records.map(()=>({matrix:new T.Matrix4(),sphere:new T.Sphere(),level:0,alive:true}));
    }
    chunk.hd={old,groups:[...groups.values()],treeCount:[...groups.values()].reduce((n,g)=>n+g.records.length,0)};updateChunk(chunk);
  }
  function updateChunk(chunk){if(!chunk.hd)return;const dummy=new T.Object3D();for(const group of chunk.hd.groups){let count=0;for(let i=0;i<group.records.length;i++){
      const records=group.records;
      const {pos,scale,rot,tree}=records[i],h=scale[1]/.7,seed=(Math.imul(Math.floor(pos[0]*100),73856093)^Math.imul(Math.floor(pos[2]*100),19349663))>>>0,rng=random(seed);dummy.position.set(pos[0],pos[1]-h*.30,pos[2]);dummy.rotation.set((rng()-.5)*.095,rot[1],(rng()-.5)*.095);dummy.scale.set(h*(.82+rng()*.33),h,h*(.82+rng()*.33));V.treePose(tree,dummy);dummy.updateMatrix();
      const transform=group.transforms[i];transform.matrix.copy(dummy.matrix);transform.alive=dummy.scale.lengthSq()>.001;transform.sphere.center.set(0,.55,0).applyMatrix4(dummy.matrix);transform.sphere.radius=.91*dummy.matrix.getMaxScaleOnAxis();if(!transform.alive)continue;for(const mesh of group.shadows)mesh.setMatrixAt(count,dummy.matrix);count++;
    }for(const mesh of group.shadows){mesh.count=count;mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();}}}
  function setChunk(chunk,active){if(active)prepareChunk(chunk);if(!chunk.hd||chunk.hd.active===active)return;chunk.hd.active=active;for(const mesh of chunk.hd.old)mesh.visible=!active;for(const group of chunk.hd.groups)for(const mesh of [...group.levels.flat(),...group.shadows])mesh.visible=active&&mesh.count>0;V.refreshForestMarks(chunk,active);}
  function treeLod(chunk,camera,visibility,shadows,reflection=false){const distances=treeDistances[performanceTier],dummy=new T.Object3D();for(const group of chunk.hd.groups){const counts=[0,0,0,0];
      for(let i=0;i<group.transforms.length;i++){const transform=group.transforms[i];if(!transform.alive||!visibility.test(transform.sphere))continue;const distance=transform.sphere.center.distanceTo(camera.position);let level=transform.level;
        // 距离迟滞避免在层级边缘抖动；倒伏的树继续使用真正的三维网格。
        while(level<3&&distance>distances[level]+1.5)level++;while(level>0&&distance<distances[level-1]-1.5)level--;if(reflection)level=Math.max(2,level);if(group.records[i].tree?.fall||!billboardMaterial)level=Math.min(level,2);if(!reflection)transform.level=level;
        let matrix=transform.matrix;if(level===3){dummy.position.setFromMatrixPosition(matrix);dummy.scale.setFromMatrixScale(matrix);dummy.rotation.set(0,Math.atan2(camera.position.x-dummy.position.x,camera.position.z-dummy.position.z),0);dummy.updateMatrix();matrix=dummy.matrix;}
        for(const mesh of group.levels[level])mesh.setMatrixAt(counts[level],matrix);counts[level]++;
      }
      for(let level=0;level<4;level++)for(const mesh of group.levels[level]){mesh.count=counts[level];mesh.visible=mesh.count>0;if(mesh.count)mesh.instanceMatrix.needsUpdate=true;if(!reflection)treeTriangles+=mesh.count*(mesh.geometry.index?.count||mesh.geometry.attributes.position.count)/3;}
      for(const mesh of group.shadows)mesh.visible=shadows&&mesh.count>0;if(!reflection){for(let level=0;level<4;level++)treeLodCounts[level]+=counts[level];treeFullTriangles+=group.transforms.filter(t=>t.alive).length*group.levels[0].reduce((n,mesh)=>n+(mesh.geometry.index?.count||mesh.geometry.attributes.position.count)/3,0);}
    }}
  function releaseChunk(chunk){if(chunk.hd)for(const group of chunk.hd.groups)for(const mesh of [...group.levels.flat(),...group.shadows])mesh.dispose();}
  const fracturedRocks=new Map();
  function rockyGeometry(detail=4){if(fracturedRocks.has(detail))return fracturedRocks.get(detail);const g=new T.IcosahedronGeometry(.55,detail),position=g.attributes.position,n=point(),colors=[];for(let i=0;i<position.count;i++){
    n.fromBufferAttribute(position,i);const ax=Math.atan2(n.z,n.x),h=n.y,breaks=.82+.11*Math.sin(ax*3+h*9)+.065*Math.cos(ax*7-h*14),chips=.018*Math.sin(n.x*118+n.y*81+n.z*113)+.012*Math.cos(n.z*157-n.x*94);n.multiplyScalar(breaks+chips);n.y=Math.max(-.43,n.y);position.setXYZ(i,n.x,n.y,n.z);const shade=.83+.12*Math.sin(ax*8+h*13)**2+.05*Math.cos(ax*21+h*47);colors.push(shade,shade,shade);}
    g.computeVertexNormals();G.softenNormals(g,.38);g.computeBoundingSphere();fracturedRocks.set(detail,g);return g;
  }
  const stoneMaterials=[V.p.rock,V.p.lightRock,V.p.basalt,V.p.ice];
  function stoneChunk(chunk,active,camera=null){const b=V.chunkArea(chunk.id),distance=camera?Math.hypot(b.x+b.w*.5-camera.position.x,b.z+b.h*.5-camera.position.z):0,detail=distance<26?4:distance<46?2:1;for(const bucket of chunk.instances){const mesh=bucket.mesh;if(!stoneMaterials.includes(mesh.material))continue;if(!bucket.normalGeometry){if(mesh.geometry!==G.rockGeometry()&&mesh.geometry!==V.geo.rock)continue;bucket.normalGeometry=mesh.geometry;bucket.normalShadow=mesh.castShadow;bucket.hdStoneShadow=bucket.normalShadow||bucket.records.some(r=>r.pos[1]>.18&&Math.max(...r.scale)>.7);}mesh.geometry=active?rockyGeometry(detail):bucket.normalGeometry;mesh.castShadow=active?bucket.hdStoneShadow:bucket.normalShadow;}}

  // 眼睛由贴近眼眶的杏仁形三角片组成，虹膜和竖瞳是眼面网格的一部分。
  function eyeGeometry(side){
    const p=[],c=[],triangles=24,iris=[.48,.24,.071],dark=[.035,.025,.018],gold=[.75,.47,.14];
    const ring=(a,r,depth)=>[side*depth,Math.sin(a)*.35*r*(.72+.28*Math.abs(Math.sin(a))),Math.cos(a)*.48*r];
    const triangle=(a,b,d,ca,cb,cd)=>{p.push(...a,...b,...d);c.push(...ca,...cb,...cd);};
    for(let i=0;i<triangles;i++){const a=i/triangles*TAU,b=(i+1)/triangles*TAU,pa=ring(a,1,.025),pb=ring(b,1,.025),qa=ring(a,.67,.14),qb=ring(b,.67,.14),ra=ring(a,.30,.20),rb=ring(b,.30,.20),s=gold.map(v=>v*(.8+.2*Math.sin(a*7)**2));
      triangle(pa,pb,qa,dark,dark,s);triangle(pb,qb,qa,dark,gold,s);triangle(qa,qb,ra,s,gold,iris);triangle(qb,rb,ra,gold,iris,iris);
      const pupilA=[side*.22,ra[1]*1.4,ra[2]*.37],pupilB=[side*.22,rb[1]*1.4,rb[2]*.37];triangle(ra,rb,pupilA,iris,iris,dark);triangle(rb,pupilB,pupilA,iris,dark,dark);triangle(pupilA,pupilB,[side*.225,0,0],dark,dark,dark);
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  const eyes=[eyeGeometry(-1),eyeGeometry(1)],eyeMaterial=new T.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:.31,side:T.DoubleSide});
  const crystalGeometry=(()=>{const b=new MeshBuilder(),rings=[[],[],[],[]],levels=[[-.50,.38],[-.28,.49],[.16,.47],[.28,.38]];for(const [level,[y,radius]] of levels.entries())for(let i=0;i<6;i++){const a=i*TAU/6;const fracture=1+.055*Math.cos(i*2.4+level*.8);rings[level].push([Math.cos(a)*radius*fracture,y+.025*Math.sin(i*2.3+level),Math.sin(a)*radius*fracture]);}for(let i=0;i<6;i++){const j=(i+1)%6,c=[.72+i%2*.21,.82+i%2*.14,.92];for(let l=0;l<3;l++){const lo=rings[l],hi=rings[l+1],a=[i/6,l/4],d=[j/6,(l+1)/4];b.triangle(lo[i],hi[i],lo[j],c,c,c,a,[i/6,(l+1)/4],[j/6,l/4]);b.triangle(lo[j],hi[i],hi[j],c,c,c,[j/6,l/4],[i/6,(l+1)/4],d);}b.triangle(rings[3][i],[.045,.53,.025],rings[3][j],c,[1,1,1],c);b.triangle(rings[0][i],rings[0][j],[0,-.5,0],c);}return b.geometry();})();
  const oreGeometry=new WeakMap(),oreMaterials=new WeakMap();
  function setOre(ore,active){ore.visual.traverse(mesh=>{if(!mesh.isMesh||!mesh.userData.hdCrystal)return;if(active){if(!oreGeometry.has(mesh)){oreGeometry.set(mesh,mesh.geometry);const original=mesh.material;const material=original.clone();material.vertexColors=true;material.bumpScale=.095;material.roughness=.30;oreMaterials.set(mesh,{original,material});}mesh.geometry=crystalGeometry;mesh.material=oreMaterials.get(mesh).material;}else if(oreGeometry.has(mesh)){mesh.geometry=oreGeometry.get(mesh);mesh.material=oreMaterials.get(mesh).original;}});}
  const depositSources=new Map(),depositTasks=new Map(),depositRetry=new Map(),depositInstances=new Map();
  const mineralSources={copper:'ore-rock-scan',iron:'ore-rock-scan',silver:'ore-rock-scan',sulfur:'ore-rock-scan',coal:'ore-volcanic',obsidian:'ore-rock-scan',crystal:'ore-quartz',amethyst:'ore-geode',starCrystal:'ore-quartz',aquamarine:'ore-quartz',firestone:'ore-quartz'};
  const mineralVeins={copper:[0xbe774a,.82,.37],iron:[0x85888c,.78,.47],silver:[0xd6dce4,.94,.23],sulfur:[0xe3c940,.025,.66]};
  const crystalTints={crystal:0x9ad7e6,amethyst:0xa986df,starCrystal:0xd4c7ff,aquamarine:0x7bdbd6,firestone:0xff9b48,coal:0x494743,obsidian:0x55465d};
  // 真实扫描网格已经离线降面，保持轮廓和贴图，在靠近矿石时按需读取。
  function loadDepositSource(id){
    if(depositSources.has(id))return Promise.resolve(depositSources.get(id));
    if(location.protocol==='file:'||!window.WildvaleLibrary||(depositRetry.get(id)||0)>performance.now())return Promise.resolve(null);
    if(!depositTasks.has(id)){
      const task=window.WildvaleLibrary.loadStaticModel(id).then(source=>{
        const geometry=source.geometry,box=geometry.boundingBox,size=box.getSize(point()),center=box.getCenter(point()),scale=1.44/Math.max(size.x,size.z);
        geometry.translate(-center.x,-box.min.y,-center.z);geometry.scale(scale,scale,scale);geometry.computeBoundingBox();geometry.computeBoundingSphere();
        if(id==='ore-quartz'){
          // 晶簇原标本的圆形底座由真实母岩替代，只保留上面的自然晶体和交界碎晶。
          source.crystalCut=geometry.boundingBox.max.y*.36;const position=geometry.attributes.position,index=geometry.index.array,keep=[];
          for(let i=0;i<index.length;i+=3)if(Math.max(position.getY(index[i]),position.getY(index[i+1]),position.getY(index[i+2]))>source.crystalCut)keep.push(index[i],index[i+1],index[i+2]);
          geometry.setIndex(keep);
        }
        source.materials=new Map();depositSources.set(id,source);depositRetry.delete(id);return source;
      }).catch(error=>{console.warn('矿石高清模型 '+id+' '+error.message);depositRetry.set(id,performance.now()+20000);return null;}).finally(()=>depositTasks.delete(id));depositTasks.set(id,task);
    }
    return depositTasks.get(id);
  }
  function veinMaterial(source,type){
    const material=source.material.clone(),[color,metal,rough]=mineralVeins[type],uniforms={oreTint:{value:new T.Color(color)},oreMetal:{value:metal},oreRoughness:{value:rough}};
    // 在同一块原岩表面形成交错矿脉、晶粒和亮斑，并分别处理金属度及粗糙度。
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms);
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOrePosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nvOrePosition=position;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vOrePosition;
uniform vec3 oreTint;
uniform float oreMetal,oreRoughness;
float mineralGrain(vec3 p){return .5+.5*sin(p.x*79.+cos(p.z*54.+p.y*68.)*1.4)*sin(p.y*91.+p.z*66.);}
float mineralSeam(vec3 p){
  float branch=sin(dot(p,vec3(7.8,12.4,5.6))+sin(p.z*19.+p.x*8.)*.8+cos(p.y*18.)*.45);
  float vein=1.-abs(sin(dot(p,vec3(6.7,3.2,-8.4))+branch*1.12));
  float patches=.5+.5*sin(p.x*22.+p.y*17.)*sin(p.z*21.-p.y*9.);
  float grit=mineralGrain(p*.9);
  return clamp(smoothstep(.76,.98,vein+(grit-.5)*.23)*(.38+.62*patches)+smoothstep(.86,.98,grit)*patches*.48,0.,1.);
}`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
float oreGrain=mineralGrain(vOrePosition);
float oreMask=mineralSeam(vOrePosition);
vec3 mineral=oreTint*(.53+.66*oreGrain)+vec3(.09)*smoothstep(.88,1.,oreGrain);
diffuseColor.rgb=mix(diffuseColor.rgb,mineral,oreMask*.94);`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,oreRoughness,oreMask);');
      shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,oreMetal,oreMask);');
    };
    material.customProgramCacheKey=()=> '荒脊天然金属矿脉';return material;
  }
  function depositMaterial(source,type){
    if(source.materials.has(type))return source.materials.get(type);
    let material;
    if(mineralVeins[type])material=veinMaterial(source,type);
    else{
      material=source.material.clone();
      if(type==='coal'){material.color.setHex(crystalTints[type]);material.roughness=.94;material.metalness=0;}
      else if(type==='obsidian'){material.color.setHex(crystalTints[type]);material.roughnessMap=null;material.roughness=.19;material.metalness=.08;material.normalScale.setScalar(.45);}
      else{
        // 仅晶体部分着色，保留真实母岩外壳与晶簇底座的灰褐岩石纹理。
        material.envMapIntensity=1.15;const uniforms={crystalTint:{value:new T.Color(crystalTints[type]||0xffffff)},crystalHeight:{value:source.geometry.boundingBox.max.y},crystalGeode:{value:type==='amethyst'?1:0},crystalGlow:{value:type==='firestone'?.075:type==='starCrystal'?.035:0}};
        material.onBeforeCompile=shader=>{
          Object.assign(shader.uniforms,uniforms);shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying float vCrystalElevation;').replace('#include <begin_vertex>','#include <begin_vertex>\nvCrystalElevation=position.y;');
          shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vCrystalElevation;\nuniform vec3 crystalTint;\nuniform float crystalHeight,crystalGeode,crystalGlow;');
          shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
float crystalLuma=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
float crystalSpread=max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b)-min(min(diffuseColor.r,diffuseColor.g),diffuseColor.b);
float crystalMask=mix(smoothstep(.18,.39,vCrystalElevation/max(crystalHeight,.001)),smoothstep(.09,.27,crystalLuma)*(1.-smoothstep(.12,.36,crystalSpread)),crystalGeode);
vec3 coloredCrystal=diffuseColor.rgb*mix(vec3(1.),crystalTint, .86)*1.17+crystalTint*.04;
vec3 motherRock=mix(diffuseColor.rgb,vec3(crystalLuma)*vec3(.85,.82,.76),.88*(1.-crystalGeode));
diffuseColor.rgb=mix(motherRock,coloredCrystal,crystalMask);`);
          shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.28+crystalLuma*.12,crystalMask);').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.045,crystalMask);').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=crystalTint*crystalGlow*crystalMask;');
        };material.customProgramCacheKey=()=> '荒脊晶体与母岩材质';
      }
    }
    source.materials.set(type,material);return material;
  }
  function showDeposit(visual,type,seed,surface){
    const id=mineralSources[type];if(!id)return null;
    const source=depositSources.get(id);if(!source){loadDepositSource(id);return null;}if(id==='ore-quartz'&&!depositSources.has('ore-rock-scan')){loadDepositSource('ore-rock-scan');return null;}
    let data=depositInstances.get(visual);
    if(!data){const originals=visual.children.slice(),mesh=new T.Mesh(source.geometry,depositMaterial(source,type)),rng=random(Math.imul(seed+1,7919));mesh.name='写实矿物 '+type;mesh.userData.mineAsset=id;mesh.position.y=surface?-.075:-.17;mesh.rotation.y=rng()*TAU;mesh.scale.setScalar((surface?.79:1)*(.90+rng()*.20));mesh.castShadow=true;mesh.receiveShadow=true;mesh.visible=false;visual.add(mesh);data={mesh,type,surface,originals,hidden:[],active:false,lastUsed:0};depositInstances.set(visual,data);}
    if(id==='ore-quartz'&&!data.matrix){const rock=depositSources.get('ore-rock-scan');if(rock){const matrix=new T.Mesh(rock.geometry,rock.material);matrix.name='晶簇母岩';matrix.position.set(0,-.025,0);matrix.scale.set(1.28,(source.crystalCut+.14)/rock.geometry.boundingBox.max.y,1.28);matrix.rotation.y=.6;matrix.castShadow=true;matrix.receiveShadow=true;data.mesh.add(matrix);data.matrix=matrix;}else loadDepositSource('ore-rock-scan');}
    if(!data.active){data.hidden=data.originals.filter(node=>node.visible);for(const node of data.hidden)node.visible=false;data.mesh.visible=true;data.active=true;}
    data.lastUsed=performance.now();return data;
  }
  function hideDeposit(data){if(!data.active)return;for(const node of data.hidden)node.visible=true;data.hidden=[];data.mesh.visible=false;data.active=false;}
  function clearDeposits(){for(const data of depositInstances.values()){hideDeposit(data);data.mesh.removeFromParent();}depositInstances.clear();}
  function updateDeposits(world,camera,amount){
    const range=G.touchDevice?15:25,rangeSq=range*range,targets=[],shown=new Set(),wetMaterials=new Set(),now=performance.now();
    for(const ore of world.mining.ores)if(ore.visual.visible){const distance=ore.visual.position.distanceToSquared(camera.position);if(distance<rangeSq)targets.push({visual:ore.visual,type:ore.type,id:ore.id,surface:false,distance,ore});}
    for(const vein of world.mining.veins)if(vein.marker.visible&&vein.ores.length){const distance=vein.marker.position.distanceToSquared(camera.position);if(distance<rangeSq)targets.push({visual:vein.marker,type:vein.ores[0].type,id:vein.id,surface:true,distance});}
    targets.sort((a,b)=>a.distance-b.distance);
    for(const target of targets.slice(0,G.touchDevice?14:32)){
      const data=showDeposit(target.visual,target.type,target.id,target.surface);
      if(data){shown.add(target.visual);wetMaterials.add(data.mesh.material);if(data.matrix)wetMaterials.add(data.matrix.material);}
      else if(target.ore){setOre(target.ore,true);target.visual.traverse(mesh=>{if(mesh.isMesh)wetMaterials.add(mesh.material);});}
    }
    for(const [visual,data] of depositInstances)if(!shown.has(visual)){hideDeposit(data);if(now-data.lastUsed>15000){data.mesh.removeFromParent();depositInstances.delete(visual);}}
    for(const material of wetMaterials)wetMaterial(material,amount*.75);
  }
  let cliffMaps=null,cliffTask=null,cliffRetry=0;
  const mineSurfaceBindings=new Map();
  function loadCliffMaps(){
    if(cliffMaps)return Promise.resolve(cliffMaps);if(cliffTask)return cliffTask;if(performance.now()<cliffRetry)return Promise.resolve(null);
    cliffTask=Promise.all(['color','normal','rough'].map(async(kind,index)=>{const texture=await loadTexture('hd-textures/mine_cliff_'+kind+'.jpg');texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;if(!index)texture.colorSpace=T.SRGBColorSpace;return G.fitMobileTexture(texture,index===0);})).then(([color,normal,rough])=>{cliffMaps={color,normal,rough};return cliffMaps;}).catch(error=>{console.warn('岩面材质 '+error.message);cliffRetry=performance.now()+20000;return null;}).finally(()=>{cliffTask=null;});return cliffTask;
  }
  // 地表陡坡与洞穴按世界坐标三向投影摄影材质，避免百米井壁把原来的平面纹理拉成长条。
  function installMineSurface(material,cave){
    if(!cliffMaps||mineSurfaceBindings.has(material))return;
    if(!cave&&material.userData.setRockLayerMaps){material.userData.setRockLayerMaps(cliffMaps);mineSurfaceBindings.set(material,{terrainStrata:true});return;}
    const previous=material.onBeforeCompile,cacheKey=material.customProgramCacheKey;
    mineSurfaceBindings.set(material,{previous,cacheKey});
    material.onBeforeCompile=shader=>{
      previous.call(material,shader);
      Object.assign(shader.uniforms,{mineCliffColor:{value:cliffMaps.color},mineCliffNormal:{value:cliffMaps.normal},mineCliffRough:{value:cliffMaps.rough},mineCaveSurface:{value:cave?1:0}});
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vMinePosition,vMineNormal;').replace('#include <project_vertex>','#include <project_vertex>\nvMinePosition=(modelMatrix*vec4(transformed,1.)).xyz;vMineNormal=normalize(mat3(modelMatrix)*normal);');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vMinePosition,vMineNormal;
uniform sampler2D mineCliffColor,mineCliffNormal,mineCliffRough;
uniform float mineCaveSurface;
vec3 mineWeights(vec3 n){
  vec3 w=pow(abs(n),vec3(5.));
  ${G.touchDevice?'if(w.x>=w.y&&w.x>=w.z)return vec3(1.,0.,0.);if(w.y>=w.z)return vec3(0.,1.,0.);return vec3(0.,0.,1.);':'return w/max(w.x+w.y+w.z,.0001);'}
}
vec3 mineTriSample(sampler2D tex,vec3 p,vec3 w){
  vec3 value=vec3(0.);if(w.x>.005)value+=texture2D(tex,p.zy).rgb*w.x;if(w.y>.005)value+=texture2D(tex,p.xz).rgb*w.y;if(w.z>.005)value+=texture2D(tex,p.xy).rgb*w.z;return value;
}`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec3 mineBaseNormal=normalize(vMineNormal);
vec3 mineProjection=mineWeights(mineBaseNormal),minePosition=vMinePosition*.55;
float mineRockBlend=max(mineCaveSurface,1.-smoothstep(.26,.79,abs(mineBaseNormal.y)));
if(mineRockBlend>.005)diffuseColor.rgb=mix(diffuseColor.rgb,mineTriSample(mineCliffColor,minePosition,mineProjection)*1.18,mineRockBlend);`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
if(mineRockBlend>.005)roughnessFactor=mix(roughnessFactor,clamp(mineTriSample(mineCliffRough,minePosition,mineProjection).r*roughnessFactor+.065,.16,1.),mineRockBlend);`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
if(mineRockBlend>.005){
  vec3 delta=vec3(0.);
  if(mineProjection.x>.005){vec3 n=texture2D(mineCliffNormal,minePosition.zy).xyz*2.-1.;delta+=vec3(0.,n.y,n.x)*mineProjection.x;}
  if(mineProjection.y>.005){vec3 n=texture2D(mineCliffNormal,minePosition.xz).xyz*2.-1.;delta+=vec3(n.x,0.,n.y)*mineProjection.y;}
  if(mineProjection.z>.005){vec3 n=texture2D(mineCliffNormal,minePosition.xy).xyz*2.-1.;delta+=vec3(n.x,n.y,0.)*mineProjection.z;}
  delta-=mineBaseNormal*dot(delta,mineBaseNormal);
  vec3 mineDetail=normalize(mat3(viewMatrix)*normalize(mineBaseNormal+delta*1.05));
  if(dot(normal,normalize(mat3(viewMatrix)*mineBaseNormal))<0.)mineDetail=-mineDetail;
  normal=normalize(mix(normal,mineDetail,mineRockBlend));
}`);
    };
    material.customProgramCacheKey=()=>`荒脊岩面投影-${cave?'洞内':'陡坡'}-${G.touchDevice?'移动端':'电脑'}`;material.needsUpdate=true;
  }
  function installMineSurfaces(world){if(!cliffMaps){loadCliffMaps();return;}installMineSurface(world.stream.terrainMaterial,false);installMineSurface(world.mining.caveMaterial,true);}
  function clearMineSurfaces(){for(const [material,state] of mineSurfaceBindings){if(state.terrainStrata){material.userData.setRockLayerMaps(null);continue;}material.onBeforeCompile=state.previous;material.customProgramCacheKey=state.cacheKey;material.needsUpdate=true;}mineSurfaceBindings.clear();}
  const sculpted=new Map();
  function detailedGeometry(original){
    if(sculpted.has(original))return sculpted.get(original);
    const g=new T.IcosahedronGeometry(.57,original===V.geo.rock?2:3),p=g.attributes.position,normal=new T.Vector3();
    for(let i=0;i<p.count;i++){normal.fromBufferAttribute(p,i);const a=Math.atan2(normal.z,normal.x),b=normal.y,relief=original===V.geo.rock?.88+.12*Math.sin(a*3+b*5)+.040*Math.cos(a*9-b*12):1+.018*Math.sin(a*17+b*32)+.009*Math.cos(a*41-b*18);normal.multiplyScalar(relief);p.setXYZ(i,normal.x,normal.y,normal.z);}
    g.computeVertexNormals();G.softenNormals(g,original===V.geo.rock?.38:.83);g.computeBoundingSphere();sculpted.set(original,g);return g;
  }
  const scuteGeometry=(()=>{const g=new T.IcosahedronGeometry(.57,1),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setXYZ(i,x*.47,y*(.88+.12*Math.cos(z*5)),z);}g.computeVertexNormals();g.computeBoundingSphere();return g;})();
  // 关节蒙皮由沿骨骼排列的截面组成，膝肘弯曲后重新计算相邻截面。
  function limbMesh(leg,form){
    const segments=8,sides=14,geometry=new T.BufferGeometry(),positions=new Float32Array((segments+1)*(sides+1)*3),uv=[],indices=[];
    for(let i=0;i<=segments;i++)for(let j=0;j<=sides;j++)uv.push(j/sides,i/segments);
    for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,a+1,b+1,b);}
    geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);
    const upper=leg.upper.children.find(o=>o.isMesh),lower=leg.lower.children.find(o=>o.isMesh),material=upper?.material||V.p.hide;
    const mesh=new T.Mesh(geometry,material);mesh.name='连续关节皮肤';mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.visible=false;leg.upper.add(mesh);
    const radius=Math.max(.16,(upper?.scale.x||.8)*.49),lowerRadius=Math.max(.10,(lower?.scale.x||.5)*.43);
    const cores=['croc','sail','drake','horn','boar','ibex','bear','ape'].includes(form)?[...leg.upper.children,...leg.lower.children].filter(m=>m.isMesh&&[V.geo.body,V.geo.rock].includes(m.geometry)):[];
    function update(){
      const a=point(),b=leg.lower.position.clone(),c=leg.foot.position.clone().applyQuaternion(leg.lower.quaternion).add(b),radii=[radius*.76,radius, radius*.89,lowerRadius*.90,lowerRadius,lowerRadius*.89,lowerRadius*.71,lowerRadius*.59,lowerRadius*.58];
      const tangent1=b.clone().normalize(),tangent2=c.clone().sub(b).normalize();
      for(let i=0;i<=segments;i++){const f=i/segments,center=f<.5?a.clone().lerp(b,f*2):b.clone().lerp(c,(f-.5)*2),axis=tangent1.clone().lerp(tangent2,T.MathUtils.smoothstep(f,.27,.73)).normalize(),u=point(1,0,0).cross(axis).normalize(),v=axis.clone().cross(u);
        for(let j=0;j<=sides;j++){const angle=j/sides*TAU,r=radii[i],vertex=center.clone().addScaledVector(u,Math.cos(angle)*r*.83).addScaledVector(v,Math.sin(angle)*r),offset=(i*(sides+1)+j)*3;positions.set(vertex.toArray(),offset);}
      }
      geometry.attributes.position.needsUpdate=true;geometry.computeVertexNormals();
    }
    return {mesh,update,cores};
  }
  function loft(rings){
    const p=[],uv=[],color=[],indices=[],sides=28;
    for(let i=0;i<rings.length;i++){
      const [z,y,rx,top,bottom]=rings[i];for(let j=0;j<=sides;j++){
        const a=TAU*j/sides,s=Math.sin(a),c=Math.cos(a),detail=1+.013*Math.sin(i*1.7+j*2.5)+.009*Math.cos(j*4.2+i*.72);
        p.push(c*rx*detail,y+s*(s>=0?top:bottom)*detail,z);uv.push(j/sides*2.2,(z-rings[0][0])*.38);
        const shade=.79+.21*Math.max(0,s)+.055*Math.sin(i*.7+j*1.9);color.push(shade,shade,shade*.98);
      }
    }
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<sides;j++){const a=i*(sides+1)+j,b=a+sides+1;indices.push(a,a+1,b,a+1,b+1,b);}
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  function expandProfile(points){const result=[];for(let i=0;i<points.length-1;i++)for(let step=0;step<3;step++){const f=step/3;result.push(points[i].map((v,j)=>T.MathUtils.lerp(v,points[i+1][j],f)));}return [...result,points.at(-1)];}
  function contour(meshes){
    const bounds=meshes.map(m=>({x:m.position.x,y:m.position.y,z:m.position.z,rx:m.scale.x*.55,ry:m.scale.y*.55,rz:m.scale.z*.55})),start=Math.min(...bounds.map(b=>b.z-b.rz)),end=Math.max(...bounds.map(b=>b.z+b.rz)),rings=[];
    for(let i=0;i<=22;i++){
      const z=T.MathUtils.lerp(start,end,i/22),slices=bounds.map(b=>({...b,f:Math.sqrt(Math.max(0,1-((z-b.z)/b.rz)**2))})).filter(b=>b.f>.001);
      if(!slices.length){const b=i===0?bounds.reduce((a,b)=>a.z-a.rz<b.z-b.rz?a:b):bounds.reduce((a,b)=>a.z+a.rz>b.z+b.rz?a:b);rings.push([z,b.y,.015,.015,.015]);continue;}
      const rx=Math.max(...slices.map(b=>b.rx*b.f+Math.abs(b.x))),hi=Math.max(...slices.map(b=>b.y+b.ry*b.f)),lo=Math.min(...slices.map(b=>b.y-b.ry*b.f)),y=(hi+lo)/2;rings.push([z,y,rx,Math.max(.018,hi-y),Math.max(.018,y-lo)]);
    }
    return rings;
  }
  const skinTextures=(()=>{let result;return()=>{
    if(result)return result;const size=256,rgba=new Uint8Array(size*size*4),height=new Uint8Array(size*size*4),rng=random(29517),cells=[];
    const columns=18,rows=18;for(let y=0;y<rows;y++)for(let x=0;x<columns;x++)cells.push({x:x+.2+rng()*.65,y:y+.2+rng()*.65,v:rng()});
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x/size*columns,v=y/size*rows,ix=Math.floor(u),iy=Math.floor(v);let nearest=99,next=99,variation=0;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const cx=ix+dx,cy=iy+dy,cell=cells[((cy%rows+rows)%rows)*columns+((cx%columns+columns)%columns)],a=cell.x-Math.floor(cell.x)+cx,b=cell.y-Math.floor(cell.y)+cy,d=(u-a)**2+(v-b)**2;if(d<nearest){next=nearest;nearest=d;variation=cell.v;}else if(d<next)next=d;}
      const edge=T.MathUtils.smoothstep(Math.sqrt(next)-Math.sqrt(nearest),.015,.16),grain=rng()*.10,shade=.43+.32*edge+variation*.12+grain,i=(y*size+x)*4,level=Math.round(clamp(shade,0,1)*255),bump=Math.round(clamp(.20+.53*edge+.14*(1-nearest)+grain,0,1)*255);
      rgba.set([level,level,level,255],i);height.set([bump,bump,bump,255],i);
    }
    const make=(pixels,srgb)=>{const t=new T.DataTexture(pixels,size,size);t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;};result={color:make(rgba,true),bump:make(height,false)};return result;
  };})();
  function shellFor(animal,node,kind){
    const cores=node.children.filter(m=>m.isMesh&&(kind==='torso'?m.geometry===V.geo.body:[V.geo.body,V.geo.rock].includes(m.geometry))&&Math.abs(m.position.x)<.12);
    if(cores.length===0)return null;
    // 鳄兽的颅骨、吻部和下颌使用独立的解剖截面，避免多个椭球拼成嘴部。
    const form=animal.species.model||animal.species.id;
    const crocodile={torso:[[-5.5,2.3,.2,.3,.3],[-4.6,2.55,1.45,.65,.69],[-2.8,2.7,2.5,1.15,1.21],[0,2.72,2.72,1.45,1.29],[2.8,2.95,2.62,1.32,1.37],[4.4,2.81,1.84,.98,.91],[5.3,2.73,.86,.72,.57],[5.65,2.7,.03,.03,.03]],head:[[-1.1,.29,.08,.05,.05],[-.75,.31,1.10,.85,.65],[.35,.37,1.65,.98,.79],[1.30,.20,1.65,.83,.69],[2.12,-.03,1.41,.57,.39],[3.20,-.15,1.13,.38,.33],[4.75,-.17,1.02,.33,.29],[5.6,-.17,.83,.32,.28],[6.05,-.18,.48,.26,.17],[6.15,-.18,.03,.02,.02]],jaw:[[-.6,-.04,.03,.02,.02],[0,-.06,1.26,.28,.37],[1.2,-.13,1.35,.27,.36],[2.6,-.16,1.10,.27,.30],[3.45,-.17,.72,.24,.21],[3.8,-.15,.02,.02,.02]],tail:[[-6.25,-.63,.025,.022,.025],[-5,-.63,.32,.35,.30],[-3.8,-.50,.61,.48,.42],[-2.4,-.35,.89,.63,.58],[-1.1,-.11,1.24,.78,.80],[0,0,1.54,.93,.81],[.55,.06,.86,.65,.56],[.9,.05,.02,.02,.02]]};
    const profile=form==='croc'?expandProfile(crocodile[kind]):contour(cores);
    const material=cores[0].material.clone();material.vertexColors=true;material.roughness=.82;
    if(!['horn','ape','boar','ibex','bear'].includes(form)){const pair=skinTextures();material.map=pair.color;material.normalMap=null;material.bumpMap=pair.bump;material.bumpScale=.062;}
    const mesh=new T.Mesh(loft(profile),material);mesh.name='连续'+kind+'解剖网格';mesh.castShadow=true;mesh.receiveShadow=true;mesh.visible=false;node.add(mesh);
    return {mesh,cores};
  }
  function prepareAnimal(animal){
    const model=animal.rig?.model||animal.root;
    if(originalModels.has(model))return originalModels.get(model);
    const replacements=[],form=animal.species?.model||animal.species?.id;model.traverse(node=>{
      if(!node.isMesh||Array.isArray(node.material))return;
      const eye=node.userData.hdEye||node.geometry===V.geo.ball&&(node.material===V.p.leather||node.material===V.p.gold)&&Math.abs(node.position.x)>.08;
      if(!eye&&node.geometry!==V.geo.body&&node.geometry!==V.geo.rock)return;
      const scute=['croc','sail','drake'].includes(form)&&node.parent===animal.torso&&node.geometry===V.geo.rock&&Math.abs(node.position.x)>1;
      const position=eye&&animal.species?node.position.clone():null,hdPosition=position?.clone();if(hdPosition)hdPosition.x+=Math.sign(position.x)*.125;
      replacements.push({node,geometry:node.geometry,material:node.material,position,hdPosition,hdGeometry:eye?eyes[node.position.x>0?1:0]:scute?scuteGeometry:detailedGeometry(node.geometry),hdMaterial:eye?eyeMaterial:node.material});
    });
    const joints=[],shells=[];
    if(animal.legs?.[0]?.lower)for(const leg of animal.legs)joints.push(limbMesh(leg,form));
    if(animal.species)for(const kind of ['torso','head','jaw','tail']){const shell=shellFor(animal,animal[kind],kind);if(shell)shells.push(shell);}
    if(animal.cape&&animal.model){
      const cloth=new MeshBuilder(),width=.37;for(let i=0;i<14;i++)for(let j=0;j<8;j++){
        const vertex=(x,y)=>{const u=x/14*2-1,t=y/8;return [u*width*(.67+t*.33),.52-t*1.12,-.07-.16*t*.5+.047*Math.cos(u*10+Math.sin(t*2)*.7)*t];};
        const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i,j+1),d=vertex(i+1,j+1),s=[.85,.85,.85];cloth.triangle(a,b,c,s,s,s,[i/14,j/8],[(i+1)/14,j/8],[i/14,(j+1)/8]);cloth.triangle(b,d,c,s,s,s,[(i+1)/14,j/8],[(i+1)/14,(j+1)/8],[i/14,(j+1)/8]);
      }
      const material=V.p.blue.clone();material.side=T.DoubleSide;material.vertexColors=true;const mesh=new T.Mesh(cloth.geometry(),material);mesh.name='猎人褶皱披风';mesh.position.copy(animal.cape.position);mesh.castShadow=true;mesh.receiveShadow=true;mesh.visible=false;animal.model.add(mesh);shells.push({mesh,cores:[animal.cape],follow:animal.cape});
    }
    const data={replacements,joints,shells,active:false};originalModels.set(model,data);return data;
  }
  function setAnimal(animal,active){if(window.WildvaleLibrary?.set(animal,active))return;const data=active?prepareAnimal(animal):originalModels.get(animal.rig?.model||animal.root);if(!data)return;if(data.active!==active){data.active=active;for(const item of data.replacements){item.node.geometry=active?item.hdGeometry:item.geometry;item.node.material=active?item.hdMaterial:item.material;if(item.position)item.node.position.copy(active?item.hdPosition:item.position);}for(const shell of data.shells){shell.mesh.visible=active;if(shell.follow)shell.mesh.rotation.copy(shell.follow.rotation);for(const core of shell.cores)core.visible=!active;}}for(const joint of data.joints){joint.mesh.visible=active;for(const core of joint.cores)core.visible=!active;if(active)joint.update();}}
  let displayedAnimals=[];
  function finishFrame(){for(const animal of displayedAnimals)setAnimal(animal,false);displayedAnimals=[];window.WildvaleLibrary?.prune();}

  function skyEnvironment(){
    if(environment)return environment;
    const w=128,h=64,pixels=new Uint8Array(w*h*4);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const t=y/(h-1),sky=1-Math.abs(t-.4),sun=Math.exp(-((x/w-.68)**2+(t-.31)**2)*430),i=(y*w+x)*4;
      pixels[i]=clamp(56+sky*109+sun*90,0,255);pixels[i+1]=clamp(66+sky*117+sun*65,0,255);pixels[i+2]=clamp(69+sky*139+sun*38,0,255);pixels[i+3]=255;}
    environment=new T.DataTexture(pixels,w,h,T.RGBAFormat);environment.mapping=T.EquirectangularReflectionMapping;environment.colorSpace=T.SRGBColorSpace;environment.needsUpdate=true;return environment;
  }
  function wetMaterial(material,amount){
    if(!material?.isMeshStandardMaterial||material.transparent||material===eyeMaterial)return;
    if(!originalMaterials.has(material))originalMaterials.set(material,{roughness:material.roughness,env:material.envMapIntensity,color:material.color.clone()});
    const base=originalMaterials.get(material);material.roughness=T.MathUtils.lerp(base.roughness,Math.min(base.roughness,.23),amount);material.envMapIntensity=base.env+amount*.95;material.color.copy(base.color).multiplyScalar(1-amount*.22);
  }
  function restoreMaterials(){for(const [material,base] of originalMaterials){material.roughness=base.roughness;material.envMapIntensity=base.env;material.color.copy(base.color);}originalMaterials.clear();}
  function reflection(renderer,scene,camera,world,sky){
    const water=world.stream.water.material,uniforms=water.userData.reflection,meshes=[...world.stream.active.values()].map(c=>c.water).filter(Boolean);waterCount=meshes.length;
    camera.updateMatrixWorld(true);waterFrustum.setFromProjectionMatrix(waterViewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    if(!uniforms||!meshes.length||camera.position.y<.28||!meshes.some(mesh=>{mesh.updateWorldMatrix(true,false);return waterFrustum.intersectsObject(mesh);})){if(uniforms)uniforms.amount.value=0;reflectionVisible=false;return;}
    const size=reflectionSizes[performanceTier];if(!reflectionTarget){reflectionTarget=new T.WebGLRenderTarget(size,size,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});mirror=new T.PerspectiveCamera();}else if(reflectionTarget.width!==size){reflectionTarget.setSize(size,size);lastReflectionAt=-Infinity;}
    uniforms.amount.value=.68;uniforms.map.value=reflectionTarget.texture;
    const now=performance.now(),interval=[65,100,170,260,400][performanceTier];if(reflectionVisible&&now-lastReflectionAt<interval&&lastReflectionPosition.distanceToSquared(camera.position)<16)return;reflectionVisible=true;lastReflectionAt=now;lastReflectionPosition.copy(camera.position);reflectionFrame++;
    mirror.copy(camera,false);mirror.position.copy(camera.position);mirror.position.y=.36-camera.position.y;const direction=camera.getWorldDirection(point());direction.y*=-1;mirror.up.set(0,-1,0);mirror.lookAt(mirror.position.clone().add(direction));mirror.updateMatrixWorld(true);mirror.updateProjectionMatrix();
    const bias=new T.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);uniforms.matrix.value.copy(bias).multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    const target=renderer.getRenderTarget(),oldPlanes=renderer.clippingPlanes,oldShadow=renderer.shadowMap.autoUpdate,oldShadowPending=renderer.shadowMap.needsUpdate,oldSky=sky.position.clone();
    const held=camera.children.find(n=>n.userData.firstPerson),heldVisible=held?.visible;if(held)held.visible=false;
    for(const m of meshes)m.visible=false;if(beam)beam.visible=false;if(dust)dust.visible=false;sky.position.copy(mirror.position);renderer.clippingPlanes=[new T.Plane(point(0,1,0),-.18)];renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=false;
    const visibility=G.createVisibility(mirror,world,false);for(const chunk of world.stream.active.values())if(chunk.hd?.active)treeLod(chunk,mirror,visibility,false,true);const restore=G.cullChunkInstances(world,visibility);
    try{renderer.setRenderTarget(reflectionTarget);renderer.clear();renderer.render(scene,mirror);}finally{if(held)held.visible=heldVisible;restore();renderer.setRenderTarget(target);renderer.clippingPlanes=oldPlanes;renderer.shadowMap.autoUpdate=oldShadow;renderer.shadowMap.needsUpdate=oldShadowPending;sky.position.copy(oldSky);for(const m of meshes)m.visible=true;}
  }
  function caveLight(scene,camera,active,time,raymarch=false){
    if(!active){if(beam)beam.visible=false;if(dust)dust.visible=false;if(spotlight)spotlight.visible=false;return;}
    if(!beam){
      const geometry=new T.ConeGeometry(2.5,7.2,32,12,true);geometry.rotateX(Math.PI/2);geometry.translate(0,0,-3.6);
      const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,uniforms:{t:{value:0}},vertexShader:'varying vec3 p; void main(){p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 p; uniform float t; void main(){float d=clamp(-p.z/7.2,0.,1.);float density=0.14*(1.-d)*smoothstep(0.,.18,d)*(0.72+0.28*sin(p.x*6.+p.y*7.+t*.4));gl_FragColor=vec4(.9,.71,.43,density);}' });
      beam=new T.Mesh(geometry,material);beam.frustumCulled=false;scene.add(beam);
      const rng=random(82),vertices=[];for(let i=0;i<85;i++)vertices.push((rng()-.5)*3,(rng()-.5)*2,-rng()*6);
      const dots=new T.BufferGeometry();dots.setAttribute('position',new T.Float32BufferAttribute(vertices,3));const pixels=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const radius=Math.hypot((x-15.5)/16,(y-15.5)/16),i=(y*32+x)*4;pixels.set([255,255,255,Math.round(255*(Math.max(0,1-radius)**2))],i);}const dotMap=new T.DataTexture(pixels,32,32);dotMap.needsUpdate=true;dotMap.magFilter=T.LinearFilter;dust=new T.Points(dots,new T.PointsMaterial({map:dotMap,color:0xffdfa6,size:.019,transparent:true,opacity:.43,depthWrite:false,blending:T.AdditiveBlending}));dust.frustumCulled=false;scene.add(dust);
      spotlight=new T.SpotLight(0xffdfab,16,10,.37,.65,1.8);scene.add(spotlight,spotlight.target);
    }
    beam.visible=!raymarch;dust.visible=spotlight.visible=true;const origin=point(.28,-.29,-.08).applyQuaternion(camera.quaternion).add(camera.position);for(const obj of [beam,dust]){obj.position.copy(origin);obj.quaternion.copy(camera.quaternion);}spotlight.position.copy(origin);spotlight.target.position.copy(origin).add(camera.getWorldDirection(point()).multiplyScalar(7));beam.material.uniforms.t.value=time;dust.rotateZ(Math.sin(time*.31)*.002);
  }
  // 雨滴先沿落雨轨迹接触实际地表或岩石三角面，再从碰撞点发出水珠和衰减的圆形涟漪。
  class RainImpacts {
    constructor(scene){
      this.count=112;this.dropsPerHit=5;this.slots=[];this.stones=[];this.rng=random(74237);this.center=point();this.lastTime=null;this.lastScan=-Infinity;this.world=null;this.statistics={ground:0,rock:0,water:0,droplets:0,ripples:0,falling:0,stoneCandidates:0};
      this.ray=new T.Raycaster();this.proxy=new T.Mesh();this.down=point(0,-1,0);this.up=point(0,1,0);this.dummy=new T.Object3D();this.instanceMatrix=new T.Matrix4();this.normalMatrix=new T.Matrix3();
      const plane=new T.PlaneGeometry(2,2);plane.rotateX(-Math.PI/2);this.ages=new T.InstancedBufferAttribute(new Float32Array(this.count),1).setUsage(T.DynamicDrawUsage);this.kinds=new T.InstancedBufferAttribute(new Float32Array(this.count),1).setUsage(T.DynamicDrawUsage);plane.setAttribute('impactAge',this.ages);plane.setAttribute('impactKind',this.kinds);
      const rings=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexShader:'attribute float impactAge,impactKind; varying vec2 rippleUv; varying float age,kind; void main(){rippleUv=uv;age=impactAge;kind=impactKind;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 rippleUv;varying float age,kind;void main(){float r=length(rippleUv*2.-1.);if(age<0.||age>=1.||r>1.)discard;float a=smoothstep(0.,.09,age)*(1.-age)*(1.-age);float front=.12+age*.83;float first=exp(-pow((r-front)/.045,2.));float second=kind>1.5?exp(-pow((r-front*.66)/.035,2.))*.60:0.;float crown=kind<1.5?exp(-pow((r-front*.55)/.095,2.))*(1.-smoothstep(.10,.36,age))*.55:0.;gl_FragColor=vec4(.58,.75,.82,(first+second+crown)*a*(kind>1.5?.78:.53));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
      this.ripples=new T.InstancedMesh(plane,rings,this.count);this.ripples.name='落雨接触面涟漪';
      this.droplets=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({color:0xbddae5,metalness:.13,roughness:.12,transparent:true,opacity:.82,depthWrite:false,envMapIntensity:1.8}),this.count*this.dropsPerHit);this.droplets.name='碰撞后飞散的三维水珠';
      const lineGeometry=new T.BufferGeometry();this.fallingPositions=new Float32Array(this.count*6);lineGeometry.setAttribute('position',new T.BufferAttribute(this.fallingPositions,3).setUsage(T.DynamicDrawUsage));this.falling=new T.LineSegments(lineGeometry,new T.LineBasicMaterial({color:0xd5eaf4,transparent:true,opacity:.63,depthWrite:false}));this.falling.name='即将接触地表的雨滴';
      for(const mesh of [this.ripples,this.droplets,this.falling]){mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh);}
      this.ripples.instanceMatrix.setUsage(T.DynamicDrawUsage);this.droplets.instanceMatrix.setUsage(T.DynamicDrawUsage);
    }
    stop(){this.ripples.visible=this.droplets.visible=this.falling.visible=false;this.lastTime=null;this.statistics={ground:0,rock:0,water:0,droplets:0,ripples:0,falling:0,stoneCandidates:0};}
    scanStones(world,camera,time){
      this.stones=[];this.lastScan=time;this.center.copy(camera.position);this.world=world;
      const add=(mesh,matrix)=>{const geometry=mesh.geometry;if(!geometry.boundingSphere)geometry.computeBoundingSphere();const sphere=geometry.boundingSphere.clone().applyMatrix4(matrix);if(sphere.radius<.1||Math.hypot(sphere.center.x-camera.position.x,sphere.center.z-camera.position.z)>22+sphere.radius)return;this.stones.push({geometry,material:mesh.material,matrix:matrix.clone(),center:sphere.center,radius:sphere.radius});};
      for(const chunk of world.stream.active.values())for(const bucket of chunk.instances){const mesh=bucket.mesh;if(!stoneMaterials.includes(mesh.material)||!mesh.visible)continue;mesh.updateWorldMatrix(true,false);for(let i=0;i<bucket.records.length;i++){const p=bucket.records[i].pos;if(Math.hypot(p[0]-camera.position.x,p[2]-camera.position.z)>26)continue;mesh.getMatrixAt(i,this.instanceMatrix);add(mesh,new T.Matrix4().multiplyMatrices(mesh.matrixWorld,this.instanceMatrix));}}
      world.world.traverseVisible(mesh=>{if(!mesh.isMesh||mesh.isInstancedMesh||!stoneMaterials.includes(mesh.material))return;mesh.updateWorldMatrix(true,false);add(mesh,mesh.matrixWorld);});
    }
    surface(world,x,z){
      const h=V.height(x,z),origin=point(x,h+32,z);this.ray.set(origin,this.down);this.ray.far=70;
      let hit=null,kind=0,hitMatrix=null;const chunk=world.stream.active.get(V.chunkId(x,z));
      if(chunk?.terrain){chunk.terrain.updateWorldMatrix(true,false);hit=this.ray.intersectObject(chunk.terrain,false)[0]||null;hitMatrix=chunk.terrain.matrixWorld;}
      for(const stone of this.stones){if(Math.hypot(x-stone.center.x,z-stone.center.z)>stone.radius||stone.center.y+stone.radius<(hit?.point.y??h))continue;
        this.proxy.geometry=stone.geometry;this.proxy.material=stone.material;this.proxy.matrixWorld.copy(stone.matrix);const candidate=this.ray.intersectObject(this.proxy,false)[0];if(candidate&&(!hit||candidate.distance<hit.distance)){hit=candidate;hitMatrix=stone.matrix;kind=1;}}
      let pos=hit?.point.clone()||point(x,h,z),normal=this.up.clone();if(hit?.face&&hitMatrix){this.normalMatrix.getNormalMatrix(hitMatrix);normal.copy(hit.face.normal).applyMatrix3(this.normalMatrix).normalize();if(normal.y<0)normal.negate();}
      if(V.waterDepth(x,z)>.1&&pos.y<.18){pos=point(x,.18,z);normal.copy(this.up);kind=2;}
      return {pos:pos.addScaledVector(normal,.014),normal,kind};
    }
    spawn(world,camera,time,index,initial){
      const rng=this.rng,angle=rng()*TAU,distance=2.0+Math.sqrt(rng())*14,forward=camera.getWorldDirection(point());let x=camera.position.x+forward.x*5+Math.cos(angle)*distance,z=camera.position.z+forward.z*5+Math.sin(angle)*distance;
      if(this.stones.length&&index%4===0){const stone=this.stones[Math.floor(rng()*this.stones.length)];const theta=rng()*TAU,r=stone.radius*.36*Math.sqrt(rng());x=stone.center.x+Math.cos(theta)*r;z=stone.center.z+Math.sin(theta)*r;}
      const result=this.surface(world,x,z),fallDuration=.18+rng()*.15,life=result.kind===2?.72:.43,seed=rng();return {...result,fallDuration,life,seed,start:initial?time-(rng()*(fallDuration+life)-fallDuration):time+fallDuration};
    }
    update(world,camera,time,condition){
      const reset=this.world!==world||this.lastTime===null||time<this.lastTime||time-this.lastTime>1.2||this.center.distanceTo(camera.position)>14;
      if(reset||time-this.lastScan>.7||this.center.distanceTo(camera.position)>4)this.scanStones(world,camera,time);
      const count=[112,88,64,48,36][performanceTier];if(reset)this.slots=[];this.slots.length=Math.min(this.slots.length,count);while(this.slots.length<count)this.slots.push(this.spawn(world,camera,time,this.slots.length,true));this.ripples.count=count;this.droplets.count=count*this.dropsPerHit;
      this.lastTime=time;this.ripples.visible=this.droplets.visible=this.falling.visible=true;const stat=this.statistics={ground:0,rock:0,water:0,droplets:0,ripples:0,falling:0,stoneCandidates:this.stones.length};const dummy=this.dummy;
      const vx=Math.cos(condition.angle??0)*(condition.wind??.25)*3,vz=Math.sin(condition.angle??0)*(condition.wind??.25)*3,fallSpeed=condition.id==='storm'?19:15;
      let streakCount=0;
      for(let i=0;i<count;i++){
        let s=this.slots[i],age=time-s.start;if(age>s.life){s=this.slots[i]=this.spawn(world,camera,time,i,false);age=time-s.start;}
        this.ages.setX(i,age<0?-1:age/s.life);this.kinds.setX(i,s.kind);dummy.position.copy(s.pos);dummy.quaternion.setFromUnitVectors(this.up,s.normal);dummy.scale.setScalar(s.kind===2?.58:s.kind===1?.22:.26);dummy.updateMatrix();this.ripples.setMatrixAt(i,dummy.matrix);
        if(age<0){const a=-age,offset=streakCount*6,length=.13;this.fallingPositions.set([s.pos.x-vx*a,s.pos.y+fallSpeed*a,s.pos.z-vz*a,s.pos.x-vx*(a+length),s.pos.y+fallSpeed*(a+length),s.pos.z-vz*(a+length)],offset);streakCount++;stat.falling++;}
        else{stat.ripples++;stat[['ground','rock','water'][s.kind]]++;}
        const t=age,rotation=new T.Quaternion().setFromUnitVectors(this.up,s.normal);for(let j=0;j<this.dropsPerHit;j++){
          const phi=s.seed*TAU+j*2.399963,spread=.47+(j%3)*.24,vertical=.97+(j%2)*.48,visible=t>=0&&t<.36;
          const displacement=point(Math.cos(phi)*spread*t,vertical*t-4.9*t*t,Math.sin(phi)*spread*t).applyQuaternion(rotation);dummy.position.copy(s.pos).add(displacement);dummy.quaternion.identity();let scale=visible&&displacement.dot(s.normal)>.005?(s.kind===2?.025:.032)*(1-t/.36):0;if(scale>0)stat.droplets++;dummy.scale.set(scale,scale*1.5,scale);dummy.updateMatrix();this.droplets.setMatrixAt(i*this.dropsPerHit+j,dummy.matrix);
        }
      }
      this.falling.geometry.setDrawRange(0,streakCount*2);this.falling.geometry.attributes.position.needsUpdate=true;this.ripples.instanceMatrix.needsUpdate=this.droplets.instanceMatrix.needsUpdate=this.ages.needsUpdate=this.kinds.needsUpdate=true;
    }
  }
  function rainSplashes(scene,camera,active,time,world,condition){if(!active){rainEffects?.stop();return;}rainEffects ||= new RainImpacts(scene);rainEffects.update(world,camera,time,condition);}
  function setEnabled(active,scene,world,animals){if(activeWorld!==world){clearDeposits();clearMineSurfaces();}enabled=active;activeWorld=world;if(active){scene.environment=skyEnvironment();barkMaterial.map=V.p.bark.map;barkMaterial.normalMap=V.p.bark.normalMap;barkMaterial.needsUpdate=true;loadCliffMaps();}else{stopAmbience();scene.environment=null;restoreMaterials();clearDeposits();clearMineSurfaces();caveLight(scene,null,false,0);rainSplashes(scene,null,false,0);const reflect=world.stream.water.material.userData.reflection;if(reflect){reflect.amount.value=0;reflect.rain.value=0;}}
    for(const chunk of world.stream.active.values()){setChunk(chunk,active&&forestReady());stoneChunk(chunk,active);}if(!active){finishFrame();for(const animal of animals)if(animal.head){animal.head.rotation.y=0;for(const leg of animal.legs)leg.foot.rotation.x=0;}for(const ore of world.mining.ores)setOre(ore,false);}
  }
  function draw(renderer,scene,camera,world,sky,animals,condition,covered,time,raymarch,visibility=G.createVisibility(camera,world)){
    if(!enabled)return;retryMissingAssets();if(world!==activeWorld){restoreMaterials();clearDeposits();clearMineSurfaces();activeWorld=world;reflectionFrame=0;lastReflectionAt=-Infinity;reflectionVisible=false;}installMineSurfaces(world);treeCount=0;const forest=Boolean(forestReady());for(const chunk of world.stream.active.values()){setChunk(chunk,forest);stoneChunk(chunk,true,camera);treeCount+=chunk.hd?.treeCount||chunk.trees.length;}
    for(const animal of animals){const range=animalDistance[performanceTier]+(animal.species?9:0),nearBody=animal.root.visible&&animal.root.position.distanceTo(camera.position)<range,nearDrop=animal.tailSevered&&animal.tail.visible&&animal.tail.position.distanceTo(camera.position)<range||animal.parts?.some(part=>part.broken&&part.node.visible&&part.node.position.distanceTo(camera.position)<range);if(nearBody||nearDrop){setAnimal(animal,true);displayedAnimals.push(animal);}}
    const target=condition.id==='rain'||condition.id==='storm'?1:0;wet=T.MathUtils.lerp(wet,target,.045);const amount=covered?0:wet;
    for(const material of [V.p.rock,V.p.lightRock,V.p.basalt,V.p.bark,V.p.ice,world.stream.terrainMaterial,barkMaterial])wetMaterial(material,amount);
    updateDeposits(world,camera,amount);
    const reflectionUniforms=world.stream.water.material.userData.reflection;if(reflectionUniforms)reflectionUniforms.rain.value=amount;
    reflection(renderer,scene,camera,world,sky);const cullStart=performance.now();treeLodCounts=[0,0,0,0];treeTriangles=treeFullTriangles=0;for(const chunk of world.stream.active.values())if(chunk.hd?.active)treeLod(chunk,camera,visibility,renderer.shadowMap.enabled);treeCullMs=performance.now()-cullStart;caveLight(scene,camera,covered,time,raymarch);rainSplashes(scene,camera,!covered&&target===1,time,world,condition);
  }
  // 各类巨兽分别采用不同的颈部节奏、咬合、步态及攻击预备动作。
  const motions={rock:[.55,.42,.67],horn:[.88,.18,1.07],croc:[.32,.83,.71],ape:[.45,.6,1.29],boar:[.72,.35,1.51],sail:[.38,.76,.86],turtle:[.64,.32,.43],ibex:[.92,.22,1.32],scorpion:[.28,.46,1.65],drake:[.34,.96,1.19],bear:[.62,.67,.95],wyvern:[.25,.88,1.53],leviathan:[.17,.74,.77],reefCrab:[.29,.29,1.8],ray:[.17,.33,.72],whale:[.13,.63,.43],angler:[.21,.91,.64]};
  function animate(animal,time,walking,injury){
    if(!enabled||animal.state==='dead'||animal.state==='collapsed')return;
    const form=animal.species.model||animal.species.id,[neck,bite,speed]=motions[form]||motions.rock,phase=time*speed*TAU;
    if(animal.state==='feeding'){
      const grazers=['horn','ibex','boar','turtle'],swimmers=['ray','whale','angler','leviathan'];
      animal.head.rotation.x=neck+Math.sin(phase)*(grazers.includes(form)?.075:swimmers.includes(form)?.035:.145);
      animal.jaw.rotation.x=.07+Math.abs(Math.sin(phase*(grazers.includes(form)?2.9:1.45)))*bite*(swimmers.includes(form)?.78:.55);
      animal.head.rotation.y=Math.sin(phase*.42)*(grazers.includes(form)?.06:.17);
      if(form==='croc'||form==='sail'){animal.head.rotation.x+=Math.max(0,Math.sin(phase*.5))*.18;animal.jaw.rotation.x+=Math.max(0,Math.cos(phase))*.22;}
      if(form==='ape'||form==='bear')animal.torso.rotation.x+=Math.sin(phase)*.035;
      if(form==='scorpion'||form==='reefCrab')for(const [i,part] of animal.parts.entries())if(!part.broken)part.node.rotation.y=(i?1:-1)*Math.sin(phase)*.15;
    }else if(['telegraph','charging','recovery'].includes(animal.state)){
      const pulse=Math.sin(phase),attack=animal.attackKind,windup=animal.state==='telegraph';animal.head.rotation.y=pulse*(form==='boar'||form==='horn'||form==='ibex'?.26:.09);
      animal.jaw.rotation.x=Math.max(animal.jaw.rotation.x,bite*(windup?.65:.34));
      if(['bite','riverLunge','flameJet'].includes(attack)){animal.head.rotation.x+=pulse*.15;animal.jaw.rotation.x=Math.max(animal.jaw.rotation.x,windup?.72:.15);}
      else if(['buck','charge','tuskRake','ridgeLeap','whaleCharge'].includes(attack)){animal.head.rotation.x+=windup?.24:-.10;animal.torso.rotation.x+=pulse*.045;}
      else if(['sandSting','tailSweep','roll'].includes(attack)&&!animal.tailSevered)animal.tail.rotation.y+=pulse*.11;
      else if(['tidalPulse','trenchFlash','reefClap'].includes(attack))animal.torso.position.y+=pulse*.13;
    }else {animal.head.rotation.y=Math.sin(phase*.24)*.035;for(let i=0;i<animal.legs.length;i++){const leg=animal.legs[i],limp=injury.legs[i]||0;leg.foot.rotation.x=walking?Math.sin(animal.gait+(i===1||i===2?Math.PI:0))*.12*(1-limp)*speed:0;}}
  }
  window.WildvaleHD={preload,setEnabled,setPerformance,draw,finishFrame,animate,updateChunk,releaseChunk,setAnimal,audioTick,cue,stopAmbience,bakeForestAtlas,treeScarPoint,snapshot:()=>({enabled,treeCount,treeLodCounts:[...treeLodCounts],treeTriangles,treeFullTriangles,treeCullMs,billboardNormals:!!billboardMaterial?.normalMap,leafNormals:leafNormals.size,waterCount,wet,beam:!!spotlight?.visible,reflection:!!reflectionTarget,reflectionVisible,reflectionFrames:reflectionFrame,models:treeModels.size,audio:currentAmbience,leafTextures:leafTextures.size,splashes:!!rainEffects?.ripples.visible,rainImpacts:rainEffects?.statistics||null})};
  window.WildvaleHD.preloadMiningAssets=()=>Promise.all([loadCliffMaps(),...[...new Set(Object.values(mineralSources))].map(loadDepositSource)]);
  window.WildvaleHD.miningDetails=()=>({textures:Boolean(cliffMaps),surfaces:mineSurfaceBindings.size,sources:Object.fromEntries([...depositSources].map(([id,source])=>[id,source.geometry.index.count/3])),deposits:[...depositInstances.values()].filter(data=>data.active).map(data=>({type:data.type,surface:data.surface,source:data.mesh.userData.mineAsset,triangles:data.mesh.geometry.index.count/3,normal:Boolean(data.mesh.material.normalMap),hiddenOriginals:data.hidden.every(node=>!node.visible)}))});
})();
