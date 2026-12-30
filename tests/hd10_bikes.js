// Invoked only by hd10_bikes.py in its private test bundle.
(()=>{
 const bikes=parkedCycles,docks=B.mobility.sites.filter(it=>it.kind==='blue');
 const blue=bikes.filter(it=>it.blue),added=blue.filter(it=>it.dock);
 const pedal=bikes.filter(it=>!it.electric),yellow=bikes.filter(it=>it.electric&&!it.blue);
 const report={blue:blue.length,pedal:pedal.length,yellow:yellow.length,total:bikes.length,
    added:added.length,docks:docks.length,ridden:0,returned:0,contact:0,shortest:Infinity,problems:[]};
 function test(ok,msg,...detail){if(!ok)report.problems.push([msg,...detail])}
 test(blue.length>=195&&added.length>=125&&docks.length>=29,'missing rows');
 test(pedal.length>=159&&yellow.length>=24,'lost pedal or yellow bikes');
 test(docks.reduce((n,v)=>n+v.count,0)===added.length,'incorrect station counts');
 for(const key of ['blue','pedal','yellow'])test(report[key]===B.mobility.pool?.[key],'pool',key);
 for(const key of ['west','south','north','newnorth','east','xibed','stair','tower','shan','boliu',
  'central','five','shuiyi','seven','nine','westmeal','bo','ling','one','two','z1','z2','lab','grad']){
   const s=stop(key),distance=min(...added.map(b=>hypot(b.x-s.x,b.z-s.z)));
   test(distance<(['ling','z2'].includes(key)?85:49),'coverage',key,distance);
 }
 // Measure the actual round tyre matrices after geometry commit. A body
 // origin alone would miss the rear wheel floating on a sloping apron.
 for(const b of bikes.filter(c=>c.electric)){
   let wheels=0;
   for(const [ref,q] of b.ranges){
     test(!!ref.attr,'unbound range',b.dock);
     if(!q.instanced||!ref.attr)continue;
     const a=ref.attr.array;
     for(let i=q.start;i<q.end;i+=16){
       const radius=hypot(a[i+1],a[i+9]);
       if(abs(radius-.212)>.0001||abs(a[i+5])>.001)continue;
       const h=floorAt(a[i+12],a[i+14],b.y);
       const gap=a[i+13]-radius-h;
       test(abs(gap)<.003,'tyre contact',b.dock,b.x,b.z,gap);
       report.contact=max(report.contact,abs(gap));wheels++;
     }
   }
   test(wheels===2,'wheel count',b.dock,b.x,b.z,wheels);
 }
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
 for(const site of docks){
   const items=added.filter(b=>b.dock===site.tag);
   const f=B.frame(site.x,site.z,site.yaw);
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
     test(option>=0,'missing bike action',site.tag,i);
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
 // Exercise both coloured electric templates, the ordinary pedal model,
 // and the same remote classmate during all three local changes.
 report.riderFrames=0;
 const models=new Set();
 let remote=null;
 for(const loan of [added[0],yellow[0],pedal[0]]){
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
     models.add(mesh.geometry);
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
 test(models.size===3,'vehicle template selection',models.size);
 avatars.update([],elapsed,.016);
 for(let i=0;i<bikes.length;i++)test(same(coordinates(bikes[i]),restored[i]),'dirty vertex buffer',i);
 report.rows=docks.map(({tag,x,z,count})=>[tag,x,z,count]);
 return report;
})()
