/* 独立工具模型库：直接读取保存到游戏服务器的 GLB 与内嵌 PBR 纹理。 */
(() => {
  'use strict';
  const T=THREE, sources=new Map(), pending=new Map(), retries=new Map(), fitted=new WeakMap();
  const catalog={blade:'knife',pick:'pickaxe',stoneAxe:'stone-axe',copperPick:'pickaxe',copperAxe:'axe',copperSword:'sword',ironSword:'sword',ironAxe:'axe',spear:'spear',pistol:'pistol',rifle:'musket',steamDrill:'jackhammer',steamHammer:'hammer',electricDrill:'drill',repeater:'rifle',sleepBow:'crossbow'};
  const types={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array},sizes={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const poses={
    // 握点使用素材自身坐标，保持原游戏右手骨骼和武器方向。
    knife:{length:1.32,grip:[0,-.61,-.15],ry:Math.PI/2},pickaxe:{length:1.42,grip:[0,-.62,.015],ry:Math.PI/2},axe:{length:1.40,grip:[0,-.64,-.057],ry:Math.PI/2},
    sword:{length:1.52,grip:[0,-.69,0],ry:Math.PI/2},spear:{length:2.56,grip:[0,-.51,0],ry:Math.PI/2},hammer:{length:1.65,grip:[0,-.54,-.08],ry:Math.PI/2},
    'stone-axe':{length:1.33,grip:[.006,.14,0],local:true},
    pistol:{length:.75,grip:[0,-.057,-.10],gun:true},musket:{length:1.85,grip:[0,-.055,-.17],gun:true},rifle:{length:1.55,grip:[0,.055,-.24],gun:true},crossbow:{length:1.17,grip:[0,.035,-.22],gun:true},
    drill:{length:1.18,grip:[0,-.54,-.36],rx:-Math.PI/2,drill:true},jackhammer:{length:1.65,grip:[0,.74,0],rx:Math.PI,ry:Math.PI/2}
  };
  async function read(id){
    const bytes=await WildvaleDownloads.arrayBuffer('hd-tools/tool-'+id+'.glb'),dv=new DataView(bytes);
    if(dv.getUint32(0,true)!==0x46546c67||dv.getUint32(4,true)!==2)throw new Error('无效工具模型 '+id);
    const n=dv.getUint32(12,true),doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n))),base=28+n;
    function bufferView(index){const v=doc.bufferViews[index];return {offset:base+(v.byteOffset||0),size:v.byteLength,stride:v.byteStride};}
    function accessor(index){const a=doc.accessors[index],v=bufferView(a.bufferView),Type=types[a.componentType],size=sizes[a.type],offset=v.offset+(a.byteOffset||0);if(!Type||!size)throw new Error('不支持的顶点格式 '+id);const stride=v.stride||size*Type.BYTES_PER_ELEMENT;let values;if(stride===size*Type.BYTES_PER_ELEMENT)values=new Type(bytes,offset,a.count*size).slice();else{values=new Type(a.count*size);for(let i=0;i<a.count;i++)values.set(new Type(bytes,offset+i*stride,size),i*size);}return new T.BufferAttribute(values,size,Boolean(a.normalized));}
    const textureCache=new Map();
    function texture(info,srgb=false){if(!info)return Promise.resolve(null);const key=info.index+':'+srgb;if(!textureCache.has(key))textureCache.set(key,(async()=>{const image=doc.images[doc.textures[info.index].source],v=bufferView(image.bufferView),url=URL.createObjectURL(new Blob([new Uint8Array(bytes,v.offset,v.size)],{type:image.mimeType}));try{const tex=await new T.TextureLoader().loadAsync(url);tex.flipY=false;tex.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;}finally{URL.revokeObjectURL(url);}})());return textureCache.get(key);}
    const materials=await Promise.all(doc.materials.map(async m=>{const p=m.pbrMetallicRoughness||{},[map,surface,normal]=await Promise.all([texture(p.baseColorTexture,true),texture(p.metallicRoughnessTexture),texture(m.normalTexture)]);return new T.MeshStandardMaterial({name:m.name||id,color:new T.Color().fromArray(p.baseColorFactor||[1,1,1]),map,roughness:p.roughnessFactor??1,metalness:p.metallicFactor??1,roughnessMap:surface,metalnessMap:surface,normalMap:normal,normalScale:new T.Vector2(m.normalTexture?.scale??1,m.normalTexture?.scale??1),side:m.doubleSided?T.DoubleSide:T.FrontSide});}));
    function node(index){const data=doc.nodes[index],root=new T.Group();root.name=data.name||'';if(data.matrix)root.applyMatrix4(new T.Matrix4().fromArray(data.matrix));else{if(data.translation)root.position.fromArray(data.translation);if(data.rotation)root.quaternion.fromArray(data.rotation);if(data.scale)root.scale.fromArray(data.scale);}if(data.mesh!==undefined)for(const primitive of doc.meshes[data.mesh].primitives){const g=new T.BufferGeometry();for(const [semantic,name] of [['POSITION','position'],['NORMAL','normal'],['TEXCOORD_0','uv'],['TANGENT','tangent']])if(primitive.attributes[semantic]!==undefined)g.setAttribute(name,accessor(primitive.attributes[semantic]));if(primitive.indices!==undefined)g.setIndex(accessor(primitive.indices));if(!g.attributes.normal)g.computeVertexNormals();g.computeBoundingBox();const mesh=new T.Mesh(g,materials[primitive.material]);root.add(mesh);}for(const child of data.children||[])root.add(node(child));return root;}
    const source=new T.Group();for(const index of doc.scenes[doc.scene||0].nodes)source.add(node(index));
    const pose=poses[id],first=source.children[0];if(pose.local){first.position.set(0,0,0);first.rotation.set(0,0,0);}source.updateMatrixWorld(true);
    // 将选定的真实握点放到右手原点，等比例缩放并保留 UV。
    const bounds=new T.Box3().setFromObject(source),extent=bounds.getSize(vec()),scale=pose.length/(pose.gun||pose.drill?extent.z:extent.y),pivot=vec(...pose.grip);if(pose.gun)pivot.applyMatrix4(first.matrix);
    source.position.copy(pivot).multiplyScalar(-1);const aligned=new T.Group();aligned.add(source);aligned.rotation.set(pose.rx||0,pose.ry||0,0);aligned.scale.setScalar(scale);const root=new T.Group();root.add(aligned);return root;
  }
  function load(id){if(sources.has(id))return Promise.resolve(sources.get(id));if((retries.get(id)||0)>performance.now())return Promise.resolve(null);if(!pending.has(id)){const job=read(id).then(model=>{sources.set(id,model);return model;}).catch(error=>{console.warn('工具模型暂未加载 '+id,error.message);retries.set(id,performance.now()+15000);return null;}).finally(()=>pending.delete(id));pending.set(id,job);}return pending.get(id);}
  function copper(material){const m=material.clone();m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\n#ifdef USE_METALNESSMAP\n diffuseColor.rgb *= mix(vec3(1.),vec3(1.20,.64,.34),smoothstep(.15,.65,texture2D(metalnessMap,vMetalnessMapUv).b));\n#endif`);};m.customProgramCacheKey=()=> 'wildvale-copper-tool';return m;}
  function animatedBit(material,name,drive){const m=material.clone();m.onBeforeCompile=shader=>{shader.uniforms.toolDrive=drive;shader.vertexShader='uniform float toolDrive;\n'+shader.vertexShader;if(name==='electricDrill'){
      const turn='float bitAngle=toolDrive*smoothstep(.46,.53,position.z); mat2 bitRotation=mat2(cos(bitAngle),sin(bitAngle),-sin(bitAngle),cos(bitAngle));';
      shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+turn+'\nobjectNormal.xy=bitRotation*objectNormal.xy;\n#ifdef USE_TANGENT\nobjectTangent.xy=bitRotation*objectTangent.xy;\n#endif').replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.xy=bitRotation*(transformed.xy-vec2(0.,.616))+vec2(0.,.616);');
    }else shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y+=toolDrive*(1.-smoothstep(-.20,-.10,position.y));');};m.customProgramCacheKey=()=>name+'-bit-motion';return m;}
  function attach(target,source,name,firstPerson){if(fitted.has(target))return;const model=source.clone(true);model.name='资源库工具';model.userData.libraryTool=name;const drive=firstPerson&&['electricDrill','steamDrill'].includes(name)?{value:0}:null;if(drive)model.userData.drive=drive;model.traverse(n=>{if(n.isMesh){if(name.startsWith('copper'))n.material=copper(n.material);if(drive)n.material=animatedBit(n.material,name,drive);n.castShadow=!firstPerson;n.receiveShadow=!firstPerson;n.frustumCulled=!firstPerson;}});for(const child of target.children)if(!child.userData.firstPersonHand)child.visible=false;target.add(model);fitted.set(target,model);}
  function update(hunter,view,tool){if(location.protocol==='file:')return;const key=tool==='pick'?'pickaxe':tool,id=catalog[tool],target=hunter[key],fp=view.getObjectByName(key);if(!id||!target||!fp||fitted.has(target)&&fitted.has(fp))return;const source=sources.get(id);if(source){attach(target,source,tool,false);attach(fp,source,tool,true);return;}if(!pending.has(id)&&(retries.get(id)||0)<=performance.now())load(id);}
  // 每种装备保留独立的重量、待机握姿和关键帧。帧数据为进度、位移和旋转增量。
  const profiles={
    hand:{rest:[-.08,-.045,.19,-.36,.08,-.12],weight:.95,impact:.44,frames:[[.24,.12,.10,.16,.48,-.22,-.39],[.44,-.08,.18,-.25,-.32,.05,.30],[.62,-.09,.09,-.10,-.18,.18,.35],[.83,.015,-.035,.065,.02,.01,-.06]]},
    blade:{rest:[0,0,0,.15,-.10,-.27],weight:.90,impact:.30,frames:[[.17,.08,.06,.12,.40,-.32,-.62],[.30,-.10,.025,-.12,-.72,.18,.70],[.56,-.16,-.12,-.08,-.40,.30,1.05],[.80,-.04,-.05,.04,.10,.08,.20]]},
    pick:{rest:[.025,-.015,0,.20,-.10,-.27],weight:.66,support:[0,.47,0],impact:.44,frames:[[.23,.11,.23,.19,.85,-.10,-.32],[.44,-.045,-.09,-.13,-1.55,.08,.20],[.57,-.065,-.13,-.07,-1.22,.12,.26],[.79,.025,-.045,.08,-.38,0,-.05]]},
    stoneAxe:{rest:[.035,-.035,.05,.16,-.03,-.37],weight:.80,impact:.43,frames:[[.24,.17,.13,.16,.34,-.52,-.98],[.43,-.14,-.02,-.08,-.48,.40,1.30],[.64,-.19,-.09,.00,-.30,.49,1.48],[.84,-.045,-.05,.03,.03,.15,.45]]},
    copperPick:{rest:[-.015,-.035,.00,.24,-.14,-.24],weight:.72,support:[0,.51,0],impact:.37,frames:[[.19,.10,.19,.17,.74,-.22,-.42],[.37,-.055,-.08,-.15,-1.40,.14,.25],[.52,-.045,-.12,-.08,-1.12,.25,.35],[.76,.035,-.035,.065,-.24,.05,-.06]]},
    copperAxe:{rest:[-.035,-.02,.02,.12,-.13,-.35],weight:.68,support:[0,.37,-.015],impact:.40,frames:[[.22,.15,.14,.14,.44,-.48,-.85],[.40,-.17,-.02,-.12,-.42,.52,1.12],[.65,-.22,-.07,-.045,-.36,.59,1.40],[.85,-.04,-.03,.048,.02,.13,.36]]},
    copperSword:{rest:[.025,-.04,.015,.22,-.08,-.42],weight:.84,impact:.33,frames:[[.18,.13,.11,.10,.44,-.37,-.83],[.33,-.15,.015,-.13,-.60,.25,.91],[.57,-.21,-.11,-.06,-.34,.38,1.30],[.82,-.05,-.04,.01,.06,.04,.31]]},
    ironSword:{rest:[.025,-.055,.035,.09,-.18,-.36],weight:.70,impact:.40,frames:[[.21,.17,.16,.18,.59,-.48,-1.08],[.40,-.19,-.01,-.14,-.88,.30,1.20],[.62,-.22,-.17,-.03,-.49,.54,1.58],[.84,-.05,-.055,.07,.03,.14,.35]]},
    ironAxe:{rest:[-.04,-.045,.04,.28,-.18,-.25],weight:.56,support:[0,.43,0],impact:.43,frames:[[.23,.16,.17,.19,.54,-.54,-1.07],[.43,-.19,-.05,-.14,-.73,.46,1.17],[.64,-.23,-.14,-.03,-.48,.56,1.42],[.86,-.04,-.05,.065,-.02,.16,.25]]},
    spear:{rest:[-.035,-.045,.13,-1.03,-.12,-.19],weight:.48,support:[0,.73,0],impact:.39,frames:[[.23,.08,.015,.24,.12,-.10,-.10],[.39,-.08,.09,-.30,-.36,.11,.13],[.56,-.065,.08,-.20,-.24,.07,.11],[.82,.025,-.01,.12,.10,-.04,-.05]]},
    pistol:{rest:[-.15,.085,.08,.12,Math.PI+.13,.04],weight:.54,gun:true,impact:0,frames:[[.05,0,.03,.10,.28,.02,.045],[.14,.015,.065,.14,.44,.025,.07],[.34,.01,.035,.055,.18,-.015,.025],[.66,-.005,-.015,-.01,-.045,0,0]]},
    rifle:{rest:[-.12,.105,.09,.12,Math.PI+.12,.02],weight:.40,gun:true,support:[0,.015,.66],impact:0,frames:[[.045,0,.02,.12,.24,.02,.015],[.13,.01,.04,.15,.35,.04,.025],[.31,.02,-.015,.065,.10,0,.01],[.51,.07,-.095,.095,-.15,-.08,.10],[.74,.04,-.05,.055,-.08,-.04,.06]]},
    steamDrill:{rest:[-.075,-.045,.035,-.76,-.13,-.19],weight:.38,support:[-.21,.13,.035],impact:.25,drive:'steam',frames:[[.13,.005,.025,.08,.12,-.035,-.05],[.25,-.04,-.055,-.14,-.27,.05,.07],[.73,-.04,-.065,-.12,-.23,.04,.06],[.90,.01,-.025,.045,.04,-.02,-.03]]},
    steamHammer:{rest:[-.045,-.04,.075,.28,-.20,-.30],weight:.42,support:[0,.52,-.01],impact:.49,frames:[[.28,.12,.24,.23,1.02,-.31,-.72],[.49,-.11,-.12,-.13,-1.55,.25,.57],[.66,-.14,-.16,-.055,-1.12,.35,.70],[.89,.01,-.08,.10,-.10,.08,-.08]]},
    electricDrill:{rest:[-.035,-.04,.07,-.32,-.19,-.23],weight:.56,support:[0,.37,.025],impact:.22,drive:'electric',frames:[[.12,.01,.015,.035,.055,-.018,-.024],[.22,-.025,-.02,-.11,-.30,.025,.02],[.75,-.025,-.025,-.10,-.27,.015,.025],[.91,.01,-.005,.025,.02,0,-.015]]},
    repeater:{rest:[-.12,.09,.09,.10,Math.PI+.13,.04],weight:.45,gun:true,support:[0,.025,.51],impact:0,frames:[[.07,.005,.02,.08,.18,-.025,.02],[.19,.015,.04,.11,.27,.02,.04],[.43,.01,.015,.025,.065,-.02,.015],[.66,-.01,-.018,-.008,-.06,.01,-.01]]},
    sleepBow:{rest:[-.14,.085,.08,.10,Math.PI+.09,.02],weight:.43,gun:true,support:[0,.015,.41],impact:0,frames:[[.045,0,-.025,.035,-.11,.015,.025],[.16,.01,.008,.045,.11,-.01,-.01],[.37,.04,-.075,.08,-.13,-.075,.12],[.64,.035,-.04,.03,-.06,-.035,.065],[.85,0,-.01,0,.015,0,0]]}
  };
  const clamp=T.MathUtils.clamp,mix=T.MathUtils.lerp,up=vec(0,1,0),zero=[0,0,0,0,0,0];
  const armGeometry=new T.CylinderGeometry(.078,.115,1,12),foreGeometry=new T.CylinderGeometry(.065,.087,1,12),cuffGeometry=new T.CylinderGeometry(.079,.087,1,12),fingerGeometry=new T.CylinderGeometry(.020,.025,1,9);
  const leather=new T.MeshStandardMaterial({color:0x514132,roughness:.86}),seam=new T.MeshStandardMaterial({color:0x291e17,roughness:.93}),sleeve=new T.MeshStandardMaterial({color:0x294547,roughness:.92});
  function limb(parent,geometry,material){const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;parent.add(mesh);return mesh;}
  function connect(mesh,a,b){const d=b.clone().sub(a),length=d.length();mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(up,d.normalize());mesh.scale.y=Math.max(.001,length);}
  function hand(parent,side){const root=new T.Group();root.name=side==='right'?'右手':'左手';parent.add(root);const palm=limb(root,new T.CapsuleGeometry(.067,.065,4,10),leather);palm.scale.set(.96,1,.80);palm.position.set(.067,-.025,.025);
    for(let i=0;i<4;i++){const y=.05-i*.038;connect(limb(root,fingerGeometry,leather),vec(.085,y,.025),vec(.035,y,-.064));connect(limb(root,fingerGeometry,leather),vec(.035,y,-.064),vec(-.028,y,-.056));}connect(limb(root,fingerGeometry,leather),vec(.085,-.07,.067),vec(-.016,-.09,.046));
    const upper=limb(parent,armGeometry,sleeve),fore=limb(parent,foreGeometry,sleeve),cuff=limb(parent,cuffGeometry,seam),elbow=limb(parent,new T.SphereGeometry(.084,10,6),sleeve);return {root,upper,fore,cuff,elbow,side,wrist:vec(),joint:vec(),shoulder:vec()};}
  const armRigs=new WeakMap();
  function makeHand(){const root=new T.Group();root.name='第一人称双臂';root.userData.firstPersonHand=true;const rig={right:hand(root,'right'),left:hand(root,'left')};armRigs.set(root,rig);return root;}
  function sample(frames,phase){let previous=[0,...zero],next=[1,...zero];for(const frame of frames){if(phase<=frame[0]){next=frame;break;}previous=frame;}const t=clamp((phase-previous[0])/(next[0]-previous[0]),0,1),smooth=t*t*(3-2*t);return zero.map((_,i)=>mix(previous[i+1],next[i+1],smooth));}
  const shoulderPoint=sign=>vec(sign*.29,-.54,-.28);
  function wristPoint(anchor,rotation,sign){return vec(sign*.085,-.065,.055).applyEuler(new T.Euler(...rotation)).add(anchor);}
  // 在镜头空间约束持械双手的可达距离，重型工具和长矛伸出时避免手臂被拉长。
  function constrainReach(model,viewPosition,targets){const maxReach=.79;for(let i=0;i<3;i++){for(const {anchor,rotation,sign} of targets){const wrist=wristPoint(anchor,rotation,sign).multiplyScalar(model.scale.x).applyQuaternion(model.quaternion).add(model.position).add(viewPosition),delta=wrist.sub(shoulderPoint(sign)),distance=delta.length();if(distance>maxReach)model.position.addScaledVector(delta,-(distance-maxReach)/distance);}}}
  function solveArm(arm,model,anchor,rotation,viewPosition){const sign=arm.side==='right'?1:-1,scale=model.scale.x,inv=model.quaternion.clone().invert(),toLocal=p=>p.sub(viewPosition).sub(model.position).applyQuaternion(inv).divideScalar(scale);
    arm.root.position.copy(anchor);arm.root.rotation.set(...rotation);arm.root.scale.x=sign;
    const wrist=wristPoint(anchor,rotation,sign),shoulder=toLocal(shoulderPoint(sign)),pole=toLocal(vec(sign*.56,-.75,-.42));
    const axis=wrist.clone().sub(shoulder),length=Math.max(.001,axis.length());axis.divideScalar(length);const upperLength=.40/scale,foreLength=.40/scale,along=clamp((upperLength*upperLength-foreLength*foreLength+length*length)/(2*length),.02,length-.01),height=Math.sqrt(Math.max(0,upperLength*upperLength-along*along));
    const bend=pole.sub(shoulder);bend.addScaledVector(axis,-bend.dot(axis));if(bend.lengthSq()<.0001)bend.set(0,-1,0);bend.normalize();const elbow=shoulder.clone().addScaledVector(axis,along).addScaledVector(bend,height),cuffStart=wrist.clone().lerp(elbow,.16);
    connect(arm.upper,shoulder,elbow);connect(arm.fore,elbow,cuffStart);connect(arm.cuff,cuffStart,wrist);arm.elbow.position.copy(elbow);arm.wrist.copy(wrist);arm.joint.copy(elbow);arm.shoulder.copy(shoulder);
  }
  function poseInView(model,view,tool,motion,action,time){const p=profiles[tool],phase=action&&action.tool===tool?clamp(action.elapsed/action.duration,0,1):0,active=Boolean(action&&action.tool===tool&&phase<1),a=active?sample(p.frames,phase):zero.slice(),gait=motion?.phase||0,move=motion?.move||0,sprint=motion?.sprint?1:0,step=move*(active?.28:1)*p.weight,breath=Math.sin(time*2.15)*.006;
    // 徒手砸树向前发力，采石则向岩面刮挖、敲击和收手，始终保持空手外观。
    if(active&&tool==='hand'&&action.kind!=='tree'&&action.kind!=='swing'&&action.kind!=='climb'){const up=action.kind==='verticalUp',side=action.kind==='side',dig=sample([[.24,.08,.12,.13,.45,-.13,-.24],[p.impact,-.04,up?.25:side?.10:-.11,-.23,up?.20:side?-.45:-.78,.10,.18],[.67,-.10,up?.12:-.13,-.11,-.32,.17,.30],[.85,.01,-.025,.06,.04,.02,-.05]],phase);a.splice(0,a.length,...dig);}
    // 实际行走距离驱动步态；手和武器同一握点摆动，快速奔跑时略降低武器。
    const swing=Math.sin(gait),foot=Math.cos(gait*2);const offset=[swing*.040*step,foot*.025*step-breath-sprint*move*.055,Math.cos(gait)*.035*step];
    if(active&&(tool==='pick'||tool==='copperPick'||p.drive)){
      if(action.kind==='side'){a[3]*=.73;a[0]+=Math.sin(phase*Math.PI)*.065;a[5]+=.24*Math.sin(phase*Math.PI);}
      else if(action.kind==='verticalUp'){
        if(p.drive){a[3]+=.85*Math.sin(phase*Math.PI);a[1]+=.13*Math.sin(phase*Math.PI);}
        else{const upward=sample([[p.impact*.55,.065,-.13,.15,-.64,-.15,-.25],[p.impact,-.035,.19,-.12,-.18,.12,.18],[.65,-.06,.16,-.035,.03,.16,.29],[.86,.02,.035,.07,-.07,.03,.06]],phase);a.splice(0,a.length,...upward);}
      }
    }
    const working=active&&p.drive&&phase>=p.impact&&phase<.86,vibration=working?Math.sin(action.elapsed*(p.drive==='steam'?240:360)):0;
    model.position.set(p.rest[0]+a[0]+offset[0]+vibration*.003,p.rest[1]+a[1]+offset[1]+vibration*.010,p.rest[2]+a[2]+offset[2]+vibration*.009);
    model.rotation.set(p.rest[3]+a[3]+foot*.035*step+vibration*.016,p.rest[4]+a[4]+swing*.045*step,p.rest[5]+a[5]+swing*.045*step+sprint*move*-.10);
    const held=fitted.get(model),drive=held?.userData.drive;if(drive){if(p.drive==='electric'){if(working)drive.value=(time*130)%(Math.PI*2);}else drive.value=working?vibration*.055:0;}
    const rig=armRigs.get(model.children.find(n=>n.userData.firstPersonHand));if(!rig)return;
    const gripRotation=p.gun?[0,Math.PI,-.17]:[0,-.09,-.07],rightAnchor=vec(),support=p.support?vec(...p.support):null,leftRotation=p.gun?[Math.PI/2,Math.PI,.12]:[0,0,.10];
    if(support&&!p.gun&&!p.drive)support.y-=active?Math.sin(phase*Math.PI)*.12:0;
    const targets=[{anchor:rightAnchor,rotation:gripRotation,sign:1}];if(support)targets.push({anchor:support,rotation:leftRotation,sign:-1});constrainReach(model,view.position,targets);
    solveArm(rig.right,model,rightAnchor,gripRotation,view.position);
    if(support)solveArm(rig.left,model,support,leftRotation,view.position);
    else{const inv=model.quaternion.clone().invert(),free=vec(-.31-swing*.05*step,-.48+move*.035+foot*.035*step+(active?Math.sin(phase*Math.PI)*.14:0),-.60-Math.cos(gait)*.05*step).sub(view.position).sub(model.position).applyQuaternion(inv).divideScalar(model.scale.x),fist=new T.Quaternion().setFromEuler(new T.Euler(.15,.5,-.22)).premultiply(inv),rot=new T.Euler().setFromQuaternion(fist);solveArm(rig.left,model,free,[rot.x,rot.y,rot.z],view.position);}
  }
  function motionSnapshot(model){const rig=armRigs.get(model.children.find(n=>n.userData.firstPersonHand)),held=fitted.get(model);return {position:model.position.toArray(),rotation:model.rotation.toArray().slice(0,3),right:rig?{grip:rig.right.root.position.toArray(),wrist:rig.right.wrist.toArray(),elbow:rig.right.joint.toArray(),shoulder:rig.right.shoulder.toArray()}:null,left:rig?{grip:rig.left.root.position.toArray(),wrist:rig.left.wrist.toArray(),elbow:rig.left.joint.toArray(),shoulder:rig.left.shoulder.toArray()}:null,drive:held?.userData.drive?.value??null};}
  function muzzlePosition(model,tool){const muzzle={pistol:[0,.11,.66],rifle:[0,.065,1.38],repeater:[0,.085,1.22],sleepBow:[0,.074,.79]}[tool];return muzzle?model.localToWorld(vec(...muzzle)):null;}
  function snapshot(target){const model=fitted.get(target);if(!model)return null;let triangles=0,textured=0,normals=0,meshes=0;model.traverse(n=>{if(n.isMesh){meshes++;triangles+=(n.geometry.index?.count||n.geometry.attributes.position.count)/3;if(n.material.map)textured++;if(n.material.normalMap)normals++;}});return {name:model.userData.libraryTool,meshes,triangles,textured,normals};}
  window.WildvaleTools={update,makeHand,snapshot,poseInView,motionSnapshot,muzzlePosition,impactFraction:tool=>profiles[tool].impact};
})();
