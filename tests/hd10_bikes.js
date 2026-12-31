// Invoked only by hd10_bikes.py in its private test bundle.
(()=>{
 const bikes=parkedCycles,docks=B.mobility.sites.filter(it=>it.kind==='blue');
 const blue=bikes.filter(it=>it.blue),added=blue.filter(it=>it.dock);
 const pedal=bikes.filter(it=>!it.blue&&!it.electric);
 const bluePedal=blue.filter(it=>!it.electric),blueElectric=blue.filter(it=>it.electric);
 const report={bluePedal:bluePedal.length,blueElectric:blueElectric.length,pedal:pedal.length,total:bikes.length,
    added:added.length,docks:docks.length,ridden:0,returned:0,contact:0,shortest:Infinity,problems:[]};
 function test(ok,msg,...detail){if(!ok)report.problems.push([msg,...detail])}
 test(blue.length>=195&&added.length>=125&&docks.length>=29,'missing rows');
 test(pedal.length>=159&&bluePedal.length>=75&&blueElectric.length>=170,'missing fleet');
 test(bikes.every(b=>!b.electric||b.blue),'non-blue electric');
 test(added.filter(b=>b.dock.startsWith('西南门')).length>=11,'gate capacity');
 test(docks.reduce((n,v)=>n+v.count,0)===added.length,'incorrect station counts');
 for(const key of ['bluePedal','blueElectric','pedal'])test(report[key]===B.mobility.pool?.[key],'pool',key);
 for(const key of ['west','south','north','newnorth','east','xibed','stair','tower','shan','boliu',
  'central','five','shuiyi','seven','nine','westmeal','bo','ling','one','two','z1','z2','lab','grad']){
   const s=stop(key),distance=min(...added.map(b=>hypot(b.x-s.x,b.z-s.z)));
   test(distance<(['ling','z2'].includes(key)?85:49),'coverage',key,distance);
 }
 // Inspect the actual four indexed resolutions. Each span must point to
 // exactly one bike. Transform both tyre contact patches to world space
 // before sampling the walkable surface, including sloping aprons.
 const pool=new Map(),prototypes=new Map();
 for(const row of savedMeshes){
   const obj=row.obj,kind=obj.userData.poolKind;
   if(kind==null)continue;
   const p=obj.geometry.attributes.position,transform=obj.instanceMatrix;
   test(obj.userData.borrowable&&obj.isInstancedMesh&&obj.count===obj.instanceColor.count,'buffer layout');
   test(!prototypes.has(kind)||prototypes.get(kind)===p,'duplicate cycle vertices',kind);
   test(row.rounded?.length===4,'distance levels',kind);
   prototypes.set(kind,p);pool.set(transform,row);
 }
 report.models=prototypes.size;report.patches=0;
 test(prototypes.size===5,'model count');
 const contacts=new Map(),matrix=new T.Matrix4(),hit=new T.Vector3();
 function tyrePatches(g){
   if(contacts.has(g))return contacts.get(g);
   const patches=[[],[]],{axle,position}=g.attributes;
   for(const id of new Set(g.index.array)){
     if(!axle.getW(id)||position.getY(id)>.00101)continue;
     patches[+(axle.getZ(id)>0)].push(new T.Vector3().fromBufferAttribute(position,id));
   }
   contacts.set(g,patches);
   return patches;
 }
 const owners=new Set();
 for(const b of bikes){
   test(b.ranges.size===1,'transform count',b.x,b.z,b.ranges.size);
   for(const [ref,q] of b.ranges){
     const row=pool.get(ref.attr);
     test(!!row&&q.instanced&&q.end-q.start===16&&q.start%16===0,'loan buffer',b.dock);
     if(!row)continue;
     const owner=row.obj.id+'/'+q.start;
     test(!owners.has(owner),'overlapping transforms',owner);
     owners.add(owner);
     test((row.obj.userData.poolKind>=3)===b.electric,'wrong model',b.x,b.z);
     row.obj.getMatrixAt(q.start/16,matrix);
     test(abs(matrix.determinant()-1)<1e-6,'bad transform',b.x,b.z);
     for(const g of row.rounded)for(const patch of tyrePatches(g)){
       test(patch.length===2,'tyre edges',b.x,b.z,patch.length);
       if(!patch.length)continue;
       hit.set(0,0,0);
       for(const edge of patch)hit.add(edge);
       hit.multiplyScalar(1/patch.length).applyMatrix4(matrix);
       const gap=hit.y-floorAt(hit.x,hit.z,b.y);
       test(abs(gap)<.003,'tyre contact',b.dock,b.x,b.z,gap);
       test(abs(hit.y-matrix.elements[13])<.16,'tilted bike',b.dock,b.x,b.z);
       report.contact=max(report.contact,abs(gap));report.patches++;
     }
   }
 }
 test(report.patches===bikes.length*8,'tyre count');
 function coordinates(c){
   const values=[];
   for(const [ref,q] of c.ranges){
     for(let i=q.start+(q.instanced?13:1);i<q.end;i+=q.instanced?16:3)values.push(ref.attr.array[i]);
   }
   return values;
 }
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const restored=bikes.map(coordinates);
 for(const b of bikes){
   useCycle(b);
   test(coordinates(b).every(y=>y===-3000),'borrow left geometry',b.x,b.z);
   useCycle(null);
   test(same(coordinates(b),restored[bikes.indexOf(b)]),'restore mismatch',b.x,b.z);
   report.returned++;
 }
 // The two pedal cycles in the courtyard are individual parked
 // frames. Approach each from the plaza, clear the ramp and ride south.
 const grad=pedal.filter(b=>b.x>273&&b.x<314&&b.z> -771&&b.z< -767);
 test(grad.length===2,'graduate court bicycle count',grad.length);
 report.gradRides=0;
 for(const b of grad){
   const z=b.z+1.54;
   test(passable(b.x,z,.365),'graduate bicycle approach',b.x,z);
   placeWalker(b.x,z,PI);
   test(nearbyCycle(walker,3.9)===b,'graduate bicycle selection',b.x,z);
   changeTravel('bike');
   test(walker.bike&&activeCycle===b,'graduate bicycle mount',b.x,z);
   if(!walker.bike)continue;
   const start=walker.z;
   pressed.add('KeyW');
   for(let j=0;j<8;j++)travelSteps(1/30);
   pressed.clear();
   test(walker.z-start>.78,'graduate bicycle exit',b.x,z);
   changeTravel('bike');
   test(!activeCycle&&same(coordinates(b),restored[bikes.indexOf(b)]),'graduate bicycle return',b.x,z);
   report.gradRides++;
 }
 // The climbing race goes live on Fridays, Beijing time. The Xishan
 // docks overlap its start area and both actions use the bike icon.
 const xishan=docks.find(s=>s.tag==='西山生活区');
 const frame=B.frame(xishan.x,xishan.z,xishan.yaw);
 const midnight=Date.UTC(2026,11,31,16),clock=Date.now;
 try{
   for(const offset of [-1,0]){
     Date.now=()=>midnight+offset;
     placeWalker(...frame.pt(-(xishan.count-1)*.46,1.77),PI-xishan.yaw);
     const loan=nearbyCycle(walker,3.9);
     scanActivities();
     const choices=offers.map(o=>o.s);
     test(loan?.dock===xishan.tag&&choices[0]===cyclePrompt(loan),'default dock action',offset,choices);
     test(choices.includes('参加西山爬坡赛')===(offset===0),'race availability',offset,choices);
     if(loan&&choices[0]===cyclePrompt(loan)){
       doInteract();
       test(walker.bike&&activeCycle===loan,'quick borrow',offset);
       if(walker.bike)changeTravel('bike');
     }
   }
   placeWalker(-225,-29,PI);
   scanActivities();
   test(offers[0]?.s==='参加西山爬坡赛','race start',offers.map(o=>o.s));
 }finally{Date.now=clock}
 for(const site of docks){
   const items=added.filter(b=>b.dock===site.tag);
   const f=B.frame(site.x,site.z,site.yaw);
   test(items.some(b=>b.electric)&&items.some(b=>!b.electric),'missing shared model',site.tag);
   test(items.length===site.count,'row count',site.tag);
   for(const [i,b] of items.entries()){
     const u=(i-(site.count-1)*.5)*.92;
     const [x,z]=f.pt(u,1.77);
     test(!passable(b.x,b.z,.05),'missing footprint',site.tag,i);
     for(const v of [-.72,0,.72]){
       const [a,c]=f.pt(u,v);
       test(!isRoad(a,c,1.3),'road',site.tag,i);
       test(solids.at(a,c).filter(it=>contains2(it,a,c,.056)).length===1,'footprint conflict',site.tag,i,v);
       test(!overlaps(waters,a,c,1),'water',site.tag,i);
     }
     for(const c of bikes)if(c!==b)test(dist2(b.x,b.z,c.x,c.z)>.876**2,'too close',site.tag,i);
     for(let d=1.35;d<=2.95;d+=.2)test(f.free(u,d,.365),'blocked exit',site.tag,i,d);
     // Start on the road-facing side. Turn away from the stand and use
     // the same action offered by the proximity menu, then drive out.
     placeWalker(x,z,PI-site.yaw);
     const loan=nearbyCycle(walker,3.9);
     test(loan===b,'wrong cycle',site.tag,i);
     scanActivities();
     const option=offers.findIndex(o=>o.icon==='bike');
     test(offers[option]?.s===(b.electric?'骑小蓝共享电动车':'骑小蓝共享自行车'),'wrong bike action',site.tag,i);
     if(option>=0)doInteract(option);else changeTravel('bike');
     test(activeCycle===b&&walker.bike,'mount',site.tag,i);
     if(!walker.bike)continue;
     if(i)test(same(coordinates(items[i-1]),restored[bikes.indexOf(items[i-1])]),'neighbour hidden',site.tag,i);
     const before=[walker.x,walker.z];
     pressed.add('KeyW');
     for(let j=0;j<8;j++)travelSteps(1/30);
     pressed.clear();
     const distance=hypot(walker.x-before[0],walker.z-before[1]);
     report.shortest=min(report.shortest,distance);
     test(distance>.78,'cannot ride away',site.tag,i,distance);
     changeTravel('bike');
     test(!walker.bike&&!activeCycle&&same(coordinates(b),restored[bikes.indexOf(b)]),'dismount',site.tag,i);
     report.ridden++;
   }
 }
 if(added.length){
   const b=added[0],f=B.frame(b.x,b.z,b.a);
   for(let k=0;k<12;k++){
     placeWalker(...f.pt(0,1.79),PI-b.a);
     changeTravel('bike');
     test(activeCycle===b&&walker.bike,'repeat borrow',k);
     if(k%3===0)changeTravel('fly');
     else if(k%3===1)placeWalker(-4,69);
     else changeTravel('bike');
     test(!activeCycle&&!walker.bike&&same(coordinates(b),restored[bikes.indexOf(b)]),'leave',k);
   }
 }
 // Exercise both shared templates, the ordinary pedal model,
 // and the same remote classmate during all three local changes.
 report.riderFrames=0;
 const models=new Set();
 let remote=null;
 for(const loan of [blueElectric[0],bluePedal[0],pedal[0]]){
   if(!loan)continue;
   useCycle(loan);
   const person={id:'self',action:'bike',x:-10,z:149,yaw:0,color:3,look:0,room:''};
   for(let k=0;k<24;k++){
     person.x+=.08;person.y=floorAt(person.x,person.z);person.yaw=.074*k;
     person.look=(k%8)<<10;
     avatars.update([person,{...person,id:'remote',z:149.4}],elapsed+k/30,1/30);
     avatars.root.updateMatrixWorld(true);
     const local=avatars.actor('self'),mesh=local.getObjectByName('bike');
     const other=avatars.actor('remote').getObjectByName('bike');
     const point=(name,...xyz)=>new T.Vector3(...xyz).applyMatrix4(local.getObjectByName(name).matrixWorld);
     remote??=other.geometry;
     test(remote===other.geometry,'peer vehicle changed',k);
     if(!k){
       // Different paint on a common frame must be visible in the mesh.
       const pigment=mesh.geometry.attributes.color,want=new T.Color(loan.tint);
       for(let i=0;i<pigment.count;i++)if(abs(pigment.getX(i)-want.r)+
           abs(pigment.getY(i)-want.g)+abs(pigment.getZ(i)-want.b)<.0001){
         models.add(want.getHex());break
       }
     }
     for(const s of [-1,1]){
       const grip=loan.electric?[s*.239,1.039,.224]:[s*.219,.907,.386];
       test(point('手'+s).distanceTo(point('转向柱',...grip))<.0001,'grip',s,k);
       if(loan.electric){
         const sole=point('鞋'+s,0,-.0905,.034);
         test(sole.distanceTo(point('自行车架',s*.082,.289,.06+s*.018))<.0001,'footboard',s,k);
       }
     }
     report.riderFrames++;
   }
   useCycle(null);
 }
 test(models.size===3,'vehicle paint selection',models.size);
 // Changing paint must reuse the borrowed model without tinting a neighbour.
 // Inspect actual joint-local vertices, not just the bones under the mesh.
 const prototypesInUse=new Map(),touched=new Set();
 for(const b of bikes){
   const key=b.model+'/'+b.tint;
   if(touched.has(key))continue;
   touched.add(key);
   useCycle(b);
   const p={id:'self',action:'bike',x:-10,z:148,y:floorAt(-10,148),yaw:0,color:3,look:0,room:''};
   avatars.update([p,{...p,id:'remote',z:p.z+1}],elapsed+.5,1/30);
   const local=avatars.actor('self').getObjectByName('bike'),g=local.geometry;
   test(avatars.actor('remote').getObjectByName('bike').geometry===remote,'peer template was replaced',key);
   if(prototypesInUse.has(b.model))test(prototypesInUse.get(b.model)===g,'duplicate fit',key);
   prototypesInUse.set(b.model,g);
   const {position,normal,skinIndex,color}=g.attributes,paint=new T.Color(b.tint);
   const radii=new Map();
   let painted=0,spinning=0,zero=0;
   for(let i=0;i<position.count;i++){
     if(max(abs(color.getX(i)-paint.r),abs(color.getY(i)-paint.g),abs(color.getZ(i)-paint.b))<.00003)painted++;
     const k=local.skeleton.bones[skinIndex.getX(i)]?.name;
     if(k==='前轮'||k==='后轮'){
       const r=hypot(position.getY(i),position.getZ(i));
       radii.set(k,max(r,radii.get(k)||0));
       spinning++;
     }
     if(!(hypot(normal.getX(i),normal.getY(i),normal.getZ(i))>.99))zero++;
   }
   test(!zero,'invalid normal',key,zero);
   test(painted>100,'loan paint missing',key,painted);
   test(spinning>800&&radii.size===2,'wheel rig',key,spinning);
   for(const r of radii.values())test(abs(r-(b.electric?.212:.317))<.0001,'unsprung wheel',key,r);
   useCycle(null);
 }
 report.fitted=prototypesInUse.size;report.finishes=touched.size;
 test(report.fitted===5&&report.finishes>=12,'profile coverage',report.finishes);

 // First-person bars must match the same loan and keep one colour buffer
 // when a new bicycle shares the frame but has a different coat of paint.
 const bars=avatars.handlebar,grips=new Map(),swatches=new Set();
 const original=bars.visible;
 try{
   gaze(-10,1.6,148,-10,1.2,141,62);
   for(const b of bikes){
     const key=b.model+'/'+b.tint;
     if(swatches.has(key)||grips.has(b.model)&&swatches.size>=8)continue;
     swatches.add(key);
     useCycle(b);bars.visible=true;
     prepareCampusView(.016,{person:{id:'self',action:'bike',x:-10,y:0,z:148,yaw:0,color:3,look:0}});
     const g=bars.children[0].geometry,{position,color}=g.attributes,c=new T.Color(b.tint);
     if(grips.has(b.model))test(grips.get(b.model)===g,'grip buffer allocation',key);
     grips.set(b.model,g);
     let wire=0,painted=0;
     for(let i=0;i<position.count;i++){
       if(position.getZ(i)<-.17)wire++;
       if(abs(color.getX(i)-c.r)+abs(color.getY(i)-c.g)+abs(color.getZ(i)-c.b)<.0001)painted++;
     }
     test(b.model===2?!wire:wire>150,'wrong front basket',key,wire);
     test(painted>100,'wrong handlebar paint',key,painted);
   }
 }finally{bars.visible=original;useCycle(null)}
 report.grips=grips.size;
 test(grips.size===5,'first person profiles');
 avatars.update([],elapsed,.016);
 for(let i=0;i<bikes.length;i++)test(same(coordinates(bikes[i]),restored[i]),'dirty vertex buffer',i);
 report.rows=docks.map(({tag,x,z,count})=>[tag,x,z,count]);
 return report;
})()
