// Runs only inside the temporary application built by landscape_browser.py.
(()=>{
 {
  const {ranges,bloom,flowers,detail,buds}=portraitSet;
  const lens=new T.PerspectiveCamera(55,1.7,.12,600);
  function frame(distance,fov){
   lens.position.fromArray(wedding.stagePoint(-3,distance,1.8));
   lens.lookAt(...wedding.stagePoint(-3,.65,1.6));
   lens.fov=fov;lens.updateProjectionMatrix();lens.updateMatrixWorld();
   const {x,y:h,z}=lens.position;
   weddingTest(12,.02,{x,z,h,camera:lens,season:1,night:0,indoor:''});
  }
  frame(32,55);
  const {actors,bouquet,keepsake}=portraitSet;
  const vec=p=>new T.Vector3(...p);
  if(actors.length!==5||new Set(actors.map(a=>a.key)).size!==5)throw Error('Wedding cast');
  function joints(){
   for(const {actor,pose,root,halfWidth} of actors){
    if(!actor?.mesh?.isSkinnedMesh||actor.mesh.parent!==root)throw Error('Missing character rig');
    for(const s of [-1,1]){
     const {wrist,elbow,palm}=s>0?pose.left:pose.right;
     if(![...wrist,...elbow,...palm].every(Number.isFinite))throw Error('Invalid wrist');
     const upper=vec(elbow).distanceTo(vec([s*halfWidth,1.248,0]));
     const lower=vec(elbow).distanceTo(vec(wrist));
     if(Math.abs(upper-.216)>.001||Math.abs(lower-.258)>.001)throw Error('Stretched arm');
    }
   }
  }
  function hand(slot,side){
   const {root,pose}=actors[slot];
   root.updateMatrix();
   return vec(pose[side].wrist).applyMatrix4(root.matrix);
  }
  for(const [pose,lift] of [[0,0],[1,.5],[1,1],[2,0]]){
   wedding.pose(pose,lift);joints();
   if(hand(0,'right').distanceTo(bouquet.position)>.07)throw Error('Dropped bouquet');
   if(pose===1){
    const left=hand(0,'left'),right=hand(1,'right');
    if(!keepsake.visible||left.x>0||right.x<0||left.lerp(right,.5).distanceTo(keepsake.position)>.065)
     throw Error('Lost heart');
   }
  }
  wedding.pose(0);
  if(!ranges.length||ranges.some(({g,fine,coarse})=>g.drawRange.start!==fine||
     g.drawRange.count!==coarse||coarse>=fine||fine+coarse!==g.index.count))throw Error('Street detail');
  frame(16,11.4);
  if(ranges.some(({g,fine})=>g.drawRange.start||g.drawRange.count!==fine))throw Error('Telephoto detail');
  if(!flowers.count||flowers.count>=buds||!bloom.count||bloom.count>=buds)throw Error('Full-width bed submitted');
  const versions=()=>[bloom,flowers,detail].map(m=>m.instanceMatrix.version+':'+m.instanceColor.version).join();
  const first=versions();frame(16,11.4);
  if(first!==versions())throw Error('Stationary portrait uploaded again');
  frame(16,92);
  if(versions()===first||bloom.count!==buds||flowers.count!==buds)throw Error('Lost rows when zooming out');
 }
 const north=B.frame(southStone.x,southStone.z,southStone.a,-2);
 const left=B.frame(325.19,537.83,.5759,-2),right=B.frame(379.74,538.67,-.3346,-2);
 const q=B.frame(-301.55403228,-236.45217524,-1.408990398565,0);
 const lines=[
 ['leftOuter',left,[[-6.21,-27.7],[-6.21,8.97]]],['leftInner',left,[[6.251,-26],[6.251,7],[7.29,9.3]]],
 ['rightOuter',right,[[5.112,-30.067],[5.112,10.448]]],['rightInner',right,[[-5.139,-30.067],[-5.139,5.678],[-6.181,8.924]]],
 ['toSign',north,[[10.88,24.34],[10.78,11.57],[5.56,7.78],[-4,7.32]]],
 ['fan',north,[[-18.8,6.44],[-13,6.912],[13,6.912],[18.78,6.44]]],
 ['front',north,[[-21.78,8],[-17.42,6.89],[17.42,6.89],[23.147,8.72]]],
 ['ledgeW',north,[[-8,9.28],[-8,.963],[-4.344,.963]]],
 ['ledgeE',north,[[5,9.28],[5,.963],[-1.537,.963]]],
 ['walkToVerge',B,[[364.351,563.388],[367.12,563.702],[370.744,564.187],[375.233,565.11],[379.204,566.289],[382.884,568.14],[386.385,570.596],[389.341,573.307],[392.013,576.471],[394.482,580.587],[396.7,585.766],[398.39,590.669],[399.32,594.08],[399.74,597.245],[400.02,600.2],[400.6,604.4],[400.95,608.04],[402.119,611.37]]],
 ['pathFork',B,[[392.013,576.471],[394.811,574.49],[399.096,571.431],[402.884,568.912],[408.254,565.975],[414.607,562.722],[415.405,561.87],[416.241,561.246]]],
 ['pathS',B,[[399.096,571.431],[406.941,584.282],[412.396,591.789],[419.819,601.991],[425.97,607.841],[429.46,609.34],[433.329,610.722],[437.786,612.984],[442.162,615.244],[443.586,618.62],[445.081,620.335],[448.782,623.01],[453.366,625.892],[456.021,628.195],[458.061,630.874],[460.344,634.759],[462.082,638.898],[463.507,643.26],[464.86,646.24],[467.665,648.24],[469.803,650.22],[471.594,652.587],[472.863,654.51]]],
 ['pathNorth',B,[[442.162,615.244],[442.021,611.232],[442.384,607.118],[443.154,603.88],[443.616,600.68],[443.863,597.676],[444.281,594.21],[445.163,591.22],[446.691,587.564]]],
 ['pathDiagonal',B,[[425.97,607.841],[429.61,605.352],[432.507,603.639],[435.327,601.821],[438.013,598.971],[441.379,596.002],[444.281,594.21]]],
 ['crossDrive',B,[[316.36,507.334],[322.959,506.753],[330.224,506.131],[344.611,505.966],[360.148,505.651],[372.61,505.524],[382.673,505.381],[392.886,505.222]]],
 ['flags',B,[[358.64,478.81],[358.655,498.66]]],
 ['pondWalk',q,[[-34,7.42],[-19.436,7.42],[13.9,7.42],[33.85,7.42]]],
 ['pondNorth',q,[[-19.436,7.42],[-19.436,-11.45]]],
 ['pondSouth',q,[[13.9,7.42],[13.9,1.17],[10.413,1.17],[10.413,-8.11]]],
 ['stones',q,[[-31.92,-3.86],[-20.25,-3.55],[-18.62,-3.55],[8.7,-4.44]]],
 ['team',q,[[10.45,1.76],[20.93,1.22],[31.41,1.29]]],
 ['Ncross',q,[[-30.46,17.82],[-30.46,6.241]]],
 ['Scross',q,[[27.47,17.63],[27.47,6.733]]],
 ['sideS',q,[[33.85,8.43],[33.07,-5.04],[32.04,-11.81]]],
 ['sideN',q,[[-35.49,8.37],[-32.62,-5.04],[-29.97,-16.87]]],
 ['book1',q,[[-28.554,-3.841],[-28.554,-4.366]]],
 ['book2',q,[[-24.27,-3.621],[-24.27,-4.314]]],
 ['book3',q,[[-.534,-4.14],[-.534,-4.72]]],
 ['book4',q,[[4.116,-4.28],[4.116,-5.09]]],
 ];
 const hall=B.frame(317.7,242.05,PI-.009);
 lines.push(['northStripe',B,[[313.77,139.47],[313.77,185.6],[313.77,198.03]]],
  ['westGym',B,[[266.34,139.47],[266.34,184],[266.34,208.38]]],
  ['gymSidewalk',B,[[267.48,162.774],[302.87,162.436]]],
  ['northPaving',B,[[268.14,167.32],[333.25,167.32]]],
  ['terrace',B,[[268.14,191.4],[333.25,191.4]]],
  ['memorial',B,[[313.77,163.39],[313.77,186.65],[304.18,186.65],[304.18,183.82],[301.95,183.82],[299.9,182.03]]]);
 for(const s of [-1,1]){
  lines.push(['wing'+s,hall,[[7.88*s,72.8],[7.88*s,42.81],[36.35*s,42.81],[36.35*s,36.89]]],
    ['five'+s,hall,[[6.43*s,50.71],[6.43*s,40.88]]]);
 }
 const failures=[],arrivals=[],seats=[],s={runs:0,distance:0,step:0};
 // Query actual map results and go through the public travel handler.
 for(const [word,id] of [['南门广场','south'],['北广场','gym'],['汽轮机','xiuqi']]){
  mapState.query=word;mapState.group='全部';
  const found=mapFiltered().some(s=>s.id===id);
  mapState.query='';
  moveTo(id);
  const target=stop(id),d=hypot(target.x-walker.x,target.z-walker.z);
  scanActivities();
  arrivals.push({id,d,found,actions:offers.map(o=>o.s)});
  if(!found||d>.01||id==='south'&&!offers.some(o=>o.s.includes('连理')))failures.push(['arrival',id,d]);
 }
 // Static tests remove only moving traffic. Collision, steps, actual
 // held-key integration, cycle wheel contacts and the DOM are retained.
 const vehicles=B.traffic;
 B.traffic=null;
 releaseMotion();
 // At the west planting bed, verify the actual rental and return.
 placeWalker(292.133,162.576,0);
 const source=nearbyCycle(walker,3.9);
 changeTravel('bike');
 if(!source||!walker.bike||activeCycle!==source)failures.push(['borrow']);
 changeTravel('bike');
 if(walker.bike||activeCycle)failures.push(['return']);
 const cycle=new Set(['gymSidewalk','pathNorth','pathDiagonal','leftInner','rightInner','leftOuter','rightOuter','crossDrive','pathS','walkToVerge','pathFork','Ncross','Scross','toSign','pondWalk','pondSouth','pondNorth']);
 for(const [name,frame,raw] of lines)for(const dir of [1,-1])for(const hz of [30,60])for(const bike of cycle.has(name)?[false,true]:[false]){
  const points=frame.coords(raw);
  if(dir<0)points.reverse();
  const [x,z]=points[0];
  placeWalker(x,z);
  const p=walker;
  if(hypot(p.x-x,p.z-z)>.015){failures.push(['start',name,dir,hz,bike,x,z]);continue}
  p.bike=bike;
  pressed.add('KeyW');
  let fail=false;
  for(const [u,v] of points.slice(1)){
   const range=hypot(p.x-u,p.z-v),tolerance=bike?.61:.193;
   let frames=0;
   while(hypot(p.x-u,p.z-v)>min(tolerance,range*.42)){
    const {x:a,z:b,floor:h}=p;
    p.yaw=atan2(u-a,b-v);
    travelSteps(1/hz);
    s.distance+=hypot(p.x-a,p.z-b);s.step=max(s.step,abs(p.floor-h));
    if(++frames>hz*(3+range/2)){
     failures.push(['stuck',name,dir,hz,bike,a,b,u,v]);
     fail=true;break
    }
   }
   if(fail)break;
  }
  p.bike=false;releaseMotion();if(!fail)s.runs++;
 }
 // A player has to be able to get to a stool via the deck and stand up
 // again. Use the same offers and action dispatch as a physical E press.
 for(const seat of benchSpots){
  const x=(seat.x-q.x)*q.c-(seat.z-q.z)*q.s;
  const z=(seat.x-q.x)*q.s+(seat.z-q.z)*q.c;
  if(x< -31.5||x>30||z< -7.01||z>5.066)continue;
  let ok=false;
  for(const [dx,dz] of [[0,-.68],[0,.79],[-.691,0],[.691,0],[.35,-.62],[-.35,-.62],[0,1.04]]){
   const [a,b]=q.pt(x+dx,z+dz);
   if(!passable(a,b,.368))continue;
   placeWalker(a,b);
   scanActivities();
   const action=offers.findIndex(o=>o.s.includes('坐下'));
   if(action<0)continue;
   doInteract(action);
   ok=mode?.kind==='sit'&&abs(mode.spot.y-seat.y)<.01&&hypot(mode.spot.x-seat.x,mode.spot.z-seat.z)<.145;
   if(mode)resetActivity();
   if(ok)break;
  }
  seats.push([x,z,ok]);if(!ok)failures.push(['seat',x,z]);
 }
 // A still photograph can miss an obstruction half way along the patrol.
 // Advance a complete out-and-back leg. The eye stays close enough to
 // animate the guard, at a distance that never causes a greeting.
 const g=guards.find(g=>g.gate==='south'&&g.name==='南门巡逻员');
 const low=[Infinity,-Infinity];
 const ctx={x:335,z:543,h:0,indoor:'',season:1,night:0,camera};
 for(let j=0;j<460;j++){
  window.patrolTest(j*.1,.1,ctx);
  const z=(g.x-left.x)*left.s+(g.z-left.z)*left.c;
  low[0]=min(low[0],z);low[1]=max(low[1],z);
  const [u,v]=left.pt(6.251,z);
  if(!B.free(g.x,g.z,.31)||cycleContact(u,v,floorAt(u,v),left.s,left.c)){
   failures.push(['patrol',g.x,g.z,u,v]);break
  }
 }
 const patrol=low.map(z=>round(z*100)/100);
 if(low[1]-low[0]<15)failures.push(['patrol length',patrol]);
 B.traffic=vehicles;
 const checks=[];
 for(const [name,frame,raw] of lines)for(const dir of [1,-1])for(const offset of [0,.4,-.4]){
  const path=frame.coords(raw);
  if(dir<0)path.reverse();
  let prev=null,n=0,walk=0,grass=0,hit=0,drop=0,cross=null,first=null,t=null;
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[X,Z]=path[i],d=hypot(x-X,z-Z);
   const k=Math.ceil(d/.05);walk+=d;
   for(let j=0;j<=k;j++){
    const a=x+(X-x)*j/k+(Z-z)/d*offset,b=z+(Z-z)*j/k-(X-x)/d*offset;
    const h=floorAt(a,b,prev??Infinity);
    n++;
    if(isGrass(a,b))grass+=d/k;
    if(prev!==null&&j>0&&abs(h-prev)>drop){drop=abs(h-prev);cross=[a,b,prev,h]}
    if(!passable(a,b,.337,prev??h)){
     hit++;
     if(!first){first=[a,b];t=solids.at(a,b).filter(o=>contains2(o,a,b,.337)).map(o=>[o.x,o.z,o.w,o.d])}
    }
    prev=h;
   }
  }
  checks.push({name,dir,offset,n,walk,grass,hit,drop,cross,first,t});
 }
 return {checks,failures,arrivals,seats,s,patrol};
})()
