/* 房屋使用与营地设施相同的四米格，地板、墙面和屋顶分别占位。 */
(() => {
  'use strict';
  const V=window.Valley,{T,p,geo,group,shape}=V;
  const CELL=4,ROOM_HEIGHT=2.75,MAX_TILES=400,DOOR_HALF=.78;
  const directions=[[0,1],[-1,0],[0,-1],[1,0]];
  const types={
    houseFloor:{name:'地基'},
    houseWall:{name:'墙'},
    houseWindow:{name:'窗墙'},
    houseDoor:{name:'门'},
    houseRoof:{name:'屋顶'}
  };
  const finishes={
    wood:{name:'木质',prefix:'木',icon:'wood',costs:{
      houseFloor:{wood:8,stone:4},houseWall:{wood:5},houseWindow:{wood:5},houseDoor:{wood:6},houseRoof:{wood:7}
    }},
    stone:{name:'石质',prefix:'石',icon:'stone',names:{houseDoor:'石拱木门',houseRoof:'石板屋顶'},costs:{
      houseFloor:{stone:14,wood:2},houseWall:{stone:10},houseWindow:{stone:8,wood:2},houseDoor:{stone:10,wood:4},houseRoof:{stone:12,wood:3}
    }},
    steel:{name:'钢制',prefix:'钢制',icon:'steel',requires:'steamPress',names:{houseRoof:'钢板屋顶'},costs:{
      houseFloor:{steel:5,stone:4},houseWall:{steel:4},houseWindow:{steel:3,ironIngot:1},houseDoor:{steel:5},houseRoof:{steel:4}
    }}
  };
  const key=(x,z)=>x+','+z,box=(parent,mat,pos,dimensions,rotation)=>shape(parent,geo.box,mat,pos,dimensions,rotation);
  const isEdge=kind=>kind==='houseWall'||kind==='houseWindow'||kind==='houseDoor';
  const inBounds=(x,z)=>Math.abs(x*CELL)<=V.EXTENT-CELL&&Math.abs(z*CELL)<=V.EXTENT-CELL;
  const validFinish=value=>value===undefined||typeof value==='string'&&Object.hasOwn(finishes,value);
  const finishOf=(tile,kind,dir)=>(kind==='houseFloor'?tile.floorMaterial:kind==='houseRoof'?tile.roofMaterial:tile.edges[dir]?.material)??'wood';
  const palette=material=>material==='stone'?[p.rock,p.lightRock,p.armor]:material==='steel'?[p.steel,p.steel,p.armor]:[p.wood,p.bark,p.bark];

  function wallPanel(root,x,y,w,h,material){
    if(material==='wood'){
      box(root,p.wood,[x,y,0],[w,h,.20]);
      return;
    }
    const [main,accent,trim]=palette(material);
    box(root,trim,[x,y,0],[w,h,.13]);
    if(material==='stone'){
      const rows=Math.max(1,Math.round(h/.46)),unitWidth=w/Math.max(1,Math.round(w/.70));
      for(let row=0;row<rows;row++){
        let column=0;
        for(let start=-w/2-(row%2?unitWidth/2:0);start<w/2-.005;start+=unitWidth){
          const left=Math.max(start,-w/2),right=Math.min(start+unitWidth,w/2);
          if(right-left<.06)continue;
          box(root,(row+column++)%2?main:accent,[x+(left+right)/2,y-h/2+(row+.5)*h/rows,0],[right-left-.018,h/rows-.017,.222+(row%2)*.017]);
        }
      }
    }else{
      const sheets=Math.max(1,Math.round(w/.88));
      for(let i=0;i<sheets;i++)box(root,main,[x-w/2+(i+.5)*w/sheets,y,0],[w/sheets-.024,h-.02,.16]);
      if(h>.85)for(const offset of [-h/2+.16,h/2-.16])box(root,trim,[x,y+offset,0],[w,.075,.195]);
    }
  }

  function makeHouseFloor(root,tile){
    const floor=group(root),material=finishOf(tile,'houseFloor');
    const [main,accent,trim]=palette(material);
    if(material==='wood'){
      for(let i=0;i<8;i++)box(floor,i%2?main:accent,[(i-3.5)*.50,-.12,0],[.492,.23,4]);
    }else{
      const count=material==='stone'?4:2,width=4/count;
      box(floor,trim,[0,-.135,0],[4,.24,4]);
      for(let z=0;z<count;z++)for(let x=0;x<count;x++){
        box(floor,(x+z)%2?main:accent,[(x+.5)*width-2,-.10,(z+.5)*width-2],[width-.026,.20,width-.026]);
      }
    }
    for(const x of [-1.60,1.60])for(const z of [-1.60,1.60]){
      const bottom=V.height(tile.x*CELL+x,tile.z*CELL+z)-tile.y,depth=Math.max(.15,-bottom+.08);
      box(floor,material==='steel'?p.steel:p.rock,[x,-depth/2,z],[.50,depth,.50]);
    }
    return floor;
  }

  function makeHouseEdge(root,edge,dir){
    const [dx,dz]=directions[dir],model=group(root,[dx*2,0,dz*2]),material=edge.material??'wood';
    const [main,accent,trim]=palette(material);
    const trimPanel=(x,y,w,h)=>box(model,trim,[x,y,0],[w,h,.24]);
    const panel=(x,y,w,h)=>wallPanel(model,x,y,w,h,material);
    model.rotation.y=dir*Math.PI/2;
    for(const x of [-1.9,1.9])trimPanel(x,ROOM_HEIGHT/2,.24,ROOM_HEIGHT);
    if(edge.kind==='houseDoor'){
      for(const side of [-1,1])panel(side*1.38,ROOM_HEIGHT/2,1.19,ROOM_HEIGHT);
      trimPanel(0,2.53,1.60,.44);
      const hinged=group(model,[-DOOR_HALF,0,0]);
      hinged.userData.houseDoorLeaf=true;
      hinged.rotation.y=edge.open?-Math.PI*.51:0;
      if(material==='steel'){
        box(hinged,main,[.78,1.13,0],[1.52,2.17,.135]);
        for(const y of [.33,1.13,1.93])box(hinged,trim,[.78,y,0],[1.51,.085,.175]);
      }else{
        for(let i=0;i<5;i++)box(hinged,i%2?p.wood:p.bark,[.157+.312*i,1.12,0],[.308,2.12,.13]);
      }
      box(hinged,material==='steel'?trim:p.bronze,[1.39,1.10,.125],[.13,.12,.13]);
    }else if(edge.kind==='houseWindow'){
      for(const side of [-1,1])panel(side*1.35,ROOM_HEIGHT/2,1.25,ROOM_HEIGHT);
      panel(0,.51,1.48,1.02);panel(0,2.43,1.48,.64);
      for(const y of [1.06,2.08])trimPanel(0,y,1.5,.12);
      trimPanel(0,1.56,.095,1.04);
    }else if(material==='wood'){
      for(let i=0;i<7;i++)box(model,i%2?main:accent,[0,(i+.5)*ROOM_HEIGHT/7,0],[3.76,ROOM_HEIGHT/7-.013,.20]);
    }else panel(0,ROOM_HEIGHT/2,3.76,ROOM_HEIGHT);
    return model;
  }

  function makeHouseRoof(root,material){
    const roof=group(root,[0,ROOM_HEIGHT+.02,0]),[main,accent,trim]=palette(material);
    const count=material==='stone'?6:8,width=4/count;
    for(const side of [-1,1])for(let i=0;i<count;i++){
      const z=(i+.5)*width-2,tilt=[0,0,-side*.37];
      box(roof,i%2?main:accent,[side*1.05,.41,z],[2.26,.17,width-(material==='steel'?.014:0)],tilt);
      if(material==='steel')box(roof,trim,[side*1.025,.49,z-width*.47],[2.23,.077,.035],tilt);
    }
    box(roof,trim,[0,.84,0],[.18,.13,4]);
    return roof;
  }

  class Housing{
    static types=types;
    static finishes=finishes;

    static blueprint(kind,material='wood'){
      if(!Object.hasOwn(types,kind)||!validFinish(material))return null;
      const finish=finishes[material];
      return {name:finish.names?.[kind]??finish.prefix+types[kind].name,icon:finish.icon,cost:finish.costs[kind],requires:finish.requires};
    }

    static installed(piece){return Housing.blueprint(piece.kind,finishOf(piece.tile,piece.kind,piece.dir));}

    constructor(factory){
      this.factory=factory;
      this.tiles=new Map();
      this.visuals=new Map();
    }

    at(x,z){return this.tiles.get(key(x,z));}
    atPosition(x,z){return this.at(Math.round(x/CELL),Math.round(z/CELL));}
    get player(){return this.factory.options.player();}

    reset(){
      for(const {root} of this.visuals.values())root.removeFromParent();
      this.tiles.clear();this.visuals.clear();
    }

    capture(){
      return [...this.tiles.values()].map(tile=>({...tile,edges:tile.edges.map(edge=>edge?{...edge}:null)}));
    }

    static valid(records,cells){
      if(records===undefined)return true;
      if(!Array.isArray(records)||records.length>MAX_TILES)return false;
      const occupied=new Set(cells.map(cell=>key(cell.x,cell.z))),lookup=new Map();
      for(const tile of records){
        if(!tile||!Number.isInteger(tile.x)||!Number.isInteger(tile.z)||!inBounds(tile.x,tile.z)||
          !Number.isFinite(tile.y)||tile.y< -120||tile.y>160||typeof tile.roof!=='boolean'||
          !validFinish(tile.floorMaterial)||!validFinish(tile.roofMaterial)||!tile.roof&&tile.roofMaterial!==undefined||
          !Array.isArray(tile.edges)||tile.edges.length!==4)return false;
        const id=key(tile.x,tile.z);
        if(lookup.has(id)||occupied.has(id))return false;
        if(!tile.edges.every(edge=>edge===null||edge&&isEdge(edge.kind)&&validFinish(edge.material)&&
          typeof edge.open==='boolean'&&(edge.kind==='houseDoor'||!edge.open)))return false;
        lookup.set(id,tile);
      }
      for(const tile of records){
        let supports=0;
        for(const [dir,[dx,dz]] of directions.entries()){
          const other=lookup.get(key(tile.x+dx,tile.z+dz)),opposite=other?.edges[(dir+2)%4];
          if(tile.edges[dir]&&opposite)return false;
          if(tile.edges[dir]||opposite&&Math.abs(other.y-tile.y)<.06)supports++;
        }
        if(tile.roof&&supports<2)return false;
      }
      return true;
    }

    restore(records){
      for(const record of records||[]){
        const tile={...record,edges:record.edges.map(edge=>edge?{...edge}:null)};
        this.tiles.set(key(tile.x,tile.z),tile);this.refresh(tile);
      }
    }

    opposite(tile,dir){
      const [dx,dz]=directions[dir],other=this.at(tile.x+dx,tile.z+dz);
      return other ? {tile:other,dir:(dir+2)%4} : null;
    }

    edgeAt(tile,dir){
      if(tile.edges[dir])return {tile,dir};
      const other=this.opposite(tile,dir);
      return other?.tile.edges[other.dir]?other:null;
    }

    countSupports(tile){
      return directions.filter((_,dir)=>{
        const other=this.edgeAt(tile,dir);
        return other&&Math.abs(other.tile.y-tile.y)<.06;
      }).length;
    }

    reachable(x,z){
      return !this.factory.options.underground()&&Math.hypot(this.player.x-x*CELL,this.player.z-z*CELL)<=24;
    }

    foundationHeight(x,z){
      const px=x*CELL,pz=z*CELL;
      const samples=[[0,0],[-1.86,-1.86],[-1.86,1.86],[1.86,-1.86],[1.86,1.86]].map(([dx,dz])=>[px+dx,pz+dz]);
      if(samples.some(([sx,sz])=>V.wetGround(sx,sz)||V.excavatedDepth(sx,sz)>1.1))return null;
      if(this.factory.world.obstacles.some(o=>Math.abs(o.x-px)<o.r+1.55&&Math.abs(o.z-pz)<o.r+1.55))return null;
      const ground=samples.map(([sx,sz])=>V.height(sx,sz)),high=Math.max(...ground),low=Math.min(...ground);
      const adjacent=directions.map(([dx,dz])=>this.at(x+dx,z+dz)).filter(Boolean);
      const aligned=adjacent.map(tile=>tile.y).find(y=>y>=high+.02&&y<=low+1);
      const y=aligned??high+.10;
      return y-low<=1.02?y:null;
    }

    plan(x,z,kind,dir,material){
      const tile=this.at(x,z);
      const blueprint=Housing.blueprint(kind,material);
      if(!blueprint||!Number.isInteger(dir)||dir<0||dir>3)return {error:'请选择有效的构件和材质'};
      if(blueprint.requires&&!this.factory.equipment[blueprint.requires])return {error:'钢制构件需要蒸汽压机'};
      if(!this.factory.equipment.buildHammer)return {error:'需要建筑锤'};
      if(!this.reachable(x,z))return {error:'请在附近地表建造'};
      if(!inBounds(x,z)||V.protectedGround(x*CELL,z*CELL))return {error:'此处无法搭建房屋'};
      const missing=Object.entries(blueprint.cost).some(([item,n])=>(this.factory.materials[item]??0)<n);
      if(kind==='houseFloor'){
        if(tile||this.factory.at(x,z))return {error:'此格已被占用'};
        if(this.tiles.size>=MAX_TILES)return {error:'地基数量已达上限'};
        const y=this.foundationHeight(x,z);
        if(y===null)return {error:'请选择平缓、干燥且无遮挡的地面'};
        return missing?{error:'缺少建材'}:{y,blueprint};
      }
      if(!tile)return {error:'先在此格铺地基'};
      if(kind==='houseRoof'){
        if(tile.roof)return {error:'此格已有屋顶'};
        if(this.countSupports(tile)<2)return {error:'先搭两面墙、窗墙或门'};
      }else{
        if(this.edgeAt(tile,dir))return {error:'这一侧已经有墙'};
        const edge=this.edgePosition(tile,dir),perpendicular=dir%2?'x':'z',parallel=dir%2?'z':'x';
        if(Math.abs(this.player[perpendicular]-edge[perpendicular])<.45&&
          Math.abs(this.player[parallel]-edge[parallel])<2.32)return {error:'离开墙边后再搭建'};
      }
      return missing?{error:'缺少建材'}:{tile,blueprint};
    }

    placement(x,z,kind,dir,material='wood'){
      return this.plan(x,z,kind,dir,material).error||'';
    }

    build(x,z,kind,dir,material='wood'){
      const plan=this.plan(x,z,kind,dir,material);
      if(plan.error)return plan.error;
      const {blueprint}=plan;
      const tile=plan.tile||{x,z,y:plan.y,roof:false,edges:[null,null,null,null]};
      if(kind==='houseFloor'){
        if(material!=='wood')tile.floorMaterial=material;
        this.tiles.set(key(x,z),tile);
      }else if(kind==='houseRoof'){
        tile.roof=true;
        if(material!=='wood')tile.roofMaterial=material;
      }else tile.edges[dir]={kind,open:false,...(material!=='wood'?{material}:{})};
      for(const [item,n] of Object.entries(blueprint.cost))this.factory.materials[item]-=n;
      this.refresh(tile);this.factory.options.changed();
      return '已搭建'+blueprint.name;
    }

    pieceAt(x,z,kind,dir){
      const tile=this.at(x,z);
      if(!tile)return null;
      if(kind==='houseFloor')return {tile,kind};
      if(kind==='houseRoof')return tile.roof?{tile,kind}:null;
      const found=this.edgeAt(tile,dir);
      return found?{...found,kind:found.tile.edges[found.dir].kind}:null;
    }

    remove(piece){
      if(!piece||!this.reachable(piece.tile.x,piece.tile.z))return '附近没有可拆的构件';
      const {tile,kind,dir}=piece,id=key(tile.x,tile.z);
      const blueprint=Housing.installed(piece);
      if(kind==='houseFloor'){
        if(tile.roof||tile.edges.some(Boolean))return '先拆除地基上的墙和屋顶';
        this.tiles.delete(id);
        this.visuals.get(id)?.root.removeFromParent();this.visuals.delete(id);
      }else{
        if(kind==='houseRoof'){tile.roof=false;delete tile.roofMaterial;}
        else{
          const other=this.opposite(tile,dir)?.tile;
          if(tile.roof&&this.countSupports(tile)<=2||
            other?.roof&&Math.abs(tile.y-other.y)<.06&&this.countSupports(other)<=2)return '先拆除依靠这面墙的屋顶';
          tile.edges[dir]=null;
        }
        this.refresh(tile);
      }
      for(const [item,n] of Object.entries(blueprint.cost))this.factory.materials[item]+=Math.floor(n/2);
      this.factory.options.changed();
      return '已拆除'+blueprint.name+' · 返还一半建材';
    }

    refresh(tile){
      const id=key(tile.x,tile.z),previous=this.visuals.get(id);
      previous?.root.removeFromParent();
      const root=group(this.factory.world.world,[tile.x*CELL,tile.y,tile.z*CELL]);
      const floor=makeHouseFloor(root,tile);
      const edges=tile.edges.map((edge,dir)=>edge?makeHouseEdge(root,edge,dir):null);
      const roof=tile.roof?makeHouseRoof(root,finishOf(tile,'houseRoof')):null;
      this.visuals.set(id,{root,floor,edges,roof});
    }

    nearby(pos){
      const gx=Math.round(pos.x/CELL),gz=Math.round(pos.z/CELL),tiles=[];
      for(let z=gz-1;z<=gz+1;z++)for(let x=gx-1;x<=gx+1;x++){
        const tile=this.at(x,z);
        if(tile)tiles.push(tile);
      }
      return tiles;
    }

    floorAt(x,z,y){
      const tile=this.atPosition(x,z);
      return tile&&y>=tile.y-1.06 ? tile.y : null;
    }

    sheltered(pos){
      const tile=this.atPosition(pos.x,pos.z);
      return Boolean(tile?.roof&&pos.y>=tile.y-.14&&pos.y<tile.y+ROOM_HEIGHT-.15);
    }

    edgePosition(tile,dir){
      const [dx,dz]=directions[dir];
      return {x:tile.x*CELL+dx*2,z:tile.z*CELL+dz*2};
    }

    collide(next,pos){
      for(const tile of this.nearby(next)){
        if(pos.y+1.65<tile.y||pos.y>tile.y+ROOM_HEIGHT)continue;
        for(const [dir,edge] of tile.edges.entries()){
          if(!edge)continue;
          const center=this.edgePosition(tile,dir),axis=dir%2?'x':'z',along=dir%2?'z':'x';
          const oldSide=pos[axis]-center[axis],newSide=next[axis]-center[axis],offset=Math.abs(next[along]-center[along]);
          if(offset>2.34||edge.open&&offset<DOOR_HALF-.32)continue;
          if(Math.abs(newSide)<.43||oldSide*newSide<0)next[axis]=center[axis]+(oldSide<0?-.43:.43);
        }
      }
    }

    doorTarget(pos,yaw){
      let best=null,range=2.65;
      for(const tile of this.nearby(pos))for(const [dir,edge] of tile.edges.entries()){
        if(edge?.kind!=='houseDoor'||Math.abs(pos.y-tile.y)>1.45)continue;
        const center=this.edgePosition(tile,dir),x=center.x-pos.x,z=center.z-pos.z,dist=Math.hypot(x,z);
        if(dist>=range||dist>.45&&x*Math.sin(yaw)+z*Math.cos(yaw)<dist*.47)continue;
        range=dist;best={tile,edge,dist};
      }
      return best;
    }

    toggleDoor(target){
      if(target.edge.open&&target.dist<.57)return '站离门口再关门';
      target.edge.open=!target.edge.open;
      this.refresh(target.tile);this.factory.options.changed();
      return target.edge.open?'已开门':'已关门';
    }

    demolitionTargets(pos){
      const targets=[];
      for(const tile of this.nearby(pos)){
        const visual=this.visuals.get(key(tile.x,tile.z));
        if(!visual||Math.hypot(pos.x-tile.x*CELL,pos.z-tile.z*CELL)>8||Math.abs(pos.y-tile.y)>5)continue;
        const add=(node,kind,dir)=>{
          const housing={tile,kind,dir};
          targets.push({node,housing,name:Housing.installed(housing).name});
        };
        add(visual.floor,'houseFloor');
        if(visual.roof)add(visual.roof,'houseRoof');
        visual.edges.forEach((node,dir)=>{
          if(node){
            const kind=tile.edges[dir].kind;
            add(node,kind,dir);
          }
        });
      }
      return targets;
    }

    lightMeshes(pos){
      const meshes=[];
      for(const tile of this.nearby(pos)){
        const root=this.visuals.get(key(tile.x,tile.z))?.root;
        if(!root)continue;
        root.updateWorldMatrix(true,true);
        root.traverse(node=>{if(node.isMesh&&!node.parent?.userData.houseDoorLeaf)meshes.push(node);});
      }
      return meshes;
    }
  }

  window.WildvaleHousing=Housing;
})();
