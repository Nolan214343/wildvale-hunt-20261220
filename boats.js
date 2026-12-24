/* 木船的船身、航行边界及存档。 */
(() => {
  'use strict';
  const V=window.Valley,{T,p,clamp}=V;
  const radii=[1.2,1.7,2.2,2.7,3.15,3.65,4.1];
  const angles=[0,.52,-.52,1.05,-1.05,1.57,-1.57,2.09,-2.09,2.62,-2.62,Math.PI];
  const withinWorld=(x,z)=>Math.abs(x)<V.EXTENT-3&&Math.abs(z)<V.EXTENT-3;

  function buildBoat(){
    const root=new T.Group();
    root.name='木船';
    const hullMaterials=[p.wood,p.bark].map(source=>{
      const material=source.clone();
      material.side=T.DoubleSide;
      return material;
    });
    const frame=[[-1.86,.07,.40],[-1.36,.56,.22],[-.65,.79,.13],[.62,.78,.14],[1.35,.49,.23],[1.93,.035,.44]];
    const mesh=(geometry,material,parent=root)=>{
      const part=new T.Mesh(geometry,material);
      part.castShadow=part.receiveShadow=true;
      parent.add(part);
      return part;
    };
    const board=(width,thickness,length,material,x,y,z,parent)=>{
      const part=mesh(new T.BoxGeometry(width,thickness,length),material,parent);
      part.position.set(x,y,z);
      return part;
    };
    for(const side of [-1,1]){
      for(let layer=0;layer<3;layer++){
        const positions=[],uvs=[],indices=[];
        frame.forEach(([z,width,top],i)=>{
          for(const band of [layer/3,(layer+1)/3]){
            positions.push(side*width*(.60+.40*band),top-.40*(1-band),z);
            uvs.push(i/5,band);
          }
          if(i){const a=(i-1)*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
        });
        if(side<0)indices.reverse();
        const geometry=new T.BufferGeometry();
        geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
        geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
        geometry.setIndex(indices);geometry.computeVertexNormals();
        mesh(geometry,hullMaterials[layer===2?1:0]);
      }
      for(let i=1;i<frame.length;i++){
        const [z0,w0,y0]=frame[i-1],[z1,w1,y1]=frame[i];
        const a=new T.Vector3(side*w0,y0,z0),b=new T.Vector3(side*w1,y1,z1);
        const rail=board(.065,.09,a.distanceTo(b),p.wood,(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2);
        rail.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),b.sub(a).normalize());
      }
    }
    for(let i=-3;i<=3;i++)board(.125,.08,2.65-Math.abs(i)*.29,i%2?p.bark:p.wood,i*.133,-.115,-.03);
    for(const z of [-.78,.08,.72])board(z===.08?1.42:1.24,.10,.25,p.wood,0,.16,z);
    const oars=[-1,1].map(side=>{
      const pivot=new T.Group();
      pivot.position.set(side*.74,.21,.15);
      root.add(pivot);
      board(.104,.062,1.65,p.wood,0,0,.16,pivot);
      board(.22,.072,.42,p.bark,0,0,1.06,pivot);
      return {pivot,side};
    });
    return {root,oars,hullMaterials};
  }

  class WoodenBoat{
    static maxHull=100;
    static repairAmount=25;

    constructor(){this.clear();}

    clear(){
      if(this.model){
        this.model.root.removeFromParent();
        this.model.root.traverse(child=>child.geometry?.dispose());
        this.model.hullMaterials.forEach(material=>material.dispose());
      }
      this.model=null;this.crafted=false;this.boarded=false;this.heading=0;this.speed=0;this.phase=0;this.hull=WoodenBoat.maxHull;
    }

    get position(){return this.model?.root.position;}

    capture(){
      if(!this.crafted)return undefined;
      return {position:this.position?[this.position.x,this.position.z]:null,heading:this.heading,boarded:this.boarded,hull:this.hull};
    }

    static valid(data){
      return data===undefined||Boolean(data&&Number.isFinite(data.heading)&&Math.abs(data.heading)<=Math.PI*2&&
        (data.hull===undefined||Number.isInteger(data.hull)&&data.hull>0&&data.hull<=WoodenBoat.maxHull)&&
        typeof data.boarded==='boolean'&&(data.position===null?!data.boarded:
          Array.isArray(data.position)&&data.position.length===2&&data.position.every(Number.isFinite)&&withinWorld(...data.position)));
    }

    place(parent,x,y,z,heading){
      this.model=buildBoat();
      this.position.set(x,y,z);
      this.heading=heading;
      this.updateHullAppearance();
      this.pose();
      parent.add(this.model.root);
    }

    restore(parent,data,surface){
      this.clear();
      if(!data)return;
      this.crafted=true;
      this.hull=data.hull??WoodenBoat.maxHull;
      if(!data.position)return;
      const [x,z]=data.position,level=surface(x,z);
      if(level===null)return;
      this.place(parent,x,level,z,data.heading);
      this.boarded=data.boarded;
    }

    pack(){
      const hull=this.hull;
      this.clear();
      this.crafted=true;
      this.hull=hull;
    }

    damage(amount){
      this.hull=Math.max(0,this.hull-amount);
      this.updateHullAppearance();
    }

    repair(){
      this.hull=Math.min(WoodenBoat.maxHull,this.hull+WoodenBoat.repairAmount);
      this.updateHullAppearance();
    }

    updateHullAppearance(){
      const tint=.55+.45*this.hull/WoodenBoat.maxHull;
      this.model?.hullMaterials.forEach((material,i)=>material.color.copy(i?p.bark.color:p.wood.color).multiplyScalar(tint));
    }

    near(pos){
      return !!this.position&&Math.hypot(pos.x-this.position.x,pos.z-this.position.z)<4.2&&
        Math.abs(pos.y-this.position.y)<1.75;
    }

    static clearance(x,z,heading,surface){
      if(!withinWorld(x,z))return null;
      const level=surface(x,z,true),dx=Math.sin(heading),dz=Math.cos(heading);
      if(level===null||[[dx,dz],[-dx,-dz],[dz*.56,-dx*.56],[-dz*.56,dx*.56]].some(([ox,oz])=>surface(x+ox,z+oz,true)===null))return null;
      return level;
    }

    static launchSite(pos,heading,surface){
      for(const radius of radii)for(const angle of angles){
        const bearing=heading+angle,x=pos.x+Math.sin(bearing)*radius,z=pos.z+Math.cos(bearing)*radius;
        for(const direction of [bearing,bearing+Math.PI/2]){
          const level=WoodenBoat.clearance(x,z,direction,surface);
          if(level!==null)return {x,z,level,heading:Math.atan2(Math.sin(direction),Math.cos(direction))};
        }
      }
      return null;
    }

    step(input,dt,surface){
      const {x,z}=this.position,strength=Math.min(1,input.length());
      if(strength>.025){
        const target=Math.atan2(input.x,input.z),turn=target-this.heading;
        this.heading+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-3.5*dt,3.5*dt);
        this.heading=Math.atan2(Math.sin(this.heading),Math.cos(this.heading));
      }
      this.speed+=(strength*6.8-this.speed)*Math.min(1,dt*(strength>.025?2.9:3.7));
      if(this.speed>.035){
        const nx=x+Math.sin(this.heading)*this.speed*dt,nz=z+Math.cos(this.heading)*this.speed*dt;
        const level=WoodenBoat.clearance(nx,nz,this.heading,surface);
        if(level===null)this.speed=0;
        else this.position.set(nx,level,nz);
      }else this.speed=0;
      this.phase+=dt*this.speed*1.6;
      this.pose();
    }

    pose(){
      const {root,oars}=this.model;
      root.rotation.set(0,this.heading,0);
      for(const {pivot,side} of oars){
        const stroke=Math.sin(this.phase)*Math.min(.53,this.speed*.13);
        pivot.rotation.set(.14+Math.cos(this.phase)*Math.min(.27,this.speed*.06),side*(1.32+stroke),0);
      }
    }
  }

  window.WildvaleBoat=WoodenBoat;
})();
