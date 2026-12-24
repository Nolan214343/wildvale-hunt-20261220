/* 地表野生动物。生态状态始终存在，实体模型只在加载区块内构建。 */
(() => {
  'use strict';
  const V=window.Valley,{T,PI,p,geo,group,shape,rock,clamp,distance,height,baseHeight,biomeAt,wetGround}=V;
  const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),G=window.WildvaleVisuals;
  const legacyOrdinary=['forest','grass','wetland','rock','water'];
  const ordinary=[...legacyOrdinary,'river','riparian','alpine','scrub','coast','island'];
  const species=(id,name,region,form,motion,size,color,accent,hp,diet='grazer',speed=1.5,food=2)=>({id,name,region,form,motion,size,color,accent,hp,diet,speed,food});
  const catalog=[
    species('pineDeer','松冠鹿','forest','deer','land',1.1,0x91694d,0xd8c297,42,'grazer',2.1,3),
    species('shadowCat','林影豹','forest','cat','land',1.18,0x776449,0xd3aa6d,55,'predator',3.0,3),
    species('coneSquirrel','松塔松鼠','forest','squirrel','land',.60,0xc89050,0xe5c487,15,'grazer',2.2,1),
    species('goldHorse','金鬃野马','grass','horse','land',1.42,0xbe9258,0x51493b,65,'grazer',2.7,4),
    species('ridgeBison','角背野牛','grass','bison','land',1.6,0x624737,0xb29770,90,'territorial',1.7,5),
    species('runnerBird','疾足走鸟','grass','ostrich','land',1.12,0x795e56,0xe7d9a3,36,'grazer',3.3,3),
    species('reedBoar','芦苇野猪','wetland','boar','land',1.16,0x564938,0xc1ad85,58,'territorial',2.0,4),
    species('marshSnake','沼泽水蛇','wetland','snake','amphibious',1.18,0x4e7550,0xb9c185,31,'predator',1.9,2),
    species('mudFrog','泥鳞巨蛙','wetland','frog','amphibious',1.22,0x758c42,0xb9bc6d,32,'predator',1.7,2),
    species('cragGoat','岩角山羊','rock','goat','land',1.12,0xb0a293,0x65523d,45,'grazer',2.1,3),
    species('stoneLizard','石甲蜥','rock','lizard','land',1.0,0x6c7a6b,0xaaa599,38,'predator',2.0,2),
    species('cragEagle','岩巢鹰','rock','eagle','fly',1.12,0x605348,0xf1d6a2,35,'predator',3.5,2),
    species('silverCarp','银鳞鲤','water','fish','swim',1.02,0x8cb7b5,0xe5dca2,26,'grazer',1.8,2),
    species('blueCrab','蓝壳河蟹','water','crab','amphibious',.88,0x426e8e,0xdfa05e,34,'territorial',1.25,2),
    species('lakeGator','长吻湖鳄','water','gator','amphibious',1.5,0x566b49,0x9c9e63,78,'predator',2.2,5),
    species('emberLizard','熔纹蜥','volcano','fireLizard','land',1.22,0x4d4142,0xf06c33,48,'predator',2.15,3),
    species('magmaRhino','熔甲犀兽','volcano','rhino','land',1.7,0x524749,0xdc8040,110,'territorial',1.5,5),
    species('fireScorpion','赤焰蝎','volcano','scorpion','land',1.1,0x643b35,0xe4984c,44,'predator',1.9,2),
    species('snowWolf','雪原狼','frost','wolf','land',1.24,0xc4d5d5,0x758f9e,57,'predator',2.8,3),
    species('iceDeer','冰角驯鹿','frost','reindeer','land',1.4,0xa2b4b7,0xe6e5d2,62,'grazer',2.3,4),
    species('snowOwl','雪羽鸮','frost','owl','fly',1,0xe3e7de,0x7f9297,33,'predator',2.8,2),
    species('grayKite','灰翎鸢','common','kite','fly',.92,0x7f8071,0xbeb48c,25,'predator',3.3,2),
    species('whiteGull','白翼鸥','common','gull','fly',.88,0xe3e2d0,0x7e8d97,24,'grazer',2.9,2),
    species('greenDuck','青冠鸭','common','duck','amphibious',.82,0x8f876d,0x3f8063,22,'grazer',1.6,2),
    species('riverOtter','洄游水獭','common','otter','amphibious',.94,0x90704f,0xd3bc91,32,'predator',2.2,2),
    species('bronzeFrog','铜背蛙','common','smallFrog','amphibious',.68,0x96794c,0xc3ba66,17,'grazer',1.7,1),
    species('roundTurtle','圆甲龟','common','turtle','amphibious',.86,0x657d4e,0xc4b279,38,'grazer',.95,2),
    species('spottedDragonfly','斑翼蜻蜓','common','dragonfly','fly',1.0,0x75978c,0xd6c891,12,'grazer',3.1,1),
    species('silverHeron','银喙鹭','common','heron','fly',1.05,0xbecfc9,0x84979a,28,'grazer',2.8,2),
    species('fishWeasel','长尾鱼鼬','common','weasel','amphibious',.76,0x81583e,0xcfc09c,25,'predator',2.4,2),
    species('waterLizard','斑背水蜥','common','waterLizard','amphibious',.85,0x78977a,0xe3bd6f,28,'grazer',2.0,2),
    species('riverTrout','岩纹鳟','river','fish','swim',.82,0x718c98,0xdd9d76,21,'grazer',2.4,2),
    species('riverCrayfish','长钳溪虾','river','crab','amphibious',.63,0x9a6249,0xd5b683,24,'territorial',1.4,1),
    species('riverKingfisher','蓝背捕鱼鸟','river','kite','fly',.53,0x3997a8,0xe5a449,16,'predator',3.8,1),
    species('valleyDeer','河谷麂','riparian','deer','land',.77,0xb2744a,0xe1be9a,31,'grazer',2.4,2),
    species('valleyBoar','河岸棕猪','riparian','boar','land',.92,0x836145,0xd7b394,46,'territorial',2,3),
    species('valleyMarten','溪林貂','riparian','weasel','land',.83,0x684b37,0xe5bc7a,27,'predator',2.6,2),
    species('alpineIbex','高山羱羊','alpine','goat','land',1.26,0x817568,0xcebfa4,60,'grazer',2.1,4),
    species('alpineMarmot','高地旱獭','alpine','squirrel','land',.8,0x8f7861,0xc5aa85,24,'grazer',1.8,2),
    species('alpineRaven','山地渡鸦','alpine','eagle','fly',.82,0x353a3f,0x767f82,29,'grazer',3.3,2),
    species('scrubFox','灌丛赤狐','scrub','wolf','land',.76,0xb96d40,0xf0d0a4,33,'predator',2.8,2),
    species('scrubAntelope','短角羚','scrub','goat','land',.95,0xc4a47a,0xe7d3ad,37,'grazer',2.8,3),
    species('scrubLizard','沙背蜥','scrub','lizard','land',.76,0xb6a06b,0xcdbf8e,23,'predator',2.1,1),
    species('shoreCrab','沙滩蟹','coast','crab','amphibious',.63,0xc2854c,0xe7ba82,22,'grazer',1.6,1),
    species('sandPlover','沙鸻','coast','gull','fly',.60,0xaba18b,0xebe6d5,15,'grazer',3.2,1),
    species('saltLizard','咸风蜥','coast','lizard','land',.75,0x9a8a66,0xcdbb94,22,'predator',2.0,1),
    species('isleDeer','岛麂','island','deer','land',.83,0x99634d,0xd5a87d,32,'grazer',2.3,2),
    species('isleParrot','翠岛鹦','island','kite','fly',.78,0x69a65d,0xd68c4a,19,'grazer',3.1,1),
    species('isleMonitor','岛岩巨蜥','island','lizard','land',1.05,0x6f855d,0xc8b15d,39,'predator',2.1,2)
  ];
  const sea=(depth,...args)=>({...species(...args),depth});
  catalog.push(
    species('desertFox','沙漠赤狐','desert','wolf','land',.72,0xc4a06a,0xf0dfbb,29,'predator',2.6,2),
    species('duneAntelope','沙丘羚','desert','goat','land',.95,0xc4a070,0xf1d8aa,43,'grazer',3.0,3),
    species('duneLizard','沙丘巨蜥','desert','lizard','land',1.05,0xb29a64,0xd6ad7b,36,'predator',2.0,2)
  );
  catalog.push(
    sea([1,3],'seaTurtle','绿海龟','shallowSea','turtle','swim',1.15,0x508677,0xb0c586,40,'grazer',1.9,2),
    sea([1,5],'seaSardine','银海鱼','shallowSea','fish','swim',.65,0x8eb8c5,0xdbe3da,17,'grazer',3.2,1),
    sea([3,10],'seaSnail','潮纹小蟹','shallowSea','crab','swim',.55,0xb488a1,0xe7b5ce,19,'grazer',.9,1),
    sea([3,8],'clownFish','焰纹礁鱼','reef','fish','swim',.63,0xf78c4d,0xe8e5d6,18,'grazer',2.5,1),
    sea([8,16],'reefOctopus','环纹章鱼','reef','octopus','swim',.87,0x9c5b84,0xe3afc3,35,'predator',2.0,2),
    sea([7,18],'reefShark','礁鲨','reef','shark','swim',1.30,0x718d98,0xc5d2cf,55,'predator',3.8,3),
    sea([4,18],'seaTuna','蓝鳍鲔','openSea','shark','swim',.95,0x416d96,0xc2cdd3,31,'grazer',3.6,2),
    sea([14,29],'oceanRay','海翼鳐','openSea','ray','swim',1.25,0x5e7894,0xb0d4df,43,'grazer',3.0,3),
    sea([8,24],'oceanDolphin','灰海豚','openSea','dolphin','swim',1.35,0x668a9c,0xd0dfe0,49,'predator',4,3),
    sea([38,65],'deepAngler','灯笼鱼','deepSea','angler','swim',.8,0x44466a,0x94e3b4,32,'predator',2,2),
    sea([46,75],'deepJelly','蓝光水母','deepSea','jelly','swim',1.05,0x72aace,0xb2faf0,23,'grazer',1.2,1),
    sea([55,85],'deepSquid','暗腕乌贼','deepSea','octopus','swim',1.3,0x735878,0xd3a7d4,47,'predator',2.5,3),
    sea([88,128],'trenchEel','荧纹深鳗','trench','eel','swim',1.1,0x343d5f,0x7edeb1,37,'predator',2.4,2),
    sea([92,145],'trenchGhost','幽影鳐','trench','ray','swim',1.12,0x5c6384,0xa5c9df,38,'grazer',2.1,2),
    sea([100,160],'trenchCrab','热泉甲虾','trench','crab','swim',.92,0x96564f,0x8ef1d4,44,'territorial',1.2,2)
  );
  const byId=new Map(catalog.map(def=>[def.id,def]));
  const states=['roaming','resting','wintering','hibernating','feeding','fleeing','hunting','telegraph','recovery','sedated','captured','dead'];
  const weather=window.WildvaleWeather;
  const canBiteBoat=def=>def.id==='reefShark';
  const surfaceApproach=(pos,target,dt)=>pos.y+clamp(target.y-.85-pos.y,-dt*5,dt*5);
  function seeded(seed){let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};}
  function allowed(def,x,z){if(Math.abs(x)>V.EXTENT-12||Math.abs(z)>V.EXTENT-12)return false;const biome=biomeAt(x,z);if(def.region==='common'?!ordinary.includes(biome):biome!==def.region)return false;const water=wetGround(x,z);if(def.depth)return water&&V.waterDepth(x,z)>def.depth[0]+.5;if(def.motion==='swim')return water;if(def.motion==='land')return !water&&height(x,z)>.6;return true;}
  function surfaceY(def,x,z){const water=wetGround(x,z);if(def.depth){const bed=height(x,z),target=-(def.depth[0]+def.depth[1])*.5+Math.sin(x*.08+z*.06)*Math.min(3,(def.depth[1]-def.depth[0])*.2);return clamp(target,bed+.42,-.45);}if(def.motion==='fly')return Math.max(height(x,z),water?.25:-Infinity)+(def.form==='dragonfly'?1.1:3.1)*def.size;if(def.motion==='swim')return Math.max(height(x,z)+.32,-.32);if(water&&def.motion==='amphibious')return .10;return height(x,z)+.04;}
  function mesh(parent,kind,material,pos,scale,rotation=[0,0,0]){return shape(parent,geo[kind],material,pos,scale,rotation);}
  function rod(parent,material,a,b,r,taper=false){const start=v3(...a),end=v3(...b),delta=end.clone().sub(start),o=mesh(parent,taper?'cone':'cyl',material,start.clone().lerp(end,.5).toArray(),[r,delta.length(),r]);o.quaternion.setFromUnitVectors(v3(0,1,0),delta.normalize());return o;}
  const mammalForms={deer:[.58,.70,1.25,.78,.28],reindeer:[.72,.90,1.58,.68,.36],horse:[.65,.86,1.70,.95,.40],bison:[1.06,1.08,1.75,.62,.54],goat:[.52,.74,1.1,.55,.34],cat:[.68,.60,1.32,.53,.32],wolf:[.63,.64,1.36,.67,.39],boar:[.85,.73,1.33,.42,.43],squirrel:[.46,.46,.73,.30,.30],otter:[.52,.44,1.42,.23,.28],weasel:[.38,.37,1.26,.24,.24],rhino:[1.08,.98,1.75,.55,.58]};
  const birdForms={eagle:[.47,.57,.96,.18,1.28],kite:[.34,.41,.75,.12,1.48],gull:[.35,.41,.93,.16,1.18],owl:[.56,.68,.79,.13,.92],duck:[.52,.51,1.05,.24,.68],heron:[.38,.56,.91,.86,.95],ostrich:[.64,.79,1.17,1.10,.55]};
  // 轻量鸭体仅用于普通画质及高清模型下载期间。真实羽毛片有渐尖轮廓、弧度与摄影纹理。
  const duckSmooth=new T.SphereGeometry(.5,18,12),duckFeather=new T.SphereGeometry(.5,10,8);
  const featherVertices=duckFeather.attributes.position;for(let i=0;i<featherVertices.count;i++){const z=featherVertices.getZ(i),t=(z+.5);featherVertices.setX(i,featherVertices.getX(i)*(.52+t*.48));featherVertices.setY(i,featherVertices.getY(i)+.09*(1-4*z*z));}duckFeather.computeVertexNormals();
  const material=(color,kind)=>window.WildvaleVisuals?window.WildvaleVisuals.material({color,roughness:.87,flatShading:false},kind):new T.MeshStandardMaterial({color,roughness:.87,flatShading:true});
  // 低多边形骨架按身体类型构建，再按物种改变比例、角、翼、尾、甲壳和四肢。
  function modelFor(def,parent,palette){const model=group(parent),{skin,accent,dark}=palette,legs=[],wings=[],tails=[],form=def.form;model.scale.setScalar(def.size);
    const B=(pos,scale,m=skin)=>mesh(model,'body',m,pos,scale),R=(pos,scale,m=accent,rot)=>mesh(model,'rock',m,pos,scale,rot),eye=(x,y,z)=>{const eyeMesh=mesh(model,'ball',p.leather,[x,y,z],[.085,.085,.085]);eyeMesh.userData.hdEye=true;return eyeMesh;};
    const limb=(x,y,z,length,width,toe=.12)=>{const joint=group(model,[x,y,z]);rod(joint,skin,[0,0,0],[0,-length*.64,.04],width);rod(joint,dark,[0,-length*.60,.04],[0,-length,.11],width*.72);mesh(joint,'box',dark,[0,-length,.15],[width*1.45,toe,width*1.8]);legs.push(joint);return joint;};
    const tail=(pos,points,width,m=skin)=>{const joint=group(model,pos);for(let i=1;i<points.length;i++)rod(joint,m,points[i-1],points[i],width*(1-i/points.length*.7),true);tails.push(joint);return joint;};
    if(form==='duck'){
      const {bill,feet,breast,wing,ring,stripe}=palette,rounded=(parent,m,pos,scale,rot=[0,0,0])=>shape(parent,duckSmooth,m,pos,scale,rot),feather=(parent,m,pos,scale,rot=[0,0,0])=>shape(parent,duckFeather,m,pos,scale,rot);
      rounded(model,skin,[0,.39,-.035],[.63,.43,1.04]);rounded(model,breast,[0,.43,.28],[.44,.39,.46]);
      rounded(model,accent,[0,.64,.34],[.22,.37,.23],[.22,0,0]);rounded(model,ring,[0,.555,.32],[.235,.065,.25]);rounded(model,accent,[0,.84,.43],[.31,.29,.33]);
      rounded(model,bill,[0,.795,.625],[.205,.095,.27],[.07,0,0]);
      for(const side of [-1,1]){
        rounded(model,p.leather,[side*.147,.87,.46],[.016,.043,.051]);
        const folded=group(model,[side*.275,.445,-.10]);rounded(folded,wing,[0,0,0],[.115,.305,.74]);
        for(let row=0;row<2;row++)for(let i=0;i<5;i++)feather(folded,row?wing:dark,[side*(.038+row*.012),.065-row*.105,-.27+i*.10],[.10,.035,.34],[0,0,side*PI/2]);
        for(let i=0;i<2;i++)feather(folded,stripe,[side*.075,-.045,-.14+i*.09],[.072,.025,.18],[0,0,side*PI/2]);
        const leg=group(model,[side*.145,.225,.055]);rod(leg,feet,[0,0,0],[0,-.145,-.025],.055);rod(leg,feet,[0,-.145,-.025],[0,-.195,.035],.037);
        rounded(leg,feet,[0,-.207,.095],[.145,.039,.19]);for(let i=-1;i<=1;i++)feather(leg,feet,[i*.033,-.212,.155],[.048,.023,.115],[0,i*.25,0]);legs.push(leg);
      }
      const tuft=group(model,[0,.43,-.46]);for(let i=-2;i<=2;i++)feather(tuft,i===-2||i===2?ring:dark,[i*.05,.02,-.12],[.135,.045,.29],[-.13,i*.11,0]);tails.push(tuft);
    }else if(mammalForms[form]){const [w,h,l,leg,head]=mammalForms[form],y=leg+h*.48;B([0,y,0],[w,h,l]);B([0,y+.04,l*.34],[w*.84,h*.85,l*.54]);
      for(const side of [-1,1])for(const z of [-l*.35,l*.34])limb(side*w*.32,leg,z,leg,w*.19);
      const hy=y+(form==='horse'||form==='deer'||form==='reindeer'||form==='goat'?h*.48:h*.08),hz=l*.63;rod(model,skin,[0,y,l*.32],[0,hy,hz],head*.79);B([0,hy,hz],[head*.88,head*.87,head*1.24]);B([0,hy-head*.13,hz+head*.46],[head*.67,head*.55,head*.82],form==='boar'||form==='rhino'?dark:accent);
      for(const side of [-1,1]){eye(side*head*.40,hy+head*.10,hz+head*.17);mesh(model,'wedge',skin,[side*head*.40,hy+head*.47,hz-.1],[head*.38,head*.70,head*.35],[0,0,-side*.32]);}
      if(['deer','reindeer','goat','bison'].includes(form)){for(const side of [-1,1]){const tip=[side*(form==='bison'?.55:.42),hy+(form==='goat'?.40:.65),hz-head*.22];rod(model,p.bone,[side*head*.32,hy+head*.32,hz-.12],tip,.10,true);if(form==='deer'||form==='reindeer'){for(let j=0;j<(form==='reindeer'?3:2);j++)rod(model,p.bone,[side*(.20+j*.06),hy+.37+j*.15,hz-.13],[side*(.43+j*.08),hy+.66+j*.19,hz+.13],.055,true);}}}
      if(form==='rhino')rod(model,p.bone,[0,hy+head*.1,hz+head*.64],[0,hy+head*.72,hz+head*.92],.18,true);
      if(form==='boar')for(const side of [-1,1])rod(model,p.bone,[side*head*.31,hy-head*.2,hz+head*.51],[side*head*.72,hy+head*.06,hz+head*.78],.12,true);
      if(form==='horse'||form==='bison'){for(let i=0;i<4;i++)R([0,hy-.12-i*.12,hz-.23-i*.18],[w*.40,h*.36,l*.23],dark);}
      const length=form==='squirrel'?1.10:['cat','wolf','otter','weasel'].includes(form)?.85:form==='horse'?.55:.28,t=tail([0,y,-l*.49],[[0,0,0],[0,form==='squirrel'?.65:-.08,-length*.45],[0,form==='squirrel'?.86:-.14,-length]],form==='squirrel'?.22:w*.13,form==='squirrel'?accent:skin);if(form==='squirrel')mesh(t,'body',accent,[0,.62,-.65],[.40,.64,.72]);
      if(form==='rhino'||form==='bison'){for(let z=-l*.35;z<l*.45;z+=.38)R([0,y+h*.46,z],[w*.70,.23,.45],accent);}
    }else if(birdForms[form]){const [w,h,l,leg,wing]=birdForms[form],y=def.motion==='fly'?0:leg+h*.40,neck=form==='heron'||form==='ostrich'?.65:form==='owl'?.18:.31,hy=y+h*.26+neck,hz=l*.48;
      B([0,y,0],[w,h,l]);rod(model,skin,[0,y,l*.30],[0,hy,hz],form==='ostrich'?.14:w*.40);B([0,hy,hz],[w*.57,h*.55,w*.73]);mesh(model,'wedge',accent,[0,hy-.02,hz+.23],[w*.28,form==='heron'?.54:form==='duck'?.36:.28,.14],[PI/2,0,0]);for(const side of [-1,1]){eye(side*w*.25,hy+.08,hz+.04);const joint=group(model,[side*w*.35,y+.12,.04]);mesh(joint,'wedge',skin,[side*wing*.40,0,-.05],[wing,.14,l*.71],[0,0,side*PI/2]);mesh(joint,'wedge',accent,[side*wing*.82,-.01,-.12],[wing*.46,.1,l*.45],[0,0,side*PI/2]);if(def.motion==='fly')wings.push(joint);else joint.rotation.z=side*.65;if(def.motion!=='fly')limb(side*w*.23,leg,zForBird(form),leg,form==='ostrich'?.085:.055,form==='duck'?.10:.05);}
      mesh(model,'wedge',dark,[0,y-.02,-l*.60],[w*.72,.11,l*.52],[PI/2,0,0]);if(form==='owl')for(const side of [-1,1])mesh(model,'body',accent,[side*w*.24,hy+.02,hz+.24],[w*.43,h*.36,.09]);
    }else if(['fish','snake','lizard','waterLizard','fireLizard','gator','turtle','frog','smallFrog'].includes(form)){
      if(form==='fish'){B([0,.07,0],[.43,.49,1.23]);B([0,.07,.43],[.42,.45,.46],accent);for(const side of [-1,1]){eye(side*.21,.13,.48);mesh(model,'wedge',accent,[side*.30,.01,.05],[.37,.13,.45],[0,0,side*PI/2]);}const t=tail([0,.06,-.56],[[0,0,0],[0,0,-.34]],.24);mesh(t,'wedge',accent,[0,0,-.32],[.4,.09,.42],[0,0,0]);mesh(model,'wedge',accent,[0,.36,0],[.09,.39,.53]);}
      else if(form==='snake'){for(let i=0;i<7;i++){const z=.65-i*.27,x=Math.sin(i*.9)*.20;B([x,.17,z],[.28-i*.019,.29-i*.02,.43]);}B([0,.19,.87],[.42,.28,.45],accent);for(const side of [-1,1])eye(side*.16,.30,1.0);tail([0,.15,-.77],[[0,0,0],[.21,0,-.26],[-.12,0,-.6]],.14);}
      else if(form==='turtle'){B([0,.35,0],[.86,.60,1.06],dark);R([0,.56,-.08],[.81,.39,.92],skin);for(let i=0;i<3;i++)R([(i-1)*.20,.74,-.06],[.27,.11,.38],accent);B([0,.31,.61],[.42,.33,.47]);for(const side of [-1,1]){eye(side*.15,.4,.82);for(const z of [-.35,.35])limb(side*.36,.31,z,.30,.13);}tail([0,.23,-.53],[[0,0,0],[0,-.09,-.24]],.10);}
      else if(form==='frog'||form==='smallFrog'){const w=form==='frog'?1:.76;B([0,.43,0],[w,.68,.91]);B([0,.46,.40],[w*.86,.52,.55],accent);for(const side of [-1,1]){R([side*w*.33,.72,.38],[.28,.26,.28],skin);eye(side*w*.33,.74,.51);const joint=group(model,[side*w*.40,.33,-.24]);rod(joint,skin,[0,0,0],[side*.32,0,-.24],.22);rod(joint,accent,[side*.32,0,-.24],[side*.25,-.28,.13],.15);legs.push(joint);limb(side*w*.31,.27,.34,.24,.10);} }
      else{const gator=form==='gator',fire=form==='fireLizard',w=gator?.77:.43,l=gator?1.68:form==='waterLizard'?1.25:.93,y=gator?.43:.31;B([0,y,0],[w,y*.97,l]);B([0,y,l*.52],[w*.74,y*.65,gator?1.08:.48]);for(const side of [-1,1]){eye(side*w*.31,y+.13,l*.58);for(const z of [-l*.30,l*.32]){const joint=limb(side*w*.36,y*.81,z,y*.76,w*.20);joint.rotation.z=side*.65;}}tail([0,y,-l*.48],[[0,0,0],[0,-.08,-l*.4],[0,-.15,-l*.85]],w*.48);for(let i=0;i<(gator?5:4);i++)R([0,y+.30,-l*.37+i*l*.23],[w*.6,fire?.38:.20,.31],accent);}
    }else if(['shark','dolphin','angler','eel','ray','octopus','jelly'].includes(form)){
      if(form==='ray'){B([0,.05,0],[.83,.29,1.18]);for(const side of [-1,1]){const wing=group(model,[side*.35,0,0]);mesh(wing,'wedge',skin,[side*.53,.02,-.09],[1.05,.14,1.05],[0,0,side*PI/2]);wings.push(wing);eye(side*.23,.19,.4);}tail([0,.03,-.55],[[0,0,0],[0,0,-.6],[.12,0,-1.15]],.12,dark);}
      else if(form==='octopus'||form==='jelly'){B([0,.28,0],[.72,.72,.76],accent);B([0,.05,0],[.66,.46,.68]);for(let i=0;i<8;i++){const a=i*PI/4,j=group(model,[Math.sin(a)*.25,0,Math.cos(a)*.25]);rod(j,skin,[0,0,0],[Math.sin(a)*.32,-.33,Math.cos(a)*.32],.12);rod(j,accent,[Math.sin(a)*.32,-.33,Math.cos(a)*.32],[Math.sin(a)*.51,-.75,Math.cos(a)*.51],.08,true);legs.push(j);}eye(-.19,.18,.29);eye(.19,.18,.29);}
      else{const eel=form==='eel',angler=form==='angler',len=eel?1.85:form==='dolphin'?1.65:1.34;B([0,.04,0],[angler?.72:.40,angler?.66:.42,len]);B([0,0,len*.42],[angler?.65:.39,.38,.53],accent);for(const side of [-1,1]){eye(side*.21,.15,len*.43);mesh(model,'wedge',skin,[side*.33,-.04,.10],[.47,.12,.49],[0,0,side*PI/2]);}const t=tail([0,.03,-len*.43],[[0,0,0],[0,0,-.37],[0,.04,-.68]],.25);mesh(t,'wedge',accent,[0,0,-.55],[.58,.12,.55],form==='dolphin'?[0,0,0]:[0,PI/2,PI/2]);if(!eel)mesh(model,'wedge',dark,[0,.35,-.08],[.15,.42,.54]);if(angler){rod(model,accent,[0,.24,.35],[0,.65,.63],.07);mesh(model,'ball',p.gold,[0,.66,.72],[.16,.16,.16]);}}
    }else if(form==='crab'||form==='scorpion'||form==='dragonfly'){const scorpion=form==='scorpion',fly=form==='dragonfly',y=fly?0:.35;R([0,y,0],[fly?.33:.78,fly?.22:.54,fly?.82:.75],skin);B([0,y,.42],[.40,.28,.38],accent);for(const side of [-1,1]){eye(side*.13,y+.11,.55);if(fly){for(const z of [-.31,.02]){const wing=group(model,[side*.14,y,z]);mesh(wing,'wedge',accent,[side*.41,.01,-.04],[.95,.035,.35],[0,0,side*PI/2]);wings.push(wing);}}else{for(let i=0;i<4;i++){const joint=group(model,[side*.31,y,-.32+i*.2]);rod(joint,skin,[0,0,0],[side*.35,-.06,0],.09);rod(joint,dark,[side*.35,-.06,0],[side*.52,-.32,.05],.07);legs.push(joint);}rod(model,skin,[side*.25,y,.30],[side*.56,y,.65],.15);R([side*.59,y,.71],[.34,.24,.40],accent);for(const offset of [-.10,.10])rod(model,accent,[side*.59+offset,y,.82],[side*.61+offset,y,1.04],.1,true);}}
      if(scorpion){const t=tail([0,y,-.4],[[0,0,0],[0,.23,-.35],[0,.60,-.48],[0,.85,-.27]],.26);mesh(t,'cone',accent,[0,.84,-.11],[.24,.48,.24],[PI/2,0,0]);}else if(fly)tail([0,y,-.30],[[0,0,0],[0,0,-.22],[0,0,-.70]],.14,accent);
    }
    return {model,legs,wings,tails};
  }
  function zForBird(form){return form==='ostrich'?.06:0;}
  function animateAnimal(animal){const rig=animal.rig;if(!rig)return;const {model,legs,wings,tails}=rig,walking=['roaming','fleeing','hunting','wintering'].includes(animal.state),sleeping=animal.state==='hibernating',phase=animal.phase;model.rotation.z=animal.alive?0:1.25;model.rotation.x=animal.state==='telegraph'?-.14:sleeping?.07:0;model.position.y=sleeping?-.10*animal.def.size+Math.sin(phase)*.012:animal.alive&&walking&&animal.def.motion==='land'?Math.abs(Math.sin(phase))*.035:0;
    legs.forEach((leg,i)=>leg.rotation.x=sleeping?(i<2?-.62:.62):animal.alive&&walking?Math.sin(phase+(i%2?PI:0))*.46:0);wings.forEach((wing,i)=>wing.rotation.z=animal.alive&&!sleeping?Math.sin(phase+i%2*PI)*.58:0);tails.forEach(t=>t.rotation.y=sleeping?.38:animal.alive&&walking?Math.sin(phase*.8)*.29:0);if(!animal.alive)G.poseDeath(animal,model,1.25,0,legs);}
  class FaunaWorld {
    constructor(world){this.world=world;this.animals=[];this.observed=new Set();this.palettes=new Map();this.elapsed=0;this.randomState=((V.currentSeed()??19341)^0x73fce529)>>>0;const available=new Set(V.availableBiomes().map(([id])=>id)),regionsForCommon=(V.currentTerrainVersion()>=2?ordinary:legacyOrdinary).filter(id=>available.has(id));this.catalog=catalog.filter(def=>def.region==='common'||available.has(def.region));const rng=seeded((V.currentSeed()??19341)^0x6348da37),points=Object.fromEntries(V.availableBiomes().map(([id])=>[id,[]]));
      for(let z=-166;z<=166;z+=4)for(let x=-166;x<=166;x+=4){const px=x+(rng()-.5)*2.8,pz=z+(rng()-.5)*2.8,region=biomeAt(px,pz);if(!points[region]||distance({x:px,z:pz},V.camp)<19||world.obstacles.some(o=>Math.hypot(px-o.x,pz-o.z)<o.r+.75))continue;points[region].push([px,pz]);}
      for(const def of this.catalog){const regions=def.region==='common'?regionsForCommon:[def.region];for(const region of regions){const candidates=points[region].filter(([x,z])=>allowed(def,x,z));const count=def.region==='common'?1:2;for(let i=0;i<count;i++){const start=Math.floor(rng()*candidates.length);let point=null;for(let j=0;j<candidates.length;j++){const candidate=candidates[(start+j)%candidates.length];if(!this.animals.some(a=>Math.hypot(a.home.x-candidate[0],a.home.z-candidate[1])<3.3)){point=candidate;break;}}point||=candidates[start];if(!point)continue;const [x,z]=point,home=v3(x,surfaceY(def,x,z),z),root=group(world.world,home.toArray());root.rotation.y=rng()*PI*2;this.animals.push({id:this.animals.length,def,region,home,target:home.clone(),root,rig:null,hp:def.hp,alive:true,looted:false,state:'roaming',timer:1+rng()*5,hunger:20+rng()*32,phase:rng()*PI*2,attackDelay:0,victim:null});}}}
      world.onRemoteChunk=id=>this.addRemoteAnimals(id);
    }
    addRemoteAnimals(id){
      const b=V.chunkArea(id),random=V.regionRandom(id,0x384ea1),points=[];
      for(let z=4;z<b.h-2;z+=5)for(let x=4;x<b.w-2;x+=5){const px=b.x+x+(random()-.5)*2,pz=b.z+z+(random()-.5)*2;points.push([px,pz,biomeAt(px,pz)]);}
      const center=biomeAt(b.x+b.w/2,b.z+b.h/2),specific=this.catalog.filter(d=>d.region===center),common=this.catalog.filter(d=>d.region==='common');
      const definitions=[...specific,...(ordinary.includes(center)?[common[Math.floor(random()*common.length)],common[Math.floor(random()*common.length)]]:[])];
      for(const def of new Set(definitions)){
        const valid=points.filter(([x,z,region])=>region===center&&allowed(def,x,z));if(!valid.length)continue;
        const [x,z,region]=valid[Math.floor(random()*valid.length)],home=v3(x,surfaceY(def,x,z),z),root=group(this.world.world,home.toArray());
        root.rotation.y=random()*PI*2;this.world.world.remove(root);this.animals.push({id:this.animals.length,def,region,home,target:home.clone(),root,rig:null,hp:def.hp,alive:true,looted:false,state:'roaming',timer:1+random()*5,hunger:20+random()*32,phase:random()*PI*2,attackDelay:0,victim:null,remote:id});
      }
    }
    palette(def){if(!this.palettes.has(def.id)){const kind=def.form in birdForms?'feather':def.form in mammalForms?'fur':'skin',palette={skin:material(def.color,kind),accent:material(def.accent,kind),dark:material(new T.Color(def.color).multiplyScalar(.60).getHex(),kind)};if(def.form==='duck')Object.assign(palette,{bill:material(0xd6ae39,'organic'),feet:material(0xc88031,'organic'),breast:material(0x703b2a,'feather'),wing:material(0x92928a,'feather'),ring:material(0xe4dfd1,'feather'),stripe:material(0x304982,'feather')});this.palettes.set(def.id,palette);}return this.palettes.get(def.id);}
    sync(){for(const animal of this.animals){const visible=!animal.looted&&V.isChunkActive(this.world,animal.root.position.x,animal.root.position.z);animal.root.visible=!animal.looted;if(animal.remote!==undefined){if(visible&&!animal.root.parent)this.world.world.add(animal.root);else if(!visible&&animal.root.parent)this.world.world.remove(animal.root);}if(visible&&!animal.rig)animal.rig=modelFor(animal.def,animal.root,this.palette(animal.def));else if(!visible&&animal.rig){animal.root.remove(animal.rig.model);animal.rig=null;}animateAnimal(animal);}}
    release(){for(const animal of this.animals)if(animal.rig){animal.root.remove(animal.rig.model);animal.rig=null;}for(const item of this.palettes.values())for(const m of Object.values(item))m.dispose();this.palettes.clear();}
    observe(player,underground){if(underground)return;for(const a of this.animals)if(a.alive&&distance(a.root.position,player)<18&&(!a.def.depth||Math.abs(a.root.position.y-player.y)<8))this.observed.add(a.def.id);}
    damage(animal,amount,provoked=true){if(!animal?.alive)return false;if(provoked)animal.provoked=25;if(weather.wintering(animal))weather.wakeWinter(animal);animal.hp=Math.max(0,animal.hp-amount);animal.victim=null;G.hitReaction(animal,amount);if(!animal.hp){animal.alive=false;animal.state='dead';animal.timer=0;const pos=animal.root.position,landing=animal.def.motion==='fly'?Math.max(height(pos.x,pos.z),wetGround(pos.x,pos.z)?.10:-Infinity):surfaceY(animal.def,pos.x,pos.z);G.startDeathPose(animal,animal.rig?.model,1.25,animal.def.motion==='fly'?1.2:.85,pos.y-landing,0,animal.rig?.legs||[]);pos.y=landing;}else{animal.state=animal.def.diet==='predator'?'recovery':'fleeing';animal.timer=.8;animal.target.copy(animal.home);}return true;}
    carcass(player,range=3){return this.animals.filter(a=>!a.alive&&!a.looted&&distance(player,a.root.position)<range&&Math.abs(player.y-a.root.position.y)<2.8).sort((a,b)=>distance(player,a.root.position)-distance(player,b.root.position))[0];}
    nearby(player,range=3){return this.animals.filter(a=>a.alive&&distance(player,a.root.position)<range&&Math.abs(player.y-a.root.position.y)<2.2).sort((a,b)=>distance(player,a.root.position)-distance(player,b.root.position))[0];}
    collect(animal){if(!animal||animal.alive||animal.looted)return 0;animal.looted=true;animal.root.visible=false;return animal.def.food;}
    captureLive(animal){if(!animal?.alive||animal.def.region!=='volcano'||!['emberLizard','fireScorpion','magmaRhino'].includes(animal.def.id))return false;if(animal.state!=='sedated'&&animal.hp>animal.def.hp*.55)return false;animal.alive=false;animal.hp=0;animal.state='captured';animal.looted=true;animal.captured=true;animal.victim=null;animal.root.visible=false;return true;}
    move(animal,target,dt,speed,nearSurface=false){const pos=animal.root.position,dir=target.clone().sub(pos),diving=animal.def.motion==='fly'&&animal.state==='hunting';dir.y=0;const gap=dir.length();if(gap<.18){if(nearSurface)pos.y=surfaceApproach(pos,target,dt);else if(diving)pos.y+=clamp(target.y+1-pos.y,-dt*4,dt*4);return;}dir.normalize();let next=null;for(const angle of [0,.6,-.6,1.2,-1.2,1.8,-1.8]){const direction=dir.clone().applyAxisAngle(v3(0,1,0),angle),candidate=pos.clone().addScaledVector(direction,Math.min(gap,speed*dt));if(allowed(animal.def,candidate.x,candidate.z)){let y=surfaceY(animal.def,candidate.x,candidate.z);if(diving)y=Math.max(height(candidate.x,candidate.z)+.65,Math.min(y,target.y+1));if(animal.def.motion==='land'&&Math.abs(y-pos.y)>.9)continue;if(animal.def.motion!=='fly'&&this.world.obstacles.some(o=>Math.hypot(candidate.x-o.x,candidate.z-o.z)<o.r+.24&&Math.hypot(candidate.x-o.x,candidate.z-o.z)<Math.hypot(pos.x-o.x,pos.z-o.z)))continue;next=candidate;next.y=nearSurface?Math.max(height(next.x,next.z)+.42,surfaceApproach(pos,target,dt)):animal.def.motion==='fly'?pos.y+clamp(y-pos.y,-dt*4,dt*4):y;break;}}
      if(!next){animal.timer=0;return;}const heading=next.clone().sub(pos);animal.root.rotation.y=Math.atan2(heading.x,heading.z);pos.copy(next);animal.phase+=dt*(animal.def.motion==='fly'?12:7+speed*2);}
    random(){this.randomState=(Math.imul(this.randomState,1664525)+1013904223)>>>0;return this.randomState/4294967296;}
    targetNear(animal){const origin=animal.home,span=animal.def.region==='common'?31:17;for(let i=0;i<12;i++){const angle=this.random()*PI*2,radius=3+this.random()*span,x=origin.x+Math.sin(angle)*radius,z=origin.z+Math.cos(angle)*radius;if(allowed(animal.def,x,z))return v3(x,surfaceY(animal.def,x,z),z);}return origin.clone();}
    update(dt,context){this.elapsed+=dt;if(this.elapsed<.10)return;dt=this.elapsed;this.elapsed=0;const {player,underground,giants,hurt,say,dodging,weatherAt,winterAt,occupiedBoat,hitBoat}=context;this.observe(player,underground);
      for(const animal of this.animals){if(!animal.alive){G.advanceDeathPose(animal,dt);continue;}if(animal.remote!==undefined&&!V.isChunkActive(this.world,animal.root.position.x,animal.root.position.z))continue;const def=animal.def,pos=animal.root.position,predator=def.diet==='predator',territorial=def.diet==='territorial';animal.timer-=dt;animal.attackDelay=Math.max(0,animal.attackDelay-dt);
        animal.energy=clamp((animal.energy??75)+dt*(animal.state==='resting'?2.5:animal.state==='feeding'?.55:['hunting','fleeing','telegraph'].includes(animal.state)?-1.2:-.17),0,100);
        const winter=winterAt?.(def.id,animal.home)??{enter:false,stay:false},ready=weather.winterReady(animal,winter,dt);
        if(animal.state==='hibernating'){const disturbance=!underground&&pos.distanceTo(player)<1.5||this.animals.some(other=>other!==animal&&other.alive&&other.state!=='hibernating'&&other.def.diet==='predator'&&other.hunger>55&&distance(pos,other.root.position)<2.6)||giants.some(other=>other.hp>0&&!other.tame?.owned&&other.state!=='hibernating'&&other.species.diet!=='grazer'&&distance(pos,other.root.position)<4);if(winter.stay&&!disturbance&&animal.hunger<86){animal.hunger=Math.min(100,animal.hunger+dt*.018);animal.phase+=dt*.6;continue;}weather.wakeWinter(animal);animal.state='roaming';animal.timer=0;animal.attackDelay=1;}
        animal.hunger=Math.min(100,animal.hunger+dt*.18);
        if(animal.state==='telegraph'){
          if(animal.timer>0)continue;
          const boatStrike=animal.victim==='boat',victim=this.animals[animal.victim];
          const target=boatStrike?(occupiedBoat&&canBiteBoat(def)&&allowed(def,occupiedBoat.x,occupiedBoat.z)?occupiedBoat:null):
            animal.victim==='player'&&!underground&&!dodging&&!(occupiedBoat&&def.motion==='swim')?player:victim?.alive?victim.root.position:null;
          const reach=1.8+def.size*.65;
          if(target&&distance(pos,target)>reach&&distance(pos,target)<=reach+1.6){
            animal.state='hunting';this.move(animal,target,.24,def.speed*2.2,boatStrike);
          }
          if(target&&distance(pos,target)<=reach&&Math.abs(pos.y-target.y)<(boatStrike?1.35:2.4)){
            const amount=Math.round(8+def.hp*.14);
            if(boatStrike)hitBoat?.(amount,def.name);
            else if(victim){
              this.damage(victim,amount,false);
              if(!victim.alive){this.collect(victim);animal.hunger=Math.max(0,animal.hunger-42);}
            }else{hurt(amount);say(`${def.name}发动攻击`,1.5);}
          }
          animal.state='recovery';animal.victim=null;animal.timer=.85;animal.attackDelay=boatStrike?3.5:2;continue;
        }
        if((animal.state==='recovery'||animal.state==='sedated')&&animal.timer>0){
          if(animal.state==='recovery'&&canBiteBoat(def))pos.y=Math.max(surfaceY(def,pos.x,pos.z),pos.y-dt*3.5);
          continue;
        }
        if(animal.state==='sedated')animal.state='roaming';
        // 捕食与护领严格区分。平时从人的身边通过，侵犯巢穴或主动攻击才会还击。
        const homeRadius=def.size*3.8+2,insideTerritory=distance(animal.home,player)<homeRadius&&distance(pos,animal.home)<homeRadius+8;
        let target=null,victim=null,threat=null;
        if(occupiedBoat&&canBiteBoat(def)&&(insideTerritory||animal.provoked>0)&&distance(pos,occupiedBoat)<(animal.provoked>0?15:9)&&allowed(def,occupiedBoat.x,occupiedBoat.z)){
          target=occupiedBoat;victim='boat';
        }else if(!underground&&!(occupiedBoat&&def.motion==='swim')&&(predator||territorial)&&(insideTerritory||animal.provoked>0)&&distance(pos,player)<(animal.provoked>0?13:6)&&Math.abs(pos.y-player.y)<4.5&&(def.motion!=='fly'||pos.y-player.y<3.2)){
          target=player;victim='player';
        }
        animal.provoked=Math.max(0,(animal.provoked||0)-dt);
        if(!target&&predator&&animal.hunger>58){const prey=this.animals.filter(other=>other!==animal&&other.alive&&other.def.diet!=='predator'&&other.def.size<=def.size*1.15&&distance(pos,other.root.position)<18&&Math.abs(pos.y-other.root.position.y)<2.5&&allowed(def,other.root.position.x,other.root.position.z)).sort((a,b)=>distance(pos,a.root.position)-distance(pos,b.root.position))[0];if(prey){target=prey.root.position;victim=prey.id;}}
        if(animal.hp<def.hp*.3&&(target||animal.provoked>0)){threat=target||player;target=null;}
        if(target&&allowed(def,target.x,target.z)){
          const chasingBoat=victim==='boat';
          animal.state='hunting';
          if(distance(pos,target)<1.8+def.size*.65&&Math.abs(pos.y-target.y)<(chasingBoat?1.35:2.4)&&animal.attackDelay<=0){
            animal.state='telegraph';animal.timer=chasingBoat?.8:victim==='player'?.65:.4;animal.victim=victim;
            if(chasingBoat)say(`${def.name}正在逼近木船`,1);
          }else this.move(animal,target,dt,def.speed*1.55,chasingBoat);
          continue;
        }
        if(!predator){if(!underground&&distance(pos,player)<5)threat=player;const hostile=this.animals.find(a=>a.alive&&a.def.diet==='predator'&&a.hunger>58&&distance(a.root.position,pos)<7);if(hostile)threat=hostile.root.position;}const giant=giants.find(a=>a.hp>0&&!a.tame?.owned&&a.species.diet!=='grazer'&&a.hunger>60&&distance(a.root.position,pos)<12);if(giant)threat=giant.root.position;
        if(threat){if(animal.state==='wintering')weather.wakeWinter(animal);const away=pos.clone().sub(threat);away.y=0;if(away.lengthSq()<.01)away.set(1,0,0);animal.target.copy(pos).addScaledVector(away.normalize(),8);animal.state='fleeing';animal.timer=1.5;this.move(animal,animal.target,dt,def.speed*1.9);continue;}
        if(ready&&animal.hunger<75){animal.victim=null;animal.target.copy(animal.home);if(distance(pos,animal.home)>1.3){animal.state='wintering';this.move(animal,animal.home,dt,def.speed);}else{animal.state='hibernating';animal.timer=0;}continue;}
        if(animal.state==='wintering'){weather.wakeWinter(animal);animal.state='roaming';animal.timer=0;}
        if(def.motion!=='swim'&&!(def.motion==='amphibious'&&V.wetGround(pos.x,pos.z))&&weatherAt?.(pos).shelter){animal.target.copy(animal.home);animal.state='resting';animal.timer=.3;if(distance(pos,animal.home)>1.3)this.move(animal,animal.home,dt,def.speed);else if(def.motion==='fly')pos.y+=clamp(height(pos.x,pos.z)+.22-pos.y,-dt*3,dt*3);continue;}
        if(animal.state==='feeding'&&animal.timer>0){animal.hunger=Math.max(0,animal.hunger-dt*8);const site=this.world.foodSites.find(f=>distance(pos,f.position)<3&&f.richness>.23);if(site)site.richness=Math.max(0,site.richness-dt*.016);if(def.motion==='fly')pos.y+=clamp(height(pos.x,pos.z)+.18-pos.y,-dt*2.5,dt*2.5);animal.phase+=dt*2;continue;}
        if(animal.state==='resting'&&animal.timer>0){if(def.motion==='fly')pos.y+=clamp(height(pos.x,pos.z)+.22-pos.y,-dt*2.4,dt*2.4);animal.phase+=dt*.7;continue;}
        if(animal.timer<=0||distance(pos,animal.target)<.55){
          if(animal.hunger>58&&!predator){const food=this.world.foodSites.filter(f=>f.richness>.24&&distance(pos,f.position)<26&&allowed(def,f.position.x,f.position.z)).sort((a,b)=>distance(pos,a.position)-distance(pos,b.position))[0];if(food&&distance(pos,food.position)>2){animal.target.copy(food.position);animal.timer=4;animal.state='roaming';this.move(animal,animal.target,dt,def.speed);continue;}if(food||def.motion==='swim'||def.motion==='amphibious'||def.form==='dragonfly'){animal.state='feeding';animal.timer=3;continue;}}
          const night=context.clock<6||context.clock>19,nocturnal=['owl','wolf','weasel','cat'].includes(def.form),inactive=nocturnal?!night:night;
          if(animal.energy<35||animal.hunger<75&&this.random()<(inactive?.42:.12)){animal.state='resting';animal.timer=4+this.random()*9;continue;}animal.target.copy(this.targetNear(animal));animal.timer=2+this.random()*6;}
        animal.state='roaming';this.move(animal,animal.target,dt,def.speed);
      }
    }
    capture(){return {randomState:this.randomState,animals:this.animals.map(a=>({id:a.id,type:a.def.id,region:a.region,hp:a.hp,alive:a.alive,looted:a.looted,captured:!!a.captured,state:a.state,...weather.captureWinter(a),timer:a.timer,hunger:a.hunger,energy:a.energy??75,phase:a.phase,attackDelay:a.attackDelay,provoked:a.provoked||0,victim:a.victim,position:a.root.position.toArray(),rotation:a.root.rotation.y,target:a.target.toArray()})),observed:[...this.observed]};}
    valid(data){if(data===undefined)return true;const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite)&&Math.abs(v[0])<=V.EXTENT&&Math.abs(v[2])<=V.EXTENT;return !!data&&Number.isInteger(data.randomState)&&data.randomState>=0&&data.randomState<=4294967295&&Array.isArray(data.animals)&&data.animals.length===this.animals.length&&Array.isArray(data.observed)&&data.observed.every(id=>byId.has(id))&&data.animals.every((a,i)=>a&&a.id===i&&a.type===this.animals[i].def.id&&a.region===this.animals[i].region&&Number.isFinite(a.hp)&&a.hp>=0&&a.hp<=this.animals[i].def.hp&&typeof a.alive==='boolean'&&a.alive===(a.hp>0)&&typeof a.looted==='boolean'&&(!a.looted||!a.alive)&&states.includes(a.state)&&weather.validWinter(a.winter)&&(!weather.wintering(a)||Object.hasOwn(weather.winterThresholds,a.type))&&[a.timer,a.hunger,a.phase,a.attackDelay,a.rotation].every(Number.isFinite)&&vec(a.position)&&vec(a.target)&&(a.victim===null||a.victim==='player'||a.victim==='boat'&&canBiteBoat(this.animals[i].def)||Number.isInteger(a.victim)&&a.victim>=0&&a.victim<this.animals.length));}
    settle(){for(const a of this.animals){const pos=a.root.position;if(a.def.motion==='fly'&&!a.alive)pos.y=Math.max(height(pos.x,pos.z),wetGround(pos.x,pos.z)?.10:-Infinity);else pos.y=surfaceY(a.def,pos.x,pos.z);}}
    restore(data){if(!data){this.settle();return;}this.randomState=data.randomState;for(const [i,record] of data.animals.entries()){const a=this.animals[i];a.deathMotion=null;for(const key of ['hp','alive','looted','state','timer','hunger','phase','attackDelay','victim'])a[key]=record[key];a.energy=Number.isFinite(record.energy)?clamp(record.energy,0,100):75;a.captured=record.captured===true;a.provoked=Number.isFinite(record.provoked)?Math.max(0,Math.min(25,record.provoked)):0;a.winter=record.winter?{...record.winter}:undefined;a.root.position.fromArray(record.position);a.root.rotation.y=record.rotation;a.target.fromArray(record.target);a.root.visible=!a.looted;}this.observed=new Set(data.observed);}
  }
  window.WildvaleFauna={FaunaWorld,catalog,ordinary,allowed};
})();
