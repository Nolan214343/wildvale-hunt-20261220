/* 原创山谷模型与程序化地表。所有坐标使用米，正 Z 指向北。 */
(() => {
  'use strict';
  const T = THREE, G=window.WildvaleVisuals, PI = Math.PI, START_EXTENT=180,WIDE_EXTENT=20160;
  let EXTENT=START_EXTENT,TERRAIN_SIZE=181,CELL_SIZE=180,CHUNK_COUNT=10;
  const camp = {x:0,z:-48},lake={x:-79,z:32},ruins={x:74,z:101},meeting={x:25,z:20};
  const speciesList=[
    {id:'rock',name:'岩脊',subtitle:'岩甲巨兽',home:[23,8],rest:[13,15],habitat:'岩脊浅穴',diet:'omnivore',hunger:40,energy:73,heading:158,hp:360,range:7.8,walk:1.7,chase:3.1,bodyY:4.55,headY:.25,tailY:4,tailSlope:.37,climbMin:-8.1,climbMax:8.2,tailBreak:true,collapseScale:1,route:[[27,8],[41,24],[13,38],[0,43],[10,11]],color:'#d8bc86'},
    {id:'horn',name:'峰角',subtitle:'高地角兽',home:[83,-34],rest:[91,-24],habitat:'峰角草甸',diet:'grazer',hunger:34,energy:66,heading:235,hp:320,range:19,walk:2.0,chase:3.8,bodyY:4.85,headY:.5,tailY:4.2,tailSlope:.2,climbMin:-5.65,climbMax:8.4,tailBreak:false,collapseScale:1.05,route:[[83,-34],[61,-17],[43,3],[32,14],[57,5],[73,-18]],color:'#e5af78'},
    {id:'croc',name:'棘背',subtitle:'沼地鳄兽',home:[-92,64],rest:[-98,72],habitat:'棘背芦苇滩',diet:'predator',hunger:79,energy:86,heading:145,hp:425,range:11,walk:1.4,chase:2.85,bodyY:2.8,headY:.0,tailY:2.15,tailSlope:.14,climbMin:-8.9,climbMax:8.8,tailBreak:false,collapseScale:.55,route:[[-92,64],[-65,72],[-30,58],[0,46],[-28,58],[-61,70]],color:'#8dbca2'}
  ];
  // 新种群沿用原有四肢、头颈、尾部与可破坏部位骨架，独立定义生态、体型和攻击。
  const giant=(id,name,region,habitat,role,model,skin,accent,partName,lootName,stats,attack)=>({
    id,name,region,habitat,role,model,skin,accent,partName,lootName,partMaterial:id+'Part',lootMaterial:id+'Hide',
    partKeys:['partRight','partLeft'],home:[0,0],rest:[0,0],route:[[0,0]],heading:0,
    subtitle:habitat,hunger:45,energy:74,range:12,walk:1.8,chase:3.5,bodyY:4.3,headY:.25,tailY:3.5,tailSlope:.25,climbMin:-6.5,climbMax:7.5,collapseScale:1,tailBreak:false,
    color:'#'+accent.toString(16).padStart(6,'0'),...stats,attack
  });
  const regionalGiants=[
    giant('groveApe','林冠','forest','林冠藤穴','horn','ape',0x5e5446,0x7f9b59,'林冠肩骨','林冠韧皮',{hp:390,diet:'omnivore',bodyY:4.9,range:12,chase:3.2}, {kind:'groveSlam',name:'双臂砸地',type:'circle',offset:5.3,radius:6.4,damage:36,windup:1.25,stamina:12,push:3}),
    giant('tuskBoar','河獠','riparian','河獠泥岸巢','horn','boar',0x76503c,0xe1b786,'河獠弯牙','河獠粗皮',{hp:365,diet:'omnivore',bodyY:3.7,range:13,chase:4.2}, {kind:'tuskRake',name:'弯牙横掠',type:'sector',offset:1.5,radius:11,angle:1.35,damage:33,windup:.96,push:5}),
    giant('riverSail','澜帆','river','澜帆浅滩','croc','sail',0x3e756e,0x5db6bd,'澜帆背鳍','澜帆水鳞',{hp:345,diet:'predator',bodyY:2.75,tailY:2.25,climbMin:-9,climbMax:9,collapseScale:.57,amphibious:true,tailBreak:true,range:15,chase:4.3,hunger:68}, {kind:'riverLunge',name:'逐浪突咬',type:'lane',offset:1,width:2.5,length:13,damage:32,windup:.78,advance:5.5}),
    giant('lakeShell','湖垒','water','湖垒浅湖居','rock','turtle',0x46635b,0xb5a773,'湖垒盾甲','湖垒厚壳',{hp:510,diet:'grazer',bodyY:3.3,tailY:1.9,climbMin:-5.8,climbMax:6.5,collapseScale:.6,amphibious:true,range:10,walk:1.25,chase:2.3}, {kind:'shellSpin',name:'旋壳环击',type:'circle',offset:0,radius:10,damage:42,windup:1.8,push:4}),
    giant('ridgeIbex','断峰','alpine','断峰高崖巢','horn','ibex',0x8a8170,0xe9d7b3,'断峰盘角','断峰绒皮',{hp:335,diet:'grazer',bodyY:4.95,tailY:4,range:19,walk:2.2,chase:4.7}, {kind:'ridgeLeap',name:'越崖跃撞',type:'circle',offset:11,radius:5.2,damage:41,windup:1.28,advance:11,push:2}),
    giant('sandScorpion','沙镰','scrub','沙镰旱地穴','croc','scorpion',0xa8794b,0x5f3d2c,'沙镰钳甲','沙镰砂甲',{hp:375,diet:'predator',bodyY:2.7,tailY:2.6,climbMin:-8.5,climbMax:6.4,tailBreak:true,collapseScale:.65,range:13,chase:3.9,hunger:73}, {kind:'sandSting',name:'毒钩刺击',type:'sector',offset:1,radius:12,angle:.36,damage:25,windup:.72,stamina:30}),
    giant('emberDrake','烬冠','volcano','烬冠玄岩窟','rock','drake',0x473a38,0xf77634,'烬冠焰腺','烬冠玄鳞',{hp:465,diet:'predator',bodyY:3.7,tailY:3.1,climbMin:-8.5,climbMax:9,tailBreak:true,range:19,chase:3.1,hunger:63}, {kind:'flameJet',name:'熔焰喷吐',type:'sector',offset:2.5,radius:17,angle:.55,damage:38,windup:1.55,stamina:10,color:0xff6c32}),
    giant('frostBear','霜牙','frost','霜牙冰穴','croc','bear',0xd0dfe0,0x7e9dae,'霜牙冰齿','霜牙毛皮',{hp:440,diet:'predator',bodyY:4.5,tailY:3.6,range:13,walk:1.8,chase:3.8,hunger:64}, {kind:'frostBurst',name:'霜息震荡',type:'circle',offset:0,radius:11,damage:31,windup:1.48,stamina:36,color:0x92e2ff}),
    giant('skywing','天翎','alpine','天翎绝壁巢','croc','wyvern',0x657680,0xd0c7a6,'天翎翼膜','天翎羽皮',{hp:380,diet:'predator',bodyY:3.8,tailY:3,range:20,chase:5.5,walk:2.8,hunger:64,mobility:'flight',tailBreak:true,climbMin:-8.3,climbMax:8.5}, {kind:'skyDive',name:'高空俯冲',type:'circle',offset:9,radius:7,damage:42,windup:1.25,advance:9,push:3,color:0xa7d7f2}),
    giant('abyssFin','渊鳍','water','渊鳍深湖穴','croc','leviathan',0x244b65,0x58adbf,'渊鳍胸鳍','渊鳍深鳞',{hp:560,diet:'predator',bodyY:2.7,tailY:2.5,range:18,chase:5.1,walk:2.5,hunger:68,mobility:'dive',amphibious:true,tailBreak:true,climbMin:-10,climbMax:9,collapseScale:.6}, {kind:'abyssSurge',name:'深水激流',type:'lane',offset:2,width:3.1,length:15,damage:39,windup:1.1,advance:6,stamina:15,color:0x55c8dd}),
    giant('reefCrab','礁铠','reef','礁铠珊瑚巢','rock','reefCrab',0x9f5741,0xead0ac,'礁铠巨钳','礁铠珊甲',{hp:580,diet:'omnivore',bodyY:2.8,tailY:1.8,range:11,chase:3.7,walk:2.2,mobility:'dive',amphibious:true,collapseScale:.65,marineDepth:6,swimSpeed:9}, {kind:'reefClap',name:'双钳震波',type:'circle',offset:3,radius:8,damage:42,windup:1.2,push:3,color:0xffa56e}),
    giant('tideRay','潮鳐','openSea','潮鳐远洋洄游场','croc','ray',0x316c85,0x70c5bc,'潮鳐巨鳍','潮鳐银皮',{hp:440,diet:'predator',bodyY:2.7,tailY:2.2,range:17,chase:6.2,walk:3.1,mobility:'dive',amphibious:true,tailBreak:true,collapseScale:.6,marineDepth:19,swimSpeed:17}, {kind:'tidalPulse',name:'潮鳍环流',type:'circle',offset:0,radius:14,damage:34,windup:1.25,stamina:24,color:0x62dcf2}),
    giant('deepWhale','深鲸','deepSea','深鲸冷流峡谷','croc','whale',0x354f70,0xb3becb,'深鲸胸鳍','深鲸厚皮',{hp:760,diet:'predator',bodyY:3.4,tailY:2.8,range:22,chase:5.9,walk:3.0,mobility:'dive',amphibious:true,tailBreak:true,collapseScale:.8,marineDepth:47,swimSpeed:15,climbMin:-10,climbMax:9}, {kind:'whaleCharge',name:'深流冲撞',type:'lane',offset:0,width:4,length:20,damage:51,windup:1.5,advance:12,color:0x8ac8ff}),
    giant('trenchLamp','渊灯','trench','渊灯海沟热泉巢','croc','angler',0x332e4f,0xa7e9b3,'渊灯荧鳍','渊灯深甲',{hp:680,diet:'predator',bodyY:3.0,tailY:2.5,range:18,chase:5.4,walk:2.6,mobility:'dive',amphibious:true,tailBreak:true,marineDepth:108,swimSpeed:13,climbMin:-10,climbMax:9}, {kind:'trenchFlash',name:'幽光诱爆',type:'circle',offset:5,radius:12,damage:45,windup:1.8,stamina:30,color:0xb6ffc8})
  ];
  const giantSpecies=[...speciesList,...regionalGiants];
  const clamp = (x,a,b) => Math.max(a,Math.min(b,x));
  const mix = (a,b,t) => a+(b-a)*t;
  const smooth = t => {t=clamp(t,0,1);return t*t*(3-2*t);};
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  function rand(seed=19341) {return ()=> {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
  const legacyLayout=speciesList.map(s=>({home:[...s.home],rest:[...s.rest],heading:s.heading,route:s.route.map(p=>[...p])}));
  const trail=[[0,-48],[4,-22],[15,5],[27,31],[57,64],[74,101]],forest={x:0,z:85};
  const TERRAIN_STEP=2,MAX_DIG_DEPTH=100,TUNNEL_HEIGHT=2.8,CAVE_OPEN_MARGIN=.5;
  const CHUNK_CELLS=18,CHUNK_SIZE=CHUNK_CELLS*TERRAIN_STEP,CHUNK_RADIUS=1;
  const terrainCuts=new Map(),tunnelCells=new Map(),tunnelProgress=new Map(),shafts=new Map(),rockScars=new Map();
  const WATER_LEVEL=.18,surfaceFlood=new Set();let caveFlood=new Map(),waterColumns=new Map();
  let worldSeed=null,lakeRadius=19,terrainVersion=1,oceanAngle=0,frontierStart=false;
  const river=[];
  const biomes={forest:{name:'松林',color:0x496d50,light:0x76905c},grass:{name:'草原',color:0x9fa45d,light:0xc7bd80},wetland:{name:'湿地',color:0x527c68,light:0x83a08a},rock:{name:'岩岭',color:0x878878,light:0xb4ada0},water:{name:'湖泊',color:0x52868c,light:0x52868c},volcano:{name:'火山',color:0x493933,light:0x856049},frost:{name:'严寒雪原',color:0x9cb9c4,light:0xe2eeeb}};
  const extremeCenters={volcano:{x:126,z:-124},frost:{x:-126,z:125}};
  const newBiomes={river:{name:'河流',color:0x4b8b99,light:0x65a2aa},riparian:{name:'河谷林地',color:0x527a49,light:0x8ca76a},alpine:{name:'高山草甸',color:0x8d9c65,light:0xb4bb89},scrub:{name:'干旱灌丛',color:0xb49b69,light:0xcbb785}};
  const oceanBiomes={coast:{name:'海岸沙滩',color:0xd3c18e,light:0xe0d5ae},island:{name:'海岛林地',color:0x679459,light:0x9cb66e},shallowSea:{name:'浅海',color:0x60b8b9,light:0x8cd6c9},reef:{name:'珊瑚礁',color:0x419f99,light:0x69c5b9},openSea:{name:'远洋中层',color:0x397eac,light:0x69abc5},deepSea:{name:'深海',color:0x285184,light:0x3a6ca2},trench:{name:'海沟',color:0x222e58,light:0x424975}};
  const seaBiomes=['shallowSea','reef','openSea','deepSea','trench'];
  const marineResources={
    seaSalt:{name:'海盐',color:0xeee4cb,regions:['coast']},
    kelpFiber:{name:'海藻纤维',color:0x578f54,regions:['shallowSea','reef']},
    pearl:{name:'海珍珠',color:0xf0d6d9,regions:['shallowSea','reef','openSea']},
    reefCoral:{name:'珊瑚石',color:0xdc806e,regions:['reef']},
    manganeseNodule:{name:'锰结核',color:0x484f60,regions:['openSea','deepSea']},
    hydroCrystal:{name:'热泉晶矿',color:0x71d9c8,regions:['trench']}
  };
  Object.assign(biomes,newBiomes,oceanBiomes);
  biomes.desert={name:'炽热沙漠',color:0xcba670,light:0xf0d5a0};
  const availableBiomes=()=>Object.entries(biomes).filter(([id])=>(terrainVersion>=2||!(id in newBiomes))&&(terrainVersion>=4||!(id in oceanBiomes))&&(terrainVersion>=5||id!=='desert'));
  const currentTerrainVersion=()=>terrainVersion;
  function configureWorld(seed=null,version=seed===null?1:2,frontier=false){worldSeed=seed;frontierStart=frontier;terrainVersion=seed===null?1:version;oceanAngle=rand((seed??19341)^0x812d7a)()*PI*2;if(terrainVersion>=5)oceanAngle=(oceanAngle<PI?0:PI)+Math.sin(oceanAngle)*.12;EXTENT=terrainVersion>=3?WIDE_EXTENT:START_EXTENT;CELL_SIZE=EXTENT;TERRAIN_SIZE=CELL_SIZE+1;CHUNK_COUNT=Math.ceil(CELL_SIZE/CHUNK_CELLS);river.length=0;surfaceFlood.clear();caveFlood.clear();waterColumns.clear();terrainCuts.clear();tunnelCells.clear();tunnelProgress.clear();shafts.clear();rockScars.clear();const climate=rand((seed??19341)^0x2fa8c91d);Object.assign(extremeCenters.volcano,{x:Math.round(126+(climate()-.5)*18),z:Math.round(-124+(climate()-.5)*18)});Object.assign(extremeCenters.frost,{x:Math.round(-126+(climate()-.5)*18),z:Math.round(125+(climate()-.5)*18)});for(let i=0;i<speciesList.length;i++){const legacy=legacyLayout[i];Object.assign(speciesList[i],{home:[...legacy.home],rest:[...legacy.rest],heading:legacy.heading,route:legacy.route.map(p=>[...p])});}
    if(seed===null){Object.assign(camp,{x:0,z:-48});Object.assign(lake,{x:-79,z:32});Object.assign(ruins,{x:74,z:101});Object.assign(meeting,{x:25,z:20});lakeRadius=19;forest.x=0;forest.z=85;trail.splice(0,trail.length,[0,-48],[4,-22],[15,5],[27,31],[57,64],[74,101]);return;}
    const random=rand(seed^0x9e3779b9),r=(a,b)=>Math.round(mix(a,b,random()));
    Object.assign(camp,{x:r(-20,20),z:r(-72,-48)});Object.assign(lake,{x:r(-106,-73),z:r(15,43)});lakeRadius=r(19,27);
    Object.assign(ruins,{x:r(59,104),z:r(85,121)});Object.assign(meeting,{x:r(14,35),z:r(7,30)});Object.assign(forest,{x:r(-37,22),z:r(77,108)});
    const [rock,horn,croc]=speciesList;
    rock.home=[meeting.x+r(-8,8),meeting.z-r(8,18)];rock.rest=[rock.home[0]-r(8,13),rock.home[1]+r(8,14)];rock.heading=r(125,185);
    rock.route=[rock.home,[meeting.x+13,meeting.z],[meeting.x-10,meeting.z+20],[meeting.x-25,meeting.z+15],rock.rest];
    horn.home=[r(76,104),r(-45,-22)];horn.rest=[horn.home[0]+r(6,12),horn.home[1]+r(6,14)];horn.heading=r(205,260);
    horn.route=[horn.home,[horn.home[0]-22,horn.home[1]+18],[meeting.x+18,meeting.z-14],[meeting.x+3,meeting.z-5],[horn.home[0]-18,horn.home[1]+20],horn.rest];
    croc.home=[lake.x+r(-5,7),lake.z+lakeRadius+20];croc.rest=[croc.home[0]-r(5,10),croc.home[1]+r(9,15)];croc.heading=r(110,170);
    croc.route=[croc.home,[lake.x+28,lake.z+lakeRadius+23],[meeting.x-27,meeting.z+34],[meeting.x-10,meeting.z+22],[lake.x+35,lake.z+lakeRadius+18],croc.rest];
    trail.splice(0,trail.length,[camp.x,camp.z],[camp.x+4,camp.z+26],[meeting.x-10,meeting.z-20],[meeting.x,meeting.z+9],[ruins.x-18,ruins.z-34],[ruins.x,ruins.z]);
    if(terrainVersion>=2){
      // 湖水经过西侧冲积谷溢出，河道与山地、营地和巨兽巡游路线保持空间关系。
      river.push([lake.x,lake.z],[lake.x+8,lake.z-28],[lake.x+22,-32],[lake.x-5,-69],
        [lake.x-31,-108],[lake.x-17,-145],[lake.x-37,-180]);
      for(let i=1;i<river.length-1;i++)river[i][0]+=(climate()-.5)*12;
      // 对河道控制点进行曲线插值，让河流形成天然弯道。
      const controls=river.splice(0);
      for(let i=0;i<controls.length-1;i++){
        const p0=controls[Math.max(0,i-1)],p1=controls[i],p2=controls[i+1],p3=controls[Math.min(controls.length-1,i+2)];
        for(let j=0;j<5;j++){
          const t=j/5,t2=t*t,t3=t2*t;
          river.push(p1.map((v,k)=>.5*((2*v)+(-p0[k]+p2[k])*t+(2*p0[k]-5*v+4*p2[k]-p3[k])*t2+(-p0[k]+3*v-3*p2[k]+p3[k])*t3)));
        }
      }
      river.push(controls[controls.length-1]);
    }
  }
  const currentSeed=()=>worldSeed;
  function hash(x,z){let n=Math.imul(x,374761393)+Math.imul(z,668265263);if(worldSeed!==null)n^=Math.imul(worldSeed^0x45d9f3b,1597334677);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;}
  function noise(x,z){let a=Math.floor(x),b=Math.floor(z),u=smooth(x-a),v=smooth(z-b);return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);}
  function legacyBaseHeight(x,z){
    let edge=Math.pow(Math.max(Math.abs(x),Math.abs(z))/EXTENT,4);
    let h=2.8+noise(x*.022+21,z*.021+53)*8+noise(x*.065+37,z*.065+19)*1.7+edge*(14+noise(x*.018+8,z*.02+4)*23);
    const d=Math.hypot(x-lake.x,z-lake.z);if(worldSeed===null){h=mix(h,-2.5+d*.135,clamp((41-d)/17,0,1));h=mix(6.4,h,smooth((Math.hypot(x,z+48)-12)/15));h=mix(6.5,h,smooth((Math.hypot(x-30,z-20)-32)/22));return h;}
    h+=noise(x*.012+93,z*.013+11)*5-2;
    const shoreDistance=Math.max(0,d+(noise(x*.052+17,z*.048+91)-.5)*11);h=mix(h,-3+shoreDistance*3/lakeRadius,clamp((lakeRadius+20-shoreDistance)/15,0,1));
    h=mix(6.4,h,smooth((distance({x,z},camp)-12)/18));
    h=mix(7,h,smooth((distance({x,z},meeting)-26)/23));
    for(const species of speciesList){const home=Math.hypot(x-species.home[0],z-species.home[1]),rest=Math.hypot(x-species.rest[0],z-species.rest[1]);const flat=species.id==='croc'?4.3:species.id==='horn'?7.4:7.1;h=mix(flat,h,smooth((Math.min(home,rest)-17)/16));}
    return h;
  }
  function riverDistance(x,z){
    let nearest=Infinity;
    for(let i=1;i<river.length;i++){
      const [ax,az]=river[i-1],[bx,bz]=river[i],dx=bx-ax,dz=bz-az;
      const t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);
      const rx=x-ax-dx*t,rz=z-az-dz*t;
      nearest=Math.min(nearest,rx*rx+rz*rz);
    }
    return Math.sqrt(nearest);
  }
  function shoreDistance(x,z){return Math.hypot(x-lake.x,z-lake.z)+(noise(x*.052+17,z*.048+91)-.5)*11;}
  function volcanoDistance(x,z){return distance({x,z},extremeCenters.volcano)+(noise(x*.064+83,z*.064+31)-.5)*9;}
  function coastline(across){
    const broad=noise(across*.00027+15,17)-.5,local=noise(across*.0011+33,71)-.5;
    return terrainVersion>=6?420+broad*110+local*90:2100+broad*2100+local*650;
  }
  function oceanShore(x,z){
    const c=Math.cos(oceanAngle),s=Math.sin(oceanAngle),across=-x*s+z*c,along=coastline(across);
    return {x:along*c-across*s,z:along*s+across*c};
  }
  function marineTerrain(x,z,landHeight,landBiome){
    // 随种子旋转的大陆边缘，噪声形成海湾、岬角及连续大陆架。
    const c=Math.cos(oceanAngle),s=Math.sin(oceanAngle),along=x*c+z*s,across=-x*s+z*c;
    const coast=coastline(across);
    const dist=along-coast;
    if(dist<=-170)return {h:landHeight,biome:landBiome,marine:false};
    if(dist<=0){const h=mix(landHeight,.18-dist*.035,1-smooth(-dist/170));return {h,biome:dist>-60&&h<5?'coast':landBiome,marine:false};}
    const shelf=10*smooth(dist/240)+31*smooth((dist-240)/720)+44*smooth((dist-960)/1800);
    const trenchBand=1-smooth(Math.abs(noise(x*.00083+21,z*.00083+14)-.5)/.11);
    let depth=shelf+smooth(dist/420)*(4+noise(x*.009+73,z*.009+52)*8+trenchBand*65*smooth((dist-1600)/2800)),h=.18-depth;
    // 每个海域格中生成相互分离的海山，岛体露出海面，水下延伸成礁岸。
    const tile=1100,tx=Math.floor(x/tile),tz=Math.floor(z/tile),ix=(tx+.31+hash(tx+163,tz+41)*.38)*tile,iz=(tz+.31+hash(tx+71,tz+199)*.38)*tile;
    const radius=110+hash(tx+19,tz+32)*140,rad=Math.hypot(x-ix,z-iz),island=hash(tx+72,tz+113)>.56;
    if(island&&dist>240&&rad<radius*1.9){
      const edge=(noise(x*.018+51,z*.018+31)-.5)*25,elevation=(1-(rad+edge)/radius)*(18+hash(tx+63,tz+17)*24);
      h=mix(h,elevation,1-smooth((rad-radius*.83)/(radius*1.07)));
      if(h>=.18)return {h,biome:h<3.4?'coast':'island',marine:false};
    }
    depth=.18-h;
    const reef=depth>=4&&depth<27&&(island&&rad<radius*1.75||noise(x*.005+98,z*.005+23)>.54);
    return {h,biome:reef?'reef':depth<13?'shallowSea':depth<48?'openSea':depth<96?'deepSea':'trench',marine:true};
  }
  function regionalTerrain(x,z){
    // 大尺度气候场、连续山岭和低洼集水带跨越数百至数千米，独立于区块边界。
    const relief=noise(x*.0017+12,z*.0017+93),ridge=1-Math.abs(noise(x*.005+47,z*.005+18)*2-1);
    const moisture=noise(x*.0012+91,z*.0012+31)*.83+noise(x*.004+73,z*.004+53)*.17;
    const cold=noise(x*.0011+103,z*.0011+71);
    let h=3+relief*20+Math.pow(Math.max(0,relief-.36)/.64,1.45)*34*ridge+noise(x*.033+7,z*.033+89)*3;
    const basin=noise(x*.0032+62,z*.0032+84),channel=Math.abs(noise(x*.0028+17,z*.0028+46)-.5);
    const lakeWeight=(1-smooth((basin-.12)/.15))*(1-smooth((relief-.32)/.20));
    h=mix(h,-2.6+basin*7,lakeWeight);
    let riverWeight=(1-smooth((channel-.012)/.043))*(1-smooth((relief-.54)/.25));
    if(terrainVersion>=5){const trunk=Math.abs(x-520*Math.sin(z*.00078+(worldSeed??0)%10)-145*Math.sin(z*.0024));riverWeight=Math.max(riverWeight,1-smooth((trunk-14)/72));}
    h=mix(h,-1.3,riverWeight);
    // 火山只在随机的地质活动区域生成，中心远离区域边界以形成完整火山口。
    const tx=Math.floor(x/1000),tz=Math.floor(z/1000),vx=(tx+.22+hash(tx+17,tz+61)*.56)*1000,vz=(tz+.22+hash(tx+33,tz+10)*.56)*1000;
    const vd=hash(tx+42,tz+97)>.62?Math.hypot(x-vx,z-vz):Infinity;
    if(vd<155)h+=57*Math.pow(1-smooth(vd/155),1.1)-24*(1-smooth(vd/21));
    let biome;
    if(h<.18)biome=lakeWeight>.63?'water':'river';
    else if(vd<100)biome='volcano';
    else if(terrainVersion>=5&&z>2200&&cold<Math.min(.96,(z-2200)/6300)||h>42-cold*8&&cold>.28)biome='frost';
    else if(h>31)biome='alpine';
    else if(h<5.5&&(riverWeight>.12||lakeWeight>.12))biome='wetland';
    else if(riverWeight>.025&&moisture>.34)biome='riparian';
    else if(h>26&&ridge>.65)biome='rock';
    else if(terrainVersion>=5&&z<-1200&&moisture<.40+(1-Math.exp((z+1200)/3000))*.14){biome='desert';const dune=Math.sin(x*.011+noise(x*.002,z*.003)*5+z*.004);h+=dune*dune*2.4;}
    else if(moisture<.35)biome='scrub';
    else biome=moisture>.61?'forest':'grass';
    return terrainVersion>=4?marineTerrain(x,z,h,biome):{h,biome,marine:false};
  }
  function baseHeight(x,z){
    if(terrainVersion>=3&&Math.max(Math.abs(x),Math.abs(z))>=300)return regionalTerrain(x,z).h;
    if(terrainVersion===1)return legacyBaseHeight(x,z);
    const broad=noise(x*.014+93,z*.014+11),detail=noise(x*.078+37,z*.078+19);
    let h=4+broad*8+noise(x*.035+21,z*.035+53)*5+detail*2.4;
    // 山脉是一条有多个山峰和支脊的连续高地，背风坡较干燥。
    const mountain=extremeCenters.frost,dx=x-mountain.x,dz=z-mountain.z;
    const ridge=Math.hypot(dx*.64+dz*.31,dz*.95-dx*.28);
    const ridgeShape=Math.pow(1-smooth(ridge/105),1.25);
    h+=(40+noise(x*.028+111,z*.028+27)*24+detail*10)*ridgeShape;
    h+=12*Math.pow(1-smooth(Math.hypot(dx-29,dz-24)/49),1.6);
    const eastRidge=Math.hypot((x-140)*.72,(z-89)*.82);
    h+=25*Math.pow(1-smooth(eastRidge/88),1.4);
    // 火山锥由外坡、环形山口和中央凹地构成。
    const vd=volcanoDistance(x,z);
    h+=49*Math.pow(1-smooth(vd/61),.9)-24*(1-smooth(vd/14));
    const shore=shoreDistance(x,z),channel=riverDistance(x,z);
    h=mix(h,-3+Math.max(0,shore)*3/lakeRadius,1-smooth((shore-lakeRadius)/21));
    const width=4.3+(noise(x*.021+16,z*.025+114)-.5)*2;
    h=mix(h,-1.4+smooth(channel/width)*1.35,1-smooth((channel-width)/14));
    // 山谷内的营地、栖息地和交汇草甸平缓，避免生成不可行走的出生点。
    h=mix(6.4,h,smooth((distance({x,z},camp)-12)/18));
    h=mix(7,h,smooth((distance({x,z},meeting)-26)/23));
    for(const species of speciesList){
      const d=Math.min(Math.hypot(x-species.home[0],z-species.home[1]),Math.hypot(x-species.rest[0],z-species.rest[1]));
      h=mix(species.id==='croc'?4.3:species.id==='horn'?7.4:7.1,h,smooth((d-17)/16));
    }
    if(terrainVersion>=3)h=mix(h,regionalTerrain(x,z).h,smooth((Math.max(Math.abs(x),Math.abs(z))-180)/120));
    return h;
  }
  // 原地表生成规则仍用于种子、栖息地、矿脉和旧存档。仅加深天然湖泊的水下盆底。
  function naturalHeight(x,z,raw=baseHeight(x,z)){
    if(terrainVersion<3||raw>=.18)return raw;
    if(terrainVersion>=4&&Math.max(Math.abs(x),Math.abs(z))>=300&&regionalTerrain(x,z).marine)return raw;
    const blend=smooth((Math.max(Math.abs(x),Math.abs(z))-180)/120);
    const shore=shoreDistance(x,z),starter=smooth((lakeRadius-shore)/(lakeRadius*.72));
    const relief=noise(x*.0017+12,z*.0017+93),basin=noise(x*.0032+62,z*.0032+84);
    const lakeWeight=(1-smooth((basin-.12)/.15))*(1-smooth((relief-.32)/.20));
    const regional=smooth((lakeWeight-.54)/.35);
    return raw-32*mix(starter,regional,blend)*smooth((.18-raw)/1.75);
  }
  const waterDepth=(x,z)=>wetGround(x,z)?Math.max(0,WATER_LEVEL-height(x,z)):0;
  const marineAt=(x,z)=>terrainVersion>=4&&seaBiomes.includes(biomeAt(x,z));
  function marineLayer(x,z,y){if(!marineAt(x,z))return null;const depth=Math.max(0,.18-y);return depth<13?'shallowSea':depth<48?'openSea':depth<96?'deepSea':'trench';}

  const gridIndex=(x,z)=>z*TERRAIN_SIZE+x;
  const gridWorld=index=>[(index%TERRAIN_SIZE)*TERRAIN_STEP-EXTENT,Math.floor(index/TERRAIN_SIZE)*TERRAIN_STEP-EXTENT];
  function snapTerrain(x,z){const gx=clamp(Math.round((x+EXTENT)/TERRAIN_STEP),0,TERRAIN_SIZE-1),gz=clamp(Math.round((z+EXTENT)/TERRAIN_STEP),0,TERRAIN_SIZE-1);return gridWorld(gridIndex(gx,gz));}
  function terrainHeight(x,z){if(!terrainCuts.size||Math.abs(x)>EXTENT||Math.abs(z)>EXTENT)return naturalHeight(x,z);
    const gx=clamp((x+EXTENT)/TERRAIN_STEP,0,TERRAIN_SIZE-1),gz=clamp((z+EXTENT)/TERRAIN_STEP,0,TERRAIN_SIZE-1),ix=Math.min(TERRAIN_SIZE-2,Math.floor(gx)),iz=Math.min(TERRAIN_SIZE-2,Math.floor(gz)),u=gx-ix,v=gz-iz;
    const ids=[gridIndex(ix,iz),gridIndex(ix+1,iz),gridIndex(ix,iz+1),gridIndex(ix+1,iz+1)];if(!ids.some(id=>terrainCuts.has(id)))return naturalHeight(x,z);
    const hs=ids.map(id=>{const [wx,wz]=gridWorld(id);return naturalHeight(wx,wz)-(terrainCuts.get(id)||0);});
    return u+v<=1?hs[0]+(hs[1]-hs[0])*u+(hs[2]-hs[0])*v:hs[3]+(hs[2]-hs[3])*(1-u)+(hs[1]-hs[3])*(1-v);
  }
  function cellCoordinates(x,z){const ix=Math.floor((x+EXTENT)/TERRAIN_STEP),iz=Math.floor((z+EXTENT)/TERRAIN_STEP);return ix>=0&&iz>=0&&ix<CELL_SIZE&&iz<CELL_SIZE?{ix,iz,id:iz*CELL_SIZE+ix}:null;}
  function cellBounds(id){const x=(id%CELL_SIZE)*TERRAIN_STEP-EXTENT,z=Math.floor(id/CELL_SIZE)*TERRAIN_STEP-EXTENT;return {x,z,cx:x+TERRAIN_STEP/2,cz:z+TERRAIN_STEP/2};}
  // 一个平面网格柱可同时保存多个不相交的洞层，竖井独立记录挖通的高度区间。
  const layersAt=id=>tunnelCells.get(id)||[];
  const rangesAt=id=>shafts.get(id)||[];
  const cellHeight=cell=>cell.ceilingHeight||TUNNEL_HEIGHT;
  const cellTop=cell=>cell.floor+cellHeight(cell);
  function addCell(id,cell){cell.id=id;const column=layersAt(id);column.push(cell);column.sort((a,b)=>a.floor-b.floor);tunnelCells.set(id,column);return cell;}
  function* allCells(){for(const [id,layers] of tunnelCells)for(const cell of layers)yield [id,cell];}
  // 坡面只有真正进入洞室空气的部分才视为开口，较高的覆土仍保留原高度。
  function surfaceOpening(id,surface){const column=tunnelCells.get(id);return column?(column.find(cell=>cell.openTop&&!cell.eroded)||column.find(cell=>cell.partialTop&&!cell.eroded&&surface<cellTop(cell)+CAVE_OPEN_MARGIN)||null):null;}
  function height(x,z){const surface=terrainHeight(x,z),cell=surfaceOpening(cellCoordinates(x,z)?.id,surface);return cell?cell.openTop?cell.floor:Math.min(surface,cell.floor):surface;}
  function shaftAt(id,y){return rangesAt(id).find(range=>y>=range.low-.4&&y<=range.high+.1);}
  function tunnelAt(x,z,y){const id=cellCoordinates(x,z)?.id;if(id===undefined)return null;const layers=layersAt(id).filter(c=>!c.eroded);
    // 浅穴的逐级坡面必须能双向通行，上坡时探测范围略大于单级落差。
    const direct=layers.find(c=>y>=c.floor-(c.survey===undefined ? .4 : .64)&&y<=cellTop(c)+.1);
    if(direct)return direct;const shaft=shaftAt(id,y);if(shaft)return {id,floor:shaft.low,ceilingHeight:shaft.high-shaft.low,shaft:true,openTop:false};const surface=layers.length?surfaceOpening(id,terrainHeight(x,z)):null;return surface&&y>=surface.floor-.4?surface:null;}
  function walkFloor(x,z,y){const cell=tunnelAt(x,z,y);return cell?cell.floor:height(x,z);}
  function tunnelCeiling(x,z,y){const cell=tunnelAt(x,z,y);if(!cell||cell.openTop||cell.partialTop&&terrainHeight(x,z)<cellTop(cell)+CAVE_OPEN_MARGIN)return Infinity;const shaft=rangesAt(cell.id).find(range=>range.low<=cellTop(cell)+.1&&range.high>cellTop(cell));return shaft?shaft.high:cellTop(cell);}
  const tunneling=()=>tunnelCells.size>0||shafts.size>0;
  const excavatedDepth=(x,z)=>terrainCuts.size||layersAt(cellCoordinates(x,z)?.id).some(cell=>cell.openTop||cell.partialTop)?Math.max(0,naturalHeight(x,z)-height(x,z)):0;
  // 深度均相对于此处原始地表。工具等级在玩家、伙伴和采矿机之间共用。
  const miningLayers=[
    {name:'表土',top:0,bottom:1,hardness:1,rank:0,tool:'空手'},
    {name:'风化岩',top:1,bottom:2.4,hardness:1.45,rank:0,tool:'空手'},
    {name:'浅层基岩',top:2.4,bottom:4,hardness:1.75,rank:1,tool:'石镐'},
    {name:'坚硬基岩',top:4,bottom:10,hardness:2.25,rank:2,tool:'铜镐'},
    {name:'致密岩层',top:10,bottom:35,hardness:3.1,rank:3,tool:'强化矿镐'},
    {name:'深层硬岩',top:35,bottom:65,hardness:4.2,rank:4,tool:'蒸汽钻'},
    {name:'超硬岩层',top:65,bottom:MAX_DIG_DEPTH,hardness:5.5,rank:5,tool:'工业电钻或钻石镐'}
  ];
  const miningLayer=depth=>miningLayers.find(layer=>depth+.001<layer.bottom)||miningLayers.at(-1);
  const miningDepthAt=(x,z,y)=>Math.max(0,naturalHeight(x,z)-y);
  const miningWork=(layer,power,rank)=>rank<layer.rank?0:power/layer.hardness;
  const miningHits=(layer,base,rank)=>rank<layer.rank?Infinity:Math.max(1,Math.ceil(base*layer.hardness/(1+.4*(rank-layer.rank))));
  function terrainDigPoint(x,z){
    const column=cellCoordinates(x,z),opening=column?surfaceOpening(column.id,terrainHeight(x,z)):null;
    [x,z]=snapTerrain(x,z);const gx=Math.round((x+EXTENT)/TERRAIN_STEP),gz=Math.round((z+EXTENT)/TERRAIN_STEP),depth=Math.max(terrainCuts.get(gridIndex(gx,gz))||0,opening?naturalHeight(x,z)-opening.floor:0);
    return {x,z,gx,gz,depth};
  }
  const terrainMiningLayer=(x,z)=>miningLayer(terrainDigPoint(x,z).depth);
  function shaftMiningLayer(plan,direction){const depth=miningDepthAt(plan.x,plan.z,direction<0?plan.range.low:plan.range.high);return miningLayer(Math.max(0,depth-(direction>0?.002:0)));}
  function shaftDigWork(plan,direction,power,rank){
    const depth=miningDepthAt(plan.x,plan.z,direction<0?plan.range.low:plan.range.high),layer=shaftMiningLayer(plan,direction);
    const limit=direction<0?layer.bottom-depth:depth-layer.top;
    return Math.max(0,Math.min(miningWork(layer,power,rank),limit));
  }
  function naturalWater(x,z){if(terrainVersion>=2)return baseHeight(x,z)<WATER_LEVEL;const half=worldSeed===null?32:lakeRadius+14;return baseHeight(x,z)<WATER_LEVEL||Math.abs(x-lake.x)<half&&Math.abs(z-lake.z)<half&&naturalHeight(x,z)<WATER_LEVEL;}
  function wetGround(x,z,level=WATER_LEVEL){return height(x,z)<level&&(naturalWater(x,z)||surfaceFlood.has(cellCoordinates(x,z)?.id));}
  function surfaceWetCell(id){return surfaceFlood.has(id)||cellCorners(id).some(([x,z])=>naturalWater(x,z));}
  function surfaceCellHeights(id){const column=layersAt(id),opening=column.find(c=>c.openTop&&!c.eroded)||column.find(c=>c.partialTop&&!c.eroded);return cellCorners(id).map(([x,z])=>{const y=terrainHeight(x,z);return opening&&(opening.openTop||y<cellTop(opening)+CAVE_OPEN_MARGIN)?Math.min(y,opening.floor):y;});}
  // 水面与地下水位由实际挖空后的连通关系决定；未打通的低洼地仍为干地。
  function waterLevelAt(x,z,y){const id=cellCoordinates(x,z)?.id,cell=tunnelAt(x,z,y);if(cell&&!cell.openTop&&!cell.eroded){const range=rangesAt(id).find(r=>y>=r.low-.4&&y<=r.high+.1);const connected=Math.max(caveFlood.get(cell)??-Infinity,caveFlood.get(range)??-Infinity);if(Number.isFinite(connected))return connected;if(cell.fluid==='water')return cell.floor+.72;return null;}return wetGround(x,z)?WATER_LEVEL:null;}
  function waterAt(x,z,y){const level=waterLevelAt(x,z,y);return level!==null&&y<level-.015;}
  function waterBottomAt(x,z,y){const cell=tunnelAt(x,z,y),range=shaftAt(cellCoordinates(x,z)?.id,y);return Math.min(cell?.floor??height(x,z),range?.low??Infinity);}
  // 只检查受挖掘影响的格子及与它们相连的水源；不遍历整个两万米地图。
  function recomputeWater(world){const dirty=new Set(),previous=new Set(surfaceFlood),oldColumns=waterColumns;surfaceFlood.clear();const candidates=new Set(),heights=new Map(),sources=new Map();
    for(const index of terrainCuts.keys()){const [x,z]=gridWorld(index);for(const dx of [-1,1])for(const dz of [-1,1]){const cell=cellCoordinates(x+dx,z+dz);if(cell)candidates.add(cell.id);}}
    for(const [id,cell] of allCells())if(cell.openTop||cell.partialTop)candidates.add(id);
    const hs=id=>{if(!heights.has(id))heights.set(id,surfaceCellHeights(id));return heights.get(id);};
    const naturalCell=id=>{if(!sources.has(id))sources.set(id,cellCorners(id).some(([x,z])=>naturalWater(x,z)));return sources.get(id);};
    const openEdge=(a,b)=>{const diff=b-a,i=diff===-CELL_SIZE?0:diff===1?1:diff===CELL_SIZE?2:3,j=(i+2)%4,A=hs(a),B=hs(b);return Math.min(Math.max(A[i],B[(j+1)%4]),Math.max(A[(i+1)%4],B[j]))<WATER_LEVEL-.005;};
    const queue=[];function flood(id){if(surfaceFlood.has(id)||!candidates.has(id)||Math.min(...hs(id))>=WATER_LEVEL)return;surfaceFlood.add(id);queue.push(id);}
    for(const id of candidates)if(naturalCell(id)||neighborIds(id).some(n=>naturalCell(n)&&openEdge(id,n)))flood(id);
    for(let i=0;i<queue.length;i++)for(const id of neighborIds(queue[i]))if(candidates.has(id)&&openEdge(queue[i],id))flood(id);
    for(const id of previous)if(!surfaceFlood.has(id))dirty.add(cellChunk(id));for(const id of surfaceFlood)if(!previous.has(id))dirty.add(cellChunk(id));
    const nodes=new Map(),levels=new Map(),floodQueue=[];function node(id,ref,low,high,shaft=false){const entry={id,ref,low,high,shaft};if(!nodes.has(id))nodes.set(id,[]);nodes.get(id).push(entry);return entry;}
    function supply(entry,level){if(level<=entry.low+.015||level<=(levels.get(entry.ref)??-Infinity)+.001)return;levels.set(entry.ref,level);floodQueue.push(entry);}
    for(const [id,cell] of allCells()){if(cell.eroded||cell.fluid==='lava'||!caveKnown(world,cell))continue;const entry=node(id,cell,cell.floor,cellTop(cell));
      if(cell.fluid==='water')supply(entry,cell.floor+.72);
      if((cell.openTop||cell.partialTop)&&surfaceWetCell(id)&&Math.min(...surfaceCellHeights(id))<WATER_LEVEL)supply(entry,WATER_LEVEL);
    }
    for(const [id,ranges] of shafts)for(const range of ranges)node(id,range,range.low,range.high,true);
    for(let i=0;i<floodQueue.length;i++){const entry=floodQueue[i],level=levels.get(entry.ref);for(const other of nodes.get(entry.id)||[])if(other!==entry&&(entry.shaft||other.shaft)&&Math.max(entry.low,other.low)<Math.min(entry.high,other.high,level)-.015)supply(other,level);
      if(!entry.shaft)for(const id of neighborIds(entry.id))for(const other of nodes.get(id)||[])if(!other.shaft&&connectedCells(entry.ref,other.ref)&&Math.max(entry.low,other.low)<Math.min(entry.high,other.high,level)-.015)supply(other,level);
    }
    caveFlood=levels;waterColumns=new Map();for(const [id,entries] of nodes){const filled=entries.filter(e=>levels.has(e.ref)).map(e=>({...e,level:levels.get(e.ref)}));if(filled.length)waterColumns.set(id,filled);}
    const signature=entries=>entries?.map(e=>`${e.low}:${e.high}:${e.level}`).join('|')||'';
    for(const id of new Set([...oldColumns.keys(),...waterColumns.keys()]))if(signature(oldColumns.get(id))!==signature(waterColumns.get(id)))dirty.add(cellChunk(id));
    for(const room of world.mining.caverns)for(const pool of room.fluids||[])if(pool.fluid==='water')pool.visual.visible=!room.discovered;
    return dirty;
  }

  function ground(x,z,offset=0){return new T.Vector3(x,height(x,z)+offset,z);}
  function legacyBiomeAt(x,z,h=baseHeight(x,z)){const pos={x,z};if(h<.18)return 'water';const [rock,horn,croc]=speciesList;
    const border=(noise(x*.045+29,z*.046+12)-.5)*22+(noise(x*.093+14,z*.095+87)-.5)*8;
    if(Math.min(Math.hypot(x-rock.home[0],z-rock.home[1]),Math.hypot(x-rock.rest[0],z-rock.rest[1]))<24+border)return 'rock';
    if(Math.min(Math.hypot(x-croc.home[0],z-croc.home[1]),Math.hypot(x-croc.rest[0],z-croc.rest[1]))<14||distance(pos,lake)<lakeRadius+43+border)return 'wetland';if(h>17+border*.14)return 'rock';
    if(Math.hypot(x-horn.home[0],z-horn.home[1])<41+border||distance(pos,camp)<35+border||distance(pos,meeting)<22+border)return 'grass';
    return distance(pos,forest)<40+border||noise(x*.020+67,z*.020+43)>.51?'forest':'grass';}
  function biomeAt(x,z,h=baseHeight(x,z)){
    if(terrainVersion>=3&&Math.max(Math.abs(x),Math.abs(z))>=240){const biome=regionalTerrain(x,z).biome;if(seaBiomes.includes(biome))return h<.18?biome:'coast';return h<.18?(biome==='water'?'water':'river'):['water','river'].includes(biome)?'wetland':biome;}
    if(terrainVersion===1){if(h<.18)return 'water';if(speciesList.some(s=>Math.min(Math.hypot(x-s.home[0],z-s.home[1]),Math.hypot(x-s.rest[0],z-s.rest[1]))<23))return legacyBiomeAt(x,z,h);const border=(noise(x*.041+131,z*.041+71)-.5)*15;if(distance({x,z},extremeCenters.volcano)<43+border)return 'volcano';if(distance({x,z},extremeCenters.frost)<48+border)return 'frost';return legacyBiomeAt(x,z,h);}
    const shore=shoreDistance(x,z),channel=riverDistance(x,z),border=(noise(x*.035+131,z*.035+71)-.5)*8;
    if(h<.18)return shore<lakeRadius+3?'water':'river';
    for(const s of speciesList)if(Math.min(Math.hypot(x-s.home[0],z-s.home[1]),Math.hypot(x-s.rest[0],z-s.rest[1]))<18)return {rock:'rock',horn:'grass',croc:'wetland'}[s.id];
    if(volcanoDistance(x,z)<43+border)return 'volcano';
    if(h>46+border)return 'frost';
    if(h>30+border)return 'alpine';
    if(shore<lakeRadius+17&&h<8.5||channel<9&&h<2.8)return 'wetland';
    if(channel<24+border&&h<17)return 'riparian';
    if(h>23+border)return 'rock';
    if(distance({x,z},camp)<30||distance({x,z},meeting)<30)return 'grass';
    // 东南侧背风坡降水少，低地植被从林地逐渐过渡至灌丛。
    const moisture=noise(x*.016+67,z*.017+43)*.52+.45-x*.0018+z*.0007;
    if(moisture<.44+border*.008)return 'scrub';
    return moisture>.66+border*.009?'forest':'grass';
  }
  const generationBiomeAt=(x,z,h=baseHeight(x,z))=>terrainVersion>=2?biomeAt(x,z,h):legacyBiomeAt(x,z,h);
  function pathDistance(x,z){let d=Infinity;for(let i=1;i<trail.length;i++){let [ax,az]=trail[i-1],[bx,bz]=trail[i],dx=bx-ax,dz=bz-az,t=clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);d=Math.min(d,Math.hypot(x-ax-dx*t,z-az-dz*t));}return d;}
  const mat=(color,extra={},kind='organic')=>G?G.material({color,roughness:.86,flatShading:false,...extra},kind):new T.MeshStandardMaterial({color,roughness:.88,flatShading:true,...extra});
  const p={grass:mat(0x849b59),darkGrass:mat(0x53754b),pine:mat(0x315c4d),pineLight:mat(0x548164),bark:mat(0x705540,{},'bark'),rock:mat(0x747d74,{},'stone'),lightRock:mat(0x9da49a,{},'stone'),wood:mat(0x86624b,{},'wood'),cloth:mat(0xd6bb82,{},'fur'),bronze:mat(0xb46d42,{metalness:.28,roughness:.44}),blue:mat(0x367f84,{},'fur'),leather:mat(0x494036),skin:mat(0xc49c78),steel:mat(0xb6d7d5,{metalness:.45,roughness:.25}),bone:mat(0xd1c6a7),fire:mat(0xffba55,{emissive:0xff7500,emissiveIntensity:1.25}),gold:mat(0xffd87d,{emissive:0xffa43b,emissiveIntensity:1.2}),hide:mat(0x63705a,{},'skin'),underhide:mat(0x92866a,{},'skin'),armor:mat(0x43524c,{},'stone'),moss:mat(0xa0ad6d),snow:mat(0xe0edec,{},'ground'),ice:mat(0x87b9ce,{roughness:.28,metalness:.1}),ash:mat(0x66534d,{},'ground'),basalt:mat(0x3b3737,{},'stone'),ember:mat(0xda6331,{emissive:0xe6410a,emissiveIntensity:1.4})};
  const geo={box:new T.BoxGeometry(1,1,1),rock:new T.DodecahedronGeometry(.57,0),body:new T.IcosahedronGeometry(.57,1),ball:new T.SphereGeometry(.5,12,8),cone:new T.ConeGeometry(.5,1,8),cyl:new T.CylinderGeometry(.5,.5,1,8),wedge:new T.ConeGeometry(.5,1,4),facet:new T.OctahedronGeometry(.57)};
  // 仅修改显示法线：动物关节网格的顶点与实际命中位置继续保持一致。
  if(G)G.softenNormals(geo.rock,.48);
  function group(parent,pos=[0,0,0]){const g=new T.Group();g.position.set(...pos);parent.add(g);return g;}
  function shape(parent,geometry,material,pos,scale,rotation=[0,0,0],shadow=true){const o=new T.Mesh(geometry,material);o.position.set(...pos);o.scale.set(...scale);o.rotation.set(...rotation);o.castShadow=shadow;o.receiveShadow=true;parent.add(o);return o;}
  function box(parent,m,pos,s,r){return shape(parent,geo.box,m,pos,s,r);}
  function rock(parent,m,pos,s,r){return shape(parent,geo.rock,m,pos,s,r);}
  function body(parent,m,pos,s,r){return shape(parent,geo.body,m,pos,s,r);}
  function beam(parent,m,a,b,width,taper=false){const av=new T.Vector3(...a),bv=new T.Vector3(...b),delta=bv.clone().sub(av),pos=av.clone().add(bv).multiplyScalar(.5);const o=shape(parent,taper?geo.cone:geo.cyl,m,pos.toArray(),[width,delta.length(),width]);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return o;}
  function terrainColor(x,z,h,depth=0){if(depth>.06){const grain=noise(x*.19+17,z*.19+48),soil=new T.Color(0x8a674b).lerp(new T.Color(0xa28b72),grain*.25),stone=new T.Color(0x949795).lerp(new T.Color(0x747b7d),grain*.55);return soil.lerp(stone,smooth((depth-1)/1.4));}
    const id=biomeAt(x,z,h),extreme=id==='volcano'||id==='frost',biome=worldSeed===null&&!extreme?null:biomes[id];if(seaBiomes.includes(id)){const bed={shallowSea:0xa49a70,reef:0x7d8771,openSea:0x647d78,deepSea:0x485c67,trench:0x383e4c};return new T.Color(bed[id]).lerp(new T.Color(biome.light),noise(x*.12+51,z*.11+18)*.22);}const c=new T.Color(biome?biome.color:0x779255).lerp(new T.Color(biome?biome.light:0xa9ae76),noise(x*.029+51,z*.027+18));if(!extreme){if(terrainVersion===1||id==='rock')c.lerp(new T.Color(0x989d94),clamp((h-14)/18,0,1));const d=pathDistance(x,z);c.lerp(new T.Color(0xc1ab7d),1-smooth((d-1.7)/2.3));if(h<2.5)c.lerp(new T.Color(0xc8b181),1-clamp(h/2.5,0,1));}return c;}
  function buildWorld(scene){
    const generated=worldSeed!==null,rng=rand(generated?worldSeed^0x7f4a7c15:19341);const R=(a,b)=>mix(a,b,rng());const world=group(scene);const obstacles=[], herbs=[], tracks=[];
    const stream={root:group(world),active:new Map(),layouts:new Map(),treeLayouts:new Map(),forestChanges:new Map(),forestPicked:new Set(),boulderChanges:new Map(),created:0,released:0,center:null,terrainMaterial:G?G.terrainMaterial({vertexColors:true,roughness:.96,flatShading:false}):new T.MeshStandardMaterial({vertexColors:true,roughness:1,flatShading:true})};
    stream.root.name='区块场景';
    // 远景山峰不再创建网格，但保留过去版本的随机数序列，确保矿脉、资源和种群位置不变。
    for(let i=0;i<28;i++){R(224,264);R(65,115);R(35,58);R(-16,16);for(let j=0;j<10;j++)R(.82,1.3);R(-17,17);R(0,PI);}
    const waterOptions={color:0x498d94,roughness:.22,metalness:.18,transparent:true,opacity:terrainVersion>=3?.75:.88,side:T.DoubleSide,depthWrite:false};
    const waterMat=G?G.waterMaterial(waterOptions):new T.MeshStandardMaterial(waterOptions);
    const waterSize=generated?(lakeRadius+14)*2:64;const caveWaterMat=G?G.waterMaterial({...waterOptions,opacity:.78,side:T.DoubleSide,depthWrite:false}):new T.MeshStandardMaterial({...waterOptions,side:T.DoubleSide,depthWrite:false});stream.water={size:waterSize,material:waterMat,caveMaterial:caveWaterMat};
    const waves=group(world,[lake.x,.25,lake.z]);waves.userData.chunkChildren=true;const waveMat=new T.MeshBasicMaterial({color:0xa3d5cf,transparent:true,opacity:.26});
    for(let i=0;i<28;i++){let x=R(generated?-lakeRadius:-18,generated?lakeRadius:18),z=R(generated?-lakeRadius:-18,generated?lakeRadius:18);if(height(lake.x+x,lake.z+z)<.1)shape(waves,geo.box,waveMat,[x,0,z],[R(1.2,4.8),.025,R(.06,.15)],[0,R(-.25,.25),0],false);}
    function instance(g,m,pos,scale,rot=[0,0,0],shadow=true,tree=null,boulder=null){const id=tree?.chunk??chunkId(pos[0],pos[2]);if(id===null)return;const biome=biomeAt(pos[0],pos[2]);if([p.grass,p.darkGrass,p.pine,p.pineLight].includes(m)){if(biome==='frost')m=p.snow;else if(biome==='volcano')m=p.ash;}else if([p.rock,p.lightRock].includes(m)){if(biome==='frost')m=p.ice;else if(biome==='volcano')m=p.basalt;}let layout=stream.layouts.get(id);if(!layout){layout=new Map();stream.layouts.set(id,layout);}const key=g.uuid+m.uuid+shadow;let bucket=layout.get(key);if(!bucket){bucket={g,m,shadow,records:[]};layout.set(key,bucket);}bucket.records.push({pos,scale,rot,tree,boulder});}
    for(let i=0;i<(generated?1500:690);i++){let x=R(-172,172),z=R(-172,172),y=height(x,z);if(y<2||pathDistance(x,z)<5||distance({x,z},camp)<23)continue;if(generated){if(!['forest','riparian'].includes(generationBiomeAt(x,z,y))||speciesList.some(s=>Math.min(Math.hypot(x-s.home[0],z-s.home[1]),Math.hypot(x-s.rest[0],z-s.rest[1]))<23))continue;}else if(Math.hypot(x-30,z-20)<38||speciesList.slice(1).some(s=>Math.hypot(x-s.home[0],z-s.home[1])<25)||noise(x*.025+62,z*.025+19)<.38)continue;
      let h=R(5,12),w=h*R(.32,.48),a=R(0,PI*2);const tree=registerTree(stream,obstacles,x,y,z,h,a);instance(geo.cyl,p.bark,[x,y+h*.3,z],[h*.085,h*.7,h*.085],[0,a,0],true,tree);
      if(terrainVersion>=2&&biomeAt(x,z)==='riparian'){for(let j=0;j<3;j++)instance(geo.body,j%2?p.pineLight:p.grass,[x+Math.cos(a+j*2.1)*w*.22,y+h*(.68+j*.06),z+Math.sin(a+j*2.1)*w*.22],[w*.86,h*.49,w*.86],[0,a+j*.42,0],true,tree);}
      else for(let j=0;j<3;j++)instance(geo.cone,j%2?p.pineLight:p.pine,[x,y+h*(.40+j*.19),z],[w*(1-.18*j),h*.57,w*(1-.18*j)],[0,a+j*.42,0],true,tree);}
    for(let i=0;i<(generated?520:265);i++){let x=R(-168,168),z=R(-168,168),y=height(x,z);if(y<.7||pathDistance(x,z)<4||distance({x,z},camp)<15)continue;if(generated){if(speciesList.some(s=>Math.min(Math.hypot(x-s.home[0],z-s.home[1]),Math.hypot(x-s.rest[0],z-s.rest[1]))<15))continue;if(!['rock','volcano','frost','alpine'].includes(generationBiomeAt(x,z,y))&&R(0,1)>.19)continue;}else if(Math.hypot(x-25,z-22)<18||speciesList.slice(1).some(s=>Math.hypot(x-s.home[0],z-s.home[1])<18))continue;const s=R(.45,3.8)*(y>16?1.8:1),boulder=s>2.1?registerBoulder(stream,obstacles,i+1,x,z,s):null;instance(geo.rock,i%4===0?p.lightRock:p.rock,[x,y+s*.17,z],[s*1.6,s,s*1.26],[R(-.3,.3),R(0,PI*2),R(-.3,.3)],true,null,boulder);}
    for(let i=0;i<1900;i++){let x=R(-168,168),z=R(-168,168),y=height(x,z);if(y<1.4||pathDistance(x,z)<2.8||distance({x,z},camp)<11)continue;const biome=generated?generationBiomeAt(x,z,y):null;if(['rock','frost','volcano'].includes(biome)&&R(0,1)>.15)continue;if(terrainVersion>=2&&biome==='scrub'){if(R(0,1)<.45){const s=R(.5,1.2);instance(geo.body,p.darkGrass,[x,y+s*.22,z],[s*1.35,s*.65,s],[0,R(0,PI*2),0],false);}continue;}let s=R(.28,1.04)*(biome==='alpine'?.55:1);instance(geo.cone,i%3?p.grass:p.darkGrass,[x,y+s*.27,z],[s*.44,s,s*.38],[R(-.2,.2),R(0,PI*2),R(-.35,.35)],false);}
    if(generated){for(let i=0;i<410;i++){const x=R(lake.x-lakeRadius-17,lake.x+lakeRadius+17),z=R(lake.z-lakeRadius-17,lake.z+lakeRadius+17),y=height(x,z);if(y<.2||y>5.2||generationBiomeAt(x,z,y)!=='wetland')continue;const h=R(.75,2.05);for(let j=0;j<3;j++)instance(geo.cone,p.darkGrass,[x+(j-1)*.22,y+h*.45,z],[.11,h,.11],[R(-.2,.2),R(0,6.28),R(-.19,.19)],false);}}
    // 路旁小花在浅色草甸中提供近处的比例参照。
    for(let i=0;i<(generated?310:150);i++){let x=R(generated?-125:-50,generated?125:65),z=R(generated?-125:-48,generated?125:80),y=height(x,z);if(pathDistance(x,z)<3||y<1||generated&&generationBiomeAt(x,z,y)!=='grass')continue;let s=R(.18,.35);instance(geo.rock,i%3?p.bone:p.bronze,[x,y+.2,z],[s,s*.55,s],[0,R(0,6.28),0],false);}
    function herb(x,z){const loc=ground(x,z),t=group(world,loc.toArray());for(let i=0;i<5;i++){let a=i*PI*2/5,tip=[Math.cos(a)*.39,.68+Math.sin(i*7)*.13,Math.sin(a)*.39];beam(t,p.darkGrass,[0,0,0],tip,.17,true);rock(t,p.fire,tip,[.24,.18,.24]);}herbs.push({visual:t,point:loc,taken:false});}
    for(let i=0;i<(generated?52:32);i++){let x=R(-120,125),z=R(-113,130);if(height(x,z)>1&&pathDistance(x,z)>2.9&&(!generated||generationBiomeAt(x,z)!=='rock'))herb(x,z);}if(generated){herb(camp.x-5,camp.z+24);herb(camp.x+11,camp.z+33);herb(camp.x+19,camp.z+38);}else{herb(-5,-24);herb(11,-15);herb(19,-10);}
    // 营地只预留工作台位置，帐篷、营火及木箱由玩家自行建造并存档。
    const c=group(world,ground(camp.x,camp.z).toArray());
    const ruin=group(world,ground(ruins.x,ruins.z).toArray());for(let j of [-1,1])for(let i=0;i<5;i++)box(ruin,i%2?p.rock:p.lightRock,[j*3.4,i*1.25+.55,0],[1.8,1.2,2],[0,i*.05*j,0]);box(ruin,p.lightRock,[0,6.45,0],[8.7,1.1,2.1]);for(let j=0;j<8;j++)rock(ruin,p.rock,[-8+j*2.4,.4,-4+Math.sin(j)*2],[1.4,.9,1.2]);
    const habitats=speciesList.map(s=>{
      const center=ground(...s.rest),site=group(world,center.toArray());
      if(s.id==='rock'){
        for(let i=0;i<8;i++){const a=-PI*.70+i*PI*1.4/7;rock(site,i%2?p.lightRock:p.rock,[Math.cos(a)*8,1.2,Math.sin(a)*8],[4.7,3.7+i*.19,4.8],[0,i*.6,0]);}
        for(let i=0;i<4;i++)rock(site,p.darkGrass,[-2+i*1.6,.12,-2+Math.sin(i)],[1.6,.22,1.3]);
      }else if(s.id==='horn'){
        for(let i=0;i<16;i++){const a=i*PI*2/16;shape(site,geo.cone,i%2?p.grass:p.pineLight,[Math.cos(a)*6.6,.38,Math.sin(a)*6.6],[.7,.8,.7],[0,a,.23],false);}
        for(let i=0;i<3;i++)rock(site,p.lightRock,[4+i*1.7,.5,-3+i*.8],[1.7,1.1,1.3]);
      }else{
        for(let i=0;i<28;i++){const a=i*PI*2/28,r=5.8+(i%4)*.48;beam(site,p.darkGrass,[Math.cos(a)*r,0,Math.sin(a)*r],[Math.cos(a)*r+.15,1.8+(i%3)*.23,Math.sin(a)*r],.10,true);}
        for(let i=0;i<3;i++)rock(site,p.bone,[-1+i*1.9,.12,3+Math.sin(i)],[.85,.30,.48]);
      }
      return {species:s,center,visual:site,discovered:false};
    });
    const foodSites=[];
    // 可反复生长的草甸、莓丛与苔食点，供草食及杂食巨兽活动。
    const [rockSpecies,hornSpecies,crocSpecies]=speciesList,offset=(origin,dx,dz,type)=>[origin[0]+dx,origin[1]+dz,type];
    const foodLayout=generated?[offset(rockSpecies.home,-5,-3,'browse'),offset(rockSpecies.rest,-4,5,'browse'),offset(hornSpecies.home,5,0,'graze'),offset(hornSpecies.rest,-4,5,'graze'),offset(hornSpecies.home,-19,16,'graze'),offset(crocSpecies.home,9,4,'browse'),offset(crocSpecies.rest,6,4,'browse'),[meeting.x+9,meeting.z-8,'graze'],[forest.x,forest.z,'browse'],[forest.x+14,forest.z-9,'browse']]:[[17,5,'browse'],[30,21,'graze'],[88,-34,'graze'],[67,-15,'graze'],[11,44,'browse'],[-38,58,'graze'],[-87,70,'browse'],[50,-4,'graze']];
    if(generated){for(let i=0;i<8;i++){const x=R(-117,117),z=R(-112,117),biome=generationBiomeAt(x,z);if(height(x,z)>2&&biome!=='water')foodLayout.push([x,z,biome==='grass'?'graze':'browse']);}}
    for(const [x,z,type] of foodLayout){if(generated&&height(x,z)<2)continue;
      const position=ground(x,z),visual=group(world,position.toArray());
      for(let j=0;j<15;j++){const a=j*PI*2/15,r=1.1+(j%4)*.53,px=Math.cos(a)*r,pz=Math.sin(a)*r;
        if(type==='browse'){rock(visual,p.darkGrass,[px,.34,pz],[.9,.85,.8]);rock(visual,p.bronze,[px+.18,.65,pz],[.25,.27,.24]);}
        else for(let k=0;k<3;k++)shape(visual,geo.cone,k%2?p.grass:p.pineLight,[px+k*.16,.35+k*.08,pz],[.27,.8,.24],[0,a,k*.18],false);}
      const biome=generated?generationBiomeAt(x,z):null,regeneration=biome==='wetland'?.012:biome==='grass'?.011:biome==='rock'?.006:biome==='forest'?.008:.009;
      foodSites.push({kind:'plant',type,position,visual,richness:1,biome,regeneration});
    }
    const wildlife=[];
    const wildlifeLayout=generated?[offset(crocSpecies.home,-6,4),offset(crocSpecies.home,6,2),offset(crocSpecies.home,10,-1),offset(crocSpecies.rest,-2,3),offset(crocSpecies.rest,9,6),offset(crocSpecies.home,19,9),offset(rockSpecies.home,0,15),offset(rockSpecies.rest,13,7),offset(hornSpecies.home,-18,11),offset(hornSpecies.rest,3,-5),offset(hornSpecies.home,-5,-7),[forest.x+10,forest.z-13]]:[[-82,59],[-85,54],[-98,59],[-101,71],[-71,65],[-65,74],[18,39],[41,7],[63,-20],[88,-17],[78,-38],[0,52]];
    for(const [x,z] of wildlifeLayout){if(height(x,z)<.9)continue;wildlife.push(buildPrey(world,ground(x,z),R(0,2*PI),1+R(0,6),R(0,6)));}
    const weaponBench=group(c,[4.2,0,1.4]),gunBench=group(c,[-4.5,0,2.9]);
    for(const bench of [weaponBench,gunBench]){for(const x of [-.85,.85])for(const z of [-.38,.38])box(bench,p.wood,[x,.48,z],[.15,.96,.15]);box(bench,p.wood,[0,1,0],[2.05,.18,1.12]);box(bench,p.armor,[0,.22,0],[1.9,.12,.95]);bench.visible=false;}
    box(weaponBench,p.steel,[.4,1.20,0],[.72,.28,.4]);box(weaponBench,p.armor,[.4,1.14,0],[.4,.26,.32]);beam(weaponBench,p.wood,[-.83,1.14,-.24],[-.14,1.14,.25],.09);box(weaponBench,p.bronze,[-.12,1.15,.27],[.17,.18,.31]);
    box(gunBench,p.steel,[.56,1.21,0],[.49,.38,.51]);box(gunBench,p.armor,[.56,1.43,0],[.62,.12,.55]);beam(gunBench,p.steel,[-.8,1.16,-.22],[.22,1.16,-.22],.13);box(gunBench,p.leather,[-.6,1.14,.28],[.52,.19,.37]);for(let i=0;i<3;i++)box(gunBench,p.bronze,[-.73+i*.15,1.3,.28],[.08,.12,.08]);
    const techMachines={copperFurnace:group(c,[-6.8,0,.1]),ironFurnace:group(c,[6.7,0,-.3]),steamEngine:group(c,[6.3,0,5.5]),steamPress:group(c,[-6.4,0,5.4]),industrialAssembly:group(c,[-.9,0,-7.4]),industrialGenerator:group(c,[4.6,0,-7.0])};
    const copperFurnace=techMachines.copperFurnace,ironFurnace=techMachines.ironFurnace;
    for(const [furnace,metal,rise] of [[copperFurnace,p.bronze,1.6],[ironFurnace,p.armor,2.2]]){box(furnace,p.lightRock,[0,.15,0],[1.65,.3,1.6]);shape(furnace,geo.cyl,metal,[0,rise*.5+.15,0],[1.4,rise,1.4]);shape(furnace,geo.cyl,p.rock,[0,rise+.4,0],[.68,.6,.65]);box(furnace,p.leather,[0,.62,.71],[.72,.6,.12]);box(furnace,p.fire,[0,.61,.78],[.43,.37,.045]);}
    const engine=techMachines.steamEngine;box(engine,p.armor,[0,.25,0],[2.5,.5,1.65]);shape(engine,geo.cyl,p.bronze,[0,1.02,0],[1.12,2.1,1.12],[0,0,PI/2]);beam(engine,p.armor,[.48,1.4,0],[.48,2.65,0],.34);shape(engine,geo.cyl,p.steel,[-1.1,.85,0],[1.28,.18,1.28],[0,0,PI/2]);beam(engine,p.steel,[.9,.6,-.65],[.9,1.2,-.65],.18);box(engine,p.gold,[.16,1.52,.65],[.35,.18,.12]);
    const press=techMachines.steamPress;box(press,p.armor,[0,.25,0],[2.1,.5,1.55]);for(const x of [-.82,.82])box(press,p.steel,[x,1.3,0],[.22,2.1,.4]);box(press,p.armor,[0,2.46,0],[2.1,.32,.85]);beam(press,p.bronze,[0,2.38,0],[0,1.27,0],.42);box(press,p.steel,[0,1.17,0],[1.35,.18,.95]);box(press,p.wood,[0,.57,0],[1.75,.2,1.1]);
    const assembly=techMachines.industrialAssembly;box(assembly,p.armor,[0,.4,0],[2.7,.8,1.7]);box(assembly,p.steel,[0,.88,0],[2.8,.19,1.75]);box(assembly,p.blue,[-.72,1.51,-.24],[.62,1.15,.62]);beam(assembly,p.steel,[-.72,1.9,-.24],[.58,1.9,-.24],.23);beam(assembly,p.bronze,[.58,1.9,-.24],[.58,1.12,-.24],.23);for(let i=0;i<4;i++)box(assembly,p.rock,[-.9+i*.6,1.08,.47],[.37,.22,.34]);
    const generator=techMachines.industrialGenerator;box(generator,p.armor,[0,.22,0],[2,.44,1.45]);shape(generator,geo.cyl,p.blue,[0,.94,0],[1.15,1.55,1.15],[0,0,PI/2]);for(let i=0;i<5;i++)shape(generator,geo.cyl,p.bronze,[-.54+i*.27,.94,0],[1.19,.10,1.19],[0,0,PI/2]);box(generator,p.gold,[.8,1.4,0],[.22,.26,.31]);
    for(const machine of Object.values(techMachines))machine.visible=false;
    const climateRng=rand((worldSeed??19341)^0x3a7f0241);for(const [kind,center] of Object.entries(extremeCenters)){for(let i=0;i<105;i++){const angle=climateRng()*2*PI,radius=6+36*climateRng(),x=center.x+Math.cos(angle)*radius,z=center.z+Math.sin(angle)*radius,y=height(x,z);if(biomeAt(x,z)!==kind||y<.5)continue;const size=.4+climateRng()*1.5;if(kind==='volcano'){instance(geo.cyl,p.basalt,[x,y+size*.46,z],[size*.75,size,size*.78],[0,angle,.12]);if(i%4===0){instance(geo.box,p.ember,[x+.75,y+.10,z],[.16,.10,size*1.9],[0,angle,0],false);instance(geo.rock,p.ash,[x-.65,y+.18,z+.4],[.7,.42,.8]);}}else{instance(geo.wedge,p.ice,[x,y+size*.48,z],[size*.52,size,size*.52],[.12,angle,.18]);if(i%3===0)instance(geo.rock,p.snow,[x+.4,y+.18,z+.4],[size,.45,size]);}}}
    stream.remote=new Set();stream.remoteObjects=new Map();stream.marineByChunk=new Map();stream.addInstance=instance;stream.addHerb=herb;
    const result={world,frontierStart,campRoot:c,obstacles,herbs,tracks,waves,habitats,foodSites,wildlife,occluderRoots:[c,ruin],marineResources:[],initialWildlifeCount:wildlife.length,seed:worldSeed,stream,weaponBench,gunBench,techMachines};result.mining=buildMining(result);refreshTunnels(result);refreshMining(result);return result;
  }
  function buildPrey(world,home,heading=0,wander=1,phase=0){const fur=mat(0xa47c51,{},'fur'),paleFur=mat(0xc3b88b,{},'fur'),darkFur=mat(0x604b37,{},'fur'),animal=group(world,home.toArray()),model=group(animal);animal.rotation.y=heading;
    body(model,fur,[0,.89,0],[.81,.73,1.45]);body(model,paleFur,[0,.83,.53],[.48,.60,.76]);const neck=group(model,[0,1.1,.50]);body(neck,fur,[0,.13,.15],[.46,.67,.45]);rock(neck,paleFur,[0,.38,.35],[.45,.42,.62]);
    for(const side of [-1,1]){rock(neck,darkFur,[side*.21,.51,.22],[.15,.36,.12],[0,side*.22,side*.38]);shape(neck,geo.ball,p.leather,[side*.22,.40,.42],[.075,.095,.095]);}
    const legs=[];for(let i=0;i<4;i++){const side=i%2?1:-1,l=group(model,[side*.24,.69,i<2?.44:-.46]);beam(l,fur,[0,0,0],[0,-.61,.03],.13);box(l,darkFur,[0,-.62,.04],[.16,.18,.23]);legs.push(l);}
    rock(model,paleFur,[0,1.02,-.75],[.30,.24,.37]);return {kind:'prey',root:animal,model,legs,home:home.clone(),target:home.clone(),alive:true,consumed:false,hp:24,wander,phase,respawn:0,foodOwner:null};}
  const minerals={copper:{name:'铜矿',color:0xb96e3e,depth:2.4},iron:{name:'铁矿',color:0x8a9098,depth:4.9},crystal:{name:'晶矿',color:0x70b9ca,depth:7.6},silver:{name:'银矿',color:0xbcc7dd,depth:6.8},amethyst:{name:'紫晶矿',color:0xa375d8,depth:8.5},starCrystal:{name:'星辉晶',color:0xc8a8ff},aquamarine:{name:'水蓝晶矿',color:0x40c9ce},obsidian:{name:'黑曜石',color:0x55445e},firestone:{name:'赤焰矿',color:0xf77f3c},sulfur:{name:'硫磺矿',color:0xead344,depth:11.8},coal:{name:'煤矿',color:0x292b27,depth:15.4}};
  const extraMinerals={
    tin:{name:'锡矿',color:0xb4a9a0},
    gold:{name:'金矿',color:0xe8ae47},
    fluorite:{name:'萤石',color:0x72d39e,crystal:true},
    ruby:{name:'红宝石',color:0xc92c58,crystal:true,quantity:1},
    diamond:{name:'钻石',color:0xd6f8ff,crystal:true,quantity:1},
    nuclearOre:{name:'辉核矿',color:0x98bd59,crystal:true,quantity:2}
  };
  Object.assign(minerals,extraMinerals);
  const isCrystal=type=>Boolean(minerals[type].crystal)||['crystal','amethyst','starCrystal','aquamarine','firestone'].includes(type);
  const caveBiomes=[{id:'crystal',name:'水晶洞',color:0xbda4ed,wall:0x605176,floor:0x635b79,roof:0x4d465f,light:0xc6b5ff},{id:'lake',name:'地下湖泊',color:0x58b5c2,wall:0x365b67,floor:0x475b60,roof:0x344953,light:0x99e9ec},{id:'lava',name:'熔岩洞',color:0xf1814d,wall:0x503c36,floor:0x55433c,roof:0x382f31,light:0xffa65f},
    {id:'fungal',name:'荧菌森林',color:0x76d1a5,wall:0x40584c,floor:0x52664e,roof:0x34483f,light:0x9affc5},
    {id:'karst',name:'石笋峡谷',color:0xc4b18a,wall:0x857a64,floor:0x90806a,roof:0x655e52,light:0xffdfaa},
    {id:'blackwater',name:'黑水沼泽',color:0x5b92a3,wall:0x383e51,floor:0x414d4b,roof:0x2b3543,light:0x8dc6d9}];
  const caveSpeciesGroups=[['bat','crystalScorpion','crystalSnail'],['fish','caveCrab','caveEel'],['lavaLizard','ashBeetle','fireSalamander'],['lanternMoth','sporeSlug','fungalStalker'],['limestoneSpider','stonePillbug','stalactiteBat'],['gloomAxolotl','marshLeech','blindCaiman']];
  const caveBosses=[
    {kind:0,id:'crystalBurrower',name:'晶脊地龙',loot:'crystalCore',lootName:'晶脊龙心',color:0x9988ca,hp:280,radius:1.35,attack:{name:'晶刺散射',shape:'cone',range:7,angle:.57,windup:1.05,damage:28}},
    {kind:1,id:'blindLakeDrake',name:'潭渊巨螈',loot:'abyssGill',lootName:'潭渊巨鳃',color:0x4c999e,hp:300,radius:1.4,attack:{name:'暗流冲撞',shape:'line',range:7.6,width:1.15,windup:1.2,damage:32}},
    {kind:2,id:'magmaScorpion',name:'熔钩巨蝎',loot:'magmaSting',lootName:'熔钩毒针',color:0xa75d43,hp:330,radius:1.45,attack:{name:'熔钩落击',shape:'target',range:7,radius:2.1,windup:1.4,damage:36}},
    {kind:3,id:'fungusColossus',name:'菌冠巨蛛',loot:'myceliumCore',lootName:'菌冠胞囊',color:0x528e65,hp:380,radius:2.05,attack:{name:'剧毒孢子雾',shape:'cloud',range:5.7,windup:1.35,damage:22,stamina:28}},
    {kind:4,id:'karstRammer',name:'岩柱角兽',loot:'karstHorn',lootName:'钟乳巨角',color:0x9c9074,hp:440,radius:2.0,attack:{name:'震地冲击',shape:'quake',range:6.8,windup:1.5,damage:39}},
    {kind:5,id:'swampCaiman',name:'深沼鳄王',loot:'swampRoyalScale',lootName:'黑沼王鳞',color:0x526b60,hp:420,radius:2.0,attack:{name:'摆尾横扫',shape:'rear',range:6.1,angle:1.34,windup:1.15,damage:34}}
  ];
  function chunkId(x,z){if(x<-EXTENT||x>EXTENT||z<-EXTENT||z>EXTENT)return null;const ix=clamp(Math.floor((x+EXTENT)/CHUNK_SIZE),0,CHUNK_COUNT-1),iz=clamp(Math.floor((z+EXTENT)/CHUNK_SIZE),0,CHUNK_COUNT-1);return iz*CHUNK_COUNT+ix;}
  function chunkBounds(id){const gx=(id%CHUNK_COUNT)*CHUNK_CELLS,gz=Math.floor(id/CHUNK_COUNT)*CHUNK_CELLS;return {gx,gz,w:Math.min(CHUNK_CELLS,CELL_SIZE-gx),h:Math.min(CHUNK_CELLS,CELL_SIZE-gz)};}
  function chunkArea(id){const b=chunkBounds(id);return {x:b.gx*2-EXTENT,z:b.gz*2-EXTENT,w:b.w*2,h:b.h*2};}
  function remoteChunk(id){if(terrainVersion<3||!Number.isInteger(id)||id<0||id>=CHUNK_COUNT*CHUNK_COUNT)return false;const b=chunkArea(id);return Math.abs(b.x+b.w/2)>START_EXTENT||Math.abs(b.z+b.h/2)>START_EXTENT;}
  function regionRandom(id,salt=0){return rand((worldSeed??19341)^Math.imul(id+1,2654435761)^salt);}
  const seabedMinerals={
    shallowSea:['copper','iron','tin','crystal'],reef:['copper','silver','crystal','fluorite'],
    openSea:['iron','manganeseNodule','silver','sulfur','gold'],deepSea:['manganeseNodule','gold','silver','sulfur','aquamarine'],
    trench:['hydroCrystal','manganeseNodule','sulfur','aquamarine','gold']
  };
  const oceanMats=Object.fromEntries(Object.entries(marineResources).map(([id,definition])=>[id,mat(definition.color,id==='hydroCrystal'?{emissive:0x31a89c,emissiveIntensity:.8}:{})]));
  for(const type of new Set(Object.values(seabedMinerals).flat()))if(minerals[type])oceanMats[type]=mat(minerals[type].color,{roughness:.58,metalness:isCrystal(type)?.15:.42});
  Object.assign(p,Object.fromEntries(Object.entries(oceanMats).map(([id,material])=>['marine'+id,material])));
  function createMarineResource(world,type,x,z,quantity){
    const position=terrainVersion>=6?new T.Vector3(x,naturalHeight(x,z)+.18,z):ground(x,z,.18),visual=group(world.world,position.toArray()),material=oceanMats[type];
    if(minerals[type]){
      rock(visual,p.basalt,[0,.22,0],[1.45,.72,1.25]);
      shape(visual,isCrystal(type)?geo.wedge:geo.rock,material,[.14,.52,-.09],[.76,.74,.67],[.23,hash(x,z)*PI,.16]);
      rock(visual,material,[-.38,.35,.31],[.48,.34,.40]);
    }
    else if(type==='kelpFiber'){for(let i=0;i<5;i++){const a=i*PI*2/5,stem=[Math.cos(a)*.32,.95+i%3*.43,Math.sin(a)*.32];beam(visual,material,[0,0,0],stem,.13,true);shape(visual,geo.wedge,material,[stem[0]*1.4,stem[1]*.72,stem[2]+.3],[.45,.9,.24],[.2,a,.55]);}}
    else if(type==='pearl'){rock(visual,p.lightRock,[0,.1,0],[1.3,.36,1.12]);rock(visual,p.rock,[0,.35,-.31],[1.14,.38,.8],[.48,0,0]);shape(visual,geo.ball,material,[0,.51,.18],[.53,.53,.53]);}
    else if(type==='reefCoral'){for(let i=0;i<6;i++){const a=i*PI*2/6,x=Math.cos(a)*.38,z=Math.sin(a)*.38,y=.76+i%3*.35;beam(visual,material,[0,.05,0],[x,y,z],.22,true);beam(visual,material,[x*.6,y*.65,z*.6],[x*1.5,y+.28,z*1.2],.12,true);}}
    else if(type==='hydroCrystal'){rock(visual,p.basalt,[0,.25,0],[1.6,.6,1.4]);for(let i=0;i<4;i++){const a=i*PI/2;shape(visual,geo.wedge,material,[Math.cos(a)*.45,.68+i%2*.25,Math.sin(a)*.45],[.43,1.2,.43],[.12,a,.22]);}}
    else for(let i=0;i<4;i++){const a=i*1.9;rock(visual,material,[Math.cos(a)*.40,.22,Math.sin(a)*.40],[.65,.46,.62],[.14,a,.21]);}
    const resource={id:world.marineResources.length,type,position,visual,quantity,taken:false},id=chunkId(x,z);
    world.marineResources.push(resource);
    if(!world.stream.marineByChunk.has(id))world.stream.marineByChunk.set(id,[]);
    world.stream.marineByChunk.get(id).push(resource);
  }
  function generateMarineResources(world,id,b){
    const random=regionRandom(id,0x5b712d);
    for(let i=0;i<8;i++){const x=b.x+3+random()*(b.w-6),z=b.z+3+random()*(b.h-6),biome=biomeAt(x,z),types=Object.entries(marineResources).filter(([,def])=>def.regions.includes(biome));if(!types.length)continue;
      const type=types[Math.floor(random()*types.length)][0];createMarineResource(world,type,x,z,type==='kelpFiber'||type==='seaSalt'?2:1);if(i>=1)break;}
    if(terrainVersion<6)return;
    // 分格撒点，避免矿床全挤在同一处，浅海与深海各有矿物组合。
    const deposit=regionRandom(id,0x1c6e4fa2),offset=Math.floor(deposit()*20);
    for(let slot=0;slot<16;slot++){
      const x=b.x+(slot%4+.20+deposit()*.60)*b.w/4,z=b.z+(Math.floor(slot/4)+.20+deposit()*.60)*b.h/4;
      const biome=biomeAt(x,z),types=seabedMinerals[biome];if(!types||WATER_LEVEL-naturalHeight(x,z)<.7)continue;
      const type=types[(slot+offset)%types.length],amount=3+Math.floor(deposit()*3)+(biome==='trench'||biome==='deepSea'?1:0);
      createMarineResource(world,type,x,z,amount);
    }
  }
  // 远处只保存已生成区块的记录；每个区块的内容由世界种子和区块坐标独立决定。
  function ensureRemoteChunk(world,id){
    if(!remoteChunk(id)||world.stream.remote.has(id))return false;
    const b=chunkArea(id),random=regionRandom(id,0x251f67),r=(a,c)=>mix(a,c,random()),prior=world.world.children.length;
    world.stream.remote.add(id);
    for(let i=0;i<9;i++){
      const x=b.x+r(6,b.w-6),z=b.z+r(6,b.h-6),biome=biomeAt(x,z);
      if(baseHeight(x,z)<1||protectedGround(x,z)||wetGround(x,z))continue;
      if(i<3){if(world.mining.addRemoteVein(x,z,id,random))break;}
    }
    for(let i=0;i<5;i++){
      const x=b.x+r(3,b.w-3),z=b.z+r(3,b.h-3),h=baseHeight(x,z),biome=biomeAt(x,z,h);
      if(h<1||['water','river','volcano','frost','rock'].includes(biome))continue;
      if(i===0){const position=ground(x,z),visual=group(world.world,position.toArray()),type=biome==='forest'||biome==='riparian'?'browse':'graze';for(let j=0;j<5;j++)rock(visual,p.darkGrass,[Math.sin(j*2.4)*.8,.3,Math.cos(j*2.4)*.8],[.65,.6,.65]);world.foodSites.push({kind:'plant',type,position,visual,richness:1,biome,regeneration:.009});}
      else if(i===1)world.stream.addHerb(x,z);
    }
    if(terrainVersion>=4)generateMarineResources(world,id,b);
    const objects=world.world.children.slice(prior);world.stream.remoteObjects.set(id,objects);
    for(const object of objects)world.world.remove(object);
    world.onRemoteChunk?.(id);
    return true;
  }
  function populateRemoteLayout(world,id){
    const b=chunkArea(id),random=regionRandom(id,0x7b83a9),r=(a,c)=>mix(a,c,random()),put=world.stream.addInstance;
    for(let i=0;i<44;i++){
      const x=b.x+r(1,b.w-1),z=b.z+r(1,b.h-1),y=baseHeight(x,z),biome=biomeAt(x,z,y);if(y<.5)continue;
      const angle=r(0,PI*2),s=r(.4,1.7),wooded=biome==='forest'||biome==='riparian'||biome==='island';
      if(wooded&&i<11&&!world.mining.veins.some(v=>Math.hypot(x-v.x,z-v.z)<4)){
        const h=r(5,11),w=h*.39,tree=registerTree(world.stream,world.obstacles,x,y,z,h,angle,id);put(geo.cyl,p.bark,[x,y+h*.30,z],[h*.085,h*.7,h*.085],[0,angle,0],true,tree);
        if(biome==='island')for(let j=0;j<6;j++){const a=angle+j*PI/3;put(geo.body,p.pineLight,[x+Math.cos(a)*w*.38,y+h*.72,z+Math.sin(a)*w*.38],[w*.85,.43,w*.36],[0,-a,.16],false,tree);}
        else for(let j=0;j<3;j++)put(biome==='forest'?geo.cone:geo.body,j%2?p.pineLight:p.pine,[x,y+h*(.44+j*.18),z],[w*(1-j*.17),h*.51,w*(1-j*.17)],[0,angle+j*.43,0],true,tree);
      }else if(['rock','volcano','frost','alpine'].includes(biome)&&i<19){const boulder=s>1.4?registerBoulder(world.stream,world.obstacles,1000+id*32+i,x,z,s,id):null;put(geo.rock,p.rock,[x,y+s*.22,z],[s*1.55,s,s*1.35],[.12,angle,.18],true,null,boulder);}
      else if(biome==='scrub'){put(geo.body,p.darkGrass,[x,y+s*.15,z],[s*.82,s*.45,s*.8],[0,angle,0],false);}
      else if(biome==='desert'){if(i%9===0){put(geo.cyl,p.darkGrass,[x,y+s*.85,z],[s*.38,s*1.7,s*.38]);put(geo.body,p.darkGrass,[x+s*.20,y+s*.76,z],[s*.5,s*.42,s*.28]);put(geo.cyl,p.darkGrass,[x+s*.38,y+s*.88,z],[s*.19,s*.65,s*.19]);}else if(i%5===0){put(geo.rock,p.lightRock,[x,y+s*.20,z],[s*1.3,s*.60,s*.91],[.1,angle,.09]);}}
      else if(!['volcano','frost'].includes(biome)&&(biome!=='coast'||i%7===0)){put(geo.cone,p.grass,[x,y+s*.2,z],[s*.36,s*.6,s*.38],[0,angle,.12],false);}
    }
    const seabed=regionRandom(id,0x18b92d);
    for(let i=0;i<18;i++){
      const x=b.x+1+seabed()*(b.w-2),z=b.z+1+seabed()*(b.h-2),depth=waterDepth(x,z);
      if(depth<4)continue;
      const y=naturalHeight(x,z),s=.7+seabed()*2.1,a=seabed()*PI*2;
      put(geo.rock,p.rock,[x,y+s*.25,z],[s*1.4,s*.75,s*1.2],[.2,a,.14],false);
      if(i%3===0)for(let j=0;j<3;j++)put(geo.cone,p.darkGrass,[x+(j-1)*.32,y+.6,z],[.25,1.3+j*.35,.3],[.2,a,.25],false);
      if(terrainVersion>=4&&biomeAt(x,z)==='reef')for(let j=0;j<4;j++){const d=j*PI*.5;put(geo.rock,oceanMats.reefCoral,[x+Math.cos(d)*.4,y+.65,z+Math.sin(d)*.4],[.46,1.4,.46],[.36,d,.33],false);}
      if(terrainVersion>=4&&biomeAt(x,z)==='trench'&&i%5===0){put(geo.cyl,p.basalt,[x,y+1.1,z],[1.15,2.3,1.15],[.08,a,.1]);put(geo.wedge,oceanMats.hydroCrystal,[x+.6,y+.7,z],[.43,1.25,.43],[.2,a,.22]);}
    }
  }
  function cellChunk(id){return Math.floor(Math.floor(id/CELL_SIZE)/CHUNK_CELLS)*CHUNK_COUNT+Math.floor((id%CELL_SIZE)/CHUNK_CELLS);}
  function* cellsInChunk({gx,gz,w,h}){for(let z=gz;z<gz+h;z++)for(let x=gx;x<gx+w;x++){const id=z*CELL_SIZE+x;for(const cell of layersAt(id))yield [id,cell];}}
  function clipSurfaceTriangle(points,limit){const polygon=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],insideA=a[1]>=limit,insideB=b[1]>=limit;if(insideA)polygon.push(a);if(insideA!==insideB){const t=(limit-a[1])/(b[1]-a[1]);polygon.push([mix(a[0],b[0],t),limit,mix(a[2],b[2],t)]);}}return polygon;}
  function updateChunkTerrain(world,chunk){const {gx,gz,w,h}=chunk.bounds,stride=w+1,geometry=chunk.terrain.geometry,positions=geometry.attributes.position,colors=geometry.attributes.color,baseCount=(w+1)*(h+1);let vertex=0;
    const baseDepths=new Float32Array(baseCount);
    for(let z=0;z<=h;z++)for(let x=0;x<=w;x++){const wx=(gx+x)*TERRAIN_STEP-EXTENT,wz=(gz+z)*TERRAIN_STEP-EXTENT,depth=terrainCuts.get(gridIndex(gx+x,gz+z))||0,y=naturalHeight(wx,wz)-depth,color=terrainColor(wx,wz,y,depth);positions.setXYZ(vertex,wx,y,wz);colors.setXYZ(vertex,color.r,color.g,color.b);baseDepths[vertex]=depth;vertex++;}
    const indices=[],extraPositions=[],extraColors=[],extraDepths=[];
    // 斜坡与洞顶相交时按真实地面三角形裁剪，而非直接删去整个地表格子。
    for(let z=0;z<h;z++)for(let x=0;x<w;x++){
      const i=z*stride+x,id=(gz+z)*CELL_SIZE+gx+x;
      if(world.mining.openCells.has(id)){indices.push(i,i,i,i,i,i);continue;}
      const partial=world.mining.partialCells?.has(id)?layersAt(id).find(cell=>cell.partialTop):null;
      for(const triangle of [[i,i+stride,i+1],[i+1,i+stride,i+stride+1]]){
        if(!partial||triangle.every(j=>positions.getY(j)>=cellTop(partial)+CAVE_OPEN_MARGIN)){indices.push(...triangle);continue;}
        const polygon=clipSurfaceTriangle(triangle.map(j=>[positions.getX(j),positions.getY(j),positions.getZ(j)]),cellTop(partial)+CAVE_OPEN_MARGIN);
        if(polygon.length<3){indices.push(i,i,i);continue;}
        const start=baseCount+extraPositions.length/3;
        for(const point of polygon){const depth=Math.max(0,naturalHeight(point[0],point[2])-point[1]),color=terrainColor(point[0],point[2],point[1],depth);extraPositions.push(...point);extraColors.push(color.r,color.g,color.b);extraDepths.push(depth);}
        for(let j=1;j<polygon.length-1;j++)indices.push(start,start+j,start+j+1);
      }
    }
    const count=baseCount+extraPositions.length/3;
    // 为插值到每个像素的真实挖掘深度保留顶点属性，防止平坦井底继续套用土壤。
    let depthAttribute=geometry.getAttribute('terrainDepth');
    if(!depthAttribute||depthAttribute.count!==count){depthAttribute=new T.BufferAttribute(new Float32Array(count),1);geometry.setAttribute('terrainDepth',depthAttribute);}
    depthAttribute.array.set(baseDepths);depthAttribute.array.set(extraDepths,baseCount);depthAttribute.needsUpdate=true;
    if(positions.count!==count||geometry.index.count!==indices.length)geometry.dispose();
    if(positions.count!==count){const nextPositions=new Float32Array(count*3),nextColors=new Float32Array(count*3);nextPositions.set(positions.array.subarray(0,baseCount*3));nextColors.set(colors.array.subarray(0,baseCount*3));nextPositions.set(extraPositions,baseCount*3);nextColors.set(extraColors,baseCount*3);geometry.setAttribute('position',new T.BufferAttribute(nextPositions,3));geometry.setAttribute('color',new T.BufferAttribute(nextColors,3));geometry.deleteAttribute('normal');geometry.deleteAttribute('uv');}
    else{positions.array.set(extraPositions,baseCount*3);colors.array.set(extraColors,baseCount*3);positions.needsUpdate=true;colors.needsUpdate=true;}
    if(geometry.index.count!==indices.length)geometry.setIndex(new T.Uint16BufferAttribute(indices,1));else{geometry.index.array.set(indices);geometry.index.needsUpdate=true;}geometry.computeVertexNormals();
    if(G){if(!geometry.getAttribute('uv'))G.planarUV(geometry);else if(extraPositions.length){const uv=geometry.getAttribute('uv'),points=geometry.getAttribute('position');for(let i=baseCount;i<count;i++)uv.setXY(i,points.getX(i)*.52,points.getZ(i)*.52);uv.needsUpdate=true;}const normals=geometry.getAttribute('normal'),n=new T.Vector3();for(let z=0;z<=h;z++)for(let x=0;x<=w;x++){if(x!==0&&x!==w&&z!==0&&z!==h)continue;const wx=(gx+x)*TERRAIN_STEP-EXTENT,wz=(gz+z)*TERRAIN_STEP-EXTENT;n.set(terrainHeight(wx-1,wz)-terrainHeight(wx+1,wz),2,terrainHeight(wx,wz-1)-terrainHeight(wx,wz+1)).normalize();normals.setXYZ(z*stride+x,n.x,n.y,n.z);}normals.needsUpdate=true;G.refreshCover(chunk.cover,excavatedDepth);}
    geometry.computeBoundingSphere();
  }
  const TREE_HEALTH=12;
  // 树木位置仍由原来的地图种子生成，只有砍伤、倒伏和已采集的木材才写入存档。
  function registerTree(stream,obstacles,x,y,z,h,angle,remote){
    const id=`${Math.round(x*10000)}:${Math.round(z*10000)}`,chunk=chunkId(x,z),state=stream.forestChanges.get(id)||null;
    const obstacle={x,z,r:h*.055,...(remote===undefined?{}:{remote})};
    const tree={id,chunk,x,y,z,h,angle,r:h*.055,state,obstacle,fall:null,stump:null,logs:null,scarRoot:null,scarState:null,scarCount:0,scarHigh:false};
    if(!stream.treeLayouts.has(chunk))stream.treeLayouts.set(chunk,[]);
    stream.treeLayouts.get(chunk).push(tree);if(!treeFelled(tree))obstacles.push(obstacle);return tree;
  }
  const treeFelled=tree=>Boolean(tree?.state?.damage>=TREE_HEALTH);
  // 树干、树冠、斧痕和树桩都以原始根部为基准，不能跟着矿坑底面下移。
  function treePosition(tree){return new T.Vector3(tree.x,tree.y,tree.z);}
  const rootRemoved=tree=>excavatedDepth(tree.x,tree.z)>clamp(tree.h*.07,.45,.8);
  function fellTree(world,tree,angle,fall){
    const state=tree.state??(tree.state={damage:0,wood:0,angle:tree.angle,scars:[]});
    state.damage=TREE_HEALTH;state.wood=Math.max(4,Math.floor(tree.h*.75)+2);state.angle=angle;tree.fall=fall;
    world.stream.forestChanges.set(tree.id,state);
    const index=world.obstacles.indexOf(tree.obstacle);if(index>=0)world.obstacles.splice(index,1);
  }
  function settleTreeRoots(world,chunk,animate=false){
    for(const tree of chunk.trees){
      if(treeFelled(tree)||!rootRemoved(tree))continue;
      const drop=excavatedDepth(tree.x,tree.z);let angle=tree.angle,lowest=Infinity;
      const reach=Math.max(1,tree.r*2);
      for(let i=0;i<8;i++){const a=tree.angle+i*PI/4,y=height(tree.x+Math.sin(a)*reach,tree.z+Math.cos(a)*reach);if(y<lowest){lowest=y;angle=a;}}
      // 表层根系被挖空才倒伏，原来的砍伤和木材存档格式继续使用。
      fellTree(world,tree,Math.atan2(Math.sin(angle),Math.cos(angle)),animate?{progress:0,drop}:null);
    }
  }
  function treePose(tree,dummy){
    if(!treeFelled(tree)){
      if(!tree?.impact)return;
      const {age,angle,strength}=tree.impact,t=clamp(age/.72,0,1),amplitude=(.035+.009*strength)*Math.sin(t*PI*3.2)*Math.pow(1-t,2);
      const axis=new T.Vector3(Math.cos(angle),0,-Math.sin(angle)),rotation=new T.Quaternion().setFromAxisAngle(axis,amplitude),base=treePosition(tree);
      dummy.position.sub(base).applyQuaternion(rotation).add(base);dummy.quaternion.premultiply(rotation);return;
    }
    if(!tree.fall){dummy.scale.setScalar(0);return;}
    const axis=new T.Vector3(Math.cos(tree.state.angle),0,-Math.sin(tree.state.angle)),rotation=new T.Quaternion().setFromAxisAngle(axis,tree.fall.progress**2*PI*.5),base=treePosition(tree);
    dummy.position.sub(base).applyQuaternion(rotation).add(base);dummy.position.y-=(tree.fall.drop||0)*tree.fall.progress**2;dummy.quaternion.premultiply(rotation);
  }
  // 斧痕保存在树干局部坐标中，随倒伏、区块重载及画质切换更新。
  const scarGrain=(()=>{const width=64,height=32,pixels=new Uint8Array(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const wave=Math.sin(y*4.8+Math.sin(x*.11)*1.7),fiber=Math.sin(y*1.4+x*.09+Math.sin(x*.30)*.6),n=clamp(Math.round(223+wave*16+fiber*12+Math.sin(x*3.7+y*5.2)*5),160,255),i=(y*width+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=n;pixels[i+3]=255;}const texture=new T.DataTexture(pixels,width,height);texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;return texture;})();
  const scarMaterial=new T.MeshStandardMaterial({map:scarGrain,vertexColors:true,roughness:.95,side:T.DoubleSide});
  function normalScarPoint(tree,angle,y){const sector=PI/4,local=angle-tree.angle,face=((local%sector)+sector)%sector-sector/2,r=tree.h*.0425*Math.cos(PI/8)/Math.cos(face)+.006;return new T.Vector3(Math.sin(angle)*r,y,Math.cos(angle)*r);}
  function disposeScars(tree){if(!tree.scarRoot)return;for(const mesh of tree.scarRoot.children)mesh.geometry?.dispose();tree.scarRoot.removeFromParent();tree.scarRoot=null;tree.scarCount=0;tree.scarState=null;}
  function buildScars(tree,chunk,high){disposeScars(tree);const scars=tree.state?.scars;if(!scars?.length)return;const root=group(chunk.root);root.name='树干砍伐痕迹';tree.scarRoot=root;tree.scarCount=scars.length;tree.scarState=tree.state;tree.scarHigh=high;
    const vertices=[],colors=[],uvs=[],indices=[],surface=(angle,y,offset)=>{const point=high&&window.WildvaleHD?.treeScarPoint(tree,angle,y)||normalScarPoint(tree,angle,y);point.x+=Math.sin(angle)*offset;point.z+=Math.cos(angle)*offset;return point;};
    const caches=tree.scarCache??(tree.scarCache={}),key=high?'high':'normal';if(caches[key]?.state!==tree.state)caches[key]={state:tree.state,segments:[]};const cache=caches[key].segments;
    for(const [index,scar] of scars.entries()){const firstVertex=vertices.length/3,firstIndex=indices.length,stored=cache[index];if(stored){vertices.push(...stored.vertices);colors.push(...stored.colors);uvs.push(...stored.uvs);indices.push(...stored.indices.map(i=>i+firstVertex));continue;}const [angle,y,power]=scar,halfAngle=Math.min(.68,(.11+.035*power)/Math.max(.10,tree.h*.041)),thickness=.035+power*.013;
      for(const inner of [false,true]){const width=halfAngle*(inner?.88:1),height=thickness*(inner?.74:1),start=vertices.length/3,baseColor=new T.Color(inner?0xdfb17a:0x76543b);
        // 水平弧带贴合真实树皮，边缘不规则，内部暴露木质纤维。
        for(let step=0;step<=10;step++){const f=step/10,u=f*2-1,arch=Math.pow(Math.max(.035,1-u*u),.42),jitter=.83+.20*Math.sin(index*5.63+step*2.13),a=angle+u*width,cy=y+u*(.02*Math.sin(index*2.1)+.013)+Math.sin(step*1.6+index)*.012;
          for(const side of [-1,1]){const pos=surface(a,cy+side*height*arch*jitter,inner?.009:.002),shade=.88+.15*Math.sin(step*2.8+side*1.7+index);vertices.push(pos.x,pos.y,pos.z);colors.push(baseColor.r*shade,baseColor.g*shade,baseColor.b*shade);uvs.push(f*1.5,(side+1)*.5+index*.17);}if(step>0){const a0=start+(step-1)*2,b0=start+step*2;indices.push(a0,b0,a0+1,a0+1,b0,b0+1);}}
      }
      cache[index]={vertices:vertices.slice(firstVertex*3),colors:colors.slice(firstVertex*3),uvs:uvs.slice(firstVertex*2),indices:indices.slice(firstIndex).map(i=>i-firstVertex)};
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();const mesh=new T.Mesh(geometry,scarMaterial);mesh.receiveShadow=true;root.add(mesh);
  }
  function refreshForestMarks(chunk,high=Boolean(chunk.hd?.active)){for(const tree of chunk.trees){const count=tree.state?.scars?.length||0;if(!count||treeFelled(tree)&&!tree.fall){if(tree.scarRoot)disposeScars(tree);tree.scarCache=null;continue;}if(!tree.scarRoot||tree.scarState!==tree.state||tree.scarCount!==count||tree.scarHigh!==high)buildScars(tree,chunk,high);const root=tree.scarRoot;if(root){root.visible=true;root.position.copy(treePosition(tree));root.quaternion.identity();root.scale.setScalar(1);treePose(tree,root);}}}
  function makeLooseForestResource(chunk,id,type,x,z,quantity,picked){
    const visual=group(chunk.root,ground(x,z,.06).toArray());
    if(type==='wood')for(let i=0;i<3;i++)beam(visual,p.wood,[-.43,.06,-.32+i*.27],[.44,.10,.24-i*.22],.13);
    else for(let i=0;i<3;i++)rock(visual,p.lightRock,[-.26+i*.26,.09,(i%2)*.20],[.29,.20,.25],[.2,i*.63,.3]);
    const item={id,type,x,z,quantity,visual};visual.visible=!picked.has(id);chunk.forestPickups.push(item);
  }
  function loadForestPickups(world,chunk){
    const picked=world.stream.forestPicked,b=chunkArea(chunk.id);
    if(!world.frontierStart)for(const [id,type,x,z,quantity] of [['camp-wood','wood',camp.x+4,camp.z+6,2],['camp-stone','stone',camp.x-3,camp.z+6,3]])if(chunkId(x,z)===chunk.id)makeLooseForestResource(chunk,id,type,x,z,quantity,picked);
    const random=regionRandom(chunk.id,0x4b27aa91);
    for(const type of ['wood','stone'])for(let i=0;i<9;i++){
      const x=b.x+1+random()*(b.w-2),z=b.z+1+random()*(b.h-2),kind=biomeAt(x,z);
      if(height(x,z)<.8||wetGround(x,z)||protectedGround(x,z)||type==='wood'&&!['forest','riparian','grass','alpine','island','scrub'].includes(kind))continue;
      makeLooseForestResource(chunk,`${chunk.id}:${type}`,type,x,z,type==='wood'?1:2,picked);break;
    }
  }
  function refreshForestVisuals(chunk){
    refreshForestMarks(chunk);
    for(const item of chunk.forestPickups)item.visual.position.copy(ground(item.x,item.z,.06));
    for(const tree of chunk.trees){
      if(!treeFelled(tree)){if(tree.stump)tree.stump.visible=false;if(tree.logs)tree.logs.visible=false;continue;}
      const diameter=tree.h*.085;
      if(!tree.stump){tree.stump=group(chunk.root);shape(tree.stump,geo.cyl,p.bark,[0,.19,0],[diameter,.38,diameter]);shape(tree.stump,geo.cyl,p.wood,[0,.39,0],[diameter*.96,.055,diameter*.96]);}
      tree.stump.position.copy(treePosition(tree));tree.stump.visible=!rootRemoved(tree);
      if(!tree.logs){tree.logs=group(chunk.root);for(let i=0;i<3;i++){const length=1.1+tree.h*.08,x=(i-1)*diameter*.57,y=diameter*.30;shape(tree.logs,geo.cyl,p.bark,[x,y,0],[diameter*.68,length,diameter*.68],[PI/2,0,0]);for(const side of [-1,1])shape(tree.logs,geo.cyl,p.wood,[x,y,side*length*.5],[diameter*.64,.035,diameter*.64],[PI/2,0,0]);}}
      const reach=Math.min(3.3,tree.h*.36);let x=tree.x,z=tree.z;
      // 优先将原木落在倒伏方向的稳定地面，避免靠水或悬崖的树掉出可采集范围。
      for(const offset of [reach,reach*.55,reach*.24]){const nx=tree.x+Math.sin(tree.state.angle)*offset,nz=tree.z+Math.cos(tree.state.angle)*offset;if(!wetGround(nx,nz)&&Math.abs(height(nx,nz)-height(tree.x,tree.z))<1.8){x=nx;z=nz;break;}}
      tree.logs.position.copy(ground(x,z,.05));tree.logs.rotation.y=tree.state.angle;tree.logs.visible=!tree.fall&&tree.state.wood>0;
    }
  }
  function chopTree(world,tree,strength,player,strikeHeight=null){
    if(!tree||treeFelled(tree))return null;
    if(!tree.state){tree.state={damage:0,wood:0,angle:tree.angle,scars:[]};world.stream.forestChanges.set(tree.id,tree.state);}
    const state=tree.state,scars=state.scars??(state.scars=[]),angle=Math.atan2(player.x-tree.x,player.z-tree.z),y=clamp(strikeHeight??player.y+1.05-tree.y,.42,Math.min(2.7,tree.h*.42));
    // 多次击打同一位置时伤痕相互覆盖，并逐渐扩大裸露的木质区域。
    const spread=Math.sin(scars.length*2.4)*.034;scars.push([angle,y+spread,strength]);state.damage=Math.min(TREE_HEALTH,state.damage+strength);
    if(treeFelled(tree)){
      tree.impact=null;
      fellTree(world,tree,Math.atan2(tree.x-player.x,tree.z-player.z),{progress:0});
    }else tree.impact={age:0,angle:Math.atan2(tree.x-player.x,tree.z-player.z),strength};
    const chunk=world.stream.active.get(tree.chunk);if(chunk)refreshForestVisuals(chunk);
    return {felled:treeFelled(tree),damage:state.damage,max:TREE_HEALTH};
  }
  function advanceForest(world,dt){
    for(const chunk of world.stream.active.values()){
      let changed=false;
      for(const tree of chunk.trees){if(tree.fall){tree.fall.progress=Math.min(1,tree.fall.progress+dt/1.16);if(tree.fall.progress>=1)tree.fall=null;changed=true;}if(tree.impact){tree.impact.age+=dt;if(tree.impact.age>=.72)tree.impact=null;changed=true;}}
      if(changed)updateChunkInstances(chunk);
    }
  }
  function nearbyTree(world,position,range=3.35){
    let nearest=null,best=range;
    for(const chunk of world.stream.active.values())for(const tree of chunk.trees){if(treeFelled(tree))continue;const d=Math.hypot(tree.x-position.x,tree.z-position.z);if(d<best&&Math.abs(tree.y-position.y)<2){nearest=tree;best=d;}}
    return nearest;
  }
  function nearbyForestResource(world,position,range=2.25){
    let nearest=null,best=range;
    for(const chunk of world.stream.active.values()){
      for(const item of chunk.forestPickups){if(!item.visual.visible)continue;const d=item.visual.position.distanceTo(position);if(d<best){nearest=item;best=d;}}
      for(const tree of chunk.trees){if(!tree.logs?.visible)continue;const d=tree.logs.position.distanceTo(position);if(d<best){nearest={tree,type:'wood',quantity:tree.state.wood,visual:tree.logs};best=d;}}
    }return nearest;
  }
  function collectForestResource(world,item){
    if(!item?.visual.visible)return 0;
    const quantity=item.tree?item.tree.state.wood:item.quantity;
    if(item.tree)item.tree.state.wood=0;else world.stream.forestPicked.add(item.id);
    item.visual.visible=false;return quantity;
  }
  function captureForest(world){return {trees:[...world.stream.forestChanges].sort(([a],[b])=>a.localeCompare(b)).map(([id,state])=>[id,state.damage,state.wood,state.angle,...(state.scars?.length?[state.scars.map(scar=>[...scar])]:[])]),picked:[...world.stream.forestPicked].sort()};}
  function validForest(data){
    if(data===undefined)return true;
    if(!data||!Array.isArray(data.trees)||!Array.isArray(data.picked))return false;
    const ids=new Set();for(const row of data.trees){if(!Array.isArray(row)||![4,5].includes(row.length))return false;const [id,damage,wood,angle,scars]=row;if(typeof id!=='string'||!/^[-]?\d{1,10}:[-]?\d{1,10}$/.test(id)||ids.has(id)||id.split(':').some(value=>Math.abs(Number(value))>EXTENT*10000)||!Number.isInteger(damage)||damage<1||damage>TREE_HEALTH||!Number.isInteger(wood)||wood<0||wood>14||damage<TREE_HEALTH&&wood!==0||!Number.isFinite(angle))return false;if(scars!==undefined&&(!Array.isArray(scars)||scars.length>TREE_HEALTH||scars.some(s=>!Array.isArray(s)||s.length!==3||!s.every(Number.isFinite)||Math.abs(s[0])>PI+.01||s[1]<.3||s[1]>3||!Number.isInteger(s[2])||s[2]<1||s[2]>TREE_HEALTH)))return false;ids.add(id);}
    const pickups=new Set();return data.picked.every(id=>{if(typeof id!=='string'||pickups.has(id))return false;pickups.add(id);return id==='camp-wood'||id==='camp-stone'||/^\d+:(wood|stone)$/.test(id)&&Number(id.split(':')[0])<CHUNK_COUNT*CHUNK_COUNT;});
  }
  function restoreForest(world,data){
    const stream=world.stream;stream.forestChanges.clear();stream.forestPicked.clear();
    for(const [id,damage,wood,angle,scars] of data?.trees||[])stream.forestChanges.set(id,{damage,wood,angle,scars:scars?.map(s=>[...s])||[]});for(const id of data?.picked||[])stream.forestPicked.add(id);
    for(const trees of stream.treeLayouts.values())for(const tree of trees){tree.state=stream.forestChanges.get(tree.id)||null;tree.fall=null;tree.impact=null;const index=world.obstacles.indexOf(tree.obstacle);if(treeFelled(tree)){if(index>=0)world.obstacles.splice(index,1);}else if(index<0)world.obstacles.push(tree.obstacle);}
    for(const chunk of stream.active.values()){for(const item of chunk.forestPickups)item.visual.visible=!stream.forestPicked.has(item.id);settleTreeRoots(world,chunk);updateChunkInstances(chunk);}
  }
  const MAX_BOULDER_DAMAGE=18;
  const boulderVeinTints={
    gold:0xecc050,silver:0xdce8ef,tin:0x839caf,coal:0x24262c,
    fluorite:0x65d2a5,amethyst:0xae7ad7,obsidian:0x634e77
  };
  const boulderVeinMaterials=new Map();
  function boulderVeinMaterial(source){
    if(boulderVeinMaterials.has(source))return boulderVeinMaterials.get(source);
    const surface=source===p.rock||source===p.lightRock?'stone':'organic';
    const material=mat(source.color.getHex(),{roughness:source.roughness,metalness:source.metalness,flatShading:source.flatShading},surface);
    // 实例颜色传递矿纹色。母岩纹理和普通、高清岩石网格都沿用原来的资源。
    material.onBeforeCompile=shader=>{
      shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
varying vec3 vBoulderStone, vBoulderMineral;
varying float vBoulderPhase;`).replace('#include <begin_vertex>',`#include <begin_vertex>
vBoulderStone=position;
vBoulderMineral=vec3(0.);
vBoulderPhase=0.;
#ifdef USE_INSTANCING_COLOR
  vBoulderMineral=instanceColor;
  vBoulderPhase=fract(dot(instanceMatrix[3].xz,vec2(.083,.137)))*6.283185;
#endif`);
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 vBoulderStone, vBoulderMineral;
varying float vBoulderPhase;`).replace('#include <color_fragment>',`
vec3 veinPosition=vBoulderStone;
float veinBend=sin(dot(veinPosition,vec3(13.,5.,8.))+vBoulderPhase)*.72+cos(veinPosition.z*19.-veinPosition.x*8.)*.25;
float veinField=dot(veinPosition,vec3(5.8,11.3,6.2))+veinBend+vBoulderPhase;
float veinGrain=.5+.5*sin(veinPosition.x*63.+cos(veinPosition.z*42.)*1.9)*sin(veinPosition.z*52.+veinPosition.y*47.);
float mainVein=1.-smoothstep(.09,.36,abs(sin(veinField))+(veinGrain-.5)*.14);
float fineVein=1.-smoothstep(.04,.20,abs(sin(veinField+sin(veinPosition.y*14.+veinPosition.z*8.)*.74)));
float hasVein=step(.001,dot(vBoulderMineral,vec3(1.)));
float veinMask=hasVein*max(mainVein*(.63+.37*veinGrain),fineVein*.38);
diffuseColor.rgb=mix(diffuseColor.rgb,vBoulderMineral*(.71+.47*veinGrain),veinMask);
`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
roughnessFactor=mix(roughnessFactor,.29+.19*veinGrain,veinMask);`)
        .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
metalnessFactor=mix(metalnessFactor,.26,veinMask);`);
    };
    material.customProgramCacheKey=()=> '荒脊地表巨石矿纹';
    boulderVeinMaterials.set(source,material);
    return material;
  }
  function boulderMineral(id,x,z){
    const random=regionRandom(id,0x5161b10c);
    const rare=biomeAt(x,z)==='volcano'?['obsidian','gold','fluorite']:['silver','gold','fluorite','amethyst'];
    const pool=random()<.42?rare:['tin','coal'];
    return {type:pool[Math.floor(random()*pool.length)],amount:1+Math.floor(random()*2)};
  }
  function registerBoulder(stream,obstacles,id,x,z,size,remote){
    const obstacle={x,z,r:size*.65,remote},hardness=Math.min(MAX_BOULDER_DAMAGE,Math.ceil(5+size*1.7));
    const state=stream.boulderChanges.get(id);
    const boulder={id,size,hardness,obstacle,mineral:boulderMineral(id,x,z),damage:Math.min(hardness,state?.damage||0),marks:state?.marks||[],drops:state?.drops||[]};
    obstacle.r*=boulderScale(boulder);
    if(boulder.damage<hardness)obstacles.push(obstacle);
    return boulder;
  }
  function boulderScale(boulder){
    const remaining=1-boulder.damage/boulder.hardness;
    if(remaining<=0)return 0;
    if(remaining<.34)return .81;
    return remaining<.67 ? .92 : 1;
  }
  function writeInstance(bucket,index,dummy){
    const {pos,scale,rot,tree,boulder}=bucket.records[index];
    const shrink=boulder?boulderScale(boulder):1;
    const floor=tree?pos[1]:pos[1]-excavatedDepth(pos[0],pos[2]);
    dummy.position.set(pos[0],floor-(1-shrink)*(boulder?.size||0)*.14,pos[2]);
    dummy.scale.set(...scale).multiplyScalar(shrink);
    dummy.rotation.set(...rot);treePose(tree,dummy);dummy.updateMatrix();
    bucket.mesh.setMatrixAt(index,dummy.matrix);
  }
  function updateChunkInstances(chunk){const dummy=new T.Object3D();for(const bucket of chunk.instances){for(let i=0;i<bucket.records.length;i++)writeInstance(bucket,i,dummy);bucket.mesh.instanceMatrix.needsUpdate=true;bucket.mesh.computeBoundingSphere();}refreshBoulderCracks(chunk);settleBoulderDrops(chunk);refreshForestVisuals(chunk);window.WildvaleHD?.updateChunk(chunk);}
  const boulderProbe=new T.Mesh(),boulderRay=new T.Raycaster(),boulderMatrix=new T.Matrix4();
  const boulderCenter=new T.Vector3(),boulderNormal=new T.Matrix3(),boulderGroundProbe=new T.Vector3();
  function aimBoulder(world,origin,direction,player,reach){
    boulderRay.set(origin,direction);boulderRay.far=origin.distanceTo(player)+reach+.4;
    let target=null;
    for(const chunk of world.stream.active.values())for(const entry of chunk.boulders){
      const {bucket,index,boulder}=entry,{pos}=bucket.records[index];
      if(boulder.damage>=boulder.hardness||Math.hypot(pos[0]-player.x,pos[2]-player.z)>reach+boulder.size*1.25)continue;
      bucket.mesh.getMatrixAt(index,boulderMatrix);
      bucket.mesh.updateWorldMatrix(true,false);
      boulderProbe.matrixWorld.multiplyMatrices(bucket.mesh.matrixWorld,boulderMatrix);
      boulderCenter.setFromMatrixPosition(boulderProbe.matrixWorld);
      if(boulderRay.ray.distanceSqToPoint(boulderCenter)>(boulder.size*1.2)**2)continue;
      boulderProbe.geometry=bucket.mesh.geometry;boulderProbe.material=bucket.mesh.material;
      const hit=boulderRay.intersectObject(boulderProbe,false)[0];
      if(!hit||hit.distance>=(target?.distance??Infinity)||hit.point.distanceTo(player)>reach)continue;
      if((hit.point.x-player.x)*direction.x+(hit.point.z-player.z)*direction.z<-.35)continue;
      let clear=true;
      for(let d=.45;d<hit.distance-.2;d+=.5){
        boulderRay.ray.at(d,boulderGroundProbe);
        if(boulderGroundProbe.y<height(boulderGroundProbe.x,boulderGroundProbe.z)-.13){clear=false;break;}
      }
      if(clear)target={...entry,entry,distance:hit.distance,point:hit.point,
        normal:hit.face.normal.clone().applyNormalMatrix(boulderNormal.getNormalMatrix(boulderProbe.matrixWorld)),
        localPoint:hit.point.clone().applyMatrix4(boulderProbe.matrixWorld.clone().invert()),
        localNormal:hit.face.normal.clone()};
    }
    return target;
  }
  function hitBoulder(world,target,force){
    const {bucket,index,boulder,chunk,entry}=target;
    if(boulder.damage>=boulder.hardness)return null;
    boulder.damage=Math.min(boulder.hardness,boulder.damage+force);
    boulder.marks.push([...target.localPoint.toArray(),...target.localNormal.toArray()].map(value=>Math.round(value*10000)/10000));
    boulder.obstacle.r=boulder.size*.65*boulderScale(boulder);
    boulderMatrix.identity();
    bucket.mesh.getMatrixAt(index,boulderMatrix);
    const start=boulderCenter.setFromMatrixPosition(boulderMatrix).clone();
    writeInstance(bucket,index,new T.Object3D());
    bucket.mesh.instanceMatrix.needsUpdate=true;
    world.mining.highlightRevision++;
    const broken=boulder.damage>=boulder.hardness;
    if(broken){
      const obstacleIndex=world.obstacles.indexOf(boulder.obstacle);
      if(obstacleIndex>=0)world.obstacles.splice(obstacleIndex,1);
      boulder.marks=[];
      boulder.drops=makeBoulderDrops(boulder);
      addBoulderDrops(chunk,entry,start);
    }
    world.stream.boulderChanges.set(boulder.id,{damage:boulder.damage,marks:boulder.marks,drops:boulder.drops});
    refreshBoulderCrack(entry);
    return {broken,type:broken?boulder.drops.at(-1)[2]:null};
  }
  function makeBoulderDrops(boulder){
    // 碎块散布与矿种各走自己的种子，实际掉落读取表面矿纹对应的矿物。
    const random=regionRandom(boulder.id,0x52c1f33a),{x,z}=boulder.obstacle;
    const {type,amount}=boulder.mineral;
    const count=clamp(Math.round(2+boulder.size*.55),3,5),stone=Math.round(8+boulder.size*5);
    const angle=random()*PI*2,drops=[];
    for(let i=0;i<=count;i++){
      const direction=angle+i*PI*2/(count+1)+(random()-.5)*.42;
      const radius=.68+boulder.size*(.27+random()*.19);
      const dx=clamp(x+Math.cos(direction)*radius,-EXTENT+.1,EXTENT-.1),dz=clamp(z+Math.sin(direction)*radius,-EXTENT+.1,EXTENT-.1);
      const quantity=i===count?amount:Math.floor(stone/count)+(i<stone%count?1:0);
      drops.push([dx,dz,i===count?type:'stone',quantity]);
    }
    return drops;
  }
  function restoreBoulders(world,records){
    world.stream.boulderChanges=new Map(records.map(([id,damage,marks=[],drops=[]])=>[id,{damage,marks:marks.map(row=>[...row]),drops:drops.map(row=>[...row])}]));
    for(const layout of world.stream.layouts.values())for(const {records} of layout.values())for(const {boulder} of records){
      if(!boulder)continue;
      const state=world.stream.boulderChanges.get(boulder.id);
      boulder.damage=Math.min(boulder.hardness,state?.damage||0);
      boulder.marks=state?.marks||[];
      boulder.drops=state?.drops||[];
      boulder.obstacle.r=boulder.size*.65*boulderScale(boulder);
      const index=world.obstacles.indexOf(boulder.obstacle);
      if(boulder.damage>=boulder.hardness){if(index>=0)world.obstacles.splice(index,1);}
      else if(index<0)world.obstacles.push(boulder.obstacle);
    }
  }
  // 裂纹在巨石的局部坐标中保存，沿当前普通或高清网格投影。
  const crackMaterial=new T.MeshBasicMaterial({color:0x222326,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
  const crackProbe=new T.Mesh(geo.rock,crackMaterial),crackRay=new T.Raycaster();
  function buildBoulderCrackGeometry(entry){
    const {bucket,boulder}=entry,vertices=[];
    crackProbe.geometry=bucket.mesh.geometry;
    function surface(position,normal){
      crackRay.set(position.clone().addScaledVector(normal,1.25),normal.clone().negate());
      crackRay.far=1.6;
      const hit=crackRay.intersectObject(crackProbe,false)[0];
      return hit&&hit.point.distanceTo(position)<.28?hit.point.addScaledVector(hit.face.normal,.009):null;
    }
    function stroke(start,end,direction,normal,width){
      const a=surface(start,normal),b=surface(end,normal);
      if(!a||!b)return;
      const edge=direction.clone().cross(normal).normalize();
      const al=a.clone().addScaledVector(edge,width),ar=a.clone().addScaledVector(edge,-width);
      const bl=b.clone().addScaledVector(edge,width*.67),br=b.clone().addScaledVector(edge,-width*.67);
      vertices.push(...al.toArray(),...ar.toArray(),...bl.toArray(),...ar.toArray(),...br.toArray(),...bl.toArray());
    }
    for(const [index,mark] of boulder.marks.entries()){
      const point=new T.Vector3().fromArray(mark),normal=new T.Vector3().fromArray(mark,3).normalize();
      const right=new T.Vector3(0,1,0).cross(normal);
      if(right.lengthSq()<.04)right.set(1,0,0).cross(normal);
      right.normalize();
      const up=normal.clone().cross(right),random=regionRandom(boulder.id,0x441fac31^index);
      const angle=random()*PI*2,spread=.12+Math.min(index,6)*.027;
      for(let branch=0;branch<3;branch++){
        const a=angle+branch*PI*2/3;
        const direction=right.clone().multiplyScalar(Math.cos(a)).addScaledVector(up,Math.sin(a));
        const lateral=direction.clone().cross(normal);
        let last=point;
        for(let step=1;step<=3;step++){
          const tip=point.clone().addScaledVector(direction,spread*step/3).addScaledVector(lateral,(random()-.5)*.07);
          stroke(last,tip,direction,normal,.016-step*.0024);last=tip;
          if(step===2&&branch!==1){const fork=tip.clone().addScaledVector(lateral,.055).addScaledVector(direction,.055);stroke(tip,fork,lateral,normal,.006);}
        }
      }
    }
    return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  }
  function refreshBoulderCrack(entry){
    const {boulder,bucket,index,chunk}=entry,mesh=entry.crack;
    if(boulder.damage>=boulder.hardness||!boulder.marks.length){
      if(mesh){mesh.geometry.dispose();mesh.removeFromParent();entry.crack=null;}
      return;
    }
    if(!mesh||entry.crackSource!==bucket.mesh.geometry||entry.crackMarks!==boulder.marks||entry.crackCount!==boulder.marks.length){
      const geometry=buildBoulderCrackGeometry(entry);
      if(mesh){mesh.geometry.dispose();mesh.geometry=geometry;}
      else{
        entry.crack=new T.Mesh(geometry,crackMaterial);
        entry.crack.name='巨石敲击裂纹';entry.crack.matrixAutoUpdate=false;chunk.root.add(entry.crack);
      }
      entry.crackSource=bucket.mesh.geometry;entry.crackMarks=boulder.marks;entry.crackCount=boulder.marks.length;
    }
    bucket.mesh.getMatrixAt(index,entry.crack.matrix);
    entry.crack.matrixWorldNeedsUpdate=true;
  }
  function refreshBoulderCracks(chunk){for(const entry of chunk.boulders)refreshBoulderCrack(entry);}
  const boulderDropMaterials=new Map();
  function addBoulderDrops(chunk,entry,start=null){
    for(const [index,row] of entry.boulder.drops.entries()){
      const [x,z,type,amount]=row;
      if(amount===0)continue;
      const stone=type==='stone',size=stone?.30+Math.sqrt(amount)*.16:.36+amount*.07;
      if(!stone&&!boulderDropMaterials.has(type))boulderDropMaterials.set(type,mat(minerals[type].color,{roughness:.27,metalness:.24}));
      const random=regionRandom(entry.boulder.id,0x245bd52a^index),rotation=[random()*.8,random()*PI*2,random()*.8];
      const parent=group(chunk.root,[x,height(x,z)+size*.46,z]);
      parent.name=stone?'崩落的石块':`崩落的${minerals[type].name}`;
      rock(parent,entry.bucket.surfaceMaterial,[0,0,0],[size*1.15,stone?size:size*.72,size],[0,0,0]);
      if(!stone)for(let i=-1;i<=1;i++)shape(parent,geo.facet,boulderDropMaterials.get(type),[i*size*.22,size*.27,.11],[size*.48,size*.69,size*.48],[.22,i*.5,i*.18]);
      parent.rotation.set(...rotation);
      const motion=start?{from:start.clone().lerp(parent.position,.13),elapsed:0,duration:.52+random()*.38,arc:.45+size*.84}:null;
      if(motion)parent.position.copy(motion.from);
      chunk.boulderDrops.push({row,parent,size,rotation,motion});
    }
  }
  function settleBoulderDrops(chunk){
    for(const {row,parent,size,motion} of chunk.boulderDrops)if(!motion)parent.position.y=height(row[0],row[1])+size*.46;
  }
  function advanceBoulderDrops(world,dt){
    for(const chunk of world.stream.active.values())for(const drop of chunk.boulderDrops){
      const {motion,row,parent,size,rotation}=drop;
      if(!motion)continue;
      const [x,z]=row,t=clamp((motion.elapsed+=dt)/motion.duration,0,1);
      const floor=height(x,z)+size*.46;
      parent.position.set(mix(motion.from.x,x,t),mix(motion.from.y,floor,t)+motion.arc*4*t*(1-t),mix(motion.from.z,z,t));
      parent.position.y=Math.max(parent.position.y,height(parent.position.x,parent.position.z)+size*.46);
      parent.rotation.set(rotation[0]+2*PI*t,rotation[1]+.82*Math.sin(t*PI),rotation[2]+.65*Math.sin(t*PI));
      if(t>=1)drop.motion=null;
    }
  }
  function nearbyBoulderDrop(world,position){
    let target=null,range=2.3;
    for(const chunk of world.stream.active.values())for(const drop of chunk.boulderDrops){
      if(drop.motion||!drop.row[3])continue;
      const distance=drop.parent.position.distanceTo(position);
      if(distance<range){range=distance;target=drop;}
    }
    return target;
  }
  function collectBoulderDrop(drop){
    const [, ,type,amount]=drop.row;
    if(drop.motion||!amount)return null;
    drop.row[3]=0;drop.parent.removeFromParent();
    return {type,amount};
  }
  function reloadBoulderDrops(chunk){
    for(const drop of chunk.boulderDrops)drop.parent.removeFromParent();
    chunk.boulderDrops.length=0;
    for(const entry of chunk.boulders)if(entry.boulder.damage>=entry.boulder.hardness)addBoulderDrops(chunk,entry);
  }
  // 用真实三角地形裁切岸线。新矿坑的水面仍使用原来的波纹、深度、雨滴与反射材质。
  function refreshWaterChunk(world,chunk){const {gx,gz,w,h}=chunk.bounds,surface=[],surfaceDepth=[],inside=[],insideDepth=[];
    // 水源形状取自固定种子，留在当前区块内缓存，反复敲击时无需重新计算所有原始岸线。
    if(!chunk.naturalWet){chunk.naturalWet=new Set();for(let z=gz;z<gz+h;z++)for(let x=gx;x<gx+w;x++){const id=z*CELL_SIZE+x;if(cellCorners(id).some(([wx,wz])=>naturalWater(wx,wz)))chunk.naturalWet.add(id);}}
    function triangle(target,depths,vertices,level){for(const [x,z,floor] of vertices){target.push(x,level,z);depths.push(Math.max(0,level-floor));}}
    function clipTriangle(vertices){const result=[];for(let i=0;i<vertices.length;i++){const a=vertices[i],b=vertices[(i+1)%vertices.length],inA=a[2]<WATER_LEVEL,inB=b[2]<WATER_LEVEL;if(inA)result.push(a);if(inA!==inB){const t=(WATER_LEVEL-a[2])/(b[2]-a[2]);result.push([mix(a[0],b[0],t),mix(a[1],b[1],t),WATER_LEVEL]);}}return result;}
    for(let z=gz;z<gz+h;z++)for(let x=gx;x<gx+w;x++){const id=z*CELL_SIZE+x,corners=cellCorners(id);
      if(chunk.naturalWet.has(id)||surfaceFlood.has(id)){const heights=surfaceCellHeights(id),pts=corners.map(([wx,wz],i)=>[wx,wz,heights[i]]);for(const indices of [[0,3,1],[1,3,2]]){const polygon=clipTriangle(indices.map(i=>pts[i]));for(let j=1;j+1<polygon.length;j++)triangle(surface,surfaceDepth,[polygon[0],polygon[j],polygon[j+1]],WATER_LEVEL);}}
      const entries=waterColumns.get(id)||[];for(const entry of entries){const level=entry.level;if(level>=entry.high-.012||entry.ref.openTop||entry.shaft&&entries.some(other=>!other.shaft&&level>other.low&&level<other.high))continue;const pts=corners.map(([wx,wz])=>[wx,wz,entry.low]);triangle(inside,insideDepth,[pts[0],pts[3],pts[1]],level);triangle(inside,insideDepth,[pts[1],pts[3],pts[2]],level);}
    }
    function assign(key,points,depths,material){const old=chunk[key];if(old){chunk.root.remove(old);old.geometry.dispose();chunk[key]=null;}if(!points.length)return;const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));geometry.setAttribute('waterDepth',new T.Float32BufferAttribute(depths,1));geometry.computeVertexNormals();geometry.computeBoundingSphere();const mesh=shape(chunk.root,geometry,material,[0,0,0],[1,1,1],[0,0,0],false);mesh.name=key==='water'?'连通水面':'地下积水表面';mesh.renderOrder=2;chunk[key]=mesh;}
    if(chunk.ice){chunk.root.remove(chunk.ice);chunk.ice=null;}
    assign('water',surface,surfaceDepth,world.stream.water.material);assign('caveWater',inside,insideDepth,world.stream.water.caveMaterial);
    if(chunk.water)chunk.iceClimateKey=null;
  }
  // 冰层沿真实水面三角形生长。透明边缘、白霜和裂纹随冻结程度连续变化。
  function updateSurfaceIce(world,elapsed,clock){
    const W=window.WildvaleWeather;if(!W)return;
    if(!world.stream.iceMaterial){const material=new T.MeshStandardMaterial({color:0xcbe2e7,roughness:.40,metalness:.12,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
      material.onBeforeCompile=shader=>{shader.vertexShader='attribute float iceAmount; varying float vIce; varying vec2 vIceWorld;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvIce=iceAmount; vIceWorld=(modelMatrix*vec4(position,1.)).xz;');shader.fragmentShader='varying float vIce; varying vec2 vIceWorld;\nvec2 iceHash(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.54);}\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
        if(vIce<.025)discard;vec2 q=vIceWorld*.50+vec2(sin(vIceWorld.y*.22),sin(vIceWorld.x*.17))*.38;vec2 base=floor(q),f=fract(q);float nearest=9.,second=9.;for(int j=-1;j<=1;j++){for(int i=-1;i<=1;i++){vec2 b=vec2(float(i),float(j));vec2 r=b+iceHash(base+b)-f;float d=dot(r,r);if(d<nearest){second=nearest;nearest=d;}else if(d<second){second=d;}}}float crack=1.-smoothstep(.01,.045,second-nearest);float frost=.95+.05*sin(vIceWorld.x*8.+sin(vIceWorld.y*11.));diffuseColor.rgb*=mix(frost,.69,crack*.31);diffuseColor.a*=smoothstep(.025,.98,vIce);`);};
      material.customProgramCacheKey=()=> 'wildvale-freshwater-ice';world.stream.iceMaterial=material;}
    const tick=Math.floor(elapsed*2);for(const chunk of world.stream.active.values()){if(!chunk.water||chunk.iceClimateKey===tick)continue;chunk.iceClimateKey=tick;
      const geo=chunk.water.geometry,pos=geo.attributes.position,amount=new Float32Array(pos.count),{gx,gz,w,h}=chunk.bounds;const origin=gridWorld(gridIndex(gx,gz)),end=gridWorld(gridIndex(gx+w,gz+h));
      const samples=[];for(let z=0;z<=4;z++)for(let x=0;x<=4;x++){const xx=mix(origin[0],end[0],x/4),zz=mix(origin[1],end[1],z/4),temp=W.temperatureAt({x:xx,z:zz},elapsed,clock);samples.push(seaBiomes.includes(biomeAt(xx,zz))?0:clamp((-temp-.4)/4.6,0,1));}
      let visible=false;for(let i=0;i<pos.count;i++){const u=clamp((pos.getX(i)-origin[0])/(end[0]-origin[0])*4,0,3.99999),v=clamp((pos.getZ(i)-origin[1])/(end[1]-origin[1])*4,0,3.99999),x=Math.floor(u),z=Math.floor(v),a=u-x,b=v-z;const value=mix(mix(samples[z*5+x],samples[z*5+x+1],a),mix(samples[(z+1)*5+x],samples[(z+1)*5+x+1],a),b);amount[i]=value*value*(3-2*value);visible||=value>.025;}
      if(!chunk.ice&&!visible)continue;geo.setAttribute('iceAmount',new T.Float32BufferAttribute(amount,1));if(!chunk.ice){chunk.ice=new T.Mesh(geo,world.stream.iceMaterial);chunk.ice.name='渐冻河面';chunk.ice.position.y=.022;chunk.ice.renderOrder=3;chunk.ice.receiveShadow=true;chunk.root.add(chunk.ice);}chunk.ice.visible=visible;
    }
  }
  function loadChunk(world,id){const stream=world.stream,bounds=chunkBounds(id),root=group(stream.root),geometry=new T.BufferGeometry(),count=(bounds.w+1)*(bounds.h+1);root.name=`区块 ${id%CHUNK_COUNT},${Math.floor(id/CHUNK_COUNT)}`;
    if(remoteChunk(id)){ensureRemoteChunk(world,id);for(const object of stream.remoteObjects.get(id)||[])world.world.add(object);populateRemoteLayout(world,id);}
    geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(count*3),3));geometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(count*3),3));geometry.setIndex(new T.BufferAttribute(new Uint16Array(bounds.w*bounds.h*6),1));const terrain=new T.Mesh(geometry,stream.terrainMaterial);terrain.receiveShadow=true;root.add(terrain);
    const instances=[];
    for(const bucket of stream.layouts.get(id)?.values()||[]){
      const canopy=G&&bucket.g===geo.cone&&(bucket.m===p.pine||bucket.m===p.pineLight),stone=G&&bucket.g===geo.rock&&[p.rock,p.lightRock,p.basalt,p.ice].includes(bucket.m);
      const veined=bucket.records.some(record=>record.boulder);
      const material=veined?boulderVeinMaterial(bucket.m):bucket.m;
      const mesh=new T.InstancedMesh(canopy?G.pineGeometry():stone?G.rockGeometry():bucket.g,material,bucket.records.length);
      if(veined){
        const tint=new T.Color();
        for(const [index,{boulder}] of bucket.records.entries())mesh.setColorAt(index,tint.setHex(boulder?boulderVeinTints[boulder.mineral.type]:0));
      }
      mesh.castShadow=bucket.shadow;mesh.receiveShadow=true;root.add(mesh);
      instances.push({mesh,records:bucket.records,surfaceMaterial:bucket.m});
    }
    const water=null,caveWater=null;
    const cave=new T.Mesh(new T.BufferGeometry(),world.mining.caveMaterial);cave.castShadow=true;cave.receiveShadow=true;cave.visible=false;root.add(cave);
    const cover=G?G.buildCover(bounds,{extent:EXTENT,seed:worldSeed},{height,depth:excavatedDepth,biomeAt,wetGround,pathDistance,camp}):null;if(cover)root.add(cover);
    const boulders=[];
    for(const bucket of instances)for(const [index,{boulder}] of bucket.records.entries())if(boulder)boulders.push({bucket,index,boulder});
    const chunk={id,root,bounds,terrain,instances,water,caveWater,cave,cover,boulders,boulderDrops:[],relief:null,trees:stream.treeLayouts.get(id)||[],forestPickups:[]};for(const entry of boulders)entry.chunk=chunk;stream.active.set(id,chunk);reloadBoulderDrops(chunk);loadSurvey(world,chunk);loadForestPickups(world,chunk);stream.created++;updateChunkTerrain(world,chunk);settleTreeRoots(world,chunk);updateChunkInstances(chunk);refreshCaveChunk(world,chunk);refreshWaterChunk(world,chunk);return chunk;
  }
  function unloadChunk(world,id){const stream=world.stream,chunk=stream.active.get(id);if(!chunk)return;for(const entry of chunk.boulders)entry.crack?.geometry.dispose();unloadSurvey(world,chunk);window.WildvaleHD?.releaseChunk(chunk);G?.releaseVisibility(chunk);for(const tree of chunk.trees){tree.fall=null;tree.impact=null;tree.stump=null;tree.logs=null;disposeScars(tree);tree.scarCache=null;}chunk.terrain.geometry.dispose();chunk.cave.geometry.dispose();chunk.water?.geometry.dispose();chunk.caveWater?.geometry.dispose();chunk.cover?.dispose();for(const bucket of chunk.instances)bucket.mesh.dispose();stream.root.remove(chunk.root);stream.active.delete(id);stream.released++;if(remoteChunk(id)){stream.layouts.delete(id);stream.treeLayouts.delete(id);world.obstacles=world.obstacles.filter(o=>o.remote!==id);for(const object of stream.remoteObjects.get(id)||[])world.world.remove(object);}}
  function updateChunks(world,pos){const stream=world.stream,center=chunkId(pos.x,pos.z);if(center===null||center===stream.center)return false;stream.center=center;const cx=center%CHUNK_COUNT,cz=Math.floor(center/CHUNK_COUNT),wanted=new Set();for(let z=Math.max(0,cz-CHUNK_RADIUS);z<=Math.min(CHUNK_COUNT-1,cz+CHUNK_RADIUS);z++)for(let x=Math.max(0,cx-CHUNK_RADIUS);x<=Math.min(CHUNK_COUNT-1,cx+CHUNK_RADIUS);x++)wanted.add(z*CHUNK_COUNT+x);
    for(const id of [...stream.active.keys()])if(!wanted.has(id))unloadChunk(world,id);for(const id of wanted)if(!stream.active.has(id))loadChunk(world,id);return true;
  }
  // 高空只额外绘制一圈低精度地貌，不加载远处矿物、动物、植被或洞穴。
  function updateFlightVista(world,enabled){
    const stream=world.stream,center=stream.center;
    if(stream.flightVista&&(!enabled||stream.flightVista.center!==center)){stream.root.remove(stream.flightVista.mesh);stream.flightVista.mesh.geometry.dispose();stream.flightVista=null;}
    if(!enabled||center===null||stream.flightVista)return;
    const positions=[],colors=[],indices=[],cx=center%CHUNK_COUNT,cz=Math.floor(center/CHUNK_COUNT);
    for(let iz=Math.max(0,cz-2);iz<=Math.min(CHUNK_COUNT-1,cz+2);iz++)for(let ix=Math.max(0,cx-2);ix<=Math.min(CHUNK_COUNT-1,cx+2);ix++){
      const id=iz*CHUNK_COUNT+ix;if(stream.active.has(id))continue;
      const b=chunkArea(id),offset=positions.length/3,n=6;
      for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){const wx=b.x+b.w*x/n,wz=b.z+b.h*z/n,h=naturalHeight(wx,wz),water=h<.18&&baseHeight(wx,wz)<.18,color=water?new T.Color(0x52868c):terrainColor(wx,wz,h);positions.push(wx,water?.18:h,wz);colors.push(color.r,color.g,color.b);}
      for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=offset+j*(n+1)+i;indices.push(k,k+n+1,k+1,k+1,k+n+1,k+n+2);}
    }
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setAttribute('terrainDepth',new T.BufferAttribute(new Float32Array(positions.length/3),1));geometry.setIndex(indices);geometry.computeVertexNormals();if(G)G.planarUV(geometry);const mesh=new T.Mesh(geometry,stream.terrainMaterial);mesh.name='飞行低精度地貌';stream.root.add(mesh);stream.flightVista={mesh,center};
  }
  function releaseChunks(world){updateFlightVista(world,false);for(const id of [...world.stream.active.keys()])unloadChunk(world,id);for(const objects of world.stream.remoteObjects.values())for(const object of objects)world.world.add(object);world.stream.terrainMaterial.dispose();world.stream.water.material.dispose();world.stream.water.caveMaterial.dispose();world.stream.iceMaterial?.dispose();world.mining.caveMaterial.dispose();}
  function loadedTerrainY(world,x,z){const id=chunkId(x,z),chunk=world.stream.active.get(id);if(!chunk)return null;const {gx,gz,w}=chunk.bounds,ix=Math.round((x+EXTENT)/TERRAIN_STEP)-gx,iz=Math.round((z+EXTENT)/TERRAIN_STEP)-gz;return chunk.terrain.geometry.attributes.position.getY(iz*(w+1)+ix);}
  function caveGeometryStats(world){const relief={protrusions:0,recesses:0,maxProtrusion:0,maxRecess:0,scars:0,scarVertices:0,maxScarDepth:0};let vertices=0;for(const chunk of world.stream.active.values()){vertices+=chunk.cave.geometry.getAttribute('position')?.count||0;if(!chunk.relief)continue;relief.protrusions+=chunk.relief.protrusions;relief.recesses+=chunk.relief.recesses;relief.maxProtrusion=Math.max(relief.maxProtrusion,chunk.relief.maxProtrusion);relief.maxRecess=Math.max(relief.maxRecess,chunk.relief.maxRecess);relief.scars+=chunk.relief.scars;relief.scarVertices+=chunk.relief.scarVertices;relief.maxScarDepth=Math.max(relief.maxScarDepth,chunk.relief.maxScarDepth);}return {vertices,relief};}
  function chunkSnapshot(world){const {center,active,created,released,culledObjects}=world.stream;return {size:CHUNK_SIZE,radius:CHUNK_RADIUS,total:CHUNK_COUNT*CHUNK_COUNT,exploredRemote:world.stream.remote.size,center,loaded:[...active.keys()].sort((a,b)=>a-b),created,released,culledObjects:culledObjects||0,terrainVertices:[...active.values()].reduce((n,c)=>n+c.terrain.geometry.attributes.position.count,0),instanceCount:[...active.values()].reduce((n,c)=>n+c.instances.reduce((m,b)=>m+b.mesh.count,0),0),sceneChunks:world.stream.root.children.length-(world.stream.flightVista?1:0),flightVistaVertices:world.stream.flightVista?.mesh.geometry.attributes.position.count||0};}
  // 远处生态对象保留逻辑状态，只在实际绘制这一帧时裁去隐藏区块的场景对象。
  function drawLoadedWorld(world,draw){const active=world.stream.active,hidden=[];function hide(node){hidden.push(node);node.visible=false;}function visit(node,x=0,z=0){if(!node.visible)return;const position=node.chunkAnchor?.position||node.position,wx=x+position.x,wz=z+position.z;if(node.isGroup&&node.userData.chunkChildren){for(const child of node.children)visitPart(child,wx,wz);return;}if(!active.has(chunkId(wx,wz)))hide(node);}
    function visitPart(node,x,z){if(!node.visible)return;const wx=x+node.position.x,wz=z+node.position.z;if(node.isGroup){for(const child of node.children)visitPart(child,wx,wz);}else if(!active.has(chunkId(wx,wz)))hide(node);}
    try{for(const node of world.world.children)if(node!==world.stream.root&&node!==world.mining.caveLight)visit(node);world.stream.culledObjects=hidden.length;draw();}finally{for(const node of hidden)node.visible=true;}
  }
  function protectedGround(x,z){return !frontierStart&&distance({x,z},camp)<12||distance({x,z},ruins)<6||Math.abs(x)>EXTENT-8||Math.abs(z)>EXTENT-8;}
  // 六边岩块选区由半透明面和六段窄边组成，地面选区的每个顶点贴合实际地形。
  function makeMiningHighlight(parent,halfWidth,halfHeight){
    const corners=[[0,halfHeight],[-halfWidth,halfHeight*.5],[-halfWidth,-halfHeight*.5],[0,-halfHeight],[halfWidth,-halfHeight*.5],[halfWidth,halfHeight*.5]];
    const fill=new T.BufferGeometry(),border=new T.BufferGeometry();
    fill.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(6*9),3));border.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(6*18),3));
    const marker=new T.Mesh(fill,new T.MeshBasicMaterial({color:0xe7c38a,side:T.DoubleSide,transparent:true,opacity:.20,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
    const rim=new T.Mesh(border,new T.MeshBasicMaterial({color:0xe7c38a,side:T.DoubleSide,transparent:true,opacity:.92,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));rim.material.color=marker.material.color;
    marker.name='六边形采矿高亮';rim.name='岩块选区描边';marker.frustumCulled=rim.frustumCulled=false;marker.renderOrder=8;rim.renderOrder=9;marker.add(rim);marker.userData.highlight={corners,rim};marker.visible=false;parent.add(marker);return marker;
  }
  function placeMiningHighlight(marker,position,rotation,color,followGround=false,revision=0){
    marker.position.copy(position);marker.rotation.set(...rotation);marker.material.color.set(color);marker.visible=true;
    const {corners,rim}=marker.userData.highlight;
    // 选中同一块且地表未改变时直接复用网格，避免每帧重复采样和上传顶点。
    const cached=marker.userData.highlightPose;if(cached&&cached.followGround===followGround&&(!followGround||cached.revision===revision&&cached.position.equals(position)))return;
    const project=([x,y])=>[x,y,followGround?height(position.x+x,position.z-y)+.065-position.y:0];
    const outer=corners.map(project),inner=corners.map(([x,y])=>project([x*.955,y*.955])),center=project([0,0]);
    const face=marker.geometry.attributes.position,edge=rim.geometry.attributes.position;
    for(let i=0;i<6;i++){
      const j=(i+1)%6;face.array.set([...center,...inner[i],...inner[j]],i*9);edge.array.set([...outer[i],...outer[j],...inner[j],...outer[i],...inner[j],...inner[i]],i*18);
    }
    face.needsUpdate=edge.needsUpdate=true;marker.userData.highlightPose={followGround,revision,position:position.clone()};
  }
  function buildMining(world){const rng=rand((worldSeed??19341)^0x6d2b79f5),r=(a,b)=>mix(a,b,rng()),ores=[],veins=[],cavernOres=[],materials=Object.fromEntries(Object.entries(minerals).map(([id,ore])=>[id,mat(ore.color,{metalness:isCrystal(id)?.12:.45,roughness:id==='diamond'?.19:isCrystal(id)?.36:.57,...(id==='amethyst'?{emissive:0x412071,emissiveIntensity:.7}:{})})]));
    const valid=(x,z)=>!protectedGround(x,z)&&baseHeight(x,z)>3&&!wetGround(x,z,2)&&veins.every(vein=>distance(vein,{x,z})>12)&&world.obstacles.every(o=>Math.hypot(x-o.x,z-o.z)>o.r+2.2);
    function addOre(x,z,type,depth,vein=null,site=null){const y=baseHeight(x,z)-depth+.14,visual=group(site?.root||world.world,[x,y,z]),ore={id:site?.id??ores.length,vein,type,x,z,y,depth,hits:0,mined:false,visual};
      const crystalline=isCrystal(type),faceted=extraMinerals[type]?.crystal;
      const geometry=faceted?(type==='fluorite'?geo.box:geo.facet):crystalline?geo.wedge:geo.rock;
      rock(visual,p.rock,[0,.15,0],[1.35,.85,1.12],[0,.1,.08]);
      for(let j=0;j<5;j++){
        const a=j*PI*2/5,scale=faceted?[.29,.34+j*.065,.29]:crystalline?[.32,.65,.32]:[.43,.35,.43];
        const mesh=shape(visual,geometry,materials[type],[Math.cos(a)*.43,.43+(j%2)*.12,Math.sin(a)*.43],scale,[.12*j,a,.14*j]);
        mesh.userData.hdCrystal=crystalline&&!faceted;
      }
      visual.visible=false;if(!site)ores.push(ore);if(vein)vein.ores.push(ore);return ore;}
    function surveyVein(root,id,x,z,types){const marker=group(root,[x,baseHeight(x,z),z]),vein={id,x,z,marker,ores:[]};
      rock(marker,p.rock,[0,.17,0],[1.35,.74,1.01],[.1,.5,.12]);
      for(let i=0;i<4;i++)rock(marker,materials[types[0]],[Math.cos(i*1.7)*.47,.42,Math.sin(i*1.7)*.34],[.34,.23,.23],[i*.32,i,.2]);
      return vein;}
    function makeVein(x,z){[x,z]=snapTerrain(x,z);if(!valid(x,z))return false;const surface=baseHeight(x,z),id=veins.length,marker=group(world.world,[x,surface,z]),vein={id,x,z,marker,ores:[]};
      const types=id<2?['copper','iron','crystal']:rng()>.47?['copper','iron','crystal']:rng()>.5?['copper','iron']:['iron','crystal'];
      rock(marker,p.rock,[0,.15,0],[1.15,.65,.95],[0,.5,.1]);for(let i=0;i<3;i++)rock(marker,materials[types[0]],[Math.cos(i*2.1)*.44,.36,Math.sin(i*2.1)*.32],[.27,.22,.24],[i*.3,i,0]);
      for(const type of types)addOre(x,z,type,minerals[type].depth+r(-.3,.3),vein);
      veins.push(vein);return true;
    }
    // 营地附近一定有可见矿纹，岩岭中的矿脉更密集。
    for(let i=0;i<28&&veins.length<(terrainVersion>=6?5:2);i++){const a=i*PI*2/28,d=22+(i%3)*4;makeVein(camp.x+Math.sin(a)*d,camp.z+Math.cos(a)*d);}
    for(let i=0;i<(terrainVersion>=6?650:280)&&veins.length<(terrainVersion>=6?36:20);i++){const x=r(-145,145),z=r(-145,145);if(generationBiomeAt(x,z)==='rock'||rng()>.8)makeVein(x,z);}
    // 原矿脉编号保持原样，侧向矿脉追加在末尾以兼容旧存档。
    const baseOreCount=ores.length;for(const vein of veins){const a=vein.id===0?0:Math.floor(r(0,4))*PI/2,x=vein.x+Math.round(Math.sin(a)*6)+1,z=vein.z+Math.round(Math.cos(a)*6)+1,type=vein.id%3===2?'crystal':'iron',source=vein.ores.find(ore=>ore.type===type)||vein.ores[vein.ores.length-1],depth=baseHeight(x,z)-source.y+r(-.15,.65);if(depth>2.5&&depth<15&&!protectedGround(x,z)&&!wetGround(x,z,2))addOre(x,z,type,depth);}
    addOre.count=()=>ores.length;const legacyOreCount=ores.length,{caverns,animals:caveAnimals,legacyCavernCount,legacyAnimalCount,legacyNaturalOreCount,legacyBiomeCavernCount,legacyBiomeAnimalCount,legacyBiomeOreCount,legacyExpandedAnimalCount,extendCavern,expandMegaCaves}=buildNaturalCaverns(world,veins,addOre);
    // 新矿石只追加编号，旧世界中的原有矿脉和洞穴采掘状态仍能逐一恢复。
    const legacyLayerOreCount=ores.length;for(const vein of veins)addOre(vein.x,vein.z,'sulfur',minerals.sulfur.depth);
    const legacyTechOreCount=ores.length;for(const vein of veins)addOre(vein.x,vein.z,'coal',minerals.coal.depth);
    // 新洞穴矿物独立编号，原有矿石及远程区块的存档顺序保持不变。
    function addCavernMinerals(rooms){
      for(const room of rooms){
        const positions=room.cells.filter(cell=>!cell.fluid).map(cell=>{
          const {cx,cz}=cellBounds(cell.id),x=cx+.27,z=cz-.33,y=cell.floor+.18;
          return {x,y,z,depth:miningDepthAt(x,z,y),order:hash(cell.id,room.center)};
        }).sort((a,b)=>a.order-b.order);
        const occupied=ores.filter(ore=>ore.cavern===room.id);
        const types=[room.kind===0?'fluorite':room.kind===2?'ruby':'gold','diamond'];
        for(const [slot,type] of types.entries()){
          const eligible=positions.filter(point=>point.depth<=MAX_DIG_DEPTH&&(type!=='diamond'||point.depth>=65));
          const point=eligible.find(point=>occupied.every(ore=>distance(ore,point)>1.65))||eligible[0];
          if(!point)continue;
          positions.splice(positions.indexOf(point),1);
          const id=-(16*CHUNK_COUNT*CHUNK_COUNT+room.id*2+slot+1);
          const ore=addOre(point.x,point.z,type,baseHeight(point.x,point.z)-point.y+.14,null,{id});
          ore.cavern=room.id;
          occupied.push(ore);
          cavernOres.push(ore);
        }
        const core=positions.find(point=>point.depth>=42&&point.depth<=MAX_DIG_DEPTH&&occupied.every(ore=>distance(ore,point)>1.65));
        if(core){
          // 独立的编号范围保留旧存档的洞穴及矿物编号。
          const id=-(32*CHUNK_COUNT*CHUNK_COUNT+room.id+1);
          const ore=addOre(core.x,core.z,'nuclearOre',baseHeight(core.x,core.z)-core.y+.14,null,{id});
          ore.cavern=room.id;cavernOres.push(ore);
        }
      }
    }
    addCavernMinerals(caverns);
    const marker=makeMiningHighlight(world.world,.94,1.04),wallMarker=makeMiningHighlight(world.world,.94,1.32);
    const caveMaterial=G?G.terrainMaterial({color:0xffffff,vertexColors:true,roughness:.96,flatShading:true,side:T.DoubleSide},true):new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1,flatShading:true,side:T.DoubleSide});
    const caveLight=new T.PointLight(0xffd5a0,9,8,2);caveLight.visible=false;world.world.add(caveLight);
    function addRemoteVein(x,z,chunk,random){
      [x,z]=snapTerrain(x,z);if(protectedGround(x,z)||wetGround(x,z)||baseHeight(x,z)<1)return false;
      const marker=group(world.world,[x,height(x,z),z]),vein={id:veins.length,x,z,marker,ores:[]},biome=biomeAt(x,z);
      const types=biome==='volcano'?['iron','sulfur','coal','crystal']:biome==='rock'||biome==='alpine'?['copper','iron','crystal','coal']:['copper','iron',random()<.5?'sulfur':'coal'];
      rock(marker,p.rock,[0,.15,0],[1.15,.65,.95],[0,.5,.1]);for(let i=0;i<3;i++)rock(marker,materials[types[0]],[Math.cos(i*2.1)*.44,.36,Math.sin(i*2.1)*.32],[.27,.22,.24],[i*.3,i,0]);
      for(const type of types)addOre(x,z,type,minerals[type].depth+(random()-.5)*.6,vein);
      veins.push(vein);
      if(random()<(terrainVersion>=6?.48:.24)){const count=caverns.length;extendCavern(vein,chunk,random);addCavernMinerals(caverns.slice(count));}
      return true;
    }
    function addMegaCaves(index=world.stream.remote.size){
      if(world.mining.megaRemoteIndex!==null)return;
      const previous=captureMining(world);world.mining.megaRemoteIndex=index;
      const count=caverns.length;expandMegaCaves();addCavernMinerals(caverns.slice(count));
      // 旧世界已经挖开的矿道保持优先，新增天然洞穴不会覆盖玩家原本的地下工程。
      if(previous.cuts.length||previous.tunnels.length||previous.shafts.length||previous.progress.length)restoreMining(world,previous);
    }
    function addCaveBosses(index=world.stream.remote.size){if(world.mining.bossRemoteIndex!==null)return;world.mining.bossRemoteIndex=index;spawnCaveBosses(world);}
    return {ores,cavernOres,veins,baseOreCount,legacyOreCount,legacyNaturalOreCount:legacyNaturalOreCount||legacyOreCount,legacyCavernCount,legacyAnimalCount,legacyBiomeCavernCount,legacyBiomeAnimalCount,legacyBiomeOreCount,legacyExpandedAnimalCount,legacyLayerOreCount,legacyTechOreCount,caverns,caveAnimals,marker,wallMarker,caveMaterial,caveLight,openCells:new Set(),partialCells:new Set(),surveyStates:new Map(),surveyReservations:veins.slice(),addOre,surveyVein,addRemoteVein,megaRemoteIndex:null,addMegaCaves,bossRemoteIndex:null,addCaveBosses};
  }
  function neighborIds(id){const ix=id%CELL_SIZE,iz=Math.floor(id/CELL_SIZE);return [iz>0?id-CELL_SIZE:-1,ix<CELL_SIZE-1?id+1:-1,iz<CELL_SIZE-1?id+CELL_SIZE:-1,ix>0?id-1:-1].filter(i=>i>=0);}
  function installNaturalLayout(caverns){for(const cavern of caverns)for(const record of cavern.cells)addCell(record.id,{floor:record.floor,ceilingHeight:record.ceilingHeight,natural:cavern.id,fluid:record.fluid||null,openTop:false});}
  // 每种群系选一座有足够空间的洞室，巨兽只在其领地内活动。
  function spawnCaveBosses(world){
    const {caverns,caveAnimals}=world.mining,randBoss=rand((worldSeed??19341)^0x49ce1a57);
    function safeCells(room,def){
      const cells=new Map(room.cells.map(c=>[c.id,c]));
      const walkable=c=>c&&(!c.fluid||def.kind===1||def.kind===2||def.kind===5);
      const safe=room.cells.filter(c=>walkable(c)&&c.ceilingHeight>=(room.mega?4.5:2.8)&&neighborIds(c.id).every(id=>walkable(cells.get(id))));
      if(room.mega){const wider=safe.filter(c=>[-CELL_SIZE-1,-CELL_SIZE+1,CELL_SIZE-1,CELL_SIZE+1].every(d=>walkable(cells.get(c.id+d))));if(wider.length)return wider;}
      return safe.length?safe:room.cells.filter(walkable);
    }
    function warningMesh(attack,color){
      const vertices=[],tri=(a,b,c)=>vertices.push(...a,...b,...c),point=(angle,r)=>[Math.sin(angle)*r,0,Math.cos(angle)*r];
      if(attack.shape==='line'){
        const w=attack.width,r=attack.range;tri([-w,0,0],[w,0,0],[w,0,r]);tri([-w,0,0],[w,0,r],[-w,0,r]);
      }else{
        const r=attack.shape==='target'?attack.radius:attack.range,angle=attack.angle??PI,segments=40;
        for(let i=0;i<segments;i++)tri([0,0,0],point(-angle+2*angle*i/segments,r),point(-angle+2*angle*(i+1)/segments,r));
      }
      const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geometry.computeBoundingSphere();
      const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({color,transparent:true,opacity:.32,side:T.DoubleSide,depthWrite:false}));mesh.renderOrder=8;mesh.visible=false;world.world.add(mesh);return mesh;
    }
    for(const def of caveBosses){
      const choices=caverns.filter(c=>c.kind===def.kind&&Math.max(Math.abs(cellBounds(c.center).cx),Math.abs(cellBounds(c.center).cz))<START_EXTENT).map(room=>({room,safe:safeCells(room,def)})).filter(c=>c.safe.length).sort((a,b)=>b.safe.length-a.safe.length||a.room.id-b.room.id);
      if(!choices.length)continue;
      const {room,safe}=choices[0],center=cellBounds(room.center),cell=safe.slice().sort((a,b)=>distance(cellBounds(a.id),center)-distance(cellBounds(b.id),center))[0],at=cellBounds(cell.id);
      const root=group(world.world,[at.cx,cell.floor+.035,at.cz]),model=group(root),legs=[],m=mat(def.color,{roughness:.82}),armor=mat(def.color,{roughness:.56}),bright=mat(def.kind===0?0xcdb6ff:def.kind===2?0xf7a05f:def.kind===3?0x83eab1:0xa3d2c3,{emissive:def.kind===2?0x84340b:0x30684f,emissiveIntensity:.4});
      const big=room.mega,scale=big?1.30:.91;model.scale.setScalar(scale);
      const jointLeg=(side,z,y=.53,long=.54)=>{const leg=group(model,[side*.43,y,z]);beam(leg,m,[0,0,0],[side*long,-.20,.08],.17);beam(leg,armor,[side*long,-.20,.08],[side*(long+.20),-.55,.14],.12,true);legs.push(leg);};
      let head=null,tail=null;
      if(def.kind===3||def.kind===2){
        body(model,m,[0,.66,-.27],[1.35,.83,1.52]);rock(model,armor,[0,1.02,-.35],[1.21,.43,1.21]);head=group(model,[0,.59,.63]);body(head,m,[0,0,.22],[.82,.54,.78]);
        for(const side of [-1,1]){for(let i=0;i<4;i++)jointLeg(side,-.62+i*.4,.65,def.kind===3?.65:.56);beam(head,p.bone,[side*.22,-.02,.47],[side*.40,-.22,.83],.14,true);}
        if(def.kind===2){tail=group(model,[0,.78,-.88]);beam(tail,armor,[0,0,0],[0,.55,-.67],.31);beam(tail,m,[0,.55,-.67],[0,1.0,-.13],.26);beam(tail,bright,[0,1.0,-.13],[0,.69,.26],.19,true);for(const side of [-1,1]){beam(head,m,[side*.37,.0,.22],[side*.75,.02,.70],.22);rock(head,armor,[side*.76,.04,.81],[.58,.40,.51]);}}
        else for(const [i,z] of [-.68,-.28,.10].entries()){const height=1.25+i*.12;beam(model,m,[0,1,z],[0,height,z],.12);body(model,bright,[0,height,z],[.48+i*.12,.19,.45]);}
      }else if(def.kind===4){
        body(model,m,[0,.96,-.16],[1.32,1.27,1.93]);rock(model,armor,[0,1.58,-.42],[1.15,.50,1.30]);
        head=group(model,[0,.97,.95]);body(head,m,[0,0,.28],[.82,.76,1.05]);beam(head,p.bone,[0,.24,.64],[0,.73,1.27],.30,true);
        for(const side of [-1,1]){for(const z of [-.66,.65]){const leg=group(model,[side*.48,.62,z]);beam(leg,m,[0,0,0],[0,-.52,.08],.29);rock(leg,armor,[0,-.53,.15],[.42,.23,.49]);legs.push(leg);}for(const z of [-.70,-.15,.39])rock(model,armor,[side*.43,1.37,z],[.49,.41,.64]);}
        tail=group(model,[0,.83,-1.04]);beam(tail,armor,[0,0,0],[.12,-.25,-.66],.21,true);
      }else{
        const caiman=def.kind===5,aquatic=def.kind===1;body(model,m,[0,.68,-.18],[caiman?1.27:1.02,.82,caiman?1.84:1.57]);head=group(model,[0,.63,.77]);body(head,armor,[0,0,.36],[.85,.57,caiman?1.35:.88]);
        for(const side of [-1,1]){for(const z of [-.57,.47])jointLeg(side,z,.53,caiman?.53:.48);if(aquatic)for(let i=0;i<3;i++)beam(head,bright,[side*.34,.15,-.08+i*.13],[side*.67,.38,-.16+i*.19],.095,true);else for(let i=0;i<3;i++)beam(head,p.bone,[side*.30,-.13,.38+i*.18],[side*.31,-.29,.44+i*.18],.055,true);}
        tail=group(model,[0,.65,-.95]);beam(tail,m,[0,0,0],[0,-.21,-.88],.43);beam(tail,armor,[0,-.21,-.88],[.15,-.32,caiman?-1.78:-1.36],.29,true);
        for(const [i,z] of [-.77,-.38,.01,.40].entries()){if(def.kind===0)shape(model,geo.wedge,bright,[0,1.20+i%2*.1,z],[.42, .65+i%2*.18,.50],[.04,i*.14,.15],true);else for(const side of [-1,1])rock(model,armor,[side*.29,1.06,z],[.41,.27,.48]);}
      }
      root.visible=false;root.rotation.y=randBoss()*PI*2;
      caveAnimals.push({id:caveAnimals.length,cavern:room.id,type:def.id,name:def.name,boss:def,mega:big,predator:true,loot:[def.loot,def.lootName],root,model,legs,bossHead:head,bossTail:tail,warning:warningMesh(def.attack,def.kind===2?0xff630c:def.kind===3?0x79e062:0xffab62),bossCells:new Set(safe.map(c=>c.id)),bossAim:null,home:cell.id,target:cell.id,route:[],hp:def.hp,maxHp:def.hp,alive:true,looted:false,state:'roaming',timer:0,hunger:0,phase:randBoss()*PI*2,attackDelay:1.0,attackVictim:null,offset:.035});
    }
  }
  function buildNaturalCaverns(world,veins,addOre){const rng=rand((worldSeed??19341)^0x3adf046b),r=(a,b)=>mix(a,b,rng()),caverns=[],animals=[],reserved=new Set(),glow=mat(0x73c5af,{emissive:0x347f71,emissiveIntensity:.9}),shell=mat(0x3f6d65),crawlerSkin=mat(0x786d60),crawlerPlate=mat(0x4d493f),fungus=mat(0x87af9b,{emissive:0x1d5046,emissiveIntensity:.7});
    function tryRoom(vein,angle,offset,deep=null,theme=null,random=r,stack=null){const source=vein.ores.find(ore=>ore.type==='iron')||vein.ores[0],floor=Math.round((deep===null?source.y-1.25:baseHeight(stack?.cx??vein.x,stack?.cz??vein.z)-deep)*4)/4,center=cellCoordinates(stack?.cx??(vein.x+Math.sin(angle)*offset),stack?.cz??(vein.z+Math.cos(angle)*offset));if(!center)return null;
      const radiusX=random(2.7,4.3),radiusZ=random(2.5,3.8),candidates=new Map();
      for(let dz=-5;dz<=5;dz++)for(let dx=-5;dx<=5;dx++){const ix=center.ix+dx,iz=center.iz+dz;if(ix<4||iz<4||ix>=CELL_SIZE-4||iz>=CELL_SIZE-4)continue;const id=iz*CELL_SIZE+ix,{cx,cz}=cellBounds(id),rad=(dx/radiusX)**2+(dz/radiusZ)**2;if(rad>1+(noise(cx*.17+4,cz*.17+11)-.5)*.55||(!stack&&(reserved.has(id)||neighborIds(id).some(other=>reserved.has(other)))))continue;
        const corners=cellCorners(id);if(corners.some(([x,z])=>protectedGround(x,z)||wetGround(x,z,2)))continue;const roomHeight=Math.min(3.15+Math.max(0,1-rad)*2.25,Math.min(...corners.map(([x,z])=>baseHeight(x,z)))-floor-.72);if(roomHeight<3.0||stack&&layersAt(id).some(cell=>floor<cellTop(cell)+2&&floor+roomHeight+2>cell.floor))continue;candidates.set(id,{id,floor,ceilingHeight:Math.floor(roomHeight*4)/4});}
      if(!candidates.has(center.id))return null;const connected=[center.id],visited=new Set(connected);for(let i=0;i<connected.length;i++)for(const id of neighborIds(connected[i]))if(candidates.has(id)&&!visited.has(id)){visited.add(id);connected.push(id);}if(connected.length<12)return null;
      const kind=theme??caverns.length%3,room={id:caverns.length,name:caveBiomes[kind].name,kind,center:center.id,sourceVein:vein.id,floor,cells:connected.map(id=>candidates.get(id)),discovered:false,decorations:group(world.world)};room.decorations.userData.chunkChildren=true;for(const id of connected)reserved.add(id);return room;
    }
    // 若干矿脉附近存在较深的天然空腔，位置与形状由种子决定。
    for(let i=1;i<veins.length&&caverns.length<(terrainVersion>=6?14:7);i+=2){const vein=veins[i],first=i===1?PI/2:r(0,PI*2);let room=null;for(let attempt=0;attempt<10&&!room;attempt++)room=tryRoom(vein,first+attempt*PI/5,attempt<5?16:20);if(room)caverns.push(room);}
    installNaturalLayout(caverns);
    function makeAnimal(cavern,cell,type){const {cx,cz}=cellBounds(cell.id),root=group(world.world,[cx,cell.floor+.035,cz]),model=group(root),legs=[],predator=type==='crawler';
      if(predator){body(model,crawlerSkin,[0,.63,-.1],[.84,.69,1.52]);for(let i=0;i<3;i++)rock(model,crawlerPlate,[0,.93,-.62+i*.42],[.8,.39,.65]);body(model,crawlerSkin,[0,.57,.85],[.68,.52,.7]);for(const side of [-1,1]){beam(model,p.bone,[side*.21,.5,1.06],[side*.32,.40,1.47],.12,true);}}
      else{body(model,shell,[0,.40,0],[.63,.57,.87]);rock(model,glow,[0,.64,-.09],[.46,.38,.59]);body(model,shell,[0,.31,.52],[.34,.3,.38]);for(const side of [-1,1]){beam(model,glow,[side*.12,.42,.64],[side*.28,.71,1.01],.045,true);}}
      for(let i=0;i<6;i++){const side=i%2?1:-1,leg=group(model,[side*(predator?.29:.23),predator?.58:.3,(Math.floor(i/2)-1)*(predator?.44:.26)]);beam(leg,predator?crawlerSkin:shell,[0,0,0],[side*(predator?.37:.25),-.15,0],predator?.12:.08);beam(leg,predator?crawlerPlate:shell,[side*(predator?.37:.25),-.15,0],[side*(predator?.47:.31),predator?-.55:-.29,.1],predator?.10:.06);legs.push(leg);}
      root.visible=false;root.rotation.y=r(0,PI*2);const maxHp=predator?54:16;animals.push({id:animals.length,cavern:cavern.id,type,name:predator?'盲穴爪兽':'荧甲虫',root,model,legs,home:cell.id,target:cell.id,route:[],hp:maxHp,maxHp,alive:true,looted:false,state:'roaming',timer:r(1,4),hunger:predator?r(24,42):0,phase:r(0,PI*2),attackDelay:0,attackVictim:null});}
    let legacyNaturalOreCount=0;function populateRoom(cavern,legacy=false){const shuffled=[...cavern.cells].sort((a,b)=>a.id-b.id),roomCenter=shuffled.find(cell=>cell.id===cavern.center)||shuffled[0];
      const pockets=[roomCenter,shuffled[Math.floor(shuffled.length*.22)],shuffled[Math.floor(shuffled.length*.78)]];
      for(let i=0;i<pockets.length;i++){const cell=pockets[i],{cx,cz}=cellBounds(cell.id),type=i===1?'amethyst':'silver',ore=addOre(cx+(i===0?.35:-.25),cz+(i===2?.28:0),type,baseHeight(cx,cz)-cell.floor-.12);ore.cavern=cavern.id;ore.visual.position.y=cell.floor+.18;ore.y=cell.floor+.18;if(legacy)legacyNaturalOreCount=ore.id+1;}
      for(let i=0;i<shuffled.length;i+=5){const cell=shuffled[i],{cx,cz}=cellBounds(cell.id),a=r(0,PI*2),x=cx+Math.sin(a)*.7,z=cz+Math.cos(a)*.7;const tip=cell.floor+r(.35,.75);beam(cavern.decorations,cavern.kind===1?fungus:p.lightRock,[x,cell.floor,z],[x+.06,tip,z],.18,true);if(cavern.kind===1)rock(cavern.decorations,fungus,[x+.06,tip,z],[.46,.24,.39]);const ceiling=cell.floor+cell.ceilingHeight;beam(cavern.decorations,p.rock,[cx-.55,ceiling,cz+.36],[cx-.48,ceiling-r(.4,.8),cz+.38],.37,true);}
      cavern.decorations.visible=false;makeAnimal(cavern,shuffled[Math.floor(shuffled.length*.25)],'beetle');makeAnimal(cavern,shuffled[Math.floor(shuffled.length*.7)],'beetle');makeAnimal(cavern,shuffled[Math.floor(shuffled.length*.48)],cavern.kind===1?'beetle':'crawler');
    }
    for(const cavern of caverns)populateRoom(cavern,true);const legacyCavernCount=caverns.length,legacyAnimalCount=animals.length,deepRng=rand((worldSeed??19341)^0x71ab47c3),deepR=(a,b)=>mix(a,b,deepRng());
    // 在未占用的地下柱区域额外生成较深洞室；原有浅层洞室与矿物、生物编号保持不变。
    for(const [i,depth] of (terrainVersion>=6?[22,36,64,43,58,88,16,25,32,46,67,78]:[22,36,64,43,58,88]).entries()){let room=null;for(let attempt=0;attempt<24&&!room;attempt++){const vein=veins[(i*3+attempt+2)%veins.length];if(!vein)break;room=tryRoom(vein,deepR(0,PI*2),deepR(11,27),depth,i%3,deepR);}if(room){caverns.push(room);installNaturalLayout([room]);populateRoom(room);}}
    const waterMaterial=new T.MeshStandardMaterial({color:0x246e91,transparent:true,opacity:.72,roughness:.19,metalness:.2,side:T.DoubleSide}),lavaMaterial=new T.MeshStandardMaterial({color:0xe86d29,emissive:0xff4b00,emissiveIntensity:1.4,roughness:.54,side:T.DoubleSide}),poolGeometry=new T.PlaneGeometry(2,2),starMaterial=mat(0xb59af0,{emissive:0x533b9c,emissiveIntensity:1.1}),waterGlow=mat(0x61c8d1,{emissive:0x195f77,emissiveIntensity:.8}),magma=mat(0xd6763b,{emissive:0x7a2209,emissiveIntensity:.7});
    function uniqueAnimal(cavern,cell,type){const b=cellBounds(cell.id),offset=type==='fish'?.45:type==='bat'?1.6:.035,root=group(world.world,[b.cx,cell.floor+offset,b.cz]),model=group(root),legs=[];
      if(type==='fish'){body(model,waterGlow,[0,.06,0],[.42,.35,1.1]);const tail=group(model,[0,.05,-.58]);shape(tail,geo.wedge,waterGlow,[0,0,-.23],[.44,.16,.55],[PI/2,0,0]);legs.push(tail);for(const side of [-1,1])shape(model,geo.wedge,p.bone,[side*.26,.02,.12],[.37,.1,.43],[0,0,side*PI/2]);}
      else if(type==='bat'){body(model,starMaterial,[0,0,0],[.35,.38,.52]);for(const side of [-1,1]){const wing=group(model,[side*.17,0,0]);shape(wing,geo.wedge,starMaterial,[side*.41,-.035,-.1],[.95,.08,.65],[0,0,side*PI/2]);legs.push(wing);}rock(model,p.bone,[0,.26,.18],[.27,.24,.21]);}
      else{body(model,magma,[0,.45,0],[.68,.58,1.26]);body(model,p.armor,[0,.4,.76],[.56,.43,.62]);for(let i=0;i<4;i++){const side=i%2?1:-1,leg=group(model,[side*.24,.36,i<2?.38:-.43]);beam(leg,magma,[0,0,0],[side*.38,-.28,.04],.12);legs.push(leg);}beam(model,magma,[0,.42,-.62],[0,.26,-1.16],.31,true);for(let i=0;i<4;i++)rock(model,magma,[0,.77,-.48+i*.27],[.23,.22,.26]);}
      root.visible=false;root.rotation.y=deepR(0,PI*2);const predator=type==='lavaLizard',maxHp=predator?66:type==='fish'?18:22;animals.push({id:animals.length,cavern:cavern.id,type,name:{fish:'盲鳍鱼',bat:'晶翼蝠',lavaLizard:'熔脊蜥'}[type],root,model,legs,home:cell.id,target:cell.id,route:[],hp:maxHp,maxHp,alive:true,looted:false,state:'roaming',timer:deepR(1,4),hunger:predator?deepR(24,42):0,phase:deepR(0,PI*2),attackDelay:0,attackVictim:null,offset});}
    function populateBiome(cavern){const center=cellBounds(cavern.center),ordered=[...cavern.cells].sort((a,b)=>distance(cellBounds(a.id),center)-distance(cellBounds(b.id),center));
      if(cavern.kind===1||cavern.kind===2){const fluid=cavern.kind===1?'water':'lava',count=Math.min(9,Math.max(4,Math.floor(ordered.length*.24)));for(const cell of ordered.slice(0,count)){cell.fluid=fluid;const actual=layersAt(cell.id).find(c=>c.natural===cavern.id);if(actual)actual.fluid=fluid;const {cx,cz}=cellBounds(cell.id),y=cell.floor+(fluid==='water'?.72:.12);const pool=group(cavern.decorations);(cavern.fluids??=[]).push({id:cell.id,fluid,visual:pool});shape(pool,poolGeometry,fluid==='water'?waterMaterial:lavaMaterial,[cx,y,cz],[1,1,1],[-PI/2,0,0],false);if(fluid==='water')shape(pool,geo.box,waterGlow,[cx+.25,y+.01,cz-.23],[.76,.018,.026],[0,deepR(0,PI),0],false);}}
      else for(const cell of ordered.filter((_,i)=>i%5===2)){const {cx,cz}=cellBounds(cell.id);for(let i=0;i<3;i++)shape(cavern.decorations,geo.wedge,starMaterial,[cx+(i-1)*.37,cell.floor+.45+i*.13,cz-.27],[.45,.9+i*.25,.45],[.15*i,i*.7,.23],true);}
      const dry=ordered.filter(cell=>!cell.fluid),pockets=[dry[Math.floor(dry.length*.45)]||ordered[0],dry[Math.floor(dry.length*.85)]||ordered[1]];for(let i=0;i<pockets.length;i++){const cell=pockets[i],{cx,cz}=cellBounds(cell.id),type=cavern.kind===0?'starCrystal':cavern.kind===1?'aquamarine':i?'firestone':'obsidian',ore=addOre(cx-.26,cz+.32,type,baseHeight(cx,cz)-cell.floor-.18);ore.cavern=cavern.id;ore.y=cell.floor+.18;ore.visual.position.y=ore.y;}
      if(cavern.kind===1){const pool=ordered.filter(cell=>cell.fluid==='water');uniqueAnimal(cavern,pool[0],'fish');uniqueAnimal(cavern,pool[Math.min(2,pool.length-1)],'fish');}
      else uniqueAnimal(cavern,dry[Math.floor(dry.length*.45)]||ordered[0],cavern.kind===2?'lavaLizard':'bat');cavern.decorations.visible=false;
    }
    for(const cavern of caverns)populateBiome(cavern);
    const legacyBiomeCavernCount=caverns.length,legacyBiomeAnimalCount=animals.length;
    // 保存旧群系版本的全部资源编号，再在原有洞室下方生成同列多层洞穴。
    const legacyBiomeOreCount=addOre.count();
    const stackRng=rand((worldSeed??19341)^0x4b3c8521),stackR=(a,b)=>mix(a,b,stackRng());
    for(const anchor of caverns.slice(0,3)){const center=cellBounds(anchor.center),vein=veins[anchor.sourceVein];for(const [index,depth] of [26,53,82].entries()){const room=tryRoom(vein,0,0,depth,(anchor.kind+index+1)%3,stackR,center);if(!room)continue;room.stack=anchor.id;caverns.push(room);installNaturalLayout([room]);populateRoom(room);populateBiome(room);}}
    // 追加各洞穴群系的专属动物，保留过去所有洞穴动物的编号及随机序列。
    const legacyExpandedAnimalCount=animals.length,faunaR=rand((worldSeed??19341)^0x375cadcd);
    const extraTypes={crystalScorpion:{name:'晶砂蝎',hp:42,predator:true,material:starMaterial},crystalSnail:{name:'紫晶螺',hp:21,material:starMaterial},caveCrab:{name:'幽蓝洞蟹',hp:39,predator:true,material:waterGlow},caveEel:{name:'盲纹鳗',hp:32,predator:true,material:waterGlow,offset:.39},ashBeetle:{name:'余烬甲虫',hp:27,material:magma},fireSalamander:{name:'焰纹螈',hp:51,predator:true,material:magma}};
    function appendCaveAnimal(cavern,cell,type){const def=extraTypes[type],{cx,cz}=cellBounds(cell.id),offset=def.offset??.035,root=group(world.world,[cx,cell.floor+offset,cz]),model=group(root),legs=[],color=def.material;
      if(type==='crystalScorpion'||type==='caveCrab'){body(model,color,[0,.36,0],[.85,.55,.97]);rock(model,p.armor,[0,.53,-.12],[.76,.24,.70]);for(const side of [-1,1]){for(let i=0;i<3;i++){const leg=group(model,[side*.30,.31,-.35+i*.3]);beam(leg,color,[0,0,0],[side*.45,-.25,.09],.09);legs.push(leg);}beam(model,color,[side*.25,.36,.31],[side*.50,.35,.69],.13);rock(model,color,[side*.51,.36,.80],[.39,.28,.43]);beam(model,p.bone,[side*.54,.36,.91],[side*.44,.36,1.13],.11,true);}if(type==='crystalScorpion'){beam(model,color,[0,.35,-.47],[0,.65,-.9],.23);beam(model,color,[0,.65,-.9],[0,.92,-.57],.19);beam(model,p.bone,[0,.92,-.57],[0,.77,-.36],.13,true);}}
      else if(type==='crystalSnail'){body(model,p.underhide,[0,.19,.06],[.49,.34,1.08]);rock(model,color,[0,.60,-.14],[.76,.78,.85]);for(let i=0;i<3;i++)rock(model,i%2?color:p.bone,[(i-1)*.20,.78,-.12],[.27,.34,.29]);for(const side of [-1,1])beam(model,color,[side*.11,.31,.39],[side*.23,.56,.67],.055,true);}
      else if(type==='caveEel'){for(let i=0;i<5;i++)body(model,i%2?color:p.armor,[Math.sin(i*.65)*.08,0,.36-i*.27],[.33-i*.032,.31-i*.025,.48]);body(model,color,[0,.04,.62],[.38,.36,.47]);const tail=group(model,[0,0,-.69]);beam(tail,color,[0,0,0],[0,0,-.53],.23,true);legs.push(tail);}
      else if(type==='ashBeetle'){body(model,p.armor,[0,.35,.03],[.65,.56,.90]);for(const side of [-1,1]){rock(model,color,[side*.20,.57,-.10],[.37,.28,.72]);for(let i=0;i<3;i++){const leg=group(model,[side*.26,.26,-.29+i*.23]);beam(leg,p.armor,[0,0,0],[side*.34,-.24,.02],.08);legs.push(leg);}beam(model,color,[side*.12,.32,.45],[side*.21,.66,.72],.06,true);}}
      else{body(model,color,[0,.30,-.04],[.49,.45,1.05]);body(model,p.armor,[0,.27,.54],[.57,.35,.55]);for(const side of [-1,1])for(const z of [-.39,.32]){const leg=group(model,[side*.21,.27,z]);beam(leg,color,[0,0,0],[side*.39,-.20,.05],.13);legs.push(leg);}beam(model,color,[0,.29,-.53],[.12,.20,-1.1],.30,true);for(const z of [-.34,-.03,.29])rock(model,p.ember,[0,.55,z],[.23,.23,.28]);}
      root.visible=false;root.rotation.y=faunaR()*PI*2;animals.push({id:animals.length,cavern:cavern.id,type,name:def.name,root,model,legs,home:cell.id,target:cell.id,route:[],hp:def.hp,maxHp:def.hp,alive:true,looted:false,state:'roaming',timer:1+faunaR()*3,hunger:def.predator?28+faunaR()*14:0,phase:faunaR()*2*PI,attackDelay:0,attackVictim:null,offset});}
    for(const cavern of caverns){const dry=cavern.cells.filter(c=>!c.fluid),water=cavern.cells.filter(c=>c.fluid==='water'),lava=cavern.cells.filter(c=>c.fluid==='lava'),pick=(list,f)=>list[Math.min(list.length-1,Math.floor(list.length*f))]||cavern.cells[0];if(cavern.kind===0){appendCaveAnimal(cavern,pick(dry,.3),'crystalScorpion');appendCaveAnimal(cavern,pick(dry,.78),'crystalSnail');}else if(cavern.kind===1){appendCaveAnimal(cavern,pick(dry,.62),'caveCrab');appendCaveAnimal(cavern,pick(water,.65),'caveEel');}else{appendCaveAnimal(cavern,pick(dry,.76),'ashBeetle');appendCaveAnimal(cavern,pick(lava,.5),'fireSalamander');}}
    function extendCavern(vein,chunk,random){
      const area=chunkArea(chunk),x=area.x+area.w/2,z=area.z+area.h/2;
      const kind=Math.floor(random()*3),depth=14+Math.floor(random()*13),local=(a,b)=>mix(a,b,random());
      const room=tryRoom(vein,0,0,depth,kind,local,{cx:x,cz:z});
      if(!room)return;
      caverns.push(room);installNaturalLayout([room]);populateRoom(room);populateBiome(room);
      const dry=room.cells.filter(c=>!c.fluid),sea=room.cells.filter(c=>c.fluid==='water'),land=dry[Math.floor(dry.length*.45)]||room.cells[0];
      for(const type of [['crystalScorpion','crystalSnail'],['caveCrab','caveEel'],['ashBeetle','fireSalamander']][kind])appendCaveAnimal(room,type==='caveEel'&&sea.length?sea[0]:land,type);
    }
    // 大洞室在已有矿脉、洞层及科技矿物之后追加。多叶空腔与狭窄连接段共用真实碰撞网格。
    function expandMegaCaves(){
      const random=rand((worldSeed??19341)^0x6e17a5bf),randomRange=(a,b)=>mix(a,b,random()),occupied=new Map();
      for(const cave of caverns)for(const cell of cave.cells){let column=occupied.get(cell.id);if(!column)occupied.set(cell.id,column=[]);column.push(cell);}
      const fungusCap=mat(0x459b75,{emissive:0x24735a,emissiveIntensity:.75}),fungusStem=mat(0x859e74),calcite=mat(0xc0ab87,{roughness:.88}),wetStone=mat(0x344b4a,{roughness:.37}),bloom=mat(0x78eac3,{emissive:0x36b495,emissiveIntensity:1.25});
      const darkPool=new T.MeshStandardMaterial({color:0x193d49,roughness:.22,metalness:.25,transparent:true,opacity:.8,side:T.DoubleSide});
      const species={
        lanternMoth:{name:'灯蛾',hp:17,form:'moth',color:0x75e5ba,offset:1.7,loot:['batMembrane','晶翼膜']},
        sporeSlug:{name:'孢子蛞蝓',hp:26,form:'slug',color:0xa2c15d,loot:['glowShell','荧甲']},
        fungalStalker:{name:'菌林猎蛛',hp:76,form:'stalker',color:0x385d47,predator:true,damage:19,loot:['caveClaw','洞爪']},
        limestoneSpider:{name:'石笋蛛',hp:63,form:'spider',color:0xb2a18a,predator:true,damage:17,loot:['caveClaw','洞爪']},
        stonePillbug:{name:'岩壳潮虫',hp:40,form:'pillbug',color:0x8a887b,loot:['glowShell','荧甲']},
        stalactiteBat:{name:'石钟蝠',hp:24,form:'bat',color:0x5b4e57,offset:2.1,loot:['batMembrane','晶翼膜']},
        gloomAxolotl:{name:'幽光洞螈',hp:30,form:'axolotl',color:0x74bbc4,offset:.40,loot:['fishScale','盲鱼鳞']},
        marshLeech:{name:'黑水蛭',hp:43,form:'leech',color:0x342e46,predator:true,damage:12,offset:.30,loot:['fishScale','盲鱼鳞']},
        blindCaiman:{name:'盲沼鳄',hp:92,form:'caiman',color:0x53666a,predator:true,damage:23,loot:['caveClaw','洞爪']}
      };
      const speciesMaterials=new Map();for(const [type,def] of Object.entries(species))speciesMaterials.set(type,mat(def.color,{roughness:.78,...(['moth','axolotl'].includes(def.form)?{emissive:def.color,emissiveIntensity:.24}:{})}));
      function generateRoom(kind,depth,themeIndex){
        const direction=randomRange(0,PI*2);
        for(let attempt=0;attempt<56;attempt++){
          const anchor=veins[(themeIndex*6+attempt)%Math.max(1,veins.length)]||{x:camp.x,z:camp.z},angle=direction+attempt*2.399963;
          const x=clamp(anchor.x+Math.cos(angle)*randomRange(17,42),-140,140),z=clamp(anchor.z+Math.sin(angle)*randomRange(17,42),-140,140),center=cellCoordinates(x,z);if(!center)continue;
          if(distance({x,z},camp)<30||caverns.some(c=>c.mega&&distance(cellBounds(c.center),{x,z})<32))continue;
          const floor=Math.round((baseHeight(x,z)-depth)*4)/4,yaw=randomRange(0,PI),cos=Math.cos(yaw),sin=Math.sin(yaw),cells=new Map(),scale=attempt<38?1:.84;
          for(let dz=-14;dz<=14;dz++)for(let dx=-14;dx<=14;dx++){
            const ix=center.ix+dx,iz=center.iz+dz;if(ix<4||iz<4||ix>=CELL_SIZE-4||iz>=CELL_SIZE-4)continue;
            const localX=(dx*cos+dz*sin)/scale,localZ=(-dx*sin+dz*cos)/scale;
            const rad=Math.min((localX/6.7)**2+(localZ/5.1)**2,((localX+6.6)/5.5)**2+((localZ+1.6)/4.2)**2,((localX-7.0)/5.1)**2+((localZ-1.5)/4.8)**2);
            const id=iz*CELL_SIZE+ix,b=cellBounds(id);if(rad>1+(noise(b.cx*.18+kind*11,b.cz*.18+17)-.5)*.54)continue;
            const surfaces=cellCorners(id).map(([wx,wz])=>baseHeight(wx,wz)),ceiling=Math.floor(Math.min(4.8+Math.max(0,1-rad)*4.9,Math.min(...surfaces)-floor-2)*4)/4;
            if(ceiling<4.1||Math.max(...surfaces)-floor>MAX_DIG_DEPTH-1||(occupied.get(id)||[]).some(c=>floor<cellTop(c)+1.75&&floor+ceiling+1.75>c.floor))continue;
            cells.set(id,{id,floor,ceilingHeight:ceiling});
          }
          if(!cells.has(center.id))continue;
          const connected=[center.id],seen=new Set(connected);for(let i=0;i<connected.length;i++)for(const id of neighborIds(connected[i]))if(cells.has(id)&&!seen.has(id)){seen.add(id);connected.push(id);}
          if(connected.length<125)continue;
          const room={id:caverns.length,name:caveBiomes[kind].name,kind,mega:true,center:center.id,sourceVein:anchor.id??0,floor,cells:connected.map(id=>cells.get(id)),discovered:false,decorations:group(world.world)};
          room.decorations.userData.chunkChildren=true;for(const cell of room.cells){let column=occupied.get(cell.id);if(!column)occupied.set(cell.id,column=[]);column.push(cell);}return room;
        }
        return null;
      }
      function animal(room,cell,type){
        const def=species[type],b=cellBounds(cell.id),offset=def.offset??.035,root=group(world.world,[b.cx,cell.floor+offset,b.cz]),model=group(root),legs=[],m=speciesMaterials.get(type),form=def.form;
        const limb=(side,x,y,z,reaching=.37,length=.40)=>{const leg=group(model,[side*x,y,z]);beam(leg,m,[0,0,0],[side*reaching,-.12,-.02],.075);beam(leg,p.armor,[side*reaching,-.12,-.02],[side*(reaching+.15),-length,.08],.055,true);legs.push(leg);};
        if(form==='moth'||form==='bat'){
          body(model,m,[0,0,.04],[.27,.28,.65]);rock(model,p.armor,[0,0,.43],[.28,.24,.32]);
          for(const side of [-1,1]){const wing=group(model,[side*.11,0,-.08]);shape(wing,geo.wedge,m,[side*.48,0,0],[1.03,.07,.68],[0,side*.12,side*PI/2]);shape(wing,geo.wedge,form==='moth'?bloom:p.underhide,[side*.30,-.035,-.22],[.55,.045,.45],[0,-side*.28,side*PI/2]);legs.push(wing);if(form==='moth')beam(model,m,[side*.08,.02,.46],[side*.22,.18,.78],.035,true);}
        }else if(form==='slug'||form==='pillbug'||form==='leech'){
          const length=form==='leech'?1.2:1.02,segments=form==='pillbug'?7:5;
          for(let i=0;i<segments;i++){const f=i/(segments-1),z=length*.5-length*f;body(model,i%2&&form==='pillbug'?p.armor:m,[Math.sin(f*PI)*.095,form==='leech'?0:.18,z],[.46-f*.17,.36-f*.08,.46]);if(form==='pillbug'){rock(model,p.armor,[0,.36,z],[.47,.19,.35]);for(const side of [-1,1])limb(side,.17,.13,z,.22,.12);}}
          if(form==='slug'){for(const side of [-1,1])beam(model,m,[side*.09,.29,.49],[side*.24,.64,.63],.045,true);}
          if(form==='leech'){const tail=group(model,[0,0,-.60]);beam(tail,m,[0,0,0],[.1,0,-.5],.19,true);legs.push(tail);}
        }else if(form==='spider'||form==='stalker'){
          const large=form==='stalker';body(model,m,[0,.49,-.24],[large?.94:.67,large?.69:.52,large?1.07:.83]);body(model,p.armor,[0,.46,.42],[.53,.42,.61]);
          for(const side of [-1,1]){for(let i=0;i<4;i++)limb(side,.24,.45,-.44+i*.26,large?.55:.43,.43);beam(model,m,[side*.13,.43,.57],[side*.27,.27,.90],.11,true);}
          if(large)for(const z of [-.55,-.21,.08])shape(model,geo.cone,fungusCap,[0,.91,z],[.27,.35,.28],[0,0,0],true);
        }else{
          const large=form==='caiman';body(model,m,[0,large?.48:0,-.14],[large?.83:.46,large?.57:.28,large?1.38:1.04]);body(model,m,[0,large?.38:0,.66],[large?.61:.43,large?.38:.26,large?.86:.46]);
          for(const side of [-1,1]){for(const z of [-.46,.35])limb(side,large?.30:.18,large?.36:0,z,.34,large?.30:.10);if(!large)for(let i=0;i<3;i++)beam(model,bloom,[side*.15,.04,.44-i*.09],[side*.37,.16,.56-i*.16],.035,true);else beam(model,p.bone,[side*.24,.32,.76],[side*.24,.23,1.02],.09,true);}
          const tail=group(model,[0,large?.35:0,-.68]);beam(tail,m,[0,0,0],[.07,-.07,large?-1.1:-.62],large?.36:.19,true);legs.push(tail);
        }
        root.visible=false;root.rotation.y=random()*PI*2;animals.push({id:animals.length,cavern:room.id,type,name:def.name,mega:true,predator:Boolean(def.predator),damage:def.damage,loot:def.loot,motion:form==='moth'||form==='bat'?'fly':['axolotl','leech'].includes(form)?'swim':'walk',root,model,legs,home:cell.id,target:cell.id,route:[],hp:def.hp,maxHp:def.hp,alive:true,looted:false,state:'roaming',timer:randomRange(1,4),hunger:def.predator?randomRange(26,45):0,phase:random()*PI*2,attackDelay:0,attackVictim:null,offset});
      }
      function populateMega(room){
        const center=cellBounds(room.center),ordered=[...room.cells].sort((a,b)=>Math.hypot(a.id%CELL_SIZE-room.center%CELL_SIZE,Math.floor(a.id/CELL_SIZE)-Math.floor(room.center/CELL_SIZE))-Math.hypot(b.id%CELL_SIZE-room.center%CELL_SIZE,Math.floor(b.id/CELL_SIZE)-Math.floor(room.center/CELL_SIZE)));
        if(room.kind===5){
          const bank=ordered[Math.floor(ordered.length*.53)],at=cellBounds(bank.id),pool=room.cells.slice().sort((a,b)=>distance(cellBounds(a.id),at)-distance(cellBounds(b.id),at)).slice(0,Math.floor(room.cells.length*.22));
          for(const cell of pool)cell.fluid='water';
        }
        installNaturalLayout([room]);const dry=room.cells.filter(c=>!c.fluid),water=room.cells.filter(c=>c.fluid==='water');
        for(const cell of water){const b=cellBounds(cell.id),pool=group(room.decorations,[b.cx,cell.floor+.68,b.cz]);(room.fluids??=[]).push({id:cell.id,fluid:'water',visual:pool});shape(pool,poolGeometry,darkPool,[0,0,0],[1,1,1],[-PI/2,0,0],false);}
        for(const [i,cell] of dry.entries()){if(i%6!==2)continue;const b=cellBounds(cell.id),g=group(room.decorations,[b.cx,cell.floor,b.cz]),jitter=randomRange(-.35,.35);
          if(room.kind===3){const h=randomRange(1.1,2.9);beam(g,fungusStem,[jitter,0,0],[0,h,0],randomRange(.12,.24));body(g,fungusCap,[0,h,0],[randomRange(.65,1.2),.28,randomRange(.65,1.2)]);for(const side of [-1,1])rock(g,bloom,[side*.28,h-.11,.15],[.19,.10,.21]);}
          else if(room.kind===4){const h=randomRange(.9,Math.min(cell.ceilingHeight-.8,3.8));beam(g,calcite,[jitter,0,.2],[0,h,-.1],randomRange(.28,.60),true);beam(g,calcite,[-.5,cell.ceilingHeight,.5],[-.4,cell.ceilingHeight-h*.63,.4],.38,true);}
          else{rock(g,wetStone,[0,.18,0],[.69,.36,.76]);for(let j=0;j<3;j++){const a=j*PI*2/3;beam(g,bloom,[Math.cos(a)*.28,.15,Math.sin(a)*.28],[Math.cos(a)*.44,randomRange(.43,.91),Math.sin(a)*.44],.07,true);}}
        }
        const types=room.kind===3?['amethyst','silver','coal','starCrystal']:room.kind===4?['iron','silver','crystal','amethyst']:['aquamarine','silver','crystal','aquamarine'];
        for(let i=0;i<10;i++){const cell=dry[Math.floor((i+.5)*dry.length/10)],b=cellBounds(cell.id),ore=addOre(b.cx+.23,b.cz-.28,types[i%types.length],baseHeight(b.cx,b.cz)-cell.floor-.18);ore.cavern=room.id;ore.y=cell.floor+.18;ore.visual.position.y=ore.y;}
        for(const [i,type] of caveSpeciesGroups[room.kind].entries()){const spots=['gloomAxolotl','marshLeech'].includes(type)?water:dry;for(const f of [.18+i*.11,.64+i*.08])if(spots.length)animal(room,spots[Math.floor((spots.length-1)*f)],type);}
        room.decorations.visible=false;
      }
      for(const [i,depth] of [32,57,84].entries()){const room=generateRoom(i+3,depth,i);if(room){caverns.push(room);populateMega(room);}}
    }
    return {caverns,animals,legacyCavernCount,legacyAnimalCount,legacyNaturalOreCount,legacyBiomeCavernCount,legacyBiomeAnimalCount,legacyBiomeOreCount,legacyExpandedAnimalCount,extendCavern,expandMegaCaves};
  }
  const caveKnown=(world,cell)=>cell?.natural===undefined||Boolean(world.mining.caverns[cell.natural]?.discovered);
  const connectedCells=(a,b)=>Boolean(a&&b&&Math.abs(a.floor-b.floor)<1.05);
  function* miningOres(world){yield* world.mining.ores;yield* world.mining.cavernOres;for(const chunk of world.stream.active.values())yield* chunk.survey?.ores||[];}
  function* miningVeins(world){yield* world.mining.veins;for(const chunk of world.stream.active.values())yield* chunk.survey?.veins||[];}
  function rememberSurveyOres(world,ores){for(const ore of ores)if(ore.hits||ore.mined)world.mining.surveyStates.set(ore.id,{hits:ore.hits,mined:ore.mined});}

  // 浅穴沿自然升高的山坡延伸，入口与脚下地面相接，最里面保留完整覆土。
  function surveyCave(world,chunk,starts){
    const {gx,gz,w,h}=chunk.bounds,columns=new Map();
    function column(ix,iz){
      if(ix<=gx||iz<=gz||ix>=gx+w-1||iz>=gz+h-1)return null;
      const id=iz*CELL_SIZE+ix;
      if(!columns.has(id)){
        const {cx,cz}=cellBounds(id),corners=cellCorners(id).map(([x,z])=>naturalHeight(x,z));
        const low=Math.min(...corners),high=Math.max(...corners);
        const clear=world.mining.surveyReservations.every(site=>Math.hypot(cx-site.x,cz-site.z)>6);
        columns.set(id,low>3&&!protectedGround(cx,cz)&&clear?{id,low,high,corners}:null);
      }
      return columns.get(id);
    }
    for(const {x,z} of starts){
      const {ix,iz}=cellCoordinates(x,z);
      for(const [dx,dz,edge] of [[1,0,[0,3]],[-1,0,[1,2]],[0,1,[0,1]],[0,-1,[2,3]]]){
        const entrance=column(ix,iz);
        if(!entrance)continue;
        const floor=Math.round((entrance.corners[edge[0]]+entrance.corners[edge[1]])*2)/4;
        if(entrance.high>=floor+TUNNEL_HEIGHT+.45||entrance.low<floor-.7)continue;
        const passage=[];
        for(let i=0;i<=7;i++){
          const c=column(ix+dx*i,iz+dz*i),step=floor-i*.55;
          if(!c||c.low<step-.5||step<1.8)break;
          passage.push({id:c.id,floor:step,survey:chunk.id});
          if(i<3||c.low<=step+TUNNEL_HEIGHT+.65)continue;
          const walls=[column(ix+dx*i+dz,iz+dz*i+dx),column(ix+dx*i-dz,iz+dz*i-dx)];
          const sideRooms=walls.filter(side=>side&&side.low>step+TUNNEL_HEIGHT+.65);
          for(const side of sideRooms)passage.push({id:side.id,floor:step,survey:chunk.id});
          return {cells:passage,entrance:entrance.id,room:c.id,floor,roomFloor:step,dx,dz};
        }
      }
    }
    return null;
  }
  function installSurveyCave(world,chunk){
    const cave=chunk.survey?.cave;
    if(!cave)return;
    const {cells,guide}=cave,mining=world.mining;
    // 旧存档的通道与原有天然洞层优先，不覆盖已探索的地下空间。
    cave.installed=cells.every(cell=>!verticalConflict(cell.id,cell.floor));
    guide.visible=cave.installed;
    if(!cave.installed)return;
    for(const cell of cells){
      addCell(cell.id,cell);
      const corners=cellCorners(cell.id).map(([x,z])=>terrainHeight(x,z));
      updateCaveOpening(cell,Math.min(...corners),Math.max(...corners));
      if(cell.openTop)mining.openCells.add(cell.id);
      else if(cell.partialTop)mining.partialCells.add(cell.id);
    }
  }
  function loadSurvey(world,chunk){
    const {gx,gz,w,h}=chunk.bounds,random=regionRandom(chunk.id,0x207ace41),candidates=[];
    chunk.survey={ores:[],veins:[],cave:null};
    for(let iz=2;iz<h-2;iz+=3)for(let ix=2;ix<w-2;ix+=3){
      const [x,z]=gridWorld(gridIndex(gx+ix,gz+iz)),y=baseHeight(x,z);
      if(y>2&&!protectedGround(x,z)&&world.mining.surveyReservations.every(site=>Math.hypot(x-site.x,z-site.z)>6))candidates.push({x,z,y,order:random()});
    }
    if(!candidates.length)return;
    candidates.sort((a,b)=>a.order-b.order);
    const {mining}=world,survey=chunk.survey,first=chunk.id*16;
    function deposit(point,type,depth,index,vein=null){
      const id=-(first+index+1);
      const ore=mining.addOre(point.x,point.z,type,depth,vein,{root:chunk.root,id});
      Object.assign(ore,mining.surveyStates.get(id));
      survey.ores.push(ore);
      return ore;
    }
    const nearest=candidates.reduce((a,b)=>distance(b,camp)<distance(a,camp)?b:a);
    const relief=Math.max(...candidates.map(point=>point.y))-Math.min(...candidates.map(point=>point.y));
    const mountain=candidates.length>=3&&(relief>=8||candidates.some(({x,z,y})=>y>=23||['rock','alpine','volcano'].includes(generationBiomeAt(x,z))));
    // 营地附近优先摆在平缓地面，普通陆地区块也能找到裸露煤块。
    const nearCamp=distance(nearest,camp)<39;
    const coal=nearCamp?nearest:candidates[0];
    deposit(coal,'coal',.21,12);
    if(mountain||terrainVersion>=6){
      const sites=candidates.filter(point=>point!==coal).sort((a,b)=>a.y-b.y);
      sites.push(coal);
      const count=Math.min(sites.length,mountain?(random()<.5?2:3):nearCamp?2:1),used=[];
      for(let slot=0;slot<count;slot++){
        const point=sites.find(point=>used.every(other=>distance(point,other)>=8))||sites[0];
        sites.splice(sites.indexOf(point),1);used.push(point);
        const types=slot===2?['iron','crystal','sulfur']:['copper','iron','crystal'];
        const vein=mining.surveyVein(chunk.root,-(first+slot+1),point.x,point.z,types);
        const depths=slot===2?[3.2,6.8,10.8]:[terrainVersion>=6?.42:1.45,3.65,7.2];
        for(let i=0;i<types.length;i++)deposit(point,types[i],depths[i],slot*4+i,vein);
        const extra=['tin','gold','fluorite'][slot];
        deposit(point,extra,[3.05,17+point.order*7,8.8][slot],slot*4+3,vein);
        survey.veins.push(vein);
      }
    }
    const cave=(terrainVersion>=6||mountain||nearCamp||relief>=4&&random()<.35)?surveyCave(world,chunk,candidates.filter(point=>point!==coal)):null;
    if(cave){
      const entrance=cellBounds(cave.entrance),guide=group(chunk.root,[entrance.cx,cave.floor,entrance.cz]);
      guide.rotation.y=Math.atan2(cave.dx,cave.dz);
      for(const side of [-1,1])rock(guide,p.rock,[side*1.03,.5,.05],[.43,1.25,.6],[.13,side*.3,side*.24]);
      const room=cellBounds(cave.room),point={x:room.cx,z:room.cz};
      cave.guide=guide;
      survey.cave=cave;
      installSurveyCave(world,chunk);
      cave.ore=deposit(point,'coal',baseHeight(point.x,point.z)-cave.roomFloor,13);
      cave.ore.surveyCave=cave;
    }
    for(const vein of survey.veins)refreshVein(vein);
    for(const ore of survey.ores)refreshOre(world,ore);
  }
  function unloadSurvey(world,chunk){
    rememberSurveyOres(world,chunk.survey?.ores||[]);
    for(const cell of chunk.survey?.cave?.cells||[]){
      const layers=layersAt(cell.id);
      if(!layers.includes(cell))continue;
      const remaining=layers.filter(other=>other!==cell);
      if(remaining.length)tunnelCells.set(cell.id,remaining);
      else tunnelCells.delete(cell.id);
      if(!remaining.some(other=>other.openTop))world.mining.openCells.delete(cell.id);
      if(!remaining.some(other=>other.partialTop))world.mining.partialCells.delete(cell.id);
    }
  }
  function discoverCaverns(world){let changed=true;while(changed){changed=false;for(const cavern of world.mining.caverns){if(cavern.discovered)continue;const open=cavern.cells.some(record=>{const column=layersAt(record.id),cell=column.find(c=>c.natural===cavern.id);if(!cell)return column.some(c=>c.natural===undefined&&Math.abs(c.floor-record.floor)<1.05);return cell.openTop||cell.partialTop||cell.eroded||rangesAt(record.id).some(range=>range.low<cellTop(cell)&&range.high>cell.floor)||neighborIds(record.id).some(id=>layersAt(id).some(other=>connectedCells(cell,other)&&other.natural!==cavern.id&&caveKnown(world,other)));});if(open){cavern.discovered=true;changed=true;}}}for(const cavern of world.mining.caverns){cavern.decorations.visible=cavern.discovered;for(const pool of cavern.fluids||[])pool.visual.visible=layersAt(pool.id).some(c=>c.natural===cavern.id&&!c.eroded&&c.fluid===pool.fluid);}}
  function refreshVein(vein){const floor=height(vein.x,vein.z);vein.marker.position.y=floor;vein.marker.visible=floor>baseHeight(vein.x,vein.z)-.8&&vein.ores.some(ore=>!ore.mined);}
  function refreshOre(world,ore){
    if(ore.mined||ore.surveyCave&&!ore.surveyCave.installed||ore.cavern!==undefined&&!world.mining.caverns[ore.cavern]?.discovered){ore.visual.visible=false;return;}
    ore.visual.visible=height(ore.x,ore.z)<ore.y+.52||[[-.3,-.3],[.3,-.3],[-.3,.3],[.3,.3]].some(([dx,dz])=>{const cell=tunnelAt(ore.x+dx,ore.z+dz,ore.y);return cell&&caveKnown(world,cell)&&ore.y+.6>=cell.floor&&(cell.openTop||ore.y<=cell.floor+cellHeight(cell)+.25);});
  }
  function refreshMining(world){world.mining.highlightRevision=(world.mining.highlightRevision||0)+1;for(const vein of miningVeins(world))refreshVein(vein);for(const ore of miningOres(world))refreshOre(world,ore);}
  function cellCorners(id){const {x,z}=cellBounds(id),s=TERRAIN_STEP;return [[x,z],[x+s,z],[x+s,z+s],[x,z+s]];}
  function updateCaveOpening(cell,surface,highest){const limit=cellTop(cell)+CAVE_OPEN_MARGIN;cell.eroded=highest<cell.floor-.3;cell.openTop=!cell.eroded&&highest<limit;cell.partialTop=!cell.eroded&&!cell.openTop&&surface<limit;}
  function refreshTunnels(world,changed=null){const mining=world.mining,nextOpen=new Set(),nextPartial=new Set(),knownBefore=new Set(mining.caverns.filter(c=>c.discovered).map(c=>c.id));for(const [id,layers] of tunnelCells){const corners=cellCorners(id).map(([x,z])=>terrainHeight(x,z)),surface=Math.min(...corners),highest=Math.max(...corners);for(const cell of layers){updateCaveOpening(cell,surface,highest);if(cell.openTop)nextOpen.add(id);else if(cell.partialTop)nextPartial.add(id);}}discoverCaverns(world);
    const changedOpen=new Set(),previousPartial=mining.partialCells||new Set();for(const id of mining.openCells)if(!nextOpen.has(id))changedOpen.add(cellChunk(id));for(const id of nextOpen)if(!mining.openCells.has(id))changedOpen.add(cellChunk(id));for(const id of previousPartial)if(!nextPartial.has(id))changedOpen.add(cellChunk(id));for(const id of nextPartial)if(!previousPartial.has(id))changedOpen.add(cellChunk(id));mining.openCells=nextOpen;mining.partialCells=nextPartial;const waterDirty=recomputeWater(world);for(const chunk of world.stream.active.values())if(waterDirty.has(chunk.id))refreshWaterChunk(world,chunk);
    // 普通掘进只重建命中和相邻区块；首次挖通天然洞穴时再重建整个新发现的洞室。
    let dirty=null;if(changed?.length){dirty=new Set(changedOpen);for(const index of changed){const [x,z]=gridWorld(index);for(const dx of [-2,2])for(const dz of [-2,2])dirty.add(chunkId(x+dx,z+dz));}
      for(const cavern of mining.caverns)if(cavern.discovered&&!knownBefore.has(cavern.id))for(const cell of cavern.cells){dirty.add(cellChunk(cell.id));for(const id of neighborIds(cell.id))dirty.add(cellChunk(id));}}
    for(const chunk of world.stream.active.values()){if(changedOpen.has(chunk.id))updateChunkTerrain(world,chunk);if(!dirty||dirty.has(chunk.id))refreshCaveChunk(world,chunk);}
  }
  const rockScarTypes={hand:{length:.23,width:.17,depth:.055},pick:{length:.39,width:.14,depth:.17},drill:{length:.26,width:.26,depth:.25},chisel:{length:.42,width:.24,depth:.23}};
  const rockScarKey=(id,side,y)=>`${id}:${side}:${Math.floor(y/2)}`;
  function scarTool(tool){return tool==='hand'?'hand':tool==='electricDrill'||tool==='steamDrill'?'drill':['copperPick','reinforcedPick','bronzePick','diamondPick'].includes(tool)?'chisel':'pick';}
  function recordRockScar(id,side,x,y,z,tool){
    const kind=scarTool(tool),b=cellBounds(id),round=n=>Math.round(n*100)/100;
    x=round(clamp(x,b.x,b.x+TERRAIN_STEP));z=round(clamp(z,b.z,b.z+TERRAIN_STEP));y=round(y);
    const key=rockScarKey(id,side,y),list=rockScars.get(key)||[];
    const near=list.find(s=>s.kind===kind&&Math.hypot(s.x-x,s.y-y,s.z-z)<.10);
    if(near){near.level=Math.min(5,near.level+1);}
    else{const seed=Math.floor(hash(id*11+side,Math.round((x+y*17+z*43)*100)+list.length*971)*2147483647);if(list.length>=4)list.shift();list.push({id,side,x,y,z,kind,seed,level:1});}
    rockScars.set(key,list);
  }
  function captureRockScars(){return [...rockScars.entries()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).flatMap(([,list])=>list.map(mark=>({...mark})));}
  function validRockScars(records){
    if(records===undefined)return true;if(!Array.isArray(records))return false;
    const counts=new Map();
    for(const mark of records){
      if(!mark||!Number.isInteger(mark.id)||mark.id<0||mark.id>=CELL_SIZE*CELL_SIZE||!Number.isInteger(mark.side)||mark.side<0||mark.side>5||!Object.hasOwn(rockScarTypes,mark.kind)||![mark.x,mark.y,mark.z].every(Number.isFinite)||mark.y<Math.min(-130,naturalHeight(mark.x,mark.z)-MAX_DIG_DEPTH-5)||mark.y>160||!Number.isInteger(mark.seed)||mark.seed<0||mark.seed>2147483647||!Number.isInteger(mark.level)||mark.level<1||mark.level>5)return false;
      const b=cellBounds(mark.id);if(mark.x<b.x-.01||mark.x>b.x+2.01||mark.z<b.z-.01||mark.z>b.z+2.01)return false;
      const key=rockScarKey(mark.id,mark.side,mark.y),count=(counts.get(key)||0)+1;if(count>4)return false;counts.set(key,count);
    }
    return true;
  }
  function surfaceScars(surface,corners){
    if(!surface)return [];
    const bottom=Math.min(...corners.map(c=>c.y)),top=Math.max(...corners.map(c=>c.y)),marks=[];
    for(let band=Math.floor((bottom-.01)/2);band<=Math.floor((top+.01)/2);band++)for(const mark of rockScars.get(`${surface.id}:${surface.side}:${band}`)||[])if(mark.y>=bottom-.02&&mark.y<=top+.02)marks.push(mark);
    return marks;
  }
  function refreshCaveChunk(world,chunk){const mining=world.mining;
    const vertices=[],colors=[],uv=[],relief={protrusions:0,recesses:0,maxProtrusion:0,maxRecess:0,scars:0,scarVertices:0,maxScarDepth:0};
    // 岩壁按世界坐标生成不规则分层岩块；极深井壁分段，保持洞顶、地板和相邻岩壁接缝闭合。
    function face(points,color,roughness=.24,surface=null){
      const corners=points.map(point=>new T.Vector3(...point)),height=Math.max(corners[3].y-corners[0].y,corners[2].y-corners[1].y);
      if(roughness>=.2&&height>10){const panels=Math.ceil(height/5);for(let i=0;i<panels;i++){const a=i/panels,b=(i+1)/panels;face([corners[0].clone().lerp(corners[3],a).toArray(),corners[1].clone().lerp(corners[2],a).toArray(),corners[1].clone().lerp(corners[2],b).toArray(),corners[0].clone().lerp(corners[3],b).toArray()],color,roughness,surface);}return;}
      const aAxis=corners[1].clone().sub(corners[0]),bAxis=corners[3].clone().sub(corners[0]),width=aAxis.length(),length=bAxis.length();if(width<.001||length<.001)return;
      const normal=aAxis.clone().cross(bAxis).normalize(),along=aAxis.clone().normalize(),up=bAxis.clone().normalize(),grid=[];
      const marks=surfaceScars(surface,corners).map(mark=>{const delta=new T.Vector3(mark.x,mark.y,mark.z).sub(corners[0]),style=rockScarTypes[mark.kind];return {...mark,style,u:delta.dot(along)/width,v:delta.dot(up)/length};}).filter(m=>m.u>=-.02&&m.u<=1.02&&m.v>=-.02&&m.v<=1.02);
      const natural=surface?.natural,segmentsU=roughness>=.2?5:4,segmentsV=roughness>=.2?Math.max(5,Math.ceil(length/.57)):4,uSamples=[],vSamples=[];
      for(let i=0;i<=segmentsU;i++)uSamples.push(i/segmentsU);
      for(let i=0;i<=segmentsV;i++)vSamples.push(i/segmentsV);
      // 命中区域额外细分，把凿痕的凹面、裂边和钻孔直接写进岩壁的三角形顶点。
      for(const m of marks.slice(-5)){const radius=Math.max(m.style.length,m.style.width);for(const s of m.kind==='drill'?[-1,-.5,0,.5,1]:[-1,0,1]){uSamples.push(clamp(m.u+s*radius/width,.017,.983));vSamples.push(clamp(m.v+s*radius/length,.017,.983));}}
      const samples=list=>list.sort((a,b)=>a-b).filter((v,i)=>i===0||v===1||v-list[i-1]>.008);
      const us=samples(uSamples),vs=samples(vSamples);relief.scars+=marks.length;
      for(let j=0;j<vs.length;j++)for(let i=0;i<us.length;i++){
        let u=us[i],v=vs[j];const interior=i>0&&i<us.length-1&&j>0&&j<vs.length-1;
        if(interior&&!marks.length){u+=(noise(points[0][0]+i*.81,points[0][2]+j*.79)-.5)*.09;v+=(noise(points[0][2]+i*.67,points[0][1]+j*.87)-.5)*Math.min(.09,.5/segmentsV);}
        const vertex=corners[0].clone().lerp(corners[1],u).lerp(corners[3].clone().lerp(corners[2],u),v);
        let trace=1,displacement=0,scarDepth=0;
        if(interior){
          const x=vertex.x,y=vertex.y,z=vertex.z,coarse=2*noise(x*.85+y*.27+13,z*.88-y*.31+37)-1,fracture=Math.sin(y*3.7+noise(x*.74+12,z*.83+15)*4.8),facet=2*hash(Math.round(x*23+y*17),Math.round(z*23-y*19))-1;
          const amplitude=roughness*(natural?1.16:1);displacement=amplitude*(coarse*.66+fracture*.35+facet*.32);
          for(const m of marks){
            const dx=(u-m.u)*width,dy=(v-m.v)*length,angle=(m.seed%6283)*.001,cos=Math.cos(angle),sin=Math.sin(angle),qx=dx*cos+dy*sin,qy=-dx*sin+dy*cos;
            let radius=Math.hypot(qx/m.style.length,qy/m.style.width);
            if(m.kind==='chisel')radius*=1+.18*Math.sin(Math.atan2(qy,qx)*5+(m.seed%7));
            if(radius>1.24)continue;
            const strength=1+(m.level-1)*.18,cut=Math.pow(Math.max(0,1-radius),m.kind==='drill'?.48:1.1)*m.style.depth*strength;
            const rim=Math.max(0,1-Math.abs(radius-.81)/.35)*m.style.depth*.22,crack=m.kind==='chisel'&&Math.abs(Math.sin(Math.atan2(qy,qx)*3+angle))<.22?.15:0;
            displacement+=rim-cut;scarDepth=Math.max(scarDepth,cut);
            if(radius<.67){const darkness=m.kind==='hand'?.30:m.kind==='drill'?.63:m.kind==='chisel'?.45:.50;trace=Math.min(trace,clamp(1-darkness*(1-radius)-cut*.8-crack,.18,1));}
            else if(radius>.64&&radius<1.02)trace=Math.max(trace,1.12+rim*.9);
          }
          displacement=clamp(displacement,-.65,.31);vertex.addScaledVector(normal,displacement);
          if(roughness>=.2){if(displacement>0){relief.protrusions++;relief.maxProtrusion=Math.max(relief.maxProtrusion,displacement);}else if(displacement<0){relief.recesses++;relief.maxRecess=Math.max(relief.maxRecess,-displacement);}}
          if(scarDepth>.004){relief.scarVertices++;relief.maxScarDepth=Math.max(relief.maxScarDepth,scarDepth);}
        }
        grid.push({point:vertex.toArray(),trace});
      }
      function triangle(a,b,c){const shade=.78+noise(a.point[0]*1.57+b.point[1]*.43,a.point[2]*1.39+c.point[1]*.83)*.34;for(const entry of [a,b,c]){const point=entry.point;vertices.push(...point);const strata=.92+.08*Math.sin(point[1]*3.8+noise(point[0]*.9,point[2]*.8)*2.4),variation=shade*strata*entry.trace;colors.push(color.r*variation,color.g*variation,color.b*variation);uv.push((Math.abs(normal.x)>Math.abs(normal.z)?point[2]:point[0])*.65,(Math.abs(normal.y)>.5?point[2]:point[1])*.65);}}
      for(let j=0;j<vs.length-1;j++)for(let i=0;i<us.length-1;i++){const k=j*us.length+i,a=grid[k],b=grid[k+1],c=grid[k+us.length+1],d=grid[k+us.length];if(hash(Math.round(a.point[0]*13+a.point[1]*17),Math.round(a.point[2]*19+b.point[1]*11))>.5){triangle(a,b,d);triangle(b,c,d);}else{triangle(a,b,c);triangle(a,c,d);}}
    }
    const floorColor=new T.Color(0x74665a),wallColor=new T.Color(0x625a50),roofColor=new T.Color(0x524e47),themes=caveBiomes.map(b=>({wall:new T.Color(b.wall),floor:new T.Color(b.floor),roof:new T.Color(b.roof)}));
    const ladderColor=new T.Color(0xb69862),plankColor=new T.Color(0x83725a);
    for(const [id,cell] of cellsInChunk(chunk.bounds)){if(cell.eroded||!caveKnown(world,cell))continue;const natural=cell.natural!==undefined,theme=natural?themes[mining.caverns[cell.natural].kind]:null,wall=theme?.wall||wallColor,corners=cellCorners(id),y=cell.floor,top=y+cellHeight(cell),low=corners.map(([x,z])=>[x,y,z]),high=corners.map(([x,z])=>[x,top,z]);const shaftBelow=rangesAt(id).some(r=>r.low<y-.1&&r.high>y+.1),shaftAbove=rangesAt(id).some(r=>r.low<top-.1&&r.high>top+.1);
      if(!shaftBelow)face([low[0],low[3],low[2],low[1]],theme?.floor||floorColor,.045,{id,side:4,natural});else platform(id,y);
      if(!cell.openTop&&!shaftAbove){
        if(!cell.partialTop)face(high,theme?.roof||roofColor,.18,{id,side:5,natural});
        else{const surface=corners.map(([x,z])=>[x,terrainHeight(x,z),z]),limit=top+CAVE_OPEN_MARGIN,color=theme?.roof||roofColor;
          // 保留有覆土的局部洞顶，并封住洞顶与地表斜面的切口。
          for(const triangle of [[0,1,3],[1,2,3]]){const polygon=clipSurfaceTriangle(triangle.map(i=>surface[i]),limit);if(polygon.length<3)continue;
            for(let j=1;j<polygon.length-1;j++)for(const point of [polygon[0],polygon[j],polygon[j+1]]){vertices.push(point[0],top,point[2]);colors.push(color.r,color.g,color.b);uv.push(point[0]*.65,point[2]*.65);}
            for(let j=0;j<polygon.length;j++){const a=polygon[j],b=polygon[(j+1)%polygon.length];if(Math.abs(a[1]-limit)<.0001&&Math.abs(b[1]-limit)<.0001&&distance({x:a[0],z:a[2]},{x:b[0],z:b[2]})>.001)face([[a[0],top,a[2]],[b[0],top,b[2]],b,a],wall,.035);}
          }
        }
      }
      const ix=id%CELL_SIZE,iz=Math.floor(id/CELL_SIZE),neighbors=[iz>0?id-CELL_SIZE:-1,ix<CELL_SIZE-1?id+1:-1,iz<CELL_SIZE-1?id+CELL_SIZE:-1,ix>0?id-1:-1];
      for(let i=0;i<4;i++){const j=(i+1)%4,neighbor=layersAt(neighbors[i]).find(other=>!other.eroded&&connectedCells(cell,other)),a=corners[i],b=corners[j],surface={id,side:i,natural},roughness=natural?.42:.29;
        if(connectedCells(cell,neighbor)&&caveKnown(world,neighbor)){if(neighbor.floor>y+.02)face([low[i],low[j],[b[0],neighbor.floor,b[1]],[a[0],neighbor.floor,a[1]]],wall,roughness,surface);
          if(!neighbor.openTop){const ceiling=neighbor.floor+cellHeight(neighbor);if(cell.openTop)face([[a[0],ceiling,a[1]],[b[0],ceiling,b[1]],[b[0],terrainHeight(...b),b[1]],[a[0],terrainHeight(...a),a[1]]],wall,roughness,surface);else if(top>ceiling+.02)face([[a[0],ceiling,a[1]],[b[0],ceiling,b[1]],high[j],high[i]],wall,roughness,surface);}continue;}
        const ha=cell.openTop?terrainHeight(...a):top,hb=cell.openTop?terrainHeight(...b):top;
        if(Math.abs(ha-y)>.02||Math.abs(hb-y)>.02)face([low[i],low[j],[b[0],hb,b[1]],[a[0],ha,a[1]]],wall,roughness,surface);
      }
    }
    // 竖井的空心岩壁仅生成在原洞层之间，洞室地面改为可踏的格栅，保留上下通口。
    function flatRect(x,z,y,w,d,color){face([[x,y,z],[x,y,z+d],[x+w,y,z+d],[x+w,y,z]],color,0);}
    function platform(id,y){const {x,z}=cellBounds(id);for(let i=0;i<5;i++)flatRect(x,z+i*.4,y,2,.16,plankColor);}
    for(const [id,ranges] of shafts){if(cellChunk(id)!==chunk.id)continue;const corners=cellCorners(id);for(const range of ranges){const layers=layersAt(id).filter(c=>!c.eroded&&caveKnown(world,c)&&c.floor<range.high&&cellTop(c)>range.low);const boundaries=[range.low,range.high,...layers.flatMap(c=>[Math.max(range.low,c.floor),Math.min(range.high,cellTop(c))])].sort((a,b)=>a-b);
      for(let k=1;k<boundaries.length;k++){const lo=boundaries[k-1],hi=boundaries[k];if(hi-lo<.01||layers.some(c=>c.floor<=(lo+hi)/2&&cellTop(c)>=(lo+hi)/2))continue;for(let i=0;i<4;i++){const a=corners[i],b=corners[(i+1)%4];face([[a[0],lo,a[1]],[b[0],lo,b[1]],[b[0],hi,b[1]],[a[0],hi,a[1]]],wallColor,.31,{id,side:i});}}
      if(!layers.some(c=>c.floor<=range.low+.1&&cellTop(c)>range.low)){const low=corners.map(([x,z])=>[x,range.low,z]);face([low[0],low[3],low[2],low[1]],floorColor,.045,{id,side:4});}
      if(!layers.some(c=>c.floor<range.high&&cellTop(c)>=range.high-.1)){const high=corners.map(([x,z])=>[x,range.high,z]);face(high,roofColor,.18,{id,side:5});}
      const {x,z}=cellBounds(id);for(const dx of [.48,1.52])face([[x+dx-.04,range.low,z+.08],[x+dx+.04,range.low,z+.08],[x+dx+.04,range.high,z+.08],[x+dx-.04,range.high,z+.08]],ladderColor,0);
      for(let y=range.low+.4;y<range.high;y+=.65)face([[x+.42,y-.035,z+.09],[x+1.58,y-.035,z+.09],[x+1.58,y+.035,z+.09],[x+.42,y+.035,z+.09]],ladderColor,0);
    }}
    const geometry=new T.BufferGeometry();geometry.setAttribute('position' ,new T.Float32BufferAttribute(vertices,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));if(vertices.length){geometry.computeVertexNormals();geometry.computeBoundingSphere();}chunk.cave.geometry.dispose();chunk.cave.geometry=geometry;chunk.cave.visible=vertices.length>0;chunk.relief=relief;
  }
  const passageAt=(id,floor)=>layersAt(id).find(cell=>!cell.eroded&&Math.abs(cell.floor-floor)<1.05);
  const verticalConflict=(id,floor)=>layersAt(id).some(cell=>!cell.eroded&&floor<cellTop(cell)+.2&&floor+TUNNEL_HEIGHT+.2>cell.floor);
  const progressKey=(id,floor)=>`${id}:${Math.round(floor*4)}`;
  function tunnelPlan(position,yaw){const start=cellCoordinates(position.x,position.z);if(!start)return null;const current=tunnelAt(position.x,position.z,position.y);
    const floor=current?current.floor:Math.round((position.y-.025)*4)/4,dx=Math.abs(Math.sin(yaw))>Math.abs(Math.cos(yaw))?Math.sign(Math.sin(yaw)):0,dz=dx?0:Math.sign(Math.cos(yaw))||1,connections=[];
    function buildable(id){const {cx,cz}=cellBounds(id);return !protectedGround(cx,cz)&&cellCorners(id).every(([x,z])=>!protectedGround(x,z));}
    if(!current){if(!buildable(start.id)||Math.abs(terrainHeight(position.x,position.z)-floor)>.6)return null;connections.push(start.id);}else if(current.shaft)connections.push(start.id);
    for(let step=1;step<=3;step++){const ix=start.ix+dx*step,iz=start.iz+dz*step;if(ix<0||ix>=CELL_SIZE||iz<0||iz>=CELL_SIZE)return null;const id=iz*CELL_SIZE+ix,{cx,cz}=cellBounds(id);if(distance(position,{x:cx,z:cz})>6||!buildable(id))return null;
      if(passageAt(id,floor))continue;if(verticalConflict(id,floor))return null;connections.push(id);const highest=Math.max(...cellCorners(id).map(([x,z])=>terrainHeight(x,z)));if(highest<floor-.6)return null;
      if(highest>floor+.45){const beyond=cellCoordinates(cx+dx*TERRAIN_STEP,cz+dz*TERRAIN_STEP),natural=layersAt(beyond?.id).filter(c=>c.natural!==undefined).sort((a,b)=>Math.abs(a.floor-floor)-Math.abs(b.floor-floor))[0],delta=natural?natural.floor-floor:0;const adjusted=Math.abs(delta)>0.9&&Math.abs(delta)<1.85?floor+clamp(delta,-.8,.8):floor;return {id,floor:adjusted,dx,dz,x:cx,z:cz,cells:connections};}
    }return null;
  }
  function tunnelStrikePoint(plan,strike){
    const previous=cellCoordinates(plan.x-plan.dx*TERRAIN_STEP,plan.z-plan.dz*TERRAIN_STEP),side=plan.dx>0?1:plan.dx<0?3:plan.dz>0?2:0;
    if(!previous||!strike)return null;
    const b=cellBounds(previous.id),wallX=plan.x-plan.dx,wallZ=plan.z-plan.dz,sin=Math.sin(strike.yaw),cos=Math.cos(strike.yaw);
    const travel=Math.max(.15,Math.min(6,plan.dx?(wallX-strike.x)/(Math.abs(sin)>.05?sin:plan.dx):(wallZ-strike.z)/(Math.abs(cos)>.05?cos:plan.dz)));
    const x=plan.dx?wallX:clamp(strike.x+sin*travel,b.x+.16,b.x+1.84),z=plan.dz?wallZ:clamp(strike.z+cos*travel,b.z+.16,b.z+1.84);
    const cell=tunnelAt(b.cx,b.cz,strike.y),floor=cell?.floor??plan.floor,ceiling=cell?cellTop(cell):floor+TUNNEL_HEIGHT;
    return {id:previous.id,side,x,y:clamp(strike.y+1.59-Math.tan(clamp(strike.pitch,-1.05,1.05))*travel,floor+.24,ceiling-.24),z};
  }
  function wallScar(id,side,y,tool,offset=.5){
    const b=cellBounds(id),u=clamp(offset,.12,.88)*TERRAIN_STEP,x=side===1?b.x+2:side===3?b.x:b.x+u,z=side===0?b.z:side===2?b.z+2:b.z+u;
    recordRockScar(id,side,x,y,z,tool);
  }
  function digTunnel(world,plan,reinforced,requiredHits=reinforced?1:2,strike=null){
    if(!plan||passageAt(plan.id,plan.floor)||verticalConflict(plan.id,plan.floor))return null;
    const mark=tunnelStrikePoint(plan,strike);
    if(mark)recordRockScar(mark.id,mark.side,mark.x,mark.y,mark.z,strike.tool);
    const key=progressKey(plan.id,plan.floor),hits=(tunnelProgress.get(key)?.hits||0)+1;
    if(hits<requiredHits){tunnelProgress.set(key,{id:plan.id,floor:plan.floor,hits});const chunk=mark&&world.stream.active.get(cellChunk(mark.id));if(chunk)refreshCaveChunk(world,chunk);return 'partial';}
    const changed=new Set();
    for(const id of plan.cells){
      if(passageAt(id,plan.floor)||verticalConflict(id,plan.floor))continue;addCell(id,{floor:plan.floor,openTop:false});tunnelProgress.delete(progressKey(id,plan.floor));
      if(strike){const sides=plan.dx?[0,2]:[1,3],b=cellBounds(id),offset=.23+.54*hash(id,Math.round(plan.floor*4));for(const side of sides)wallScar(id,side,plan.floor+.85+.8*hash(id,side+31),strike.tool,offset);
        recordRockScar(id,4,b.cx+.28*(offset-.5),plan.floor,b.cz-.23*(offset-.5),strike.tool);}
      for(const [x,z] of cellCorners(id))changed.add(gridIndex(Math.round((x+EXTENT)/TERRAIN_STEP),Math.round((z+EXTENT)/TERRAIN_STEP)));
    }
    refreshExcavation(world,[...changed]);return 'carved';
  }
  function shaftPlan(position,direction){const cell=tunnelAt(position.x,position.z,position.y);if(!cell||cell.openTop)return null;const id=cell.id,b=cellBounds(id),range=rangesAt(id).find(r=>r.low<=cellTop(cell)+.1&&r.high>=cell.floor-.1)||{low:cell.floor,high:cellTop(cell)},bottom=naturalHeight(b.cx,b.cz)-MAX_DIG_DEPTH,top=Math.min(...cellCorners(id).map(([x,z])=>terrainHeight(x,z)))-.65;if(direction<0&&range.low<=bottom+.02||direction>0&&range.high>=top-.02)return null;return {id,x:b.cx,z:b.cz,range,bottom,top,direction};}
  function digVertical(world,position,direction,reinforced,step=reinforced?4.5:3,strike=null,rank){const plan=shaftPlan(position,direction);if(!plan)return false;if(rank!==undefined)step=shaftDigWork(plan,direction,step,rank);if(step<=.001)return false;const {id,range,bottom,top}=plan,low=direction<0?Math.max(bottom,range.low-step):range.low,high=direction>0?Math.min(top,range.high+step):range.high;let next={low,high};
    for(const cell of layersAt(id)){if(cell.eroded)continue;if(next.low<cellTop(cell)&&next.high>cell.floor){next.low=Math.min(next.low,cell.floor);next.high=Math.max(next.high,cellTop(cell));}}
    const remaining=[];for(const old of rangesAt(id)){if(old.low<=next.high+.1&&old.high>=next.low-.1){next.low=Math.min(next.low,old.low);next.high=Math.max(next.high,old.high);}else remaining.push(old);}remaining.push(next);shafts.set(id,remaining.sort((a,b)=>a.low-b.low));
    if(strike){const b=cellBounds(id),height=direction<0?(low+range.low)*.5:(high+range.high)*.5,side=Math.floor(hash(id,Math.round(height*4))*4)%4;wallScar(id,side,height,strike.tool,.36);wallScar(id,(side+1)%4,height+direction*.38,strike.tool,.62);recordRockScar(id,direction<0?4:5,b.cx-.13,direction<0?next.low:next.high,b.cz+.12,strike.tool);}
    refreshTunnels(world,cellCorners(id).map(([x,z])=>gridIndex(Math.round((x+EXTENT)/TERRAIN_STEP),Math.round((z+EXTENT)/TERRAIN_STEP))));refreshMining(world);return true;
  }
  function shaftTravel(position,direction){const id=cellCoordinates(position.x,position.z)?.id,range=shaftAt(id,position.y);if(!range)return null;const levels=[range.low,...layersAt(id).filter(c=>!c.eroded&&c.floor>=range.low-.1&&c.floor<range.high-.5).map(c=>c.floor)].filter(y=>direction*(y+.025-position.y)>.5).sort((a,b)=>direction*(a-b));if(!levels.length)return null;const {cx,cz}=cellBounds(id);return {x:cx,z:cz,y:levels[0]+.025};}
  function knownShafts(){return [...shafts].flatMap(([id,ranges])=>ranges.map(r=>[id,r.low,r.high])).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);}
  function refreshExcavation(world,changed=null){let bounds=null;if(changed?.length){const coords=changed.map(gridWorld),xs=coords.map(q=>q[0]),zs=coords.map(q=>q[1]);bounds=[Math.min(...xs)-TERRAIN_STEP,Math.max(...xs)+TERRAIN_STEP,Math.min(...zs)-TERRAIN_STEP,Math.max(...zs)+TERRAIN_STEP];}
    if(tunnelCells.size||world.mining.openCells.size||world.mining.partialCells?.size||shafts.size)refreshTunnels(world,changed);else{const dirty=recomputeWater(world);for(const chunk of world.stream.active.values())if(dirty.has(chunk.id))refreshWaterChunk(world,chunk);}
    for(const chunk of world.stream.active.values()){const {gx,gz,w,h}=chunk.bounds,left=gx*TERRAIN_STEP-EXTENT,front=gz*TERRAIN_STEP-EXTENT;if(bounds&&(left>bounds[1]||left+w*TERRAIN_STEP<bounds[0]||front>bounds[3]||front+h*TERRAIN_STEP<bounds[2]))continue;updateChunkTerrain(world,chunk);refreshWaterChunk(world,chunk);settleTreeRoots(world,chunk,Boolean(changed?.length));updateChunkInstances(chunk);}
    for(const herb of world.herbs){herb.point.y=height(herb.point.x,herb.point.z);herb.visual.position.copy(herb.point);}for(const site of world.foodSites){site.position.y=height(site.position.x,site.position.z);site.visual.position.copy(site.position);}for(const habitat of world.habitats){habitat.center.y=height(habitat.center.x,habitat.center.z);habitat.visual.position.copy(habitat.center);}for(const prey of world.wildlife)prey.home.y=height(prey.home.x,prey.home.z);
    refreshMining(world);
  }
  function digTerrain(world,x,z,strength,rank){const point=terrainDigPoint(x,z),{gx,gz,depth}=point;x=point.x;z=point.z;if(protectedGround(x,z)||depth>=MAX_DIG_DEPTH)return false;
    const layer=miningLayer(depth),work=rank===undefined?strength*(depth>=50?3.2:depth>=10?2.4:1):miningWork(layer,strength,rank);
    if(work<=0)return false;
    // 一次挥镐最多挖到当前岩层边界，下一击必须满足下一层的硬度要求。
    const target=Math.min(depth<10?10:MAX_DIG_DEPTH,rank===undefined?MAX_DIG_DEPTH:layer.bottom,depth+work),shallow=Math.min(10,target),deep=Math.max(0,target-10),radius=shallow/1.45+2,steps=Math.ceil(radius/TERRAIN_STEP),changed=[];
    for(let dz=-steps;dz<=steps;dz++)for(let dx=-steps;dx<=steps;dx++){const ix=gx+dx,iz=gz+dz;if(ix<0||iz<0||ix>=TERRAIN_SIZE||iz>=TERRAIN_SIZE)continue;const wx=ix*TERRAIN_STEP-EXTENT,wz=iz*TERRAIN_STEP-EXTENT;if(protectedGround(wx,wz))continue;
      // 十米以下只延伸井底的固定宽度，保留井口外侧岩层，井底仍能站立和转入矿道。
      const d=Math.hypot(wx-x,wz-z),index=gridIndex(ix,iz),wanted=Math.max(0,shallow-Math.max(0,d-1.6)*1.45)+deep*Math.max(0,1-Math.max(0,d-2.85)/.6),prior=terrainCuts.get(index)||0;if(wanted>prior+.001){terrainCuts.set(index,wanted);changed.push(index);}}
    if(!changed.length)return false;refreshExcavation(world,changed);return true;
  }
  function caveCell(x,z,y){return tunnelAt(x,z,y);}
  function caveFluid(x,z,y){const c=tunnelAt(x,z,y);if(c?.fluid==='lava'&&y<c.floor+.25)return 'lava';return c&&waterAt(x,z,y)?'water':null;}
  function habitable(cell,type){return Boolean(cell&&!cell.openTop&&!cell.shaft&&!cell.eroded&&(['fish','caveEel','gloomAxolotl','marshLeech'].includes(type)?cell.fluid==='water':cell.fluid!=='lava'||['lavaLizard','bat','ashBeetle','fireSalamander','magmaScorpion'].includes(type)));}
  function caveRoute(start,goal,limit=420,type='land'){if(!habitable(start,type)||!habitable(goal,type))return null;if(start===goal)return [];const queue=[start],previous=new Map([[start,null]]);for(let i=0;i<queue.length&&i<limit;i++){const cell=queue[i];for(const id of neighborIds(cell.id))for(const neighbor of layersAt(id)){if(previous.has(neighbor)||!habitable(neighbor,type)||!connectedCells(cell,neighbor))continue;previous.set(neighbor,cell);if(neighbor===goal){const route=[];for(let cursor=neighbor;cursor!==start;cursor=previous.get(cursor))route.unshift(cursor.id);return route;}queue.push(neighbor);}}return null;}
  function knownNaturalCells(world){return [...allCells()].filter(([,cell])=>!cell.eroded&&caveKnown(world,cell)&&(cell.natural!==undefined||cell.survey!==undefined)).map(([id,cell])=>[id,cell.floor,world.mining.caverns[cell.natural]?.kind??0]);}
  const animalFields=['hp','alive','looted','state','timer','hunger','phase','attackDelay','target','attackVictim'];
  function captureMining(world){rememberSurveyOres(world,world.mining.cavernOres);for(const chunk of world.stream.active.values())rememberSurveyOres(world,chunk.survey?.ores||[]);const surveyed=[...world.mining.surveyStates].sort((a,b)=>a[0]-b[0]),boulders=[...world.stream.boulderChanges].sort((a,b)=>a[0]-b[0]).map(([id,state])=>{
      const {damage,marks,drops}=state;
      if(drops.length)return [id,damage,[],drops.map(row=>[...row])];
      return marks.length?[id,damage,marks.map(row=>[...row])]:[id,damage];
    });return {biomeVersion:1,layerVersion:1,...(boulders.length?{boulders}:{}),...(surveyed.length?{surveyOres:surveyed}:{}),...(world.mining.megaRemoteIndex!==null?{megaRemoteIndex:world.mining.megaRemoteIndex}:{}),...(world.mining.bossRemoteIndex!==null?{bossRemoteIndex:world.mining.bossRemoteIndex}:{}),shafts:knownShafts(),rockScars:captureRockScars(),cuts:[...terrainCuts.entries()].sort((a,b)=>a[0]-b[0]),ores:world.mining.ores.map(ore=>({hits:ore.hits,mined:ore.mined})),tunnels:[...allCells()].filter(([,cell])=>cell.natural===undefined&&cell.survey===undefined).map(([id,cell])=>[id,cell.floor]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),progress:[...tunnelProgress.values()].map(state=>[state.id,state.floor,state.hits]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]),caverns:world.mining.caverns.map(room=>room.discovered),animals:world.mining.caveAnimals.map(animal=>({id:animal.id,...Object.fromEntries(animalFields.map(name=>[name,animal[name]])),position:animal.root.position.toArray(),rotation:animal.root.rotation.y,route:[...animal.route],...(animal.boss?{bossAim:animal.bossAim&&[...animal.bossAim]}:{})}))};}
  function validMining(world,data){if(data===undefined)return true;if(data?.megaRemoteIndex!==undefined&&data.megaRemoteIndex!==world.mining.megaRemoteIndex||data?.bossRemoteIndex!==undefined&&data.bossRemoteIndex!==world.mining.bossRemoteIndex)return false;if(!data||!Array.isArray(data.cuts)||!Array.isArray(data.ores)||![world.mining.baseOreCount,world.mining.legacyOreCount,world.mining.legacyNaturalOreCount,world.mining.legacyBiomeOreCount,world.mining.legacyLayerOreCount,world.mining.legacyTechOreCount,world.mining.ores.length].includes(data.ores.length))return false;const ids=new Set();for(const cut of data.cuts){if(!Array.isArray(cut)||cut.length!==2||!Number.isInteger(cut[0])||cut[0]<0||cut[0]>=TERRAIN_SIZE*TERRAIN_SIZE||!Number.isFinite(cut[1])||cut[1]<=0||cut[1]>MAX_DIG_DEPTH||ids.has(cut[0]))return false;ids.add(cut[0]);}
    if(!data.ores.every(ore=>ore&&Number.isInteger(ore.hits)&&ore.hits>=0&&typeof ore.mined==='boolean'))return false;const caveIds=new Set();for(const key of ['tunnels','progress']){const records=data[key]??[];if(!Array.isArray(records))return false;for(const record of records){if(!Array.isArray(record)||record.length!==(key==='tunnels'?2:3)||!Number.isInteger(record[0])||record[0]<0||record[0]>=CELL_SIZE*CELL_SIZE||!Number.isFinite(record[1])||record[1]<Math.min(-120,Math.min(...cellCorners(record[0]).map(([x,z])=>naturalHeight(x,z)))-MAX_DIG_DEPTH-3)||record[1]>(terrainVersion>=3?120:75)||caveIds.has(progressKey(record[0],record[1]))||key==='progress'&&(!Number.isInteger(record[2])||record[2]<1||record[2]>9))return false;caveIds.add(progressKey(record[0],record[1]));}}
    const surveyed=data.surveyOres??[],surveyIds=new Set();
    if(!Array.isArray(surveyed))return false;
    for(const record of surveyed){
      if(!Array.isArray(record)||record.length!==2)return false;
      const [id,state]=record;
      const caveIndex=-id-32*CHUNK_COUNT*CHUNK_COUNT-1,coreId=caveIndex>=0&&caveIndex<world.mining.caverns.length;
      if(!Number.isInteger(id)||id>=0||!coreId&&id<-(16*CHUNK_COUNT*CHUNK_COUNT+world.mining.caverns.length*2)||surveyIds.has(id)||!state||!Number.isInteger(state.hits)||state.hits<0||typeof state.mined!=='boolean')return false;
      surveyIds.add(id);
    }
    const boulders=data.boulders??[],boulderIds=new Set();
    if(!Array.isArray(boulders))return false;
    for(const row of boulders){
      if(!Array.isArray(row)||row.length<2||row.length>4)return false;
      const [id,damage,marks=[],drops=[]]=row;
      const local=id>=1&&id<=520,remote=id>=1000&&id<1000+CHUNK_COUNT*CHUNK_COUNT*32&&(id-1000)%32<19;
      if(!Number.isInteger(id)||(!local&&!remote)||boulderIds.has(id)||!Number.isInteger(damage)||damage<1||damage>MAX_BOULDER_DAMAGE)return false;
      if(!Array.isArray(marks)||marks.length>MAX_BOULDER_DAMAGE||marks.some(mark=>!Array.isArray(mark)||mark.length!==6||!mark.every(value=>Number.isFinite(value)&&Math.abs(value)<=2)||Math.abs(Math.hypot(...mark.slice(3))-1)>.015))return false;
      if(!Array.isArray(drops)||drops.length>6||drops.some(drop=>{
        if(!Array.isArray(drop)||drop.length!==4)return true;
        const [x,z,type,amount]=drop;
        return ![x,z].every(value=>Number.isFinite(value)&&Math.abs(value)<=EXTENT)||!['stone','tin','coal','silver','gold','fluorite','amethyst','obsidian'].includes(type)||!Number.isInteger(amount)||amount<0||amount>(type==='stone'?42:2);
      }))return false;
      boulderIds.add(id);
    }
    if(!validRockScars(data.rockScars))return false;
    const ranges=data.shafts??[];if(!Array.isArray(ranges)||ranges.some(r=>!Array.isArray(r)||r.length!==3||!Number.isInteger(r[0])||r[0]<0||r[0]>=CELL_SIZE*CELL_SIZE||!Number.isFinite(r[1])||!Number.isFinite(r[2])||r[1]<Math.min(-120,Math.min(...cellCorners(r[0]).map(([x,z])=>naturalHeight(x,z)))-MAX_DIG_DEPTH-3)||r[2]>(terrainVersion>=3?120:75)||r[2]-r[1]<2.5))return false;
    if(data.caverns!==undefined&&(!Array.isArray(data.caverns)||![world.mining.legacyCavernCount,world.mining.legacyBiomeCavernCount,world.mining.caverns.length].includes(data.caverns.length)||data.caverns.some(flag=>typeof flag!=='boolean')))return false;
    if(data.animals!==undefined&&(!Array.isArray(data.animals)||![world.mining.legacyAnimalCount,world.mining.legacyBiomeAnimalCount,world.mining.legacyExpandedAnimalCount,world.mining.caveAnimals.length].includes(data.animals.length)||data.animals.some((a,i)=>!a||a.id!==i||!Number.isFinite(a.hp)||a.hp<0||a.hp>world.mining.caveAnimals[i].maxHp||typeof a.alive!=='boolean'||typeof a.looted!=='boolean'||!['roaming','fleeing','hunting','guarding','telegraph','recovery','dead'].includes(a.state)||![a.timer,a.hunger,a.phase,a.attackDelay,a.rotation].every(Number.isFinite)||!Array.isArray(a.position)||a.position.length!==3||!a.position.every(Number.isFinite)||!Number.isInteger(a.target)||world.mining.caveAnimals[i].boss&&a.bossAim!==null&&(!Array.isArray(a.bossAim)||a.bossAim.length!==3||!a.bossAim.every(Number.isFinite))||!Array.isArray(a.route)||!a.route.every(id=>Number.isInteger(id)&&id>=0&&id<CELL_SIZE*CELL_SIZE)||!(a.attackVictim===null||a.attackVictim==='player'||Number.isInteger(a.attackVictim)&&a.attackVictim>=0&&a.attackVictim<data.animals.length))))return false;return true;}
  function restoreMining(world,data){restoreBoulders(world,data?.boulders||[]);world.mining.surveyStates=new Map(data?.surveyOres||[]);surfaceFlood.clear();caveFlood.clear();waterColumns.clear();terrainCuts.clear();tunnelCells.clear();tunnelProgress.clear();shafts.clear();rockScars.clear();for(const mark of data?.rockScars||[]){const key=rockScarKey(mark.id,mark.side,mark.y),list=rockScars.get(key)||[];list.push({...mark});rockScars.set(key,list);}installNaturalLayout(world.mining.caverns);for(const room of world.mining.caverns)room.discovered=false;for(const ore of world.mining.ores){ore.hits=0;ore.mined=false;}if(data){for(const [index,depth] of data.cuts)terrainCuts.set(index,depth);data.ores.forEach((state,i)=>{world.mining.ores[i].hits=state.hits;world.mining.ores[i].mined=state.mined;});for(const [id,floor] of data.tunnels??[]){const retained=layersAt(id).filter(cell=>!(cell.natural!==undefined&&floor<cellTop(cell)+.2&&floor+TUNNEL_HEIGHT+.2>cell.floor));tunnelCells.set(id,retained);addCell(id,{floor,openTop:false});}for(const [id,floor,hits] of data.progress??[])if(!passageAt(id,floor))tunnelProgress.set(progressKey(id,floor),{id,floor,hits});for(const [id,low,high] of data.shafts??[]){const ranges=rangesAt(id);ranges.push({low,high});shafts.set(id,ranges);}data.caverns?.forEach((known,i)=>world.mining.caverns[i].discovered=known);data.animals?.forEach((state,i)=>{const animal=world.mining.caveAnimals[i];for(const name of animalFields)animal[name]=state[name];animal.root.position.fromArray(state.position);animal.root.rotation.y=state.rotation;animal.route=[...state.route];if(animal.boss){animal.bossAim=state.bossAim&&[...state.bossAim];animal.warning.visible=false;}});}
    for(const ore of world.mining.cavernOres)Object.assign(ore,world.mining.surveyStates.get(ore.id)||{hits:0,mined:false});
    for(const chunk of world.stream.active.values()){
      for(const ore of chunk.survey?.ores||[])Object.assign(ore,world.mining.surveyStates.get(ore.id)||{hits:0,mined:false});
      installSurveyCave(world,chunk);
    }
    refreshExcavation(world);for(const chunk of world.stream.active.values())reloadBoulderDrops(chunk);for(const animal of world.mining.caveAnimals)animal.root.visible=world.mining.caverns[animal.cavern].discovered&&!animal.looted;}
  function buildBeast(world,species=speciesList[0]){
    if(species.model)return buildRegionalBeast(world,species);
    if(species.id==='horn')return buildHornBeast(world,species);
    if(species.id==='croc')return buildCrocBeast(world,species);
    const root=group(world,ground(...species.home).toArray());root.rotation.y=species.heading*PI/180;const torso=group(root);
    body(torso,p.hide,[0,4.45,.3],[5.3,4.6,10.6]);body(torso,p.underhide,[0,3.62,.1],[4.2,2.6,9.1]);body(torso,p.armor,[0,4.9,3.2],[5.7,5.3,4.5]);body(torso,p.hide,[0,4.05,-3.25],[5.3,4,4.2]);
    for(let i=0;i<6;i++){let z=-4.1+i*1.55,y=6.3+(i>3?.55:0);rock(torso,i%2?p.rock:p.armor,[0,y,z],[3.3,1.9,2.45],[.23,(i%2?-1:1)*.19,0]);
      for(let side of [-1,1]){rock(torso,i%3?p.armor:p.rock,[side*2.12,4.95,z],[1.35,2.1,1.9],[0,side*.23,side*.49]);if(i%2===0)rock(torso,p.moss,[side*.9,y+.58,z-.15],[1.3,.55,1.6]);}}
    const head=group(torso,[0,4.65,4.2]);body(head,p.hide,[0,.15,1],[3.7,3.5,3.5]);rock(head,p.armor,[0,.95,2.5],[3.45,2.6,3.5]);rock(head,p.hide,[0,-.5,3.1],[2.6,1.8,3.7]);const jaw=group(head,[0,-1.12,1.7]);rock(jaw,p.underhide,[0,-.2,1.45],[2.6,.8,3.2]);
    for(let side of [-1,1]){shape(head,geo.ball,p.leather,[side*1.42,.12,2.7],[.56,.71,.82]);shape(head,geo.ball,p.gold,[side*1.69,.17,2.79],[.2,.33,.34]);beam(head,p.bone,[side*1.25,1.4,1.8],[side*2.35,3.1,2.05],.98,true);beam(head,p.bone,[side*2.1,2.7,2.03],[side*2.95,3.8,1.24],.49,true);beam(head,p.bone,[side*.91,-1.25,4],[side*1.58,-.1,4.8],.45,true);}
    const tail=group(torso,[0,4,-4.7]);for(let i=0;i<4;i++){let s=1-i*.17;rock(tail,i%2?p.hide:p.armor,[0,-i*.43,-i*1.17],[2.4*s,2.1*s,2.7*s]);}beam(tail,p.bone,[0,-1.32,-3.8],[0,-.6,-5.2],.7,true);
    const stump=group(torso,[0,4,-4.7]);
    rock(stump,p.hide,[0,0,-.16],[2.0,1.65,.75]);
    const cutSurface=mat(0x81534a);shape(stump,geo.cyl,cutSurface,[0,0,-.51],[1.48,.10,1.18],[PI/2,0,0]);
    shape(stump,geo.cyl,p.bone,[0,.05,-.57],[.57,.035,.46],[PI/2,0,0]);stump.visible=false;
    const legs=[];for(let i=0;i<4;i++){let side=i%2?1:-1,front=i<2;const upper=group(root,[side*2.05,front?4.2:3.9,front?2.95:-3.08]);rock(upper,p.armor,[0,-.95,0],[2.15,2.9,2.35]);const lower=group(upper,[side*.13,-1.75,.12]);rock(lower,p.hide,[0,-.91,0],[1.6,2.7,1.7]);const foot=group(lower,[0,-1.75,.12]);body(foot,p.underhide,[0,.08,.25],[1.95,.95,2.4]);for(let j=-1;j<=1;j++)beam(foot,p.bone,[j*.52,.12,.9],[j*.58,-.12,1.58],.32,true);legs.push({upper,lower,foot,hip:upper.position.clone()});}
    return finishBeast(world,species,{root,torso,head,jaw,tail,stump,legs,parts:[]});
  }
  function buildRegionalBeast(world,species){
    const type=species.model,root=group(world,ground(...species.home).toArray()),torso=group(root);
    root.rotation.y=species.heading*PI/180;
    const surface=['ape','bear','boar','ibex'].includes(type)?'fur':'skin',skin=mat(species.skin,{},surface),accent=mat(species.accent,{},surface),dark=mat(new T.Color(species.skin).multiplyScalar(.62),{},surface),pale=mat(new T.Color(species.accent).lerp(new T.Color(0xded4b6),.35),{},surface);
    const profiles={
      ape:[5.5,5.0,7.0,4.75,2.4,3.25,1.5],boar:[4.1,3.5,8.2,3.35,2.2,3.75,2.4],
      sail:[4.0,2.2,11.0,2.05,2.65,4.5,4.1],turtle:[7.1,3.35,8.7,2.35,2.1,3.65,2.15],
      ibex:[3.3,3.15,8.0,4.4,1.45,3.8,1.9],scorpion:[5.5,2.25,8.0,2.35,1.9,3.4,1.45],
      drake:[5.0,3.5,10.3,3.1,2.65,4.65,3.5],bear:[5.0,4.0,8.4,3.9,2.75,3.65,2.3],
      wyvern:[4.1,3.45,8.8,3.05,1.85,3.9,2.3],leviathan:[5.8,3.4,12.4,1.9,3.3,5.1,3.2],
      reefCrab:[6.0,2.7,7.0,2.1,2.1,3.1,1.3],ray:[7.0,1.25,8.3,2.2,2.9,3.5,1.7],whale:[6.3,4.5,14.8,2.2,4.2,6,3.8],angler:[5.0,3.6,10.8,1.8,4.1,4.4,3.0]
    };
    const [width,thickness,length,legY,headWidth,headZ,snout]=profiles[type],y=species.bodyY;
    species.bodyWidth=width*.5;species.bodyLength=length*.5;
    if(species.mobility)species.saddleY=y+thickness*.57;
    body(torso,skin,[0,y,0],[width,thickness,length]);body(torso,pale,[0,y-thickness*.25,.15],[width*.85,thickness*.53,length*.85]);
    const parts=[];
    function breakPart(parent,key,side,position,build){const node=group(parent,position);build(node);parts.push({key,name:(side<0?'右':'左')+species.partName,node,threshold:4,material:species.partMaterial,dropName:species.partName});return node;}
    const head=group(torso,[0,y+(type==='ape'?1.15:type==='ibex'?.75:type==='bear'?.55:0),headZ]);
    const jaw=group(head,[0,-.7,snout*.46]);
    body(head,skin,[0,.25,snout*.28],[headWidth,headWidth*.76,snout]);
    body(jaw,pale,[0,-.07,snout*.27],[headWidth*.77,.64,snout*.72]);
    for(const side of [-1,1]){
      rock(head,dark,[side*headWidth*.42,.52,snout*.47],[.52,.61,.73]);shape(head,geo.ball,p.gold,[side*headWidth*.51,.55,snout*.53],[.20,.26,.26]);
      if(type!=='turtle'&&type!=='scorpion'&&type!=='sail')rock(head,skin,[side*headWidth*.49,headWidth*.36,.05],[.69,.85,.58],[0,0,side*.32]);
    }
    if(type==='ape'){
      body(torso,dark,[0,y+.75,1.85],[6.1,4.6,4.4]);body(torso,pale,[0,y+.05,2.9],[3.7,3.7,2.0]);rock(head,dark,[0,1.0,.2],[2.25,1.25,1.7]);rock(jaw,pale,[0,-.14,.9],[1.9,.72,1.15]);
      for(const side of [-1,1])breakPart(torso,side<0?'partRight':'partLeft',side,[side*2.32,y+1.30,1.9],n=>{rock(n,accent,[0,0,0],[1.7,2.2,2.1],[0,0,side*.30]);for(let i=0;i<3;i++)beam(n,dark,[0,.8,-.5+i*.48],[side*.45,1.8,-.6+i*.55],.51,true);});
    }else if(type==='boar'){
      body(torso,dark,[0,y+.53,2.1],[4.7,4.0,4.4]);for(let i=0;i<7;i++)rock(torso,accent,[0,y+1.58,-2.3+i*.75],[.95,.95,1.15],[.38,0,0]);
      rock(head,skin,[0,-.1,snout*.85],[2.0,1.1,1.4]);for(const side of [-1,1])breakPart(head,side<0?'partRight':'partLeft',side,[side*.72,-.56,snout*.56],n=>{beam(n,pale,[0,0,0],[side*.7,-.05,.95],.70);beam(n,pale,[side*.7,-.05,.95],[side*1.25,.5,1.5],.58,true);beam(n,pale,[side*1.25,.5,1.5],[side*1.34,1.03,1.8],.34,true);});
    }else if(type==='sail'){
      body(head,skin,[0,-.05,snout*.74],[2.05,.93,snout*.85]);for(const side of [-1,1])for(let i=0;i<5;i++)beam(head,pale,[side*.75,-.35,.95+i*.48],[side*.83,-.85,1.02+i*.48],.23,true);
      for(const side of [-1,1])breakPart(torso,side<0?'partRight':'partLeft',side,[side*.5,y+.8,side*1.45],n=>{for(let i=0;i<4;i++)shape(n,geo.wedge,accent,[0,.72,-1.4+i*.83],[.62,2.1+Math.sin(i)*.7,1.23],[.21,0,side*.22]);});
      for(let i=0;i<7;i++)for(const side of [-1,1])rock(torso,accent,[side*1.75,y+.3,-4.3+i*1.32],[.85,.65,1.4]);
    }else if(type==='turtle'){
      body(torso,dark,[0,y+.38,0],[7.4,3.9,8.8]);body(torso,accent,[0,y+1.0,0],[6.3,3.1,7.6]);
      for(const side of [-1,1])breakPart(torso,side<0?'partRight':'partLeft',side,[side*2.26,y+1.2,.1],n=>{for(let i=0;i<3;i++)rock(n,i%2?accent:dark,[side*.15,.14,-2.0+i*1.85],[2.2,1.45,2.2],[.09,side*.15,side*.22]);});
      for(let i=0;i<3;i++)rock(torso,pale,[0,y+2.25,-1.8+i*1.75],[1.8,.48,1.9]);shape(jaw,geo.wedge,dark,[0,.13,1.2],[1.7,.65,1.3],[PI/2,0,0]);
    }else if(type==='ibex'){
      body(torso,dark,[0,y+.05,2.1],[3.65,3.45,3.9]);body(head,skin,[0,-.4,.5],[1.5,2.0,1.8]);beam(jaw,dark,[0,-.1,.5],[0,-.9,.7],.54,true);
      for(const side of [-1,1])breakPart(head,side<0?'partRight':'partLeft',side,[side*.55,.55,.1],n=>{const nodes=[[0,0,0],[side*.33,1.2,-.12],[side*.55,2.25,-.83],[side*.72,2.35,-1.85],[side*.77,1.65,-2.37]];for(let i=1;i<nodes.length;i++)beam(n,pale,nodes[i-1],nodes[i],.68-i*.105,i===nodes.length-1);for(let i=1;i<4;i++)rock(n,dark,nodes[i],[.49,.49,.49]);});
    }else if(type==='scorpion'){
      for(let i=0;i<4;i++)rock(torso,i%2?accent:dark,[0,y+.8,-2.8+i*1.38],[4.3-i*.18,.86,1.5]);
      for(const side of [-1,1])breakPart(head,side<0?'partRight':'partLeft',side,[side*1.25,-.02,.35],n=>{beam(n,dark,[0,0,0],[side*1.02,.05,1.55],.83);body(n,accent,[side*1.15,.16,1.95],[1.75,1.25,2.0]);beam(n,dark,[side*.83,.13,2.5],[side*.45,.2,3.7],.78,true);beam(n,dark,[side*1.54,.13,2.48],[side*1.36,.2,3.75],.72,true);});
    }else if(type==='drake'){
      const glow=mat(0xf47534,{emissive:0xff4b09,emissiveIntensity:1.05});
      for(let i=0;i<7;i++){rock(torso,dark,[0,y+1.25,-4.2+i*1.48],[2.05,1.34,1.65]);beam(torso,accent,[0,y+1.7,-4.2+i*1.48],[0,y+3.0,-4.55+i*1.48],1.1,true);}
      for(const side of [-1,1])breakPart(head,side<0?'partRight':'partLeft',side,[side*1.03,-.25,1.22],n=>{rock(n,dark,[0,0,0],[1.25,1.5,1.85]);for(let i=0;i<3;i++)rock(n,glow,[side*.56,.4-i*.42,.07],[.42,.32,1.1]);beam(n,dark,[0,.53,-.42],[side*.6,1.7,-.8],.68,true);});
    }else if(type==='bear'){
      body(torso,skin,[0,y+.55,1.8],[5.6,4.85,4.8]);for(const side of [-1,1])for(let i=0;i<4;i++)rock(torso,pale,[side*1.9,y+.75,-1.8+i*1.1],[1.55,1.7,1.7],[0,.25,side*.30]);
      for(const side of [-1,1])breakPart(head,side<0?'partRight':'partLeft',side,[side*.83,-.4,snout*.65],n=>{beam(n,pale,[0,0,0],[side*.13,-1.4,.44],.63,true);rock(n,accent,[0,.26,.04],[.54,.82,.9]);});
      rock(head,dark,[0,-.08,snout*.94],[1.25,.75,.49]);
    }else if(type==='wyvern'){
      const membrane=mat(species.accent,{side:T.DoubleSide});
      body(torso,dark,[0,y+.5,1.55],[4.4,3.8,4.5]);beam(head,pale,[0,-.1,1.1],[0,-.18,2.85],1.12,true);
      for(let i=0;i<5;i++)beam(torso,accent,[0,y+1.5,-2.3+i*.85],[0,y+2.25,-2.5+i*.85],.58,true);
      for(const side of [-1,1])breakPart(torso,side<0?'partRight':'partLeft',side,[side*1.55,y+.7,1.05],n=>{
        const joint=[0,0,0],elbow=[side*2.2,.7,-.3],tip=[side*8.9,.2,-2.2],back=[side*6.2,-.35,-4.1],inner=[side*2.65,-.45,-3.2];
        const vertices=[joint,elbow,inner,elbow,tip,back,elbow,back,inner].flat(),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();shape(n,g,membrane,[0,0,0],[1,1,1]);
        for(const [a,b] of [[joint,elbow],[elbow,tip],[elbow,back],[elbow,inner]])beam(n,dark,a,b,.36,true);
        for(let i=0;i<3;i++)beam(n,accent,[side*(2.5+i*1.45),.15,-1.1],[side*(3.4+i*1.6),-.3,-3.1-i*.28],.56,true);
      });
    }else if(type==='leviathan'||type==='whale'){
      body(torso,dark,[0,y+.36,-.7],[5.5,3.5,11.4]);body(head,skin,[0,-.12,2.0],[3.75,2.05,4.4]);body(jaw,pale,[0,-.16,1.7],[3.2,.92,3.2]);
      for(const side of [-1,1]){for(let i=0;i<5;i++)beam(head,pale,[side*1.15,-.75,1.2+i*.45],[side*1.17,-1.25,1.25+i*.45],.26,true);
        breakPart(torso,side<0?'partRight':'partLeft',side,[side*2.3,y-.15,2.1],n=>{body(n,dark,[side*.9,-.28,-.28],[2.5,.68,2.1]);beam(n,accent,[0,0,0],[side*(type==='whale'?5:3.85),-.6,-1.7],1.65,true);});
      }
      for(let i=0;i<(type==='whale'?1:4);i++)shape(torso,geo.wedge,accent,[0,y+1.55,-2.45+i*1.45],[.6,type==='whale'?2.9:2.15,1.75],[.26,0,0]);
      if(type==='whale')for(let i=0;i<4;i++)beam(jaw,dark,[0,-.3,.4+i*.4],[0,-.65,.48+i*.4],.20);
    }else if(type==='reefCrab'){
      rock(torso,dark,[0,y+.72,-.3],[6.2,2.1,6.0]);for(let i=0;i<6;i++)rock(torso,accent,[Math.cos(i*PI/3)*2.1,y+1.4,Math.sin(i*PI/3)*2.1],[1.3,.85,1.4]);
      for(const side of [-1,1])breakPart(head,side<0?'partRight':'partLeft',side,[side*1.25,.05,.25],n=>{beam(n,dark,[0,0,0],[side*1.5,.12,1.5],1.05);body(n,skin,[side*1.65,.16,2.2],[2.5,1.55,2.3]);beam(n,pale,[side*1.2,.25,2.8],[side*.72,.1,4.1],.85,true);beam(n,pale,[side*2.1,.25,2.8],[side*1.68,.1,4.2],.85,true);});
    }else if(type==='ray'){
      body(torso,skin,[0,y+.1,.2],[5.5,1.55,6.8]);body(head,pale,[0,-.15,1.4],[2.75,.78,2.35]);const membrane=mat(species.skin,{side:T.DoubleSide});
      for(const side of [-1,1])breakPart(torso,side<0?'partRight':'partLeft',side,[side*2.2,y,.2],n=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([[0,0,2],[side*6,.3,-.8],[side*2.5,-.2,-3.5],[0,0,2],[side*2.5,-.2,-3.5],[0,0,-3]].flat(),3));g.computeVertexNormals();shape(n,g,membrane,[0,0,0],[1,1,1]);for(const end of [[side*6,.3,-.8],[side*2.5,-.2,-3.5]])beam(n,accent,[0,0,0],end,.54,true);});
    }else if(type==='angler'){
      const glow=mat(0xa4f2b9,{emissive:0x60eab8,emissiveIntensity:1.4});body(head,skin,[0,.1,1.65],[4.3,3.2,3.5]);body(jaw,dark,[0,-.32,1.6],[4.1,1.65,3.2]);
      for(const side of [-1,1]){for(let i=0;i<5;i++)beam(head,pale,[side*1.42,-.7,.9+i*.43],[side*1.4,-1.65,1+i*.43],.36,true);breakPart(torso,side<0?'partRight':'partLeft',side,[side*2,y+.25,1.5],n=>{beam(n,skin,[0,0,0],[side*3.3,-.35,-1.1],1.55,true);for(let i=0;i<3;i++)rock(n,glow,[side*(.5+i*.8),.12,-i*.3],[.35,.35,.35]);});}
      beam(head,dark,[0,1.1,1],[0,3.2,2.1],.37);beam(head,dark,[0,3.2,2.1],[0,3,3.4],.26);shape(head,geo.ball,glow,[0,2.77,3.48],[.92,.92,.92]);
    }
    const tail=group(torso,[0,species.tailY,-length*.48]),stump=group(torso,tail.position.toArray());stump.visible=false;
    if(type==='scorpion'){
      const points=[[0,0,0],[0,.9,-1.25],[0,2.4,-1.9],[0,4.1,-1.4],[0,4.8,.1],[0,4.6,1.4]];for(let i=1;i<points.length;i++){beam(tail,dark,points[i-1],points[i],1.3-i*.12);rock(tail,accent,points[i],[1.3-i*.1,1.2-i*.09,1.25-i*.09]);}beam(tail,pale,points.at(-1),[0,3.3,2.25],.82,true);
    }else if(type==='sail'||type==='drake'||type==='wyvern'||type==='leviathan'||type==='whale'||type==='angler'){
      for(let i=0;i<5;i++){const s=1-i*.15;body(tail,i%2?skin:dark,[0,-i*.15,-i*1.15],[width*.57*s,1.4*s,2.6*s]);if(type==='sail')shape(tail,geo.wedge,accent,[0,.5*s-i*.1,-i*1.15],[.5,1.55*s,1.4*s],[.35,0,0]);}
      if(type==='leviathan'||type==='whale'||type==='angler')for(const side of [-1,1])beam(tail,accent,[0,-.62,-5.3],[side*(type==='whale'?4.3:3.25),-.58,-7],1.65,true);
      if(type==='wyvern')shape(tail,geo.wedge,accent,[0,-.55,-5.2],[1.75,.32,1.8],[PI/2,0,0]);
    }else if(type==='ray'){
      beam(tail,skin,[0,0,0],[0,-.06,-3.2],.55,true);beam(tail,dark,[0,-.06,-3.2],[.2,.1,-6.5],.27,true);
    }else if(type==='ibex'||type==='boar')beam(tail,dark,[0,0,0],[0,-.45,-1.45],.69,true);
    else body(tail,dark,[0,-.15,-.48],[1.15,.85,1.4]);
    if(species.tailBreak){rock(stump,skin,[0,0,-.12],[1.7,1.25,.8]);shape(stump,geo.cyl,p.bone,[0,0,-.4],[.82,.09,.82],[PI/2,0,0]);}
    const legs=[];
    for(let i=0;i<4;i++){const side=i%2?1:-1,front=i<2,hip=legY+(type==='ape'&&front?.65:0),x=side*width*.37,z=front?length*.31:-length*.31;
      const upper=group(root,[x,hip,z]),lower=group(upper,[side*(type==='scorpion'?.75:.08),-hip*.48,.14]),foot=group(lower,[side*(type==='scorpion'?.65:.04),-hip*.49,.16]);
      const girth=type==='ape'&&front?1.85:type==='ibex'?.87:type==='turtle'?1.7:type==='scorpion'?.82:1.36;
      body(upper,skin,[side*.12,-hip*.24,0],[girth,hip*.75,girth*1.2]);beam(lower,dark,[0,0,0],[0,-hip*.45,.08],girth*.78);body(foot,type==='ibex'?dark:pale,[0,0,.18],[girth*1.05,.64,girth*1.25]);
      if(type==='scorpion'||type==='reefCrab'){beam(upper,dark,[0,0,0],[side*1.5,-hip*.47,-.57],.52);beam(upper,accent,[side*1.5,-hip*.47,-.57],[side*2.2,-hip*.94,-.67],.42,true);}
      else if(['turtle','leviathan','whale','ray','angler'].includes(type))body(foot,skin,[side*.35,.08,.22],[2.5,.56,1.65]);
      else for(let j=-1;j<=1;j++)beam(foot,dark,[j*girth*.26,.08,girth*.48],[j*girth*.30,-.06,girth*.82],girth*.18,true);
      legs.push({upper,lower,foot,hip:upper.position.clone()});
    }
    return finishBeast(world,species,{root,torso,head,jaw,tail,stump,legs,parts});
  }
  function buildHornBeast(world,species){
    const root=group(world,ground(...species.home).toArray());root.rotation.y=species.heading*PI/180;const torso=group(root);
    const coat=mat(0x946544,{},'fur'),mane=mat(0x604432,{},'fur'),under=mat(0xd1ad76,{},'fur'),hoof=mat(0x403c37),antler=mat(0xe4d2a6);
    body(torso,coat,[0,4.85,0],[4.05,3.55,9.1]);body(torso,under,[0,4.0,.3],[3.42,2.1,7.8]);body(torso,coat,[0,5.0,2.9],[4.6,4.25,4.1]);body(torso,coat,[0,4.65,-3.25],[4.1,3.1,3.4]);
    for(let i=0;i<5;i++){const z=1.0+i*.68;rock(torso,mane,[0,6.6+Math.sin(i*.85)*.44,z],[2.8,1.7,1.5],[.3,0,0]);for(const side of [-1,1])rock(torso,i%2?coat:mane,[side*1.6,5.4,z],[1.3,2.6,1.65],[.2,0,side*.2]);}
    const head=group(torso,[0,5.45,4.2]);body(head,coat,[0,.5,.9],[2.5,3.8,3.5]);rock(head,mane,[0,1.3,2.25],[2.9,2.5,2.9]);body(head,under,[0,-.15,3.2],[2.1,1.38,2.9]);const jaw=group(head,[0,-.82,2.35]);rock(jaw,coat,[0,-.14,.7],[1.9,.65,2.0]);
    const parts=[];
    for(const side of [-1,1]){
      rock(head,mane,[side*1.14,.25,2.3],[.5,.62,.75]);shape(head,geo.ball,p.gold,[side*1.35,.27,2.43],[.19,.27,.29]);rock(head,coat,[side*1.18,.95,.82],[1.25,.38,1.15],[0,.35*side,side*.35]);
      const antlers=group(head,[side*.86,1.56,2.05]);beam(antlers,antler,[0,0,0],[side*.45,1.45,.27],.68);beam(antlers,antler,[side*.45,1.45,.27],[side*1.75,2.2,.15],.56,true);beam(antlers,antler,[side*.95,1.78,.20],[side*1.43,3.18,.34],.46,true);beam(antlers,antler,[side*.45,1.45,.27],[side*.9,2.55,1.30],.45,true);beam(antlers,antler,[side*1.35,2.03,.18],[side*2.36,2.29,.95],.42,true);rock(antlers,antler,[side*.45,1.45,.27],[.72,.7,.72]);
      parts.push({key:side<0?'hornRight':'hornLeft',name:side<0?'右峰角':'左峰角',node:antlers,threshold:4,material:'horn',dropName:'峰角角片'});
    }
    const tail=group(torso,[0,4.2,-4.7]);rock(tail,mane,[0,0,-.58],[1.0,1.2,1.8],[.25,0,0]);rock(tail,coat,[0,-.42,-1.2],[.69,.78,1.15]);const stump=group(torso,[0,4.2,-4.7]);stump.visible=false;
    const legs=[];for(let i=0;i<4;i++){const side=i%2?1:-1,front=i<2,upper=group(root,[side*1.58,front?4.6:4.3,front?2.65:-2.8]);body(upper,coat,[0,-.85,0],[1.35,2.75,1.65]);const lower=group(upper,[side*.1,-1.9,.10]);beam(lower,under,[0,0,0],[0,-1.85,.06],.73);rock(lower,mane,[0,-.45,0],[.85,.95,.91]);const foot=group(lower,[0,-1.83,.12]);rock(foot,hoof,[0,-.05,.16],[1.10,.85,1.22]);box(foot,hoof,[0,-.27,.38],[1.03,.30,.66]);legs.push({upper,lower,foot,hip:upper.position.clone()});}
    return finishBeast(world,species,{root,torso,head,jaw,tail,stump,legs,parts});
  }
  function buildCrocBeast(world,species){
    const root=group(world,ground(...species.home).toArray());root.rotation.y=species.heading*PI/180;const torso=group(root);
    const scaleSkin=mat(0x42685c,{},'skin'),belly=mat(0x99aa76,{},'skin'),ridge=mat(0x354d46,{},'skin'),spineMat=mat(0x789a91,{},'stone'),claw=mat(0xc6bd96);
    body(torso,scaleSkin,[0,2.75,-.1],[5.7,2.85,11.0]);body(torso,belly,[0,2.15,0],[4.8,1.85,9.9]);body(torso,ridge,[0,3.15,2.7],[5.75,3.15,4.6]);
    const parts=[];for(let row=0;row<2;row++){const spines=group(torso,[0,3.75,row===0?1.6:-2.35]);for(let j=0;j<3;j++){const z=-1.15+j*1.14;rock(spines,ridge,[0,0,z],[2.45,.95,1.45]);beam(spines,spineMat,[0,0,z],[0,2.45-Math.abs(j-1)*.45,z-.50],1.35,true);for(const side of [-1,1])beam(spines,spineMat,[side*.88,-.05,z],[side*1.60,.94,z-.22],.62,true);}parts.push({key:row?'rearSpine':'frontSpine',name:row?'腰棘':'肩棘',node:spines,threshold:4,material:'spine',dropName:'棘背棘板'});}
    for(let i=0;i<7;i++){const z=-4.4+i*1.42;for(const side of [-1,1])rock(torso,i%2?ridge:scaleSkin,[side*2.46,2.84,z],[1.16,1.4,1.9],[.13,side*.3,side*.27]);}
    const head=group(torso,[0,2.75,4.2]);body(head,ridge,[0,.32,.45],[3.7,2.4,3.4]);body(head,scaleSkin,[0,-.1,3.25],[3.3,1.48,5.5]);const jaw=group(head,[0,-.59,1.63]);body(jaw,belly,[0,-.16,1.65],[3.05,.72,4.4]);
    for(const side of [-1,1]){rock(head,ridge,[side*1.49,.75,1.35],[.84,.75,1.05]);shape(head,geo.ball,p.gold,[side*1.78,.71,1.56],[.22,.35,.32]);for(let j=0;j<5;j++)beam(head,claw,[side*.93,-.62,1.9+j*.74],[side*1.13,-1.2,2.02+j*.74],.28,true);}
    const tail=group(torso,[0,2.15,-4.7]);for(let i=0;i<5;i++){let s=1-i*.145;body(tail,i%2?scaleSkin:ridge,[0,-i*.16,-i*1.17],[2.9*s,1.65*s,2.7*s]);beam(tail,spineMat,[0,.55*s-i*.16,-i*1.17],[0,1.12*s-i*.16,-i*1.17-.4],.56*s,true);}const stump=group(torso,[0,2.15,-4.7]);stump.visible=false;
    const legs=[];for(let i=0;i<4;i++){const side=i%2?1:-1,front=i<2,upper=group(root,[side*2.25,front?2.65:2.40,front?2.75:-3.02]);body(upper,ridge,[side*.2,-.52,0],[1.85,1.9,2.05]);const lower=group(upper,[side*.35,-1.02,.15]);rock(lower,scaleSkin,[0,-.62,.04],[1.45,1.65,1.5]);const foot=group(lower,[side*.12,-1.08,.18]);body(foot,belly,[0,.07,.2],[1.75,.64,2.0]);for(let j=-1;j<=1;j++)beam(foot,claw,[j*.42,.09,.72],[j*.5,-.04,1.3],.31,true);legs.push({upper,lower,foot,hip:upper.position.clone()});}
    return finishBeast(world,species,{root,torso,head,jaw,tail,stump,legs,parts});
  }
  function finishBeast(world,species,model){
    const {root,torso,head,jaw,tail,stump,legs,parts}=model;
    // 攀爬与刀伤直接使用实际身体网格，记录时排除后续生成的割痕。
    const meshesOf=node=>{const list=[];node.traverse(o=>{if(o.isMesh)list.push(o);});return list;};
    const headMeshes=meshesOf(head),tailMeshes=meshesOf(tail),stumpMeshes=meshesOf(stump);
    const bodyMeshes=meshesOf(torso).filter(mesh=>!stumpMeshes.includes(mesh));
    const severedBodyMeshes=bodyMeshes.filter(mesh=>!tailMeshes.includes(mesh)).concat(stumpMeshes);
    const legMeshes=legs.map(leg=>meshesOf(leg.upper));
    for(const part of parts){part.parent=part.node.parent;part.local=part.node.position.clone();part.localRotation=part.node.quaternion.clone();part.meshes=meshesOf(part.node);part.broken=false;part.drop=null;}
    const ringGeometry=new T.BufferGeometry(),ringPos=new Float32Array(96*3);ringGeometry.setAttribute('position',new T.BufferAttribute(ringPos,3));const ring=new T.LineLoop(ringGeometry,new T.LineBasicMaterial({color:0xff5f42,transparent:true,opacity:.94}));ring.frustumCulled=false;ring.visible=false;world.add(ring);
    const zone=new T.Mesh(new T.RingGeometry(.94,1,96),new T.MeshBasicMaterial({color:0xff6c47,side:T.DoubleSide,transparent:true,opacity:.46,depthWrite:false}));zone.rotation.x=-PI/2;zone.visible=false;world.add(zone);
    return {species,root,torso,head,jaw,tail,stump,legs,parts,bodyMeshes,severedBodyMeshes,headMeshes,tailMeshes,legMeshes,wounds:[],ring,zone};
  }
  function buildHunter(scene){
    const root=group(scene,ground(camp.x+1,camp.z+5,.06).toArray()),model=group(root);
    rock(model,p.leather,[0,1.18,0],[.65,.8,.42]);rock(model,p.blue,[0,1.46,0],[.86,.4,.5]);rock(model,p.blue,[0,1.75,.02],[.52,.59,.51]);rock(model,p.skin,[0,1.73,.19],[.35,.34,.18]);box(model,p.wood,[0,.86,0],[.56,.14,.46]);box(model,p.bronze,[-.34,.84,-.04],[.3,.37,.26]);const cape=rock(model,p.blue,[0,.98,-.27],[.69,1.12,.22],[.2,0,0]);
    function limb(pos,length,s){const l=group(model,pos);rock(l,p.leather,[0,-length*.42,0],[s,length,s]);rock(l,p.bronze,[0,-length*.59,0],[s*1.18,length*.23,s*1.13]);return l;}
    const la=limb([.38,1.45,0],.57,.2),ra=limb([-.38,1.45,0],.57,.2),ll=limb([.18,.78,0],.69,.23),rl=limb([-.18,.78,0],.69,.23);box(ll,p.bronze,[0,-.65,.1],[.25,.19,.38]);box(rl,p.bronze,[0,-.65,.1],[.25,.19,.38]);
    // 手掌与武器共用握持点。角色局部正 Z 为前方，刀尖在待机时朝向体侧前方。
    const grip=group(ra,[0,-.51,.035]),hand=group(grip);hand.visible=false;rock(grip,p.skin,[0,0,0],[.18,.22,.18]);rock(la,p.skin,[0,-.51,.035],[.18,.22,.18]);
    const blade=group(grip);blade.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-.62,.18,.76).normalize());
    box(blade,p.leather,[0,0,0],[.105,.31,.11]);rock(blade,p.bronze,[0,-.18,0],[.15,.13,.15]);box(blade,p.bronze,[0,.19,0],[.36,.07,.13]);
    // 刀身使用菱形截面和渐尖的金属刃，侧面与正面都有清晰轮廓。
    const bladeGeometry=new T.BufferGeometry(),bladeVertices=[-.105,.23,0,0,.23,.035,.105,.23,0,0,.23,-.035,-.084,1.23,0,0,1.23,.025,.084,1.23,0,0,1.23,-.025,0,1.52,0],bladeIndices=[];
    for(let i=0;i<4;i++){const j=(i+1)%4;bladeIndices.push(i,j,i+4,j,j+4,i+4,i+4,j+4,8);}bladeIndices.push(0,2,1,0,3,2);bladeGeometry.setAttribute('position',new T.Float32BufferAttribute(bladeVertices,3));bladeGeometry.setIndex(bladeIndices);bladeGeometry.computeVertexNormals();shape(blade,bladeGeometry,p.steel,[0,0,0],[1,1,1]);
    const pickaxe=group(grip);pickaxe.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-.35,.32,.88).normalize());beam(pickaxe,p.wood,[0,-.32,0],[0,1.03,0],.13);const pickHead=group(pickaxe,[0,1.02,0]);beam(pickHead,p.steel,[-.55,.08,0],[.53,.08,0],.19);beam(pickHead,p.steel,[-.55,.08,0],[-.85,-.15,0],.19,true);beam(pickHead,p.steel,[.53,.08,0],[.84,-.12,0],.19,true);box(pickHead,p.bronze,[0,0,0],[.22,.23,.23]);pickaxe.visible=false;
    const ironSword=blade.clone(true);grip.add(ironSword);ironSword.scale.set(1.25,1.25,1.1);ironSword.visible=false;
    const spear=group(grip);spear.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-.28,.36,.89).normalize());beam(spear,p.wood,[0,-.57,0],[0,1.42,0],.085);beam(spear,p.steel,[0,1.34,0],[0,1.99,0],.25,true);spear.visible=false;
    function firearm(long){const gun=group(grip);box(gun,p.wood,[0,-.1,-.05],[.16,.33,.21],[.24,0,0]);box(gun,p.wood,[0,.05,long?.12:.16],[.19,.17,long?.76:.40]);box(gun,p.armor,[0,.14,.20],[.17,.16,.35]);beam(gun,p.steel,[0,.14,.26],[0,.14,long?1.30:.64],long?.116:.13);box(gun,p.bronze,[0,.235,.36],[.09,.07,.09]);if(long)box(gun,p.wood,[0,.01,-.59],[.20,.27,.55]);gun.visible=false;return gun;}
    const pistol=firearm(false),rifle=firearm(true),repeater=firearm(true);
    // 原创工业收容设备：双段压力腔、透明观察筒、环形吸入口和握柄。
    const captureGun=group(grip),tankMat=mat(0x5eaaa7,{metalness:.5,roughness:.25}),glassMat=mat(0x51cfc0,{transparent:true,opacity:.42,metalness:.15,roughness:.14});
    box(captureGun,p.armor,[0,-.10,-.065],[.19,.34,.24],[.24,0,0]);box(captureGun,p.wood,[0,-.12,-.065],[.155,.26,.21],[.24,0,0]);
    shape(captureGun,geo.cyl,tankMat,[0,.13,.29],[.42,.69,.42],[PI/2,0,0]);shape(captureGun,geo.cyl,glassMat,[0,.13,.19],[.32,.33,.32],[PI/2,0,0]);
    for(const z of [-.10,.39,.66])shape(captureGun,new T.TorusGeometry(.18,.035,10,30),p.steel,[0,.13,z],[1,1,1]);
    shape(captureGun,geo.cyl,p.armor,[0,.13,.67],[.35,.18,.35],[PI/2,0,0]);shape(captureGun,new T.TorusGeometry(.18,.042,12,36),p.blue,[0,.13,.78],[1,1,1]);
    for(const x of [-.23,.23]){beam(captureGun,p.bronze,[x,.13,-.13],[x,.13,.48],.075);box(captureGun,p.armor,[x,.13,.33],[.1,.21,.17]);}box(captureGun,p.gold,[0,.32,-.04],[.12,.045,.14]);captureGun.visible=false;
    box(repeater,p.blue,[0,.095,.18],[.22,.24,.52]);box(repeater,p.armor,[0,-.12,.36],[.19,.28,.19]);box(repeater,p.steel,[0,.24,.6],[.11,.09,.55]);repeater.visible=false;
    // 安眠弩使用独立的低多边形弩身、弓臂和蓝色眠羽矢。
    const sleepBow=group(grip);box(sleepBow,p.wood,[0,-.05,.12],[.17,.24,.65]);box(sleepBow,p.leather,[0,-.16,-.03],[.16,.3,.22],[.18,0,0]);beam(sleepBow,p.wood,[0,.14,.31],[-.54,.14,.45],.1);beam(sleepBow,p.wood,[-.54,.14,.45],[-.75,.14,.16],.09);beam(sleepBow,p.wood,[0,.14,.31],[.54,.14,.45],.1);beam(sleepBow,p.wood,[.54,.14,.45],[.75,.14,.16],.09);beam(sleepBow,p.bone,[-.75,.14,.16],[0,.14,-.06],.025);beam(sleepBow,p.bone,[0,.14,-.06],[.75,.14,.16],.025);beam(sleepBow,p.blue,[0,.21,.04],[0,.21,.75],.065,true);sleepBow.visible=false;
    const copperPick=pickaxe.clone(true);grip.add(copperPick);copperPick.traverse(node=>{if(node.isMesh&&node.material===p.steel)node.material=p.bronze;});copperPick.visible=false;
    const bronzeAlloy=mat(0xa98253,{metalness:.54,roughness:.33}),goldRim=mat(0xc8a25a,{metalness:.72,roughness:.29});
    const diamondFacet=mat(0xa7dce8,{metalness:.27,roughness:.19}),rubyFacet=mat(0xbe3450,{metalness:.35,roughness:.21});
    const bronzePick=pickaxe.clone(true);grip.add(bronzePick);
    bronzePick.traverse(node=>{if(node.isMesh&&node.material===p.steel)node.material=bronzeAlloy;});
    for(const y of [.60,.77,.94])box(bronzePick,p.leather,[0,y,0],[.156,.062,.15],[0,0,.24]);
    const diamondPick=group(grip);diamondPick.quaternion.copy(pickaxe.quaternion);diamondPick.visible=false;
    beam(diamondPick,p.wood,[0,-.32,0],[0,1.02,0],.135);
    for(const y of [.01,.11,.21])shape(diamondPick,geo.cyl,p.leather,[0,y,0],[.148,.052,.148]);
    box(diamondPick,p.armor,[0,1.02,0],[.38,.23,.24]);box(diamondPick,goldRim,[0,1.13,0],[.32,.07,.24]);
    for(const side of [-1,1]){
      beam(diamondPick,p.steel,[side*.16,1.08,0],[side*.59,1.12,0],.17);
      beam(diamondPick,diamondFacet,[side*.51,1.13,0],[side*.86,.88,0],.19,true);
      shape(diamondPick,geo.facet,diamondFacet,[side*.43,1.14,.075],[.18,.18,.105],[.13,0,.25*side]);
    }
    const rubyBlade=ironSword.clone(true);grip.add(rubyBlade);
    box(rubyBlade,goldRim,[0,.19,0],[.40,.065,.145]);
    for(const z of [-.038,.038])shape(rubyBlade,geo.facet,rubyFacet,[0,.49,z],[.11,.29,.07],[0,0,.23]);
    shape(rubyBlade,geo.facet,rubyFacet,[0,-.18,.045],[.135,.14,.119]);
    const copperSword=blade.clone(true);grip.add(copperSword);copperSword.scale.setScalar(.8);copperSword.traverse(node=>{if(node.isMesh&&node.material===p.steel)node.material=p.bronze;});copperSword.visible=false;
    // 斧刃、木柄和握持点独立建模，三种材料共用同一握柄及切换逻辑。
    const axeOutline=new T.Shape();axeOutline.moveTo(-.13,.77);axeOutline.lineTo(-.18,1.03);axeOutline.lineTo(.18,1.10);axeOutline.quadraticCurveTo(.39,1.26,.50,1.24);axeOutline.quadraticCurveTo(.59,.93,.50,.65);axeOutline.lineTo(.18,.80);axeOutline.closePath();
    const axeHead=new T.ExtrudeGeometry(axeOutline,{depth:.09,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.028,bevelThickness:.028});axeHead.translate(0,0,-.045);
    function makeAxe(material){const axe=group(grip);axe.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-.34,.35,.88).normalize());beam(axe,p.wood,[0,-.25,0],[0,1.14,0],.13);shape(axe,axeHead,material,[0,0,0],[1,1,1]);for(let i=0;i<3;i++)box(axe,p.leather,[0,.76+i*.095,0],[.18,.045,.22],[0,0,.27]);axe.visible=false;return axe;}
    const stoneAxe=makeAxe(p.rock),copperAxe=makeAxe(p.bronze),ironAxe=makeAxe(p.steel);
    const buildHammer=group(grip);buildHammer.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-.34,.35,.88).normalize());beam(buildHammer,p.wood,[0,-.23,0],[0,.94,0],.15);box(buildHammer,p.rock,[0,.91,0],[.66,.31,.34]);for(let i=0;i<3;i++)box(buildHammer,p.leather,[0,.68+i*.07,0],[.19,.035,.19],[0,0,.25]);buildHammer.visible=false;
    const radiationDetector=group(grip);
    box(radiationDetector,p.armor,[0,.18,0],[.33,.65,.20]);
    for(const x of [-.17,.17])box(radiationDetector,p.leather,[x,.18,0],[.044,.67,.23]);
    box(radiationDetector,p.steel,[0,.51,0],[.33,.045,.21]);
    box(radiationDetector,p.leather,[0,.29,.10],[.27,.22,.035]);
    const detectorLamp=new T.MeshBasicMaterial({color:0x9bdf9d});
    box(radiationDetector,detectorLamp,[0,.29,.124],[.22,.16,.01]).name='探测器指示灯';
    box(radiationDetector,p.gold,[-.075,.11,.109],[.08,.045,.03]);
    box(radiationDetector,p.steel,[.075,.11,.109],[.08,.045,.03]);
    beam(radiationDetector,p.steel,[.10,.50,0],[.10,.72,0],.062,true);radiationDetector.visible=false;
    function drill(industrial){const model=group(grip);model.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-.26,.20,.94).normalize());box(model,p.leather,[0,-.23,0],[.17,.45,.21]);shape(model,geo.cyl,industrial?p.blue:p.bronze,[0,.24,0],[.38,.62,.38]);box(model,p.armor,[0,.62,0],[.46,.17,.38]);beam(model,p.steel,[0,.67,0],[0,1.28,0],.17,true);for(let i=0;i<4;i++)box(model,p.steel,[0,.71+i*.11,0],[.38-i*.05,.065,.14],[0,i*.75,0]);box(model,industrial?p.gold:p.wood,[.18,.15,0],[.21,.43,.22]);model.visible=false;return model;}
    const steamDrill=drill(false),electricDrill=drill(true),steamHammer=group(grip);steamHammer.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-.36,.35,.86).normalize());beam(steamHammer,p.armor,[0,-.45,0],[0,1.12,0],.16);box(steamHammer,p.bronze,[0,.92,0],[.36,.47,.36]);box(steamHammer,p.steel,[0,1.22,0],[1.0,.34,.36]);box(steamHammer,p.armor,[.45,1.22,0],[.18,.45,.45]);steamHammer.visible=false;
    // 制作后的装备具有独立外观，初始猎人不携带这些部件。
    const harness=group(model);box(harness,p.bone,[0,1.23,.25],[.105,.79,.075],[0,0,-.45]);box(harness,p.bronze,[0,.92,.28],[.5,.16,.10]);box(harness,p.bone,[.13,1.13,-.31],[.10,.74,.08],[0,0,.42]);harness.visible=false;
    const armor=group(model);rock(armor,p.lightRock,[-.35,1.43,.035],[.39,.40,.50],[-.12,0,.25]);rock(armor,p.lightRock,[.35,1.43,.035],[.39,.40,.50],[-.12,0,-.25]);rock(armor,p.rock,[0,1.19,.24],[.48,.44,.19]);armor.visible=false;
    const diamondArmor=group(model);diamondArmor.visible=false;
    rock(diamondArmor,p.armor,[0,1.21,.22],[.66,.53,.24]);
    for(const side of [-1,1]){
      rock(diamondArmor,p.steel,[side*.35,1.45,.04],[.34,.30,.48],[-.12,0,-side*.29]);
      shape(diamondArmor,geo.facet,diamondFacet,[side*.35,1.52,.12],[.32,.22,.30],[.22,0,side*.26]);
      for(const y of [1.09,1.24,1.39])shape(diamondArmor,geo.facet,diamondFacet,[side*.12,y,.327],[.28,.22,.17],[0,side*.18,0]);
    }
    box(diamondArmor,goldRim,[0,.97,.275],[.51,.057,.18]);
    const fluoriteLamp=group(model,[.23,1.31,.31]);fluoriteLamp.visible=false;
    box(fluoriteLamp,p.armor,[0,0,0],[.15,.18,.11]);
    shape(fluoriteLamp,geo.facet,mat(0x85edb6,{emissive:0x2daa7a,emissiveIntensity:.65,roughness:.28}),[0,0,.059],[.12,.13,.09]);
    for(const y of [-.084,.084])box(fluoriteLamp,goldRim,[0,y,.027],[.16,.028,.14]);
    const hornBoots=[ll,rl].map(leg=>{const g=group(leg);rock(g,p.bone,[0,-.60,.07],[.30,.31,.38]);beam(g,p.bone,[0,-.48,-.08],[0,-.38,.18],.18,true);g.visible=false;return g;});
    const spineBracers=[la,ra].map(arm=>{const g=group(arm);rock(g,p.pineLight,[0,-.40,0],[.28,.34,.29]);beam(g,p.bone,[.10,-.41,0],[.32,-.30,.02],.14,true);g.visible=false;return g;});
    return {root,model,la,ra,ll,rl,cape,grip,hand,blade,pickaxe,pickHead,ironSword,spear,pistol,rifle,copperPick,copperSword,bronzePick,diamondPick,rubyBlade,stoneAxe,copperAxe,ironAxe,buildHammer,radiationDetector,steamDrill,electricDrill,steamHammer,repeater,sleepBow,captureGun,harness,armor,diamondArmor,fluoriteLamp,hornBoots,spineBracers};
  }
  window.Valley={T,PI,get EXTENT(){return EXTENT;},START_EXTENT,WIDE_EXTENT,chunkId,chunkArea,remoteChunk,regionRandom,ensureRemoteChunk,camp,lake,ruins,meeting,speciesList,regionalGiants,giantSpecies,biomes,biomeAt,availableBiomes,extremeCenters,oceanShore,configureWorld,currentSeed,currentTerrainVersion,river,riverDistance,clamp,mix,distance,ground,height,baseHeight,naturalHeight,waterDepth,marineAt,marineLayer,seaBiomes,marineResources,wetGround,waterAt,waterLevelAt,waterBottomAt,snapTerrain,excavatedDepth,protectedGround,digTerrain,aimBoulder,hitBoulder,refreshBoulderCracks,advanceBoulderDrops,nearbyBoulderDrop,collectBoulderDrop,tunnelPlan,tunnelStrikePoint,digTunnel,shaftPlan,digVertical,shaftTravel,knownShafts,tunnelAt,tunneling,walkFloor,tunnelCeiling,cellBounds,caveCell,caveFluid,habitable,caveRoute,caveBiomes,caveSpeciesGroups,caveBosses,knownNaturalCells,TUNNEL_HEIGHT,captureMining,restoreMining,validMining,refreshMining,miningOres,miningVeins,minerals,extraMinerals,MAX_DIG_DEPTH,pathDistance,terrainColor,p,geo,group,shape,rock,buildWorld,buildBeast,buildPrey,buildHunter,updateChunks,updateFlightVista,releaseChunks,loadedTerrainY,caveGeometryStats,chunkSnapshot,treePose,treeFelled,nearbyTree,chopTree,advanceForest,refreshForestMarks,nearbyForestResource,collectForestResource,captureForest,validForest,restoreForest,drawLoadedWorld,isChunkActive:(world,x,z)=>world.stream.active.has(chunkId(x,z))};
  window.Valley.placeMiningHighlight=placeMiningHighlight;window.Valley.updateSurfaceIce=updateSurfaceIce;
  Object.assign(window.Valley,{miningLayers,miningLayer,miningDepthAt,terrainMiningLayer,shaftMiningLayer,shaftDigWork,miningWork,miningHits});
})();
