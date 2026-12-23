/* 区域天气按世界种子和游戏内经过时间生成，所有天气都可在存档恢复时复现。 */
(() => {
  'use strict';
  const V=window.Valley,{T,clamp,mix}=V;
  const profiles={
    clear:{name:'晴朗',color:0xb9d8d1,cloud:0,visibility:1,wind:0,move:1,recovery:1,shelter:false},
    cloudy:{name:'多云',color:0xa8b5b8,cloud:.52,visibility:.9,wind:.24,move:1,recovery:1,shelter:false},
    rain:{name:'降雨',color:0x728c96,cloud:.72,visibility:.72,wind:.42,move:.91,recovery:.89,particle:'rain',shelter:false},
    storm:{name:'雷暴',color:0x4e6478,cloud:.94,visibility:.54,wind:1,move:.78,recovery:.70,particle:'rain',shelter:true},
    fog:{name:'浓雾',color:0xb2c6c4,cloud:.68,visibility:.40,wind:.12,move:1,recovery:1,shelter:false},
    snow:{name:'降雪',color:0xb5cbd6,cloud:.68,visibility:.74,wind:.35,move:.89,recovery:.83,particle:'snow',shelter:false},
    blizzard:{name:'暴风雪',color:0xb1c2d1,cloud:.87,visibility:.43,wind:1,move:.72,recovery:.66,particle:'snow',shelter:true},
    dust:{name:'沙尘暴',color:0xb39b76,cloud:.78,visibility:.45,wind:.9,move:.82,recovery:.76,particle:'dust',shelter:true},
    ash:{name:'火山灰',color:0x887e76,cloud:.82,visibility:.49,wind:.72,move:.86,recovery:.80,particle:'ash',shelter:true}
  };
  for(const [id,profile] of Object.entries(profiles))profile.id=id;
  const period=120,cellSize=1800;
  const seasonLength=900,seasons=['春','夏','秋','冬'];
  // 只有适合冬眠和低温休眠的物种参与，耐寒的鹿、狼、鸟类仍然活动。
  const winterThresholds={rock:3,croc:8,riverSail:7,lakeShell:8,sandScorpion:5,frostBear:-7,coneSquirrel:4,alpineMarmot:3,marshSnake:8,mudFrog:7,stoneLizard:7,lakeGator:8,bronzeFrog:7,roundTurtle:8,waterLizard:7,scrubLizard:5,saltLizard:5};
  function seasonAt(elapsed){const phase=(Math.max(0,elapsed)/seasonLength+2.65)%4;return {name:seasons[Math.floor(phase)],phase,offset:Math.cos((phase-1.5)*Math.PI/2)*13};}
  // 北方纬度渐冷，南方渐热；火山地热、地势与天气锋面仅作连续修正。
  const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
  const heatCache=new Map();let heatSeed=null;
  function localHeat(x,z){const world=`${V.currentSeed()}/${V.currentTerrainVersion()}`;if(world!==heatSeed){heatCache.clear();heatSeed=world;}const key=`${x},${z}`;if(heatCache.has(key))return heatCache.get(key);const b=V.biomeAt(x,z),value=b==='volcano'?22:b==='frost'?-12:b==='desert'?5:0;if(heatCache.size>=4096)heatCache.delete(heatCache.keys().next().value);heatCache.set(key,value);return value;}
  function temperatureAt(pos,elapsed,clock=12,seed=V.currentSeed()??19341){
    const altitude=Math.max(0,V.baseHeight(pos.x,pos.z)),latitude=16-28*Math.tanh(pos.z/3600);
    // 对固定采样格点插值，跨越群系和区块边界时温度保持连续。
    const radius=40,x=Math.floor(pos.x/radius)*radius,z=Math.floor(pos.z/radius)*radius,u=smooth((pos.x-x)/radius),v=smooth((pos.z-z)/radius);
    const geothermal=mix(mix(localHeat(x,z),localHeat(x+radius,z),u),mix(localHeat(x,z+radius),localHeat(x+radius,z+radius),u),v);
    const slot=Math.floor(Math.max(0,elapsed)/period),blend=smooth((Math.max(0,elapsed)%period)/period);
    const moisture=mix(field(seed,pos.x,pos.z,slot,0x1a51b006),field(seed,pos.x,pos.z,slot+1,0x1a51b006),blend);
    return latitude+seasonAt(elapsed).offset+Math.sin((clock-8)*Math.PI/12)*4-altitude*.115+geothermal-moisture*3;
  }
  function climate(pos,elapsed,clock=12){const season=seasonAt(elapsed);return {season:season.name,phase:season.phase,temperature:temperatureAt(pos,elapsed,clock)};}
  function iceAt(pos,elapsed,clock=12){if(V.seaBiomes.includes(V.biomeAt(pos.x,pos.z))||!V.wetGround(pos.x,pos.z))return 0;return smooth((-temperatureAt(pos,elapsed,clock)-.4)/4.6);}
  function winterAt(id,pos,elapsed,clock){const threshold=winterThresholds[id];if(threshold===undefined)return {enter:false,stay:false};const c=climate(pos,elapsed,clock);return {...c,enter:c.phase>=2.65&&c.temperature<=threshold,stay:(c.phase>=2.5||c.phase<.30)&&c.temperature<threshold+4};}
  function winterReady(animal,condition,dt){if(!animal.winter&&!condition.enter)return false;const winter=animal.winter||(animal.winter={cold:0,cooldown:0});winter.cooldown=Math.max(0,winter.cooldown-dt);winter.cold=clamp(winter.cold+(condition.enter&&winter.cooldown<=0?dt:-dt*2),0,12);return winter.cold>=12;}
  function wakeWinter(animal){animal.winter={cold:0,cooldown:45};}
  const wintering=animal=>animal.state==='wintering'||animal.state==='hibernating';
  function captureWinter(animal){const w=animal.winter;return w&&(w.cold>0||w.cooldown>0)?{winter:{...w}}:{};}
  function validWinter(w){return w===undefined||w&&Number.isFinite(w.cold)&&w.cold>=0&&w.cold<=12&&Number.isFinite(w.cooldown)&&w.cooldown>=0&&w.cooldown<=45;}
  // 连续噪声使相邻区域共享天气锋面；大尺度气候决定降水形态。
  function random(seed,x,z,slot,salt=0){let n=(seed^Math.imul(x,374761393)^Math.imul(z,668265263)^Math.imul(slot,1274126177)^salt)>>>0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967296;}
  function field(seed,x,z,slot,salt){const ix=Math.floor(x/cellSize),iz=Math.floor(z/cellSize),u=x/cellSize-ix,v=z/cellSize-iz,a=u*u*(3-2*u),b=v*v*(3-2*v);return mix(mix(random(seed,ix,iz,slot,salt),random(seed,ix+1,iz,slot,salt),a),mix(random(seed,ix,iz+1,slot,salt),random(seed,ix+1,iz+1,slot,salt),a),b);}
  function sample(pos,elapsed,seed=V.currentSeed()??19341){
    const biome=V.biomeAt(pos.x,pos.z),slot=Math.floor(Math.max(0,elapsed)/period),blend=smooth((Math.max(0,elapsed)%period)/period);
    const value=mix(field(seed,pos.x,pos.z,slot,0x1a51b006),field(seed,pos.x,pos.z,slot+1,0x1a51b006),blend),temp=temperatureAt(pos,elapsed,12,seed);
    let kind=value<.34?'clear':value<.49?'cloudy':value<.59?'fog':value<.77?'rain':'storm';
    if(temp<1&&kind==='rain')kind='snow';else if(temp<-2&&kind==='storm')kind='blizzard';
    else if(temp>32&&['scrub','desert','volcano'].includes(biome)&&value>.66)kind=biome==='volcano'?'ash':'dust';
    const profile=profiles[kind],angle=field(seed,pos.x,pos.z,slot,0x62a1f3)*Math.PI*2;
    return {...profile,biome,slot,angle};
  }
  function protectedAt(pos){return pos.y<-.1&&V.wetGround(pos.x,pos.z)||pos.y<V.baseHeight(pos.x,pos.z)-6&&!V.wetGround(pos.x,pos.z);}
  function movement(profile,mode,pos,boots=false){if(mode==='dive')return mix(1,profile.move,.65*clamp((pos.y+7)/7,0,1));if(protectedAt(pos))return 1;if(mode==='flight')return 1-profile.wind*.36;return boots?mix(1,profile.move,.68):profile.move;}
  // 只在相机附近维护固定数量的雨线和雪尘粒子，区块数量不会增加粒子预算。
  class WeatherVisuals{
    constructor(scene){this.count=420;this.particles=new Float32Array(this.count*3);this.rainPositions=new Float32Array(this.count*6);this.pointPositions=new Float32Array(this.count*3);this.center=new T.Vector3();this.lastTime=null;this.profile=profiles.clear;this.cloud=0;this.visibility=1;this.tint=new T.Color(profiles.clear.color);this.flash=0;this.lightningKey=null;this.thunder=false;this.opacity=0;
      const lineGeometry=new T.BufferGeometry(),pointGeometry=new T.BufferGeometry();lineGeometry.setAttribute('position',new T.BufferAttribute(this.rainPositions,3).setUsage(T.DynamicDrawUsage));pointGeometry.setAttribute('position',new T.BufferAttribute(this.pointPositions,3).setUsage(T.DynamicDrawUsage));
      this.lines=new T.LineSegments(lineGeometry,new T.LineBasicMaterial({color:0xc5e1ee,transparent:true,opacity:.48,depthWrite:false}));this.points=new T.Points(pointGeometry,new T.PointsMaterial({color:0xf0f7ff,size:.16,transparent:true,opacity:.8,depthWrite:false,sizeAttenuation:true}));
      for(const obj of [this.lines,this.points]){obj.frustumCulled=false;obj.visible=false;scene.add(obj);}this.reset();
    }
    reset(){this.lastTime=null;this.lightningKey=null;this.profile=profiles.clear;this.cloud=0;this.visibility=1;this.tint.set(profiles.clear.color);this.opacity=0;this.flash=0;this.lines.visible=this.points.visible=false;}
    seedParticles(center){this.center.copy(center);for(let i=0;i<this.count;i++)this.spawn(i,true);}
    spawn(i,initial=false){const j=i*3;this.particles[j]=(Math.random()-.5)*36;this.particles[j+1]=initial?Math.random()*25-8:17;this.particles[j+2]=(Math.random()-.5)*36;}
    update(profile,elapsed,camera,protectedSpace,mobile=false){const first=this.lastTime===null||elapsed<this.lastTime,dt=first?0:clamp(elapsed-this.lastTime,0,.08),jump=this.center.distanceTo(camera.position)>24;this.lastTime=elapsed;this.thunder=false;
      if(first||jump)this.seedParticles(camera.position);else{const offset=this.center.clone().sub(camera.position);for(let j=0;j<this.particles.length;j+=3){this.particles[j]+=offset.x;this.particles[j+1]+=offset.y;this.particles[j+2]+=offset.z;}this.center.copy(camera.position);}
      const target=protectedSpace?profiles.clear:profile,blend=first||jump||protectedSpace?1:1-Math.exp(-dt*1.3);this.cloud=mix(this.cloud,target.cloud,blend);this.visibility=mix(this.visibility,target.visibility,blend);this.tint.lerp(new T.Color(target.color),blend);this.profile=target;
      const kind=target.particle,amount=mobile?210:420,wind=target.wind,angle=target.angle??0,vx=Math.cos(angle)*wind*8,vz=Math.sin(angle)*wind*8,fall=kind==='rain'?(target.id==='storm'?22:17):kind==='snow'?2.5:1.3;
      this.opacity=kind?mix(this.opacity,1,first||jump?1:1-Math.exp(-dt*4)):0;this.lines.visible=kind==='rain';this.points.visible=!!kind&&kind!=='rain';
      if(kind){const points=this.points.material;points.color.set(kind==='snow'?0xeef7ff:kind==='dust'?0xe2ba87:0xbdb3aa);points.size=kind==='snow'?.18:.12;points.opacity=this.opacity*(kind==='snow'?.85:.62);this.lines.material.opacity=this.opacity*(target.id==='storm'?.64:.46);
        for(let i=0;i<amount;i++){const j=i*3,k=i*6;this.particles[j]+=vx*dt;this.particles[j+1]-=fall*dt;this.particles[j+2]+=vz*dt;if(this.particles[j+1]<-8)this.spawn(i);for(const axis of [0,2])if(Math.abs(this.particles[j+axis])>18)this.particles[j+axis]-=Math.sign(this.particles[j+axis])*36;const x=this.center.x+this.particles[j],y=this.center.y+this.particles[j+1],z=this.center.z+this.particles[j+2];this.pointPositions.set([x,y,z],j);const trail=target.id==='storm'?.09:.07;this.rainPositions.set([x,y,z,x-vx*trail,y+fall*trail,z-vz*trail],k);}
        this.lines.geometry.setDrawRange(0,amount*2);this.points.geometry.setDrawRange(0,amount);this.lines.geometry.attributes.position.needsUpdate=this.points.geometry.attributes.position.needsUpdate=true;
      }
      // 雷暴期间可见短暂闪电照明；雷声只在活跃游玩时由调用方触发。
      const cycle=Math.floor(elapsed/18),phase=elapsed-cycle*18,flashTime=3+random(V.currentSeed()??19341,Math.floor(this.center.x/420),Math.floor(this.center.z/420),cycle,0x6b12)*11;
      this.flash=target.id==='storm'&&phase>=flashTime&&phase<flashTime+.48?Math.max(0,1-(phase-flashTime)*2.3):0;
      if(this.flash>0&&this.lightningKey!==cycle){this.lightningKey=cycle;this.thunder=true;}
      return this;
    }
  }
  window.WildvaleWeather={profiles,period,sample,protectedAt,movement,WeatherVisuals,seasonLength,seasonAt,climate,temperatureAt,iceAt,winterAt,winterReady,wakeWinter,wintering,captureWinter,validWinter,winterThresholds};
})();
