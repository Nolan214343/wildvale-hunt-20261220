/* 高清资源库模型：读取带内嵌贴图的 GLB，蒙皮和可分离部位沿用游戏骨架。 */
(() => {
  'use strict';
  const T=THREE,V=window.Valley;
  const ids=['hunter','rock','horn','croc','groveApe','tuskBoar','riverSail','lakeShell','ridgeIbex','sandScorpion','emberDrake','frostBear','skywing','abyssFin','reefCrab','tideRay','deepWhale','trenchLamp'];
  const sources=new Map(),pending=new Map(),retryAfter=new Map(),templates=new Map(),instances=new Map(),sourceUsedAt=new Map();
  let nextPrune=0;
  const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b);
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
      const walkingFree=walk&&!motion.attacking&&!motion.aiming;
      upper.rotation.set(walkingFree?(side==='left'?naturalSwing:(motion.armBaseX??-.18)+naturalSwing):arm.rotation.x,arm.rotation.y*.85,-sign*.22+arm.rotation.z*.48);
      const flex=mode==='ride'?.48:mode==='climb'||mode==='rope'?.62:motion.aiming?.34:side==='left'?.20+Math.abs(wave)*move*.24:.25+(motion.attacking?.22:0);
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
  function set(animal,active){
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
    if(!WildvaleVisuals.touchDevice||sources.size<=8)return;
    // 玩家和仍有实例的物种保留在内存，久未遇见的模型从显存释放，返回时直接用网页缓存。
    const active=new Set([...instances.values()].map(data=>data.id));
    const stale=[...sourceUsedAt].filter(([id,used])=>id!=='hunter'&&!active.has(id)&&now-used>90000).sort((a,b)=>a[1]-b[1]);
    for(const [id] of stale){
      if(sources.size<=8)break;
      const source=sources.get(id),template=templates.get(id);if(!source)continue;
      const geometries=new Set([source.geometry,template?.geometry,...(template?.detached.values()||[])]);for(const geometry of geometries)geometry?.dispose();
      for(const material of new Set([source.material,...(template?.partMaterials.values()||[])])){for(const texture of new Set([material.map,material.normalMap,material.roughnessMap,material.metalnessMap]))texture?.dispose();material.dispose();}
      sources.delete(id);templates.delete(id);sourceUsedAt.delete(id);
    }
  }

  window.WildvaleLibrary={preload:async()=>{const model=await load('hunter',true);if(location.protocol!=='file:'&&!model)throw new Error('猎人高清模型未下载完成');return [model];},loadAll:()=>Promise.all(ids.map(id=>load(id,true))),set,prune,hunterSnapshot,
    snapshot:()=>({loaded:[...sources.keys()],available:ids.length,triangles:Object.fromEntries([...sources].map(([id,s])=>[id,s.triangles]))})};
})();

