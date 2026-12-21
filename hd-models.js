/* 高清资源库模型：读取带内嵌贴图的 GLB，蒙皮和可分离部位沿用游戏骨架。 */
(() => {
  'use strict';
  const T=THREE,V=window.Valley;
  const version=new URL(document.currentScript.src).search;
  const ids=['hunter','rock','horn','croc','groveApe','tuskBoar','riverSail','lakeShell','ridgeIbex','sandScorpion','emberDrake','frostBear','skywing','abyssFin','reefCrab','tideRay','deepWhale','trenchLamp'];
  const sources=new Map(),pending=new Map(),retryAfter=new Map(),templates=new Map(),instances=new Map();
  let nextPrune=0;
  const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
  const modelId=animal=>animal.grip&&animal.model?'hunter':ids.includes(animal.species?.id)?animal.species.id:null;
  const components={SCALAR:1,VEC2:2,VEC3:3},arrays={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};

  // 资源库提供单个未压缩网格和内嵌 JPEG PBR 贴图，直接解析 GLB 2.0。
  async function readSource(id){
    const url=new URL('hd-models/'+id+'.glb'+version,location.href);
    // 已缓存的模型优先直接读取，首次访问时再通过正常网络及 Service Worker 获取。
    let response;
    if(window.caches)try{response=await caches.match(url.href);}catch(_){/* 隐私模式可能禁用 Cache Storage。 */}
    if(!response)response=await fetch(url.href);
    if(!response.ok)throw new Error('模型下载失败 '+id+' '+response.status);
    const buffer=await response.arrayBuffer(),header=new DataView(buffer);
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
        const tex=await new T.TextureLoader().loadAsync(url);tex.flipY=false;tex.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;tex.anisotropy=4;tex.wrapS=tex.wrapT=T.RepeatWrapping;return tex;
      }finally{URL.revokeObjectURL(url);}
    }
    const primitive=doc.meshes[0].primitives[0],m=doc.materials[primitive.material],pbr=m.pbrMetallicRoughness;
    const [color,surface,normal]=await Promise.all([texture(pbr.baseColorTexture.index,true),texture(pbr.metallicRoughnessTexture.index,false),texture(m.normalTexture.index,false)]);
    const material=new T.MeshStandardMaterial({map:color,roughnessMap:surface,metalnessMap:surface,normalMap:normal,normalScale:new T.Vector2(.85,.85),roughness:pbr.roughnessFactor??1,metalness:pbr.metallicFactor??1,side:T.DoubleSide});
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',accessor(primitive.attributes.POSITION));geometry.setAttribute('normal',accessor(primitive.attributes.NORMAL));geometry.setAttribute('uv',accessor(primitive.attributes.TEXCOORD_0));geometry.setIndex(accessor(primitive.indices));geometry.computeBoundingBox();
    return {geometry,material,triangles:geometry.index.count/3};
  }
  function load(id,force=false){
    if(location.protocol==='file:')return Promise.resolve(null);
    if(sources.has(id))return Promise.resolve(sources.get(id));
    if(!force&&(retryAfter.get(id)||0)>performance.now())return Promise.resolve(null);
    if(!pending.has(id)){
      const job=readSource(id).then(source=>{sources.set(id,source);retryAfter.delete(id);return source;}).catch(error=>{console.warn('高清资源库：'+id+' '+error.message);retryAfter.set(id,performance.now()+20000);return null;}).finally(()=>pending.delete(id));
      pending.set(id,job);
    }
    return pending.get(id);
  }

  function rigNodes(animal,id){
    return id==='hunter'?[animal.model,animal.la,animal.ra,animal.ll,animal.rl]:[animal.torso,animal.head,animal.jaw,animal.tail,...animal.legs.flatMap(leg=>[leg.upper,leg.lower,leg.foot]),...animal.parts.map(part=>part.node)];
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
    if(templates.has(id))return templates.get(id);
    const dummy=new T.Group(),reference=id==='hunter'?V.buildHunter(dummy):V.buildBeast(dummy,species),root=id==='hunter'?reference.model:reference.root;
    dummy.updateMatrixWorld(true);
    const nodes=rigNodes(reference,id),matrices=nodes.map(node=>relativeMatrix(root,node)),inverses=matrices.map(m=>m.clone().invert());
    const originals=baseMeshes(reference,id),target=boundsOf(root,originals),src=source.geometry.boundingBox;
    const rawSize=src.getSize(point()),rawCenter=src.getCenter(point()),targetSize=target.getSize(point()),targetCenter=target.getCenter(point());
    const fit=source.geometry.clone();
    // 翼龙素材原本直立，先向飞行方向俯身再进行尺寸适配，保留翼膜和颈部轮廓。
    if(id==='skywing')fit.rotateX(.67);
    fit.computeBoundingBox();const sourceSize=fit.boundingBox.getSize(point()),sourceCenter=fit.boundingBox.getCenter(point());
    // 人物保留自由握持点；其余模型按原巨兽尺寸和站立高度进行适配。
    const scale=targetSize.divide(sourceSize);
    if(id==='hunter'){scale.set(.83,.99,.94);targetCenter.set(0,.98,0);}
    else{
      // 在实体尺寸与素材自身解剖比例之间做有限校正，避免长角、翼膜和鱼体被压扁。
      const uniform=Math.cbrt(scale.x*scale.y*scale.z);
      scale.lerp(point(uniform,uniform,uniform),species.mobility?.55:.36);
      if(species.mobility!=='dive')targetCenter.y=target.min.y+sourceSize.y*scale.y*.5;
    }
    if(id==='croc')scale.x*=.88;
    const transform=new T.Matrix4().compose(targetCenter.clone().sub(sourceCenter.clone().multiply(scale)),new T.Quaternion(),scale);
    fit.applyMatrix4(transform);
    const raw=source.geometry.attributes.position,position=fit.attributes.position;
    const labels=new Array(raw.count),q=point(),p=point();
    for(let i=0;i<raw.count;i++){
      q.fromBufferAttribute(raw,i).sub(rawCenter).divide(rawSize).multiplyScalar(2);
      labels[i]=partRegion(id,q);
      if(id==='hunter'){
        // 自然垂臂的素材在前臂附近逐渐向游戏握持点靠拢，避免武器悬空。
        p.fromBufferAttribute(position,i);
        const hand=smooth(.26,.48,Math.abs(p.x))*(1-smooth(1.06,1.53,p.y));
        if(p.y>.78&&p.y<1.55)p.x=T.MathUtils.lerp(p.x,Math.sign(p.x)*.38,hand*.65);
        position.setXYZ(i,p.x,p.y,p.z);
      }
    }
    position.needsUpdate=true;
    if(id==='hunter')fit.computeVertexNormals();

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
      let ranked;
      if(id==='hunter'){
        const a=Math.abs(p.x),shoulder=smooth(.19,.39,a)*smooth(.75,1.04,p.y)*(1-smooth(1.47,1.69,p.y));
        const leg=1-smooth(.67,.94,p.y),armIndex=p.x>0?1:2,legIndex=p.x>0?3:4;
        ranked=[[0,Math.max(0,1-shoulder-leg)],[armIndex,shoulder],[legIndex,leg]];
      }else{
        const scored=eligible.map(j=>{
          const distance=boxes[j].distanceToPoint(p),centerDistance=centers[j].distanceTo(p);
          const priority=j===0?1.12:j===2?1.22:1;
          const score=priority*(distance+.10+centerDistance*.23);
          return [j,score];
        }).sort((a,b)=>a[1]-b[1]).slice(0,4);
        const best=scored[0][1];
        ranked=scored.map(([j,score])=>[j,Math.exp(-3.35*(score-best)/(Math.max(.55,sourceSize.length()*scale.y*.11)))]);
      }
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
    const template=modelTemplate(id,source,animal.species),bones=rigNodes(animal,id);
    const skeleton=new T.Skeleton(bones,template.inverses.map(matrix=>matrix.clone()));
    const mesh=new T.SkinnedMesh(template.geometry,template.material);mesh.name='资源库高清蒙皮 '+id;mesh.userData.libraryModel=true;mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.visible=false;root.add(mesh);mesh.bind(skeleton,new T.Matrix4());
    const parts=[];
    for(const [bone,geometry] of template.detached){
      const part=new T.Mesh(geometry,template.partMaterials.get(bone)||template.material);
      part.name='资源库高清断裂部位 '+id;part.userData.libraryModel=true;part.castShadow=true;part.receiveShadow=true;part.visible=false;bones[bone].add(part);parts.push(part);
    }
    // 资源库没有匹配的特殊器官时保留原有可破坏部位，保证攻击与战利品可辨识。
    const keep=new Set();
    if(id!=='hunter')for(const [i,part] of animal.parts.entries())if(!template.removed.has(16+i))for(const original of part.meshes)keep.add(original);
    const originals=baseMeshes(animal,id).filter(original=>!keep.has(original)&&!original.userData.libraryModel);
    const data={mesh,parts,originals,hidden:[],triangles:template.triangles,lastUsed:performance.now()};instances.set(root,data);return data;
  }
  function set(animal,active){
    const id=modelId(animal);if(!id)return false;
    const root=id==='hunter'?animal.model:animal.root;
    if(active&&!sources.has(id)){load(id);return false;}
    const data=active?prepare(animal,id):instances.get(root);
    if(!data)return false;
    if(active){
      data.lastUsed=performance.now();
      data.hidden=[];
      for(const original of data.originals)if(original.visible){original.visible=false;data.hidden.push(original);}
    }else{
      for(const original of data.hidden)original.visible=true;data.hidden=[];
    }
    data.mesh.visible=active;for(const part of data.parts)part.visible=active;
    return true;
  }
  // 附近的模型才保留蒙皮实例，离开后释放骨骼纹理，资源文件仍由浏览器缓存。
  function prune(){
    const now=performance.now();if(now<nextPrune)return;nextPrune=now+5000;
    for(const [root,data] of instances)if(now-data.lastUsed>45000){
      data.mesh.removeFromParent();for(const part of data.parts)part.removeFromParent();data.mesh.skeleton.dispose();instances.delete(root);
    }
  }

  window.WildvaleLibrary={preload:async()=>{const models=await Promise.all(ids.slice(0,4).map(id=>load(id,true)));if(location.protocol!=='file:'&&models.some(model=>!model))throw new Error('基础高清模型未下载完成');return models;},loadAll:()=>Promise.all(ids.map(id=>load(id,true))),set,prune,
    snapshot:()=>({loaded:[...sources.keys()],available:ids.length,triangles:Object.fromEntries([...sources].map(([id,s])=>[id,s.triangles]))})};
})();

