/* 自动化工厂。格点、机器缓存和连接拓扑属于世界存档，三维实体按格点重建。 */
(() => {
  'use strict';
  const V=window.Valley,{T,p,geo,group,shape}=V;
  const Housing=window.WildvaleHousing,houseTypes=Housing.types;
  const $=id=>document.getElementById(id),CELL=4,TICK=.85,MAX_CELLS=400,GRID=4;
  const dirs=[[0,1],[-1,0],[0,-1],[1,0]],arrows=['↑','→','↓','←'];
  const SHIELD_WIDTH=4,SHIELD_THICKNESS=.62,SHIELD_HEIGHT=3.4,REACTOR_RADIUS=18,REACTOR_COOLDOWN=5;
  const labels={wood:'木材',stone:'石块',copper:'铜矿',iron:'铁矿',crystal:'晶矿',sulfur:'硫磺',coal:'煤矿',copperIngot:'铜锭',ironIngot:'铁锭',steel:'钢材',powder:'火药',ammo:'子弹',beltKit:'传送带件',pipeKit:'管道件',cableKit:'线缆件',plantFeed:'草饲料',meatFeed:'肉食',sleepHerb:'眠羽草',sleepDart:'眠羽矢',saddle:'鞍具',steam:'蒸汽动力',power:'电能'};
  Object.assign(labels,{crudeOil:'原油',lubricant:'润滑油',coolant:'冷却油',water:'水',ice:'冰块',heatCreature:'热能生物',captureCell:'捕捉罐',cookedMeat:'熟肉',ration:'口粮',nuclearOre:'辉核矿',wafer:'晶圆',chip:'芯片',sealedFuel:'核燃料盒',depletedUranium:'贫铀'});
  const oreKinds=['copper','iron','crystal','sulfur','coal'];
  const solid=Object.keys(labels).filter(key=>key!=='steam'&&key!=='power');
  const types={
    tent:{name:'帐篷',glyph:'帐',requires:'buildHammer',cost:{wood:6,stone:2},kind:'building'},
    campfire:{name:'营火',glyph:'火',requires:'buildHammer',cost:{wood:4,stone:6},kind:'building'},
    campWorkbench:{name:'营地工作台',glyph:'台',requires:'buildHammer',cost:{wood:6,stone:2},kind:'building'},
    woodCrate:{name:'木箱',glyph:'箱',requires:'buildHammer',cost:{wood:6},kind:'storage'},
    belt:{name:'传送带',glyph:'带',requires:'weaponBench',cost:{beltKit:1},kind:'belt'},
    storage:{name:'储物箱',glyph:'箱',requires:'weaponBench',cost:{copperIngot:1},kind:'storage'},
    steamMine:{name:'蒸汽采矿机',glyph:'蒸采',requires:'steamEngine',cost:{ironIngot:2,copperIngot:1},kind:'mine',energy:'steam',rank:4,depth:2,duration:2},
    boiler:{name:'蒸汽锅炉',glyph:'锅炉',requires:'steamEngine',cost:{ironIngot:2,copperIngot:1},kind:'source',product:'steam',amount:24,duration:2},
    smelter:{name:'自动冶炼机',glyph:'冶炼',requires:'steamEngine',cost:{ironIngot:2,copperIngot:1},kind:'craft',recipes:['copper','iron','steel'],energy:'steam',duration:3},
    steamPipe:{name:'蒸汽管道',glyph:'蒸',requires:'steamEngine',cost:{pipeKit:1},kind:'pipe',energy:'steam'},
    electricMine:{name:'电力采矿机',glyph:'电采',requires:'industrialAssembly',cost:{steel:2,copperIngot:1},kind:'mine',energy:'power',rank:5,depth:2.65,duration:1},
    generator:{name:'发电机',glyph:'发电',requires:'industrialGenerator',cost:{steel:2,copperIngot:1},kind:'source',product:'power',amount:32,duration:2},
    assembler:{name:'自动制造机',glyph:'制造',requires:'industrialAssembly',cost:{steel:2,copperIngot:1},kind:'craft',recipes:['powder','ammo','bulkAmmo','beltKit','pipeKit','cableKit'],energy:'power',duration:2},
    powerPipe:{name:'电力线缆',glyph:'电',requires:'industrialGenerator',cost:{cableKit:1},kind:'pipe',energy:'power'},
    waterPipe:{name:'冷却水管',requires:'waterPumpResearch',cost:{pipeKit:1},kind:'pipe',energy:'water'},
    oilWell:{name:'蒸汽油井',requires:'oilWellResearch',cost:{ironIngot:4,pipeKit:2},kind:'source',product:'crudeOil',amount:4,duration:3,energy:'steam',fuel:null,heat:2},
    refinery:{name:'油料炼制机',requires:'oilWellResearch',cost:{ironIngot:4,copperIngot:2},kind:'craft',recipes:['lubricant','coolant'],energy:'steam',duration:3,heat:3},
    waterPump:{name:'抽水机',requires:'waterPumpResearch',cost:{ironIngot:3,pipeKit:2},kind:'source',product:'water',amount:8,duration:2,energy:'steam',fuel:null,heat:1},
    refrigerator:{name:'制冰机',requires:'refrigeration',cost:{steel:3,copperIngot:2},kind:'craft',recipes:['ice'],energy:'power',duration:3,heat:3},
    solarPanel:{name:'太阳能板',requires:'solarResearch',cost:{steel:2,crystal:3,copperIngot:2},kind:'source',product:'power',amount:14,duration:2,fuel:null,heat:0},
    solarMirror:{name:'聚光太阳能塔',requires:'solarResearch',cost:{steel:4,crystal:4,copperIngot:2},kind:'source',product:'power',amount:24,duration:2,fuel:null,heat:3},
    thermalGenerator:{name:'生物热能发电机',requires:'bioHeatResearch',cost:{steel:4,ironIngot:2,crystal:2},kind:'source',product:'power',amount:20,duration:3,fuel:{meatFeed:1},heat:4},
    waferFab:{name:'晶圆加工机',glyph:'晶圆',requires:'semiconductorResearch',cost:{steel:3,copperIngot:2},kind:'craft',recipes:['wafer'],energy:'power',powerCost:2,duration:2,heat:2},
    lithography:{name:'光刻机',glyph:'光刻',requires:'semiconductorResearch',cost:{steel:4,copperIngot:3,crystal:2},kind:'craft',recipes:['chip'],energy:'power',powerCost:4,duration:2,heat:3},
    chipAssembler:{name:'智能制造机',glyph:'智造',requires:'semiconductorResearch',cost:{steel:4,chip:2,copperIngot:2},kind:'craft',recipes:['bulkAmmo','beltKit','pipeKit','cableKit'],energy:'power',powerCost:2,duration:1,heat:2},
    fuelPacker:{name:'核燃料封装机',glyph:'封装',requires:'reactorResearch',cost:{steel:4,chip:1},kind:'craft',recipes:['sealedFuel'],energy:'power',powerCost:3,duration:3,heat:2},
    reactor:{name:'辉核反应堆',glyph:'核能',requires:'reactorResearch',cost:{steel:8,chip:3,copperIngot:3},kind:'source',product:'power',amount:56,duration:2,fuel:{sealedFuel:1},coolingWater:2},
    shieldWall:{name:'防辐射墙',glyph:'屏蔽',requires:'reactorResearch',cost:{stone:8,steel:2},kind:'building'}
  };
  const recipes={
    copper:{name:'铜锭',cost:{copper:1},output:{copperIngot:2}},iron:{name:'铁锭',cost:{iron:1},output:{ironIngot:2}},steel:{name:'钢材',cost:{ironIngot:2},output:{steel:2},requires:'steamPress'},
    powder:{name:'火药',cost:{sulfur:1},output:{powder:4},requires:'weaponBench'},ammo:{name:'子弹',cost:{powder:1,copper:1},output:{ammo:8},requires:'gunBench'},bulkAmmo:{name:'批量子弹',cost:{powder:1,copperIngot:1},output:{ammo:16},requires:'gunBench'},
    beltKit:{name:'传送带件',cost:{copperIngot:1},output:{beltKit:6}},pipeKit:{name:'管道件',cost:{ironIngot:1},output:{pipeKit:6}},cableKit:{name:'线缆件',cost:{copperIngot:1},output:{cableKit:6},requires:'industrialGenerator'},
    lubricant:{name:'润滑油',cost:{crudeOil:1},output:{lubricant:6}},coolant:{name:'冷却油',cost:{crudeOil:1},output:{coolant:5}},ice:{name:'冰块',cost:{water:2},output:{ice:2}},
    wafer:{name:'晶圆',cost:{crystal:2},output:{wafer:3}},chip:{name:'芯片',cost:{wafer:1,copperIngot:1},output:{chip:2}},
    sealedFuel:{name:'核燃料盒',cost:{nuclearOre:1,steel:1},output:{sealedFuel:2,depletedUranium:1}}
  };
  // 机器独立排热量、润滑需求与过热损伤；无运动件的光伏板无需润滑。
  const heatRatings={steamMine:3,boiler:5,smelter:5,electricMine:4,generator:4,assembler:2};
  const heatOf=def=>def.heat??0;
  for(const [id,heat] of Object.entries(heatRatings))types[id].heat=heat;
  const key=(x,z)=>`${x},${z}`,sum=stock=>Object.values(stock).reduce((a,b)=>a+b,0),count=(stock,item)=>stock[item]||0;
  function add(stock,item,amount){if(amount)stock[item]=count(stock,item)+amount;}
  function take(stock,item,amount){const rest=count(stock,item)-amount;if(rest>0)stock[item]=rest;else delete stock[item];}
  const enough=(stock,cost)=>Object.entries(cost).every(([item,amount])=>count(stock,item)>=amount);
  const transferCost=(from,cost)=>{for(const [item,amount] of Object.entries(cost))take(from,item,amount);};
  const itemColor=item=>({copper:p.bronze,iron:p.steel,coal:p.armor,sulfur:p.gold,crystal:p.blue,steel:p.steel,copperIngot:p.bronze,ironIngot:p.steel,powder:p.leather,ammo:p.bronze,beltKit:p.rock,pipeKit:p.bronze,cableKit:p.blue})[item]||p.lightRock;
  function makeBox(parent,material,pos,size){return shape(parent,geo.box,material,pos,size);}
  function tube(parent,material,a,b,diameter){const from=new T.Vector3(...a),to=new T.Vector3(...b),delta=to.clone().sub(from),center=from.clone().add(to).multiplyScalar(.5);const mesh=shape(parent,geo.cyl,material,center.toArray(),[diameter,delta.length(),diameter]);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return mesh;}
  function shieldBounds(cell){
    const acrossX=cell.structure.dir%2===1,x=cell.x*CELL,z=cell.z*CELL;
    const halfX=(acrossX?SHIELD_WIDTH:SHIELD_THICKNESS)/2,halfZ=(acrossX?SHIELD_THICKNESS:SHIELD_WIDTH)/2;
    return {minX:x-halfX,maxX:x+halfX,minY:cell.y,maxY:cell.y+SHIELD_HEIGHT,minZ:z-halfZ,maxZ:z+halfZ};
  }
  function crossesShield(from,to,bounds){
    let enter=0,exit=1;
    for(const [axis,min,max] of [['x',bounds.minX,bounds.maxX],['y',bounds.minY,bounds.maxY],['z',bounds.minZ,bounds.maxZ]]){
      const start=from[axis],span=to[axis]-start;
      if(Math.abs(span)<.0001){if(start<min||start>max)return false;continue;}
      const a=(min-start)/span,b=(max-start)/span;
      enter=Math.max(enter,Math.min(a,b));exit=Math.min(exit,Math.max(a,b));
      if(enter>exit)return false;
    }
    return true;
  }

  class Factory {
    constructor(options){this.options=options;this.housing=new Housing(this);this.cells=new Map();this.visuals=new Map();this.networks=new Map();this.clock=0;this.tickCount=0;this.center=[0,0];this.selected=[0,0];this.gridButtons=[];this.opened=false;}
    get world(){return this.options.world();} get materials(){return this.options.materials;} get equipment(){return this.options.equipment;}
    at(x,z){return this.cells.get(key(x,z));}
    primaryWorkbench(){for(const cell of this.cells.values())if(cell.structure?.type==='campWorkbench')return cell;return null;}
    workbenchNear(pos,range=8){for(const cell of this.cells.values())if(cell.structure?.type==='campWorkbench'&&Math.abs(pos.y-cell.y)<1.8&&Math.hypot(pos.x-cell.x*CELL,pos.z-cell.z*CELL)<range)return cell;return null;}
    storageCells(){return [...this.cells.values()].filter(cell=>types[cell.structure?.type]?.kind==='storage');}
    storageAt(point){if(!point)return null;const cell=this.at(...point);return types[cell?.structure?.type]?.kind==='storage'?cell:null;}
    storageItems(cell){return types[cell?.structure?.type]?.kind==='storage'?Object.keys(cell.structure.output).filter(item=>solid.includes(item)):[];}
    acceptsStorage(item){return solid.includes(item);}
    withdrawStorage(point,item,amount){const cell=this.storageAt(point);if(!cell||!solid.includes(item)||!Number.isSafeInteger(amount)||amount<=0)return 0;const stock=cell.structure.output,moved=Math.min(amount,count(stock,item));take(stock,item,moved);return moved;}
    depositStorage(point,item,amount){const cell=this.storageAt(point);if(!cell||!solid.includes(item)||!Number.isSafeInteger(amount)||amount<=0)return 0;const stock=cell.structure.output,moved=Math.min(amount,128-sum(stock));add(stock,item,moved);return moved;}
    neighbor(cell,dir){const [dx,dz]=dirs[dir];return this.at(cell.x+dx,cell.z+dz);}
    get selectedCell(){return this.at(...this.selected);}
    reset(){this.housing.reset();for(const visual of this.visuals.values())visual.root.removeFromParent();this.visuals.clear();this.cells.clear();this.networks.clear();this.clock=0;this.tickCount=0;}
    capture(){return {version:1,ticks:this.tickCount,clock:this.clock,...(this.housing.tiles.size?{houses:this.housing.capture()}:{}),cells:[...this.cells.values()].map(cell=>({x:cell.x,z:cell.z,y:cell.y,pipe:cell.pipe,structure:cell.structure?{type:cell.structure.type,dir:cell.structure.dir,recipe:cell.structure.recipe,energy:cell.structure.energy,input:{...cell.structure.input},output:{...cell.structure.output},progress:cell.structure.progress,heat:cell.structure.heat??0,serviceTicks:cell.structure.serviceTicks??0,ruined:!!cell.structure.ruined,...(cell.structure.lastActiveTick===undefined?{}:{lastActiveTick:cell.structure.lastActiveTick})}:null}))};}
    static valid(data){
      if(data===undefined)return true;
      if(!data||data.version!==1||!Number.isSafeInteger(data.ticks)||data.ticks<0||!Number.isFinite(data.clock)||data.clock<0||data.clock>=TICK+.001||!Array.isArray(data.cells)||data.cells.length>MAX_CELLS)return false;
      const ids=new Set(),validStock=(record,limit)=>record&&typeof record==='object'&&!Array.isArray(record)&&Object.entries(record).every(([item,n])=>Object.hasOwn(labels,item)&&Number.isSafeInteger(n)&&n>0)&&sum(record)<=limit;
      for(const cell of data.cells){if(!cell||!Number.isInteger(cell.x)||!Number.isInteger(cell.z)||Math.abs(cell.x*CELL)>V.EXTENT-4||Math.abs(cell.z*CELL)>V.EXTENT-4||!Number.isFinite(cell.y)||cell.y< -120||cell.y>(V.currentTerrainVersion()>=3?140:100)||![null,'steam','power','water'].includes(cell.pipe)||(!cell.structure&&!cell.pipe)||ids.has(key(cell.x,cell.z)))return false;ids.add(key(cell.x,cell.z));
        const n=cell.structure;if(!n)continue;const def=types[n.type];if(!def||def.kind==='pipe'||!Number.isInteger(n.dir)||n.dir<0||n.dir>3||!Number.isInteger(n.progress)||n.progress<0||n.progress>=(def.duration||1)||!validStock(n.input,32)||!validStock(n.output,def.kind==='storage'?128:def.kind==='belt'?1:64))return false;
        if(def.kind==='mine'&&n.recipe!=='all'&&!oreKinds.includes(n.recipe)||def.kind==='craft'&&!def.recipes.includes(n.recipe)||!['mine','craft'].includes(def.kind)&&n.recipe!==null)return false;
        if(def.kind==='mine'&&n.energy!==def.energy||def.kind==='craft'&&(n.type==='smelter'?!['steam','power'].includes(n.energy):n.energy!==def.energy)||!['mine','craft'].includes(def.kind)&&n.energy!==(def.energy||null))return false;
        if(n.heat!==undefined&&(!Number.isFinite(n.heat)||n.heat<0||n.heat>100)||n.serviceTicks!==undefined&&(!Number.isSafeInteger(n.serviceTicks)||n.serviceTicks<0)||n.ruined!==undefined&&typeof n.ruined!=='boolean')return false;
        if(n.lastActiveTick!==undefined&&(n.type!=='reactor'||!Number.isSafeInteger(n.lastActiveTick)||n.lastActiveTick<0||n.lastActiveTick>data.ticks))return false;
      }return Housing.valid(data.houses,data.cells);
    }
    restore(data){this.reset();if(!data)return;this.clock=data.clock;this.tickCount=data.ticks;for(const saved of data.cells){const cell=JSON.parse(JSON.stringify(saved));if(cell.structure)cell.structure.status='待机';this.cells.set(key(cell.x,cell.z),cell);}this.rebuildNetworks();for(const cell of this.cells.values())this.rebuildVisual(cell);this.housing.restore(data.houses);}
    physical(x,z){return {x:x*CELL,z:z*CELL};}
    accessible(cell){const pos=this.options.player();return !!cell&&!this.options.underground()&&Math.hypot(pos.x-cell.x*CELL,pos.z-cell.z*CELL)<=24;}
    nearVein(x,z){const pos=this.physical(x,z);return this.world.mining.veins.filter(v=>Math.hypot(v.x-pos.x,v.z-pos.z)<=6.1).sort((a,b)=>Math.hypot(a.x-pos.x,a.z-pos.z)-Math.hypot(b.x-pos.x,b.z-pos.z))[0]||null;}
    oreFor(cell){const vein=this.nearVein(cell.x,cell.z);if(!vein)return null;const filter=cell.structure.recipe;return this.world.mining.ores.filter(ore=>!ore.mined&&ore.cavern===undefined&&ore.x===vein.x&&ore.z===vein.z&&(filter==='all'||ore.type===filter)).sort((a,b)=>a.depth-b.depth)[0]||null;}
    groundBlocked(pos,type){if(V.wetGround(pos.x,pos.z)&&!(["mine","craft","source","pipe"].includes(types[type]?.kind)&&V.waterDepth(pos.x,pos.z)<2.8))return true;if(!V.protectedGround(pos.x,pos.z))return false;if(!['tent','campfire','woodCrate'].includes(type)||Math.hypot(pos.x-V.camp.x,pos.z-V.camp.z)>=12)return true;return [this.world.weaponBench,this.world.gunBench,...Object.values(this.world.techMachines)].some(node=>{const p=node.getWorldPosition(new T.Vector3());return Math.hypot(pos.x-p.x,pos.z-p.z)<2.5;});}
    placement(x,z,type,dir=1,material='wood'){if(Object.hasOwn(houseTypes,type))return this.housing.placement(x,z,type,dir,material);const def=types[type],cell=this.at(x,z),pos=this.physical(x,z),player=this.options.player();if(!def)return '未知设备';if(this.housing.at(x,z))return '此格已有房屋地基';if(!this.equipment[def.requires])return def.requires==='buildHammer'?'需要建筑锤':'尚未解锁对应科技';if(this.options.underground())return '请回到地表建造';if(Math.hypot(player.x-pos.x,player.z-pos.z)>24)return '超出附近建造范围';if(Math.abs(pos.x)>V.EXTENT-4||Math.abs(pos.z)>V.EXTENT-4||this.groundBlocked(pos,type))return '此处无法建造';if(!cell&&V.excavatedDepth(pos.x,pos.z)>2)return '深坑无法直接建造';if(def.kind==='pipe'?cell?.pipe:cell?.structure)return '该层格子已被占用';if(!cell&&this.cells.size>=MAX_CELLS)return '工厂格点已达到上限';if(def.kind==='mine'&&!this.nearVein(x,z))return '采矿机需要靠近矿脉（6 米内）';if(type==='oilWell'&&!this.oilBearing(pos))return '此处没有石油储层';if(type==='waterPump'&&!this.nearWater(pos))return '抽水机需要靠近水源';if(!enough(this.materials,def.cost))return '缺少建造材料';return '';}
    build(x,z,type,dir=1,material='wood'){if(Object.hasOwn(houseTypes,type))return this.housing.build(x,z,type,dir,material);const error=this.placement(x,z,type,dir);if(error)return error;let cell=this.at(x,z);const def=types[type],pos=this.physical(x,z);if(!cell){cell={x,z,y:V.wetGround(pos.x,pos.z)?Math.max(.21,V.height(pos.x,pos.z)+.04):V.height(pos.x,pos.z)+.04,pipe:null,structure:null};this.cells.set(key(x,z),cell);}transferCost(this.materials,def.cost);if(def.kind==='pipe')cell.pipe=def.energy;else cell.structure={type,dir,recipe:def.kind==='mine'?'all':def.kind==='craft'?def.recipes[0]:null,energy:def.energy||null,input:{},output:{},progress:0,status:'待机'};this.topologyChanged(cell);return `已建造${def.name}`;}
    remove(x,z,pipeOnly=false){const cell=this.at(x,z);if(!cell)return '该处没有设备';if(!this.accessible(cell))return '请在地表靠近设备';const n=cell.structure,type=pipeOnly?(cell.pipe==='steam'?'steamPipe':cell.pipe==='power'?'powerPipe':cell.pipe==='water'?'waterPipe':null):n?.type;if(!type)return '所选层没有设备';if(!pipeOnly){for(const stock of [n.input,n.output])for(const [item,amount] of Object.entries(stock))add(this.materials,item,amount);cell.structure=null;}else cell.pipe=null;for(const [item,amount] of Object.entries(types[type].cost))add(this.materials,item,Math.floor(amount/2));if(!cell.structure&&!cell.pipe)this.cells.delete(key(x,z));this.topologyChanged(cell);return `已拆除${types[type].name}，返还50%建材（向下取整）及全部库存`;}
    demolitionTargets(pos){const targets=this.housing.demolitionTargets(pos);for(const [id,visual] of this.visuals){const cell=this.cells.get(id);if(!cell||visual.root.position.distanceTo(pos)>7)continue;if(cell.structure&&visual.structure)targets.push({node:visual.structure,cell,pipeOnly:false,name:types[cell.structure.type].name});if(cell.pipe&&visual.pipe)targets.push({node:visual.pipe,cell,pipeOnly:true,name:cell.pipe==='steam'?'蒸汽管道':cell.pipe==='water'?'冷却水管':'电力线缆'});}return targets;}
    topologyChanged(cell){this.rebuildNetworks();this.rebuildVisual(cell);for(const dir of dirs){const adjacent=this.at(cell.x+dir[0],cell.z+dir[1]);if(adjacent)this.rebuildVisual(adjacent);}this.options.changed();}
    config(cell,dir,recipe,energy){const n=cell?.structure;if(!n)return '请选择设备';if(!this.accessible(cell))return '请在地表靠近设备';const def=types[n.type];if(Number.isInteger(dir)&&dir>=0&&dir<4)n.dir=dir;if(def.kind==='mine'&&(recipe==='all'||oreKinds.includes(recipe))&&n.recipe!==recipe){n.recipe=recipe;n.progress=0;}if(def.kind==='craft'&&def.recipes.includes(recipe)&&(!recipes[recipe].requires||this.equipment[recipes[recipe].requires])&&n.recipe!==recipe){n.recipe=recipe;n.progress=0;}if(n.type==='smelter'&&['steam','power'].includes(energy)&&(energy==='steam'||this.equipment.industrialGenerator)&&n.energy!==energy){n.energy=energy;n.progress=0;}this.rebuildVisual(cell);this.options.changed();return '已更新设备配置';}
    inputCost(n){const def=types[n.type];return def.kind==='source'?(Object.hasOwn(def,'fuel')?def.fuel:{coal:1}):def.kind==='craft'?recipes[n.recipe].cost:null;}
    receiver(n,item){if(!n||!solid.includes(item))return null;const def=types[n.type],kind=def.kind;if(kind==='belt')return sum(n.output)<1?n.output:null;if(kind==='storage')return sum(n.output)<128?n.output:null;const cost=this.inputCost(n),service=heatOf(def)>0&&['lubricant','coolant','water'].includes(item)||def.coolingWater&&item==='water'||n.type==='thermalGenerator'&&item==='heatCreature'&&count(n.input,item)<1;return ((cost&&Object.hasOwn(cost,item))||service)&&sum(n.input)<32?n.input:null;}
    oilBearing(pos){const seed=V.currentSeed()??19341,phase=Math.sin(pos.x*.012+seed%91)*Math.cos(pos.z*.011+seed%73);return !V.wetGround(pos.x,pos.z)&&phase>-.34;}
    nearWater(pos){return [[0,0],[4,0],[-4,0],[0,4],[0,-4]].some(([x,z])=>V.wetGround(pos.x+x,pos.z+z));}
    climate(cell){const pos=this.physical(cell.x,cell.z);return this.options.climate?.(pos)||{temperature:18,rain:false,sun:1};}
    service(cell){const n=cell.structure,def=types[n.type],heat=heatOf(def);if(!heat)return true;
      const c=this.climate(cell),pos=this.physical(cell.x,cell.z),wet=V.wetGround(pos.x,pos.z),naturalCooling=wet||c.rain,hot=c.temperature>=32,cold=c.temperature<=7;
      n.heat??=0;n.serviceTicks??=0;n.serviceTicks++;
      const oil=count(n.input,'lubricant')>0,coolant=count(n.input,'coolant')>0,network=this.coolingNetwork(cell),water=count(n.input,'water')>0||network&&network.sources.some(source=>count(source.output,'water')>0);
      if(oil&&n.serviceTicks%8===0)take(n.input,'lubricant',1);
      if(!naturalCooling&&!cold&&coolant&&n.serviceTicks%Math.max(2,12-heat)===0)take(n.input,'coolant',1);
      if(hot&&!naturalCooling&&water&&n.serviceTicks%Math.max(2,9-heat)===0){if(count(n.input,'water'))take(n.input,'water',1);else{const source=network.sources.find(source=>count(source.output,'water')>0);if(source)take(source.output,'water',1);}}
      const dryHot=hot&&!naturalCooling&&!water,overload=dryHot?heat*1.9+Math.max(0,c.temperature-35)*.35:!cold&&!naturalCooling&&!coolant?heat*.35:-heat*1.5;
      n.heat=Math.max(0,Math.min(dryHot?100:85,n.heat+overload));
      if(n.heat>=100){n.ruined=true;n.status='过热报废';return false;}
      if(!oil&&n.serviceTicks%2===1){n.status='缺润滑油 · 半速';return false;}
      if(n.heat>60&&!coolant&&!naturalCooling&&n.serviceTicks%3===0){n.status='缺冷却油 · 降速';return false;}
      return true;
    }
    coolingNetwork(cell){const own=this.networks.get(key(cell.x,cell.z));if(own?.energy==='water')return own;for(const [dx,dz] of dirs){const network=this.networks.get(key(cell.x+dx,cell.z+dz));if(network?.energy==='water')return network;}return null;}
    load(cell,item,amount){const n=cell?.structure;if(!n)return '请选择设备';if(!this.accessible(cell))return '请在地表靠近设备';if(!Number.isSafeInteger(amount)||amount<1)return '数量需要是正整数';const target=this.receiver(n,item);if(!target)return '设备不接收此材料，或缓存已满';const limit=types[n.type].kind==='belt'?1:types[n.type].kind==='storage'?128:32,accepted=Math.min(amount,count(this.materials,item),limit-sum(target));if(accepted<=0)return '没有可存入的材料';take(this.materials,item,accepted);add(target,item,accepted);this.options.changed();return `已存入 ${labels[item]} ×${accepted}`;}
    collect(cell){const n=cell?.structure;if(!n)return '请选择设备';if(!this.accessible(cell))return '请在地表靠近设备';let total=0;for(const stock of [n.input,n.output])for(const [item,amount] of Object.entries(stock)){add(this.materials,item,amount);delete stock[item];total+=amount;}if(total)this.options.changed();return total?`已取出 ${total} 份物品`:'设备缓存为空';}
    rebuildNetworks(){this.networks.clear();for(const cell of this.cells.values()){const start=key(cell.x,cell.z);if(!cell.pipe||this.networks.has(start))continue;const network={energy:cell.pipe,sources:[]},queue=[cell];this.networks.set(start,network);for(let i=0;i<queue.length;i++){const current=queue[i],n=current.structure;if(n&&types[n.type].product===network.energy&&!network.sources.includes(n))network.sources.push(n);for(const [dx,dz] of dirs){const other=this.at(current.x+dx,current.z+dz),id=key(current.x+dx,current.z+dz);if(network.energy==='water'&&other?.structure?.type==='waterPump'&&!network.sources.includes(other.structure))network.sources.push(other.structure);if(other?.pipe===network.energy&&!this.networks.has(id)){this.networks.set(id,network);queue.push(other);}}}}}
    availableEnergy(cell,kind){const network=this.networks.get(key(cell.x,cell.z));if(network?.energy!==kind)return 0;return network.sources.reduce((amount,n)=>amount+count(n.output,kind),0);}
    radiationAt(position){
      let rate=0,walls;
      for(const cell of this.cells.values()){
        const n=cell.structure;if(n?.type!=='reactor'||n.lastActiveTick===undefined)continue;
        const heat=1-(this.tickCount-n.lastActiveTick)/REACTOR_COOLDOWN;if(heat<=0)continue;
        const source={x:cell.x*CELL,y:cell.y+1.5,z:cell.z*CELL};
        const distance=Math.hypot(position.x-source.x,position.y-source.y,position.z-source.z);if(distance>=REACTOR_RADIUS)continue;
        walls??=[...this.cells.values()].filter(candidate=>candidate.structure?.type==='shieldWall').map(shieldBounds);
        let strength=14*heat*(1-distance/REACTOR_RADIUS)**2;
        for(const wall of walls)if(crossesShield(source,position,wall))strength*=.12;
        rate+=strength;
      }
      return rate;
    }
    useEnergy(cell,kind,amount){if(this.availableEnergy(cell,kind)<amount)return false;const network=this.networks.get(key(cell.x,cell.z));for(const n of network.sources){const usage=Math.min(amount,count(n.output,kind));take(n.output,kind,usage);amount-=usage;if(!amount)break;}return true;}
    process(cell){const n=cell.structure,def=types[n.type];if(['belt','storage','building'].includes(def.kind))return;
      if(n.ruined){n.status='过热报废';return;}
      if(n.type==='waterPump'&&(!this.nearWater(this.physical(cell.x,cell.z))||this.climate(cell).temperature<-5)){n.status='等待可用水源';return;}
      if(n.type==='thermalGenerator'&&!count(n.input,'heatCreature')){n.status='等待热能生物';return;}
      if(['solarPanel','solarMirror'].includes(n.type)&&this.climate(cell).sun<.22){n.status='等待日光';return;}
      let cost=this.inputCost(n),product=null,ore=null;if(def.kind==='source')product={[def.product]:def.amount};else if(def.kind==='craft'){const recipe=recipes[n.recipe];if(recipe.requires&&!this.equipment[recipe.requires]){n.status='需要对应科技';return;}product=recipe.output;}else{ore=this.oreFor(cell);if(!ore){n.status='附近矿石已采尽';n.progress=0;return;}if(V.miningLayer(V.miningDepthAt(ore.x,ore.z,ore.y)).rank>def.rank){n.status='需要更高级采矿机';n.progress=0;return;}if(V.height(ore.x,ore.z)<=ore.y+.52)product={[ore.type]:ore.type==='crystal'?1:2};}
      if(cost&&!enough(n.input,cost)){n.status='等待原料';return;}if(product&&sum(n.output)+sum(product)>64){n.status='输出缓存已满';return;}
      const energyCost=def.powerCost??1;
      if(n.energy&&this.availableEnergy(cell,n.energy)<energyCost){n.status=cell.pipe!==n.energy?'需要接入管线':'等待动力';return;}
      const cooling=def.coolingWater?[n.input,...(this.coolingNetwork(cell)?.sources||[]).map(source=>source.output)]:[];
      if(def.coolingWater&&cooling.reduce((total,stock)=>total+count(stock,'water'),0)<def.coolingWater){n.status='缺冷却水 · 已停机';return;}
      if(!this.service(cell))return;
      if(n.type==='reactor')n.lastActiveTick=this.tickCount;
      if(++n.progress<def.duration){n.status='生产中';return;}n.progress=0;
      if(ore&&!product){if(!V.digTerrain(this.world,ore.x,ore.z,def.depth,def.rank)){n.status='矿层无法继续开挖';return;}this.options.terrain();for(const other of this.cells.values())if(Math.hypot(other.x*CELL-ore.x,other.z*CELL-ore.z)<12)this.rebuildVisual(other);}
      else if(ore){ore.mined=true;ore.hits=Math.max(ore.hits,2);V.refreshMining(this.world);this.options.mined(ore.type);}
      if(n.energy)this.useEnergy(cell,n.energy,energyCost);if(cost)transferCost(n.input,cost);
      let water=def.coolingWater||0;
      for(const stock of cooling){const used=Math.min(water,count(stock,'water'));take(stock,'water',used);water-=used;if(!water)break;}
      if(product)for(const [item,amount] of Object.entries(product))add(n.output,item,amount);n.status=ore&&!product?'掘进中':'已完成一批';
    }
    moveItems(){const moves=[],reserved=new Map();for(const cell of this.cells.values()){const n=cell.structure;if(!n)continue;const next=this.neighbor(cell,n.dir)?.structure;if(!next)continue;
        for(const item of Object.keys(n.output)){if(!solid.includes(item)||!count(n.output,item))continue;const target=this.receiver(next,item);if(!target)continue;const limit=types[next.type].kind==='belt'?1:types[next.type].kind==='storage'?128:32;if(sum(target)+(reserved.get(target)||0)>=limit)continue;
          moves.push({from:n.output,to:target,item});reserved.set(target,(reserved.get(target)||0)+1);break;}}
      // 同一批次先记录再转移，防止物品沿连续传送带在单次更新中跳跃多个格子。
      for(const move of moves)take(move.from,move.item,1);for(const move of moves)add(move.to,move.item,1);
    }
    step(){this.tickCount++;const machines=[...this.cells.values()].filter(cell=>cell.structure);for(const cell of machines)if(types[cell.structure.type].kind==='source')this.process(cell);for(const cell of machines)if(types[cell.structure.type].kind!=='source')this.process(cell);this.moveItems();if(this.opened)this.refreshUI();}
    update(dt){if(!this.cells.size)return;this.clock+=dt;while(this.clock>=TICK){this.clock-=TICK;this.step();}}
    rebuildVisual(cell){const id=key(cell.x,cell.z),old=this.visuals.get(id);if(old){old.root.removeFromParent();this.visuals.delete(id);}if(!this.at(cell.x,cell.z))return;const pos=this.physical(cell.x,cell.z),root=group(this.world.world,[pos.x,cell.y,pos.z]),n=cell.structure,visual={root,item:null};this.visuals.set(id,visual);
      const lowered=cell.y-V.height(pos.x,pos.z);if(lowered>.15){for(const x of [-1.25,1.25])for(const z of [-1.25,1.25])makeBox(root,p.armor,[x,-lowered/2,z],[.13,lowered,.13]);}
      if(n){const model=group(root);visual.structure=model;model.rotation.y=(3-n.dir)*Math.PI/2;const def=types[n.type];
        if(n.type==='tent'){makeBox(model,p.wood,[0,.12,0],[3.6,.24,3.6]);shape(model,geo.box,p.cloth,[-.9,1.35,0],[2.7,.14,3.65],[0,0,Math.PI*.3]);shape(model,geo.box,p.cloth,[.9,1.35,0],[2.7,.14,3.65],[0,0,-Math.PI*.3]);for(const z of [-1.65,1.65])tube(model,p.wood,[0,.2,z],[0,2.4,z],.13);}
        else if(n.type==='campWorkbench'){
          for(const x of [-.73,.73])for(const z of [-.39,.39])makeBox(model,p.bark,[x,.48,z],[.18,.96,.18]);
          makeBox(model,p.wood,[0,1,0],[1.82,.18,1.05]);makeBox(model,p.wood,[0,.27,0],[1.63,.12,.89]);
          makeBox(model,p.rock,[.55,1.18,.14],[.46,.22,.33]);makeBox(model,p.bark,[-.46,1.15,-.2],[.58,.14,.23]);
        }
        else if(n.type==='campfire'){for(let i=0;i<10;i++){const a=i*Math.PI*2/10;V.rock(model,p.rock,[Math.cos(a)*.92,.21,Math.sin(a)*.92],[.5,.43,.5]);}for(const a of [.5,-.6])shape(model,geo.box,p.wood,[0,.25,0],[1.3,.23,.24],[0,a,0]);const flame=group(model,[0,.28,0]);const G=window.WildvaleVisuals;if(G){for(let i=0;i<3;i++){const sprite=G.effectSprite(true);sprite.position.set((i-1)*.16,.45+i*.05,0);sprite.scale.set(.64,1.25+i*.1,1);flame.add(sprite);}}else V.rock(flame,p.fire,[0,.48,0],[.48,1.1,.48]);const light=new T.PointLight(0xffab62,12,9,2);light.position.y=.9;model.add(light);}
        else if(n.type==='woodCrate'){makeBox(model,p.wood,[0,.52,0],[1.8,1.04,1.6]);makeBox(model,p.wood,[0,1.1,0],[1.92,.15,1.72]);for(const x of [-.65,.65])makeBox(model,p.leather,[x,.54,0],[.12,1.15,1.73]);}
        else if(n.type==='shieldWall'){
          makeBox(model,p.rock,[0,SHIELD_HEIGHT/2,0],[SHIELD_WIDTH,SHIELD_HEIGHT,SHIELD_THICKNESS]);
          for(const x of [-1.77,0,1.77])makeBox(model,p.steel,[x,SHIELD_HEIGHT/2,0],[.18,SHIELD_HEIGHT,SHIELD_THICKNESS+.12]);
          for(const z of [-.33,.33])makeBox(model,p.gold,[0,2.55,z],[3.3,.14,.035]);
        }
        else if(def.kind==='belt'){makeBox(model,p.armor,[0,.35,0],[3.9,.27,1.44]);for(let i=0;i<7;i++)makeBox(model,i%2?p.rock:p.steel,[-1.65+i*.55,.53,0],[.12,.08,1.3]);for(const z of [-.73,.73])makeBox(model,p.wood,[0,.56,z],[3.9,.14,.12]);for(const x of [-1.5,1.5])makeBox(model,p.armor,[x,.15,0],[.15,.35,1.15]);makeBox(model,p.gold,[.65,.62,0],[.7,.08,.3]);visual.item=makeBox(model,p.bronze,[0,.82,0],[.39,.35,.39]);visual.item.visible=false;}
        else {makeBox(model,p.armor,[0,.18,0],[2.6,.36,2.6]);const base=def.kind==='storage'?p.wood:n.type==='generator'||n.type==='electricMine'||n.type==='assembler'?p.blue:p.bronze;
          if(def.kind==='storage'){makeBox(model,p.wood,[0,.97,0],[2,1.24,1.8]);makeBox(model,p.leather,[0,1.64,0],[2.12,.18,1.92]);for(const x of [-.67,.67])makeBox(model,p.bronze,[x,.98,0],[.13,1.35,1.94]);}
          else if(def.kind==='mine'){for(const x of [-.87,.87])makeBox(model,p.steel,[x,1.27,0],[.18,2.5,.28]);makeBox(model,base,[0,2.5,0],[2.18,.32,1.28]);tube(model,p.steel,[0,.25,0],[0,2.3,0],.29);shape(model,geo.cone,p.steel,[0,.56,0],[.68,1.24,.68],[Math.PI,0,0]);makeBox(model,base,[.72,.9,.65],[.7,1.0,.72]);}
          else if(n.type==='solarPanel'||n.type==='solarMirror'){for(const x of [-.7,.7])tube(model,p.steel,[x,.2,0],[x,1.7,0],.11);const panel=group(model,[0,1.7,0]);panel.rotation.x=-.27;makeBox(panel,p.steel,[0,0,0],[2.5,1.65,.11]);for(let x=-1;x<=1;x+=.5)for(let y=-.55;y<=.56;y+=.55)makeBox(panel,n.type==='solarPanel'?p.blue:p.lightRock,[x,y,.075],[.45,.48,.03]);if(n.type==='solarMirror'){tube(model,p.armor,[0,.3,-.94],[0,3.2,-.94],.14);shape(model,geo.cyl,p.bronze,[0,3.22,-.94],[.52,.5,.52]);}}
          else if(n.type==='oilWell'){for(const x of [-.95,.95])for(const z of [-.7,.7])tube(model,p.steel,[x,.2,z],[x*.34,3.4,z*.34],.14);tube(model,p.bronze,[0,.2,0],[0,3.4,0],.26);tube(model,p.armor,[-1.1,1.7,0],[1.05,2.55,0],.21);makeBox(model,p.rock,[-.75,.65,0],[.8,.9,.7]);}
          else if(n.type==='waterPump'){shape(model,geo.cyl,p.blue,[0,.8,0],[1.2,1.1,1.2]);tube(model,p.steel,[0,1.2,0],[0,1.2,-1.5],.38);tube(model,p.steel,[0,1.2,-1.5],[0,-.7,-1.5],.38);}
          else if(n.type==='thermalGenerator'){makeBox(model,p.armor,[0,1,0],[2.2,1.4,1.7]);shape(model,geo.cyl,p.bronze,[0,1.96,0],[1.65,1.1,1.65]);shape(model,geo.cyl,p.ember,[0,1.97,0],[1.30,.65,1.30]);for(let i=0;i<8;i++){const a=i*Math.PI/4;tube(model,p.steel,[Math.cos(a)*.79,1.48,Math.sin(a)*.79],[Math.cos(a)*.79,2.48,Math.sin(a)*.79],.09);}const light=new T.PointLight(0xff7e35,6,6);light.position.set(0,2,0);model.add(light);}
          else if(n.type==='refrigerator'){makeBox(model,p.steel,[0,1.25,0],[1.8,2,1.45]);makeBox(model,p.ice,[0,1.54,.76],[1.55,1.1,.09]);makeBox(model,p.armor,[.60,1.1,.87],[.12,.65,.12]);}
          else if(n.type==='lithography'){
            makeBox(model,p.armor,[0,.78,0],[2.1,.84,1.75]);
            makeBox(model,p.steel,[0,1.88,-.52],[2.15,1.38,.75]);
            makeBox(model,p.steel,[0,2.43,.05],[2.15,.29,1.65]);
            shape(model,geo.cyl,p.blue,[0,1.97,.28],[.70,.78,.70]);
            shape(model,geo.cyl,p.ice,[0,1.20,.28],[.92,.15,.92]);
            makeBox(model,p.blue,[.79,1.77,.84],[.49,.30,.12]);
          }
          else if(n.type==='reactor'){
            shape(model,geo.cyl,p.armor,[0,1.35,0],[2.1,2.05,2.1]);
            shape(model,geo.cyl,p.steel,[0,2.43,0],[1.92,.22,1.92]);
            shape(model,geo.cyl,p.gold,[0,1.55,0],[2.14,.24,2.14]);
            for(const x of [-.91,.91])tube(model,p.ice,[x,.48,-.92],[x,2.30,-.92],.22);
            makeBox(model,p.blue,[.32,1.07,1.03],[.53,.43,.17]);
          }
          else if(def.kind==='source'){shape(model,geo.cyl,base,[0,1.16,0],[1.4,2.2,1.4],[0,0,Math.PI/2]);tube(model,p.armor,[.75,1.48,0],[.75,2.6,0],.32);makeBox(model,p.gold,[-.6,.98,.73],[.35,.28,.11]);}
          else if(n.type==='smelter'){makeBox(model,p.rock,[0,1,0],[1.8,1.45,1.55]);makeBox(model,base,[0,1.83,0],[1.4,.32,1.22]);tube(model,p.armor,[-.3,1.9,0],[-.3,2.6,0],.45);makeBox(model,p.fire,[0,1,.81],[.56,.58,.09]);}
          else{makeBox(model,base,[0,.92,0],[2.15,1.1,1.7]);makeBox(model,p.steel,[0,1.56,0],[2.25,.18,1.8]);tube(model,p.steel,[-.62,1.64,0],[-.62,2.5,0],.22);tube(model,p.steel,[-.62,2.5,0],[.63,2.5,0],.22);tube(model,p.bronze,[.63,2.5,0],[.63,1.73,0],.22);}
          makeBox(model,p.rock,[1.55,.62,0],[.65,.24,.98]);makeBox(model,p.gold,[1.55,.79,0],[.38,.09,.32]);
        }}
      if(cell.pipe){const pipe=group(root);visual.pipe=pipe;const material=cell.pipe==='steam'?p.bronze:cell.pipe==='water'?p.ice:p.blue,h=cell.pipe==='steam'?1.1:cell.pipe==='water'?.55:.12,diam=cell.pipe==='steam'?.22:cell.pipe==='water'?.20:.10;makeBox(pipe,material,[0,h,0],[.31,.28,.31]);if(cell.pipe==='steam')tube(pipe,p.armor,[0,.04,0],[0,h,0],.13);for(const [dx,dz] of dirs){const other=this.at(cell.x+dx,cell.z+dz);if(other?.pipe===cell.pipe)tube(pipe,material,[0,h,0],[dx*2,h+(other.y-cell.y)/2,dz*2],diam);}}
    }
    updateVisuals(){for(const [id,visual] of this.visuals){if(!visual.item)continue;const n=this.cells.get(id)?.structure,item=n&&Object.keys(n.output)[0];visual.item.visible=!!item;if(item){visual.item.material=itemColor(item);visual.item.position.x=-1.3+2.6*this.clock/TICK;}}}
    nearby(pos){for(const cell of this.cells.values())if(cell.structure&&Math.hypot(pos.x-cell.x*CELL,pos.z-cell.z*CELL)<2.7)return true;return false;}
    collide(next,pos){
      const x=Math.round(next.x/CELL),z=Math.round(next.z/CELL);
      for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
        const cell=this.at(x+dx,z+dz),type=cell?.structure?.type;
        if(!type||['belt','tent'].includes(type)||pos.y<cell.y-.3)continue;
        if(type==='shieldWall'){
          const wall=shieldBounds(cell),left=wall.minX-.32,right=wall.maxX+.32,back=wall.minZ-.32,front=wall.maxZ+.32;
          if(pos.y>wall.maxY||next.x<=left||next.x>=right||next.z<=back||next.z>=front)continue;
          if(pos.x<=left||pos.x>=right)next.x=pos.x<=left?left:right;
          else if(pos.z<=back||pos.z>=front)next.z=pos.z<=back?back:front;
          else if(cell.structure.dir%2===1)next.z=next.z-cell.z*CELL<0?back:front;
          else next.x=next.x-cell.x*CELL<0?left:right;
          continue;
        }
        if(pos.y>cell.y+2.8)continue;
        const px=next.x-cell.x*CELL,pz=next.z-cell.z*CELL,d=Math.hypot(px,pz),radius=1.45;
        if(d<radius){if(d>.001){next.x=cell.x*CELL+px*radius/d;next.z=cell.z*CELL+pz*radius/d;}else next.x=cell.x*CELL+radius;}
      }
      this.housing.collide(next,pos);
    }
    // 构建界面仅展示玩家附近的格点，物料规则与三维模型均使用同一份工厂状态。
    bind(){const build=$('factoryType');for(const [id,def] of Object.entries(types))build.add(new Option(def.name,id));
      const housing=document.createElement('optgroup');housing.label='房屋';
      for(const [id,def] of Object.entries(houseTypes))housing.append(new Option(def.name,id));
      build.append(housing);
      const houseMaterial=$('factoryHouseMaterial');
      for(const [id,finish] of Object.entries(Housing.finishes))houseMaterial.add(new Option(finish.name,id));
      for(const [name,fn] of Object.entries({factoryBuild:()=>this.build(...this.selected,build.value,Number($('factoryDirection').value),houseMaterial.value),factoryRemove:()=>Object.hasOwn(houseTypes,build.value)?this.housing.remove(this.housing.pieceAt(...this.selected,build.value,Number($('factoryDirection').value))):this.remove(...this.selected,false),factoryRemovePipe:()=>this.remove(...this.selected,true),factoryApply:()=>this.config(this.selectedCell,Number($('factoryDirection').value),$('factoryRecipe').value,$('factoryEnergy').value),factoryLoad:()=>this.load(this.selectedCell,$('factoryMaterial').value,Number($('factoryAmount').value)),factoryCollect:()=>this.collect(this.selectedCell)}))$(name).addEventListener('click',()=>{const text=fn();$('factoryMessage').textContent=text;this.refreshUI(true);});
      build.addEventListener('change',()=>this.refreshUI());$('factoryDirection').addEventListener('change',()=>this.refreshUI());houseMaterial.addEventListener('change',()=>this.refreshUI());
    }
    open(){const pos=this.options.player();this.center=[Math.round(pos.x/CELL),Math.round(pos.z/CELL)];this.selected=[...this.center];this.opened=true;this.gridButtons=[];$('factoryGrid').replaceChildren();for(let dz=GRID;dz>=-GRID;dz--)for(let dx=GRID;dx>=-GRID;dx--){const x=this.center[0]+dx,z=this.center[1]+dz,button=document.createElement('button');button.type='button';button.dataset.x=x;button.dataset.z=z;button.addEventListener('click',()=>{this.selected=[x,z];$('factoryMessage').textContent='';this.refreshUI(true);});$('factoryGrid').append(button);this.gridButtons.push({x,z,button});}$('factoryMessage').textContent='';this.refreshUI(true);}
    close(){this.opened=false;}
    refreshUI(selectionChanged=false){if(!this.opened)return;const cell=this.selectedCell,n=cell?.structure,def=n&&types[n.type],buildType=$('factoryType').value,houseBuild=Object.hasOwn(houseTypes,buildType),finish=$('factoryHouseMaterial').value,build=houseBuild?Housing.blueprint(buildType,finish):types[buildType],dir=Number($('factoryDirection').value),house=this.housing.at(...this.selected),piece=houseBuild?this.housing.pieceAt(...this.selected,buildType,dir):null;
      $('factoryHouseMaterialField').classList.toggle('hidden',!houseBuild);
      for(const {x,z,button} of this.gridButtons){const c=this.at(x,z),s=c?.structure,d=s&&types[s.type],h=this.housing.at(x,z),pos=this.physical(x,z),vein=this.nearVein(x,z),selected=x===this.selected[0]&&z===this.selected[1];button.className='factory-cell'+(selected?' selected':'')+(s||h?' occupied':'')+(s&&sum(s.output)>0?' carrying':'')+(c?.pipe?' has-'+c.pipe:'')+(!s&&!h&&vein?' ore-near':'')+(this.groundBlocked(pos,buildType)?' blocked':'');const icon=h?Housing.finishes[h.floorMaterial??'wood'].icon:s?s.type:c?.pipe?(c.pipe==='steam'?'steamPipe':c.pipe==='water'?'waterPipe':'powerPipe'):vein?'iron':null;WildvaleGearIcons.apply(button,icon);button.textContent=h?(h.roof?'屋':'基'):s?arrows[s.dir]:icon?'':'·';button.title=`${pos.x}，${pos.z} 米`+(h?(' · '+Housing.installed({tile:h,kind:'houseFloor'}).name+(h.roof?' · 有屋顶':'')):'')+(s?` · ${d.name} · ${s.status}`:'')+(c?.pipe?' · '+(c.pipe==='steam'?'蒸汽管':c.pipe==='water'?'冷却水管':'电力线缆'):'');button.setAttribute('aria-label',button.title);button.setAttribute('aria-pressed',String(selected));}
      WildvaleGearIcons.apply($('factoryBuildIcon'),houseBuild?build.icon:buildType);
      const pos=this.physical(...this.selected),vein=this.nearVein(...this.selected),error=this.placement(...this.selected,buildType,dir,finish);$('factoryLocation').textContent=`${pos.x}，${pos.z} 米 · 4 米/格`+(vein?' · 矿脉':'');WildvaleGearIcons.stock($('factoryBuildCost'),build.cost,labels,error);$('factoryBuild').disabled=!!error;$('factoryRemove').disabled=houseBuild?!piece:!n;$('factoryRemovePipe').disabled=!cell?.pipe;$('factoryApply').disabled=!n;
      $('factorySelected').textContent=piece?Housing.installed(piece).name:house?(house.roof?'房屋格':Housing.installed({tile:house,kind:'houseFloor'}).name):n?`${def.name} ${arrows[n.dir]}`:'空地';$('factoryPipeStatus').textContent=cell?.pipe?`${cell.pipe==='steam'?'蒸汽管道':cell.pipe==='water'?'冷却水管':'电力线缆'} · 网络可用 ${this.availableEnergy(cell,cell.pipe)}`:'未接入管线';$('factoryMachineStatus').textContent=n?(def.kind==='belt'?'单向输送':def.kind==='storage'?'储存与输出':n.status)+(n.energy?` · 动力 ${this.availableEnergy(cell,n.energy)}`:'')+(def.duration?` · ${n.progress}/${def.duration}`:'')+(heatOf(def)?` · 热负荷 ${Math.round(n.heat||0)}% · 排热 ${heatOf(def)} · ${count(n.input,'lubricant')?'已润滑':'缺润滑油'}`:''):'';
      if(n?.type==='shieldWall')$('factoryMachineStatus').textContent='削弱穿过墙面的辐射';
      const demand=$('factoryDemand');demand.hidden=!(def?.powerCost||def?.coolingWater);
      if(!demand.hidden){
        const batch={...this.inputCost(n)};
        if(def.coolingWater)batch.water=def.coolingWater;
        if(def.powerCost)batch.power=def.powerCost;
        demand.textContent='每批 '+Object.entries(batch).map(([item,amount])=>`${labels[item]} ×${amount}`).join(' · ');
      }
      WildvaleGearIcons.stock($('factoryInput'),n?.input||{},labels);WildvaleGearIcons.stock($('factoryOutput'),n?.output||{},labels);$('factoryCollect').disabled=!n||sum(n.input)+sum(n.output)===0;
      if(selectionChanged){if(n)$('factoryDirection').value=n.dir;const select=$('factoryRecipe');select.replaceChildren();if(def?.kind==='mine')for(const item of ['all',...oreKinds])select.add(new Option(item==='all'?'所有矿石':labels[item],item));else if(def?.kind==='craft')for(const id of def.recipes){const recipe=recipes[id],option=new Option(recipe.name,id);option.disabled=!!recipe.requires&&!this.equipment[recipe.requires];select.add(option);}else select.add(new Option('无配方',''));select.value=n?.recipe||'';select.disabled=!n||!['mine','craft'].includes(def.kind);$('factoryEnergy').value=n?.energy||'steam';$('factoryEnergy').disabled=n?.type!=='smelter'||!this.equipment.industrialGenerator;}
      const material=$('factoryMaterial'),prior=material.value;material.replaceChildren();for(const item of solid)if(count(this.materials,item)>0&&n&&this.receiver(n,item))material.add(new Option(`${labels[item]}（${this.materials[item]}）`,item));if([...material.options].some(option=>option.value===prior))material.value=prior;material.disabled=!material.options.length;$('factoryLoad').disabled=material.disabled;
      $('factoryNetworkSummary').textContent=`地基 ${this.housing.tiles.size}　设施 ${[...this.cells.values()].filter(c=>c.structure).length}　管线 ${[...this.cells.values()].filter(c=>c.pipe).length}　已运行 ${Math.floor(this.tickCount*TICK)} 秒`;
    }
  }
  window.WildvaleFactory=Factory;
})();
