// The loan record outlives the builder. Each bicycle occupies exactly one
// transform, shared by all its resolutions. Move that transform only, so
// neighbours still render in the street, the mirror and the shadow pass.
const cycleIndex=new Spatial(10),parkedCycles=cycleIndex.items;
let cycleRecord=null,activeCycle=null;
function parkCycle(frame,electric=false,blue=false,dock=''){
 const bike={x:frame.x,y:frame.y,z:frame.z,a:frame.a,electric,blue,dock,ranges:new Map()};
 cycleIndex.add(bike,[[frame.x,frame.z]],4);
 return bike
}
// The same range mechanism also drives movable geometry such as door leaves.
function cycleRange(batch,start,n,instanced,bike=cycleRecord){
 const ref=batch.cycleRef||(batch.cycleRef={});
 let q=bike.ranges.get(ref);
 if(q){q.end=start+n;return}
 bike.ranges.set(ref,{start,end:start+n,instanced,backup:null})
}
function cyclePrompt(c){
 return c.blue?(c.electric?'骑小蓝共享电动车':'骑小蓝共享自行车'):'骑走这辆单车'
}
function nearbyCycle(p,r=3.3){
 if(indoor||p.x>3900)return null;
 let nearest=null,best=r*r;
 for(const a of r<=4?cycleIndex.at(p.x,p.z):parkedCycles){
  if(abs(p.x-a.x)>r||abs(p.z-a.z)>r||abs(p.y-a.y)>1.25)continue;
  const d=dist2(p.x,p.z,a.x,a.z);
  if(d<best){nearest=a;best=d}
 }
 return nearest
}
function useCycle(target=null){
 if(activeCycle===target)return;
 function offset(b,hide){
  if(!b)return;
  for(const [ref,q] of b.ranges){
   const attr=ref.attr;if(!attr)continue;
   const step=q.instanced?16:3,base=q.instanced?13:1;
   if(hide)q.backup=[];
   let k=0;
   for(let i=q.start+base;i<q.end;i+=step){
    if(hide){
     q.backup.push(attr.array[i]);attr.array[i]=-3000;
    }else attr.array[i]=q.backup[k++];
   }
   if(!hide)q.backup=null;
   attr.addUpdateRange?.(q.start,q.end-q.start);
   attr.needsUpdate=true;
  }
 }
 offset(activeCycle,false);activeCycle=target;offset(target,true);
 shadowPreset=-1
}
// Positive slope slows the rider, gravity gives a modest downhill assist.
function ridingSpeed(p,run,reverse=false,heading=p.yaw){
 // Sample the surface occupied by the tyres. On a grade-separated bridge
 // the ground below can slope in the opposite direction to the roadway.
 const dx=sin(heading),dz=-cos(heading);
 const h0=floorAt(p.x-dx,p.z-dz,p.floor);
 const h1=floorAt(p.x+dx,p.z+dz,p.floor);
 const side=reverse?-1:1,rise=(h1-h0)*side;
 const speed=(run?15.8:10.8)*clamp(1-rise*1.25,.62,1.21);
 // Long flights of steps should be crossed at walking pace, even at 7 Hz.
 const ahead=floorAt(p.x+2*side*dx,p.z+2*side*dz,p.floor);
 const grade=max(abs(rise)*.5,abs(ahead-(reverse?h0:h1)));
 return grade>.21?min(speed,max(2.4,.87/(grade-.12))):speed
}

// The rendered wheel centres are 0.496 m ahead of and behind the rider.
// Two small probes reach the tyre edges at 0.813 m without closing narrow
// parallel lanes. Keep contact bits separate so a trapped wheel can back out.
function cycleContact(x,z,y,u,v){
 const front=.55,traffic=B.traffic;
 const hit=(a,b)=>!passable(a,b,.28,y)||traffic?.blocked(a,b,.28,0,y);
 let bits=(hit(x+u*front,z+v*front)?1:0)|(hit(x-u*front,z-v*front)?2:0);
 function check(items){
  if(!items)return;
  for(const o of items){
   const dx=o.x-x,dz=o.z-z;
   if(abs(dx)>2||abs(dz)>2||abs(o.y-y)>2.12)continue;
   const d=clamp(dx*u+dz*v,-front,front);
   const r=.28+(o.role===1?.82:o.r||.31);
   if((dx-u*d)**2+(dz-v*d)**2<r*r)bits|=d>=0?1:2;
  }
 }
 check(B.dutyPosts);check(traffic?.walkers);
 return bits
}

// A pedestrian can stand closer to a rack than the length of a wheel.
// Keep the view if a short step on the same pavement makes room. Only
// align with an aisle when even the nearest free spot is too narrow.
function mountCycle(p,heading=p.yaw){
 // Retry diagonal gaps between skewed racks only if all eight initial
 // directions are blocked. A successful mount keeps its original pose.
 for(const offset of [0,PI/12,-PI/12])for(const turn of [0,PI*.25,-PI*.25,PI*.5]){
  const yaw=p.yaw+turn,u=sin(heading+turn),v=-cos(heading+turn);
  const contact=cycleContact(p.x,p.z,p.floor,u,v);
  if(!contact&&passable(p.x,p.z,.33,p.floor)){p.yaw=yaw;return true}
  let best=.81,site=null;
  for(const k of [0,1,-1,2,-2,3,-3,4]){
   const a=heading+turn+(contact&1?PI:0)+k*PI/4+offset,dx=sin(a),dz=-cos(a);
   for(let d=.1;d<best;d+=.1){
    const x=p.x+d*dx,z=p.z+d*dz,y=floorAt(x,z,p.floor);
    if(abs(y-p.floor)>.235||!passable(x,z,.284,y)||B.traffic?.blocked(x,z,.31,0,y))break;
    if(passable(x,z,.33,y)&&!cycleContact(x,z,y,u,v)){
     best=d;site={x,z,y,floor:y,yaw};break
    }
   }
  }
  if(site){Object.assign(p,site);return true}
 }
 return false
}
