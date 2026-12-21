/* 狩猎规则、键鼠交互、世界存档和实际三维镜头。 */
(() => {
  'use strict';
  const $=id=>document.getElementById(id), V=window.Valley;
  const {T,PI,EXTENT,camp,ruins,meeting,speciesList,clamp,mix,distance,height,ground,p,geo,rock,buildWorld,buildBeast,buildHunter}=V;
  const show=(id,on)=>$(id).classList.toggle('hidden',!on), keys=new Set();
  const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), UP=v3(0,1,0), point=o=>o.getWorldPosition(v3());
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)), approach=(a,b,s)=>a+clamp(wrap(b-a),-s,s);
  let renderer,scene,camera,world,beast,hunter,sun,ambient,sky,viewTools,menu='start',started=false,hasLock=false,guideFrom='play';
  const beasts=[];
  const observedSpecies=new Set();
  const GROW_SECONDS=220,GESTATION_SECONDS=42,BREED_COOLDOWN=95;
  let nextCreatureId=1;
  let mountedBeast=null,ridingBeast=null,selectedPet=null,petPanelClock=0;
  let hp=100,stamina=100,medicine=2,trophies=0;
  let attached=false,climbAngle=0,climbZ=0,yaw=.13,pitch=.22,zoom=7.6,vertical=0,attackCooldown=0,attackAnimation=0,dodge=0,dodgeDir=v3(),shake=0,walkCycle=0;
  let timeOfDay=15.4,toastTimer=0,time=0,prev=performance.now(),animationId;
  const TAIL_BREAK_HITS=6,LEG_BREAK_HITS=5;
  const materials={bone:0,sinew:0,leg:0,plate:0,horn:0,hornHide:0,spine:0,crocScale:0,copper:0,iron:0,crystal:0,silver:0,amethyst:0,glowShell:0,caveClaw:0,starCrystal:0,aquamarine:0,obsidian:0,firestone:0,batMembrane:0,fishScale:0,lavaScale:0,sulfur:0,powder:0,ammo:0,coal:0,copperIngot:0,ironIngot:0,steam:0,steel:0,power:0,beltKit:0,pipeKit:0,cableKit:0,plantFeed:0,meatFeed:0,sleepHerb:0,sleepDart:0,saddle:0};
  const equipment={blade:false,harness:false,armor:false,boots:false,bracers:false,pick:false,lamp:false,ironAge:false,weaponBench:false,gunBench:false,ironSword:false,spear:false,pistol:false,rifle:false,copperAge:false,copperFurnace:false,copperPick:false,copperSword:false,ironFurnace:false,steamEngine:false,steamPress:false,steamDrill:false,steamHammer:false,industrialAssembly:false,industrialGenerator:false,electricDrill:false,repeater:false,sleepBow:false};
  let tool='blade',miningMode='down',ropeClimb=null,lavaBurnCooldown=.8,workshopTab='camp',shotTrace,shotLife=0,factory;
  const toolNames={blade:'猎刃',pick:'矿镐',copperPick:'铜镐',copperSword:'铜刃',ironSword:'铁制猎刀',spear:'铁矛',pistol:'猎铳',rifle:'长管猎枪',steamDrill:'蒸汽钻',steamHammer:'蒸汽冲锤',electricDrill:'电钻',repeater:'连发猎枪',sleepBow:'安眠弩'};
  const firearms={pistol:{damage:23,range:24,cooldown:.8},rifle:{damage:38,range:40,cooldown:1.45},repeater:{damage:28,range:38,cooldown:.45},sleepBow:{damage:0,range:28,cooldown:1,ammo:'sleepDart',sedative:36}};
  const miningTools={pick:{model:'pickaxe'},copperPick:{depth:1.1,fast:false,cooldown:.36,cost:6},steamDrill:{depth:2,fast:true,cooldown:.28,cost:4,fuel:'steam'},electricDrill:{depth:2.65,fast:true,cooldown:.18,cost:3,fuel:'power'}};
  const miningActive=()=>Object.hasOwn(miningTools,tool),miningStats=()=>tool==='pick'?{depth:equipment.pick?1.35:.85,fast:equipment.pick,cooldown:.42,cost:7}:miningTools[tool];
  const modelKey=name=>name==='pick'?'pickaxe':name;
  const progressionMaterials=['sulfur','powder','ammo','coal','copperIngot','ironIngot','steam','steel','power','beltKit','pipeKit','cableKit','plantFeed','meatFeed','sleepHerb','sleepDart','saddle'],progressionGear=['ironAge','weaponBench','gunBench','ironSword','spear','pistol','rifle','copperAge','copperFurnace','copperPick','copperSword','ironFurnace','steamEngine','steamPress','steamDrill','steamHammer','industrialAssembly','industrialGenerator','electricDrill','repeater','sleepBow'];
  const techEras=[
    {id:'copperAge',name:'铜器时代',unlock:'首次开采铜矿',tab:'copper',nodes:['copperFurnace','copperPick','copperSword']},
    {id:'ironAge',name:'铁器时代',unlock:'首次开采铁矿',tab:'weapon',nodes:['weaponBench','ironFurnace','pick','ironSword','spear','gunBench','pistol','rifle']},
    {id:'steamEngine',name:'蒸汽时代',unlock:'用铜锭和铁锭建成蒸汽机',tab:'steam',nodes:['steamEngine','steamPress','steamDrill','steamHammer']},
    {id:'industrialAssembly',name:'工业时代',unlock:'用钢材和蒸汽动力建成工业装配机',tab:'industry',nodes:['industrialAssembly','industrialGenerator','electricDrill','repeater']}
  ];
  const currentEra=()=>[...techEras].reverse().find(era=>equipment[era.id])?.name||'初始时代';
  const recipes={
    blade:{name:'尾骨猎刃',button:'craftBlade',cost:{bone:1}},
    harness:{name:'尾筋攀带',button:'craftHarness',cost:{sinew:1}},
    armor:{name:'岩甲护具',button:'craftArmor',cost:{leg:2,plate:1}},
    boots:{name:'峰角疾靴',button:'craftBoots',cost:{horn:1,hornHide:1}},
    bracers:{name:'棘背护腕',button:'craftBracers',cost:{spine:1,crocScale:1}},
    pick:{name:'强化矿镐',button:'craftPick',cost:{copper:2,iron:2}},
    lamp:{name:'晶辉矿灯',button:'craftLamp',cost:{silver:2,amethyst:1}},
    weaponBench:{name:'武器工作台',button:'craftWeaponBench',cost:{iron:4,copper:2},requires:'ironAge',machine:true},
    ironSword:{name:'铁制猎刀',button:'craftIronSword',cost:{iron:2},station:'weaponBench',tool:true},
    spear:{name:'铁矛',button:'craftSpear',cost:{iron:2,copper:1},station:'weaponBench',tool:true},
    gunBench:{name:'枪械工作台',button:'craftGunBench',cost:{iron:4,copper:2},station:'weaponBench',machine:true},
    powder:{name:'火药',button:'craftPowder',cost:{sulfur:1},station:'weaponBench',output:{powder:4}},
    ammo:{name:'子弹',button:'craftAmmo',cost:{powder:1,copper:1},station:'gunBench',output:{ammo:8}},
    pistol:{name:'猎铳',button:'craftPistol',cost:{iron:3,copper:2},station:'gunBench',tool:true},
    rifle:{name:'长管猎枪',button:'craftRifle',cost:{iron:5,copper:2},station:'gunBench',tool:true},
    copperFurnace:{name:'铜锻炉',button:'craftCopperFurnace',cost:{copper:2},requires:'copperAge',machine:true},
    smeltCopper:{name:'铜锭',button:'craftCopperIngot',cost:{copper:1},station:'copperFurnace',output:{copperIngot:2}},
    copperPick:{name:'铜矿镐',button:'craftCopperPick',cost:{copperIngot:2},station:'copperFurnace',tool:true},
    copperSword:{name:'铜制短刃',button:'craftCopperSword',cost:{copperIngot:2},station:'copperFurnace',tool:true},
    ironFurnace:{name:'铁冶炼炉',button:'craftIronFurnace',cost:{iron:2,copper:1},station:'weaponBench',machine:true},
    smeltIron:{name:'铁锭',button:'craftIronIngot',cost:{iron:1},station:'ironFurnace',output:{ironIngot:2}},
    steamEngine:{name:'蒸汽机',button:'craftSteamEngine',cost:{ironIngot:4,copperIngot:2},station:'ironFurnace',machine:true},
    steam:{name:'蒸汽动力',button:'craftSteamPower',cost:{coal:1},station:'steamEngine',output:{steam:24}},
    steamPress:{name:'蒸汽压机',button:'craftSteamPress',cost:{ironIngot:2,copperIngot:2},station:'steamEngine',machine:true},
    steel:{name:'钢材',button:'craftSteel',cost:{ironIngot:2,steam:2},station:'steamPress',output:{steel:2}},
    steamDrill:{name:'蒸汽凿钻',button:'craftSteamDrill',cost:{ironIngot:2,copperIngot:2},station:'steamEngine',tool:true},
    steamHammer:{name:'蒸汽冲锤',button:'craftSteamHammer',cost:{ironIngot:2,copperIngot:1},station:'steamEngine',tool:true},
    industrialAssembly:{name:'工业装配机',button:'craftIndustrialAssembly',cost:{steel:4,copperIngot:2,steam:4},station:'steamPress',machine:true},
    industrialGenerator:{name:'工业发电机',button:'craftIndustrialGenerator',cost:{steel:2,copperIngot:2},station:'industrialAssembly',machine:true},
    power:{name:'电能',button:'craftPower',cost:{coal:1},station:'industrialGenerator',output:{power:32}},
    electricDrill:{name:'工业电钻',button:'craftElectricDrill',cost:{steel:3,copperIngot:2},station:'industrialAssembly',tool:true},
    repeater:{name:'连发猎枪',button:'craftRepeater',cost:{steel:4,copperIngot:2},station:'industrialAssembly',requires:'gunBench',tool:true},
    bulkAmmo:{name:'批量子弹',button:'craftBulkAmmo',cost:{powder:1,copperIngot:1,power:2},station:'industrialAssembly',requires:'gunBench',output:{ammo:16}},
    beltKit:{name:'传送带件',button:'craftBeltKit',cost:{copperIngot:1},station:'weaponBench',output:{beltKit:6}},
    pipeKit:{name:'蒸汽管道件',button:'craftPipeKit',cost:{ironIngot:1},station:'steamEngine',output:{pipeKit:6}},
    cableKit:{name:'电力线缆件',button:'craftCableKit',cost:{copperIngot:1},station:'industrialGenerator',output:{cableKit:6}},
    sleepBow:{name:'安眠弩',button:'craftSleepBow',cost:{copper:1,plantFeed:2},tool:true},
    sleepDart:{name:'眠羽矢',button:'craftSleepDart',cost:{sleepHerb:1},output:{sleepDart:6}},
    saddle:{name:'巨兽鞍具',button:'craftSaddle',cost:{sinew:1,copper:1},output:{saddle:1}}
  };
  const newTame=()=>({owned:false,bond:0,torpor:0,sleep:0,feedDelay:0,calm:0,command:'follow',name:'',saddled:false,hunger:18});
  const owned=animal=>Boolean(animal?.tame?.owned),petAlive=animal=>Boolean(animal&&(animal.species?living(animal):animal.alive)),animalName=animal=>animal?.tame?.name||animal?.species?.name||'山羚';
  const petCommands={follow:'跟随',stay:'停留',guard:'护卫'};
  const partDrops=[];
  const reviewParams=new URLSearchParams(location.search),saveEnabled=!reviewParams.has('review')||reviewParams.has('saveReview');
  const SAVE_KEY=reviewParams.has('review')?'wildvale-review-world-v1':'wildvale-world-v1',SAVE_INTERVAL=5000;
  function prepareGameCache(){const status=$('cacheStatus');if(!status)return;if(reviewParams.has('review')&&!reviewParams.has('cacheReview')){status.textContent='';return;}if(location.protocol==='file:'){status.textContent='离线文件模式';return;}if(!isSecureContext||!('serviceWorker' in navigator)){status.textContent='网页缓存需要 HTTPS 或本机访问';return;}
    const ready=()=>{status.textContent='游戏资源已缓存，可以离线打开。';};if(navigator.serviceWorker.controller)ready();else status.textContent='正在缓存游戏资源…';navigator.serviceWorker.register('./service-worker.js',{scope:'./',updateViaCache:'none'}).then(registration=>{function watch(worker){if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='redundant'&&!registration.active)status.textContent='缓存未完成，可以继续在线游玩。';});}watch(registration.installing);registration.addEventListener('updatefound',()=>watch(registration.installing));navigator.serviceWorker.ready.then(ready);}).catch(()=>{if(navigator.serviceWorker.controller)ready();else status.textContent='缓存未完成，可以继续在线游玩。';});}
  const CONTROL_KEY=reviewParams.has('review')?'wildvale-review-controls-v1':'wildvale-controls-v1';
  function preferredControls(){try{const saved=localStorage.getItem(CONTROL_KEY);if(saved==='desktop'||saved==='mobile')return saved;}catch(_){}return matchMedia('(pointer:coarse)').matches?'mobile':'desktop';}
  let controlMode=preferredControls(),touchRunning=false,stickPointer=null,attackPointer=null,desktopAttackHeld=false;
  const touchMove=v3(),viewPointers=new Map();
  let pendingSave=null,saveBlocked=false,lastSavedAt=0,lastStoredRaw;
  const validSeed=seed=>Number.isInteger(seed)&&seed>=0&&seed<=4294967295;
  const randomSeed=()=>Math.floor(Math.random()*4294967296);
  function initialSeed(){if(saveEnabled){try{const raw=localStorage.getItem(SAVE_KEY);if(raw){const data=JSON.parse(raw);if(data.version===1&&(data.seed===undefined||data.seed===null||validSeed(data.seed)))return data.seed??null;}}catch(_){}}
    if(reviewParams.has('review')&&!reviewParams.has('mapReview'))return null;const requested=reviewParams.get('seed');return requested!==null&&validSeed(Number(requested))?Number(requested):randomSeed();}
  function requestedSeed(fallback){const input=$('seedInput'),value=input.value.trim();if(!value)return fallback;if(!/^\d+$/.test(value)||!validSeed(Number(value))){input.setCustomValidity('请输入 0 至 4294967295 的整数种子');input.reportValidity();return undefined;}input.setCustomValidity('');return Number(value);}
  const seedLabel=()=>V.currentSeed()===null?'经典山谷':`种子 ${V.currentSeed()}`;
  function refreshSeedLabel(){$('worldSeed').textContent=seedLabel();$('mapSeed').textContent=seedLabel();show('biomeLegend',V.currentSeed()!==null);}
  let audioContext,silentEcology=false;
  const cameraTarget=v3(), cameraPosition=v3();
  const surfaceRay=new T.Raycaster(), normalMatrix=new T.Matrix3();
  const cutGeometry=new T.PlaneGeometry(1,.145);
  const cutMaterial=new T.MeshBasicMaterial({color:0x593b30,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const deepCutMaterial=new T.MeshBasicMaterial({color:0x793c31,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const daySky=new T.Color(0xb9d8d1), nightSky=new T.Color(0x253d60), dayFog=new T.Color(0xc0d7cd), nightFog=new T.Color(0x243a51);
  function say(text,seconds=2){if(silentEcology)return;$('toast').textContent=text;toastTimer=seconds;show('toast',true);}
  function sound(freq,dur=.15,volume=.07){if(silentEcology)return;try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();if(audioContext.state==='suspended')audioContext.resume();const now=audioContext.currentTime,o=audioContext.createOscillator(),g=audioContext.createGain();o.type=freq<140?'triangle':'sine';o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(freq*.68,now+dur);g.gain.setValueAtTime(volume,now);g.gain.exponentialRampToValueAtTime(.001,now+dur);o.connect(g).connect(audioContext.destination);o.start(now);o.stop(now+dur);}catch(_){}}
  function resizeView(){
    const mobile=controlMode==='mobile',viewport=window.visualViewport,root=document.documentElement;
    // 旋转时以布局视口为边界，避免旧宽度把窄屏页面撑开后反复触发自动缩放。
    const visible=mobile&&viewport&&Math.abs(viewport.scale-1)<.01;
    const width=Math.max(1,Math.round(visible?Math.min(root.clientWidth,viewport.width):root.clientWidth));
    const height=Math.max(1,Math.round(visible?Math.min(root.clientHeight,viewport.height):root.clientHeight));
    const aspect=width/height,landscape=aspect>=1;
    if(mobile&&(camera.aspect>=1)!==landscape)clearTouchInput();
    document.body.style.setProperty('--game-width',`${width}px`);document.body.style.setProperty('--game-height',`${height}px`);
    document.body.dataset.orientation=landscape?'landscape':'portrait';
    camera.aspect=aspect;camera.fov=mobile&&!landscape?78:66;camera.updateProjectionMatrix();
    if(viewTools)viewTools.position.set(mobile&&!landscape?.26:.47,-.48,-.88);
    renderer.setPixelRatio(mobile?Math.min(devicePixelRatio,1,Math.sqrt(950000/(width*height))):Math.min(devicePixelRatio,1.5));
    renderer.setSize(width,height,false);
  }
  let resizeFrame=0;
  function scheduleResize(){if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resizeView();});}
  async function toggleMobileFullscreen(){
    const status=$('orientationStatus'),root=document.documentElement;
    try{
      if(document.fullscreenElement){screen.orientation?.unlock?.();await document.exitFullscreen();return;}
      if(!root.requestFullscreen)throw new Error('浏览器不支持整页全屏');
      await root.requestFullscreen();
    }catch(_){status.textContent='请关闭手机方向锁定，横转手机即可适配。';return;}
    try{await screen.orientation?.lock?.('landscape');}catch(_){}
    status.textContent='如果画面仍为竖屏，请关闭手机方向锁定后横转。';
    scheduleResize();
  }
  function releasePointer(element,id){if(id!==null&&element?.hasPointerCapture?.(id))element.releasePointerCapture(id);}
  function clearTouchInput(){const stick=stickPointer,strike=attackPointer;stickPointer=attackPointer=null;desktopAttackHeld=false;touchMove.set(0,0,0);touchRunning=false;$('touchRun').setAttribute('aria-pressed','false');$('touchKnob').style.transform='translate(-50%,-50%)';$('touchAttack').classList.remove('touch-held');releasePointer($('touchStick'),stick);releasePointer($('touchAttack'),strike);const pointers=[...viewPointers.keys()];viewPointers.clear();for(const id of pointers)releasePointer(renderer.domElement,id);}
  function selectControlMode(mode,persist=true){if(!['desktop','mobile'].includes(mode))return;clearTouchInput();keys.clear();controlMode=mode;document.body.dataset.controlMode=mode;const mobile=mode==='mobile';if(mobile&&document.pointerLockElement){hasLock=false;document.exitPointerLock();}for(const button of document.querySelectorAll('[data-control-mode]'))if(button.tagName==='BUTTON')button.setAttribute('aria-pressed',String(button.dataset.controlMode===mode));if(persist)try{localStorage.setItem(CONTROL_KEY,mode);}catch(_){}renderer.shadowMap.enabled=!mobile;if(mobile&&sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}resizeView();show('mobileControls',mobile&&started&&menu==='play');$('closeMap').textContent=mobile?'返回狩猎':'返回狩猎 [M]';$('closeWorkshop').textContent=mobile?'返回狩猎':'返回狩猎 [I]';}
  function initialize(){
    renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.20;$('game').appendChild(renderer.domElement);
    scene=new T.Scene();scene.background=daySky.clone();scene.fog=new T.Fog(dayFog.clone(),18,45);
    camera=new T.PerspectiveCamera(66,innerWidth/innerHeight,.1,700);scene.add(camera);
    ambient=new T.HemisphereLight(0xd5e8e5,0x8a9070,2.05);scene.add(ambient);
    sun=new T.DirectionalLight(0xffe9bb,2.75);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.camera.left=-55;sun.shadow.camera.right=55;sun.shadow.camera.top=55;sun.shadow.camera.bottom=-55;sun.shadow.camera.near=3;sun.shadow.camera.far=190;sun.shadow.normalBias=.035;sun.shadow.bias=-.0004;scene.add(sun,sun.target);
    const shader=new T.ShaderMaterial({uniforms:{top:{value:new T.Color(0x85b8d1)},bottom:{value:daySky.clone()},direction:{value:v3(.6,.6,-.4).normalize()}},vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 top,bottom,direction;varying vec3 vDir;void main(){vec3 d=normalize(vDir);float h=smoothstep(-.06,.75,d.y);float s=pow(max(dot(d,direction),0.),52.);gl_FragColor=vec4(mix(bottom,top,h)+s*vec3(.22,.13,.06),1.); #include <colorspace_fragment>\n}',side:T.BackSide,depthWrite:false});
    // 预处理指令单独成行，便于 WebGL 驱动编译。
    shader.fragmentShader=shader.fragmentShader.replace('; #include',';\n#include');
    sky=new T.Mesh(new T.SphereGeometry(550,24,16),shader);sky.frustumCulled=false;scene.add(sky);
    V.configureWorld(initialSeed());world=buildWorld(scene);prepareWildlifeTame();hunter=buildHunter(scene);refreshSeedLabel();viewTools=new T.Group();camera.add(viewTools);viewTools.position.set(.47,-.48,-.88);for(const name of Object.keys(toolNames).map(modelKey)){const model=hunter[name].clone(true);model.name=name;model.position.set(0,0,0);model.rotation.set(.32,-.12,-.43);model.scale.setScalar(.42);viewTools.add(model);}viewTools.visible=false;shotTrace=new T.Line(new T.BufferGeometry().setFromPoints([v3(),v3()]),new T.LineBasicMaterial({color:0xffe2a4,transparent:true,opacity:0,depthWrite:false}));shotTrace.frustumCulled=false;shotTrace.visible=false;scene.add(shotTrace);
    factory=new window.WildvaleFactory({world:()=>world,player:()=>hunter.root.position,materials,equipment,underground:()=>attached||ridingBeast||underRoof()||hunter.root.position.y<V.baseHeight(hunter.root.position.x,hunter.root.position.z)-3,changed:()=>{saveWorld();updateHud();},terrain:()=>{mapImage=null;settleExcavatedEntities();},mined:type=>{if(type==='copper')equipment.copperAge=true;if(type==='iron'){equipment.copperAge=true;equipment.ironAge=true;}}});
    initializePopulation();
    beast=beasts[0];
    camera.position.copy(ground(camp.x+3,camp.z+16,4.5));camera.lookAt(beast.root.position.clone().add(v3(0,4,0)));updateLight();
    selectControlMode(controlMode,false);addEventListener('resize',scheduleResize);
    window.visualViewport?.addEventListener('resize',scheduleResize);
    screen.orientation?.addEventListener?.('change',scheduleResize);
    document.addEventListener('fullscreenchange',()=>{$('mobileFullscreen').textContent=document.fullscreenElement?'退出全屏':'横屏全屏';scheduleResize();});
  }
  const ageScale=maturity=>.48+.52*maturity;
  function founderPosition(species,slot){const offset=[v3(),v3(-11,0,-7),v3(7.7,0,-14)][slot]||v3();offset.applyAxisAngle(UP,species.heading*PI/180);return ground(species.home[0]+offset.x,species.home[1]+offset.z);}
  function createCreature(species,{sex='male',maturity=1,slot=0,mother=null,founder=false,position=null}={}){
    const creature=buildBeast(world.world,species),size=ageScale(maturity),maxHp=Math.round(species.hp*size);
    Object.assign(creature,{id:nextCreatureId++,sex,maturity,initialMaturity:maturity,slot,mother,founder,gestation:null,breedCooldown:founder?1:BREED_COOLDOWN,guarding:null,delivered:false,
      hp:maxHp,maxHp,state:'roaming',timer:0,attackDelay:2,hindHits:0,trophy:false,trophyTaken:false,gait:0,patrol:0,patrolWait:0,trackDelay:0,slam:true,attackKind:'slam',chargeHit:false,chargeSpeed:0,balanceStrain:0,defeatPos:v3(),brokenLegs:[false,false,false,false],tailSevered:false,tailSettled:false,tailVelocity:v3(),tailRestRotation:new T.Quaternion(),tailHome:creature.tail.position.clone(),collapsePose:0,collapseSide:1,collapseFront:1,activeTailDrop:null,tracks:[],rival:null,retaliate:null,attackTarget:null,playerAggro:0,chargeVictims:new Set(),lastKiller:null});
    creature.root.position.copy(position||founderPosition(species,slot));creature.root.scale.setScalar(size);resetNeeds(creature);createTameVisual(creature);if(maturity<1){creature.hunger=25;creature.energy=80;}
    creature.ring.chunkAnchor=creature.root;creature.zone.chunkAnchor=creature.root;beasts.push(creature);return creature;
  }
  function initializePopulation(){
    // 保证每种巨兽初始有一对成年个体和一只幼崽，三群分别生活在原栖息地。
    for(const species of speciesList)createCreature(species,{founder:true,sex:'male'});
    for(const species of speciesList){const mother=createCreature(species,{founder:true,sex:'female',slot:1});createCreature(species,{founder:true,sex:'female',maturity:.32,slot:2,mother});}
  }
  function updateLight(){const d=clamp(Math.sin((timeOfDay-6)/24*PI*2)*1.45+.15,0,1),a=(timeOfDay-6)/24*PI*2;ambient.intensity=mix(.64,2.05,d);sun.intensity=mix(.21,2.75,d);sun.color.set(0x8dacec).lerp(new T.Color(0xffe9bb),d);const center=beast.root.position.clone().lerp(hunter.root.position,.68);sun.position.copy(center).add(v3(Math.cos(a)*75,25+Math.max(.1,Math.sin(a))*73,-48));sun.target.position.copy(center);scene.fog.color.copy(nightFog).lerp(dayFog,d);scene.background.copy(nightSky).lerp(daySky,d);sky.material.uniforms.bottom.value.copy(scene.background);sky.material.uniforms.top.value.set(0x172948).lerp(new T.Color(0x83b5d0),d);sky.material.uniforms.direction.value.copy(sun.position).sub(center).normalize();sky.position.copy(camera.position);}
  function setMenu(name){if(menu==='factory')factory.close();menu=name;for(const id of ['start','pause','guide','map','workshop','factory','pets'])show(id,id===name);show('hud',started&&name==='play');show('mobileControls',started&&name==='play'&&controlMode==='mobile');keys.clear();clearTouchInput();if(name==='play'){if(controlMode==='desktop'&&document.pointerLockElement!==renderer.domElement){const request=renderer.domElement.requestPointerLock?.();request?.catch?.(()=>{});}updateTouchHud();}else{world.mining.marker.visible=world.mining.wallMarker.visible=false;if(document.pointerLockElement)document.exitPointerLock();}if(name==='map')drawMap();if(name==='workshop')refreshWorkshop();if(name==='factory')factory.open();if(name==='pets')refreshPetPanel(true);if(name==='guide')refreshPopulationGuide();if(name!=='play'&&started)saveWorld();}
  function enterWorld(){started=true;updateCamera(1,true);setMenu('play');sound(220,.18,.09);saveWorld();}
  function begin(){if(saveBlocked)return;if(pendingSave){try{restoreWorld(pendingSave);}catch(error){console.warn('读取世界存档失败',error);resetWorld();saveBlocked=true;setSaveStatus('存档无法恢复，请选择新建世界。');$('startBtn').disabled=true;show('newWorld',true);return;}}else{const seed=requestedSeed(V.currentSeed());if(seed===undefined)return;if(seed!==V.currentSeed())resetWorld(seed);yaw=.35;pitch=.23;zoom=7.6;}enterWorld();}
  function teleport(x,z,y=height(x,z)+.04){hunter.root.position.set(x,y,z);vertical=0;}
  function preserveTailDrop(){if(!beast.activeTailDrop)return;
    for(let i=0;i<40&&!beast.tailSettled;i++)updateDetachedTail(.08);
    // 重置个体时保留仍未采集的断尾实体，常规交付不会重置巨兽。
    const dropped=beast.tail.clone(true);world.world.add(dropped);dropped.updateMatrixWorld(true);beast.activeTailDrop.visual=dropped;beast.activeTailDrop.bounds=new T.Box3().setFromObject(dropped);beast.activeTailDrop.owner=null;beast.activeTailDrop=null;
  }
  function resetBeast(){beast.tame=newTame();refreshPetVisual(beast);preserveTailDrop();restoreSpecialParts();beast.root.visible=true;beast.root.position.copy(founderPosition(beast.species,beast.slot));beast.root.rotation.y=beast.species.heading*PI/180;beast.root.scale.setScalar(ageScale(beast.maturity));beast.torso.position.set(0,0,0);beast.torso.rotation.set(0,0,0);beast.head.rotation.set(0,0,0);beast.jaw.rotation.set(0,0,0);
    beast.torso.add(beast.tail);beast.tail.visible=true;beast.tail.position.copy(beast.tailHome);beast.tail.rotation.set(0,0,0);beast.tail.scale.set(1,1,1);beast.stump.visible=false;beast.tailSevered=beast.tailSettled=false;beast.tailVelocity.set(0,0,0);
    beast.brokenLegs.fill(false);beast.collapsePose=0;beast.collapseSide=beast.collapseFront=1;for(const leg of beast.legs){leg.upper.position.copy(leg.hip);leg.upper.rotation.set(0,0,0);leg.lower.rotation.set(0,0,0);}
    beast.maxHp=Math.round(beast.species.hp*ageScale(beast.maturity));beast.hp=beast.maxHp;beast.state='roaming';beast.timer=0;beast.attackDelay=2;beast.hindHits=0;beast.balanceStrain=0;beast.trophy=beast.trophyTaken=beast.delivered=false;beast.patrol=0;beast.patrolWait=0;beast.attackKind='slam';beast.slam=true;beast.chargeHit=false;beast.rival=beast.retaliate=beast.attackTarget=null;beast.playerAggro=0;beast.chargeVictims.clear();beast.lastKiller=null;beast.gestation=null;beast.breedCooldown=1;beast.guarding=null;resetNeeds(beast);if(beast.maturity<1){beast.hunger=25;beast.energy=80;}for(const wound of beast.wounds)wound.parent.remove(wound.visual);beast.wounds.length=0;beast.ring.visible=beast.zone.visible=false;for(const t of beast.tracks)world.world.remove(t);beast.tracks.length=0;}
  function clearPopulation(){for(const drop of partDrops)world.world.remove(drop.visual);partDrops.length=0;
    for(const creature of beasts){releaseFood(creature);world.world.remove(creature.root,creature.ring,creature.zone,creature.tail,...creature.parts.map(part=>part.node),...creature.tracks);creature.ring.geometry.dispose();creature.ring.material.dispose();creature.zone.geometry.dispose();creature.zone.material.dispose();}beasts.length=0;}
  function replaceEnvironment(seed){factory?.reset();V.releaseChunks(world);const sharedGeometry=new Set(Object.values(geo)),sharedMaterial=new Set(Object.values(p)),geometries=new Set(),mats=new Set();world.world.traverse(node=>{if(node.geometry&&!sharedGeometry.has(node.geometry))geometries.add(node.geometry);if(node.material){for(const material of Array.isArray(node.material)?node.material:[node.material])if(!sharedMaterial.has(material)&&material!==cutMaterial&&material!==deepCutMaterial)mats.add(material);}if(node.isInstancedMesh)node.dispose();});scene.remove(world.world);for(const geometry of geometries)if(geometry!==cutGeometry)geometry.dispose();for(const material of mats)material.dispose();beasts.length=0;partDrops.length=0;V.configureWorld(seed);world=buildWorld(scene);prepareWildlifeTame();mapImage=null;refreshSeedLabel();}
  function resetWorld(seed=V.currentSeed()){ridingBeast=null;selectedPet=null;ropeClimb=null;lavaBurnCooldown=.8;hp=100;stamina=100;medicine=2;trophies=0;attached=false;mountedBeast=null;dodge=0;attackCooldown=0;attackAnimation=0;timeOfDay=15.4;time=0;walkCycle=0;shake=0;yaw=.35;pitch=.23;zoom=7.6;nextCreatureId=1;tool='blade';miningMode='down';workshopTab='camp';shotLife=0;shotTrace.visible=false;hunter.model.visible=true;
    for(const key of Object.keys(materials))materials[key]=0;for(const key of Object.keys(equipment))equipment[key]=false;applyEquipment();
    replaceEnvironment(seed);applyEquipment();initializePopulation();
    observedSpecies.clear();
    beast=beasts[0];teleport(camp.x+1,camp.z+5);hunter.model.rotation.set(0,0,0);world.ruinsDiscovered=false;}
  function restart(){const fallback=reviewParams.has('review')&&!reviewParams.has('mapReview')?null:randomSeed(),seed=menu==='start'?requestedSeed(fallback):fallback;if(seed===undefined||!window.confirm('重新开始将覆盖当前世界存档。确定新建世界吗？'))return;resetWorld(seed);pendingSave=null;saveBlocked=false;try{lastStoredRaw=localStorage.getItem(SAVE_KEY);}catch(_){}$('startBtn').disabled=false;enterWorld();}
  // 存档使用稳定个体编号、资源索引及骨架节点名称，不序列化 Three.js 对象引用。
  const creatureNumbers=['id','maturity','initialMaturity','slot','hp','maxHp','timer','attackDelay','hindHits','gait','patrol','patrolWait','trackDelay','chargeSpeed','balanceStrain','collapsePose','collapseSide','collapseFront','playerAggro','hunger','energy','restPose','restTime','feedTime','breedCooldown'];
  const creatureFlags=['founder','trophy','trophyTaken','delivered','slam','chargeHit','tailSevered','tailSettled','retreating'];
  const creatureRefs=['mother','guarding','rival','retaliate','attackTarget'];
  const preyNumbers=['hp','wander','phase','respawn'];
  const preyFlags=['alive','consumed'];
  const playerNumbers=['hp','stamina','medicine','trophies','yaw','pitch','zoom','vertical','attackCooldown','attackAnimation','dodge','walkCycle','climbAngle','climbZ','timeOfDay','time'];
  const states=['roaming','herding','resting','feeding','foraging','returning','hunting','fleeing','pursuing','telegraph','charging','recovery','collapsed','staggered','sleeping','dead'];
  const attackKinds=['slam','stomp','rush','charge','gore','bite','tailSweep','buck','roll'];
  const pick=(source,fields)=>Object.fromEntries(fields.map(field=>[field,source[field]]));
  const entityId=entity=>entity?.id??null;
  const capturePose=node=>({position:node.position.toArray(),rotation:node.quaternion.toArray(),scale:node.scale.toArray(),visible:node.visible});
  function restorePose(node,pose){node.position.fromArray(pose.position);node.quaternion.fromArray(pose.rotation);node.scale.fromArray(pose.scale);node.visible=pose.visible;}
  function boneNodes(creature){const nodes={torso:creature.torso,head:creature.head,jaw:creature.jaw,tail:creature.tail,stump:creature.stump};creature.legs.forEach((leg,i)=>{for(const name of ['upper','lower','foot'])nodes[`leg${i}-${name}`]=leg[name];});creature.parts.forEach(part=>{nodes[part.key]=part.node;});return nodes;}
  function captureCreature(creature){const nodes=boneNodes(creature),names=new Map(Object.entries(nodes).map(([name,node])=>[node,name]));
    return {...pick(creature,[...creatureNumbers,...creatureFlags,'sex','state','attackKind','gestation','lastKiller']),species:creature.species.id,tame:captureTame(creature),root:capturePose(creature.root),
      bones:Object.fromEntries(Object.entries(nodes).map(([name,node])=>[name,capturePose(node)])),brokenLegs:[...creature.brokenLegs],parts:creature.parts.map(part=>part.broken),
      wounds:creature.wounds.map(wound=>({bone:names.get(wound.parent),local:wound.local.toArray(),position:wound.visual.position.toArray(),rotation:wound.visual.quaternion.toArray(),hits:wound.hits})),
      tracks:creature.tracks.map(capturePose),defeatPos:creature.defeatPos.toArray(),tailVelocity:creature.tailVelocity.toArray(),tailRestRotation:creature.tailRestRotation.toArray(),
      refs:Object.fromEntries(creatureRefs.map(name=>[name,entityId(creature[name])])),chargeVictims:[...creature.chargeVictims].map(entityId),
      preyTarget:world.wildlife.indexOf(creature.preyTarget),attackPrey:world.wildlife.indexOf(creature.attackPrey),food:creature.food?{kind:creature.food.kind,index:(creature.food.kind==='prey'?world.wildlife:world.foodSites).indexOf(creature.food)}:null};
  }
  function captureWorld(){return {version:1,seed:V.currentSeed(),savedAt:Date.now(),nextCreatureId,
    player:{hp,stamina,medicine,trophies,yaw,pitch,zoom,vertical,attackCooldown,attackAnimation,dodge,walkCycle,climbAngle,climbZ,timeOfDay,time,tool,miningMode,ropeClimb,lavaBurnCooldown,root:capturePose(hunter.root),model:capturePose(hunter.model),dodgeDir:dodgeDir.toArray(),mounted:entityId(mountedBeast),riding:entityId(ridingBeast),materials:{...materials},equipment:{...equipment}},mining:V.captureMining(world),factory:factory.capture(),
    creatures:beasts.map(captureCreature),drops:partDrops.map(drop=>({owner:entityId(drop.owner),part:drop.part?.key||'tail',settled:Boolean(drop.bounds),velocity:drop.velocity?.toArray()||[0,0,0]})),
    wildlife:world.wildlife.map(prey=>({...pick(prey,[...preyNumbers,...preyFlags]),tame:captureTame(prey),root:capturePose(prey.root),model:capturePose(prey.model),legs:prey.legs.map(capturePose),target:prey.target.toArray(),foodOwner:entityId(prey.foodOwner)})),
    plants:world.foodSites.map(site=>site.richness),herbs:world.herbs.map(herb=>herb.taken),habitats:world.habitats.map(habitat=>habitat.discovered),ruinsDiscovered:Boolean(world.ruinsDiscovered),observed:[...observedSpecies]};}
  function validateSave(data){const require=condition=>{if(!condition)throw new Error('世界存档格式无效或已损坏');};
    const numbers=(record,fields)=>fields.every(name=>Number.isFinite(record?.[name])),flags=(record,fields)=>fields.every(name=>typeof record?.[name]==='boolean');
    const vector=(value,length)=>Array.isArray(value)&&value.length===length&&value.every(Number.isFinite);
    const pose=value=>value&&vector(value.position,3)&&vector(value.rotation,4)&&vector(value.scale,3)&&typeof value.visible==='boolean';
    const boolList=(value,length)=>Array.isArray(value)&&value.length===length&&value.every(item=>typeof item==='boolean');
    require(data&&window.WildvaleFactory.valid(data.factory)&&data.version===1&&(data.seed===undefined||data.seed===null||validSeed(data.seed))&&(data.seed??null)===V.currentSeed()&&Number.isFinite(data.savedAt)&&Number.isInteger(data.nextCreatureId)&&data.nextCreatureId>0&&Array.isArray(data.creatures)&&data.creatures.length>0&&Array.isArray(data.drops));
    const ids=new Set(data.creatures.map(creature=>creature.id)),validId=id=>id===null||ids.has(id),validIndex=(index,list)=>Number.isInteger(index)&&index>=-1&&index<list.length;
    require(ids.size===data.creatures.length&&data.creatures.every(creature=>Number.isInteger(creature.id)&&creature.id>0&&creature.id<data.nextCreatureId));
    for(const creature of data.creatures){const partKeys=creature.species==='horn'?['hornRight','hornLeft']:creature.species==='croc'?['frontSpine','rearSpine']:[];
      const bones=['torso','head','jaw','tail','stump',...Array.from({length:4},(_,i)=>['upper','lower','foot'].map(name=>`leg${i}-${name}`)).flat(),...partKeys];
      require(validTame(creature.tame)&&speciesList.some(species=>species.id===creature.species)&&numbers(creature,creatureNumbers)&&flags(creature,creatureFlags)&&['male','female'].includes(creature.sex)&&states.includes(creature.state)&&attackKinds.includes(creature.attackKind)&&creature.maturity>=0&&creature.maturity<=1&&creature.hp>=0&&creature.hp<=creature.maxHp&&creature.maxHp>0&&(creature.gestation===null||Number.isFinite(creature.gestation)&&creature.gestation>=0)&&(creature.lastKiller===null||typeof creature.lastKiller==='string'));
      require(pose(creature.root)&&creature.bones&&bones.every(name=>pose(creature.bones[name]))&&boolList(creature.brokenLegs,4)&&boolList(creature.parts,partKeys.length)&&Array.isArray(creature.wounds)&&Array.isArray(creature.tracks)&&creature.tracks.length<=48&&creature.tracks.every(pose));
      require(creature.wounds.every(wound=>bones.includes(wound.bone)&&vector(wound.local,3)&&vector(wound.position,3)&&vector(wound.rotation,4)&&Number.isInteger(wound.hits)&&wound.hits>0));
      require(vector(creature.defeatPos,3)&&vector(creature.tailVelocity,3)&&vector(creature.tailRestRotation,4)&&creature.refs&&creatureRefs.every(name=>validId(creature.refs[name]))&&Array.isArray(creature.chargeVictims)&&creature.chargeVictims.every(id=>ids.has(id))&&validIndex(creature.preyTarget,world.wildlife)&&validIndex(creature.attackPrey,world.wildlife));
      require(creature.food===null||(['prey','plant'].includes(creature.food.kind)&&creature.food.index>=0&&validIndex(creature.food.index,creature.food.kind==='prey'?world.wildlife:world.foodSites)));
    }
    const uniqueDrops=new Set();for(const drop of data.drops){const owner=data.creatures.find(creature=>creature.id===drop.owner),key=`${drop.owner}:${drop.part}`;require(owner&&!uniqueDrops.has(key)&&typeof drop.settled==='boolean'&&vector(drop.velocity,3));const keys=owner.species==='horn'?['hornRight','hornLeft']:owner.species==='croc'?['frontSpine','rearSpine']:[];require(drop.part==='tail'?owner.tailSevered&&owner.bones.tail.visible:keys.includes(drop.part)&&owner.parts[keys.indexOf(drop.part)]&&owner.bones[drop.part].visible);uniqueDrops.add(key);}
    const player=data.player,newMinerals=['silver','amethyst','glowShell','caveClaw'],biomeMaterials=['starCrystal','aquamarine','obsidian','firestone','batMembrane','fishScale','lavaScale'],requiredMaterials=Object.keys(materials).filter(name=>progressionMaterials.includes(name)?player?.materials?.[name]!==undefined:biomeMaterials.includes(name)?data.mining?.biomeVersion===1||player?.materials?.[name]!==undefined:newMinerals.includes(name)?data.mining?.caverns!==undefined||player?.materials?.[name]!==undefined:data.mining!==undefined||!Object.hasOwn(V.minerals,name)||player?.materials?.[name]!==undefined),requiredGear=Object.keys(equipment).filter(name=>progressionGear.includes(name)?player?.equipment?.[name]!==undefined:name==='lamp'?data.mining?.caverns!==undefined||player?.equipment?.lamp!==undefined:data.mining!==undefined||name!=='pick'||player?.equipment?.[name]!==undefined);
    require(numbers(player,playerNumbers)&&player.hp>=0&&player.hp<=100&&player.stamina>=0&&player.stamina<=100&&pose(player.root)&&pose(player.model)&&vector(player.dodgeDir,3)&&validId(player.mounted)&&(player.riding===undefined||validId(player.riding)&&(player.riding===null||player.mounted===null&&data.creatures.some(c=>c.id===player.riding&&c.tame?.owned&&c.tame.saddled&&c.hp>0)))&&numbers(player.materials,requiredMaterials)&&requiredMaterials.every(name=>Number.isInteger(player.materials[name])&&player.materials[name]>=0)&&flags(player.equipment,requiredGear)&&(player.tool===undefined||(Object.hasOwn(toolNames,player.tool)&&(['blade','pick'].includes(player.tool)||player.equipment[player.tool]===true)))&&(player.miningMode===undefined||['down','side','verticalDown','verticalUp'].includes(player.miningMode))&&(player.ropeClimb==null||numbers(player.ropeClimb,['x','z','y'])&&['lift','cross','shaftAlign','shaftLift'].includes(player.ropeClimb.stage))&&(player.lavaBurnCooldown===undefined||Number.isFinite(player.lavaBurnCooldown))&&V.validMining(world,data.mining));
    require(Array.isArray(data.wildlife)&&data.wildlife.length===world.wildlife.length&&data.wildlife.every(prey=>validTame(prey.tame)&&numbers(prey,preyNumbers)&&flags(prey,preyFlags)&&pose(prey.root)&&pose(prey.model)&&Array.isArray(prey.legs)&&prey.legs.length===4&&prey.legs.every(pose)&&vector(prey.target,3)&&validId(prey.foodOwner)));
    require(vector(data.plants,world.foodSites.length)&&data.plants.every(richness=>richness>=0&&richness<=1)&&boolList(data.herbs,world.herbs.length)&&boolList(data.habitats,world.habitats.length)&&typeof data.ruinsDiscovered==='boolean'&&Array.isArray(data.observed)&&data.observed.every(id=>speciesList.some(species=>species.id===id)));return data;
  }
  function restoreWorld(data){validateSave(data);if(data.mining!==undefined)V.restoreMining(world,data.mining);factory.restore(data.factory);mapImage=null;clearPopulation();const byId=new Map();
    for(const record of data.creatures){const species=speciesList.find(item=>item.id===record.species),creature=createCreature(species,{sex:record.sex,maturity:record.maturity,slot:record.slot,founder:record.founder});
      Object.assign(creature,pick(record,[...creatureNumbers,...creatureFlags,'state','attackKind','gestation','lastKiller']));byId.set(creature.id,creature);restoreTame(creature,record.tame);creature.brokenLegs=[...record.brokenLegs];
      if(creature.tailSevered)world.world.add(creature.tail);creature.parts.forEach((part,i)=>{part.broken=record.parts[i];if(part.broken)world.world.add(part.node);});
      restorePose(creature.root,record.root);const nodes=boneNodes(creature);for(const [name,node] of Object.entries(nodes))restorePose(node,record.bones[name]);
      for(const wound of record.wounds)creature.wounds.push(createWound(nodes[wound.bone],v3().fromArray(wound.local),v3().fromArray(wound.position),new T.Quaternion().fromArray(wound.rotation),wound.hits));
      for(const pose of record.tracks){const track=rock(world.world,p.leather,[0,0,0],[1,1,1]);restorePose(track,pose);creature.tracks.push(track);}
      creature.defeatPos.fromArray(record.defeatPos);creature.tailVelocity.fromArray(record.tailVelocity);creature.tailRestRotation.fromArray(record.tailRestRotation);
    }
    const lookup=id=>byId.get(id)||null;nextCreatureId=data.nextCreatureId;
    for(const record of data.creatures){const creature=lookup(record.id);for(const name of creatureRefs)creature[name]=lookup(record.refs[name]);creature.chargeVictims=new Set(record.chargeVictims.map(lookup));creature.preyTarget=world.wildlife[record.preyTarget]||null;creature.attackPrey=world.wildlife[record.attackPrey]||null;creature.food=record.food?(record.food.kind==='prey'?world.wildlife:world.foodSites)[record.food.index]:null;}
    for(const record of data.drops){const owner=lookup(record.owner),part=owner.parts.find(item=>item.key===record.part),visual=part?part.node:owner.tail;visual.updateMatrixWorld(true);
      const drop={owner,visual,bounds:record.settled?new T.Box3().setFromObject(visual):null,label:part?part.dropName:'断尾',description:part?`${part.dropName} +1`:'尾骨 +1　尾筋 +1',loot:part?{[part.material]:1}:{bone:1,sinew:1}};
      if(part){drop.part=part;drop.velocity=v3().fromArray(record.velocity);part.drop=drop;}else owner.activeTailDrop=drop;partDrops.push(drop);}
    data.wildlife.forEach((record,i)=>{const prey=world.wildlife[i];Object.assign(prey,pick(record,[...preyNumbers,...preyFlags]));restoreTame(prey,record.tame);restorePose(prey.root,record.root);restorePose(prey.model,record.model);prey.legs.forEach((leg,j)=>restorePose(leg,record.legs[j]));prey.target.fromArray(record.target);prey.foodOwner=lookup(record.foodOwner);});
    data.plants.forEach((richness,i)=>{const site=world.foodSites[i];site.richness=richness;site.visual.scale.setScalar(.43+.57*richness);});data.herbs.forEach((taken,i)=>{world.herbs[i].taken=taken;world.herbs[i].visual.visible=!taken;});data.habitats.forEach((discovered,i)=>{world.habitats[i].discovered=discovered;});world.ruinsDiscovered=data.ruinsDiscovered;observedSpecies.clear();data.observed.forEach(id=>observedSpecies.add(id));
    const player=data.player;({hp,stamina,medicine,trophies,yaw,pitch,zoom,vertical,attackCooldown,attackAnimation,dodge,walkCycle,climbAngle,climbZ,timeOfDay,time}=player);
    for(const name of Object.keys(materials))materials[name]=player.materials[name]??0;for(const name of Object.keys(equipment))equipment[name]=player.equipment[name]??false;equipment.ironAge ||= materials.iron>0||equipment.pick||equipment.weaponBench||world.mining.ores.some(ore=>ore.type==='iron'&&ore.mined);equipment.copperAge ||= equipment.ironAge||materials.copper>0||world.mining.ores.some(ore=>ore.type==='copper'&&ore.mined);tool=player.tool||'blade';workshopTab='camp';miningMode=player.miningMode||'down';ropeClimb=player.ropeClimb??null;lavaBurnCooldown=player.lavaBurnCooldown??.8;applyEquipment();restorePose(hunter.root,player.root);restorePose(hunter.model,player.model);dodgeDir.fromArray(player.dodgeDir);
    mountedBeast=lookup(player.mounted);attached=Boolean(living(mountedBeast));if(!attached)mountedBeast=null;beast=selectBeast();if(attached)placeOnBeast();ridingBeast=lookup(player.riding);if(ridingBeast){applyEquipment();placeRider();}
    const selected=beast;for(const creature of beasts){beast=creature;if(living(creature)&&creature.state==='telegraph'){creature.ring.visible=true;drawWarning();}}beast=selected;updateHud();
  }
  function setSaveStatus(message){$('saveStatus').textContent=message;$('startSaveStatus').textContent=message;}
  const savedTimeLabel=timestamp=>`已保存世界 · ${new Date(timestamp).toLocaleString('zh-CN',{hour12:false})}`;
  function readWorldSave(){if(!saveEnabled)return;let raw;try{raw=localStorage.getItem(SAVE_KEY);lastStoredRaw=raw;}catch(error){setSaveStatus('浏览器未提供本地存储，进度暂时无法自动保存。');return;}$('startExport').disabled=!raw;
    if(!raw){setSaveStatus('世界进度将自动保存在本机。');return;}
    try{pendingSave=validateSave(JSON.parse(raw));$('startBtn').firstChild.textContent='继续世界 ';show('newWorld',true);setSaveStatus(savedTimeLabel(pendingSave.savedAt));}catch(error){saveBlocked=true;$('startBtn').disabled=true;show('newWorld',true);setSaveStatus('已有存档无法读取，可选择新建世界。');}}
  function saveWorld(){if(!saveEnabled||!started||saveBlocked)return false;lastSavedAt=performance.now();try{
    const current=localStorage.getItem(SAVE_KEY);if(lastStoredRaw!==undefined&&current!==lastStoredRaw){saveBlocked=true;setSaveStatus('另一页面已修改存档，请重新打开游戏以继续该世界。');return false;}
    const data=captureWorld();validateSave(data);const raw=JSON.stringify(data);localStorage.setItem(SAVE_KEY,raw);lastStoredRaw=raw;setSaveStatus(savedTimeLabel(data.savedAt));return true;}catch(error){console.warn('世界进度保存失败',error);setSaveStatus('保存失败，请检查浏览器本地存储空间后重试。');return false;}}
  function exportWorld(){try{const raw=started?JSON.stringify(validateSave(captureWorld())):localStorage.getItem(SAVE_KEY);if(!raw){setSaveStatus('还没有可以导出的世界存档。');return;}const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=`荒脊-世界-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);setSaveStatus('已导出世界存档。');}catch(error){console.warn('导出世界失败',error);setSaveStatus('导出失败，请检查本地存储。');}}
  async function importWorld(file){if(!file||menu!=='start')return;const previousSeed=V.currentSeed();try{const data=JSON.parse(await file.text());if(menu!=='start')return;const seed=data.seed??null;if(data.version!==1||seed!==null&&!validSeed(seed))throw new Error('世界版本或种子无效');const current=localStorage.getItem(SAVE_KEY);if(current&&!window.confirm('导入会替换此浏览器当前的世界存档。确定导入吗？'))return;if(seed!==previousSeed)resetWorld(seed);validateSave(data);const raw=JSON.stringify(data);localStorage.setItem(SAVE_KEY,raw);lastStoredRaw=raw;pendingSave=data;saveBlocked=false;$('startBtn').disabled=false;$('startBtn').firstChild.textContent='继续世界 ';$('startExport').disabled=false;show('newWorld',true);setSaveStatus('已导入世界，点击继续世界。');}catch(error){console.warn('导入世界失败',error);if(menu==='start'&&V.currentSeed()!==previousSeed)resetWorld(previousSeed);setSaveStatus('存档无法导入，请选择有效的荒脊世界存档。');}}
  const isDead=()=>beast.state==='dead';
  const nearCamp=()=>distance(hunter.root.position,camp)<9;
  const playerCave=()=>{const pos=hunter.root.position;return V.tunnelAt(pos.x,pos.z,pos.y);};
  const underRoof=()=>Boolean(playerCave()&&!playerCave().openTop);
  const verticalMode=()=>underRoof()&&['verticalDown','verticalUp'].includes(miningMode);
  const sideMode=()=>underRoof()?!verticalMode():miningMode==='side';
  const digDirection=()=>verticalMode()?(miningMode==='verticalUp'?'向上':'向下'):sideMode()?'横向':'向下';
  const atWorkshop=()=>nearCamp()&&!attached&&!ridingBeast&&Math.abs(hunter.root.position.y-height(hunter.root.position.x,hunter.root.position.z))<1.8;
  const beastDist=()=>distance(hunter.root.position,beast.root.position);
  const mountedHere=()=>attached&&mountedBeast===beast;
  const living=creature=>creature&&creature.state!=='dead'&&creature.hp>0;
  const young=creature=>creature.maturity<1;
  const population=species=>beasts.filter(other=>living(other)&&!owned(other)&&other.species===species);
  const sameSpecies=(a,b)=>b&&a.species===b.species&&owned(a)===owned(b);
  const leaderOf=creature=>population(creature.species).find(other=>!young(other));
  function guardianOf(child){if(living(child.mother)&&sameSpecies(child,child.mother)&&!young(child.mother))return child.mother;return population(child.species).filter(other=>!young(other)).sort((a,b)=>distance(a.root.position,child.root.position)-distance(b.root.position,child.root.position))[0];}
  function threatTo(child){const pos=child.root.position,d=distance(pos,hunter.root.position);if(!underRoof()&&(d<8||child.playerAggro>0&&d<30||mountedBeast===child))return {position:hunter.root.position};
    const rival=populationThreat(child);return rival?{rival,position:rival.root.position}:null;}
  function populationThreat(creature){return beasts.filter(other=>living(other)&&!sameSpecies(creature,other)&&(distance(creature.root.position,other.root.position)<15||other===creature.retaliate&&distance(creature.root.position,other.root.position)<34)).sort((a,b)=>distance(creature.root.position,a.root.position)-distance(creature.root.position,b.root.position))[0];}
  function guardAlert(adult){for(const child of population(adult.species)){if(!young(child)||distance(adult.root.position,child.root.position)>40)continue;const threat=threatTo(child);if(threat)return {child,...threat};}return null;}
  function restPoint(creature){const [x,z]=creature.species.rest;if(creature.slot===0)return ground(x,z);const angle=creature.slot*2.4,r=creature.slot<3?10:16;return ground(x+Math.cos(angle)*r,z+Math.sin(angle)*r);}
  function formationPoint(creature,leader){const rank=Math.max(1,population(creature.species).filter(other=>!young(other)).indexOf(creature));const offset=v3((rank%2?1:-1)*(9+Math.floor(rank/2)*3),0,-8-Math.floor(rank/2)*4).applyAxisAngle(UP,leader.root.rotation.y);return leader.root.position.clone().add(offset);}
  function releaseFood(creature){if(creature.food?.kind==='prey'&&creature.food.foodOwner===creature)creature.food.foodOwner=null;creature.food=null;}
  function resetNeeds(creature){releaseFood(creature);creature.hunger=creature.species.hunger;creature.energy=creature.species.energy;creature.preyTarget=null;creature.attackPrey=null;creature.retreating=false;creature.restPose=0;creature.restTime=0;creature.feedTime=0;}
  function chooseRival(){
    const candidates=beasts.filter(other=>!sameSpecies(beast,other)&&living(other)&&distance(beast.root.position,other.root.position)<=42).sort((a,b)=>distance(beast.root.position,a.root.position)-distance(beast.root.position,b.root.position));
    const retaliation=living(beast.retaliate)&&!sameSpecies(beast,beast.retaliate)&&distance(beast.root.position,beast.retaliate.root.position)<64?beast.retaliate:null;
    const remembered=living(beast.rival)&&!sameSpecies(beast,beast.rival)&&distance(beast.root.position,beast.rival.root.position)<57?beast.rival:null;
    const rival=retaliation||remembered||candidates[0]||null;if(!rival)return null;
    const gap=distance(beast.root.position,rival.root.position);
    const contestedGround=distance(beast.root.position,meeting)<39&&distance(rival.root.position,meeting)<39;
    const intrusion=distance(rival.root.position,{x:beast.species.rest[0],z:beast.species.rest[1]})<21;
    const huntingRival=beast.species.diet!=='grazer'&&beast.hunger>=82&&rival.hp<beast.hp*.85;
    const lured=beast.playerAggro>0&&distance(hunter.root.position,rival.root.position)<29;
    if(!retaliation&&!remembered&&gap>22&&!contestedGround&&!intrusion&&!huntingRival&&!lured)return null;
    // 被猎人攻击的巨兽可以被吸引，但另一头巨兽逼近时会优先应对它。
    if(!retaliation&&beast.playerAggro>0&&((mountedHere()&&gap>10)||(beastDist()<9&&gap>25)))return null;
    return rival;
  }
  const nearbyCarcass=()=>underRoof()?null:beasts.find(creature=>creature.trophy&&!creature.trophyTaken&&distance(hunter.root.position,creature.defeatPos)<8);
  const pendingHunts=()=>beasts.filter(creature=>creature.trophyTaken&&!creature.delivered);
  function selectBeast(){if(mountedBeast)return mountedBeast;const live=beasts.filter(creature=>living(creature)&&!owned(creature)).sort((a,b)=>distance(hunter.root.position,a.root.position)-distance(hunter.root.position,b.root.position));
    const corpse=nearbyCarcass();if(corpse&&(!live.length||distance(hunter.root.position,live[0].root.position)>14))return corpse;
    return live[0]||corpse||ridingBeast||beasts.find(creature=>living(creature))||beasts[0];}
  function petBox(parent,material,pos,size,rotation=[0,0,0]){return V.shape(parent,geo.box,material,pos,size,rotation);}
  function createTameVisual(animal){animal.tame=newTame();if(animal.species){const top=animal.species.bodyY+(animal.species.id==='croc'?2.6:2.85);animal.petMark=V.group(animal.torso);for(const side of [-1,1]){petBox(animal.petMark,p.blue,[side*2.15,animal.species.bodyY+.55,-.6],[.16,1.15,1.65]);petBox(animal.petMark,p.bronze,[side*2.25,animal.species.bodyY+.5,-.6],[.12,.38,.47]);}animal.saddleVisual=V.group(animal.torso,[0,top,-.6]);petBox(animal.saddleVisual,p.wood,[0,-.16,0],[2.15,.32,1.75]);petBox(animal.saddleVisual,p.leather,[0,.10,0],[1.35,.28,1.27]);for(const side of [-1,1]){petBox(animal.saddleVisual,p.leather,[side*.86,-.62,0],[.23,1.12,1.65],[0,0,side*.13]);petBox(animal.saddleVisual,p.bronze,[side*.93,-.98,.15],[.30,.18,.31]);}petBox(animal.saddleVisual,p.bronze,[0,.31,.62],[.61,.24,.15]);animal.riderAnchor=V.group(animal.saddleVisual,[0,-.58,0]);}
    else{animal.petMark=V.group(animal.model);petBox(animal.petMark,p.blue,[0,1.09,.56],[.45,.13,.6]);rock(animal.petMark,p.bronze,[0,1.02,.87],[.14,.15,.11]);}refreshPetVisual(animal);}
  function refreshPetVisual(animal){if(animal.petMark)animal.petMark.visible=owned(animal);if(animal.saddleVisual)animal.saddleVisual.visible=owned(animal)&&animal.tame.saddled;}
  function prepareWildlifeTame(){for(const animal of world.wildlife)createTameVisual(animal);}
  function captureTame(animal){return {...(animal.tame||newTame())};}
  function validTame(tame){if(tame===undefined)return true;return !!tame&&typeof tame.owned==='boolean'&&typeof tame.saddled==='boolean'&&typeof tame.name==='string'&&tame.name.length<=24&&Object.hasOwn(petCommands,tame.command)&&['bond','torpor','sleep','feedDelay','calm','hunger'].every(key=>Number.isFinite(tame[key])&&tame[key]>=0&&tame[key]<=120)&&(!tame.owned||tame.bond===100)&&(!tame.saddled||tame.owned);}
  function restoreTame(animal,record){animal.tame=record?{...record}:newTame();refreshPetVisual(animal);}
  function petDistance(animal){return distance(hunter.root.position,animal.root.position);}
  function nearPet(animal){return petAlive(animal)&&!underRoof()&&petDistance(animal)<=(animal.species?7.4:3.8)&&Math.abs(hunter.root.position.y-animal.root.position.y)<(animal.species?5:2.3);}
  function petHunger(animal){return animal.species?animal.hunger:animal.tame.hunger;}
  function setPetHunger(animal,value){if(animal.species)animal.hunger=value;else animal.tame.hunger=value;}
  function foodAllowed(animal,kind){const diet=animal?.species?.diet||'grazer';return kind==='plantFeed'?diet!=='predator':kind==='meatFeed'&&diet!=='grazer';}
  function nearbyTameTarget(interactOnly=false){if(underRoof())return null;return [...beasts,...world.wildlife].filter(a=>petAlive(a)&&nearPet(a)&&(!interactOnly||owned(a)||a.tame.sleep>0||!a.species&&!canClimb())).sort((a,b)=>petDistance(a)-petDistance(b))[0]||null;}
  function nearbyForage(){return world.foodSites.filter(site=>site.richness>.19&&distance(hunter.root.position,site.position)<3.5).sort((a,b)=>distance(hunter.root.position,a.position)-distance(hunter.root.position,b.position))[0];}
  function nearbyMeat(){return world.wildlife.find(a=>!a.alive&&!a.consumed&&!owned(a)&&distance(hunter.root.position,a.root.position)<2.9);}
  function harvestMeat(animal){if(animal.foodOwner)releaseFood(animal.foodOwner);animal.consumed=true;animal.root.visible=false;animal.respawn=Math.max(60,animal.respawn);materials.meatFeed+=3;say('山羚肉 +3',1.8);}
  function hurtPrey(animal,amount){if(!animal.alive||owned(animal))return;animal.hp=Math.max(0,animal.hp-amount);if(!animal.hp){animal.alive=false;animal.respawn=75;animal.model.rotation.z=1.36;animal.legs.forEach(leg=>leg.rotation.x=.52);say('山羚倒下了，可采集肉食',2);}}
  function sedateAnimal(animal,amount){if(!petAlive(animal)||owned(animal))return;const tame=animal.tame;if(tame.sleep>0){tame.sleep=Math.min(75,tame.sleep+15);say('延长安眠时间',1.6);return;}const factor=animal.species?(animal.species.id==='croc'?.82:young(animal)?1.25:1):1.6;tame.torpor=clamp(tame.torpor+amount*factor,0,100);
    if(tame.torpor>=100){tame.sleep=60;tame.feedDelay=0;if(animal.species){releaseFood(animal);animal.state='sleeping';animal.playerAggro=0;animal.attackTarget=animal.attackPrey=animal.preyTarget=animal.rival=null;animal.ring.visible=animal.zone.visible=false;}say(`${animalName(animal)}已进入安眠，靠近喂食驯养`,3);}
    else{if(animal.species)animal.playerAggro=7;say(`${animalName(animal)}安眠程度 ${Math.round(tame.torpor)}%`,1.7);}}
  function feedPet(animal,kind){if(!nearPet(animal)||!foodAllowed(animal,kind)||materials[kind]<1||animal.tame.feedDelay>0)return false;const tame=animal.tame;if(!tame.owned&&animal.species&&tame.sleep<=0)return false;
    materials[kind]--;tame.feedDelay=2.8;tame.calm=12;setPetHunger(animal,Math.max(0,petHunger(animal)-32));if(tame.owned){const max=animal.species?animal.maxHp:24;animal.hp=Math.min(max,animal.hp+Math.ceil(max*.04));say(`${animalName(animal)}已进食`,1.4);}
    else{const amount=animal.species?(animal.species.id==='croc'?25:animal.species.id==='horn'?28:34):34;tame.bond=Math.min(100,tame.bond+amount);if(tame.bond>=100){tame.owned=true;tame.sleep=tame.torpor=0;tame.command='follow';tame.name=animal.species?.name||'山羚';if(animal.species){releaseFood(animal);animal.state='roaming';animal.playerAggro=0;animal.rival=animal.retaliate=animal.attackTarget=null;animal.guarding=null;animal.retreating=false;animal.timer=0;animal.attackDelay=1.5;}else{animal.model.rotation.set(0,0,0);animal.foodOwner=null;}refreshPetVisual(animal);say(`${animalName(animal)}已成为你的伙伴`,3.8);sound(520,.34,.12);}else say(`驯养进度 ${Math.round(tame.bond)}%`,1.5);}
    saveWorld();return true;}
  function updateTameTimers(dt){for(const animal of [...beasts,...world.wildlife]){if(!petAlive(animal))continue;const tame=animal.tame;tame.feedDelay=Math.max(0,tame.feedDelay-dt);tame.calm=Math.max(0,tame.calm-dt);if(tame.sleep>0){tame.sleep=Math.max(0,tame.sleep-dt);if(!tame.sleep){tame.torpor=35;tame.bond=Math.max(0,tame.bond-12);if(animal.species&&animal.state==='sleeping')animal.state='roaming';if(!animal.species)animal.model.rotation.set(0,0,0);}}else if(!tame.owned)tame.torpor=Math.max(0,tame.torpor-dt*.85);}}
  function placeRider(){if(!ridingBeast)return;const seat=point(ridingBeast.riderAnchor);hunter.root.position.copy(seat);hunter.model.rotation.set(0,ridingBeast.root.rotation.y,0);hunter.ll.rotation.set(-.95,0,.39);hunter.rl.rotation.set(-.95,0,-.39);hunter.la.rotation.set(-.9,0,.10);hunter.ra.rotation.set(-.9,0,-.10);hunter.model.position.y=0;vertical=0;}
  function mountPet(animal){if(!nearPet(animal)||!owned(animal)||!animal.species||young(animal)||!animal.tame.saddled||animal.brokenLegs.filter(Boolean).length>=2||animal.state==='collapsed')return false;attached=false;mountedBeast=null;ridingBeast=animal;animal.state='roaming';animal.rival=animal.attackTarget=null;yaw=animal.root.rotation.y;zoom=Math.max(zoom,10.8);tool='blade';applyEquipment();placeRider();setMenu('play');saveWorld();return true;}
  function dismountPet(leap=false){if(!ridingBeast)return;const animal=ridingBeast,offset=v3(-5.2,0,0).applyAxisAngle(UP,animal.root.rotation.y),pos=animal.root.position.clone().add(offset);ridingBeast=null;applyEquipment();teleport(clamp(pos.x,-EXTENT+3,EXTENT-3),clamp(pos.z,-EXTENT+3,EXTENT-3));hunter.model.rotation.set(0,animal.root.rotation.y,0);if(leap)vertical=1.8;say('已从坐骑下来',1.2);saveWorld();}
  function updateOwnedBeast(dt,injury){const animal=beast,tame=animal.tame,pos=animal.root.position,player=hunter.root.position;animal.playerAggro=0;animal.guarding=null;releaseFood(animal);animal.preyTarget=null;animal.retreating=false;
    if(ridingBeast===animal){const input=inputVector();input.x*=-1;input.applyAxisAngle(UP,yaw);animal.state='roaming';animal.rival=null;if(input.lengthSq()<.04||petHunger(animal)>94)return 0;const target=pos.clone().addScaledVector(input,20),speed=animal.species.chase*(keys.has('ShiftLeft')||keys.has('ShiftRight')||touchRunning?1.85:1.45);faceBeast(target,dt*4,injury);return moveBeast(target,speed,dt,injury);}
    const retaliating=living(animal.retaliate)&&!owned(animal.retaliate)&&distance(pos,animal.retaliate.root.position)<22?animal.retaliate:null;const guard=tame.command==='guard'&&!underRoof()&&!young(animal)?beasts.filter(other=>!owned(other)&&living(other)&&distance(pos,other.root.position)<24&&(other.playerAggro>0||distance(other.root.position,player)<11)).sort((a,b)=>distance(pos,a.root.position)-distance(pos,b.root.position))[0]:null;const rival=retaliating||guard;
    if(rival&&!young(animal)&&animal.hunger<90&&animal.hp>animal.maxHp*.25){animal.rival=rival;animal.state='pursuing';const d=distance(pos,rival.root.position);if(d<animal.species.range+2){faceBeast(rival.root.position,dt*3,injury);if(animal.attackDelay<=0)beginAttack(injury,d,rival);return 0;}return moveBeast(rival.root.position,animal.species.chase*1.15,dt,injury);}
    animal.rival=null;if(tame.command==='stay'||underRoof()||animal.hunger>=94){animal.state='resting';return 0;}const target=player.clone().add(v3(animal.id%2?5:-5,0,-5).applyAxisAngle(UP,yaw));animal.state='herding';return distance(pos,target)>5?moveBeast(target,animal.species.chase*1.50,dt,injury):0;}
  function mountedAttack(){const animal=ridingBeast;if(!living(animal)||attackCooldown>0||animal.attackDelay>0||['telegraph','charging','collapsed','staggered'].includes(animal.state))return;const target=beasts.filter(other=>living(other)&&!owned(other)&&distance(animal.root.position,other.root.position)<animal.species.range+3).sort((a,b)=>distance(animal.root.position,a.root.position)-distance(animal.root.position,b.root.position))[0];if(!target||animal.hunger>=90){say(target?'坐骑需要喂食':'附近没有可攻击的野兽',1.2);return;}const previous=beast;beast=animal;const injury=injuryProfile();faceBeast(target.root.position,.6,injury);beginAttack(injury,distance(animal.root.position,target.root.position),target);beast=previous;attackCooldown=.8;}
  function updateOwnedPrey(animal,dt){const tame=animal.tame,pos=animal.root.position;tame.hunger=Math.min(100,tame.hunger+dt*.15);const goal=hunter.root.position.clone().add(v3(1.1,0,-1.5).applyAxisAngle(UP,yaw));const direction=goal.sub(pos);direction.y=0;const d=direction.length();if(tame.command==='stay'||underRoof()||d<2.8||tame.hunger>94){for(const leg of animal.legs)leg.rotation.x=mix(leg.rotation.x,0,dt*6);return;}direction.normalize();const next=pos.clone().addScaledVector(direction,Math.min(d,dt*4.4));if(V.wetGround(next.x,next.z,.9)||Math.abs(next.x)>EXTENT-4||Math.abs(next.z)>EXTENT-4)return;animal.root.rotation.y=approach(animal.root.rotation.y,Math.atan2(direction.x,direction.z),dt*6);pos.copy(ground(next.x,next.z,.05));animal.phase+=dt*9;animal.legs.forEach((leg,i)=>leg.rotation.x=Math.sin(animal.phase+(i===1||i===2?PI:0))*.48);}
  function openPetPanel(animal=null){selectedPet=animal||nearbyTameTarget()||[...beasts,...world.wildlife].find(a=>owned(a)&&petAlive(a))||null;petPanelClock=0;setMenu('pets');}
  function refreshPetPanel(rebuild=false){const animals=[...beasts,...world.wildlife],mine=animals.filter(owned),near=animals.filter(a=>!owned(a)&&petAlive(a)&&!underRoof()&&petDistance(a)<28).sort((a,b)=>petDistance(a)-petDistance(b)),list=[...mine,...near];
    $('petFoodStock').textContent=`草饲料 ${materials.plantFeed}　肉食 ${materials.meatFeed}　眠羽矢 ${materials.sleepDart}　鞍具 ${materials.saddle}`;$('petCount').textContent=`已驯养 ${mine.filter(petAlive).length} 只`;
    if(rebuild){if(!list.includes(selectedPet))selectedPet=list[0]||null;const container=$('petList');container.replaceChildren();for(const animal of list){const button=document.createElement('button');button.type='button';button.className='pet-list-row';button.setAttribute('aria-pressed',String(animal===selectedPet));const name=document.createElement('span'),status=document.createElement('small');name.textContent=`${animalName(animal)}${animal.species?` #${animal.id}`:''}`;status.textContent=!petAlive(animal)?'已死亡':owned(animal)?petCommands[animal.tame.command]:`${animal.tame.sleep>0?'安眠中':'野生'} · ${Math.round(petDistance(animal))}米`;button.append(name,status);button.addEventListener('click',()=>{selectedPet=animal;refreshPetPanel(true);});container.append(button);}if(!list.length)container.textContent='附近没有生物，继续探索山谷。';$('petNameInput').value=owned(selectedPet)?animalName(selectedPet):'';}
    const animal=selectedPet,tame=animal?.tame,alive=petAlive(animal),isMine=owned(animal),nearby=alive&&nearPet(animal);show('petDetail',!!animal);if(!animal)return;
    $('petTitle').textContent=animalName(animal)+(animal.species&&young(animal)?' · 幼崽':'');$('petSubtitle').textContent=!alive?'已死亡':`${isMine?petCommands[tame.command]:'野生'} · ${Math.round(petDistance(animal))} 米 · ${(animal.species?.diet||'grazer')==='predator'?'肉食':animal.species?.diet==='omnivore'?'杂食':'草食'}`;
    $('petHealthValue').textContent=`${Math.ceil(animal.hp)} / ${animal.species?animal.maxHp:24}`;$('petHealthBar').style.width=clamp(animal.hp/(animal.species?animal.maxHp:24)*100,0,100)+'%';$('petHungerValue').textContent=`${Math.round(petHunger(animal))} / 100`;$('petHungerBar').style.width=petHunger(animal)+'%';
    $('petBondValue').textContent=`${Math.round(tame.bond)}%`;$('petBondBar').style.width=tame.bond+'%';$('petSleepValue').textContent=tame.sleep>0?`${Math.ceil(tame.sleep)} 秒`:Math.round(tame.torpor)+'%';$('petSleepBar').style.width=tame.torpor+'%';show('petWildStats',!isMine);show('petCommands',isMine);show('petRideControls',isMine&&!!animal.species);
    const canFeed=nearby&&tame.feedDelay<=0&&(isMine||!animal.species||tame.sleep>0);$('petFeedPlant').disabled=!(canFeed&&foodAllowed(animal,'plantFeed')&&materials.plantFeed>0);$('petFeedMeat').disabled=!(canFeed&&foodAllowed(animal,'meatFeed')&&materials.meatFeed>0);
    $('petFeedState').textContent=!alive?'':!nearby?'靠近生物后喂食':!isMine&&animal.species&&tame.sleep<=0?'用安眠弩使巨兽进入安眠':tame.feedDelay>0?`等待进食 ${Math.ceil(tame.feedDelay)} 秒`:'可喂食';
    for(const [id,command] of Object.entries({petFollow:'follow',petStay:'stay',petGuard:'guard'})){const button=$(id);button.disabled=!isMine||!alive||command==='guard'&&!animal.species;button.setAttribute('aria-pressed',String(tame.command===command));}
    $('petSaddle').textContent=tame.saddled?'已安装鞍具':'安装鞍具';$('petSaddle').disabled=!isMine||!alive||!nearby||!animal.species||young(animal)||tame.saddled||materials.saddle<1;$('petMount').disabled=!isMine||!alive||!nearby||!animal.species||young(animal)||!tame.saddled||animal===ridingBeast||animal.brokenLegs?.filter(Boolean).length>=2||animal.state==='collapsed';$('petNameInput').disabled=!isMine;$('petRename').disabled=!isMine;
  }
  function bindPets(){
    $('openPets').addEventListener('click',()=>openPetPanel());$('closePets').addEventListener('click',()=>setMenu('play'));
    for(const [id,kind] of [['petFeedPlant','plantFeed'],['petFeedMeat','meatFeed']])$(id).addEventListener('click',()=>{if(feedPet(selectedPet,kind))refreshPetPanel(true);});
    for(const [id,command] of Object.entries({petFollow:'follow',petStay:'stay',petGuard:'guard'}))$(id).addEventListener('click',()=>{const a=selectedPet;if(!owned(a)||!petAlive(a)||command==='guard'&&!a.species)return;a.tame.command=command;refreshPetPanel(true);saveWorld();});
    $('petRename').addEventListener('click',()=>{if(!owned(selectedPet))return;const name=$('petNameInput').value.trim().slice(0,24);if(name)selectedPet.tame.name=name;refreshPetPanel(true);saveWorld();});
    $('petSaddle').addEventListener('click',()=>{const a=selectedPet;if(!nearPet(a)||!owned(a)||!a.species||young(a)||a.tame.saddled||materials.saddle<1)return;materials.saddle--;a.tame.saddled=true;refreshPetVisual(a);refreshPetPanel(true);saveWorld();});
    $('petMount').addEventListener('click',()=>mountPet(selectedPet));
  }
  function applyEquipment(){
    hunter.blade.scale.set(equipment.blade?1.15:1,equipment.blade?1.20:1,1);
    hunter.blade.traverse(part=>{if(part.isMesh&&(part.material===p.steel||part.material===p.bone))part.material=equipment.blade?p.bone:p.steel;});
    hunter.harness.visible=equipment.harness;hunter.armor.visible=equipment.armor;for(const boot of hunter.hornBoots)boot.visible=equipment.boots;for(const bracer of hunter.spineBracers)bracer.visible=equipment.bracers;for(const name of Object.keys(toolNames))hunter[modelKey(name)].visible=tool===name&&!ridingBeast;world.weaponBench.visible=equipment.weaponBench;world.gunBench.visible=equipment.gunBench;for(const [key,machine] of Object.entries(world.techMachines))machine.visible=equipment[key];hunter.pickHead.scale.setScalar(equipment.pick?1.18:1);show('toolMode',tool!=='blade');document.querySelector('.reticle').textContent=firearms[tool]?'+':'·';
  }
  function canCraft(key){const recipe=recipes[key];return Boolean(recipe&&!equipment[key]&&atWorkshop()&&(!recipe.requires||equipment[recipe.requires])&&(!recipe.station||equipment[recipe.station])&&Object.entries(recipe.cost).every(([material,count])=>materials[material]>=count));}
  function nextTool(){const available=Object.keys(toolNames).filter(name=>['blade','pick'].includes(name)||equipment[name]);return available[(available.indexOf(tool)+1)%available.length];}
  function selectWorkshop(tab){workshopTab=tab;refreshWorkshop();$('workshop').querySelector('.dialog').scrollTop=0;}
  function buildTechTree(){
    $('techTree').innerHTML=techEras.map(era=>`<article class="tech-stage" data-era="${era.id}"><div class="tech-stage-heading"><h4>${era.name}</h4><span class="tech-era-state"></span></div><p>${era.unlock}</p><ul>${era.nodes.map(key=>`<li data-tech-node="${key}"><button class="tech-node" type="button"><span>${recipes[key].name}</span><b></b></button></li>`).join('')}</ul><button class="secondary" type="button" data-tech-jump="${era.tab}">查看配方</button></article>`).join('');
    for(const button of $('techTree').querySelectorAll('[data-tech-jump]'))button.addEventListener('click',()=>selectWorkshop(button.dataset.techJump));
    for(const node of $('techTree').querySelectorAll('[data-tech-node]'))node.querySelector('button').addEventListener('click',()=>{const action=$(recipes[node.dataset.techNode].button);selectWorkshop(action.closest('[data-workshop-panel]').dataset.workshopPanel);action.closest('.recipe').scrollIntoView({block:'center',inline:'nearest'});});
  }
  function refreshTechTree(){
    const active=currentEra();for(const era of techEras){const card=$('techTree').querySelector(`[data-era="${era.id}"]`);card.classList.toggle('tech-reached',equipment[era.id]);card.classList.toggle('tech-current',era.name===active);card.querySelector('.tech-era-state').textContent=era.name===active?'当前时代':equipment[era.id]?'已进入':'未解锁';
      for(const node of card.querySelectorAll('[data-tech-node]')){const key=node.dataset.techNode,owned=equipment[key];node.classList.toggle('tech-owned',owned);node.querySelector('b').textContent=owned?'完成':canCraft(key)?'可制作':'待研发';}}
  }
  function refreshWorkshop(message=''){
    $('matBone').textContent=materials.bone;$('matSinew').textContent=materials.sinew;$('matLeg').textContent=materials.leg;$('matPlate').textContent=materials.plate;$('matHorn').textContent=materials.horn;$('matHornHide').textContent=materials.hornHide;$('matSpine').textContent=materials.spine;$('matCrocScale').textContent=materials.crocScale;$('matCopper').textContent=materials.copper;$('matIron').textContent=materials.iron;$('matCrystal').textContent=materials.crystal;$('matSilver').textContent=materials.silver;$('matAmethyst').textContent=materials.amethyst;$('matGlowShell').textContent=materials.glowShell;$('matCaveClaw').textContent=materials.caveClaw;for(const name of ['starCrystal','aquamarine','obsidian','firestone','batMembrane','fishScale','lavaScale'])$('mat'+name[0].toUpperCase()+name.slice(1)).textContent=materials[name];
    for(const name of progressionMaterials)$('mat'+name[0].toUpperCase()+name.slice(1)).textContent=materials[name];
    $('workshopLocation').textContent=currentEra()+' · '+(atWorkshop()?'营地工坊':'随身物资 · 回营地制作');
    $('progressStock').textContent=`铜矿 ${materials.copper}　铁矿 ${materials.iron}　硫磺 ${materials.sulfur}　煤 ${materials.coal}　铜锭 ${materials.copperIngot}　铁锭 ${materials.ironIngot}　钢材 ${materials.steel}　蒸汽 ${materials.steam}　电能 ${materials.power}　火药 ${materials.powder}　子弹 ${materials.ammo}　传送带件 ${materials.beltKit}　管道件 ${materials.pipeKit}　线缆件 ${materials.cableKit}`;
    for(const section of document.querySelectorAll('[data-workshop-panel]'))section.classList.toggle('hidden',section.dataset.workshopPanel!==workshopTab);
    for(const button of document.querySelectorAll('[data-workshop-tab]'))button.setAttribute('aria-pressed',String(button.dataset.workshopTab===workshopTab));
    refreshTechTree();
    for(const [key,recipe] of Object.entries(recipes)){
      const button=$(recipe.button),owned=equipment[key],selectable=owned&&recipe.tool&&!attached&&tool!==key;
      button.disabled=!(canCraft(key)||selectable);button.classList.toggle('equipped',Boolean(owned));
      button.textContent=owned?(recipe.tool?(tool===key?'使用中':'装备'):(recipe.machine?'已建造':'已装备')):!atWorkshop()?'返回营地制作':recipe.requires&&!equipment[recipe.requires]?`需要${techEras.find(era=>era.id===recipe.requires)?.name||recipes[recipe.requires]?.name}`:recipe.station&&!equipment[recipe.station]?`需要${recipes[recipe.station]?.name}`:canCraft(key)?(recipe.output||recipe.machine?'制作':'制作并装备'):'材料不足';
    }
    $('workshopStatus').textContent=message||'材料与工作台进度自动保存。';
  }
  function craftGear(key){const recipe=recipes[key];if(recipe?.tool&&equipment[key]&&!attached){tool=key;applyEquipment();refreshWorkshop(`已装备 ${recipe.name}`);saveWorld();return true;}
    if(!canCraft(key)){refreshWorkshop('无法制作，请检查材料、工作台和营地位置。');return false;}
    for(const [material,count] of Object.entries(recipe.cost))materials[material]-=count;
    if(recipe.output){for(const [material,count] of Object.entries(recipe.output))materials[material]+=count;}else{equipment[key]=true;if(recipe.tool)tool=key;}
    applyEquipment();refreshWorkshop(`已制作 ${recipe.name}`);sound(660,.3,.12);saveWorld();return true;
  }
  function nearbyTail(){const position=hunter.root.position.clone().add(v3(0,.65,0));let nearest=null,best=2.5;
    for(const drop of partDrops){if(!drop.bounds)continue;const d=drop.bounds.distanceToPoint(position);if(d<best){best=d;nearest=drop;}}return nearest;
  }
  function harvestTail(drop){if(!partDrops.includes(drop)||!drop.bounds)return false;partDrops.splice(partDrops.indexOf(drop),1);
    if(drop.owner&&drop.visual===drop.owner.tail){drop.owner.tail.visible=false;drop.owner.activeTailDrop=null;}
    else if(drop.part&&drop.visual===drop.part.node){drop.part.node.visible=false;drop.part.drop=null;}
    else world.world.remove(drop.visual);
    for(const [key,count] of Object.entries(drop.loot))materials[key]+=count;say(`已采集${drop.label} · ${drop.description}`,3);sound(620,.25,.1);return true;
  }
  function canClimb(){if(isDead()||attached||ridingBeast||owned(beast)||beast.tame.sleep>0)return false;beast.root.updateMatrixWorld(true);const l=beast.root.worldToLocal(hunter.root.position.clone());return Math.abs(l.x)<4.65&&Math.abs(l.z)<5.6&&l.y>-2&&l.y<4.9;}
  function attach(){if(!canClimb()||stamina<18)return false;tool='blade';applyEquipment();world.mining.marker.visible=false;beast.root.updateMatrixWorld(true);const l=beast.root.worldToLocal(hunter.root.position.clone());climbZ=clamp(l.z,-4.1,4.1);climbAngle=l.x>=0?1.83:-1.83;attached=true;mountedBeast=beast;stamina-=9;vertical=0;dodge=0;placeOnBeast();say(`攀上${beast.species.name}！移动到任意身体位置挥刀。`,3.8);return true;}
  function rayContact(origin,direction,meshes,parent,limit=18){
    surfaceRay.set(origin,direction.normalize());surfaceRay.far=limit;
    const available=beast.parts.some(part=>part.broken)?meshes.filter(mesh=>!beast.parts.some(part=>part.broken&&part.meshes.includes(mesh))):meshes;
    const hit=surfaceRay.intersectObjects(available,false)[0];if(!hit)return null;
    const normal=hit.face.normal.clone().applyMatrix3(normalMatrix.getNormalMatrix(hit.object.matrixWorld)).normalize();
    // 割伤跟随头、尾、躯干或肢体骨架，而不是留在世界坐标中。
    let node=hit.object;const bones=[...beast.parts.map(part=>part.node),beast.jaw,beast.head,beast.tail,...beast.legs.flatMap(leg=>[leg.foot,leg.lower,leg.upper])];
    while(node&&node!==parent){if(bones.includes(node)){parent=node;break;}node=node.parent;}
    return {point:hit.point,normal,parent};
  }
  function sampleClimbSurface(z=climbZ,angle=climbAngle){
    beast.root.updateMatrixWorld(true);
    z=clamp(z,beast.tailSevered?-4.45:beast.species.climbMin,beast.species.climbMax);
    const radial=v3(Math.sin(angle),Math.cos(angle),0);
    let frame=beast.torso,meshes=beast.tailSevered?beast.severedBodyMeshes:beast.bodyMeshes,center=v3(0,beast.species.bodyY,z);
    if(z>=4.5){frame=beast.head;meshes=beast.headMeshes;center=v3(0,beast.species.headY,z-4.2);}
    else if(!beast.tailSevered&&z<=-4.8){frame=beast.tail;meshes=beast.tailMeshes;center=v3(0,(z+4.7)*beast.species.tailSlope,z+4.7);}
    const origin=frame.localToWorld(center.clone().addScaledVector(radial,8)),direction=radial.clone().negate().transformDirection(frame.matrixWorld);
    let contact=rayContact(origin,direction,meshes,frame);if(contact)return contact;
    // 贴附点在甲片缝隙外时向主体寻找相邻表面，避免猎人悬空。
    const adjacent=Math.abs(z)>.3?z-Math.sign(z)*.36:0;
    if(Math.abs(adjacent)<Math.abs(z))return sampleClimbSurface(adjacent,angle);
    const fallbackNormal=radial.clone().transformDirection(beast.torso.matrixWorld);
    return {point:beast.torso.localToWorld(v3(Math.sin(angle)*2.4,beast.species.bodyY+Math.cos(angle)*1.8,0)),normal:fallbackNormal,parent:beast.torso};
  }
  function placeOnBeast(){const contact=sampleClimbSurface();hunter.root.position.copy(contact.point).addScaledVector(contact.normal,contact.normal.y>.55?.1:.27);
    if(contact.normal.y>.55){const face=v3(-Math.sin(climbAngle),0,.38).transformDirection(beast.root.matrixWorld);hunter.model.rotation.set(0,Math.atan2(face.x,face.z),0);}
    else{const forward=contact.normal.clone().negate();let up=UP.clone().addScaledVector(forward,-UP.dot(forward));if(up.lengthSq()<.12){up=v3(0,0,1).transformDirection(beast.root.matrixWorld);up.addScaledVector(forward,-up.dot(forward));}up.normalize();const right=up.clone().cross(forward).normalize();hunter.model.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right,up,forward));}
    return contact;
  }
  function detach(leap=false){if(!attached)return;const source=mountedBeast||beast,dir=v3(climbAngle<0?-1:1,0,0).applyAxisAngle(UP,source.root.rotation.y);hunter.root.position.addScaledVector(dir,2.9);hunter.root.position.y+=.38;hunter.model.rotation.set(0,source.root.rotation.y,0);attached=false;mountedBeast=null;vertical=leap?4.1:0;}
  function groundContact(){if(isDead()||owned(beast))return null;beast.root.updateMatrixWorld(true);let chosen=-1,best=tool==='spear'?4.05:tool==='steamHammer'?3.35:2.55;for(let i=0;i<beast.legs.length;i++){const q=point(beast.legs[i].foot),d=distance(q,hunter.root.position);if(d<best&&Math.abs(q.y-hunter.root.position.y)<2.15){chosen=i;best=d;}}if(chosen<0)return null;
    const leg=beast.legs[chosen],center=point(leg.foot).add(v3(0,.14,0)),origin=hunter.root.position.clone().add(v3(0,.7,0)),direction=center.clone().sub(origin);
    return rayContact(origin,direction,beast.legMeshes[chosen],leg.upper,4.5)||{point:center.clone().addScaledVector(direction.clone().normalize(),-.6),normal:direction.negate().normalize(),parent:leg.foot};
  }
  function downedContact(){
    if(isDead()||owned(beast)||beast.collapsePose<.45||beastDist()>10)return null;
    beast.root.updateMatrixWorld(true);const origin=hunter.root.position.clone().add(v3(0,.9,0));let best=null,bestDistance=tool==='spear'?4.1:tool==='steamHammer'?3.35:2.8;
    const meshes=beast.tailSevered?beast.severedBodyMeshes:beast.bodyMeshes;
    for(const mesh of meshes){const direction=point(mesh).sub(origin);if(direction.lengthSq()<.001)continue;
      const contact=rayContact(origin,direction,[mesh],beast.torso,bestDistance);
      if(contact){best=contact;bestDistance=contact.point.distanceTo(origin);}}
    return best;
  }
  function createWound(parent,local,position,rotation,hits=0){const visual=new T.Group();parent.add(visual);visual.position.copy(position);visual.quaternion.copy(rotation);
    for(let i=0;i<3;i++){const slash=new T.Mesh(cutGeometry,cutMaterial);slash.position.set((i-1)*.18,(i-1)*.10,.006*i);slash.rotation.z=.67+i*.10;slash.scale.set(.85+i*.12,1,1);visual.add(slash);}
    const wound={parent,local,visual,hits};refreshWound(wound);return wound;}
  function refreshWound(wound){wound.visual.scale.setScalar(1+Math.min(Math.max(wound.hits-1,0),4)*.15);if(wound.hits>=3)wound.visual.children.forEach(slash=>slash.material=deepCutMaterial);}
  function registerCut(contact){const local=contact.parent.worldToLocal(contact.point.clone());let wound=beast.wounds.find(w=>w.parent===contact.parent&&w.local.distanceTo(local)<.9);
    if(!wound){const position=contact.parent.worldToLocal(contact.point.clone().addScaledVector(contact.normal,.065));const rotation=contact.parent.getWorldQuaternion(new T.Quaternion()).invert();const normal=contact.normal.clone().applyQuaternion(rotation);wound=createWound(contact.parent,local,position,new T.Quaternion().setFromUnitVectors(v3(0,0,1),normal));beast.wounds.push(wound);}
    wound.hits++;refreshWound(wound);return wound;
  }
  // 创伤归属实际关节，伤势只由已经发生的命中累积。
  function woundRegion(parent){
    const leg=beast.legs.findIndex(l=>parent===l.upper||parent===l.lower||parent===l.foot);
    if(leg>=0)return leg;
    const special=beast.parts.find(part=>parent===part.node);if(special)return special.key;
    if(parent===beast.tail)return 'tail';
    if(parent===beast.head||parent===beast.jaw)return 'head';
    return 'torso';
  }
  const regionName=region=>typeof region==='number'?['右前腿','左前腿','右后腿','左后腿'][region]:beast.parts.find(part=>part.key===region)?.name||{tail:'尾部',head:'头颈',torso:'躯干'}[region];
  function injuryProfile(){
    const hits=[0,0,0,0],partHits={};let tailHits=0,headHits=0,torsoHits=0;
    for(const wound of beast.wounds){const region=woundRegion(wound.parent);if(typeof region==='number')hits[region]+=wound.hits;else if(region==='tail')tailHits+=wound.hits;else if(region==='head')headHits+=wound.hits;else if(region==='torso')torsoHits+=wound.hits;else{partHits[region]=(partHits[region]||0)+wound.hits;if(beast.species.id==='horn')headHits+=wound.hits;else torsoHits+=wound.hits;}}
    const legs=hits.map(hit=>clamp(hit/LEG_BREAK_HITS,0,1)),tail=beast.tailSevered?1:clamp(tailHits/5,0,1),head=clamp(headHits/5,0,1),torso=clamp(torsoHits/7,0,1);
    const disabled=beast.brokenLegs.filter(Boolean).length,speed=clamp(1-.24*Math.max(...legs)-.12*legs.reduce((a,b)=>a+b,0)-.08*disabled,.28,1);
    return {legHits:hits,tailHits,partHits,legs,tail,head,torso,disabled,partsBroken:beast.parts.filter(part=>part.broken).length,speed,turn:beast.tailSevered?.30:1-.55*tail,windup:1+.65*head,shake:1-.45*torso};
  }
  function staggerBeast(duration,message){if(beast.state==='collapsed')return;beast.state='staggered';beast.timer=duration;beast.balanceStrain=0;beast.ring.visible=beast.zone.visible=false;say(message,2);shake=.24;sound(110,.3,.11);}
  function severTail(){
    if(beast.tailSevered)return;beast.root.updateMatrixWorld(true);const tailYaw=beast.root.rotation.y+beast.tail.rotation.y;world.world.attach(beast.tail);
    beast.tailSevered=true;beast.tailSettled=false;beast.stump.visible=true;beast.activeTailDrop={visual:beast.tail,bounds:null,owner:beast,label:'断尾',description:'尾骨 +1　尾筋 +1',loot:{bone:1,sinew:1}};partDrops.push(beast.activeTailDrop);
    beast.tailVelocity.copy(facing()).multiplyScalar(-3.8).add(v3(1.55,0,0).applyAxisAngle(UP,beast.root.rotation.y)).add(v3(0,1.6,0));
    // 脱落后朝远离断口的方向抛落，并逐渐翻成横卧姿态。
    beast.tailRestRotation.setFromEuler(new T.Euler(.34,tailYaw,.40,'YXZ'));
    if(mountedHere())detach(false);staggerBeast(3.2,'尾部断裂！巨兽失去平衡');say('尾部断裂！落地后可按 E 采集',3);shake=.4;sound(75,.42,.15);
  }
  function updateDetachedTail(dt){
    if(!beast.tailSevered||beast.tailSettled)return;
    beast.tailVelocity.y-=18*dt;beast.tail.position.addScaledVector(beast.tailVelocity,dt);beast.tail.quaternion.slerp(beast.tailRestRotation,Math.min(1,dt*3.8));
    beast.tail.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(beast.tail),center=bounds.getCenter(v3()),floor=height(center.x,center.z)+.12;
    if(bounds.min.y<=floor){const slide=v3(beast.tailVelocity.x,0,beast.tailVelocity.z).normalize();beast.tail.position.addScaledVector(slide,1.25);beast.tail.quaternion.copy(beast.tailRestRotation);beast.tail.updateMatrixWorld(true);
      bounds.setFromObject(beast.tail);bounds.getCenter(center);beast.tail.position.y+=height(center.x,center.z)+.12-bounds.min.y;beast.tailVelocity.set(0,0,0);beast.tailSettled=true;
      beast.tail.updateMatrixWorld(true);if(beast.activeTailDrop)beast.activeTailDrop.bounds=new T.Box3().setFromObject(beast.tail);}
  }
  function settleSpecialDrop(drop){const visual=drop.visual;visual.updateMatrixWorld(true);const box=new T.Box3().setFromObject(visual),center=box.getCenter(v3());visual.position.y+=height(center.x,center.z)+.10-box.min.y;visual.updateMatrixWorld(true);drop.bounds=new T.Box3().setFromObject(visual);}
  function updateSpecialDrops(dt){for(const drop of partDrops){if(!drop.part||drop.bounds)continue;drop.velocity.y-=18*dt;drop.visual.position.addScaledVector(drop.velocity,dt);drop.visual.rotation.z+=dt*.65;drop.visual.updateMatrixWorld(true);const box=new T.Box3().setFromObject(drop.visual),center=box.getCenter(v3());if(box.min.y<=height(center.x,center.z)+.10)settleSpecialDrop(drop);}}
  function breakSpecialPart(part){if(part.broken)return;beast.root.updateMatrixWorld(true);world.world.attach(part.node);part.broken=true;
    const outward=point(part.node).sub(beast.root.position);outward.y=0;outward.normalize();const drop={owner:beast,part,visual:part.node,bounds:null,velocity:outward.multiplyScalar(3).add(v3(0,1.5,0)),label:part.dropName,description:`${part.dropName} +1`,loot:{[part.material]:1}};part.drop=drop;partDrops.push(drop);
    if(mountedHere())detach(false);staggerBeast(2.9,`${part.name}破坏！`);say(`${part.name}断裂！落地后按 E 采集${part.dropName}`,3);}
  function restoreSpecialParts(){for(const part of beast.parts){if(part.drop){if(!part.drop.bounds)settleSpecialDrop(part.drop);const copy=part.node.clone(true);world.world.add(copy);copy.updateMatrixWorld(true);part.drop.visual=copy;part.drop.owner=null;part.drop.part=null;part.drop.bounds=new T.Box3().setFromObject(copy);part.drop=null;}
      part.parent.add(part.node);part.node.position.copy(part.local);part.node.quaternion.copy(part.localRotation);part.node.scale.setScalar(1);part.node.visible=true;part.broken=false;}}
  function collapseBeast(leg){
    if(beast.brokenLegs[leg])return;beast.brokenLegs[leg]=true;const count=beast.brokenLegs.filter(Boolean).length;
    beast.collapseSide=leg%2===0?1:-1;beast.collapseFront=leg<2?1:-1;
    beast.state='collapsed';beast.timer=Math.max(beast.timer,count>1?6.5:4.9);beast.balanceStrain=0;
    beast.ring.visible=beast.zone.visible=false;say(`${regionName(leg)}重伤！巨兽${count>1?'侧翻倒地':'跪倒'}`,3.2);shake=.5;sound(58,.43,.16);
  }
  function disturbBalance(amount,injury){
    if(injury.tail<=0||isDead()||beast.state==='staggered'||beast.state==='collapsed')return false;
    beast.balanceStrain+=amount*injury.tail*(beast.tailSevered?1.45:1);
    if(beast.balanceStrain<1)return false;
    staggerBeast(1.45+injury.tail*1.1,'尾部受伤！巨兽踉跄失衡');return true;
  }
  function damageBeast(amount,wound=null,mounted=false,attacker=null){if(isDead()||owned(beast)&&!attacker)return;beast.hp=Math.max(0,beast.hp-amount);const region=wound?woundRegion(wound.parent):null,where=region===null?'巨兽':regionName(region);
    if(attacker){beast.retaliate=attacker;beast.rival=attacker;beast.playerAggro=Math.max(0,beast.playerAggro-2.5);say(`${attacker.species.name}命中${beast.species.name} · ${where} −${amount}`,1.5);}
    else{beast.playerAggro=7;say(`${where}割伤  −${amount}`,1.15);}
    const injury=injuryProfile();if(!mounted&&typeof region==='number')beast.hindHits++;
    const special=beast.parts.find(part=>region===part.key);
    if(special&&!special.broken&&injury.partHits[region]>=special.threshold)breakSpecialPart(special);
    else if(region==='tail'&&beast.species.tailBreak&&!beast.tailSevered&&injury.tailHits>=TAIL_BREAK_HITS)severTail();
    else if(typeof region==='number'&&!beast.brokenLegs[region]&&injury.legHits[region]>=LEG_BREAK_HITS)collapseBeast(region);
    else if(mounted&&wound&&wound.hits===3)staggerBeast(2.8,`${where}伤口加深！巨兽失衡`);
    else if(!mounted&&typeof region==='number'&&beast.hindHits%4===0)staggerBeast(2.8,'足部失衡！趁机攀登');
    if(beast.hp<=0){beast.state='dead';beast.defeatPos.copy(beast.root.position);beast.trophy=!owned(beast);beast.lastKiller=attacker?attacker.species.name:'猎人';beast.rival=beast.retaliate=beast.attackTarget=null;beast.guarding=null;beast.gestation=null;releaseFood(beast);beast.ring.visible=beast.zone.visible=false;if(mountedHere())detach(false);if(ridingBeast===beast)dismountPet(false);say(owned(beast)?`${animalName(beast)}已经倒下`:attacker?`${attacker.species.name}击败${beast.species.name}！可采集战利品`:`${beast.species.name}倒下了！靠近按 E 采集战利品`,4);sound(392,.55,.13);}}
  function switchTool(){if(attached||ridingBeast)return;desktopAttackHeld=false;tool=nextTool();applyEquipment();world.mining.marker.visible=world.mining.wallMarker.visible=false;say('已取出'+toolNames[tool],1.4);}
  function switchMiningMode(){if(!miningActive()||attached)return;if(underRoof()){miningMode=verticalMode()?(miningMode==='verticalDown'?'verticalUp':'side'):'verticalDown';}else miningMode=miningMode==='side'?'down':'side';say(digDirection()+'掘进模式',1.5);}
  function pickTarget(){const pos=hunter.root.position;if(verticalMode()){const plan=V.shaftPlan(pos,miningMode==='verticalUp'?1:-1);return plan?v3(plan.x,pos.y+.05,plan.z):pos.clone();}if(sideMode()){const plan=V.tunnelPlan(pos,yaw);return plan?v3(plan.x,plan.floor,plan.z):v3(pos.x+Math.sin(yaw)*1.5,pos.y,pos.z+Math.cos(yaw)*1.5);}if(pitch>=.72){if(playerCave()?.openTop)return v3(pos.x,height(pos.x,pos.z),pos.z);const [x,z]=V.snapTerrain(pos.x,pos.z);return ground(x,z);}const dir=camera.getWorldDirection(v3());let hit=null,last=camera.position.clone();
    if(dir.y<-.04){for(let d=.5;d<zoom+10;d+=.5){const sample=camera.position.clone().addScaledVector(dir,d);if(sample.y<=height(sample.x,sample.z)){let a=last,b=sample;for(let i=0;i<6;i++){const middle=a.clone().lerp(b,.5);if(middle.y>height(middle.x,middle.z))a=middle;else b=middle;}if(distance(pos,b)<5.7&&Math.abs(pos.y-b.y)<4.2)hit=b;break;}last=sample;}}
    if(!hit){const reach=pitch>.6?.35:1.65;hit=pos.clone().add(v3(Math.sin(yaw)*reach,0,Math.cos(yaw)*reach));}const [x,z]=V.snapTerrain(hit.x,hit.z);return ground(x,z);}
  function accessibleOre(ore){const pos=hunter.root.position,covered=[[-.25,-.25],[.25,-.25],[-.25,.25],[.25,.25]].some(([dx,dz])=>{const c=V.tunnelAt(ore.x+dx,ore.z+dz,ore.y);return c&&!c.openTop;});if(covered&&!playerCave())return false;if(!underRoof()&&!covered)return true;
    for(let t=.1;t<1;t+=.1){const x=mix(pos.x,ore.x,t),z=mix(pos.z,ore.z,t);if(V.walkFloor(x,z,pos.y)>pos.y+1.05)return false;}return true;}
  function exposedOre(target){const pos=hunter.root.position,covered=underRoof(),forward=v3(Math.sin(yaw),0,Math.cos(yaw));return world.mining.ores.filter(ore=>!ore.mined&&ore.visual.visible&&distance(pos,ore)<6&&Math.abs(pos.y-ore.y)<3.8&&(distance(ore,target)<2.35||covered&&distance(pos,ore)<3.4&&(ore.x-pos.x)*forward.x+(ore.z-pos.z)*forward.z>-.2)&&accessibleOre(ore)).sort((a,b)=>distance(pos,a)-distance(pos,b))[0];}
  function updateMiningAim(){const {marker,wallMarker}=world.mining;marker.visible=wallMarker.visible=false;if(!miningActive()||attached||menu!=='play')return;const target=pickTarget();if(verticalMode()){const cell=playerCave(),plan=V.shaftPlan(hunter.root.position,miningMode==='verticalUp'?1:-1);if(plan){marker.visible=true;marker.position.set(plan.x,miningMode==='verticalUp'?cell.floor+(cell.ceilingHeight||V.TUNNEL_HEIGHT)-.13:cell.floor+.14,plan.z);marker.material.color.set(0x9ed2cf);}return;}if(sideMode()){const plan=V.tunnelPlan(hunter.root.position,yaw);if(plan){wallMarker.visible=true;wallMarker.position.set(plan.x-plan.dx*.98,plan.floor+V.TUNNEL_HEIGHT/2,plan.z-plan.dz*.98);wallMarker.rotation.y=plan.dx?PI/2:0;}return;}
    marker.visible=true;marker.position.copy(target).y+=.14;marker.material.color.set(V.protectedGround(target.x,target.z)||V.wetGround(target.x,target.z)?0xc47662:exposedOre(target)?0xffd77b:0xe7c38a);}
  function settleExcavatedEntities(){for(const creature of beasts){const pos=creature.root.position;pos.y=height(pos.x,pos.z);if(!living(creature))creature.defeatPos.y=height(creature.defeatPos.x,creature.defeatPos.z);for(const track of creature.tracks)track.position.y=height(track.position.x,track.position.z)+.09;}for(const prey of world.wildlife){const pos=prey.root.position;pos.y=height(pos.x,pos.z)+.05;}for(const drop of partDrops)if(drop.bounds)settleSpecialDrop(drop);}
  function digPick(target=pickTarget()){const stats=miningStats();if(!stats||ropeClimb||attached||attackCooldown>0||dodge>0||stamina<stats.cost||distance(hunter.root.position,target)>6)return false;
    if(stats.fuel&&materials[stats.fuel]<=0){say(stats.fuel==='steam'?'蒸汽动力不足，返回蒸汽机补充':'电能不足，返回发电机补充',1.7);return false;}
    const ore=verticalMode()?null:exposedOre(target),knownBefore=world.mining.caverns.filter(c=>c.discovered).length;if(!ore&&(V.protectedGround(target.x,target.z)||V.wetGround(target.x,target.z))){say('这里无法下镐',1.2);return false;}
    if(verticalMode()){if(!V.digVertical(world,hunter.root.position,miningMode==='verticalUp'?1:-1,stats.fast)){say('本方向已到达可挖边界',1.4);return false;}mapImage=null;say('竖井继续延伸',1.2);sound(125,.14,.12);}
    else if(ore){ore.hits++;if(ore.hits>=(stats.fast?1:2)){ore.mined=true;ore.visual.visible=false;const amount=['crystal','amethyst'].includes(ore.type)?1:2;materials[ore.type]+=amount;if(ore.type==='copper')equipment.copperAge=true;if(ore.type==='iron'){equipment.ironAge=true;equipment.copperAge=true;}V.refreshMining(world);say(`${V.minerals[ore.type].name} +${amount}`,1.8);sound(570,.2,.1);}else{say(`${V.minerals[ore.type].name} · 继续开采`,1.2);sound(285,.12,.1);}}
    else if(sideMode()){const plan=V.tunnelPlan(hunter.root.position,yaw),result=V.digTunnel(world,plan,stats.fast);if(!result){say('靠近岩壁并朝向掘进方向',1.4);return false;}if(result==='carved'){mapImage=null;settleExcavatedEntities();say('岩壁凿通',1.2);}else say('岩壁 · 再敲击一次',1.15);sound(125,.14,.12);}
    else{if(!V.digTerrain(world,target.x,target.z,stats.depth)){say('已经到达可挖掘深度',1.4);return false;}mapImage=null;settleExcavatedEntities();sound(105,.15,.13);}
    if(world.mining.caverns.filter(c=>c.discovered).length>knownBefore){mapImage=null;say('岩壁后方出现了天然洞穴！',3.6);sound(360,.42,.1);}if(stats.fuel)materials[stats.fuel]--;attackCooldown=stats.cooldown;attackAnimation=.34;stamina=Math.max(0,stamina-stats.cost);shake=.15;return true;}
  function caveLine(a,b){for(let t=0;t<=1;t+=.1){const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t);if(!V.tunnelAt(x,z,mix(a.y,b.y,t)))return false;}return true;}
  function nearbyCaveAnimal(range=4,alive=true){const pos=hunter.root.position;return world.mining.caveAnimals.filter(animal=>animal.alive===alive&&!animal.looted&&animal.root.visible&&distance(pos,animal.root.position)<=range&&Math.abs(pos.y-animal.root.position.y)<2.6&&caveLine(pos,animal.root.position)).sort((a,b)=>distance(pos,a.root.position)-distance(pos,b.root.position))[0];}
  function damageCaveAnimal(animal,amount,consumed=false){if(!animal.alive)return;animal.hp=Math.max(0,animal.hp-amount);if(animal.hp<=0){animal.alive=false;animal.state='dead';animal.route.length=0;animal.looted=consumed;animal.root.visible=!consumed;animal.model.rotation.z=1.12;}else{animal.state=cavePredator(animal)?'recovery':'fleeing';animal.timer=.65;animal.attackVictim=null;}}
  function attackCaveAnimal(bonus){const pos=hunter.root.position,forward=v3(Math.sin(yaw),0,Math.cos(yaw));const animal=world.mining.caveAnimals.filter(a=>a.alive&&a.root.visible&&distance(pos,a.root.position)<(tool==='spear'?4.1:tool==='steamHammer'?3.35:2.65)&&Math.abs(pos.y-a.root.position.y)<2.2&&caveLine(pos,a.root.position)&&a.root.position.clone().sub(pos).dot(forward)>-.3).sort((a,b)=>distance(pos,a.root.position)-distance(pos,b.root.position))[0];if(!animal)return;const amount=18+bonus;damageCaveAnimal(animal,amount);say(animal.alive?`${animal.name} −${amount}`:`${animal.name}倒下了，可采集`,1.8);sound(190,.12,.09);}
  function stopShot(origin,target){
    const direction=target.clone().sub(origin),length=direction.length();direction.normalize();
    // 采样真实地形及洞穴通道，枪弹碰到山体、岩壁或树石时停止。
    for(let d=.25;d<length;d+=.25){const q=origin.clone().addScaledVector(direction,d),surface=height(q.x,q.z);
      if(q.y<surface-.05&&!V.tunnelAt(q.x,q.z,q.y))return q;
      if(q.y>=surface&&world.obstacles.some(o=>Math.hypot(q.x-o.x,q.z-o.z)<o.r*.7&&q.y<height(o.x,o.z)+o.r*2.4))return q;
    }return target;
  }
  function fireWeapon(){
    const weapon=firearms[tool],ammo=weapon.ammo||'ammo';if(attackCooldown>0||dodge>0)return;
    if(weapon.sedative&&underRoof()){say('安眠弩仅用于地表生物',1.4);return;}
    if(materials[ammo]<1){attackCooldown=.4;say(weapon.sedative?'没有眠羽矢，营地可以制作。':'没有子弹，返回枪械工作台制作。',1.5);sound(130,.07,.07);return;}
    materials[ammo]--;attackCooldown=weapon.cooldown;attackAnimation=.34;shake=weapon.sedative?.04:.13;
    const muzzle=hunter.root.position.clone().add(v3(0,1.48,0)),direction=camera.getWorldDirection(v3()),eye=camera.position.clone();
    const limit=weapon.range+muzzle.distanceTo(eye);let end=eye.clone().addScaledVector(direction,limit),hitBeast=null,contact=null,hitAnimal=null,hitPrey=null;
    if(underRoof()){
      surfaceRay.set(eye,direction);surfaceRay.far=limit;
      for(const animal of world.mining.caveAnimals){if(!animal.alive||!animal.root.visible||animal.root.position.distanceTo(muzzle)>weapon.range+2)continue;animal.root.updateMatrixWorld(true);const hit=surfaceRay.intersectObject(animal.root,true)[0];if(hit&&hit.point.distanceTo(eye)<end.distanceTo(eye)&&hit.point.distanceTo(muzzle)<=weapon.range){end=hit.point;hitAnimal=animal;}}
    }else{
      const selected=beast;for(const creature of beasts){if(!living(creature)||owned(creature)||creature.root.position.distanceTo(muzzle)>weapon.range+12)continue;beast=creature;creature.root.updateMatrixWorld(true);
        const body=creature.tailSevered?creature.severedBodyMeshes:creature.bodyMeshes,meshes=[...body,...creature.legMeshes.flat()];
        const hit=rayContact(eye,direction.clone(),meshes,creature.torso,end.distanceTo(eye));if(hit&&hit.point.distanceTo(muzzle)<=weapon.range&&hit.point.distanceTo(eye)<end.distanceTo(eye)){end=hit.point;contact=hit;hitBeast=creature;}}
      beast=selected;surfaceRay.set(eye,direction);surfaceRay.far=end.distanceTo(eye);for(const animal of world.wildlife){if(!animal.alive||owned(animal)||animal.root.position.distanceTo(muzzle)>weapon.range+3)continue;animal.root.updateMatrixWorld(true);const hit=surfaceRay.intersectObject(animal.model,true)[0];if(hit&&hit.point.distanceTo(eye)<end.distanceTo(eye)&&hit.point.distanceTo(muzzle)<=weapon.range){end=hit.point;hitBeast=null;hitPrey=animal;}}
    }
    if(end.distanceTo(muzzle)>weapon.range)end=muzzle.clone().add(end.clone().sub(muzzle).setLength(weapon.range));
    const impact=stopShot(muzzle,end),blocked=impact.distanceTo(end)>.09;
    sound(weapon.sedative?255:75,.18,weapon.sedative?.08:.19);say(blocked?'投射物击中障碍':weapon.sedative?'发射眠羽矢':'开枪',1.2);
    if(!blocked&&weapon.sedative&&(hitBeast||hitPrey))sedateAnimal(hitBeast||hitPrey,weapon.sedative);
    else if(!blocked&&hitBeast){const prior=beast;beast=hitBeast;const wound=registerCut(contact);const region=woundRegion(wound.parent);damageBeast(weapon.damage,wound);if(living(beast))say(`${regionName(region)}中弹 −${weapon.damage}`,1.3);beast=living(hitBeast)?hitBeast:prior;}
    else if(!blocked&&hitPrey)hurtPrey(hitPrey,weapon.damage);
    else if(!blocked&&hitAnimal){damageCaveAnimal(hitAnimal,weapon.damage);say(hitAnimal.alive?`${hitAnimal.name}中弹 −${weapon.damage}`:`${hitAnimal.name}倒下了，可采集`,1.8);}
    const vertices=shotTrace.geometry.attributes.position;vertices.setXYZ(0,muzzle.x,muzzle.y,muzzle.z);vertices.setXYZ(1,impact.x,impact.y,impact.z);vertices.needsUpdate=true;shotTrace.material.color.setHex(weapon.sedative?0x8eeae3:0xffe2a4);shotTrace.material.opacity=1;shotTrace.visible=true;shotLife=.13;
  }
  function attack(){if(ropeClimb)return;if(ridingBeast){mountedAttack();return;}if(miningActive()&&!attached){digPick();return;}if(firearms[tool]&&!attached){fireWeapon();return;}if(attackCooldown>0||dodge>0||stamina<7)return;if(tool==='steamHammer'&&!attached){if(!materials.steam){say('蒸汽动力不足',1.3);return;}materials.steam--;}attackCooldown=tool==='steamHammer'?.85:tool==='spear'?.74:.53;attackAnimation=.34;stamina=Math.max(0,stamina-(attached?10:7));sound(215,.1,.07);const bonus=trophies*2+(tool==='steamHammer'?18:tool==='ironSword'?12:tool==='spear'?8:tool==='copperSword'?4:equipment.blade?6:0);if(underRoof()){attackCaveAnimal(bonus);return;}if(attached&&!isDead()){const wound=registerCut(sampleClimbSurface());damageBeast(18+Math.min(wound.hits-1,3)*4+bonus+(equipment.bracers?5:0),wound,true);shake=Math.max(shake,.17);sound(320,.12,.1);}else{const prior=beast;let contact=groundContact()||downedContact();if(!contact){for(const other of beasts){if(other===prior||!living(other)||owned(other)||distance(other.root.position,hunter.root.position)>12)continue;beast=other;contact=groundContact()||downedContact();if(contact)break;}if(!contact)beast=prior;}if(contact){const wound=registerCut(contact),amount=typeof woundRegion(wound.parent)==='number'?11:18+Math.min(wound.hits-1,3)*4;damageBeast(amount+bonus,wound);shake=Math.max(shake,.12);sound(115,.13,.11);}else{const prey=world.wildlife.filter(a=>a.alive&&!owned(a)&&distance(a.root.position,hunter.root.position)<2.75).sort((a,b)=>petDistance(a)-petDistance(b))[0];if(prey)hurtPrey(prey,18+bonus);}}}
  function hurt(amount){amount=Math.round(amount*(equipment.armor?.75:1));hp=Math.max(0,hp-amount);shake=.42;say(`受到重创 −${amount}`,1.5);sound(60,.28,.13);if(hp<=0){ropeClimb=null;if(ridingBeast)dismountPet(false);detach(false);teleport(camp.x+1,camp.z+5);hp=100;stamina=100;for(const creature of beasts)creature.playerAggro=0;say('被营地猎人救回，重新准备后再战',3.8);}}
  function useMedicine(){if(medicine<=0){say('没有夕霞草，营地附近可采集。');return;}if(hp>=100){say('生命已满',1);return;}medicine--;hp=Math.min(100,hp+36);sound(550,.2,.08);say('夕霞草 · 恢复生命',2);}
  function interact(){if(ridingBeast){dismountPet(false);return;}if(attached){detach(true);return;}if(underRoof()){const carcass=nearbyCaveAnimal(2.8,false);if(carcass){carcass.looted=true;carcass.root.visible=false;const [key,label]={beetle:['glowShell','荧甲'],crawler:['caveClaw','洞爪'],fish:['fishScale','盲鱼鳞'],bat:['batMembrane','晶翼膜'],lavaLizard:['lavaScale','熔蜥甲']}[carcass.type];materials[key]++;say(`${label} +1`,1.8);}return;}
    const tail=nearbyTail();if(tail){harvestTail(tail);return;}
    const carcass=nearbyCarcass();if(carcass){carcass.trophyTaken=true;let message;
      if(carcass.species.id==='rock'){materials.plate++;const awardedLegs=carcass.brokenLegs.filter(Boolean).length;materials.leg+=awardedLegs;message=`岩脊甲片 +1${awardedLegs?`　腿部岩甲 +${awardedLegs}`:''}`;}
      else if(carcass.species.id==='horn'){materials.hornHide++;message='峰角厚皮 +1';}
      else{materials.crocScale++;message='棘背鳞甲 +1';}
      materials.meatFeed+=4;say(`采集${carcass.species.name} · ${message} · 返回营地交付`,3);sound(620,.25,.09);return;}
    if(factory.nearby(hunter.root.position)){setMenu('factory');return;}
    if(nearCamp()){hp=100;stamina=100;medicine=Math.max(2,medicine);const delivered=pendingHunts();let message='已休整并补充药草，可以制作装备。';if(delivered.length){for(const creature of delivered){creature.delivered=true;creature.root.visible=false;releaseFood(creature);trophies++;}beast=selectBeast();message=`完成 ${delivered.length} 次狩猎，已猎杀的巨兽从种群中减少。`;sound(660,.45,.12);}setMenu('workshop');refreshWorkshop(message);return;}
    const meat=nearbyMeat();if(meat){harvestMeat(meat);return;}const tameTarget=nearbyTameTarget(true);if(tameTarget){openPetPanel(tameTarget);return;}if(canClimb()){if(!attach())say('需要至少 18 点耐力攀登');return;}for(const herb of world.herbs){if(!herb.taken&&distance(hunter.root.position,herb.point)<2.4){herb.taken=true;herb.visual.visible=false;medicine++;materials.sleepHerb++;say('夕霞草 +1 · 眠羽草 +1',1.8);sound(510,.11,.09);return;}}const forage=nearbyForage();if(forage){forage.richness=Math.max(0,forage.richness-.18);materials.plantFeed+=2;say('草饲料 +2',1.7);}}
  const facing=()=>v3(Math.sin(beast.root.rotation.y),0,Math.cos(beast.root.rotation.y));
  function faceBeast(target,dt,injury=injuryProfile()){
    if(isDead()||beast.state==='collapsed')return;
    const q=target.clone().sub(beast.root.position);if(q.x*q.x+q.z*q.z<=.01)return;
    const previous=beast.root.rotation.y;beast.root.rotation.y=approach(previous,Math.atan2(q.x,q.z),dt*.72*injury.turn);
    disturbBalance(Math.abs(wrap(beast.root.rotation.y-previous))*1.85,injury);
  }
  function bodyClearance(creature,x,z){const forward=x*Math.sin(creature.root.rotation.y)+z*Math.cos(creature.root.rotation.y),lateral=Math.sqrt(Math.max(0,1-forward*forward));
    const [width,length]=creature.species.id==='horn'?[2.15,4.25]:creature.species.id==='croc'?[2.55,5.05]:[2.55,4.65];return creature.root.scale.x/Math.hypot(lateral/width,forward/length);}
  function blocksAdvance(next){return beasts.some(other=>{if(other===beast||!living(other))return false;const dx=other.root.position.x-next.x,dz=other.root.position.z-next.z,gap=Math.hypot(dx,dz);if(gap>=distance(beast.root.position,other.root.position))return false;
    if(gap<.001)return true;const x=dx/gap,z=dz/gap;return gap<bodyClearance(beast,x,z)+bodyClearance(other,-x,-z)+.2;});}
  function moveBeast(target,speed,dt,injury=injuryProfile()){
    if(isDead()||beast.state==='collapsed')return 0;
    faceBeast(target,dt,injury);if(beast.state==='staggered')return 0;
    const actualSpeed=speed*injury.speed,next=beast.root.position.clone().addScaledVector(facing(),actualSpeed*dt);const border=owned(beast)?EXTENT-7:132;next.x=clamp(next.x,-border,border);next.z=clamp(next.z,-border,border);
    if(V.wetGround(next.x,next.z,2)){const turn=1.4*dt*injury.turn;beast.root.rotation.y+=turn;disturbBalance(turn*1.85,injury);return 0;}
    if(blocksAdvance(next))return 0;
    beast.root.position.copy(ground(next.x,next.z));return actualSpeed;
  }
  const attackType=()=>beast.species.id==='rock'?(beast.slam?'stomp':'rush'):beast.attackKind;
  function attackShape(kind=attackType()){
    const origin=beast.root.position.clone(),forward=facing(),broken=beast.parts.filter(part=>part.broken).length;
    if(kind==='rush')return {type:'circle',origin:origin.addScaledVector(forward,6.5),radius:5.6};
    if(kind==='charge')return {type:'lane',origin,forward,width:3.2,length:18};
    if(kind==='gore')return {type:'sector',origin:origin.addScaledVector(forward,1.8),forward,radius:9-broken*.85,angle:1.02};
    if(kind==='bite')return {type:'sector',origin:origin.addScaledVector(forward,3),forward,radius:7.5,angle:.64};
    if(kind==='tailSweep')return {type:'sector',origin:origin.addScaledVector(forward,-1.7),forward:forward.negate(),radius:10-broken*.5,angle:1.45};
    return {type:'circle',origin,radius:kind==='roll'?7.5:8};
  }
  function attackContains(position,shape=attackShape()){
    const delta=position.clone().sub(shape.origin);delta.y=0;
    if(shape.type==='circle')return delta.length()<shape.radius;
    const along=delta.dot(shape.forward);if(shape.type==='lane')return along>=0&&along<=shape.length&&Math.abs(delta.dot(v3(shape.forward.z,0,-shape.forward.x)))<=shape.width;
    return delta.length()<=shape.radius&&(delta.lengthSq()<.01||along/delta.length()>=Math.cos(shape.angle));
  }
  function rivalContact(attacker,shape){
    beast.root.updateMatrixWorld(true);const meshes=beast.tailSevered?beast.severedBodyMeshes:beast.bodyMeshes,candidates=[];
    const add=(parent,point,targets)=>candidates.push({parent,point,targets});
    for(let i=0;i<beast.legs.length;i++){const leg=beast.legs[i];add(leg.foot,point(leg.foot).add(v3(0,.25,0)),beast.legMeshes[i]);add(leg.upper,point(leg.lower),beast.legMeshes[i]);}
    for(const z of [-2.6,0,2.5])add(beast.torso,beast.torso.localToWorld(v3(0,beast.species.bodyY,z)),meshes);
    add(beast.head,beast.head.localToWorld(v3(0,beast.species.headY,1.8)),beast.headMeshes);
    if(!beast.tailSevered)add(beast.tail,beast.tail.localToWorld(v3(0,-.35,beast.species.id==='horn'?-.6:-2)),beast.tailMeshes);
    for(const part of beast.parts)if(!part.broken)add(part.node,new T.Box3().setFromObject(part.node).getCenter(v3()),part.meshes);
    // 巨兽有实体体积，检查多个实际部位，而非只用根节点是否落在警戒区内。
    const reach=shape.type==='lane'?{...shape,width:shape.width+1.1,length:shape.length+1}:{...shape,radius:shape.radius+1.15};
    const inArea=candidates.filter(candidate=>attackContains(candidate.point,reach)).sort((a,b)=>distance(a.point,shape.origin)-distance(b.point,shape.origin));
    for(const candidate of inArea){const origin=attacker.root.position.clone();origin.y=candidate.point.y+.12;const direction=candidate.point.clone().sub(origin);if(direction.lengthSq()<.001)continue;
      const contact=rayContact(origin,direction.clone(),candidate.targets,candidate.parent,direction.length()+3.0);if(contact)return contact;}
    return null;
  }
  function strikeRivals(shape,damage,alreadyHit=null){
    const attacker=beast,hits=[];
    for(const victim of beasts){if(victim===attacker||!living(victim)||(sameSpecies(victim,attacker)||owned(victim)&&owned(attacker))||alreadyHit?.has(victim)||distance(attacker.root.position,victim.root.position)>27)continue;
      const previousQuiet=silentEcology,previousShake=shake;
      try{beast=victim;const contact=rivalContact(attacker,shape);if(!contact)continue;
        silentEcology=previousQuiet||distance(hunter.root.position,victim.root.position)>45;const wound=registerCut(contact);damageBeast(Math.max(8,Math.round(damage*.74)),wound,false,attacker);hits.push(victim);if(alreadyHit)alreadyHit.add(victim);
      }finally{if(silentEcology)shake=previousShake;silentEcology=previousQuiet;beast=attacker;}}
    return hits;
  }
  function warningCenter(){return attackShape().origin;}
  function drawWarning(){const shape=attackShape(),arr=beast.ring.geometry.attributes.position,origin=shape.origin;
    for(let i=0;i<arr.count;i++){let pos;if(shape.type==='circle'){let a=i*PI*2/arr.count;pos=origin.clone().add(v3(Math.cos(a)*shape.radius,0,Math.sin(a)*shape.radius));}
      else if(shape.type==='sector'){const a=-shape.angle+(i-1)/(arr.count-2)*shape.angle*2;pos=i===0?origin.clone():origin.clone().addScaledVector(shape.forward.clone().applyAxisAngle(UP,a),shape.radius);}
      else{const points=[[-shape.width,0],[-shape.width,shape.length],[shape.width,shape.length],[shape.width,0]],side=i*4/arr.count,j=Math.floor(side),f=side-j,a=points[j],b=points[(j+1)%4],right=v3(shape.forward.z,0,-shape.forward.x);pos=origin.clone().addScaledVector(right,mix(a[0],b[0],f)).addScaledVector(shape.forward,mix(a[1],b[1],f));}
      arr.setXYZ(i,pos.x,height(pos.x,pos.z)+.15,pos.z);}arr.needsUpdate=true;
    beast.zone.visible=shape.type==='circle';if(shape.type==='circle'){beast.zone.position.copy(ground(origin.x,origin.z,.17));beast.zone.scale.setScalar(shape.radius);beast.zone.material.opacity=.34+.17*Math.sin(time*14);}}
  function beginAttack(injury,d,rival=null,prey=null){const id=beast.species.id,mounted=mountedHere()&&!rival&&!prey,target=rival?rival.root.position:prey?prey.root.position:hunter.root.position;
    beast.attackTarget=rival;beast.attackPrey=prey;beast.rival=rival;
    if(id==='rock'){beast.slam=mounted||Math.random()>.38;beast.attackKind=beast.slam?'stomp':'rush';}
    else if(id==='horn')beast.attackKind=mounted?'buck':d>8.5?'charge':'gore';
    else{const direction=target.clone().sub(beast.root.position);beast.attackKind=mounted?'roll':direction.dot(facing())<-.7?'tailSweep':'bite';}
    beast.state='telegraph';beast.timer=(beast.attackKind==='charge'?1.45:beast.attackKind==='bite'?1.05:1.35)*injury.windup;beast.ring.visible=true;drawWarning();sound(83,.40,.12);
  }
  function finishAttack(injury,force=.75){if(isDead()||beast.state==='roaming')return;if(!disturbBalance(force,injury)){beast.state='recovery';beast.timer=1.25+.6*injury.head;beast.attackDelay=2.1+.6*injury.head;}beast.ring.visible=beast.zone.visible=false;}
  function resolveAttack(injury){const kind=attackType(),mountedCounter=mountedHere()&&!beast.attackTarget&&!beast.attackPrey;beast.ring.visible=beast.zone.visible=false;
    if(kind==='charge'&&!mountedCounter){beast.state='charging';beast.timer=1.15;beast.chargeHit=false;beast.chargeVictims.clear();beast.chargeSpeed=13.5*injury.speed*(1-.12*injury.partsBroken);sound(88,.4,.16);return;}
    if(mountedCounter){const base=kind==='buck'?26:kind==='roll'?30:22;stamina=Math.max(0,stamina-Math.round(base*injury.shake*(equipment.bracers?.85:1)));say(kind==='roll'?'棘背翻滚！':kind==='buck'?'峰角猛烈甩头！':'巨兽猛烈甩动！',1.7);}
    else{const shape=attackShape(),damage=kind==='gore'?31-5*injury.partsBroken:kind==='bite'?34:kind==='tailSweep'?30-4*injury.partsBroken:kind==='rush'?22:28;
      if(!owned(beast)&&!underRoof()&&!mountedHere()&&attackContains(hunter.root.position,shape)&&hunter.root.position.y<beast.root.position.y+3&&dodge<=0)hurt(damage);
      if(beast.state==='telegraph'){strikeRivals(shape,damage);strikeWildlife(shape,damage);}}
    if(kind==='bite'&&!mountedCounter&&beast.state==='telegraph'){const next=beast.root.position.clone().addScaledVector(facing(),1.8*injury.speed);if(!V.wetGround(next.x,next.z,1)&&!blocksAdvance(next))beast.root.position.copy(ground(next.x,next.z));}
    if(beast.state==='telegraph')finishAttack(injury,beast.slam?.82:.65);shake=.38;sound(55,.25,.13);
  }
  function updateCharge(dt,injury){const next=beast.root.position.clone().addScaledVector(facing(),beast.chargeSpeed*dt);
    if(V.wetGround(next.x,next.z,1)||Math.abs(next.x)>150||Math.abs(next.z)>150){finishAttack(injury,1);return 0;}
    const blocked=blocksAdvance(next);if(!blocked)beast.root.position.copy(ground(next.x,next.z));const front=beast.root.position.clone().addScaledVector(facing(),3.4);
    const damage=40-7*injury.partsBroken;
    if(!owned(beast)&&!underRoof()&&!beast.chargeHit&&!mountedHere()&&dodge<=0&&distance(hunter.root.position,front)<3.6&&hunter.root.position.y<beast.root.position.y+3){beast.chargeHit=true;hurt(damage);}
    if(beast.state==='charging'){const shape={type:'circle',origin:front,radius:3.7},hits=strikeRivals(shape,damage,beast.chargeVictims);strikeWildlife(shape,damage);if(hits.length||blocked||beast.timer<=0)finishAttack(injury,1.15);}return blocked?0:beast.chargeSpeed;
  }
  function resetWildlife(prey){prey.tame=newTame();refreshPetVisual(prey);prey.root.position.copy(prey.home);prey.root.visible=true;prey.model.rotation.set(0,0,0);prey.alive=true;prey.consumed=false;prey.hp=24;prey.foodOwner=null;prey.respawn=0;prey.wander=1+Math.random()*5;prey.target.copy(prey.home);}
  function updateWildlife(dt){for(const prey of world.wildlife){
    if(!prey.alive){if(owned(prey))continue;prey.respawn-=dt;if(prey.respawn<=0&&!prey.foodOwner)resetWildlife(prey);continue;}
    const pos=prey.root.position;if(prey.tame.sleep>0&&!owned(prey)){prey.model.rotation.z=mix(prey.model.rotation.z,1.05,dt*4);continue;}if(owned(prey)){updateOwnedPrey(prey,dt);continue;}let threat=null,best=16;
    for(const creature of beasts){const d=distance(pos,creature.root.position);if(living(creature)&&!owned(creature)&&creature.species.diet!=='grazer'&&(creature.preyTarget===prey||creature.hunger>=65)&&d<best){threat=creature.root.position;best=d;}}
    if(prey.tame.calm<=0&&!underRoof()&&distance(pos,hunter.root.position)<5&&distance(pos,hunter.root.position)<best)threat=hunter.root.position;
    if(threat){const away=pos.clone().sub(threat);away.y=0;prey.target.copy(pos).addScaledVector(away.normalize(),10);prey.wander=2;}
    else{prey.wander-=dt;if(prey.wander<=0||distance(pos,prey.target)<.8){const a=Math.random()*PI*2,r=3+Math.random()*8;prey.target.copy(prey.home).add(v3(Math.cos(a)*r,0,Math.sin(a)*r));prey.wander=2+Math.random()*5;}}
    const dir=prey.target.clone().sub(pos);dir.y=0;if(dir.lengthSq()<.02)continue;prey.root.rotation.y=approach(prey.root.rotation.y,Math.atan2(dir.x,dir.z),dt*4.6);
    const speed=threat?2.6:.86,next=pos.clone().add(v3(Math.sin(prey.root.rotation.y)*speed*dt,0,Math.cos(prey.root.rotation.y)*speed*dt));
    if(V.wetGround(next.x,next.z,.9)||Math.abs(next.x)>165||Math.abs(next.z)>165){prey.root.rotation.y+=dt*3;prey.target.copy(prey.home);continue;}
    prey.root.position.copy(ground(next.x,next.z,.05));prey.phase+=dt*(threat?12:5);prey.legs.forEach((leg,i)=>{leg.rotation.x=Math.sin(prey.phase+(i===1||i===2?PI:0))*(threat?.58:.32);});
  }}
  function strikeWildlife(shape,damage){if(owned(beast))return;for(const prey of world.wildlife){if(!prey.alive||!attackContains(prey.root.position,shape))continue;
    prey.hp-=damage;if(prey.hp>0)continue;prey.alive=false;prey.respawn=75;prey.model.rotation.z=1.36;prey.legs.forEach(leg=>leg.rotation.x=.52);
    if(beast.species.diet!=='grazer'&&beast.hunger>42){releaseFood(beast);beast.food=prey;prey.foodOwner=beast;beast.preyTarget=null;beast.feedTime=0;}
  }}
  function updatePlants(dt){for(const site of world.foodSites){site.richness=Math.min(1,site.richness+dt*site.regeneration);site.visual.scale.setScalar(.43+.57*site.richness);}}
  const cavePredator=a=>a.type==='crawler'||a.type==='lavaLizard',animalOffset=a=>a.offset??.035;
  function caveAnimalGoal(animal,target){const pos=animal.root.position,from=V.caveCell(pos.x,pos.z,pos.y),to=target&&V.caveCell(target.x,target.z,target.y);if(!from||!V.habitable(to,animal.type))return null;const route=V.caveRoute(from,to,420,animal.type);return route===null?null:{id:to.id,route,position:target};}
  function moveCaveAnimal(animal,goal,dt,speed){if(!goal)return 0;const pos=animal.root.position,from=V.caveCell(pos.x,pos.z,pos.y);if(!from)return 0;animal.target=goal.id;animal.route=[...goal.route];const destination=goal.route.length?V.cellBounds(goal.route[0]):null,point=destination?v3(destination.cx,pos.y,destination.cz):goal.position;
    const direction=point.clone().sub(pos);direction.y=0;const d=direction.length();if(d<.1)return 0;direction.normalize();const angle=Math.atan2(direction.x,direction.z);animal.root.rotation.y=approach(animal.root.rotation.y,angle,dt*7);const next=pos.clone().addScaledVector(direction,Math.min(d,speed*dt)),cell=V.caveCell(next.x,next.z,pos.y);if(!V.habitable(cell,animal.type)||Math.abs(cell.floor+animalOffset(animal)-pos.y)>1.1)return 0;next.y=cell.floor+animalOffset(animal);pos.copy(next);return speed;}
  function updateCaveAnimals(dt){const animals=world.mining.caveAnimals,player=hunter.root.position,playerUnderground=underRoof();for(const animal of animals){const cavern=world.mining.caverns[animal.cavern];animal.root.visible=cavern.discovered&&!animal.looted;if(!animal.alive){animal.model.rotation.z=1.1;continue;}
      let current=V.caveCell(animal.root.position.x,animal.root.position.z,animal.root.position.y);if(!V.habitable(current,animal.type)||Math.abs(current.floor+animalOffset(animal)-animal.root.position.y)>1.2){const safe=cavern.cells.find(cell=>{const b=V.cellBounds(cell.id),c=V.caveCell(b.cx,b.cz,cell.floor+.025);return V.habitable(c,animal.type)&&c.natural===cavern.id;});if(!safe)continue;const b=V.cellBounds(safe.id);animal.root.position.set(b.cx,safe.floor+animalOffset(animal),b.cz);current=V.caveCell(b.cx,b.cz,safe.floor+.025);animal.route.length=0;animal.target=current.id;}
      const pos=animal.root.position,predator=cavePredator(animal);animal.timer-=dt;animal.attackDelay=Math.max(0,animal.attackDelay-dt);if(predator)animal.hunger=Math.min(100,animal.hunger+dt*.13);let moved=0;
      if(animal.state==='telegraph'){if(animal.timer<=0){const victim=animal.attackVictim==='player'?null:animals[animal.attackVictim];if(animal.attackVictim==='player'){if(playerUnderground&&distance(pos,player)<2.15&&Math.abs(pos.y-player.y)<2&&caveLine(pos,player)&&dodge<=0){hurt(animal.type==='lavaLizard'?18:14);say(`${animal.name}扑咬！`,1.4);}}else if(victim?.alive&&distance(pos,victim.root.position)<2.1&&Math.abs(pos.y-victim.root.position.y)<2&&caveLine(pos,victim.root.position)){damageCaveAnimal(victim,9,true);if(!victim.alive)animal.hunger=Math.max(0,animal.hunger-38);}animal.state='recovery';animal.timer=.9;animal.attackDelay=1.65;animal.attackVictim=null;}}
      else if(animal.state!=='recovery'||animal.timer<=0){let goal=null,victim=null,action='roaming';
        if(predator){if(cavern.discovered&&playerUnderground&&distance(pos,player)<12){const route=caveAnimalGoal(animal,player);if(route&&route.route.length<=10){goal=route;victim='player';}}if(!goal&&animal.hunger>68){const prey=animals.filter(other=>other.type==='beetle'&&other.alive&&distance(pos,other.root.position)<11).sort((a,b)=>distance(pos,a.root.position)-distance(pos,b.root.position))[0];if(prey){goal=caveAnimalGoal(animal,prey.root.position);if(goal)victim=prey.id;}}
          if(goal){action='hunting';if(distance(pos,goal.position)<1.65&&caveLine(pos,goal.position)){if(animal.attackDelay<=0){animal.state='telegraph';animal.timer=.62;animal.attackVictim=victim;if(victim==='player')sound(85,.22,.08);}else animal.state='guarding';goal=null;action=animal.state;}}}
        else{const hostile=animals.find(other=>cavePredator(other)&&other.alive&&distance(pos,other.root.position)<4&&caveLine(pos,other.root.position)),threat=hostile?.root.position||(cavern.discovered&&playerUnderground&&distance(pos,player)<3.4&&caveLine(pos,player)?player:null);if(threat){action='fleeing';for(const cell of [...cavern.cells].sort((a,b)=>distance(V.cellBounds(b.id),threat)-distance(V.cellBounds(a.id),threat))){const b=V.cellBounds(cell.id),candidate=V.caveCell(b.cx,b.cz,cell.floor+.025);if(!V.habitable(candidate,animal.type))continue;goal=caveAnimalGoal(animal,v3(b.cx,candidate.floor,b.cz));if(goal&&goal.route.length)break;}}}
        if(!goal&&action==='roaming'){let candidate=V.cellBounds(animal.target),cell=V.caveCell(candidate.cx,candidate.cz,cavern.floor+.025);if(animal.timer<=0||current.id===animal.target||!V.habitable(cell,animal.type)){const choices=cavern.cells.filter(record=>{const b=V.cellBounds(record.id),c=V.caveCell(b.cx,b.cz,record.floor+.025);return V.habitable(c,animal.type)&&record.id!==current.id;});if(choices.length){animal.target=choices[Math.floor(Math.random()*choices.length)].id;animal.timer=3+Math.random()*5;candidate=V.cellBounds(animal.target);cell=V.caveCell(candidate.cx,candidate.cz,cavern.floor+.025);}}if(V.habitable(cell,animal.type))goal=caveAnimalGoal(animal,v3(candidate.cx,cell.floor,candidate.cz));}
        animal.state=action;if(goal)moved=moveCaveAnimal(animal,goal,dt,action==='fleeing'?2.15:action==='hunting'?2.0:predator?.85:.69);}
      animal.phase+=dt*(moved>0?10:2);for(let i=0;i<animal.legs.length;i++)animal.legs[i].rotation[animal.type==='bat'?'z':animal.type==='fish'?'y':'x']=Math.sin(animal.phase+i%2*PI)*(animal.type==='bat'?.56:moved>0?.32:.045);animal.model.position.y=moved>0?Math.abs(Math.sin(animal.phase))*.04:0;animal.model.rotation.x=animal.state==='telegraph'?-.14:0;
    }}
  function discoverHabitats(){if(underRoof())return;for(const habitat of world.habitats)if(!habitat.discovered&&distance(hunter.root.position,habitat.center)<29){habitat.discovered=true;observedSpecies.add(habitat.species.id);}for(const creature of beasts)if(living(creature)&&distance(hunter.root.position,creature.root.position)<28)observedSpecies.add(creature.species.id);if(distance(hunter.root.position,ruins)<30)world.ruinsDiscovered=true;}
  function refreshPopulationGuide(){const container=$('populationGuide');container.replaceChildren();for(const species of speciesList){const row=document.createElement('p'),members=population(species);row.textContent=observedSpecies.has(species.id)?`${species.name}　${members.length} 只 · 成年 ${members.filter(other=>!young(other)).length} · 幼崽 ${members.filter(young).length} · 孕育 ${members.filter(other=>other.gestation!==null).length}`:`${species.name}　尚未观察`;container.append(row);}}
  function updateNeeds(dt,moved){if(isDead())return;const combat=['pursuing','telegraph','charging','hunting','fleeing'].includes(beast.state);
    if(beast.state!=='feeding')beast.hunger=clamp(beast.hunger+dt*(beast.state==='resting'?.10:combat?.44:.27),0,100);
    beast.energy=clamp(beast.energy+dt*(beast.state==='resting'?7.8:beast.state==='feeding'?1.65:combat?-(moved>0?.52:.27):-(moved>0?.25:.10)),0,100);
  }
  function nearestThreat(){let nearest=null,best=26;
    if(!underRoof()&&(beast.playerAggro>0||beastDist()<13)&&beastDist()<best){nearest=hunter.root.position;best=beastDist();}
    for(const other of beasts)if(!sameSpecies(beast,other)&&living(other)){const d=distance(beast.root.position,other.root.position);if(d<best&&(other===beast.retaliate||other.rival===beast||d<15)){nearest=other.root.position;best=d;}}
    return nearest;
  }
  function updateRetreat(dt,injury){beast.retreating=true;beast.rival=null;beast.preyTarget=null;releaseFood(beast);
    if(mountedHere()&&beast.attackDelay<=0){beginAttack(injury,0);return 0;}
    const shelter=restPoint(beast),pos=beast.root.position,threat=nearestThreat();
    if(!threat&&!mountedHere()&&distance(pos,shelter)<5){beast.state='resting';if(beast.hp<beast.maxHp*.68)beast.hp=Math.min(beast.maxHp*.68,beast.hp+dt*.85);
      if(beast.hp>=beast.maxHp*.49&&beast.energy>=75&&injury.disabled<2)beast.retreating=false;return 0;}
    beast.state='fleeing';beast.ring.visible=beast.zone.visible=false;let destination=shelter;
    if(threat){const away=pos.clone().sub(threat);away.y=0;const homeward=shelter.clone().sub(pos);homeward.y=0;if(away.lengthSq()>.1&&(homeward.length()<5||homeward.normalize().dot(away.clone().normalize())<.2)){destination=pos.clone().addScaledVector(away.normalize(),24);destination.x=clamp(destination.x,-146,146);destination.z=clamp(destination.z,-146,146);}}
    return moveBeast(destination,beast.species.chase*1.22,dt,injury);
  }
  function foodPosition(food){return food.kind==='prey'?food.root.position:food.position;}
  function availableFood(food){return food&&(food.kind==='prey'?!food.alive&&!food.consumed&&(!food.foodOwner||food.foodOwner===beast):food.richness>.045);}
  function feedOn(dt,injury){const food=beast.food,position=foodPosition(food),d=distance(beast.root.position,position),reach=food.kind==='prey'?5.9:5.5;
    if(d>reach){beast.state='foraging';return moveBeast(position,beast.species.walk,dt,injury);}
    beast.state='feeding';faceBeast(position,dt,injury);beast.feedTime+=dt;beast.hunger=Math.max(0,beast.hunger-dt*(food.kind==='prey'?10.5:7.5));
    if(food.kind==='plant')food.richness=Math.max(0,food.richness-dt*.075);
    if(beast.hunger<=20||food.kind==='prey'&&beast.feedTime>=7||food.kind==='plant'&&food.richness<=.045){if(food.kind==='prey'){food.consumed=true;food.root.visible=false;food.respawn=Math.max(food.respawn,75);}releaseFood(beast);beast.feedTime=0;beast.state='roaming';}
    return 0;
  }
  function updatePeaceful(dt,injury){const species=beast.species,pos=beast.root.position,rest=restPoint(beast);
    const members=population(species),leader=leaderOf(beast);
    // 孕期与初生幼崽需要安全的栖息环境，首领在群体孕育期间留在附近。
    const nursery=beast.gestation!==null||leader===beast&&members.some(other=>other.gestation!==null||young(other)&&other.maturity<.12);
    if(nursery&&beast.hunger<65){if(distance(pos,rest)>5){beast.state='returning';return moveBeast(rest,species.walk,dt,injury);}beast.state='resting';return 0;}
    if(availableFood(beast.food)&&beast.hunger>20)return feedOn(dt,injury);if(beast.food)releaseFood(beast);
    const hungry=beast.hunger>=(species.diet==='predator'?57:62);
    if(hungry&&(beast.energy>20||beast.hunger>85)){
      if(species.diet==='predator'||species.diet==='omnivore'&&beast.hunger>82){
        const carcass=world.wildlife.filter(a=>availableFood(a)&&distance(a.root.position,pos)<40).sort((a,b)=>distance(a.root.position,pos)-distance(b.root.position,pos))[0];
        if(carcass){carcass.foodOwner=beast;beast.food=carcass;beast.feedTime=0;return feedOn(dt,injury);}
        const prey=beast.preyTarget?.alive&&distance(beast.preyTarget.root.position,pos)<67?beast.preyTarget:world.wildlife.filter(a=>a.alive&&distance(a.root.position,pos)<58).sort((a,b)=>distance(a.root.position,pos)-distance(b.root.position,pos))[0];
        if(prey){beast.preyTarget=prey;beast.state='hunting';const d=distance(prey.root.position,pos);if(d<species.range*.88){faceBeast(prey.root.position,dt*3,injury);if(beast.attackDelay<=0&&beast.state!=='staggered')beginAttack(injury,d,null,prey);return 0;}return moveBeast(prey.root.position,species.chase*1.1,dt,injury);}
      }
      if(species.diet!=='predator'){const site=world.foodSites.filter(food=>food.richness>.21&&(species.diet!=='grazer'||food.type==='graze')).sort((a,b)=>distance(a.position,pos)-distance(b.position,pos))[0];if(site){beast.food=site;beast.feedTime=0;return feedOn(dt,injury);}}
    }
    beast.preyTarget=null;
    if(beast.state==='resting'&&beast.restTime>0&&beast.hunger<86){beast.restTime-=dt;return 0;}
    if(beast.energy<40||beast.state==='returning'&&beast.energy<80){if(distance(pos,rest)>5){beast.state='returning';return moveBeast(rest,species.walk,dt,injury);}beast.state='resting';beast.restTime=8+Math.random()*4;return 0;}
    if(leader&&leader!==beast){const target=formationPoint(beast,leader);beast.state='herding';return distance(pos,target)>3?moveBeast(target,species.walk*1.2,dt,injury):0;}
    beast.state='roaming';const route=species.route,q=route[beast.patrol%route.length],destination=ground(...q);
    if(distance(pos,destination)<3){beast.patrol=(beast.patrol+1)%route.length;beast.patrolWait=2;}beast.patrolWait-=dt;return beast.patrolWait<=0?moveBeast(destination,species.walk,dt,injury):0;
  }
  function leaveTrack(){const pos=beast.root.position.clone().addScaledVector(facing(),-3).addScaledVector(v3(1,0,0).applyAxisAngle(UP,beast.root.rotation.y),beast.tracks.length%2?2.1:-2.1);const t=rock(world.world,p.leather,ground(pos.x,pos.z,.09).toArray(),[1.05,.15,1.65],[0,beast.root.rotation.y,0]);beast.tracks.push(t);if(beast.tracks.length>48)world.world.remove(beast.tracks.shift());}
  function updateYoung(dt,injury){const pos=beast.root.position,guardian=guardianOf(beast),threat=threatTo(beast);beast.rival=null;releaseFood(beast);
    if(threat){beast.state='fleeing';const away=pos.clone().sub(threat.position);away.y=0;if(away.lengthSq()<.1)away.set(1,0,0);away.normalize();let target=pos.clone().addScaledVector(away,14);
      if(guardian){const safeSide=guardian.root.position.clone().sub(threat.position);safeSide.y=0;if(safeSide.lengthSq()>.1){const cover=guardian.root.position.clone().addScaledVector(safeSide.normalize(),7);if(cover.clone().sub(pos).dot(away)>0)target=cover;}}
      return distance(pos,target)>2?moveBeast(target,beast.species.chase*.88,dt,injury):0;}
    if(!guardian){if(beast.energy<45){beast.state='resting';return 0;}beast.state='herding';const shelter=restPoint(beast);return distance(pos,shelter)>5?moveBeast(shelter,beast.species.walk*.8,dt,injury):0;}
    const target=guardian.root.position.clone().add(v3(beast.id%2?5.5:-5.5,0,-6.5).applyAxisAngle(UP,guardian.root.rotation.y));
    if(distance(pos,target)>3.5){beast.state='herding';return moveBeast(target,beast.species.chase*.75,dt,injury);}
    if(guardian.state==='resting'||guardian.state==='feeding'||beast.hunger>45&&guardian.hunger<70){beast.state=guardian.state==='resting'?'resting':'feeding';if(beast.hunger>23&&guardian.hunger<85){beast.hunger=Math.max(23,beast.hunger-dt*4);guardian.hunger=Math.min(100,guardian.hunger+dt*.6);}return 0;}
    beast.state='herding';return 0;
  }
  const populationLimit={rock:6,horn:7,croc:5};
  function updatePetBreeding(creature,dt){const members=beasts.filter(a=>a.species===creature.species&&owned(a)&&living(a)),ready=a=>!young(a)&&a.tame.command==='stay'&&a!==ridingBeast&&a.hunger<45&&a.hp>a.maxHp*.55&&a.energy>40&&!living(a.rival)&&a.state!=='collapsed';
    if(creature.gestation!==null){creature.gestation=Math.max(0,creature.gestation-dt);if(creature.gestation>0||!ready(creature))return;const position=birthPosition(creature);if(!position)return;const same=beasts.filter(a=>a.species===creature.species),child=createCreature(creature.species,{sex:nextCreatureId%2?'male':'female',maturity:0,mother:creature,slot:Math.max(...same.map(a=>a.slot))+1,position});child.tame.owned=true;child.tame.bond=100;child.tame.command='stay';child.tame.name=`${child.species.name}幼崽`;refreshPetVisual(child);creature.gestation=null;creature.breedCooldown=BREED_COOLDOWN;creature.hunger=Math.min(100,creature.hunger+10);say(`${animalName(creature)}诞下了新的伙伴幼崽`,3);return;}
    if(creature.breedCooldown>0||!ready(creature)||members.length>=populationLimit[creature.species.id])return;const partner=members.find(a=>a.sex==='male'&&a.breedCooldown<=0&&ready(a)&&distance(creature.root.position,a.root.position)<15);if(partner){creature.gestation=GESTATION_SECONDS;partner.breedCooldown=BREED_COOLDOWN;}}
  function safeParent(creature){return !young(creature)&&creature.hp>creature.maxHp*.55&&creature.hunger<65&&creature.energy>48&&['roaming','herding','resting','returning','feeding'].includes(creature.state)&&creature.playerAggro<=0&&!living(creature.rival)&&!creature.guarding&&!populationThreat(creature)&&(underRoof()||distance(creature.root.position,hunter.root.position)>15);}
  function birthPosition(mother){for(let i=0;i<12;i++){const a=i*PI/6+mother.root.rotation.y,pos=mother.root.position.clone().add(v3(Math.sin(a)*8,0,Math.cos(a)*8));if(Math.abs(pos.x)>130||Math.abs(pos.z)>130||height(pos.x,pos.z)<2||beasts.some(other=>living(other)&&distance(pos,other.root.position)<6))continue;return ground(pos.x,pos.z);}return null;}
  function updatePopulation(dt){for(const creature of [...beasts]){if(!living(creature))continue;
    if(young(creature)){const oldMax=creature.maxHp;creature.maturity=Math.min(1,creature.maturity+dt/GROW_SECONDS*(creature.hunger>80?.35:1));creature.root.scale.setScalar(ageScale(creature.maturity));creature.maxHp=Math.round(creature.species.hp*ageScale(creature.maturity));creature.hp=Math.min(creature.maxHp,creature.hp+creature.maxHp-oldMax);continue;}
    creature.breedCooldown=Math.max(0,creature.breedCooldown-dt);if(creature.sex!=='female')continue;
    if(owned(creature)){updatePetBreeding(creature,dt);continue;}
    const members=population(creature.species),atHabitat=distance(creature.root.position,ground(...creature.species.rest))<35;
    if(creature.gestation!==null){creature.gestation=Math.max(0,creature.gestation-dt);if(creature.gestation>0||!atHabitat||!safeParent(creature))continue;const position=birthPosition(creature);if(!position)continue;
      const slot=Math.max(...members.map(other=>other.slot))+1;createCreature(creature.species,{sex:nextCreatureId%2?'male':'female',maturity:0,mother:creature,slot,position});creature.gestation=null;creature.breedCooldown=BREED_COOLDOWN;creature.hunger=Math.min(100,creature.hunger+10);continue;}
    if(creature.breedCooldown>0||!atHabitat||!safeParent(creature)||members.length+members.filter(other=>other.gestation!==null).length>=populationLimit[creature.species.id])continue;
    if(members.some(other=>other.sex==='male'&&safeParent(other)&&distance(creature.root.position,other.root.position)<23))creature.gestation=GESTATION_SECONDS;
  }}
  function updateBeast(dt){beast.timer-=dt;beast.attackDelay-=dt;beast.playerAggro=Math.max(0,beast.playerAggro-dt);beast.balanceStrain=Math.max(0,beast.balanceStrain-dt*.07);updateDetachedTail(dt);let moved=0;const injury=injuryProfile();
    if(beast.delivered)return;
    if(!isDead()&&beast.tame.sleep>0&&!owned(beast)){beast.state='sleeping';beast.ring.visible=beast.zone.visible=false;animateBeast(dt,false,injury);return;}
    if(isDead()){beast.torso.rotation.z=mix(beast.torso.rotation.z,1.26,Math.min(1,dt*2));beast.torso.position.y=mix(beast.torso.position.y,-2.1,Math.min(1,dt*2));}
    else if(beast.state==='collapsed'){if(beast.timer<=0){beast.state='recovery';beast.timer=1.8;beast.attackDelay=2.5;say('巨兽正艰难起身',1.8);}}
    else if(beast.state==='staggered'){if(beast.timer<=0){beast.state='pursuing';beast.attackDelay=1.65;}}
    else if(beast.state==='telegraph'){const target=living(beast.attackTarget)?beast.attackTarget.root.position:beast.attackPrey?beast.attackPrey.root.position:hunter.root.position;if((beast.species.id!=='rock'||beast.attackTarget||beast.attackPrey)&&(!mountedHere()||beast.attackTarget||beast.attackPrey)&&beast.timer>.40&&['charge','gore','bite','rush'].includes(attackType()))faceBeast(target,dt*2.1,injury);
      if(beast.state==='telegraph'){drawWarning();if(beast.timer<=0)resolveAttack(injury);}}
    else if(beast.state==='charging'){moved=updateCharge(dt,injury);}
    else if(beast.state==='recovery'){if(beast.timer<=0)beast.state='pursuing';}
    else if(owned(beast))moved=updateOwnedBeast(dt,injury);
    else if(young(beast))moved=updateYoung(dt,injury);
    else if(beast.retreating||beast.hp<beast.maxHp*.30||injury.disabled>=2){beast.guarding=null;moved=updateRetreat(dt,injury);}
    else{const guard=guardAlert(beast);beast.guarding=guard?.child||null;const previousRival=beast.rival,rival=guard?guard.rival||null:chooseRival(),mounted=mountedHere(),species=beast.species;beast.rival=rival;
      const playerDistance=beastDist(),defenseRange=beast.state==='resting'?(species.diet==='predator'?7:5.5):species.diet==='grazer'?5.5:species.diet==='predator'?(beast.hunger>65?22:8):12;
      const defending=!underRoof()&&(Boolean(guard&&!guard.rival)||playerDistance<defenseRange||(beast.playerAggro>0&&playerDistance<65)||(beast.state==='pursuing'&&!previousRival&&!beast.food&&playerDistance<species.range+4));
      const target=rival?rival.root.position:hunter.root.position,d=distance(beast.root.position,target),hasEnemy=!!rival||mounted||defending;
      if(!hasEnemy)moved=updatePeaceful(dt,injury);
      else{releaseFood(beast);beast.preyTarget=null;beast.state='pursuing';beast.restTime=0;
        if((mounted&&!rival)||d<species.range+(rival?2.6:0)){if(beast.attackDelay<=0){if(rival&&species.id!=='croc')faceBeast(target,dt*4,injury);if(beast.state!=='staggered')beginAttack(injury,d,rival);}else if(!mounted||rival)faceBeast(target,dt,injury);}
        else moved=moveBeast(target,species.chase,dt,injury);}}
    updateNeeds(dt,moved);beast.gait+=dt*(moved>0?3.9*injury.speed:1.05);animateBeast(dt,moved>0,injury);if(moved>0&&!isDead()){beast.trackDelay-=dt;if(beast.trackDelay<=0){beast.trackDelay=.8;leaveTrack();}}}
  function animateBeast(dt,walking,injury=injuryProfile()){
    const moving=walking?1:0,warning=beast.state==='telegraph',down=beast.state==='collapsed',resting=beast.state==='resting'||beast.state==='sleeping',feeding=beast.state==='feeding';
    beast.collapsePose=mix(beast.collapsePose,down?1:0,Math.min(1,dt*(down?5:2.2)));
    beast.restPose=mix(beast.restPose,resting?1:0,Math.min(1,dt*1.8));const foldPose=Math.max(beast.collapsePose,beast.restPose*.78);
    const fullFall=injury.disabled>=2,drop=((fullFall?2.45:1.65)*beast.collapsePose+1.38*beast.restPose)*beast.species.collapseScale;
    const fallRoll=beast.collapseSide*(fullFall?.57:.28)*beast.collapsePose,fallPitch=beast.collapseFront*(fullFall?.23:.16)*beast.collapsePose;
    const fallRotation=new T.Euler(fallPitch,0,fallRoll);
    for(let i=0;i<4;i++){let l=beast.legs[i],phase=beast.gait+((i===1||i===2)?PI:0),limp=injury.legs[i];let swing=Math.sin(phase)*.40*moving*(1-.60*limp),lift=Math.max(0,Math.cos(phase))*.42*moving*(1-.62*limp)+limp*.08*moving;
      if(warning&&i===0&&beast.slam){swing=-.47;lift=.73;}if(isDead()){swing=.84*(i%2? -1:1);lift=.8;}
      if(!isDead()&&foldPose>.001){const folding=beast.brokenLegs[i]?1.30:1.02;swing=mix(swing,(i<2?-1:1)*folding,foldPose);lift=mix(lift,(i<2?1:-1)*(beast.brokenLegs[i]?1.48:1.15),foldPose);}
      l.upper.position.copy(l.hip).applyEuler(fallRotation);l.upper.position.y=Math.max(.85,l.upper.position.y-drop);
      l.upper.rotation.x=mix(l.upper.rotation.x,swing,Math.min(1,dt*7));l.upper.rotation.z=mix(l.upper.rotation.z,isDead()?.73*(i%2?1:-1):(i%2?1:-1)*.18*beast.collapsePose,Math.min(1,dt*7));l.lower.rotation.x=mix(l.lower.rotation.x,lift,Math.min(1,dt*7));}
    if(!isDead()){const limpLean=(injury.legs[0]+injury.legs[2]-injury.legs[1]-injury.legs[3])*.065*moving;
      const sway=injury.tail*(beast.state==='staggered'?.23:walking?.09:.025)*Math.sin(beast.gait*2.7);
      const kind=attackType();beast.torso.position.y=(beast.state==='staggered'?-.55:Math.sin(beast.gait*2)*(walking?.14:.055))-drop;beast.torso.rotation.x=(warning&&(kind==='stomp'||kind==='buck')?-.12:feeding?.13:0)+fallPitch;beast.torso.rotation.z=limpLean+sway*(1-beast.restPose)+(warning&&mountedHere()?Math.sin(beast.gait*10)*(kind==='roll'?.38:.12):0)+fallRoll;
      beast.head.rotation.x=feeding?.71+Math.sin(beast.gait*4)*.07:resting?.44:beast.state==='charging'?.32:warning&&kind==='bite'?.20:warning?-.33:Math.sin(beast.gait)*.05+.25*beast.collapsePose;beast.jaw.rotation.x=feeding?.12+Math.abs(Math.sin(beast.gait*7))*.28:warning?(kind==='bite'?.62:.4):.04+Math.sin(beast.gait)*.03;
      if(!beast.tailSevered)beast.tail.rotation.y=warning&&kind==='tailSweep'?Math.sin(beast.timer*3.6)*.85:Math.sin(beast.gait)*(.23+.28*injury.tail);}}
  const playerFluid=()=>{const p=hunter.root.position;return V.caveFluid(p.x,p.z,p.y);};
  const inWater=()=>playerFluid()==='water'||!underRoof()&&V.wetGround(hunter.root.position.x,hunter.root.position.z,.17)&&hunter.root.position.y<.7;
  function inputVector(){const x=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),z=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),input=v3(x,0,z);if(controlMode==='mobile')input.add(touchMove);return input.clampLength(0,1);}
  function moveVector(){const input=inputVector();input.x*=-1;return input.applyAxisAngle(UP,yaw);}
  function groundLevel(x,z,y=hunter.root.position.y){const cavity=V.tunnelAt(x,z,y);return cavity?cavity.floor:V.wetGround(x,z,.16)?.16:height(x,z);}
  function tunnelPassable(x,z,y){const radius=.48;for(const [dx,dz] of [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]]){const floor=groundLevel(x+dx,z+dz,y),ceiling=V.tunnelCeiling(x+dx,z+dz,y);if(floor>y+1.05||ceiling<Math.max(y,floor)+2.0)return false;}return true;}
  function startMineRope(direction=1){const pos=hunter.root.position;if(ropeClimb||attached||ridingBeast)return;if(underRoof()){const target=V.shaftTravel(pos,direction);if(!target){say('此处没有通往该方向的竖井',1.4);return;}ropeClimb={...target,stage:'shaftAlign'};vertical=0;dodge=0;say(direction>0?'沿矿梯上升':'沿矿梯下降',1.4);return;}if(direction<0||V.excavatedDepth(pos.x,pos.z)<5)return;let exit=null;for(let r=8;r<=24&&!exit;r+=2)for(let i=0;i<16&&!exit;i++){const a=i*PI/8,x=pos.x+Math.sin(a)*r,z=pos.z+Math.cos(a)*r;if(Math.abs(x)>EXTENT-4||Math.abs(z)>EXTENT-4||V.excavatedDepth(x,z)>1.2||V.wetGround(x,z)||world.obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+1))continue;let y=Math.max(pos.y,V.baseHeight(pos.x,pos.z),height(x,z))+2;for(let t=.1;t<1;t+=.1)y=Math.max(y,height(mix(pos.x,x,t),mix(pos.z,z,t))+2);exit={x,z,y,stage:'lift'};}if(!exit){say('附近没有稳固井口',2);return;}ropeClimb=exit;vertical=0;dodge=0;say('正在沿矿绳升井',2);}
  function updateHunter(dt){if(ridingBeast){if(!living(ridingBeast)||ridingBeast.state==='collapsed'||ridingBeast.brokenLegs.filter(Boolean).length>=2)dismountPet(false);else{placeRider();return;}}const input=inputVector();if(ropeClimb){const pos=hunter.root.position,rope=ropeClimb;if(rope.stage==='shaftAlign'){const target=v3(rope.x,pos.y,rope.z),d=pos.distanceTo(target);if(d<=3*dt+.01){pos.copy(target);rope.stage='shaftLift';}else pos.lerp(target,3*dt/d);}else if(rope.stage==='shaftLift'){const d=rope.y-pos.y;if(Math.abs(d)<=5*dt+.01){teleport(rope.x,rope.z,rope.y);ropeClimb=null;say('到达洞层',1.3);}else pos.y+=Math.sign(d)*5*dt;}else if(rope.stage==='lift'){pos.y=Math.min(rope.y,pos.y+8*dt);if(pos.y>=rope.y-.01)rope.stage='cross';}else{const target=v3(rope.x,pos.y,rope.z),d=pos.distanceTo(target);if(d<=5*dt+.01){teleport(rope.x,rope.z);ropeClimb=null;say('已返回井口',2);}else pos.lerp(target,5*dt/d);}animateHunter(.5,dt,false);return;}if(attached){climbZ=clamp(climbZ+input.z*3.4*dt,beast.tailSevered?-4.45:beast.species.climbMin,beast.species.climbMax);climbAngle=wrap(climbAngle+input.x*1.55*dt);stamina=Math.max(0,stamina-(5.3+input.length()*4.4)*dt*(equipment.harness?.70:1));placeOnBeast();animateHunter(input.length(),dt,false);if(stamina<=0){detach(false);say('耐力耗尽，被巨兽甩落',2.4);}return;}
    input.x*=-1;let move=input.applyAxisAngle(UP,yaw),sprint=(keys.has('ShiftLeft')||keys.has('ShiftRight')||controlMode==='mobile'&&touchRunning)&&move.lengthSq()>.1&&stamina>1&&!inWater();stamina=clamp(stamina+(sprint?-12:22)*dt,0,100);let speed=inWater()?3:sprint?8.3*(equipment.boots?1.20:1):4.9;if(dodge>0){move=dodgeDir;speed=13*(equipment.boots?1.10:1);}if(move.lengthSq()>.02)hunter.model.rotation.y=approach(hunter.model.rotation.y,Math.atan2(move.x,move.z),dt*16);
    const pos=hunter.root.position,next=pos.clone().addScaledVector(move,speed*dt);next.x=clamp(next.x,-EXTENT+3,EXTENT-3);next.z=clamp(next.z,-EXTENT+3,EXTENT-3);
    const newGround=groundLevel(next.x,next.z),oldGround=groundLevel(pos.x,pos.z),fromCave=playerCave(),toCave=V.tunnelAt(next.x,next.z,pos.y);if(newGround-oldGround>1.1&&pos.y<newGround+.1||(fromCave||toCave)&&!tunnelPassable(next.x,next.z,pos.y)){next.x=pos.x;next.z=pos.z;}
    if(!fromCave||fromCave.openTop)for(const o of world.obstacles){const d=Math.hypot(next.x-o.x,next.z-o.z),r=o.r+.35;if(d<r&&d>.001&&pos.y<height(o.x,o.z)+o.r+1){next.x=o.x+(next.x-o.x)*r/d;next.z=o.z+(next.z-o.z)*r/d;}}
    if(!fromCave||fromCave.openTop)factory.collide(next,pos);
    for(const creature of beasts){if(!living(creature)||distance(creature.root.position,pos)>=12)continue;creature.root.updateMatrixWorld(true);for(const leg of creature.legs){const foot=point(leg.foot),d=distance(next,foot),r=.35+.67*creature.root.scale.x;if(d<r&&d>.001&&Math.abs(pos.y-foot.y)<1.8){next.x=foot.x+(next.x-foot.x)*r/d;next.z=foot.z+(next.z-foot.z)*r/d;}}}
    vertical-=18*dt;next.y=pos.y+vertical*dt;const floor=groundLevel(next.x,next.z),ceiling=V.tunnelCeiling(next.x,next.z,pos.y)-2.0;if(next.y>ceiling){next.y=ceiling;vertical=Math.min(0,vertical);}if(next.y<=floor+.025){next.y=floor+.025;vertical=0;}hunter.root.position.copy(next);lavaBurnCooldown-=dt;if(playerFluid()==='lava'&&lavaBurnCooldown<=0){lavaBurnCooldown=1;hurt(12);say('熔岩灼伤',1.3);}animateHunter(move.length(),dt,sprint);}
  function animateHunter(move,dt,sprint){walkCycle+=dt*(sprint?15:10);const stride=Math.sin(walkCycle)*move*(sprint?.99:.66),phase=attackAnimation>0?clamp(1-attackAnimation/.34,0,1):0,arc=Math.sin(phase*PI),sweep=Math.sin(phase*PI*2);hunter.ll.rotation.set(stride,0,attached?.36:0);hunter.rl.rotation.set(-stride,0,attached?-.36:0);hunter.la.rotation.set(attached?-PI/2+stride*.5:-stride*.65,0,attached?.55:.13);
    const armX=attached?-1.25:miningActive()?-.3:-.18,armZ=attached?-.34:-.18;
    if(firearms[tool]&&!attached){hunter.ra.rotation.set(-.85-.22*arc,0,-.08);hunter[tool].rotation.x=.85-pitch*.65;hunter.la.rotation.set(tool!=='pistol'?-.85:-stride*.3,tool!=='pistol'?.2:0,.13);hunter.model.rotation.y=yaw;}
    else if(tool==='spear'&&!attached)hunter.ra.rotation.set(-.48-.9*arc,0,-.17);
    else hunter.ra.rotation.set(armX+stride*.22-(attached?.85:1.5)*arc,-(miningActive()?.35:1.05)*sweep,armZ-.48*arc);
    hunter.cape.rotation.set(.2+move*.24,0,Math.sin(walkCycle*.5)*move*.1);hunter.model.position.y=move*Math.abs(Math.sin(walkCycle))*.055;}
  function jump(){if(ridingBeast){dismountPet(true);return;}if(ropeClimb)return;if(attached){detach(true);return;}const pos=hunter.root.position;if(pos.y<=groundLevel(pos.x,pos.z)+.12&&!inWater())vertical=6.1;}
  function startDodge(){if(ropeClimb||attached||ridingBeast||dodge>0||stamina<20||inWater())return;const move=moveVector();dodgeDir=move.lengthSq()>.01?move:v3(Math.sin(hunter.model.rotation.y),0,Math.cos(hunter.model.rotation.y));dodge=.42;stamina-=20;sound(130,.08,.05);}
  function updateCamera(dt,instant=false){const pos=hunter.root.position;V.updateChunks(world,pos);const cavity=playerCave(),covered=cavity&&!cavity.openTop,deepShaft=!attached&&V.excavatedDepth(pos.x,pos.z)>12&&pos.y<V.baseHeight(pos.x,pos.z)-6,light=world.mining.caveLight;light.visible=Boolean(covered||deepShaft);light.color.setHex(cavity?.natural===undefined?0xffd5a0:V.caveBiomes[world.mining.caverns[cavity.natural].kind].light);light.intensity=equipment.lamp?15:9;light.distance=equipment.lamp?15:8;light.position.copy(pos).y+=1.55;
    // 窄隧道自动切换第一人称，镜头固定在猎人眼睛位置，避免背后镜头穿出岩壁。
    if(covered||deepShaft){const angle=clamp(pitch,-1.05,1.13),dir=v3(Math.sin(yaw)*Math.cos(angle),-Math.sin(angle),Math.cos(yaw)*Math.cos(angle));camera.position.copy(pos).y+=1.59;cameraTarget.copy(camera.position).addScaledVector(dir,3);camera.lookAt(cameraTarget);hunter.model.visible=false;viewTools.visible=true;const model=viewTools.getObjectByName(modelKey(tool));for(const child of viewTools.children)child.visible=child===model;model.scale.setScalar(tool==='pick'&&equipment.pick?.48:.42);const swing=attackAnimation>0?Math.sin(attackAnimation/.34*PI):0;if(firearms[tool])model.rotation.set(.08-swing*.22,PI-.12,.08);else model.rotation.set(.32-swing*.9,-.12,-.43);return;}
    hunter.model.visible=true;viewTools.visible=false;const mining=miningActive()&&!attached,aiming=Boolean(firearms[tool])&&!attached,focus=pos.clone().add(v3(0,ridingBeast?-2.2:attached?1:mining?.85:aiming?1.6:1.45,0)),dist=ridingBeast?Math.max(zoom,15):attached?Math.max(zoom,8.4):mining?Math.min(zoom,5.8):aiming?Math.min(zoom,4.8):zoom,viewPitch=ridingBeast?clamp(pitch+.35,.38,1.05):mining&&pitch>=.72?Math.max(pitch,1.19):pitch;
    const dir=v3(Math.sin(yaw)*Math.cos(viewPitch),-Math.sin(viewPitch),Math.cos(yaw)*Math.cos(viewPitch)),right=v3(-Math.cos(yaw),0,Math.sin(yaw));
    if(aiming)focus.addScaledVector(right,.78);
    const desired=focus.clone().addScaledVector(dir,-dist).addScaledVector(right,aiming?0:.48);desired.y=Math.max(desired.y,height(desired.x,desired.z)+.6);
    const look=aiming?focus.clone().addScaledVector(dir,12):focus;
    if(instant){camera.position.copy(desired);cameraTarget.copy(look);}else{const t=1-Math.exp(-dt*13);camera.position.lerp(desired,t);cameraTarget.lerp(look,t);}
    shake=Math.max(0,shake-dt*1.7);camera.position.add(v3((Math.random()-.5)*shake*.12,(Math.random()-.5)*shake*.12,0));if(V.excavatedDepth(hunter.root.position.x,hunter.root.position.z)>.1)camera.position.y=Math.max(camera.position.y,height(camera.position.x,camera.position.z)+.45);camera.lookAt(cameraTarget);}
  function prompt(){if(ridingBeast)return '左键　指挥坐骑攻击　·　互动下鞍';if(ropeClimb)return ropeClimb.stage.startsWith('shaft')?'正在通过竖井':'正在沿矿绳返回井口';if(attached)return '左键　割伤身体　·　空格跃下';if(underRoof()){const carcass=nearbyCaveAnimal(2.8,false);if(carcass)return `E　采集${carcass.name}`;if(!miningActive())return nearbyCaveAnimal(2.8)?(firearms[tool]?'左键　射击洞穴生物':'左键　攻击洞穴生物'):'';const ore=verticalMode()?null:exposedOre(pickTarget());return ore?`左键　开采${V.minerals[ore.type].name}`:`左键　${digDirection()}掘进`;}const drop=nearbyTail();if(drop)return `E　采集${drop.label}`;const corpse=nearbyCarcass();if(corpse)return `E　采集${corpse.species.name}战利品`;if(factory.nearby(hunter.root.position))return 'E　管理自动化工厂';if(nearCamp())return pendingHunts().length?'E　交付战利品 / 制作装备':'E　营地休整 / 制作装备';const petTarget=nearbyTameTarget(true);if(petTarget)return `E　${owned(petTarget)?'管理宠物':'驯养'}${animalName(petTarget)}`;if(nearbyMeat())return 'E　采集山羚肉';if(miningActive()){const ore=exposedOre(pickTarget());return ore?`左键　开采${V.minerals[ore.type].name}`:sideMode()?'左键　横向掘进':'左键　向下挖掘';}if(firearms[tool]&&beastDist()<firearms[tool].range)return tool==='sleepBow'?'左键　发射眠羽矢':'左键　瞄准射击';if(beast.state==='collapsed'&&beastDist()<8)return '左键　近身攻击倒地巨兽';if(canClimb())return `E　攀登${beast.species.name}`;for(const h of world.herbs)if(!h.taken&&distance(hunter.root.position,h.point)<2.4)return 'E　采集夕霞草';if(nearbyForage())return 'E　采集草饲料';return '';}
  function updateTouchHud(){if(controlMode!=='mobile'||menu!=='play')return;const pos=hunter.root.position,covered=underRoof(),shaft=covered||V.excavatedDepth(pos.x,pos.z)>=5;$('touchAttack').textContent=ridingBeast?'兽击':attached?'割伤':miningActive()?'挖掘':firearms[tool]?'射击':tool==='spear'?'突刺':tool==='steamHammer'?'重击':'挥刀';$('touchTool').textContent=toolNames[nextTool()];$('touchJump').textContent=ridingBeast?'下鞍':attached?'跃下':'跳跃';$('touchInteract').textContent=ridingBeast?'下鞍':attached?'脱离':'互动';$('touchMining').textContent='方向 '+digDirection();show('touchMining',miningActive()&&!attached&&!ridingBeast);show('touchAscend',!attached&&shaft);show('touchDescend',!attached&&covered);}
  function updateHud(){$('health').style.width=hp+'%';$('stamina').style.width=stamina+'%';$('hpNum').textContent=Math.ceil(hp);$('stNum').textContent=Math.ceil(stamina);$('meds').textContent=medicine;$('trophies').textContent=trophies;if(miningActive()){const pos=hunter.root.position,depth=underRoof()?Math.max(0,V.baseHeight(pos.x,pos.z)-pos.y):V.excavatedDepth(pos.x,pos.z);$('toolMode').textContent=`${tool==='pick'&&equipment.pick?'强化矿镐':toolNames[tool]} · ${digDirection()} · 深度 ${depth.toFixed(1)} / ${V.MAX_DIG_DEPTH} 米${playerCave()?.natural!==undefined?' · '+world.mining.caverns[playerCave().natural].name:''}${miningStats().fuel?' · '+(miningStats().fuel==='steam'?'蒸汽 ':'电能 ')+materials[miningStats().fuel]:''}`;}else if(tool!=='blade')$('toolMode').textContent=toolNames[tool]+(tool==='sleepBow'?` · 眠羽矢 ${materials.sleepDart}`:firearms[tool]?` · 子弹 ${materials.ammo}`:tool==='steamHammer'?` · 蒸汽 ${materials.steam}`:'');
    const dir=['N','NW','W','SW','S','SE','E','NE'];$('compass').textContent=dir[(Math.round(yaw/(PI/4))+8*100)%8];$('clock').textContent=String(Math.floor(timeOfDay)).padStart(2,'0')+':'+String(Math.floor(timeOfDay%1*60)).padStart(2,'0');show('boss',!underRoof()&&!isDead()&&(attached||beastDist()<(living(beast.rival)?34:23)));$('bossName').textContent=beast.species.name+(young(beast)?' · 幼崽':'');$('bossBar').style.width=beast.hp/beast.maxHp*100+'%';$('bossHp').textContent=`${Math.ceil(beast.hp)} / ${beast.maxHp}`;
    const activities={sleeping:'安眠',feeding:'进食',hunting:'捕猎',foraging:'觅食',returning:'返回栖息地',fleeing:young(beast)?'避险':'受伤逃离',resting:'休息',roaming:'巡游',herding:'随群',pursuing:'警戒',telegraph:'攻击',charging:'冲锋',collapsed:'倒地',staggered:'失衡',recovery:'恢复'};
    $('activity').textContent=beast.tame.sleep>0?'安眠中':owned(beast)?petCommands[beast.tame.command]:living(beast.guarding)?'护幼':living(beast.rival)?'交战中':activities[beast.state]||'活动中';show('wounds',beast.wounds.length>0);$('wounds').textContent=`割伤 ${beast.wounds.length} 处　·　深伤 ${beast.wounds.filter(w=>w.hits>=3).length} 处`;const tameStatus=beast.tame;show('tameStatus',!owned(beast)&&tameStatus.torpor>0);$('tameStatus').textContent=tameStatus.sleep>0?`安眠 ${Math.ceil(tameStatus.sleep)} 秒 · 驯养 ${Math.round(tameStatus.bond)}%`:`安眠程度 ${Math.round(tameStatus.torpor)}%`;const nearbyPet=ridingBeast||[...beasts,...world.wildlife].filter(a=>owned(a)&&petAlive(a)&&petDistance(a)<13).sort((a,b)=>petDistance(a)-petDistance(b))[0];show('petHud',!!nearbyPet);if(nearbyPet)$('petHud').textContent=`${animalName(nearbyPet)} ${Math.ceil(nearbyPet.hp)} HP · ${ridingBeast?'骑乘':petCommands[nearbyPet.tame.command]}`;
    const rival=living(beast.rival)&&distance(beast.root.position,beast.rival.root.position)<48?beast.rival:null;show('rivalPanel',!!rival);if(rival){$('rivalName').textContent=`交战对手 · ${rival.species.name}`;$('rivalHp').textContent=`${Math.ceil(rival.hp)} / ${rival.maxHp}`;$('rivalBar').style.width=rival.hp/rival.maxHp*100+'%';}
    $('materialCount').textContent=Object.values(materials).reduce((a,b)=>a+b,0);$('gearCount').textContent=Object.keys(recipes).filter(key=>!recipes[key].machine&&!recipes[key].output&&equipment[key]).length+'/'+Object.values(recipes).filter(recipe=>!recipe.machine&&!recipe.output).length;
    const injury=injuryProfile(),effects=[];
    if(injury.speed<1){const most=Math.max(...injury.legHits);effects.push(`${injury.disabled?`腿部重伤 ${injury.disabled}/4`:`腿伤 ${Math.min(LEG_BREAK_HITS,most)}/${LEG_BREAK_HITS}`} · 移速 ${Math.round(injury.speed*100)}%`);}
    if(injury.tail>0)effects.push(`${beast.tailSevered?'尾部已断裂':beast.species.tailBreak?`尾伤 ${Math.min(TAIL_BREAK_HITS,injury.tailHits)}/${TAIL_BREAK_HITS}`:'尾伤'} · 转向 ${Math.round(injury.turn*100)}% · 失衡 ${Math.round(beast.balanceStrain*100)}%`);
    for(const part of beast.parts)if(part.broken||injury.partHits[part.key])effects.push(`${part.name} · ${part.broken?'已破坏':`${Math.min(part.threshold,injury.partHits[part.key])}/${part.threshold}`}`);
    if(injury.head>0)effects.push(`头伤 · 蓄力延长 ${Math.round((injury.windup-1)*100)}%`);
    if(injury.torso>0)effects.push(`躯干伤 · 甩动 ${Math.round(injury.shake*100)}%`);
    $('injuries').textContent=effects.join('\n');show('injuries',effects.length>0);$('warning').style.top=`${(innerWidth<=800?230:187)+effects.length*17+(rival?38:0)}px`;
    const down=beast.state==='collapsed',warnings={stomp:'重踏',rush:'突袭',charge:'冲锋',gore:'兽角横扫',bite:'棘背扑咬',tailSweep:'棘背尾扫',buck:'峰角甩头',roll:'棘背翻滚'};
    show('warning',!underRoof()&&(beast.state==='telegraph'||beast.state==='charging'||down)&&beastDist()<22);$('warning').classList.toggle('opportunity',down);$('warning').textContent=down?'巨兽倒地':beast.state==='charging'?'冲锋':attached&&attackType()==='stomp'?'甩动':warnings[attackType()];
    if(underRoof()){const animal=nearbyCaveAnimal(5);if(animal){show('boss',true);$('bossName').textContent=animal.name;$('bossBar').style.width=animal.hp/animal.maxHp*100+'%';$('bossHp').textContent=`${animal.hp} / ${animal.maxHp}`;$('activity').textContent={roaming:'洞穴漫游',fleeing:'逃离',hunting:'追逐',guarding:'警戒',telegraph:'扑咬',recovery:'恢复'}[animal.state]||'活动中';show('wounds',false);show('injuries',false);show('rivalPanel',false);const danger=animal.state==='telegraph'&&animal.attackVictim==='player';show('warning',danger);$('warning').classList.remove('opportunity');$('warning').style.top='187px';$('warning').textContent=animal.name+'扑咬';}}let text=prompt();if(controlMode==='mobile')text=text.replace(/^(E|左键)\s*/,'').replace('空格跃下','跃下');$('prompt').textContent=text;show('prompt',!!text);show('toast',toastTimer>0);updateTouchHud();}
  let mapImage;
  function drawMap(){const canvas=$('mapCanvas'),ctx=canvas.getContext('2d'),w=canvas.width;if(!mapImage){mapImage=document.createElement('canvas');mapImage.width=mapImage.height=270;const c=mapImage.getContext('2d');for(let y=0;y<270;y++)for(let x=0;x<270;x++){let wx=(1-x/269*2)*EXTENT,wz=(1-y/269*2)*EXTENT,h=height(wx,wz);const color=V.wetGround(wx,wz)?new T.Color(0x52868c):V.terrainColor(wx,wz,h);if(h>2&&h%4<.3)color.multiplyScalar(.83);c.fillStyle='#'+color.getHexString();c.fillRect(x,y,1,1);}}
    ctx.drawImage(mapImage,0,0,w,w);const tunnels=V.captureMining(world).tunnels,natural=V.knownNaturalCells(world),shafts=V.knownShafts(),selected=$('mapDepth').value;const filter=(record)=>{if(selected==='all')return true;const b=V.cellBounds(record[0]),d=V.baseHeight(b.cx,b.cz)-record[1],min=Number(selected);return d>=min&&d<min+25;};show('shaftLegend',shafts.length>0);show('tunnelLegend',tunnels.length>0);show('naturalLegend',natural.length>0);for(const [cells,color] of [[tunnels,'#e8b873'],...V.caveBiomes.map((biome,kind)=>[natural.filter(record=>record[2]===kind),'#'+biome.color.toString(16).padStart(6,'0')])]){ctx.fillStyle=color;for(const [id] of cells.filter(filter)){const {cx,cz}=V.cellBounds(id),x=(EXTENT-cx)/(2*EXTENT)*w,y=(EXTENT-cz)/(2*EXTENT)*w;ctx.fillRect(x-1.5,y-1.5,3,3);}}ctx.strokeStyle='#f8e1a2';ctx.lineWidth=1.5;for(const [id,low,high] of shafts){const {cx,cz}=V.cellBounds(id),surface=V.baseHeight(cx,cz),min=Number(selected);if(selected!=='all'&&(surface-high>=min+25||surface-low<min))continue;const x=(EXTENT-cx)/(2*EXTENT)*w,y=(EXTENT-cz)/(2*EXTENT)*w;ctx.strokeRect(x-3,y-3,6,6);}ctx.font='14px Microsoft YaHei';ctx.textBaseline='middle';function marker(pos,label,color){const x=(EXTENT-pos.x)/(2*EXTENT)*w,y=(EXTENT-pos.z)/(2*EXTENT)*w;ctx.fillStyle=color;ctx.strokeStyle='#26352a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,6,0,PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#172a24e5';ctx.fillRect(x+9,y-11,ctx.measureText(label).width+10,22);ctx.fillStyle='#f0e6cb';ctx.fillText(label,x+14,y);}
    // 地图只记录已经到访的环境地点，巨兽与战利品位置由玩家在世界中观察。
    for(const habitat of world.habitats)if(habitat.discovered){const pos=habitat.center,x=(EXTENT-pos.x)/(2*EXTENT)*w,y=(EXTENT-pos.z)/(2*EXTENT)*w;ctx.fillStyle='#edc98928';ctx.strokeStyle=habitat.species.color;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,22/(2*EXTENT)*w,0,PI*2);ctx.fill();ctx.setLineDash([4,5]);ctx.stroke();ctx.setLineDash([]);marker(pos,habitat.species.habitat,habitat.species.color);}
    ctx.fillStyle='#eea46b';for(const cell of factory.cells.values())if(cell.structure){const pos=factory.physical(cell.x,cell.z);ctx.fillRect((EXTENT-pos.x)/(2*EXTENT)*w-2,(EXTENT-pos.z)/(2*EXTENT)*w-2,4,4);}show('factoryLegend',factory.cells.size>0);
    for(const animal of [...beasts,...world.wildlife])if(owned(animal)&&petAlive(animal))marker(animal.root.position,animalName(animal),'#8dc9d2');marker(camp,'营地','#edc989');if(world.ruinsDiscovered)marker(ruins,'断崖石门','#f4efd7');marker(hunter.root.position,'猎人','#8eeae3');}
  function update(dt){updateTameTimers(dt);time+=dt;timeOfDay=(timeOfDay+dt*.018)%24;attackCooldown=Math.max(0,attackCooldown-dt);attackAnimation=Math.max(0,attackAnimation-dt);dodge=Math.max(0,dodge-dt);toastTimer=Math.max(0,toastTimer-dt);if(shotLife>0){shotLife=Math.max(0,shotLife-dt);shotTrace.visible=shotLife>0;shotTrace.material.opacity=shotLife/.13;}
    updatePlants(dt);updateWildlife(dt);updateCaveAnimals(dt);for(const creature of beasts){beast=creature;silentEcology=beastDist()>45;const previousShake=shake;updateBeast(dt);if(silentEcology)shake=previousShake;}silentEcology=false;updatePopulation(dt);updateSpecialDrops(dt);beast=selectBeast();updateHunter(dt);if(attackCooldown<=0&&(controlMode==='mobile'&&attackPointer!==null||controlMode==='desktop'&&desktopAttackHeld&&tool==='repeater'))attack();discoverHabitats();updateCamera(dt);updateMiningAim();updateHud();}
  function renderScene(){factory.updateVisuals();const focus=menu==='start'?camera.position:hunter.root.position;V.updateChunks(world,focus);V.drawLoadedWorld(world,()=>renderer.render(scene,camera));}
  function frame(now){animationId=requestAnimationFrame(frame);const dt=Math.min((now-prev)/1000,.05);prev=now;if(menu==='play'||menu==='factory'){if(menu==='play')update(dt);factory.update(dt);if(saveEnabled&&started&&!saveBlocked&&now-lastSavedAt>=SAVE_INTERVAL)saveWorld();}else if(menu==='pets'){updateTameTimers(dt);petPanelClock+=dt;if(petPanelClock>.22){petPanelClock=0;refreshPetPanel();}if(saveEnabled&&started&&!saveBlocked&&now-lastSavedAt>=SAVE_INTERVAL)saveWorld();}else if(menu==='start'){time+=dt;beast.gait+=dt*.9;animateBeast(dt,false);let t=time*.12;camera.position.copy(ground(camp.x+9+Math.sin(t)*4,camp.z+31-Math.cos(t)*2,6.3));camera.lookAt(beast.root.position.clone().add(v3(12,4.5,0)));}world.flame.scale.set(1+Math.sin(time*10)*.14,1+Math.sin(time*13)*.17,1);world.smoke.rotation.y=Math.sin(time*.7)*.3;world.waves.position.y=.25+Math.sin(time)*.025;updateLight();renderScene();}
  function rotateView(dx,dy,sensitivity=1){yaw=wrap(yaw-dx*.0035*sensitivity);const pos=hunter.root.position,underground=underRoof()||pos.y<V.baseHeight(pos.x,pos.z)-6;pitch=clamp(pitch+dy*.003*sensitivity,underground?-1.05:-.24,1.13);}
  function bindTouch(){const playing=()=>controlMode==='mobile'&&menu==='play',stick=$('touchStick'),knob=$('touchKnob'),attackButton=$('touchAttack'),canvas=renderer.domElement;
    // 摇杆和视角各自捕获触点，支持边走边转视角及同时挥刀。
    function updateStick(e){const bounds=stick.getBoundingClientRect(),radius=bounds.width*.32,dx=e.clientX-bounds.left-bounds.width/2,dy=e.clientY-bounds.top-bounds.height/2,amount=Math.hypot(dx,dy),ratio=amount>radius?radius/amount:1,x=dx*ratio,y=dy*ratio;knob.style.transform=`translate(calc(-50% + ${x}px),calc(-50% + ${y}px))`;const strength=clamp((amount/radius-.08)/.92,0,1);touchMove.set(amount?dx/amount*strength:0,0,amount?-dy/amount*strength:0);}
    stick.addEventListener('pointerdown',e=>{if(!playing()||stickPointer!==null||e.button!==0)return;e.preventDefault();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);updateStick(e);});
    stick.addEventListener('pointermove',e=>{if(e.pointerId===stickPointer){e.preventDefault();updateStick(e);}});
    function endStick(e){if(e.pointerId!==stickPointer)return;stickPointer=null;touchMove.set(0,0,0);knob.style.transform='translate(-50%,-50%)';}
    for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,endStick);
    attackButton.addEventListener('pointerdown',e=>{if(!playing()||attackPointer!==null||e.button!==0)return;e.preventDefault();attackPointer=e.pointerId;attackButton.setPointerCapture(e.pointerId);attackButton.classList.add('touch-held');attack();});
    function endAttack(e){if(e.pointerId===attackPointer){attackPointer=null;attackButton.classList.remove('touch-held');}}
    for(const type of ['pointerup','pointercancel','lostpointercapture'])attackButton.addEventListener(type,endAttack);
    attackButton.addEventListener('click',e=>{if(playing()&&e.detail===0)attack();});
    const actions={touchMap:()=>setMenu('map'),touchBag:()=>setMenu('workshop'),touchPause:()=>setMenu('pause'),touchMedicine:useMedicine,touchTool:switchTool,touchInteract:interact,touchJump:jump,touchDodge:startDodge,touchMining:switchMiningMode,touchAscend:()=>startMineRope(1),touchDescend:()=>startMineRope(-1),touchRun:()=>{touchRunning=!touchRunning;$('touchRun').setAttribute('aria-pressed',String(touchRunning));}};
    for(const [id,action] of Object.entries(actions))$(id).addEventListener('click',()=>{if(playing()){action();if(menu==='play')updateHud();}});
    canvas.addEventListener('pointerdown',e=>{if(!playing()||e.button!==0||viewPointers.size>=2)return;e.preventDefault();viewPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});canvas.setPointerCapture(e.pointerId);});
    function pinchDistance(){const [a,b]=viewPointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;}
    canvas.addEventListener('pointermove',e=>{const prior=viewPointers.get(e.pointerId);if(!playing()||!prior)return;e.preventDefault();const previousDistance=pinchDistance();viewPointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(viewPointers.size===1)rotateView(e.clientX-prior.x,e.clientY-prior.y,1.8);else{const currentDistance=pinchDistance();if(previousDistance>8&&currentDistance>8)zoom=clamp(zoom*previousDistance/currentDistance,3.9,16.5);}});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>viewPointers.delete(e.pointerId));
    $('mobileControls').addEventListener('contextmenu',e=>e.preventDefault());
  }
  function bind(){
    $('mobileFullscreen').addEventListener('click',toggleMobileFullscreen);
    buildTechTree();factory.bind();bindPets();$('openFactory').addEventListener('click',()=>setMenu('factory'));$('closeFactory').addEventListener('click',()=>setMenu('play'));$('factoryInventory').addEventListener('click',()=>setMenu('workshop'));
    for(const tab of document.querySelectorAll('[data-workshop-tab]'))tab.addEventListener('click',()=>selectWorkshop(tab.dataset.workshopTab));
    $('startBtn').addEventListener('click',begin);$('resume').addEventListener('click',()=>setMenu('play'));$('restart').addEventListener('click',restart);$('newWorld').addEventListener('click',restart);$('randomSeed').addEventListener('click',()=>{$('seedInput').value=randomSeed();$('seedInput').setCustomValidity('');});$('seedInput').addEventListener('input',()=>$('seedInput').setCustomValidity(''));$('saveNow').addEventListener('click',saveWorld);$('openGuide').addEventListener('click',()=>{guideFrom='pause';setMenu('guide');});$('closeGuide').addEventListener('click',()=>setMenu(guideFrom));$('closeMap').addEventListener('click',()=>setMenu('play'));$('mapDepth').addEventListener('change',drawMap);$('closeWorkshop').addEventListener('click',()=>setMenu('play'));
    for(const button of document.querySelectorAll('button[data-control-mode]'))button.addEventListener('click',()=>selectControlMode(button.dataset.controlMode));bindTouch();$('startExport').addEventListener('click',exportWorld);$('pauseExport').addEventListener('click',exportWorld);$('startImport').addEventListener('click',()=>$('saveFile').click());$('saveFile').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';await importWorld(file);});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){if(controlMode==='mobile'&&menu==='play')setMenu('pause');else saveWorld();}});window.addEventListener('pagehide',saveWorld);
    for(const [key,recipe] of Object.entries(recipes))$(recipe.button).addEventListener('click',()=>craftGear(key));
    document.addEventListener('pointerlockchange',()=>{const lock=document.pointerLockElement===renderer.domElement;if(controlMode==='desktop'&&hasLock&&!lock&&menu==='play')setMenu('pause');hasLock=lock;});
    document.addEventListener('keydown',e=>{const code=e.code;if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','F1'].includes(code))e.preventDefault();if(e.repeat){keys.add(code);return;}if(code==='Escape'&&started){setMenu(menu==='play'?'pause':'play');return;}if(code==='KeyM'&&started){setMenu(menu==='map'?'play':'map');return;}if(code==='KeyP'&&started){if(menu==='pets')setMenu('play');else openPetPanel();return;}if(code==='KeyB'&&started){setMenu(menu==='factory'?'play':'factory');return;}if(code==='KeyI'&&started){setMenu(menu==='workshop'?'play':'workshop');return;}if(code==='F1'&&started){if(menu==='guide')setMenu(guideFrom);else{guideFrom=menu;setMenu('guide');}return;}if(menu!=='play')return;keys.add(code);if(code==='KeyE')interact();if(code==='KeyQ')useMedicine();if(code==='KeyR')switchTool();if(code==='KeyF')switchMiningMode();if(code==='KeyT')startMineRope(e.shiftKey?-1:1);if(code==='Space')jump();});
    document.addEventListener('keyup',e=>keys.delete(e.code));document.addEventListener('mousemove',e=>{if(menu==='play'&&controlMode==='desktop')rotateView(e.movementX,e.movementY);});
    renderer.domElement.addEventListener('mousedown',e=>{if(menu!=='play'||controlMode!=='desktop')return;if(e.button===0){desktopAttackHeld=true;attack();}if(e.button===2)startDodge();});window.addEventListener('mouseup',e=>{if(e.button===0)desktopAttackHeld=false;});renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());renderer.domElement.addEventListener('wheel',e=>{if(menu==='play'&&controlMode==='desktop'){zoom=clamp(zoom+Math.sign(e.deltaY)*.8,3.9,16.5);e.preventDefault();}},{passive:false});window.addEventListener('blur',()=>{keys.clear();clearTouchInput();if(menu==='play')setMenu('pause');});
  }
  function assert(condition,label){if(!condition)throw new Error('检查失败：'+label);return label;}
  // 通过显式 review 查询参数开放隔离检查入口，调用正常玩家逻辑。
  function installReview(){if(!new URLSearchParams(location.search).has('review'))return;
    // 旧版动作回归使用独立的三只成年巨兽，正式游戏始终保留完整种群。
    function legacyFixture(){for(const creature of beasts.slice(3)){creature.state='dead';creature.hp=0;creature.trophy=false;creature.delivered=true;creature.root.visible=false;creature.ring.visible=creature.zone.visible=false;}}
    function resetFounders(){legacyFixture();for(const creature of beasts.slice(0,3)){beast=creature;resetBeast();}}
    function hitLeg(index,count){for(let i=0;i<count;i++){beast.root.updateMatrixWorld(true);const foot=point(beast.legs[index].foot),near=foot.clone().add(v3(index%2?1.3:-1.3,0,0).applyAxisAngle(UP,beast.root.rotation.y));teleport(near.x,near.z);attackCooldown=0;stamina=100;attack();}}
    function mountTail(){const side=beast.root.position.clone().add(v3(3.6,0,0).applyAxisAngle(UP,beast.root.rotation.y));teleport(side.x,side.z);stamina=100;interact();climbAngle=-.6;climbZ=-7.2;placeOnBeast();}
    function moveToPart(part){const side=beast.root.position.clone().add(v3(3.6,0,0).applyAxisAngle(UP,beast.root.rotation.y));teleport(side.x,side.z);stamina=100;interact();if(!attached)return false;
      beast.root.updateMatrixWorld(true);const zCenter=beast.torso.worldToLocal(point(part.node)).z;
      for(let z=Math.max(beast.species.climbMin,zCenter-2.0);z<=Math.min(beast.species.climbMax,zCenter+3.0);z+=.22)for(let angle=-PI;angle<=PI;angle+=.13){if(sampleClimbSurface(z,angle).parent===part.node){climbZ=z;climbAngle=angle;placeOnBeast();return true;}}
      return false;}
    function gatherBrokenPart(part){for(let i=0;i<24&&!part.drop?.bounds;i++)updateSpecialDrops(.08);const drop=part.drop;if(!drop?.bounds)return false;const center=drop.bounds.getCenter(v3());teleport(center.x,center.z);if(nearbyTail()!==drop)return false;interact();return !part.drop;}
    function prepareEncounter(){detach(false);resetFounders();
      const rock=beasts[0],horn=beasts[1];rock.root.position.copy(ground(22,26));horn.root.position.copy(ground(36,26));rock.root.rotation.y=PI/2;horn.root.rotation.y=-PI/2;rock.attackDelay=horn.attackDelay=0;beast=rock;return {rock,horn};}
    function ecologyStep(dt){const prior=beast;updatePlants(dt);updateWildlife(dt);for(const creature of beasts){beast=creature;updateBeast(dt);}updateSpecialDrops(dt);beast=prior;}
    function preparePredation(){detach(false);beast=beasts[2];resetBeast();for(const animal of world.wildlife)resetWildlife(animal);teleport(-155,-150);beast.hunger=83;beast.energy=85;
      const prey=world.wildlife.filter(animal=>animal.alive).sort((a,b)=>distance(a.root.position,beast.root.position)-distance(b.root.position,beast.root.position))[0];beast.root.position.copy(ground(prey.root.position.x,prey.root.position.z-6));beast.root.rotation.y=0;beast.preyTarget=prey;beast.attackDelay=0;return prey;}
    function showFeeding(){const prey=preparePredation();updateBeast(.05);beast.timer=.01;updateBeast(.05);for(let i=0;i<48;i++)updateBeast(.1);showBeastFromSide(12,1,13);toastTimer=0;}
    function showBeastFromSide(x,z,distance){const side=beast.root.position.clone().add(v3(x,0,z).applyAxisAngle(UP,beast.root.rotation.y));teleport(side.x,side.z);yaw=Math.atan2(beast.root.position.x-side.x,beast.root.position.z-side.z);pitch=.36;zoom=distance;updateCamera(1,true);}
    window.huntReview={
    freeze:()=>cancelAnimationFrame(animationId),
    petFixture:()=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');Object.assign(materials,{plantFeed:24,copper:4,sleepHerb:2,sinew:1,meatFeed:8});updateHud();},
    petGatherFixture:kind=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');const safe=pos=>distance(pos,camp)>10&&beasts.every(a=>distance(a.root.position,pos)>10)&&world.wildlife.every(a=>distance(a.root.position,pos)>4);const site=kind==='herb'?world.herbs.find(h=>!h.taken&&safe(h.point)):world.foodSites.find(f=>f.richness>.3&&safe(f.position));if(!site)throw new Error('无合适采集点');const pos=site.point||site.position;teleport(pos.x,pos.z);beast=selectBeast();updateHud();},
    petView:()=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');if(ridingBeast)placeRider();updateCamera(1,true);updateLight();renderScene();},
    petSnapshot:()=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');return {menu,tool,materials:{...materials},position:hunter.root.position.toArray(),riding:entityId(ridingBeast),beasts:beasts.map(a=>({id:a.id,species:a.species.id,hp:a.hp,maxHp:a.maxHp,state:a.state,tame:captureTame(a),wounds:a.wounds.length,position:a.root.position.toArray(),saddle:a.saddleVisual.visible,mark:a.petMark.visible,gestation:a.gestation})),prey:world.wildlife.map(a=>({alive:a.alive,tame:captureTame(a),position:a.root.position.toArray(),mark:a.petMark.visible})),seat:ridingBeast?point(ridingBeast.riderAnchor).toArray():null};},
    petApproach:(id,small=false)=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');const animal=small?world.wildlife[id]:beasts.find(a=>a.id===id);if(!animal)throw new Error('生物不存在');const p=animal.root.position.clone().add(v3(small?1.8:-4.5,0,0));teleport(p.x,p.z);beast=selectBeast();updateCamera(1,true);updateHud();},
    petTimers:seconds=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');updateTameTimers(seconds);if(menu==='pets')refreshPetPanel();},
    petFollowFixture:id=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');const a=beasts.find(c=>c.id===id),p=a.root.position;teleport(p.x,p.z+16);yaw=0;beast=a;},
    petAiStep:(id,steps=30)=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');const prior=beast,a=beasts.find(c=>c.id===id);for(let i=0;i<steps;i++){beast=a;updateBeast(.1);}beast=prior;updateHud();},
    petGuardFixture:id=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');const pet=beasts.find(a=>a.id===id),enemy=beasts.find(a=>!owned(a)&&a.species.id==='horn'&&!young(a));pet.root.position.copy(ground(camp.x-8,camp.z-5));pet.root.rotation.y=0;pet.state='roaming';pet.attackDelay=0;pet.hunger=5;enemy.root.position.copy(ground(camp.x-8,camp.z+5));enemy.root.rotation.y=PI;enemy.playerAggro=10;teleport(camp.x-7,camp.z+1);beast=pet;return enemy.id;},
    petPreyFixture:()=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');const prey=world.wildlife.find(a=>a.alive&&!owned(a)),index=world.wildlife.indexOf(prey);prey.root.position.copy(ground(camp.x-14,camp.z+14));teleport(prey.root.position.x+1.7,prey.root.position.z);beast=selectBeast();updateHud();return index;},
    petBreedingFixture:id=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');const a=beasts.find(c=>c.id===id),b=beasts.find(c=>c.species===a.species&&c.sex!==a.sex&&!young(c)&&living(c));for(const c of [a,b]){c.tame.owned=true;c.tame.bond=100;c.tame.command='stay';c.tame.name=c.species.name;c.hunger=8;c.energy=90;c.breedCooldown=0;c.state='resting';c.rival=c.retaliate=null;refreshPetVisual(c);}a.root.position.copy(ground(camp.x-9,camp.z+9));b.root.position.copy(ground(camp.x-9,camp.z-3));teleport(camp.x+10,camp.z);updatePopulation(.1);updatePopulation(GESTATION_SECONDS+.1);return beasts.filter(c=>owned(c)&&c.species===a.species).map(c=>c.id);},
    factoryFixture:()=>{if(!reviewParams.has('factoryReview'))throw new Error('工厂检查入口无效');for(const name of ['copperAge','ironAge','weaponBench','gunBench','copperFurnace','ironFurnace','steamEngine','steamPress','industrialAssembly','industrialGenerator'])equipment[name]=true;Object.assign(materials,{copper:6,ironIngot:40,copperIngot:40,steel:30,coal:14,beltKit:20,pipeKit:20,cableKit:20});applyEquipment();const dirs=[[0,1],[-1,0],[0,-1],[1,0]],valid=(x,z)=>!V.protectedGround(x*4,z*4)&&!V.wetGround(x*4,z*4)&&V.excavatedDepth(x*4,z*4)<1;for(const vein of world.mining.veins){if(!vein.ores.some(o=>o.type==='copper'))continue;const gx=Math.round(vein.x/4),gz=Math.round(vein.z/4);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const x=gx+dx,z=gz+dz;if(Math.hypot(x*4-vein.x,z*4-vein.z)>5.6)continue;for(let dir=0;dir<4;dir++){const [a,b]=dirs[dir],[c,d]=dirs[(dir+1)%4],line=Array.from({length:6},(_,i)=>[x+i*a,z+i*b]),boiler=[x+c,z+d],generator=[x+4*a+c,z+4*b+d],points=[...line,boiler,generator];if(!points.every(point=>valid(...point)))continue;const [cx,cz]=line[2];teleport(cx*4,cz*4);yaw=.35;pitch=.3;updateCamera(1,true);updateHud();return {line,boiler,generator,dir,veinId:vein.id};}}}throw new Error('找不到连续工厂格点');},
    factorySnapshot:()=>{if(!reviewParams.has('factoryReview'))throw new Error('工厂检查入口无效');return {factory:factory.capture(),materials:{...materials},visuals:factory.visuals.size,oreStates:world.mining.ores.map(o=>({id:o.id,type:o.type,mined:o.mined})),veins:world.mining.veins.map(v=>({id:v.id,depth:V.excavatedDepth(v.x,v.z)})),status:[...factory.cells.values()].map(c=>({x:c.x,z:c.z,status:c.structure?.status||'',energy:c.pipe?factory.availableEnergy(c,c.pipe):0}))};},
    factoryStep:(steps=1)=>{if(!reviewParams.has('factoryReview'))throw new Error('工厂检查入口无效');for(let i=0;i<Math.min(150,steps);i++)factory.step();factory.updateVisuals();if(menu==='factory')factory.refreshUI();},
    factoryView:()=>{if(!reviewParams.has('factoryReview'))throw new Error('工厂检查入口无效');const nodes=[...factory.cells.values()].filter(c=>c.structure),center=v3(nodes.reduce((s,c)=>s+c.x*4,0)/nodes.length,nodes.reduce((s,c)=>s+c.y,0)/nodes.length,nodes.reduce((s,c)=>s+c.z*4,0)/nodes.length);camera.position.copy(center).add(v3(18,17,-11));camera.lookAt(center);updateLight();renderScene();},
    factoryResume:()=>{if(!reviewParams.has('factoryReview'))throw new Error('工厂检查入口无效');prev=performance.now();animationId=requestAnimationFrame(frame);},
    craftSnapshot:()=>{if(!reviewParams.has('craftReview'))throw new Error('制作检查入口无效');return {materials:{...materials},equipment:{...equipment},tool,stations:[world.weaponBench.visible,world.gunBench.visible],sulfur:world.mining.ores.filter(o=>o.type==='sulfur').map(o=>({id:o.id,x:o.x,z:o.z,depth:o.depth,visible:o.visual.visible,mined:o.mined})),beastHp:beasts[0].hp,wounds:beasts[0].wounds.length,shot:shotTrace.visible};},
    craftFixture:()=>{if(!reviewParams.has('craftReview'))throw new Error('制作检查入口无效');materials.iron+=24;materials.copper+=20;refreshWorkshop();},
    techSnapshot:()=>{if(!reviewParams.has('techReview'))throw new Error('科技树检查入口无效');return {age:currentEra(),materials:{...materials},equipment:{...equipment},tool,models:Object.keys(toolNames).filter(name=>hunter[modelKey(name)].visible),machines:Object.fromEntries(Object.entries(world.techMachines).map(([key,machine])=>[key,machine.visible])),coal:world.mining.ores.filter(o=>o.type==='coal').map(o=>({id:o.id,depth:o.depth,mined:o.mined,visible:o.visual.visible})),hp:beasts[0].hp,wounds:beasts[0].wounds.length,desktopAttackHeld};},
    techMelee:()=>{if(!reviewParams.has('techReview'))throw new Error('科技树检查入口无效');beast=beasts[0];beast.root.updateMatrixWorld(true);const foot=point(beast.legs[0].foot);teleport(foot.x+1.3,foot.z);attackCooldown=0;stamina=100;updateCamera(1,true);updateHud();},
    craftAim:(miss=false)=>{if(!reviewParams.has('craftReview'))throw new Error('制作检查入口无效');teleport(camp.x-8,camp.z-7);beast=beasts[0];beast.root.position.copy(ground(camp.x-8,camp.z+7));beast.root.rotation.y=0;beast.root.updateMatrixWorld(true);const target=beast.torso.localToWorld(v3(0,beast.species.bodyY-.45,0)),origin=hunter.root.position.clone().add(v3(-.78,1.6,0)),direction=target.sub(origin);yaw=miss?PI:Math.atan2(direction.x,direction.z);pitch=miss?0:clamp(-Math.atan2(direction.y,Math.hypot(direction.x,direction.z)),-.24,1.13);attackCooldown=0;shake=0;animateHunter(0,.05,false);updateCamera(1,true);updateHud();updateLight();renderScene();},
    weaponPose:(angle=.15,night=false)=>{if(!reviewParams.has('weaponReview'))throw new Error('武器外观检查入口无效');teleport(camp.x+1,camp.z+5);hunter.model.rotation.y=0;yaw=angle;pitch=.22;zoom=5.5;timeOfDay=night?23:15.4;attackAnimation=0;animateHunter(0,.05,false);updateCamera(1,true);updateLight();updateHud();renderScene();},
    weaponSnapshot:()=>{if(!reviewParams.has('weaponReview'))throw new Error('武器外观检查入口无效');hunter.root.updateMatrixWorld(true);const local=pos=>hunter.model.worldToLocal(pos).toArray(),grip=local(hunter.grip.getWorldPosition(v3())),handle=local(hunter.blade.getWorldPosition(v3())),tip=local(hunter.blade.localToWorld(v3(0,1.52,0)));return {tool,grip,handle,tip,bladeVisible:hunter.blade.visible,pickVisible:hunter.pickaxe.visible,arm:hunter.ra.rotation.toArray().slice(0,3),attackAnimation};},
    weaponStep:steps=>{if(!reviewParams.has('weaponReview'))throw new Error('武器外观检查入口无效');for(let i=0;i<steps;i++)update(.05);updateCamera(1,true);updateLight();renderScene();},
    chunkSnapshot:()=>{if(!reviewParams.has('chunkReview'))throw new Error('区块检查入口无效');return {...V.chunkSnapshot(world),position:hunter.root.position.toArray(),cave:V.caveGeometryStats(world),seed:V.currentSeed(),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};},
    chunkPosition:(x,z)=>{if(!reviewParams.has('chunkReview'))throw new Error('区块检查入口无效');teleport(x,z);yaw=.1;pitch=.24;updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    touchSnapshot:()=>{if(!reviewParams.has('mobileReview'))throw new Error('触屏检查入口无效');return {controlMode,menu,position:hunter.root.position.toArray(),yaw,pitch,zoom,input:touchMove.toArray(),running:touchRunning,attacking:attackPointer!==null,viewPointers:viewPointers.size,dodge,vertical,attached,climbZ,climbAngle,tool,miningMode,stamina,hp,medicine,rope:ropeClimb,lock:Boolean(document.pointerLockElement),pixelRatio:renderer.getPixelRatio(),shadows:renderer.shadowMap.enabled,aspect:camera.aspect};},
    touchStep:(steps=20,render=true)=>{if(!reviewParams.has('mobileReview'))throw new Error('触屏检查入口无效');for(let i=0;i<steps&&menu==='play';i++)update(.05);if(render){updateLight();renderScene();}},
    touchHurt:()=>{if(!reviewParams.has('mobileReview'))throw new Error('触屏检查入口无效');hurt(22);updateHud();},
    naturalSnapshot:()=>({position:hunter.root.position.toArray(),tool,mode:miningMode,hp,currentCavern:playerCave()?.natural??null,habitats:world.mining.caverns.map(room=>({id:room.id,name:room.name,kind:room.kind,source:room.sourceVein,stack:room.stack??null,floor:room.floor,center:V.cellBounds(room.center),discovered:room.discovered,cells:room.cells.map(record=>({id:record.id,...V.cellBounds(record.id),floor:record.floor,fluid:record.fluid||null,ceiling:record.floor+record.ceilingHeight}))})),knownCells:V.knownNaturalCells(world),rare:world.mining.ores.filter(ore=>ore.cavern!==undefined).map(ore=>({id:ore.id,type:ore.type,x:ore.x,y:ore.y,z:ore.z,cavern:ore.cavern,mined:ore.mined,visible:ore.visual.visible})),animals:world.mining.caveAnimals.map(animal=>({id:animal.id,type:animal.type,cavern:animal.cavern,position:animal.root.position.toArray(),state:animal.state,hp:animal.hp,alive:animal.alive,looted:animal.looted,visible:animal.root.visible})),materials:{...materials},equipment:{...equipment},mining:V.captureMining(world),light:world.mining.caveLight.distance,fluid:playerFluid(),wet:inWater(),underRoof:underRoof()}),
    caveStep:(steps=20)=>{if(!reviewParams.has('caveReview'))throw new Error('天然洞穴检查入口无效');for(let i=0;i<steps;i++){updateHunter(.05);updateCaveAnimals(.05);}attackCooldown=attackAnimation=0;beast=selectBeast();updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    positionBiomeCell:(id,fluid=null)=>{if(!reviewParams.has('biomeReview'))throw new Error('群系检查入口无效');const room=world.mining.caverns[id],mining=V.captureMining(world);mining.caverns[id]=true;V.restoreMining(world,mining);const cell=room.cells.find(c=>(c.fluid||null)===fluid);if(!cell)throw new Error('没有对应洞穴地面');const b=V.cellBounds(cell.id);teleport(b.cx,b.cz,cell.floor+.025);yaw=0;pitch=.12;lavaBurnCooldown=.8;updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    positionLayerReview:(id,column)=>{if(!reviewParams.has('layerReview'))throw new Error('多层洞穴检查入口无效');const room=world.mining.caverns[id],record=room.cells.find(c=>c.id===column);if(!record)throw new Error('该洞层不包含此列');if(!room.discovered){if(room.stack!==undefined)throw new Error('深层洞室必须实际挖通');const data=V.captureMining(world);data.caverns[id]=true;V.restoreMining(world,data);}const b=V.cellBounds(column);teleport(b.cx,b.cz,record.floor+.025);yaw=0;pitch=.12;updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    shaftSnapshot:()=>{const pos=hunter.root.position;return {position:pos.toArray(),mode:miningMode,tool,cell:playerCave(),up:V.shaftTravel(pos,1),down:V.shaftTravel(pos,-1),rope:ropeClimb,shafts:V.knownShafts(),geometry:V.caveGeometryStats(world).vertices};},
    positionCaveTarget:(type,id)=>{if(!reviewParams.has('caveReview'))throw new Error('天然洞穴检查入口无效');const target=type==='ore'?world.mining.ores[id]:world.mining.caveAnimals[id],pos=type==='ore'?v3(target.x,target.y,target.z):target.root.position;if(!world.mining.caverns[target.cavern]?.discovered)throw new Error('先挖通天然洞穴');const cell=V.caveCell(pos.x,pos.z,pos.y);let placed=false;for(let i=0;i<8;i++){const a=i*PI/4,x=pos.x-Math.sin(a)*1.4,z=pos.z-Math.cos(a)*1.4,next=V.caveCell(x,z,cell.floor+.025);if(!next||next.openTop||Math.abs(next.floor-cell.floor)>.8||!caveLine(v3(x,next.floor+.025,z),pos))continue;teleport(x,z,next.floor+.025);yaw=a;pitch=.12;placed=true;break;}if(!placed){teleport(pos.x,pos.z,cell.floor+.025);yaw=0;pitch=.12;}beast=selectBeast();updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    tunnelSnapshot:()=>{const data=V.captureMining(world),pos=hunter.root.position;return {position:pos.toArray(),mode:miningMode,tool,underRoof:underRoof(),camera:camera.position.toArray(),cameraInTunnel:Boolean(V.tunnelAt(camera.position.x,camera.position.z,camera.position.y-.8)),light:world.mining.caveLight.visible,firstPerson:viewTools.visible,ceiling:Number.isFinite(V.tunnelCeiling(pos.x,pos.z,pos.y))?V.tunnelCeiling(pos.x,pos.z,pos.y):null,floor:groundLevel(pos.x,pos.z),surface:height(pos.x,pos.z),plan:V.tunnelPlan(pos,yaw),cells:data.tunnels.map(([id,floor])=>{const bounds=V.cellBounds(id),cell=V.tunnelAt(bounds.cx,bounds.cz,floor+.025);return {id,floor,x:bounds.cx,z:bounds.cz,openTop:cell.openTop,surface:height(bounds.cx,bounds.cz)};}),progress:data.progress,geometryVertices:V.caveGeometryStats(world).vertices,relief:V.caveGeometryStats(world).relief,openCells:world.mining.openCells.size,sideOres:world.mining.ores.slice(world.mining.baseOreCount).map(ore=>({id:ore.id,type:ore.type,x:ore.x,z:ore.z,y:ore.y,visible:ore.visual.visible,mined:ore.mined})),mining:data,materials:{...materials}};},
    tunnelAim:(angle,look=.15)=>{if(!reviewParams.has('tunnelReview'))throw new Error('矿洞检查需要隔离入口');cancelAnimationFrame(animationId);yaw=angle;pitch=look;updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    miningSnapshot:()=>({maxDepth:V.MAX_DIG_DEPTH,rope:ropeClimb,seed:V.currentSeed(),tool,position:hunter.root.position.toArray(),height:height(hunter.root.position.x,hunter.root.position.z),depth:V.excavatedDepth(hunter.root.position.x,hunter.root.position.z),wet:inWater(),materials:{...materials},equipment:{...equipment},target:pickTarget().toArray(),veins:world.mining.veins.map(vein=>({x:vein.x,z:vein.z,depth:V.excavatedDepth(vein.x,vein.z),terrainY:height(vein.x,vein.z),meshY:V.loadedTerrainY(world,vein.x,vein.z),ores:vein.ores.map(ore=>({id:ore.id,type:ore.type,y:ore.y,depth:ore.depth,hits:ore.hits,mined:ore.mined,visible:ore.visual.visible}))})),mining:V.captureMining(world),menu}),
    positionMiningVein:i=>{if(!reviewParams.has('miningReview'))throw new Error('采矿检查需要隔离入口');cancelAnimationFrame(animationId);const vein=world.mining.veins[i];teleport(vein.x,vein.z);yaw=0;pitch=1.05;zoom=5.8;beast=selectBeast();updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    miningStep:(steps=24,render=true)=>{if(!reviewParams.has('miningReview'))throw new Error('采矿检查需要隔离入口');for(let i=0;i<steps;i++)updateHunter(.05);attackCooldown=attackAnimation=0;beast=selectBeast();updateCamera(1,true);updateMiningAim();updateHud();updateLight();if(render)renderScene();},
    miningCamp:()=>{if(!reviewParams.has('miningReview'))throw new Error('采矿检查需要隔离入口');teleport(camp.x+1,camp.z+5);beast=selectBeast();updateCamera(1,true);updateHud();},
    mapSnapshot:()=>{const terrain=[],counts=Object.fromEntries(Object.keys(V.biomes).map(id=>[id,0]));for(let z=-168;z<=168;z+=8)for(let x=-168;x<=168;x+=8){const h=height(x,z),biome=V.biomeAt(x,z,h);counts[biome]++;terrain.push([Math.round(h*1000),biome]);}return {seed:V.currentSeed(),camp:{...camp},lake:{...V.lake},ruins:{...ruins},terrain,counts,obstacles:world.obstacles.map(o=>({...o})),herbs:world.herbs.map(h=>h.point.toArray()),food:world.foodSites.map(f=>({position:f.position.toArray(),type:f.type,biome:f.biome,regeneration:f.regeneration})),wildlife:world.wildlife.map(prey=>prey.home.toArray()),habitats:world.habitats.map(h=>({id:h.species.id,home:[...h.species.home],rest:[...h.species.rest],homeBiome:V.biomeAt(...h.species.home),restBiome:V.biomeAt(...h.species.rest),route:h.species.route.map(q=>[...q])})),creatures:beasts.map(c=>({id:c.species.id,position:c.root.position.toArray()})),hunter:hunter.root.position.toArray()};},
    regenerateMap:seed=>{if(!reviewParams.has('mapReview')||!validSeed(seed))throw new Error('随机地图检查入口无效');cancelAnimationFrame(animationId);resetWorld(seed);},
    showBiome:(id)=>{if(!reviewParams.has('mapReview'))throw new Error('随机地图检查入口无效');cancelAnimationFrame(animationId);started=true;menu='play';show('start',false);show('hud',true);let location;const species={rock:speciesList[0],grass:speciesList[1],wetland:speciesList[2]}[id];if(species){location=ground(...species.home);}else{for(let z=-120;z<=120&&!location;z+=8)for(let x=-120;x<=120;x+=8)if(V.biomeAt(x,z)===id&&height(x,z)>3){location=ground(x,z);break;}}if(!location)return;teleport(location.x+10,location.z-15);beast=selectBeast();const center=location.clone();camera.position.copy(ground(center.x+22,center.z-30,12));camera.lookAt(center.add(v3(0,2.5,0)));updateHud();updateLight();renderScene();},
    worldSnapshot:()=>captureWorld(),
    prepareSave:()=>{if(!reviewParams.has('saveReview'))throw new Error('存档检查需要隔离入口');cancelAnimationFrame(animationId);silentEcology=true;
      const rock=beasts[0],rockMother=beasts[3],horn=beasts[1],hornMother=beasts[5],croc=beasts[2],crocMother=beasts[7];
      // 使用正常伤害、断裂、采集和交付逻辑构造有实际生态历史的世界。
      beast=rock;mountTail();for(let i=0;i<TAIL_BREAK_HITS;i++){stamina=100;attackCooldown=0;attack();}for(let i=0;i<40&&!rock.tailSettled;i++)updateDetachedTail(.1);damageBeast(rock.hp);teleport(rock.defeatPos.x+5,rock.defeatPos.z);interact();teleport(1,-43);interact();assert(rock.delivered&&rock.activeTailDrop,'保留已交付岩脊及其未采集断尾');
      beast=rockMother;hitLeg(0,LEG_BREAK_HITS);rockMother.hunger=79;rockMother.energy=32;leaveTrack();
      beast=horn;const part=horn.parts[0];for(let i=0;i<part.threshold;i++){const contact={parent:part.node,point:point(part.node),normal:v3(1,0,0)};damageBeast(1,registerCut(contact),true);}assert(part.broken&&part.drop,'峰角断角和创伤实体');
      teleport(-155,-150);horn.root.position.copy(ground(84,-24));hornMother.root.position.copy(ground(96,-24));for(const parent of [horn,hornMother]){parent.hp=parent.maxHp;parent.hunger=24;parent.energy=91;parent.state='resting';parent.playerAggro=0;parent.breedCooldown=0;parent.gestation=null;parent.rival=null;parent.guarding=null;}
      updatePopulation(.1);assert(hornMother.gestation===GESTATION_SECONDS,'当前种群受孕');updatePopulation(GESTATION_SECONDS+.1);const newborn=beasts.find(creature=>!creature.founder);assert(newborn&&newborn.mother===hornMother,'新一代个体出生');updatePopulation(12);
      croc.gestation=null;crocMother.gestation=16.5;crocMother.breedCooldown=0;crocMother.hunger=32;crocMother.energy=76;crocMother.state='resting';newborn.mother=hornMother;
      beast=croc;const prey=world.wildlife[0];croc.hunger=85;strikeWildlife({type:'circle',origin:prey.root.position.clone(),radius:.5},40);assert(!prey.alive&&prey.foodOwner===croc,'真实山羚尸体及进食归属');prey.respawn=38;world.foodSites[0].richness=.23;updatePlants(.1);
      const herb=world.herbs[0];teleport(herb.point.x,herb.point.z);interact();assert(herb.taken,'药草已采集');teleport(hornMother.root.position.x,hornMother.root.position.z);discoverHabitats();
      teleport(1,-43);materials.bone=2;materials.sinew=1;assert(craftGear('blade')&&craftGear('harness'),'装备制作及材料消耗');
      hp=74;stamina=62;medicine=3;timeOfDay=19.25;teleport(31,50);yaw=.56;pitch=.37;zoom=9;beast=selectBeast();updateCamera(1,true);setMenu('pause');silentEcology=false;return captureWorld();},
    saveTick:()=>{if(!reviewParams.has('saveReview'))throw new Error('存档检查需要隔离入口');timeOfDay+=.25;world.foodSites[0].richness=.17;return captureWorld();},
    continueSavedEcology:()=>{cancelAnimationFrame(animationId);const born=beasts.find(creature=>!creature.founder),mother=born.mother,age=born.maturity;updatePopulation(5);assert(born.maturity>age&&born.mother===mother,'读取后的幼崽继续成长');const prior=world.foodSites[0].richness;updatePlants(2);assert(world.foodSites[0].richness>prior,'读取后的植物资源继续再生');const dead=beasts.find(creature=>creature.delivered);assert(dead&&!living(dead),'读取后死亡个体未复活');const drop=dead.activeTailDrop,before=materials.bone;assert(drop&&drop.bounds&&harvestTail(drop)&&!harvestTail(drop)&&materials.bone===before+1,'读取后的断尾仍可采集且只能领取一次');return ['读取后的幼崽继续成长','读取后的植物资源继续再生','读取后死亡个体未复活','读取后的断尾仍可采集且只能领取一次'];},
    snapshot:()=>({hp,stamina,medicine,trophies,beastHp:beast.hp,beastState:beast.state,species:beast.species.id,attack:attackType(),attached,position:hunter.root.position.toArray(),beastPosition:beast.root.position.toArray(),wounds:beast.wounds.length,injury:injuryProfile(),balanceStrain:beast.balanceStrain,tailSevered:beast.tailSevered,tailSettled:beast.tailSettled,brokenLegs:[...beast.brokenLegs],collapsePose:beast.collapsePose,restPose:beast.restPose,hunger:beast.hunger,energy:beast.energy,retreating:beast.retreating,materials:{...materials},equipment:{...equipment},partDrops:partDrops.length,habitats:world.habitats.map(h=>({name:h.species.habitat,discovered:h.discovered})),wildlife:world.wildlife.filter(p=>p.alive).length,creatures:beasts.map(b=>({name:b.species.name,id:b.species.id,hp:b.hp,state:b.state,position:b.root.position.toArray(),broken:b.parts.filter(part=>part.broken).length,rival:b.rival?.species.id||null,wounds:b.wounds.length,lastKiller:b.lastKiller,hunger:b.hunger,energy:b.energy})),menu}),
    start:()=>{started=true;menu='play';show('start',false);show('hud',true);updateCamera(1,true);updateHud();},
    populationTrace:(seconds=180)=>{cancelAnimationFrame(animationId);teleport(-155,-150);silentEcology=true;const trace=[];for(let step=0;step<=seconds*10;step++){if(step%300===0)trace.push({seconds:step/10,groups:speciesList.map(species=>({name:species.name,members:population(species).map(c=>({id:c.id,age:Math.round(c.maturity*100),state:c.state,hunger:Math.round(c.hunger),gestation:c.gestation===null?null:Math.round(c.gestation),position:c.root.position.toArray().map(Math.round)}))}))});ecologyStep(.1);updatePopulation(.1);}silentEcology=false;return trace;},
    populationView:()=>{cancelAnimationFrame(animationId);beast=beasts[0];const members=population(beast.species);const center=members.reduce((p,c)=>p.add(c.root.position),v3()).divideScalar(members.length);teleport(center.x-8,center.z+19);camera.position.copy(ground(center.x-12,center.z+32,13));camera.lookAt(center.add(v3(0,3,0)));discoverHabitats();updateHud();updateLight();renderScene();},
    ecologyTrace:(seconds=120)=>{cancelAnimationFrame(animationId);detach(false);resetFounders();teleport(-155,-150);silentEcology=true;const trace=[];
      for(let step=0;step<=seconds*10;step++){if(step%100===0)trace.push({time:step/10,creatures:beasts.map(b=>({name:b.species.name,hp:b.hp,state:b.state,rival:b.rival?.species.id||null,patrol:b.patrol,position:b.root.position.toArray(),wounds:b.wounds.length}))});ecologyStep(.1);}silentEcology=false;return trace;},
    position:(mode)=>{if(mode==='beast'){resetFounders();beast=beasts[0];const v=beast.root.position.clone().add(v3(3.85,0,0).applyAxisAngle(UP,beast.root.rotation.y));teleport(v.x,v.z);yaw=beast.root.rotation.y-1.1;pitch=.22;zoom=12;updateCamera(1,true);}else if(mode==='climb'){attach();climbAngle=.25;climbZ=1.67;placeOnBeast();for(let i=0;i<3;i++){stamina=100;attackCooldown=0;attack();}climbZ=-1.2;climbAngle=-.30;placeOnBeast();yaw=beast.root.rotation.y+.4;pitch=.62;zoom=11;updateCamera(1,true);}
      else if(mode==='tailBreak'){detach(false);resetBeast();mountTail();for(let i=0;i<TAIL_BREAK_HITS;i++){stamina=100;attackCooldown=0;attack();}for(let i=0;i<20;i++)updateDetachedTail(.08);showBeastFromSide(6,-6,11);}
      else if(mode==='workshop'){const tail=partDrops[0];if(tail?.bounds){const center=tail.bounds.getCenter(v3());teleport(center.x,center.z);interact();}teleport(1,-43);interact();}
      else if(mode==='collapse'){resetBeast();hitLeg(0,LEG_BREAK_HITS);hitLeg(1,LEG_BREAK_HITS);for(let i=0;i<10;i++)updateBeast(.1);showBeastFromSide(6,1.5,11);}
      else if(mode==='horn'){detach(false);beast=beasts.find(item=>item.species.id==='horn');resetBeast();showBeastFromSide(8,-1,15);toastTimer=0;}
      else if(mode==='croc'){detach(false);beast=beasts.find(item=>item.species.id==='croc');resetBeast();showBeastFromSide(9,-2,12);toastTimer=0;}
      else if(mode==='rival'){prepareEncounter();teleport(29,12);yaw=0;pitch=.29;zoom=12;for(let i=0;i<55;i++)ecologyStep(.08);beast=selectBeast();updateCamera(1,true);toastTimer=0;}
      else if(mode==='feeding'){showFeeding();}
      else if(mode==='grazing'){beast=beasts[1];resetBeast();const site=world.foodSites.find(f=>f.type==='graze'&&distance(f.position,beast.root.position)<10);site.richness=1;beast.root.position.copy(ground(site.position.x-4,site.position.z));beast.root.rotation.y=PI/2;beast.hunger=76;teleport(-155,-150);for(let i=0;i<12;i++)updateBeast(.1);showBeastFromSide(7.5,-1,11);toastTimer=0;}
      else if(mode==='resting'){beast=beasts[0];resetBeast();beast.root.position.copy(ground(...beast.species.rest));beast.hunger=22;beast.energy=20;teleport(-155,-150);for(let i=0;i<14;i++)updateBeast(.1);showBeastFromSide(8,-1,11);toastTimer=0;}
      updateHud();},
    verify:()=>{cancelAnimationFrame(animationId);resetFounders();beast=beasts[0];const results=[];const check=(x,n)=>results.push(assert(x,n));
      check(world.herbs.length>20&&beast.hp===360,'山谷、采集物、巨兽正常生成');check(height(0,-48)>3&&height(V.lake.x,V.lake.z)<0,'营地、水域与地形');
      teleport(1,-43);const initial=hunter.root.position.clone();keys.add('KeyW');updateHunter(.1);keys.clear();check(distance(initial,hunter.root.position)>.3,'实际移动入口');
      const v=beast.root.position.clone().add(v3(3.6,0,0).applyAxisAngle(UP,beast.root.rotation.y));teleport(v.x,v.z);check(canClimb(),'近身攀登范围');interact();check(attached&&stamina<100,'攀登实体与耐力');
      climbAngle=.25;climbZ=6.8;const headContact=placeOnBeast();check(headContact.parent===beast.head,'头颈实际网格可攀爬');attackCooldown=0;stamina=100;attack();check(beast.wounds.length===1&&beast.wounds[0].parent===beast.head,'头颈任意位置割伤');
      climbAngle=-.6;climbZ=-7.2;const tailContact=placeOnBeast();check(tailContact.parent===beast.tail,'尾部实际网格可攀爬');attackCooldown=0;stamina=100;attack();check(beast.wounds.length===2&&beast.wounds[1].parent===beast.tail,'尾部任意位置割伤');
      climbAngle=PI;climbZ=.4;const bellyContact=placeOnBeast();check(bellyContact.parent===beast.torso&&bellyContact.normal.y<0,'腹部可绕行并贴附');
      climbAngle=.49;climbZ=1.67;const torsoContact=placeOnBeast();check(torsoContact.parent===beast.torso,'任意岩甲位置贴附');for(let i=0;i<3;i++){stamina=100;attackCooldown=0;attack();}const wound=beast.wounds[2];check(beast.wounds.length===3&&wound.hits===3&&wound.visual.visible&&beast.hp===258&&beast.state==='staggered','连续攻击同一伤口加深伤害并失衡');
      const oldWoundWorld=point(wound.visual);beast.root.position.x+=2;beast.root.updateMatrixWorld(true);check(point(wound.visual).distanceTo(oldWoundWorld)>1.9,'割痕跟随巨兽骨架');beast.root.position.x-=2;placeOnBeast();
      beast.state='pursuing';beast.attackDelay=0;updateBeast(.01);const injured=injuryProfile();check(beast.state==='telegraph'&&injured.head>0&&Math.abs(beast.timer-1.35*injured.windup)<.001&&beast.timer>1.35,'头颈伤势真实延长攻击蓄力');
      beast.timer=.01;stamina=100;updateBeast(.05);check(beast.state==='recovery'&&injured.shake<1&&stamina===100-Math.round(22*injured.shake)&&stamina>78,'躯干创伤真实降低甩动耐力损失');
      climbAngle=-.6;climbZ=-7.2;placeOnBeast();for(let i=0;i<3;i++){attackCooldown=0;stamina=100;attack();}check(injuryProfile().tail>=.8&&injuryProfile().turn<.6,'尾部多次命中累积平衡损伤');
      stamina=0;updateHunter(.05);check(!attached,'耐力耗尽脱落');
      const behind=beast.root.position.clone().addScaledVector(facing(),-5);teleport(behind.x,behind.z);beast.state='pursuing';beast.attackDelay=100;beast.balanceStrain=0;const previousYaw=beast.root.rotation.y;updateBeast(.1);check(Math.abs(wrap(beast.root.rotation.y-previousYaw))<.072&&beast.balanceStrain>0,'尾伤真实降低转向速度并积累失衡压力');
      for(let step=0;step<45&&beast.state!=='staggered';step++)updateBeast(.1);check(beast.state==='staggered'&&beast.balanceStrain===0,'受伤巨兽连续转向后踉跄失衡');
      beast.state='telegraph';beast.timer=.01;beast.slam=true;const center=beast.root.position.clone().add(v3(5,0,0));teleport(center.x,center.z);hp=100;dodge=0;updateBeast(.05);check(hp===72&&beast.state==='recovery','重踏伤害与恢复动作');useMedicine();check(hp===100&&medicine===1,'治疗消耗');
      mountTail();check(attached,'可再次攀上受伤的尾部');for(let i=0;i<2;i++){attackCooldown=0;stamina=100;attack();}check(injuryProfile().tailHits===TAIL_BREAK_HITS&&beast.tailSevered&&!attached&&beast.tail.parent===world.world&&beast.stump.visible&&injuryProfile().turn===.30,'尾部真实断裂、独立模型、断口和平衡损伤');
      const looseTail=point(beast.tail);for(let i=0;i<25&&!beast.tailSettled;i++)updateDetachedTail(.08);check(beast.tailSettled&&point(beast.tail).y<looseTail.y&&distance(point(beast.tail),point(beast.stump))>2.5,'断尾在重力作用下落地并与断口分离');
      const fallenTail=point(beast.tail);beast.root.position.x+=2;beast.root.updateMatrixWorld(true);check(point(beast.tail).distanceTo(fallenTail)<.001&&sampleClimbSurface(-7.2,-.6).parent!==beast.tail,'断尾不再跟随巨兽或参与攀爬判定');beast.root.position.x-=2;
      const harvested=beast.activeTailDrop,tailCenter=harvested.bounds.getCenter(v3());teleport(tailCenter.x,tailCenter.z);check(nearbyTail()===harvested,'断尾整个地面实体处于采集范围');interact();check(!isDead()&&!beast.trophyTaken&&materials.bone===1&&materials.sinew===1&&partDrops.length===0&&!beast.tail.visible,'巨兽存活时单独采集断尾并获得两类材料');check(!harvestTail(harvested)&&materials.bone===1&&!craftGear('blade'),'断尾不可重复采集且野外不可制作');
      damageBeast(beast.hp);check(isDead()&&beast.trophy,'击杀巨兽');teleport(beast.defeatPos.x+5,beast.defeatPos.z);interact();check(beast.trophyTaken&&materials.plate===1&&materials.leg===0,'甲片采集独立于断尾材料');interact();check(materials.plate===1,'尸体不能重复领取材料');teleport(1,-43);interact();check(trophies===1&&beasts[0].delivered&&!living(beasts[0]),'交付后被猎杀个体保持死亡');beast=beasts[0];resetBeast();check(beast.maxHp===360&&beast.wounds.length===0&&injuryProfile().speed===1&&injuryProfile().turn===1&&!beast.tailSevered&&beast.tail.parent===beast.torso,'隔离检查复位成年个体以测试后续动作');
      check(menu==='workshop'&&craftGear('blade')&&equipment.blade&&materials.bone===0&&hunter.blade.scale.y>1,'营地消耗尾骨制作并装备尾骨猎刃');check(!craftGear('blade')&&materials.bone===0,'已装备的武器不能重复制作');check(craftGear('harness')&&equipment.harness&&materials.sinew===0&&hunter.harness.visible,'营地消耗尾筋制作并装备攀带');
      mountTail();check(attached,'制作后可再次攀爬');stamina=100;keys.clear();updateHunter(.2);check(Math.abs(stamina-(100-5.3*.2*.7))<.001,'攀带实际减少攀爬耐力消耗');detach(false);
      const healthyStart=beast.root.position.clone();moveBeast(healthyStart.clone().addScaledVector(facing(),10),3.1,.2);const healthyDistance=distance(healthyStart,beast.root.position);check(Math.abs(healthyDistance-.62)<.001,'健康巨兽实际移动速度');
      beast.root.updateMatrixWorld(true);const foot=point(beast.legs[0].foot),nearFoot=foot.clone().add(v3(1.5,0,0).applyAxisAngle(UP,beast.root.rotation.y));teleport(nearFoot.x,nearFoot.z);attackCooldown=0;stamina=100;attack();check(beast.hp===341&&beast.wounds.length===1,'尾骨猎刃实际增加六点地面攻击伤害');
      const legInjury=injuryProfile(),injuredStart=beast.root.position.clone();moveBeast(injuredStart.clone().addScaledVector(facing(),10),3.1,.2);const injuredDistance=distance(injuredStart,beast.root.position);check(legInjury.legs[0]>0&&legInjury.speed<1&&injuredDistance<healthyDistance&&Math.abs(injuredDistance-.62*legInjury.speed)<.001,'右前腿伤势真实降低移动速度');
      beast.gait=PI/2;animateBeast(1,true,legInjury);check(Math.abs(beast.legs[0].upper.rotation.x)<Math.abs(beast.legs[3].upper.rotation.x),'受伤腿缩短步幅产生跛行');
      hitLeg(0,LEG_BREAK_HITS-1);check(beast.brokenLegs[0]&&beast.state==='collapsed'&&injuryProfile().legHits[0]===LEG_BREAK_HITS,'一条腿五次命中触发严重损伤与跪倒');
      const collapsedStart=beast.root.position.clone();for(let i=0;i<12;i++)updateBeast(.1);check(distance(collapsedStart,beast.root.position)<.001&&beast.collapsePose>.95&&beast.torso.position.y<-1.5&&beast.state==='collapsed','巨兽停止移动、躯干下沉并保持倒地状态');
      let exposed=null;for(const x of [-3.5,3.5,-2.5,2.5])for(const z of [0,1,-1,4,-4]){if(exposed)continue;const p=beast.root.position.clone().add(v3(x,0,z).applyAxisAngle(UP,beast.root.rotation.y));teleport(p.x,p.z);if(!groundContact()&&downedContact())exposed=p;}
      check(!!exposed,'倒地躯干进入实际地面挥刀范围');teleport(exposed.x,exposed.z);const downedHp=beast.hp;attackCooldown=0;stamina=100;attack();check(beast.hp<downedHp&&beast.state==='collapsed','地面攻击实际命中倒地躯体');
      for(let step=0;step<100&&(beast.state==='collapsed'||beast.state==='recovery');step++)updateBeast(.1);check(beast.state==='pursuing'&&beast.brokenLegs[0]&&injuryProfile().speed<.7&&beast.collapsePose<.08,'倒地结束后起身仍保留严重腿伤与减速');
      hitLeg(1,LEG_BREAK_HITS);check(beast.brokenLegs[1]&&injuryProfile().disabled===2&&beast.state==='collapsed'&&beast.timer>=6.5,'第二条腿重伤触发更长时间侧翻');
      for(let i=0;i<12;i++)updateBeast(.1);check(Math.abs(beast.torso.rotation.z)>.5&&beast.torso.position.y<-2.2,'多腿重伤真实侧翻并降低躯体');
      damageBeast(beast.hp);teleport(beast.defeatPos.x+5,beast.defeatPos.z);interact();check(materials.leg===2&&materials.plate===2,'击杀后每条重伤腿单独提供腿部岩甲');teleport(1,-43);interact();check(craftGear('armor')&&equipment.armor&&hunter.armor.visible&&materials.leg===0&&materials.plate===1,'消耗对应腿甲及岩甲片制作护具');hp=100;hurt(28);check(hp===79,'岩甲护具实际降低受到的伤害');beast=beasts[0];resetBeast();
      mountTail();for(let i=0;i<TAIL_BREAK_HITS;i++){attackCooldown=0;stamina=100;attack();}for(let i=0;i<25&&!beast.tailSettled;i++)updateDetachedTail(.08);const pending=beast.activeTailDrop,oldDrop=pending.bounds.getCenter(v3());
      resetBeast();check(partDrops.includes(pending)&&pending.visual!==beast.tail&&!beast.tailSevered&&beast.tail.visible&&beast.tail.parent===beast.torso&&pending.bounds.getCenter(v3()).distanceTo(oldDrop)<.001,'未采集的断尾跨狩猎保留且新巨兽尾部独立');
      teleport(oldDrop.x,oldDrop.z);interact();check(materials.bone===1&&materials.sinew===1&&partDrops.length===0&&beast.tail.visible,'可采集上一轮断尾且新巨兽尾巴保持完整');
      const herb=world.herbs.find(h=>!h.taken);teleport(herb.point.x,herb.point.z);const old=medicine;interact();check(herb.taken&&medicine===old+1,'药草实体采集');
      const rockBeast=beasts.find(item=>item.species.id==='rock'),rockHealth=rockBeast.hp;
      check(beasts.filter(living).length===3&&beasts.every(item=>item.root.parent===world.world)&&distance(beasts[0].root.position,beasts[1].root.position)>45&&distance(beasts[0].root.position,beasts[2].root.position)>45,'三种不同巨兽同时驻留开放山谷');
      beast=beasts.find(item=>item.species.id==='horn');resetBeast();showBeastFromSide(7,0,12);check(selectBeast()===beast&&beast.parts.length===2&&beast.hp===320,'峰角独立栖息地、生命及双角骨架');
      let front=beast.root.position.clone().addScaledVector(facing(),14);teleport(front.x,front.z);hp=100;dodge=0;beast.state='pursuing';beast.attackDelay=0;updateBeast(.05);check(attackType()==='charge'&&attackShape().type==='lane'&&beast.state==='telegraph','峰角直线冲锋预警');
      beast.timer=.01;updateBeast(.05);const chargeStart=beast.root.position.clone();check(beast.state==='charging','峰角进入实体冲锋状态');for(let i=0;i<30&&beast.state==='charging';i++)updateBeast(.05);check(distance(chargeStart,beast.root.position)>8&&hp<100&&rockBeast.hp===rockHealth,'冲锋真实位移与命中，其他巨兽伤势独立');
      front=beast.root.position.clone().addScaledVector(facing(),6);teleport(front.x,front.z);hp=100;beast.state='pursuing';beast.attackDelay=0;updateBeast(.01);check(attackType()==='gore'&&attackShape().type==='sector','近距离使用兽角横扫');beast.timer=.01;updateBeast(.05);check(hp===100-Math.round(31*.75),'兽角横扫实际伤害');
      const horn=beast.parts[0];check(moveToPart(horn),'实际攀爬到峰角兽角网格');for(let i=0;i<horn.threshold;i++){stamina=100;attackCooldown=0;attack();}check(horn.broken&&!attached&&horn.node.parent===world.world&&attackShape('gore').radius<9,'兽角破坏后脱落并缩短横扫范围');check(gatherBrokenPart(horn)&&materials.horn===1&&!isDead(),'峰角存活时独立采集角片');
      damageBeast(beast.hp);teleport(beast.defeatPos.x+5,beast.defeatPos.z);interact();check(materials.hornHide===1,'峰角专属尸体材料');teleport(1,-43);interact();check(craftGear('boots')&&equipment.boots&&materials.horn===0&&materials.hornHide===0&&hunter.hornBoots.every(boot=>boot.visible),'峰角专属制作疾靴');teleport(1,-45);yaw=0;stamina=100;keys.add('KeyW');keys.add('ShiftLeft');const runStart=hunter.root.position.clone();updateHunter(.1);keys.clear();check(distance(runStart,hunter.root.position)>.96,'疾靴提升真实奔跑距离');
      beast=beasts.find(item=>item.species.id==='croc');resetBeast();showBeastFromSide(6,0,12);check(selectBeast()===beast&&beast.parts.length===2&&beast.hp===425,'棘背独立栖息地、生命及双棘板');
      front=beast.root.position.clone().addScaledVector(facing(),6);teleport(front.x,front.z);hp=100;beast.state='pursuing';beast.attackDelay=0;updateBeast(.01);check(attackType()==='bite'&&attackShape().angle<.7,'棘背正面狭窄扑咬预警');const biteStart=beast.root.position.clone();beast.timer=.01;updateBeast(.05);check(hp===100-Math.round(34*.75)&&distance(biteStart,beast.root.position)>1.5,'棘背扑咬产生实际前扑位移和伤害');
      const rear=beast.root.position.clone().addScaledVector(facing(),-6);teleport(rear.x,rear.z);hp=100;beast.state='pursuing';beast.attackDelay=0;updateBeast(.01);check(attackType()==='tailSweep'&&attackShape().angle>1.4,'棘背后方使用宽范围尾扫');beast.timer=.01;updateBeast(.05);check(hp===100-Math.round(30*.75),'棘背尾扫实际伤害');
      const spine=beast.parts[0];check(moveToPart(spine),'实际攀爬到棘背肩棘网格');for(let i=0;i<spine.threshold;i++){stamina=100;attackCooldown=0;attack();}check(spine.broken&&spine.node.parent===world.world&&!attached&&attackShape('tailSweep').radius<10,'棘板破坏真实分离并缩短尾扫范围');check(gatherBrokenPart(spine)&&materials.spine===1&&!isDead(),'棘背存活时采集专属棘板');
      damageBeast(beast.hp);teleport(beast.defeatPos.x+5,beast.defeatPos.z);interact();check(materials.crocScale===1,'棘背击杀后获得专属鳞甲');teleport(1,-43);interact();check(craftGear('bracers')&&equipment.bracers&&materials.spine===0&&materials.crocScale===0&&hunter.spineBracers.every(bracer=>bracer.visible),'棘背专属装备护腕');
      beast=beasts.find(item=>item.species.id==='croc');resetBeast();const side=beast.root.position.clone().add(v3(3.6,0,0).applyAxisAngle(UP,beast.root.rotation.y));teleport(side.x,side.z);stamina=100;interact();check(attached,'可攀附新棘背');climbAngle=.2;climbZ=0;placeOnBeast();const priorHp=beast.hp;attackCooldown=0;stamina=100;attack();check(beast.hp===priorHp-(18+trophies*2+6+5),'棘背护腕实际增加攀附攻击伤害');beast.state='pursuing';beast.attackDelay=0;updateBeast(.01);check(attackType()==='roll','棘背攀附状态使用独特翻滚反击');const priorStamina=100;stamina=priorStamina;const expectedLoss=Math.round(30*injuryProfile().shake*.85);beast.timer=.01;updateBeast(.05);check(stamina===priorStamina-expectedLoss,'护腕实际减少翻滚造成的耐力损耗');detach(false);
      resetFounders();teleport(-155,-150);hp=100;silentEcology=true;
      for(let step=0;step<1050&&!beasts.some(creature=>creature.wounds.length>0);step++)ecologyStep(.10);silentEcology=false;
      check(beasts.some(creature=>creature.hp<creature.maxHp&&creature.rival)&&hp===100,'自然迁徙期间不同种巨兽在无猎人参与时自主交战');
      const pair=prepareEncounter();teleport(-155,-150);hp=100;ecologyStep(.1);check(pair.rock.rival===pair.horn&&pair.horn.rival===pair.rock,'不同种巨兽独立感知并互相选为敌人');
      for(let i=0;i<220&&(pair.rock.hp===pair.rock.maxHp||pair.horn.hp===pair.horn.maxHp);i++)ecologyStep(.1);
      check(pair.rock.hp<pair.rock.maxHp&&pair.horn.hp<pair.horn.maxHp&&pair.rock.wounds.length>0&&pair.horn.wounds.length>0&&hp===100,'双向攻击命中实际身体部位、造成生命及伤势损失');
      beast=pair.rock;const beforeHunt=beast.hp;hitLeg(0,1);check(beast.hp<beforeHunt&&pair.horn.hp<pair.horn.maxHp,'猎人可趁巨兽交战介入狩猎');
      pair.rock.root.position.copy(ground(33,51));pair.horn.root.position.copy(ground(39,51));pair.rock.root.rotation.y=PI/2;pair.horn.root.rotation.y=-PI/2;pair.horn.hp=8;pair.rock.state='telegraph';pair.rock.slam=true;pair.rock.attackTarget=pair.horn;beast=pair.rock;teleport(-155,-150);resolveAttack(injuryProfile());
      check(pair.horn.state==='dead'&&pair.horn.lastKiller==='岩脊'&&pair.horn.trophy&&!pair.horn.trophyTaken,'巨兽可以真实击败对手并留下可采集尸体');
      const previousHide=materials.hornHide;teleport(pair.horn.defeatPos.x+5,pair.horn.defeatPos.z);interact();check(pair.horn.trophyTaken&&materials.hornHide===previousHide+1,'猎人无需最后一击即可采集生态战斗战利品');
      resetFounders();const crocodile=beasts[2];pair.rock.root.position.copy(ground(10,48));crocodile.root.position.copy(ground(10,39));crocodile.root.rotation.y=0;beast=crocodile;teleport(-155,-150);beast.attackDelay=0;updateBeast(.05);check(beast.attackTarget===pair.rock&&attackType()==='bite','棘背也能主动选取岩脊为目标并扑咬');const rivalHp=pair.rock.hp;beast.timer=.01;updateBeast(.05);check(pair.rock.hp<rivalHp&&pair.rock.wounds.length>0,'棘背扑咬对另一种巨兽造成真实伤势');
      resetFounders();pair.rock.root.position.copy(ground(20,26));pair.horn.root.position.copy(ground(68,26));pair.rock.root.rotation.y=PI/2;beast=pair.rock;teleport(30,26);beast.playerAggro=7;updateBeast(.1);check(!beast.rival&&beast.state==='pursuing','猎人可先吸引巨兽追击');
      teleport(43,26);for(let step=0;step<35&&!beast.rival;step++)updateBeast(.1);check(beast.rival===pair.horn&&beast.playerAggro>0,'追击猎人的巨兽进入另一物种领地后转向交战');return results;},
    verifyPopulation:()=>{cancelAnimationFrame(animationId);const results=[];const check=(x,n)=>results.push(assert(x,n));silentEcology=true;teleport(-155,-150);
      check(speciesList.every(species=>population(species).length===3&&population(species).filter(young).length===1&&population(species).filter(c=>!young(c)&&c.sex==='male').length===1),'三种巨兽各有两只成年个体及一只实体幼崽');
      const rock=population(speciesList[0]),male=rock[0],mother=rock[1],child=rock[2];
      check(child.root.scale.x<1&&child.hp<mother.hp&&guardianOf(child)===mother,'幼崽具备较小实体、生命及母兽关系');
      mother.root.position.copy(ground(male.root.position.x-19,male.root.position.z-8));mother.hunger=25;mother.energy=80;beast=mother;check(!chooseRival(),'同种巨兽不会互相选为敌人');
      const formation=formationPoint(mother,male);mother.root.rotation.y=Math.atan2(formation.x-mother.root.position.x,formation.z-mother.root.position.z);const before=distance(mother.root.position,formation);updateBeast(.1);check(mother.state==='herding'&&distance(mother.root.position,formation)<before,'成年个体实际移动跟随群体首领');
      mother.root.position.copy(ground(20,18));child.root.position.copy(ground(29,18));child.root.rotation.y=-PI/2;teleport(34,18);beast=child;const gap=beastDist();updateBeast(.2);check(child.state==='fleeing'&&beastDist()>gap,'幼崽在猎人接近时逃向安全方向');
      beast=mother;mother.attackDelay=0;updateBeast(.1);check(mother.guarding===child&&['pursuing','telegraph'].includes(mother.state),'成年个体感知幼崽受威胁并主动护卫');
      beast=male;damageBeast(male.hp);check(population(speciesList[0]).length===2&&male.trophy,'击杀成年巨兽立即减少真实活体种群');teleport(male.defeatPos.x+4,male.defeatPos.z);interact();check(male.trophyTaken,'死亡个体仍能按正常规则采集');teleport(1,-43);interact();check(male.delivered&&population(speciesList[0]).length===2&&trophies===1,'战利品交付保留种群损失，不生成替代巨兽');
      hp=1;hurt(20);check(!living(male)&&population(speciesList[0]).length===2,'玩家战败回营地不会恢复死亡个体');
      const horn=population(speciesList[1]),father=horn[0],female=horn[1];teleport(-155,-150);for(const parent of [father,female]){parent.hunger=22;parent.energy=90;parent.state='resting';parent.playerAggro=0;parent.breedCooldown=0;parent.rival=null;parent.guarding=null;}
      father.root.position.copy(ground(84,-24));female.root.position.copy(ground(96,-24));horn[2].root.position.copy(ground(91,-35));updatePopulation(.1);check(female.gestation===GESTATION_SECONDS,'安全、食物充足且成年雌雄相遇后进入孕育期');
      updatePopulation(GESTATION_SECONDS/2);check(population(speciesList[1]).length===3&&female.gestation>0,'孕育期未结束时不会立即生成幼崽');updatePopulation(GESTATION_SECONDS/2+.1);const newborn=population(speciesList[1]).find(c=>!c.founder);check(newborn&&newborn.mother===female&&newborn.root.parent===world.world&&population(speciesList[1]).length===4&&newborn.maturity===0,'孕育期结束后在真实世界出生且种群增加');
      const size=newborn.root.scale.x,oldHp=newborn.hp;updatePopulation(20);check(newborn.maturity>0&&newborn.root.scale.x>size&&newborn.hp>oldHp,'幼崽随生态时间成长并增加体型与生命');
      beast=father;damageBeast(father.hp);female.breedCooldown=0;updatePopulation(.1);check(female.gestation===null,'缺少成年雄兽时不能再次繁殖');
      for(const creature of population(speciesList[0])){beast=creature;damageBeast(creature.hp);}updatePopulation(300);check(population(speciesList[0]).length===0,'局部物种灭绝后不会凭空复活');
      observedSpecies.clear();teleport(female.root.position.x,female.root.position.z);discoverHabitats();refreshPopulationGuide();check($('populationGuide').textContent.includes('峰角')&&$('populationGuide').textContent.includes('尚未观察')&&!$('direction'),'种群记录随探索解锁，无实时方向指引');silentEcology=false;return results;},
    verifyHabits:()=>{cancelAnimationFrame(animationId);const results=[];const check=(x,n)=>results.push(assert(x,n));detach(false);
      resetFounders();for(const site of world.foodSites)site.richness=1;const prey=preparePredation();
      const preyStart=prey.root.position.clone();prey.root.rotation.y=0;updateWildlife(.25);check(distance(prey.root.position,beast.root.position)>distance(preyStart,beast.root.position),'野生动物感知饥饿的掠食巨兽并逃跑');
      prey.root.position.copy(preyStart);beast.attackDelay=0;updateBeast(.05);check(beast.state==='telegraph'&&beast.attackPrey===prey&&attackType()==='bite','饥饿的棘背主动锁定活体猎物并扑咬');beast.timer=.01;updateBeast(.05);check(!prey.alive&&prey.hp<=0&&prey.foodOwner===beast&&beast.food===prey,'捕猎实际造成猎物死亡');
      const hungry=beast.hunger;for(let i=0;i<100&&!prey.consumed;i++)updateBeast(.1);check(prey.consumed&&!prey.root.visible&&beast.hunger<hungry-35,'捕猎后实际进食消耗猎物并补充饱食');
      beast=beasts[1];resetBeast();const site=world.foodSites.find(f=>f.type==='graze'&&distance(f.position,beast.root.position)<10);site.richness=1;beast.root.position.copy(ground(site.position.x-3,site.position.z));beast.root.rotation.y=PI/2;beast.hunger=76;beast.energy=75;updateBeast(.2);check(beast.state==='feeding'&&beast.food===site&&beast.hunger<76&&site.richness<1&&!beast.preyTarget,'草食峰角寻找草甸进食并耗用植物资源');
      releaseFood(beast);beast.hunger=22;beast.energy=20;beast.state='roaming';beast.root.position.copy(ground(...beast.species.home));beast.root.rotation.y=Math.atan2(beast.species.rest[0]-beast.species.home[0],beast.species.rest[1]-beast.species.home[1]);updateBeast(.1);check(beast.state==='returning','疲惫巨兽主动返回栖息地');
      for(let i=0;i<180&&beast.state!=='resting';i++)updateBeast(.1);check(beast.state==='resting'&&distance(beast.root.position,{x:beast.species.rest[0],z:beast.species.rest[1]})<5.1,'巨兽到达栖息地后开始休息');const tired=beast.energy;for(let i=0;i<14;i++)updateBeast(.1);check(beast.energy>tired+7&&beast.restPose>.8,'真实卧姿与休息恢复体力');
      beast=beasts[0];resetBeast();beast.root.position.copy(ground(45,30));beast.root.rotation.y=Math.atan2(13-45,15-30);hitLeg(0,1);const existingWounds=beast.wounds.length;beast.hp=80;beast.playerAggro=7;beast.state='roaming';teleport(48,30);const initialDistance=beastDist();for(let i=0;i<12;i++)updateBeast(.1);check(beast.retreating&&beast.state==='fleeing'&&beastDist()>initialDistance+.5,'重伤巨兽实际逃离猎人');
      teleport(-155,-150);for(let i=0;i<220&&beast.state!=='resting';i++)updateBeast(.1);check(beast.state==='resting'&&distance(beast.root.position,{x:beast.species.rest[0],z:beast.species.rest[1]})<5.1,'逃离后寻找自己的栖息地恢复');const injuredHp=beast.hp;for(let i=0;i<20;i++)updateBeast(.1);check(beast.hp>injuredHp&&beast.wounds.length===existingWounds,'栖息休整缓慢恢复生命并保留实际伤势');
      for(const habitat of world.habitats)habitat.discovered=false;const hornHabitat=world.habitats.find(h=>h.species.id==='horn');teleport(hornHabitat.center.x,hornHabitat.center.z);discoverHabitats();check(hornHabitat.discovered&&world.habitats.filter(h=>h.discovered).length===1,'玩家探索才发现新的栖息地');check(!document.getElementById('task')&&!document.getElementById('direction'),'常驻任务与实时方向指引已移除');return results;}
  };}
  try{initialize();$('startBtn').disabled=false;$('startBtn').firstChild.textContent='进入山谷 ';readWorldSave();bind();installReview();animationId=requestAnimationFrame(frame);prepareGameCache();}catch(error){console.error(error);$('error').textContent=String(error);show('start',false);show('failure',true);}
})();
