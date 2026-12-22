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
    function node(index){const data=doc.nodes[index],root=new T.Group();if(data.matrix)root.applyMatrix4(new T.Matrix4().fromArray(data.matrix));else{if(data.translation)root.position.fromArray(data.translation);if(data.rotation)root.quaternion.fromArray(data.rotation);if(data.scale)root.scale.fromArray(data.scale);}if(data.mesh!==undefined)for(const primitive of doc.meshes[data.mesh].primitives){const g=new T.BufferGeometry();for(const [semantic,name] of [['POSITION','position'],['NORMAL','normal'],['TEXCOORD_0','uv'],['TANGENT','tangent']])if(primitive.attributes[semantic]!==undefined)g.setAttribute(name,accessor(primitive.attributes[semantic]));if(primitive.indices!==undefined)g.setIndex(accessor(primitive.indices));if(!g.attributes.normal)g.computeVertexNormals();g.computeBoundingBox();const mesh=new T.Mesh(g,materials[primitive.material]);root.add(mesh);}for(const child of data.children||[])root.add(node(child));return root;}
    const source=new T.Group();for(const index of doc.scenes[doc.scene||0].nodes)source.add(node(index));
    const pose=poses[id],first=source.children[0];if(pose.local){first.position.set(0,0,0);first.rotation.set(0,0,0);}source.updateMatrixWorld(true);
    // 将选定的真实握点放到右手原点，等比例缩放并保留 UV。
    const bounds=new T.Box3().setFromObject(source),extent=bounds.getSize(vec()),scale=pose.length/(pose.gun||pose.drill?extent.z:extent.y),pivot=vec(...pose.grip);if(pose.gun)pivot.applyMatrix4(first.matrix);
    source.position.copy(pivot).multiplyScalar(-1);const aligned=new T.Group();aligned.add(source);aligned.rotation.set(pose.rx||0,pose.ry||0,0);aligned.scale.setScalar(scale);const root=new T.Group();root.add(aligned);return root;
  }
  function load(id){if(sources.has(id))return Promise.resolve(sources.get(id));if((retries.get(id)||0)>performance.now())return Promise.resolve(null);if(!pending.has(id)){const job=read(id).then(model=>{sources.set(id,model);return model;}).catch(error=>{console.warn('工具模型暂未加载 '+id,error.message);retries.set(id,performance.now()+15000);return null;}).finally(()=>pending.delete(id));pending.set(id,job);}return pending.get(id);}
  function copper(material){const m=material.clone();m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>\n#ifdef USE_METALNESSMAP\n diffuseColor.rgb *= mix(vec3(1.),vec3(1.20,.64,.34),smoothstep(.15,.65,texture2D(metalnessMap,vMetalnessMapUv).b));\n#endif`);};m.customProgramCacheKey=()=> 'wildvale-copper-tool';return m;}
  function attach(target,source,name,firstPerson){if(fitted.has(target))return;const model=source.clone(true);model.name='资源库工具';model.userData.libraryTool=name;model.traverse(n=>{if(n.isMesh){if(name.startsWith('copper'))n.material=copper(n.material);n.castShadow=!firstPerson;n.receiveShadow=!firstPerson;n.frustumCulled=!firstPerson;}});for(const child of target.children)if(!child.userData.firstPersonHand)child.visible=false;target.add(model);fitted.set(target,model);}
  function update(hunter,view,tool){if(location.protocol==='file:')return;const key=tool==='pick'?'pickaxe':tool,id=catalog[tool],target=hunter[key],fp=view.getObjectByName(key);if(!id||!target||!fp||fitted.has(target)&&fitted.has(fp))return;const source=sources.get(id);if(source){attach(target,source,tool,false);attach(fp,source,tool,true);return;}if(!pending.has(id)&&(retries.get(id)||0)<=performance.now())load(id);}
  // 第一人称手套和前臂随真实握点一起运动；各指分节包住柄部。
  function makeHand(gun=false){const root=new T.Group();root.name='握持手';root.userData.firstPersonHand=true;const leather=new T.MeshStandardMaterial({color:0x514132,roughness:.86}),seam=new T.MeshStandardMaterial({color:0x291e17,roughness:.93}),sleeve=new T.MeshStandardMaterial({color:0x294547,roughness:.92});
    function segment(a,b,r1,r2,material){a=vec(...a);b=vec(...b);const d=b.clone().sub(a),mesh=new T.Mesh(new T.CylinderGeometry(r2,r1,d.length(),10),material);mesh.position.copy(a).lerp(b,.5);mesh.quaternion.setFromUnitVectors(vec(0,1,0),d.normalize());root.add(mesh);mesh.frustumCulled=false;}
    segment([.39,-.46,.65],[.10,-.12,.10],.14,.087,sleeve);segment([.10,-.12,.10],[.075,-.04,.035],.088,.079,seam);
    const palm=new T.Mesh(new T.CapsuleGeometry(.067,.065,4,10),leather);palm.scale.set(.96,1,.80);palm.position.set(.067,-.025,.025);root.add(palm);
    for(let i=0;i<4;i++){const y=.05-i*.038;segment([.085,y,.025],[.035,y,-.064],.025,.024,leather);segment([.035,y,-.064],[-.028,y,-.056],.024,.019,leather);}
    segment([.085,-.07,.067],[-.016,-.09,.046],.032,.024,leather);if(gun)root.rotation.set(0,Math.PI,-.22);return root;
  }
  function snapshot(target){const model=fitted.get(target);if(!model)return null;let triangles=0,textured=0,normals=0,meshes=0;model.traverse(n=>{if(n.isMesh){meshes++;triangles+=(n.geometry.index?.count||n.geometry.attributes.position.count)/3;if(n.material.map)textured++;if(n.material.normalMap)normals++;}});return {name:model.userData.libraryTool,meshes,triangles,textured,normals};}
  window.WildvaleTools={update,makeHand,snapshot};
})();
