/* 狩猎规则、键鼠交互、世界存档和实际三维镜头。 */
(() => {
  'use strict';
  const $=id=>document.getElementById(id), V=window.Valley, weather=window.WildvaleWeather, G=window.WildvaleVisuals;
  const {T,PI,camp,ruins,meeting,speciesList,regionalGiants,giantSpecies,clamp,mix,distance,height,ground,p,geo,rock,buildWorld,buildBeast,buildHunter}=V;
  const show=(id,on)=>$(id).classList.toggle('hidden',!on), keys=new Set();
  const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), UP=v3(0,1,0), point=o=>o.getWorldPosition(v3());
  const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)), approach=(a,b,s)=>a+clamp(wrap(b-a),-s,s);
  let renderer,scene,camera,world,fauna,beast,hunter,sun,ambient,sky,viewTools,pipeline,menu='start',started=false,hasLock=false,guideFrom='play';
  let tabletMotion=null,tabletStowedTool=false;
  const contactShadows=[];let softwareRenderer=false;
  const beasts=[],regionalAttackEffects=[];
  const speciesById=id=>giantSpecies.find(s=>s.id===id);
  const petRole=id=>speciesById(id)?.role||id;
  const regionalMaterials=new Set([...regionalGiants.flatMap(s=>[s.partMaterial,s.lootMaterial]),...Object.keys(V.marineResources),...V.caveBosses.map(s=>s.loot)]);
  const partKeysFor=id=>speciesById(id)?.partKeys||(id==='horn'?['hornRight','hornLeft']:id==='croc'?['frontSpine','rearSpine']:[]);

  const boat=new WildvaleBoat();
  const observedSpecies=new Set();
  const GROW_SECONDS=220,GESTATION_SECONDS=42,BREED_COOLDOWN=95;
  let nextCreatureId=1;
  let mountedBeast=null,ridingBeast=null,selectedPet=null,petPanelClock=0;
  let hp=100,stamina=100,medicine=2,trophies=0;
  let firstPersonAction=null,resolvingToolImpact=false,stowedTool='hand',miningDebris;
  const MAX_MINING_CHIPS=112;
  let cameraMode='first',attached=false,climbAngle=0,climbZ=0,yaw=.13,pitch=.22,zoom=7.6,vertical=0,attackCooldown=0,attackAnimation=0,dodge=0,dodgeDir=v3(),shake=0,walkCycle=0;
  let timeOfDay=15.4,toastTimer=0,time=0,prev=performance.now(),animationId;
  let weatherVisual;
  // 生存状态随玩家存档保存，环境温度与体温用热交换逐步趋近。
  let bodyTemperature=37,hunger=100,survivalDamageClock=0,iceCooling=0;
  let radiationDose=0,radiationRate=0,radiationRaw=0,radiationCheck=0,radiationDamageClock=0,radiationSuitWorn=false;
  let detectorAlarmClock=0,detectorAlarmBuffer=null,detectorAlarmDecoding=false;
  // 内嵌项目已有的 Kenney 金属碰撞录音，离线时也能发出报警短响。
  const detectorAlarmClip='//uQZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAAIAAAJDwBwcHBwcHBwcHBwcHCMjIyMjIyMjIyMjIydnZ2dnZ2dnZ2dnZ2dr6+vr6+vr6+vr6+vvb29vb29vb29vb29vcvLy8vLy8vLy8vLy+7u7u7u7u7u7u7u7u7///////////////8AAAA8TEFNRTMuMTAwBK8AAAAAAAAAADUgJATeTQABzAAACQ/sN6bbAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//vQZAAAAcsEWtUYAAgAAA0goAABIEmRYfm9goAAADSDAAAAAAA4otxP8L0wAAAAEIBMHwfB8HwQggCADB8Hz6QQd5cH5f5d8H3/oB8Hwff8Hw/+gH/+JwfD//+CAGKGggBEFKggAAilBoGY8BxJQAh0zUpB1CCpUmACIjMhDDAwkRApQBDwuBgxl5kaWHRp3CIemhJM0ggE1NjHzKHwYChAGFBpWFggkDJLPEiHF004VViZANpnxq8CCcmjm9lL1KCOdFZfEDERgWGodsKBkG+aQEMRkUapGbSeKxCUtdgKIxxyXKiMZbjFIvJ3+jUG0k/alM1TRK32mrWquV3CXxyJWY1KJZKreVab7lytQ3qXXcs+fjclVqmjErnMuT0roojLKehltBYldJnQcrZ5bwxxrfl2mtVt1JLupepZukpb0Lv2aSxFv7Zr02Fbk9d7jr/y1lV8JBL//Df/8DDxKgiooQAFgACb0AOmsFCCLJVTKZLDK6dJI59lAgSKNHgCEqGJsIrjkTHLIqTo4S0Xj5iktjq0TqI/DKjlgYBYAMeEfE8dNW1JHSbC+IGMggb9ABgAYX1IKgkbf/qf//9XzZqT0TwK8udyIiiLq0h//1gBd4IgKwfAmeMpgJL1QZC5M1FqyreoTKhGaRNoH8A4pHxN/YVrGrUZAXw8E//UAsidHQsQnGoA3/sAXQTHAAABk9n6sRx7HyJBKBtQnjndKQ6q9W4rb/0jMCmRFL/4ptYfUJC7ztAE0JBwDNV6pZFKZJjBk7Lal8m1HY07TvL4z+tFS0SSACYCOef/wNpBcDFLyNUJCrsAegbPAAABkK/rZ6nT+DNhCDGNgQqysMB3p2f/VrMADQuJ/+kECJLDCpeRBwAIAFAGRwDFkyL/vC/wAGZWNYFVxgJeLv/9kkjEM5Hal/6YaKHZhZkyqQYAiSBwCRcAAAKQVn/iz1mgl3LSyQnXaE2//18yFAb2/9YPIPqhkqCAAHJrAP5wFblD/nGTBixBjqg/CDVx/9T1lgB8Ty//WKFElUaqEAAz4A7AAAAMZ1v+kJRE1Oi5VpnWk0DWIl//iah5UEAAAqMAD8AKWRMk3/1C+JJhyntpiYm//3EOD//7UGTxgfNlNVH/aoAIAAANIOAAAQcUcVPsMa6oAAA0gAAABKoFeZaIcAH4AAACUFAQZUFFoEeUB6K7pQJc5n7SqTF6b12//9Aoib/6kIagABC0yA6AygyaQIgAAAAAFY28e0M8cwm5h89f5hgDGLgAZOh5uqDzdI56dBkNLGLibgWCDSA9msDf0uI8E+F4DkJwPlbA6cLxcBIGRBAGMIG+RgbUgAxc17KNKAGwFgHXgNQCAYigpP/Z94DAAN4C0sG2ggAFs/998MsCtBBcPgH/+yBk9IHxZBxUei+BYgAADSAAAAEF9HVJ6b2loAAANIAAAARoEJxAT/vvvi+E9ikBXhfjOCEwtI+v/v/4hMMaQIUELlIkLKGZHoXEMj////+NMZIbIyY9DYFxkmOwXOQcZgXOQ8cz/////////GXI8cgcsfI6D9VDiGeVZABmAC7A//sgZPUB8XAdUHqPgVgAAA0gAAABBVhzNeq+COgAADSAAAAEphDiXD/ASQ0QtQKYlryMpSClxkTxzBmDVxjREHODTssHBFg0MDssHBE+DSg7UeBp8RKDqkxBTUUzLjEwMKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqv/7EGT3gfE8HM56r2nIAAANIAAAAQSccTvqPgjgAAA0gAAABKqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq//sQZPMB8PUbzOqgbCgAAA0gAAABA4xvNeqBsKAAADSAAAAEqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+2Bk94ABUxtNfW1ACAAADSCgAAEaehdD+coCgAAANIMAAACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/+yBk6I/x6w1M9z0gCAAADSDgAAEAAAGkAAAAIAAANIAAAASqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq';
  const survivalMaterials={crudeOil:'原油',lubricant:'润滑油',coolant:'冷却油',water:'水',ice:'冰块',heatCreature:'热能生物',captureCell:'捕捉罐',cookedMeat:'熟肉',ration:'口粮',wafer:'晶圆',chip:'芯片',sealedFuel:'核燃料盒',depletedUranium:'贫铀'};
  const TAIL_BREAK_HITS=6,LEG_BREAK_HITS=5;
  const extraMineralKeys=Object.keys(V.extraMinerals);
  const materials={...Object.fromEntries(extraMineralKeys.map(name=>[name,0])),bone:0,sinew:0,leg:0,plate:0,horn:0,hornHide:0,spine:0,crocScale:0,copper:0,iron:0,crystal:0,silver:0,amethyst:0,glowShell:0,caveClaw:0,starCrystal:0,aquamarine:0,obsidian:0,firestone:0,batMembrane:0,fishScale:0,lavaScale:0,sulfur:0,powder:0,ammo:0,coal:0,copperIngot:0,ironIngot:0,steam:0,steel:0,power:0,beltKit:0,pipeKit:0,cableKit:0,plantFeed:0,meatFeed:0,sleepHerb:0,sleepDart:0,saddle:0,wood:0,stone:0};
  const equipment={torch:false,lantern:false,basicBlade:false,basicPick:false,buildHammer:false,blade:false,harness:false,armor:false,boots:false,bracers:false,pick:false,lamp:false,ironAge:false,weaponBench:false,gunBench:false,ironSword:false,spear:false,pistol:false,rifle:false,copperAge:false,copperFurnace:false,copperPick:false,copperSword:false,ironFurnace:false,steamEngine:false,steamPress:false,steamDrill:false,steamHammer:false,industrialAssembly:false,industrialGenerator:false,electricDrill:false,repeater:false,sleepBow:false,stoneAxe:false,copperAxe:false,ironAxe:false};
  const mineralGear=['bronzePick','fluoriteLamp','rubyBlade','diamondPick','diamondArmor'];
  for(const key of mineralGear)equipment[key]=false;
  for(const key of Object.keys(survivalMaterials))materials[key]=0;
  const survivalGear=['insulatedSuit','oilWellResearch','waterPumpResearch','refrigeration','solarResearch','bioHeatResearch','captureGun','semiconductorResearch','reactorResearch','radiationSuit','radiationDetector'];
  for(const key of survivalGear)equipment[key]=false;
  let tool='hand',miningMode='down',ropeClimb=null,lavaBurnCooldown=.8,workshopTab='camp',shotTrace,shotLife=0,factory;
  const durabilityMax={basicBlade:80,basicPick:100,stoneAxe:100,buildHammer:160,blade:180,pick:240,copperPick:180,copperAxe:180,copperSword:160,ironSword:260,ironAxe:260,spear:220,pistol:220,rifle:300,steamDrill:400,steamHammer:360,electricDrill:500,repeater:500,sleepBow:140,harness:240,armor:220,boots:240,bracers:220,torch:300,lantern:900,lamp:1200};
  Object.assign(durabilityMax,{bronzePick:250,fluoriteLamp:1800,rubyBlade:360,diamondPick:680,diamondArmor:520,radiationSuit:240});
  const wornArmor=()=>equipment.diamondArmor?'diamondArmor':equipment.armor?'armor':null;
  const wornMineLamp=()=>equipment.fluoriteLamp?'fluoriteLamp':equipment.lamp?'lamp':null;
  let durability={},quickBar=Array(5).fill(null),quickSlot=0,quickSignature='';
  const durableKey=name=>name==='blade'?(equipment.blade?'blade':'basicBlade'):name==='pick'?(equipment.pick?'pick':'basicPick'):name;
  const condition=name=>{const key=durableKey(name),max=durabilityMax[key];return max?Math.max(0,Math.min(1,(durability[key]??max)/max)):1;};
  const hasRadiationSuit=()=>equipment.radiationSuit&&radiationSuitWorn&&condition('radiationSuit')>0;
  const needsRadiationSuit=ore=>ore?.type==='nuclearOre'&&!hasRadiationSuit();
  const quickAvailable=name=>name==='torch'||name==='lantern'?!!equipment[name]:name!=='hand'&&toolAvailable(name);
  function assignQuick(name){if(!quickAvailable(name))return;const existing=quickBar.indexOf(name);if(existing>=0){quickSlot=existing;return;}const empty=quickBar.findIndex(value=>!quickAvailable(value));quickSlot=empty>=0?empty:quickSlot;quickBar[quickSlot]=name;}
  function wearEquipment(key,amount=1){if(!equipment[key]||!durabilityMax[key])return;durability[key]=Math.max(0,(durability[key]??durabilityMax[key])-amount);if(durability[key]>0)return;
    if(key==='torch'||key==='lantern'){if(key==='torch'){torchLit=false;torchHeld=true;ignition=null;}else{lanternLit=false;lanternHeld=true;}say(key==='torch'?'火把已燃尽 · 添加木材':'提灯燃料耗尽 · 添加晶矿',1.8);}else{equipment[key]=false;if(key==='radiationSuit')radiationSuitWorn=false;say(`${recipes[key]?.name||key} 已损坏`,2);}
    applyEquipment();saveWorld();
  }
  function selectQuick(index){if(index<0||index>=quickBar.length||!canPocketCraft())return;const name=quickBar[index];quickSlot=index;if(!quickAvailable(name)){equipTool('hand');saveWorld();return;}if(name==='torch'||name==='lantern'){equipTool('hand');if(name==='torch'&&!torchLit)toggleTorch();if(name==='lantern'&&!lanternLit)toggleLantern();}else equipTool(name);saveWorld();}
  function scrollQuick(direction){for(let offset=1;offset<=5;offset++){const index=(quickSlot+direction*offset+10)%5;if(quickAvailable(quickBar[index])){selectQuick(index);return;}}}
  function refreshQuickBar(){
    const node=$('quickBar');if(!node)return;
    const signature=JSON.stringify([quickBar,quickSlot,tool,torchLit,torchHeld,lanternLit,lanternHeld,quickBar.map((name,index)=>[actionLabel('Quick'+(index+1)),name&&quickAvailable(name),name&&Math.ceil(condition(name)*100)])]);if(signature===quickSignature)return;quickSignature=signature;
    for(const [index,button] of [...node.children].entries()){
      const name=quickBar[index],owned=quickAvailable(name),remaining=owned?condition(name):1,percent=Math.ceil(remaining*100);
      const warning=clamp((.35-remaining)/.35,0,1),active=owned&&(name===tool||name==='torch'&&torchHeld||name==='lantern'&&lanternHeld)&&quickSlot===index;
      const label=owned?(name==='torch'||name==='lantern'?recipes[name].name:toolDisplayName(name)):'空栏';
      button.replaceChildren();const key=document.createElement('kbd');key.textContent=actionLabel('Quick'+(index+1));button.append(key);
      button.style.setProperty('--wear-warning',warning.toFixed(3));
      button.style.setProperty('--wear-color',`rgb(${Math.round(mix(167,239,warning))},${Math.round(mix(194,65,warning))},${Math.round(mix(133,61,warning))})`);
      if(owned){button.append(itemIcon(toolIconKey(name)));const bar=document.createElement('i');bar.style.setProperty('--wear',`${remaining*100}%`);button.append(bar);}
      button.classList.toggle('active',active);button.classList.toggle('wear-critical',owned&&remaining<=.1);
      const fuelItem=['torch','lantern'].includes(name),hint=owned?`${label} · ${fuelItem?'燃料':'耐久'} ${percent}%${warning>0?(fuelItem?' · 建议补燃':' · 建议维修'):''}`:label;button.title=hint;button.setAttribute('aria-label',`${index+1} ${hint}`);button.setAttribute('aria-pressed',String(active));
    }
  }
  const workshopViews={camp:['背包','制作','backpack'],repair:['维修','维修','buildHammer'],tech:['科技树','科技','industrialAge'],copper:['铜锻炉','铜锻','copperFurnace'],weapon:['武器台','武器','weaponBench'],gun:['枪械台','枪械','gunBench'],steam:['蒸汽工坊','蒸汽','steamEngine'],industry:['工业工坊','工业','industrialAssembly'],petgear:['宠物装备','兽装','rockSaddle']};
  const toolNames={blade:'猎刃',pick:'矿镐',stoneAxe:'石斧',buildHammer:'建筑锤',copperPick:'铜镐',copperAxe:'铜斧',copperSword:'铜刃',ironSword:'铁制猎刀',ironAxe:'铁斧',spear:'铁矛',pistol:'猎铳',rifle:'长管猎枪',steamDrill:'蒸汽钻',steamHammer:'蒸汽冲锤',electricDrill:'电钻',repeater:'连发猎枪',sleepBow:'安眠弩',hand:'空手'};
  Object.assign(toolNames,{bronzePick:'青铜镐',rubyBlade:'红宝石猎刃',diamondPick:'钻石镐',captureGun:'热能捕捉枪',radiationDetector:'辐射探测器'});
  const handChop={damage:1,cooldown:1.10,cost:9};
  const axes={stoneAxe:{damage:3,cooldown:.75,cost:8},copperAxe:{damage:4,cooldown:.60,cost:7},ironAxe:{damage:6,cooldown:.48,cost:6}};
  const firearms={pistol:{damage:23,range:24,cooldown:.8},rifle:{damage:38,range:40,cooldown:1.45},repeater:{damage:28,range:38,cooldown:.45},sleepBow:{damage:0,range:28,cooldown:1,ammo:'sleepDart',sedative:36},captureGun:{damage:0,range:17,cooldown:1.15,ammo:'captureCell',capture:true}};
  const miningTools={pick:{model:'pickaxe'},hand:{rank:0,depth:.10,cooldown:.96,cost:8,hand:true,range:3.45,oreHits:8,shaftStep:.35},copperPick:{rank:2,depth:1.1,fast:false,cooldown:.36,cost:6},steamDrill:{rank:4,depth:2,fast:true,cooldown:.28,cost:4,fuel:'steam'},electricDrill:{rank:5,depth:2.65,fast:true,cooldown:.18,cost:3,fuel:'power'}};
  miningTools.bronzePick={rank:2,depth:1.35,cooldown:.36,cost:6};
  miningTools.diamondPick={rank:5,depth:2.25,cooldown:.46,cost:6,fast:true,shaftStep:4.6};
  const miningActive=()=>!boat.boarded&&Object.hasOwn(miningTools,tool),miningStats=()=>tool==='pick'?{rank:equipment.pick?3:1,depth:equipment.pick?1.35:.85,fast:equipment.pick,cooldown:.42,cost:7}:miningTools[tool];
  const swingPick=()=>miningActive()&&tool!=='hand'&&!miningTools[tool].fuel;
  const modelKey=name=>name==='pick'?'pickaxe':name;
  // 旧世界没有基础工具字段，其原有猎刃与矿镐继续可用；新世界须先制作。
  function toolAvailable(name,gear=equipment){if(!Object.hasOwn(toolNames,name))return false;if(name==='hand')return true;if(name==='blade')return gear.basicBlade===true||gear.blade===true||!Object.hasOwn(gear,'basicBlade');if(name==='pick')return gear.basicPick===true||gear.pick===true||!Object.hasOwn(gear,'basicPick');return Boolean(gear[name]);}
  const toolDisplayName=name=>name==='blade'?(equipment.blade?'尾骨猎刃':'石制猎刃'):name==='pick'?(equipment.pick?'强化矿镐':'石镐'):toolNames[name];
  const toolIconKey=name=>name==='blade'&&!equipment.blade?'basicBlade':name==='pick'&&!equipment.pick?'basicPick':name;
  function updateTouchArt(){
    if(controlMode!=='mobile'||menu!=='play')return;
    const attackIcon=ridingBeast&&tool!=='sleepBow'?'injuryPart':toolIconKey(tool);
    WildvaleGearIcons.apply($('touchAttack'),attackIcon);
    WildvaleGearIcons.apply($('touchTool'),ridingBeast?.species.mobility==='dive'&&equipment.sleepBow?(tool==='sleepBow'?'injuryPart':'sleepBow'):toolIconKey(nextTool()));
  }
  function itemIcon(key){
    const icon=document.createElement('span');icon.className='ui-item-icon';icon.setAttribute('aria-hidden','true');
    WildvaleGearIcons.apply(icon,key);return icon;
  }
  // 图标通过伪元素显示，保留动态按钮文字供触屏和辅助技术识别。
  function decorateInterfaceControls(){
    const controls={touchRefuelLight:'wood',touchPlaceLight:'interact',touchTorch:'torch',touchLantern:'lantern',touchView:'camera',touchMap:'map',touchBag:'backpack',touchPause:'settings',touchPetSkill:'skill',touchRun:'run',touchMedicine:'medicine',touchInteract:'interact',touchDodge:'evade',touchJump:'jump',touchMining:'rotate',touchAscend:'up',touchDescend:'down',closeWorkshop:'back',closePets:'back',closeFactory:'back',closeMap:'back',closeGuide:'back',factoryInventory:'backpack',resume:'back',openGuide:'guide',restart:'rotate',newWorld:'rotate',saveNow:'save',pauseExport:'export',startExport:'export',startImport:'import',randomSeed:'rotate',mobileFullscreen:'rotate',petFeedPlant:'plantFeed',petFeedMeat:'meatFeed',petFollow:'run',petStay:'hand',petGuard:'armor',petRename:'guide',petGearWorkshop:'weaponBench',petStartWork:'pick',petSkillUse:'skill',petCargoLoad:'import',petCargoTake:'export',petCargoAll:'backpack',petSaddle:'saddle',petMount:'rockSaddle',factoryBuild:'weaponBench',factoryApply:'settings',factoryLoad:'import',factoryCollect:'export',factoryRemove:'danger',factoryRemovePipe:'pipeKit'};
    for(const [id,key] of Object.entries(controls)){const button=$(id);button.classList.add('icon-control');WildvaleGearIcons.apply(button,key);if(!button.title)button.title=button.textContent.trim();}
    for(const [selector,key] of [['button[data-control-mode="desktop"]','desktop'],['button[data-control-mode="mobile"]','phone'],['button[data-graphics-quality="normal"]','stone'],['button[data-graphics-quality="high"]','lens'],['button[data-camera-mode]','camera']])for(const button of document.querySelectorAll(selector)){button.classList.add('icon-control');WildvaleGearIcons.apply(button,key);button.title=button.textContent.trim();}
    for(const id of ['touchMap','touchBag','touchPause'])$(id).classList.add('icon-only');
    for(const id of ['touchAttack','touchTool'])$(id).classList.add('icon-control');
    for(const [id,key] of [['weatherStatus','sun'],['petHud','pet'],['tameStatus','sleepDart']]){$(id).classList.add('inline-art');WildvaleGearIcons.apply($(id),key);}
  }
  const recipeIconKey=(key,recipe=recipes[key])=>key==='woodenBoat'?'wood':Object.keys(recipe.output||{})[0]||key;
  const treeTarget=()=>!attached&&!underRoof()&&(axes[tool]||tool==='hand'&&!aimedBoulder())?V.nearbyTree(world,hunter.root.position,tool==='hand'?2.25:3.35):null;
  const progressionMaterials=[...Object.keys(survivalMaterials),'sulfur','powder','ammo','coal','copperIngot','ironIngot','steam','steel','power','beltKit','pipeKit','cableKit','plantFeed','meatFeed','sleepHerb','sleepDart','saddle','wood','stone'],progressionGear=[...survivalGear,'basicBlade','basicPick','buildHammer','ironAge','weaponBench','gunBench','ironSword','spear','pistol','rifle','copperAge','copperFurnace','copperPick','copperSword','ironFurnace','steamEngine','steamPress','steamDrill','steamHammer','industrialAssembly','industrialGenerator','electricDrill','repeater','sleepBow','stoneAxe','copperAxe','ironAxe'];
  const techEras=[
    {id:'copperAge',name:'铜器时代',unlock:'首次开采铜矿',tab:'copper',nodes:['copperFurnace','copperPick','bronzePick','copperAxe','copperSword']},
    {id:'ironAge',name:'铁器时代',unlock:'首次开采铁矿',tab:'weapon',nodes:['weaponBench','ironFurnace','pick','ironSword','ironAxe','spear','fluoriteLamp','gunBench','pistol','rifle']},
    {id:'steamEngine',name:'蒸汽时代',unlock:'用铜锭和铁锭建成蒸汽机',tab:'steam',nodes:['steamEngine','steamPress','steamDrill','steamHammer']},
    {id:'industrialAssembly',name:'工业时代',unlock:'用钢材和蒸汽动力建成工业装配机',tab:'industry',nodes:['industrialAssembly','industrialGenerator','electricDrill','diamondPick','diamondArmor','rubyBlade','repeater']}
  ];
  const currentEra=()=>[...techEras].reverse().find(era=>equipment[era.id])?.name||'初始时代';
  const recipes={
    torch:{name:'火把',button:'craftTorch',cost:{wood:2},portable:true},
    lantern:{name:'密封提灯',button:'craftLantern',cost:{copper:2,crystal:1},portable:true},
    basicBlade:{name:'石制猎刃',button:'craftBasicBlade',cost:{wood:1,stone:1},tool:'blade',portable:true},
    basicPick:{name:'石镐',button:'craftBasicPick',cost:{wood:1,stone:2},tool:'pick',portable:true},
    stoneAxe:{name:'石斧',button:'craftStoneAxe',cost:{wood:1,stone:2},tool:true,portable:true},
    woodenBoat:{name:'木船',button:'craftWoodenBoat',cost:{wood:12},portable:true},
    buildHammer:{name:'建筑锤',button:'craftBuildHammer',cost:{wood:2,stone:2},tool:true,portable:true},
    copperAxe:{name:'铜斧',button:'craftCopperAxe',cost:{wood:1,copperIngot:2},station:'copperFurnace',tool:true},
    ironAxe:{name:'铁斧',button:'craftIronAxe',cost:{wood:1,iron:2},station:'weaponBench',tool:true},
    blade:{name:'尾骨猎刃',button:'craftBlade',cost:{bone:1},tool:true},
    harness:{name:'尾筋攀带',button:'craftHarness',cost:{sinew:1}},
    armor:{name:'岩甲护具',button:'craftArmor',cost:{leg:2,plate:1}},
    boots:{name:'峰角疾靴',button:'craftBoots',cost:{horn:1,hornHide:1}},
    bracers:{name:'棘背护腕',button:'craftBracers',cost:{spine:1,crocScale:1}},
    pick:{name:'强化矿镐',button:'craftPick',cost:{copper:2,iron:2},tool:true},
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
    bronzePick:{name:'青铜镐',button:'craftBronzePick',cost:{tin:2,copperIngot:2,wood:1},station:'copperFurnace',tool:true},
    fluoriteLamp:{name:'萤石矿灯',button:'craftFluoriteLamp',cost:{fluorite:2,gold:1,iron:1},station:'weaponBench'},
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
    diamondPick:{name:'钻石镐',button:'craftDiamondPick',cost:{diamond:2,steel:2,gold:1},station:'industrialAssembly',tool:true},
    diamondArmor:{name:'钻石护甲',button:'craftDiamondArmor',cost:{diamond:3,steel:3,gold:1},station:'industrialAssembly'},
    rubyBlade:{name:'红宝石猎刃',button:'craftRubyBlade',cost:{ruby:2,steel:2,gold:1},station:'industrialAssembly',tool:true},
    repeater:{name:'连发猎枪',button:'craftRepeater',cost:{steel:4,copperIngot:2},station:'industrialAssembly',requires:'gunBench',tool:true},
    bulkAmmo:{name:'批量子弹',button:'craftBulkAmmo',cost:{powder:1,copperIngot:1,power:2},station:'industrialAssembly',requires:'gunBench',output:{ammo:16}},
    beltKit:{name:'传送带件',button:'craftBeltKit',cost:{copperIngot:1},station:'weaponBench',output:{beltKit:6}},
    pipeKit:{name:'蒸汽管道件',button:'craftPipeKit',cost:{ironIngot:1},station:'steamEngine',output:{pipeKit:6}},
    cableKit:{name:'电力线缆件',button:'craftCableKit',cost:{copperIngot:1},station:'industrialGenerator',output:{cableKit:6}},
    sleepBow:{name:'安眠弩',button:'craftSleepBow',cost:{copper:1,plantFeed:2},tool:true},
    sleepDart:{name:'眠羽矢',button:'craftSleepDart',cost:{sleepHerb:1},output:{sleepDart:6}},
    saddle:{name:'巨兽鞍具',button:'craftSaddle',cost:{sinew:1,copper:1},output:{saddle:1}}
  };
  const petGearSlots={saddle:'鞍具',armor:'护甲',tool:'工具'},petSpeciesNames={rock:'岩脊',horn:'峰角',croc:'棘背',prey:'山羚'};
  const survivalRecipes={
    insulatedSuit:{name:'保温服',cost:{hornHide:2,sinew:1,plantFeed:3},requires:'ironAge',station:'weaponBench',description:'降低低温失热速度并防止冻伤'},
    cookedMeat:{name:'烤肉',cost:{meatFeed:1,wood:1},output:{cookedMeat:2},portable:true,description:'食用后恢复饱食度'},
    ration:{name:'植物口粮',cost:{plantFeed:2},output:{ration:1},portable:true,description:'随身采集并制作'},
    oilWellResearch:{name:'油井与油料炼制',cost:{ironIngot:2,copperIngot:1},station:'steamEngine',description:'解锁蒸汽油井及润滑油、冷却油炼制机'},
    waterPumpResearch:{name:'机械抽水',cost:{ironIngot:2,copperIngot:1},station:'steamEngine',description:'解锁近水抽水机，将水运输到发热机器'},
    refrigeration:{name:'制冷与制冰',cost:{steel:2,copperIngot:2},station:'industrialAssembly',description:'解锁制冰机，冰块可降低体温'},
    solarResearch:{name:'太阳能利用',cost:{steel:2,crystal:2,copperIngot:2},station:'industrialGenerator',description:'解锁光伏板及聚光太阳能塔'},
    bioHeatResearch:{name:'生物热能利用',cost:{steel:2,firestone:1,crystal:2},station:'industrialAssembly',description:'收容火山热能生物发电，消耗饲料'},
    captureGun:{name:'热能捕捉枪',cost:{steel:2,copperIngot:2,crystal:1},station:'industrialAssembly',requires:'bioHeatResearch',tool:true,description:'捕捉安眠或生命低于55%的火山生物'},
    captureCell:{name:'捕捉罐',cost:{ironIngot:1,crystal:1},station:'industrialAssembly',requires:'bioHeatResearch',output:{captureCell:3},description:'捕捉枪的可消耗收容罐'},
    semiconductorResearch:{name:'半导体工艺',cost:{steel:2,copperIngot:2,crystal:3},station:'industrialAssembly',requires:'industrialGenerator',description:'晶圆加工机把晶矿制成晶圆。光刻机消耗晶圆和铜锭生产芯片，可用芯片建造智能制造机。'},
    radiationSuit:{name:'防辐射服',cost:{steel:2,copperIngot:1,plantFeed:3,crystal:1},station:'industrialAssembly',description:'制作后自动穿上。在背包可穿脱。可大幅减弱辐射，开采辉核矿时必须穿戴。'},
    reactorResearch:{name:'辉核发电',cost:{steel:4,chip:2,nuclearOre:1},station:'industrialAssembly',requires:'semiconductorResearch',description:'解锁辉核反应堆与防辐射墙。反应堆运行时会产生辐射，断水停机后辐射逐渐减弱。'},
    radiationDetector:{name:'辐射探测器',cost:{depletedUranium:1,chip:1,steel:2},station:'industrialAssembly',requires:'reactorResearch',tool:true,description:'持握时检测附近环境辐射。贫铀来自核燃料封装机。'}
  };
  for(const [key,recipe] of Object.entries(survivalRecipes)){recipe.button='craftSurvival-'+key;recipes[key]=recipe;}
  techEras[1].nodes.push('insulatedSuit');techEras[2].nodes.push('oilWellResearch','waterPumpResearch');techEras[3].nodes.push('refrigeration','solarResearch','bioHeatResearch','captureGun','semiconductorResearch','radiationSuit','reactorResearch','radiationDetector');
  durabilityMax.captureGun=260;
  const petGearCatalog={
    rockSaddle:{species:'rock',slot:'saddle',name:'岩脊矿旅鞍',description:'允许骑乘，骑乘速度提高 15%，载货容量增加 20%。',cost:{sinew:1,copperIngot:2},station:'copperFurnace',rideSpeed:1.15,capacity:1.2},
    rockArmor:{species:'rock',slot:'armor',name:'岩脊叠片护甲',description:'受到的战斗伤害减少 30%。',cost:{plate:2,iron:2},station:'weaponBench',reduction:.30},
    rockTool:{species:'rock',slot:'tool',name:'凿岩爪套',description:'开采间隔缩短 20%，每次掘进深度提高 35%。',cost:{iron:3,plate:1},station:'weaponBench',workPeriod:.8,digStrength:1.35},
    hornSaddle:{species:'horn',slot:'saddle',name:'峰角轻行鞍',description:'允许骑乘，骑乘速度提高 25%，搜寻植物时移动速度提高 15%。',cost:{sinew:1,copperIngot:2},station:'copperFurnace',rideSpeed:1.25,gatherMove:1.15},
    hornArmor:{species:'horn',slot:'armor',name:'峰角厚皮护甲',description:'受到的战斗伤害减少 25%。',cost:{hornHide:1,iron:2},station:'weaponBench',reduction:.25},
    hornTool:{species:'horn',slot:'tool',name:'双刃采集镰',description:'采集间隔缩短 30%，草甸资源消耗减少 20%。',cost:{horn:1,copperIngot:2},station:'copperFurnace',workPeriod:.7,gatherCost:.8},
    crocSaddle:{species:'croc',slot:'saddle',name:'棘背猎战鞍',description:'允许骑乘，骑乘速度提高 10%，战斗伤害提高 12%。',cost:{sinew:1,copperIngot:2},station:'copperFurnace',rideSpeed:1.1,damage:1.12},
    crocArmor:{species:'croc',slot:'armor',name:'棘背鳞甲战铠',description:'受到的战斗伤害减少 35%。',cost:{crocScale:2,iron:3},station:'weaponBench',reduction:.35},
    crocTool:{species:'croc',slot:'tool',name:'钢齿战具',description:'战斗伤害提高 30%，攻击冷却缩短 15%。',cost:{steel:2,spine:1},station:'steamPress',damage:1.3,attackDelay:.85},
    preySaddle:{species:'prey',slot:'saddle',name:'山羚驮运鞍',description:'载货容量增加 25%，运输速度提高 10%。',cost:{sinew:1,copperIngot:1},station:'copperFurnace',capacity:1.25,transportSpeed:1.1},
    preyArmor:{species:'prey',slot:'armor',name:'山羚轻鳞护衣',description:'受到的战斗伤害减少 40%。',cost:{hornHide:1,copperIngot:1},station:'copperFurnace',reduction:.40},
    preyTool:{species:'prey',slot:'tool',name:'快拆驮筐',description:'单批搬运量提高 40%，装卸间隔缩短 35%。',cost:{copperIngot:2,iron:1},station:'weaponBench',shipment:1.4,handoffDelay:.65}
  };
  for(const id of Object.keys(V.marineResources))materials[id]=0;
  for(const species of V.caveBosses)materials[species.loot]=0;
  for(const species of regionalGiants){
    petSpeciesNames[species.id]=species.name;materials[species.partMaterial]=materials[species.lootMaterial]=0;
    const role=species.role;
    petGearCatalog[species.id+'Saddle']={species:species.id,slot:'saddle',name:species.name+'专用鞍',description:'允许骑乘，移动速度提高 15%，载货容量增加 20%。',cost:species.marineDepth?{kelpFiber:2,pearl:1,copperIngot:2}:{sinew:1,copperIngot:2},station:'copperFurnace',rideSpeed:1.15,capacity:1.2};
    petGearCatalog[species.id+'Armor']={species:species.id,slot:'armor',name:species.name+'护甲',description:'受到的战斗伤害减少 30%。',cost:species.marineDepth?{[species.lootMaterial]:1,manganeseNodule:1,iron:2}:{[species.lootMaterial]:1,iron:2},station:'weaponBench',reduction:.30};
    petGearCatalog[species.id+'Tool']={species:species.id,slot:'tool',name:species.name+(role==='rock'?'开矿爪套':role==='horn'?'采集刃具':'战斗利具'),description:role==='rock'?'掘进深度提高 35%，开采间隔缩短 20%。':role==='horn'?'采集间隔缩短 25%，草甸消耗减少 20%。':'战斗伤害提高 25%，攻击冷却缩短 15%。',cost:species.marineDepth?{[species.partMaterial]:1,[species.id==='trenchLamp'?'hydroCrystal':species.id==='reefCrab'?'reefCoral':'pearl']:1,iron:2}:{[species.partMaterial]:1,iron:2},station:'weaponBench',...(role==='rock'?{digStrength:1.35,workPeriod:.8}:role==='horn'?{workPeriod:.75,gatherCost:.8}:{damage:1.25,attackDelay:.85})};
  }
  for(const [id,gear] of Object.entries(petGearCatalog)){materials[id]=0;recipes[id]={name:gear.name,button:'craftPet'+id,cost:gear.cost,station:gear.station,output:{[id]:1}};}
  const newPetGear=()=>({saddle:null,armor:null,tool:null});
  const petGearItem=(animal,slot)=>petGearCatalog[animal?.tame?.gear?.[slot]]||null;
  const petGearFor=(species,slot)=>Object.entries(petGearCatalog).find(([,gear])=>gear.species===species&&gear.slot===slot);
  const petGeneNames={health:'体质',attack:'力量',work:'专长',capacity:'载重'},PET_MUTATION_RATE=.12,PET_GENE_MAX=160;
  const neutralGenes=()=>({health:100,attack:100,work:100,capacity:100});
  const newTame=()=>({owned:false,bond:0,torpor:0,sleep:0,feedDelay:0,calm:0,command:'follow',name:'',saddled:false,gear:newPetGear(),hunger:18,xp:0,genes:neutralGenes(),family:null,offspring:null,skillTime:0,skillCooldown:0,cargo:{},workAnchor:null,workResource:'all',workDestination:null,routeSource:null,routePhase:'pickup',workDelay:0,workStatus:'待命'});
  const owned=animal=>Boolean(animal?.tame?.owned),petAlive=animal=>Boolean(animal&&(animal.species?living(animal):animal.alive)),animalName=animal=>animal?.tame?.name||animal?.species?.name||'山羚';
  const petCommands={follow:'跟随',stay:'停留',guard:'护卫',work:'工作'};
  const PET_MAX_LEVEL=20;
  const PET_SPECIAL_CHANCE=.30, PET_SKILL_COST=8, PET_ACTIVE_LEVEL=5, PET_SPECIAL_LEVEL=8;
  const petSkillBook={
    rock:{passive:[{level:3,name:'矿脉嗅觉',description:'找矿范围由 42 米扩展到 60 米。'},{level:10,name:'硬岩适应',description:'每次掘进深度增加 30%。'}],active:{name:'崩岩重击',description:'12 秒内掘进深度翻倍，开采间隔缩短 35%。',duration:12,cooldown:45},special:{name:'震岩共鸣',description:'每次掘进深度额外增加 25%。'}},
    horn:{passive:[{level:3,name:'草木辨识',description:'搜寻植物的范围由 42 米扩展到 60 米。'},{level:10,name:'精细采集',description:'采集间隔缩短 20%。'}],active:{name:'疾步采集',description:'15 秒内采集间隔减半，寻找植物时移动加快 30%。',duration:15,cooldown:45},special:{name:'丰茂直觉',description:'采集草料时减少 35% 的草甸资源消耗。'}},
    prey:{passive:[{level:3,name:'负重训练',description:'载货容量永久增加 20%。'},{level:10,name:'熟练装卸',description:'单批运量增加 25%，装卸时间缩短 40%。'}],active:{name:'疾风驮运',description:'15 秒内运输速度提高 70%，装卸时间减半。',duration:15,cooldown:45},special:{name:'风行血脉',description:'运输速度永久提升 25%。'}},
    croc:{passive:[{level:3,name:'警戒本能',description:'护卫感知范围增加 10 米，扩展对猎人附近威胁的警戒。'},{level:10,name:'锐齿',description:'战斗伤害提高 20%。'}],active:{name:'狂猎',description:'12 秒内战斗伤害提高 60%，攻击冷却缩短 30%。',duration:12,cooldown:45},special:{name:'嗜猎再生',description:'有效命中野生巨兽时，恢复相当于实际伤害 20% 的生命。'}}
  };
  const petLevelThreshold=level=>20*(level-1)+6*(level-1)*(level-2);
  const PET_MAX_XP=petLevelThreshold(PET_MAX_LEVEL);
  function petLevel(animal){const xp=animal?.tame?.xp||0;let level=1;while(level<PET_MAX_LEVEL&&xp>=petLevelThreshold(level+1))level++;return level;}
  const petAbilities={rock:{name:'岩甲开矿',action:'自动采矿',capacity:48,capacityGrowth:4},horn:{name:'草木搜集',action:'自动采集',capacity:36,capacityGrowth:3},croc:{name:'猎场护卫',action:'战斗护卫',capacity:24,capacityGrowth:2},prey:{name:'驮运行囊',action:'自动运输',capacity:64,capacityGrowth:6}};
  function petSkillState(animal){const id=petRole(animal?.species?.id||'prey'),book=petSkillBook[id],level=petLevel(animal),tame=animal?.tame;return {book,level,first:level>=book.passive[0].level,second:level>=book.passive[1].level,active:level>=PET_ACTIVE_LEVEL&&tame?.skillTime>0,special:level>=PET_SPECIAL_LEVEL&&tame?.family?.special===true};}
  function petAbility(animal){const id=petRole(animal?.species?.id||'prey'),base=petAbilities[id],skills=petSkillState(animal),growth=skills.level-1,genes=animal?.tame?.genes||neutralGenes(),work=genes.work/100,saddle=petGearItem(animal,'saddle')||{},tool=petGearItem(animal,'tool')||{};const rock=id==='rock',horn=id==='horn',deer=id==='prey',croc=id==='croc';
    return {...base,capacity:Math.round((base.capacity+base.capacityGrowth*growth)*genes.capacity/100*(deer&&skills.first?1.2:1)*(saddle.capacity||1)),workRange:42+((rock||horn)&&skills.first?18:0),workPeriod:(rock?2.6:2.4)*(1-.03*growth)/work*(horn&&skills.second?.8:1)*(skills.active?(rock?.65:horn?.5:1):1)*(tool.workPeriod||1),digStrength:1.35*(1+.05*growth)*work*(rock&&skills.second?1.3:1)*(rock&&skills.special?1.25:1)*(rock&&skills.active?2:1)*(tool.digStrength||1),gatherMove:(horn&&skills.active?1.3:1)*(saddle.gatherMove||1),gatherCost:(horn&&skills.special?.65:1)*(tool.gatherCost||1),
      transportSpeed:4.4*(1+.03*growth)*work*(deer&&skills.special?1.25:1)*(deer&&skills.active?1.7:1)*(saddle.transportSpeed||1),shipment:Math.round((24+2*growth)*genes.attack/100*(deer&&skills.second?1.25:1)*(tool.shipment||1)),handoffDelay:(deer&&skills.second?.6:1)*(deer&&skills.active?.5:1)*(tool.handoffDelay||1),damageBonus:(1+(croc?.04:.02)*growth)*genes.attack/100*(croc&&skills.second?1.2:1)*(croc&&skills.active?1.6:1)*(saddle.damage||1)*(tool.damage||1),guardRange:Math.round(((croc?36:24)+(croc?growth:0))*(croc?work:1))+(croc&&skills.first?10:0),guardHunterRange:croc?(skills.first?21:17):11,attackDelayFactor:(1-.015*growth)/(croc?work:1)*(croc&&skills.active?.7:1)*(tool.attackDelay||1),lifeSteal:croc&&skills.special?.2:0,rideSpeed:saddle.rideSpeed||1,armorReduction:petGearItem(animal,'armor')?.reduction||0};}
  function petHealthLimit(animal){return Math.round((animal.species?.hp||24)*ageScale(animal.maturity??1)*(owned(animal)?animal.tame.genes.health/100:1));}
  function applyPetHealth(animal,previousMax){const max=petHealthLimit(animal);animal.hp=animal.hp>0?Math.min(max,Math.max(1,animal.hp+max-previousMax)):0;if(animal.species)animal.maxHp=max;}
  function founderGenes(animal){let state=((V.currentSeed()??19341)^Math.imul(animal.species?animal.id:10000+world.wildlife.indexOf(animal),0x9e3779b1))>>>0;const genes={};for(const key of Object.keys(petGeneNames)){state=(Math.imul(state,1664525)+1013904223)>>>0;genes[key]=90+state%21;}return genes;}
  function petParentName(animal){return animal?`${animalName(animal)} #${animal.species?animal.id:'山羚'+(world.wildlife.indexOf(animal)+1)}`:'旧档未记录';}
  function inheritPetGenes(mother,father,random=Math.random){const genes={},sources={},keys=Object.keys(petGeneNames),maternal=mother.tame.genes,paternal=father?.tame.genes||maternal;for(const key of keys){const fromMother=random()<.5;genes[key]=fromMother?maternal[key]:paternal[key];sources[key]=fromMother||!father?'mother':'father';}let mutation=null;const eligible=keys.filter(key=>genes[key]<PET_GENE_MAX);if(random()<PET_MUTATION_RATE&&eligible.length){mutation=eligible[Math.floor(random()*eligible.length)];genes[mutation]=Math.min(PET_GENE_MAX,genes[mutation]+15);}const sex=random()<.5?'male':'female',special=mutation!==null&&random()<PET_SPECIAL_CHANCE;return {genes,family:{generation:1+Math.max(mother.tame.family?.generation||0,father?.tame.family?.generation||0),mother:petParentName(mother),father:petParentName(father),sources,mutation,special},sex};}
  function inheritNewborn(child,plan){const previousMax=child.species?child.maxHp:petHealthLimit(child);Object.assign(child.tame,{owned:true,bond:100,command:'stay',name:`${child.species?.name||'山羚'}幼崽`,genes:{...plan.genes},family:structuredClone(plan.family)});applyPetHealth(child,previousMax);refreshPetVisual(child);}
  function gainPetXP(animal,amount){if(!owned(animal)||!petAlive(animal)||amount<=0)return;const previous=petLevel(animal);animal.tame.xp=Math.min(PET_MAX_XP,animal.tame.xp+amount);const level=petLevel(animal);if(level>previous&&petDistance(animal)<45){const book=petSkillState(animal).book,unlocks=[...book.passive,{...book.active,level:PET_ACTIVE_LEVEL},...(animal.tame.family?.special?[{...book.special,level:PET_SPECIAL_LEVEL}]:[])].filter(skill=>skill.level>previous&&skill.level<=level).map(skill=>skill.name);say(`${animalName(animal)}升至 ${level} 级${unlocks.length?' · 解锁 '+unlocks.join('、'):''}`,3);}}
  const petCargoNames={bone:'尾骨',sinew:'尾筋',leg:'腿甲',plate:'岩甲片',horn:'峰角角片',hornHide:'峰角厚皮',spine:'棘板',crocScale:'棘背鳞甲',copper:'铜矿',iron:'铁矿',crystal:'晶矿',silver:'银矿',amethyst:'紫晶矿',glowShell:'荧甲',caveClaw:'洞爪',starCrystal:'星辉晶',aquamarine:'水蓝晶矿',obsidian:'黑曜石',firestone:'赤焰矿',batMembrane:'晶翼膜',fishScale:'盲鱼鳞',lavaScale:'熔蜥甲',sulfur:'硫磺',powder:'火药',ammo:'子弹',coal:'煤矿',copperIngot:'铜锭',ironIngot:'铁锭',steam:'蒸汽动力',steel:'钢材',power:'电能',beltKit:'传送带件',pipeKit:'管道件',cableKit:'线缆件',plantFeed:'草饲料',meatFeed:'肉食',sleepHerb:'眠羽草',sleepDart:'眠羽矢',saddle:'鞍具',wood:'木材',stone:'石块',medicine:'夕霞草'};
  Object.assign(petCargoNames,survivalMaterials,Object.fromEntries(extraMineralKeys.map(name=>[name,V.extraMinerals[name].name])));for(const species of regionalGiants){petCargoNames[species.partMaterial]=species.partName;petCargoNames[species.lootMaterial]=species.lootName;}for(const [id,def] of Object.entries(V.marineResources))petCargoNames[id]=def.name;for(const species of V.caveBosses)petCargoNames[species.loot]=species.lootName;
  const cargoCount=animal=>Object.values(animal.tame.cargo||{}).reduce((sum,n)=>sum+n,0);
  const cargoAmount=(animal,item)=>animal.tame.cargo[item]||0;
  function cargoAdd(animal,item,amount){if(amount>0)animal.tame.cargo[item]=cargoAmount(animal,item)+amount;}
  function cargoTake(animal,item,amount){const rest=cargoAmount(animal,item)-amount;if(rest>0)animal.tame.cargo[item]=rest;else delete animal.tame.cargo[item];}
  const partDrops=[];
  const reviewParams=new URLSearchParams(location.search),saveEnabled=!reviewParams.has('review')||reviewParams.has('saveReview');
  const weatherAt=(pos,elapsed=time)=>reviewParams.has('review')&&!reviewParams.has('weatherReview')?weather.profiles.clear:weather.sample(pos,elapsed);
  const winterAt=(id,pos)=>reviewParams.has('review')&&!reviewParams.has('winterReview')?{enter:false,stay:false}:weather.winterAt(id,pos,time,timeOfDay);
  const indoors=()=>Boolean(factory?.housing.sheltered(hunter.root.position));
  const outdoorWeather=()=>underRoof()||indoors()||weather.protectedAt(hunter.root.position)?weather.profiles.clear:weatherAt(hunter.root.position);
  const SAVE_KEY=reviewParams.has('review')?'wildvale-review-world-v1':'wildvale-world-v1',SAVE_INTERVAL=5000;
  let cacheServiceUnavailable=false;
  function prepareGameCache(){const status=$('cacheStatus');if(!status)return;if(reviewParams.has('review')&&!reviewParams.has('cacheReview')){status.textContent='';return;}if(location.protocol==='file:'){status.textContent='离线文件模式';return;}if(!isSecureContext||!('serviceWorker' in navigator)){cacheServiceUnavailable=true;status.textContent='网页缓存需要 HTTPS 或本机访问';return;}
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(preferredQuality==='high')WildvaleDownloads.watch();const controller=navigator.serviceWorker.controller;if(!controller)return;const channel=new MessageChannel();channel.port1.onmessage=event=>{channel.port1.close();if(event.data?.version!==packVersion.slice(3)){if(!started&&menu==='start')location.reload();else say('新版已就绪，保存后刷新网页即可更新',4);}};controller.postMessage({type:'game-version'},[channel.port2]);setTimeout(()=>channel.port1.close(),8000);});
    navigator.serviceWorker.addEventListener('message',event=>{const update=event.data;if(update?.type!=='cache-hd-progress'||update.version!==packVersion.slice(3)||graphicsQuality!=='high')return;const text=update.completed===update.total?'高清素材已完整缓存，可离线游玩':update.done?`高清素材已缓存 ${update.completed}/${update.total}，联网后继续下载`:`高清模式可游玩，后台缓存 ${update.completed}/${update.total}`;status.textContent=text;for(const node of document.querySelectorAll('[data-quality-status]'))node.textContent=text;});
    const ready=()=>{status.textContent='游戏资源已缓存，可以离线打开。';if(preferredQuality==='high')WildvaleDownloads.watch();},unavailable=()=>{cacheServiceUnavailable=true;status.textContent='缓存未完成，可以继续在线游玩。';if(graphicsQuality==='high')WildvaleDownloads.background();};if(navigator.serviceWorker.controller)ready();else status.textContent='正在缓存游戏资源…';navigator.serviceWorker.register('./service-worker.js',{scope:'./',updateViaCache:'none'}).then(registration=>{function watch(worker){if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='redundant'&&!registration.active)unavailable();});}watch(registration.installing);registration.addEventListener('updatefound',()=>watch(registration.installing));navigator.serviceWorker.ready.then(ready);}).catch(()=>{if(navigator.serviceWorker.controller)ready();else unavailable();});}
  const CONTROL_KEY=reviewParams.has('review')?'wildvale-review-controls-v1':'wildvale-controls-v1';
  const QUALITY_KEY=reviewParams.has('review')?'wildvale-review-graphics-v1':'wildvale-graphics-v1';
  const FPS_KEY=reviewParams.has('review')?'wildvale-review-fps-v1':'wildvale-fps-v1',fpsChoices=[30,60,120];
  const packVersion=new URL(document.currentScript.src).search;
  let graphicsQuality='normal',preferredQuality='normal',hdLoading=null;try{if(localStorage.getItem(QUALITY_KEY)==='high')preferredQuality='high';}catch(_){}
  // 保持材质包选择，根据实际帧时间调节内部渲染负载。
  const performanceTiers=[{scale:1,detail:1,grass:1,shadow:1,shadowInterval:0},{scale:.82,detail:.78,grass:.75,shadow:.75,shadowInterval:65},{scale:.65,detail:.42,grass:.50,shadow:.50,shadowInterval:125},{scale:.48,detail:.12,grass:.32,shadow:.38,shadowInterval:220},{scale:.36,detail:0,grass:.22,shadow:.25,shadowInterval:350}];
  const mobileGPU=G.touchDevice;let gpuLost=false;
  const sustainableHD=()=>mobileGPU&&graphicsQuality==='high';
  let targetFPS=mobileGPU?30:60;
  try{const saved=Number(localStorage.getItem(FPS_KEY));if(fpsChoices.includes(saved))targetFPS=saved;}catch(_){}
  const minimumTier=()=>sustainableHD()?(G.tabletDevice?0:1):0;
  let displayFPS=60,displayMeasured=false,lastMeasuredFPS=null,lastRafAt=null,fastRefresh=0,nextRenderAt=-Infinity,refreshProbe={start:null,last:null,samples:[]};
  const effectiveFPS=()=>Math.min(targetFPS,displayFPS);
  let performanceTier=0,frameSamples=0,frameTotal=0,slowWindows=0,fastWindows=0,shadowUpdatedAt=-Infinity,lastMenuRender=-Infinity,lastRenderedMenu='',lastVisibility=null;
  function resetPerformanceSamples(){frameSamples=frameTotal=slowWindows=fastWindows=0;}
  function resetPerformance(){const mobileStart=sustainableHD()?(G.tabletDevice?1:2)+(targetFPS===120?1:0):0;performanceTier=Math.max(minimumTier(),mobileStart,softwareRenderer?2:controlMode==='mobile'?1:0);resetPerformanceSamples();shadowUpdatedAt=-Infinity;nextRenderAt=-Infinity;lastMeasuredFPS=null;}
  function updateFrameRateStatus(fps=lastMeasuredFPS){
    lastMeasuredFPS=fps;
    document.body.dataset.targetFps=String(targetFPS);
    document.body.dataset.effectiveFps=String(effectiveFPS());
    document.body.dataset.fps=fps===null?'':String(fps);
    for(const button of document.querySelectorAll('[data-target-fps]'))button.setAttribute('aria-pressed',String(Number(button.dataset.targetFps)===targetFPS));
    const scale=renderer?Math.round(renderer.getPixelRatio()*100):100;
    const limit=displayMeasured&&displayFPS<targetFPS?` · 显示上限 ${displayFPS}`:'';
    for(const node of document.querySelectorAll('[data-performance-status]'))node.textContent=`目标 ${targetFPS} · 实际 ${fps??'—'} FPS · ${scale}%${limit}`;
  }
  function selectFrameRate(value){
    const fps=Number(value);if(!fpsChoices.includes(fps))return;
    if(fps!==targetFPS){targetFPS=fps;resetPerformance();applyGraphicsQuality();}
    try{localStorage.setItem(FPS_KEY,String(fps));}catch(_){}
    // 在菜单内短暂测量空闲刷新节奏，避免系统限制 60 帧时误降高清画质。
    refreshProbe={start:null,last:null,samples:[]};updateFrameRateStatus();
  }
  function displayRate(ms){return ms<=10.5?120:ms<=13.8?90:ms<=20.5?60:ms<=27?45:30;}
  function setDisplayRate(fps){if(displayFPS!==fps){displayFPS=fps;resetPerformanceSamples();}displayMeasured=true;updateFrameRateStatus();}
  function sampleDisplay(now){
    const gap=lastRafAt===null?0:now-lastRafAt;lastRafAt=now;
    // 可变刷新屏幕在游戏运行时可能升到更高刷新率，连续快速回调后恢复对应目标。
    if(gap>0&&gap<50&&displayRate(gap)>displayFPS){if(++fastRefresh>=5){setDisplayRate(displayRate(gap));fastRefresh=0;}}else fastRefresh=0;
    if(!refreshProbe)return false;
    if(menu!=='start'&&menu!=='pause'){refreshProbe=null;return false;}
    const p=refreshProbe;if(p.start===null)p.start=now;
    if(p.last!==null&&now-p.last>3&&now-p.last<80)p.samples.push(now-p.last);
    p.last=now;
    if(p.samples.length>=12||now-p.start>=500){
      if(p.samples.length>=4){p.samples.sort((a,b)=>a-b);setDisplayRate(displayRate(p.samples[Math.floor(p.samples.length*.25)]));}
      refreshProbe=null;return false;
    }
    return true;
  }
  // 以目标时间递进控制渲染，不补画过期帧，兼容 60、90、120/144 Hz 等显示节奏。
  function frameDue(now){
    const interval=1000/targetFPS;
    if(now+.8<nextRenderAt)return false;
    if(!Number.isFinite(nextRenderAt)||now-nextRenderAt>=interval)nextRenderAt=now+interval;
    else nextRenderAt+=interval;
    return true;
  }
  function observePerformance(ms){
    if(document.hidden||ms<=0){resetPerformanceSamples();return;}
    frameTotal+=Math.min(ms,5000);frameSamples++;if(frameTotal<1100||frameSamples<2)return;
    const average=frameTotal/frameSamples;frameTotal=frameSamples=0;
    const budget=1000/effectiveFPS();
    if(average>budget*1.22+1){slowWindows++;fastWindows=0;if(slowWindows>=1&&performanceTier<performanceTiers.length-1){performanceTier++;slowWindows=0;applyGraphicsQuality();}}
    else if(average<budget*1.08+.7){fastWindows++;slowWindows=0;if(fastWindows>=(mobileGPU?16:8)&&performanceTier>minimumTier()){performanceTier--;fastWindows=0;applyGraphicsQuality();}}
    else slowWindows=fastWindows=0;
    updateFrameRateStatus(Math.round(1000/average));
  }
  const visualAnimals=()=>[hunter,...beasts,...world.wildlife,...(fauna?.animals||[]).filter(a=>a.rig),...world.mining.caveAnimals].filter(Boolean);
  function preferredControls(){try{const saved=localStorage.getItem(CONTROL_KEY);if(saved==='desktop'||saved==='mobile')return saved;}catch(_){}return matchMedia('(pointer:coarse)').matches?'mobile':'desktop';}
  let controlMode=preferredControls(),touchRunning=false,stickPointer=null,attackPointer=null,desktopAttackHeld=false,touchVertical=0,verticalPointer=null;
  const touchMove=v3(),viewPointers=new Map();
  // 将物理按键映射到原玩法使用的逻辑按键，保持移动、攀爬与骑乘共用同一套操作。
  const bindingDefaults=[['KeyW','前进','KeyW','ArrowUp'],['KeyS','后退','KeyS','ArrowDown'],['KeyA','左移','KeyA','ArrowLeft'],['KeyD','右移','KeyD','ArrowRight'],['ShiftLeft','奔跑','ShiftLeft','ShiftRight'],['Space','跳跃 / 上浮','Space'],['KeyC','下潜','KeyC'],['Attack','攻击 / 挖掘','Mouse0'],['Dodge','闪避','Mouse2'],['KeyE','互动','KeyE'],['KeyR','切换工具','KeyR'],['Quick1','快捷栏 1','Digit1'],['Quick2','快捷栏 2','Digit2'],['Quick3','快捷栏 3','Digit3'],['Quick4','快捷栏 4','Digit4'],['Quick5','快捷栏 5','Digit5'],['KeyH','空手 / 取出','KeyH'],['KeyQ','药草','KeyQ'],['KeyF','掘进方向','KeyF'],['KeyT','矿梯上升','KeyT'],['MineDown','矿梯下降','Shift+KeyT'],['KeyL','火把 / 生火','KeyL'],['KeyO','提灯','KeyO'],['KeyG','放置照明','KeyG'],['KeyJ','照明补燃','KeyJ'],['KeyV','切换视角','KeyV'],['KeyM','地图','KeyM'],['KeyI','背包','KeyI'],['KeyP','宠物','KeyP'],['KeyK','兽技','KeyK'],['KeyB','工厂','KeyB'],['F1','图鉴','F1']];
  const bindKey=CONTROL_KEY+'-bindings',layoutKey=CONTROL_KEY+'-layout';
  function readPreferences(key){try{const value=JSON.parse(localStorage.getItem(key)||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{};}catch(_){return {};}}
  function writePreferences(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch(_){}}
  function validBinding(value){return typeof value==='string'&&/^(?:Key[A-Z]|Digit[0-9]|Numpad[0-9]|F[1-9]|F1[0-2]|Arrow(?:Up|Down|Left|Right)|Shift(?:Left|Right)|Space|Tab|Backspace|Enter|Control(?:Left|Right)|Alt(?:Left|Right)|BracketLeft|BracketRight|Semicolon|Quote|Comma|Period|Slash|Backslash|Minus|Equal|Backquote|Mouse[012]|Shift\+KeyT)$/.test(value);}
  const customBindings=readPreferences(bindKey),physicalHeld=new Map();let bindingTarget=null;
  if(!validBinding(customBindings.KeyO)&&Object.values(customBindings).includes('KeyO')){const row=bindingDefaults.find(item=>item[0]==='KeyO'),used=new Set(bindingDefaults.filter(item=>item!==row).flatMap(item=>validBinding(customBindings[item[0]])?[customBindings[item[0]]]:item.slice(2)));row[2]=['KeyO','KeyU','KeyY','KeyZ','KeyX',...Array.from({length:26},(_,i)=>'Key'+String.fromCharCode(65+i)),...Array.from({length:10},(_,i)=>'Digit'+i)].find(code=>!used.has(code))||'Numpad0';}
  if(!validBinding(customBindings.KeyG)&&Object.values(customBindings).includes('KeyG')){const row=bindingDefaults.find(item=>item[0]==='KeyG'),used=new Set(bindingDefaults.filter(item=>item!==row).flatMap(item=>validBinding(customBindings[item[0]])?[customBindings[item[0]]]:item.slice(2)));row[2]=['KeyG','KeyU','KeyX','KeyZ','KeyY',...Array.from({length:26},(_,i)=>'Key'+String.fromCharCode(65+i))].find(code=>!used.has(code))||'Numpad9';}
  if(!validBinding(customBindings.KeyJ)&&Object.values(customBindings).includes('KeyJ')){const row=bindingDefaults.find(item=>item[0]==='KeyJ'),used=new Set(bindingDefaults.filter(item=>item!==row).flatMap(item=>validBinding(customBindings[item[0]])?[customBindings[item[0]]]:item.slice(2)));row[2]=['KeyJ','KeyU','KeyX','KeyZ','KeyY',...Array.from({length:26},(_,i)=>'Key'+String.fromCharCode(65+i))].find(code=>!used.has(code))||'Numpad8';}
  function physicalCodes(action){const row=bindingDefaults.find(item=>item[0]===action);return validBinding(customBindings[action])?[customBindings[action]]:row.slice(2);}
  function logicalCode(physical){return bindingDefaults.find(row=>physicalCodes(row[0]).includes(physical))?.[0];}
  function bindingLabel(code){return ({Mouse0:'左键',Mouse1:'中键',Mouse2:'右键',Space:'空格',ShiftLeft:'左 Shift',ShiftRight:'右 Shift','Shift+KeyT':'Shift + T',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'})[code]||code.replace(/^Key|^Digit/,'');}
  const actionLabel=action=>bindingLabel(physicalCodes(action)[0]);
  function refreshBindingHints(){const mobile=controlMode==='mobile';$('closeMap').title=mobile?'返回狩猎':`返回狩猎 [${actionLabel('KeyM')}]`;$('closeWorkshop').title=mobile?'返回狩猎':`返回狩猎 [${actionLabel('KeyE')} / ${actionLabel('KeyI')}]`;}
  function renderBindings(message='点击键位修改 · 滚轮切换装备 · Shift+滚轮缩放'){
    const rows=$('bindingRows');rows.replaceChildren();
    for(const [action,label] of bindingDefaults){const row=document.createElement('div');row.className='key-row';const name=document.createElement('span'),button=document.createElement('button');name.textContent=label;button.type='button';button.dataset.binding=action;button.textContent=bindingTarget===action?'请按键…':physicalCodes(action).map(bindingLabel).join(' / ');button.setAttribute('aria-label',label+' '+button.textContent);button.classList.toggle('binding-active',bindingTarget===action);row.append(name,button);rows.append(row);}
    $('bindingStatus').textContent=message;show('mouseBindings',bindingTarget!==null);refreshBindingHints();
  }
  function setBinding(physical){if(!bindingTarget||!validBinding(physical))return;const action=bindingTarget,conflict=bindingDefaults.find(row=>row[0]!==action&&physicalCodes(row[0]).includes(physical));if(conflict){renderBindings('已用于 '+conflict[1]+'，请选择其他键');return;}customBindings[action]=physical;bindingTarget=null;writePreferences(bindKey,customBindings);keys.clear();physicalHeld.clear();renderBindings('已保存');}
  function bindCustomKeys(){renderBindings();$('bindingRows').addEventListener('click',e=>{const btn=e.target.closest('[data-binding]');if(btn){bindingTarget=btn.dataset.binding;renderBindings('按下新键，Esc 取消');}});$('resetBindings').addEventListener('click',()=>{for(const key of Object.keys(customBindings))delete customBindings[key];bindingTarget=null;writePreferences(bindKey,customBindings);keys.clear();physicalHeld.clear();renderBindings('已恢复默认');});for(const b of document.querySelectorAll('[data-bind-mouse]'))b.addEventListener('click',()=>setBinding(b.dataset.bindMouse));}
  function inputDown(code,repeat=false){if(!code)return;if(repeat)return;
    if(code==='KeyM'&&started){setMenu(menu==='map'?'play':'map');return;}if(code==='KeyP'&&started){if(menu==='pets')setMenu('play');else openPetPanel();return;}if(code==='KeyB'&&started){setMenu(menu==='factory'?'play':'factory');return;}if((code==='KeyE'||code==='KeyI')&&started&&menu==='workshop'){setMenu('play');return;}if(code==='KeyI'&&started){openBackpack();return;}if(code==='F1'&&started){if(menu==='guide')setMenu(guideFrom);else{guideFrom=menu;setMenu('guide');}return;}if(menu!=='play')return;
    if(/^Quick[1-5]$/.test(code)){selectQuick(Number(code.slice(-1))-1);return;}keys.add(code);if(code==='Attack'){desktopAttackHeld=true;requestToolAttack();}if(code==='Dodge')startDodge();if(code==='KeyE')interact();if(code==='KeyQ')useMedicine();if(code==='KeyR')switchTool();if(code==='KeyH')toggleHands();if(code==='KeyV')toggleCameraMode();if(code==='KeyF')switchMiningMode();if(code==='KeyT')startMineRope(1);if(code==='MineDown')startMineRope(-1);if(code==='KeyK')quickPetSkill();if(code==='KeyL')toggleTorch();if(code==='KeyO')toggleLantern();if(code==='KeyG')placeHeldLight();if(code==='KeyJ')refuelLight();if(code==='Space')jump();
  }
  function inputUp(physical){const code=physicalHeld.get(physical);physicalHeld.delete(physical);if(code&&!Array.from(physicalHeld.values()).includes(code)){keys.delete(code);if(code==='Attack')desktopAttackHeld=false;}}
  // 横屏、竖屏独立保存归一化位置；移动按钮本身，不改变原有多触点处理和动作事件。
  const touchLayouts=readPreferences(layoutKey),layoutElements=()=>Array.from(document.querySelectorAll('#mobileControls button,#touchStick'));
  let layoutEditing=false,layoutSelected=null,layoutDrag=null,layoutSignature='';
  const layoutDirection=()=>document.body.dataset.orientation==='landscape'?'landscape':'portrait';
  function currentLayout(){const dir=layoutDirection();return touchLayouts[dir]&&typeof touchLayouts[dir]==='object'?touchLayouts[dir]:(touchLayouts[dir]={});}
  function clearLayoutStyle(el){el.style.removeProperty('transform');}
  function setTouchPosition(el,record){if(!record||![record.x,record.y,record.scale].every(Number.isFinite))return;const b=el.getBoundingClientRect(),a=$('mobileControls').getBoundingClientRect();if(!b.width||!b.height||!a.width||!a.height)return;const scale=clamp(record.scale,Math.max(.7,42/Math.min(b.width,b.height)),1.4),w=b.width*scale,h=b.height*scale,x=clamp(a.left+a.width*record.x,a.left+w/2+8,a.right-w/2-8),y=clamp(a.top+a.height*record.y,a.top+h/2+8,a.bottom-h/2-8);el.style.transform=`translate(${x-b.left-b.width/2}px,${y-b.top-b.height/2}px) scale(${scale})`;}
  function applyTouchLayout(){const elements=layoutElements(),records=currentLayout();for(const el of elements)clearLayoutStyle(el);for(const el of elements)if(!el.classList.contains('hidden')||layoutEditing)setTouchPosition(el,records[el.id]);layoutSignature=layoutDirection()+elements.filter(el=>!el.classList.contains('hidden')).map(el=>el.id).join(',');}
  function layoutRecord(el){const old=currentLayout()[el.id];if(old)return old;const b=el.getBoundingClientRect(),a=$('mobileControls').getBoundingClientRect();return {x:(b.left+b.width/2-a.left)/a.width,y:(b.top+b.height/2-a.top)/a.height,scale:1};}
  function selectLayoutElement(el){layoutSelected=el;for(const node of layoutElements())node.classList.toggle('layout-selected',node===el);$('layoutSelection').textContent=el.id==='touchStick'?'移动摇杆':el.title||el.textContent;$('layoutSize').disabled=false;$('layoutSize').value=Math.round(layoutRecord(el).scale*100);}
  function beginLayoutEditor(){if(menu!=='pause'||controlMode!=='mobile')return;clearTouchInput();layoutEditing=true;layoutSelected=null;layoutDrag=null;show('pause',false);show('mobileControls',true);show('touchEditor',true);$('mobileControls').classList.add('layout-editing');for(const el of layoutElements())if(el.disabled)el.disabled=false;$('layoutSelection').textContent='拖动任意按键';$('layoutSize').disabled=true;applyTouchLayout();}
  function finishLayoutEditor(){if(!layoutEditing)return;layoutEditing=false;layoutDrag=null;layoutSelected=null;$('mobileControls').classList.remove('layout-editing');for(const el of layoutElements())el.classList.remove('layout-selected');writePreferences(layoutKey,touchLayouts);show('touchEditor',false);show('mobileControls',false);show('pause',true);}
  function bindTouchLayout(){const surface=$('mobileControls');$('editTouchLayout').addEventListener('click',beginLayoutEditor);$('layoutDone').addEventListener('click',finishLayoutEditor);$('layoutReset').addEventListener('click',()=>{touchLayouts[layoutDirection()]={};applyTouchLayout();if(layoutSelected)selectLayoutElement(layoutSelected);});$('layoutSize').addEventListener('input',()=>{if(!layoutSelected)return;const record=layoutRecord(layoutSelected);record.scale=Number($('layoutSize').value)/100;currentLayout()[layoutSelected.id]=record;applyTouchLayout();});
    surface.addEventListener('pointerdown',e=>{if(!layoutEditing)return;const el=e.target.closest('button,#touchStick');if(!el)return;e.preventDefault();e.stopImmediatePropagation();selectLayoutElement(el);const b=el.getBoundingClientRect();layoutDrag={el,id:e.pointerId,dx:e.clientX-b.left-b.width/2,dy:e.clientY-b.top-b.height/2};try{el.setPointerCapture(e.pointerId);}catch(_){}},true);
    surface.addEventListener('pointermove',e=>{if(!layoutEditing||layoutDrag?.id!==e.pointerId)return;e.preventDefault();const {el,dx,dy}=layoutDrag,a=surface.getBoundingClientRect(),record=layoutRecord(el);record.x=clamp((e.clientX-dx-a.left)/a.width,0,1);record.y=clamp((e.clientY-dy-a.top)/a.height,0,1);currentLayout()[el.id]=record;applyTouchLayout();},true);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])surface.addEventListener(type,e=>{if(layoutDrag?.id===e.pointerId)layoutDrag=null;},true);
    surface.addEventListener('click',e=>{if(layoutEditing){e.preventDefault();e.stopImmediatePropagation();}},true);
  }
  // 火把与提灯共用左手照明位置，火把进水后实际熄灭，引火动画需要两支火把。
  const IGNITION_DURATION=2.2,MAX_TORCHES=99;
  let torchCount=0,lanternCount=0,torchSpares=[],lanternSpares=[],torchLit=false,torchHeld=false,lanternHeld=false,lanternLit=false,ignition=null;
  let torchFirst,torchThird,spareFirst,spareThird,woodFirst,woodThird,lanternFirst,lanternThird,ignitionArms,firstSparks,thirdSparks,placedIgnitionSparks;
  function makeTorch(){const group=new T.Group(),wood=new T.MeshStandardMaterial({color:0x715037,roughness:.92}),wrapMat=new T.MeshStandardMaterial({color:0x2d2521,roughness:.95});const shaft=new T.Mesh(new T.CylinderGeometry(.047,.063,.62,7),wood);shaft.rotation.z=.09;group.add(shaft);for(let i=0;i<4;i++){const band=new T.Mesh(new T.CylinderGeometry(.083-i*.004,.083-i*.004,.042,9),wrapMat);band.position.set(-.025,.19+i*.048,0);group.add(band);}const fire=new T.Group();fire.position.set(-.028,.36,0);for(let i=0;i<3;i++){const flame=G.effectSprite(true);flame.position.set((i-1)*.032,.135+i*.024,(i-1)*.018);flame.scale.set(.24-i*.032,.39-i*.022,1);flame.material.rotation=(i-1)*.19;flame.material.opacity=i===1?.95:.70;fire.add(flame);}group.add(fire);group.userData.fire=fire;group.visible=false;return group;}
  function makeLantern(){const root=new T.Group(),body=new T.Group(),brass=new T.MeshStandardMaterial({color:0x916839,metalness:.74,roughness:.36}),iron=new T.MeshStandardMaterial({color:0x373b3b,metalness:.58,roughness:.45}),glass=new T.MeshStandardMaterial({color:0x9bd8df,transparent:true,opacity:.27,roughness:.10,metalness:.15,side:T.DoubleSide,depthWrite:false}),crystal=new T.MeshStandardMaterial({color:0xa3ebef,emissive:0x60cfe7,emissiveIntensity:1.4,roughness:.25});
    function part(geometry,material,x,y,z){const mesh=new T.Mesh(geometry,material);mesh.position.set(x,y,z);body.add(mesh);return mesh;}
    part(new T.CylinderGeometry(.135,.158,.075,8),brass,0,-.35,0);part(new T.CylinderGeometry(.143,.143,.35,8,1,true),glass,0,-.14,0);part(new T.CylinderGeometry(.16,.135,.065,8),brass,0,.045,0);part(new T.CylinderGeometry(.105,.145,.09,8),iron,0,.118,0);
    for(let i=0;i<4;i++){const a=i*PI/2+PI/4;part(new T.CylinderGeometry(.017,.017,.36,8),brass,Math.cos(a)*.14,-.15,Math.sin(a)*.14);}
    const jewel=part(new T.OctahedronGeometry(.095,0),crystal,0,-.15,0);jewel.scale.y=1.5;part(new T.CylinderGeometry(.078,.09,.15,8),iron,0,-.26,0);const handle=part(new T.TorusGeometry(.118,.018,7,20,PI*1.6),brass,0,.18,0);handle.rotation.z=-PI*.3;body.position.y=-.27;root.add(body);root.userData.emitter=crystal;root.visible=false;return root;}
  function sparkGroup(){const group=new T.Group(),material=new T.MeshBasicMaterial({color:0xffbc5d,transparent:true,depthWrite:false});for(let i=0;i<9;i++){const spark=new T.Mesh(new T.OctahedronGeometry(.012+(i%3)*.004),material);spark.visible=false;group.add(spark);}group.visible=false;return group;}
  function initializeTorch(){torchFirst=makeTorch();torchThird=makeTorch();spareFirst=makeTorch();spareThird=makeTorch();woodFirst=makeKindling();woodThird=makeKindling();lanternFirst=makeLantern();lanternThird=makeLantern();ignitionArms=WildvaleTools.makeHand();ignitionArms.visible=false;ignitionArms.userData.firstPerson=true;firstSparks=sparkGroup();firstSparks.userData.firstPerson=true;thirdSparks=sparkGroup();placedIgnitionSparks=sparkGroup();scene.add(placedIgnitionSparks);
    for(const model of [torchFirst,spareFirst,woodFirst,lanternFirst,ignitionArms,firstSparks])camera.add(model);
    hunter.lightGripLeft=new T.Group();hunter.lightGripRight=new T.Group();hunter.la.add(hunter.lightGripLeft);hunter.ra.add(hunter.lightGripRight);for(const grip of [hunter.lightGripLeft,hunter.lightGripRight])grip.position.set(0,-.51,.035);
    hunter.lightGripLeft.add(torchThird,lanternThird);hunter.lightGripRight.add(spareThird,woodThird);hunter.model.add(thirdSparks);
    for(const model of [torchFirst,spareFirst,woodFirst,lanternFirst]){model.scale.setScalar(model===lanternFirst?.60:.75);model.userData.firstPerson=true;model.traverse(node=>{if(node.isMesh||node.isSprite){node.castShadow=false;node.receiveShadow=false;node.frustumCulled=false;}});}
  }
  function extinguishTorch(water=false){if(!torchLit)return;torchLit=false;if(water){say('火把被水熄灭',2);tone(115,.24,.04);}saveWorld();}
  const lightFuel={torch:{material:'wood',name:'木材',amount:150},lantern:{material:'crystal',name:'晶矿',amount:900}};
  function currentFuel(kind){return clamp(durability[kind]??durabilityMax[kind],0,durabilityMax[kind]);}
  function makeKindling(){const root=new T.Group(),wood=new T.MeshStandardMaterial({color:0x96764c,roughness:.96}),bark=new T.MeshStandardMaterial({color:0x65482d,roughness:1});const stick=new T.Mesh(new T.CylinderGeometry(.033,.052,.59,7),wood);root.add(stick);for(let i=0;i<3;i++){const strip=new T.Mesh(new T.BoxGeometry(.012,.39,.013),bark);strip.position.set(Math.sin(i*2.1)*.036,-.065,Math.cos(i*2.1)*.036);strip.rotation.y=i*2.1;root.add(strip);}root.visible=false;return root;}
  function startTorchIgnition(record=null,source='torch'){ignition={elapsed:0,targetId:record?.id??null,source};firstPersonAction=null;attackCooldown=0;desktopAttackHeld=false;say('摩擦生火中',IGNITION_DURATION);sound(105,.12,.07);}
  function toggleTorch(){if(!equipment.torch){say('先制作火把');return;}assignQuick('torch');if(ignition){say('正在摩擦生火');return;}if(torchLit){extinguishTorch();torchHeld=false;say('火把已收起',1.2);}else{const wasHeld=torchHeld;lanternLit=lanternHeld=false;torchHeld=true;if(inWater()){torchHeld=!wasHeld;say(torchHeld?'火把必须在干燥处生火':'火把已收起');}else if(!currentFuel('torch')){torchHeld=!wasHeld;say(torchHeld?'木材补燃后即可生火':'火把已收起');}else if(!canPocketCraft()||dodge>0)say('停稳后再生火');else if(torchCount<2){torchHeld=!wasHeld;say(torchHeld?'需要另一支火把或木材才能生火':'火把已收起');}else startTorchIgnition();}updateCamera(0,true);updateHud();saveWorld();}
  function toggleLantern(){if(!equipment.lantern){say('先制作提灯');return;}assignQuick('lantern');if(ignition)ignition=null;if(lanternHeld){lanternHeld=lanternLit=false;say('提灯已收起',1.2);}else{lanternHeld=true;lanternLit=currentFuel('lantern')>0;torchHeld=false;extinguishTorch();say(lanternLit?'提灯已点亮':'提灯缺少晶矿燃料',1.2);}updateCamera(0,true);updateHud();saveWorld();}
  function refillTarget(){const placed=placedLightTarget();if(placed)return {kind:placed.kind,placed,remaining:placed.remaining,lit:placed.lit};const selected=quickBar[quickSlot],kind=heldLightKind()||(['torch','lantern'].includes(selected)&&equipment[selected]?selected:null)||(equipment.torch!==equipment.lantern?equipment.torch?'torch':'lantern':null);return kind?{kind,placed:null,remaining:currentFuel(kind),lit:kind==='torch'?torchLit:lanternLit}:null;}
  function refuelLight(){if(menu!=='play'||ignition||attached||ropeClimb||dodge>0)return false;const target=refillTarget();if(!target){say('先取出照明或对准灯具');return false;}const {kind,placed,remaining,lit}=target,fuel=lightFuel[kind],maximum=durabilityMax[kind];if(placed&&placedEmitterPosition(placed).distanceTo(hunter.root.position.clone().add(v3(0,.9,0)))>2.7){say('靠近灯具补燃');return false;}
    if(kind==='torch'&&(inWater()||placed&&V.waterAt(placedEmitterPosition(placed).x,placedEmitterPosition(placed).z,placedEmitterPosition(placed).y))){say('火把需在干燥处补燃');return false;}
    let added=false,value=remaining;const hasOther=kind==='torch'&&(placed?torchCount>0:torchCount>1);if(value<maximum-.001){if(materials[fuel.material]<1){if(!value||lit||kind==='torch'&&!hasOther){say('需要'+fuel.name+' ×1');return false;}}else{materials[fuel.material]--;value=Math.min(maximum,value+fuel.amount);added=true;if(placed)placed.remaining=value;else durability[kind]=value;}}
    if(kind==='torch'&&!lit){let source=hasOther?'torch':'wood';if(!added&&!hasOther){if(materials.wood<1){say('需要木材或另一支火把引火');return false;}materials.wood--;source='wood';}if(!placed){torchHeld=true;torchLit=false;lanternHeld=lanternLit=false;assignQuick('torch');}startTorchIgnition(placed,source);}
    else if(kind==='lantern'&&!lit){if(placed)placed.lit=true;else {lanternHeld=lanternLit=true;torchHeld=false;extinguishTorch();assignQuick('lantern');}say('提灯已补燃点亮',1.5);sound(480,.15,.06);}
    else if(added){say(`${fuel.name} −1 · 燃料 ${Math.ceil(value/maximum*100)}%`,1.5);sound(480,.14,.06);}else say('燃料已满',1.2);
    syncPlacedLights();updateCamera(0,true);updateHud();saveWorld();return true;
  }
  function tickLighting(dt){if(torchLit&&inWater())extinguishTorch(true);if(torchLit)wearEquipment('torch',dt);if(lanternLit)wearEquipment('lantern',dt);const mineLamp=wornMineLamp();if(mineLamp&&underRoof())wearEquipment(mineLamp,dt);if(attached&&equipment.harness)wearEquipment('harness',dt);if(equipment.boots&&hunter.motion?.move>.15)wearEquipment('boots',dt*.25);if(!ignition)return;
    const target=ignition.targetId===null||ignition.targetId===undefined?null:placedLights.get(ignition.targetId),targetPos=target?placedEmitterPosition(target):null;if(inWater()||attached||ridingBeast||ropeClimb||dodge>0||ignition.targetId!=null&&(!target||targetPos.distanceTo(hunter.root.position.clone().add(v3(0,.9,0)))>3.1||V.waterAt(targetPos.x,targetPos.z,targetPos.y))){ignition=null;say('生火中断',1.2);return;}
    const previous=ignition.elapsed;ignition.elapsed+=dt;if(Math.floor(previous*6)!==Math.floor(ignition.elapsed*6)&&ignition.elapsed>.24&&ignition.elapsed<1.85)tone(180+Math.sin(ignition.elapsed*9)*32,.07,.021);if(ignition.elapsed>=IGNITION_DURATION){ignition=null;if(target){target.lit=target.remaining>0;}else{torchLit=equipment.torch&&currentFuel('torch')>0;torchHeld=equipment.torch;}say('火把已点燃',1.5);sound(240,.22,.08);saveWorld();}}
  function poseSparks(group,center,phase){group.position.copy(center);group.visible=phase>.18&&phase<.91;for(let i=0;i<group.children.length;i++){const spark=group.children[i],age=(phase*13+i*.123)%1;spark.visible=group.visible&&age<.75;spark.position.set(Math.sin(i*2.4)*age*.11,(.06+age*.16)*Math.sin(age*PI),Math.cos(i*2.4)*age*.09);spark.scale.setScalar((1-age)*.85+.15);}}
  function updateTorch(light,firstPerson){if(ignition&&inWater()){ignition=null;say('生火中断',1.2);}const visible=started&&!attached&&!ridingBeast,holding=visible&&equipment.torch&&torchHeld,lantern=started&&!attached&&equipment.lantern&&lanternHeld,litLantern=lantern&&lanternLit&&currentFuel('lantern')>0,lighting=visible&&!!ignition,placedIgnition=lighting&&ignition.targetId!=null,first=firstPerson&&!tabletStowedTool,walk=hunter.motion?.move||0,bob=Math.sin(walkCycle)*.018*walk;
    if(torchLit&&started&&inWater())extinguishTorch(true);
    const flame=holding&&torchLit&&!inWater(),flicker=.94+Math.sin(time*17)*.055+Math.sin(time*29)*.035;
    torchFirst.visible=holding&&first&&!placedIgnition;torchThird.visible=holding&&!firstPerson&&!placedIgnition;spareFirst.visible=lighting&&first&&ignition.source!=='wood';spareThird.visible=lighting&&!firstPerson&&ignition.source!=='wood';woodFirst.visible=lighting&&first&&ignition.source==='wood';woodThird.visible=lighting&&!firstPerson&&ignition.source==='wood';lanternFirst.visible=lantern&&first&&!lighting;lanternThird.visible=lantern&&!firstPerson&&!lighting;lanternFirst.userData.emitter.emissiveIntensity=lanternThird.userData.emitter.emissiveIntensity=litLantern?1.4:0;placedIgnitionSparks.visible=false;const ridingLantern=lantern&&first&&ridingBeast&&tool!=='sleepBow';ignitionArms.visible=first&&(lighting||Boolean(ridingLantern));firstSparks.visible=thirdSparks.visible=false;hunter[modelKey(tool)].visible=!lighting&&(!ridingBeast||tool==='sleepBow'&&ridingBeast.species.mobility==='dive');
    for(const model of [torchFirst,torchThird,spareFirst,spareThird]){model.userData.fire.visible=(model===torchFirst||model===torchThird)&&flame;model.userData.fire.scale.set(flicker,1/flicker,flicker);model.userData.fire.rotation.z=Math.sin(time*12)*.12;model.userData.fire.children.forEach((flame,i)=>{flame.material.rotation=(i-1)*.19+Math.sin(time*13+i)*.11;flame.material.opacity=(i===1?.95:.70)*flicker;flame.scale.y=(.39-i*.022)*(.92+.10*Math.sin(time*19+i*2));});}
    torchFirst.position.set(-.33,-.36+bob,-.76);torchFirst.rotation.set(.03,0,-.18);lanternFirst.position.set(-.31,-.08+bob,-.83);lanternFirst.rotation.set(.035+Math.sin(walkCycle)*walk*.07,0,Math.cos(walkCycle)*walk*.06);lanternThird.rotation.set(1.1,0,0);torchThird.rotation.set(1.25,0,.12);spareThird.rotation.set(1.25,0,-.12);
    if(holding||lantern){hunter.la.rotation.set(-.92+Math.sin(walkCycle)*walk*.12,0,.15);if(hunter.motion)hunter.motion.holdingLight=true;}else if(hunter.motion)hunter.motion.holdingLight=false;
    if(lighting){const phase=clamp(ignition.elapsed/IGNITION_DURATION,0,1),approach=clamp(phase/.16,0,1),stroke=Math.sin(ignition.elapsed*PI*12)*Math.sin(phase*PI);
      torchFirst.position.set(mix(-.34,-.18,approach),-.36+stroke*.052,-.76+stroke*.020);spareFirst.position.set(mix(.34,.18,approach),-.36-stroke*.052,-.76-stroke*.020);torchFirst.rotation.z=mix(-.18,-.68,approach)+stroke*.07;spareFirst.rotation.z=mix(.18,.68,approach)+stroke*.07;spareFirst.rotation.x=-.04;woodFirst.position.copy(spareFirst.position);woodFirst.rotation.copy(spareFirst.rotation);
      WildvaleTools.posePropHands(ignitionArms,torchFirst.position,spareFirst.position,torchFirst.rotation,spareFirst.rotation);if(placedIgnition){const record=placedLights.get(ignition.targetId);if(record)poseSparks(placedIgnitionSparks,placedEmitterPosition(record),phase);}else if(first){const tip=model=>v3(-.025,.32,0).multiplyScalar(model.scale.x).applyEuler(model.rotation).add(model.position);poseSparks(firstSparks,tip(torchFirst).lerp(tip(spareFirst),.5),phase);}
      hunter.la.rotation.set(-1.50+stroke*.16,-.1,-.56);hunter.ra.rotation.set(-1.50-stroke*.16,.1,.56);torchThird.rotation.set(1.05,0,1.02+stroke*.1);spareThird.rotation.set(1.05,0,-1.02+stroke*.1);woodThird.rotation.copy(spareThird.rotation);if(hunter.motion){hunter.motion.holdingLight=true;hunter.motion.igniting=true;hunter.motion.attacking=true;}if(!firstPerson&&!placedIgnition){hunter.model.updateWorldMatrix(true,true);const a=torchThird.localToWorld(v3(-.025,.32,0)),b=spareThird.localToWorld(v3(-.025,.32,0));poseSparks(thirdSparks,hunter.model.worldToLocal(a.lerp(b,.5)),phase);}
    }else{if(ridingLantern)WildvaleTools.posePropHands(ignitionArms,lanternFirst.position,v3(.29,-.49,-.56),lanternFirst.rotation,new T.Euler(.1,.4,-.2));if(hunter.motion)hunter.motion.igniting=false;}
    if(flame||litLantern){light.visible=true;light.color.setHex(litLantern?(inWater()?0x9ed9ee:0xc3e5df):0xffa651);light.intensity=Math.max(light.intensity,lantern?inWater()?48:30:24)*(lantern?1:flicker);light.distance=Math.max(light.distance,lantern?18:12);light.position.copy(hunter.root.position).add(v3(-Math.cos(yaw)*.36,lantern?1.36:1.76,Math.sin(yaw)*.36));}
  }
  const activeOffhand=()=>lanternFirst.visible?lanternFirst:torchFirst.visible?torchFirst:null;
  // 每支照明物品保留独立的剩余耐久，地面与岩壁的灯具按世界区块加载。
  const placedLights=new Map(),placedLightChunks=new Map(),placedLightVisuals=new Map(),placedPointLights=[];
  let nextPlacedLightId=1,placedLightClock=0,placedLightRevision=-1,placedTargetCache=null;
  const lightSurfaceRay=new T.Raycaster(),placedPickRay=new T.Ray(),placedPickSphere=new T.Sphere();
  const lightCount=kind=>kind==='torch'?torchCount:lanternCount;
  const lightSpares=kind=>kind==='torch'?torchSpares:lanternSpares;
  function setLightCount(kind,count){if(kind==='torch')torchCount=count;else lanternCount=count;equipment[kind]=count>0;}
  function addCarriedLight(kind,remaining){const count=lightCount(kind);if(count>=MAX_TORCHES)return false;if(count)lightSpares(kind).push(remaining);else durability[kind]=remaining;setLightCount(kind,count+1);return true;}
  function removeCarriedLight(kind){const count=lightCount(kind);if(!count)return null;const item={kind,remaining:durability[kind]??durabilityMax[kind],lit:kind==='torch'?torchLit:lanternLit};setLightCount(kind,count-1);durability[kind]=lightSpares(kind).shift()??durabilityMax[kind];if(kind==='torch'){torchLit=false;torchHeld=false;ignition=null;}else lanternHeld=lanternLit=false;return item;}
  function restoreLightSpares(values,count,kind){return Array.from({length:Math.max(0,count-1)},(_,i)=>clamp(values?.[i]??durabilityMax[kind],0,durabilityMax[kind]));}
  function heldLightKind(){return lanternHeld&&equipment.lantern?'lantern':torchHeld&&equipment.torch?'torch':null;}
  function addPlacedRecord(record){placedTargetCache=null;placedLights.set(record.id,record);const chunk=V.chunkId(record.x,record.z);if(!placedLightChunks.has(chunk))placedLightChunks.set(chunk,new Set());placedLightChunks.get(chunk).add(record.id);}
  function disposePlacedVisual(id){placedTargetCache=null;const visual=placedLightVisuals.get(id);if(!visual)return;visual.root.removeFromParent();const geometries=new Set(),materials=new Set();visual.root.traverse(node=>{if(node.geometry&&!node.isSprite)geometries.add(node.geometry);if(node.material)for(const m of Array.isArray(node.material)?node.material:[node.material])materials.add(m);});for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();placedLightVisuals.delete(id);}
  function clearPlacedLights(){if(placedIgnitionSparks)placedIgnitionSparks.visible=false;for(const id of [...placedLightVisuals.keys()])disposePlacedVisual(id);placedLights.clear();placedLightChunks.clear();nextPlacedLightId=1;placedLightClock=0;placedLightRevision=-1;for(const light of placedPointLights){light.visible=false;light.intensity=0;}}
  function capturePlacedLights(){return [...placedLights.values()].map(record=>({...record,normal:[...record.normal]}));}
  function validPlacedLights(records){if(records===undefined)return true;if(!Array.isArray(records)||records.length>100000)return false;const ids=new Set();return records.every(r=>{if(!r||!Number.isSafeInteger(r.id)||r.id<=0||ids.has(r.id)||!['torch','lantern'].includes(r.kind)||!['ground','wall'].includes(r.surface)||![r.x,r.y,r.z,r.remaining].every(Number.isFinite)||Math.abs(r.x)>V.EXTENT||Math.abs(r.z)>V.EXTENT||Math.abs(r.y)>400||r.remaining<0||r.remaining>durabilityMax[r.kind]||typeof r.lit!=='boolean'||!Array.isArray(r.normal)||r.normal.length!==3||!r.normal.every(Number.isFinite)||Math.abs(Math.hypot(...r.normal)-1)>.03)return false;ids.add(r.id);return true;});}
  function restorePlacedLights(records){clearPlacedLights();for(const record of records||[]){addPlacedRecord({...record,lit:record.lit&&record.remaining>0,normal:[...record.normal]});nextPlacedLightId=Math.max(nextPlacedLightId,record.id+1);}}
  function lightSurfaceHit(ray=lightSurfaceRay){const meshes=factory.housing.lightMeshes(ray===lightSurfaceRay?hunter.root.position:ray.ray.origin);for(const chunk of world.stream.active.values()){meshes.push(chunk.terrain);if(chunk.cave.visible)meshes.push(chunk.cave);}return ray.intersectObjects(meshes,false)[0]||null;}
  function aimLightSurface(){camera.updateMatrixWorld(true);lightSurfaceRay.set(camera.position,camera.getWorldDirection(v3()));lightSurfaceRay.far=camera.position.distanceTo(hunter.root.position)+5;return lightSurfaceHit();}
  function placedModelPosition(record){const n=v3().fromArray(record.normal),position=v3(record.x,record.y,record.z);if(record.surface==='wall'){position.addScaledVector(n,record.kind==='torch'?.19:.25);position.y+=record.kind==='torch'?.12:.27;}else position.y+=record.kind==='torch'?.27:.62;return position;}
  function placedEmitterPosition(record){const pos=placedModelPosition(record);if(record.kind==='torch'){const direction=record.surface==='wall'?v3(record.normal[0]*.48,.88,record.normal[2]*.48).normalize():UP;pos.addScaledVector(direction,.40);}else pos.y-=.38;return pos;}
  function makePlacedVisual(record){const root=new T.Group(),model=record.kind==='torch'?makeTorch():makeLantern(),anchor=v3(record.x,record.y,record.z);root.name=record.kind==='torch'?'放置火把':'放置提灯';root.position.copy(anchor);root.add(model);model.position.copy(placedModelPosition(record).sub(anchor));model.visible=true;
    if(record.surface==='wall'){const n=v3().fromArray(record.normal),out=v3(n.x,0,n.z).normalize(),mount=new T.Group(),material=new T.MeshStandardMaterial({color:0x70584a,roughness:.68,metalness:.55});root.add(mount);mount.quaternion.setFromUnitVectors(v3(0,0,1),out);mount.position.copy(out).multiplyScalar(.019);
      const plate=new T.Mesh(new T.BoxGeometry(.15,.27,.035),material);mount.add(plate);for(const y of [-.09,.09]){const nail=new T.Mesh(new T.CylinderGeometry(.022,.022,.045,6),material);nail.rotation.x=PI/2;nail.position.set(0,y,.025);mount.add(nail);}const rod=new T.Mesh(new T.CylinderGeometry(.026,.034,.27,7),material);rod.rotation.x=PI/2;rod.position.set(0,record.kind==='torch'?.03:.25,.13);mount.add(rod);if(record.kind==='torch'){const ring=new T.Mesh(new T.TorusGeometry(.071,.017,6,12),material);ring.rotation.x=PI/2;ring.position.set(0,.03,.25);mount.add(ring);model.quaternion.setFromUnitVectors(UP,v3(out.x*.48,.88,out.z*.48).normalize());}else{const hook=new T.Mesh(new T.TorusGeometry(.064,.016,6,12,PI*1.5),material);hook.rotation.y=PI/2;hook.position.set(0,.26,.25);mount.add(hook);}}
    world.world.add(root);placedLightVisuals.set(record.id,{root,model});return placedLightVisuals.get(record.id);}
  function activeLightIds(){const ids=new Set();for(const chunk of world.stream.active.keys())for(const id of placedLightChunks.get(chunk)||[])ids.add(id);return ids;}
  function ensureLightPool(){if(placedPointLights.length)return;for(let i=0;i<6;i++){const light=new T.PointLight(0xffae65,0,12,2);light.visible=false;scene.add(light);placedPointLights.push(light);}}
  function supportPlacedLight(record){if(record.surface==='ground'){const floor=factory.housing.floorAt(record.x,record.z,record.y)??V.walkFloor(record.x,record.z,record.y+.05);if(Number.isFinite(floor)&&Math.abs(floor-record.y)>.35){record.y=floor;disposePlacedVisual(record.id);}}else{
      const n=v3().fromArray(record.normal),anchor=v3(record.x,record.y,record.z),ray=new T.Raycaster(anchor.clone().addScaledVector(n,.43),n.clone().negate(),0,.88);const hit=lightSurfaceHit(ray);if(!hit||hit.point.distanceTo(anchor)>.29){const pos=anchor.addScaledVector(n,.13),floor=factory.housing.floorAt(pos.x,pos.z,pos.y)??V.walkFloor(pos.x,pos.z,pos.y);if(Number.isFinite(floor)){const oldChunk=V.chunkId(record.x,record.z),newChunk=V.chunkId(pos.x,pos.z);if(oldChunk!==newChunk){const old=placedLightChunks.get(oldChunk);old?.delete(record.id);if(old?.size===0)placedLightChunks.delete(oldChunk);if(!placedLightChunks.has(newChunk))placedLightChunks.set(newChunk,new Set());placedLightChunks.get(newChunk).add(record.id);}record.surface='ground';record.x=pos.x;record.z=pos.z;record.y=floor;record.normal=[0,1,0];disposePlacedVisual(record.id);}}}}
  function lightReachesPlayer(emitter,observer,observerCell){const sourceCell=V.tunnelAt(emitter.x,emitter.z,emitter.y);if(!observerCell&&!sourceCell)return true;if(sourceCell?.natural!==undefined&&sourceCell.natural===observerCell?.natural)return true;const count=Math.min(12,Math.ceil(emitter.distanceTo(observer)/1.25));for(let i=1;i<count;i++){const point=observer.clone().lerp(emitter,i/count);if(point.y<V.height(point.x,point.z)-.10&&!V.tunnelAt(point.x,point.z,point.y))return false;}return true;}
  function syncPlacedLights(){if(!world||!hunter)return;const ids=activeLightIds(),player=hunter.root.position,near=[];if(placedLightRevision!==world.mining.highlightRevision){placedLightRevision=world.mining.highlightRevision;for(const id of ids)supportPlacedLight(placedLights.get(id));}
    for(const id of [...placedLightVisuals.keys()])if(!ids.has(id))disposePlacedVisual(id);for(const id of ids){const record=placedLights.get(id),visual=placedLightVisuals.get(id)||makePlacedVisual(record);if(record.kind==='torch'){const flame=visual.model.userData.fire;flame.visible=record.lit;flame.scale.set(1+Math.sin(time*12+id)*.06,1+Math.sin(time*17+id)*.08,1);const p=placedEmitterPosition(record);if(record.lit&&V.waterAt(p.x,p.z,p.y)){record.lit=false;flame.visible=false;}}if(record.kind==='lantern')visual.model.userData.emitter.emissiveIntensity=record.lit&&record.remaining>0?1.4:0;if(record.lit&&record.remaining>0){const emitter=placedEmitterPosition(record),distance=emitter.distanceTo(player);if(distance<(record.kind==='torch'?15:22))near.push({record,emitter,distance});}}
    ensureLightPool();near.sort((a,b)=>a.distance-b.distance);const limit=controlMode==='mobile'?3:6,observer=player.clone().add(v3(0,1.25,0)),observerCell=V.tunnelAt(observer.x,observer.z,observer.y),selected=[];for(const entry of near){if(lightReachesPlayer(entry.emitter,observer,observerCell))selected.push(entry);if(selected.length>=limit)break;}for(let i=0;i<placedPointLights.length;i++){const light=placedPointLights[i],entry=selected[i];light.visible=!!entry;if(!entry){light.intensity=0;continue;}const lantern=entry.record.kind==='lantern',water=V.waterAt(entry.emitter.x,entry.emitter.z,entry.emitter.y);light.position.copy(entry.emitter);light.color.setHex(lantern?(water?0x9ed9ee:0xc3e5df):0xffa651);light.intensity=lantern?(water?37:28):22*(.94+.06*Math.sin(time*17+entry.record.id));light.distance=lantern?16:11;}}
  function tickPlacedLights(dt){placedLightClock+=dt;if(placedLightClock<.5)return;const elapsed=placedLightClock;placedLightClock=0;for(const record of placedLights.values())if(record.lit){if(record.kind==='torch'){const pos=placedEmitterPosition(record);if(V.waterAt(pos.x,pos.z,pos.y)){record.lit=false;continue;}}record.remaining=Math.max(0,record.remaining-elapsed);if(!record.remaining)record.lit=false;}}
  function placedLightTarget(){if(!placedLightVisuals.size||attached||ridingBeast||ropeClimb)return null;const signature=[...camera.position.toArray(),...camera.quaternion.toArray(),...hunter.root.position.toArray(),world.mining.highlightRevision,placedLightVisuals.size].join(',');if(placedTargetCache?.signature===signature)return placedTargetCache.record;camera.updateMatrixWorld(true);placedPickRay.set(camera.position,camera.getWorldDirection(v3()));let best=null,distance=Infinity;const eye=hunter.root.position.clone().add(v3(0,1.15,0));for(const id of placedLightVisuals.keys()){const r=placedLights.get(id),center=placedModelPosition(r);if(r.kind==='lantern')center.y-=.28;if(center.distanceTo(eye)>3.8)continue;placedPickSphere.set(center,.42);const hit=placedPickRay.intersectSphere(placedPickSphere,v3());if(!hit)continue;const d=hit.distanceTo(camera.position);if(d<distance){distance=d;best=r;}}if(best){const wall=aimLightSurface();if(wall&&wall.distance+.18<distance)best=null;}placedTargetCache={signature,record:best};return best;}
  function placeHeldLight(){if(menu!=='play'||attached||ridingBeast||ropeClimb||ignition)return false;const kind=heldLightKind();if(!kind){say('先取出火把或提灯');return false;}const hit=aimLightSurface();if(!hit||hit.point.distanceTo(hunter.root.position.clone().add(v3(0,.9,0)))>4.2||!hit.face){say('靠近地面或岩壁放置');return false;}const normal=hit.face.normal.clone().applyMatrix3(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();if(normal.dot(lightSurfaceRay.ray.direction)>0)normal.negate();const surface=normal.y>=.55?'ground':Math.abs(normal.y)<.55?'wall':null;if(!surface){say('此处无法安装照明');return false;}if(surface==='ground')normal.copy(UP);else normal.set(normal.x,0,normal.z).normalize();const {x,y,z}=hit.point;if([...placedLights.values()].some(r=>Math.hypot(r.x-x,r.y-y,r.z-z)<.62)){say('此处已有照明');return false;}const item=removeCarriedLight(kind),record={id:nextPlacedLightId++,kind,surface,x,y,z,normal:normal.toArray(),remaining:item.remaining,lit:item.lit};addPlacedRecord(record);if(kind==='torch'){const pos=placedEmitterPosition(record);if(V.waterAt(pos.x,pos.z,pos.y)||!record.remaining)record.lit=false;}syncPlacedLights();applyEquipment();updateHud();say(surface==='wall'?'已安装照明':'已放置照明',1.3);saveWorld();return true;}
  function takePlacedLight(record){if(!record||!placedLights.has(record.id))return false;if(ignition?.targetId===record.id)ignition=null;const kind=record.kind,empty=lightCount(kind)===0;if(!addCarriedLight(kind,record.remaining)){say('背包中的照明已满');return true;}placedLights.delete(record.id);const chunk=V.chunkId(record.x,record.z),bucket=placedLightChunks.get(chunk);bucket?.delete(record.id);if(bucket?.size===0)placedLightChunks.delete(chunk);disposePlacedVisual(record.id);if(empty&&!heldLightKind()){if(kind==='torch'){torchHeld=true;torchLit=record.lit&&!inWater()&&record.remaining>0;}else {lanternHeld=true;lanternLit=record.lit&&record.remaining>0;}}assignQuick(kind);syncPlacedLights();applyEquipment();updateHud();say('已取回'+recipes[kind].name,1.3);saveWorld();return true;}


  let pendingSave=null,saveBlocked=false,lastSavedAt=0,lastStoredRaw;
  const validSeed=seed=>Number.isInteger(seed)&&seed>=0&&seed<=4294967295;
  const randomSeed=()=>Math.floor(Math.random()*4294967296);
  const wildernessStartDefault=()=>!reviewParams.has('review')||reviewParams.has('wildernessReview');
  let initialTerrainVersion,initialFrontierStart=false;
  const generationOf=data=>data.terrainVersion??1;
  const validGeneration=version=>Number.isInteger(version)&&version>=1&&version<=6;
  const newTerrainVersion=()=>!reviewParams.has('review')||reviewParams.has('resourceReview')?6:reviewParams.has('survivalReview')?5:reviewParams.has('oceanReview')?4:reviewParams.has('wideReview')?3:2;
  function initialSeed(){initialFrontierStart=wildernessStartDefault();if(saveEnabled){try{const raw=localStorage.getItem(SAVE_KEY);if(raw){const data=JSON.parse(raw);if(data.version===1&&(data.seed===undefined||data.seed===null||validSeed(data.seed))) {initialTerrainVersion=validGeneration(generationOf(data))?generationOf(data):1;initialFrontierStart=data.frontierStart===true;return data.seed??null;}}}catch(_){}}
    if(reviewParams.has('review')&&!reviewParams.has('mapReview'))return null;initialTerrainVersion=reviewParams.has('legacyTerrain')?1:newTerrainVersion();const requested=reviewParams.get('seed');return requested!==null&&validSeed(Number(requested))?Number(requested):randomSeed();}
  function requestedSeed(fallback){const input=$('seedInput'),value=input.value.trim();if(!value)return fallback;if(!/^\d+$/.test(value)||!validSeed(Number(value))){input.setCustomValidity('请输入 0 至 4294967295 的整数种子');input.reportValidity();return undefined;}input.setCustomValidity('');return Number(value);}
  const seedLabel=()=>V.currentSeed()===null?'经典山谷':`种子 ${V.currentSeed()}`;
  function refreshSeedLabel(){$('worldSeed').textContent=seedLabel();$('mapSeed').textContent=seedLabel();show('biomeLegend',V.currentSeed()!==null);show('mapScaleLabel',V.currentTerrainVersion()>=3);$('mapScale').value=V.currentTerrainVersion()>=6?'region':'local';const legend=$('biomeLegend');legend.replaceChildren();for(const [,biome] of V.availableBiomes()){const span=document.createElement('span'),dot=document.createElement('i');dot.style.background='#'+biome.color.toString(16).padStart(6,'0');span.append(dot,biome.name);legend.append(span);}}
  let audioContext,silentEcology=false,jumpFlight=null,groundedBefore=false;
  const jumpReviewEvents=reviewParams.has('jumpReview')?[]:null;
  const cameraTarget=v3(), cameraPosition=v3();
  const surfaceRay=new T.Raycaster(), normalMatrix=new T.Matrix3();
  const cutGeometry=new T.PlaneGeometry(1,.145);
  const cutMaterial=new T.MeshBasicMaterial({color:0x593b30,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const deepCutMaterial=new T.MeshBasicMaterial({color:0x793c31,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const daySky=new T.Color(0xcbdfe2), nightSky=new T.Color(0x253d60), dayFog=new T.Color(0xa9c7ca), nightFog=new T.Color(0x243a51);
  const caveDark=new T.Color(0x242220), submergedCaveDark=new T.Color(0x1a2525);
  function say(text,seconds=2){if(silentEcology)return;$('toast').textContent=text.replace(/按 E(?=\s)/g,controlMode==='mobile'?'互动':`按 ${actionLabel('KeyE')}`);toastTimer=seconds;show('toast',true);}
  // Safari 只允许在用户真实操作期间解锁声音；从后台恢复后也要重新检查音频状态。
  function unlockAudio(){try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;audioContext ||= new Audio();if(audioContext.state!=='running'&&audioContext.state!=='closed')audioContext.resume()?.catch(()=>{});}catch(_){}}
  function tone(freq,dur,volume){if(document.hidden||audioContext?.state!=='running')return;try{const now=audioContext.currentTime,o=audioContext.createOscillator(),g=audioContext.createGain();o.type=freq<140?'triangle':'sine';o.frequency.setValueAtTime(freq,now);o.frequency.exponentialRampToValueAtTime(freq*.68,now+dur);g.gain.setValueAtTime(volume,now);g.gain.exponentialRampToValueAtTime(.001,now+dur);o.connect(g).connect(audioContext.destination);o.onended=()=>{o.disconnect();g.disconnect();};o.start(now);o.stop(now+dur);}catch(_){}}
  function sound(freq,dur=.15,volume=.07){if(silentEcology||document.hidden)return;if(!audioContext)unlockAudio();if(!audioContext||audioContext.state!=='running')return;if(graphicsQuality==='high'&&window.WildvaleHD?.cue(audioContext,freq,volume,miningActive(),beast,Boolean(firearms[tool]),()=>tone(freq,dur,volume)))return;tone(freq,dur,volume);}
  function jumpSurface(pos){
    const cave=V.tunnelAt(pos.x,pos.z,pos.y),region=V.biomeAt(pos.x,pos.z),depth=V.miningDepthAt(pos.x,pos.z,pos.y);
    if(V.caveFluid(pos.x,pos.z,pos.y)==='water'||(!cave||cave.openTop)&&V.wetGround(pos.x,pos.z,.17)&&pos.y<.7)return 'water';
    if(cave&&!cave.openTop||depth>=2.4)return 'rock';
    if(depth>.06)return 'dirt';
    if(region==='frost')return 'snow';
    if(['rock','volcano','alpine'].includes(region))return 'rock';
    if(V.pathDistance(pos.x,pos.z)<1.7||['scrub','desert','coast','wetland'].includes(region))return 'dirt';
    return 'grass';
  }
  function jumpContact(kind,pos,impact=0){
    if(silentEcology||document.hidden||menu!=='play')return;
    if(!audioContext)unlockAudio();const surface=jumpSurface(pos),played=Boolean(window.WildvaleJumpAudio?.play(audioContext,kind,surface,impact));
    if(jumpReviewEvents)jumpReviewEvents.push({kind,surface,impact,played});
  }
  function resetJumpContact(){jumpFlight=null;groundedBefore=false;window.WildvaleHD?.cancelFootsteps?.();}
  function updateJumpContact(next,floor,landed,impact,dt){
    if(!landed){
      if(!jumpFlight&&groundedBefore)jumpFlight={explicit:false,time:0,peak:0};
      if(jumpFlight){jumpFlight.time+=dt;jumpFlight.peak=Math.max(jumpFlight.peak,next.y-floor-.025);}
      groundedBefore=false;return;
    }
    if(jumpFlight&&(jumpFlight.explicit?jumpFlight.peak>.055&&impact>.5:jumpFlight.time>=.12&&jumpFlight.peak>.16&&impact>=2.4))jumpContact('land',next,impact);
    jumpFlight=null;groundedBefore=true;
  }
  function groundedForFootsteps(){const pos=hunter.root.position;return !attached&&!ridingBeast&&!ropeClimb&&!jumpFlight&&vertical<=.1&&pos.y-groundLevel(pos.x,pos.z)<=.10&&!inWater();}
  function resizeView(){
    const mobile=controlMode==='mobile',viewport=window.visualViewport,root=document.documentElement;
    // 旋转时以布局视口为边界，避免旧宽度把窄屏页面撑开后反复触发自动缩放。
    const visible=mobile&&viewport&&Math.abs(viewport.scale-1)<.01;
    const width=Math.max(1,Math.round(visible?Math.min(root.clientWidth,viewport.width):root.clientWidth));
    const height=Math.max(1,Math.round(visible?Math.min(root.clientHeight,viewport.height):root.clientHeight));
    const aspect=width/height,landscape=aspect>=1;
    if(mobile&&(camera.aspect>=1)!==landscape)clearTouchInput();
    document.body.style.setProperty('--game-width',`${width}px`);document.body.style.setProperty('--game-height',`${height}px`);
    document.body.dataset.orientation=landscape?'landscape':'portrait';if(started&&controlMode==='mobile'&&(menu==='play'||layoutEditing))applyTouchLayout();
    camera.aspect=aspect;camera.fov=mobile&&!landscape?78:66;camera.updateProjectionMatrix();
    if(viewTools)viewTools.position.set(mobile&&!landscape?.23:.31,-.38,-.82);
    const high=graphicsQuality==='high',budget=sustainableHD()?(G.tabletDevice?780000:600000):mobile?950000:high?1450000:1900000,base=Math.min(devicePixelRatio,mobileGPU||mobile?1:1.3,Math.sqrt(budget/(width*height)));
    const ratio=Math.max(.28,base*performanceTiers[performanceTier].scale);document.body.dataset.renderScale=ratio.toFixed(2);
    const currentSize=renderer.getSize(new T.Vector2());if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
    if(currentSize.x!==width||currentSize.y!==height)renderer.setSize(width,height,false);
    pipeline?.resize();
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
  function releasePointer(element,id){if(typeof id==='number'&&element?.hasPointerCapture?.(id))try{element.releasePointerCapture(id);}catch(_){}}
  function clearTouchInput(){physicalHeld.clear();if(verticalPointer){const button=$(verticalPointer.id);button.classList.remove('touch-held');releasePointer(button,verticalPointer.pointer);verticalPointer=null;}touchVertical=0;const stick=stickPointer,strike=attackPointer;stickPointer=attackPointer=null;desktopAttackHeld=false;touchMove.set(0,0,0);touchRunning=false;$('touchRun').setAttribute('aria-pressed','false');$('touchKnob').style.transform='translate(-50%,-50%)';$('touchAttack').classList.remove('touch-held');releasePointer($('touchStick'),stick);releasePointer($('touchAttack'),strike);const pointers=[...viewPointers.keys()];viewPointers.clear();for(const id of pointers)releasePointer(renderer.domElement,id);}
  function applyGraphicsQuality(){
    const mobile=controlMode==='mobile',high=graphicsQuality==='high',fast=mobile&&!high,profile=performanceTiers[performanceTier];
    document.body.dataset.graphicsQuality=graphicsQuality;
    for(const button of document.querySelectorAll('button[data-graphics-quality]'))button.setAttribute('aria-pressed',String(button.dataset.graphicsQuality===graphicsQuality));
    const shadows=!fast&&(high||performanceTier<4),size=Math.max(384,Math.round((mobileGPU&&high?(G.tabletDevice?1280:1024):mobile?(high?1536:1024):high?2048:1536)*profile.shadow/128)*128);
    if(sun.shadow.map&&(sun.shadow.mapSize.x!==size||!shadows)){sun.shadow.map.dispose();sun.shadow.map=null;}
    sun.shadow.mapSize.set(size,size);renderer.shadowMap.enabled=shadows;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=shadows;shadowUpdatedAt=-Infinity;
    const shadowRadius=high?37:48,shadowCamera=sun.shadow.camera;shadowCamera.left=shadowCamera.bottom=-shadowRadius;shadowCamera.right=shadowCamera.top=shadowRadius;shadowCamera.updateProjectionMatrix();sun.shadow.normalBias=high?.013:.023;sun.shadow.bias=high?-.00012:-.0002;
    pipeline.enabled=Boolean((high||!mobile&&!softwareRenderer&&performanceTier<3&&pipeline.hdrSupported)&&pipeline.supported);pipeline.setCinematic(high,mobile);pipeline.setEffectDetail?.(profile.detail);window.WildvaleHD?.setPerformance?.(performanceTier);G.setCoverFactor((fast?.45:mobile?.70:1)*profile.grass);
    if(world)for(const chunk of world.stream.active.values())G.applyCoverFactor(chunk.cover);
    resizeView();updateFrameRateStatus();
  }
  async function selectGraphicsQuality(mode){
    if(!['normal','high'].includes(mode))return;
    preferredQuality=mode;
    const status=text=>document.querySelectorAll('[data-quality-status]').forEach(node=>node.textContent=text);
    if(mode==='high'&&graphicsQuality!=='high'){
      WildvaleDownloads.begin();status('正在下载进入高清所需资源…');if(menu==='start')$('startBtn').disabled=true;
      hdLoading ||= Promise.all([
        WildvaleDownloads.loadScript('hd-pack.js',()=>!!window.WildvaleHD),
        WildvaleDownloads.loadScript('hd-models.js',()=>!!window.WildvaleLibrary)
      ]);
      try{await hdLoading;}catch(error){hdLoading=null;if(preferredQuality==='high'){WildvaleDownloads.failed(error);status('高清脚本暂未下载完成，可重试或选择普通。');}console.warn(error);return;}
      if(preferredQuality!==mode)return;
    }
    const changed=graphicsQuality!==mode;graphicsQuality=mode;if(changed)resetPerformance();try{localStorage.setItem(QUALITY_KEY,mode);}catch(_){}
    window.WildvaleHD?.setEnabled(mode==='high',scene,world,visualAnimals());
    if(mode==='high')window.WildvaleHD.preload();
    applyGraphicsQuality();if(menu==='start'&&!saveBlocked)$('startBtn').disabled=false;if(mode==='high'){WildvaleDownloads.ready();status(location.protocol==='file:'?'高清模式已就绪':'高清模式已就绪，其余素材后台下载');}else{WildvaleDownloads.hide();status('普通材质包');}
    if(mode==='high'&&location.protocol!=='file:'&&(cacheServiceUnavailable||!navigator.serviceWorker))WildvaleDownloads.background();
  }
  function selectControlMode(mode,persist=true){if(!['desktop','mobile'].includes(mode))return;clearTouchInput();keys.clear();controlMode=mode;resetPerformance();document.body.dataset.controlMode=mode;const mobile=mode==='mobile';if(mobile&&document.pointerLockElement){hasLock=false;document.exitPointerLock();}for(const button of document.querySelectorAll('[data-control-mode]'))if(button.tagName==='BUTTON')button.setAttribute('aria-pressed',String(button.dataset.controlMode===mode));if(persist)try{localStorage.setItem(CONTROL_KEY,mode);}catch(_){}applyGraphicsQuality();show('mobileControls',mobile&&started&&menu==='play');$('closeMap').textContent='返回';$('closeWorkshop').textContent='返回';refreshBindingHints();}
  function initialize(){
    renderer=new T.WebGLRenderer({antialias:true,powerPreference:mobileGPU?'default':'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;$('game').appendChild(renderer.domElement);renderer.domElement.addEventListener('webglcontextlost',event=>{event.preventDefault();gpuLost=true;clearTouchInput();if(started&&menu==='play')setMenu('pause');else saveWorld();});renderer.domElement.addEventListener('webglcontextrestored',()=>{gpuLost=false;performanceTier=Math.max(performanceTier,3);applyGraphicsQuality();});
    const gl=renderer.getContext(),debugGpu=gl.getExtension('WEBGL_debug_renderer_info');if(debugGpu)softwareRenderer=/swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(debugGpu.UNMASKED_RENDERER_WEBGL)||'');
    pipeline=G.createPipeline(renderer);
    scene=new T.Scene();scene.background=daySky.clone();scene.fog=new T.Fog(dayFog.clone(),18,45);
    camera=new T.PerspectiveCamera(66,innerWidth/innerHeight,.1,700);scene.add(camera);weatherVisual=new weather.WeatherVisuals(scene);
    ambient=new T.HemisphereLight(0xd6e6f5,0x74664e,1.35);scene.add(ambient);
    sun=new T.DirectionalLight(0xffdfaa,3.65);sun.castShadow=true;sun.shadow.mapSize.set(1536,1536);sun.shadow.camera.left=-48;sun.shadow.camera.right=48;sun.shadow.camera.top=48;sun.shadow.camera.bottom=-48;sun.shadow.camera.near=3;sun.shadow.camera.far=190;sun.shadow.normalBias=.023;sun.shadow.bias=-.0002;scene.add(sun,sun.target);
    for(let i=0;i<4;i++){const shadow=G.shadow();contactShadows.push(shadow);scene.add(shadow);}
    const shader=new T.ShaderMaterial({uniforms:{top:{value:new T.Color(0x85b8d1)},bottom:{value:daySky.clone()},direction:{value:v3(.6,.6,-.4).normalize()},cloudCover:{value:0},cloudTime:{value:0},dayFactor:{value:1}},vertexShader:'varying vec3 vDir;void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`uniform vec3 top,bottom,direction;uniform float cloudCover,cloudTime,dayFactor;varying vec3 vDir;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
       void main(){vec3 d=normalize(vDir);float h=smoothstep(-.03,.48,d.y);float facing=max(dot(d,direction),0.);float daylight=dayFactor;float haze=pow(facing,8.)*daylight*(1.-cloudCover*.75);float disc=pow(facing,850.)*(1.-cloudCover);vec2 p=d.xz/(max(.08,d.y)+.2)*3.6+vec2(cloudTime*.009,cloudTime*.004);float n=noise(p)*.55+noise(p*2.03)*.28+noise(p*4.1)*.12+noise(p*8.03)*.05;float c=smoothstep(.68-cloudCover*.39,.85-cloudCover*.40,n)*smoothstep(.015,.23,d.y)*(.33+cloudCover*.67);vec3 color=mix(bottom,top,h)+haze*vec3(.28,.17,.08)+disc*mix(vec3(.25,.37,.65),vec3(2.2,1.65,1.0),daylight);vec3 cloudColor=mix(bottom,mix(vec3(.035,.06,.12),vec3(.80,.83,.86),daylight),.52);color=mix(color,cloudColor,c*(.52+.48*daylight));gl_FragColor=vec4(color,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,side:T.BackSide,depthWrite:false});
    // 预处理指令单独成行，便于 WebGL 驱动编译。
    shader.fragmentShader=shader.fragmentShader.replace('; #include',';\n#include');
    sky=new T.Mesh(new T.SphereGeometry(550,24,16),shader);sky.frustumCulled=false;scene.add(sky);
    const seed=initialSeed();V.configureWorld(seed,initialTerrainVersion,initialFrontierStart);world=buildWorld(scene);medicine=world.frontierStart?0:2;fauna=new window.WildvaleFauna.FaunaWorld(world);connectRemoteEcology();prepareWildlifeTame();hunter=buildHunter(scene);refreshSeedLabel();viewTools=new T.Group();camera.add(viewTools);viewTools.position.set(.31,-.38,-.82);viewTools.userData.firstPerson=true;for(const name of Object.keys(toolNames).map(modelKey)){const model=hunter[name].clone(true);model.name=name;model.position.set(0,0,0);model.rotation.set(.32,-.12,-.43);model.scale.setScalar(.55);model.add(WildvaleTools.makeHand());model.traverse(n=>{if(n.isMesh){n.castShadow=false;n.receiveShadow=false;n.frustumCulled=false;}});viewTools.add(model);}viewTools.visible=false;initializeTorch();shotTrace=new T.Line(new T.BufferGeometry().setFromPoints([v3(),v3()]),new T.LineBasicMaterial({color:0xffe2a4,transparent:true,opacity:0,depthWrite:false}));shotTrace.frustumCulled=false;shotTrace.visible=false;scene.add(shotTrace);initializeMiningDebris();
    factory=new window.WildvaleFactory({world:()=>world,player:()=>hunter.root.position,materials,equipment,climate:pos=>{const c=weather.climate(pos,time,timeOfDay),w=weatherAt(pos);return {temperature:c.temperature,rain:w.particle==='rain',sun:Math.max(0,Math.sin((timeOfDay-6)*PI/12))*(1-w.cloud*.8)};},underground:()=>boat.boarded||attached||ridingBeast||underRoof()||hunter.root.position.y<V.baseHeight(hunter.root.position.x,hunter.root.position.z)-3,changed:()=>{placedLightRevision=-1;syncCampStations();saveWorld();updateHud();},terrain:()=>{mapImage=null;settleExcavatedEntities();},mined:type=>{if(type==='copper')equipment.copperAge=true;if(type==='iron'){equipment.copperAge=true;equipment.ironAge=true;}}});
    applyEquipment();initializePopulation();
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
  function connectRemoteEcology(){
    world.territories=new Map();world.rebuildingRemote=false;world.legacyRemoteCount=0;world.mobilityRemoteCount=0;
    world.onRemoteChunk=id=>{fauna.addRemoteAnimals(id);registerRemoteTerritory(id);};
  }
  function registerRemoteTerritory(id){
    // 每个 180 米区域只有一个随机候选巢域，湿地、草甸和高地选择不同巨兽。
    const b=V.chunkArea(id),ix=Math.round((b.x+V.EXTENT)/36),iz=Math.round((b.z+V.EXTENT)/36);
    const random=V.regionRandom(Math.floor(ix/5)*10000+Math.floor(iz/5),0x671a2);
    const legacy=world.stream.remote.size<=world.legacyRemoteCount,newMobility=world.stream.remote.size>world.mobilityRemoteCount;
    const x=b.x+b.w/2,z=b.z+b.h/2,biome=V.biomeAt(x,z),candidate=ix%5===Math.floor(random()*5)&&iz%5===Math.floor(random()*5);
    const ocean=V.currentTerrainVersion()>=4&&V.seaBiomes.includes(biome);
    if(!candidate&&(legacy||!['water','river','volcano','frost',...(newMobility?['alpine']:[]),...V.seaBiomes].includes(biome)||V.regionRandom(id,0x859bb2)()>(ocean?.065:.20)))return;
    if(legacy&&(['water','river','volcano','frost'].includes(biome)||height(x,z)<2))return;
    const mobilityChoice=V.regionRandom(id,0x8831a2)();
    let base=(!legacy&&regionalGiants.find(s=>s.region===(biome==='desert'?'scrub':biome)&&!s.mobility))||speciesList[biome==='wetland'||biome==='riparian'?2:biome==='rock'||biome==='alpine'?0:1];
    if(newMobility&&biome==='alpine'&&mobilityChoice<.56)base=speciesById('skywing');
    if(newMobility&&biome==='water'&&V.waterDepth(x,z)>8&&mobilityChoice<.78)base=speciesById('abyssFin');
    if(ocean)base=speciesById(({shallowSea:'reefCrab',reef:'reefCrab',openSea:'tideRay',deepSea:'deepWhale',trench:'trenchLamp'})[biome]);
    if(!base.amphibious&&height(x,z)<2)return;
    const candidates=[[x,z],[x+12,z],[x-12,z],[x,z+12],[x,z-12],[x+9,z+9],[x-9,z-9]];
    if(base.mobility==='dive')candidates.push([x+6,z],[x-6,z],[x,z+6],[x,z-6],[x+6,z+6],[x-6,z-6]);
    // 原地表高程用于复现旧版领地；深水候选另外检查真实水深。
    const safe=candidates.filter(([px,pz])=>!V.protectedGround(px,pz)&&(base.mobility==='dive'?V.waterDepth(px,pz)>4.5:base.amphibious||!V.wetGround(px,pz)&&V.baseHeight(px,pz)>2)&&Math.abs(V.baseHeight(px,pz)-V.baseHeight(x,z))<(base.marineDepth?22:6));
    if(safe.length<4||!legacy&&V.biomeAt(...safe[0])!==biome)return;
    const matching=base.model?safe.filter(p=>V.biomeAt(...p)===biome):safe;
    const species={...base,...(ocean?{region:biome}:{}),territory:id,home:safe[0],rest:matching[1]||matching[0]||safe[1],route:safe,heading:Math.floor(random()*360),habitat:base.model?base.habitat:base.name+'栖息地'};
    const center=ground(...species.rest),visual=V.group(world.world,center.toArray());
    for(let i=0;i<7;i++){const a=i*PI*2/7,r=4.5+i%2;V.shape(visual,petRole(base.id)==='rock'?geo.rock:geo.cone,petRole(base.id)==='rock'?p.rock:p.darkGrass,[Math.cos(a)*r,petRole(base.id)==='rock'?.6:.35,Math.sin(a)*r],petRole(base.id)==='rock'?[1.8,1.5,1.6]:[.65,.85,.65],[0,a,.12]);}
    world.stream.remoteObjects.get(id).push(visual);world.world.remove(visual);
    world.territories.set(id,species);world.habitats.push({species,center,visual,discovered:false});
    if(world.rebuildingRemote)return;
    createCreature(species,{founder:true,sex:'male',position:creaturePosition(species,...safe[0],true)});
    const mother=createCreature(species,{founder:true,sex:'female',slot:1,position:creaturePosition(species,...safe[2],true)});
    createCreature(species,{founder:true,sex:'female',maturity:.32,slot:2,mother,position:creaturePosition(species,...safe[3],Boolean(species.marineDepth))});
  }
  function initializePopulation(){
    // 保证每种巨兽初始有一对成年个体和一只幼崽，三群分别生活在原栖息地。
    for(const species of speciesList)createCreature(species,{founder:true,sex:'male'});
    for(const species of speciesList){const mother=createCreature(species,{founder:true,sex:'female',slot:1});createCreature(species,{founder:true,sex:'female',maturity:.32,slot:2,mother});}
  }
  function updateLight(){const d=clamp(Math.sin((timeOfDay-6)/24*PI*2)*1.45+.15,0,1),a=(timeOfDay-6)/24*PI*2;ambient.intensity=mix(.72,1.24,d);sun.intensity=mix(.26,3.65,d);sun.color.set(0x8dacec).lerp(new T.Color(0xffe1b1),d);const center=graphicsQuality==='high'?(menu==='start'?camera.position.clone():hunter.root.position.clone()):beastDist()>60?hunter.root.position.clone():beast.root.position.clone().lerp(hunter.root.position,.68);sun.position.copy(center).add(v3(Math.cos(a)*75,18+Math.max(.1,Math.sin(a))*62,-58));sun.target.position.copy(center);scene.fog.color.copy(nightFog).lerp(dayFog,d);scene.background.copy(nightSky).lerp(daySky,d);sky.material.uniforms.bottom.value.copy(scene.fog.color);sky.material.uniforms.top.value.set(0x152746).lerp(new T.Color(0x4e8dc8),d);sky.material.uniforms.direction.value.copy(sun.position).sub(center).normalize();sky.position.copy(camera.position);
    const underground=menu!=='start'&&underRoof(),underwater=V.waterAt(camera.position.x,camera.position.z,camera.position.y),airborne=ridingBeast?.species.mobility==='flight'&&ridingBeast.root.position.y-flightFloor(ridingBeast.root.position.x,ridingBeast.root.position.z)>4;
    sky.visible=!underground&&!underwater;scene.fog.near=underwater?2:airborne?25:23;scene.fog.far=underwater?34:airborne?95:50;
    const high=graphicsQuality==='high',altitude=Math.sin(a),daylight=T.MathUtils.smoothstep(altitude,-.06,.22);
    if(high){
      // 日出到日落的太阳轨迹同时驱动方向光、背景太阳和实时阴影。夜间使用较弱的冷色月光。
      const moon=altitude<-.06,solarAltitude=Math.max(.055,Math.abs(altitude)*.88),azimuth=Math.cos(a)*(moon?-1:1);
      sun.position.copy(center).add(v3(azimuth*.88,solarAltitude,-.38).normalize().multiplyScalar(91));sun.target.position.copy(center);
      sun.color.set(moon?0x82a9f7:0xffae65);if(!moon)sun.color.lerp(new T.Color(0xffe8c2),T.MathUtils.smoothstep(altitude,.05,.8));
      sun.intensity=mix(.23,3.78,daylight)*mix(.86,1.0,Math.max(0,altitude));
      ambient.color.set(0x688ac8).lerp(new T.Color(0xa4caff),daylight);ambient.groundColor.set(0x43526d).lerp(new T.Color(0x929289),daylight);ambient.intensity=mix(.53,1.03,daylight);
      const lowSun=daylight*(1-T.MathUtils.smoothstep(altitude,.12,.70));
      scene.background.set(0x192842).lerp(new T.Color(0xb5cde0),daylight).lerp(new T.Color(0xeab08a),lowSun*.30);scene.fog.color.set(0x283a59).lerp(new T.Color(0xaac6da),daylight).lerp(new T.Color(0xe5b79c),lowSun*.16);
      sky.material.uniforms.bottom.value.copy(scene.background);sky.material.uniforms.top.value.set(0x08162f).lerp(new T.Color(0x467db1),daylight);sky.material.uniforms.direction.value.copy(sun.position).sub(center).normalize();
      if(!underwater)scene.fog.near=airborne?26:17;
    }else{ambient.color.set(0xd6e6f5);ambient.groundColor.set(0x74664e);}
    if(underwater){const depth=Math.max(0,(V.waterLevelAt(camera.position.x,camera.position.z,camera.position.y)??.18)-camera.position.y),shade=clamp(depth/32,0,1);scene.background.set(0x245269).lerp(new T.Color(0x101c2b),shade);scene.fog.color.set(0x377b89).lerp(new T.Color(0x172f43),shade);scene.fog.near=.6;scene.fog.far=mix(34,18,shade);ambient.intensity*=mix(.8,.46,shade);sun.intensity*=mix(.42,.09,shade);if(V.marineAt(camera.position.x,camera.position.z)){const depth=clamp(-camera.position.y/110,0,1);scene.background.lerp(new T.Color(0x10192e),depth);scene.fog.color.lerp(new T.Color(0x172a42),depth);scene.fog.far=mix(38,24,depth);ambient.intensity*=mix(1,.65,depth);sun.intensity*=mix(1,.20,depth);}}
    if(underground){
      // 地下视野应在已加载区块内淡出，背景与岩雾同色。
      scene.background.copy(underwater?submergedCaveDark:caveDark);scene.fog.color.copy(scene.background);
      scene.fog.near=underwater?.6:8;scene.fog.far=underwater?17:30;
    }
    const sheltered=underwater||underground||indoors()||weather.protectedAt(hunter.root.position),condition=weatherVisual.update(weatherAt(hunter.root.position),time,camera,sheltered,controlMode==='mobile');
    if(!sheltered){const tint=condition.tint.clone().multiplyScalar(mix(.28,1,d));scene.background.lerp(tint,condition.cloud*.78);scene.fog.color.lerp(tint,condition.cloud*.78);sky.material.uniforms.bottom.value.copy(scene.background);sky.material.uniforms.top.value.lerp(tint,condition.cloud*.80);scene.fog.far*=condition.visibility;scene.fog.near=Math.min(scene.fog.near,scene.fog.far*.40);sun.intensity*=1-condition.cloud*.73;ambient.intensity*=1-condition.cloud*.25;if(condition.flash>0){ambient.intensity+=condition.flash*1.2;scene.background.lerp(new T.Color(0xc9dcee),condition.flash*.45);sky.material.uniforms.bottom.value.copy(scene.background);if(condition.thunder&&menu==='play')sound(49,.8,.12);}}
    if(high){
      const directDay=daylight*(1-condition.cloud*.85);if(!sheltered){ambient.intensity*=1-.18*directDay;sun.intensity*=1+.075*directDay;}
      if(underground){ambient.intensity*=.81;sun.intensity*=.18;}
      renderer.toneMappingExposure=underground?1.09:mix(1.18,.98,daylight)+condition.cloud*.10;
      const focus=menu==='start'?18:Math.max(13,camera.position.distanceTo(hunter.root.position)+5.8),fogAmount=sheltered?.035:.075+condition.cloud*.13+(condition.profile.id==='fog'?.16:0);
      pipeline.setAtmosphere({daylight,cloud:condition.cloud,mist:fogAmount,fogColor:scene.fog.color,focusDistance:focus,fogStart:scene.fog.near,fogEnd:scene.fog.far,rim:sheltered?.12:mix(.54,1.0,daylight)*(1-condition.cloud*.64)});
    }else renderer.toneMappingExposure=1.12;
    G.updateWind(time,high&&!sheltered?condition.profile.wind:0,high&&!sheltered);
    sky.material.uniforms.cloudCover.value=condition.cloud;sky.material.uniforms.cloudTime.value=time;sky.material.uniforms.dayFactor.value=high?daylight:d;for(const material of [world.stream.water.material,world.stream.water.caveMaterial])if(material.userData.clock)material.userData.clock.value=time;
  }
  // 手持终端的动画独立于世界模拟，菜单仍然立即切换，快速开关时从当前姿态继续。
  function updateBackpackTablet(previous,next){
    const layer=$('workshop'),tablet=$('backpackTablet'),opening=next==='workshop',closing=previous==='workshop'&&next==='play';
    if(opening&&previous==='workshop')return;
    const animationAllowed=started&&typeof tablet.animate==='function'&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const stowed='perspective(1000px) translate3d(0,112vh,0) rotateX(38deg) rotateZ(-7deg) scale(.72)';
    const wasHidden=layer.classList.contains('hidden'),current=wasHidden?stowed:getComputedStyle(tablet).transform;
    if(tabletMotion){tabletMotion.cancel();tabletMotion=null;}
    layer.classList.remove('tablet-opening','tablet-closing');
    layer.inert=!opening;layer.setAttribute('aria-hidden',String(!opening));
    if(opening){show('workshop',true);tabletStowedTool=true;viewTools.visible=false;}
    else if(!closing||!animationAllowed){show('workshop',false);return;}
    if(!animationAllowed)return;
    // 强制提交状态，使快速重新打开时屏幕唤醒动画也能重新播放。
    void layer.offsetWidth;layer.classList.add(opening?'tablet-opening':'tablet-closing');
    const lifting='perspective(1000px) translate3d(0,23vh,0) rotateX(16deg) rotateZ(-3deg) scale(.82)',rest='perspective(1000px) translate3d(0,-1.1vh,0) rotateX(-2deg) scale(1.012)';
    const frames=opening?(wasHidden?[{transform:current},{transform:lifting,offset:.42},{transform:rest,offset:.87},{transform:'none'}]:[{transform:current},{transform:rest,offset:.87},{transform:'none'}]):[{transform:current},{transform:lifting,offset:.55},{transform:stowed}];
    const motion=tablet.animate(frames,{duration:opening?540:290,easing:opening?'cubic-bezier(.24,.54,.25,1)':'cubic-bezier(.48,0,.82,.52)',fill:'both'});tabletMotion=motion;
    motion.finished.then(()=>{if(tabletMotion!==motion)return;tabletMotion=null;layer.classList.remove('tablet-opening','tablet-closing');if(!opening){show('workshop',false);if(menu==='play'){tabletStowedTool=false;updateCamera(0,true);}}motion.cancel();},()=>{});
  }
  function setMenu(name){if(layoutEditing)finishLayoutEditor();if(bindingTarget){bindingTarget=null;renderBindings();}if(name!=='play'&&firstPersonAction?.pending)firstPersonAction=null;const previous=menu;if(name==="pause"&&previous!==name)refreshProbe={start:null,last:null,samples:[]};if(menu==='factory')factory.close();if(name!=='play')window.WildvaleHD?.stopAmbience();menu=name;for(const id of ['start','pause','guide','map','factory','pets'])show(id,id===name);updateBackpackTablet(previous,name);show('hud',started&&name==='play');show('mobileControls',started&&name==='play'&&controlMode==='mobile');keys.clear();clearTouchInput();if(name==='play'){if(tabletStowedTool&&!$('workshop').classList.contains('tablet-closing')){tabletStowedTool=false;updateCamera(0,true);}if(controlMode==='desktop'&&document.pointerLockElement!==renderer.domElement){const request=renderer.domElement.requestPointerLock?.();request?.catch?.(()=>{});}updateTouchHud();if(controlMode==='mobile')applyTouchLayout();}else{world.mining.marker.visible=world.mining.wallMarker.visible=false;if(document.pointerLockElement)document.exitPointerLock();}if(name==='map')drawMap();if(name==='workshop')refreshWorkshop();if(name==='factory')factory.open();if(name==='pets')refreshPetPanel(true);if(name==='guide')refreshPopulationGuide();if(name!=='play'&&started)saveWorld();}
  function enterWorld(){world.mining.addMegaCaves();world.mining.addCaveBosses();started=true;applyEquipment();refreshCameraMode();updateCamera(1,true);setMenu('play');sound(220,.18,.09);saveWorld();}
  function begin(){if(saveBlocked||preferredQuality==='high'&&graphicsQuality!=='high')return;if(pendingSave){try{restoreWorld(pendingSave);}catch(error){console.warn('读取世界存档失败',error);resetWorld();saveBlocked=true;setSaveStatus('存档无法恢复，请选择新建世界。');$('startBtn').disabled=true;show('newWorld',true);return;}}else{const seed=requestedSeed(V.currentSeed());if(seed===undefined)return;if(seed!==V.currentSeed())resetWorld(seed);yaw=.35;pitch=.05;zoom=7.6;cameraMode='first';}enterWorld();}
  function teleport(x,z,y=height(x,z)+.04){resetJumpContact();hunter.root.position.set(x,y,z);vertical=0;}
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
  function replaceEnvironment(seed,terrainVersion,frontierStart){boat.clear();clearPlacedLights();regionalAttackEffects.length=0;factory?.reset();fauna?.release();V.releaseChunks(world);const sharedGeometry=new Set(Object.values(geo)),sharedMaterial=new Set(Object.values(p)),geometries=new Set(),mats=new Set();world.world.traverse(node=>{if(node.geometry&&!node.isSprite&&!sharedGeometry.has(node.geometry))geometries.add(node.geometry);if(node.material){for(const material of Array.isArray(node.material)?node.material:[node.material])if(!sharedMaterial.has(material)&&material!==cutMaterial&&material!==deepCutMaterial)mats.add(material);}if(node.isInstancedMesh)node.dispose();});scene.remove(world.world);for(const geometry of geometries)if(geometry!==cutGeometry)geometry.dispose();for(const material of mats)material.dispose();beasts.length=0;partDrops.length=0;V.configureWorld(seed,terrainVersion,frontierStart);world=buildWorld(scene);fauna=new window.WildvaleFauna.FaunaWorld(world);connectRemoteEcology();prepareWildlifeTame();mapImage=null;refreshSeedLabel();}
  function resetWorld(seed=V.currentSeed(),terrainVersion=seed===null?1:newTerrainVersion(),frontierStart=wildernessStartDefault()){ resetJumpContact();G.clearReactions();durability={};quickBar=Array(5).fill(null);quickSlot=0;torchCount=lanternCount=0;torchSpares=[];lanternSpares=[];torchLit=torchHeld=lanternHeld=lanternLit=false;ignition=null;ridingBeast=null;selectedPet=null;ropeClimb=null;lavaBurnCooldown=.8;hp=100;stamina=100;medicine=frontierStart?0:2;trophies=0;bodyTemperature=37;hunger=100;iceCooling=0;survivalDamageClock=0;resetRadiation();radiationSuitWorn=false;attached=false;mountedBeast=null;dodge=0;attackCooldown=0;attackAnimation=0;timeOfDay=15.4;time=0;weatherVisual.reset();walkCycle=0;shake=0;yaw=.35;pitch=.05;zoom=7.6;cameraMode='first';firstPersonAction=null;stowedTool='hand';clearMiningDebris();nextCreatureId=1;tool='hand';miningMode='down';workshopTab='camp';shotLife=0;shotTrace.visible=false;hunter.model.visible=true;hunter.motion=null;
    for(const key of Object.keys(materials))materials[key]=0;for(const key of Object.keys(equipment))equipment[key]=false;applyEquipment();
    replaceEnvironment(seed,terrainVersion,frontierStart);applyEquipment();initializePopulation();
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
  const states=['roaming','herding','resting','feeding','foraging','returning','wintering','hibernating','hunting','fleeing','pursuing','telegraph','charging','recovery','collapsed','staggered','sleeping','dead'];
  const attackKinds=['slam','stomp','rush','charge','gore','bite','tailSweep','buck','roll',...regionalGiants.map(s=>s.attack.kind)];
  const pick=(source,fields)=>Object.fromEntries(fields.map(field=>[field,source[field]]));
  const entityId=entity=>entity?.id??null;
  const capturePose=node=>({position:node.position.toArray(),rotation:node.quaternion.toArray(),scale:node.scale.toArray(),visible:node.visible});
  function restorePose(node,pose){node.position.fromArray(pose.position);node.quaternion.fromArray(pose.rotation);node.scale.fromArray(pose.scale);node.visible=pose.visible;}
  function boneNodes(creature){const nodes={torso:creature.torso,head:creature.head,jaw:creature.jaw,tail:creature.tail,stump:creature.stump};creature.legs.forEach((leg,i)=>{for(const name of ['upper','lower','foot'])nodes[`leg${i}-${name}`]=leg[name];});creature.parts.forEach(part=>{nodes[part.key]=part.node;});return nodes;}
  function captureCreature(creature){const nodes=boneNodes(creature),names=new Map(Object.entries(nodes).map(([name,node])=>[node,name]));
    return {...pick(creature,[...creatureNumbers,...creatureFlags,'sex','state','attackKind','gestation','lastKiller']),...weather.captureWinter(creature),species:creature.species.id,...(creature.species.territory===undefined?{}:{territory:creature.species.territory}),tame:captureTame(creature),root:capturePose(creature.root),
      bones:Object.fromEntries(Object.entries(nodes).map(([name,node])=>[name,capturePose(node)])),brokenLegs:[...creature.brokenLegs],parts:creature.parts.map(part=>part.broken),
      wounds:creature.wounds.map(wound=>({bone:names.get(wound.parent),local:wound.local.toArray(),position:wound.visual.position.toArray(),rotation:wound.visual.quaternion.toArray(),hits:wound.hits})),
      tracks:creature.tracks.map(capturePose),defeatPos:creature.defeatPos.toArray(),tailVelocity:creature.tailVelocity.toArray(),tailRestRotation:creature.tailRestRotation.toArray(),
      refs:Object.fromEntries(creatureRefs.map(name=>[name,entityId(creature[name])])),chargeVictims:[...creature.chargeVictims].map(entityId),
      preyTarget:world.wildlife.indexOf(creature.preyTarget),attackPrey:world.wildlife.indexOf(creature.attackPrey),...(creature.attackFauna?{attackFauna:creature.attackFauna.id}:{}),food:creature.food?{kind:creature.food.kind,index:(creature.food.kind==='prey'?world.wildlife:world.foodSites).indexOf(creature.food)}:null};
  }
  function captureWorld(){return {version:1,...(world.frontierStart?{frontierStart:true}:{}),seed:V.currentSeed(),terrainVersion:V.currentTerrainVersion(),...(V.currentTerrainVersion()>=3?{remoteChunks:[...world.stream.remote],legacyRemoteCount:world.legacyRemoteCount,mobilityRemoteCount:world.mobilityRemoteCount}:{}),...(V.currentTerrainVersion()>=4?{marineResources:world.marineResources.map(r=>r.taken)}:{}),savedAt:Date.now(),nextCreatureId,
    ...(boat.crafted?{boat:boat.capture()}:{}),placedLights:capturePlacedLights(),player:{bodyTemperature,hunger,iceCooling,radiationDose,radiationSuitWorn,durability:{...durability},quickBar:[...quickBar],quickSlot,torchCount,lanternCount,torchSpares:[...torchSpares],lanternSpares:[...lanternSpares],torchLit,torchHeld,lanternHeld,lanternLit,hp,stamina,medicine,trophies,yaw,pitch,zoom,cameraMode,vertical,attackCooldown,attackAnimation,dodge,walkCycle,climbAngle,climbZ,timeOfDay,time,tool,miningMode,ropeClimb,lavaBurnCooldown,root:capturePose(hunter.root),model:capturePose(hunter.model),dodgeDir:dodgeDir.toArray(),mounted:entityId(mountedBeast),riding:entityId(ridingBeast),materials:{...materials},equipment:{...equipment}},mining:V.captureMining(world),forestry:V.captureForest(world),factory:factory.capture(),fauna:fauna.capture(),
    creatures:beasts.map(captureCreature),drops:partDrops.map(drop=>({owner:entityId(drop.owner),part:drop.part?.key||'tail',settled:Boolean(drop.bounds),velocity:drop.velocity?.toArray()||[0,0,0]})),
    wildlife:world.wildlife.map(prey=>({...pick(prey,[...preyNumbers,...preyFlags,'sex','maturity','breedCooldown','gestation']),home:prey.home.toArray(),tame:captureTame(prey),root:capturePose(prey.root),model:capturePose(prey.model),legs:prey.legs.map(capturePose),target:prey.target.toArray(),foodOwner:entityId(prey.foodOwner)})),
    plants:world.foodSites.map(site=>site.richness),herbs:world.herbs.map(herb=>herb.taken),habitats:world.habitats.map(habitat=>habitat.discovered),ruinsDiscovered:Boolean(world.ruinsDiscovered),observed:[...observedSpecies]};}
  function prepareWideSave(data){
    const mega=data?.mining?.megaRemoteIndex,boss=data?.mining?.bossRemoteIndex;
    if(mega!==undefined&&(!Number.isInteger(mega)||mega<0))throw new Error('大型洞穴版本无效');
    if(boss!==undefined&&(!Number.isInteger(boss)||mega===undefined||boss<mega))throw new Error('地下巨兽版本无效');
    if(V.currentTerrainVersion()<3){if(mega!==undefined){if(mega!==0||boss!==undefined&&boss!==0)throw new Error('大型洞穴版本无效');world.mining.addMegaCaves(0);if(boss===0)world.mining.addCaveBosses(0);}return;}
    const ids=data?.remoteChunks;
    if(!Array.isArray(ids)||new Set(ids).size!==ids.length||!ids.every(V.remoteChunk)||mega!==undefined&&mega>ids.length||boss!==undefined&&boss>ids.length)throw new Error('探索区块记录无效');
    const legacy=data.legacyRemoteCount??ids.length;if(!Number.isInteger(legacy)||legacy<0||legacy>ids.length)throw new Error('巨兽生态版本无效');
    const mobility=data.mobilityRemoteCount??ids.length;if(!Number.isInteger(mobility)||mobility<0||mobility>ids.length)throw new Error('坐骑生态版本无效');
    world.legacyRemoteCount=legacy;world.mobilityRemoteCount=mobility;world.rebuildingRemote=true;
    // 旧存档先按原顺序生成远处区块，大洞穴从保存的插入点追加，矿物和生物编号不变。
    try{for(let i=0;i<=ids.length;i++){if(mega===i)world.mining.addMegaCaves(i);if(boss===i)world.mining.addCaveBosses(i);if(i<ids.length)V.ensureRemoteChunk(world,ids[i]);}}finally{world.rebuildingRemote=false;}
  }
  function validateSave(data){const require=condition=>{if(!condition)throw new Error('世界存档格式无效或已损坏');};const explored=[...world.stream.remote];
    require(data?.frontierStart===undefined||typeof data.frontierStart==='boolean');
    require(WildvaleBoat.valid(data?.boat)&&(!data?.boat?.boarded||!data.player?.mounted&&!data.player?.riding&&!data.player?.ropeClimb));
    const numbers=(record,fields)=>fields.every(name=>Number.isFinite(record?.[name])),flags=(record,fields)=>fields.every(name=>typeof record?.[name]==='boolean');
    const vector=(value,length)=>Array.isArray(value)&&value.length===length&&value.every(Number.isFinite);
    const pose=value=>value&&vector(value.position,3)&&vector(value.rotation,4)&&vector(value.scale,3)&&typeof value.visible==='boolean';
    const boolList=(value,length)=>Array.isArray(value)&&value.length===length&&value.every(item=>typeof item==='boolean');
    require(data&& (V.currentTerrainVersion()<3||Array.isArray(data.remoteChunks)&&data.remoteChunks.length===explored.length&&(data.legacyRemoteCount??data.remoteChunks.length)===world.legacyRemoteCount&&(data.mobilityRemoteCount??data.remoteChunks.length)===world.mobilityRemoteCount&&data.remoteChunks.every((id,i)=>id===explored[i]))&&window.WildvaleFactory.valid(data.factory)&&fauna.valid(data.fauna)&&data.version===1&&(data.seed===undefined||data.seed===null||validSeed(data.seed))&&(data.seed??null)===V.currentSeed()&&generationOf(data)===V.currentTerrainVersion()&&Number.isFinite(data.savedAt)&&Number.isInteger(data.nextCreatureId)&&data.nextCreatureId>0&&Array.isArray(data.creatures)&&data.creatures.length>0&&Array.isArray(data.drops)&&Array.isArray(data.wildlife)&&data.wildlife.length>=world.initialWildlifeCount);
    const ids=new Set(data.creatures.map(creature=>creature.id)),validId=id=>id===null||ids.has(id),validIndex=(index,list)=>Number.isInteger(index)&&index>=-1&&index<list.length;
    require(ids.size===data.creatures.length&&data.creatures.every(creature=>Number.isInteger(creature.id)&&creature.id>0&&creature.id<data.nextCreatureId));
    for(const creature of data.creatures){const partKeys=partKeysFor(creature.species);
      const bones=['torso','head','jaw','tail','stump',...Array.from({length:4},(_,i)=>['upper','lower','foot'].map(name=>`leg${i}-${name}`)).flat(),...partKeys];
      require(Boolean(speciesById(creature.species))&&(creature.territory===undefined||world.territories.get(creature.territory)?.id===creature.species)&&validTame(creature.tame,creature.species)&&numbers(creature,creatureNumbers)&&flags(creature,creatureFlags)&&['male','female'].includes(creature.sex)&&states.includes(creature.state)&&attackKinds.includes(creature.attackKind)&&creature.maturity>=0&&creature.maturity<=1&&creature.hp>=0&&creature.hp<=creature.maxHp&&creature.maxHp>0&&(creature.gestation===null||Number.isFinite(creature.gestation)&&creature.gestation>=0)&&(creature.lastKiller===null||typeof creature.lastKiller==='string'));
      require(weather.validWinter(creature.winter)&&(!weather.wintering(creature)||Object.hasOwn(weather.winterThresholds,creature.species))&&pose(creature.root)&&creature.bones&&bones.every(name=>pose(creature.bones[name]))&&boolList(creature.brokenLegs,4)&&boolList(creature.parts,partKeys.length)&&Array.isArray(creature.wounds)&&Array.isArray(creature.tracks)&&creature.tracks.length<=48&&creature.tracks.every(pose));
      require(creature.wounds.every(wound=>bones.includes(wound.bone)&&vector(wound.local,3)&&vector(wound.position,3)&&vector(wound.rotation,4)&&Number.isInteger(wound.hits)&&wound.hits>0));
      require(vector(creature.defeatPos,3)&&vector(creature.tailVelocity,3)&&vector(creature.tailRestRotation,4)&&creature.refs&&creatureRefs.every(name=>validId(creature.refs[name]))&&Array.isArray(creature.chargeVictims)&&creature.chargeVictims.every(id=>ids.has(id))&&validIndex(creature.preyTarget,data.wildlife)&&validIndex(creature.attackPrey,data.wildlife)&&(creature.attackFauna===undefined||Number.isInteger(creature.attackFauna)&&creature.attackFauna>=0&&creature.attackFauna<fauna.animals.length));
      require(creature.food===null||(['prey','plant'].includes(creature.food.kind)&&creature.food.index>=0&&validIndex(creature.food.index,creature.food.kind==='prey'?data.wildlife:world.foodSites)));
    }
    const uniqueDrops=new Set();for(const drop of data.drops){const owner=data.creatures.find(creature=>creature.id===drop.owner),key=`${drop.owner}:${drop.part}`;require(owner&&!uniqueDrops.has(key)&&typeof drop.settled==='boolean'&&vector(drop.velocity,3));const keys=partKeysFor(owner.species);require(drop.part==='tail'?owner.tailSevered&&owner.bones.tail.visible:keys.includes(drop.part)&&owner.parts[keys.indexOf(drop.part)]&&owner.bones[drop.part].visible);uniqueDrops.add(key);}
    const player=data.player,newMinerals=['silver','amethyst','glowShell','caveClaw'],biomeMaterials=['starCrystal','aquamarine','obsidian','firestone','batMembrane','fishScale','lavaScale'],requiredMaterials=Object.keys(materials).filter(name=>extraMineralKeys.includes(name)?player?.materials?.[name]!==undefined:regionalMaterials.has(name)?player?.materials?.[name]!==undefined:progressionMaterials.includes(name)||Object.hasOwn(petGearCatalog,name)?player?.materials?.[name]!==undefined:biomeMaterials.includes(name)?data.mining?.biomeVersion===1||player?.materials?.[name]!==undefined:newMinerals.includes(name)?data.mining?.caverns!==undefined||player?.materials?.[name]!==undefined:data.mining!==undefined||!Object.hasOwn(V.minerals,name)||player?.materials?.[name]!==undefined),requiredGear=Object.keys(equipment).filter(name=>[...mineralGear,'torch','lantern'].includes(name)?player?.equipment?.[name]!==undefined:progressionGear.includes(name)?player?.equipment?.[name]!==undefined:name==='lamp'?data.mining?.caverns!==undefined||player?.equipment?.lamp!==undefined:data.mining!==undefined||name!=='pick'||player?.equipment?.[name]!==undefined);
    require((player.radiationDose===undefined||Number.isFinite(player.radiationDose)&&player.radiationDose>=0&&player.radiationDose<=100)&&(player.radiationSuitWorn===undefined||typeof player.radiationSuitWorn==='boolean'&&(!player.radiationSuitWorn||player.equipment?.radiationSuit===true)));require((player.bodyTemperature===undefined||Number.isFinite(player.bodyTemperature)&&player.bodyTemperature>=25&&player.bodyTemperature<=45)&&(player.hunger===undefined||Number.isFinite(player.hunger)&&player.hunger>=0&&player.hunger<=100)&&(player.iceCooling===undefined||Number.isFinite(player.iceCooling)&&player.iceCooling>=0&&player.iceCooling<=90));require(validPlacedLights(data.placedLights)&&['torch','lantern'].every(kind=>{const count=player?.[kind+'Count'],spares=player?.[kind+'Spares'];return (count===undefined||Number.isInteger(count)&&count>=0&&count<=MAX_TORCHES)&&(spares===undefined||Array.isArray(spares)&&spares.length<=MAX_TORCHES-1&&spares.every(n=>Number.isFinite(n)&&n>=0&&n<=durabilityMax[kind]));})&&['torchLit','torchHeld','lanternHeld','lanternLit'].every(name=>player?.[name]===undefined||typeof player[name]==='boolean')&&numbers(player,playerNumbers)&&player.hp>=0&&player.hp<=100&&player.stamina>=0&&player.stamina<=100&&pose(player.root)&&pose(player.model)&&vector(player.dodgeDir,3)&&validId(player.mounted)&&(player.riding===undefined||validId(player.riding)&&(player.riding===null||player.mounted===null&&data.creatures.some(c=>c.id===player.riding&&c.tame?.owned&&c.tame.saddled&&c.hp>0)))&&numbers(player.materials,requiredMaterials)&&requiredMaterials.every(name=>Number.isInteger(player.materials[name])&&player.materials[name]>=0)&&flags(player.equipment,requiredGear)&&(player.tool===undefined||(Object.hasOwn(toolNames,player.tool)&&toolAvailable(player.tool,player.equipment)))&&(player.miningMode===undefined||['down','side','verticalDown','verticalUp'].includes(player.miningMode))&&(player.ropeClimb==null||numbers(player.ropeClimb,['x','z','y'])&&['lift','cross','shaftAlign','shaftLift'].includes(player.ropeClimb.stage))&&(player.lavaBurnCooldown===undefined||Number.isFinite(player.lavaBurnCooldown))&&V.validMining(world,data.mining)&&V.validForest(data.forestry));
    require(data.wildlife.every((prey,i)=>validTame(prey.tame)&&numbers(prey,preyNumbers)&&flags(prey,preyFlags)&&pose(prey.root)&&pose(prey.model)&&Array.isArray(prey.legs)&&prey.legs.length===4&&prey.legs.every(pose)&&vector(prey.target,3)&&validId(prey.foodOwner)&&(prey.sex===undefined||['male','female'].includes(prey.sex))&&(prey.maturity===undefined||Number.isFinite(prey.maturity)&&prey.maturity>=0&&prey.maturity<=1)&&(prey.breedCooldown===undefined||Number.isFinite(prey.breedCooldown)&&prey.breedCooldown>=0)&&(prey.gestation==null||Number.isFinite(prey.gestation)&&prey.gestation>=0)&&(prey.home===undefined||vector(prey.home,3))&&(i<world.initialWildlifeCount||prey.tame?.owned&&prey.tame.family&&vector(prey.home,3)&&prey.sex!==undefined&&prey.maturity!==undefined)));
    require(V.currentTerrainVersion()<4||boolList(data.marineResources,world.marineResources.length));require(vector(data.plants,world.foodSites.length)&&data.plants.every(richness=>richness>=0&&richness<=1)&&boolList(data.herbs,world.herbs.length)&&boolList(data.habitats,world.habitats.length)&&typeof data.ruinsDiscovered==='boolean'&&Array.isArray(data.observed)&&data.observed.every(id=>Boolean(speciesById(id))));return data;
  }
  function restoreWorld(data){validateSave(data);restorePlacedLights(data.placedLights);resetJumpContact();G.clearReactions();if(data.mining!==undefined)V.restoreMining(world,data.mining);V.restoreForest(world,data.forestry);fauna.restore(data.fauna);factory.restore(data.factory);if(data.marineResources)data.marineResources.forEach((taken,i)=>{const r=world.marineResources[i];r.taken=taken;r.visual.visible=!taken;});mapImage=null;clearPopulation();const byId=new Map();
    for(const record of data.creatures){const species=record.territory===undefined?speciesById(record.species):world.territories.get(record.territory),creature=createCreature(species,{sex:record.sex,maturity:record.maturity,slot:record.slot,founder:record.founder});
      Object.assign(creature,pick(record,[...creatureNumbers,...creatureFlags,'state','attackKind','gestation','lastKiller']));creature.winter=record.winter?{...record.winter}:undefined;byId.set(creature.id,creature);restoreTame(creature,record.tame);creature.brokenLegs=[...record.brokenLegs];
      if(creature.tailSevered)world.world.add(creature.tail);creature.parts.forEach((part,i)=>{part.broken=record.parts[i];if(part.broken)world.world.add(part.node);});
      restorePose(creature.root,record.root);const nodes=boneNodes(creature);for(const [name,node] of Object.entries(nodes))restorePose(node,record.bones[name]);
      for(const wound of record.wounds)creature.wounds.push(createWound(nodes[wound.bone],v3().fromArray(wound.local),v3().fromArray(wound.position),new T.Quaternion().fromArray(wound.rotation),wound.hits));
      for(const pose of record.tracks){const track=rock(world.world,p.leather,[0,0,0],[1,1,1]);restorePose(track,pose);creature.tracks.push(track);}
      creature.defeatPos.fromArray(record.defeatPos);creature.tailVelocity.fromArray(record.tailVelocity);creature.tailRestRotation.fromArray(record.tailRestRotation);
    }
    const lookup=id=>byId.get(id)||null;nextCreatureId=data.nextCreatureId;
    while(world.wildlife.length<data.wildlife.length){const record=data.wildlife[world.wildlife.length],prey=V.buildPrey(world.world,v3().fromArray(record.home));world.wildlife.push(prey);createTameVisual(prey);}
    for(const record of data.creatures){const creature=lookup(record.id);for(const name of creatureRefs)creature[name]=lookup(record.refs[name]);creature.chargeVictims=new Set(record.chargeVictims.map(lookup));creature.preyTarget=world.wildlife[record.preyTarget]||null;creature.attackPrey=world.wildlife[record.attackPrey]||null;creature.attackFauna=fauna.animals[record.attackFauna]||null;creature.food=record.food?(record.food.kind==='prey'?world.wildlife:world.foodSites)[record.food.index]:null;}
    for(const record of data.drops){const owner=lookup(record.owner),part=owner.parts.find(item=>item.key===record.part),visual=part?part.node:owner.tail;visual.updateMatrixWorld(true);
      const drop={owner,visual,bounds:record.settled?new T.Box3().setFromObject(visual):null,label:part?part.dropName:'断尾',description:part?`${part.dropName} +1`:'尾骨 +1　尾筋 +1',loot:part?{[part.material]:1}:{bone:1,sinew:1}};
      if(part){drop.part=part;drop.velocity=v3().fromArray(record.velocity);part.drop=drop;}else owner.activeTailDrop=drop;partDrops.push(drop);}
    data.wildlife.forEach((record,i)=>{const prey=world.wildlife[i];Object.assign(prey,pick(record,[...preyNumbers,...preyFlags]),{sex:record.sex||(i%2?'female':'male'),maturity:record.maturity??1,breedCooldown:record.breedCooldown??1,gestation:record.gestation??null});if(record.home)prey.home.fromArray(record.home);restoreTame(prey,record.tame);restorePose(prey.root,record.root);restorePose(prey.model,record.model);prey.legs.forEach((leg,j)=>restorePose(leg,record.legs[j]));prey.target.fromArray(record.target);prey.foodOwner=lookup(record.foodOwner);});
    data.plants.forEach((richness,i)=>{const site=world.foodSites[i];site.richness=richness;site.visual.scale.setScalar(.43+.57*richness);});data.herbs.forEach((taken,i)=>{world.herbs[i].taken=taken;world.herbs[i].visual.visible=!taken;});data.habitats.forEach((discovered,i)=>{world.habitats[i].discovered=discovered;});world.ruinsDiscovered=data.ruinsDiscovered;observedSpecies.clear();data.observed.forEach(id=>observedSpecies.add(id));
    const player=data.player;durability=Object.fromEntries(Object.entries(player.durability||{}).filter(([key,value])=>durabilityMax[key]&&Number.isFinite(value)).map(([key,value])=>[key,clamp(value,0,durabilityMax[key])]));quickBar=Array.from({length:5},(_,index)=>typeof player.quickBar?.[index]==='string'?player.quickBar[index]:null);quickSlot=Number.isInteger(player.quickSlot)?clamp(player.quickSlot,0,4):0;torchCount=player.torchCount??(player.equipment.torch?1:0);lanternCount=player.lanternCount??(player.equipment.lantern?1:0);torchSpares=restoreLightSpares(player.torchSpares,torchCount,'torch');lanternSpares=restoreLightSpares(player.lanternSpares,lanternCount,'lantern');torchLit=torchCount>0&&player.torchLit===true;torchHeld=torchCount>0&&(player.torchHeld??torchLit);if(!torchHeld)torchLit=false;lanternLit=lanternCount>0&&player.lanternLit===true&&currentFuel('lantern')>0;lanternHeld=lanternCount>0&&(player.lanternHeld??lanternLit);if(!currentFuel('torch'))torchLit=false;if(!lanternHeld)lanternLit=false;if(lanternHeld){torchLit=false;torchHeld=false;}ignition=null;firstPersonAction=null;stowedTool='hand';clearMiningDebris();cameraMode=player.cameraMode==='third'?'third':'first';refreshCameraMode();({hp,stamina,medicine,trophies,yaw,pitch,zoom,vertical,attackCooldown,attackAnimation,dodge,walkCycle,climbAngle,climbZ,timeOfDay,time}=player);weatherVisual.reset();
    bodyTemperature=clamp(player.bodyTemperature??37,25,45);hunger=clamp(player.hunger??100,0,100);iceCooling=clamp(player.iceCooling??0,0,90);survivalDamageClock=0;resetRadiation(player.radiationDose??0);radiationSuitWorn=player.radiationSuitWorn??false;for(const name of Object.keys(materials))materials[name]=player.materials[name]??0;for(const name of Object.keys(equipment))equipment[name]=player.equipment[name]??false;equipment.torch=torchCount>0;equipment.lantern=lanternCount>0;equipment.basicBlade=player.equipment.basicBlade??true;equipment.basicPick=player.equipment.basicPick??true;equipment.ironAge ||= materials.iron>0||equipment.pick||equipment.weaponBench||world.mining.ores.some(ore=>ore.type==='iron'&&ore.mined);equipment.copperAge ||= equipment.ironAge||materials.copper>0||world.mining.ores.some(ore=>ore.type==='copper'&&ore.mined);tool=player.tool||(toolAvailable('blade')?'blade':'hand');if(!player.quickBar){for(const name of [...Object.keys(toolNames),'torch','lantern']){if(quickAvailable(name)&&quickBar.includes(null))assignQuick(name);}if(quickBar.includes(tool))quickSlot=quickBar.indexOf(tool);}workshopTab='camp';miningMode=player.miningMode==='verticalUp'?'verticalUp':'down';ropeClimb=player.ropeClimb??null;lavaBurnCooldown=player.lavaBurnCooldown??.8;applyEquipment();restorePose(hunter.root,player.root);restorePose(hunter.model,player.model);dodgeDir.fromArray(player.dodgeDir);
    mountedBeast=lookup(player.mounted);attached=Boolean(living(mountedBeast));if(!attached)mountedBeast=null;hunter.motion={mode:attached?'climb':'ground',phase:0,move:0};beast=selectBeast();if(attached)placeOnBeast();ridingBeast=lookup(player.riding);if(ridingBeast){applyEquipment();placeRider();}
    boat.restore(world.world,data.boat,boatSurface);
    if(boat.boarded)placeBoatRider();
    const selected=beast;for(const creature of beasts){beast=creature;if(living(creature)&&creature.state==='telegraph'){creature.ring.visible=true;drawWarning();}}beast=selected;updateHud();
  }
  function setSaveStatus(message){$('saveStatus').textContent=message;$('startSaveStatus').textContent=message;}
  const savedTimeLabel=timestamp=>`已保存世界 · ${new Date(timestamp).toLocaleString('zh-CN',{hour12:false})}`;
  function readWorldSave(){if(!saveEnabled)return;let raw;try{raw=localStorage.getItem(SAVE_KEY);lastStoredRaw=raw;}catch(error){setSaveStatus('浏览器未提供本地存储，进度暂时无法自动保存。');return;}$('startExport').disabled=!raw;
    if(!raw){setSaveStatus('世界进度将自动保存在本机。');return;}
    try{const data=JSON.parse(raw);prepareWideSave(data);pendingSave=validateSave(data);$('startBtn').firstChild.textContent='继续世界 ';show('newWorld',true);setSaveStatus(savedTimeLabel(pendingSave.savedAt));}catch(error){saveBlocked=true;$('startBtn').disabled=true;show('newWorld',true);setSaveStatus('已有存档无法读取，可选择新建世界。');}}
  function saveWorld(){if(!saveEnabled||!started||saveBlocked)return false;lastSavedAt=performance.now();try{
    const current=localStorage.getItem(SAVE_KEY);if(lastStoredRaw!==undefined&&current!==lastStoredRaw){saveBlocked=true;setSaveStatus('另一页面已修改存档，请重新打开游戏以继续该世界。');return false;}
    const data=captureWorld();validateSave(data);const raw=JSON.stringify(data);localStorage.setItem(SAVE_KEY,raw);lastStoredRaw=raw;setSaveStatus(savedTimeLabel(data.savedAt));return true;}catch(error){console.warn('世界进度保存失败',error);setSaveStatus('保存失败，请检查浏览器本地存储空间后重试。');return false;}}
  function exportWorld(){try{const raw=started?JSON.stringify(validateSave(captureWorld())):localStorage.getItem(SAVE_KEY);if(!raw){setSaveStatus('还没有可以导出的世界存档。');return;}const url=URL.createObjectURL(new Blob([raw],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=`荒脊-世界-${new Date().toISOString().slice(0,10)}.json`;document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),3000);setSaveStatus('已导出世界存档。');}catch(error){console.warn('导出世界失败',error);setSaveStatus('导出失败，请检查本地存储。');}}
  async function importWorld(file){if(!file||menu!=='start')return;const previousSeed=V.currentSeed(),previousTerrain=V.currentTerrainVersion(),previousFrontier=world.frontierStart;try{const data=JSON.parse(await file.text());if(menu!=='start')return;const seed=data.seed??null;const terrainVersion=generationOf(data),frontierStart=data.frontierStart===true;if(data.version!==1||seed!==null&&!validSeed(seed)||!validGeneration(terrainVersion))throw new Error('世界版本或种子无效');const current=localStorage.getItem(SAVE_KEY);if(current&&!window.confirm('导入会替换此浏览器当前的世界存档。确定导入吗？'))return;if(seed!==previousSeed||terrainVersion!==previousTerrain||frontierStart!==previousFrontier||terrainVersion>=3||world.mining.megaRemoteIndex!==null)resetWorld(seed,terrainVersion,frontierStart);prepareWideSave(data);validateSave(data);const raw=JSON.stringify(data);localStorage.setItem(SAVE_KEY,raw);lastStoredRaw=raw;pendingSave=data;saveBlocked=false;$('startBtn').disabled=false;$('startBtn').firstChild.textContent='继续世界 ';$('startExport').disabled=false;show('newWorld',true);setSaveStatus('已导入世界，点击继续世界。');}catch(error){console.warn('导入世界失败',error);if(menu==='start'&&(V.currentSeed()!==previousSeed||V.currentTerrainVersion()!==previousTerrain||world.frontierStart!==previousFrontier||previousTerrain>=3||pendingSave?.mining?.megaRemoteIndex!==undefined)){resetWorld(previousSeed,previousTerrain,previousFrontier);if(pendingSave)prepareWideSave(pendingSave);}setSaveStatus('存档无法导入，请选择有效的荒脊世界存档。');}}
  const isDead=()=>beast.state==='dead';
  const nearCamp=()=>!world.frontierStart&&distance(hunter.root.position,camp)<9;
  const nearbyWorkbench=(range=8)=>factory.workbenchNear(hunter.root.position,range);
  const playerCave=()=>{const pos=hunter.root.position;return V.tunnelAt(pos.x,pos.z,pos.y);};
  const underRoof=()=>{const pos=hunter.root.position;return Number.isFinite(V.tunnelCeiling(pos.x,pos.z,pos.y));};
  const verticalMode=()=>underRoof();
  // 深井固定为脚下竖向掘进，不再根据镜头方向自动切换横向模式。
  const deepMine=()=>{const pos=hunter.root.position;return V.baseHeight(pos.x,pos.z)-pos.y>=5;};
  const effectiveMiningMode=()=>verticalMode()?miningMode==='verticalUp'?'verticalUp':'verticalDown':'down';
  const digDirection=()=>effectiveMiningMode()==='verticalUp'?'向上':'向下';
  const atWorkshop=()=>canPocketCraft()&&!underRoof()&&(Boolean(nearbyWorkbench())||nearCamp()&&Math.abs(hunter.root.position.y-height(hunter.root.position.x,hunter.root.position.z))<1.8);
  const canPocketCraft=()=>!attached&&!ridingBeast&&!ropeClimb&&!boat.boarded;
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
  function populationThreat(creature){const home={x:creature.species.rest[0],z:creature.species.rest[1]};return beasts.filter(other=>living(other)&&!sameSpecies(creature,other)&&(distance(creature.root.position,other.root.position)<15&&distance(home,other.root.position)<22||other===creature.retaliate&&distance(creature.root.position,other.root.position)<34)).sort((a,b)=>distance(creature.root.position,a.root.position)-distance(creature.root.position,b.root.position))[0];}
  function guardAlert(adult){for(const child of population(adult.species)){if(!young(child)||distance(adult.root.position,child.root.position)>40)continue;const threat=threatTo(child);if(threat)return {child,...threat};}return null;}
  function restPoint(creature){const [x,z]=creature.species.rest;if(creature.slot===0)return ground(x,z);const angle=creature.slot*2.4,r=creature.slot<3?10:16;return ground(x+Math.cos(angle)*r,z+Math.sin(angle)*r);}
  function formationPoint(creature,leader){const rank=Math.max(1,population(creature.species).filter(other=>!young(other)).indexOf(creature));const offset=v3((rank%2?1:-1)*(9+Math.floor(rank/2)*3),0,-8-Math.floor(rank/2)*4).applyAxisAngle(UP,leader.root.rotation.y);return leader.root.position.clone().add(offset);}
  function releaseFood(creature){if(creature.food?.kind==='prey'&&creature.food.foodOwner===creature)creature.food.foodOwner=null;creature.food=null;}
  function resetNeeds(creature){releaseFood(creature);creature.hunger=creature.species.hunger;creature.energy=creature.species.energy;creature.preyTarget=null;creature.attackPrey=null;creature.attackFauna=null;creature.retreating=false;creature.restPose=0;creature.restTime=0;creature.feedTime=0;}
  function chooseRival(){
    const home={x:beast.species.rest[0],z:beast.species.rest[1]},nearHome=distance(beast.root.position,home)<35;
    const retaliation=living(beast.retaliate)&&!sameSpecies(beast,beast.retaliate)&&distance(beast.root.position,beast.retaliate.root.position)<30?beast.retaliate:null;
    const candidates=nearHome?beasts.filter(other=>!sameSpecies(beast,other)&&living(other)&&distance(beast.root.position,other.root.position)<=32&&distance(home,other.root.position)<21).sort((a,b)=>distance(beast.root.position,a.root.position)-distance(beast.root.position,b.root.position)):[];
    const rival=retaliation||candidates[0]||null;if(!rival)return null;
    const gap=distance(beast.root.position,rival.root.position);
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
  function createTameVisual(animal){animal.tame=newTame();animal.tame.genes=founderGenes(animal);if(animal.species){const top=animal.species.saddleY??(animal.species.bodyY+(animal.species.id==='croc'?2.6:2.85));animal.petMark=V.group(animal.torso);for(const side of [-1,1]){petBox(animal.petMark,p.blue,[side*2.15,animal.species.bodyY+.55,-.6],[.16,1.15,1.65]);petBox(animal.petMark,p.bronze,[side*2.25,animal.species.bodyY+.5,-.6],[.12,.38,.47]);}animal.saddleVisual=V.group(animal.torso,[0,top,-.6]);petBox(animal.saddleVisual,p.wood,[0,-.16,0],[2.15,.32,1.75]);petBox(animal.saddleVisual,p.leather,[0,.10,0],[1.35,.28,1.27]);for(const side of [-1,1]){petBox(animal.saddleVisual,p.leather,[side*.86,-.62,0],[.23,1.12,1.65],[0,0,side*.13]);petBox(animal.saddleVisual,p.bronze,[side*.93,-.98,.15],[.30,.18,.31]);}petBox(animal.saddleVisual,p.bronze,[0,.31,.62],[.61,.24,.15]);animal.riderAnchor=V.group(animal.saddleVisual,[0,-.58,0]);}
    else{animal.petMark=V.group(animal.model);petBox(animal.petMark,p.blue,[0,1.09,.56],[.45,.13,.6]);rock(animal.petMark,p.bronze,[0,1.02,.87],[.14,.15,.11]);}
    const parent=animal.species?animal.torso:animal.model;animal.cargoVisual=V.group(parent);for(const side of [-1,1]){if(animal.species){petBox(animal.cargoVisual,p.wood,[side*2.4,animal.species.bodyY-.1,-2],[.85,1.1,1.4]);petBox(animal.cargoVisual,p.leather,[side*2.4,animal.species.bodyY+.46,-2],[.96,.17,1.49]);}else{petBox(animal.cargoVisual,p.leather,[side*.53,.92,-.1],[.34,.6,.78]);petBox(animal.cargoVisual,p.wood,[side*.53,1.16,-.1],[.37,.12,.81]);}}createPetGearVisuals(animal);refreshPetVisual(animal);}
  function createPetGearVisuals(animal){const id=petRole(animal.species?.id||'prey'),parent=animal.species?animal.torso:animal.model,armor=V.group(parent),saddle=V.group(animal.saddleVisual||parent),tools=[];
    if(animal.species){const y=animal.species.bodyY,width=id==='horn'?1.8:2.48,metal=id==='horn'?p.bronze:p.steel;
      for(const side of [-1,1]){petBox(saddle,metal,[side*.95,.02,-.08],[.24,.48,1.60]);petBox(saddle,p.bronze,[side*1.13,-.30,.40],[.24,.6,.40]);for(const z of [-1.65,.1,1.85]){rock(armor,id==='horn'?p.leather:p.armor,[side*width,y+.65,z],[.62,1.52,1.85],[0,0,side*.14]);petBox(armor,metal,[side*(width+.20),y+.65,z],[.16,.99,1.24],[0,0,side*.14]);petBox(armor,p.bronze,[side*(width+.31),y+.93,z-.3],[.13,.14,.14]);}if(id==='croc')rock(armor,p.steel,[side*1.34,y+1.75,1.5],[.63,.72,1.65]);}
      if(id==='rock'){for(const leg of animal.legs.slice(0,2)){const tool=V.group(leg.foot);petBox(tool,p.armor,[0,.46,.85],[2.05,.62,1.48]);petBox(tool,p.bronze,[0,.77,.82],[1.74,.14,.91]);for(const x of [-.53,0,.53])V.shape(tool,geo.wedge,p.steel,[x,.18,1.88],[.41,1.04,.50],[PI/2,0,0]);tools.push(tool);}}
      else if(id==='horn'){const tool=V.group(animal.head);for(const side of [-1,1]){petBox(tool,p.leather,[side*1.06,.05,1.66],[.25,.75,.88]);V.shape(tool,geo.wedge,p.steel,[side*1.50,-.21,2.25],[.48,1.42,.36],[0,0,side*.65]);}tools.push(tool);}
      else{const tool=V.group(animal.head);for(const side of [-1,1]){petBox(tool,p.armor,[side*1.58,-.02,2.7],[.30,.56,2.0]);for(const z of [2.25,3.05,3.85])V.shape(tool,geo.cone,p.steel,[side*1.75,-.20,z],[.38,.77,.38],[0,0,side*PI*.75]);}tools.push(tool);}
    }else{petBox(saddle,p.leather,[0,1.24,-.05],[.72,.18,1.04]);petBox(saddle,p.wood,[0,1.41,-.18],[.65,.21,.73]);for(const side of [-1,1]){petBox(saddle,p.bronze,[side*.32,1.18,-.08],[.10,.22,.8]);rock(armor,p.leather,[side*.44,.93,.1],[.22,.61,1.10]);petBox(armor,p.bronze,[side*.53,.95,.1],[.09,.36,.75]);}const tool=V.group(parent);for(const side of [-1,1]){petBox(tool,p.wood,[side*.47,.95,-.63],[.37,.46,.49]);petBox(tool,p.steel,[side*.47,1.20,-.63],[.43,.10,.56]);}tools.push(tool);}
    animal.gearVisuals={saddle:[saddle],armor:[armor],tool:tools};}
  function refreshPetVisual(animal){if(animal.petMark)animal.petMark.visible=owned(animal);if(animal.saddleVisual)animal.saddleVisual.visible=owned(animal)&&animal.tame.saddled;if(animal.cargoVisual)animal.cargoVisual.visible=owned(animal)&&cargoCount(animal)>0;for(const [slot,visuals] of Object.entries(animal.gearVisuals||{}))for(const visual of visuals)visual.visible=owned(animal)&&!!petGearItem(animal,slot);}
  function prepareWildlifeTame(){world.wildlife.forEach((animal,i)=>{Object.assign(animal,{sex:i%2?'female':'male',maturity:1,breedCooldown:1,gestation:null});createTameVisual(animal);});}
  function captureTame(animal){return structuredClone(animal.tame||newTame());}
  function validPetGenes(genes){return genes&&typeof genes==='object'&&!Array.isArray(genes)&&Object.keys(petGeneNames).every(key=>Number.isInteger(genes[key])&&genes[key]>=90&&genes[key]<=PET_GENE_MAX);}
  function validPetFamily(family){return family&&Number.isSafeInteger(family.generation)&&family.generation>0&&typeof family.mother==='string'&&family.mother.length<=80&&typeof family.father==='string'&&family.father.length<=80&&family.sources&&Object.keys(petGeneNames).every(key=>['mother','father'].includes(family.sources[key]))&&(family.mutation===null||Object.hasOwn(petGeneNames,family.mutation))&&(family.special===undefined||typeof family.special==='boolean'&&(!family.special||family.mutation!==null));}
  function validPetSkillTimers(tame,speciesId){const time=tame.skillTime??0,cooldown=tame.skillCooldown??0,active=petSkillBook[petRole(speciesId)].active;return Number.isFinite(time)&&time>=0&&time<=active.duration&&Number.isFinite(cooldown)&&cooldown>=time&&cooldown<=active.cooldown&&(!cooldown||tame.owned&&((tame.xp??0)>=petLevelThreshold(PET_ACTIVE_LEVEL)));}
  function validPetGear(tame,speciesId){if(tame.gear===undefined)return true;const gear=tame.gear;if(!gear||typeof gear!=='object'||Array.isArray(gear)||Object.keys(gear).length!==3)return false;return Object.keys(petGearSlots).every(slot=>gear[slot]===null||tame.owned&&Object.hasOwn(petGearCatalog,gear[slot])&&petGearCatalog[gear[slot]].species===speciesId&&petGearCatalog[gear[slot]].slot===slot)&&(!gear.saddle||(speciesId==='prey'?!tame.saddled:tame.saddled));}
  function validTame(tame,speciesId='prey'){if(tame===undefined)return true;if(!tame||!validPetSkillTimers(tame,speciesId)||!validPetGear(tame,speciesId))return false;const point=(value,grid=false)=>value===undefined||value===null||Array.isArray(value)&&value.length===2&&value.every(n=>Number.isFinite(n)&&(grid?Number.isInteger(n)&&Math.abs(n*4)<=V.EXTENT:Math.abs(n)<=V.EXTENT));const xp=tame?.xp;if(xp!==undefined&&(!Number.isSafeInteger(xp)||xp<0||xp>PET_MAX_XP||!tame.owned&&xp!==0))return false;if(tame?.genes!==undefined&&!validPetGenes(tame.genes)||tame?.family!=null&&!validPetFamily(tame.family)||tame?.offspring!=null&&(!validPetGenes(tame.offspring.genes)||!validPetFamily(tame.offspring.family)||!['male','female'].includes(tame.offspring.sex)))return false;const capacity=petAbility({species:{id:speciesId},tame}).capacity,cargo=tame?.cargo,stock=cargo===undefined||cargo&&typeof cargo==='object'&&!Array.isArray(cargo)&&Object.entries(cargo).every(([item,n])=>Object.hasOwn(petCargoNames,item)&&Number.isSafeInteger(n)&&n>0)&&Object.values(cargo).reduce((a,b)=>a+b,0)<=Math.max(64,capacity);
    return !!tame&&typeof tame.owned==='boolean'&&typeof tame.saddled==='boolean'&&typeof tame.name==='string'&&tame.name.length<=24&&Object.hasOwn(petCommands,tame.command)&&['bond','torpor','sleep','feedDelay','calm','hunger'].every(key=>Number.isFinite(tame[key])&&tame[key]>=0&&tame[key]<=120)&&(!tame.owned||tame.bond===100)&&(!tame.saddled||tame.owned)&&stock&&point(tame.workAnchor)&&point(tame.workDestination,true)&&point(tame.routeSource,true)&&(tame.workResource===undefined||tame.workResource==='all'||Object.hasOwn(petCargoNames,tame.workResource))&&(tame.routePhase===undefined||['pickup','deliver'].includes(tame.routePhase))&&(tame.workDelay===undefined||Number.isFinite(tame.workDelay)&&tame.workDelay>=0&&tame.workDelay<=20)&&(tame.workStatus===undefined||typeof tame.workStatus==='string'&&tame.workStatus.length<=80);}
  function migrateSpecialSkill(animal,family,unborn=false){if(!family||family.special!==undefined)return;const key=`${V.currentSeed()}|${petParentName(animal)}|${family.mother}|${family.father}|${family.generation}|${family.mutation}|${unborn}`;let hash=2166136261;for(const char of key)hash=Math.imul(hash^char.charCodeAt(0),16777619);family.special=family.mutation!==null&&(hash>>>0)%100<PET_SPECIAL_CHANCE*100;}
  function restoreTame(animal,record){const genes=record?.owned?neutralGenes():animal.tame.genes;animal.tame={...newTame(),genes,...(record?structuredClone(record):{})};migrateSpecialSkill(animal,animal.tame.family);migrateSpecialSkill(animal,animal.tame.offspring?.family,true);refreshPetVisual(animal);}
  function petDistance(animal){return distance(hunter.root.position,animal.root.position);}
  function nearPet(animal){return petAlive(animal)&&!underRoof()&&petDistance(animal)<=(animal.species?7.4:3.8)&&Math.abs(hunter.root.position.y-animal.root.position.y)<(animal.species?5:2.3);}
  function petHunger(animal){return animal.species?animal.hunger:animal.tame.hunger;}
  function setPetHunger(animal,value){if(animal.species)animal.hunger=value;else animal.tame.hunger=value;}
  function petSkillBlock(animal){if(!owned(animal)||!petAlive(animal))return '请选择存活的伙伴';if(petLevel(animal)<PET_ACTIVE_LEVEL)return `等级 ${PET_ACTIVE_LEVEL} 解锁`;const tame=animal.tame;if(tame.skillTime>0)return `生效 ${Math.ceil(tame.skillTime)} 秒`;if(tame.skillCooldown>0)return `冷却 ${Math.ceil(tame.skillCooldown)} 秒`;if(petHunger(animal)+PET_SKILL_COST>94)return '饥饿，需要喂食';const combat=animal.species?.id==='croc';if(combat?animal!==ridingBeast&&!['guard','work'].includes(tame.command):tame.command!=='work')return combat?'先安排护卫或骑乘':'先安排专长工作';if(!animal.species&&(!factory.storageAt(tame.routeSource)||!factory.storageAt(tame.workDestination)))return '请设置运输路线';return '';}
  function activatePetSkill(animal){const blocked=petSkillBlock(animal);if(blocked)return blocked;const skill=petSkillState(animal).book.active,tame=animal.tame;tame.skillTime=skill.duration;tame.skillCooldown=skill.cooldown;setPetHunger(animal,Math.min(100,petHunger(animal)+PET_SKILL_COST));const ability=petAbility(animal);if(animal.species?.id!=='croc')tame.workDelay=Math.min(tame.workDelay,animal.species?ability.workPeriod:ability.handoffDelay);saveWorld();if(menu==='pets')setMenu('play');say(`${animalName(animal)}发动${skill.name}！`,2.8);sound(420,.22,.11);return '';}
  function tickPetSkill(animal,dt){const tame=animal.tame;tame.skillTime=Math.max(0,tame.skillTime-dt);tame.skillCooldown=Math.max(0,tame.skillCooldown-dt);}
  function quickPetSkillTarget(){const candidates=[...beasts,...world.wildlife].filter(a=>owned(a)&&petAlive(a)&&petLevel(a)>=PET_ACTIVE_LEVEL&&petDistance(a)<18&&!underRoof()).sort((a,b)=>petDistance(a)-petDistance(b));if(candidates.includes(ridingBeast))return ridingBeast;if(candidates.includes(selectedPet)&&!petSkillBlock(selectedPet))return selectedPet;return candidates.find(a=>!petSkillBlock(a))||candidates[0]||null;}
  function quickPetSkill(){const animal=quickPetSkillTarget(),blocked=activatePetSkill(animal);if(blocked)say(animal?`${animalName(animal)} · ${blocked}`:'附近没有已解锁主动技能的伙伴',1.8);}
  function petInventoryAmount(item){return item==='medicine'?medicine:(materials[item]||0);}
  function petInventoryChange(item,amount){if(item==='medicine')medicine+=amount;else materials[item]+=amount;}
  function cargoNearby(animal){return owned(animal)&&!underRoof()&&petDistance(animal)<=(animal.species?7.4:3.8)&&Math.abs(hunter.root.position.y-animal.root.position.y)<(animal.species?5:2.3);}
  function equippedPetGearId(animal,slot){return animal.tame.gear[slot]||(slot==='saddle'&&animal.species&&animal.tame.saddled?'saddle':null);}
  function petGearChangeBlock(animal,slot,install){if(!owned(animal)||!Object.hasOwn(petGearSlots,slot))return '请选择已驯养的宠物';if(!cargoNearby(animal))return '靠近宠物后操作';if(slot==='saddle'&&animal===ridingBeast)return '请先下鞍';const [id]=petGearFor(animal.species?.id||'prey',slot),old=equippedPetGearId(animal,slot);
    if(install){if(!petAlive(animal))return '宠物已死亡';if(old===id)return '已装备';if(slot==='saddle'&&animal.species&&young(animal))return '成年后可安装鞍具';if(materials[id]<1)return '背包缺少装备，请先制作';}
    else if(!old)return '当前槽位为空';
    const gear={...animal.tame.gear,[slot]:install?id:null},capacity=petAbility({species:animal.species,tame:{...animal.tame,gear}}).capacity;if(capacity<petAbility(animal).capacity&&cargoCount(animal)>capacity)return '请先取出超出容量的货物';return '';}
  function changePetGear(animal,slot,install){const blocked=petGearChangeBlock(animal,slot,install);if(blocked)return blocked;const [id,definition]=petGearFor(animal.species?.id||'prey',slot),old=equippedPetGearId(animal,slot);if(install)materials[id]--;if(old)materials[old]++;animal.tame.gear[slot]=install?id:null;if(slot==='saddle')animal.tame.saddled=Boolean(animal.species&&install);refreshPetVisual(animal);saveWorld();sound(440,.15,.08);return install?`已装备${definition.name}`:`已卸下${old==='saddle'?'巨兽鞍具':petGearCatalog[old].name}`;}
  function petDamageTaken(animal,amount){const reduction=owned(animal)?petGearItem(animal,'armor')?.reduction||0:0;return reduction&&amount>0?Math.min(amount,Math.max(1,Math.round(amount*(1-reduction)))):amount;}
  function transferPetCargo(animal,item,amount,intoPet){if(!cargoNearby(animal)||!Object.hasOwn(petCargoNames,item)||!Number.isSafeInteger(amount)||amount<1||intoPet&&!petAlive(animal))return 0;const moved=intoPet?Math.min(amount,petInventoryAmount(item),Math.max(0,petAbility(animal).capacity-cargoCount(animal))):Math.min(amount,cargoAmount(animal,item));if(!moved)return 0;
    if(intoPet){petInventoryChange(item,-moved);cargoAdd(animal,item,moved);}else{cargoTake(animal,item,moved);petInventoryChange(item,moved);}refreshPetVisual(animal);return moved;}
  function workResources(animal){const id=petRole(animal.species?.id||'prey');return id==='rock'?['all','copper','iron','crystal','sulfur','coal','tin','gold','fluorite']:id==='horn'?['all','plantFeed','sleepHerb','medicine']:id==='prey'?['all',...Object.keys(petCargoNames).filter(item=>factory.acceptsStorage(item))]:['all'];}
  function storageSelection(value){if(!value)return null;const point=value.split(',').map(Number);return point.length===2&&point.every(Number.isInteger)&&factory.storageAt(point)?point:null;}
  function configurePetWork(animal,resource,source,destination){if(!owned(animal)||!petAlive(animal))return '请选择已驯养且存活的伙伴';const id=animal.species?.id||'prey',tame=animal.tame;if(!workResources(animal).includes(resource))resource='all';const from=storageSelection(source),to=storageSelection(destination);
    if(id==='prey'&&(!from||!to||from.join(',')===to.join(',')))return '请选择两个不同的取货仓与送货仓';
    if(destination&&!to)return '所选仓库已不存在';if(weather.wintering(animal)){weather.wakeWinter(animal);animal.state='roaming';}tame.command='work';tame.workResource=resource;tame.workAnchor=[animal.root.position.x,animal.root.position.z];tame.routeSource=id==='prey'?from:null;tame.workDestination=to;tame.routePhase='pickup';tame.workDelay=0;tame.workStatus='接受工作指令';saveWorld();return '已安排'+petAbility(animal).action;}
  function depositPetCargo(animal,point,filter='all'){let moved=0;for(const item of Object.keys(animal.tame.cargo)){if(filter!=='all'&&item!==filter)continue;const amount=factory.depositStorage(point,item,cargoAmount(animal,item));cargoTake(animal,item,amount);moved+=amount;}if(moved)refreshPetVisual(animal);return moved;}
  function transferableCargo(animal,filter='all'){return Object.entries(animal.tame.cargo).reduce((total,[item,n])=>total+(factory.acceptsStorage(item)&&(filter==='all'||filter===item)?n:0),0);}
  function storagePoint(point){const cell=factory.storageAt(point);if(!cell)return null;const pos=factory.physical(cell.x,cell.z);return v3(pos.x,cell.y,pos.z);}
  function deliverHarvester(animal,dt,injury,force=false){const tame=animal.tame,amount=transferableCargo(animal);if(!tame.workDestination||!amount)return null;if(tame.routePhase!=='deliver'&&!force&&cargoCount(animal)<Math.min(12,petAbility(animal).capacity/2))return null;
    tame.routePhase='deliver';const target=storagePoint(tame.workDestination);if(!target){tame.workStatus='交付仓已拆除';return 0;}animal.state='foraging';if(distance(animal.root.position,target)>5.4){tame.workStatus='前往交付仓';return moveBeast(target,animal.species.chase*1.25,dt,injury);}if(tame.workDelay>0)return 0;
    const moved=depositPetCargo(animal,tame.workDestination);tame.workDelay=1;if(transferableCargo(animal)>0){tame.workStatus=moved?'正在卸货':'交付仓已满';return 0;}tame.routePhase='pickup';tame.workStatus='已交付，返回工作区域';return 0;}
  function petMineOre(animal){const anchor=animal.tame.workAnchor||[animal.root.position.x,animal.root.position.z],filter=animal.tame.workResource,range=petAbility(animal).workRange;const veins=[...V.miningVeins(world)].filter(vein=>Math.hypot(vein.x-anchor[0],vein.z-anchor[1])<=range&&!V.protectedGround(vein.x,vein.z)&&!V.wetGround(vein.x,vein.z));const deposits=[...V.miningOres(world)].filter(ore=>!ore.mined&&ore.cavern===undefined&&!ore.surveyCave&&oreMiningLayer(ore).rank<=3&&(filter==='all'||ore.type===filter)&&veins.some(vein=>vein.x===ore.x&&vein.z===ore.z));return deposits.sort((a,b)=>distance(a,animal.root.position)-distance(b,animal.root.position)||a.depth-b.depth)[0];}
  function updateMiningPet(animal,dt,injury){const tame=animal.tame,room=petAbility(animal).capacity-cargoCount(animal),ore=petMineOre(animal);const delivery=deliverHarvester(animal,dt,injury,!ore||room<2);if(delivery!==null)return delivery;if(room<2){tame.workStatus='载货已满，等待取料';animal.state='resting';return 0;}if(!ore){tame.workStatus='工作区域矿石已采尽';animal.state='resting';return 0;}
    animal.state='foraging';const target=v3(ore.x,height(ore.x,ore.z),ore.z),gap=distance(animal.root.position,target);if(gap>8.5){tame.workStatus=`前往${petCargoNames[ore.type]}矿脉`;return moveBeast(target,animal.species.chase*1.18,dt,injury);}faceBeast(target,dt,injury);tame.workStatus=`开采${petCargoNames[ore.type]}`;if(tame.workDelay>0)return 0;const ability=petAbility(animal);tame.workDelay=ability.workPeriod;
    if(V.height(ore.x,ore.z)<=ore.y+.52){if(ore.mined)return 0;ore.mined=true;ore.hits=Math.max(ore.hits,2);cargoAdd(animal,ore.type,V.minerals[ore.type].quantity??(ore.type==='crystal'?1:2));V.refreshMining(world);refreshPetVisual(animal);tame.workStatus=`已采集${petCargoNames[ore.type]}`;gainPetXP(animal,10);}
    else if(V.digTerrain(world,ore.x,ore.z,ability.digStrength,3)){mapImage=null;settleExcavatedEntities();for(const cell of factory.cells.values())if(Math.hypot(cell.x*4-ore.x,cell.z*4-ore.z)<12)factory.rebuildVisual(cell);tame.workStatus=`正在凿开矿层 · ${Math.round(V.excavatedDepth(ore.x,ore.z))}米`;gainPetXP(animal,3);}else tame.workStatus='该矿层无法开挖';setPetHunger(animal,Math.min(100,petHunger(animal)+.75));return 0;}
  function petGatherTarget(animal){const anchor=animal.tame.workAnchor||[animal.root.position.x,animal.root.position.z],filter=animal.tame.workResource,range=petAbility(animal).workRange,inArea=pos=>Math.hypot(pos.x-anchor[0],pos.z-anchor[1])<=range,choices=[];if(filter==='all'||filter==='plantFeed')for(const site of world.foodSites)if(site.richness>.19&&inArea(site.position))choices.push({kind:'plant',pos:site.position,site});if(filter==='all'||filter==='sleepHerb'||filter==='medicine')for(const herb of world.herbs)if(!herb.taken&&inArea(herb.point))choices.push({kind:'herb',pos:herb.point,herb});return choices.sort((a,b)=>distance(a.pos,animal.root.position)-distance(b.pos,animal.root.position))[0];}
  function updateGatheringPet(animal,dt,injury){const tame=animal.tame,ability=petAbility(animal),room=ability.capacity-cargoCount(animal),target=petGatherTarget(animal);const delivery=deliverHarvester(animal,dt,injury,!target||room<2);if(delivery!==null)return delivery;if(room<2){tame.workStatus='载货已满，等待取料';animal.state='resting';return 0;}if(!target){tame.workStatus='工作区域暂无可采资源';animal.state='resting';return 0;}animal.state='foraging';if(distance(animal.root.position,target.pos)>4.5){tame.workStatus='前往可采植物';return moveBeast(target.pos,animal.species.chase*1.10*ability.gatherMove,dt,injury);}faceBeast(target.pos,dt,injury);tame.workStatus='采集植物';if(tame.workDelay>0)return 0;tame.workDelay=ability.workPeriod;
    if(target.kind==='plant'&&target.site.richness>.19){target.site.richness=Math.max(0,target.site.richness-.18*ability.gatherCost);target.site.visual.scale.setScalar(.43+.57*target.site.richness);cargoAdd(animal,'plantFeed',2);gainPetXP(animal,6);}
    else if(target.kind==='herb'&&!target.herb.taken){target.herb.taken=true;target.herb.visual.visible=false;cargoAdd(animal,'medicine',1);cargoAdd(animal,'sleepHerb',1);gainPetXP(animal,8);}setPetHunger(animal,Math.min(100,petHunger(animal)+.55));refreshPetVisual(animal);return 0;}
  function moveTransportPet(animal,target,dt,speed=4.4){const pos=animal.root.position,dir=target.clone().sub(pos);dir.y=0;const length=dir.length();if(length<.15)return 0;dir.normalize();let next=null;for(const angle of [0,.55,-.55,1.10,-1.10,1.6,-1.6]){const step=dir.clone().applyAxisAngle(UP,angle).multiplyScalar(Math.min(length,speed*dt)),candidate=pos.clone().add(step);if(V.wetGround(candidate.x,candidate.z,.9)||Math.abs(candidate.x)>V.EXTENT-4||Math.abs(candidate.z)>V.EXTENT-4||Math.abs(height(candidate.x,candidate.z)-pos.y)>1.1)continue;next=candidate;break;}if(!next)return 0;const heading=next.clone().sub(pos);animal.root.rotation.y=approach(animal.root.rotation.y,Math.atan2(heading.x,heading.z),dt*6);pos.copy(ground(next.x,next.z,.05));animal.phase+=dt*9;animal.legs.forEach((leg,i)=>leg.rotation.x=Math.sin(animal.phase+(i===1||i===2?PI:0))*.48);return speed;}
  function updateTransportPet(animal,dt){const tame=animal.tame,source=storagePoint(tame.routeSource),dest=storagePoint(tame.workDestination),filter=tame.workResource,ability=petAbility(animal);if(!source||!dest){tame.workStatus='运输仓库已拆除或未设置';return 0;}const deliver=tame.routePhase==='deliver',target=deliver?dest:source;if(distance(animal.root.position,target)>2.5){tame.workStatus=deliver?'运输至送货仓':'前往取货仓';return moveTransportPet(animal,target,dt,ability.transportSpeed);}if(tame.workDelay>0)return 0;tame.workDelay=ability.handoffDelay;
    if(deliver){const moved=depositPetCargo(animal,tame.workDestination,filter);gainPetXP(animal,moved*3);if(transferableCargo(animal,filter)>0){tame.workStatus=moved?'正在卸货':'送货仓已满';return 0;}tame.routePhase='pickup';tame.workStatus='已交付，返回取货仓';return 0;}
    let room=Math.max(0,ability.capacity-cargoCount(animal)),moved=0;const cell=factory.storageAt(tame.routeSource);for(const item of factory.storageItems(cell)){if(filter!=='all'&&filter!==item)continue;const amount=factory.withdrawStorage(tame.routeSource,item,Math.min(room,ability.shipment-moved));cargoAdd(animal,item,amount);room-=amount;moved+=amount;if(room<=0||moved>=ability.shipment)break;}
    if(moved){refreshPetVisual(animal);setPetHunger(animal,Math.min(100,petHunger(animal)+1));}if(transferableCargo(animal,filter)>0){tame.routePhase='deliver';tame.workStatus='已装货，开始运输';}else tame.workStatus=room?'取货仓等待物资':'载货已满，请清理背包';return 0;}
  function foodAllowed(animal,kind){const diet=animal?.species?.diet||'grazer';return kind==='plantFeed'?diet!=='predator':kind==='meatFeed'&&diet!=='grazer';}
  function nearbyTameTarget(interactOnly=false){if(underRoof())return null;return [...beasts,...world.wildlife].filter(a=>petAlive(a)&&nearPet(a)&&(!interactOnly||owned(a)||a.tame.sleep>0||!a.species&&!canClimb())).sort((a,b)=>petDistance(a)-petDistance(b))[0]||null;}
  function nearbyForage(){return world.foodSites.filter(site=>site.richness>.19&&distance(hunter.root.position,site.position)<3.5).sort((a,b)=>distance(hunter.root.position,a.position)-distance(hunter.root.position,b.position))[0];}
  function nearbyMeat(){return world.wildlife.find(a=>!a.alive&&!a.consumed&&!owned(a)&&distance(hunter.root.position,a.root.position)<2.9);}
  function harvestMeat(animal){if(animal.foodOwner)releaseFood(animal.foodOwner);animal.consumed=true;animal.root.visible=false;animal.respawn=Math.max(60,animal.respawn);materials.meatFeed+=3;say('山羚肉 +3',1.8);}
  function fallPrey(animal){G.startDeathPose(animal,animal.model,1.36,.95,0,0,animal.legs);animal.alive=false;animal.respawn=75;}
  function hurtPrey(animal,amount){if(!animal.alive||owned(animal))return;animal.hp=Math.max(0,animal.hp-amount);G.hitReaction(animal,amount,hunter.root.position);if(!animal.hp){fallPrey(animal);say('山羚倒下了，可采集肉食',2);}}
  function sedateAnimal(animal,amount){if(!petAlive(animal)||owned(animal))return;if(animal.species&&weather.wintering(animal)){weather.wakeWinter(animal);animal.state='roaming';}const tame=animal.tame;if(tame.sleep>0){tame.sleep=Math.min(75,tame.sleep+15);say('延长安眠时间',1.6);return;}const factor=animal.species?(animal.species.id==='croc'?.82:young(animal)?1.25:1):1.6;tame.torpor=clamp(tame.torpor+amount*factor,0,100);
    if(tame.torpor>=100){tame.sleep=60;tame.feedDelay=0;if(animal.species){releaseFood(animal);animal.state='sleeping';animal.playerAggro=0;animal.attackTarget=animal.attackPrey=animal.preyTarget=animal.rival=null;animal.ring.visible=animal.zone.visible=false;}say(`${animalName(animal)}已进入安眠，靠近喂食驯养`,3);}
    else{if(animal.species)animal.playerAggro=7;say(`${animalName(animal)}安眠程度 ${Math.round(tame.torpor)}%`,1.7);}}
  function feedPet(animal,kind){if(!nearPet(animal)||!foodAllowed(animal,kind)||materials[kind]<1||animal.tame.feedDelay>0)return false;const tame=animal.tame;if(!tame.owned&&animal.species&&tame.sleep<=0)return false;
    materials[kind]--;tame.feedDelay=2.8;tame.calm=12;setPetHunger(animal,Math.max(0,petHunger(animal)-32));if(tame.owned){const max=animal.species?animal.maxHp:petHealthLimit(animal);animal.hp=Math.min(max,animal.hp+Math.ceil(max*.04));say(`${animalName(animal)}已进食`,1.4);}
    else{const amount=animal.species?(animal.species.id==='croc'?25:animal.species.id==='horn'?28:34):34;tame.bond=Math.min(100,tame.bond+amount);if(tame.bond>=100){const previousMax=animal.species?animal.maxHp:petHealthLimit(animal);tame.owned=true;tame.sleep=tame.torpor=0;tame.command='follow';tame.name=animal.species?.name||'山羚';applyPetHealth(animal,previousMax);if(animal.species){releaseFood(animal);animal.state='roaming';animal.playerAggro=0;animal.rival=animal.retaliate=animal.attackTarget=null;animal.guarding=null;animal.retreating=false;animal.timer=0;animal.attackDelay=1.5;}else{animal.model.rotation.set(0,0,0);animal.foodOwner=null;}refreshPetVisual(animal);say(`${animalName(animal)}已成为你的伙伴`,3.8);sound(520,.34,.12);}else say(`驯养进度 ${Math.round(tame.bond)}%`,1.5);}
    saveWorld();return true;}
  function updateTameTimers(dt,advanceSkills=false){for(const animal of [...beasts,...world.wildlife]){if(!petAlive(animal))continue;const tame=animal.tame;if(advanceSkills&&owned(animal))tickPetSkill(animal,dt);tame.feedDelay=Math.max(0,tame.feedDelay-dt);tame.workDelay=Math.max(0,tame.workDelay-dt);tame.calm=Math.max(0,tame.calm-dt);if(tame.sleep>0){tame.sleep=Math.max(0,tame.sleep-dt);if(!tame.sleep){tame.torpor=35;tame.bond=Math.max(0,tame.bond-12);if(animal.species&&animal.state==='sleeping')animal.state='roaming';if(!animal.species)animal.model.rotation.set(0,0,0);}}else if(!tame.owned)tame.torpor=Math.max(0,tame.torpor-dt*.85);}}
  const flightFloor=(x,z)=>V.wetGround(x,z)?Math.max(.18,height(x,z)):height(x,z);
  const diveSurface=-2.1,flightLimit=60;
  function creaturePosition(species,x,z,active=false){
    if(species.mobility==='flight')return v3(x,flightFloor(x,z)+(active?7:0),z);
    if(species.mobility==='dive')return v3(x,Math.max(height(x,z)+.7,active?-(species.marineDepth||6):diveSurface),z);
    if(species.amphibious&&V.wetGround(x,z))return v3(x,Math.max(height(x,z),-1.4),z);
    return ground(x,z);
  }
  function settleMobility(animal,dt){const pos=animal.root.position,goal=creaturePosition(animal.species,pos.x,pos.z,Boolean(animal.species.marineDepth&&animal.tame.sleep<=0&&!owned(animal)&&living(animal)));pos.y+=clamp(goal.y-pos.y,-dt*7,dt*5);}
  function moveMobileCreature(target,speed,dt,injury){
    const animal=beast,pos=animal.root.position,mode=animal.species.mobility;faceBeast(target,dt,injury);
    if(animal.state==='staggered')return 0;
    const step=Math.min(distance(pos,target),speed*injury.speed*dt),next=pos.clone().addScaledVector(facing(),step);
    next.x=clamp(next.x,-V.EXTENT+7,V.EXTENT-7);next.z=clamp(next.z,-V.EXTENT+7,V.EXTENT-7);
    if(mode==='flight'){
      const floor=flightFloor(next.x,next.z),resting=animal.state==='returning',broken=injury.partsBroken;
      const cruise=broken>=2?0:resting?Math.min(8,distance(pos,target)*.42):animal.state==='pursuing'||animal.state==='hunting'?5:10;
      next.y=Math.max(floor,pos.y+clamp(floor+cruise-pos.y,-dt*6,dt*6));
      if(next.y-floor<2&&blocksAdvance(next))return 0;
    }else{
      if(V.waterDepth(next.x,next.z)<3.5){animal.root.rotation.y+=dt*2;return 0;}
      const goal=animal.species.marineDepth?(['pursuing','hunting'].includes(animal.state)?Math.min(diveSurface,target.y-animal.species.bodyY*.35):-animal.species.marineDepth):animal.state==='returning'||animal.state==='pursuing'||animal.state==='hunting'?diveSurface:-6.5;
      next.y=clamp(pos.y+clamp(goal-pos.y,-dt*4.5,dt*4.5),height(next.x,next.z)+.65,diveSurface);
    }
    pos.copy(next);return step/dt;
  }
  function updateMobilityRide(animal,dt,injury){
    const pos=animal.root.position,mode=animal.species.mobility,input=inputVector();input.x*=-1;input.applyAxisAngle(UP,yaw);
    const up=(keys.has('Space')?1:0)-(keys.has('KeyC')?1:0)+touchVertical;
    const ability=petAbility(animal),fast=keys.has('ShiftLeft')||keys.has('ShiftRight')||touchRunning,broken=injury.partsBroken;
    const weatherSpeed=weather.movement(weatherAt(pos),mode,pos),speed=(mode==='flight'?(fast?20:13):animal.species.swimSpeed?animal.species.swimSpeed*(fast?1.45:1):(fast?12:8))*ability.rideSpeed*injury.speed*(1-broken*.21)*weatherSpeed,hasMove=input.lengthSq()>.035&&petHunger(animal)<94;
    animal.state='roaming';animal.rival=null;
    const next=pos.clone();if(hasMove){faceBeast(pos.clone().addScaledVector(input,20),dt*4,injury);next.addScaledVector(input,speed*dt);}
    next.x=clamp(next.x,-V.EXTENT+7,V.EXTENT-7);next.z=clamp(next.z,-V.EXTENT+7,V.EXTENT-7);
    if(mode==='flight'){
      const floor=flightFloor(next.x,next.z),command=broken>=2?-1:clamp(up,-1,1);
      next.y=clamp(pos.y+command*(fast?9:6.8)*dt*weatherSpeed,floor,floor+flightLimit);
      if(command<=0&&floor>pos.y+1.2){next.x=pos.x;next.z=pos.z;next.y=Math.max(flightFloor(pos.x,pos.z),pos.y+command*6.8*dt);}
    }else{
      if(V.waterDepth(next.x,next.z)<3.5){next.x=pos.x;next.z=pos.z;}
      const floor=height(next.x,next.z)+.65;next.y=clamp(pos.y+clamp(up,-1,1)*(animal.species.marineDepth?(fast?10:7.5):(fast?6.5:4.6))*dt,floor,Math.max(floor,diveSurface));
    }
    const moved=pos.distanceTo(next);pos.copy(next);animal.gait+=dt*(mode==='flight'?2.8:3.6);return moved/dt;
  }
  function placeRider(){if(!ridingBeast)return;const seat=point(ridingBeast.riderAnchor);hunter.root.position.copy(seat);hunter.model.rotation.set(0,ridingBeast.root.rotation.y,0);hunter.ll.rotation.set(-.95,0,.39);hunter.rl.rotation.set(-.95,0,-.39);hunter.la.rotation.set(-.9,0,.10);hunter.ra.rotation.set(-.9,0,-.10);hunter.model.position.y=0;hunter.motion={mode:'ride',phase:hunter.motion?.phase||0,move:0,aiming:Boolean(firearms[tool]),attacking:false};vertical=0;}
  function mountPet(animal){if(boat.boarded||!nearPet(animal)||!owned(animal)||!animal.species||young(animal)||!animal.tame.saddled||animal.brokenLegs.filter(Boolean).length>=2||animal.state==='collapsed')return false;if(weather.wintering(animal))weather.wakeWinter(animal);attached=false;mountedBeast=null;ridingBeast=animal;animal.state='roaming';animal.rival=animal.attackTarget=null;animal.attackFauna=null;yaw=animal.root.rotation.y;zoom=Math.max(zoom,10.8);tool=toolAvailable('blade')?'blade':'hand';applyEquipment();placeRider();setMenu('play');saveWorld();return true;}
  function dismountPet(leap=false,forced=false){
    if(!ridingBeast)return;const animal=ridingBeast,p=animal.root.position;
    if(!forced&&animal.species.mobility==='flight'&&p.y-flightFloor(p.x,p.z)>2.5){say('请先降落再下鞍',1.6);return;}
    if(!forced&&animal.species.mobility==='dive'&&hunter.root.position.y<.1){say('请先上浮再下鞍',1.6);return;}
    const offset=v3(-5.2,0,0).applyAxisAngle(UP,animal.root.rotation.y),pos=p.clone().add(offset),x=clamp(pos.x,-V.EXTENT+3,V.EXTENT-3),z=clamp(pos.z,-V.EXTENT+3,V.EXTENT-3);
    ridingBeast=null;touchVertical=0;applyEquipment();teleport(x,z,V.wetGround(x,z)?.23:height(x,z)+.04);hunter.model.rotation.set(0,animal.root.rotation.y,0);if(leap)vertical=1.8;say('已从坐骑下来',1.2);saveWorld();
  }
  function updateOwnedBeast(dt,injury){const animal=beast,tame=animal.tame,pos=animal.root.position,player=hunter.root.position;animal.playerAggro=0;animal.guarding=null;releaseFood(animal);animal.preyTarget=null;animal.retreating=false;
    if(ridingBeast===animal&&animal.species.mobility)return updateMobilityRide(animal,dt,injury);
    if(ridingBeast===animal){const input=inputVector();input.x*=-1;input.applyAxisAngle(UP,yaw);animal.state='roaming';animal.rival=null;if(input.lengthSq()<.04||petHunger(animal)>94)return 0;const target=pos.clone().addScaledVector(input,20),speed=animal.species.chase*(keys.has('ShiftLeft')||keys.has('ShiftRight')||touchRunning?1.85:1.45)*petAbility(animal).rideSpeed;faceBeast(target,dt*4,injury);return moveBeast(target,speed,dt,injury);}
    const hunterCroc=petRole(animal.species.id)==='croc',guarding=tame.command==='guard'||tame.command==='work'&&hunterCroc,retaliating=living(animal.retaliate)&&!owned(animal.retaliate)&&distance(pos,animal.retaliate.root.position)<22?animal.retaliate:null,ability=petAbility(animal);const guard=guarding&&!underRoof()&&!young(animal)?beasts.filter(other=>!owned(other)&&living(other)&&distance(pos,other.root.position)<ability.guardRange&&(other.playerAggro>0||distance(other.root.position,player)<ability.guardHunterRange)).sort((a,b)=>distance(pos,a.root.position)-distance(pos,b.root.position))[0]:null;const rival=retaliating||guard;
    if(rival&&!young(animal)&&animal.hunger<90&&animal.hp>animal.maxHp*.25){tame.workStatus=`协助攻击${animalName(rival)}`;animal.rival=rival;animal.state='pursuing';const d=distance(pos,rival.root.position);if(d<animal.species.range+2){faceBeast(rival.root.position,dt*3,injury);if(animal.attackDelay<=0)beginAttack(injury,d,rival);return 0;}return moveBeast(rival.root.position,animal.species.chase*1.15,dt,injury);}
    animal.rival=null;if(animal.hunger>=94){tame.workStatus='饥饿，需要喂食';animal.state='resting';return 0;}if(tame.command==='work'){if(petRole(animal.species.id)==='rock')return updateMiningPet(animal,dt,injury);if(petRole(animal.species.id)==='horn')return updateGatheringPet(animal,dt,injury);tame.workStatus='警戒并护卫猎人';}if(tame.command==='stay'||underRoof()){animal.state='resting';return 0;}const target=player.clone().add(v3(animal.id%2?5:-5,0,-5).applyAxisAngle(UP,yaw));animal.state='herding';return distance(pos,target)>5?moveBeast(target,animal.species.chase*1.50,dt,injury):0;}
  function mountedAttack(){const animal=ridingBeast;if(!living(animal)||attackCooldown>0||animal.attackDelay>0||['telegraph','charging','collapsed','staggered'].includes(animal.state))return;const target=beasts.filter(other=>living(other)&&!owned(other)&&distance(animal.root.position,other.root.position)<animal.species.range+3).sort((a,b)=>distance(animal.root.position,a.root.position)-distance(animal.root.position,b.root.position))[0];if(!target||animal.hunger>=90){say(target?'坐骑需要喂食':'附近没有可攻击的野兽',1.2);return;}const previous=beast;beast=animal;const injury=injuryProfile();faceBeast(target.root.position,.6,injury);beginAttack(injury,distance(animal.root.position,target.root.position),target);beast=previous;attackCooldown=.8;}
  function updateOwnedPrey(animal,dt){const tame=animal.tame,pos=animal.root.position;tame.hunger=Math.min(100,tame.hunger+dt*.15);if(tame.hunger>94){tame.workStatus='饥饿，需要喂食';return;}if(tame.command==='work'){updateTransportPet(animal,dt);return;}const goal=hunter.root.position.clone().add(v3(1.1,0,-1.5).applyAxisAngle(UP,yaw));if(tame.command==='stay'||underRoof()||distance(pos,goal)<2.8){for(const leg of animal.legs)leg.rotation.x=mix(leg.rotation.x,0,dt*6);return;}moveTransportPet(animal,goal,dt,4.4);}
  function openPetPanel(animal=null){selectedPet=animal||nearbyTameTarget()||[...beasts,...world.wildlife].find(a=>owned(a)&&petAlive(a))||null;petPanelClock=0;$('petGearMessage').textContent='';setMenu('pets');}
  function refreshPetGrowth(animal){const isMine=owned(animal);show('petGrowthSection',isMine);if(!isMine)return;const level=petLevel(animal),xp=animal.tame.xp,ability=petAbility(animal),id=animal.species?.id||'prey',max=level===PET_MAX_LEVEL,progress=xp-petLevelThreshold(level),required=petLevelThreshold(level+1)-petLevelThreshold(level),percent=max?100:Math.floor(100*progress/required);
    const stats={rock:`掘进 ${ability.digStrength.toFixed(2)} 米/次 · 开采间隔 ${ability.workPeriod.toFixed(2)} 秒`,horn:`采集间隔 ${ability.workPeriod.toFixed(2)} 秒`,prey:`运输速度 ${ability.transportSpeed.toFixed(2)} 米/秒 · 每批最多 ${ability.shipment} 份`,croc:`护卫范围 ${ability.guardRange} 米 · 护卫伤害 +${Math.round((1.35*ability.damageBonus-1)*100)}% · 攻击间隔 −${Math.round((1-.75*ability.attackDelayFactor)*100)}%`};
    const nextAbility=petAbility({species:animal.species,tame:{...animal.tame,xp:petLevelThreshold(Math.min(PET_MAX_LEVEL,level+1))}}),capacityGain=nextAbility.capacity-ability.capacity,next={rock:`掘进更深、开采更快，载货 +${capacityGain}`,horn:`采集更快，载货 +${capacityGain}`,prey:`运输更快，每批 +${nextAbility.shipment-ability.shipment}，载货 +${capacityGain}`,croc:`伤害提高、攻击冷却缩短、护卫范围 +${nextAbility.guardRange-ability.guardRange} 米`},damage=Math.round((ability.damageBonus-1)*100);
    $('petLevel').textContent=`等级 ${level} / ${PET_MAX_LEVEL}`;$('petXPValue').textContent=max?'已达满级':`经验 ${progress} / ${required}`;$('petXPBar').style.width=percent+'%';$('petXPMeter').setAttribute('aria-valuenow',String(percent));$('petGrowthStats').textContent=`${stats[id]} · 载货 ${ability.capacity} 份${animal.species&&id!=='croc'?` · 战斗伤害 ${damage>=0?'+':''}${damage}%`:''}`;$('petGrowthNext').textContent=max?'专长已达到最高等级':`下一级 · ${next[id]}`;}
  function refreshPetGenetics(animal){const tame=animal.tame,family=tame.family,grid=$('petGenes'),signature=JSON.stringify([tame.genes,family?.sources,family?.mutation,animal.species?.id]);if(grid.dataset.signature!==signature){grid.replaceChildren();for(const [key,name] of Object.entries(petGeneNames)){const row=document.createElement('div'),label=document.createElement('span'),value=document.createElement('strong'),source=document.createElement('small');row.className='pet-gene';row.dataset.mutated=String(family?.mutation===key);label.textContent=key==='attack'&&!animal.species?'搬运力量':name;value.textContent=`${tame.genes[key]}%`;source.textContent=family?(family.sources[key]==='mother'?'母方遗传':'父方遗传')+(family.mutation===key?' · 变异提升':''):'先天资质';row.append(label,value,source);grid.append(row);}grid.dataset.signature=signature;}
    $('petMutation').textContent=family?.mutation?`${petGeneNames[family.mutation]}变异`:'12% 变异概率';$('petFamily').textContent=family?`第 ${family.generation} 代 · 母亲 ${family.mother} · 父亲 ${family.father}`:'野生血统 / 初代个体';const age=young(animal)?`幼崽成长 ${Math.floor(animal.maturity*100)}%`:'成年',sex=animal.sex==='female'?'雌性':'雄性';let breeding='';if(owned(animal)&&petAlive(animal)){if(animal.gestation!==null)breeding=` · 孕育 ${Math.ceil(animal.gestation)} 秒${tame.offspring?` · 父方 ${tame.offspring.family.father}`:''}`;else if(!young(animal))breeding=animal.breedCooldown>0?` · 繁殖恢复 ${Math.ceil(animal.breedCooldown)} 秒`:' · 同种异性停留、靠近且饱食时可繁殖';}$('petBreedingState').textContent=`${sex} · ${age}${breeding}`;}
  function refreshPetSkills(animal){show('petSkillsSection',owned(animal));if(!owned(animal))return;const {book,level,first,second,active,special}=petSkillState(animal),rare=animal.tame.family?.special===true,activeUnlocked=level>=PET_ACTIVE_LEVEL,blocked=petSkillBlock(animal);
    const row=(id,skill,state)=>{$(id+'Name').textContent=skill.name;$(id+'Description').textContent=skill.description;$(id+'State').textContent=state;};
    for(const [id,skill,enabled] of [['petPassiveOne',book.passive[0],first],['petPassiveTwo',book.passive[1],second]]){$(id).dataset.unlocked=String(enabled);row(id,skill,`被动 · ${enabled?'已解锁':skill.level+'级解锁'}`);}
    $('petActiveSkill').dataset.unlocked=String(activeUnlocked);$('petActiveSkill').dataset.active=String(active);row('petActive',book.active,`主动 · ${activeUnlocked?'已解锁':PET_ACTIVE_LEVEL+'级解锁'}`);$('petSkillStatus').textContent=blocked||`可发动 · 消耗 ${PET_SKILL_COST} 饱食度 · 冷却 ${book.active.cooldown} 秒`;$('petSkillUse').disabled=!!blocked;$('petSkillUse').textContent=active?'生效中':animal.tame.skillCooldown>0?'冷却中':'发动';
    $('petSpecialSkill').dataset.unlocked=String(special);row('petSpecial',book.special,`特殊 · ${special?'已解锁':rare?PET_SPECIAL_LEVEL+'级解锁':'未获得'}`);if(!rare)$('petSpecialDescription').textContent+=animal.tame.family?.mutation?' 本次变异未获得该技能。':' 出现变异时有 30% 概率获得。';$('petSkillSummary').textContent=`已解锁 ${Number(first)+Number(second)+Number(activeUnlocked)+Number(special)} / ${rare?4:3}`;}
  function refreshPetEquipmentPanel(animal){show('petEquipmentSection',owned(animal));if(!owned(animal))return;const species=animal.species?.id||'prey';for(const [slot,label] of Object.entries(petGearSlots)){const [id,gear]=petGearFor(species,slot),current=equippedPetGearId(animal,slot),installBlock=petGearChangeBlock(animal,slot,true),removeBlock=petGearChangeBlock(animal,slot,false),row=$('petGearSlot-'+slot);row.dataset.equipped=String(!!current);WildvaleGearIcons.apply($('petGearIcon-'+slot),current||id);$('petGearName-'+slot).textContent=current==='saddle'?'通用巨兽鞍具':current?petGearCatalog[current].name:`${label} · 未装备`;$('petGearEffect-'+slot).textContent=current===id?gear.description:`${gear.name} · ${gear.description}`;const note=current&&removeBlock?removeBlock:installBlock==='已装备'?'':installBlock;$('petGearStatus-'+slot).textContent=`库存 ${materials[id]}${note?' · '+note:''}`;const install=$('petGearEquip-'+slot),remove=$('petGearRemove-'+slot);install.disabled=!!installBlock;install.textContent=current===id?'已装备':current?'更换':'装备';install.title=installBlock;remove.disabled=!!removeBlock;remove.title=removeBlock;}}
  function refreshPetWorkPanel(animal,rebuild=false){const id=animal.species?.id||'prey',ability=petAbility(animal),tame=animal.tame,isMine=owned(animal),alive=petAlive(animal),descriptions={rock:'在工作区域凿开真实矿层并采集矿石。',horn:'搜集草甸饲料、夕霞草和眠羽草。',croc:`扩大护卫范围，协助战斗时伤害提升 ${Math.round((1.35*ability.damageBonus-1)*100)}%。`,prey:'在取货仓与交付仓之间往返，运输物资。'};$('petAbilityInfo').textContent=`${ability.name} · ${descriptions[id]}`;show('petWorkSection',isMine);if(!isMine)return;$('petWorkTitle').textContent=ability.action;$('petWorkState').textContent=!alive?'已死亡':tame.command==='work'?tame.workStatus:'待命';$('petStartWork').textContent=tame.command==='work'?'重新安排'+ability.action:'开始'+ability.action;$('petStartWork').disabled=!alive;$('petCargoAmount').max=String(ability.capacity);
    show('petWorkConfig',id!=='croc');show('petWorkSourceLabel',id==='prey');show('petWorkDestLabel',id!=='croc');show('petWorkResourceLabel',id!=='croc');
    if(rebuild){const resources=$('petWorkResource');resources.replaceChildren();for(const item of workResources(animal))resources.add(new Option(item==='all'?(id==='prey'?'全部物资':'全部资源'):petCargoNames[item],item));resources.value=tame.workResource;
      const stores=factory.storageCells();for(const [element,value] of [[$('petWorkSource'),tame.routeSource],[$('petWorkDest'),tame.workDestination]]){element.replaceChildren();element.add(new Option(id==='prey'?'选择仓库':element.id==='petWorkDest'?'保留在宠物背包':'无',''));for(const cell of stores){const pos=factory.physical(cell.x,cell.z);element.add(new Option(`储物箱 ${pos.x}，${pos.z} 米`,`${cell.x},${cell.z}`));}if(value&&factory.storageAt(value))element.value=value.join(',');}if(tame.workDestination&&!factory.storageAt(tame.workDestination))$('petJobMessage').textContent='原交付仓已拆除，货物仍在宠物背包中';}
    const total=cargoCount(animal);$('petCargoCount').textContent=`${total}/${ability.capacity}`;WildvaleGearIcons.stock($('petCargoContents'),tame.cargo,petCargoNames);const select=$('petCargoItem'),prior=select.value,available=Object.keys(petCargoNames).filter(item=>petInventoryAmount(item)>0||cargoAmount(animal,item)>0),signature=available.map(item=>`${item}:${petInventoryAmount(item)}:${cargoAmount(animal,item)}`).join('|');if(select.dataset.signature!==signature){select.replaceChildren();for(const item of available)select.add(new Option(`${petCargoNames[item]} · 背包 ${petInventoryAmount(item)} / 宠物 ${cargoAmount(animal,item)}`,item));if(available.includes(prior))select.value=prior;select.dataset.signature=signature;}
    const item=select.value,near=cargoNearby(animal);$('petCargoLoad').disabled=!near||!alive||!item||petInventoryAmount(item)<1||total>=ability.capacity;$('petCargoTake').disabled=!near||!item||cargoAmount(animal,item)<1;$('petCargoAll').disabled=!near||!total;select.disabled=!available.length;}
  function refreshPetPanel(rebuild=false){const animals=[...beasts,...world.wildlife],mine=animals.filter(owned),near=animals.filter(a=>!owned(a)&&petAlive(a)&&!underRoof()&&petDistance(a)<28).sort((a,b)=>petDistance(a)-petDistance(b)),list=[...mine,...near];
    WildvaleGearIcons.stock($('petFoodStock'),Object.fromEntries(['plantFeed','meatFeed','sleepDart','saddle'].map(key=>[key,materials[key]])),petCargoNames);$('petCount').textContent=`${mine.filter(petAlive).length} 只`;
    if(rebuild){if(!list.includes(selectedPet))selectedPet=list[0]||null;const container=$('petList');container.replaceChildren();for(const animal of list){const button=document.createElement('button');button.type='button';button.className='pet-list-row';button.setAttribute('aria-pressed',String(animal===selectedPet));const name=document.createElement('span'),status=document.createElement('small');name.textContent=`${animalName(animal)}${animal.species?` #${animal.id}`:''}`;status.textContent=!petAlive(animal)?'已死亡':owned(animal)?petCommands[animal.tame.command]:`${animal.tame.sleep>0?'安眠中':'野生'} · ${Math.round(petDistance(animal))}米`;button.append(itemIcon('pet'),name,status);button.addEventListener('click',()=>{selectedPet=animal;$('petGearMessage').textContent='';refreshPetPanel(true);});container.append(button);}if(!list.length)container.textContent='附近没有生物，继续探索山谷。';$('petNameInput').value=owned(selectedPet)?animalName(selectedPet):'';}
    const animal=selectedPet,tame=animal?.tame,alive=petAlive(animal),isMine=owned(animal),nearby=alive&&nearPet(animal);show('petDetail',!!animal);if(!animal)return;
    $('petTitle').textContent=animalName(animal)+(young(animal)?' · 幼崽':'');$('petSubtitle').textContent=!alive?'已死亡':`${animal.state==='hibernating'?'冬眠中':animal.state==='wintering'?'准备冬眠':isMine?petCommands[tame.command]:'野生'} · ${Math.round(petDistance(animal))} 米 · ${(animal.species?.diet||'grazer')==='predator'?'肉食':animal.species?.diet==='omnivore'?'杂食':'草食'}`;
    const maxHealth=animal.species?animal.maxHp:petHealthLimit(animal);$('petHealthValue').textContent=`${Math.ceil(animal.hp)} / ${maxHealth}`;$('petHealthBar').style.width=clamp(animal.hp/maxHealth*100,0,100)+'%';$('petHungerValue').textContent=`${Math.round(petHunger(animal))} / 100`;$('petHungerBar').style.width=petHunger(animal)+'%';refreshPetGenetics(animal);
    $('petBondValue').textContent=`${Math.round(tame.bond)}%`;$('petBondBar').style.width=tame.bond+'%';$('petSleepValue').textContent=tame.sleep>0?`${Math.ceil(tame.sleep)} 秒`:Math.round(tame.torpor)+'%';$('petSleepBar').style.width=tame.torpor+'%';show('petWildStats',!isMine);show('petCommands',isMine);show('petRideControls',isMine&&!!animal.species);
    const canFeed=nearby&&tame.feedDelay<=0&&(isMine||!animal.species||tame.sleep>0);$('petFeedPlant').disabled=!(canFeed&&foodAllowed(animal,'plantFeed')&&materials.plantFeed>0);$('petFeedMeat').disabled=!(canFeed&&foodAllowed(animal,'meatFeed')&&materials.meatFeed>0);
    $('petFeedState').textContent=!alive?'':!nearby?'靠近生物后喂食':!isMine&&animal.species&&tame.sleep<=0?'用安眠弩使巨兽进入安眠':tame.feedDelay>0?`等待进食 ${Math.ceil(tame.feedDelay)} 秒`:'可喂食';
    for(const [id,command] of Object.entries({petFollow:'follow',petStay:'stay',petGuard:'guard'})){const button=$(id);button.disabled=!isMine||!alive||command==='guard'&&!animal.species;button.setAttribute('aria-pressed',String(tame.command===command));}
    $('petSaddle').textContent=tame.saddled?'已安装鞍具':'安装鞍具';$('petSaddle').disabled=!isMine||!alive||!nearby||!animal.species||young(animal)||tame.saddled||materials.saddle<1;$('petMount').disabled=!isMine||!alive||!nearby||!animal.species||young(animal)||!tame.saddled||animal===ridingBeast||animal.brokenLegs?.filter(Boolean).length>=2||animal.state==='collapsed';$('petNameInput').disabled=!isMine;$('petRename').disabled=!isMine;refreshPetGrowth(animal);refreshPetSkills(animal);refreshPetEquipmentPanel(animal);refreshPetWorkPanel(animal,rebuild);
  }
  function bindPets(){
    $('openPets').addEventListener('click',()=>openPetPanel());$('closePets').addEventListener('click',()=>setMenu('play'));
    for(const [id,kind] of [['petFeedPlant','plantFeed'],['petFeedMeat','meatFeed']])$(id).addEventListener('click',()=>{if(feedPet(selectedPet,kind))refreshPetPanel(true);});
    for(const [id,command] of Object.entries({petFollow:'follow',petStay:'stay',petGuard:'guard'}))$(id).addEventListener('click',()=>{const a=selectedPet;if(!owned(a)||!petAlive(a)||command==='guard'&&!a.species)return;if(command!=='stay'&&weather.wintering(a)){weather.wakeWinter(a);a.state='roaming';}a.tame.command=command;a.tame.workStatus='待命';refreshPetPanel(true);saveWorld();});
    $('petRename').addEventListener('click',()=>{if(!owned(selectedPet))return;const name=$('petNameInput').value.trim().slice(0,24);if(name)selectedPet.tame.name=name;refreshPetPanel(true);saveWorld();});
    $('petSaddle').addEventListener('click',()=>{const a=selectedPet;if(!nearPet(a)||!owned(a)||!a.species||young(a)||a.tame.saddled||materials.saddle<1)return;materials.saddle--;a.tame.saddled=true;refreshPetVisual(a);refreshPetPanel(true);saveWorld();});
    $('petMount').addEventListener('click',()=>mountPet(selectedPet));
    $('petSkillUse').addEventListener('click',()=>{const blocked=activatePetSkill(selectedPet);if(blocked){$('petSkillStatus').textContent=blocked;refreshPetSkills(selectedPet);}});
    $('petStartWork').addEventListener('click',()=>{const result=configurePetWork(selectedPet,$('petWorkResource').value,$('petWorkSource').value,$('petWorkDest').value);$('petJobMessage').textContent=result;refreshPetPanel(result.startsWith('已安排'));});
    $('petCargoItem').addEventListener('change',()=>refreshPetPanel());for(const [id,intoPet] of [['petCargoLoad',true],['petCargoTake',false]])$(id).addEventListener('click',()=>{const item=$('petCargoItem').value,moved=transferPetCargo(selectedPet,item,Number($('petCargoAmount').value),intoPet);$('petJobMessage').textContent=moved?`${intoPet?'已装入':'已取出'} ${petCargoNames[item]} ×${moved}`:'无法转移，检查距离、物料或容量';if(moved)saveWorld();refreshPetPanel();});
    $('petCargoAll').addEventListener('click',()=>{if(!owned(selectedPet))return;let amount=0;for(const item of Object.keys(selectedPet.tame.cargo))amount+=transferPetCargo(selectedPet,item,cargoAmount(selectedPet,item),false);$('petJobMessage').textContent=amount?`已取出 ${amount} 份货物`:'没有可取出的货物';if(amount)saveWorld();refreshPetPanel();});
  }
  function syncCampStations(){
    if(!world.frontierStart)return;
    const root=world.campRoot,bench=factory?.primaryWorkbench();
    root.visible=Boolean(bench);
    if(!bench)return;
    const {x,z}=factory.physical(bench.x,bench.z);
    root.position.set(x,bench.y,z);
    for(const station of [world.weaponBench,world.gunBench,...Object.values(world.techMachines)])station.position.y=height(x+station.position.x,z+station.position.z)-bench.y;
  }

  function applyEquipment(){
    syncCampStations();
    if(!toolAvailable(tool))tool='hand';
    hunter.blade.scale.set(equipment.blade?1.15:1,equipment.blade?1.20:1,1);
    for(const blade of [hunter.blade,viewTools?.getObjectByName('blade')])blade?.traverse(part=>{if(part.isMesh&&[p.steel,p.bone,p.rock].includes(part.material))part.material=equipment.blade?p.bone:p.rock;});
    for(const pick of [hunter.pickaxe,viewTools?.getObjectByName('pickaxe')])pick?.traverse(part=>{if(part.isMesh&&[p.steel,p.rock].includes(part.material))part.material=equipment.pick?p.steel:p.rock;});
    hunter.harness.visible=equipment.harness;const armor=wornArmor();hunter.armor.visible=armor==='armor';hunter.diamondArmor.visible=armor==='diamondArmor';hunter.fluoriteLamp.visible=wornMineLamp()==='fluoriteLamp';for(const boot of hunter.hornBoots)boot.visible=equipment.boots;for(const bracer of hunter.spineBracers)bracer.visible=equipment.bracers;for(const name of Object.keys(toolNames))hunter[modelKey(name)].visible=tool===name&&(!ridingBeast||name==='sleepBow'&&ridingBeast.species.mobility==='dive');world.weaponBench.visible=equipment.weaponBench;world.gunBench.visible=equipment.gunBench;for(const [key,machine] of Object.entries(world.techMachines))machine.visible=equipment[key];hunter.pickHead.scale.setScalar(equipment.pick?1.18:1);show('toolMode',true);document.querySelector('.reticle').textContent=firearms[tool]?'+':'·';
  }
  const recipeTool=key=>typeof recipes[key]?.tool==='string'?recipes[key].tool:recipes[key]?.tool?key:null;
  const recipeOwned=key=>key==='woodenBoat'?boat.crafted:key==='torch'||key==='lantern'?lightCount(key)>=MAX_TORCHES:Boolean(equipment[key]||key==='basicBlade'&&equipment.blade||key==='basicPick'&&equipment.pick);
  const recipeLocation=recipe=>recipe.portable?canPocketCraft():atWorkshop();
  function canCraft(key){const recipe=recipes[key];return Boolean(recipe&&!recipeOwned(key)&&recipeLocation(recipe)&&(!recipe.requires||equipment[recipe.requires])&&(!recipe.station||equipment[recipe.station])&&Object.entries(recipe.cost).every(([material,count])=>materials[material]>=count));}
  function repairPlan(key){
    const maximum=durabilityMax[key],recipe=recipes[key];if(!maximum||!recipe||!equipment[key]||key==='torch'||key==='lantern')return null;
    const current=clamp(durability[key]??maximum,0,maximum),missing=1-current/maximum;
    const cost=missing>0?Object.fromEntries(Object.entries(recipe.cost).map(([material,count])=>[material,Math.max(1,Math.ceil(count*missing*.5))])):{};
    const reason=missing<=0?'完好':!atWorkshop()||!canPocketCraft()?'需营地':recipe.station&&!equipment[recipe.station]?'需'+recipes[recipe.station].name:!Object.entries(cost).every(([material,count])=>materials[material]>=count)?'缺料':'';
    return {key,current,maximum,cost,reason,ready:!reason};
  }
  function repairEquipment(key){
    const plan=repairPlan(key);if(!plan?.ready){refreshWorkshop(plan?.reason||'装备已损坏，需重新制作');return false;}
    for(const [material,count] of Object.entries(plan.cost))materials[material]-=count;
    durability[key]=plan.maximum;refreshWorkshop(`${recipes[key].name} · 维修完成`);updateHud();sound(480,.16,.08);saveWorld();return true;
  }
  function refreshRepair(){
    const list=$('repairList'),plans=Object.keys(durabilityMax).map(repairPlan).filter(Boolean).sort((a,b)=>a.current/a.maximum-b.current/b.maximum);list.replaceChildren();
    show('repairEmpty',plans.length===0);$('repairLocation').textContent=atWorkshop()?'营地工作台':'返回营地维修';
    for(const plan of plans){const {key,current,maximum,cost,ready,reason}=plan,row=document.createElement('article'),status=document.createElement('div'),name=document.createElement('strong'),value=document.createElement('span'),meter=document.createElement('div'),fill=document.createElement('i'),costs=document.createElement('div'),button=document.createElement('button');
      const percent=Math.floor(current/maximum*100);row.className='repair-item';row.dataset.repairKey=key;row.dataset.repairState=ready?'ready':reason==='完好'?'full':'locked';status.className='repair-condition';name.textContent=recipes[key].name;value.textContent=percent+'%';meter.className='repair-meter';fill.style.width=(current/maximum*100)+'%';meter.append(fill);status.append(name,value,meter);
      costs.className='repair-cost';for(const [material,count] of Object.entries(cost)){const item=document.createElement('span'),amount=document.createElement('b');item.dataset.enough=String(materials[material]>=count);amount.textContent=`${materials[material]}/${count}`;item.title=`${petCargoNames[material]||material} ${amount.textContent}`;item.append(itemIcon(material),amount);costs.append(item);}
      button.type='button';button.dataset.repair=key;button.disabled=!ready;button.textContent=ready?'维修':reason;button.setAttribute('aria-label',`${recipes[key].name} ${percent}% ${button.textContent}`);row.append(itemIcon(key),status,costs,button);list.append(row);
    }
    return plans;
  }
  function nextTool(){const available=Object.keys(toolNames).filter(name=>toolAvailable(name));return available[(available.indexOf(tool)+1)%available.length];}
  function equipTool(name){if(!toolAvailable(name)||!canPocketCraft())return false;if(name==='hand'&&tool!=='hand')stowedTool=tool;firstPersonAction=null;desktopAttackHeld=false;tool=name;if(name!=='hand')assignQuick(name);applyEquipment();return true;}
  function resetWorkshopScroll(){document.querySelector('.workshop-content').scrollTop=0;document.querySelector('.workshop-layout').scrollTop=0;$('workshop').querySelector('.dialog').scrollTop=0;}
  function openBackpack(message=''){workshopTab='camp';$('materialSearch').value='';$('materialFilter').value='all';setMenu('workshop');resetWorkshopScroll();if(message)refreshWorkshop(message);}
  function selectWorkshop(tab){workshopTab=tab;refreshWorkshop();resetWorkshopScroll();}
  function buildPetGearUI(){const select=$('petGearSpecies'),cards=$('petGearRecipes');for(const [id,name] of Object.entries(petSpeciesNames))select.add(new Option(name,id));for(const [id,gear] of Object.entries(petGearCatalog)){const card=document.createElement('article');card.className='recipe';card.dataset.gearSpecies=gear.species;const cost=Object.entries(gear.cost).map(([name,n])=>`${petCargoNames[name]} ×${n}`).join(' · ');card.innerHTML=`<span class="eyebrow">${petSpeciesNames[gear.species]} · ${petGearSlots[gear.slot]}</span><h4>${gear.name}</h4><p>${gear.description}</p><div class="recipe-cost">${cost}</div><div class="pet-gear-stock">${recipes[gear.station].name} · 背包库存 <b id="gearStock-${id}">0</b></div><button id="${recipes[id].button}" type="button">制作</button>`;cards.append(card);}select.addEventListener('change',()=>refreshWorkshop());
    for(const [slot,label] of Object.entries(petGearSlots)){const row=document.createElement('div');row.className='pet-gear-row';row.id='petGearSlot-'+slot;row.innerHTML=`<div class="pet-gear-heading"><span class="ui-item-icon" id="petGearIcon-${slot}" aria-hidden="true"></span><strong id="petGearName-${slot}">${label}</strong></div><details class="compact-details skill-details"><summary>效果</summary><div class="pet-gear-effect" id="petGearEffect-${slot}"></div></details><div class="pet-gear-actions"><span class="pet-meta" id="petGearStatus-${slot}"></span><div class="pet-gear-buttons"><button class="secondary" id="petGearEquip-${slot}" type="button">装备</button><button class="secondary" id="petGearRemove-${slot}" type="button">卸下</button></div></div>`;$('petGearSlots').append(row);for(const [button,install] of [[`petGearEquip-${slot}`,true],[`petGearRemove-${slot}`,false]])$(button).addEventListener('click',()=>{const result=changePetGear(selectedPet,slot,install);$('petGearMessage').textContent=result;refreshPetPanel();});}
    $('petGearWorkshop').addEventListener('click',()=>{if(!owned(selectedPet))return;select.value=selectedPet.species?.id||'prey';workshopTab='petgear';setMenu('workshop');resetWorkshopScroll();});}
  function buildTechTree(){
    const eraIcons={copperAge:'copperAge',ironAge:'ironAge',steamEngine:'steamAge',industrialAssembly:'industrialAge'};
    const unlockLabels={copperAge:'开采铜矿',ironAge:'开采铁矿',steamEngine:'建造蒸汽机',industrialAssembly:'建造装配机'};
    function techNode(key){const recipe=recipes[key],prerequisites=[recipe.station&&recipes[recipe.station]?.name,recipe.requires&&(techEras.find(era=>era.id===recipe.requires)?.name||recipes[recipe.requires]?.name)].filter(Boolean).join(' · ');return `<li data-tech-node="${key}"><button class="tech-node" type="button" title="${recipe.name}${prerequisites?' · 需要 '+prerequisites:''}"><span class="ui-item-icon" data-illustration="${recipeIconKey(key)}" aria-hidden="true"></span><span class="tech-node-name">${recipe.name}</span><b aria-hidden="true"></b></button></li>`;}
    $('techTree').innerHTML=techEras.map(era=>`<article class="tech-stage" data-era="${era.id}"><div class="tech-stage-heading"><span class="ui-item-icon" data-illustration="${eraIcons[era.id]}" aria-hidden="true"></span><h4>${era.name}</h4><span class="tech-era-state"></span></div><p title="${era.unlock}">${unlockLabels[era.id]}</p><div class="tech-progress"><div class="tech-progress-track"><i></i></div><span></span></div><ul>${era.nodes.map(techNode).join('')}</ul><button class="secondary" type="button" data-tech-jump="${era.tab}">配方</button></article>`).join('');
    for(const button of $('techTree').querySelectorAll('[data-tech-jump]'))button.addEventListener('click',()=>selectWorkshop(button.dataset.techJump));
    for(const node of $('techTree').querySelectorAll('[data-tech-node]'))node.querySelector('button').addEventListener('click',()=>{const action=$(recipes[node.dataset.techNode].button);selectWorkshop(action.closest('[data-workshop-panel]').dataset.workshopPanel);action.closest('.recipe').scrollIntoView({block:'center',inline:'nearest'});});
  }
  function buildSurvivalUI(){
    const hud=$('hpNum').closest('.vital').parentElement,stats=document.createElement('div');stats.className='survival-vitals';stats.innerHTML='<span id="bodyTemperature" title="体温">🌡 37.0℃</span><span id="hungerStatus" title="饱食度">🍖 100%</span>';hud.append(stats);
    const radiation=document.createElement('div');radiation.id='radiationStatus';radiation.className='hidden';radiation.title='累计辐射剂量';hud.append(radiation);
    const detector=document.createElement('div');detector.id='radiationDetectorStatus';detector.className='hidden';detector.title='当前位置的环境辐射强度（游戏单位每秒）';
    const detectorIcon=itemIcon('radiationDetector'),reading=document.createElement('b'),alert=document.createElement('span');
    reading.id='detectorReading';alert.id='detectorAlert';alert.setAttribute('role','status');detector.append(detectorIcon,reading,alert);hud.append(detector);
    const grid=$('materialList').querySelector('.material-grid');
    for(const [key,name] of Object.entries(survivalMaterials)){const row=document.createElement('div');row.innerHTML=`<span class="material-symbol ${key==='ice'||key==='water'?'crystal-symbol':'coal-symbol'}"></span><span>${name}</span><b id="mat${key[0].toUpperCase()+key.slice(1)}">0</b><small>生存及工业</small>`;grid.append(row);}
    const starter=document.querySelector('.starter-section .recipe-grid');const actions=document.createElement('article');actions.className='recipe survival-actions';actions.innerHTML='<h4>补给</h4><div class="survival-buttons"><button type="button" id="eatSurvival">进食</button><button type="button" id="drinkSurvival">取水</button><button type="button" id="coolSurvival">用冰</button></div>';starter.append(actions);
    $('eatSurvival').onclick=()=>{const key=materials.cookedMeat?'cookedMeat':materials.ration?'ration':materials.meatFeed?'meatFeed':materials.plantFeed?'plantFeed':null;if(!key){refreshWorkshop('没有食物');return;}if(hunger>=100){refreshWorkshop('已吃饱');return;}materials[key]--;hunger=clamp(hunger+({cookedMeat:34,ration:22,meatFeed:15,plantFeed:10}[key]),0,100);refreshWorkshop('已进食');saveWorld();updateHud();};
    $('drinkSurvival').onclick=()=>{const q=hunter.root.position,wet=!underRoof()&&[[0,0],[2,0],[-2,0],[0,2],[0,-2]].some(([x,z])=>V.wetGround(q.x+x,q.z+z)&&weather.iceAt({x:q.x+x,z:q.z+z},time,timeOfDay)<.75);if(wet){materials.water+=3;refreshWorkshop('水 ×3');saveWorld();}else refreshWorkshop('需要靠近未冻结的水面');};
    $('coolSurvival').onclick=()=>{if(!materials.ice){refreshWorkshop('没有冰块');return;}materials.ice--;iceCooling=90;refreshWorkshop('冰块降温中');saveWorld();};
    for(const [key,recipe] of Object.entries(survivalRecipes)){const section=recipe.portable?'camp':recipe.station==='weaponBench'?'weapon':recipe.station==='steamEngine'?'steam':'industry',target=recipe.portable?starter:document.querySelector(`[data-workshop-panel="${section}"] .recipe-grid`),card=document.createElement('article');card.className='recipe';card.innerHTML=`<h4>${recipe.name}</h4><p>${recipe.description}</p><div class="recipe-cost"></div><button type="button" id="${recipe.button}">制作</button>`;target.append(card);}
  }
  function refreshTechTree(){
    const active=currentEra();for(const era of techEras){const card=$('techTree').querySelector(`[data-era="${era.id}"]`);card.classList.toggle('tech-reached',equipment[era.id]);card.classList.toggle('tech-current',era.name===active);card.querySelector('.tech-era-state').textContent=era.name===active?'当前':equipment[era.id]?'已进入':'未解锁';
      const completed=era.nodes.filter(recipeOwned).length;card.querySelector('.tech-progress-track i').style.width=`${completed/era.nodes.length*100}%`;card.querySelector('.tech-progress>span').textContent=`${completed}/${era.nodes.length}`;
      for(const node of card.querySelectorAll('[data-tech-node]')){const key=node.dataset.techNode,owned=recipeOwned(key),ready=canCraft(key),button=node.querySelector('button'),state=owned?'已完成':ready?'可制作':'未完成';node.classList.toggle('tech-owned',owned);node.dataset.state=owned?'owned':ready?'ready':'locked';node.querySelector('b').textContent=owned?'✓':ready?'◆':'○';button.setAttribute('aria-label',`${button.title} · ${state}`);}}
  }
  function decorateWorkshopRecipes(){
    for(const [key,recipe] of Object.entries(recipes)){
      const card=$(recipe.button).closest('.recipe'),heading=card.querySelector('h4'),description=card.querySelector('p');
      card.dataset.recipeKey=key;const top=document.createElement('div');top.className='recipe-illustration';heading.before(top);top.append(itemIcon(recipeIconKey(key)),heading);
      if(description){
        description.id=`recipe-description-${key}`;description.hidden=true;
        const detail=document.createElement('button');detail.type='button';detail.className='recipe-info';detail.textContent='i';detail.setAttribute('aria-label',`${recipe.name}详情`);detail.setAttribute('aria-expanded','false');detail.setAttribute('aria-controls',description.id);
        detail.addEventListener('click',()=>{const expanded=description.hidden;description.hidden=!expanded;card.dataset.details=String(expanded);detail.setAttribute('aria-expanded',String(expanded));});top.append(detail);
      }
      // 配方产出数量记录在图标角标内，避免重复的说明句。
      const number=recipe.output&&Object.values(recipe.output)[0];if(number>1){const output=document.createElement('span');output.className='recipe-output';output.textContent=`×${number}`;top.append(output);}
    }
    for(const tab of document.querySelectorAll('[data-workshop-tab]')){const [,label,icon]=workshopViews[tab.dataset.workshopTab];tab.title=tab.textContent;tab.setAttribute('aria-label',tab.title);tab.textContent=label;tab.prepend(itemIcon(icon));}
    $('openFactory').textContent='建造';$('openFactory').prepend(itemIcon('buildHammer'));$('openPets').prepend(itemIcon('pet'));
  }
  const rawInventoryMaterials=new Set([...extraMineralKeys,'wood','stone','copper','iron','crystal','silver','amethyst','starCrystal','aquamarine','obsidian','firestone','sulfur','coal','plantFeed','sleepHerb']);
  const processedInventoryMaterials=new Set(['powder','ammo','copperIngot','ironIngot','steam','steel','power','beltKit','pipeKit','cableKit','sleepDart','saddle','medicine','depletedUranium']);
  let selectedInventoryMaterial=null;
  function updateMaterialDetail(row=null){
    if(selectedInventoryMaterial)selectedInventoryMaterial.setAttribute('aria-pressed','false');
    selectedInventoryMaterial=row;
    if(row){row.setAttribute('aria-pressed','true');$('materialDetailName').textContent=row.querySelector('b').previousElementSibling.textContent;$('materialDetailSource').textContent=row.querySelector('small').textContent;}
    show('materialDetail',Boolean(row));
  }
  function bindMaterialCards(){
    const list=$('materialList');
    const mineralTints={tin:'saturate(.55) sepia(.15)',gold:'hue-rotate(17deg) saturate(1.45)',fluorite:'hue-rotate(155deg)',ruby:'hue-rotate(-48deg) saturate(1.65)',diamond:'saturate(.45) brightness(1.2)'};
    for(const row of list.querySelectorAll('.material-grid>div')){
      const counter=row.querySelector('b'),name=counter.previousElementSibling.textContent;
      const key=counter.id.startsWith('regionalMat-')?counter.id.slice(12):counter.id.slice(3,4).toLowerCase()+counter.id.slice(4);
      const icon=globalThis.WildvaleMaterialIcons?.get(key,name);
      if(icon){const symbol=row.querySelector('.material-symbol');symbol.classList.add('illustrated-material');symbol.style.backgroundImage=`url("${icon}")`;if(mineralTints[key])symbol.style.filter=mineralTints[key];}
      row.tabIndex=0;row.setAttribute('role','button');row.setAttribute('aria-pressed','false');row.setAttribute('aria-controls','materialDetail');
      row.title=`${name} · ${row.querySelector('small').textContent}`;
    }
    const select=event=>{const row=event.target.closest('.material-grid>div');if(!row)return;updateMaterialDetail(selectedInventoryMaterial===row?null:row);};
    list.addEventListener('click',select);
    list.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();select(event);}});
  }
  function refreshInventoryFilter(){
    const filter=$('materialFilter').value,query=$('materialSearch').value.trim().toLowerCase();let owned=0,visible=0,total=0;
    for(const row of $('materialList').querySelectorAll('.material-grid>div')){
      const count=row.querySelector('b');if(!count)continue;
      const key=count.id.startsWith('regionalMat-')?count.id.slice(12):count.id.slice(3,4).toLowerCase()+count.id.slice(4);
      const category=row.dataset.marineMaterial||rawInventoryMaterials.has(key)?'raw':processedInventoryMaterials.has(key)?'crafted':'loot';
      const quantity=Number(count.textContent)||0,available=!row.classList.contains('hidden')&&!row.parentElement.classList.contains('hidden');
      row.dataset.materialCategory=category;row.dataset.owned=String(quantity>0);
      row.title=`${count.previousElementSibling.textContent} ×${quantity} · ${row.querySelector('small').textContent}`;row.setAttribute('aria-label',row.title);
      const matches=(filter==='all'||filter==='owned'&&quantity>0||filter===category)&&(!query||row.textContent.toLowerCase().includes(query));
      row.classList.toggle('material-filtered',!matches);
      if(row===selectedInventoryMaterial&&!(matches&&available))updateMaterialDetail();
      if(available){total++;if(quantity>0)owned++;if(matches)visible++;}
    }
    $('materialStackCount').textContent=`${owned}/${total} 种`;
    show('materialEmpty',visible===0);
  }
  function refreshEquipmentLoadout(){
    const loadout=$('equipmentLoadout');loadout.replaceChildren();
    if(equipment.radiationSuit){
      const button=document.createElement('button');button.type='button';button.className='equipment-slot radiation-suit-slot';
      button.dataset.owned='true';button.setAttribute('aria-pressed',String(hasRadiationSuit()));button.title=hasRadiationSuit()?'脱下防辐射服':'穿上防辐射服';
      const label=document.createElement('span'),state=document.createElement('small');label.textContent='防辐射服';state.textContent=`${hasRadiationSuit()?'已穿戴':'未穿戴'} · ${Math.ceil(condition('radiationSuit')*100)}%`;
      button.append(itemIcon('radiationSuit'),label,state);loadout.append(button);
      button.addEventListener('click',()=>{radiationSuitWorn=!radiationSuitWorn;refreshEquipmentLoadout();saveWorld();});
    }
    for(const [key,label] of [['harness','攀带'],[wornArmor()||'armor','护甲'],['boots','疾靴'],['bracers','护腕'],[wornMineLamp()||'lamp','矿灯'],['torch','火把'],['lantern','提灯']]){
      const slot=document.createElement('div');slot.className='equipment-slot';slot.dataset.owned=String(Boolean(equipment[key]));slot.title=recipes[key].name+(['torch','lantern'].includes(key)?' · 燃料':'');
      const name=document.createElement('span'),state=document.createElement('small');name.textContent=label;state.textContent=key==='torch'?`×${torchCount} ${torchCount?Math.ceil(condition('torch')*100)+'%':''}`:key==='lantern'?`×${lanternCount}${lanternCount?' '+Math.ceil(condition('lantern')*100)+'%':''}`:equipment[key]?`耐久 ${Math.ceil(condition(key)*100)}%`:'未获得';slot.setAttribute('aria-label',`${recipes[key].name} · ${state.textContent}`);slot.append(itemIcon(key),name,state);loadout.append(slot);
    }
  }
  function refreshRecipeCost(recipe,card){
    const costs=card.querySelector('.recipe-cost');if(!costs)return;costs.replaceChildren();
    for(const [material,required] of Object.entries(recipe.cost)){
      const amount=materials[material]||0,entry=document.createElement('span'),name=document.createElement('span'),quantity=document.createElement('b');
      const counter=$('mat'+material[0].toUpperCase()+material.slice(1))||$('regionalMat-'+material);
      entry.className='cost-item';entry.dataset.enough=String(amount>=required);name.className='cost-label';name.textContent=counter?.previousElementSibling?.textContent||petCargoNames[material]||material;quantity.textContent=`${amount}/${required}`;
      entry.title=`${name.textContent} ${amount}/${required}`;entry.setAttribute('aria-label',entry.title);entry.append(itemIcon(material),name,quantity);costs.append(entry);
    }
  }
  function buildRegionalMaterialUI(){const grid=$('regionalMaterials');for(const species of regionalGiants)for(const [id,name,tip] of [[species.partMaterial,species.partName,'破坏专属部位'],[species.lootMaterial,species.lootName,'采集巨兽遗体']]){const row=document.createElement('div');row.innerHTML=`<span class="material-symbol scale-symbol"></span><span>${name}</span><b id="regionalMat-${id}">0</b><small>${tip}</small>`;grid.append(row);}
    for(const [id,def] of Object.entries(V.marineResources)){const row=document.createElement('div');row.innerHTML=`<span class="material-symbol crystal-symbol"></span><span>${def.name}</span><b id="regionalMat-${id}">0</b><small>海洋采集</small>`;row.dataset.marineMaterial=id;grid.append(row);}
    for(const species of V.caveBosses){const row=document.createElement('div');row.innerHTML=`<span class="material-symbol bone-symbol"></span><span>${species.lootName}</span><b id="regionalMat-${species.loot}">0</b><small>${species.name}战利品</small>`;grid.append(row);}}
  function refreshWorkshop(message=''){
    $('workshop').dataset.activeTab=workshopTab;const [title,,icon]=workshopViews[workshopTab];$('workshopTitle').textContent=title;WildvaleGearIcons.apply($('workshopTitleIcon'),icon);
    show('regionalMaterials',V.currentTerrainVersion()>=3||[...regionalMaterials].some(id=>materials[id]>0));for(const id of regionalMaterials)$('regionalMat-'+id).textContent=materials[id];for(const row of $('regionalMaterials').querySelectorAll('[data-marine-material]'))row.classList.toggle('hidden',V.currentTerrainVersion()<4&&!materials[row.dataset.marineMaterial]);
    $('matBone').textContent=materials.bone;$('matSinew').textContent=materials.sinew;$('matLeg').textContent=materials.leg;$('matPlate').textContent=materials.plate;$('matHorn').textContent=materials.horn;$('matHornHide').textContent=materials.hornHide;$('matSpine').textContent=materials.spine;$('matCrocScale').textContent=materials.crocScale;$('matCopper').textContent=materials.copper;$('matIron').textContent=materials.iron;$('matCrystal').textContent=materials.crystal;$('matSilver').textContent=materials.silver;$('matAmethyst').textContent=materials.amethyst;$('matGlowShell').textContent=materials.glowShell;$('matCaveClaw').textContent=materials.caveClaw;for(const name of ['starCrystal','aquamarine','obsidian','firestone','batMembrane','fishScale','lavaScale'])$('mat'+name[0].toUpperCase()+name.slice(1)).textContent=materials[name];
    for(const name of [...progressionMaterials,...extraMineralKeys])$('mat'+name[0].toUpperCase()+name.slice(1)).textContent=materials[name];
    $('matMedicine').textContent=medicine;refreshInventoryFilter();
    $('workshopLocation').textContent=atWorkshop()?'营地':'野外';$('workshopLocation').title=`${currentEra()} · ${atWorkshop()?'营地工坊':'随身制作'}`;
    $('equippedToolLabel').textContent=toolDisplayName(tool);refreshEquipmentLoadout();
    const ownedTools=$('ownedTools');ownedTools.replaceChildren();for(const name of Object.keys(toolNames).filter(name=>toolAvailable(name))){const button=document.createElement('button');button.type='button';button.dataset.equipTool=name;const label=document.createElement('span');label.className='icon-label';label.textContent=toolDisplayName(name);button.append(itemIcon(toolIconKey(name)),label);button.setAttribute('aria-pressed',String(tool===name));button.title=toolDisplayName(name)+(name==='hand'?'':` · 耐久 ${Math.ceil(condition(name)*100)}%`);button.setAttribute('aria-label',button.title);if(name!=='hand'){const wear=document.createElement('small');wear.textContent=Math.ceil(condition(name)*100)+'%';button.append(wear);}button.disabled=!canPocketCraft();ownedTools.append(button);}
    for(const section of document.querySelectorAll('[data-workshop-panel]'))section.classList.toggle('hidden',section.dataset.workshopPanel!==workshopTab);
    for(const button of document.querySelectorAll('[data-workshop-tab]'))button.setAttribute('aria-pressed',String(button.dataset.workshopTab===workshopTab));
    refreshTechTree();
    for(const card of $('petGearRecipes').children)card.classList.toggle('hidden',card.dataset.gearSpecies!==$('petGearSpecies').value);for(const id of Object.keys(petGearCatalog))$('gearStock-'+id).textContent=materials[id];
    for(const [key,recipe] of Object.entries(recipes)){
      const button=$(recipe.button),owned=recipeOwned(key),target=recipeTool(key),upgraded=key==='basicBlade'&&equipment.blade||key==='basicPick'&&equipment.pick,selectable=owned&&target&&!upgraded&&canPocketCraft()&&tool!==target,ready=canCraft(key);
      button.disabled=!(ready||selectable);button.classList.toggle('equipped',Boolean(owned));
      button.textContent=upgraded?'已升级':owned?(target?(tool===target?'使用中':'装备'):(recipe.machine?'已建造':'已装备')):!recipeLocation(recipe)?(recipe.portable?'停稳后制作':world.frontierStart?'靠近营地工作台制作':'返回营地制作'):recipe.requires&&!equipment[recipe.requires]?`需要${techEras.find(era=>era.id===recipe.requires)?.name||recipes[recipe.requires]?.name}`:recipe.station&&!equipment[recipe.station]?`需要${recipes[recipe.station]?.name}`:ready?(recipe.output||recipe.machine?'制作':'制作并装备'):'材料不足';
      if(key==='woodenBoat'&&owned){button.disabled=!canPocketCraft()||underRoof()||Boolean(boat.position&&!boat.near(hunter.root.position));button.textContent=boat.position?'收船':'下水';}
      if(key==='woodenBoat'&&ready)button.textContent='制作';
      const action=button.textContent;button.title=action;button.setAttribute('aria-label',`${recipe.name} · ${action}`);button.textContent=({'制作并装备':'制作','材料不足':'缺料','返回营地制作':'需营地','靠近营地工作台制作':'需工作台','停稳后制作':'停稳'})[action]||action;
      const card=button.closest('.recipe');if(card){card.dataset.recipeState=owned?'owned':ready?'ready':action==='材料不足'?'missing':'locked';refreshRecipeCost(recipe,card);}
    }
    refreshBoatRepair();
    const visibleRecipes=[...document.querySelectorAll('.workshop-content [data-workshop-panel]:not(.hidden) .recipe:not(.hidden)')],repairPlans=workshopTab==='repair'?refreshRepair():[];
    $('progressStock').textContent=workshopTab==='repair'?`${repairPlans.filter(plan=>plan.ready).length}/${repairPlans.length} 可维修`:workshopTab==='tech'?`${techEras.filter(era=>equipment[era.id]).length}/${techEras.length} 时代 · ✓ 完成  ◆ 可制作  ○ 待完成`:`${visibleRecipes.filter(card=>card.dataset.recipeState==='ready').length}/${visibleRecipes.length} 可制作`;
    $('workshopStatus').textContent=message;
  }
  function craftGear(key){const recipe=recipes[key],target=recipeTool(key);if(key==='woodenBoat'&&boat.crafted)return handleWoodenBoat();if(target&&recipeOwned(key)&&tool!==target&&equipTool(target)){refreshWorkshop(`已装备 ${toolDisplayName(target)}`);saveWorld();return true;}
    if(!canCraft(key)){refreshWorkshop('无法制作，请检查材料、工作台和当前位置。');return false;}
    for(const [material,count] of Object.entries(recipe.cost))materials[material]-=count;
    if(key==='woodenBoat')boat.crafted=true;
    else if(recipe.output){for(const [material,count] of Object.entries(recipe.output))materials[material]+=count;}else{equipment[key]=true;if(key==='radiationSuit')radiationSuitWorn=true;if(durabilityMax[key]&&!['torch','lantern'].includes(key))durability[key]=durabilityMax[key];if(key==='torch'){const first=torchCount===0;addCarriedLight('torch',durabilityMax.torch);if(first&&!lanternHeld){torchHeld=true;torchLit=!inWater();}assignQuick('torch');}if(key==='lantern'){const first=lanternCount===0;addCarriedLight('lantern',durabilityMax.lantern);if(first){ignition=null;lanternHeld=lanternLit=true;torchHeld=false;extinguishTorch();say('提灯已点亮',1.2);}assignQuick('lantern');}if(key==='blade')equipment.basicBlade=true;if(key==='pick')equipment.basicPick=true;if(target)equipTool(target);}
    applyEquipment();refreshWorkshop(`已制作 ${recipe.name}`);sound(660,.3,.12);saveWorld();return true;
  }
  // 从准星射线命中实际设施，按格点或工作台状态结算一次拆除。
  const demolitionRay=new T.Raycaster();
  function demolitionTarget(){
    if(!equipment.buildHammer||attached||ridingBeast||ropeClimb||underRoof())return null;
    const pos=hunter.root.position,origin=camera.getWorldPosition(v3()),candidates=factory.demolitionTargets(pos);
    for(const [id,node] of Object.entries({weaponBench:world.weaponBench,gunBench:world.gunBench,...world.techMachines}))if(equipment[id]&&node.visible&&node.getWorldPosition(v3()).distanceTo(pos)<7)candidates.push({id,node,name:recipes[id].name});
    demolitionRay.set(origin,camera.getWorldDirection(v3()));demolitionRay.far=origin.distanceTo(pos)+6;let target=null,best=Infinity;
    for(const candidate of candidates){candidate.node.updateWorldMatrix(true,true);const hit=demolitionRay.intersectObject(candidate.node,true)[0];if(hit&&hit.distance<best&&hit.point.distanceTo(pos.clone().add(v3(0,.8,0)))<=5){best=hit.distance;target=candidate;}}
    return target;
  }
  function demolishWithHammer(){
    if(attackCooldown>0||dodge>0||stamina<5)return;
    const target=demolitionTarget();if(!target){say('瞄准附近已建造的设施',1.2);return;}
    let message;
    if(target.housing)message=factory.housing.remove(target.housing);
    else if(target.cell)message=factory.remove(target.cell.x,target.cell.z,target.pipeOnly);
    else{equipment[target.id]=false;for(const [item,amount] of Object.entries(recipes[target.id].cost))materials[item]+=Math.floor(amount/2);applyEquipment();message=`已拆除${target.name}，返还50%建材（向下取整）`;}
    attackCooldown=.53;attackAnimation=.34;playToolMotion('swing');stamina=Math.max(0,stamina-5);sound(115,.15,.12);say(message,2);saveWorld();
  }
  function chopNearbyTree(){
    const tree=treeTarget();if(!tree)return false;
    const axe=axes[tool]||handChop;if(attackCooldown>0||dodge>0||stamina<axe.cost)return true;
    hunter.model.rotation.y=Math.atan2(tree.x-hunter.root.position.x,tree.z-hunter.root.position.z);
    attackCooldown=axe.cooldown;attackAnimation=.34;playToolMotion('tree');stamina=Math.max(0,stamina-axe.cost);
    const strikeHeight=hunter.root.position.y+1.12-Math.sin(pitch)*.45-tree.y;
    const result=V.chopTree(world,tree,axe.damage,hunter.root.position,strikeHeight);if(!result)return true;
    shake=Math.max(shake,.08);sound(tool==='hand'?92:155,.13,.10);say(result.felled?'树木倒下了，靠近原木采集木材':`树木受损 ${result.damage} / ${result.max}`,1.6);saveWorld();return true;
  }
  function collectForest(item){const quantity=V.collectForestResource(world,item);if(!quantity)return false;materials[item.type]+=quantity;say(`${petCargoNames[item.type]} +${quantity}`,1.6);sound(510,.11,.08);saveWorld();return true;}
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
  function attach(){if(!canClimb()||stamina<18)return false;tool=['blade','copperSword','ironSword'].find(name=>toolAvailable(name))||'hand';applyEquipment();world.mining.marker.visible=false;beast.root.updateMatrixWorld(true);const l=beast.root.worldToLocal(hunter.root.position.clone());climbZ=clamp(l.z,-4.1,4.1);climbAngle=l.x>=0?1.83:-1.83;attached=true;mountedBeast=beast;stamina-=9;vertical=0;dodge=0;placeOnBeast();say(`攀上${beast.species.name}！移动到任意身体位置挥刀。`,3.8);return true;}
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
    const headZ=beast.head.position.z,tailZ=beast.tailHome.z;
    if(z>=headZ+.3){frame=beast.head;meshes=beast.headMeshes;center=v3(0,beast.species.headY,z-headZ);}
    else if(!beast.tailSevered&&z<=tailZ-.1){frame=beast.tail;meshes=beast.tailMeshes;center=v3(0,(z-tailZ)*beast.species.tailSlope,z-tailZ);}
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
  function detach(leap=false){if(!attached)return;const source=mountedBeast||beast,dir=v3(climbAngle<0?-1:1,0,0).applyAxisAngle(UP,source.root.rotation.y);hunter.root.position.addScaledVector(dir,2.9);hunter.root.position.y+=.38;hunter.model.rotation.set(0,source.root.rotation.y,0);attached=false;mountedBeast=null;vertical=leap?4.1:0;jumpFlight={explicit:false,time:0,peak:0};groundedBefore=false;}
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
  const lootFloor=(x,z)=>V.currentTerrainVersion()>=3&&V.waterDepth(x,z)>4?.18:height(x,z);
  function updateDetachedTail(dt){
    if(!beast.tailSevered||beast.tailSettled)return;
    beast.tailVelocity.y-=18*dt;beast.tail.position.addScaledVector(beast.tailVelocity,dt);beast.tail.quaternion.slerp(beast.tailRestRotation,Math.min(1,dt*3.8));
    beast.tail.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(beast.tail),center=bounds.getCenter(v3()),floor=lootFloor(center.x,center.z)+.12;
    if(bounds.min.y<=floor){const slide=v3(beast.tailVelocity.x,0,beast.tailVelocity.z).normalize();beast.tail.position.addScaledVector(slide,1.25);beast.tail.quaternion.copy(beast.tailRestRotation);beast.tail.updateMatrixWorld(true);
      bounds.setFromObject(beast.tail);bounds.getCenter(center);beast.tail.position.y+=lootFloor(center.x,center.z)+.12-bounds.min.y;beast.tailVelocity.set(0,0,0);beast.tailSettled=true;
      beast.tail.updateMatrixWorld(true);if(beast.activeTailDrop)beast.activeTailDrop.bounds=new T.Box3().setFromObject(beast.tail);}
  }
  function settleSpecialDrop(drop){const visual=drop.visual;visual.updateMatrixWorld(true);const box=new T.Box3().setFromObject(visual),center=box.getCenter(v3());visual.position.y+=lootFloor(center.x,center.z)+.10-box.min.y;visual.updateMatrixWorld(true);drop.bounds=new T.Box3().setFromObject(visual);}
  function updateSpecialDrops(dt){for(const drop of partDrops){if(!drop.part||drop.bounds)continue;drop.velocity.y-=18*dt;drop.visual.position.addScaledVector(drop.velocity,dt);drop.visual.rotation.z+=dt*.65;drop.visual.updateMatrixWorld(true);const box=new T.Box3().setFromObject(drop.visual),center=box.getCenter(v3());if(box.min.y<=lootFloor(center.x,center.z)+.10)settleSpecialDrop(drop);}}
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
  function damageBeast(amount,wound=null,mounted=false,attacker=null){if(isDead()||owned(beast)&&!attacker)return;if(weather.wintering(beast)){weather.wakeWinter(beast);beast.state='pursuing';beast.attackDelay=Math.max(beast.attackDelay,1.2);}amount=petDamageTaken(beast,amount);G.hitReaction(beast,amount,attacker?.root.position||hunter.root.position);if(!attacker&&!firearms[tool])meleeImpact();beast.hp=Math.max(0,beast.hp-amount);const region=wound?woundRegion(wound.parent):null,where=region===null?'巨兽':regionName(region);
    if(attacker){beast.retaliate=attacker;beast.rival=attacker;beast.playerAggro=Math.max(0,beast.playerAggro-2.5);say(`${attacker.species.name}命中${beast.species.name} · ${where} −${amount}`,1.5);}
    else{beast.playerAggro=7;say(`${where}割伤  −${amount}`,1.15);}
    const injury=injuryProfile();if(!mounted&&typeof region==='number')beast.hindHits++;
    const special=beast.parts.find(part=>region===part.key);
    if(special&&!special.broken&&injury.partHits[region]>=special.threshold)breakSpecialPart(special);
    else if(region==='tail'&&beast.species.tailBreak&&!beast.tailSevered&&injury.tailHits>=TAIL_BREAK_HITS)severTail();
    else if(typeof region==='number'&&!beast.brokenLegs[region]&&injury.legHits[region]>=LEG_BREAK_HITS)collapseBeast(region);
    else if(mounted&&wound&&wound.hits===3)staggerBeast(2.8,`${where}伤口加深！巨兽失衡`);
    else if(!mounted&&typeof region==='number'&&beast.hindHits%4===0)staggerBeast(2.8,'足部失衡！趁机攀登');
    if(beast.hp<=0){G.startDeathPose(beast,beast.torso,1.26,1.42,0,-2.1);beast.state='dead';if(beast.species.mobility)beast.root.position.copy(creaturePosition(beast.species,beast.root.position.x,beast.root.position.z,false));beast.defeatPos.copy(beast.root.position);beast.trophy=!owned(beast);beast.lastKiller=attacker?attacker.species.name:'猎人';beast.rival=beast.retaliate=beast.attackTarget=null;beast.guarding=null;beast.gestation=null;beast.tame.offspring=null;releaseFood(beast);beast.ring.visible=beast.zone.visible=false;if(mountedHere())detach(false);if(ridingBeast===beast)dismountPet(false,true);say(owned(beast)?`${animalName(beast)}已经倒下`:attacker?`${attacker.species.name}击败${beast.species.name}！可采集战利品`:`${beast.species.name}倒下了！靠近按 E 采集战利品`,4);sound(392,.55,.13);}}
  function toggleHands(){if(!canPocketCraft())return;const next=tool==='hand'?(stowedTool!=='hand'&&toolAvailable(stowedTool)?stowedTool:Object.keys(toolNames).find(name=>name!=='hand'&&toolAvailable(name))||'hand'):'hand';if(next===tool){say('尚未制作工具，可打开背包制作',1.5);return;}equipTool(next);say(tool==='hand'?'收起工具 · 空手采集':'已取出'+toolDisplayName(tool),1.4);}
  function switchTool(){if(ridingBeast?.species.mobility==='dive'&&equipment.sleepBow){firstPersonAction=null;tool=tool==='sleepBow'?(toolAvailable('blade')?'blade':'hand'):'sleepBow';applyEquipment();return;}if(!canPocketCraft())return;const next=nextTool();if(next===tool){say('尚未制作工具，可打开背包制作',1.5);return;}equipTool(next);world.mining.marker.visible=world.mining.wallMarker.visible=false;say('已取出'+toolDisplayName(tool),1.4);}
  function switchMiningMode(){if(!miningActive()||attached)return;miningMode=underRoof()?miningMode==='verticalUp'?'verticalDown':'verticalUp':'down';say(digDirection()+'掘进模式',1.5);}
  function pickTarget(){const pos=hunter.root.position;if(verticalMode()){const plan=V.shaftPlan(pos,miningMode==='verticalUp'?1:-1);return plan?v3(plan.x,pos.y+.05,plan.z):pos.clone();}if(deepMine()||pitch>=.72){if(playerCave()&&!underRoof())return v3(pos.x,height(pos.x,pos.z),pos.z);const [x,z]=V.snapTerrain(pos.x,pos.z);return ground(x,z);}const dir=camera.getWorldDirection(v3());let hit=null,last=camera.position.clone();
    if(dir.y<-.04){for(let d=.5;d<zoom+10;d+=.5){const sample=camera.position.clone().addScaledVector(dir,d);if(sample.y<=height(sample.x,sample.z)){let a=last,b=sample;for(let i=0;i<6;i++){const middle=a.clone().lerp(b,.5);if(middle.y>height(middle.x,middle.z))a=middle;else b=middle;}if(distance(pos,b)<5.7&&Math.abs(pos.y-b.y)<4.2)hit=b;break;}last=sample;}}
    if(!hit){const reach=pitch>.6?.35:1.65;hit=pos.clone().add(v3(Math.sin(yaw)*reach,0,Math.cos(yaw)*reach));}const [x,z]=V.snapTerrain(hit.x,hit.z);return ground(x,z);}
  function accessibleOre(ore){const pos=hunter.root.position,covered=[[-.25,-.25],[.25,-.25],[-.25,.25],[.25,.25]].some(([dx,dz])=>{const c=V.tunnelAt(ore.x+dx,ore.z+dz,ore.y);return c&&!c.openTop;});if(covered&&!playerCave())return false;if(!underRoof()&&!covered)return true;
    for(let t=.1;t<1;t+=.1){const x=mix(pos.x,ore.x,t),z=mix(pos.z,ore.z,t);if(V.walkFloor(x,z,pos.y)>pos.y+1.05)return false;}return true;}
  function exposedOre(target){const pos=hunter.root.position,covered=underRoof(),forward=v3(Math.sin(yaw),0,Math.cos(yaw));return [...V.miningOres(world)].filter(ore=>!ore.mined&&ore.visual.visible&&distance(pos,ore)<(miningStats()?.range||6)&&Math.abs(pos.y-ore.y)<3.8&&(distance(ore,target)<2.35||covered&&distance(pos,ore)<3.4&&(ore.x-pos.x)*forward.x+(ore.z-pos.z)*forward.z>-.2)&&accessibleOre(ore)).sort((a,b)=>distance(pos,a)-distance(pos,b))[0];}
  const oreMiningLayer=ore=>V.miningLayer(V.miningDepthAt(ore.x,ore.z,ore.y));
  // 洞内抬头或低头凿竖井，平视可继续采集已经露出的矿物。
  const targetedOre=target=>!verticalMode()||Math.abs(pitch)<.65?exposedOre(target):null;
  function targetMiningLayer(target,ore,plan){
    if(ore)return oreMiningLayer(ore);
    if(verticalMode()){const direction=miningMode==='verticalUp'?1:-1;plan??=V.shaftPlan(hunter.root.position,direction);return plan?V.shaftMiningLayer(plan,direction):null;}
    return V.terrainMiningLayer(target.x,target.z);
  }
  const layerBlocked=layer=>layer&&miningStats().rank<layer.rank;
  const boulderOrigin=v3(),boulderDirection=v3();
  let boulderAimCache=null;
  function aimedBoulder(){
    const stats=miningStats();
    if(!stats||attached||ridingBeast||underRoof())return null;
    const pos=hunter.root.position,reach=Math.min(4.8,stats.range||4.8);
    camera.getWorldPosition(boulderOrigin);camera.getWorldDirection(boulderDirection);
    const {highlightRevision}=world.mining,{center}=world.stream,cached=boulderAimCache;
    if(cached&&cached.world===world&&cached.revision===highlightRevision&&cached.center===center&&cached.reach===reach&&cached.pos.equals(pos)&&cached.origin.equals(boulderOrigin)&&cached.direction.equals(boulderDirection))return cached.result;
    const result=V.aimBoulder(world,boulderOrigin,boulderDirection,pos,reach);
    boulderAimCache={world,revision:highlightRevision,center,reach,pos:pos.clone(),origin:boulderOrigin.clone(),direction:boulderDirection.clone(),result};
    return result;
  }
  function miningPrompt(){const rock=aimedBoulder();if(rock)return `左键　敲碎巨石 · ${V.minerals[rock.boulder.mineral.type].name} ${Math.floor(100*rock.boulder.damage/rock.boulder.hardness)}%`;const target=pickTarget(),ore=targetedOre(target),layer=targetMiningLayer(target,ore);if(needsRadiationSuit(ore))return '辉核矿 · 需穿防辐射服';return layerBlocked(layer)?`${layer.name} · 需${layer.tool}`:ore?`左键　开采${V.minerals[ore.type].name}`:`左键　${digDirection()}掘进`;}
  function updateMiningAim(){
    const {marker,wallMarker}=world.mining;marker.visible=wallMarker.visible=false;if(placedLightTarget()||!miningActive()||attached||menu!=='play'||tool==='hand'&&treeTarget())return;
    const rock=aimedBoulder();
    if(rock){
      const {x,z}=rock.boulder.obstacle;
      V.placeMiningHighlight(marker,ground(x,z,.065),[-PI/2,0,0],0xffd77b,true,world.mining.highlightRevision);
      return;
    }
    const target=pickTarget(),ore=targetedOre(target);
    if(verticalMode()){
      if(ore){V.placeMiningHighlight(marker,v3(ore.x,ore.y+.38,ore.z),[-PI/2,0,0],layerBlocked(oreMiningLayer(ore))?0xc47662:0xffd77b);return;}
      const cell=playerCave(),up=miningMode==='verticalUp',plan=V.shaftPlan(hunter.root.position,up?1:-1);
      if(plan)V.placeMiningHighlight(marker,v3(plan.x,up?cell.floor+(cell.ceilingHeight||V.TUNNEL_HEIGHT)-.13:cell.floor+.08,plan.z),[-PI/2,0,0],layerBlocked(V.shaftMiningLayer(plan,up?1:-1))?0xc47662:0x9ed2cf);
      return;
    }
    const color=V.protectedGround(target.x,target.z)||layerBlocked(targetMiningLayer(target,ore))?0xc47662:ore?0xffd77b:0xe7c38a;
    V.placeMiningHighlight(marker,target.clone().add(v3(0,.065,0)),[-PI/2,0,0],color,true,world.mining.highlightRevision);
  }
  function settleExcavatedEntities(){for(const creature of beasts){const pos=creature.root.position;pos.y=height(pos.x,pos.z);if(!living(creature))creature.defeatPos.y=height(creature.defeatPos.x,creature.defeatPos.z);for(const track of creature.tracks)track.position.y=height(track.position.x,track.position.z)+.09;}for(const prey of world.wildlife){const pos=prey.root.position;pos.y=height(pos.x,pos.z)+.05;}fauna.settle();for(const drop of partDrops)if(drop.bounds)settleSpecialDrop(drop);}
  function initializeMiningDebris(){const mesh=new T.InstancedMesh(V.geo.rock,p.rock,MAX_MINING_CHIPS);mesh.name='挖矿碎石';mesh.count=0;mesh.castShadow=false;mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);miningDebris={mesh,items:[],dummy:new T.Object3D(),serial:0,spawned:0};}
  function clearMiningDebris(){if(!miningDebris)return;miningDebris.items.length=0;miningDebris.mesh.count=0;miningDebris.serial=miningDebris.spawned=0;}
  function syncMiningDebris(){const {mesh,items,dummy}=miningDebris;mesh.count=items.length;for(const [i,chip] of items.entries()){const shrink=clamp(chip.life/.45,0,1);dummy.position.copy(chip.pos);dummy.rotation.set(...chip.rot);dummy.scale.set(chip.size*shrink,chip.size*chip.shape*shrink,chip.size*.82*shrink);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,chip.color);}mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
  function scatterMiningDebris(origin,normal,oreType=null,caveFloor=null){const system=miningDebris,seed=++system.serial;let randomState=(seed*1664525+1013904223)>>>0;const rng=()=>{randomState=(Math.imul(randomState,1664525)+1013904223)>>>0;return randomState/4294967296;},count=tool==='hand'?5:tool==='electricDrill'||tool==='steamDrill'?10:8;
    for(let i=0;i<count;i++){if(system.items.length>=MAX_MINING_CHIPS)system.items.shift();const angle=rng()*PI*2,speed=.6+rng()*1.65,size=.065+rng()*.12,radial=v3(Math.sin(angle),0,Math.cos(angle)),pos=origin.clone().addScaledVector(radial,.04+rng()*.15),vel=radial.clone().multiplyScalar(speed).addScaledVector(normal,.55+rng()*.8);vel.y+=normal.y<-.4?-.2+rng()*.8:.65+rng()*1.3;const tint=new T.Color(oreType?V.minerals[oreType]?.color||0xa1a094:0xb1ada2).multiplyScalar(.68+rng()*.35);system.items.push({pos,vel,rot:[rng()*PI,rng()*PI,rng()*PI],spin:[(rng()-.5)*12,(rng()-.5)*12,(rng()-.5)*12],size,shape:.65+rng()*.65,color:tint,life:1.8+rng()*1.1,settled:false,caveFloor,wet:V.waterAt(origin.x,origin.z,origin.y)});}
    system.spawned+=count;syncMiningDebris();}
  function updateMiningDebris(dt){V.advanceBoulderDrops(world,dt);if(!miningDebris?.items.length)return;const pos=hunter.root.position;for(const chip of miningDebris.items){chip.life-=dt;if(chip.life<=0||distance(pos,chip.pos)>32)continue;const before=chip.pos.clone();chip.vel.y-=(chip.wet?4.4:9.8)*dt;if(chip.wet)chip.vel.multiplyScalar(Math.exp(-dt*2.2));chip.pos.addScaledVector(chip.vel,dt);const floor=chip.caveFloor===null?V.walkFloor(chip.pos.x,chip.pos.z,chip.pos.y):V.tunnelAt(chip.pos.x,chip.pos.z,chip.pos.y)?.floor??chip.caveFloor;
      if(chip.pos.y<floor+chip.size*.35){chip.pos.y=floor+chip.size*.35;if(chip.vel.y<-.9){chip.vel.y=-chip.vel.y*.25;chip.vel.x*=.56;chip.vel.z*=.56;}else{chip.vel.y=0;chip.vel.x*=Math.pow(.07,dt);chip.vel.z*=Math.pow(.07,dt);chip.settled=true;}if(chip.caveFloor!==null&&!V.tunnelAt(chip.pos.x,chip.pos.z,chip.pos.y)){chip.pos.x=before.x;chip.pos.z=before.z;chip.vel.x*=-.25;chip.vel.z*=-.25;}}
      for(let i=0;i<3;i++)chip.rot[i]+=chip.spin[i]*dt*(chip.settled?.13:1);}
    miningDebris.items=miningDebris.items.filter(chip=>chip.life>0&&distance(pos,chip.pos)<=32);syncMiningDebris();}
  function digPick(target=pickTarget()){
    const stats=miningStats(),pos=hunter.root.position,digMode=effectiveMiningMode();if(!stats||ropeClimb||attached||attackCooldown>0||dodge>0||stamina<stats.cost)return false;
    const rock=aimedBoulder();
    if(!rock&&distance(pos,target)>(stats.range||6))return false;
    if(stats.fuel&&materials[stats.fuel]<=0){say(stats.fuel==='steam'?'蒸汽动力不足，返回蒸汽机补充':'电能不足，返回发电机补充',1.7);return false;}
    if(rock){
      const drop=V.hitBoulder(world,rock,stats.hand?1:stats.rank+2);
      if(!drop)return false;
      if(drop.broken){
        say('巨石碎了 · 靠近拾取',2.6);
        scatterMiningDebris(rock.point,rock.normal,drop.type);
      }else say(`巨石 · ${Math.floor(100*rock.boulder.damage/rock.boulder.hardness)}%`,1.1);
      scatterMiningDebris(rock.point,rock.normal);
      sound(drop.broken?120:175,.15,.12);
      if(stats.fuel)materials[stats.fuel]--;
      attackCooldown=stats.cooldown;attackAnimation=.34;playToolMotion(digMode);stamina=Math.max(0,stamina-stats.cost);shake=drop.broken ? .21 : .12;
      if(drop.broken)saveWorld();
      return true;
    }
    const ore=targetedOre(target),knownBefore=world.mining.caverns.filter(c=>c.discovered).length,cavity=playerCave(),strike={x:pos.x,y:pos.y,z:pos.z,yaw,pitch,tool:tool==='pick'&&equipment.pick?'reinforcedPick':tool};let impact=target.clone(),normal=v3(0,1,0),stone=0;
    if(needsRadiationSuit(ore)){say('开采辉核矿前请穿上防辐射服',1.8);return false;}
    if(!ore&&V.protectedGround(target.x,target.z)){say(stats.hand?'这里无法徒手挖掘':'这里无法下镐',1.2);return false;}
    if(!ore&&!verticalMode()&&inWater()&&Math.abs(pos.y-target.y)>4.2){say('请下潜靠近水底后再挖掘',1.4);return false;}
    const plan=verticalMode()&&!ore?V.shaftPlan(pos,miningMode==='verticalUp'?1:-1):null,layer=targetMiningLayer(target,ore,plan);
    if(layerBlocked(layer)){say(`${layer.name} · 需要${layer.tool}`,1.6);sound(105,.07,.08);return false;}
    if(verticalMode()&&!ore){
      const direction=miningMode==='verticalUp'?1:-1,baseStep=stats.shaftStep??(stats.fast?4.5:3);
      if(!plan||!V.digVertical(world,pos,direction,stats.fast,baseStep,strike,stats.rank)){say('本方向已到达可挖边界',1.4);return false;}
      const step=V.shaftDigWork(plan,direction,baseStep,stats.rank),remaining=direction<0?plan.range.low-plan.bottom:plan.top-plan.range.high;
      stone=Math.max(0,Math.floor((remaining+.001)/.6)-Math.floor((Math.max(0,remaining-step)+.001)/.6));impact.set(plan.x,direction>0?cavity.floor+(cavity.ceilingHeight||V.TUNNEL_HEIGHT)-.15:cavity.floor+.12,plan.z);normal.set(0,direction>0?-1:1,0);mapImage=null;say('竖井继续延伸',1.2);sound(125,.14,.12);
    }else if(ore){
      impact.set(ore.x,ore.y+.32,ore.z);normal.copy(pos).sub(impact);normal.y=.28;normal.normalize();
      ore.hits++;const required=V.miningHits(layer,stats.oreHits??(stats.fast?1:2),stats.rank);if(ore.hits>=required){ore.mined=true;ore.visual.visible=false;const amount=V.minerals[ore.type].quantity??(['crystal','amethyst'].includes(ore.type)?1:2);materials[ore.type]+=amount;unlockOreAge(ore.type);V.refreshMining(world);say(`${V.minerals[ore.type].name} +${amount}`,1.8);sound(570,.2,.1);}else{say(`${V.minerals[ore.type].name} · ${ore.hits}/${required}`,1.2);sound(285,.12,.1);}
    }else{
      if(deepMine()&&target.y>pos.y+1.4){say('请在井底向下挖掘',1.4);return false;}
      const before=V.excavatedDepth(target.x,target.z);
      if(!V.digTerrain(world,target.x,target.z,stats.depth,stats.rank)){say('已经到达可挖掘深度',1.4);return false;}
      const after=Math.min(V.excavatedDepth(target.x,target.z),layer.bottom,before+V.miningWork(layer,stats.depth,stats.rank));stone=Math.max(0,Math.floor((after+.001)/.6)-Math.floor((before+.001)/.6));mapImage=null;settleExcavatedEntities();sound(stats.hand?82:105,.15,.13);
    }
    if(stone){materials.stone+=stone;say(`石块 +${stone}`,1.3);}
    scatterMiningDebris(impact,normal,ore?.type,cavity&&!cavity.openTop?cavity.floor:null);
    if(world.mining.caverns.filter(c=>c.discovered).length>knownBefore){mapImage=null;say('岩壁后方出现了天然洞穴！',3.6);sound(360,.42,.1);}if(stats.fuel)materials[stats.fuel]--;attackCooldown=stats.cooldown;attackAnimation=.34;playToolMotion(digMode);stamina=Math.max(0,stamina-stats.cost);shake=.15;return true;
  }
  function caveLine(a,b){for(let t=0;t<=1;t+=.1){const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t);if(!V.tunnelAt(x,z,mix(a.y,b.y,t)))return false;}return true;}
  const caveAnimalDistance=(animal,pos)=>Math.max(0,distance(pos,animal.root.position)-(animal.boss?.radius||0));
  function nearbyCaveAnimal(range=4,alive=true){const pos=hunter.root.position;return world.mining.caveAnimals.filter(animal=>animal.alive===alive&&!animal.looted&&animal.root.visible&&caveAnimalDistance(animal,pos)<=range&&Math.abs(pos.y-animal.root.position.y)<2.6&&caveLine(pos,animal.root.position)).sort((a,b)=>caveAnimalDistance(a,pos)-caveAnimalDistance(b,pos))[0];}
  function nearbyCaveBoss(){const cell=playerCave(),pos=hunter.root.position;return world.mining.caveAnimals.find(a=>a.boss&&a.alive&&a.root.visible&&cell?.natural===a.cavern&&caveAnimalDistance(a,pos)<14);}
  function damageCaveAnimal(animal,amount,consumed=false){if(!animal.alive)return;animal.hp=Math.max(0,animal.hp-amount);G.hitReaction(animal,amount,consumed?null:hunter.root.position);if(animal.hp<=0){G.startDeathPose(animal,animal.model,animal.boss?.74:1.12,animal.boss?1.35:.84,0,0,animal.legs);animal.alive=false;animal.state='dead';animal.route.length=0;animal.looted=consumed;animal.root.visible=!consumed;if(animal.warning)animal.warning.visible=false;}else if(!animal.boss){animal.state=cavePredator(animal)?'recovery':'fleeing';animal.timer=.65;animal.attackVictim=null;}}
  function meleeImpact(){const reticle=document.querySelector('#hud .reticle');if(reticle){reticle.classList.remove('melee-hit');void reticle.offsetWidth;reticle.classList.add('melee-hit');}shake=Math.max(shake,.10);sound(148,.095,.10);}
  function attackCaveAnimal(bonus){const pos=hunter.root.position,forward=v3(Math.sin(yaw),0,Math.cos(yaw));const animal=world.mining.caveAnimals.filter(a=>a.alive&&a.root.visible&&caveAnimalDistance(a,pos)<(tool==='spear'?4.1:tool==='steamHammer'?3.35:2.65)&&Math.abs(pos.y-a.root.position.y)<2.2&&caveLine(pos,a.root.position)&&a.root.position.clone().sub(pos).dot(forward)>-.3).sort((a,b)=>caveAnimalDistance(a,pos)-caveAnimalDistance(b,pos))[0];if(!animal)return;const amount=18+bonus;damageCaveAnimal(animal,amount);meleeImpact();say(animal.alive?`${animal.name} −${amount}`:`${animal.name}倒下了，可采集`,1.8);sound(190,.12,.09);}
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
    if((weapon.sedative||weapon.capture)&&underRoof()){say('安眠弩仅用于地表生物',1.4);return;}
    if(materials[ammo]<1){attackCooldown=.4;say(weapon.capture?'没有捕捉罐':weapon.sedative?'没有眠羽矢，营地可以制作。':'没有子弹，返回枪械工作台制作。',1.5);sound(130,.07,.07);return;}
    materials[ammo]--;attackCooldown=weapon.cooldown;attackAnimation=.34;playToolMotion('shot');shake=weapon.sedative?.04:.13;
    const muzzle=hunter.root.position.clone().add(v3(0,1.48,0)),direction=camera.getWorldDirection(v3()),eye=camera.position.clone();
    const limit=weapon.range+muzzle.distanceTo(eye);let end=eye.clone().addScaledVector(direction,limit),hitBeast=null,contact=null,hitAnimal=null,hitPrey=null,hitFauna=null;
    if(underRoof()){
      surfaceRay.set(eye,direction);surfaceRay.far=limit;
      for(const animal of world.mining.caveAnimals){if(!animal.alive||!animal.root.visible||animal.root.position.distanceTo(muzzle)>weapon.range+2)continue;animal.root.updateMatrixWorld(true);const hit=surfaceRay.intersectObject(animal.root,true)[0];if(hit&&hit.point.distanceTo(eye)<end.distanceTo(eye)&&hit.point.distanceTo(muzzle)<=weapon.range){end=hit.point;hitAnimal=animal;}}
    }else{
      const selected=beast;for(const creature of beasts){if(!living(creature)||owned(creature)||creature.root.position.distanceTo(muzzle)>weapon.range+12)continue;beast=creature;creature.root.updateMatrixWorld(true);
        const body=creature.tailSevered?creature.severedBodyMeshes:creature.bodyMeshes,meshes=[...body,...creature.legMeshes.flat()];
        const hit=rayContact(eye,direction.clone(),meshes,creature.torso,end.distanceTo(eye));if(hit&&hit.point.distanceTo(muzzle)<=weapon.range&&hit.point.distanceTo(eye)<end.distanceTo(eye)){end=hit.point;contact=hit;hitBeast=creature;}}
      beast=selected;surfaceRay.set(eye,direction);surfaceRay.far=end.distanceTo(eye);for(const animal of world.wildlife){if(!animal.alive||owned(animal)||animal.root.position.distanceTo(muzzle)>weapon.range+3)continue;animal.root.updateMatrixWorld(true);const hit=surfaceRay.intersectObject(animal.model,true)[0];if(hit&&hit.point.distanceTo(eye)<end.distanceTo(eye)&&hit.point.distanceTo(muzzle)<=weapon.range){end=hit.point;hitBeast=null;hitPrey=animal;}}
      surfaceRay.far=end.distanceTo(eye);for(const animal of fauna.animals){if(!animal.alive||!animal.rig||animal.root.position.distanceTo(muzzle)>weapon.range+3)continue;animal.root.updateMatrixWorld(true);const hit=surfaceRay.intersectObject(animal.rig.model,true)[0];if(hit&&hit.point.distanceTo(eye)<end.distanceTo(eye)&&hit.point.distanceTo(muzzle)<=weapon.range){end=hit.point;hitBeast=hitPrey=null;hitFauna=animal;}}
    }
    if(end.distanceTo(muzzle)>weapon.range)end=muzzle.clone().add(end.clone().sub(muzzle).setLength(weapon.range));
    const impact=stopShot(muzzle,end),blocked=impact.distanceTo(end)>.09;
    sound(weapon.sedative?255:75,.18,weapon.sedative?.08:.19);say(blocked?'投射物击中障碍':weapon.sedative?'发射眠羽矢':'开枪',1.2);
    if(!blocked&&weapon.capture){if(hitFauna&&fauna.captureLive(hitFauna)){materials.heatCreature++;say('捕捉成功 · 热能生物 +1',2);saveWorld();}else say(hitFauna?'需要安眠或低生命的火山热能生物':'捕捉罐未命中',1.8);}
    else if(!blocked&&weapon.sedative&&(hitBeast||hitPrey))sedateAnimal(hitBeast||hitPrey,weapon.sedative);
    else if(!blocked&&hitBeast){const prior=beast;beast=hitBeast;const wound=registerCut(contact);const region=woundRegion(wound.parent);damageBeast(weapon.damage,wound);if(living(beast))say(`${regionName(region)}中弹 −${weapon.damage}`,1.3);beast=living(hitBeast)?hitBeast:prior;}
    else if(!blocked&&hitPrey)hurtPrey(hitPrey,weapon.damage);
    else if(!blocked&&hitFauna){if(weapon.sedative){hitFauna.state='sedated';hitFauna.timer=6;hitFauna.victim=null;say(`${hitFauna.def.name}暂时安静`,1.6);}else{fauna.damage(hitFauna,weapon.damage);say(hitFauna.alive?`${hitFauna.def.name}中弹 −${weapon.damage}`:`${hitFauna.def.name}倒下了，可采集`,1.8);}}
    else if(!blocked&&hitAnimal){damageCaveAnimal(hitAnimal,weapon.damage);say(hitAnimal.alive?`${hitAnimal.name}中弹 −${weapon.damage}`:`${hitAnimal.name}倒下了，可采集`,1.8);}
    const visualMuzzle=viewTools.visible?WildvaleTools.muzzlePosition(viewTools.getObjectByName(modelKey(tool)),tool)||muzzle:muzzle;const vertices=shotTrace.geometry.attributes.position;vertices.setXYZ(0,visualMuzzle.x,visualMuzzle.y,visualMuzzle.z);vertices.setXYZ(1,impact.x,impact.y,impact.z);vertices.needsUpdate=true;shotTrace.material.color.setHex(weapon.capture?0x70e2f4:weapon.sedative?0x8eeae3:0xffe2a4);shotTrace.material.opacity=1;shotTrace.visible=true;shotLife=.13;wearEquipment(durableKey(tool));
  }
  // 第一人称挥击在工具到达接触关键帧时调用原有采矿、伐木及伤害规则。
  // 枪械立即发射并进入后坐动作，原有冷却时间仍决定使用频率。
  function toolActionKind(){return treeTarget()?'tree':miningActive()&&!attached?effectiveMiningMode():attached?'climb':'swing';}
  function toolActionDuration(kind){return kind==='tree'?(axes[tool]||handChop).cooldown:miningActive()&&!attached?miningStats().cooldown:firearms[tool]&&!attached?firearms[tool].cooldown:tool==='steamHammer'?.85:tool==='spear'?.74:.53;}
  function playToolMotion(kind){if(resolvingToolImpact)return;firstPersonAction={tool,kind,elapsed:0,duration:attackCooldown||toolActionDuration(kind),pending:false,attached};}
  function requestToolAttack(){
    if(boat.boarded||ignition||tool==='radiationDetector')return;
    if(firstPersonAction?.pending)return;
    if(!viewTools.visible||firearms[tool]||attached||ridingBeast||ropeClimb||attackCooldown>0||dodge>0){attack();return;}
    const kind=toolActionKind(),duration=toolActionDuration(kind),fraction=WildvaleTools.impactFraction(tool);
    if(firstPersonAction&&firstPersonAction.tool===tool&&firstPersonAction.elapsed<firstPersonAction.duration)return;
    const cost=kind==='tree'?(axes[tool]||handChop).cost:miningActive()?miningStats().cost:7;
    if(stamina<cost||miningActive()&&miningStats().fuel&&!materials[miningStats().fuel]||tool==='steamHammer'&&!materials.steam){attack();return;}
    firstPersonAction={tool,kind,elapsed:0,duration,pending:true,attached,contact:duration*fraction};
  }
  function tickToolMotion(dt){
    const action=firstPersonAction;if(!action)return;
    if(action.tool!==tool||action.pending&&(action.attached!==attached||ridingBeast||ropeClimb||dodge>0)){firstPersonAction=null;return;}
    action.elapsed=Math.min(action.duration,action.elapsed+dt);
    if(action.pending&&action.elapsed>=action.contact){
      action.pending=false;resolvingToolImpact=true;try{attack();}finally{resolvingToolImpact=false;}
      // 蓄力、接触和复位共同占用原来的攻击间隔。
      if(attackCooldown>0)attackCooldown=Math.max(0,attackCooldown-action.elapsed);
    }
    if(action.elapsed>=action.duration)firstPersonAction=null;
  }
  function attack(){if(tool==='radiationDetector')return;const name=tool,key=durableKey(name),before=attackCooldown,riding=!!ridingBeast,climbing=attached;performAttack();if(!riding&&!firearms[name]&&name!=='hand'&&before<=0&&attackCooldown>0){wearEquipment(key);if(climbing)wearEquipment('bracers');}}
  function performAttack(){if(boat.boarded||ropeClimb)return;if(tool==='buildHammer'){demolishWithHammer();return;}if(attached&&tool==='hand'){say('需要制作猎刃才能割伤巨兽',1.5);return;}if(ridingBeast){if(ridingBeast.species.mobility==='dive'&&tool==='sleepBow')fireWeapon();else mountedAttack();return;}if(tool==='hand'&&!attached){if(resolvingToolImpact?firstPersonAction?.kind==='tree':treeTarget()){chopNearbyTree();return;}digPick();return;}if(miningActive()&&!attached){digPick();return;}if(axes[tool]&&!attached&&!underRoof()&&chopNearbyTree())return;if(firearms[tool]&&!attached){fireWeapon();return;}if(attackCooldown>0||dodge>0||stamina<7)return;if(tool==='steamHammer'&&!attached){if(!materials.steam){say('蒸汽动力不足',1.3);return;}materials.steam--;}attackCooldown=tool==='steamHammer'?.85:tool==='spear'?.74:.53;attackAnimation=.34;playToolMotion(attached?'climb':'swing');stamina=Math.max(0,stamina-(attached?10:7));sound(215,.1,.07);const bonus=trophies*2+(tool==='steamHammer'?18:tool==='rubyBlade'?16:tool==='ironSword'?12:tool==='spear'?8:tool==='copperSword'?4:equipment.blade?6:0);if(underRoof()){attackCaveAnimal(bonus);return;}if(attached&&!isDead()){const wound=registerCut(sampleClimbSurface());damageBeast(18+Math.min(wound.hits-1,3)*4+bonus+(equipment.bracers?5:0),wound,true);shake=Math.max(shake,.17);sound(320,.12,.1);}else{const prior=beast;let contact=groundContact()||downedContact();if(!contact){for(const other of beasts){if(other===prior||!living(other)||owned(other)||distance(other.root.position,hunter.root.position)>12)continue;beast=other;contact=groundContact()||downedContact();if(contact)break;}if(!contact)beast=prior;}if(contact){const wound=registerCut(contact),amount=typeof woundRegion(wound.parent)==='number'?11:18+Math.min(wound.hits-1,3)*4;damageBeast(amount+bonus,wound);shake=Math.max(shake,.12);sound(115,.13,.11);}else{const pos=hunter.root.position,prey=world.wildlife.filter(a=>a.alive&&!owned(a)&&distance(a.root.position,pos)<2.75).sort((a,b)=>petDistance(a)-petDistance(b))[0],wild=fauna.nearby(pos,tool==='spear'?4:2.75);if(wild&&(!prey||distance(pos,wild.root.position)<petDistance(prey))){fauna.damage(wild,18+bonus);meleeImpact();say(wild.alive?`${wild.def.name} −${18+bonus}`:`${wild.def.name}倒下了，可采集`,1.8);}else if(prey){hurtPrey(prey,18+bonus);meleeImpact();}}}}
  function hurt(amount,kind){const armor=kind==='radiation'?null:wornArmor();amount=Math.round(amount*(armor==='diamondArmor' ? .60 : armor ? .75 : 1));if(armor)wearEquipment(armor,Math.max(1,Math.ceil(amount/8)));hp=Math.max(0,hp-amount);shake=.42;say(`${kind==='radiation'?'受到辐射伤害':'受到重创'} −${amount}`,1.5);sound(60,.28,.13);if(hp<=0){boat.boarded=false;boat.speed=0;ropeClimb=null;if(ridingBeast)dismountPet(false,true);detach(false);teleport(camp.x+1,camp.z+5);hp=100;stamina=100;bodyTemperature=37;resetRadiation();hunger=Math.max(55,hunger);iceCooling=0;for(const creature of beasts)creature.playerAggro=0;say(world.frontierStart?'已回到出生点':'被营地猎人救回，重新准备后再战',3.8);}}
  function useMedicine(){if(medicine<=0){say('没有夕霞草，可在野外采集。');return;}if(hp>=100){say('生命已满',1);return;}medicine--;hp=Math.min(100,hp+36);sound(550,.2,.08);say('夕霞草 · 恢复生命',2);}
  function nearbyMarineResource(){
    const position=ridingBeast?.species.mobility==='dive'?ridingBeast.root.position:hunter.root.position;
    let nearest,limit=(ridingBeast?4.7:2.8)**2;
    for(const id of world.stream.active.keys())for(const resource of world.stream.marineByChunk.get(id)||[]){
      if(resource.taken)continue;
      const distance=resource.position.distanceToSquared(position);
      if(distance<limit){nearest=resource;limit=distance;}
    }
    return nearest;
  }
  function unlockOreAge(type){if(type==='copper'||type==='iron')equipment.copperAge=true;if(type==='iron')equipment.ironAge=true;}
  function collectMarineResource(resource){if(!resource||resource.taken)return false;resource.taken=true;resource.visual.visible=false;materials[resource.type]+=resource.quantity;unlockOreAge(resource.type);say(petCargoNames[resource.type]+' +'+resource.quantity,1.7);sound(590,.16,.10);saveWorld();return true;}
  const nearbyHouseDoor=()=>!boat.boarded&&!attached&&!ridingBeast&&!ropeClimb&&!underRoof()?factory.housing.doorTarget(hunter.root.position,yaw):null;
  function visitCampWorkbench(legacy){
    if(legacy){hp=100;stamina=100;medicine=Math.max(2,medicine);}
    const delivered=pendingHunts();
    let message=legacy?'已休整并补充药草，可以制作装备。':'营地工作台';
    if(delivered.length){
      for(const creature of delivered){creature.delivered=true;creature.root.visible=false;releaseFood(creature);trophies++;}
      beast=selectBeast();message=`完成 ${delivered.length} 次狩猎，已猎杀的巨兽从种群中减少。`;sound(660,.45,.12);
    }
    openBackpack(message);
  }
  function interact(){if(boat.boarded){leaveBoat();return;}
    if(canBoardBoat()){boardBoat();return;}
    const door=nearbyHouseDoor();if(door){say(factory.housing.toggleDoor(door),1.1);updateHud();return;}
    const light=placedLightTarget();if(light&&takePlacedLight(light))return;if(ridingBeast){if(ridingBeast.species.mobility==='dive'){const resource=nearbyMarineResource();if(resource){collectMarineResource(resource);return;}const carcass=fauna.carcass(ridingBeast.root.position,3.6);if(carcass){materials.meatFeed+=fauna.collect(carcass);say(carcass.def.name+' · 采集肉食',1.5);saveWorld();return;}const target=beasts.filter(a=>a!==ridingBeast&&living(a)&&a.tame.sleep>0&&nearPet(a)).sort((a,b)=>petDistance(a)-petDistance(b))[0];if(target){openPetPanel(target);return;}}dismountPet(false);return;}if(attached){detach(true);return;}if(underRoof()){const carcass=nearbyCaveAnimal(2.8,false);if(carcass){carcass.looted=true;carcass.root.visible=false;const [key,label]=carcass.loot||{beetle:['glowShell','荧甲'],crawler:['caveClaw','洞爪'],fish:['fishScale','盲鱼鳞'],bat:['batMembrane','晶翼膜'],lavaLizard:['lavaScale','熔蜥甲'],crystalScorpion:['caveClaw','洞爪'],crystalSnail:['glowShell','荧甲'],caveCrab:['caveClaw','洞爪'],caveEel:['fishScale','盲鱼鳞'],ashBeetle:['glowShell','荧甲'],fireSalamander:['lavaScale','熔蜥甲']}[carcass.type];materials[key]++;if(carcass.boss){trophies++;saveWorld();}say(`${label} +1`,1.8);}else openBackpack();return;}
    const marine=nearbyMarineResource();if(marine){collectMarineResource(marine);return;}const tail=nearbyTail();if(tail){harvestTail(tail);return;}
    const carcass=nearbyCarcass();if(carcass){carcass.trophyTaken=true;let message;
      if(carcass.species.id==='rock'){materials.plate++;const awardedLegs=carcass.brokenLegs.filter(Boolean).length;materials.leg+=awardedLegs;message=`岩脊甲片 +1${awardedLegs?`　腿部岩甲 +${awardedLegs}`:''}`;}
      else if(carcass.species.id==='horn'){materials.hornHide++;message='峰角厚皮 +1';}
      else if(carcass.species.id==='croc'){materials.crocScale++;message='棘背鳞甲 +1';}else{const species=carcass.species;materials[species.lootMaterial]++;message=species.lootName+' +1';}
      materials.meatFeed+=4;say(`采集${carcass.species.name} · ${message} · 返回营地交付`,3);sound(620,.25,.09);return;}
    const looseStone=V.nearbyBoulderDrop(world,hunter.root.position);
    if(looseStone){
      const item=V.collectBoulderDrop(looseStone);
      if(item){materials[item.type]+=item.amount;say(`${petCargoNames[item.type]} +${item.amount}`,1.6);sound(510,.11,.08);saveWorld();return;}
    }
    const forestryItem=V.nearbyForestResource(world,hunter.root.position);if(forestryItem&&collectForest(forestryItem))return;
    if(nearbyWorkbench(2.7)&&atWorkshop()){visitCampWorkbench(false);return;}
    if(factory.nearby(hunter.root.position)){setMenu('factory');return;}
    if(nearCamp()){visitCampWorkbench(true);return;}
    const meat=nearbyMeat();if(meat){harvestMeat(meat);return;}const wildCarcass=fauna.carcass(hunter.root.position);if(wildCarcass){const amount=fauna.collect(wildCarcass);materials.meatFeed+=amount;say(`${wildCarcass.def.name} · 肉食 +${amount}`,1.8);sound(510,.11,.09);saveWorld();return;}const tameTarget=nearbyTameTarget(true);if(tameTarget){openPetPanel(tameTarget);return;}if(canClimb()){if(!attach())say('需要至少 18 点耐力攀登');return;}for(const herb of world.herbs){if(!herb.taken&&distance(hunter.root.position,herb.point)<2.4){herb.taken=true;herb.visual.visible=false;medicine++;materials.sleepHerb++;say('夕霞草 +1 · 眠羽草 +1',1.8);sound(510,.11,.09);return;}}const forage=nearbyForage();if(forage){forage.richness=Math.max(0,forage.richness-.18);materials.plantFeed+=2;say('草饲料 +2',1.7);return;}openBackpack();}
  const facing=()=>v3(Math.sin(beast.root.rotation.y),0,Math.cos(beast.root.rotation.y));
  function faceBeast(target,dt,injury=injuryProfile()){
    if(isDead()||beast.state==='collapsed')return;
    const q=target.clone().sub(beast.root.position);if(q.x*q.x+q.z*q.z<=.01)return;
    const previous=beast.root.rotation.y;beast.root.rotation.y=approach(previous,Math.atan2(q.x,q.z),dt*.72*injury.turn);
    disturbBalance(Math.abs(wrap(beast.root.rotation.y-previous))*1.85,injury);
  }
  function bodyClearance(creature,x,z){const forward=x*Math.sin(creature.root.rotation.y)+z*Math.cos(creature.root.rotation.y),lateral=Math.sqrt(Math.max(0,1-forward*forward));
    const [width,length]=creature.species.model?[creature.species.bodyWidth||2.5,creature.species.bodyLength||4.5]:creature.species.id==='horn'?[2.15,4.25]:creature.species.id==='croc'?[2.55,5.05]:[2.55,4.65];return creature.root.scale.x/Math.hypot(lateral/width,forward/length);}
  function blocksAdvance(next){return beasts.some(other=>{if(other===beast||!living(other))return false;const dx=other.root.position.x-next.x,dz=other.root.position.z-next.z,gap=Math.hypot(dx,dz);if(gap>=distance(beast.root.position,other.root.position))return false;
    if(gap<.001)return true;const x=dx/gap,z=dz/gap;return gap<bodyClearance(beast,x,z)+bodyClearance(other,-x,-z)+.2;});}
  function moveBeast(target,speed,dt,injury=injuryProfile()){
    if(isDead()||beast.state==='collapsed')return 0;
    if(beast.species.mobility)return moveMobileCreature(target,speed,dt,injury);
    faceBeast(target,dt,injury);if(beast.state==='staggered')return 0;
    const actualSpeed=speed*injury.speed,next=beast.root.position.clone().addScaledVector(facing(),actualSpeed*dt);const border=owned(beast)||beast.species.territory!==undefined?V.EXTENT-7:132;next.x=clamp(next.x,-border,border);next.z=clamp(next.z,-border,border);
    if(!beast.species.amphibious&&V.wetGround(next.x,next.z,2)){const turn=1.4*dt*injury.turn;beast.root.rotation.y+=turn;disturbBalance(turn*1.85,injury);return 0;}
    if(blocksAdvance(next))return 0;
    beast.root.position.copy(creaturePosition(beast.species,next.x,next.z,false));return actualSpeed;
  }
  const attackType=()=>beast.species.id==='rock'?(beast.slam?'stomp':'rush'):beast.attackKind;
  function attackShape(kind=attackType()){
    const origin=beast.root.position.clone(),forward=facing(),broken=beast.parts.filter(part=>part.broken).length;
    const special=beast.species.attack;
    if(special&&kind===special.kind){
      const scale=(1-broken*.13)*(kind==='sandSting'&&beast.tailSevered?.55:1);
      origin.addScaledVector(forward,special.offset||0);
      if(special.type==='lane')return {type:'lane',origin,forward,width:special.width*scale,length:special.length*scale};
      if(special.type==='sector')return {type:'sector',origin,forward,radius:special.radius*scale,angle:special.angle};
      return {type:'circle',origin,radius:special.radius*scale};
    }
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
        silentEcology=previousQuiet||distance(hunter.root.position,victim.root.position)>45;const wound=registerCut(contact),trained=owned(attacker),ability=trained?petAbility(attacker):null,guardBonus=trained&&petRole(attacker.species.id)==='croc'&&['guard','work'].includes(attacker.tame.command)?1.35:1,combatBonus=guardBonus*(ability?.damageBonus||1),before=victim.hp;damageBeast(Math.max(8,Math.round(damage*.74*combatBonus)),wound,false,attacker);const dealt=before-victim.hp;if(trained&&!owned(victim)&&dealt>0){if(ability.lifeSteal>0)attacker.hp=Math.min(attacker.maxHp,attacker.hp+dealt*ability.lifeSteal);gainPetXP(attacker,Math.ceil(dealt/4)+(victim.hp<=0?12:0));}hits.push(victim);if(alreadyHit)alreadyHit.add(victim);
      }finally{if(silentEcology)shake=previousShake;silentEcology=previousQuiet;beast=attacker;}}
    return hits;
  }
  function warningCenter(){return attackShape().origin;}
  function drawWarning(){const shape=attackShape(),color=beast.species.attack?.color||0xff5f42;beast.ring.material.color.setHex(color);beast.zone.material.color.setHex(color);const arr=beast.ring.geometry.attributes.position,origin=shape.origin;
    for(let i=0;i<arr.count;i++){let pos;if(shape.type==='circle'){let a=i*PI*2/arr.count;pos=origin.clone().add(v3(Math.cos(a)*shape.radius,0,Math.sin(a)*shape.radius));}
      else if(shape.type==='sector'){const a=-shape.angle+(i-1)/(arr.count-2)*shape.angle*2;pos=i===0?origin.clone():origin.clone().addScaledVector(shape.forward.clone().applyAxisAngle(UP,a),shape.radius);}
      else{const points=[[-shape.width,0],[-shape.width,shape.length],[shape.width,shape.length],[shape.width,0]],side=i*4/arr.count,j=Math.floor(side),f=side-j,a=points[j],b=points[(j+1)%4],right=v3(shape.forward.z,0,-shape.forward.x);pos=origin.clone().addScaledVector(right,mix(a[0],b[0],f)).addScaledVector(shape.forward,mix(a[1],b[1],f));}
      arr.setXYZ(i,pos.x,Math.max(height(pos.x,pos.z),V.wetGround(pos.x,pos.z)?.18:-Infinity)+.15,pos.z);}arr.needsUpdate=true;
    beast.zone.visible=shape.type==='circle';if(shape.type==='circle'){beast.zone.position.copy(ground(origin.x,origin.z,.17));if(V.wetGround(origin.x,origin.z))beast.zone.position.y=.35;beast.zone.scale.setScalar(shape.radius);beast.zone.material.opacity=.34+.17*Math.sin(time*14);}}
  function beginAttack(injury,d,rival=null,prey=null){const id=beast.species.id,mounted=mountedHere()&&!rival&&!prey,target=rival?rival.root.position:prey?prey.root.position:hunter.root.position;
    beast.attackTarget=rival;beast.attackPrey=prey?.def?null:prey;beast.attackFauna=prey?.def?prey:null;beast.rival=rival;
    if(beast.species.attack){beast.attackKind=mounted?'roll':beast.species.attack.kind;beast.slam=beast.attackKind==='groveSlam';if(!mounted)faceBeast(target,.75,injury);}
    else if(id==='rock'){beast.slam=mounted||Math.random()>.38;beast.attackKind=beast.slam?'stomp':'rush';}
    else if(id==='horn')beast.attackKind=mounted?'buck':d>8.5?'charge':'gore';
    else{const direction=target.clone().sub(beast.root.position);beast.attackKind=mounted?'roll':direction.dot(facing())<-.7?'tailSweep':'bite';}
    beast.state='telegraph';beast.timer=(beast.species.attack&&beast.attackKind===beast.species.attack.kind?beast.species.attack.windup:beast.attackKind==='charge'?1.45:beast.attackKind==='bite'?1.05:1.35)*injury.windup;beast.ring.visible=true;drawWarning();sound(83,.40,.12);
  }
  function strikeRegionalFauna(shape,damage){
    for(const animal of fauna.animals){if(!animal.alive||distance(animal.root.position,beast.root.position)>25||!attackContains(animal.root.position,shape)||Math.abs(animal.root.position.y-beast.root.position.y)>5)continue;fauna.damage(animal,damage);if(!animal.alive&&beast.species.diet!=='grazer'&&beast.hunger>42){fauna.collect(animal);beast.hunger=Math.max(0,beast.hunger-30);}}
  }
  function regionalAttackEffect(shape,special){
    if(distance(hunter.root.position,beast.root.position)>48)return;
    const origin=shape.origin,root=V.group(world.world,origin.toArray()),kind=special.kind,material=kind==='flameJet'?p.ember:kind==='frostBurst'?p.ice:kind==='riverLunge'?p.ice:p.lightRock;
    const reach=shape.length||shape.radius||5;
    for(let i=0;i<14;i++){const a=shape.type==='circle'?i*PI*2/14:-(shape.angle||.18)+i/13*(shape.angle||.18)*2,dir=shape.type==='circle'?v3(Math.cos(a),0,Math.sin(a)):shape.forward.clone().applyAxisAngle(UP,a);
      const d=reach*(.37+(i%4)*.17),pos=origin.clone().addScaledVector(dir,d),dy=height(pos.x,pos.z)-origin.y;
      V.shape(root,kind==='flameJet'||kind==='frostBurst'?geo.cone:geo.rock,material,[pos.x-origin.x,dy+.7+(i%3)*.25,pos.z-origin.z],[.65,1.35+(i%3)*.38,.65],[.32,a,.18],false);}
    regionalAttackEffects.push({root,timer:.42});
  }
  function updateRegionalAttackEffects(dt){for(let i=regionalAttackEffects.length-1;i>=0;i--){const fx=regionalAttackEffects[i];fx.timer-=dt;if(fx.timer<=0){world.world.remove(fx.root);regionalAttackEffects.splice(i,1);}else fx.root.scale.y=1+(.42-fx.timer)*1.5;}}
  function resolveRegionalAttack(injury,special,shape){
    const amount=Math.max(8,Math.round((special.damage-5*injury.partsBroken)*(special.kind==='sandSting'&&beast.tailSevered?.5:1))),player=hunter.root.position;
    if(!owned(beast)&&!underRoof()&&!mountedHere()&&attackContains(player,shape)&&Math.abs(player.y-beast.root.position.y)<(special.kind==='skyDive'?25:beast.species.amphibious?8:4.6)&&dodge<=0){
      const previous=player.clone();hurt(amount);
      if(distance(previous,player)<1){stamina=Math.max(0,stamina-(special.stamina||0));if(special.push){const direction=player.clone().sub(shape.origin);direction.y=0;if(direction.lengthSq()<.01)direction.copy(facing());direction.normalize();const next=player.clone().addScaledVector(direction,special.push);next.x=clamp(next.x,-V.EXTENT+3,V.EXTENT-3);next.z=clamp(next.z,-V.EXTENT+3,V.EXTENT-3);if(Math.abs(height(next.x,next.z)-player.y)<3)teleport(next.x,next.z);}}
    }
    strikeRivals(shape,amount);strikeWildlife(shape,amount);strikeRegionalFauna(shape,amount);regionalAttackEffect(shape,special);
    if(special.advance&&beast.state==='telegraph'){for(const fraction of [1,.75,.5,.25]){const next=beast.root.position.clone().addScaledVector(facing(),special.advance*injury.speed*fraction);if(Math.abs(next.x)<V.EXTENT-6&&Math.abs(next.z)<V.EXTENT-6&&(beast.species.mobility==='dive'?V.waterDepth(next.x,next.z)>3.5:beast.species.mobility==='flight'||beast.species.amphibious||!V.wetGround(next.x,next.z,1))&&!blocksAdvance(next)){beast.root.position.copy(special.kind==='skyDive'?v3(next.x,flightFloor(next.x,next.z)+1.2,next.z):beast.species.mobility==='dive'?v3(next.x,Math.max(height(next.x,next.z)+.65,Math.min(-1.8,beast.root.position.y)),next.z):ground(next.x,next.z));break;}}}
    if(special.kind==='shellSpin')beast.root.rotation.y+=PI;
  }
  function finishAttack(injury,force=.75){if(isDead()||beast.state==='roaming')return;if(!disturbBalance(force,injury)){beast.state='recovery';const trained=owned(beast)&&petRole(beast.species.id)==='croc'&&['guard','work'].includes(beast.tame.command),factor=owned(beast)?petAbility(beast).attackDelayFactor:1;beast.timer=(1.25+.6*injury.head)*factor;beast.attackDelay=(2.1+.6*injury.head)*(trained?.75:1)*factor;}beast.ring.visible=beast.zone.visible=false;}
  function resolveAttack(injury){const kind=attackType(),mountedCounter=mountedHere()&&!beast.attackTarget&&!beast.attackPrey&&!beast.attackFauna;beast.ring.visible=beast.zone.visible=false;
    if(kind==='charge'&&!mountedCounter){beast.state='charging';beast.timer=1.15;beast.chargeHit=false;beast.chargeVictims.clear();beast.chargeSpeed=13.5*injury.speed*(1-.12*injury.partsBroken);sound(88,.4,.16);return;}
    if(mountedCounter){const base=kind==='buck'?26:kind==='roll'?30:22;stamina=Math.max(0,stamina-Math.round(base*injury.shake*(equipment.bracers?.85:1)));say(beast.species.model?beast.species.name+'猛烈翻身！':kind==='roll'?'棘背翻滚！':kind==='buck'?'峰角猛烈甩头！':'巨兽猛烈甩动！',1.7);}
    else if(beast.species.attack?.kind===kind){resolveRegionalAttack(injury,beast.species.attack,attackShape());}
    else{const shape=attackShape(),damage=kind==='gore'?31-5*injury.partsBroken:kind==='bite'?34:kind==='tailSweep'?30-4*injury.partsBroken:kind==='rush'?22:28;
      if(!owned(beast)&&!underRoof()&&!mountedHere()&&attackContains(hunter.root.position,shape)&&hunter.root.position.y<beast.root.position.y+3&&dodge<=0)hurt(damage);
      if(beast.state==='telegraph'){strikeRivals(shape,damage);strikeWildlife(shape,damage);}}
    if(kind==='bite'&&!mountedCounter&&beast.state==='telegraph'){const next=beast.root.position.clone().addScaledVector(facing(),1.8*injury.speed);if(!V.wetGround(next.x,next.z,1)&&!blocksAdvance(next))beast.root.position.copy(ground(next.x,next.z));}
    if(beast.state==='telegraph')finishAttack(injury,beast.slam?.82:.65);beast.attackFauna=null;shake=.38;sound(55,.25,.13);
  }
  function updateCharge(dt,injury){const next=beast.root.position.clone().addScaledVector(facing(),beast.chargeSpeed*dt);
    if((!beast.species.amphibious&&V.wetGround(next.x,next.z,1))||Math.abs(next.x)>(beast.species.territory!==undefined||owned(beast)?V.EXTENT-7:150)||Math.abs(next.z)>(beast.species.territory!==undefined||owned(beast)?V.EXTENT-7:150)){finishAttack(injury,1);return 0;}
    const blocked=blocksAdvance(next);if(!blocked)beast.root.position.copy(ground(next.x,next.z));const front=beast.root.position.clone().addScaledVector(facing(),3.4);
    const damage=40-7*injury.partsBroken;
    if(!owned(beast)&&!underRoof()&&!beast.chargeHit&&!mountedHere()&&dodge<=0&&distance(hunter.root.position,front)<3.6&&hunter.root.position.y<beast.root.position.y+3){beast.chargeHit=true;hurt(damage);}
    if(beast.state==='charging'){const shape={type:'circle',origin:front,radius:3.7},hits=strikeRivals(shape,damage,beast.chargeVictims);strikeWildlife(shape,damage);if(hits.length||blocked||beast.timer<=0)finishAttack(injury,1.15);}return blocked?0:beast.chargeSpeed;
  }
  function resetWildlife(prey){prey.deathMotion=null;prey.tame=newTame();prey.tame.genes=founderGenes(prey);prey.maturity=1;prey.gestation=null;prey.breedCooldown=1;prey.root.scale.setScalar(1);refreshPetVisual(prey);prey.root.position.copy(prey.home);prey.root.visible=true;prey.model.rotation.set(0,0,0);prey.alive=true;prey.consumed=false;prey.hp=24;prey.foodOwner=null;prey.respawn=0;prey.wander=1+Math.random()*5;prey.target.copy(prey.home);}
  function updateWildlife(dt){for(const prey of world.wildlife){
    if(!prey.alive){G.advanceDeathPose(prey,dt);G.poseDeath(prey,prey.model,1.36,0,prey.legs);if(owned(prey))continue;prey.respawn-=dt;if(prey.respawn<=0&&!prey.foodOwner)resetWildlife(prey);continue;}
    const pos=prey.root.position;if(prey.tame.sleep>0&&!owned(prey)){prey.model.rotation.z=mix(prey.model.rotation.z,1.05,dt*4);continue;}if(owned(prey)){updateOwnedPrey(prey,dt);continue;}let threat=null,best=16;
    for(const creature of beasts){const d=distance(pos,creature.root.position);if(living(creature)&&!owned(creature)&&creature.species.diet!=='grazer'&&(creature.preyTarget===prey||creature.hunger>=65)&&d<best){threat=creature.root.position;best=d;}}
    if(prey.tame.calm<=0&&!underRoof()&&distance(pos,hunter.root.position)<5&&distance(pos,hunter.root.position)<best)threat=hunter.root.position;
    if(threat){const away=pos.clone().sub(threat);away.y=0;prey.target.copy(pos).addScaledVector(away.normalize(),10);prey.wander=2;}
    else if(weatherAt(pos).shelter){prey.target.copy(prey.home);prey.wander=0;if(distance(pos,prey.home)<.8){prey.legs.forEach(leg=>leg.rotation.x=0);continue;}}
    else{prey.wander-=dt;if(prey.wander<=0||distance(pos,prey.target)<.8){const a=Math.random()*PI*2,r=3+Math.random()*8;prey.target.copy(prey.home).add(v3(Math.cos(a)*r,0,Math.sin(a)*r));prey.wander=2+Math.random()*5;}}
    const dir=prey.target.clone().sub(pos);dir.y=0;if(dir.lengthSq()<.02)continue;prey.root.rotation.y=approach(prey.root.rotation.y,Math.atan2(dir.x,dir.z),dt*4.6);
    const speed=threat?2.6:.86,next=pos.clone().add(v3(Math.sin(prey.root.rotation.y)*speed*dt,0,Math.cos(prey.root.rotation.y)*speed*dt));
    if(V.wetGround(next.x,next.z,.9)||Math.abs(next.x)>165||Math.abs(next.z)>165){prey.root.rotation.y+=dt*3;prey.target.copy(prey.home);continue;}
    prey.root.position.copy(ground(next.x,next.z,.05));prey.phase+=dt*(threat?12:5);prey.legs.forEach((leg,i)=>{leg.rotation.x=Math.sin(prey.phase+(i===1||i===2?PI:0))*(threat?.58:.32);});
  }}
  function strikeWildlife(shape,damage){if(owned(beast))return;for(const prey of world.wildlife){if(!prey.alive||!attackContains(prey.root.position,shape))continue;
    const amount=petDamageTaken(prey,damage);prey.hp=Math.max(0,prey.hp-amount);G.hitReaction(prey,amount,beast.root.position);if(prey.hp>0)continue;fallPrey(prey);prey.gestation=null;prey.tame.offspring=null;
    if(beast.species.diet!=='grazer'&&beast.hunger>42){releaseFood(beast);beast.food=prey;prey.foodOwner=beast;beast.preyTarget=null;beast.feedTime=0;}
  }for(const animal of fauna.animals)if(animal.alive&&Math.abs(animal.root.position.y-beast.root.position.y)<4.7&&attackContains(animal.root.position,shape))fauna.damage(animal,damage);}
  function updatePlants(dt){const local=weatherAt(hunter.root.position),growth=['rain','storm'].includes(local.id)?1.55:['blizzard','dust','ash'].includes(local.id)?.65:1;for(const site of world.foodSites){site.richness=Math.min(1,site.richness+dt*site.regeneration*(distance(site.position,hunter.root.position)<90?growth:1));site.visual.scale.setScalar(.43+.57*site.richness);}}
  const cavePredator=a=>a.predator||['crawler','lavaLizard','crystalScorpion','caveCrab','caveEel','fireSalamander'].includes(a.type),animalOffset=a=>a.offset??.035;
  function caveAnimalGoal(animal,target){const pos=animal.root.position,from=V.caveCell(pos.x,pos.z,pos.y),to=target&&V.caveCell(target.x,target.z,target.y);if(!from||!V.habitable(to,animal.type))return null;
    // 大型洞穴中的动物沿已求出的路径行走，不必每一帧重复搜索整个洞室。
    if(animal.mega&&animal.target===to.id&&animal.route.length){const route=animal.route[0]===from.id?animal.route.slice(1):animal.route,b=route.length&&V.cellBounds(route[0]);if(b){const next=V.caveCell(b.cx,b.cz,pos.y),origin=V.cellBounds(from.id);if(V.habitable(next,animal.type)&&Math.abs(b.cx-origin.cx)+Math.abs(b.cz-origin.cz)===2)return {id:to.id,route,position:target};}}
    const route=V.caveRoute(from,to,420,animal.type);return route===null?null:{id:to.id,route,position:target};}
  function moveCaveAnimal(animal,goal,dt,speed){if(!goal)return 0;const pos=animal.root.position,from=V.caveCell(pos.x,pos.z,pos.y);if(!from)return 0;animal.target=goal.id;animal.route=[...goal.route];const destination=goal.route.length?V.cellBounds(goal.route[0]):null,point=destination?v3(destination.cx,pos.y,destination.cz):goal.position;
    const direction=point.clone().sub(pos);direction.y=0;const d=direction.length();if(d<.1)return 0;direction.normalize();const angle=Math.atan2(direction.x,direction.z);animal.root.rotation.y=approach(animal.root.rotation.y,angle,dt*7);const next=pos.clone().addScaledVector(direction,Math.min(d,speed*dt)),cell=V.caveCell(next.x,next.z,pos.y);if(!V.habitable(cell,animal.type)||Math.abs(cell.floor+animalOffset(animal)-pos.y)>1.1)return 0;next.y=cell.floor+animalOffset(animal);pos.copy(next);return speed;}
  function bossCanStand(animal,x,z){const cell=V.caveCell(x,z,animal.root.position.y);return cell?.natural===animal.cavern&&animal.bossCells.has(cell.id)&&V.habitable(cell,animal.type)?cell:null;}
  function bossWarning(animal){
    const attack=animal.boss.attack,pos=animal.root.position,aim=attack.shape==='target'&&animal.bossAim,warning=animal.warning;
    const x=aim?aim[0]:pos.x,z=aim?aim[2]:pos.z,y=aim?aim[1]:pos.y;
    const cell=V.caveCell(x,z,y);warning.position.set(x,(cell?.floor??y)+(cell?.fluid==='water'?.74:cell?.fluid==='lava'?.16:.055),z);
    warning.rotation.y=animal.root.rotation.y+(attack.shape==='rear'?PI:0);warning.material.opacity=.22+.12*Math.abs(Math.sin(animal.timer*13));warning.visible=animal.root.visible&&animal.state==='telegraph';
  }
  // 每种攻击按真实区域判定，方向在蓄力时锁定，玩家可以横移、闪避或跳过地震。
  function caveBossHit(animal,player){
    if(!underRoof()||playerCave()?.natural!==animal.cavern||!caveLine(animal.root.position,player)||dodge>0)return false;
    const pos=animal.root.position,attack=animal.boss.attack,dx=player.x-pos.x,dz=player.z-pos.z,d=Math.hypot(dx,dz),heading=animal.root.rotation.y+(attack.shape==='rear'?PI:0),forward=dx*Math.sin(heading)+dz*Math.cos(heading),side=Math.abs(dx*Math.cos(heading)-dz*Math.sin(heading));
    if(attack.shape==='cone'||attack.shape==='rear')return d<=attack.range&&(d<.25||forward/d>=Math.cos(attack.angle));
    if(attack.shape==='line')return forward>=0&&forward<=attack.range&&side<=attack.width;
    if(attack.shape==='target')return !!animal.bossAim&&Math.hypot(player.x-animal.bossAim[0],player.z-animal.bossAim[2])<=attack.radius;
    if(attack.shape==='quake')return d<=attack.range&&player.y-(playerCave()?.floor??player.y)<.9;
    return d<=attack.range;
  }
  function walkCaveBoss(animal,target,dt){
    const pos=animal.root.position,from=V.caveCell(pos.x,pos.z,pos.y);if(!from)return 0;
    animal.pathClock=(animal.pathClock||0)-dt;
    if(animal.pathClock<=0){
      const candidates=[...animal.bossCells].map(id=>({id,b:V.cellBounds(id)})).sort((a,b)=>Math.hypot(a.b.cx-target.x,a.b.cz-target.z)-Math.hypot(b.b.cx-target.x,b.b.cz-target.z));
      const goal=candidates.find(c=>bossCanStand(animal,c.b.cx,c.b.cz));const cell=goal&&V.caveCell(goal.b.cx,goal.b.cz,pos.y);
      animal.route=cell?(V.caveRoute(from,cell,420,animal.type)||[]):[];animal.pathClock=.55;
    }
    if(animal.route[0]===from.id)animal.route.shift();const b=animal.route.length?V.cellBounds(animal.route[0]):null;if(!b)return 0;
    const dx=b.cx-pos.x,dz=b.cz-pos.z,d=Math.hypot(dx,dz);if(d<.12){animal.route.shift();return 0;}
    const speed=animal.mega?2.35:1.8,step=Math.min(d,speed*dt),x=pos.x+dx/d*step,z=pos.z+dz/d*step,cell=bossCanStand(animal,x,z);
    if(!cell){animal.route.length=0;return 0;}
    animal.root.rotation.y=approach(animal.root.rotation.y,Math.atan2(dx,dz),dt*3.4);pos.set(x,cell.floor+.035,z);return speed;
  }
  function updateCaveBoss(animal,player,dt){
    if(!animal.alive){animal.warning.visible=false;G.poseDeath(animal,animal.model,.74,0,animal.legs);return;}
    const room=world.mining.caverns[animal.cavern],pos=animal.root.position,attack=animal.boss.attack;
    if(!room.discovered){animal.warning.visible=false;return;}
    if(!bossCanStand(animal,pos.x,pos.z)){const safe=[...animal.bossCells].map(id=>V.cellBounds(id)).find(b=>bossCanStand(animal,b.cx,b.cz));if(safe)pos.set(safe.cx,room.floor+.035,safe.cz);else{animal.warning.visible=false;return;}}
    const engaging=underRoof()&&playerCave()?.natural===animal.cavern&&distance(pos,player)<19;
    let moved=0;animal.timer=Math.max(0,animal.timer-dt);animal.attackDelay=Math.max(0,animal.attackDelay-dt);
    if(animal.state==='telegraph'){
      bossWarning(animal);
      if(animal.timer<=0){
        if(engaging&&caveBossHit(animal,player)){if(attack.stamina)stamina=Math.max(0,stamina-attack.stamina);hurt(attack.damage);say(`${animal.name} · ${attack.name}`,1.6);shake=.35;}
        if(attack.shape==='line'&&engaging){const dx=Math.sin(animal.root.rotation.y),dz=Math.cos(animal.root.rotation.y);for(let n=0;n<8;n++){const x=pos.x+dx*.36,z=pos.z+dz*.36,cell=bossCanStand(animal,x,z);if(!cell)break;pos.set(x,cell.floor+.035,z);}}
        animal.warning.visible=false;animal.state='recovery';animal.timer=attack.shape==='quake'?1.9:1.25;animal.attackDelay=2.6;animal.attackVictim=null;animal.bossAim=null;
        if(engaging)sound(64,.3,.13);
      }
    }else if(animal.state!=='recovery'||animal.timer<=0){
      animal.warning.visible=false;
      if(engaging){
        const d=distance(pos,player);
        if(d<=attack.range*.91&&caveLine(pos,player)&&animal.attackDelay<=0){
          animal.root.rotation.y=Math.atan2(player.x-pos.x,player.z-pos.z)+(attack.shape==='rear'?PI:0);
          animal.bossAim=attack.shape==='target'?player.toArray():null;animal.state='telegraph';animal.attackVictim='player';animal.timer=attack.windup;animal.route.length=0;bossWarning(animal);sound(95,.32,.1);
        }else if(d>attack.range*.65){animal.state='hunting';moved=walkCaveBoss(animal,player,dt);}
        else animal.state='guarding';
      }else{animal.state='roaming';animal.attackVictim=null;animal.route.length=0;}
    }
    animal.phase+=dt*(moved?6:1.8);for(let i=0;i<animal.legs.length;i++)animal.legs[i].rotation.x=Math.sin(animal.phase+i%2*PI)*(moved?.28:.04);
    const windup=animal.state==='telegraph';animal.model.position.y=moved?Math.abs(Math.sin(animal.phase))*.08:windup?.045:0;
    animal.model.rotation.x=approach(animal.model.rotation.x,windup?-.10:animal.state==='recovery'?.05:0,dt*1.8);
    if(animal.bossHead)animal.bossHead.rotation.x=approach(animal.bossHead.rotation.x,windup?-.24:0,dt*2);
    if(animal.bossTail)animal.bossTail.rotation.y=approach(animal.bossTail.rotation.y,windup?(attack.shape==='rear'?1.0:.32):moved?Math.sin(animal.phase)*.28:0,dt*2);
  }
  function updateCaveAnimals(elapsed){const animals=world.mining.caveAnimals,player=hunter.root.position,playerUnderground=underRoof();for(const animal of animals){const cavern=world.mining.caverns[animal.cavern];animal.root.visible=cavern.discovered&&!animal.looted;if(!animal.alive)G.advanceDeathPose(animal,elapsed);if(animal.boss){updateCaveBoss(animal,player,elapsed);continue;}if(!animal.alive){G.poseDeath(animal,animal.model,1.12,0,animal.legs);continue;}if(animal.id>=world.mining.legacyExpandedAnimalCount&&!cavern.discovered)continue;
      let dt=elapsed;if(animal.mega){const away=!playerUnderground||distance(animal.root.position,player)>45||Math.abs(animal.root.position.y-player.y)>12;animal.ecologyElapsed=(animal.ecologyElapsed||0)+elapsed;if(away&&animal.ecologyElapsed<.35)continue;dt=animal.ecologyElapsed;animal.ecologyElapsed=0;}
      let current=V.caveCell(animal.root.position.x,animal.root.position.z,animal.root.position.y);if(!V.habitable(current,animal.type)||Math.abs(current.floor+animalOffset(animal)-animal.root.position.y)>1.2){const safe=cavern.cells.find(cell=>{const b=V.cellBounds(cell.id),c=V.caveCell(b.cx,b.cz,cell.floor+.025);return V.habitable(c,animal.type)&&c.natural===cavern.id;});if(!safe)continue;const b=V.cellBounds(safe.id);animal.root.position.set(b.cx,safe.floor+animalOffset(animal),b.cz);current=V.caveCell(b.cx,b.cz,safe.floor+.025);animal.route.length=0;animal.target=current.id;}
      const pos=animal.root.position,predator=cavePredator(animal);animal.timer-=dt;animal.attackDelay=Math.max(0,animal.attackDelay-dt);if(predator)animal.hunger=Math.min(100,animal.hunger+dt*.13);let moved=0;
      if(animal.state==='telegraph'){if(animal.timer<=0){const victim=animal.attackVictim==='player'?null:animals[animal.attackVictim];if(animal.attackVictim==='player'){if(playerUnderground&&distance(pos,player)<2.15&&Math.abs(pos.y-player.y)<2&&caveLine(pos,player)&&dodge<=0){hurt(animal.damage??(animal.type==='lavaLizard'?18:14));say(`${animal.name}扑咬！`,1.4);}}else if(victim?.alive&&distance(pos,victim.root.position)<2.1&&Math.abs(pos.y-victim.root.position.y)<2&&caveLine(pos,victim.root.position)){damageCaveAnimal(victim,9,true);if(!victim.alive)animal.hunger=Math.max(0,animal.hunger-38);}animal.state='recovery';animal.timer=.9;animal.attackDelay=1.65;animal.attackVictim=null;}}
      else if(animal.state!=='recovery'||animal.timer<=0){let goal=null,victim=null,action='roaming';
        if(predator){if(cavern.discovered&&playerUnderground&&distance(pos,player)<12){const route=caveAnimalGoal(animal,player);if(route&&route.route.length<=10){goal=route;victim='player';}}if(!goal&&animal.hunger>68){const prey=animals.filter(other=>(animal.mega?other.cavern===animal.cavern&&!cavePredator(other):other.type==='beetle')&&other.alive&&distance(pos,other.root.position)<11).sort((a,b)=>distance(pos,a.root.position)-distance(pos,b.root.position))[0];if(prey){goal=caveAnimalGoal(animal,prey.root.position);if(goal)victim=prey.id;}}
          if(goal){action='hunting';if(distance(pos,goal.position)<1.65&&caveLine(pos,goal.position)){if(animal.attackDelay<=0){animal.state='telegraph';animal.timer=.62;animal.attackVictim=victim;if(victim==='player')sound(85,.22,.08);}else animal.state='guarding';goal=null;action=animal.state;}}}
        else{const hostile=animals.find(other=>cavePredator(other)&&other.alive&&distance(pos,other.root.position)<4&&caveLine(pos,other.root.position)),threat=hostile?.root.position||(cavern.discovered&&playerUnderground&&distance(pos,player)<3.4&&caveLine(pos,player)?player:null);if(threat){action='fleeing';for(const cell of cavern.cells.filter(record=>!animal.mega||distance(V.cellBounds(record.id),pos)<15).sort((a,b)=>distance(V.cellBounds(b.id),threat)-distance(V.cellBounds(a.id),threat))){const b=V.cellBounds(cell.id),candidate=V.caveCell(b.cx,b.cz,cell.floor+.025);if(!V.habitable(candidate,animal.type))continue;goal=caveAnimalGoal(animal,v3(b.cx,candidate.floor,b.cz));if(goal&&goal.route.length)break;}}}
        if(!goal&&action==='roaming'){let candidate=V.cellBounds(animal.target),cell=V.caveCell(candidate.cx,candidate.cz,cavern.floor+.025);if(animal.timer<=0||current.id===animal.target||!V.habitable(cell,animal.type)){const choices=cavern.cells.filter(record=>{const b=V.cellBounds(record.id),c=V.caveCell(b.cx,b.cz,record.floor+.025);return V.habitable(c,animal.type)&&record.id!==current.id&&(!animal.mega||distance(b,pos)<15);});if(choices.length){animal.target=choices[Math.floor(Math.random()*choices.length)].id;animal.route.length=0;animal.timer=3+Math.random()*5;candidate=V.cellBounds(animal.target);cell=V.caveCell(candidate.cx,candidate.cz,cavern.floor+.025);}}if(V.habitable(cell,animal.type))goal=caveAnimalGoal(animal,v3(candidate.cx,cell.floor,candidate.cz));}
        animal.state=action;if(goal)moved=moveCaveAnimal(animal,goal,dt,action==='fleeing'?2.15:action==='hunting'?2.0:predator?.85:.69);}
      animal.phase+=dt*(moved>0?10:2);for(let i=0;i<animal.legs.length;i++)animal.legs[i].rotation[animal.motion==='fly'||animal.type==='bat'?'z':animal.motion==='swim'||['fish','caveEel'].includes(animal.type)?'y':'x']=Math.sin(animal.phase+i%2*PI)*(animal.motion==='fly'||animal.type==='bat'?.56:moved>0?.32:.045);animal.model.position.y=moved>0?Math.abs(Math.sin(animal.phase))*.04:0;animal.model.rotation.x=animal.state==='telegraph'?-.14:0;
    }}
  function discoverHabitats(){if(underRoof())return;for(const habitat of world.habitats)if(!habitat.discovered&&distance(hunter.root.position,habitat.center)<29){habitat.discovered=true;observedSpecies.add(habitat.species.id);}for(const creature of beasts)if(living(creature)&&distance(hunter.root.position,creature.root.position)<28)observedSpecies.add(creature.species.id);if(distance(hunter.root.position,ruins)<30)world.ruinsDiscovered=true;}
  function refreshPopulationGuide(){const container=$('populationGuide');container.replaceChildren();for(const species of (V.currentTerrainVersion()>=3?giantSpecies.filter(s=>V.currentTerrainVersion()>=4||!s.marineDepth):speciesList)){const row=document.createElement('p'),members=beasts.filter(a=>living(a)&&!owned(a)&&a.species.id===species.id);row.textContent=observedSpecies.has(species.id)?`${species.name}　${members.length} 只 · 成年 ${members.filter(other=>!young(other)).length} · 幼崽 ${members.filter(young).length} · 孕育 ${members.filter(other=>other.gestation!==null).length}`:`${species.name}　尚未观察`;container.append(row);}const guide=$('regionalGiantGuide');guide.replaceChildren();show('regionalGiantArticle',V.currentTerrainVersion()>=3);for(const species of regionalGiants.filter(s=>V.currentTerrainVersion()>=4||!s.marineDepth)){const row=document.createElement('p'),known=observedSpecies.has(species.id);row.textContent=known?`${species.name} · ${V.biomes[species.region].name} · ${species.habitat} · ${species.attack.name} · ${species.partName}可破坏`:`${species.name} · 尚未观察`;guide.append(row);}const wildlife=$('faunaGuide');wildlife.replaceChildren();for(const [id,name] of [...V.availableBiomes().map(([key,region])=>[key,region.name]),['common','广域生物']]){const definitions=fauna.catalog.filter(def=>def.region===id),seen=definitions.filter(def=>fauna.observed.has(def.id)),row=document.createElement('p');row.textContent=`${name}　${seen.length}/${definitions.length} 种${seen.length?' · '+seen.map(def=>def.name).join('、'):''}`;wildlife.append(row);}const caveGuide=$('caveFaunaGuide');caveGuide.replaceChildren();for(const [kind,types] of V.caveSpeciesGroups.entries()){const names=types.map(type=>world.mining.caveAnimals.find(a=>a.type===type&&world.mining.caverns[a.cavern].discovered)?.name).filter(Boolean),row=document.createElement('p');row.textContent=`${V.caveBiomes[kind].name}　${names.length}/3 种${names.length?' · '+names.join('、'):''}`;caveGuide.append(row);const giant=world.mining.caveAnimals.find(a=>a.boss?.kind===kind&&world.mining.caverns[a.cavern].discovered);if(giant){const bossRow=document.createElement('p');bossRow.textContent=`${giant.name} · ${giant.boss.attack.name} · ${giant.alive?'活动中':'已猎杀'}`;caveGuide.append(bossRow);}}}
  function updateNeeds(dt,moved){if(isDead())return;if(beast.state==='hibernating'){beast.hunger=clamp(beast.hunger+dt*.02,0,100);beast.energy=clamp(beast.energy+dt*.6,0,100);return;}const combat=['pursuing','telegraph','charging','hunting','fleeing'].includes(beast.state);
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
    if(species.mobility!=='dive'&&beast.hunger<84&&weatherAt(pos).shelter){releaseFood(beast);beast.preyTarget=null;if(distance(pos,rest)>5){beast.state='returning';return moveBeast(rest,species.walk,dt,injury);}beast.state='resting';beast.restTime=2;return 0;}
    if(availableFood(beast.food)&&beast.hunger>20)return feedOn(dt,injury);if(beast.food)releaseFood(beast);
    const hungry=beast.hunger>=(species.diet==='predator'?57:62);
    if(hungry&&(beast.energy>20||beast.hunger>85)){
      if(species.diet==='predator'||species.diet==='omnivore'&&beast.hunger>82){
        const carcass=world.wildlife.filter(a=>availableFood(a)&&distance(a.root.position,pos)<40).sort((a,b)=>distance(a.root.position,pos)-distance(b.root.position,pos))[0];
        if(carcass){carcass.foodOwner=beast;beast.food=carcass;beast.feedTime=0;return feedOn(dt,injury);}
        const prey=beast.preyTarget?.alive&&distance(beast.preyTarget.root.position,pos)<67?beast.preyTarget:world.wildlife.filter(a=>a.alive&&distance(a.root.position,pos)<58).sort((a,b)=>distance(a.root.position,pos)-distance(b.root.position,pos))[0];
        if(prey){beast.preyTarget=prey;beast.state='hunting';const d=distance(prey.root.position,pos);if(d<species.range*.88){faceBeast(prey.root.position,dt*3,injury);if(beast.attackDelay<=0&&beast.state!=='staggered')beginAttack(injury,d,null,prey);return 0;}return moveBeast(prey.root.position,species.chase*1.1,dt,injury);}
        if(species.model){const local=fauna.animals.filter(a=>a.alive&&a.def.motion!=='fly'&&(species.amphibious||!V.wetGround(a.root.position.x,a.root.position.z))&&distance(a.root.position,pos)<32).sort((a,b)=>distance(a.root.position,pos)-distance(b.root.position,pos))[0];if(local){beast.state='hunting';const d=distance(local.root.position,pos);if(d<species.range*.86&&(!species.marineDepth||Math.abs(local.root.position.y-pos.y)<8)){faceBeast(local.root.position,dt*3,injury);if(beast.attackDelay<=0&&beast.state!=='staggered')beginAttack(injury,d,null,local);return 0;}return moveBeast(local.root.position,species.chase,dt,injury);}}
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
  function petBreedingReady(animal){return owned(animal)&&petAlive(animal)&&!young(animal)&&animal.tame.command==='stay'&&animal!==ridingBeast&&petHunger(animal)<45&&animal.hp>(animal.species?animal.maxHp:petHealthLimit(animal))*.55&&(animal.species?animal.energy>40&&!living(animal.rival)&&!['collapsed','staggered','charging','telegraph'].includes(animal.state):!beasts.some(other=>living(other)&&!owned(other)&&other.species.diet!=='grazer'&&other.hunger>=65&&distance(animal.root.position,other.root.position)<12));}
  function birthPet(mother,position,plan){let child;if(mother.species){const same=beasts.filter(a=>a.species===mother.species);child=createCreature(mother.species,{sex:plan.sex,maturity:0,mother,slot:Math.max(...same.map(a=>a.slot))+1,position});}else{child=V.buildPrey(world.world,position,mother.root.rotation.y);Object.assign(child,{sex:plan.sex,maturity:0,breedCooldown:BREED_COOLDOWN,gestation:null});child.root.scale.setScalar(ageScale(0));child.hp=petHealthLimit(child);world.wildlife.push(child);createTameVisual(child);}inheritNewborn(child,plan);return child;}
  function updatePetBreeding(creature,dt){const members=(creature.species?beasts.filter(a=>a.species===creature.species):world.wildlife).filter(a=>owned(a)&&petAlive(a)),limit=creature.species?populationLimit[petRole(creature.species.id)]:12;
    if(creature.gestation!==null){const plan=creature.tame.offspring||inheritPetGenes(creature,null);creature.tame.offspring=plan;creature.gestation=Math.max(0,creature.gestation-dt);if(creature.gestation>0||!petBreedingReady(creature))return;const position=birthPosition(creature);if(!position)return;const child=birthPet(creature,position,plan);creature.gestation=null;creature.tame.offspring=null;creature.breedCooldown=BREED_COOLDOWN;setPetHunger(creature,Math.min(100,petHunger(creature)+10));say(`${animalName(creature)}诞下${animalName(child)}${plan.family.mutation?' · '+petGeneNames[plan.family.mutation]+'变异':''}`,3);return;}
    if(creature.breedCooldown>0||!petBreedingReady(creature)||members.length+members.filter(other=>other.gestation!==null).length>=limit)return;const partner=members.filter(a=>a.sex==='male'&&a.breedCooldown<=0&&petBreedingReady(a)&&distance(creature.root.position,a.root.position)<15).sort((a,b)=>distance(creature.root.position,a.root.position)-distance(creature.root.position,b.root.position))[0];if(partner){creature.tame.offspring=inheritPetGenes(creature,partner);creature.gestation=GESTATION_SECONDS;partner.breedCooldown=BREED_COOLDOWN;}}
  function safeParent(creature){return !young(creature)&&creature.hp>creature.maxHp*.55&&creature.hunger<65&&creature.energy>48&&['roaming','herding','resting','returning','feeding'].includes(creature.state)&&creature.playerAggro<=0&&!living(creature.rival)&&!creature.guarding&&!populationThreat(creature)&&(underRoof()||distance(creature.root.position,hunter.root.position)>15);}
  function birthPosition(mother){for(let i=0;i<12;i++){const a=i*PI/6+mother.root.rotation.y,pos=mother.root.position.clone().add(v3(Math.sin(a)*8,0,Math.cos(a)*8));const border=V.currentTerrainVersion()>=3?V.EXTENT-10:130;if(Math.abs(pos.x)>border||Math.abs(pos.z)>border||(mother.species?.mobility==='dive'?V.waterDepth(pos.x,pos.z)<4:!mother.species?.amphibious&&height(pos.x,pos.z)<2)||beasts.some(other=>living(other)&&distance(pos,other.root.position)<6))continue;return mother.species?creaturePosition(mother.species,pos.x,pos.z,Boolean(mother.species.marineDepth)):ground(pos.x,pos.z);}return null;}
  function updatePopulation(dt){for(const creature of [...beasts]){if(!living(creature)||weather.wintering(creature)||creature.species.territory!==undefined&&!owned(creature)&&!V.isChunkActive(world,creature.root.position.x,creature.root.position.z))continue;
    if(young(creature)){const oldMax=creature.maxHp;creature.maturity=Math.min(1,creature.maturity+dt/GROW_SECONDS*(creature.hunger>80?.35:1));creature.root.scale.setScalar(ageScale(creature.maturity));applyPetHealth(creature,oldMax);continue;}
    creature.breedCooldown=Math.max(0,creature.breedCooldown-dt);if(creature.sex!=='female')continue;
    if(owned(creature)){updatePetBreeding(creature,dt);continue;}
    const members=population(creature.species),atHabitat=distance(creature.root.position,ground(...creature.species.rest))<35;
    if(creature.gestation!==null){creature.gestation=Math.max(0,creature.gestation-dt);if(creature.gestation>0||!atHabitat||!safeParent(creature))continue;const position=birthPosition(creature);if(!position)continue;
      const slot=Math.max(...members.map(other=>other.slot))+1;createCreature(creature.species,{sex:nextCreatureId%2?'male':'female',maturity:0,mother:creature,slot,position});creature.gestation=null;creature.breedCooldown=BREED_COOLDOWN;creature.hunger=Math.min(100,creature.hunger+10);continue;}
    if(creature.breedCooldown>0||!atHabitat||!safeParent(creature)||members.length+members.filter(other=>other.gestation!==null).length>=populationLimit[petRole(creature.species.id)])continue;
    if(members.some(other=>other.sex==='male'&&safeParent(other)&&distance(creature.root.position,other.root.position)<23))creature.gestation=GESTATION_SECONDS;
  }for(const prey of [...world.wildlife]){if(!owned(prey)||!prey.alive)continue;if(young(prey)){const oldMax=petHealthLimit(prey);prey.maturity=Math.min(1,prey.maturity+dt/GROW_SECONDS*(petHunger(prey)>80?.35:1));prey.root.scale.setScalar(ageScale(prey.maturity));applyPetHealth(prey,oldMax);continue;}prey.breedCooldown=Math.max(0,prey.breedCooldown-dt);if(prey.sex==='female')updatePetBreeding(prey,dt);}}
  // 冬眠生物仍然处于世界及种群中，受到实际攻击或惊扰会恢复普通生态状态。
  function updateWinterBeast(dt,injury){const animal=beast;if(!Object.hasOwn(weather.winterThresholds,animal.species.id))return null;
    const pos=animal.root.position,pet=owned(animal),rest=pet?pos:restPoint(animal),winter=winterAt(animal.species.id,rest),ready=weather.winterReady(animal,winter,dt);
    const sleeping=animal.state==='hibernating',playerNear=!pet&&!underRoof()&&pos.distanceTo(hunter.root.position)<(sleeping?4.5:10);
    const danger=playerNear||mountedHere()||ridingBeast===animal||animal.playerAggro>0||living(animal.retaliate)&&distance(pos,animal.retaliate.root.position)<16||beasts.some(other=>other!==animal&&living(other)&&(!pet||!owned(other))&&!sameSpecies(animal,other)&&other.state!=='hibernating'&&distance(pos,other.root.position)<10);
    const allowed=(!pet||animal.tame.command==='stay')&&animal.hunger<88&&!danger&&injury.disabled<2&&!animal.retreating;
    if(sleeping){if(winter.stay&&allowed)return 0;weather.wakeWinter(animal);animal.state='roaming';animal.attackDelay=Math.max(animal.attackDelay,1.2);if(pet)animal.tame.workStatus='已苏醒';return null;}
    const peaceful=['roaming','herding','resting','returning','wintering','feeding','foraging'].includes(animal.state);
    if(!ready||!allowed||!peaceful||animal.hunger>=75){if(animal.state==='wintering'){weather.wakeWinter(animal);animal.state='roaming';}return null;}
    releaseFood(animal);animal.preyTarget=animal.attackTarget=animal.attackPrey=animal.attackFauna=animal.rival=null;animal.guarding=null;animal.ring.visible=animal.zone.visible=false;
    if(!pet&&distance(pos,rest)>4){animal.state='wintering';return moveBeast(rest,animal.species.walk,dt,injury);}
    animal.state='hibernating';animal.restTime=0;if(pet)animal.tame.workStatus='冬眠中';return 0;
  }
  function updateBeast(dt){beast.timer-=dt;beast.attackDelay-=dt;beast.playerAggro=Math.max(0,beast.playerAggro-dt);beast.balanceStrain=Math.max(0,beast.balanceStrain-dt*.07);updateDetachedTail(dt);let moved=0;const injury=injuryProfile();
    if(beast.delivered)return;
    if(!isDead()&&beast.tame.sleep>0&&!owned(beast)){beast.state='sleeping';if(beast.species.mobility)settleMobility(beast,dt);beast.ring.visible=beast.zone.visible=false;animateBeast(dt,false,injury);return;}
    const winterMove=isDead()?null:updateWinterBeast(dt,injury);
    if(isDead()){G.advanceDeathPose(beast,dt);G.poseDeath(beast,beast.torso,1.26,-2.1);}
    else if(winterMove!==null)moved=winterMove;
    else if(beast.state==='collapsed'){if(beast.timer<=0){beast.state='recovery';beast.timer=1.8;beast.attackDelay=2.5;say('巨兽正艰难起身',1.8);}}
    else if(beast.state==='staggered'){if(beast.timer<=0){beast.state='pursuing';beast.attackDelay=1.65;}}
    else if(beast.state==='telegraph'){const target=living(beast.attackTarget)?beast.attackTarget.root.position:beast.attackPrey?beast.attackPrey.root.position:beast.attackFauna?beast.attackFauna.root.position:hunter.root.position;if((beast.species.id!=='rock'||beast.attackTarget||beast.attackPrey)&&(!mountedHere()||beast.attackTarget||beast.attackPrey||beast.attackFauna)&&beast.timer>.40&&(['charge','gore','bite','rush'].includes(attackType())||beast.species.attack?.kind===attackType()&&beast.species.attack.type!=='circle'))faceBeast(target,dt*2.1,injury);
      if(beast.state==='telegraph'){drawWarning();if(beast.timer<=0)resolveAttack(injury);}}
    else if(beast.state==='charging'){moved=updateCharge(dt,injury);}
    else if(beast.state==='recovery'){if(beast.timer<=0)beast.state='pursuing';}
    else if(owned(beast))moved=updateOwnedBeast(dt,injury);
    else if(young(beast))moved=updateYoung(dt,injury);
    else if(beast.retreating||beast.hp<beast.maxHp*.30||injury.disabled>=2){beast.guarding=null;moved=updateRetreat(dt,injury);}
    else{const guard=guardAlert(beast);beast.guarding=guard?.child||null;const previousRival=beast.rival,rival=guard?guard.rival||null:chooseRival(),mounted=mountedHere(),species=beast.species;beast.rival=rival;
      const playerDistance=beastDist(),defenseRange=beast.state==='resting'?(species.diet==='predator'?7:5.5):species.diet==='grazer'?5.5:species.diet==='predator'?(beast.hunger>65?22:8):12;
      const perception=species.mobility==='dive'||weather.protectedAt(beast.root.position)?1:mix(.65,1,weatherAt(beast.root.position).visibility),defending=!underRoof()&&(Boolean(guard&&!guard.rival)||(playerDistance<defenseRange*perception&&distance(hunter.root.position,{x:species.rest[0],z:species.rest[1]})<19&&distance(beast.root.position,{x:species.rest[0],z:species.rest[1]})<32)||(beast.playerAggro>0&&playerDistance<65));
      const target=rival?rival.root.position:hunter.root.position,d=distance(beast.root.position,target),hasEnemy=!!rival||mounted||defending;
      if(!hasEnemy)moved=updatePeaceful(dt,injury);
      else{releaseFood(beast);beast.preyTarget=null;beast.state='pursuing';beast.restTime=0;
        if((mounted&&!rival)||d<species.range+(rival?2.6:0)&&(!species.marineDepth||Math.abs(target.y-beast.root.position.y)<9)){if(beast.attackDelay<=0){if(rival&&species.id!=='croc')faceBeast(target,dt*4,injury);if(beast.state!=='staggered')beginAttack(injury,d,rival);}else if(!mounted||rival)faceBeast(target,dt,injury);}
        else moved=moveBeast(target,species.chase,dt,injury);}}
    if(!isDead()&&beast.species.mobility&&beast!==ridingBeast&&['resting','sleeping','collapsed','feeding'].includes(beast.state))settleMobility(beast,dt);updateNeeds(dt,moved);beast.gait+=dt*(beast.state==='hibernating'?.24:moved>0?3.9*injury.speed:1.05);animateBeast(dt,moved>0,injury);if(moved>0&&!isDead()){beast.trackDelay-=dt;if(beast.trackDelay<=0){beast.trackDelay=.8;leaveTrack();}}}
  function animateBeast(dt,walking,injury=injuryProfile()){
    const moving=walking?1:0,warning=beast.state==='telegraph',down=beast.state==='collapsed',resting=beast.state==='resting'||beast.state==='sleeping'||beast.state==='hibernating',working=owned(beast)&&beast.tame.command==='work'&&!walking&&beast.tame.workDelay>0&&/^(开采|采集|正在凿|已采集)/.test(beast.tame.workStatus),feeding=beast.state==='feeding'||working;
    beast.collapsePose=mix(beast.collapsePose,down?1:0,Math.min(1,dt*(down?5:2.2)));
    beast.restPose=mix(beast.restPose,resting?1:0,Math.min(1,dt*1.8));const foldPose=Math.max(beast.collapsePose,beast.restPose*.78);
    const fullFall=injury.disabled>=2,drop=((fullFall?2.45:1.65)*beast.collapsePose+1.38*beast.restPose)*beast.species.collapseScale;
    const fallRoll=beast.collapseSide*(fullFall?.57:.28)*beast.collapsePose,fallPitch=beast.collapseFront*(fullFall?.23:.16)*beast.collapsePose;
    const fallRotation=new T.Euler(fallPitch,0,fallRoll);
    for(let i=0;i<4;i++){let l=beast.legs[i],phase=beast.gait+((i===1||i===2)?PI:0),limp=injury.legs[i];let swing=Math.sin(phase)*.40*moving*(1-.60*limp),lift=Math.max(0,Math.cos(phase))*.42*moving*(1-.62*limp)+limp*.08*moving;
      if(warning&&((i===0&&beast.slam)||(i<2&&attackType()==='groveSlam'))){swing=-.68;lift=.85;}if(warning&&attackType()==='ridgeLeap'){swing=i<2?-.55:.85;lift=.8;}if(working&&petRole(beast.species.id)==='rock'&&i===0){swing=-Math.sin(beast.tame.workDelay*2)*.55;lift=.4*Math.abs(Math.sin(beast.tame.workDelay*2));}if(isDead()){swing=.84*(i%2? -1:1);lift=.8;}
      if(!isDead()&&foldPose>.001){const folding=beast.brokenLegs[i]?1.30:1.02;swing=mix(swing,(i<2?-1:1)*folding,foldPose);lift=mix(lift,(i<2?1:-1)*(beast.brokenLegs[i]?1.48:1.15),foldPose);}
      l.upper.position.copy(l.hip).applyEuler(fallRotation);l.upper.position.y=Math.max(.85,l.upper.position.y-(isDead()?2.1*G.deathProgress(beast):drop));
      l.upper.rotation.x=mix(l.upper.rotation.x,swing,Math.min(1,dt*7));l.upper.rotation.z=mix(l.upper.rotation.z,isDead()?.73*(i%2?1:-1):(i%2?1:-1)*.18*beast.collapsePose,Math.min(1,dt*7));l.lower.rotation.x=mix(l.lower.rotation.x,lift,Math.min(1,dt*7));}
    if(!isDead()){const limpLean=(injury.legs[0]+injury.legs[2]-injury.legs[1]-injury.legs[3])*.065*moving;
      const sway=injury.tail*(beast.state==='staggered'?.23:walking?.09:.025)*Math.sin(beast.gait*2.7);
      const kind=attackType();beast.torso.position.y=(beast.state==='staggered'?-.55:Math.sin(beast.gait*2)*(walking?.14:.055))-drop;beast.torso.rotation.x=(warning&&(kind==='stomp'||kind==='buck'||kind==='groveSlam'||kind==='ridgeLeap')?-.12:feeding?.13:0)+fallPitch;beast.torso.rotation.z=limpLean+sway*(1-beast.restPose)+(warning&&mountedHere()?Math.sin(beast.gait*10)*(kind==='roll'?.38:.12):0)+fallRoll;
      beast.head.rotation.x=feeding?.71+Math.sin(beast.gait*4)*.07:resting?.44:beast.state==='charging'?.32:warning&&['bite','riverLunge','flameJet'].includes(kind)?.20:warning?-.33:Math.sin(beast.gait)*.05+.25*beast.collapsePose;beast.jaw.rotation.x=feeding?.12+Math.abs(Math.sin(beast.gait*7))*.28:warning?(['bite','riverLunge','flameJet'].includes(kind)?.80:.4):.04+Math.sin(beast.gait)*.03;
      if(!beast.tailSevered)beast.tail.rotation.y=warning&&['tailSweep','sandSting'].includes(kind)?Math.sin(beast.timer*3.6)*.85:Math.sin(beast.gait)*(.23+.28*injury.tail);
      if(beast.species.mobility==='flight'){const flying=beast.root.position.y-flightFloor(beast.root.position.x,beast.root.position.z)>1.2;for(const [i,part] of beast.parts.entries())if(!part.broken)part.node.rotation.z=(i===0?-1:1)*(flying?Math.sin(beast.gait*2.7)*.58:.42);}
      if(beast.species.mobility==='dive'){for(const [i,part] of beast.parts.entries())if(!part.broken)part.node.rotation.z=(i===0?-1:1)*Math.sin(beast.gait*1.8)*.32;if(!beast.tailSevered)beast.tail.rotation.x=Math.sin(beast.gait*1.7)*.23;}
      window.WildvaleHD?.animate(beast,time,walking,injury);
    }}
  const playerFluid=()=>{const p=hunter.root.position;return V.caveFluid(p.x,p.z,p.y);};
  const inWater=()=>{const p=hunter.root.position;if(frozenSurface(p.x,p.z,p.y)&&p.y>-.65)return false;const level=V.waterLevelAt(p.x,p.z,p.y);return level!==null&&p.y<level+.12;};
  const swimming=()=>{const p=hunter.root.position;if(frozenSurface(p.x,p.z,p.y)&&p.y>-.65)return false;const level=V.waterLevelAt(p.x,p.z,p.y);return level!==null&&p.y<level+.20&&level-V.waterBottomAt(p.x,p.z,p.y)>.55;};
  function inputVector(){const x=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),z=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),input=v3(x,0,z);if(controlMode==='mobile')input.add(touchMove);return input.clampLength(0,1);}
  function moveVector(){const input=inputVector();input.x*=-1;return input.applyAxisAngle(UP,yaw);}
  function frozenSurface(x,z,y){return !V.tunnelAt(x,z,y)&&weather.iceAt({x,z},time,timeOfDay)>.78;}
  function groundLevel(x,z,y=hunter.root.position.y){const cavity=V.tunnelAt(x,z,y);if(cavity)return cavity.floor;const ground=height(x,z),floor=factory?.housing.floorAt(x,z,y);return floor!==null&&floor!==undefined?Math.max(floor,ground):frozenSurface(x,z,y)&&y>-.65?Math.max(ground,.18):ground;}
  function tunnelPassable(x,z,y){const radius=.48;for(const [dx,dz] of [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]]){const floor=groundLevel(x+dx,z+dz,y),ceiling=V.tunnelCeiling(x+dx,z+dz,y);if(floor>y+1.05||ceiling<Math.max(y,floor)+2.0)return false;}return true;}
  function startMineRope(direction=1){const pos=hunter.root.position;if(boat.boarded||ropeClimb||attached||ridingBeast)return;if(underRoof()){const target=V.shaftTravel(pos,direction);if(!target){say('此处没有通往该方向的竖井',1.4);return;}ropeClimb={...target,stage:'shaftAlign'};vertical=0;dodge=0;say(direction>0?'沿矿梯上升':'沿矿梯下降',1.4);return;}if(direction<0||V.excavatedDepth(pos.x,pos.z)<5)return;let exit=null;for(let r=8;r<=24&&!exit;r+=2)for(let i=0;i<16&&!exit;i++){const a=i*PI/8,x=pos.x+Math.sin(a)*r,z=pos.z+Math.cos(a)*r;if(Math.abs(x)>V.EXTENT-4||Math.abs(z)>V.EXTENT-4||V.excavatedDepth(x,z)>1.2||V.wetGround(x,z)||world.obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+1))continue;let y=Math.max(pos.y,V.baseHeight(pos.x,pos.z),height(x,z))+2;for(let t=.1;t<1;t+=.1)y=Math.max(y,height(mix(pos.x,x,t),mix(pos.z,z,t))+2);exit={x,z,y,stage:'lift'};}if(!exit){say('附近没有稳固井口',2);return;}ropeClimb=exit;vertical=0;dodge=0;say('正在沿矿绳升井',2);}
  function updateHunter(dt){
    if(boat.boarded){boat.step(moveVector(),dt,boatSurface);placeBoatRider();stamina=Math.min(100,stamina+18*dt);return;}
    tickToolMotion(dt);if((ridingBeast||ropeClimb||attached)&&(jumpFlight||groundedBefore))resetJumpContact();if(ridingBeast){if(!living(ridingBeast)||ridingBeast.state==='collapsed'||ridingBeast.brokenLegs.filter(Boolean).length>=2)dismountPet(false,true);else{placeRider();return;}}const input=inputVector();if(ropeClimb){const pos=hunter.root.position,rope=ropeClimb;if(rope.stage==='shaftAlign'){const target=v3(rope.x,pos.y,rope.z),d=pos.distanceTo(target);if(d<=3*dt+.01){pos.copy(target);rope.stage='shaftLift';}else pos.lerp(target,3*dt/d);}else if(rope.stage==='shaftLift'){const d=rope.y-pos.y;if(Math.abs(d)<=5*dt+.01){teleport(rope.x,rope.z,rope.y);ropeClimb=null;say('到达洞层',1.3);}else pos.y+=Math.sign(d)*5*dt;}else if(rope.stage==='lift'){pos.y=Math.min(rope.y,pos.y+8*dt);if(pos.y>=rope.y-.01)rope.stage='cross';}else{const target=v3(rope.x,pos.y,rope.z),d=pos.distanceTo(target);if(d<=5*dt+.01){teleport(rope.x,rope.z);ropeClimb=null;say('已返回井口',2);}else pos.lerp(target,5*dt/d);}animateHunter(.5,dt,false);return;}if(attached){climbZ=clamp(climbZ+input.z*3.4*dt,beast.tailSevered?-4.45:beast.species.climbMin,beast.species.climbMax);climbAngle=wrap(climbAngle+input.x*1.55*dt);stamina=Math.max(0,stamina-(5.3+input.length()*4.4)*dt*(equipment.harness?.70:1));placeOnBeast();animateHunter(input.length(),dt,false);if(stamina<=0){detach(false);say('耐力耗尽，被巨兽甩落',2.4);}return;}
    const conditions=outdoorWeather(),weatherSpeed=weather.movement(conditions,'land',hunter.root.position,equipment.boots);input.x*=-1;let move=input.applyAxisAngle(UP,yaw),sprint=(keys.has('ShiftLeft')||keys.has('ShiftRight')||controlMode==='mobile'&&touchRunning)&&move.lengthSq()>.1&&stamina>1&&!inWater();stamina=clamp(stamina+(sprint?-12/conditions.recovery:22*conditions.recovery)*dt,0,100);let speed=(inWater()?3:sprint?8.3*(equipment.boots?1.20:1):4.9)*weatherSpeed*(hunger<12?.70:1)*(bodyTemperature<34||bodyTemperature>40?.77:1);if(dodge>0){move=dodgeDir;speed=13*(equipment.boots?1.10:1);}if(cameraMode==='first')hunter.model.rotation.y=yaw;else if(move.lengthSq()>.02)hunter.model.rotation.y=approach(hunter.model.rotation.y,Math.atan2(move.x,move.z),dt*16);
    const pos=hunter.root.position,next=pos.clone().addScaledVector(move,speed*dt);next.x=clamp(next.x,-V.EXTENT+3,V.EXTENT-3);next.z=clamp(next.z,-V.EXTENT+3,V.EXTENT-3);
    const newGround=groundLevel(next.x,next.z),oldGround=groundLevel(pos.x,pos.z),fromCave=playerCave(),toCave=V.tunnelAt(next.x,next.z,pos.y);if(newGround-oldGround>1.1&&pos.y<newGround+.1||(fromCave||toCave)&&!tunnelPassable(next.x,next.z,pos.y)){next.x=pos.x;next.z=pos.z;}
    if(!fromCave||fromCave.openTop)for(const o of world.obstacles){const d=Math.hypot(next.x-o.x,next.z-o.z),r=o.r+.35;if(d<r&&d>.001&&pos.y<height(o.x,o.z)+o.r+1){next.x=o.x+(next.x-o.x)*r/d;next.z=o.z+(next.z-o.z)*r/d;}}
    if(!fromCave||fromCave.openTop)factory.collide(next,pos);
    if(fromCave&&!fromCave.openTop)for(const animal of world.mining.caveAnimals){
      if(!animal.boss||!animal.alive||animal.cavern!==fromCave.natural||Math.abs(animal.root.position.y-pos.y)>2.2)continue;
      const center=animal.root.position,r=animal.boss.radius*.86+.30,d=distance(next,center);
      // 巨兽躯干阻挡猎人向身体内部移动，但被冲撞贴近后仍能向外逃离。
      if(d<r&&d<distance(pos,center)&&d>.001){const x=center.x+(next.x-center.x)*r/d,z=center.z+(next.z-center.z)*r/d;if(tunnelPassable(x,z,pos.y)){next.x=x;next.z=z;}else{next.x=pos.x;next.z=pos.z;}}
    }
    for(const creature of beasts){if(!living(creature)||distance(creature.root.position,pos)>=12)continue;creature.root.updateMatrixWorld(true);for(const leg of creature.legs){const foot=point(leg.foot),d=distance(next,foot),r=.35+.67*creature.root.scale.x;if(d<r&&d>.001&&Math.abs(pos.y-foot.y)<1.8){next.x=foot.x+(next.x-foot.x)*r/d;next.z=foot.z+(next.z-foot.z)*r/d;}}}
    const water=frozenSurface(next.x,next.z,pos.y)&&pos.y>-.65?null:V.waterLevelAt(next.x,next.z,pos.y),floor=water!==null&&pos.y<=water+.20?V.waterBottomAt(next.x,next.z,pos.y):groundLevel(next.x,next.z),ceiling=V.tunnelCeiling(next.x,next.z,pos.y)-2.0;
    // 游泳时可以保持当前深度，主动上浮或下潜。浅水区继续按水底地形行走。
    if(water!==null&&water-floor>.55&&pos.y<=water+.20){const ascend=(keys.has('Space')?1:0)-(keys.has('KeyC')?1:0)+touchVertical;vertical=mix(vertical,clamp(ascend,-1,1)*3.1,1-Math.exp(-dt*9));next.y=Math.min(water+.025,pos.y+vertical*dt);if(next.y>=water+.024)vertical=Math.min(0,vertical);}
    else{vertical-=18*dt;next.y=pos.y+vertical*dt;if(water!==null&&water-floor>.55&&pos.y>water+.20&&next.y<water+.025){next.y=water+.025;vertical=0;}}
    if(next.y>ceiling){next.y=ceiling;vertical=Math.min(0,vertical);}const landed=next.y<=floor+.025,impactSpeed=Math.max(0,-vertical);if(landed){next.y=floor+.025;vertical=0;}updateJumpContact(next,floor,landed,impactSpeed,dt);const travelled=Math.hypot(next.x-pos.x,next.z-pos.z);hunter.root.position.copy(next);lavaBurnCooldown-=dt;if(playerFluid()==='lava'&&lavaBurnCooldown<=0){lavaBurnCooldown=1;hurt(12);say('熔岩灼伤',1.3);}animateHunter(move.length(),dt,sprint,travelled);}
  function animateHunter(move,dt,sprint,travelled=null){walkCycle+=dt*(sprint?15:10);const stride=Math.sin(walkCycle)*move*(sprint?.99:.66),phase=attackAnimation>0?clamp(1-attackAnimation/.34,0,1):0,arc=Math.sin(phase*PI),sweep=Math.sin(phase*PI*2);hunter.ll.rotation.set(stride,0,attached?.36:0);hunter.rl.rotation.set(-stride,0,attached?-.36:0);hunter.la.rotation.set(attached?-PI/2+stride*.5:-stride*.65,0,attached?.55:.13);
    const armX=attached?-1.25:miningActive()?-.3:-.18,armZ=attached?-.34:-.18;
    if(firearms[tool]&&!attached){hunter.ra.rotation.set(-.85-.22*arc,0,-.08);hunter[tool].rotation.x=.85-pitch*.65;hunter.la.rotation.set(tool!=='pistol'?-.85:-stride*.3,tool!=='pistol'?.2:0,.13);hunter.model.rotation.y=yaw;}
    else if(tool==='spear'&&!attached)hunter.ra.rotation.set(-.48-.9*arc,0,-.17);
    else if(swingPick()&&!attached&&firstPersonAction?.tool===tool){const progress=clamp(firstPersonAction.elapsed/firstPersonAction.duration,0,1),contact=WildvaleTools.impactFraction(tool),raise=contact*.65,upward=firstPersonAction.kind==='verticalUp';const swing=progress<raise?mix(-.30,-2.35,progress/raise):progress<contact?mix(-2.35,upward?-1.85:-.32,(progress-raise)/(contact-raise)):mix(upward?-1.85:-.32,-.30,(progress-contact)/(1-contact));hunter.ra.rotation.set(swing,.12*Math.sin(progress*PI),-.21-.25*Math.sin(progress*PI));hunter.la.rotation.set(swing*.68,0,.28);}
    else if((axes[tool]||tool==='hand'&&firstPersonAction?.kind==='tree')&&!attached)hunter.ra.rotation.set(-.30+stride*.18-1.72*arc,-.45*sweep,-.16-.29*arc);
    else hunter.ra.rotation.set(armX+stride*.22-(attached?.85:1.5)*arc,-(miningActive()?.35:1.05)*sweep,armZ-.48*arc);
    hunter.cape.rotation.set(.2+move*.24,0,Math.sin(walkCycle*.5)*move*.1);hunter.model.position.y=move*Math.abs(Math.sin(walkCycle))*.055;
    // 高清人体步态根据真实位移推进，撞到障碍或松开摇杆时平滑回到站姿。
    const mode=attached?'climb':ropeClimb?'rope':ridingBeast?'ride':inWater()?'swim':hunter.root.position.y-groundLevel(hunter.root.position.x,hunter.root.position.z)>.18||vertical>1?'air':'ground';
    const distanceMoved=travelled??move*dt*(sprint?8.3:4.9),desired=travelled===null?clamp(move,0,1):clamp(distanceMoved/Math.max(.001,dt*(sprint?6.4:4.1)),0,1);
    const motion=hunter.motion ||= {phase:0,move:0};motion.move=mix(motion.move,desired,clamp(dt*13,0,1));
    motion.phase=(motion.phase+(mode==='ground'?distanceMoved/(sprint?2.55:1.75)*PI*2:dt*(sprint?15:10)*move))%(PI*2);
    Object.assign(motion,{mode,sprint:Boolean(sprint),aiming:Boolean(firearms[tool])&&!attached,attacking:attackAnimation>0,armBaseX:miningActive()||axes[tool]?-.30:tool==='spear'?-.48:-.18});
  }
  // 船只只在无冰的地表水域航行，允许停靠浅滩，但不能切入陆地。
  function boatSurface(x,z,navigating=false){
    const depth=V.waterDepth(x,z);
    if(depth<=0)return null;
    const sea=V.marineAt(x,z),minimum=sea ? .001 : navigating ? .16 : .025;
    if(depth<minimum||navigating&&!sea&&weather.iceAt({x,z},time,timeOfDay)>.78)return null;
    const level=V.waterLevelAt(x,z,1);
    return level===null?null:level+Math.max(0,.11-depth);
  }

  function handleWoodenBoat(){
    const pos=hunter.root.position;
    if(!canPocketCraft()||underRoof())return false;
    if(boat.position){
      if(!boat.near(pos)){refreshWorkshop('靠近木船后才能收船');return false;}
      boat.pack();
      refreshWorkshop('已收起木船');saveWorld();return true;
    }
    const site=WildvaleBoat.launchSite(pos,yaw,boatSurface);
    if(!site||Math.abs(pos.y-site.level)>1.6){refreshWorkshop('请靠近开阔、未结冰的水边放船');return false;}
    boat.place(world.world,site.x,site.level,site.z,site.heading);
    setMenu('play');say('木船已下水',1.5);saveWorld();return true;
  }


  const boatHullText=()=>`船体 ${boat.hull}/${WildvaleBoat.maxHull}`;
  const canReachBoatForRepair=()=>!attached&&!ridingBeast&&!ropeClimb&&
    (!boat.position||boat.boarded||!underRoof()&&boat.near(hunter.root.position));

  function refreshBoatRepair(){
    const status=$('boatHullStatus'),button=$('repairWoodenBoat');
    const damaged=boat.crafted&&boat.hull<WildvaleBoat.maxHull;
    show('boatHullStatus',boat.crafted);show('repairWoodenBoat',damaged);
    status.textContent=boat.crafted?boatHullText():'';
    button.disabled=!damaged||!canReachBoatForRepair()||materials.wood<1;
    button.textContent='修补 · 1 木材';
    button.title=!canReachBoatForRepair()?'靠近木船后修补':materials.wood<1?'需要 1 个木材':`恢复 ${WildvaleBoat.repairAmount} 点船体`;
  }

  function repairWoodenBoat(){
    if(menu!=='workshop'||!boat.crafted||boat.hull===WildvaleBoat.maxHull||!canReachBoatForRepair()||materials.wood<1)return;
    materials.wood--;
    boat.repair();
    refreshWorkshop(`已修补 · ${boatHullText()}`);updateHud();saveWorld();
  }

  function hitBoat(amount,species){
    if(!boat.boarded||!boat.position)return;
    const lost=Math.min(boat.hull,amount);
    boat.damage(amount);
    shake=Math.max(shake,.25);
    if(boat.hull===0){
      leaveBoat(true);
      say(`木船被${species}撞沉了，游向岸边`,3);
    }else{
      say(`${species}咬伤木船 −${lost} · ${boatHullText()}`,2);
    }
    // 让本帧的鱼类攻击状态一起保存，避免重载时重复结算这一口。
    lastSavedAt=-Infinity;
  }

  function canBoardBoat(){
    return boat.near(hunter.root.position)&&!attached&&!ridingBeast&&!ropeClimb&&!underRoof();
  }

  function placeBoatRider(){
    const pos=boat.position,stroke=Math.sin(boat.phase)*Math.min(.45,boat.speed*.11);
    hunter.root.position.set(pos.x,pos.y+.34,pos.z);
    hunter.model.position.y=-.69;
    hunter.model.rotation.set(0,boat.heading,0);
    hunter.ll.rotation.set(-1.22,0,.15);hunter.rl.rotation.set(-1.22,0,-.15);
    hunter.la.rotation.set(-1.1+stroke,0,.43);hunter.ra.rotation.set(-1.1-stroke,0,-.43);
    hunter.motion={mode:'ride',phase:boat.phase,move:Math.min(1,boat.speed/6.8)};
  }

  function boardBoat(){
    boat.boarded=true;boat.speed=0;
    yaw=boat.heading;vertical=dodge=0;attackCooldown=attackAnimation=0;firstPersonAction=null;
    resetJumpContact();placeBoatRider();updateCamera(1,true);updateHud();saveWorld();
  }

  function leaveBoat(sinking=false){
    const {x,y,z}=boat.position;
    let landing=null;
    if(!sinking)for(const radius of [1.3,2,2.7,3.15]){
      for(let i=0;i<8;i++){
        const direction=boat.heading+Math.PI/2+i*Math.PI/4,lx=x+Math.sin(direction)*radius,lz=z+Math.cos(direction)*radius;
        if(Math.abs(lx)>V.EXTENT-3||Math.abs(lz)>V.EXTENT-3)continue;
        const floor=height(lx,lz),frozen=frozenSurface(lx,lz,y);
        if((!V.wetGround(lx,lz)||frozen)&&floor<=y+1.35&&floor>=y-2&&!world.obstacles.some(o=>Math.hypot(lx-o.x,lz-o.z)<o.r+.35)){
          landing=[lx,lz,(frozen?y:floor)+.04];
          break;
        }
      }
      if(landing)break;
    }
    if(!landing){
      const dx=Math.cos(boat.heading)*1.25,dz=-Math.sin(boat.heading)*1.25;
      const side=V.wetGround(x+dx,z+dz)?1:-1;
      landing=[clamp(x+dx*side,-V.EXTENT+3,V.EXTENT-3),clamp(z+dz*side,-V.EXTENT+3,V.EXTENT-3),y-.11];
    }
    if(sinking)boat.clear();
    else{boat.boarded=false;boat.speed=0;boat.pose();}
    teleport(...landing);animateHunter(0,0,false);updateCamera(1,true);updateHud();
    if(!sinking)saveWorld();
  }

  function jump(){if(boat.boarded){leaveBoat();return;}if(ridingBeast){if(!ridingBeast.species.mobility)dismountPet(true);return;}if(ropeClimb)return;if(attached){detach(true);return;}const pos=hunter.root.position;if(!jumpFlight&&vertical<=.1&&pos.y<=groundLevel(pos.x,pos.z)+.12&&!inWater()){vertical=6.1;jumpFlight={explicit:true,time:0,peak:0};window.WildvaleHD?.cancelFootsteps?.();jumpContact('takeoff',pos);}}
  function startDodge(){if(boat.boarded||ignition||ropeClimb||attached||ridingBeast||dodge>0||stamina<20||inWater())return;const move=moveVector();dodgeDir=move.lengthSq()>.01?move:v3(Math.sin(hunter.model.rotation.y),0,Math.cos(hunter.model.rotation.y));dodge=.42;stamina-=20;sound(130,.08,.05);}
  function keepCameraInsideCave(eye,feet,cell){
    // 为岩壁浮雕和镜头近裁面留出距离，贴墙时只缩回受阻的方向。
    const spread=Math.tan(T.MathUtils.degToRad(camera.fov/2)),margin=Math.min(.90,.32+camera.near*Math.hypot(1,spread,spread*camera.aspect));
    const ceiling=V.tunnelCeiling(feet.x,feet.z,feet.y),bottom=cell.floor+margin,top=ceiling-margin;
    eye.y=bottom<=top?clamp(eye.y,bottom,top):(cell.floor+ceiling)*.5;
    const {x,z,cx,cz}=V.cellBounds(cell.id),insideX=clamp(eye.x,x+margin,2*cx-x-margin),insideZ=clamp(eye.z,z+margin,2*cz-z-margin);
    if(insideX===eye.x&&insideZ===eye.z)return;
    const fits=(px,pz)=>{
      for(const dx of [-margin,0,margin])for(const dz of [-margin,0,margin]){
        const sx=px+dx,sz=pz+dz;
        if(V.walkFloor(sx,sz,eye.y)>eye.y-margin+.001||V.tunnelCeiling(sx,sz,eye.y)<eye.y+margin-.001)return false;
      }
      return true;
    };
    if(fits(eye.x,eye.z))return;
    const slideX=fits(insideX,eye.z),slideZ=fits(eye.x,insideZ);
    if(slideX&&(!slideZ||Math.abs(insideX-eye.x)<=Math.abs(insideZ-eye.z)))eye.x=insideX;
    else if(slideZ)eye.z=insideZ;
    else{eye.x=insideX;eye.z=insideZ;}
  }
  function updateCamera(dt,instant=false){const pos=hunter.root.position;V.updateChunks(world,pos);const cavity=playerCave(),covered=underRoof(),deepShaft=!attached&&V.excavatedDepth(pos.x,pos.z)>12&&pos.y<V.baseHeight(pos.x,pos.z)-6,light=world.mining.caveLight;light.visible=Boolean(covered||deepShaft);light.color.setHex(cavity?.natural===undefined?0xffd5a0:V.caveBiomes[world.mining.caverns[cavity.natural].kind].light);const lamp=wornMineLamp();light.intensity=lamp==='fluoriteLamp'?24:lamp?15:9;light.distance=lamp==='fluoriteLamp'?22:lamp?15:8;light.position.copy(pos).y+=1.55;
    if(ridingBeast?.species.mobility==='dive'&&V.marineAt(pos.x,pos.z)&&pos.y<-10){light.visible=true;light.color.setHex(0x9cd9ef);light.intensity=18;light.distance=26;}
    // 窄隧道自动切换第一人称，眼睛位置仍需避开近处岩壁和低洞顶。
    const firstPerson=cameraMode==='first'||covered||deepShaft||indoors();
    updateTorch(light,firstPerson);
    if(firstPerson){const angle=clamp(pitch,-1.22,1.22),dir=v3(Math.sin(yaw)*Math.cos(angle),-Math.sin(angle),Math.cos(yaw)*Math.cos(angle));camera.position.copy(pos).y+=boat.boarded ? 1.02 : 1.59;if(cavity&&(covered||deepShaft))keepCameraInsideCave(camera.position,pos,cavity);cameraTarget.copy(camera.position).addScaledVector(dir,3);camera.lookAt(cameraTarget);hunter.model.visible=false;viewTools.visible=!boat.boarded&&!tabletStowedTool&&!ignition&&(!ridingBeast||tool==='sleepBow');const model=viewTools.getObjectByName(modelKey(tool));for(const child of viewTools.children)child.visible=child===model;model.scale.setScalar(tool==='pick'&&equipment.pick?.54:.50);WildvaleTools.poseInView(model,viewTools,tool,hunter.motion,firstPersonAction,time,activeOffhand());return;}
    hunter.model.visible=true;viewTools.visible=false;const mining=miningActive()&&!attached,aiming=Boolean(firearms[tool])&&!attached,focus=pos.clone().add(v3(0,ridingBeast?-2.2:attached?1:mining?.85:aiming?1.6:1.45,0)),dist=ridingBeast?Math.max(zoom,ridingBeast.species.mobility?18:15):attached?Math.max(zoom,8.4):mining?Math.min(zoom,5.8):aiming?Math.min(zoom,4.8):zoom,viewPitch=ridingBeast?clamp(pitch+.35,.38,1.05):mining&&pitch>=.72?Math.max(pitch,1.19):pitch;
    const dir=v3(Math.sin(yaw)*Math.cos(viewPitch),-Math.sin(viewPitch),Math.cos(yaw)*Math.cos(viewPitch)),right=v3(-Math.cos(yaw),0,Math.sin(yaw));
    if(aiming)focus.addScaledVector(right,.78);
    const desired=focus.clone().addScaledVector(dir,-dist).addScaledVector(right,aiming?0:.48);desired.y=Math.max(desired.y,height(desired.x,desired.z)+.6);
    if(ridingBeast?.species.mobility==='dive'&&pos.y<.15){
      // 湖岸附近缩短追随镜头，保证潜水时镜头不会跃上岸或穿入湖底。
      const trailing=desired.clone(),views=[trailing.clone().addScaledVector(right,6),trailing.clone().addScaledVector(right,-6),focus.clone().addScaledVector(right,11).addScaledVector(dir,-6),focus.clone().addScaledVector(right,-11).addScaledVector(dir,-6),focus.clone().addScaledVector(right,7),focus.clone().addScaledVector(right,-7),trailing,focus.clone().lerp(trailing,.5),focus];
      for(const candidate of views){const bed=height(candidate.x,candidate.z);if(V.wetGround(candidate.x,candidate.z)&&bed<-.9){candidate.y=clamp(Math.min(candidate.y,pos.y+2.5),bed+.8,.05);desired.copy(candidate);break;}}
    }
    const look=aiming?focus.clone().addScaledVector(dir,12):focus;
    if(instant){camera.position.copy(desired);cameraTarget.copy(look);}else{const t=1-Math.exp(-dt*13);camera.position.lerp(desired,t);cameraTarget.lerp(look,t);}
    shake=Math.max(0,shake-dt*1.7);camera.position.add(v3((Math.random()-.5)*shake*.12,(Math.random()-.5)*shake*.12,0));if(V.excavatedDepth(hunter.root.position.x,hunter.root.position.z)>.1)camera.position.y=Math.max(camera.position.y,height(camera.position.x,camera.position.z)+.45);camera.lookAt(cameraTarget);}
  function prompt(){
    if(boat.boarded)return controlMode==='desktop'?actionLabel('KeyE')+'　下船':'下船';
    if(canBoardBoat())return controlMode==='desktop'?actionLabel('KeyE')+'　登船':'登船';
    const door=nearbyHouseDoor();if(door)return (controlMode==='desktop'?actionLabel('KeyE')+'　':'')+(door.edge.open?'关门':'开门');
    const placed=placedLightTarget();if(placed)return `E　取回${recipes[placed.kind].name} · ${Math.ceil(placed.remaining/durabilityMax[placed.kind]*100)}%`+(controlMode==='desktop'?' · '+actionLabel('KeyJ')+' 补燃':'');if(tool==='buildHammer'){const target=demolitionTarget();if(target)return `左键　拆除${target.name} · 返还50%`;}const marine=nearbyMarineResource();if(marine)return 'E　采集'+petCargoNames[marine.type];if(ridingBeast)return ridingBeast.species.mobility?'':'左键　兽击 · 互动下鞍';if(ropeClimb)return ropeClimb.stage.startsWith('shaft')?'通过竖井':'返回井口';if(attached)return '左键　割伤 · 空格跃下';if(underRoof()){const carcass=nearbyCaveAnimal(2.8,false);if(carcass)return `E　采集${carcass.name}`;if(!miningActive())return nearbyCaveAnimal(2.8)?(firearms[tool]?'左键　射击洞穴生物':'左键　攻击洞穴生物'):'';return miningPrompt();}const drop=nearbyTail();if(drop)return `E　采集${drop.label}`;const corpse=nearbyCarcass();if(corpse)return `E　采集${corpse.species.name}战利品`;const looseStone=V.nearbyBoulderDrop(world,hunter.root.position);if(looseStone)return `${controlMode==='desktop'?actionLabel('KeyE')+'　':''}拾取${petCargoNames[looseStone.row[2]]} ×${looseStone.row[3]}`;const forestryItem=V.nearbyForestResource(world,hunter.root.position);if(forestryItem)return 'E　采集'+(forestryItem.tree?'倒木':petCargoNames[forestryItem.type]);if(nearbyWorkbench(2.7)&&atWorkshop())return 'E　工作台';if(factory.nearby(hunter.root.position))return 'E　工厂';if(nearCamp())return pendingHunts().length?'E　交付 / 制作':'E　背包';const wildCarcass=fauna.carcass(hunter.root.position);if(wildCarcass)return 'E　采集'+wildCarcass.def.name;const petTarget=nearbyTameTarget(true);if(petTarget)return `E　${owned(petTarget)?'管理宠物':'驯养'}${animalName(petTarget)}`;if(nearbyMeat())return 'E　采集山羚肉';const tree=V.nearbyTree(world,hunter.root.position);if(treeTarget())return '左键　'+(tool==='hand'?'徒手砸树':'砍伐树木')+' '+(tree.state?.damage||0)+' / 12';if(miningActive())return miningPrompt();if(firearms[tool]&&beastDist()<firearms[tool].range)return tool==='sleepBow'?'左键　发射眠羽矢':'左键　瞄准射击';if(beast.state==='collapsed'&&beastDist()<8)return '左键　攻击倒地巨兽';if(canClimb())return `E　攀登${beast.species.name}`;for(const h of world.herbs)if(!h.taken&&distance(hunter.root.position,h.point)<2.4)return 'E　采集夕霞草';if(nearbyForage())return 'E　采集草饲料';if(tree)return '斧头/空手砍树';const wild=fauna.nearby(hunter.root.position,3.2);return wild?wild.def.name:'';}
  function updateTouchHud(){if(controlMode!=='mobile'||menu!=='play')return;const torchButton=$('touchTorch'),lanternButton=$('touchLantern');show('touchTorch',equipment.torch);show('touchLantern',equipment.lantern);show('touchPlaceLight',!!heldLightKind()&&!ignition&&!attached&&!ridingBeast);show('touchRefuelLight',!!refillTarget()&&!ignition&&!attached);torchButton.textContent=ignition?'生火':torchLit?'火把':'点火';torchButton.setAttribute('aria-pressed',String(torchLit));lanternButton.setAttribute('aria-pressed',String(lanternLit));updateTouchArt();const pos=hunter.root.position,covered=underRoof(),shaft=covered||V.excavatedDepth(pos.x,pos.z)>=5;$('touchAttack').textContent=ridingBeast?(tool==='sleepBow'?'安眠':'兽击'):attached?'割伤':tool==='buildHammer'?'拆除':tool==='hand'&&treeTarget()?'砸树':miningActive()?'挖掘':firearms[tool]?'射击':tool==='spear'?'突刺':tool==='steamHammer'?'重击':axes[tool]?'砍树':'挥刀';$('touchTool').textContent=toolDisplayName(nextTool());$('touchJump').textContent=boat.boarded?'下船':ridingBeast?'下鞍':attached?'跃下':'跳跃';const door=nearbyHouseDoor();$('touchInteract').textContent=boat.boarded?'下船':canBoardBoat()?'登船':door?(door.edge.open?'关门':'开门'):ridingBeast?(nearbyMarineResource()?'采集':'下鞍'):attached?'脱离':!covered&&V.nearbyBoulderDrop(world,pos)?'拾取':'互动';$('touchMining').textContent=digDirection();show('touchMining',covered&&miningActive()&&!attached&&!ridingBeast&&!boat.boarded);show('touchAttack',!boat.boarded);const mobility=ridingBeast?.species.mobility,freeSwim=!ridingBeast&&swimming();show('touchTool',!boat.boarded&&(!mobility||mobility==='dive'&&equipment.sleepBow));if(mobility==='dive'&&equipment.sleepBow)$('touchTool').textContent=tool==='sleepBow'?'兽击':'安眠弩';show('touchJump',!mobility);show('touchDodge',!mobility&&!boat.boarded);show('touchAscend',freeSwim||!!mobility||!attached&&shaft);show('touchDescend',freeSwim||!!mobility||!attached&&covered);$('touchAscend').textContent=mobility==='dive'||freeSwim?'上浮':mobility==='flight'?'升空':'上升';$('touchDescend').textContent=mobility==='dive'||freeSwim?'下潜':'下降';$('touchRun').textContent=mobility?'加速':'奔跑';show('touchRun',!boat.boarded);const skillPet=quickPetSkillTarget();show('touchPetSkill',!!skillPet);if(skillPet){const tame=skillPet.tame;$('touchPetSkill').textContent=tame.skillTime>0?`兽技 ${Math.ceil(tame.skillTime)}秒`:tame.skillCooldown>0?`冷却 ${Math.ceil(tame.skillCooldown)}秒`:'兽技';$('touchPetSkill').disabled=!!petSkillBlock(skillPet);}const signature=layoutDirection()+layoutElements().filter(el=>!el.classList.contains('hidden')).map(el=>el.id).join(',');if(signature!==layoutSignature)applyTouchLayout();}
  function updateHud(){refreshQuickBar();updateRadiationHud();if($('bodyTemperature')){$('bodyTemperature').textContent=`🌡 ${bodyTemperature.toFixed(1)}℃`;$('hungerStatus').textContent=`🍖 ${Math.ceil(hunger)}%`;$('bodyTemperature').classList.toggle('danger',bodyTemperature<35||bodyTemperature>39.4);$('hungerStatus').classList.toggle('danger',hunger<25);}$('health').style.width=hp+'%';$('stamina').style.width=stamina+'%';$('hpNum').textContent=Math.ceil(hp);$('stNum').textContent=Math.ceil(stamina);$('meds').textContent=medicine;$('trophies').textContent=trophies;WildvaleGearIcons.apply($('hudToolIcon'),boat.boarded?'wood':toolIconKey(tool));if(boat.boarded){$('toolMode').textContent=boatHullText();$('toolMode').title='';}else if(miningActive()){const pos=hunter.root.position,depth=underRoof()?V.miningDepthAt(pos.x,pos.z,pos.y):V.excavatedDepth(pos.x,pos.z),layer=V.miningLayer(depth);$('toolMode').textContent=`${toolDisplayName(tool)} · ${digDirection()} ${depth.toFixed(1)}m · ${layer.name}${playerCave()?.natural!==undefined?' · '+world.mining.caverns[playerCave().natural].name:''}${miningStats().fuel?' · '+(miningStats().fuel==='steam'?'蒸汽 ':'电能 ')+materials[miningStats().fuel]:''}`;$('toolMode').title=`深度 ${depth.toFixed(1)} / ${V.MAX_DIG_DEPTH} 米 · 硬度 ${layer.hardness} · 最低工具 ${layer.tool}`;}else{$('toolMode').textContent=toolDisplayName(tool)+(tool==='captureGun'?` · 捕捉罐 ${materials.captureCell}`:tool==='sleepBow'?` · 眠羽矢 ${materials.sleepDart}`:firearms[tool]?` · 子弹 ${materials.ammo}`:tool==='steamHammer'?` · 蒸汽 ${materials.steam}`:'');$('toolMode').title='';}
    const dir=['N','NW','W','SW','S','SE','E','NE'];$('compass').textContent=dir[(Math.round(yaw/(PI/4))+8*100)%8];$('clock').textContent=String(Math.floor(timeOfDay)).padStart(2,'0')+':'+String(Math.floor(timeOfDay%1*60)).padStart(2,'0');show('boss',!underRoof()&&!isDead()&&(attached||beastDist()<(living(beast.rival)?34:23)));$('bossName').textContent=beast.species.name+(young(beast)?' · 幼崽':'');$('bossBar').style.width=beast.hp/beast.maxHp*100+'%';$('bossHp').textContent=`${Math.ceil(beast.hp)} / ${beast.maxHp}`;
    const activities={sleeping:'安眠',feeding:'进食',hunting:'捕猎',foraging:'觅食',returning:'返回栖息地',wintering:'准备冬眠',hibernating:'冬眠中',fleeing:young(beast)?'避险':'受伤逃离',resting:'休息',roaming:'巡游',herding:'随群',pursuing:'警戒',telegraph:'攻击',charging:'冲锋',collapsed:'倒地',staggered:'失衡',recovery:'恢复'};
    $('activity').textContent=beast.tame.sleep>0?'安眠中':owned(beast)?petCommands[beast.tame.command]:living(beast.guarding)?'护幼':living(beast.rival)?'交战中':activities[beast.state]||'活动中';show('wounds',beast.wounds.length>0);const tameStatus=beast.tame;show('tameStatus',!owned(beast)&&tameStatus.torpor>0);$('tameStatus').textContent=tameStatus.sleep>0?`安眠 ${Math.ceil(tameStatus.sleep)} 秒 · 驯养 ${Math.round(tameStatus.bond)}%`:`安眠程度 ${Math.round(tameStatus.torpor)}%`;const nearbyPet=ridingBeast||[...beasts,...world.wildlife].filter(a=>owned(a)&&petAlive(a)&&petDistance(a)<13).sort((a,b)=>petDistance(a)-petDistance(b))[0];show('petHud',!!nearbyPet);if(nearbyPet)$('petHud').textContent=`${animalName(nearbyPet)} ${Math.ceil(nearbyPet.hp)} HP · ${ridingBeast?(ridingBeast.species.mobility==='flight'?`飞行 · 离地 ${Math.max(0,ridingBeast.root.position.y-flightFloor(ridingBeast.root.position.x,ridingBeast.root.position.z)).toFixed(1)} 米`:ridingBeast.species.mobility==='dive'?`潜水 · 深度 ${Math.max(0,.18-ridingBeast.root.position.y).toFixed(1)} 米`:'骑乘'):petCommands[nearbyPet.tame.command]}${nearbyPet.tame.skillTime>0?' · '+petSkillState(nearbyPet).book.active.name+' '+Math.ceil(nearbyPet.tame.skillTime)+'秒':''}`;
    if(ridingBeast?.species.mobility==='dive'){const q=ridingBeast.root.position,layer=V.marineLayer(q.x,q.z,q.y);if(layer)$('petHud').textContent+=' · '+V.biomes[layer==='shallowSea'&&V.biomeAt(q.x,q.z)==='reef'?'reef':layer].name;}
    const rival=living(beast.rival)&&distance(beast.root.position,beast.rival.root.position)<48?beast.rival:null;show('rivalPanel',!!rival);if(rival){$('rivalName').textContent=`交战对手 · ${rival.species.name}`;$('rivalHp').textContent=`${Math.ceil(rival.hp)} / ${rival.maxHp}`;$('rivalBar').style.width=rival.hp/rival.maxHp*100+'%';}
    $('materialCount').textContent=Object.values(materials).reduce((a,b)=>a+b,0);$('gearCount').textContent=Object.keys(recipes).filter(key=>!recipes[key].machine&&!recipes[key].output&&(key==='woodenBoat'?boat.crafted:equipment[key])).length+'/'+Object.values(recipes).filter(recipe=>!recipe.machine&&!recipe.output).length;
    if(weather.wintering(beast))$('activity').textContent=activities[beast.state];if(nearbyPet?.state==='hibernating')$('petHud').textContent=animalName(nearbyPet)+' · 冬眠中';
    const conditions=weatherAt(hunter.root.position),weatherLabel=$('weatherStatus'),home=indoors(),sheltered=home||underRoof()||weather.protectedAt(hunter.root.position),climate=weather.climate(hunter.root.position,time,timeOfDay),weatherIcons={clear:'sun',cloudy:'cloud',rain:'rain',storm:'rain',fog:'cloud',snow:'snow',blizzard:'snow',dust:'danger',ash:'danger'};const shelterIcon=sheltered&&V.wetGround(hunter.root.position.x,hunter.root.position.z)?'fishScale':'lamp';WildvaleGearIcons.apply(weatherLabel,sheltered?shelterIcon:weatherIcons[conditions.id]);weatherLabel.textContent=sheltered?(home?'屋内':shelterIcon==='fishScale'?'水下':'地下'):`${climate.season} ${Math.round(climate.temperature)}℃${conditions.shelter?' · '+conditions.name:''}`;weatherLabel.dataset.severe=String(!sheltered&&conditions.shelter);weatherLabel.title=sheltered?'环境遮蔽天气影响':conditions.name+(conditions.move<1?' · 行走及耐力受到影响':'');
    const injury=injuryProfile(),effects=[];
    const addInjury=(icon,label,detail)=>effects.push({icon,label,detail});
    if(injury.speed<1){const speed=Math.round(injury.speed*100);addInjury('injuryLeg',`${injury.disabled?`重伤 ${injury.disabled}/4 · `:''}移速 ${speed}%`,`${injury.disabled?`腿部重伤 ${injury.disabled}/4`:'腿部受伤'} · 移速 ${speed}%`);for(let i=0;i<injury.legHits.length;i++)if(injury.legHits[i]>0||beast.brokenLegs[i]){const status=beast.brokenLegs[i]?'重伤':`${Math.min(LEG_BREAK_HITS,injury.legHits[i])}/${LEG_BREAK_HITS}`;addInjury('injuryLeg',`${regionName(i)} ${status}`,`${regionName(i)} · ${status}`);}}
    if(injury.tail>0){const tail=beast.tailSevered?'尾部已断裂':beast.species.tailBreak?`尾伤 ${Math.min(TAIL_BREAK_HITS,injury.tailHits)}/${TAIL_BREAK_HITS}`:'尾伤';addInjury('injuryTail',`${tail} · 转向 ${Math.round(injury.turn*100)}% · 失衡 ${Math.round(beast.balanceStrain*100)}%`,`${tail} · 转向 ${Math.round(injury.turn*100)}% · 失衡 ${Math.round(beast.balanceStrain*100)}%`);}
    for(const part of beast.parts)if(part.broken||injury.partHits[part.key]){const status=part.broken?'已破坏':`${Math.min(part.threshold,injury.partHits[part.key])}/${part.threshold}`;addInjury('injuryPart',`${part.name} ${status}`,`${part.name} · ${status}`);}
    if(injury.head>0)addInjury('injuryHead',`蓄力 +${Math.round((injury.windup-1)*100)}%`,`头伤 · 蓄力延长 ${Math.round((injury.windup-1)*100)}%`);
    if(injury.torso>0)addInjury('injuryTorso',`甩动 ${Math.round(injury.shake*100)}%`,`躯干伤 · 甩动 ${Math.round(injury.shake*100)}%`);
    const injuryPanel=$('injuries'),injuryText=effects.map(effect=>effect.detail).join('\n');if(injuryPanel.dataset.effects!==injuryText){injuryPanel.dataset.effects=injuryText;injuryPanel.replaceChildren();for(const effect of effects){const item=document.createElement('span');item.className='injury-indicator';item.dataset.severity=/断裂|重伤|已破坏/.test(effect.detail)?'severe':'wounded';item.title=effect.detail;item.setAttribute('aria-label',effect.detail);item.append(itemIcon(effect.icon),document.createTextNode(effect.label));injuryPanel.append(item);}}show('injuries',effects.length>0);
    const woundCount=beast.wounds.length,deepCount=beast.wounds.filter(w=>w.hits>=3).length;$('wounds').title=`割伤 ${woundCount} 处 · 深伤 ${deepCount} 处`;$('wounds').textContent=`伤 ${woundCount} · 深 ${deepCount}`;
    $('boss').dataset.activity=beast.state;document.querySelector('.status').dataset.critical=String(hp<=25);
    const down=beast.state==='collapsed',warnings={stomp:'重踏',rush:'突袭',charge:'冲锋',gore:'兽角横扫',bite:'棘背扑咬',tailSweep:'棘背尾扫',buck:'峰角甩头',roll:'棘背翻滚'};
    show('warning',!underRoof()&&(beast.state==='telegraph'||beast.state==='charging'||down)&&beastDist()<22);$('warning').classList.toggle('opportunity',down);$('warning').textContent=down?'巨兽倒地':beast.state==='charging'?'冲锋':attached&&attackType()==='stomp'?'甩动':beast.species.attack?.kind===attackType()?beast.species.attack.name:warnings[attackType()];WildvaleGearIcons.apply($('warning'),down&&!underRoof()?'down':'danger');
    if(underRoof()){const animal=nearbyCaveBoss()||nearbyCaveAnimal(5);if(animal){show('boss',true);$('bossName').textContent=animal.name;$('bossBar').style.width=animal.hp/animal.maxHp*100+'%';$('bossHp').textContent=`${animal.hp} / ${animal.maxHp}`;$('activity').textContent={roaming:'洞穴漫游',fleeing:'逃离',hunting:'追逐',guarding:'警戒',telegraph:animal.boss?.attack.name||'扑咬',recovery:'恢复'}[animal.state]||'活动中';$('boss').dataset.activity=animal.state;show('wounds',false);show('injuries',false);show('rivalPanel',false);const danger=animal.state==='telegraph'&&animal.attackVictim==='player';show('warning',danger);$('warning').classList.remove('opportunity');$('warning').textContent=animal.name+' · '+(animal.boss?.attack.name||'扑咬');}}let text=prompt();const winterAnimal=!underRoof()&&fauna.nearby(hunter.root.position,3.2);if(winterAnimal&&weather.wintering(winterAnimal)&&text===winterAnimal.def.name)text+=' · '+(winterAnimal.state==='hibernating'?'冬眠中':'准备冬眠');const promptIcon=text.startsWith('E')?(text.includes('背包')?'backpack':text.includes('工厂')?'assembler':text.includes('攀登')?'harness':text.includes('宠物')||text.includes('驯养')?'pet':'interact'):text.startsWith('左键')?toolIconKey(tool):null;WildvaleGearIcons.apply($('prompt'),promptIcon);if(controlMode==='mobile')text=text.replace(/^(E|左键)\s*/,'').replace('空格跃下','跃下');else text=text.replace(/^E(?=\s)/,actionLabel('KeyE')).replace(/^左键/,actionLabel('Attack')).replace('空格跃下',actionLabel('Space')+'跃下');if(controlMode==='desktop'&&heldLightKind()&&!ignition&&!attached&&!ridingBeast&&!text.includes('取回'))text+=(text?' · ':'')+actionLabel('KeyG')+' 放置 · '+actionLabel('KeyJ')+' 补燃';$('prompt').textContent=text;show('prompt',!!text);show('toast',toastTimer>0);updateTouchHud();}
  let mapImage,mapImageKey;
  function drawMap(){
    const canvas=$('mapCanvas'),ctx=canvas.getContext('2d'),w=canvas.width,wide=V.currentTerrainVersion()>=3,scale=wide?$('mapScale').value:'world';
    const radius=scale==='local'?180:scale==='region'?1000:V.EXTENT,pos=hunter.root.position;
    const cx=scale==='world'?0:Math.round(pos.x/36)*36,cz=scale==='world'?0:Math.round(pos.z/36)*36;
    const mapX=x=>(cx+radius-x)/(2*radius)*w,mapZ=z=>(cz+radius-z)/(2*radius)*w;
    const visible=(x,z)=>Math.abs(x-cx)<=radius&&Math.abs(z-cz)<=radius;
    const key=`${V.currentSeed()}:${V.currentTerrainVersion()}:${scale}:${cx}:${cz}`;
    if(!mapImage||key!==mapImageKey){
      mapImageKey=key;mapImage=document.createElement('canvas');mapImage.width=mapImage.height=270;const c=mapImage.getContext('2d');
      for(let y=0;y<270;y++)for(let x=0;x<270;x++){
        const wx=cx+(1-x/269*2)*radius,wz=cz+(1-y/269*2)*radius;
        if(Math.abs(wx)>V.EXTENT||Math.abs(wz)>V.EXTENT){c.fillStyle='#25342e';}
        else {const h=height(wx,wz),region=V.biomeAt(wx,wz,h),color=V.wetGround(wx,wz)?new T.Color(V.seaBiomes.includes(region)?V.biomes[region].color:0x52868c):V.terrainColor(wx,wz,h);if(h>2&&h%4<.3&&scale!=='world')color.multiplyScalar(.83);c.fillStyle='#'+color.getHexString();}
        c.fillRect(x,y,1,1);
      }
    }
    $('mapSeed').textContent=seedLabel()+(wide?`　${Math.round(pos.x/2)}，${Math.round(pos.z/2)} 格 · ${Math.round(radius)} 格范围`:'');
    ctx.drawImage(mapImage,0,0,w,w);
    const tunnels=V.captureMining(world).tunnels,natural=V.knownNaturalCells(world),shafts=V.knownShafts(),selected=$('mapDepth').value;
    const filter=record=>{const b=V.cellBounds(record[0]);if(!visible(b.cx,b.cz))return false;if(selected==='all')return true;const d=V.baseHeight(b.cx,b.cz)-record[1],min=Number(selected);return d>=min&&d<min+25;};
    show('shaftLegend',shafts.length>0);show('tunnelLegend',tunnels.length>0);show('naturalLegend',natural.length>0);
    for(const [cells,color] of [[tunnels,'#e8b873'],...V.caveBiomes.map((biome,kind)=>[natural.filter(record=>record[2]===kind),'#'+biome.color.toString(16).padStart(6,'0')])]){
      ctx.fillStyle=color;for(const [id] of cells.filter(filter)){const {cx:x,cz:z}=V.cellBounds(id);ctx.fillRect(mapX(x)-1.5,mapZ(z)-1.5,3,3);}
    }
    ctx.strokeStyle='#f8e1a2';ctx.lineWidth=1.5;
    for(const [id,low,high] of shafts){const b=V.cellBounds(id),surface=V.baseHeight(b.cx,b.cz),min=Number(selected);if(!visible(b.cx,b.cz)||selected!=='all'&&(surface-high>=min+25||surface-low<min))continue;ctx.strokeRect(mapX(b.cx)-3,mapZ(b.cz)-3,6,6);}
    ctx.font='14px Microsoft YaHei';ctx.textBaseline='middle';
    function marker(pos,label,color){if(!visible(pos.x,pos.z))return;const x=mapX(pos.x),y=mapZ(pos.z);ctx.fillStyle=color;ctx.strokeStyle='#26352a';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,6,0,PI*2);ctx.fill();ctx.stroke();ctx.fillStyle='#172a24e5';ctx.fillRect(x+9,y-11,ctx.measureText(label).width+10,22);ctx.fillStyle='#f0e6cb';ctx.fillText(label,x+14,y);}
    if(V.currentTerrainVersion()>=6&&scale==='region')marker(V.oceanShore(pos.x,pos.z),'海岸','#7dc6cf');
    if(boat.position&&visible(boat.position.x,boat.position.z))marker(boat.position,'木船','#8dc9d2');
    for(const habitat of world.habitats)if(habitat.discovered&&visible(habitat.center.x,habitat.center.z)){const p=habitat.center;ctx.fillStyle='#edc98928';ctx.strokeStyle=habitat.species.color;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(mapX(p.x),mapZ(p.z),22/(2*radius)*w,0,PI*2);ctx.fill();ctx.setLineDash([4,5]);ctx.stroke();ctx.setLineDash([]);marker(p,habitat.species.habitat,habitat.species.color);}
    ctx.fillStyle='#eea46b';for(const cell of factory.cells.values())if(cell.structure){const p=factory.physical(cell.x,cell.z);if(visible(p.x,p.z))ctx.fillRect(mapX(p.x)-2,mapZ(p.z)-2,4,4);}for(const tile of factory.housing.tiles.values()){const p=factory.physical(tile.x,tile.z);if(visible(p.x,p.z))ctx.fillRect(mapX(p.x)-2,mapZ(p.z)-2,4,4);}show('factoryLegend',factory.cells.size>0||factory.housing.tiles.size>0);
    for(const animal of [...beasts,...world.wildlife])if(owned(animal)&&petAlive(animal))marker(animal.root.position,animalName(animal),'#8dc9d2');
    if(!world.frontierStart)marker(camp,'营地','#edc989');
    else for(const cell of factory.cells.values())if(cell.structure?.type==='campWorkbench')marker(factory.physical(cell.x,cell.z),'营地','#edc989');
    if(world.ruinsDiscovered)marker(ruins,'断崖石门','#f4efd7');marker(pos,'猎人','#8eeae3');
  }
  function update(dt){updateSurvival(dt);tickLighting(dt);tickPlacedLights(dt);G.advanceReactions(dt);V.advanceForest(world,dt);updateRegionalAttackEffects(dt);updateTameTimers(dt,true);time+=dt;timeOfDay=(timeOfDay+dt*.018)%24;attackCooldown=Math.max(0,attackCooldown-dt);attackAnimation=Math.max(0,attackAnimation-dt);dodge=Math.max(0,dodge-dt);toastTimer=Math.max(0,toastTimer-dt);if(shotLife>0){shotLife=Math.max(0,shotLife-dt);shotTrace.visible=shotLife>0;shotTrace.material.opacity=shotLife/.13;}
    updatePlants(dt);updateWildlife(dt);fauna.update(dt,{player:hunter.root.position,underground:underRoof(),giants:beasts,clock:timeOfDay,hurt,say,dodging:dodge>0||attached||!!ridingBeast,weatherAt,winterAt,occupiedBoat:boat.boarded?boat.position:null,hitBoat});updateCaveAnimals(dt);for(const creature of beasts){if(creature.species.territory!==undefined&&!owned(creature)&&!V.isChunkActive(world,creature.root.position.x,creature.root.position.z))continue;beast=creature;silentEcology=beastDist()>45;const previousShake=shake;updateBeast(dt);if(silentEcology)shake=previousShake;}silentEcology=false;updatePopulation(dt);updateSpecialDrops(dt);beast=selectBeast();updateHunter(dt);if(attackCooldown<=0&&(controlMode==='mobile'&&attackPointer!==null||controlMode==='desktop'&&desktopAttackHeld&&tool==='repeater'))requestToolAttack();discoverHabitats();updateMiningDebris(dt);updateCamera(dt);updateMiningAim();updateHud();}
  function updateSurvival(dt){
    updateRadiation(dt);
    const pos=hunter.root.position,environment=weather.climate(pos,time,timeOfDay),wet=inWater(),rain=outdoorWeather().particle==='rain';
    const fire=nearCamp()||[...factory.cells.values()].some(cell=>cell.structure?.type==='campfire'&&Math.hypot(pos.x-cell.x*4,pos.z-cell.z*4)<5);
    const sheltered=underRoof()||indoors(),ambient=sheltered?mix(environment.temperature,12,.8):environment.temperature;
    const cold=Math.max(0,10-ambient)*(equipment.insulatedSuit?.21:1)*(wet?1.55:rain?1.22:1),hot=Math.max(0,ambient-28)*(rain?.48:1);
    iceCooling=Math.max(0,iceCooling-dt);const target=clamp(37-cold*.23+hot*.23+(fire?Math.min(3,cold*.23):0)-(iceCooling>0?Math.min(4,hot*.24):0),25,45);
    bodyTemperature=mix(bodyTemperature,target,1-Math.exp(-dt*(wet?.027:.016)));
    const running=keys.has('ShiftLeft')||keys.has('ShiftRight')||touchRunning;
    hunger=Math.max(0,hunger-dt*(running?.078:.028)*(cold>16?1.3:1));
    survivalDamageClock+=dt;if(survivalDamageClock<3)return;survivalDamageClock=0;
    if(bodyTemperature<34.5){hurt(3+Math.floor((34.5-bodyTemperature)*1.2));say('冻伤',1.5);}
    else if(bodyTemperature>39.7){hurt(3+Math.floor((bodyTemperature-39.7)*1.4));say('中暑',1.5);}
    if(hunger<=0){hurt(2);say('饥饿',1.5);}
    if(hunger<20)stamina=Math.min(stamina,70);
  }
  function resetRadiation(dose=0){radiationDose=dose;radiationRaw=radiationRate=radiationCheck=radiationDamageClock=detectorAlarmClock=0;}
  function detectorLevel(){return radiationRaw>=4?'high':radiationRaw>=.2?'alarm':radiationRaw>=.01?'trace':'clear';}
  function playDetectorAlarm(){
    if(document.hidden||menu!=='play'||tool!=='radiationDetector'||radiationRaw<.2||audioContext?.state!=='running')return;
    if(!detectorAlarmBuffer){
      if(detectorAlarmDecoding)return;
      detectorAlarmDecoding=true;
      const bytes=Uint8Array.from(atob(detectorAlarmClip),char=>char.charCodeAt(0));
      audioContext.decodeAudioData(bytes.buffer).then(buffer=>{detectorAlarmBuffer=buffer;playDetectorAlarm();}).catch(()=>{});
      return;
    }
    const source=audioContext.createBufferSource(),gain=audioContext.createGain();
    source.buffer=detectorAlarmBuffer;source.playbackRate.value=1.5;gain.gain.value=.16;
    source.connect(gain).connect(audioContext.destination);
    source.onended=()=>{source.disconnect();gain.disconnect();};source.start();
  }
  function measureRadiation(){
    const pos=hunter.root.position;
    const room=playerCave()?.natural;let rate=underRoof()?0:factory.radiationAt({x:pos.x,y:pos.y+.95,z:pos.z});
    if(room===undefined)return rate;
    for(const ore of world.mining.cavernOres){
      if(ore.type!=='nuclearOre'||ore.mined||!ore.visual.visible||ore.cavern!==room)continue;
      const distance=Math.hypot(ore.x-pos.x,ore.y-pos.y,ore.z-pos.z);
      if(distance<6&&caveLine(pos,v3(ore.x,ore.y,ore.z)))rate+=9*(1-distance/6)**2;
    }
    return rate;
  }
  function updateRadiation(dt){
    radiationCheck-=dt;if(radiationCheck<=0){radiationRaw=measureRadiation();radiationCheck=.20;}
    if(tool!=='radiationDetector'||radiationRaw<.2)detectorAlarmClock=0;
    else{
      detectorAlarmClock-=dt;
      if(detectorAlarmClock<=0){playDetectorAlarm();detectorAlarmClock=mix(1.8,.46,clamp(radiationRaw/9,0,1));}
    }
    if(hasRadiationSuit()&&radiationRaw>0)wearEquipment('radiationSuit',radiationRaw*dt*.08);
    radiationRate=radiationRaw*(hasRadiationSuit()?.08:1);
    radiationDose=clamp(radiationDose+(radiationRate>.1?radiationRate:-4)*dt,0,100);
    if(radiationDose<40||radiationRate<.5){radiationDamageClock=0;return;}
    radiationDamageClock+=dt;
    if(radiationDamageClock>=2){radiationDamageClock=0;hurt(4+Math.floor((radiationDose-40)/15),'radiation');}
  }
  function updateRadiationHud(){
    const detector=$('radiationDetectorStatus');
    if(detector){
      const scanning=tool==='radiationDetector';show('radiationDetectorStatus',scanning);
      if(scanning){
        const level=detectorLevel(),reading=$('detectorReading'),value=`${radiationRaw.toFixed(2)} /秒`;
        if(reading.textContent!==value)reading.textContent=value;
        if(detector.dataset.level!==level){
          detector.dataset.level=level;
          $('detectorAlert').textContent={clear:'无读数',trace:'微量',alarm:'辐射警报',high:'高辐射'}[level];
          hunter.radiationDetector.getObjectByName('探测器指示灯').material.color.setHex({clear:0x9bdf9d,trace:0xf0d38b,alarm:0xff914d,high:0xff645e}[level]);
        }
      }
    }
    const meter=$('radiationStatus');if(!meter)return;
    const visible=radiationRaw>.1||radiationDose>=1;show('radiationStatus',visible);if(!visible)return;
    const text=`☢ 辐射 ${Math.ceil(radiationDose)}%${hasRadiationSuit()?' · 防护中':''}`;
    if(meter.textContent!==text)meter.textContent=text;
    meter.classList.toggle('danger',radiationDose>=40||radiationRate>=4);
  }
  function updateContactShadows(){
    const player=hunter.root.position,nearby=[hunter,...beasts.filter(animal=>animal.root.visible&&distance(animal.root.position,player)<28).sort((a,b)=>distance(a.root.position,player)-distance(b.root.position,player)).slice(0,3)];
    for(let i=0;i<contactShadows.length;i++){
      const shadow=contactShadows[i],animal=nearby[i];shadow.visible=false;if(!animal||menu==='start'||!animal.root.visible||i===0&&(attached||ridingBeast)||underRoof())continue;
      const pos=animal.root.position,floor=height(pos.x,pos.z);if(V.wetGround(pos.x,pos.z)||pos.y-floor>1.4||!V.isChunkActive(world,pos.x,pos.z))continue;
      shadow.visible=true;shadow.position.set(pos.x,floor+.045,pos.z);const size=i===0?1.05:2.6*animal.root.scale.x;shadow.scale.set(size,i===0?size:5.1*animal.root.scale.x,1);shadow.rotation.set(-PI/2,0,-animal.root.rotation.y);shadow.material.opacity=renderer.shadowMap.enabled?.32:.59;
    }
  }
  function renderScene(now){if(started)WildvaleTools.update(hunter,viewTools,tool,equipment);factory.updateVisuals();const focus=menu==='start'?camera.position:hunter.root.position;const changed=V.updateChunks(world,focus);V.updateSurfaceIce(world,time,timeOfDay);syncPlacedLights();V.updateFlightVista(world,Boolean(ridingBeast?.species.mobility==='flight'&&ridingBeast.root.position.y-flightFloor(ridingBeast.root.position.x,ridingBeast.root.position.z)>7));fauna.sync();updateContactShadows();
    if(renderer.shadowMap.enabled&&(now===undefined||changed||now-shadowUpdatedAt>=performanceTiers[performanceTier].shadowInterval)){renderer.shadowMap.needsUpdate=true;shadowUpdatedAt=now??performance.now();}
    V.drawLoadedWorld(world,()=>{let restoreInstances=()=>{},restoreMeshes=()=>{};const restoreHits=G.applyHitReactions();try{const visibility=G.createVisibility(camera,world),high=graphicsQuality==='high',covered=high&&menu!=='start'&&underRoof(),sheltered=covered||indoors()||V.waterAt(camera.position.x,camera.position.z,camera.position.y)||weather.protectedAt(hunter.root.position);pipeline.setCaveScatter(covered,time);const daylight=clamp(Math.sin((timeOfDay-6)*PI/12)*3,0,1);pipeline.setSunScatter(sun,high&&!sheltered?daylight*Math.pow(1-weatherVisual.cloud,2.2)*1.22:0);if(high){window.WildvaleHD?.draw(renderer,scene,camera,world,sky,visualAnimals(),weatherVisual.profile,covered,time,pipeline.enabled,visibility);window.WildvaleHD?.audioTick(audioContext,hunter.root.position,menu==='play',weatherVisual.profile,covered,inWater(),groundedForFootsteps());}
      const cullStart=performance.now();restoreInstances=G.cullChunkInstances(world,visibility);restoreMeshes=G.cullOccludedMeshes(world,scene,visibility);lastVisibility={...visibility.stats,instanceCullMs:performance.now()-cullStart};pipeline.render(scene,camera);
    }finally{restoreMeshes();restoreInstances();window.WildvaleHD?.finishFrame();restoreHits();}});}
  function updateFactoryPetJobs(dt){const previous=beast;for(const animal of beasts){if(!owned(animal)||!living(animal)||animal.tame.command!=='work'||petRole(animal.species.id)==='croc'||animal===ridingBeast||living(animal.retaliate)||['telegraph','charging','collapsed','staggered','recovery'].includes(animal.state))continue;tickPetSkill(animal,dt);animal.tame.workDelay=Math.max(0,animal.tame.workDelay-dt);beast=animal;updateBeast(dt);}beast=previous;for(const animal of world.wildlife)if(owned(animal)&&animal.alive&&animal.tame.command==='work'){tickPetSkill(animal,dt);animal.tame.workDelay=Math.max(0,animal.tame.workDelay-dt);updateOwnedPrey(animal,dt);}}
  function frame(now){
    animationId=requestAnimationFrame(frame);
    if(document.hidden||gpuLost){prev=now;lastRafAt=null;nextRenderAt=-Infinity;return;}
    if(sampleDisplay(now)){prev=now;return;}
    const playing=menu==='play'||menu==='start',sameMenu=menu===lastRenderedMenu;
    if(!sameMenu){nextRenderAt=-Infinity;resetPerformanceSamples();}
    if(playing&&!frameDue(now))return;
    const elapsed=Math.max(0,now-prev),dt=Math.min(elapsed/1000,.15);prev=now;
    if(menu==='play'||menu==='factory'){
      const steps=Math.max(1,Math.ceil(dt/.05));
      for(let i=0;i<steps;i++){if(menu==='play')update(dt/steps);else if(menu==='factory')updateFactoryPetJobs(dt/steps);else break;factory.update(dt/steps);}
      if(saveEnabled&&started&&!saveBlocked&&now-lastSavedAt>=SAVE_INTERVAL)saveWorld();
    }else if(menu==='pets'){
      updateTameTimers(dt);petPanelClock+=dt;if(petPanelClock>.22){petPanelClock=0;refreshPetPanel();}
      if(saveEnabled&&started&&!saveBlocked&&now-lastSavedAt>=SAVE_INTERVAL)saveWorld();
    }else if(menu==='start'){
      time+=dt;beast.gait+=dt*.9;animateBeast(dt,false);let t=time*.12;camera.position.copy(ground(camp.x+9+Math.sin(t)*4,camp.z+31-Math.cos(t)*2,6.3));camera.lookAt(beast.root.position.clone().add(v3(12,4.5,0)));
    }
    // 菜单继续更新生产及宠物计时，背景只需低频重绘。
    if(!playing&&sameMenu&&now-lastMenuRender<160)return;
    if(playing&&sameMenu)observePerformance(now-lastMenuRender);
    lastMenuRender=now;lastRenderedMenu=menu;
    world.waves.position.y=.25+Math.sin(time)*.025;updateLight();renderScene(now);
  }
  function rotateView(dx,dy,sensitivity=1){yaw=wrap(yaw-dx*.0035*sensitivity);const pos=hunter.root.position,underground=underRoof()||pos.y<V.baseHeight(pos.x,pos.z)-6;pitch=clamp(pitch+dy*.003*sensitivity,cameraMode==='first'||underground?-1.22:-.24,cameraMode==='first'?1.22:1.13);if(cameraMode==='first'&&!attached&&!ridingBeast)hunter.model.rotation.y=yaw;}
  function bindTouch(){const playing=()=>controlMode==='mobile'&&menu==='play',stick=$('touchStick'),knob=$('touchKnob'),attackButton=$('touchAttack'),canvas=renderer.domElement;
    // 摇杆和视角各自捕获触点，支持边走边转视角及同时挥刀。
    function updateStick(e){const bounds=stick.getBoundingClientRect(),radius=bounds.width*.32,dx=e.clientX-bounds.left-bounds.width/2,dy=e.clientY-bounds.top-bounds.height/2,amount=Math.hypot(dx,dy),ratio=amount>radius?radius/amount:1,x=dx*ratio,y=dy*ratio;knob.style.transform=`translate(calc(-50% + ${x}px),calc(-50% + ${y}px))`;const strength=clamp((amount/radius-.08)/.92,0,1);touchMove.set(amount?dx/amount*strength:0,0,amount?-dy/amount*strength:0);}
    // 苹果设备用原生 Touch identifier 分配连续操作触点，避免系统手势抢走 Pointer Capture。
    const nativeTouch=G.touchDevice&&('ontouchstart' in window);
    function bindContinuous(element,start,move,end){
      const point=e=>({id:e.pointerId,clientX:e.clientX,clientY:e.clientY});
      const touchPoint=t=>({id:'touch:'+t.identifier,clientX:t.clientX,clientY:t.clientY});
      const nativePointer=e=>nativeTouch&&e.pointerType==='touch';
      element.addEventListener('pointerdown',e=>{if(nativePointer(e)||e.button!==0||!start(point(e)))return;e.preventDefault();try{element.setPointerCapture(e.pointerId);}catch(_){}});
      element.addEventListener('pointermove',e=>{if(!nativePointer(e)&&move(point(e)))e.preventDefault();});
      for(const type of ['pointerup','pointercancel','lostpointercapture'])element.addEventListener(type,e=>{if(!nativePointer(e))end(point(e));});
      if(!nativeTouch)return;
      element.addEventListener('touchstart',e=>{let handled=false;for(const t of Array.from(e.changedTouches))if(element.contains(t.target))handled=start(touchPoint(t))||handled;if(handled&&e.cancelable)e.preventDefault();},{passive:false});
      element.addEventListener('touchmove',e=>{let handled=false;for(const t of Array.from(e.changedTouches))handled=move(touchPoint(t))||handled;if(handled&&e.cancelable)e.preventDefault();},{passive:false});
      for(const type of ['touchend','touchcancel'])element.addEventListener(type,e=>{let handled=false;for(const t of Array.from(e.changedTouches))handled=end(touchPoint(t))||handled;if(handled&&e.cancelable)e.preventDefault();},{passive:false});
    }
    bindContinuous(stick,e=>{if(!playing()||stickPointer!==null)return false;stickPointer=e.id;updateStick(e);return true;},
      e=>{if(e.id!==stickPointer)return false;updateStick(e);return true;},
      e=>{if(e.id!==stickPointer)return false;stickPointer=null;touchMove.set(0,0,0);knob.style.transform='translate(-50%,-50%)';return true;});
    bindContinuous(attackButton,e=>{if(!playing()||attackPointer!==null)return false;attackPointer=e.id;attackButton.classList.add('touch-held');requestToolAttack();return true;},
      e=>e.id===attackPointer,e=>{if(e.id!==attackPointer)return false;attackPointer=null;attackButton.classList.remove('touch-held');return true;});
    attackButton.addEventListener('click',e=>{if(playing()&&e.detail===0)requestToolAttack();});
    const actions={touchRefuelLight:refuelLight,touchPlaceLight:placeHeldLight,touchTorch:toggleTorch,touchLantern:toggleLantern,touchView:toggleCameraMode,touchPetSkill:quickPetSkill,touchMap:()=>setMenu('map'),touchBag:()=>openBackpack(),touchPause:()=>setMenu('pause'),touchMedicine:useMedicine,touchTool:switchTool,touchInteract:interact,touchJump:()=>ridingBeast?.species.mobility?dismountPet(false):jump(),touchDodge:startDodge,touchMining:switchMiningMode,touchAscend:()=>{if(!ridingBeast?.species.mobility&&!swimming())startMineRope(1);},touchDescend:()=>{if(!ridingBeast?.species.mobility&&!swimming())startMineRope(-1);},touchRun:()=>{touchRunning=!touchRunning;$('touchRun').setAttribute('aria-pressed',String(touchRunning));}};
    for(const [id,direction] of [['touchAscend',1],['touchDescend',-1]]){
      const button=$(id);bindContinuous(button,e=>{if(!playing()||!ridingBeast?.species.mobility&&!swimming()||verticalPointer)return false;verticalPointer={id,pointer:e.id};touchVertical=direction;button.classList.add('touch-held');return true;},
        e=>verticalPointer?.pointer===e.id,e=>{if(verticalPointer?.pointer!==e.id)return false;verticalPointer=null;touchVertical=0;button.classList.remove('touch-held');return true;});
    }
    for(const [id,action] of Object.entries(actions))$(id).addEventListener('click',()=>{if(playing()){action();if(menu==='play')updateHud();}});
    function pinchDistance(){const [a,b]=viewPointers.values();return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0;}
    bindContinuous(canvas,e=>{if(!playing()||viewPointers.size>=2)return false;viewPointers.set(e.id,{x:e.clientX,y:e.clientY});return true;},
      e=>{const prior=viewPointers.get(e.id);if(!playing()||!prior)return false;const previousDistance=pinchDistance();viewPointers.set(e.id,{x:e.clientX,y:e.clientY});if(viewPointers.size===1)rotateView(e.clientX-prior.x,e.clientY-prior.y,1.8);else{const currentDistance=pinchDistance();if(previousDistance>8&&currentDistance>8)zoom=clamp(zoom*previousDistance/currentDistance,3.9,16.5);}return true;},
      e=>viewPointers.delete(e.id));
    for(const type of ['gesturestart','gesturechange','gestureend'])document.addEventListener(type,e=>{if(playing()&&e.cancelable)e.preventDefault();},{passive:false});
    $('mobileControls').addEventListener('contextmenu',e=>e.preventDefault());
  }
  function refreshCameraMode(){for(const button of document.querySelectorAll('[data-camera-mode]'))button.setAttribute('aria-pressed',String(button.dataset.cameraMode===cameraMode));$('touchView').textContent=cameraMode==='first'?'三人称':'一人称';}
  function setCameraMode(mode){if(!['first','third'].includes(mode))return;cameraMode=mode;if(mode==='third'&&!underRoof())pitch=clamp(pitch,-.24,1.13);refreshCameraMode();if(started){updateCamera(0,true);updateMiningAim();saveWorld();}}
  function toggleCameraMode(){setCameraMode(cameraMode==='first'?'third':'first');}
  function bind(){$('quickBar').addEventListener('click',event=>{const button=event.target.closest('[data-quick-slot]');if(button&&menu==='play')selectQuick(Number(button.dataset.quickSlot));});$('ownedTools').addEventListener('click',event=>{const button=event.target.closest('[data-equip-tool]');if(button&&equipTool(button.dataset.equipTool)){refreshWorkshop();saveWorld();}});for(const button of document.querySelectorAll('[data-camera-mode]'))button.addEventListener('click',()=>setCameraMode(button.dataset.cameraMode));
    $('mobileFullscreen').addEventListener('click',toggleMobileFullscreen);
    buildSurvivalUI();buildTechTree();buildPetGearUI();decorateWorkshopRecipes();buildRegionalMaterialUI();bindMaterialCards();for(const icon of document.querySelectorAll('[data-illustration]'))WildvaleGearIcons.apply(icon,icon.dataset.illustration);decorateInterfaceControls();factory.bind();bindPets();$('openFactory').addEventListener('click',()=>setMenu('factory'));$('closeFactory').addEventListener('click',()=>setMenu('play'));$('factoryInventory').addEventListener('click',()=>setMenu('workshop'));
    for(const tab of document.querySelectorAll('[data-workshop-tab]'))tab.addEventListener('click',()=>selectWorkshop(tab.dataset.workshopTab));$('repairList').addEventListener('click',event=>{const button=event.target.closest('[data-repair]');if(button)repairEquipment(button.dataset.repair);});$('materialSearch').addEventListener('input',refreshInventoryFilter);$('materialFilter').addEventListener('change',refreshInventoryFilter);
    $('startBtn').addEventListener('click',begin);$('resume').addEventListener('click',()=>setMenu('play'));$('restart').addEventListener('click',restart);$('newWorld').addEventListener('click',restart);$('randomSeed').addEventListener('click',()=>{$('seedInput').value=randomSeed();$('seedInput').setCustomValidity('');});$('seedInput').addEventListener('input',()=>$('seedInput').setCustomValidity(''));$('saveNow').addEventListener('click',saveWorld);$('openGuide').addEventListener('click',()=>{guideFrom='pause';setMenu('guide');});$('closeGuide').addEventListener('click',()=>setMenu(guideFrom));$('closeMap').addEventListener('click',()=>setMenu('play'));$('mapDepth').addEventListener('change',drawMap);$('mapScale').addEventListener('change',drawMap);$('closeWorkshop').addEventListener('click',()=>setMenu('play'));
    for(const button of document.querySelectorAll('button[data-control-mode]'))button.addEventListener('click',()=>selectControlMode(button.dataset.controlMode));for(const button of document.querySelectorAll('button[data-graphics-quality]'))button.addEventListener('click',()=>selectGraphicsQuality(button.dataset.graphicsQuality));for(const button of document.querySelectorAll("button[data-target-fps]"))button.addEventListener("click",()=>selectFrameRate(button.dataset.targetFps));bindTouch();bindCustomKeys();bindTouchLayout();$('startExport').addEventListener('click',exportWorld);$('pauseExport').addEventListener('click',exportWorld);$('startImport').addEventListener('click',()=>$('saveFile').click());$('saveFile').addEventListener('change',async e=>{const file=e.target.files[0];e.target.value='';await importWorld(file);});
    for(const event of ['pointerdown','touchend','click','keydown'])document.addEventListener(event,unlockAudio,{capture:true,passive:true});
    document.addEventListener('visibilitychange',()=>{if(document.hidden){window.WildvaleHD?.stopAmbience();audioContext?.suspend?.().catch(()=>{});if(controlMode==='mobile'&&menu==='play')setMenu('pause');else saveWorld();}});window.addEventListener('pagehide',()=>{window.WildvaleHD?.stopAmbience();saveWorld();});
    for(const [key,recipe] of Object.entries(recipes))$(recipe.button).addEventListener('click',()=>craftGear(key));
    $('repairWoodenBoat').addEventListener('click',repairWoodenBoat);
    document.addEventListener('pointerlockchange',()=>{const lock=document.pointerLockElement===renderer.domElement;if(controlMode==='desktop'&&hasLock&&!lock&&menu==='play')setMenu('pause');hasLock=lock;});
    document.addEventListener('keydown',e=>{const code=e.code;if(bindingTarget&&menu==='pause'){e.preventDefault();if(code==='Escape'){bindingTarget=null;renderBindings();}else if(!e.repeat)setBinding(e.shiftKey&&code==='KeyT'?'Shift+KeyT':code);return;}if(layoutEditing){if(code==='Escape'){e.preventDefault();finishLayoutEditor();}return;}if((menu==='start'||menu==='workshop')&&e.target.matches?.('input,select,textarea')&&code!=='Escape')return;if(code==='Escape'&&started){e.preventDefault();if(!e.repeat)setMenu(menu==='play'?'pause':'play');return;}const physical=e.shiftKey&&code==='KeyT'&&logicalCode('Shift+KeyT')?'Shift+KeyT':code,action=logicalCode(physical);if(!action)return;if(menu==='play'||started&&['KeyM','KeyI','KeyP','KeyB','F1','KeyE'].includes(action))e.preventDefault();if(e.repeat||physicalHeld.has(code))return;physicalHeld.set(code,action);inputDown(action);});
    document.addEventListener('keyup',e=>inputUp(e.code));document.addEventListener('mousemove',e=>{if(menu==='play'&&controlMode==='desktop')rotateView(e.movementX,e.movementY);});
    renderer.domElement.addEventListener('mousedown',e=>{if(menu!=='play'||controlMode!=='desktop')return;const physical='Mouse'+e.button,action=logicalCode(physical);if(action){physicalHeld.set(physical,action);inputDown(action);}});window.addEventListener('mouseup',e=>inputUp('Mouse'+e.button));renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());renderer.domElement.addEventListener('wheel',e=>{if(menu==='play'&&controlMode==='desktop'){if(e.shiftKey)zoom=clamp(zoom+Math.sign(e.deltaY)*.8,3.9,16.5);else if(e.deltaY)scrollQuick(Math.sign(e.deltaY));e.preventDefault();}},{passive:false});window.addEventListener('blur',()=>{keys.clear();clearTouchInput();if(menu==='play')setMenu('pause');});
  }
  function assert(condition,label){if(!condition)throw new Error('检查失败：'+label);return label;}
  // 通过显式 review 查询参数开放隔离检查入口，调用正常玩家逻辑。
  function installReview(){if(!new URLSearchParams(location.search).has('review'))return;
    let mineralPreview=null,hardnessSite=null;
    // 旧版动作回归使用独立的三只成年巨兽，正式游戏始终保留完整种群。
    function legacyFixture(){for(const creature of beasts.slice(3)){creature.state='dead';creature.hp=0;creature.trophy=false;creature.delivered=true;creature.root.visible=false;creature.ring.visible=creature.zone.visible=false;}}
    function resetFounders(){legacyFixture();for(const creature of beasts.slice(0,3)){beast=creature;resetBeast();}}
    function hitLeg(index,count){for(let i=0;i<count;i++){beast.root.updateMatrixWorld(true);const foot=point(beast.legs[index].foot),near=foot.clone().add(v3(index%2?1.3:-1.3,0,0).applyAxisAngle(UP,beast.root.rotation.y));teleport(near.x,near.z);attackCooldown=0;stamina=100;attack();}}
    function mountTail(){const side=beast.root.position.clone().add(v3(3.6,0,0).applyAxisAngle(UP,beast.root.rotation.y));teleport(side.x,side.z);stamina=100;interact();climbAngle=-.6;climbZ=-7.2;placeOnBeast();}
    function moveToPart(part){const side=beast.root.position.clone().add(v3(3.6,0,0).applyAxisAngle(UP,beast.root.rotation.y));teleport(side.x,side.z,V.waterDepth(side.x,side.z)>4?.23:height(side.x,side.z)+.04);stamina=100;interact();if(!attached)return false;
      beast.root.updateMatrixWorld(true);const zCenter=beast.torso.worldToLocal(point(part.node)).z;
      for(let z=Math.max(beast.species.climbMin,zCenter-2.0);z<=Math.min(beast.species.climbMax,zCenter+3.0);z+=.22)for(let angle=-PI;angle<=PI;angle+=.13){if(sampleClimbSurface(z,angle).parent===part.node){climbZ=z;climbAngle=angle;placeOnBeast();return true;}}
      return false;}
    function gatherBrokenPart(part){for(let i=0;i<24&&!part.drop?.bounds;i++)updateSpecialDrops(.08);const drop=part.drop;if(!drop?.bounds)return false;const center=drop.bounds.getCenter(v3());teleport(center.x,center.z,V.waterDepth(center.x,center.z)>4?.23:height(center.x,center.z)+.04);if(nearbyTail()!==drop)return false;interact();return !part.drop;}
    function prepareEncounter(){detach(false);resetFounders();
      const rock=beasts[0],horn=beasts[1];rock.root.position.copy(ground(22,26));horn.root.position.copy(ground(36,26));rock.root.rotation.y=PI/2;horn.root.rotation.y=-PI/2;rock.attackDelay=horn.attackDelay=0;beast=rock;return {rock,horn};}
    function ecologyStep(dt){const prior=beast;updatePlants(dt);updateWildlife(dt);for(const creature of beasts){beast=creature;updateBeast(dt);}updateSpecialDrops(dt);beast=prior;}
    function preparePredation(){detach(false);beast=beasts[2];resetBeast();for(const animal of world.wildlife)resetWildlife(animal);teleport(-155,-150);beast.hunger=83;beast.energy=85;
      const prey=world.wildlife.filter(animal=>animal.alive).sort((a,b)=>distance(a.root.position,beast.root.position)-distance(b.root.position,beast.root.position))[0];beast.root.position.copy(ground(prey.root.position.x,prey.root.position.z-6));beast.root.rotation.y=0;beast.preyTarget=prey;beast.attackDelay=0;return prey;}
    function showFeeding(){const prey=preparePredation();updateBeast(.05);beast.timer=.01;updateBeast(.05);for(let i=0;i<48;i++)updateBeast(.1);showBeastFromSide(12,1,13);toastTimer=0;}
    function showBeastFromSide(x,z,distance){const side=beast.root.position.clone().add(v3(x,0,z).applyAxisAngle(UP,beast.root.rotation.y));teleport(side.x,side.z);yaw=Math.atan2(beast.root.position.x-side.x,beast.root.position.z-side.z);pitch=.36;zoom=distance;updateCamera(1,true);}
    window.huntReview={
    freeze:()=>cancelAnimationFrame(animationId),
    jumpReviewPrepare:surface=>{
      if(!jumpReviewEvents)throw Error('跳跃音效检查需要隔离入口');
      const safe=(x,z)=>!V.protectedGround(x,z)&&!V.wetGround(x,z)&&!world.obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+3)&&Math.abs(height(x,z)-height(x,z+4))<.4;
      let target=null;
      for(let z=-155;z<=155&&!target;z+=3)for(let x=-155;x<=155&&!target;x+=3){
        const biome=V.biomeAt(x,z);
        if(surface==='water'?V.wetGround(x,z,.17):safe(x,z)&&(surface==='snow'?biome==='frost':surface==='rock'?['rock','volcano','alpine'].includes(biome):['grass','forest','riparian'].includes(biome)&&V.pathDistance(x,z)>3))target={x,z};
      }
      if(!target)throw Error('未找到对应接触地面 '+surface);
      const {x,z}=target;if(surface==='dirt')V.digTerrain(world,x,z,.7);
      const floor=groundLevel(x,z,surface==='water'?2.5:height(x,z)+.025);teleport(x,z,surface==='water'?floor+2.5:floor+.04);jumpReviewEvents.length=0;cameraMode='first';yaw=0;pitch=.15;stamina=100;dodge=0;attached=false;ropeClimb=null;ridingBeast=null;
      if(surface==='water'){jumpFlight={explicit:false,time:0,peak:2.5};vertical=-3;}
      updateCamera(1,true);updateHud();updateLight();renderScene();return {surface:jumpSurface(v3(x,floor+.025,z)),position:hunter.root.position.toArray()};
    },
    jumpReviewStep:(steps=0)=>{
      if(!jumpReviewEvents)throw Error('跳跃音效检查需要隔离入口');
      for(let i=0;i<steps;i++)updateHunter(.025);
      updateCamera(1,true);updateHud();updateLight();renderScene();const pos=hunter.root.position;
      return {events:jumpReviewEvents.map(e=>({...e})),grounded:groundedForFootsteps(),vertical,height:pos.y,ground:groundLevel(pos.x,pos.z),audio:audioContext?.state,footsteps:window.WildvaleHD?.snapshot().footstepStarts??0};
    },
    fpsReview:({refresh=0,samples=[],pacing=0}={})=>{
      if(!reviewParams.has('fpsReview'))throw new Error('帧率检查入口无效');
      if(refresh)setDisplayRate(displayRate(1000/refresh));
      for(const ms of samples)observePerformance(ms);
      let frames=null;if(pacing){const previous=nextRenderAt;nextRenderAt=-Infinity;frames=0;for(let i=0;i<pacing*2;i++)if(frameDue(i*1000/pacing))frames++;nextRenderAt=previous;}
      return {targetFPS,effectiveFPS:effectiveFPS(),displayFPS,tier:performanceTier,ratio:renderer.getPixelRatio(),frames};
    },
    hunterRigPrepare:()=>{if(!reviewParams.has('hunterRigReview'))throw Error('人物蒙皮检查入口无效');teleport(camp.x+1,camp.z+5);yaw=0;pitch=.18;hunter.model.rotation.y=0;hunter.motion=null;animateHunter(0,.05,false,0);updateCamera(1,true);updateLight();renderScene();},
    hunterRigStep:(steps=1)=>{if(!reviewParams.has('hunterRigReview'))throw Error('人物蒙皮检查入口无效');for(let i=0;i<steps;i++){attackAnimation=Math.max(0,attackAnimation-.05);attackCooldown=Math.max(0,attackCooldown-.05);updateHunter(.05);time+=.05;}updateCamera(1,true);updateHud();updateLight();renderScene();return {motion:{...hunter.motion},position:hunter.root.position.toArray(),rig:window.WildvaleLibrary?.hunterSnapshot(hunter)};},
    hunterRigView:angle=>{if(!reviewParams.has('hunterRigReview'))throw Error('人物蒙皮检查入口无效');const p=hunter.root.position,heading=hunter.model.rotation.y+angle;camera.position.copy(p).add(v3(Math.sin(heading)*3.35,1.25,Math.cos(heading)*3.35));camera.lookAt(p.clone().add(v3(0,.99,0)));updateLight();renderScene();return window.WildvaleLibrary?.hunterSnapshot(hunter);},
    forestSnapshot:()=>{
      if(!reviewParams.has('forestReview'))throw new Error('伐木检查入口无效');
      const trees=[...world.stream.treeLayouts.values()].flat(),active=[...world.stream.active.values()];
      const matrix=new T.Matrix4(),visibleTrees=new Set(),hdTrees=new Set();
      for(const chunk of active){for(const bucket of chunk.instances)for(const [i,record] of bucket.records.entries())if(record.tree){bucket.mesh.getMatrixAt(i,matrix);if(Math.abs(matrix.determinant())>1e-8)visibleTrees.add(record.tree.id);}for(const group of chunk.hd?.groups||[])for(const [i,record] of group.records.entries())if(record.tree&&group.transforms[i].alive)hdTrees.add(record.tree.id);}
      return {tool,held:hunter[modelKey(tool)].visible,equipment:{...equipment},materials:{wood:materials.wood,stone:materials.stone},state:V.captureForest(world),trees:trees.map(tree=>({id:tree.id,x:tree.x,z:tree.z,chunk:tree.chunk,damage:tree.state?.damage||0,wood:tree.state?.wood||0,falling:!!tree.fall,obstacle:world.obstacles.includes(tree.obstacle),stump:!!tree.stump?.visible,logs:!!tree.logs?.visible,normalMesh:visibleTrees.has(tree.id),hdMesh:hdTrees.has(tree.id),scars:tree.state?.scars||[],scarVisible:Boolean(tree.scarRoot?.visible),scarVertices:tree.scarRoot?.children[0]?.geometry.attributes.position.count||0,scarHigh:tree.scarHigh})),pickups:active.flatMap(chunk=>chunk.forestPickups.map(item=>({id:item.id,type:item.type,quantity:item.quantity,visible:item.visual.visible}))),loaded:active.map(chunk=>chunk.id),prompt:prompt()};
    },
    hardnessPreview:({depth,gear='stone',shaft=false,up=false,oldSide=false,act=true}={})=>{
      if(!reviewParams.has('hardnessReview'))throw Error('岩层硬度检查需要隔离入口');
      if(!hardnessSite){
        for(let z=-140;z<=140&&!hardnessSite;z+=12)for(let x=-140;x<=140&&!hardnessSite;x+=12){
          if(V.protectedGround(x,z)||V.protectedGround(x+12,z)||V.wetGround(x,z)||V.wetGround(x+12,z)||V.baseHeight(x,z)<3||V.baseHeight(x+12,z)<3||world.mining.ores.some(o=>Math.hypot(o.x-x,o.z-z)<18)||world.mining.caverns.some(r=>r.cells.some(c=>{const b=V.cellBounds(c.id);return Math.hypot(b.cx-x,b.cz-z)<18;})))continue;
          hardnessSite=[x,z];
        }
        if(!hardnessSite)throw Error('未找到干净的岩层检查地点');
      }
      const [x,z]=hardnessSite;let floor;
      if(shaft){
        const cx=x+13,cz=z+1,ix=Math.floor((cx+V.EXTENT)/2),iz=Math.floor((cz+V.EXTENT)/2),id=iz*V.EXTENT+ix;
        floor=V.naturalHeight(cx,cz)-depth;
        if(!V.tunnelAt(cx,cz,floor+.05)){const data=V.captureMining(world);data.tunnels.push([id,floor]);V.restoreMining(world,data);}
        teleport(cx,cz,floor+.025);miningMode=up?'verticalUp':'verticalDown';pitch=up?-1.05:1.05;
      }else{
        for(let i=0;i<5&&V.excavatedDepth(x,z)<depth-.001;i++){const d=V.excavatedDepth(x,z);if(!V.digTerrain(world,x,z,(depth-d)/(d>=50?3.2:d>=10?2.4:1)))break;}
        teleport(x,z,height(x,z)+.025);miningMode=oldSide?'side':'down';pitch=oldSide?.15:1.05;
      }
      const selected={hand:'hand',stone:'pick',copper:'copperPick',iron:'pick',steam:'steamDrill',electric:'electricDrill'}[gear];if(!selected)throw Error('工具等级无效');
      equipment.basicPick=true;equipment.pick=gear==='iron';if(!['hand','pick'].includes(selected))equipment[selected]=true;tool=selected;materials.steam=materials.power=100;stamina=100;attackAnimation=attackCooldown=dodge=0;firstPersonAction=null;cameraMode='first';yaw=0;applyEquipment();updateCamera(1,true);updateMiningAim();updateHud();
      const position=hunter.root.position.clone(),target=pickTarget(),plan=shaft?V.shaftPlan(position,up?1:-1):null,layer=targetMiningLayer(target,targetedOre(target),plan),before=shaft?V.knownShafts():V.excavatedDepth(x,z),promptBefore=miningPrompt(),tunnels=V.captureMining(world).tunnels.length;
      const result=act?digPick(target):null;
      updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();
      return {position:position.toArray(),target:target.toArray(),before,after:shaft?V.knownShafts():V.excavatedDepth(x,z),layer,mode:effectiveMiningMode(),prompt:promptBefore,success:result,stamina,steam:materials.steam,power:materials.power,wallMarker:world.mining.wallMarker.visible,tunnelsBefore:tunnels,tunnelsAfter:V.captureMining(world).tunnels.length,terrainShader:world.stream.terrainMaterial.customProgramCacheKey(),caveShader:world.mining.caveMaterial.customProgramCacheKey(),hud:$('toolMode').textContent};
    },
    strataPreview:target=>{
      if(!reviewParams.has('strataReview'))throw Error('地层检查需要隔离入口');
      const vein=world.mining.veins[0],[x,z]=V.snapTerrain(vein.x,vein.z);
      for(let i=0;i<5&&V.excavatedDepth(x,z)<target-.001;i++){
        const depth=V.excavatedDepth(x,z),multiplier=depth>=50?3.2:depth>=10?2.4:1;
        if(!V.digTerrain(world,x,z,(target-depth)/multiplier))break;
      }
      teleport(x,z,height(x,z)+.025);yaw=0;pitch=1.05;updateCamera(1,true);updateHud();updateLight();renderScene();
      const chunk=world.stream.active.get(V.chunkId(x,z)),{gx,gz,w}=chunk.bounds,vertex=(Math.round((z+V.EXTENT)/2)-gz)*(w+1)+Math.round((x+V.EXTENT)/2)-gx,geometry=chunk.terrain.geometry;
      const layer=geometry.getAttribute('terrainDepth'),color=geometry.getAttribute('color'),normal=geometry.getAttribute('normal'),position=geometry.getAttribute('position');
      return {depth:V.excavatedDepth(x,z),meshDepth:layer.getX(vertex),meshHeight:position.getY(vertex),normalY:normal.getY(vertex),color:[color.getX(vertex),color.getY(vertex),color.getZ(vertex)],vertexCount:position.count,layerCount:layer.count,shader:world.stream.terrainMaterial.customProgramCacheKey(),tunnels:V.captureMining(world).tunnels.length};
    },
    forestRootReview:(id,action='inspect')=>{
      if(!reviewParams.has('forestReview')||!reviewParams.has('rootReview'))throw Error('根系检查需要隔离入口');
      const tree=[...world.stream.treeLayouts.values()].flat().find(t=>t.id===id);if(!tree)throw Error('未找到树木');
      V.updateChunks(world,v3(tree.x,tree.y,tree.z));
      if(action==='tunnel'){
        const columns=V.EXTENT,ix=Math.floor((tree.x+columns)/2),iz=Math.floor((tree.z+columns)/2),cell=iz*columns+ix;
        const data=V.captureMining(world);data.tunnels.push([cell,Math.round((tree.y-8)*4)/4]);V.restoreMining(world,data);
      }else if(action==='shallow'||action==='deep'){
        if(!V.digTerrain(world,tree.x,tree.z,action==='shallow'?.1:3))throw Error('根系检查挖掘失败');
      }
      updateCamera(1,true);updateLight();renderScene();
      const chunk=world.stream.active.get(tree.chunk),matrix=new T.Matrix4();let normal=null,high=null;
      for(const bucket of chunk.instances)if(bucket.mesh.material===p.bark){const i=bucket.records.findIndex(r=>r.tree===tree);if(i>=0){bucket.mesh.getMatrixAt(i,matrix);normal=matrix.elements[13]-(bucket.records[i].pos[1]-tree.y);}}
      for(const group of chunk.hd?.groups||[]){const i=group.records.findIndex(r=>r.tree===tree);if(i>=0)high=group.transforms[i].matrix.elements[13];}
      return {root:tree.y,ground:height(tree.x,tree.z),depth:V.excavatedDepth(tree.x,tree.z),normal,high,damage:tree.state?.damage||0,falling:!!tree.fall,wood:tree.state?.wood||0,obstacle:world.obstacles.includes(tree.obstacle),stump:!!tree.stump?.visible,logs:!!tree.logs?.visible};
    },
    forestTravel:(kind,id)=>{
      if(!reviewParams.has('forestReview'))throw new Error('伐木检查入口无效');
      const trees=[...world.stream.treeLayouts.values()].flat();let pos;
      if(kind==='camp')pos=ground(camp.x+1,camp.z+5,.04);
      else if(kind==='coordinate'){if(!Array.isArray(id)||id.length!==2||id.some(n=>!Number.isFinite(n)||Math.abs(n)>V.EXTENT-3))throw Error('检查坐标无效');pos=ground(id[0],id[1],.04);}
      else if(kind==='away'){const last=trees.find(tree=>tree.id===id);pos=ground(last?.x>0?-140:140,last?.z>0?-140:140,.04);}
      else if(kind==='pickup'){const item=[...world.stream.active.values()].flatMap(chunk=>chunk.forestPickups).find(item=>item.id===id);if(!item)throw Error('未找到地面材料');pos=item.visual.position.clone().add(v3(.8,.04,0));}
      else{const tree=trees.find(tree=>tree.id===id);if(!tree)throw Error('未找到指定树木');if(kind==='logs'){V.updateChunks(world,v3(tree.x,0,tree.z));if(!tree.logs)throw Error('尚未生成倒木');pos=tree.logs.position.clone().add(v3(.8,.04,0));}else{pos=ground(tree.x+Math.max(1.8,tree.r+.65),tree.z,.04);hunter.model.rotation.y=-PI/2;yaw=-PI/2;pitch=.24;}}
      teleport(pos.x,pos.z,height(pos.x,pos.z)+.04);updateCamera(1,true);updateHud();updateLight();renderScene();
    },
    forestStep:seconds=>{if(!reviewParams.has('forestReview'))throw new Error('伐木检查入口无效');for(let elapsed=0;elapsed<seconds;elapsed+=.05){V.advanceForest(world,.05);attackCooldown=Math.max(0,attackCooldown-.05);attackAnimation=Math.max(0,attackAnimation-.05);time+=.05;tickToolMotion(.05);animateHunter(0,.05,false);}updateHud();updateLight();renderScene();},
    feedbackReview:()=>{
      if(!reviewParams.has('feedbackReview'))throw new Error('动作反馈检查需要隔离入口');
      const tree=[...world.stream.active.values()].flatMap(chunk=>chunk.trees).find(t=>!V.treeFelled(t))||[...world.stream.treeLayouts.values()].flat().find(t=>!V.treeFelled(t));if(!tree)throw Error('未找到检查树木');
      V.updateChunks(world,v3(tree.x,tree.y,tree.z));V.chopTree(world,tree,3,v3(tree.x-2,tree.y,tree.z));V.advanceForest(world,.18);
      const dummy=new T.Object3D();dummy.position.set(tree.x,tree.y+tree.h,tree.z);V.treePose(tree,dummy);const treeTilt=dummy.quaternion.angleTo(new T.Quaternion());V.advanceForest(world,.8);const treeQuiet=!tree.impact;
      const prey=world.wildlife.find(a=>a.alive&&!owned(a));if(!prey)throw Error('未找到检查山羚');teleport(camp.x,camp.z);prey.root.position.copy(hunter.root.position).add(v3(.7,0,0));prey.hp=24;tool='blade';equipment.basicBlade=true;equipment.blade=false;applyEquipment();stamina=100;attackCooldown=0;dodge=0;attack();
      const health=prey.hp,reticle=document.querySelector('#hud .reticle').classList.contains('melee-hit');G.advanceReactions(.11);const before=prey.root.position.clone(),restore=G.applyHitReactions(),recoil=prey.root.position.distanceTo(before);restore();const restored=prey.root.position.distanceTo(before);
      attackCooldown=0;attack();const first=prey.model.rotation.z;updateWildlife(.3);const middle=prey.model.rotation.z;updateWildlife(1);const final=prey.model.rotation.z;
      const cave=world.mining.caveAnimals.find(a=>a.alive&&!a.boss);damageCaveAnimal(cave,cave.hp);const caveStart=cave.model.rotation.z;updateCaveAnimals(.3);const caveMiddle=cave.model.rotation.z;updateCaveAnimals(1);const caveEnd=cave.model.rotation.z;
      const wild=fauna.animals.find(a=>a.alive&&a.def.motion==='land');teleport(wild.root.position.x,wild.root.position.z);V.updateChunks(world,hunter.root.position);fauna.sync();fauna.damage(wild,wild.hp);fauna.sync();const wildStart=wild.rig.model.rotation.z;G.advanceDeathPose(wild,.3);fauna.sync();const wildMiddle=wild.rig.model.rotation.z;G.advanceDeathPose(wild,1);fauna.sync();
      return {treeTilt,treeQuiet,health,reticle,recoil,restored,prey:{dead:!prey.alive,first,middle,final},cave:{dead:!cave.alive,first:caveStart,middle:caveMiddle,final:caveEnd},wild:{dead:!wild.alive,first:wildStart,middle:wildMiddle,final:wild.rig.model.rotation.z}};
    },
    graphicsSnapshot:()=>{if(!reviewParams.has('visualReview'))throw new Error('画质检查入口无效');updateLight();renderScene();const chunks=[...world.stream.active.values()];return {quality:graphicsQuality,performance:{tier:performanceTier,scale:renderer.getPixelRatio(),targetFPS,effectiveFPS:effectiveFPS(),displayFPS,software:softwareRenderer,visibility:lastVisibility},hd:window.WildvaleHD?.snapshot()||null,shadows:renderer.shadowMap.enabled,solarScatter:pipeline.sunScatterActive,shadowMapSize:sun.shadow.mapSize.x,rockShadowCasters:chunks.reduce((n,c)=>n+c.instances.filter(b=>b.mesh.castShadow&&[p.rock,p.lightRock,p.basalt,p.ice].includes(b.mesh.material)).reduce((s,b)=>s+b.mesh.count,0),0),postprocess:pipeline.enabled,postprocessSupported:pipeline.supported,cinematic:pipeline.snapshot(),lighting:{sunDirection:sun.position.clone().sub(sun.target.position).normalize().toArray(),sunColor:sun.color.getHex(),skyColor:ambient.color.getHex(),sunIntensity:sun.intensity,skyIntensity:ambient.intensity,exposure:renderer.toneMappingExposure,fogNear:scene.fog.near,fogFar:scene.fog.far,wind:G.windSnapshot()},grass:chunks.reduce((n,c)=>n+(c.cover?.count||0),0),grassCapacity:chunks.reduce((n,c)=>n+(c.cover?.userData.fullCount||0),0),materialPhotos:Boolean(world.stream.terrainMaterial.normalMap&&p.rock.normalMap&&p.bark.normalMap),terrainChunks:chunks.length,pixelRatio:renderer.getPixelRatio()};},
    visibilityTurn:angle=>{if(!reviewParams.has('visibilityReview'))throw new Error('可见性检查入口无效');yaw=angle;updateCamera(1,true);updateLight();renderScene();const facing=[],matrix=new T.Matrix4();for(const chunk of world.stream.active.values())for(const group of chunk.hd?.groups||[]){const billboard=group.levels[3][0];if(!billboard?.count)continue;billboard.getMatrixAt(0,matrix);const toward=camera.position.clone().sub(v3().setFromMatrixPosition(matrix));toward.y=0;facing.push(v3(0,0,1).transformDirection(matrix).dot(toward.normalize()));}return {visibility:lastVisibility,hd:window.WildvaleHD?.snapshot(),camera:camera.position.toArray(),billboardFacing:facing,chunks:V.chunkSnapshot(world)};},
    lightingClock:hour=>{if(!reviewParams.has('visualReview'))throw new Error('光照检查入口无效');timeOfDay=hour;updateLight();updateHud();renderScene();},
    lightingForest:()=>{if(!reviewParams.has('visualReview'))throw new Error('光照检查入口无效');const trees=[...world.stream.active.values()].flatMap(c=>c.instances.filter(b=>b.mesh.material===p.bark).flatMap(b=>b.records));if(!trees.length)throw new Error('当前区块没有树木');const tree=trees.sort((a,b)=>{const density=r=>trees.filter(t=>Math.hypot(t.pos[0]-r.pos[0],t.pos[2]-r.pos[2])<13).length;return density(b)-density(a);})[0],hour=8,angle=(hour-6)*PI/12,light=v3(Math.cos(angle)*75,0,-58).normalize(),x=tree.pos[0]-light.x*9,z=tree.pos[2]-light.z*9;teleport(x,z);timeOfDay=hour;for(let i=0;i<150;i++){const t=i*weather.period+5;if(weather.sample({x,z},t).id==='clear'){time=t;break;}}weatherVisual.reset();camera.position.copy(ground(x,z,2.0));camera.lookAt(v3(tree.pos[0]+light.x*13,camera.position.y+4,tree.pos[2]+light.z*13));updateLight();renderScene();return {position:camera.position.toArray(),tree:tree.pos};},
    winterPrepare:()=>{if(!reviewParams.has('winterReview'))throw new Error('冬眠检查入口无效');time=765;timeOfDay=5.17;teleport(camp.x,camp.z);const giant=beasts.find(a=>a.species.id==='rock'&&!young(a)&&winterAt(a.species.id,restPoint(a)).enter);if(!giant)throw new Error('没有寒冷的岩脊栖息地');const rest=restPoint(giant);let start=rest.clone();for(let i=0;i<16;i++){const x=rest.x+Math.cos(i*PI/8)*6,z=rest.z+Math.sin(i*PI/8)*6,p=ground(x,z);if(Math.abs(p.y-rest.y)<.65&&!V.wetGround(x,z)&&!blocksAdvance(p)){start=p;break;}}giant.root.position.copy(start);giant.state='resting';giant.restTime=50;giant.hunger=30;giant.energy=80;giant.playerAggro=0;giant.rival=giant.retaliate=null;giant.winter=undefined;
      const candidates=fauna.animals.filter(a=>a.alive&&a.remote===undefined&&winterAt(a.def.id,a.home).enter&&a.def.diet==='grazer'&&!V.wetGround(a.home.x,a.home.z));const animal=candidates.sort((a,b)=>{const threat=q=>Math.min(...fauna.animals.filter(o=>o.def.diet==='predator').map(o=>distance(o.root.position,q.home)),...beasts.filter(o=>o.species.diet!=='grazer').map(o=>distance(o.root.position,q.home)),distance(hunter.root.position,q.home));return threat(b)-threat(a);})[0];if(!animal)throw new Error('未找到冬眠小动物');animal.root.position.copy(animal.home);animal.state='resting';animal.timer=60;animal.hunger=30;animal.target.copy(animal.home);animal.winter=undefined;return {giant:giant.id,animal:animal.id};},
    winterStep:(id,steps=1)=>{if(!reviewParams.has('winterReview'))throw new Error('冬眠检查入口无效');const animal=beasts.find(a=>a.id===id);for(let i=0;i<steps;i++){time+=.1;timeOfDay=(timeOfDay+.0018)%24;beast=animal;updateBeast(.1);fauna.update(.1,{player:hunter.root.position,underground:underRoof(),giants:beasts,clock:timeOfDay,hurt,say,dodging:false,weatherAt,winterAt});}updateCamera(1,true);updateLight();updateHud();renderScene();},
    winterSnapshot:({giant,animal})=>{if(!reviewParams.has('winterReview'))throw new Error('冬眠检查入口无效');const g=beasts.find(a=>a.id===giant),a=fauna.animals[animal];return {time,giant:{state:g.state,position:g.root.position.toArray(),home:restPoint(g).toArray(),hunger:g.hunger,restPose:g.restPose,winter:g.winter,climate:winterAt(g.species.id,restPoint(g))},animal:{type:a.def.id,state:a.state,position:a.root.position.toArray(),home:a.home.toArray(),hunger:a.hunger,winter:a.winter,climate:winterAt(a.def.id,a.home)},label:$('activity').textContent};},
    winterApproach:({giant,animal})=>{if(!reviewParams.has('winterReview'))throw new Error('冬眠检查入口无效');const p=animal===undefined?beasts.find(a=>a.id===giant).root.position:fauna.animals[animal].root.position;teleport(p.x+1,p.z,p.y+.05);updateCamera(1,true);updateHud();renderScene();},
    winterSetTime:elapsed=>{if(!reviewParams.has('winterReview'))throw new Error('冬眠检查入口无效');time=elapsed;timeOfDay=(15.4+time*.018)%24;},
    winterPetPrepare:id=>{if(!reviewParams.has('winterReview'))throw new Error('冬眠检查入口无效');const animal=beasts.find(a=>a.id===id);sedateAnimal(animal,120);const pos=animal.root.position;teleport(pos.x+2,pos.z);materials.plantFeed+=6;openPetPanel(animal);},
    winterPetCamp:id=>{if(!reviewParams.has('winterReview'))throw new Error('冬眠检查入口无效');const animal=beasts.find(a=>a.id===id);if(!owned(animal))throw new Error('需要驯养伙伴');animal.root.position.copy(ground(camp.x+6,camp.z-7));teleport(camp.x+8,camp.z-7);animal.retaliate=animal.rival=null;},
    weatherTravel:(x,z,elapsed,y)=>{if(!reviewParams.has('weatherReview'))throw new Error('天气检查入口无效');teleport(x,z,y??height(x,z)+.04);time=elapsed;stamina=100;yaw=0;weatherVisual.reset();beast=selectBeast();updateCamera(1,true);updateLight();updateHud();renderScene();},
    weatherStep:(steps=20)=>{if(!reviewParams.has('weatherReview'))throw new Error('天气检查入口无效');for(let i=0;i<steps;i++){time+=.05;updateHunter(.05);updateLight();}updateCamera(1,true);updateLight();updateHud();renderScene();},
    weatherSnapshot:()=>{if(!reviewParams.has('weatherReview'))throw new Error('天气检查入口无效');return {position:hunter.root.position.toArray(),time,weather:weatherAt(hunter.root.position).id,label:$('weatherStatus').textContent,stamina,cloud:weatherVisual.cloud,fog:scene.fog.far,rain:weatherVisual.lines.visible,snowOrDust:weatherVisual.points.visible,particles:weatherVisual.lines.visible?weatherVisual.lines.geometry.drawRange.count/2:weatherVisual.points.visible?weatherVisual.points.geometry.drawRange.count:0,covered:underRoof()||weather.protectedAt(hunter.root.position),flash:weatherVisual.flash};},
    petFixture:()=>{if(!reviewParams.has('petReview'))throw new Error('驯养检查入口无效');Object.assign(materials,{plantFeed:24,copper:4,sleepHerb:2,sinew:1,meatFeed:8});updateHud();},
    petWorkFixture:(xp=0)=>{if(!reviewParams.has('petWorkReview'))throw new Error('伙伴工作检查入口无效');const companions=[...beasts.slice(0,3),world.wildlife[0]];for(const animal of companions){animal.tame=newTame();animal.tame.owned=true;animal.tame.bond=100;animal.tame.xp=clamp(Math.floor(xp),0,PET_MAX_XP);animal.tame.name=animal.species?.name||'山羚';animal.tame.command='stay';if(animal.species){animal.state='roaming';animal.hunger=10;animal.hp=animal.maxHp;animal.rival=animal.retaliate=null;}refreshPetVisual(animal);}equipment.copperAge=equipment.ironAge=equipment.weaponBench=true;Object.assign(materials,{copper:8,copperIngot:10,coal:6,plantFeed:8});applyEquipment();return {rock:companions[0].id,horn:companions[1].id,croc:companions[2].id,prey:0};},
    petGearSupplies:()=>{if(!reviewParams.has('petGearReview'))throw new Error('宠物装备检查入口无效');Object.assign(materials,{copper:110,iron:60,copperIngot:40,ironIngot:20,steel:10,sinew:10,plate:10,horn:6,hornHide:6,spine:6,crocScale:6});for(const station of ['copperFurnace','weaponBench','ironFurnace','steamEngine','steamPress'])equipment[station]=false;applyEquipment();teleport(camp.x+1,camp.z+5);},
    petGearRideFixture:id=>{if(!reviewParams.has('petGearReview'))throw new Error('宠物装备检查入口无效');const pet=beasts.find(a=>a.id===id);pet.root.position.copy(ground(camp.x-13,camp.z+15));pet.root.rotation.y=0;pet.state='roaming';pet.rival=pet.retaliate=null;pet.hunger=10;teleport(pet.root.position.x-4.5,pet.root.position.z);beast=pet;updateCamera(1,true);updateHud();},
    petGearDamage:(id,small,amount)=>{if(!reviewParams.has('petGearReview'))throw new Error('宠物装备检查入口无效');const previous=beast,animal=small?world.wildlife[id]:beasts.find(a=>a.id===id),attacker=beasts.find(a=>living(a)&&!owned(a)&&a.species.id==='croc'),hpBefore=animal.hp;if(small){beast=attacker;strikeWildlife({type:'circle',origin:animal.root.position.clone(),radius:.4},amount);}else{beast=animal;damageBeast(amount,null,false,attacker);}beast=previous;return hpBefore-animal.hp;},
    petGearVisual:(id,small=false)=>{if(!reviewParams.has('petGearReview'))throw new Error('宠物装备检查入口无效');const animal=small?world.wildlife[id]:beasts.find(a=>a.id===id);const result=Object.fromEntries(Object.entries(animal.gearVisuals).map(([slot,groups])=>[slot,groups.every(node=>node.visible&&node.children.length>0)]));const target=animal.root.position.clone(),pos=target.clone().add(small?v3(3.1,2.4,3.6):v3(15,10,15));teleport(target.x+3,target.z+5);beast=small?selectBeast():animal;camera.position.copy(pos);camera.lookAt(target.add(v3(0,small?1:animal.species.bodyY,0)));updateLight();renderScene();return result;},
    petWorkMine:()=>{if(!reviewParams.has('petWorkReview'))throw new Error('伙伴工作检查入口无效');const a=beasts[0],vein=world.mining.veins.find(v=>v.ores.some(o=>o.type==='copper'&&!o.mined));if(!vein)throw new Error('找不到铜矿');const positions=Array.from({length:8},(_,i)=>v3(vein.x+Math.sin(i*PI/4)*7,0,vein.z+Math.cos(i*PI/4)*7)),pos=positions.find(p=>!V.wetGround(p.x,p.z,2))||positions[0];a.root.position.copy(ground(pos.x,pos.z));a.root.rotation.y=Math.atan2(vein.x-pos.x,vein.z-pos.z);teleport(pos.x-3,pos.z);beast=selectBeast();updateCamera(1,true);updateHud();return vein.id;},
    petWorkGather:()=>{if(!reviewParams.has('petWorkReview'))throw new Error('伙伴工作检查入口无效');const a=beasts[1],site=world.foodSites.find(f=>f.richness>.5);a.root.position.copy(ground(site.position.x+3,site.position.z));a.root.rotation.y=-PI/2;teleport(site.position.x+5,site.position.z+2);beast=selectBeast();updateCamera(1,true);updateHud();return world.foodSites.indexOf(site);},
    petTransportPlan:()=>{if(!reviewParams.has('petWorkReview'))throw new Error('伙伴工作检查入口无效');const valid=([x,z])=>!V.protectedGround(x*4,z*4)&&!V.wetGround(x*4,z*4)&&V.excavatedDepth(x*4,z*4)<1;for(const vein of world.mining.veins){const x=Math.round(vein.x/4),z=Math.round(vein.z/4);for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const from=[x+dx,z+dz],to=[x+dx*3,z+dz*3];if(!valid(from)||!valid(to)||Math.abs(height(from[0]*4,from[1]*4)-height(to[0]*4,to[1]*4))>3)continue;const p=world.wildlife[0];p.root.position.copy(ground(from[0]*4,from[1]*4+2));teleport((from[0]+to[0])*2,(from[1]+to[1])*2);return {from,to};}}throw new Error('找不到运输测试点');},
    petWorkStep:(id,steps=60,small=false)=>{if(!reviewParams.has('petWorkReview'))throw new Error('伙伴工作检查入口无效');const previous=beast,animal=small?world.wildlife[id]:beasts.find(a=>a.id===id);for(let i=0;i<steps;i++){updateTameTimers(.1,true);if(small)updateOwnedPrey(animal,.1);else{beast=animal;updateBeast(.1);}}beast=previous;updateHud();},
    petGrowthSnapshot:()=>{if(!reviewParams.has('petWorkReview'))throw new Error('伙伴成长检查入口无效');const stats=animal=>({level:petLevel(animal),xp:animal.tame.xp,...petAbility(animal)});return {beasts:beasts.map(stats),prey:world.wildlife.map(stats)};},
    petSkillPrepare:(id,small,level,rare=false)=>{if(!reviewParams.has('petSkillReview'))throw new Error('技能检查入口无效');const animal=small?world.wildlife[id]:beasts.find(a=>a.id===id);animal.tame.xp=petLevelThreshold(level);animal.tame.skillTime=animal.tame.skillCooldown=0;if(rare){animal.tame.family={generation:1,mother:'检查母方',father:'检查父方',sources:{health:'mother',attack:'father',work:'mother',capacity:'father'},mutation:'work',special:true};}if(animal.species?.id==='croc')animal.hp=animal.maxHp*.6;return petAbility(animal);},
    petSkillTime:seconds=>{if(!reviewParams.has('petSkillReview'))throw new Error('技能检查入口无效');updateTameTimers(seconds,true);updateHud();},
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
    petGeneticParents:kind=>{if(!reviewParams.has('petGeneticsReview'))throw new Error('遗传检查入口无效');const small=kind==='prey',father=small?world.wildlife[0]:beasts.find(a=>a.species.id===kind&&a.sex==='male'&&!young(a)),mother=small?world.wildlife[1]:beasts.find(a=>a.species.id===kind&&a.sex==='female'&&!young(a));for(const [animal,sex,genes] of [[mother,'female',{health:120,attack:99,work:115,capacity:101}],[father,'male',{health:95,attack:110,work:94,capacity:120}]]){animal.tame=newTame();Object.assign(animal.tame,{owned:true,bond:100,command:'stay',name:`${small?'山羚':animal.species.name}${sex==='female'?'母亲':'父亲'}`,genes,xp:52});animal.maturity=1;animal.sex=sex;animal.gestation=null;animal.breedCooldown=0;animal.root.scale.setScalar(1);animal.root.position.copy(ground(camp.x-9,camp.z+(sex==='female'?9:-3)));setPetHunger(animal,8);if(animal.species){animal.state='resting';animal.energy=90;animal.rival=animal.retaliate=null;animal.maxHp=petHealthLimit(animal);}else animal.alive=true;animal.hp=petHealthLimit(animal);refreshPetVisual(animal);}teleport(camp.x+10,camp.z);return {mother:small?world.wildlife.indexOf(mother):mother.id,father:small?world.wildlife.indexOf(father):father.id};},
    petGeneticStep:(id,small,dt,rolls=[])=>{if(!reviewParams.has('petGeneticsReview'))throw new Error('遗传检查入口无效');const mother=small?world.wildlife[id]:beasts.find(a=>a.id===id),original=Math.random;let index=0;try{if(rolls.length)Math.random=()=>rolls[index++]??.5;updatePetBreeding(mother,dt);}finally{Math.random=original;}updateHud();},
    petGeneticMature:seconds=>{if(!reviewParams.has('petGeneticsReview'))throw new Error('遗传检查入口无效');updatePopulation(seconds);},
    petGeneticSnapshot:()=>{if(!reviewParams.has('petGeneticsReview'))throw new Error('遗传检查入口无效');const data=animal=>({id:animal.species?animal.id:world.wildlife.indexOf(animal),species:animal.species?.id||'prey',sex:animal.sex,maturity:animal.maturity,gestation:animal.gestation,health:animal.hp,maxHealth:animal.species?animal.maxHp:petHealthLimit(animal),scale:animal.root.scale.x,tame:captureTame(animal),ability:petAbility(animal)});return {beasts:beasts.map(data),prey:world.wildlife.map(data)};},
    factoryFixture:()=>{if(!reviewParams.has('factoryReview'))throw new Error('工厂检查入口无效');for(const name of ['copperAge','ironAge','weaponBench','gunBench','copperFurnace','ironFurnace','steamEngine','steamPress','industrialAssembly','industrialGenerator'])equipment[name]=true;Object.assign(materials,{copper:6,ironIngot:40,copperIngot:40,steel:30,coal:14,beltKit:20,pipeKit:20,cableKit:20});applyEquipment();const dirs=[[0,1],[-1,0],[0,-1],[1,0]],valid=(x,z)=>!V.protectedGround(x*4,z*4)&&!V.wetGround(x*4,z*4)&&V.excavatedDepth(x*4,z*4)<1;for(const vein of world.mining.veins){if(!vein.ores.some(o=>o.type==='copper'))continue;const gx=Math.round(vein.x/4),gz=Math.round(vein.z/4);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const x=gx+dx,z=gz+dz;if(Math.hypot(x*4-vein.x,z*4-vein.z)>5.6)continue;for(let dir=0;dir<4;dir++){const [a,b]=dirs[dir],[c,d]=dirs[(dir+1)%4],line=Array.from({length:6},(_,i)=>[x+i*a,z+i*b]),boiler=[x+c,z+d],generator=[x+4*a+c,z+4*b+d],points=[...line,boiler,generator];if(!points.every(point=>valid(...point)))continue;const [cx,cz]=line[2];teleport(cx*4,cz*4);yaw=.35;pitch=.3;updateCamera(1,true);updateHud();return {line,boiler,generator,dir,veinId:vein.id};}}}throw new Error('找不到连续工厂格点');},
    factorySnapshot:()=>{if(!reviewParams.has('factoryReview'))throw new Error('工厂检查入口无效');return {factory:factory.capture(),materials:{...materials},visuals:factory.visuals.size,oreStates:world.mining.ores.map(o=>({id:o.id,type:o.type,mined:o.mined})),veins:world.mining.veins.map(v=>({id:v.id,depth:V.excavatedDepth(v.x,v.z)})),status:[...factory.cells.values()].map(c=>({x:c.x,z:c.z,status:c.structure?.status||'',energy:c.pipe?factory.availableEnergy(c,c.pipe):0}))};},
    factoryStep:(steps=1)=>{if(!reviewParams.has('factoryReview'))throw new Error('工厂检查入口无效');for(let i=0;i<Math.min(150,steps);i++)factory.step();factory.updateVisuals();if(menu==='factory')factory.refreshUI();},
    survivalReview:()=>{
      if(!reviewParams.has('survivalReview'))throw new Error('生存检查入口无效');
      const position=z=>({x:0,z}),latitude=[-9000,-3500,0,3500,9000].map(z=>weather.climate(position(z),0,12).temperature);
      const previous=factory.options.climate,previousCells=factory.cells;let conditions={temperature:0,rain:false,sun:1};factory.options.climate=()=>conditions;
      const make=(type,input={},x=0,z=0)=>({x,z,y:0,pipe:null,structure:{type,dir:1,recipe:null,energy:null,progress:0,input:{...input},output:{},status:'待机'}});
      const findLand=()=>{for(let z=-20;z<=20;z++)for(let x=-20;x<=20;x++)if(!V.wetGround(x*4,z*4)&&!V.protectedGround(x*4,z*4))return [x,z];return [0,0];};
      const [x,z]=findLand(),cold=make('boiler',{coal:30,lubricant:2},x,z),dry=make('boiler',{coal:30},x,z),hot=make('boiler',{coal:30,lubricant:2,coolant:2},x,z),rain=make('boiler',{coal:30,lubricant:2},x,z),solar=make('solarPanel',{},x,z),bio=make('thermalGenerator',{heatCreature:1,meatFeed:3,lubricant:2},x,z);
      const run=(cell,n,drain=false)=>{for(let i=0;i<n;i++){factory.process(cell);if(drain&&cell.structure.output.steam>=24)delete cell.structure.output.steam;}return cell.structure;};
      let result;try{run(cold,4);run(dry,4);conditions={temperature:45,rain:false,sun:1};run(hot,35,true);
        const waterCooled=make('boiler',{coal:20,lubricant:3,coolant:4},x,z),pump=make('waterPump',{},x+2,z),pipe={x:x+1,z,y:0,pipe:'water',structure:null};pump.structure.output.water=10;factory.cells=new Map([[`${x},${z}`,waterCooled],[`${x+1},${z}`,pipe],[`${x+2},${z}`,pump]]);factory.rebuildNetworks();run(waterCooled,16,true);
        conditions={temperature:45,rain:true,sun:1};run(rain,16,true);run(solar,4);run(bio,6);
        factory.cells=new Map([[`${x},${z}`,hot]]);const saved=factory.capture(),valid=window.WildvaleFactory.valid(saved);
        result={latitude,cold:cold.structure,dry:dry.structure,hot:hot.structure,rain:rain.structure,solar:solar.structure,bio:bio.structure,waterCooled:waterCooled.structure,pumpWater:pump.structure.output.water,saved,valid};
      }finally{factory.options.climate=previous;factory.cells=previousCells;factory.rebuildNetworks();}
      const oldTemperature=bodyTemperature,oldHunger=hunger,oldIce=iceCooling;bodyTemperature=37;hunger=23;materials.ration=1;$('eatSurvival').click();result.eating={hunger,remaining:materials.ration};materials.ice=1;$('coolSurvival').click();result.cooling={iceCooling,remaining:materials.ice};bodyTemperature=oldTemperature;hunger=oldHunger;iceCooling=oldIce;
      const thermal=fauna.animals.find(a=>a.def.region==='volcano');if(thermal){thermal.hp=thermal.def.hp*.3;result.capture=fauna.captureLive(thermal);result.capturedState={alive:thermal.alive,looted:thermal.looted};}
      result.catalog=window.WildvaleFauna.catalog.map(def=>({id:def.id,source:window.WildvaleLibrary?.animalSource({def})}));return result;
    },
    survivalIceReview:()=>{
      if(!reviewParams.has('survivalReview'))throw new Error('冰面检查入口无效');
      let target=null;for(let z=8000;z<=12000&&!target;z+=120)for(let x=-12000;x<=12000;x+=120){if(['water','river'].includes(V.biomeAt(x,z))&&V.waterDepth(x,z)>.55){target={x,z};break;}}
      if(!target)throw new Error('找不到北部淡水');const old=hunter.root.position.clone();timeOfDay=12;teleport(target.x,target.z,.24);V.updateChunks(world,hunter.root.position);V.updateSurfaceIce(world,time,12);yaw=.35;pitch=.35;updateCamera(0,true);renderScene();
      updateHud();const ice=weather.iceAt(target,time,12),visible=[...world.stream.active.values()].filter(c=>c.ice?.visible).length,floor=groundLevel(target.x,target.z,.24),wet=inWater();return {target,ice,visible,floor,wet,old:old.toArray()};
    },
    factoryView:()=>{if(!reviewParams.has('factoryReview'))throw new Error('工厂检查入口无效');const nodes=[...factory.cells.values()].filter(c=>c.structure),center=v3(nodes.reduce((s,c)=>s+c.x*4,0)/nodes.length,nodes.reduce((s,c)=>s+c.y,0)/nodes.length,nodes.reduce((s,c)=>s+c.z*4,0)/nodes.length);camera.position.copy(center).add(v3(18,17,-11));camera.lookAt(center);updateLight();renderScene();},
    factoryResume:()=>{if(!reviewParams.has('factoryReview'))throw new Error('工厂检查入口无效');prev=performance.now();animationId=requestAnimationFrame(frame);},
    craftSnapshot:()=>{if(!reviewParams.has('craftReview'))throw new Error('制作检查入口无效');return {materials:{...materials},equipment:{...equipment},tool,stations:[world.weaponBench.visible,world.gunBench.visible],sulfur:world.mining.ores.filter(o=>o.type==='sulfur').map(o=>({id:o.id,x:o.x,z:o.z,depth:o.depth,visible:o.visual.visible,mined:o.mined})),beastHp:beasts[0].hp,wounds:beasts[0].wounds.length,shot:shotTrace.visible};},
    craftFixture:()=>{if(!reviewParams.has('craftReview'))throw new Error('制作检查入口无效');materials.iron+=24;materials.copper+=20;refreshWorkshop();},
    starterFixture:(name='blade')=>{equipment.basicBlade=equipment.basicPick=true;tool=name;firstPersonAction=null;attackCooldown=attackAnimation=0;applyEquipment();updateCamera(0,true);updateHud();return {tool,available:Object.keys(toolNames).filter(name=>toolAvailable(name))};},
    quickFixture:()=>{if(!reviewParams.has('quickReview'))throw new Error('快捷栏检查入口无效');materials.wood=materials.stone=40;for(const key of ['basicBlade','basicPick','stoneAxe','buildHammer','torch'])craftGear(key);setMenu('play');updateHud();updateCamera(0,true);renderScene();return {tool,quickBar:[...quickBar],durability:{...durability},torchLit};},
    quickLightingIcons:()=>{if(!reviewParams.has('quickReview'))throw new Error('图标检查入口无效');const draw=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});draw.setSize(160,160,false);draw.setClearColor(0,0);draw.outputColorSpace=T.SRGBColorSpace;const stage=new T.Scene(),view=new T.OrthographicCamera(-.65,.65,.65,-.65,.1,10);view.position.set(.65,.42,3);view.lookAt(0,0,0);stage.add(new T.HemisphereLight(0xffe6c6,0x687c91,2.4));const light=new T.DirectionalLight(0xffe4c1,2.8);light.position.set(2,3,4);stage.add(light);const result={};for(const [name,model] of [['torch',makeTorch()],['lantern',makeLantern()]]){model.visible=true;model.position.y=name==='torch'?-.18:.34;model.rotation.z=name==='torch'?-.36:.18;stage.add(model);draw.render(stage,view);result[name]=draw.domElement.toDataURL('image/png');stage.remove(model);model.traverse(node=>{node.geometry?.dispose();node.material?.dispose();});}draw.dispose();return result;},
    quickSnapshot:()=>{if(!reviewParams.has('quickReview'))throw new Error('快捷栏检查入口无效');return {tool,quickBar:[...quickBar],quickSlot,durability:{...durability},equipment:{...equipment},torchCount,torchLit};},
    quickStrike:()=>{if(!reviewParams.has('quickReview'))throw new Error('耐久检查入口无效');attackCooldown=0;stamina=100;attack();updateHud();return {...durability};},
    quickWear:(key,amount)=>{if(!reviewParams.has('quickReview'))throw new Error('耐久检查入口无效');wearEquipment(key,amount);updateHud();return {...durability};},
    quickRoundTrip:()=>{if(!reviewParams.has('quickReview'))throw new Error('快捷栏存档检查入口无效');const saved=captureWorld();restoreWorld(saved);return {tool,quickBar:[...quickBar],quickSlot,durability:{...durability},torchCount};},
    repairFixture:({away=false,empty=false}={})=>{if(!reviewParams.has('repairReview'))throw new Error('维修检查入口无效');materials.wood=materials.stone=40;if(!equipment.basicPick)craftGear('basicPick');durability.basicPick=40;equipment.ironSword=true;durability.ironSword=100;equipment.weaponBench=false;materials.wood=materials.stone=empty?0:10;teleport(camp.x+(away?35:1),camp.z+3);setMenu('workshop');selectWorkshop('repair');return {plan:repairPlan('basicPick'),advanced:repairPlan('ironSword'),materials:{...materials}};},
    repairSnapshot:key=>{if(!reviewParams.has('repairReview'))throw new Error('维修检查入口无效');return {plan:repairPlan(key),materials:{...materials},durability:{...durability},save:captureWorld().player.durability};},
    rockScarTool:name=>{if(!reviewParams.has('rockReview')||!['hand','pick','copperPick','steamDrill','electricDrill'].includes(name))throw new Error('岩壁凿痕检查入口无效');equipment.basicPick=true;if(name!=='hand'&&name!=='pick')equipment[name]=true;materials.steam=materials.power=20;stamina=100;tool=name;firstPersonAction=null;attackCooldown=attackAnimation=0;applyEquipment();updateCamera(0,true);updateHud();},
    constructionFixture:()=>{if(!reviewParams.has('constructionReview'))throw Error('建造检查需要隔离入口');materials.wood=40;materials.stone=40;teleport(camp.x,camp.z);updateCamera(1,true);updateHud();return {campVisible:world.occluderRoots[0].children.filter(node=>node.visible).length,cells:factory.capture().cells.length};},
    constructionAim:([x,z])=>{if(!reviewParams.has('constructionReview'))throw Error('建造检查需要隔离入口');teleport(x*4+3.1,z*4);yaw=-PI/2;pitch=.35;cameraMode='first';attackAnimation=attackCooldown=0;firstPersonAction=null;stamina=100;updateCamera(1,true);updateHud();renderScene();return demolitionTarget()?.name||null;},
    starterSnapshot:()=>({tool,available:Object.keys(toolNames).filter(name=>toolAvailable(name)),visible:Object.keys(toolNames).filter(name=>hunter[modelKey(name)].visible),basicBlade:equipment.basicBlade,basicPick:equipment.basicPick,stoneAxe:equipment.stoneAxe,materials:{wood:materials.wood,stone:materials.stone},menu,atWorkshop:atWorkshop()}),
    gatherSnapshot:()=>{if(!reviewParams.has('gatherReview'))throw new Error('采集特效检查入口无效');return {tool,stone:materials.stone,spawned:miningDebris.spawned,visible:miningDebris.mesh.count,chips:miningDebris.items.map(c=>({position:c.pos.toArray(),velocity:c.vel.toArray(),settled:c.settled,life:c.life})),pending:firstPersonAction?.pending||false};},
    gatherStep:steps=>{if(!reviewParams.has('gatherReview'))throw new Error('采集特效检查入口无效');for(let i=0;i<steps;i++){attackCooldown=Math.max(0,attackCooldown-.05);attackAnimation=Math.max(0,attackAnimation-.05);time+=.05;V.advanceForest(world,.05);updateHunter(.05);updateMiningDebris(.05);}updateCamera(0,true);updateHud();updateLight();renderScene();},
    toolMotionView:(command=null)=>{if(!reviewParams.has('motionReview'))throw new Error('第一人称动作检查入口无效');if(command?.tool){tool=command.tool;if(tool==='blade')equipment.basicBlade=true;else if(tool==='pick')equipment.basicPick=true;else if(tool!=='hand')equipment[tool]=true;firstPersonAction=null;attackCooldown=attackAnimation=0;applyEquipment();}if(command?.mode)miningMode=command.mode;if(command?.start){const kind=command.kind||toolActionKind(),duration=toolActionDuration(kind);firstPersonAction={tool,kind,elapsed:0,duration,pending:false,attached};}if(command?.step){for(let n=0;n<command.step;n++){time+=.025;attackCooldown=Math.max(0,attackCooldown-.025);if(command.walk)animateHunter(1,.025,Boolean(command.sprint),.025*(command.sprint?8.3:4.9));else animateHunter(0,.025,false,0);tickToolMotion(.025);}}updateCamera(0,true);renderScene();const model=viewTools.getObjectByName(modelKey(tool));return {tool,action:firstPersonAction?{...firstPersonAction}:null,motion:WildvaleTools.motionSnapshot(model),model:WildvaleTools.snapshot(model),cameraMode,firstPerson:viewTools.visible,walk:hunter.motion};},
    toolView:(name)=>{if(!reviewParams.has('toolReview'))throw new Error('工具检查入口无效');if(name){if(!Object.hasOwn(toolNames,name))throw new Error('未知工具');if(name==='blade')equipment.basicBlade=true;else if(name==='pick')equipment.basicPick=true;else if(name!=='hand')equipment[name]=true;tool=name;applyEquipment();updateCamera(0,true);renderScene();}return {tool,cameraMode,firstPerson:viewTools.visible,thirdPerson:hunter.model.visible,eyeHeight:camera.position.y-hunter.root.position.y,model:WildvaleTools.snapshot(hunter[modelKey(tool)]),viewModel:WildvaleTools.snapshot(viewTools.getObjectByName(modelKey(tool)))};},
    techSnapshot:()=>{if(!reviewParams.has('techReview'))throw new Error('科技树检查入口无效');return {age:currentEra(),materials:{...materials},equipment:{...equipment},tool,models:Object.keys(toolNames).filter(name=>hunter[modelKey(name)].visible),machines:Object.fromEntries(Object.entries(world.techMachines).map(([key,machine])=>[key,machine.visible])),coal:world.mining.ores.filter(o=>o.type==='coal').map(o=>({id:o.id,depth:o.depth,mined:o.mined,visible:o.visual.visible})),hp:beasts[0].hp,wounds:beasts[0].wounds.length,desktopAttackHeld};},
    techMelee:()=>{if(!reviewParams.has('techReview'))throw new Error('科技树检查入口无效');beast=beasts[0];beast.root.updateMatrixWorld(true);const foot=point(beast.legs[0].foot);teleport(foot.x+1.3,foot.z);attackCooldown=0;stamina=100;updateCamera(1,true);updateHud();},
    craftAim:(miss=false)=>{if(!reviewParams.has('craftReview'))throw new Error('制作检查入口无效');teleport(camp.x-8,camp.z-7);beast=beasts[0];beast.root.position.copy(ground(camp.x-8,camp.z+7));beast.root.rotation.y=0;beast.root.updateMatrixWorld(true);const target=beast.torso.localToWorld(v3(0,beast.species.bodyY-.45,0)),origin=hunter.root.position.clone().add(v3(-.78,1.6,0)),direction=target.sub(origin);yaw=miss?PI:Math.atan2(direction.x,direction.z);pitch=miss?0:clamp(-Math.atan2(direction.y,Math.hypot(direction.x,direction.z)),-.24,1.13);attackCooldown=0;shake=0;animateHunter(0,.05,false);updateCamera(1,true);updateHud();updateLight();renderScene();},
    weaponPose:(angle=.15,night=false)=>{if(!reviewParams.has('weaponReview'))throw new Error('武器外观检查入口无效');teleport(camp.x+1,camp.z+5);cameraMode='third';hunter.model.rotation.y=0;yaw=angle;pitch=.22;zoom=5.5;timeOfDay=night?23:15.4;attackAnimation=0;animateHunter(0,.05,false);updateCamera(1,true);updateLight();updateHud();renderScene();},
    weaponSnapshot:()=>{if(!reviewParams.has('weaponReview'))throw new Error('武器外观检查入口无效');hunter.root.updateMatrixWorld(true);const local=pos=>hunter.model.worldToLocal(pos).toArray(),grip=local(hunter.grip.getWorldPosition(v3())),handle=local(hunter.blade.getWorldPosition(v3())),tip=local(hunter.blade.localToWorld(v3(0,1.52,0)));return {tool,grip,handle,tip,bladeVisible:hunter.blade.visible,pickVisible:hunter.pickaxe.visible,arm:hunter.ra.rotation.toArray().slice(0,3),attackAnimation};},
    weaponStep:steps=>{if(!reviewParams.has('weaponReview'))throw new Error('武器外观检查入口无效');for(let i=0;i<steps;i++)update(.05);updateCamera(1,true);updateLight();renderScene();},
    chunkSnapshot:()=>{if(!reviewParams.has('chunkReview'))throw new Error('区块检查入口无效');return {...V.chunkSnapshot(world),position:hunter.root.position.toArray(),cave:V.caveGeometryStats(world),seed:V.currentSeed(),drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};},
    chunkPosition:(x,z)=>{if(!reviewParams.has('chunkReview'))throw new Error('区块检查入口无效');teleport(x,z);yaw=.1;pitch=.24;updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    waterReview:()=>{if(!reviewParams.has('waterReview'))throw new Error('水体检查入口无效');const p=hunter.root.position;return {position:p.toArray(),immersed:inWater(),swimming:swimming(),level:V.waterLevelAt(p.x,p.z,p.y),camera:camera.position.toArray(),cameraWet:V.waterAt(camera.position.x,camera.position.z,camera.position.y),surfaces:[...world.stream.active.values()].map(c=>({id:c.id,surface:c.water?.geometry.attributes.position.count||0,cave:c.caveWater?.geometry.attributes.position.count||0}))};},
    waterReviewWorld:()=>{if(!reviewParams.has('waterReview'))throw new Error('水体检查入口无效');return world;},
    waterReviewMove:(x,z,y,look=1.02)=>{if(!reviewParams.has('waterReview'))throw new Error('水体检查入口无效');teleport(x,z,y);yaw=0;pitch=look;updateCamera(1,true);updateHud();updateLight();},
    fuelReview:()=>{if(!reviewParams.has('fuelReview'))throw new Error('燃料检查入口无效');return {torchCount,lanternCount,torchLit,torchHeld,lanternLit,lanternHeld,torchFuel:currentFuel('torch'),lanternFuel:currentFuel('lantern'),wood:materials.wood,crystal:materials.crystal,ignition:ignition?{...ignition}:null,woodModel:woodFirst.visible||woodThird.visible,placedSparks:placedIgnitionSparks.visible,placed:capturePlacedLights(),active:placedPointLights.filter(l=>l.visible).length};},
    fuelReviewSet:(kind,value,id=null)=>{if(!reviewParams.has('fuelReview'))throw new Error('燃料检查入口无效');if(id!==null)placedLights.get(id).remaining=value;else durability[kind]=value;},
    placementReview:()=>{if(!reviewParams.has('placementReview'))throw new Error('照明放置检查入口无效');return {records:capturePlacedLights(),loaded:[...placedLightVisuals.keys()],active:placedPointLights.filter(l=>l.visible).length,lanternCount,torchCount,durability:{...durability},torchSpares:[...torchSpares],lanternSpares:[...lanternSpares],target:placedLightTarget()?.id??null};},
    placementAim:(kind,id=null)=>{if(!reviewParams.has('placementReview'))throw new Error('照明放置检查入口无效');cameraMode='first';if(id!==null){const record=placedLights.get(id),center=placedModelPosition(record);if(record.kind==='lantern')center.y-=.28;const origin=hunter.root.position.clone().add(v3(0,1.59,0)),dir=center.sub(origin);yaw=Math.atan2(dir.x,dir.z);pitch=clamp(-Math.atan2(dir.y,Math.hypot(dir.x,dir.z)),-1.22,1.22);updateCamera(1,true);updateHud();renderScene();return {target:placedLightTarget()?.id??null};}for(const look of kind==='ground'?[1.19,.98,.76]:[.03,.18,-.18,.35])for(let angle=0;angle<PI*2;angle+=PI/8){yaw=angle;pitch=look;updateCamera(1,true);const hit=aimLightSurface();if(!hit?.face||hit.point.distanceTo(hunter.root.position.clone().add(v3(0,.9,0)))>4.2)continue;const normal=hit.face.normal.clone().applyMatrix3(new T.Matrix3().getNormalMatrix(hit.object.matrixWorld)).normalize();if(normal.dot(lightSurfaceRay.ray.direction)>0)normal.negate();if(kind==='ground'?normal.y>=.55:Math.abs(normal.y)<.55){updateHud();renderScene();return {point:hit.point.toArray(),normal:normal.toArray()};}}throw new Error('找不到适合放置的表面');},
    placementSupplies:()=>{if(!reviewParams.has('placementReview'))throw new Error('照明放置检查入口无效');materials.wood+=12;materials.copper+=8;materials.crystal+=4;},
    torchReview:()=>{if(!reviewParams.has('controlsReview'))throw new Error('火把测试入口无效');return {owned:equipment.torch,count:torchCount,lanternCount,placed:capturePlacedLights(),loadedPlaced:placedLightVisuals.size,activePlacedLights:placedPointLights.filter(l=>l.visible).length,held:torchHeld,lit:torchLit,lantern:equipment.lantern,lanternHeld,lanternLit,fuel:{torch:currentFuel('torch'),lantern:currentFuel('lantern')},fuelStock:{wood:materials.wood,crystal:materials.crystal},ignition:ignition?.elapsed??null,spare:spareFirst.visible||spareThird.visible,sparks:firstSparks.visible||thirdSparks.visible,arms:ignitionArms.visible,lanternVisible:lanternFirst.visible||lanternThird.visible,lanternFirst:lanternFirst.visible,lanternThird:lanternThird.visible,cameraMode,lightColor:world.mining.caveLight.color.getHex(),light:world.mining.caveLight.visible,distance:world.mining.caveLight.distance,first:torchFirst.visible,third:torchThird.visible,wood:materials.wood};},
    torchSupplies:()=>{if(!reviewParams.has('controlsReview'))throw new Error('火把测试入口无效');materials.wood+=4;materials.copper+=2;materials.crystal+=1;},
    touchSnapshot:()=>{if(!reviewParams.has('mobileReview'))throw new Error('触屏检查入口无效');return {controlMode,menu,position:hunter.root.position.toArray(),yaw,pitch,zoom,input:touchMove.toArray(),running:touchRunning,attacking:attackPointer!==null,viewPointers:viewPointers.size,dodge,vertical,attached,climbZ,climbAngle,tool,miningMode,stamina,hp,medicine,rope:ropeClimb,lock:Boolean(document.pointerLockElement),pixelRatio:renderer.getPixelRatio(),shadows:renderer.shadowMap.enabled,aspect:camera.aspect};},
    touchStep:(steps=20,render=true)=>{if(!reviewParams.has('mobileReview'))throw new Error('触屏检查入口无效');for(let i=0;i<steps&&menu==='play';i++)update(.05);if(render){updateLight();renderScene();}},
    touchHurt:()=>{if(!reviewParams.has('mobileReview'))throw new Error('触屏检查入口无效');hurt(22);updateHud();},
    naturalSnapshot:()=>({position:hunter.root.position.toArray(),tool,mode:miningMode,hp,currentCavern:playerCave()?.natural??null,habitats:world.mining.caverns.map(room=>({id:room.id,name:room.name,kind:room.kind,mega:Boolean(room.mega),source:room.sourceVein,stack:room.stack??null,floor:room.floor,center:V.cellBounds(room.center),discovered:room.discovered,cells:room.cells.map(record=>({id:record.id,...V.cellBounds(record.id),floor:record.floor,fluid:record.fluid||null,ceiling:record.floor+record.ceilingHeight}))})),knownCells:V.knownNaturalCells(world),rare:world.mining.ores.filter(ore=>ore.cavern!==undefined).map(ore=>({id:ore.id,type:ore.type,x:ore.x,y:ore.y,z:ore.z,cavern:ore.cavern,mined:ore.mined,visible:ore.visual.visible})),animals:world.mining.caveAnimals.map(animal=>({id:animal.id,type:animal.type,cavern:animal.cavern,boss:animal.boss?.attack.name||null,loot:animal.loot?.[0]||null,position:animal.root.position.toArray(),state:animal.state,hp:animal.hp,maxHp:animal.maxHp,alive:animal.alive,looted:animal.looted,visible:animal.root.visible,warning:Boolean(animal.warning?.visible)})),materials:{...materials},equipment:{...equipment},mining:V.captureMining(world),light:world.mining.caveLight.distance,fluid:playerFluid(),wet:inWater(),underRoof:underRoof()}),
    caveStep:(steps=20)=>{if(!reviewParams.has('caveReview'))throw new Error('天然洞穴检查入口无效');for(let i=0;i<steps;i++){updateHunter(.05);updateCaveAnimals(.05);}attackCooldown=attackAnimation=0;beast=selectBeast();updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    caveBossFixture:id=>{
      if(!reviewParams.has('caveBossReview'))throw new Error('地下巨兽检查入口无效');
      const animal=world.mining.caveAnimals[id];if(!animal?.boss)throw new Error('未知地下巨兽');
      const room=world.mining.caverns[animal.cavern];if(!room.discovered){const data=V.captureMining(world);data.caverns[room.id]=true;V.restoreMining(world,data);}
      const home=V.cellBounds(animal.home);animal.root.position.set(home.cx,room.floor+.035,home.cz);animal.state='roaming';animal.timer=0;animal.attackDelay=0;animal.warning.visible=false;animal.route.length=0;
      const target=room.cells.map(cell=>V.cellBounds(cell.id)).filter(b=>{const d=Math.hypot(b.cx-home.cx,b.cz-home.cz);return d>=2&&d<=3.4&&caveLine(v3(b.cx,room.floor+.025,b.cz),animal.root.position);})[0];
      if(!target)throw new Error('没有安全的测试站位');
      hp=stamina=100;dodge=vertical=0;equipment.basicBlade=true;tool='blade';firstPersonAction=null;attackCooldown=0;applyEquipment();teleport(target.cx,target.cz,room.floor+.025);yaw=Math.atan2(home.cx-target.cx,home.cz-target.cz);pitch=.10;updateCamera(1,true);updateHud();updateLight();renderScene();
      return {id,name:animal.name,attack:animal.boss.attack,loot:animal.boss.loot};
    },
    megaApproach:id=>{
      if(!reviewParams.has('megaReview'))throw new Error('大型洞穴检查入口无效');
      const room=world.mining.caverns[id];if(!room?.mega||room.discovered)throw new Error('需要未发现的大型洞穴');
      const original=V.captureMining(world),cells=new Set(room.cells.map(c=>c.id));
      for(const cell of room.cells)for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const delta=dx+dz*V.EXTENT,wall=cell.id+delta,entry=wall+delta;if(cells.has(wall)||cells.has(entry))continue;
        const a=V.cellBounds(entry),b=V.cellBounds(wall),y=cell.floor+.025,angle=Math.atan2(-dx,-dz);
        if([a,b].some(p=>V.protectedGround(p.cx,p.cz)||V.wetGround(p.cx,p.cz,2)||V.caveCell(p.cx,p.cz,y)))continue;
        const data={...original,tunnels:[...original.tunnels,[entry,cell.floor]]};V.restoreMining(world,data);
        if(room.discovered||V.tunnelPlan(v3(a.cx,y,a.cz),angle)?.id!==wall){V.restoreMining(world,original);continue;}
        equipment.basicPick=true;tool='pick';miningMode='side';applyEquipment();teleport(a.cx,a.cz,y);yaw=angle;pitch=.12;attackCooldown=0;updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();return {entry,wall,room:id};
      }
      throw new Error('未找到可开挖的大洞穴边界');
    },
    positionBiomeCell:(id,fluid=null)=>{if(!reviewParams.has('biomeReview'))throw new Error('群系检查入口无效');const room=world.mining.caverns[id],mining=V.captureMining(world);mining.caverns[id]=true;V.restoreMining(world,mining);const cell=room.cells.find(c=>(c.fluid||null)===fluid);if(!cell)throw new Error('没有对应洞穴地面');const b=V.cellBounds(cell.id);teleport(b.cx,b.cz,cell.floor+.025);yaw=0;pitch=.12;lavaBurnCooldown=.8;updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    positionLayerReview:(id,column)=>{if(!reviewParams.has('layerReview'))throw new Error('多层洞穴检查入口无效');const room=world.mining.caverns[id],record=room.cells.find(c=>c.id===column);if(!record)throw new Error('该洞层不包含此列');if(!room.discovered){if(room.stack!==undefined)throw new Error('深层洞室必须实际挖通');const data=V.captureMining(world);data.caverns[id]=true;V.restoreMining(world,data);}const b=V.cellBounds(column);teleport(b.cx,b.cz,record.floor+.025);yaw=0;pitch=.12;updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    shaftSnapshot:()=>{const pos=hunter.root.position;return {position:pos.toArray(),mode:miningMode,tool,cell:playerCave(),up:V.shaftTravel(pos,1),down:V.shaftTravel(pos,-1),rope:ropeClimb,shafts:V.knownShafts(),geometry:V.caveGeometryStats(world).vertices};},
    positionCaveTarget:(type,id)=>{if(!reviewParams.has('caveReview'))throw new Error('天然洞穴检查入口无效');const target=type==='ore'?world.mining.ores[id]:world.mining.caveAnimals[id],pos=type==='ore'?v3(target.x,target.y,target.z):target.root.position;if(!world.mining.caverns[target.cavern]?.discovered)throw new Error('先挖通天然洞穴');const cell=V.caveCell(pos.x,pos.z,pos.y);let placed=false;for(let i=0;i<8;i++){const a=i*PI/4,x=pos.x-Math.sin(a)*1.4,z=pos.z-Math.cos(a)*1.4,next=V.caveCell(x,z,cell.floor+.025);if(!next||next.openTop||Math.abs(next.floor-cell.floor)>.8||!caveLine(v3(x,next.floor+.025,z),pos))continue;teleport(x,z,next.floor+.025);yaw=a;pitch=.12;placed=true;break;}if(!placed){teleport(pos.x,pos.z,cell.floor+.025);yaw=0;pitch=.12;}beast=selectBeast();updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    tunnelSnapshot:()=>{const data=V.captureMining(world),pos=hunter.root.position;return {position:pos.toArray(),mode:miningMode,tool,underRoof:underRoof(),camera:camera.position.toArray(),cameraInTunnel:Boolean(V.tunnelAt(camera.position.x,camera.position.z,camera.position.y-.8)),light:world.mining.caveLight.visible,firstPerson:viewTools.visible,ceiling:Number.isFinite(V.tunnelCeiling(pos.x,pos.z,pos.y))?V.tunnelCeiling(pos.x,pos.z,pos.y):null,floor:groundLevel(pos.x,pos.z),surface:height(pos.x,pos.z),plan:V.tunnelPlan(pos,yaw),cells:data.tunnels.map(([id,floor])=>{const bounds=V.cellBounds(id),cell=V.tunnelAt(bounds.cx,bounds.cz,floor+.025);return {id,floor,x:bounds.cx,z:bounds.cz,openTop:cell.openTop,surface:height(bounds.cx,bounds.cz)};}),progress:data.progress,geometryVertices:V.caveGeometryStats(world).vertices,relief:V.caveGeometryStats(world).relief,openCells:world.mining.openCells.size,sideOres:world.mining.ores.slice(world.mining.baseOreCount).map(ore=>({id:ore.id,type:ore.type,x:ore.x,z:ore.z,y:ore.y,visible:ore.visual.visible,mined:ore.mined})),mining:data,materials:{...materials}};},
    tunnelAim:(angle,look=.15)=>{if(!reviewParams.has('tunnelReview'))throw new Error('矿洞检查需要隔离入口');cancelAnimationFrame(animationId);yaw=angle;pitch=look;updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    miningSnapshot:()=>({maxDepth:V.MAX_DIG_DEPTH,rope:ropeClimb,seed:V.currentSeed(),tool,position:hunter.root.position.toArray(),height:height(hunter.root.position.x,hunter.root.position.z),depth:V.excavatedDepth(hunter.root.position.x,hunter.root.position.z),wet:inWater(),materials:{...materials},equipment:{...equipment},target:pickTarget().toArray(),veins:world.mining.veins.map(vein=>({x:vein.x,z:vein.z,depth:V.excavatedDepth(vein.x,vein.z),terrainY:height(vein.x,vein.z),meshY:V.loadedTerrainY(world,vein.x,vein.z),ores:vein.ores.map(ore=>({id:ore.id,type:ore.type,y:ore.y,depth:ore.depth,hits:ore.hits,mined:ore.mined,visible:ore.visual.visible}))})),mining:V.captureMining(world),menu}),
    positionMiningVein:i=>{if(!reviewParams.has('miningReview'))throw new Error('采矿检查需要隔离入口');cancelAnimationFrame(animationId);const vein=world.mining.veins[i];teleport(vein.x,vein.z);yaw=0;pitch=1.05;zoom=5.8;beast=selectBeast();updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();},
    miningStep:(steps=24,render=true)=>{if(!reviewParams.has('miningReview'))throw new Error('采矿检查需要隔离入口');for(let i=0;i<steps;i++){updateHunter(.05);updateMiningDebris(.05);}attackCooldown=attackAnimation=0;beast=selectBeast();updateCamera(1,true);updateMiningAim();updateHud();updateLight();if(render)renderScene();},
    miningCamp:()=>{if(!reviewParams.has('miningReview'))throw new Error('采矿检查需要隔离入口');teleport(camp.x+1,camp.z+5);beast=selectBeast();updateCamera(1,true);updateHud();},
    miningHighlightSnapshot:()=>{if(!reviewParams.has('miningReview'))throw new Error('采矿检查需要隔离入口');updateMiningAim();const {marker,wallMarker}=world.mining,visible=wallMarker.visible?wallMarker:marker,mode=effectiveMiningMode();visible.updateWorldMatrix(true,false);const {rim,corners}=visible.userData.highlight,p=rim.geometry.attributes.position;const points=corners.map((corner,i)=>visible.localToWorld(v3().fromBufferAttribute(p,i*6)).toArray());return {mode,visible:visible.visible,wall:visible===wallMarker,color:visible.material.color.getHex(),fill:visible.material.opacity,center:visible.position.toArray(),points,terrain:points.map(([x,y,z])=>y-height(x,z)),target:pickTarget().toArray()};},
    mineralPreview:type=>{if(!reviewParams.has('mineralReview'))throw new Error('矿物模型检查需要隔离入口');if(mineralPreview){mineralPreview.ore.visual.position.copy(mineralPreview.position);mineralPreview.ore.visual.visible=mineralPreview.visible;mineralPreview=null;}if(!type)return null;const ore=world.mining.ores.find(o=>o.type===type);if(!ore)throw new Error('未找到实际矿物 '+type);mineralPreview={ore,position:ore.visual.position.clone(),visible:ore.visual.visible};const center=ground(camp.x+5,camp.z+9,.06);teleport(center.x+3,center.z+3);V.updateChunks(world,hunter.root.position);ore.visual.position.copy(center);ore.visual.visible=true;world.mining.marker.visible=world.mining.wallMarker.visible=false;hunter.model.visible=viewTools.visible=false;camera.position.copy(center.clone().add(v3(2,1.55,2.25)));camera.lookAt(center.clone().add(v3(0,.45,0)));updateLight();renderScene();return window.WildvaleHD?.miningDetails();},
    roofFixture:()=>{if(!reviewParams.has('roofReview'))throw new Error('覆土检查需要隔离入口');const vein=world.mining.veins[0],[x,z]=V.snapTerrain(vein.x,vein.z);V.digTerrain(world,x,z,10);const lip=()=>[4,6,8].flatMap(r=>[[x+r,z],[x-r,z],[x,z+r],[x,z-r]]).map(([x,z])=>({x,z,height:height(x,z)}));const before=lip();for(let i=0;i<3;i++)V.digTerrain(world,x,z,10);const after=lip();teleport(x,z);tool='pick';equipment.basicPick=true;applyEquipment();stamina=100;miningMode='down';cameraMode='first';pitch=.15;for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){yaw=angle;if(V.tunnelPlan(hunter.root.position,yaw))break;}updateCamera(1,true);updateMiningAim();updateHud();updateLight();renderScene();return {before,after,depth:V.excavatedDepth(x,z),mode:effectiveMiningMode(),plan:V.tunnelPlan(hunter.root.position,yaw),cuts:V.captureMining(world).cuts};},
    roofInspect:({ids,floor})=>{if(!reviewParams.has('roofReview'))throw new Error('覆土检查需要隔离入口');const offsets=[.02,.1,.2,.6,1,1.4,1.8,1.9,1.98];return {cuts:V.captureMining(world).cuts,mode:effectiveMiningMode(),cells:ids.map(id=>{const b=V.cellBounds(id),cell=V.tunnelAt(b.cx,b.cz,floor+.05);return {id,openTop:cell?.openTop,partialTop:cell?.partialTop,samples:offsets.flatMap(dx=>offsets.map(dz=>({x:b.x+dx,z:b.z+dz,surface:height(b.x+dx,b.z+dz),ceiling:Number.isFinite(V.tunnelCeiling(b.x+dx,b.z+dz,floor+.05))?V.tunnelCeiling(b.x+dx,b.z+dz,floor+.05):null})))};})};},
    wideTravel:(x,z)=>{if(!reviewParams.has('wideReview'))throw new Error('大地图检查入口无效');cancelAnimationFrame(animationId);teleport(clamp(x,-V.EXTENT+3,V.EXTENT-3),clamp(z,-V.EXTENT+3,V.EXTENT-3));updateCamera(1,true);updateHud();renderScene();return {position:hunter.root.position.toArray(),chunks:V.chunkSnapshot(world),biome:V.biomeAt(hunter.root.position.x,hunter.root.position.z)};},
    wideDig:()=>{if(!reviewParams.has('wideReview'))throw new Error('大地图检查入口无效');const pos=hunter.root.position,vein=world.mining.veins.find(v=>distance(v,pos)<55);if(!vein)throw new Error('附近没有矿脉');const before=V.excavatedDepth(vein.x,vein.z);V.digTerrain(world,vein.x,vein.z,3);mapImage=null;return {x:vein.x,z:vein.z,before,after:V.excavatedDepth(vein.x,vein.z)};},
    wideSnapshot:()=>{if(!reviewParams.has('wideReview'))throw new Error('大地图检查入口无效');return {extent:V.EXTENT,chunks:V.chunkSnapshot(world),remote:[...world.stream.remote],veins:world.mining.veins.map(v=>[v.x,v.z]),caverns:world.mining.caverns.length,herbs:world.herbs.length,food:world.foodSites.length,fauna:fauna.animals.length,territories:world.territories.size,giants:beasts.length,position:hunter.root.position.toArray()};},
    regionalGiants:()=>{if(!reviewParams.has('giantReview'))throw new Error('区域巨兽检查入口无效');return beasts.filter(a=>a.species.model).map(a=>({id:a.id,type:a.species.id,region:a.species.region,habitat:a.species.habitat,home:a.species.home,rest:a.species.rest,territory:a.species.territory,position:a.root.position.toArray(),adult:!young(a),hp:a.hp,parts:a.parts.map(p=>({key:p.key,name:p.name,broken:p.broken})),attack:a.species.attack.name,meshes:a.bodyMeshes.length+a.legMeshes.reduce((n,m)=>n+m.length,0)}));},
    regionalInspect:id=>{if(!reviewParams.has('giantReview'))throw new Error('区域巨兽检查入口无效');beast=beasts.find(a=>a.id===id);const pos=beast.root.position.clone();teleport(pos.x+8,pos.z+6);const center=pos.clone().add(v3(0,beast.species.bodyY,0));camera.position.copy(center.clone().add(v3(13,8,18)));camera.lookAt(center);V.updateChunks(world,pos);discoverHabitats();updateHud();updateLight();renderScene();return {type:beast.species.id,parts:beast.parts.length,meshes:beast.bodyMeshes.length,center:center.toArray()};},
    regionalAttack:(id,miss=false)=>{if(!reviewParams.has('giantReview'))throw new Error('区域巨兽检查入口无效');beast=beasts.find(a=>a.id===id);beast.state='pursuing';beast.attackDelay=0;beast.root.rotation.y=0;beast.slam=false;hp=100;stamina=100;dodge=0;const pos=beast.root.position.clone(),special=beast.species.attack;
      if(special.advance)for(let i=0;i<16;i++){beast.root.rotation.y=i*PI/8;const next=pos.clone().addScaledVector(facing(),special.advance);if((beast.species.amphibious||!V.wetGround(next.x,next.z))&&!blocksAdvance(next))break;}
      const target=pos.clone().addScaledVector(facing(),Math.max(2,(special.offset||0)+2));teleport(target.x,target.z,pos.y+.2);beginAttack(injuryProfile(),distance(hunter.root.position,pos));const shape=attackShape(),kind=attackType(),windup=beast.timer,heading=beast.root.rotation.y,hitPoint=shape.origin.clone().addScaledVector(facing(),shape.type==='circle'?.6:2);if(miss)teleport(pos.x-30,pos.z-30,pos.y+.2);else teleport(hitPoint.x,hitPoint.z,pos.y+.2);const contained=attackContains(hunter.root.position,shape);resolveAttack(injuryProfile());return {kind,shape:shape.type,range:shape.radius||shape.length,windup,contained,hp,stamina,moved:distance(pos,beast.root.position),turned:Math.abs(wrap(beast.root.rotation.y-heading)),state:beast.state};},
    regionalPart:id=>{if(!reviewParams.has('giantReview'))throw new Error('区域巨兽检查入口无效');beast=beasts.find(a=>a.id===id);const part=beast.parts[0],kind=beast.species.attack.kind,range=()=>{const s=attackShape(kind);return s.radius||s.length;},prior=range(),material=part.material,before=materials[material];const climbed=moveToPart(part);if(climbed){for(let i=0;i<part.threshold;i++){stamina=100;attackCooldown=0;attack();}}else if(attached)detach(false);const decreased=range(),collected=part.broken&&gatherBrokenPart(part);return {prior,decreased,climbed,broken:part.broken,collected,amount:materials[material]-before,material};},
    regionalPet:id=>{if(!reviewParams.has('giantReview'))throw new Error('区域巨兽检查入口无效');const animal=beasts.find(a=>a.id===id);return {ability:petAbility(animal).action,gear:Object.keys(petGearSlots).map(slot=>petGearFor(animal.species.id,slot)?.[1].name),skills:petSkillState(animal).book.active.name};},
    mobilityPrepare:id=>{if(!reviewParams.has('mobilityReview'))throw new Error('坐骑检查入口无效');beast=beasts.find(a=>a.id===id);if(!beast?.species.mobility)throw new Error('不是飞行或深水巨兽');sedateAnimal(beast,120);settleMobility(beast,35);const pos=beast.root.position.clone(),x=pos.x+2,z=pos.z;teleport(x,z,V.wetGround(x,z)?.22:height(x,z)+.04);materials.meatFeed+=6;materials.saddle+=2;openPetPanel(beast);},
    mobilityFeedDelay:()=>{if(!reviewParams.has('mobilityReview'))throw new Error('坐骑检查入口无效');updateTameTimers(3);refreshPetPanel(true);},
    oceanSnapshot:()=>{if(!reviewParams.has('oceanReview'))throw new Error('海洋检查入口无效');return {version:V.currentTerrainVersion(),resources:world.marineResources.map(r=>({id:r.id,type:r.type,position:r.position.toArray(),quantity:r.quantity,taken:r.taken})),fauna:fauna.animals.filter(a=>V.seaBiomes.includes(a.region)).map(a=>({type:a.def.id,region:a.region,position:a.root.position.toArray()})),materials:{...materials},light:world.mining.caveLight.visible};},
    oceanApproachResource:index=>{if(!reviewParams.has('oceanReview')||ridingBeast?.species.mobility!=='dive')throw new Error('海洋坐骑检查入口无效');const r=world.marineResources[index],pos=ridingBeast.root.position;pos.set(r.position.x,Math.max(height(r.position.x,r.position.z)+.65,diveSurface),r.position.z);placeRider(ridingBeast);updateCamera(1,true);updateHud();updateLight();renderScene();},
    mobilityStep:(steps=10)=>{if(!reviewParams.has('mobilityReview')||!ridingBeast)throw new Error('未骑乘坐骑');for(let i=0;i<steps;i++){beast=ridingBeast;updateBeast(.1);updateHunter(.1);}updateCamera(1,true);updateHud();updateLight();renderScene();},
    mobilitySnapshot:()=>{if(!reviewParams.has('mobilityReview'))throw new Error('坐骑检查入口无效');const a=ridingBeast||selectedPet,pos=a?.root.position;return {riding:ridingBeast?.id??null,type:a?.species?.id,mode:a?.species?.mobility,owned:owned(a),saddled:!!a?.tame?.saddled,position:pos?.toArray(),rider:hunter.root.position.toArray(),seat:a?.riderAnchor?point(a.riderAnchor).toArray():null,altitude:pos?pos.y-flightFloor(pos.x,pos.z):null,waterDepth:pos?V.waterDepth(pos.x,pos.z):null,bed:pos?height(pos.x,pos.z):null,camera:camera.position.toArray(),fog:scene.fog.far,sky:sky.visible,menu,loaded:V.chunkSnapshot(world).loaded.length};},
    mapSnapshot:()=>{const terrain=[],counts=Object.fromEntries(V.availableBiomes().map(([id])=>[id,0]));for(let z=-168;z<=168;z+=8)for(let x=-168;x<=168;x+=8){const h=height(x,z),biome=V.biomeAt(x,z,h);counts[biome]++;terrain.push([Math.round(h*1000),biome]);}return {seed:V.currentSeed(),camp:{...camp},lake:{...V.lake},ruins:{...ruins},terrain,counts,obstacles:world.obstacles.map(o=>({...o})),herbs:world.herbs.map(h=>h.point.toArray()),food:world.foodSites.map(f=>({position:f.position.toArray(),type:f.type,biome:f.biome,regeneration:f.regeneration})),wildlife:world.wildlife.map(prey=>prey.home.toArray()),habitats:world.habitats.map(h=>({id:h.species.id,home:[...h.species.home],rest:[...h.species.rest],homeBiome:V.biomeAt(...h.species.home),restBiome:V.biomeAt(...h.species.rest),route:h.species.route.map(q=>[...q])})),creatures:beasts.map(c=>({id:c.species.id,position:c.root.position.toArray()})),hunter:hunter.root.position.toArray()};},
    regenerateMap:(seed,terrainVersion=reviewParams.has('oceanReview')?4:reviewParams.has('wideReview')?3:2)=>{if(!reviewParams.has('mapReview')||!validSeed(seed))throw new Error('随机地图检查入口无效');cancelAnimationFrame(animationId);resetWorld(seed,terrainVersion);},
    showBiome:(id)=>{if(!reviewParams.has('mapReview'))throw new Error('随机地图检查入口无效');cancelAnimationFrame(animationId);started=true;menu='play';show('start',false);show('hud',true);let location;const species={rock:speciesList[0],grass:speciesList[1],wetland:speciesList[2]}[id];if(species){location=ground(...species.home);}else{for(let z=-120;z<=120&&!location;z+=8)for(let x=-120;x<=120;x+=8)if(V.biomeAt(x,z)===id&&height(x,z)>3){location=ground(x,z);break;}}if(!location)return;teleport(location.x+10,location.z-15);beast=selectBeast();const center=location.clone();camera.position.copy(ground(center.x+22,center.z-30,12));camera.lookAt(center.add(v3(0,2.5,0)));updateHud();updateLight();renderScene();},
    worldSnapshot:()=>captureWorld(),
    faunaModelInspect:async({id,type,state='resting',phase=0,angle=.9,distanceScale=3.4})=>{
      if(!reviewParams.has('faunaReview'))throw new Error('地表生物检查入口无效');let a=fauna.animals[id]||fauna.animals.find(animal=>animal.def.id===type);
      // 检查种子未生成的物种时，仅在隔离检查世界中建立同一真实动物实体。
      if(!a){const def=window.WildvaleFauna.catalog.find(def=>def.id===type);if(!def)throw new Error('未知动物 '+type);const home=ground(camp.x+14,camp.z+12,.04),root=V.group(world.world,home.toArray());a={id:fauna.animals.length,def,region:def.region,root,home,target:home.clone(),rig:null,hp:def.hp,alive:true,looted:false,state:'resting',timer:10,hunger:20,phase:0,attackDelay:0,victim:null};fauna.animals.push(a);}
      const pos=a.root.position.clone(),size=a.def.size;if(!window.WildvaleLibrary||!await window.WildvaleLibrary.preloadFauna(a.def))throw new Error('写实动物模型未加载 '+a.def.id);
      a.state=state;a.phase=phase;teleport(pos.x+3,pos.z+3,Math.max(height(pos.x+3,pos.z+3),pos.y));V.updateChunks(world,pos);beast=selectBeast();camera.position.copy(pos.clone().add(v3(Math.sin(a.root.rotation.y+angle)*size*distanceScale,size*1.08,Math.cos(a.root.rotation.y+angle)*size*distanceScale)));camera.lookAt(pos.clone().add(v3(0,size*.65,0)));viewTools.visible=false;updateLight();renderScene();return window.WildvaleLibrary.faunaSnapshot(a);
    },
    faunaLibraryCoverage:()=>{if(!reviewParams.has('faunaReview'))throw new Error('动物模型检查入口无效');const library=window.WildvaleLibrary;return {surface:window.WildvaleFauna.catalog.map(def=>({type:def.id,source:library.animalSource({def})})),caves:[...new Map(world.mining.caveAnimals.map(a=>[a.type,a])).values()].map(a=>({type:a.type,source:library.animalSource(a)})),legacy:world.wildlife.map(a=>library.animalSource(a)),giants:[...new Map(beasts.map(a=>[a.species.id,a])).values()].map(a=>({type:a.species.id,source:library.animalSource(a)}))};},
    legacyFaunaInspect:async({phase=0,angle=.9}={})=>{if(!reviewParams.has('faunaReview'))throw new Error('动物模型检查入口无效');const a=world.wildlife[0],library=window.WildvaleLibrary;if(!await library.preloadAnimal(a))throw new Error('山羚模型未加载');const pos=a.root.position.clone();a.phase=phase;teleport(pos.x+3,pos.z+3,Math.max(height(pos.x+3,pos.z+3),pos.y));V.updateChunks(world,pos);camera.position.copy(pos.clone().add(v3(Math.sin(a.root.rotation.y+angle)*3.4,1.25,Math.cos(a.root.rotation.y+angle)*3.4)));camera.lookAt(pos.clone().add(v3(0,.8,0)));viewTools.visible=false;updateLight();renderScene();return library.faunaSnapshot(a);},
    caveFaunaLibraryInspect:async type=>{if(!reviewParams.has('faunaReview'))throw new Error('动物模型检查入口无效');const a=world.mining.caveAnimals.find(animal=>animal.type===type),library=window.WildvaleLibrary;if(!a||!await library.preloadAnimal(a))throw new Error('洞穴动物未加载 '+type);library.set(a,true);try{return library.faunaSnapshot(a);}finally{library.set(a,false);}},
    faunaSnapshot:()=>{if(!reviewParams.has('faunaReview'))throw new Error('地表生物检查入口无效');return {catalog:fauna.catalog.map(def=>({...def})),state:fauna.capture(),animals:fauna.animals.map(a=>({id:a.id,type:a.def.id,region:a.region,biome:V.biomeAt(a.root.position.x,a.root.position.z),position:a.root.position.toArray(),loaded:!!a.rig,meshCount:a.rig?(()=>{let count=0;a.rig.model.traverse(n=>{if(n.isMesh)count++;});return count;})():0})),caves:world.mining.caverns.map(c=>({id:c.id,kind:c.kind,types:[...new Set(world.mining.caveAnimals.filter(a=>a.cavern===c.id).map(a=>a.type))]})),oldCaveAnimalCount:world.mining.legacyExpandedAnimalCount};},
    faunaInspect:id=>{if(!reviewParams.has('faunaReview'))throw new Error('地表生物检查入口无效');const a=fauna.animals[id],pos=a.root.position.clone(),size=a.def.size;teleport(pos.x+3,pos.z+3,Math.max(height(pos.x+3,pos.z+3),pos.y));beast=selectBeast();camera.position.copy(pos.clone().add(v3(3.6*size,2.7*size,4.5*size)));camera.lookAt(pos.clone().add(v3(0,a.def.motion==='fly'?0:size*.65,0)));fauna.observe(hunter.root.position,false);updateHud();updateLight();renderScene();},
    faunaHuntFixture:()=>{if(!reviewParams.has('faunaReview'))throw new Error('地表生物检查入口无效');const a=fauna.animals.find(a=>a.alive&&a.def.motion==='land'&&a.def.hp<=20&&distance(a.root.position,camp)>15&&beasts.every(b=>distance(a.root.position,b.root.position)>18)&&world.wildlife.every(b=>distance(a.root.position,b.root.position)>6)),pos=a.root.position;teleport(pos.x,pos.z-1.3);yaw=0;pitch=.2;equipment.basicBlade=true;tool='blade';applyEquipment();attackCooldown=0;stamina=100;beast=selectBeast();updateCamera(1,true);updateHud();return a.id;},
    faunaPredationFixture:()=>{if(!reviewParams.has('faunaReview'))throw new Error('地表生物检查入口无效');const predator=fauna.animals.find(a=>a.def.id==='shadowCat'&&a.alive),prey=fauna.animals.find(a=>a.def.id==='coneSquirrel'&&a.alive),allowed=window.WildvaleFauna.allowed;let location=null;for(let z=-155;z<=155&&!location;z+=4)for(let x=-155;x<=155;x+=4){if(!allowed(predator.def,x,z)||!allowed(prey.def,x+.8,z)||Math.abs(height(x,z)-height(x+.8,z))>.3||world.obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<o.r+3)||fauna.animals.some(a=>a.alive&&a!==predator&&a!==prey&&distance(a.root.position,{x,z})<10)||beasts.some(a=>distance(a.root.position,{x,z})<16))continue;location=ground(x,z,.04);break;}if(!location)throw new Error('找不到安全的捕食检查地点');predator.root.position.copy(location);prey.root.position.copy(ground(location.x+.8,location.z,.04));predator.hunger=95;predator.attackDelay=0;predator.state='roaming';prey.state='resting';prey.timer=20;teleport(155,-150);return {predator:predator.id,prey:prey.id};},
    faunaStep:seconds=>{if(!reviewParams.has('faunaReview'))throw new Error('地表生物检查入口无效');for(let i=0;i<Math.ceil(seconds*10);i++)fauna.update(.1,{player:hunter.root.position,underground:underRoof(),giants:beasts,clock:timeOfDay,hurt,say,dodging:false});updateHud();renderScene();},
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
  try{initialize();$('startBtn').disabled=false;$('startBtn').firstChild.textContent='进入山谷 ';readWorldSave();bind();installReview();animationId=requestAnimationFrame(frame);prepareGameCache();if(preferredQuality==='high')selectGraphicsQuality('high');}catch(error){console.error(error);$('error').textContent=String(error);show('start',false);show('failure',true);}
})();
