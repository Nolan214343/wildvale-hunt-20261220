/* 荒脊渲染层。只生成美术资源、着色与阴影，不改变地图、碰撞或生态随机数。 */
(() => {
  'use strict';
  const T=THREE;
  const touchDevice=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>1&&/iPad|iPhone|iPod|Mac/.test(navigator.platform);
  const tabletDevice=touchDevice&&Math.min(screen.width,screen.height)>=650;
  // 保留原始下载素材，仅限制移动端解码后的纹理尺寸，避免长期探索时占满显存。
  function fitMobileTexture(texture,color=false){
    if(!touchDevice)return texture;
    const image=texture.image,limit=color?1024:512;
    if(!image?.width||Math.max(image.width,image.height)<=limit)return texture;
    const ratio=limit/Math.max(image.width,image.height),canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));
    const context=canvas.getContext('2d');if(!context)return texture;
    context.drawImage(image,0,0,canvas.width,canvas.height);texture.image=canvas;texture.needsUpdate=true;
    return texture;
  }
  const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
  let textures=null,foliage=null,sceneryRock=null,grassGeometry=null,grassMaterial=null,shadowTexture=null,fireTexture=null,smokeTexture=null;
  let coverFactor=1;
  const windUniforms={windTime:{value:0},windStrength:{value:0}},windMaterials=new WeakSet();
  function updateWind(time,wind,active){windUniforms.windTime.value=time;windUniforms.windStrength.value=active?.21+.79*(Number.isFinite(wind)?wind:0):0;}
  // 顶点位移以植株根部为固定点。同一相位同时用于可见枝叶和阴影深度着色。
  function windMaterial(material,tree=false){
    if(windMaterials.has(material))return material;windMaterials.add(material);
    const previous=material.onBeforeCompile.bind(material);
    material.onBeforeCompile=shader=>{
      previous(shader);Object.assign(shader.uniforms,windUniforms);
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nuniform float windTime,windStrength;');
      shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec2 stem=modelMatrix[3].xz;
        #ifdef USE_INSTANCING
          stem+=instanceMatrix[3].xz;
        #endif
        float heightFactor=max(0.,position.y);float wave=sin(windTime*1.65+dot(stem,vec2(.19,.13)))+.32*sin(windTime*3.1+dot(stem,vec2(-.26,.14)));
        transformed.x+=wave*windStrength*heightFactor*heightFactor*${tree?'0.046':'0.40'};
        transformed.z+=cos(windTime*1.22+dot(stem,vec2(.17,-.12)))*windStrength*heightFactor*heightFactor*${tree?'0.028':'0.24'};`);
    };
    material.customProgramCacheKey=()=>tree?'荒脊树木风动':'荒脊草叶风动';return material;
  }

  function hash(x,y,seed){
    let n=Math.imul(x+seed,374761393)+Math.imul(y,668265263);
    n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
  }
  function noise(x,y,grid,seed){
    x*=grid;y*=grid;const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy;
    const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy),wrap=i=>((i%grid)+grid)%grid;
    const a=hash(wrap(ix),wrap(iy),seed),b=hash(wrap(ix+1),wrap(iy),seed),c=hash(wrap(ix),wrap(iy+1),seed),d=hash(wrap(ix+1),wrap(iy+1),seed);
    return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;
  }
  function makeTexture(pixels,size,color){
    const texture=new T.DataTexture(pixels,size,size,T.RGBAFormat);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;
    texture.generateMipmaps=true;texture.anisotropy=4;if(color)texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true;return texture;
  }
  function surfacePair(kind){
    const size=256,colors=new Uint8Array(size*size*4),heights=new Uint8Array(colors.length);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x/size,v=y/size,p=(y*size+x)*4;
      const large=noise(u,v,6,71),mid=noise(u,v,23,193),fine=noise(u,v,67,821),grain=hash(x,y,91);
      let relief,shade,red=1,green=1,blue=1;
      if(kind==='ground'){
        const patch=noise(u,v,12,42),pebble=Math.max(0,(mid-.67)*2.7)*(.3+fine*.7);
        relief=.26+large*.22+mid*.22+fine*.19+grain*.07+pebble*.12;
        shade=.74+large*.13+mid*.12+fine*.09+grain*.045+pebble*.09;
        red=.98+patch*.035;green=.98+large*.035;blue=.94+fine*.035;
      }else if(kind==='stone'){
        const vein=Math.pow(Math.max(0,Math.sin((u*8+v*5+large*.65)*Math.PI*2)),12);
        relief=.18+large*.32+mid*.24+fine*.15+grain*.09-vein*.12;
        shade=.71+large*.16+mid*.13+fine*.095+grain*.065-vein*.12;
        red=1.015;green=1;blue=.98;
      }else if(kind==='wood'){
        const streak=.5+.5*Math.sin((u*23+noise(u,v,7,511)*.8)*Math.PI*2);
        relief=.23+streak*.36+mid*.17+fine*.13+grain*.07;
        shade=.70+streak*.19+large*.08+fine*.07+grain*.035;
        red=1.03;green=1;blue=.95;
      }else if(kind==='skin'){
        const row=Math.floor(v*18),sx=(u*16+(row%2)*.5)%1,sy=(v*18)%1;
        const ridge=1-clamp(Math.abs(sx-.5)*1.8+Math.abs(sy-.5)*1.8,0,1),scale=clamp(ridge*3,0,1);
        relief=.20+scale*.37+mid*.17+fine*.15+grain*.08;
        shade=.71+scale*.15+large*.08+mid*.07+fine*.055;
      }else if(kind==='fur'){
        const streak=sinFraction(u*57+noise(u,v,9,33)*2+v*6);
        relief=.25+streak*.27+mid*.16+fine*.18+grain*.09;
        shade=.74+streak*.13+large*.12+fine*.09+grain*.045;
      }else{
        relief=.25+large*.15+mid*.15+fine*.23+grain*.15;
        shade=.79+large*.08+mid*.08+fine*.095+grain*.065;
      }
      colors[p]=clamp(Math.round(shade*red*255),0,255);colors[p+1]=clamp(Math.round(shade*green*255),0,255);colors[p+2]=clamp(Math.round(shade*blue*255),0,255);colors[p+3]=255;
      const h=clamp(Math.round(relief*255),0,255);heights[p]=heights[p+1]=heights[p+2]=h;heights[p+3]=255;
    }
    return {color:makeTexture(colors,size,true),bump:makeTexture(heights,size,false)};
  }
  function sinFraction(value){return .5+.5*Math.sin(value*Math.PI*2);}
  function surfaces(){
    if(textures)return textures;
    textures={ground:surfacePair('ground'),stone:surfacePair('stone'),wood:surfacePair('wood'),skin:surfacePair('skin'),fur:surfacePair('fur'),organic:surfacePair('organic')};textures.bark={...textures.wood};textures.strata={...textures.stone};textures.feather={...textures.skin};
    for(const [kind,asset] of Object.entries(window.WildvalePhotoTextures||{})){
      const pair=textures[kind];if(!pair)continue;pair.waiting=[];
      const loader=new T.TextureLoader();let available=0;
      const ready=()=>{if(++available!==2)return;pair.photoReady=true;if(pair.strata){pair.strata.stratumColor.value=pair.photo;pair.strata.stratumNormal.value=pair.normal;pair.strata.stratumNormalStrength.value=.85;}for(const m of pair.waiting)applyPhoto(m,pair,kind);pair.waiting.length=0;};
      const failed=()=>{if(pair.waiting)pair.waiting.length=0;pair.waiting=null;};
      const configure=(texture,color)=>{texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.anisotropy=4;if(color)texture.colorSpace=T.SRGBColorSpace;return texture;};
      pair.photo=configure(loader.load(asset.color,ready,undefined,failed),true);
      pair.normal=configure(loader.load(asset.normal,ready,undefined,failed),false);
    }
    return textures;
  }
  function applyPhoto(m,pair,kind){m.map=pair.photo;m.bumpMap=null;m.normalMap=pair.normal;m.normalScale.setScalar(kind==='ground'||kind==='feather'?.85:kind==='stone'?.75:.60);m.needsUpdate=true;}
  function material(options,kind='organic'){
    const m=new T.MeshStandardMaterial(options);
    // 瞬时特效、透明物和自发光指示仍采用原先的材质规则。
    if(m.transparent||m.emissiveIntensity>1&&m.emissive.getHex()!==0)return m;
    const pair=surfaces()[kind]||surfaces().organic;m.map=pair.color;m.bumpMap=pair.bump;
    m.bumpScale=kind==='stone'?.12:kind==='wood'?.045:kind==='ground'?.17:kind==='skin'?.09:.035;
    if(pair.photoReady)applyPhoto(m,pair,kind);else if(pair.waiting)pair.waiting.push(m);
    return m;
  }
  // 地层以实际开挖深度选材质。平坦的井底和垂直井壁使用同一套岩石投影。
  function terrainMaterial(options,cave=false){
    const m=material(options,cave?'stone':'ground'),stone=surfaces().strata;
    const ordinary=stone.strata??(stone.strata={stratumColor:{value:stone.photoReady?stone.photo:stone.color},stratumNormal:{value:stone.photoReady?stone.normal:stone.bump},stratumRough:{value:stone.bump},stratumNormalStrength:{value:stone.photoReady?.85:0},stratumRoughStrength:{value:0}});
    let highMaps=null;
    m.userData.setRockLayerMaps=maps=>{if(highMaps===maps)return;highMaps=maps;m.needsUpdate=true;};
    m.customProgramCacheKey=()=>`荒脊地层-${cave?'洞穴':'地表'}-${highMaps?'高清':'普通'}-${touchDevice?'移动端':'电脑'}`;
    m.onBeforeCompile=shader=>{
      const high=Boolean(highMaps);
      Object.assign(shader.uniforms,high?{stratumColor:{value:highMaps.color},stratumNormal:{value:highMaps.normal},stratumRough:{value:highMaps.rough},stratumNormalStrength:{value:1.05},stratumRoughStrength:{value:1}}:ordinary);
      shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>\n${cave?'':'attribute float terrainDepth;'}\nvarying float vStratumDepth;\nvarying vec3 vStratumPosition,vStratumNormal;`).replace('#include <project_vertex>',`#include <project_vertex>\nvStratumDepth=${cave?'100.':'terrainDepth'};vStratumPosition=(modelMatrix*vec4(transformed,1.)).xyz;vStratumNormal=normalize(mat3(modelMatrix)*normal);`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying float vStratumDepth;
varying vec3 vStratumPosition,vStratumNormal;
uniform sampler2D stratumColor,stratumNormal,stratumRough;
uniform float stratumNormalStrength,stratumRoughStrength;
vec3 stratumWeights(vec3 n){
  vec3 w=pow(abs(n),vec3(5.));
  ${touchDevice?'if(w.x>=w.y&&w.x>=w.z)return vec3(1.,0.,0.);if(w.y>=w.z)return vec3(0.,1.,0.);return vec3(0.,0.,1.);':'return w/max(w.x+w.y+w.z,.0001);'}
}
vec3 stratumSample(sampler2D tex,vec3 p,vec3 w){
  vec3 value=vec3(0.);if(w.x>.005)value+=texture2D(tex,p.zy).rgb*w.x;if(w.y>.005)value+=texture2D(tex,p.xz).rgb*w.y;if(w.z>.005)value+=texture2D(tex,p.xy).rgb*w.z;return value;
}`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec3 stratumN=normalize(vStratumNormal),stratumUV=vStratumPosition*.55,stratumW=stratumWeights(stratumN);
float stratumBlend=${cave?'1.':'smoothstep(1.0,2.4,vStratumDepth)'};
${high&&!cave?'stratumBlend=max(stratumBlend,(1.-smoothstep(.26,.79,abs(stratumN.y)))*(1.-smoothstep(.01,.35,vStratumDepth)));':''}
if(stratumBlend>.005){vec3 rockColor=stratumSample(stratumColor,stratumUV,stratumW);float gray=dot(rockColor,vec3(.2126,.7152,.0722));rockColor=mix(rockColor,vec3(gray),.50);diffuseColor.rgb=mix(diffuseColor.rgb,rockColor*1.16,stratumBlend);}`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
if(stratumBlend>.005&&stratumRoughStrength>.0)roughnessFactor=mix(roughnessFactor,clamp(stratumSample(stratumRough,stratumUV,stratumW).r*roughnessFactor+.065,.16,1.),stratumBlend*stratumRoughStrength);`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
if(stratumBlend>.005&&stratumNormalStrength>.0){
  vec3 delta=vec3(0.);
  if(stratumW.x>.005){vec3 n=texture2D(stratumNormal,stratumUV.zy).xyz*2.-1.;delta+=vec3(0.,n.y,n.x)*stratumW.x;}
  if(stratumW.y>.005){vec3 n=texture2D(stratumNormal,stratumUV.xz).xyz*2.-1.;delta+=vec3(n.x,0.,n.y)*stratumW.y;}
  if(stratumW.z>.005){vec3 n=texture2D(stratumNormal,stratumUV.xy).xyz*2.-1.;delta+=vec3(n.x,n.y,0.)*stratumW.z;}
  delta-=stratumN*dot(delta,stratumN);
  vec3 detail=normalize(mat3(viewMatrix)*normalize(stratumN+delta*stratumNormalStrength));
  if(dot(normal,normalize(mat3(viewMatrix)*stratumN))<0.)detail=-detail;
  normal=normalize(mix(normal,detail,stratumBlend));
}`);
    };
    return m;
  }
  function planarUV(geometry,scale=.52){
    const position=geometry.getAttribute('position'),uv=new Float32Array(position.count*2);
    for(let i=0;i<position.count;i++){uv[i*2]=position.getX(i)*scale;uv[i*2+1]=position.getZ(i)*scale;}
    geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  }
  function softenNormals(geometry,amount){
    const positions=geometry.attributes.position,normals=geometry.attributes.normal,a=new T.Vector3(),b=new T.Vector3();
    if(!normals)return;
    for(let i=0;i<normals.count;i++){a.fromBufferAttribute(normals,i);b.fromBufferAttribute(positions,i).normalize();a.lerp(b,amount).normalize();normals.setXYZ(i,a.x,a.y,a.z);}
    normals.needsUpdate=true;
  }
  function pineGeometry(){
    if(foliage)return foliage;
    const positions=[],uv=[],colors=[],indices=[],rings=6,sides=21;
    for(let row=0;row<=rings;row++){
      const t=row/rings,baseRadius=.53*Math.pow(1-t,.86);const y=-.5+t;
      for(let j=0;j<=sides;j++){
        const a=j/sides*Math.PI*2,branch=Math.cos(a*7+row*.8)*.16+Math.sin(a*11+row*.45)*.07;
        const radius=baseRadius*(1+branch*(1-t));const height=y+(row===0?Math.sin(a*7)*.058:Math.sin(a*7+row*.6)*.045*(1-t));
        positions.push(Math.cos(a)*radius,height,Math.sin(a)*radius);uv.push(j/sides,t);
        const shade=.77+.18*t+.055*Math.cos(a*7+row*.8);colors.push(shade,shade,shade);
      }
    }
    for(let row=0;row<rings;row++)for(let j=0;j<sides;j++){
      const a=row*(sides+1)+j,b=a+sides+1;indices.push(a,b,a+1,a+1,b,b+1);
    }
    // 树冠底部的针叶枝条填满由外观几何形成的边缘。
    const base=positions.length/3;positions.push(0,-.47,0);uv.push(.5,.5);colors.push(.72,.72,.72);
    for(let j=0;j<sides;j++)indices.push(base,j,j+1);
    foliage=new T.BufferGeometry();foliage.setAttribute('position',new T.Float32BufferAttribute(positions,3));foliage.setAttribute('uv',new T.Float32BufferAttribute(uv,2));foliage.setAttribute('color',new T.Float32BufferAttribute(colors,3));foliage.setIndex(indices);foliage.computeVertexNormals();foliage.computeBoundingSphere();return foliage;
  }
  function rockGeometry(){
    if(sceneryRock)return sceneryRock;
    sceneryRock=new T.IcosahedronGeometry(.55,2);const position=sceneryRock.attributes.position,p=new T.Vector3();
    for(let i=0;i<position.count;i++){p.fromBufferAttribute(position,i);const n=noise(p.x*1.4+4,p.z*1.4+p.y*.5+4,8,876),bulge=.88+n*.20;p.multiplyScalar(bulge);p.y=Math.max(-.44,p.y);position.setXYZ(i,p.x,p.y,p.z);}
    sceneryRock.computeVertexNormals();softenNormals(sceneryRock,.46);sceneryRock.computeBoundingSphere();return sceneryRock;
  }
  function grassBladeGeometry(){
    if(grassGeometry)return grassGeometry;
    const p=[],c=[],indices=[];
    for(let i=0;i<7;i++){
      const a=i*2.39996,w=.024+hash(i,1,911)*.033,h=.23+hash(i,3,911)*.35,lean=.10+hash(i,2,911)*.17;
      const cx=Math.sin(a)*.11,cz=Math.cos(a)*.11,dx=Math.cos(a),dz=Math.sin(a),sideX=-dz*w,sideZ=dx*w,base=p.length/3;
      p.push(cx-sideX,0,cz-sideZ,cx+sideX,0,cz+sideZ,cx+dx*lean*.35-sideX*.7,h*.62,cz+dz*lean*.35-sideZ*.7,cx+dx*lean*.35+sideX*.7,h*.62,cz+dz*lean*.35+sideZ*.7,cx+dx*lean,h,cz+dz*lean);
      c.push(.36,.42,.24,.36,.42,.24,.66,.74,.40,.66,.74,.40,.93,.94,.61);
      indices.push(base,base+1,base+2,base+1,base+3,base+2,base+2,base+3,base+4);
    }
    grassGeometry=new T.BufferGeometry();grassGeometry.setAttribute('position',new T.Float32BufferAttribute(p,3));grassGeometry.setAttribute('color',new T.Float32BufferAttribute(c,3));grassGeometry.setIndex(indices);grassGeometry.computeVertexNormals();return grassGeometry;
  }
  function setCoverFactor(factor){coverFactor=factor;}
  function applyCoverFactor(mesh){if(mesh)mesh.count=Math.min(mesh.userData.fullCount,Math.floor(mesh.userData.fullCount*coverFactor));}
  function buildCover(bounds,world,{height,depth,biomeAt,wetGround,pathDistance,camp}){
    grassMaterial ||= windMaterial(new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,side:T.DoubleSide,roughness:.96,flatShading:false}));
    const originX=bounds.gx*2-world.extent,originZ=bounds.gz*2-world.extent,seed=world.seed??19341,records=[];
    const shades={forest:0x76a36a,grass:0x9db966,riparian:0x7da76b,wetland:0x77ad83,alpine:0x98b878,scrub:0xb4a16a,island:0x85b56f,coast:0xb7bb79};
    for(let i=0;i<610;i++){
      const x=originX+hash(i,1,seed+bounds.gx*413+bounds.gz*997)*bounds.w*2,z=originZ+hash(i,2,seed+bounds.gx*413+bounds.gz*997)*bounds.h*2;
      if(pathDistance(x,z)<1.8||Math.hypot(x-camp.x,z-camp.z)<7.5)continue;
      const y=height(x,z),region=biomeAt(x,z,y),color=shades[region];if(!color||y<.25||depth(x,z)>.10||wetGround(x,z))continue;
      if((region==='coast'||region==='scrub')&&hash(i,3,seed)>.36)continue;
      if(noise(x*.17,z*.17,5,seed)<.31)continue;
      const scale=.58+hash(i,4,seed)*.95;records.push({x,y,z,scale,rotation:hash(i,5,seed)*Math.PI*2,color:new T.Color(color).multiplyScalar(.75+hash(i,6,seed)*.30)});
    }
    if(!records.length)return null;
    const mesh=new T.InstancedMesh(grassBladeGeometry(),grassMaterial,records.length),dummy=new T.Object3D();mesh.name='地表草丛细节';mesh.receiveShadow=true;
    for(let i=0;i<records.length;i++){const r=records[i];dummy.position.set(r.x,r.y-.018,r.z);dummy.scale.setScalar(r.scale);dummy.rotation.y=r.rotation;dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,r.color);}
    mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;mesh.computeBoundingSphere();mesh.userData.fullCount=records.length;mesh.userData.records=records;applyCoverFactor(mesh);return mesh;
  }
  function refreshCover(mesh,depth){
    if(!mesh)return;const dummy=new T.Object3D();let modified=false;
    mesh.userData.records.forEach((r,i)=>{const removed=depth(r.x,r.z)>.10;if(removed===Boolean(r.removed))return;r.removed=removed;dummy.position.set(r.x,r.y-.018,r.z);dummy.rotation.y=r.rotation;dummy.scale.setScalar(removed?0:r.scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);modified=true;});
    if(modified)mesh.instanceMatrix.needsUpdate=true;
  }
  // 对每个实例使用当前相机的视锥，并用真实不透明三角面构建保守的粗粒度遮挡深度图。
  class SceneVisibility{
    constructor(camera,occluders=[]){
      camera.updateWorldMatrix(true,false);this.camera=camera;this.view=camera.matrixWorldInverse.clone();this.projection=camera.projectionMatrix.clone();this.clip=new T.Matrix4().multiplyMatrices(this.projection,this.view);this.frustum=new T.Frustum().setFromProjectionMatrix(this.clip);
      this.width=48;this.height=28;this.depth=new Float32Array(this.width*this.height).fill(Infinity);this.hasOccluders=false;this.center=new T.Vector3();this.stats={tested:0,visible:0,frustum:0,occluded:0,coveredTiles:0,buildMs:0};
      const start=performance.now();for(const mesh of occluders){if(mesh.visible&&this.frustum.intersectsObject(mesh))this.rasterMesh(mesh);if(performance.now()-start>7)break;}
      this.stats.coveredTiles=this.depth.reduce((count,z)=>count+Number(Number.isFinite(z)),0);this.hasOccluders=this.stats.coveredTiles>0;this.stats.buildMs=performance.now()-start;
    }
    rasterMesh(mesh){
      mesh.updateWorldMatrix(true,false);const position=mesh.geometry.attributes.position,indices=mesh.geometry.index,matrix=new T.Matrix4().multiplyMatrices(this.clip,mesh.matrixWorld).elements,w=this.width,h=this.height,points=new Float32Array(position.count*3);
      for(let i=0;i<position.count;i++){const x=position.getX(i),y=position.getY(i),z=position.getZ(i),d=matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15],offset=i*3;points[offset+2]=d;if(d<=this.camera.near)continue;points[offset]=((matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])/d*.5+.5)*w;points[offset+1]=((matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])/d*.5+.5)*h;}
      const total=indices?indices.count:position.count,edge=(ax,ay,bx,by,x,y)=>(bx-ax)*(y-ay)-(by-ay)*(x-ax);
      for(let i=0;i<total;i+=3){const a=(indices?indices.getX(i):i)*3,b=(indices?indices.getX(i+1):i+1)*3,c=(indices?indices.getX(i+2):i+2)*3;if(Math.min(points[a+2],points[b+2],points[c+2])<=this.camera.near)continue;
        const ax=points[a],ay=points[a+1],bx=points[b],by=points[b+1],cx=points[c],cy=points[c+1],area=edge(ax,ay,bx,by,cx,cy);if(area<=.0001)continue;
        const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),right=Math.min(w-1,Math.floor(Math.max(ax,bx,cx))-1),bottom=Math.max(0,Math.ceil(Math.min(ay,by,cy))),top=Math.min(h-1,Math.floor(Math.max(ay,by,cy))-1),depth=Math.max(points[a+2],points[b+2],points[c+2]);
        for(let y=bottom;y<=top;y++)for(let x=left;x<=right;x++){
          // 只接受被单个真实三角面完整覆盖的格子，细小缝隙和洞口保持可见。
          const e1=edge(ax,ay,bx,by,x+(by>ay?1:0),y+(bx<ax?1:0)),e2=edge(bx,by,cx,cy,x+(cy>by?1:0),y+(cx<bx?1:0)),e3=edge(cx,cy,ax,ay,x+(ay>cy?1:0),y+(ax<cx?1:0));if(Math.min(e1,e2,e3)<.00001)continue;
          const cell=y*w+x;this.depth[cell]=Math.min(this.depth[cell],depth);
        }
      }
    }
    hiddenByTerrain(sphere){
      if(!this.hasOccluders)return false;const p=this.center.copy(sphere.center).applyMatrix4(this.view),r=sphere.radius,d=-p.z,near=d-r;if(near<=this.camera.near)return false;
      const sx=this.projection.elements[0],sy=this.projection.elements[5],far=d+r,xs=[(p.x-r)/near,(p.x-r)/far,(p.x+r)/near,(p.x+r)/far],ys=[(p.y-r)/near,(p.y-r)/far,(p.y+r)/near,(p.y+r)/far],w=this.width,h=this.height;
      const left=Math.max(0,Math.floor((Math.min(...xs)*sx*.5+.5)*w)),right=Math.min(w-1,Math.floor((Math.max(...xs)*sx*.5+.5)*w)),bottom=Math.max(0,Math.floor((Math.min(...ys)*sy*.5+.5)*h)),top=Math.min(h-1,Math.floor((Math.max(...ys)*sy*.5+.5)*h));if(left>right||bottom>top)return false;
      for(let y=bottom;y<=top;y++)for(let x=left;x<=right;x++)if(this.depth[y*w+x]>=near-.35)return false;return true;
    }
    test(sphere){this.stats.tested++;if(!this.frustum.intersectsSphere(sphere)){this.stats.frustum++;return false;}if(this.hiddenByTerrain(sphere)){this.stats.occluded++;return false;}this.stats.visible++;return true;}
  }
  function createVisibility(camera,world,occlusion=true){const occluders=[];if(occlusion){
      // 营地、遗迹及巨兽岩石巢穴也使用实际封闭面作为遮挡体，避免把墙的空洞当成实体。
      for(const root of [...world.occluderRoots||[],...world.habitats.filter(h=>h.species.id==='rock').map(h=>h.visual)])if(root.visible&&root.position.distanceTo(camera.position)<48)root.traverseVisible(mesh=>{if(mesh.isMesh&&!mesh.material.transparent&&!mesh.material.alphaTest&&Math.max(mesh.scale.x,mesh.scale.y,mesh.scale.z)>1.3)occluders.push(mesh);});
      for(const chunk of world.stream.active.values()){if(chunk.cave.visible)occluders.push(chunk.cave);occluders.push(chunk.terrain);}
    }return new SceneVisibility(camera,occluders);}
  // 原实例保持原始编号与矩阵，阴影仍使用完整的投影体；颜色通道绘制压紧后的可见实例。
  function cullChunkInstances(world,visibility){
    const cleanups=[],matrix=new T.Matrix4(),local=new T.Matrix4(),sphere=new T.Sphere();
    for(const chunk of world.stream.active.values())for(const source of [...chunk.instances.map(bucket=>bucket.mesh),chunk.cover].filter(Boolean)){
      if(!source.visible||!source.count)continue;source.updateWorldMatrix(true,false);if(!source.geometry.boundingSphere)source.geometry.computeBoundingSphere();
      chunk.visibilityProxies ||= new Map();let state=chunk.visibilityProxies.get(source);
      if(!state){const proxy=new T.InstancedMesh(source.geometry,source.material,source.instanceMatrix.count);proxy.name='可见实例 '+source.name;proxy.visible=false;proxy.frustumCulled=false;proxy.castShadow=false;proxy.receiveShadow=source.receiveShadow;proxy.instanceMatrix.setUsage(T.DynamicDrawUsage);source.parent.add(proxy);state={proxy,active:false,count:0,before:source.onBeforeRender,after:source.onAfterRender};chunk.visibilityProxies.set(source,state);
        source.onBeforeRender=function(...args){state.before.apply(this,args);if(state.active){state.count=this.count;this.count=0;}};
        source.onAfterRender=function(...args){if(state.active)this.count=state.count;state.after.apply(this,args);};
      }
      const {proxy}=state;proxy.geometry=source.geometry;proxy.material=source.material;if(source.instanceColor&&!proxy.instanceColor)proxy.instanceColor=new T.InstancedBufferAttribute(new Float32Array(source.instanceColor.array.length),3).setUsage(T.DynamicDrawUsage);
      let count=0;const sourceMatrices=source.instanceMatrix.array,targetMatrices=proxy.instanceMatrix.array,colors=source.instanceColor?.array,targetColors=proxy.instanceColor?.array;
      for(let i=0;i<source.count;i++){local.fromArray(sourceMatrices,i*16);if(local.getMaxScaleOnAxis()<.0001)continue;matrix.multiplyMatrices(source.matrixWorld,local);sphere.copy(source.geometry.boundingSphere).applyMatrix4(matrix);sphere.radius*=source===chunk.cover?1.3:1.07;if(!visibility.test(sphere))continue;targetMatrices.set(sourceMatrices.subarray(i*16,i*16+16),count*16);if(colors)targetColors.set(colors.subarray(i*3,i*3+3),count*3);count++;}
      if(count===source.count)continue;proxy.count=count;proxy.visible=count>0;if(count){proxy.instanceMatrix.needsUpdate=true;if(proxy.instanceColor)proxy.instanceColor.needsUpdate=true;}
      state.active=true;if(!source.castShadow)source.visible=false;cleanups.push(()=>{state.active=false;source.visible=true;proxy.visible=false;});
    }
    return ()=>{for(const cleanup of cleanups)cleanup();};
  }
  function releaseVisibility(chunk){for(const [source,state] of chunk.visibilityProxies||[]){source.onBeforeRender=state.before;source.onAfterRender=state.after;state.proxy.removeFromParent();state.proxy.dispose();}chunk.visibilityProxies?.clear();}
  function cullOccludedMeshes(world,scene,visibility){
    if(!visibility.hasOccluders)return ()=>{};const terrain=new Set(),restore=[],sphere=new T.Sphere();for(const chunk of world.stream.active.values()){terrain.add(chunk.terrain);terrain.add(chunk.cave);}
    scene.traverseVisible(mesh=>{
      if(!mesh.isMesh||mesh.isInstancedMesh||!mesh.frustumCulled||terrain.has(mesh)||Array.isArray(mesh.material)||mesh.material.transparent||mesh.material.side!==T.FrontSide)return;
      const geometry=mesh.geometry;if(!geometry.boundingSphere)geometry.computeBoundingSphere();mesh.updateWorldMatrix(true,false);sphere.copy(mesh.boundingSphere||geometry.boundingSphere).applyMatrix4(mesh.matrixWorld);if(mesh.isSkinnedMesh)sphere.radius*=1.15;
      if(sphere.radius<.7||!visibility.frustum.intersectsSphere(sphere)||visibility.test(sphere))return;
      if(!mesh.castShadow){mesh.visible=false;restore.push(()=>{mesh.visible=true;});return;}
      // 颜色绘制跳过遮挡物，太阳阴影仍以原网格计算；共享几何的绘制范围在本次调用结束时恢复。
      const before=mesh.onBeforeRender,after=mesh.onAfterRender,range=geometry.drawRange;let count=range.count;
      mesh.onBeforeRender=function(...args){before.apply(this,args);count=range.count;range.count=0;};mesh.onAfterRender=function(...args){range.count=count;after.apply(this,args);};restore.push(()=>{mesh.onBeforeRender=before;mesh.onAfterRender=after;range.count=count;});
    });return ()=>{for(const reset of restore)reset();};
  }

  function waterMaterial(options){
    const m=new T.MeshStandardMaterial({...options,roughness:.22,metalness:0});const clock={value:0};m.userData.clock=clock;
    const reflection={map:{value:null},matrix:{value:new T.Matrix4()},amount:{value:0},rain:{value:0}};m.userData.reflection=reflection;
    m.onBeforeCompile=shader=>{
      shader.uniforms.wildvaleTime=clock;
      shader.uniforms.wildvaleReflection=reflection.map;shader.uniforms.wildvaleReflectionMatrix=reflection.matrix;shader.uniforms.wildvaleReflectionAmount=reflection.amount;shader.uniforms.wildvaleRain=reflection.rain;
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wildvaleWaterPos; varying float wildvaleDepth; attribute float waterDepth;')
        .replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nwildvaleWaterPos=(modelMatrix*vec4(transformed,1.0)).xyz; wildvaleDepth=waterDepth;');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 wildvaleWaterPos; varying float wildvaleDepth; uniform float wildvaleTime;
        uniform sampler2D wildvaleReflection;uniform mat4 wildvaleReflectionMatrix;uniform float wildvaleReflectionAmount;uniform float wildvaleRain;
        vec2 waveSlope(vec2 p){float t=wildvaleTime;return vec2(sin(p.x*2.15+p.y*.85+t*1.65)*.125+sin(p.x*4.4-p.y*3.1-t*1.0)*.059+cos(p.y*8.2+p.x*2.0+t*2.2)*.037,cos(p.y*1.93-p.x*.73+t*1.33)*.13+cos(p.x*3.4+p.y*3.1-t*1.5)*.065+sin(p.y*7.1-p.x*2.4+t*2.0)*.032);}`)
        .replace('#include <color_fragment>',`#include <color_fragment>
          vec2 wp=wildvaleWaterPos.xz;
          float depthFactor=smoothstep(.2,5.0,wildvaleDepth);
          vec3 shallow=vec3(.065,.29,.255),deep=vec3(.012,.078,.135);
          vec2 surfaceSlope=waveSlope(wp);
          vec3 surfaceNormal=normalize(vec3(-surfaceSlope.x,1.,-surfaceSlope.y));
          float fresnel=pow(1.0-abs(dot(normalize(cameraPosition-wildvaleWaterPos),surfaceNormal)),4.0);
          float waveBreak=.5+.5*sin(wp.x*5.7+wp.y*3.9+sin(wp.y*2.6-wildvaleTime)*1.9+wildvaleTime*2.0);
          float choppy=.5+.5*cos(wp.y*11.4-wp.x*8.2+sin(wp.x*3.1+wildvaleTime*.7)*2.0);
          float shore=1.-smoothstep(.035,.28,wildvaleDepth);
          float foam=shore*smoothstep(.68,.98,waveBreak*choppy+.18)*.52;
          vec3 reflectedSky=wildvaleWaterPos.y<-.3?vec3(.10,.22,.26):vec3(.31,.43,.49);
          diffuseColor.rgb=mix(mix(shallow,deep,depthFactor),reflectedSky,fresnel*.68)+foam*vec3(.52,.58,.54);
          diffuseColor.a*=mix(.42,1.,max(fresnel,depthFactor));`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
          vec2 wave=waveSlope(wildvaleWaterPos.xz);
          vec2 rainCell=wildvaleWaterPos.xz*2.75;vec2 local=fract(rainCell)-.5;float dropDistance=length(local);float age=fract(wildvaleTime*1.4+fract(sin(dot(floor(rainCell),vec2(127.1,311.7)))*43758.5453));
          wave+=normalize(local+vec2(.0001))*cos((dropDistance-age*.78)*42.)*exp(-abs(dropDistance-age*.78)*23.)*(1.-age)*wildvaleRain*.19;
          vec3 waveNormal=normalize(vec3(-wave.x,1.,-wave.y));
          normal=normalize(mat3(viewMatrix)*waveNormal)*(gl_FrontFacing?1.:-1.);`)
        .replace('#include <opaque_fragment>',`if(wildvaleReflectionAmount>0.0){
          vec4 reflected=wildvaleReflectionMatrix*vec4(wildvaleWaterPos,1.0);
          vec2 q=reflected.xy/max(.001,reflected.w)+waveSlope(wildvaleWaterPos.xz)*.025;
          float valid=step(0.,q.x)*step(q.x,1.)*step(0.,q.y)*step(q.y,1.);
          float grazing=pow(1.-abs(dot(normalize(cameraPosition-wildvaleWaterPos),vec3(0.,1.,0.))),3.0);
          outgoingLight=mix(outgoingLight,texture2D(wildvaleReflection,clamp(q,0.,1.)).rgb,wildvaleReflectionAmount*(.13+.82*grazing)*valid);
        }\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey=()=> 'wildvale-water-reflection-4';return m;
  }
  function setWaterDepth(geometry,sample){
    const pos=geometry.attributes.position,depths=new Float32Array(pos.count);
    for(let i=0;i<pos.count;i++)depths[i]=Math.max(0,sample(pos.getX(i),pos.getY(i),pos.getZ(i)));
    geometry.setAttribute('waterDepth',new T.BufferAttribute(depths,1));
  }
  function shadow(){
    if(!shadowTexture){const size=64,data=new Uint8Array(size*size*4);for(let y=0;y<size;y++)for(let x=0;x<size;x++){const r=Math.hypot((x+.5-size/2)/(size/2),(y+.5-size/2)/(size/2)),i=(y*size+x)*4;data[i]=data[i+1]=data[i+2]=0;data[i+3]=Math.round(255*Math.pow(Math.max(0,1-r*r),2.3));}shadowTexture=new T.DataTexture(data,size,size);shadowTexture.needsUpdate=true;shadowTexture.minFilter=T.LinearFilter;shadowTexture.magFilter=T.LinearFilter;}
    const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity:.27,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));mesh.rotation.x=-Math.PI/2;mesh.renderOrder=1;mesh.visible=false;return mesh;
  }
  function effectTexture(fire){
    const size=128,data=new Uint8Array(size*size*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const u=x/(size-1),v=y/(size-1),p=(y*size+x)*4;
      if(fire){const height=1-v,center=.5+(noise(height,.37,8,81)-.5)*.19*height,width=.28*Math.pow(1-height,.64)+.015,side=Math.abs(u-center)/width,edge=clamp(1-side,0,1)*clamp(height*12,0,1)*clamp((1-height)*7,0,1),inner=clamp(1-side*1.7,0,1)*clamp(1-height,0,1);
        data[p]=255;data[p+1]=Math.round(85+170*inner);data[p+2]=Math.round(20+208*inner*inner);data[p+3]=Math.round(255*Math.pow(edge,.7));
      }else{const r=Math.hypot((u-.5)*2,(v-.5)*2),cloud=clamp((1-r)*1.8,0,1)*(.6+.4*noise(u,v,8,81));data[p]=data[p+1]=data[p+2]=210;data[p+3]=Math.round(255*cloud*cloud);}
    }
    const texture=new T.DataTexture(data,size,size);texture.colorSpace=T.SRGBColorSpace;texture.flipY=true;texture.needsUpdate=true;texture.minFilter=T.LinearFilter;texture.magFilter=T.LinearFilter;return texture;
  }
  function effectSprite(fire){
    const texture=fire?(fireTexture ||= effectTexture(true)):(smokeTexture ||= effectTexture(false));
    return new T.Sprite(new T.SpriteMaterial({map:texture,color:fire?0xffe4bc:0xb3b9b0,transparent:true,opacity:fire?.96:.23,depthWrite:false,blending:fire?T.AdditiveBlending:T.NormalBlending}));
  }

  function createPipeline(renderer){
    const supported=renderer.capabilities.isWebGL2,hdrSupported=supported&&renderer.extensions.has('EXT_color_buffer_float');
    if(!supported)return {supported:false,hdrSupported:false,enabled:false,resize(){},setCaveScatter(){},setSunScatter(){},setCinematic(){},setAtmosphere(){},snapshot:()=>({active:false,hdr:false,passes:0}),sunScatterActive:false,render:(scene,camera)=>renderer.render(scene,camera)};
    const colorType=hdrSupported?T.HalfFloatType:T.UnsignedByteType;
    const target=new T.WebGLRenderTarget(1,1,{type:colorType,depthBuffer:true,stencilBuffer:false});
    target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);target.texture.generateMipmaps=false;
    // 高清使用独立半分辨率遮蔽和低分辨率辉光缓冲，避免每个全屏像素重复计算邻域光照。
    const aoTarget=new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false}),bloomTarget=new T.WebGLRenderTarget(1,1,{type:colorType,depthBuffer:false,stencilBuffer:false}),bloomTemp=bloomTarget.clone(),scatterTarget=new T.WebGLRenderTarget(1,1,{type:colorType,depthBuffer:false,stencilBuffer:false});
    const uniforms={colorTexture:{value:target.texture},depthTexture:{value:target.depthTexture},aoTexture:{value:aoTarget.texture},bloomTexture:{value:bloomTarget.texture},resolution:{value:new T.Vector2(1,1)},aoResolution:{value:new T.Vector2(1,1)},cameraNear:{value:.1},cameraFar:{value:700},projectionScale:{value:new T.Vector2(1,1)},strength:{value:1},caveScatter:{value:0},scatterTime:{value:0},sunScatter:{value:0},sunDepth:{value:null},sunMatrix:{value:new T.Matrix4()},worldFromView:{value:new T.Matrix4()},sunDirection:{value:new T.Vector3()},sunDirectionView:{value:new T.Vector3()},sunTint:{value:new T.Color()},sunTexel:{value:new T.Vector2(1/2048,1/2048)},cinematic:{value:0},mobile:{value:0},daylight:{value:1},cloud:{value:0},mist:{value:0},fogTint:{value:new T.Color()},focusDistance:{value:16},fogStart:{value:17},fogEnd:{value:50},rimStrength:{value:0}};
    uniforms.scatterTexture={value:scatterTarget.texture};uniforms.scatterActive={value:0};uniforms.effectDetail={value:1};uniforms.scatterResolution={value:new T.Vector2(1,1)};
    const screenVertex='varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
    // 体积光在独立的低分辨率缓冲中计算，主画面只采样结果。
    const scatterMaterial=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:screenVertex,fragmentShader:`
      varying vec2 vUv;uniform sampler2D depthTexture,sunDepth;uniform vec2 projectionScale,scatterResolution,sunTexel;uniform float cameraNear,cameraFar,sunScatter,caveScatter,scatterTime,effectDetail,cloud,fogEnd;uniform mat4 sunMatrix,worldFromView;uniform vec3 sunDirection,sunTint;
      #include <packing>
      float zAt(vec2 uv){float depth=texture2D(depthTexture,uv).r;return cameraNear*cameraFar/((cameraFar-cameraNear)*depth-cameraFar);}
      vec3 posAt(vec2 uv){float z=zAt(uv);return vec3((uv*2.-1.)*(-z)/projectionScale,z);}
      float solarVisibility(vec3 world){vec4 p=sunMatrix*vec4(world,1.);vec3 q=p.xyz/p.w;if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.||q.z<=0.||q.z>=1.)return 0.;return step(q.z-.00055,unpackRGBAToDepth(texture2D(sunDepth,q.xy)));}
      void main(){vec3 ray=normalize(vec3((vUv*2.-1.)/projectionScale,-1.)),color=vec3(0.);float limit=length(posAt(vUv)),transmission=1.;float jitter=fract(sin(dot(floor(vUv*scatterResolution),vec2(12.9898,78.233)))*43758.5453);
        if(caveScatter>0.){float distance=min(8.,limit),amount=0.,steps=mix(7.,14.,effectDetail);for(int i=0;i<14;i++){if(float(i)>=steps)break;float travel=(float(i)+jitter)*distance/steps;vec3 s=ray*travel-vec3(.28,-.29,-.08);float depth=-s.z,radius=.08+max(0.,depth)*.35;float cone=(1.-smoothstep(radius*.58,radius,length(s.xy)))*smoothstep(.04,.35,depth);amount+=cone*(.80+.20*sin(dot(s,vec3(13.1,9.7,2.4))+scatterTime*.7))*exp(-max(0.,depth)*.20)*distance/steps;}color+=vec3(1.,.77,.49)*amount*.057*caveScatter;}
        if(sunScatter>0.){vec3 direction=normalize(mat3(worldFromView)*ray),origin=worldFromView[3].xyz;float distance=min(mix(39.,min(39.,fogEnd*.82),cloud),limit),steps=mix(8.,16.,effectDetail),stepLength=distance/steps,scattered=0.,unlit=0.;for(int i=0;i<16;i++){if(float(i)>=steps)break;vec3 samplePoint=origin+direction*(float(i)+.25+jitter*.65)*stepLength;float visibility=solarVisibility(samplePoint),density=(.82+.18*sin(samplePoint.x*.31+samplePoint.z*.27+samplePoint.y*.62+scatterTime*.09))*exp(-(float(i)+.25)*stepLength*.024);scattered+=visibility*density*stepLength;unlit+=(1.-visibility)*density*stepLength;}float mu=max(0.,dot(direction,sunDirection)),phase=.32+1.65*pow(mu,5.);color+=sunTint*scattered/(1.+scattered*.035)*phase*(.70+.30*smoothstep(.0,5.,unlit))*.019*sunScatter;transmission=exp(-distance*.004*sunScatter);}
        gl_FragColor=vec4(color,transmission);
      }`});
    const aoMaterial=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:screenVertex,fragmentShader:`
      varying vec2 vUv; uniform sampler2D depthTexture; uniform vec2 projectionScale,resolution; uniform float cameraNear,cameraFar,mobile,effectDetail;
      float zAt(vec2 uv){float depth=texture2D(depthTexture,uv).r;return cameraNear*cameraFar/((cameraFar-cameraNear)*depth-cameraFar);}
      vec3 posAt(vec2 uv){float z=zAt(uv);return vec3((uv*2.-1.)*(-z)/projectionScale,z);}
      void main(){float depth=texture2D(depthTexture,vUv).r;if(depth>.99996){gl_FragColor=vec4(1.);return;}
        vec3 p=posAt(vUv);vec2 px=1./resolution;
        vec3 dx=posAt(vUv+vec2(px.x,0.))-p,dx2=p-posAt(vUv-vec2(px.x,0.));
        vec3 dy=posAt(vUv+vec2(0.,px.y))-p,dy2=p-posAt(vUv-vec2(0.,px.y));
        vec3 n=normalize(cross(abs(dx.z)<abs(dx2.z)?dx:dx2,abs(dy.z)<abs(dy2.z)?dy:dy2)+vec3(0.,0.,.0000001));if(n.z<0.)n=-n;
        float distanceToCamera=-p.z,radius=mix(.48,1.24,smoothstep(3.,18.,distanceToCamera));
        vec2 radiusUV=clamp(radius*projectionScale/max(1.,distanceToCamera)*.5,vec2(.002),vec2(.10));
        float blocked=0.,samples=0.;float angle=fract(sin(dot(floor(vUv*resolution*.5),vec2(12.9898,78.233)))*43758.5453)*6.2831853;
        float count=mix(5.,mix(12.,8.,mobile),effectDetail);for(int i=0;i<12;i++){if(float(i)>=count)break;float index=float(i),a=angle+index*2.3999632;float ring=.28+.72*sqrt((index+.5)/count);
          vec2 q=vUv+vec2(cos(a),sin(a))*radiusUV*ring;if(q.x<=0.||q.x>=1.||q.y<=0.||q.y>=1.)continue;
          vec3 ray=posAt(q)-p;float d=length(ray);if(d>.025&&d<radius*1.65){float horizon=max(dot(n,ray/d)-.045,0.);blocked+=horizon*(1.-smoothstep(radius*.45,radius*1.65,d));}samples+=1.;}
        float occlusion=1.-clamp(blocked/max(1.,samples)*2.0,0.,.53);occlusion=mix(occlusion,1.,smoothstep(32.,56.,distanceToCamera));gl_FragColor=vec4(vec3(occlusion),1.);
      }`});
    const glowUniforms={source:{value:target.texture},texel:{value:new T.Vector2(1,1)},direction:{value:new T.Vector2()},extract:{value:1},hdr:{value:hdrSupported?1:0}};
    const glowMaterial=new T.ShaderMaterial({uniforms:glowUniforms,depthTest:false,depthWrite:false,toneMapped:false,vertexShader:screenVertex,fragmentShader:`
      varying vec2 vUv;uniform sampler2D source;uniform vec2 texel,direction;uniform float extract,hdr;
      void main(){vec3 c;if(extract>.5){c=(texture2D(source,vUv+texel*vec2(-.65,-.65)).rgb+texture2D(source,vUv+texel*vec2(.65,-.65)).rgb+texture2D(source,vUv+texel*vec2(-.65,.65)).rgb+texture2D(source,vUv+texel*vec2(.65,.65)).rgb)*.25;float l=max(c.r,max(c.g,c.b));c*=smoothstep(mix(.63,.90,hdr),mix(.96,1.75,hdr),l)*min(1.,3./max(.1,l));}
        else{vec2 stepUV=texel*direction;c=texture2D(source,vUv).rgb*.227027;c+=(texture2D(source,vUv+stepUV*1.384615).rgb+texture2D(source,vUv-stepUV*1.384615).rgb)*.316216;c+=(texture2D(source,vUv+stepUV*3.230769).rgb+texture2D(source,vUv-stepUV*3.230769).rgb)*.070270;}gl_FragColor=vec4(c,1.);}
      `});
    const postMaterial=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`
      varying vec2 vUv; uniform sampler2D colorTexture,depthTexture,aoTexture,bloomTexture,scatterTexture; uniform vec2 resolution,projectionScale,aoResolution; uniform float cameraNear,cameraFar,strength,caveScatter,scatterTime,scatterActive,effectDetail;
      uniform sampler2D sunDepth; uniform mat4 sunMatrix,worldFromView; uniform vec3 sunDirection,sunDirectionView,sunTint,fogTint; uniform float sunScatter,cinematic,mobile,daylight,cloud,mist,focusDistance,fogStart,fogEnd,rimStrength; uniform vec2 sunTexel;
      #include <packing>
      float zAt(vec2 uv){float depth=texture2D(depthTexture,uv).r;return cameraNear*cameraFar/((cameraFar-cameraNear)*depth-cameraFar);}
      vec3 posAt(vec2 uv){float z=zAt(uv);return vec3((uv*2.-1.)*(-z)/projectionScale,z);}
      float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
      // 对原场景的高对比边缘沿切线滤波，保留近景纹理，减少树叶和远景轮廓的锯齿。
      vec3 edgeAA(vec3 center,vec2 pixel){
        float a=luma(texture2D(colorTexture,vUv+pixel*vec2(-1.,-1.)).rgb),b=luma(texture2D(colorTexture,vUv+pixel*vec2(1.,-1.)).rgb);
        float c=luma(texture2D(colorTexture,vUv+pixel*vec2(-1.,1.)).rgb),d=luma(texture2D(colorTexture,vUv+pixel*vec2(1.,1.)).rgb),m=luma(center);
        float low=min(m,min(min(a,b),min(c,d))),high=max(m,max(max(a,b),max(c,d)));if(high-low<max(.032,high*.16))return center;
        vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float reduce=max((a+b+c+d)*.03125,.008);
        dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+reduce),vec2(-3.5),vec2(3.5))*pixel;
        vec3 inner=(texture2D(colorTexture,vUv-dir/6.).rgb+texture2D(colorTexture,vUv+dir/6.).rgb)*.5;
        vec3 outer=inner*.5+(texture2D(colorTexture,vUv-dir*.5).rgb+texture2D(colorTexture,vUv+dir*.5).rgb)*.25;
        float filtered=luma(outer);return mix(center,filtered<low||filtered>high?inner:outer,.78);
      }
      float filteredAO(float z){vec2 px=1./aoResolution;float total=0.,weight=0.;for(int i=0;i<4;i++){vec2 offset=vec2(mod(float(i),2.)-.5,floor(float(i)/2.)-.5)*px;vec2 q=clamp(vUv+offset,0.,1.);float w=exp(-abs(zAt(q)-z)*1.9);total+=texture2D(aoTexture,q).r*w;weight+=w;}return weight>.0001?total/weight:1.;}
      vec3 farFocus(vec3 center,float z){float travel=-z,blur=smoothstep(focusDistance,max(focusDistance+10.,fogEnd),travel);if(blur<.015)return center;float radius=blur*mix(5.5,4.0,mobile)*(resolution.y/800.);vec2 stepUV=radius/resolution;vec3 sum=center*2.;float weights=2.;for(int i=0;i<8;i++){if(float(i)>=mix(3.,mix(8.,6.,mobile),effectDetail))break;float a=float(i)*2.3999632;vec2 q=clamp(vUv+vec2(cos(a),sin(a))*stepUV*mix(.55,1.,mod(float(i),2.)),0.,1.);float sampleZ=zAt(q);float w=smoothstep(-3.,1.,z-sampleZ);sum+=texture2D(colorTexture,q).rgb*w;weights+=w;}return mix(center,sum/weights,blur*.91);}
      void main(){vec3 base=texture2D(colorTexture,vUv).rgb;float depth=texture2D(depthTexture,vUv).r;vec2 pixel=1./resolution;if(cinematic>.5&&effectDetail>.35)base=edgeAA(base,pixel);
        if(depth<.99996){vec3 p=posAt(vUv);vec3 n=normalize(cross(dFdx(p),dFdy(p))+vec3(0.,0.,.0000001));if(n.z<0.)n=-n;
          if(cinematic>.5){
            // 遮蔽和轮廓在浓雾中逐渐消失，避免远处已被雾遮住的几何深度重新显出条纹。
            float visibility=1.-smoothstep(fogStart,max(fogStart+1.,fogEnd),-p.z);
            base=mix(base,farFocus(base,p.z),smoothstep(.02,.21,visibility))*mix(1.,filteredAO(p.z),visibility*visibility);
            // 真实深度重建的轮廓光，仅在掠射表面、远侧轮廓和天光照射方向上增强。
            vec3 viewDirection=normalize(-p);float fresnel=pow(1.-clamp(dot(n,viewDirection),0.,1.),3.0);
            float edgeDepth=max(max(p.z-zAt(vUv+vec2(pixel.x,0.)),p.z-zAt(vUv-vec2(pixel.x,0.))),max(p.z-zAt(vUv+vec2(0.,pixel.y)),p.z-zAt(vUv-vec2(0.,pixel.y))));
            float silhouette=smoothstep(.16,1.2,edgeDepth);float facing=clamp(dot(n,sunDirectionView),0.,1.);float backlit=.40+.60*max(0.,-dot(viewDirection,sunDirectionView));
            float rim=(fresnel*.65+silhouette*.22)*(.18+.82*facing)*backlit*rimStrength*(1.-smoothstep(27.,48.,-p.z));
            base+=sunTint*rim*.32*visibility;
            // 低处薄雾随风移动，远处逐渐丢失对比度，近处保留纹理。
            vec3 world=(worldFromView*vec4(p,1.)).xyz;float heightLayer=exp(-max(0.,world.y-worldFromView[3].y+1.)*.12);
            float drifting=.86+.14*sin(world.x*.07+world.z*.09+scatterTime*.19);
            float aerial=smoothstep(8.,max(18.,fogEnd),-p.z)*mist*heightLayer*drifting;base=mix(base,fogTint,aerial);
          }else{
          float occlusion=0.;float angle=.37;
          vec2 radius=clamp(.75*projectionScale/max(1.,-p.z)*.5,vec2(.003),vec2(.09));
          for(int i=0;i<6;i++){float a=angle+float(i)*1.0471976;float ring=.55+mod(float(i),2.)*.45;vec2 q=vUv+vec2(cos(a),sin(a))*radius*ring;
            if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec3 ray=posAt(q)-p;float distanceToSample=length(ray);if(distanceToSample>.035&&distanceToSample<1.65)occlusion+=max(dot(n,ray/distanceToSample)-.10,0.)*(1.-distanceToSample/1.65);}}
          base*=1.-clamp(occlusion*.13*strength,0.,.31);}
        }
        if(scatterActive>.5){vec4 scatter=texture2D(scatterTexture,vUv);base=base*scatter.a+scatter.rgb;}
        if(cinematic>.5){
          base+=texture2D(bloomTexture,vUv).rgb*mix(.23,.35,1.-daylight);
          // HDR 调色在 ACES 色调映射之前完成，暗部保留蓝色天光，受光区保留暖色。
          float lum=luma(base),dark=1.-smoothstep(.12,.62,lum),bright=smoothstep(.35,1.35,lum);
          float split=(.48+.52*daylight)*(1.-cloud*.55);base*=mix(vec3(1.),vec3(.74,.91,1.18),dark*split*.76);base*=mix(vec3(1.),vec3(1.12,1.025,.85),bright*daylight*.73);
          base*=mix(.92,1.035,smoothstep(.07,.65,lum));
          float sat=mix(.92,1.10,daylight)*(1.-cloud*.09);base=mix(vec3(luma(base)),base,sat);
          float vignette=1.-smoothstep(.20,.76,length((vUv-.5)*vec2(1.04,1.)))*.22;base*=vignette;
        }else{vec3 glow=vec3(0.);
        glow+=max(texture2D(colorTexture,vUv+vec2(pixel.x*4.,0.)).rgb-1.3,0.);glow+=max(texture2D(colorTexture,vUv-vec2(pixel.x*4.,0.)).rgb-1.3,0.);
        glow+=max(texture2D(colorTexture,vUv+vec2(0.,pixel.y*4.)).rgb-1.3,0.);glow+=max(texture2D(colorTexture,vUv-vec2(0.,pixel.y*4.)).rgb-1.3,0.);
        base+=glow*.035;vec3 around=(texture2D(colorTexture,vUv+vec2(pixel.x,0.)).rgb+texture2D(colorTexture,vUv-vec2(pixel.x,0.)).rgb+texture2D(colorTexture,vUv+vec2(0.,pixel.y)).rgb+texture2D(colorTexture,vUv-vec2(0.,pixel.y)).rgb)*.25;
        float contrast=abs(dot(base-around,vec3(.2126,.7152,.0722)));base=mix(base,around,smoothstep(.14,.45,contrast)*.20);
        float vignette=1.-smoothstep(.42,.91,length((vUv-.5)*vec2(1.1,1.)))*.09;base*=vignette;}
        gl_FragColor=vec4(base,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,1),quad=new T.Mesh(new T.PlaneGeometry(2,2),postMaterial);quad.frustumCulled=false;scene.add(quad);
    function pass(material,destination){quad.material=material;renderer.setRenderTarget(destination);renderer.render(scene,camera);}
    let solarLight=null,solarStrength=0;
    const pipeline={
      supported:true,hdrSupported,enabled:false,sunScatterActive:false,
      setCaveScatter(active,time){uniforms.caveScatter.value=active?1:0;uniforms.scatterTime.value=time;},
      setSunScatter(light,strength){solarLight=light;solarStrength=strength;},
      setCinematic(active,mobile){
        if(!active&&uniforms.cinematic.value){aoTarget.setSize(1,1);bloomTarget.setSize(1,1);bloomTemp.setSize(1,1);}
        uniforms.cinematic.value=active?1:0;uniforms.mobile.value=mobile?1:0;
      },
      setEffectDetail(detail){uniforms.effectDetail.value=detail;},
      setAtmosphere({daylight,cloud,mist,fogColor,focusDistance,fogStart,fogEnd,rim}){
        uniforms.daylight.value=daylight;uniforms.cloud.value=cloud;uniforms.mist.value=mist;
        uniforms.fogTint.value.copy(fogColor);uniforms.focusDistance.value=focusDistance;uniforms.fogStart.value=fogStart;uniforms.fogEnd.value=fogEnd;uniforms.rimStrength.value=rim;
      },
      snapshot(){return {active:this.enabled&&!!uniforms.cinematic.value,hdr:hdrSupported,ao:[aoTarget.width,aoTarget.height],bloom:[bloomTarget.width,bloomTarget.height],scatter:[scatterTarget.width,scatterTarget.height],scatterActive:!!uniforms.scatterActive.value,depthFocus:uniforms.focusDistance.value,fog:uniforms.mist.value,rim:uniforms.rimStrength.value,daylight:uniforms.daylight.value,cloud:uniforms.cloud.value,passes:this.enabled?((uniforms.cinematic.value?5:1)+(uniforms.scatterActive.value?1:0)):0};},
      resize(){
        if(!this.enabled)return;
        const size=renderer.getDrawingBufferSize(new T.Vector2());target.setSize(Math.max(1,size.x),Math.max(1,size.y));uniforms.resolution.value.copy(size);
        if(uniforms.cinematic.value){
          const detail=uniforms.effectDetail.value,aoScale=(uniforms.mobile.value?.40:.50)*(.65+.35*detail),bloomScale=(uniforms.mobile.value?.25:.33)*(.65+.35*detail);
          aoTarget.setSize(Math.max(1,Math.round(size.x*aoScale)),Math.max(1,Math.round(size.y*aoScale)));
          bloomTarget.setSize(Math.max(1,Math.round(size.x*bloomScale)),Math.max(1,Math.round(size.y*bloomScale)));
          bloomTemp.setSize(bloomTarget.width,bloomTarget.height);uniforms.aoResolution.value.set(aoTarget.width,aoTarget.height);
        }
        const scatterScale=.20+.13*uniforms.effectDetail.value;scatterTarget.setSize(Math.max(1,Math.round(size.x*scatterScale)),Math.max(1,Math.round(size.y*scatterScale)));uniforms.scatterResolution.value.set(scatterTarget.width,scatterTarget.height);
      },
      render(world,view){
      if(!this.enabled){this.sunScatterActive=false;uniforms.scatterActive.value=0;renderer.render(world,view);return;}
      uniforms.cameraNear.value=view.near;uniforms.cameraFar.value=view.far;uniforms.projectionScale.value.set(view.projectionMatrix.elements[0],view.projectionMatrix.elements[5]);
      renderer.setRenderTarget(target);renderer.render(world,view);
      const shadow=solarLight?.shadow;this.sunScatterActive=Boolean(solarStrength>0&&shadow?.map&&renderer.shadowMap.enabled);uniforms.sunScatter.value=this.sunScatterActive?solarStrength:0;
      uniforms.worldFromView.value.copy(view.matrixWorld);if(solarLight){uniforms.sunDirection.value.copy(solarLight.position).sub(solarLight.target.position).normalize();uniforms.sunDirectionView.value.copy(uniforms.sunDirection.value).transformDirection(view.matrixWorldInverse);uniforms.sunTint.value.copy(solarLight.color);}
      if(this.sunScatterActive){uniforms.sunDepth.value=shadow.map.texture;uniforms.sunMatrix.value.copy(shadow.matrix);uniforms.sunTexel.value.set(1/shadow.mapSize.x,1/shadow.mapSize.y);}
      uniforms.scatterActive.value=this.sunScatterActive||uniforms.caveScatter.value>0?1:0;if(uniforms.scatterActive.value)pass(scatterMaterial,scatterTarget);
      if(uniforms.cinematic.value){pass(aoMaterial,aoTarget);glowUniforms.source.value=target.texture;glowUniforms.texel.value.set(1/target.width,1/target.height);glowUniforms.extract.value=1;pass(glowMaterial,bloomTarget);glowUniforms.extract.value=0;glowUniforms.source.value=bloomTarget.texture;glowUniforms.texel.value.set(1/bloomTarget.width,1/bloomTarget.height);glowUniforms.direction.value.set(1.45,0);pass(glowMaterial,bloomTemp);glowUniforms.source.value=bloomTemp.texture;glowUniforms.direction.value.set(0,1.45);pass(glowMaterial,bloomTarget);}
      pass(postMaterial,null);
    }};return pipeline;
  }
  // 倒伏动画只记录瞬时表现；生命、碰撞与战利品继续使用原有规则。
  function startDeathPose(animal,model,roll,duration=.9,verticalOffset=0,targetY=0,legs=[]){
    animal.deathMotion={age:0,duration,roll,fromRoll:model?.rotation.z||0,fromPitch:model?.rotation.x||0,fromY:(model?.position.y||0)+verticalOffset,targetY,legs:legs.map(leg=>leg.rotation.x)};
  }
  function advanceDeathPose(animal,dt){const motion=animal.deathMotion;if(motion)motion.age=Math.min(motion.duration,motion.age+dt);}
  function deathProgress(animal){const motion=animal.deathMotion;if(!motion)return 1;const t=clamp(motion.age/motion.duration,0,1);return t*t*(3-2*t);}
  function poseDeath(animal,model,roll,targetY=0,legs=[]){
    const motion=animal.deathMotion,t=deathProgress(animal),mix=T.MathUtils.lerp;
    model.rotation.z=mix(motion?.fromRoll??roll,motion?.roll??roll,t);
    model.rotation.x=mix(motion?.fromPitch??0,.08,t)+Math.sin(t*Math.PI)*.11;
    model.position.y=mix(motion?.fromY??targetY,motion?.targetY??targetY,t);
    legs.forEach((leg,i)=>leg.rotation.x=mix(motion?.legs[i]??0,i%2?-.52:.52,t));return t;
  }
  const hitReactions=new Map();
  function hitReaction(animal,amount,source){
    if(!animal?.root||amount<=0)return;
    const root=animal.root,away=source?root.position.clone().sub(source):new T.Vector3(0,0,-1).applyQuaternion(root.quaternion);
    away.y=0;if(away.lengthSq()<.0001)away.set(0,0,-1);away.normalize();
    hitReactions.set(root,{age:0,away,strength:clamp(amount/26,.4,1.35),duration:animal.species ? .42 : .32});
  }
  function advanceReactions(dt){for(const [root,hit] of hitReactions){hit.age+=dt;if(hit.age>=hit.duration)hitReactions.delete(root);}}
  function applyHitReactions(){
    const restored=[];
    for(const [root,hit] of hitReactions){if(!root.visible||!root.parent)continue;const t=clamp(hit.age/hit.duration,0,1),pulse=(Math.sin(t*Math.PI)+.24*Math.sin(t*Math.PI*3))*(1-t)*hit.strength;
      restored.push([root,root.position.clone(),root.quaternion.clone()]);root.position.addScaledVector(hit.away,pulse*.21);root.position.y-=Math.abs(pulse)*.035;
      root.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(hit.away.z,0,-hit.away.x),pulse*.17));root.updateMatrixWorld(true);
    }
    return ()=>{for(const [root,position,rotation] of restored){root.position.copy(position);root.quaternion.copy(rotation);root.updateMatrixWorld(true);}};
  }
  window.WildvaleVisuals={touchDevice,tabletDevice,fitMobileTexture,material,terrainMaterial,planarUV,softenNormals,pineGeometry,rockGeometry,buildCover,refreshCover,applyCoverFactor,setCoverFactor,createVisibility,SceneVisibility,cullChunkInstances,cullOccludedMeshes,releaseVisibility,waterMaterial,setWaterDepth,shadow,effectSprite,createPipeline,windMaterial,updateWind,startDeathPose,advanceDeathPose,deathProgress,poseDeath,hitReaction,advanceReactions,applyHitReactions,clearReactions:()=>hitReactions.clear(),windSnapshot:()=>({time:windUniforms.windTime.value,strength:windUniforms.windStrength.value})};
})();
