/* 高清资源库模型：读取带内嵌贴图的 GLB，蒙皮和可分离部位沿用游戏骨架。 */
(() => {
  'use strict';
  const T=THREE,V=window.Valley;
  const ids=['hunter','rock','horn','croc','groveApe','tuskBoar','riverSail','lakeShell','ridgeIbex','sandScorpion','emberDrake','frostBear','skywing','abyssFin','reefCrab','tideRay','deepWhale','trenchLamp'];
  const sources=new Map(),pending=new Map(),retryAfter=new Map(),templates=new Map(),instances=new Map(),sourceUsedAt=new Map();
  const faunaTemplates=new Map(),faunaInstances=new Map();
  const extendedTemplates=new Map(),extendedInstances=new Map();
  const faunaSources={bison:'american-bison',horse:'przewalskis-horse',rhino:'white-rhinoceros',wolf:'gray-wolf',cat:'leopard',squirrel:'red-squirrel',otter:'river-otter',weasel:'pine-marten',reindeer:'reindeer',deer:'horn',goat:'ridgeIbex',boar:'tuskBoar',gator:'croc',lizard:'emberDrake',fireLizard:'emberDrake',waterLizard:'emberDrake',turtle:'lakeShell',duck:'mallard-duck'};
  const faunaSource=def=>['scrubFox','desertFox'].includes(def?.id)?'red-fox':def?.id==='alpineMarmot'?'yellow-bellied-marmot':['legacyPrey','scrubAntelope','duneAntelope'].includes(def?.id)?'gazelle':faunaSources[def?.form]||null;
  const legacyPreyDefinition={id:'legacyPrey',form:'deer',motion:'land',size:1};
  const faunaDefinition=animal=>animal.def||(animal.kind==='prey'?legacyPreyDefinition:null);
  const faunaRoot=animal=>animal.rig?.model||(animal.kind==='prey'||animal.cavern!==undefined?animal.model:null);
  // 不同体型使用不同的关节布局，鱼鳍、翅膀和触腕不沿用四足动物的骨架。
  const extendedForms={ostrich:['ostrich','biped'],snake:['corn-snake','snake'],frog:['frog','frog'],smallFrog:['green-tree-frog','frog'],eagle:['flying-bald-eagle','wing'],fish:['common-carp','fish'],crab:['blue-crab','limb'],scorpion:['sandScorpion','limb'],owl:['snowy-owl','wing'],kite:['flying-red-tailed-hawk','wing'],gull:['seagull','wing'],duck:['mallard-duck','biped'],dragonfly:['blue-dragonfly','wing'],heron:['grey-heron','wing'],octopus:['giant-pacific-octopus','soft'],shark:['blacktip-reef-shark','fish'],ray:['tideRay','wing'],dolphin:['bottlenose-dolphin','dolphin'],angler:['trenchLamp','fish'],jelly:['box-jellyfish','soft'],eel:['european-eel','snake']};
  const extendedSpecies={alpineRaven:['common-raven','wing'],riverKingfisher:['common-kingfisher','wing'],isleParrot:['blue-and-gold-macaw','wing'],riverTrout:['rainbow-trout','fish'],riverCrayfish:['american-lobster','limb'],seaTuna:['bluefin-tuna','fish'],seaSardine:['rainbow-trout','fish'],clownFish:['clownfish','fish'],deepSquid:['giant-squid','soft'],seaTurtle:['green-sea-turtle','wing'],trenchCrab:['american-lobster','limb']};
  const extendedCaves={beetle:['jewel-beetle','limb'],crawler:['brown-tarantula','limb'],fish:['common-carp','fish'],bat:['bat','wing'],lavaLizard:['emberDrake','limb'],crystalScorpion:['sandScorpion','limb'],crystalSnail:['garden-snail','soft'],caveCrab:['blue-crab','limb'],caveEel:['european-eel','snake'],ashBeetle:['jewel-beetle','limb'],fireSalamander:['spotted-salamander','limb'],lanternMoth:['atlas-moth','wing'],sporeSlug:['garden-snail','soft'],fungalStalker:['brown-tarantula','limb'],limestoneSpider:['brown-tarantula','limb'],stonePillbug:['jewel-beetle','limb'],stalactiteBat:['bat','wing'],gloomAxolotl:['pet-axolotl','limb'],marshLeech:['european-eel','snake'],blindCaiman:['croc','limb'],crystalBurrower:['emberDrake','limb'],blindLakeDrake:['common-newt','limb'],magmaScorpion:['sandScorpion','limb'],fungusColossus:['brown-tarantula','limb'],karstRammer:['ridgeIbex','limb'],swampCaiman:['croc','limb']};
  const extendedTints={crystalScorpion:0xbcb0f0,crystalSnail:0xc2b2ed,ashBeetle:0xb39183,fireSalamander:0xffaa77,sporeSlug:0x9fdab1,fungalStalker:0x8ab99b,limestoneSpider:0xd9ceb9,stonePillbug:0xb9b3a8,stalactiteBat:0xc7c0b2,gloomAxolotl:0xb0b9db,marshLeech:0x767b72,blindCaiman:0xc2d2bd,crystalBurrower:0xb9a2e8,blindLakeDrake:0x9fc6d8,magmaScorpion:0xf29a78,fungusColossus:0x8eb49b,karstRammer:0xd7c7ac,swampCaiman:0xa9c999,fireScorpion:0xe9a287,trenchGhost:0xc1b8e2};
  const extendedSource=animal=>animal.cavern!==undefined?extendedCaves[animal.type]:animal.def?.form==='duck'?null:extendedSpecies[animal.def?.id]||extendedForms[animal.def?.form];
  const faunaTints={magmaRhino:0x9e8072,emberLizard:0xe38e6e,scrubAntelope:0xdcc19b,scrubLizard:0xe0c6a6,saltLizard:0xd4c6a9,waterLizard:0x99bd9b,valleyDeer:0xe5cbb6,isleDeer:0xd9bc9d,seaTurtle:0x97bfac};
  // 根据真实网格的侧面和正面轮廓标注解剖关节。
  // 四肢依次为髋/肩、膝/肘、踝/腕的纵向位置与高度，范围均为 0 到 1。
  const faunaProfiles={
    'american-bison':{height:1.46,center:.5,spread:.25,back:[[.23,.51],[.15,.27],[.16,.045]],front:[[.65,.58],[.55,.24],[.62,.045]],neck:[[.68,.70],[.84,.69]],tail:[[.5,.62,.11],[.5,.46,.06],[.5,.34,.025]]},
    'przewalskis-horse':{height:1.65,center:.5,spread:.24,back:[[.26,.59],[.18,.31],[.15,.045]],front:[[.60,.61],[.59,.30],[.59,.045]],neck:[[.68,.56],[.84,.78]],tail:[[.5,.66,.12],[.5,.44,.045],[.5,.19,.035]]},
    'white-rhinoceros':{height:1.44,center:.5,spread:.27,back:[[.23,.48],[.17,.26],[.15,.04]],front:[[.59,.49],[.55,.24],[.55,.04]],neck:[[.69,.62],[.82,.52]],tail:[[.5,.58,.045],[.5,.40,.025],[.5,.28,.016]]},
    'gray-wolf':{height:1.03,center:.5,spread:.25,back:[[.31,.53],[.25,.30],[.30,.04]],front:[[.67,.57],[.67,.27],[.73,.045]],neck:[[.75,.56],[.85,.72]],tail:[[.5,.57,.26],[.5,.40,.15],[.5,.34,.03]]},
    'red-fox':{height:.90,center:.5,spread:.25,back:[[.32,.55],[.27,.28],[.30,.04]],front:[[.67,.55],[.67,.29],[.70,.045]],neck:[[.72,.58],[.84,.77]],tail:[[.5,.57,.23],[.5,.28,.12],[.5,.20,.035]]},
    leopard:{height:.96,center:.33,spread:.19,back:[[.25,.68],[.23,.35],[.28,.055]],front:[[.64,.67],[.63,.33],[.71,.055]],neck:[[.69,.66],[.85,.58]],tail:[[.32,.73,.16],[.68,.60,.08],[.96,.89,.055]]},
    reindeer:{height:1.72,center:.5,spread:.18,back:[[.17,.44],[.12,.23],[.11,.035]],front:[[.56,.44],[.56,.23],[.59,.035]],neck:[[.66,.43],[.80,.62]],tail:[[.5,.48,.065],[.5,.39,.035],[.5,.35,.015]]},
    horn:{height:1.53,center:.5,spread:.21,back:[[.17,.48],[.10,.25],[.11,.04]],front:[[.59,.47],[.58,.25],[.61,.04]],neck:[[.67,.49],[.81,.65]],tail:[[.5,.45,.055],[.5,.41,.025],[.5,.34,.015]]},
    gazelle:{height:1.65,center:.5,spread:.22,back:[[.20,.53],[.13,.27],[.18,.055]],front:[[.60,.52],[.61,.26],[.64,.04]],neck:[[.65,.57],[.84,.75]],tail:[[.5,.55,.11],[.5,.46,.055],[.5,.34,.025]]},
    ridgeIbex:{height:1.13,center:.5,spread:.24,back:[[.27,.50],[.20,.26],[.21,.04]],front:[[.60,.50],[.63,.24],[.61,.04]],neck:[[.70,.59],[.85,.72]],tail:[[.5,.61,.15],[.5,.55,.08],[.5,.48,.025]]},
    tuskBoar:{height:1.06,center:.5,spread:.25,back:[[.23,.51],[.14,.25],[.20,.04]],front:[[.61,.54],[.61,.27],[.62,.04]],neck:[[.69,.64],[.84,.52]],tail:[[.5,.66,.12],[.5,.50,.05],[.5,.40,.02]]},
    'river-otter':{height:.57,center:.5,spread:.27,back:[[.42,.40],[.39,.20],[.43,.035]],front:[[.72,.44],[.72,.19],[.78,.04]],neck:[[.71,.50],[.85,.75]],tail:[[.5,.29,.38],[.5,.15,.16],[.5,.13,.02]]},
    'pine-marten':{height:.48,center:.5,spread:.27,back:[[.42,.47],[.37,.20],[.42,.035]],front:[[.70,.52],[.72,.23],[.74,.04]],neck:[[.72,.59],[.85,.77]],tail:[[.5,.48,.34],[.5,.27,.19],[.5,.24,.035]]},
    'red-squirrel':{height:.70,center:.5,spread:.24,back:[[.58,.31],[.64,.15],[.71,.04]],front:[[.73,.51],[.80,.43],[.89,.41]],neck:[[.66,.55],[.78,.65]],tail:[[.5,.25,.35],[.5,.50,.15],[.5,.86,.33]],upright:true},
    'yellow-bellied-marmot':{height:.73,center:.58,spread:.23,back:[[.59,.28],[.67,.13],[.73,.04]],front:[[.78,.61],[.80,.48],[.86,.44]],neck:[[.75,.64],[.87,.82]],tail:[[.52,.22,.28],[.40,.16,.10],[.31,.19,.025]],upright:true},
    croc:{height:.51,center:.5,spread:.31,back:[[.36,.29],[.36,.14],[.39,.04]],front:[[.62,.30],[.65,.13],[.69,.04]],neck:[[.70,.52],[.81,.45]],tail:[[.5,.24,.36],[.5,.17,.16],[.5,.12,.025]]},
    emberDrake:{height:.56,center:.5,spread:.34,back:[[.50,.39],[.46,.17],[.52,.04]],front:[[.71,.43],[.72,.18],[.78,.04]],neck:[[.75,.52],[.88,.81]],tail:[[.5,.36,.45],[.5,.25,.22],[.5,.20,.025]]},
    lakeShell:{height:.65,center:.5,spread:.29,back:[[.27,.26],[.25,.13],[.30,.04]],front:[[.65,.30],[.62,.17],[.64,.04]],neck:[[.72,.36],[.89,.34]],tail:[[.5,.26,.10],[.5,.18,.045],[.5,.15,.018]]},
    // 绿头鸭的双足、真实颈部、折叠翅膀和尾羽按资源网格的正侧面定位。
    'mallard-duck':{height:1.08,center:.5,centerZ:.46,spread:.25,back:[[.45,.265],[.43,.145],[.46,.055]],neck:[[.67,.58],[.755,.755]],tail:[[.5,.415,.27],[.5,.365,.13],[.5,.345,.018]],bird:true}
  };
  let nextPrune=0;
  const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
  const featherSources=new Set(['ostrich','flying-bald-eagle','flying-red-tailed-hawk','snowy-owl','grey-heron','seagull','common-raven','common-kingfisher','blue-and-gold-macaw']);
  const furSources=new Set(['american-bison','przewalskis-horse','gray-wolf','red-fox','leopard','reindeer','horn','gazelle','ridgeIbex','tuskBoar','red-squirrel','yellow-bellied-marmot','river-otter','pine-marten','frostBear','groveApe','bat']);
  const scaleSources=new Set(['rock','croc','riverSail','emberDrake','corn-snake','lakeShell','abyssFin','common-carp','rainbow-trout','bluefin-tuna','clownfish','european-eel','green-sea-turtle','skywing']);
  let featherDetail=null;
  function surfaceDetail(material,id){
    const kind=featherSources.has(id)?'feather':furSources.has(id)?'fur':scaleSources.has(id)?'scale':null;if(!kind)return material;
    material.normalScale.setScalar(kind==='scale'?1.22:1.12);material.userData.surfaceDetail=kind;
    if(kind==='feather'&&!featherDetail&&window.WildvalePhotoTextures?.feather){featherDetail=new T.TextureLoader().load(window.WildvalePhotoTextures.feather.color);featherDetail.wrapS=featherDetail.wrapT=T.RepeatWrapping;featherDetail.colorSpace=T.SRGBColorSpace;featherDetail.anisotropy=4;}
    material.onBeforeCompile=shader=>{
      const photo=kind==='feather'&&featherDetail;if(photo){shader.uniforms.featherDetail={value:featherDetail};shader.fragmentShader='uniform sampler2D featherDetail;\n'+shader.fragmentShader;}
      const detail=photo?'float grain=texture2D(featherDetail,vMapUv*vec2(10.,14.)).r; diffuseColor.rgb*=mix(.90,1.045,grain);':kind==='fur'?'vec2 q=vMapUv*vec2(325.,112.); float grain=sin(q.x*6.283+sin(q.y*.7)*1.4); diffuseColor.rgb*=1.+grain*.033;':kind==='scale'?'vec2 q=vMapUv*vec2(112.,138.); q.x+=floor(q.y)*.5; vec2 c=abs(fract(q)-.5); float ridge=1.-smoothstep(.38,.49,max(c.x*.82,c.y)); diffuseColor.rgb*=.96+ridge*.075;':'';
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\n#ifdef USE_MAP\n${detail}\n#endif`);
    };material.customProgramCacheKey=()=>`wildvale-surface-${kind}`;return material;
  }
  const modelId=animal=>animal.grip&&animal.model?'hunter':ids.includes(animal.species?.id)?animal.species.id:null;
  const components={SCALAR:1,VEC2:2,VEC3:3},arrays={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};

  // 资源库提供单个未压缩网格和内嵌 JPEG PBR 贴图，直接解析 GLB 2.0。
  async function readSource(id){
    // 内容指纹缓存可跨游戏版本复用模型，流式读取同时报告真实字节进度。
    const buffer=await WildvaleDownloads.arrayBuffer('hd-models/'+id+'.glb'),header=new DataView(buffer);
    if(header.getUint32(0,true)!==0x46546c67||header.getUint32(4,true)!==2)throw new Error('无效的 GLB '+id);
    const jsonLength=header.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength))),start=28+jsonLength;
    const view=index=>{const item=doc.bufferViews[index];return {offset:start+(item.byteOffset||0),length:item.byteLength,stride:item.byteStride};};
    function accessor(index){
      const a=doc.accessors[index],v=view(a.bufferView),Type=arrays[a.componentType],size=components[a.type];
      if(!Type||!size||v.stride&&v.stride!==size*Type.BYTES_PER_ELEMENT)throw new Error('不支持的模型顶点格式 '+id);
      return new T.BufferAttribute(new Type(buffer,v.offset+(a.byteOffset||0),a.count*size).slice(),size,!!a.normalized);
    }
    async function texture(index,srgb){
      const image=doc.images[doc.textures[index].source],v=view(image.bufferView),url=URL.createObjectURL(new Blob([new Uint8Array(buffer,v.offset,v.length)],{type:image.mimeType}));
      try{
        const tex=await new T.TextureLoader().loadAsync(url);tex.flipY=false;tex.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;tex.anisotropy=4;tex.wrapS=tex.wrapT=T.RepeatWrapping;return WildvaleVisuals.fitMobileTexture(tex,srgb);
      }finally{URL.revokeObjectURL(url);}
    }
    const primitive=doc.meshes[0].primitives[0],m=doc.materials[primitive.material],pbr=m.pbrMetallicRoughness;
    const [color,surface,normal]=await Promise.all([texture(pbr.baseColorTexture.index,true),texture(pbr.metallicRoughnessTexture.index,false),texture(m.normalTexture.index,false)]);
    const material=new T.MeshStandardMaterial({map:color,roughnessMap:surface,metalnessMap:surface,normalMap:normal,normalScale:new T.Vector2(.85,.85),roughness:pbr.roughnessFactor??1,metalness:pbr.metallicFactor??1,side:m.doubleSided?T.DoubleSide:T.FrontSide});
    surfaceDetail(material,id);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',accessor(primitive.attributes.POSITION));geometry.setAttribute('normal',accessor(primitive.attributes.NORMAL));geometry.setAttribute('uv',accessor(primitive.attributes.TEXCOORD_0));geometry.setIndex(accessor(primitive.indices));geometry.computeBoundingBox();
    return {geometry,material,triangles:geometry.index.count/3};
  }
  function load(id,force=false){
    if(location.protocol==='file:')return Promise.resolve(null);
    if(sources.has(id))return Promise.resolve(sources.get(id));
    if(!force&&(retryAfter.get(id)||0)>performance.now())return Promise.resolve(null);
    if(!pending.has(id)){
      const job=readSource(id).then(source=>{sources.set(id,source);sourceUsedAt.set(id,performance.now());retryAfter.delete(id);return source;}).catch(error=>{console.warn('高清资源库：'+id+' '+error.message);retryAfter.set(id,performance.now()+20000);return null;}).finally(()=>pending.delete(id));
      pending.set(id,job);
    }
    return pending.get(id);
  }

  // 猎人素材为自然垂臂的静态网格。按实际身高和四肢位置建立独立的完整人体关节。
  const hunterJointDefinitions=[
    ['pelvis',null,[0,.89,-.055]],['spine','pelvis',[0,1.10,-.05]],['chest','spine',[0,1.37,-.045]],['head','chest',[0,1.52,-.015]],
    ['leftUpperArm','chest',[.235,1.37,-.045]],['leftForearm','leftUpperArm',[.33,1.18,-.06]],['leftHand','leftForearm',[.405,.99,-.065]],
    ['rightUpperArm','chest',[-.235,1.37,-.045]],['rightForearm','rightUpperArm',[-.33,1.18,-.06]],['rightHand','rightForearm',[-.405,.99,-.065]],
    ['leftThigh','pelvis',[.145,.89,-.07]],['leftShin','leftThigh',[.15,.54,-.055]],['leftFoot','leftShin',[.18,.11,-.105]],
    ['rightThigh','pelvis',[-.145,.89,-.07]],['rightShin','rightThigh',[-.15,.54,-.055]],['rightFoot','rightShin',[-.18,.11,-.105]],
    ['capeTop','chest',[0,1.36,-.22]],['capeMid','capeTop',[0,.91,-.23]],['capeHem','capeMid',[0,.39,-.24]]
  ];
  const hunterJointIndices=Object.fromEntries(hunterJointDefinitions.map(([name],i)=>[name,i]));
  const hunterRest=Object.fromEntries(hunterJointDefinitions.map(([name,,position])=>[name,point(...position)]));
  function makeHunterRig(root){
    const bones=[],joints={};
    for(const [name,parent,position] of hunterJointDefinitions){
      const bone=new T.Bone();bone.name=name;bone.position.fromArray(position);if(parent)bone.position.sub(hunterRest[parent]);
      (parent?joints[parent]:root).add(bone);bones.push(bone);joints[name]=bone;
    }
    return {bones,joints};
  }
  function hunterTemplate(source){
    if(templates.has('hunter'))return templates.get('hunter');
    const geometry=source.geometry.clone(),center=geometry.boundingBox.getCenter(point()),scale=point(.83,.99,.94),translation=point(0,.95,0).sub(center.multiply(scale));
    geometry.applyMatrix4(new T.Matrix4().compose(translation,new T.Quaternion(),scale));
    const position=geometry.attributes.position,uv=geometry.attributes.uv,skinIndex=new Uint16Array(position.count*4),skinWeight=new Float32Array(position.count*4);
    // 披风与手臂、腿部在三维空间相邻，用颜色和空间位置识别布料，避免相互拉扯。
    const atlas=document.createElement('canvas');atlas.width=atlas.height=256;const context=atlas.getContext('2d',{willReadFrequently:true});context.drawImage(source.material.map.image,0,0,256,256);const pixels=context.getImageData(0,0,256,256).data;
    const cache=new Map(),p=point(),swordHilt=point(-.135,1.17,.095),swordTip=point(-.485,.34,.30),swordAxis=swordTip.clone().sub(swordHilt);
    const indexOf=name=>hunterJointIndices[name];
    // 这份网格的披风、双臂和剑刃在腰部以下是不同的连通表面。
    // 先焊接 UV 接缝、按连通关系锁定它们，内侧没有绿色贴图的披风顶点也不会受到腿骨牵引。
    const welded=new Map(),unique=[],vertexIds=[],adjacency=[],region=new Map(),index=geometry.index;
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);const key=[p.x,p.y,p.z].map(n=>Math.round(n*10000)).join(':');
      if(!welded.has(key)){welded.set(key,unique.length);unique.push(p.clone());adjacency.push(new Set());}
      vertexIds.push(welded.get(key));
    }
    for(let i=0;i<index.count;i+=3){const a=vertexIds[index.getX(i)],b=vertexIds[index.getX(i+1)],c=vertexIds[index.getX(i+2)];for(const [u,v] of [[a,b],[b,c],[c,a]]){adjacency[u].add(v);adjacency[v].add(u);}}
    function componentsBelow(limit){
      const visited=new Set(),components=[];
      for(let i=0;i<unique.length;i++){
        if(visited.has(i)||unique[i].y>=limit)continue;const queue=[i],bounds=new T.Box3();visited.add(i);
        for(let k=0;k<queue.length;k++){const id=queue[k];bounds.expandByPoint(unique[id]);for(const next of adjacency[id])if(!visited.has(next)&&unique[next].y<limit){visited.add(next);queue.push(next);}}
        components.push({ids:queue,bounds});
      }return components;
    }
    for(const {ids,bounds} of componentsBelow(1.27)){
      const name=bounds.min.z<-.27&&bounds.min.y<.30?'cape':bounds.min.y>.85&&bounds.min.x>.20?'leftArm':bounds.min.y>.85&&bounds.max.x<-.14?'rightArm':'body';
      for(const id of ids)region.set(id,name);
    }
    for(const {ids,bounds} of componentsBelow(.96))if(bounds.min.x<-.43&&bounds.max.z>.23&&bounds.min.y>.20)for(const id of ids)region.set(id,'sword');
    function classify(vertex,i){
      const {x,y,z}=vertex,a=Math.abs(x),side=x>=0?'left':'right',texel=(Math.min(255,Math.floor(Math.max(0,Math.min(1,uv.getY(i)))*256))*256+Math.min(255,Math.floor(Math.max(0,Math.min(1,uv.getX(i)))*256)))*4;
      const red=pixels[texel],green=pixels[texel+1],blue=pixels[texel+2],cloth=green>red*1.12&&green>blue*1.10;
      const surface=region.get(vertexIds[i]);
      const along=T.MathUtils.clamp(vertex.clone().sub(swordHilt).dot(swordAxis)/swordAxis.lengthSq(),0,1),swordDistance=vertex.distanceTo(swordHilt.clone().addScaledVector(swordAxis,along));
      if(surface==='sword'||x<-.08&&y<1.23&&z>.045&&swordDistance<.085)return [['pelvis',1]];
      if(y>1.26&&z<-.18&&!cloth)return [['chest',1]]; // 背盾随躯干刚性移动。
      if(surface==='cape'||y>=1.27&&y<1.42&&cloth&&z<.06){
        const chest=smooth(1.24,1.43,y),mid=1-smooth(.78,1.09,y),hem=1-smooth(.35,.70,y);
        return [['chest',chest],['capeTop',(1-chest)*(1-mid)],['capeMid',(1-chest)*mid*(1-hem)],['capeHem',(1-chest)*mid*hem]];
      }
      if(y>1.47&&a<.24){const head=smooth(1.50,1.64,y);return [['head',head],['chest',1-head]];}
      if(y>.88&&y<1.49&&(!cloth||surface===side+'Arm')){
        const edge=.20+.24*(1.37-y),arm=surface===side+'Arm'?1:smooth(edge-.025,edge+.055,a)*(1-smooth(1.36,1.50,y));
        if(arm>.025){const elbow=1-smooth(1.09,1.24,y),hand=1-smooth(.955,1.055,y);return [['chest',1-arm],[side+'UpperArm',arm*(1-elbow)],[side+'Forearm',arm*elbow*(1-hand)],[side+'Hand',arm*elbow*hand]];}
      }
      if(y<.99){const thigh=1-smooth(.76,.96,y),knee=1-smooth(.455,.615,y),foot=1-smooth(.075,.21,y);return [['pelvis',1-thigh],[side+'Thigh',thigh*(1-knee)],[side+'Shin',thigh*knee*(1-foot)],[side+'Foot',thigh*knee*foot]];}
      const spine=smooth(.98,1.23,y),chest=smooth(1.18,1.40,y);return [['pelvis',1-spine],['spine',spine*(1-chest)],['chest',spine*chest]];
    }
    // UV 接缝处的重复顶点共享同一蒙皮权重，防止步行时出现裂缝。
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);const key=[p.x,p.y,p.z].map(n=>Math.round(n*10000)).join(':');let weights=cache.get(key);
      if(!weights){weights=classify(p,i).filter(([,weight])=>weight>.0001).sort((a,b)=>b[1]-a[1]).slice(0,4);const total=weights.reduce((sum,[,weight])=>sum+weight,0);weights=weights.map(([name,weight])=>[indexOf(name),weight/total]);cache.set(key,weights);}
      for(let j=0;j<weights.length;j++){skinIndex[i*4+j]=weights[j][0];skinWeight[i*4+j]=weights[j][1];}
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const restRoot=new T.Group(),rest=makeHunterRig(restRoot);restRoot.updateMatrixWorld(true);
    const template={geometry,material:source.material,inverses:rest.bones.map(bone=>bone.matrixWorld.clone().invert()),detached:new Map(),removed:new Set(),partMaterials:new Map(),triangles:source.triangles};templates.set('hunter',template);return template;
  }

  // 逆运动学求解髋、膝、踝。支撑脚沿人物移动的反方向保持踏地，摆动脚抬离地面。
  function orientHunterBone(root,bone,direction,restDirection){
    const parentToRoot=bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(root.getWorldQuaternion(new T.Quaternion()));
    bone.quaternion.setFromUnitVectors(restDirection.clone().normalize(),direction.clone().normalize().applyQuaternion(parentToRoot));
    bone.updateMatrixWorld(true);
  }
  function hunterLegIK(root,joints,side,target,pitch){
    const thigh=joints[side+'Thigh'],shin=joints[side+'Shin'],foot=joints[side+'Foot'];
    const first=hunterRest[side+'Shin'].clone().sub(hunterRest[side+'Thigh']),second=hunterRest[side+'Foot'].clone().sub(hunterRest[side+'Shin']);
    const hip=root.worldToLocal(thigh.getWorldPosition(point())),direction=target.clone().sub(hip),length1=first.length(),length2=second.length(),distance=T.MathUtils.clamp(direction.length(),.12,length1+length2-.004);
    direction.normalize();const forward=point(0,0,1),bend=forward.clone().addScaledVector(direction,-forward.dot(direction)).normalize();
    const along=(length1*length1-length2*length2+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,length1*length1-along*along));
    const knee=hip.clone().addScaledVector(direction,along).addScaledVector(bend,height),ankle=hip.clone().addScaledVector(direction,distance);
    orientHunterBone(root,thigh,knee.clone().sub(hip),first);orientHunterBone(root,shin,ankle.clone().sub(knee),second);
    const targetRotation=root.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromAxisAngle(point(1,0,0),pitch));
    foot.quaternion.copy(shin.getWorldQuaternion(new T.Quaternion()).invert().multiply(targetRotation));foot.updateMatrixWorld(true);
  }
  function hunterGaitFoot(animal,side,phase,move,sprint,bob){
    const root=animal.model,stance=sprint?.38:.52,half=(sprint?2.55:1.75)*stance*.5;
    const gait=((phase/(Math.PI*2)+(side==='left'?0:.5))%1+1)%1;
    let forward,lift,toePitch;
    if(gait<stance){const t=gait/stance;forward=half*(1-2*t);lift=.012*Math.max(0,(t-.8)*5);toePitch=-.10*(1-smooth(0,.25,t))+.11*smooth(.76,1,t);}
    else{const t=(gait-stance)/(1-stance);forward=half*(-1+2*t*t*(3-2*t));lift=Math.sin(t*Math.PI)*(sprint?.22:.13);toePitch=-.22*Math.sin(t*Math.PI);}
    const target=hunterRest[side+'Foot'].clone();target.x=(side==='left'?1:-1)*(.18+.012*move);target.z+=move*forward;
    const atGround=root.localToWorld(point(target.x,0,target.z)),floor=V.walkFloor(atGround.x,atGround.z,animal.root.position.y),groundOffset=T.MathUtils.clamp(floor-animal.root.position.y,-.19,.19);
    target.y+=lift*move-bob+groundOffset;
    return {target,pitch:toePitch*move,stance:gait<stance||move<.02};
  }
  function poseHunter(animal,data){
    const root=animal.model,j=data.rig.joints,motion=animal.motion||{},mode=motion.mode||'ground',move=T.MathUtils.clamp(motion.move||0,0,1),phase=motion.phase||0,sprint=!!motion.sprint,wave=Math.cos(phase),walk=mode==='ground';
    for(const bone of data.rig.bones)bone.quaternion.identity();
    const bob=walk?root.position.y:0;
    j.pelvis.position.copy(hunterRest.pelvis);
    const feet={};
    if(walk){
      root.updateWorldMatrix(true,true);
      for(const side of ['left','right'])feet[side]=hunterGaitFoot(animal,side,phase,move,sprint,bob);
      const supporting=['left','right'].filter(side=>feet[side].stance);
      // 支撑脚决定髋部高度，跨步时降低骨盆，迈到身体下方时重新伸展膝关节。
      for(const side of supporting.length?supporting:[feet.left.target.y<feet.right.target.y?'left':'right']){
        const hip=hunterRest[side+'Thigh'],knee=hunterRest[side+'Shin'],ankle=hunterRest[side+'Foot'],target=feet[side].target;
        const reach=(hip.distanceTo(knee)+knee.distanceTo(ankle))*.98,horizontal=Math.hypot(target.x-hip.x,target.z-hip.z);
        const height=target.y+Math.sqrt(Math.max(.1,reach*reach-horizontal*horizontal));
        j.pelvis.position.y=Math.min(j.pelvis.position.y,Math.max(hunterRest.pelvis.y-.22,height));
      }
    }else if(mode==='ride')j.pelvis.position.y-=.1;
    j.pelvis.rotation.set(walk?move*(sprint?.055:.025):0,walk?wave*.032*move:0,walk?Math.sin(phase)*.035*move:0);
    j.spine.rotation.set(walk?move*(sprint?.09:.025):0,-j.pelvis.rotation.y*.70,-j.pelvis.rotation.z*.72);
    j.chest.rotation.y=walk?-wave*.034*move:0;j.head.rotation.set(walk?-j.spine.rotation.x*.55:0,-j.chest.rotation.y*.45,0);
    j.capeTop.rotation.set(.025+(walk?move*(sprint?.35:.20):mode==='ride'?.24:.08),wave*move*.04,Math.sin(phase)*move*.06);
    j.capeMid.rotation.set(walk?move*(.08+Math.sin(phase-.7)*.065):.03,0,Math.sin(phase-1)*move*.09);
    j.capeHem.rotation.set(walk?Math.cos(phase-1.4)*move*.12:0,0,Math.sin(phase-1.8)*move*.13);
    for(const [side,arm] of [['left',animal.la],['right',animal.ra]]){
      const sign=side==='left'?1:-1,upper=j[side+'UpperArm'],elbow=j[side+'Forearm'],hand=j[side+'Hand'];
      const naturalSwing=side==='left'?wave*move*(sprint?.68:.47):-wave*move*.18;
      const walkingFree=walk&&!motion.attacking&&!motion.aiming&&!(side==='left'&&motion.holdingLight);
      upper.rotation.set(walkingFree?(side==='left'?naturalSwing:(motion.armBaseX??-.18)+naturalSwing):arm.rotation.x,arm.rotation.y*.85,-sign*.22+arm.rotation.z*.48);
      const flex=motion.igniting?.70:side==='left'&&motion.holdingLight?.46:mode==='ride'?.48:mode==='climb'||mode==='rope'?.62:motion.aiming?.34:side==='left'?.20+Math.abs(wave)*move*.24:.25+(motion.attacking?.22:0);
      elbow.rotation.x=-flex;hand.rotation.x=flex*.30;
    }
    root.updateWorldMatrix(true,true);
    for(const side of ['left','right']){
      if(walk){
        const foot=feet[side];hunterLegIK(root,j,side,foot.target,foot.pitch);
      }else{
        const old=side==='left'?animal.ll:animal.rl,thigh=j[side+'Thigh'],shin=j[side+'Shin'],foot=j[side+'Foot'];
        thigh.rotation.copy(old.rotation);shin.rotation.x=mode==='ride'?.86:mode==='climb'||mode==='rope'?.82:mode==='swim'?.28+Math.abs(wave)*.33:.38;
        foot.rotation.x=-shin.rotation.x*.46;
      }
    }
    root.updateWorldMatrix(true,true);
  }

  function attachHunterVisuals(animal,data){
    // 高清骨骼运行期间让握柄、鞋靴及护腕精确跟随真实手掌和四肢，渲染结束后还原游戏原骨架。
    const j=data.rig.joints,attachments=[{node:animal.grip,bone:j.rightHand,offset:point(-.013,-.045,.022),anchor:point()}];
    if(animal.lightGripLeft)attachments.push({node:animal.lightGripLeft,bone:j.leftHand,offset:point(.013,-.045,.022),anchor:point()});if(animal.lightGripRight)attachments.push({node:animal.lightGripRight,bone:j.rightHand,offset:point(-.013,-.045,.022),anchor:point()});
    for(const [i,side] of ['left','right'].entries()){
      if(animal.hornBoots?.[i]?.visible)attachments.push({node:animal.hornBoots[i],bone:j[side+'Foot'],offset:point(0,.023,.025),anchor:point(0,-.60,.07)});
      if(animal.spineBracers?.[i]?.visible)attachments.push({node:animal.spineBracers[i],bone:j[side+'Forearm'],offset:hunterRest[side+'Hand'].clone().sub(hunterRest[side+'Forearm']).multiplyScalar(.52),anchor:point(0,-.40,0)});
    }
    data.retargeted=[];
    for(const item of attachments){const {node,bone,offset,anchor}=item;data.retargeted.push({node,position:node.position.clone(),rotation:node.quaternion.clone()});
      let rotation=bone.getWorldQuaternion(new T.Quaternion());
      if(node===animal.grip&&animal.motion?.aiming){rotation=node.getWorldQuaternion(new T.Quaternion());bone.quaternion.copy(bone.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(rotation));bone.updateMatrixWorld(true);}
      const worldPosition=bone.localToWorld(offset.clone()).sub(anchor.clone().applyQuaternion(rotation)),parent=node.parent;
      node.position.copy(parent.worldToLocal(worldPosition));node.quaternion.copy(parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(rotation));node.updateMatrixWorld(true);
      if(node===animal.grip)data.renderGrip={grip:node.getWorldPosition(point()).toArray(),palm:bone.localToWorld(offset.clone()).toArray()};
    }
  }

  function rigNodes(animal){
    return [animal.torso,animal.head,animal.jaw,animal.tail,...animal.legs.flatMap(leg=>[leg.upper,leg.lower,leg.foot]),...animal.parts.map(part=>part.node)];
  }
  function hunterMeshes(animal){
    const equipment=[animal.harness,animal.armor,animal.hornBoots,animal.spineBracers];
    const nodes=[animal.model,animal.la,animal.ra,animal.ll,animal.rl,animal.grip];
    return nodes.flatMap(node=>node.children.filter(mesh=>mesh.isMesh&&!equipment.includes(mesh)&&!mesh.userData.libraryModel&&mesh.visible));
  }
  function baseMeshes(animal,id){
    return id==='hunter'?hunterMeshes(animal):[...animal.bodyMeshes,...animal.legMeshes.flat()];
  }
  function relativeMatrix(root,node){return root.matrixWorld.clone().invert().multiply(node.matrixWorld);}
  function boundsOf(root,meshes){
    const box=new T.Box3();
    for(const mesh of meshes){
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      box.union(mesh.geometry.boundingBox.clone().applyMatrix4(relativeMatrix(root,mesh)));
    }
    return box;
  }
  function ownerIndex(nodes,mesh){
    for(let node=mesh.parent;node;node=node.parent){
      const index=nodes.indexOf(node);if(index!==-1)return index;
    }
    return 0;
  }
  // 每个物种单独标记真实的尾巴、角、背帆、甲壳或翼膜。
  // 坐标为资源网格包围盒内的归一化三维坐标，正 Z 面向头部。
  function partRegion(id,q){
    const {x,y,z}=q,a=Math.abs(x),side=x<0?0:1;
    switch(id){
      case 'rock':return z<-.43&&y>-.60?'tail':null;
      case 'horn':return y>.51&&z>.19?'part'+side:null;
      case 'croc':return y>.54&&a<.69&&z>-.28&&z<.34?'part'+(z>0?0:1):null;
      case 'groveApe':return a>.57&&y>.15&&z>-.24?'part'+side:null;
      case 'tuskBoar':return z>.73&&y<.15&&y>-.48&&a>.23?'part'+side:null;
      case 'riverSail':return y>.18&&z>-.63&&z<.34?'part'+(z<0?0:1):z<-.58&&y<.12?'tail':null;
      case 'lakeShell':return y>.22&&a>.32?'part'+side:null;
      case 'ridgeIbex':return y>.66&&z>.20?'part'+side:null;
      case 'sandScorpion':return y>.04&&z<.29||y>.45?'tail':z>.27&&a>.30?'part'+side:null;
      case 'emberDrake':return z<-.43&&y<.05?'tail':z>.49&&y>.02&&a>.32?'part'+side:null;
      case 'skywing':return a>.33&&y>-.41?'part'+side:z<-.47&&y<-.21?'tail':null;
      case 'abyssFin':return z<-.52?'tail':a>.48&&y<.10&&z>-.25?'part'+side:null;
      case 'reefCrab':return z>.37&&a>.31?'part'+side:null;
      case 'tideRay':return a>.34&&z>-.50?'part'+side:z<-.53?'tail':null;
      case 'deepWhale':return z<-.53?'tail':a>.33&&y<.1&&z>-.23?'part'+side:null;
      case 'trenchLamp':return z<-.61?'tail':a>.57&&z<.37&&y<.2?'part'+side:null;
      default:return null;
    }
  }

  function modelTemplate(id,source,species){
    if(id==='hunter')return hunterTemplate(source);
    if(templates.has(id))return templates.get(id);
    const dummy=new T.Group(),reference=V.buildBeast(dummy,species),root=reference.root;
    dummy.updateMatrixWorld(true);
    const nodes=rigNodes(reference),matrices=nodes.map(node=>relativeMatrix(root,node)),inverses=matrices.map(m=>m.clone().invert());
    const originals=baseMeshes(reference,id),target=boundsOf(root,originals),src=source.geometry.boundingBox;
    const rawSize=src.getSize(point()),rawCenter=src.getCenter(point()),targetSize=target.getSize(point()),targetCenter=target.getCenter(point());
    const fit=source.geometry.clone();
    // 翼龙素材原本直立，先向飞行方向俯身再进行尺寸适配，保留翼膜和颈部轮廓。
    if(id==='skywing')fit.rotateX(.67);
    fit.computeBoundingBox();const sourceSize=fit.boundingBox.getSize(point()),sourceCenter=fit.boundingBox.getCenter(point());
    // 巨兽按原实体尺寸和站立高度适配，保持现有伤害部位和动作。
    const scale=targetSize.divide(sourceSize);
    // 在实体尺寸与素材自身解剖比例之间做有限校正，避免长角、翼膜和鱼体被压扁。
    const uniform=Math.cbrt(scale.x*scale.y*scale.z);
    scale.lerp(point(uniform,uniform,uniform),species.mobility?.55:.36);
    if(species.mobility!=='dive')targetCenter.y=target.min.y+sourceSize.y*scale.y*.5;
    if(id==='croc')scale.x*=.88;
    const transform=new T.Matrix4().compose(targetCenter.clone().sub(sourceCenter.clone().multiply(scale)),new T.Quaternion(),scale);
    fit.applyMatrix4(transform);
    const raw=source.geometry.attributes.position,position=fit.attributes.position;
    const labels=new Array(raw.count),q=point(),p=point();
    for(let i=0;i<raw.count;i++){
      q.fromBufferAttribute(raw,i).sub(rawCenter).divide(rawSize).multiplyScalar(2);
      labels[i]=partRegion(id,q);
    }
    position.needsUpdate=true;

    const index=fit.index.array,groups=new Map([['body',[]]]);
    for(let i=0;i<index.length;i+=3){
      const a=labels[index[i]],b=labels[index[i+1]],c=labels[index[i+2]];
      const label=a&&(a===b||a===c)?a:b&&b===c?b:'body';
      const valid=label==='tail'?!!reference.species?.tailBreak:label?.startsWith('part')&&!!reference.parts?.[Number(label.slice(4))];
      const key=valid?label:'body';
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(index[i],index[i+1],index[i+2]);
    }
    for(const [key,indices] of [...groups])if(key!=='body'&&indices.length<90){
      groups.get('body').push(...indices);groups.delete(key);
    }

    const detached=new Map(),removed=new Set(),partMaterials=new Map();
    for(const [key,indices] of groups){
      if(key==='body')continue;
      const bone=key==='tail'?3:16+Number(key.slice(4));
      // 分离区域独立装配到对应关节，断裂后跟着正常的掉落实体移动。
      const geometry=fit.clone();geometry.setIndex(indices);geometry.applyMatrix4(inverses[bone]);
      geometry.computeBoundingSphere();detached.set(bone,geometry);removed.add(bone);
    }
    if(id==='frostBear'){
      // 北极熊素材闭嘴，给霜牙保留两颗独立的弯曲獠牙，位置从真实嘴部顶点求取。
      const ivory=new T.MeshStandardMaterial({color:0xe6ddbf,roughness:.62});
      for(let i=0;i<2;i++){
        const side=i?1:-1,bone=16+i,goal=point(side*.30,.05,.91),anchor=point();let nearest=Infinity;
        for(let j=0;j<raw.count;j++){
          q.fromBufferAttribute(raw,j).sub(rawCenter).divide(rawSize).multiplyScalar(2);
          const distance=q.distanceToSquared(goal);if(distance<nearest){nearest=distance;anchor.fromBufferAttribute(position,j);}
        }
        const tooth=new T.LatheGeometry([new T.Vector2(0,-1.06),new T.Vector2(.06,-.96),new T.Vector2(.14,-.64),new T.Vector2(.24,-.17),new T.Vector2(.25,0),new T.Vector2(0,.04)],12);
        const points=tooth.attributes.position;
        for(let j=0;j<points.count;j++){p.fromBufferAttribute(points,j);const bend=Math.max(0,-p.y)**2;p.z+=bend*.25;p.x+=side*bend*.06;points.setXYZ(j,p.x,p.y,p.z);}
        tooth.computeVertexNormals();tooth.translate(anchor.x,anchor.y+.09,anchor.z);tooth.applyMatrix4(inverses[bone]);detached.set(bone,tooth);removed.add(bone);partMaterials.set(bone,ivory);
      }
    }
    const boxes=nodes.map((node,i)=>boundsOf(root,originals.filter(mesh=>ownerIndex(nodes,mesh)===i)));
    const centers=boxes.map(box=>box.isEmpty()?point():box.getCenter(point()));
    const eligible=nodes.map((_,i)=>i).filter(i=>i<16&&!removed.has(i)&&!boxes[i].isEmpty());
    const skinIndex=new Uint16Array(position.count*4),skinWeight=new Float32Array(position.count*4);
    for(let i=0;i<position.count;i++){
      p.fromBufferAttribute(position,i);
      const scored=eligible.map(j=>{
          const distance=boxes[j].distanceToPoint(p),centerDistance=centers[j].distanceTo(p);
          const priority=j===0?1.12:j===2?1.22:1;
          const score=priority*(distance+.10+centerDistance*.23);
          return [j,score];
        }).sort((a,b)=>a[1]-b[1]).slice(0,4);
      const best=scored[0][1];
      let ranked=scored.map(([j,score])=>[j,Math.exp(-3.35*(score-best)/(Math.max(.55,sourceSize.length()*scale.y*.11)))]);
      ranked=ranked.sort((a,b)=>b[1]-a[1]).slice(0,4);
      const sum=ranked.reduce((value,pair)=>value+pair[1],0)||1;
      for(let j=0;j<ranked.length;j++){skinIndex[i*4+j]=ranked[j][0];skinWeight[i*4+j]=ranked[j][1]/sum;}
    }
    fit.setIndex(groups.get('body'));fit.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));fit.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));fit.computeBoundingSphere();
    const result={geometry:fit,material:source.material,inverses,detached,removed,partMaterials,triangles:source.triangles};templates.set(id,result);
    // 临时参考骨架只用于计算未动画的位置，不进入正式世界。
    reference.ring?.geometry.dispose();reference.ring?.material.dispose();reference.zone?.geometry.dispose();reference.zone?.material.dispose();
    return result;
  }
  function prepare(animal,id){
    const root=id==='hunter'?animal.model:animal.root;
    if(instances.has(root))return instances.get(root);
    const source=sources.get(id);if(!source)return null;
    const template=modelTemplate(id,source,animal.species),rig=id==='hunter'?makeHunterRig(root):null,bones=rig?rig.bones:rigNodes(animal);
    const skeleton=new T.Skeleton(bones,template.inverses.map(matrix=>matrix.clone()));
    const mesh=new T.SkinnedMesh(template.geometry,template.material);mesh.name='资源库高清蒙皮 '+id;mesh.userData.libraryModel=true;mesh.castShadow=true;mesh.receiveShadow=true;
    // 扩大静止姿态包围球，留足攻击和关节摆动空间，允许相机与阴影分别裁剪画面外网格。
    mesh.boundingSphere=template.geometry.boundingSphere.clone();mesh.boundingSphere.radius*=1.65;mesh.visible=false;root.add(mesh);mesh.bind(skeleton,new T.Matrix4());
    const parts=[];
    for(const [bone,geometry] of template.detached){
      const part=new T.Mesh(geometry,template.partMaterials.get(bone)||template.material);
      part.name='资源库高清断裂部位 '+id;part.userData.libraryModel=true;part.castShadow=true;part.receiveShadow=true;part.visible=false;bones[bone].add(part);parts.push(part);
    }
    // 资源库没有匹配的特殊器官时保留原有可破坏部位，保证攻击与战利品可辨识。
    const keep=new Set();
    if(id!=='hunter')for(const [i,part] of animal.parts.entries())if(!template.removed.has(16+i))for(const original of part.meshes)keep.add(original);
    const originals=baseMeshes(animal,id).filter(original=>!keep.has(original)&&!original.userData.libraryModel);
    const data={id,mesh,parts,originals,hidden:[],rig,retargeted:[],triangles:template.triangles,lastUsed:performance.now()};instances.set(root,data);return data;
  }
  function faunaTemplate(id,source){
    if(faunaTemplates.has(id))return faunaTemplates.get(id);
    const profile=faunaProfiles[id],geometry=source.geometry.clone(),box=geometry.boundingBox,size=box.getSize(point()),scale=profile.height/size.y;
    const centerZ=profile.centerZ??(profile.front[0][0]+profile.back[0][0])*.5;
    const origin=point(box.min.x+size.x*profile.center,box.min.y,box.min.z+size.z*centerZ);
    geometry.translate(-origin.x,-origin.y,-origin.z);geometry.scale(scale,scale,scale);
    const width=size.x*scale,height=profile.height,length=size.z*scale;
    const location=(x,y,z)=>point((x-profile.center)*width,y*height,(z-centerZ)*length);
    const definitions=[],legs=[],wings=[];
    const add=(name,parent,position)=>{definitions.push({name,parent,position});return definitions.length-1;};
    const body=add('body',-1,point());
    const neck=add('neck',body,location(profile.center,profile.neck[0][1],profile.neck[0][0]));
    const head=add('head',neck,location(profile.center,profile.neck[1][1],profile.neck[1][0]));
    const tail=add('tail',body,location(...profile.tail[0])),tailTip=add('tailTip',tail,location(...profile.tail[1]));
    const tailEnd=location(...profile.tail[2]);
    for(const [end,joints] of profile.bird?[['back',profile.back]]:[['back',profile.back],['front',profile.front]])for(const side of [-1,1]){
      const name=(side<0?'left':'right')+(end==='back'?'Hind':'Fore'),positions=joints.map(([z,y])=>location(profile.center+side*profile.spread,y,z));
      const upper=add(name+'Upper',body,positions[0]),lower=add(name+'Lower',upper,positions[1]),foot=add(name+'Foot',lower,positions[2]);
      legs.push({name,upper,lower,foot,positions,side,end});
    }
    if(profile.bird){
      for(const side of [-1,1]){const name=side<0?'left':'right',wing=add(name+'Wing',body,location(.5+side*.31,.535,.59)),tip=add(name+'WingTip',wing,location(.5+side*.33,.45,.27));wings.push({side,wing,tip});}
      // 羽毛法线比原始简洁贴图更明显，保留裸喙、眼睛和蹼的原始轮廓。
      source.material.normalScale.set(1.15,1.15);
    }
    const positions=geometry.attributes.position,skinIndex=new Uint16Array(positions.count*4),skinWeight=new Float32Array(positions.count*4),p=point();
    const lineDistance=(p,a,b)=>{const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z,dx=p.x-a.x,dy=p.y-a.y,dz=p.z-a.z,t=T.MathUtils.clamp((dx*x+dy*y+dz*z)/Math.max(.000001,x*x+y*y+z*z),0,1);return Math.hypot(dx-x*t,dy-y*t,dz-z*t);};
    const radius=Math.max(height*.055,width*(profile.bird?.16:.36)),tailRadius=Math.max(width*.25,height*.055),neckStart=definitions[neck].position,headStart=definitions[head].position,tailStart=definitions[tail].position,tailMiddle=definitions[tailTip].position;
    for(let i=0;i<positions.count;i++){
      p.fromBufferAttribute(positions,i);let closest=null,best=Infinity;
      for(const leg of legs){const [a,b,c]=leg.positions,d=Math.min(lineDistance(p,a,b),lineDistance(p,b,c));if(d<best){best=d;closest=leg;}}
      const [hip,knee,ankle]=closest.positions;
      const limb=profile.bird?Math.max(1-smooth(height*.13,height*.19,p.y),(1-smooth(height*.21,height*.31,p.y))*(1-smooth(radius,radius*1.6,best))):(1-smooth(hip.y-height*.15,hip.y+height*.07,p.y))*(1-smooth(radius*.85,radius*1.7,best));
      const lower=1-smooth(knee.y-height*.055,knee.y+height*.07,p.y),foot=1-smooth(ankle.y-height*.025,ankle.y+height*.065,p.y);
      const tailDistance=Math.min(lineDistance(p,tailStart,tailMiddle),lineDistance(p,tailMiddle,tailEnd));
      const rear=1-smooth(tailStart.z-length*.08,tailStart.z+length*.035,p.z),tailBlend=rear*(1-smooth(tailRadius,tailRadius*2.3,tailDistance));
      const endBlend=1-smooth(tailMiddle.z-length*.06,tailMiddle.z+length*.065,p.z);
      const neckBlend=profile.bird?smooth(height*.56,height*.74,p.y)*smooth((.58-centerZ)*length,(.72-centerZ)*length,p.z):smooth(neckStart.z-length*.11,neckStart.z+length*.12,p.z)*smooth(neckStart.y-height*.30,neckStart.y-height*.04,p.y);
      const antler=smooth(headStart.y+height*.10,headStart.y+height*.25,p.y)*smooth(neckStart.z-length*.14,neckStart.z,p.z);
      const headBlend=profile.bird?Math.max(smooth(height*.74,height*.86,p.y),smooth((.80-centerZ)*length,(.87-centerZ)*length,p.z)*smooth(height*.68,height*.76,p.y)):Math.max(smooth(headStart.z-length*.11,headStart.z+length*.09,p.z),antler);
      const unbound=1-limb,withoutTail=unbound*(1-tailBlend),front=profile.bird?neckBlend:Math.max(neckBlend,antler);
      const wing=wings.find(w=>w.side===(p.x<0?-1:1)),wingBlend=wing?smooth(width*.22,width*.40,Math.abs(p.x))*smooth(height*.31,height*.42,p.y)*(1-smooth(height*.60,height*.70,p.y))*(1-smooth((.60-centerZ)*length,(.73-centerZ)*length,p.z))*.92:0,wingTip=wing?1-smooth((.27-centerZ)*length,(.37-centerZ)*length,p.z):0;
      const torso=withoutTail*(1-front),candidates=[[closest.upper,limb*(1-lower)],[closest.lower,limb*lower*(1-foot)],[closest.foot,limb*lower*foot],[tail,unbound*tailBlend*(1-endBlend)],[tailTip,unbound*tailBlend*endBlend],[neck,withoutTail*front*(1-headBlend)],[head,withoutTail*front*headBlend],[body,torso*(1-wingBlend)]];
      if(wing)candidates.push([wing.wing,torso*wingBlend*(1-wingTip)],[wing.tip,torso*wingBlend*wingTip]);candidates.sort((a,b)=>b[1]-a[1]);candidates.length=4;
      const sum=candidates.reduce((total,pair)=>total+pair[1],0)||1;
      for(let j=0;j<candidates.length;j++){skinIndex[i*4+j]=candidates[j][0];skinWeight[i*4+j]=candidates[j][1]/sum;}
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndex,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeight,4));geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const template={id,geometry,material:source.material,variants:new Map(),definitions,legs,wings,height,length,profile,neck,head,tail,tailTip,triangles:source.triangles};faunaTemplates.set(id,template);return template;
  }
  function prepareFauna(animal,id){
    const root=faunaRoot(animal);if(faunaInstances.has(root))return faunaInstances.get(root);
    const template=faunaTemplate(id,sources.get(id)),bones=template.definitions.map(def=>{const bone=new T.Bone();bone.name=def.name;return bone;});
    for(const [i,def] of template.definitions.entries()){
      const parent=def.parent<0?root:bones[def.parent];bones[i].position.copy(def.position);if(def.parent>=0)bones[i].position.sub(template.definitions[def.parent].position);parent.add(bones[i]);
    }
    const inverses=template.definitions.map(def=>new T.Matrix4().makeTranslation(-def.position.x,-def.position.y,-def.position.z));
    const attachments=new Set([animal.petMark,animal.saddleVisual,animal.cargoVisual,...Object.values(animal.gearVisuals||{}).flat()]);
    const originals=[];root.traverse(node=>{if(!node.isMesh)return;for(let parent=node;parent&&parent!==root;parent=parent.parent)if(attachments.has(parent))return;originals.push(node);});
    const tint=faunaTints[faunaDefinition(animal).id];if(tint&&!template.variants.has(tint)){const material=surfaceDetail(template.material.clone(),id);material.color.setHex(tint);template.variants.set(tint,material);}
    const mesh=new T.SkinnedMesh(template.geometry,template.variants.get(tint)||template.material);mesh.name='写实野生动物 '+id;mesh.userData.libraryModel=true;mesh.castShadow=true;mesh.receiveShadow=true;mesh.boundingSphere=template.geometry.boundingSphere.clone();mesh.boundingSphere.radius*=1.3;mesh.visible=false;root.add(mesh);mesh.bind(new T.Skeleton(bones,inverses),new T.Matrix4());
    const data={id,mesh,bones,template,originals,hidden:[],active:false,lastUsed:performance.now()};faunaInstances.set(root,data);return data;
  }
  // 二连杆逆运动学：支撑脚沿地面向后滑动，摆动脚抬起向前，肘膝连续弯折。
  function poseFaunaLeg(data,leg,step,lift){
    const [hip,knee,ankle]=leg.positions,upper=data.bones[leg.upper],lower=data.bones[leg.lower],foot=data.bones[leg.foot];
    const a=Math.hypot(knee.y-hip.y,knee.z-hip.z),b=Math.hypot(ankle.y-knee.y,ankle.z-knee.z);
    const restUpper=Math.atan2(knee.z-hip.z,knee.y-hip.y),restLower=Math.atan2(ankle.z-knee.z,ankle.y-knee.y),restLine=Math.atan2(ankle.z-hip.z,ankle.y-hip.y);
    const wrap=angle=>Math.atan2(Math.sin(angle),Math.cos(angle));
    const originalBend=wrap(restUpper-restLine),side=Math.abs(originalBend)>.025?Math.sign(originalBend):leg.end==='front'?1:-1;
    const dy=ankle.y+lift-hip.y,dz=ankle.z+step-hip.z,angle=Math.atan2(dz,dy),distance=T.MathUtils.clamp(Math.hypot(dy,dz),Math.abs(a-b)+.0001,a+b-.0001);
    const solved=angle+side*Math.acos(T.MathUtils.clamp((a*a+distance*distance-b*b)/(2*a*distance),-1,1));
    const bend=Math.atan2(Math.sin(angle)*distance-Math.sin(solved)*a,Math.cos(angle)*distance-Math.cos(solved)*a);
    upper.rotation.x=wrap(solved-restUpper);lower.rotation.x=wrap(bend-restLower-upper.rotation.x);foot.rotation.x=-upper.rotation.x-lower.rotation.x;
  }
  function poseFauna(animal,data){
    const {template:t,bones}=data,phase=animal.phase||0,legacy=animal.kind==='prey',def=faunaDefinition(animal);
    const walking=animal.alive&&(legacy?data.lastPhase!==undefined&&phase!==data.lastPhase:['roaming','fleeing','hunting','wintering'].includes(animal.state));
    const swing=Math.abs(Math.sin(phase));if(legacy&&swing>.15)data.running=Math.abs(animal.legs[0].rotation.x)/swing>.43;
    const running=legacy?!!data.running:['fleeing','hunting'].includes(animal.state),feeding=animal.state==='feeding',sleeping=legacy?animal.tame?.sleep>0:animal.state==='hibernating',attacking=animal.state==='telegraph';
    data.lastPhase=phase;
    const swimming=t.profile.bird&&V.wetGround(animal.root.position.x,animal.root.position.z),stride=t.height*(t.profile.bird?(swimming?.095:running?.085:.065):running?.14:.09),lift=t.height*(t.profile.bird?.035:running?.085:.055),model=faunaRoot(animal),death=animal.alive?0:WildvaleVisuals.deathProgress(animal);
    if(t.profile.bird)bones[0].position.y=swimming?-t.height*.19:0;
    model.updateWorldMatrix(true,false);const modelScale=model.getWorldScale(point()).y;
    for(const leg of t.legs){
      const cycle=phase+(leg.side<0?0:Math.PI)+(leg.end==='front'?Math.PI*.8:0),uprightFore=t.profile.upright&&leg.end==='front';
      const step=walking?Math.cos(cycle)*stride:0,ankle=leg.positions[2];let groundOffset=0;
      if(animal.alive&&(def.motion==='land'||t.profile.bird&&!swimming)&&!uprightFore&&!sleeping){const worldFoot=model.localToWorld(ankle.clone().add(point(0,0,step)));groundOffset=T.MathUtils.clamp((V.height(worldFoot.x,worldFoot.z)+.04+ankle.y*modelScale-worldFoot.y)/modelScale,-t.height*.13,t.height*.13);}
      if(walking&&!uprightFore)poseFaunaLeg(data,leg,step,Math.max(0,Math.sin(cycle))*lift+groundOffset);
      else if(sleeping&&!uprightFore)poseFaunaLeg(data,leg,leg.end==='front'?t.height*.05:-t.height*.045,t.height*.12);
      else if(Math.abs(groundOffset)>.012)poseFaunaLeg(data,leg,0,groundOffset);
      else{bones[leg.upper].rotation.x=uprightFore&&walking?Math.sin(cycle)*.25:0;bones[leg.lower].rotation.x=uprightFore&&feeding?-.25:0;bones[leg.foot].rotation.x=0;}
      if(!animal.alive){bones[leg.upper].rotation.x=(leg.end==='front'?-1:1)*.58*death;bones[leg.lower].rotation.x=(leg.end==='front'?1:-1)*.46*death;}
    }
    bones[t.neck].rotation.set(feeding?t.profile.bird?.96+Math.sin(phase*.55)*.09:.39+Math.sin(phase*.55)*.045:attacking?.18:walking?Math.sin(phase*2)*.04:0,walking?Math.sin(phase*.5)*.035:0,0);
    bones[t.head].rotation.set(feeding?t.profile.bird?.44+Math.sin(phase*1.6)*.08:.24+Math.sin(phase*1.6)*.055:attacking?-.13:walking?Math.sin(phase*2+.8)*.055:0,feeding?Math.sin(phase*.4)*.075:0,0);
    for(const wing of t.wings){const flex=animal.alive&&!sleeping?walking?.045+Math.sin(phase+wing.side*.5)*.025:.018:0;bones[wing.wing].rotation.set(flex,0,wing.side*flex);bones[wing.tip].rotation.z=wing.side*flex*.65;}
    bones[t.tail].rotation.y=animal.alive&&!sleeping?Math.sin(phase*.72)*(walking?.23:.06):.05;bones[t.tailTip].rotation.y=animal.alive&&!sleeping?Math.sin(phase*.72-.6)*.18:0;
  }
  function setFauna(animal,active,id){
    const root=faunaRoot(animal);if(!root)return false;
    if(active&&!sources.has(id)){load(id);return false;}
    const data=active?prepareFauna(animal,id):faunaInstances.get(root);if(!data)return false;
    if(active){data.lastUsed=performance.now();sourceUsedAt.set(id,data.lastUsed);if(!data.active){data.hidden=data.originals.filter(mesh=>mesh.visible);for(const mesh of data.hidden)mesh.visible=false;}poseFauna(animal,data);}
    else{for(const mesh of data.hidden)mesh.visible=true;data.hidden=[];}
    data.active=active;data.mesh.visible=active;return true;
  }
  function faunaSnapshot(animal){
    const root=faunaRoot(animal),data=faunaInstances.get(root)||extendedInstances.get(root);if(!data)return null;
    const weights=data.mesh.geometry.attributes.skinWeight,indices=data.mesh.geometry.attributes.skinIndex,counts={};let error=0;
    for(let i=0;i<weights.count;i++){let strongest=0,sum=0;for(let j=0;j<4;j++){const weight=weights.getComponent(i,j);sum+=weight;if(weight>weights.getComponent(i,strongest))strongest=j;}error=Math.max(error,Math.abs(1-sum));const name=data.bones[indices.getComponent(i,strongest)].name;counts[name]=(counts[name]||0)+1;}
    return {source:data.id,triangles:data.template.triangles,joints:data.bones.map(bone=>({name:bone.name,rotation:bone.rotation.toArray().slice(0,3)})),weights:counts,weightError:error,bird:Boolean(data.template.profile?.bird),bodyOffset:data.bones[0].position.y,normalMap:Boolean(data.mesh.material.normalMap),textureSize:data.mesh.material.map?.image?.width||0};
  }
  function extendedTemplate(id,style){
    const key=id+'/'+style;if(extendedTemplates.has(key))return extendedTemplates.get(key);
    const source=sources.get(id),geometry=source.geometry.clone();
    if(id==='blue-and-gold-macaw'){
      // 静态展示模型自带白色栖杆，删除栖杆区域以免动物飞行时携带道具。
      const p=geometry.attributes.position,index=geometry.index,kept=[],bounds=new T.Box3(),v=point();
      for(let i=0;i<index.count;i+=3){const triangle=[index.getX(i),index.getX(i+1),index.getX(i+2)];const perch=triangle.every(n=>p.getY(n)>=.015&&p.getY(n)<=.19&&p.getZ(n)>=.15&&p.getZ(n)<=.31);if(!perch){kept.push(...triangle);for(const n of triangle)bounds.expandByPoint(v.fromBufferAttribute(p,n));}}
      geometry.setIndex(kept);geometry.boundingBox=bounds;
    }
    // 库中的蜻蜓与蛾以垂直展示姿势提供，转换成飞行平面。
    if(id==='blue-dragonfly'||id==='atlas-moth')geometry.rotateX(Math.PI/2);
    const size=geometry.boundingBox.getSize(point()),center=geometry.boundingBox.getCenter(point());
    geometry.translate(-center.x,-center.y,-center.z);
    const definitions=[{name:'body',parent:-1,position:point()}];
    const add=(name,parent,x,y,z)=>definitions.push({name,parent,position:point(x*size.x,y*size.y,z*size.z)});
    if(style==='limb'||style==='frog'){
      const many=['blue-crab','american-lobster','sandScorpion','brown-tarantula','jewel-beetle'].includes(id),pairs=many?(id==='jewel-beetle'?3:4):2;
      const limbPairs=[];for(let row=0;row<pairs;row++)for(const side of [-1,1]){const z=T.MathUtils.lerp(-.30,.30,row/(pairs-1)),base=definitions.length;
        const name=`${side<0?'left':'right'}Leg${row+1}`;add(name,0,side*.16,-.05,z);add(name+'Knee',base,side*.32,-.25,z);add(name+'Foot',base+1,side*.45,-.43,z+.035);limbPairs.push({base,side,z});}
      const headIndex=definitions.length;add('head',0,0,.06,.33);
      if(id==='sandScorpion'){const start=definitions.length;add('tailBase',0,0,.02,-.24);add('tailMid',start,0,.25,-.36);add('tailTip',start+1,0,.43,-.25);}
      if(many){for(const side of [-1,1]){const start=definitions.length;add(`${side<0?'left':'right'}Claw`,0,side*.20,-.09,.37);add(`${side<0?'left':'right'}ClawTip`,start,side*.33,-.13,.45);}}
      geometry.userData.limbPairs=limbPairs;geometry.userData.headIndex=headIndex;
    }else if(style==='wing'||style==='biped'){
      const wing=style==='wing';
      for(const side of [-1,1]){
        const prefix=side<0?'left':'right';
        add(prefix+(wing?'Wing':'Limb'),0,side*.15,style==='biped'?-.05:0,.02);
        add(prefix+(wing?'WingTip':'Joint'),definitions.length-1,side*.33,style==='biped'?-.29:-.05,-.06);
      }
      add('head',0,0,.06,.27);
    }else if(style==='soft'){
      for(let i=0;i<8;i++){const angle=i*Math.PI/4,base=definitions.length;add('arm'+i,0,Math.cos(angle)*.14,-.12,Math.sin(angle)*.14);add('arm'+i+'Mid',base,Math.cos(angle)*.28,-.29,Math.sin(angle)*.28);add('arm'+i+'Tip',base+1,Math.cos(angle)*.43,-.43,Math.sin(angle)*.43);}
    }else{
      add('tailBase',0,0,0,-.10);add('tailMid',1,0,0,-.27);add('tailTip',2,0,0,-.40);add('head',0,0,0,.26);
      if(style==='fish'||style==='dolphin'){add('leftFin',0,-.18,-.07,.03);add('rightFin',0,.18,-.07,.03);}
    }
    const vertices=geometry.attributes.position,indices=new Uint16Array(vertices.count*4),weights=new Float32Array(vertices.count*4);
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i)/size.x,y=vertices.getY(i)/size.y,z=vertices.getZ(i)/size.z,side=x<0?1:3;let w;
      if(style==='limb'||style==='frog'){
        const limbs=geometry.userData.limbPairs,limb=limbs.filter(item=>item.side===Math.sign(x||1)).sort((a,b)=>Math.abs(a.z-z)-Math.abs(b.z-z))[0];
        const influence=smooth(.12,.30,Math.abs(x))*(1-smooth(.04,.28,y)),knee=smooth(.22,.40,Math.abs(x)),foot=smooth(.35,.49,Math.abs(x))*smooth(.16,.40,-y),head=smooth(.25,.46,z)*(1-influence);
        w=[[0,1-influence-head],[limb.base,influence*(1-knee)],[limb.base+1,influence*knee*(1-foot)],[limb.base+2,influence*knee*foot],[geometry.userData.headIndex,head]];
        const special=definitions.findIndex(def=>def.name==='tailBase');if(special>0&&z<-.23&&y>-.02){const rear=smooth(.23,.48,-z),tip=smooth(.07,.36,y);w=[[0,1-rear],[special,rear*(1-tip)],[special+1,rear*tip*.65],[special+2,rear*tip*.35]];}
        else if(z>.31&&Math.abs(x)>.18){const claw=definitions.findIndex(def=>def.name===(x<0?'leftClaw':'rightClaw'));if(claw>0){const grip=smooth(.31,.50,z)*smooth(.18,.38,Math.abs(x));w=[[0,1-grip],[claw,grip*(1-knee)],[claw+1,grip*knee]];}}
        w=w.sort((a,b)=>b[1]-a[1]).slice(0,4);
      }else if(style==='wing'||style==='biped'){
        const influence=style==='biped'?1-smooth(-.15,.04,y):smooth(.12,.30,Math.abs(x))*(style==='wing'?1:1-smooth(.02,.24,y));
        const distal=style==='biped'?1-smooth(-.34,-.15,y):smooth(.29,.46,Math.abs(x)),head=smooth(.18,.45,z)*(1-influence);
        w=[[0,1-influence-head],[side,influence*(1-distal)],[side+1,influence*distal],[5,head]];
      }else if(style==='soft'){
        const angle=(Math.atan2(z,x)+Math.PI*2)%(Math.PI*2),sector=angle/(Math.PI/4),index=Math.floor(sector),blend=sector-index,amount=Math.max(smooth(.13,.38,Math.hypot(x,z)),1-smooth(-.43,-.10,y));
        const arm=(index+(blend>.5?1:0))%8,along=Math.max(Math.hypot(x,z),-y),middle=smooth(.14,.35,along),tip=smooth(.32,.49,along),base=1+arm*3;
        w=[[0,1-amount],[base,amount*(1-middle)],[base+1,amount*middle*(1-tip)],[base+2,amount*middle*tip]];
      }else{
        const rear=1-smooth(-.19,.025,z),mid=1-smooth(-.33,-.14,z),tip=1-smooth(-.46,-.30,z),head=smooth(.20,.45,z);
        const fin=definitions.length>5?smooth(.18,.43,Math.abs(x))*(1-smooth(.11,.29,Math.abs(z))):0;
        w=[[0,(1-rear-head)*(1-fin)],[1,rear*(1-mid)*(1-fin)],[2,rear*mid*(1-tip)*(1-fin)],[3,rear*mid*tip*(1-fin)],[4,head*(1-fin)],[x<0?5:6,fin]].sort((a,b)=>b[1]-a[1]).slice(0,4);
      }
      const total=w.reduce((sum,item)=>sum+item[1],0)||1;for(let j=0;j<w.length;j++){indices[i*4+j]=w[j][0];weights[i*4+j]=w[j][1]/total;}
    }
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const template={id,style,size,geometry,definitions,material:source.material,variants:new Map(),triangles:geometry.index.count/3};extendedTemplates.set(key,template);return template;
  }
  function prepareExtended(animal,id,style){
    const root=faunaRoot(animal);if(extendedInstances.has(root))return extendedInstances.get(root);
    const template=extendedTemplate(id,style),originals=[],bounds=new T.Box3(),local=new T.Matrix4();root.updateWorldMatrix(true,true);const inverse=root.matrixWorld.clone().invert();
    root.traverse(node=>{if(!node.isMesh||node.userData.libraryModel)return;originals.push(node);node.geometry.computeBoundingBox();local.multiplyMatrices(inverse,node.matrixWorld);bounds.union(node.geometry.boundingBox.clone().applyMatrix4(local));});
    const group=new T.Group(),targetSize=bounds.getSize(point()),scale=Math.max(targetSize.x,targetSize.y,targetSize.z)/Math.max(template.size.x,template.size.y,template.size.z);
    group.position.copy(bounds.getCenter(point()));group.scale.setScalar(scale);
    const grounded=animal.def?animal.def.motion!=='fly'&&animal.def.motion!=='swim':!['bat','stalactiteBat','lanternMoth','fish','caveEel'].includes(animal.type);
    if(grounded)group.position.y=bounds.min.y+template.size.y*scale*.5;
    const bones=template.definitions.map(def=>{const bone=new T.Bone();bone.name=def.name;return bone;});
    for(const [i,def] of template.definitions.entries()){bones[i].position.copy(def.position);if(def.parent<0)group.add(bones[i]);else{bones[i].position.sub(template.definitions[def.parent].position);bones[def.parent].add(bones[i]);}}
    const tint=extendedTints[animal.def?.id||animal.type];if(tint&&!template.variants.has(tint)){const material=surfaceDetail(template.material.clone(),id);material.color.setHex(tint);template.variants.set(tint,material);}
    const mesh=new T.SkinnedMesh(template.geometry,template.variants.get(tint)||template.material);mesh.name='写实生态动物 '+id;mesh.userData.libraryModel=true;mesh.castShadow=true;mesh.receiveShadow=true;mesh.boundingSphere=template.geometry.boundingSphere.clone();mesh.boundingSphere.radius*=1.5;group.add(mesh);
    const inverses=template.definitions.map(def=>new T.Matrix4().makeTranslation(-def.position.x,-def.position.y,-def.position.z));mesh.bind(new T.Skeleton(bones,inverses),new T.Matrix4());
    root.add(group);group.visible=false;
    const data={id,group,mesh,bones,template,originals,hidden:[],lastUsed:performance.now()};extendedInstances.set(root,data);return data;
  }
  function poseExtended(animal,data){
    const {style}=data.template,bones=data.bones,phase=animal.phase||0,state=animal.state,alive=animal.alive,walking=alive&&['roaming','fleeing','hunting','wintering','patrol','chasing'].includes(state),feeding=state==='feeding',attacking=state==='telegraph'||state==='attacking';
    for(const bone of bones)bone.rotation.set(0,0,0);
    if(!alive)return;
    if(style==='limb'||style==='frog'){
      const limbs=data.template.geometry.userData.limbPairs;
      for(const leg of limbs){const stride=Math.sin(phase+leg.z*5+(leg.side>0?Math.PI:0)),lift=Math.max(0,Math.cos(phase+leg.z*5+(leg.side>0?Math.PI:0)));const amplitude=walking?(state==='fleeing'?.48:.30):0;
        bones[leg.base].rotation.y=leg.side*stride*amplitude;bones[leg.base].rotation.z=leg.side*lift*amplitude*.6;bones[leg.base+1].rotation.z=-leg.side*lift*amplitude*.9;bones[leg.base+2].rotation.x=lift*amplitude*.44;
        if(style==='frog'){bones[leg.base].rotation.x=stride*amplitude*1.5;bones[leg.base+1].rotation.x=-lift*amplitude*1.8;}}
      bones[data.template.geometry.userData.headIndex].rotation.x=feeding?.33:attacking?-.21:0;
      for(const bone of bones){if(bone.name.includes('Claw'))bone.rotation.y=(bone.name.startsWith('left')?-1:1)*(attacking?-.55:feeding?.25:Math.sin(phase*.45)*.09);else if(bone.name.startsWith('tail'))bone.rotation.x=attacking?-.43:Math.sin(phase*.48)*.08;}
    }else if(style==='wing'||style==='biped'){
      const resting=['resting','hibernating','sleeping','sedated'].includes(state),flying=style==='wing'&&animal.def?.motion!=='land'&&!resting,gliding=flying&&['flying-bald-eagle','flying-red-tailed-hawk','common-raven','seagull'].includes(data.id)&&Math.sin(phase*.17)>.35,amplitude=flying?(gliding?.055:data.id==='blue-dragonfly'?.21:.43):walking?.28:0;
      for(const [index,sign] of [[1,-1],[3,1]]){
        const wave=Math.sin(phase+(flying?0:sign===1?Math.PI:0));
        if(flying){bones[index].rotation.z=sign*wave*amplitude;bones[index+1].rotation.z=sign*Math.sin(phase-.5)*amplitude*.55;}else if(style==='wing'&&resting){bones[index].rotation.z=sign*.28;bones[index+1].rotation.y=sign*.32;}
        else{bones[index].rotation.x=wave*amplitude;bones[index+1].rotation.x=-Math.max(0,wave)*amplitude*.8;}
      }
      bones[5].rotation.x=feeding?.24:attacking?-.12:0;
    }else if(style==='soft'){
      for(let i=0;i<8;i++){const angle=i*Math.PI/4,base=1+i*3,wave=Math.sin(phase*.55+i*.65),a=attacking?.35:walking?.22:.075;for(let j=0;j<3;j++){const bend=wave*a*(1+j*.28);bones[base+j].rotation.x=Math.cos(angle)*bend;bones[base+j].rotation.z=-Math.sin(angle)*bend;}}
    }else{
      for(let i=1;i<=3;i++)bones[i].rotation[style==='dolphin'?'x':'y']=Math.sin(phase-i*.7)*(style==='snake'?.27:.18)*(walking?1:.27);
      bones[4].rotation.x=feeding?.15:0;
      if(bones.length>5)for(const [index,sign] of [[5,-1],[6,1]]){bones[index].rotation.z=sign*Math.sin(phase*.8)*.13;bones[index].rotation.y=sign*(attacking?.18:.04);}
    }
  }
  function setExtended(animal,active,[id,style]){
    const root=faunaRoot(animal);if(!root)return false;
    if(active&&!sources.has(id)){load(id);return false;}
    const data=active?prepareExtended(animal,id,style):extendedInstances.get(root);if(!data)return false;
    if(active){data.lastUsed=performance.now();sourceUsedAt.set(id,data.lastUsed);if(!data.group.visible){data.hidden=data.originals.filter(mesh=>mesh.visible);for(const mesh of data.hidden)mesh.visible=false;}poseExtended(animal,data);}
    else{for(const mesh of data.hidden)mesh.visible=true;data.hidden=[];}
    data.group.visible=active;return true;
  }
  function set(animal,active){
    const extended=extendedSource(animal);if(extended&&faunaRoot(animal))return setExtended(animal,active,extended);
    const faunaId=faunaSource(faunaDefinition(animal));if(faunaId&&faunaRoot(animal))return setFauna(animal,active,faunaId);
    const id=modelId(animal);if(!id)return false;
    const root=id==='hunter'?animal.model:animal.root;
    if(active&&!sources.has(id)){load(id);return false;}
    const data=active?prepare(animal,id):instances.get(root);
    if(!data)return false;
    function restoreAttachments(){for(const attachment of data.retargeted){attachment.node.position.copy(attachment.position);attachment.node.quaternion.copy(attachment.rotation);attachment.node.updateMatrixWorld(true);}data.retargeted=[];}
    if(active){
      data.lastUsed=performance.now();sourceUsedAt.set(id,data.lastUsed);
      if(!data.active){data.hidden=[];for(const original of data.originals)if(original.visible){original.visible=false;data.hidden.push(original);}}
      if(data.rig){restoreAttachments();poseHunter(animal,data);attachHunterVisuals(animal,data);}
    }else{
      for(const original of data.hidden)original.visible=true;data.hidden=[];
      restoreAttachments();
    }
    data.active=active;data.mesh.visible=active;for(const part of data.parts)part.visible=active;
    return true;
  }
  function hunterSnapshot(animal){
    const root=animal.model,data=instances.get(root);if(!data?.rig)return null;
    root.updateWorldMatrix(true,true);data.mesh.updateMatrixWorld(true);data.mesh.skeleton.update();
    const joints=Object.fromEntries(Object.entries(data.rig.joints).map(([name,bone])=>[name,root.worldToLocal(bone.getWorldPosition(point())).toArray()]));
    const position=data.mesh.geometry.attributes.position,weights=data.mesh.geometry.attributes.skinWeight,indices=data.mesh.geometry.attributes.skinIndex,dominant={},soles={left:Infinity,right:Infinity};
    for(let i=0;i<position.count;i++){
      const entries=[0,1,2,3].map(n=>[indices.getComponent(i,n),weights.getComponent(i,n)]).sort((a,b)=>b[1]-a[1]);const name=data.rig.bones[entries[0][0]].name;dominant[name]=(dominant[name]||0)+1;
      if((name==='leftFoot'||name==='rightFoot')&&entries[0][1]>.65){const vertex=point().fromBufferAttribute(position,i);data.mesh.applyBoneTransform(i,vertex);data.mesh.localToWorld(vertex);const floor=V.walkFloor(vertex.x,vertex.z,animal.root.position.y),side=name==='leftFoot'?'left':'right';soles[side]=Math.min(soles[side],vertex.y-floor);}
    }
    return {jointCount:data.rig.bones.length,joints,dominant,soles,grip:data.renderGrip};
  }
  // 附近的模型才保留蒙皮实例，离开后释放骨骼纹理，资源文件仍由浏览器缓存。
  function prune(){
    const now=performance.now();if(now<nextPrune)return;nextPrune=now+5000;
    for(const [root,data] of instances)if(now-data.lastUsed>(WildvaleVisuals.touchDevice?15000:45000)){
      data.mesh.removeFromParent();for(const part of data.parts)part.removeFromParent();data.rig?.bones[0].removeFromParent();data.mesh.skeleton.dispose();instances.delete(root);
    }
    for(const [root,data] of faunaInstances)if(now-data.lastUsed>(WildvaleVisuals.touchDevice?15000:45000)){
      data.mesh.removeFromParent();data.bones[0].removeFromParent();data.mesh.skeleton.dispose();faunaInstances.delete(root);
    }
    for(const [root,data] of extendedInstances)if(now-data.lastUsed>(WildvaleVisuals.touchDevice?15000:45000)){
      data.group.removeFromParent();data.mesh.skeleton.dispose();extendedInstances.delete(root);
    }
    if(!WildvaleVisuals.touchDevice||sources.size<=8)return;
    // 玩家和仍有实例的物种保留在内存，久未遇见的模型从显存释放，返回时直接用网页缓存。
    const active=new Set([...instances.values(),...faunaInstances.values(),...extendedInstances.values()].map(data=>data.id));
    const stale=[...sourceUsedAt].filter(([id,used])=>id!=='hunter'&&!active.has(id)&&now-used>90000).sort((a,b)=>a[1]-b[1]);
    for(const [id] of stale){
      if(sources.size<=8)break;
      const source=sources.get(id),template=templates.get(id);if(!source)continue;
      const geometries=new Set([source.geometry,template?.geometry,faunaTemplates.get(id)?.geometry,...(template?.detached.values()||[])]);for(const geometry of geometries)geometry?.dispose();
      for(const material of new Set([source.material,...(template?.partMaterials.values()||[])])){for(const texture of new Set([material.map,material.normalMap,material.roughnessMap,material.metalnessMap]))texture?.dispose();material.dispose();}
      for(const material of faunaTemplates.get(id)?.variants.values()||[])material.dispose();
      for(const [key,item] of extendedTemplates)if(item.id===id){item.geometry.dispose();for(const material of item.variants.values())material.dispose();extendedTemplates.delete(key);}
      sources.delete(id);templates.delete(id);faunaTemplates.delete(id);sourceUsedAt.delete(id);
    }
  }

  const animalSource=animal=>extendedSource(animal)?.[0]||faunaSource(faunaDefinition(animal))||modelId(animal);
  window.WildvaleLibrary={preload:async()=>{const model=await load('hunter',true);if(location.protocol!=='file:'&&!model)throw new Error('猎人高清模型未下载完成');load("mallard-duck");return [model];},loadAll:()=>Promise.all(ids.map(id=>load(id,true))),set,prune,hunterSnapshot,faunaSnapshot,preloadFauna:def=>{const id=animalSource({def});return id?load(id,true):Promise.resolve(null);},preloadAnimal:animal=>{const id=animalSource(animal);return id?load(id,true):Promise.resolve(null);},animalSource,loadStaticModel:id=>readSource(id),
    snapshot:()=>({loaded:[...sources.keys()].filter(id=>ids.includes(id)),available:ids.length,faunaLoaded:[...sources.keys()].filter(id=>Object.hasOwn(faunaProfiles,id)),faunaAvailable:Object.keys(faunaProfiles).length,triangles:Object.fromEntries([...sources].map(([id,s])=>[id,s.triangles]))})};
})();

