// Campus map shares the world coordinates, including moved paths and entrances.
// Routing uses the walking collision volumes. Stairs are checked from the approach
// side, testing both the street under the old footbridge and the deck above it.
const mapState={x:-220,z:-233,scale:0,group:'全部',query:'',chosen:'',pointer:null,last:[],lastZoom:0,fit:'campus'};
// Keep the full painted atlas for panning. Frame the actual campus and all
// stops when opening the map, without charging the atlas margins twice.
const campusAtlas={left:-1280,top:-1216,width:2048,height:1888};
let campusExtent;
let route=null,routeJob=0;
function clearRoute(){routeJob++;route=null;dom('objective').hidden=true}
function nextTrailPoint(resuming=false){
 const t=trailData.find(k=>k.id===profile.trail);
 if(!t)return;
 const s=t.stops.find(id=>!profile.visits.includes(id));
 if(!s){
  toast('走完「'+t.name+'」了，去手册换上新称号吧','flag',4400);
  profile.trail='';clearRoute();saveProgress();return;
 }
 if(!indoor&&route?.target.id!==s)startRoute(stop(s),resuming);
}
function pickTrail(key){
 if(key===profile.trail){profile.trail='';clearRoute();saveProgress();openPage('trails');return}
 profile.trail=key;saveProgress();closePage();if(indoor)exitRoom();nextTrailPoint();
}
function meters(m){return m>=1000?(m*.001).toFixed(m<2000?2:1)+' km':round(m)+' m'}
// A point below the cut-and-cover roof must not inherit steps, shrubs
// or road costs from the plaza directly above it.
function inTube(x,z,y){
 return nearTube(x,z)&&typeof boyuanTube!=='undefined'&&boyuanTube.inside(x,z,y)
}
function canWalkSegment(x,z,y,X,Z,r=.32,step=.113){
 const n=Math.ceil(hypot(X-x,Z-z)/step);
 for(let j=1;j<=n;j++){
  const a=mix(x,X,j/n),b=mix(z,Z,j/n);
  const layers=routeCells.at(a,b);
  if((layers&routeBarrier||r>routeRadius)&&!passable(a,b,r,y))return NaN;
  const h=layers&routeDeck?floorAt(a,b,y):terrain(a,b);
  if(h>y+.286||h<y-.56)return NaN;
  // Skimming a corner can put two risers under one foot between samples.
  // Allow for the stair edge while preserving the passage under a high deck.
  if(layers&routeDeck&&step<=.12&&!inTube(a,b,y))for(const w of walkable.at(a,b)){
   if(w.h<=y+.286||w.clearance&&w.h-y>2&&w.h-terrain(a,b)>2.5)continue;
   if(contains2(w,a,b,routeEdge))return NaN;
  }
  y=h;
 }
 return y;
}
const routeFloor=t=>floorAt(t.x,t.z,t.floor);
const routeDistance=(a,b)=>hypot(a.x-b.x,a.z-b.z,a.y-b.y);
const routePause=()=>window.scheduler?.yield?window.scheduler.yield():new Promise(f=>setTimeout(f,0));

// Follow mapped paths and residential streets when possible. A busy
// perimeter road is still usable but less attractive than a footway.
function routeCost(x,z){
 let cost=1.76;
 for(const {rd,a,b} of roadHash.at(x,z)){
  if(segD2(x,z,a,b)>(rd.w*.5+.46)**2)continue;
  if(rd.k==='footway'||rd.k==='steps'||rd.k==='pedestrian')return .94;
  cost=min(cost,rd.k==='secondary'||rd.k==='tertiary'||rd.k==='secondary_link'?1.42:1);
 }
 return cost;
}

// A student's walk should follow the pavement drawn under the player's
// feet. The same metre grid also contains courtyards, ramps and local paths
// missing from the street graph. Allow short crossings and unpaved gaps.
function footCost(x,z,lawnCost=3.2){
 let shoulder=false,road=0,walk=false;
 for(const {rd,a,b} of roadHash.at(x,z)){
  const d=segD2(x,z,a,b),w=rd.w*.5;
  if(d>(w+1.8)**2)continue;
  if(rd.k==='footway'||rd.k==='steps'||rd.k==='pedestrian'||rd.k==='path'){
   if(d<(w+.19)**2)walk=true;
  }else if(d<(w-.08)**2){
   road=max(road,B.motorEdges?.has(a)?4:2.2)
  }else shoulder=true;
 }
 if(road)return road;
 if(isGrass(x,z))return lawnCost;
 return walk?.89:shoulder?.94:1
}
function footLine(a,b,lawnCost){
 const d=hypot(a.x-b.x,a.z-b.z),n=max(1,Math.ceil(d/.92));
 let cost=0;
 for(let i=0;i<n;i++){
  const t=(i+.5)/n;
  const x=mix(a.x,b.x,t),z=mix(a.z,b.z,t);
  cost+=inTube(x,z,mix(a.y,b.y,t))?1:footCost(x,z,lawnCost)
 }
 return cost*d/n
}

// Weighted A* in a local grid. The deck and the pavement below are two
// different vertices, even if they have exactly the same map coordinates.
async function searchWalk(start,end,job,step,limit,onFoot=false,lawnCost){
 const sx=start.x,sz=start.z,tx=end.x,tz=end.z,ty=routeFloor(end);
 const heap=[],nodes=new Map();
 function key(i,j,x,z,from,layers=routeCells.at(x,z)){
  const base=(i*4096+j)*3;
  if(!(layers&routeDeck))return base;
  if(inTube(x,z,from))return base+2;
  return walkable.at(x,z).length&&floorAt(x,z,from)>terrain(x,z)+2.5?base+1:base;
 }
 function add(n){
  let i=heap.length;
  while(i>0){let p=(i-1)>>1;if(heap[p].f<=n.f)break;heap[i]=heap[p];i=p}
  heap[i]=n;
 }
 function pop(){
  let top=heap[0],last=heap.pop(),i=0;
  if(heap.length){
   while(true){
    let c=i*2+1;if(c>=heap.length)break;
    if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;
    if(heap[c].f>=last.f)break;
    heap[i]=heap[c];i=c;
   }
   heap[i]=last;
  }
  return top;
 }
 let factor=lawnCost?1.48:onFoot?1.6:step<2?2.12:1.84;
 let relaxAt=onFoot&&!lawnCost?limit*.3:Infinity;
 const cost=onFoot?footCost:routeCost;
 const dirs=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]];
 const origin={x:sx,z:sz,y:start.floor,i:0,j:0};
 nodes.set(key(0,0,sx,sz,start.floor),origin);add({node:origin,f:0,g:0,prev:null});
 let until=performance.now()+5,opened=0;
 for(let seq=0;heap.length&&opened<limit;seq++){
  if(!(seq%12)&&performance.now()>=until){
   await routePause();if(job!==routeJob)return null;
   until=performance.now()+5;
  }
  // Going around a long wall or the lake can exhaust a lawn-averse search.
  // Gradually favour the goal without discarding useful junctions. The
  // collision check and node budget stay the same at both thresholds.
  if(opened>=relaxAt){
   factor=relaxAt<limit*.5?2.1:3;
   relaxAt=relaxAt<limit*.5?limit*.6:Infinity;
   for(const e of heap.splice(0)){
    if(e.node.closed)continue;
    e.f=e.g+factor*hypot(e.node.x-tx,e.node.z-tz);
    add(e)
   }
  }
  // Defer the swept collision test until an edge actually wins the queue.
  // If it is blocked the other approaches to this cell are still available.
  const edge=pop(),a=edge.node,from=edge.prev;
  if(a.closed)continue;
  if(from){
   const h=canWalkSegment(from.x,from.z,from.y,a.x,a.z,.34,onFoot||step<2?.113:.24);
   if(!Number.isFinite(h)||abs(h-a.y)>=.16)continue;
  }
  a.closed=true;a.g=edge.g;a.prev=from;opened++;
  if(dist2(a.x,a.z,tx,tz)<=(step*2.2)**2){
   const h=canWalkSegment(a.x,a.z,a.y,tx,tz,.308);
   if(abs(h-ty)<.16){
    const list=[{x:tx,z:tz,y:h}],path=[];
    for(let n=a;n;n=n.prev)list.push(n);
    list.reverse();
    // Keep path simplification from cutting diagonally across a lawn or
    // a carriageway. Integrate each original edge once, on demand.
    const effort=[0],stretch=lawnCost?1.04:1.13,margin=lawnCost?0.75:2.75;
    // Check even single edges at walking resolution. The coarse probe
    // alone can miss a short riser or clip the end of a diagonal wall.
    for(let j=0;j<list.length-1;){
     if(performance.now()>=until){
      await routePause();if(job!==routeJob)return null;
      until=performance.now()+5;
     }
     const a=list[j];path.push({x:a.x,z:a.z,y:a.y});
     let k=min(j+(onFoot?13:7),list.length-1);
     if(onFoot)for(let m=effort.length;m<=k;m++)effort[m]=effort[m-1]+footLine(list[m-1],list[m],lawnCost);
     for(;k>j;k--){
      const b=list[k];
      if(onFoot&&k>j+1&&footLine(a,b,lawnCost)>(effort[k]-effort[j])*stretch+margin)continue;
      const h=canWalkSegment(a.x,a.z,a.y,b.x,b.z,k===list.length-1?.308:.32);
      if(abs(h-b.y)<.16)break;
     }
     if(k===j)return null;
     j=k;
    }
    path.push(list[list.length-1]);
    return path;
   }
  }
  for(const [di,dj] of dirs){
   const i=a.i+di,j=a.j+dj,x=sx+i*step,z=sz+j*step;
   const layers=routeCells.at(x,z),id=key(i,j,x,z,a.y,layers);
   let b=nodes.get(id);
   if(b===null||b?.closed)continue;
   if(!b){
    if(layers&routeBarrier&&!passable(x,z,routeRadius,a.y)){nodes.set(id,null);continue}
    b={x,z,i,j,y:layers&routeDeck?floorAt(x,z,a.y):terrain(x,z),
     rate:inTube(x,z,a.y)?1:cost(x,z,lawnCost)};
    nodes.set(id,b);
   }
   const len=(di*dj?Math.SQRT2:1)*step;
   const bend=a.prev&&(a.i-a.prev.i!==di||a.j-a.prev.j!==dj);
   const g=a.g+len*b.rate+(bend?.36:0)+abs(b.y-a.y)*1.36;
   add({node:b,prev:a,g,f:g+factor*hypot(x-tx,z-tz)});
  }
 }
 return null;
}
// At a long lawn crossing, look for an earlier turn onto a paved walk.
// Do not trigger on grass below bridges and steps. Budget two short
// searches and compare each alternative at the same rate as the old path.
async function skirtLawns(path,job){
 let run=0,tried=0,first=0;
 const lawnCost=5.2;
 const score=L=>L.reduce((v,p,j)=>j?v+footLine(L[j-1],p,lawnCost):v,0);
 for(let i=1;i<path.length&&tried<2;i++){
  const a=path[i-1],b=path[i],d=hypot(a.x-b.x,a.z-b.z),n=Math.ceil(d/.92);
  for(let j=0;j<n;j++){
   const t=(j+.5)/n,x=mix(a.x,b.x,t),z=mix(a.z,b.z,t);
   if(inTube(x,z,mix(a.y,b.y,t))||!isGrass(x,z)||overlaps(walkable,x,z,.025)){run=0;continue}
   run+=d/n;
   if(run<7.5)continue;
   // Start a block before the crossing to allow a turn at an earlier junction.
   let lo=i-1;
   for(let back=0;lo>first&&back<90;lo--)back+=routeDistance(path[lo-1],path[lo]);
   const hi=min(path.length-1,i+3),s=path[lo],e=path[hi];
   await routePause();if(job!==routeJob)return null;
   const alt=await searchWalk({...s,floor:s.y},{...e,floor:e.y},job,1.85,690,true,lawnCost);
   if(job!==routeJob)return null;
   // The last edge will be an interior segment again after rejoining.
   const p=alt?.[alt.length-2];
   if(p&&abs(canWalkSegment(p.x,p.z,p.y,e.x,e.z)-e.y)<.01&&score(alt)+2<score(path.slice(lo,hi+1))){
    path.splice(lo+1,hi-lo-1,...alt.slice(1,-1));
    i=lo+alt.length-1;
   }else i=hi;
   first=i;tried++;run=0;break;
  }
 }
 return path;
}
// Between the two retaining walls a pedestrian can only reach the
// surface around an end of the approach. A coarse global grid cannot
// reliably resolve the metre-wide inspection paths inside both bores.
function tubeAccess(p){
 if(p.x< -815||p.x> -580||p.z< -670||p.z> -17||typeof boyuanTube==='undefined')return null;
 const tube=boyuanTube,s=tube.station(p.x,p.z),d=tube.across(p.x,p.z,s);
 if(s<=tube.start||s>=tube.end||abs(d)>=12.75)return null;
 const y=routeFloor(p);
 return abs(y-tube.floor(s,d))<.16?{x:p.x,z:p.z,y,s,d}:null;
}
async function walkTube(start,end,job,a,b){
 const t=boyuanTube,below=a||b,other=a?end:start;
 const side=q=>q.d<0?-1:1,edge=12.19;
 const point=(s,d)=>{
  const [x,z]=t.pt(s,d);
  return {x,z,y:floorAt(x,z,t.floor(s,d)),s,d};
 };
 // Both the road bend and the height profile are sampled in station
 // coordinates. Validate the actual chords in their walking direction.
 function run(path,s,d){
  const p=path.at(-1),n=Math.ceil(abs(s-p.s)/8.5);
  for(let i=1;i<=n;i++)path.push(point(mix(p.s,s,i/n),d));
 }
 function checked(path){
  const simple=[];
  for(const {x,y,z} of path){
   const p=simple.at(-1);
   if(p){
    if(dist2(x,z,p.x,p.z)<.000001)continue;
    const h=canWalkSegment(p.x,p.z,p.y,x,z,.284);
    if(!Number.isFinite(h)||abs(h-y)>.16)return null;
   }
   simple.push({x,y,z});
  }
  if(simple.length===1)simple.push({...simple[0]});
  return simple;
 }
 const lane=edge*side(below);
 const onEdge=()=>[below,point(below.s,lane)];
 if(a&&b&&side(a)===side(b)){
  if(abs(a.s-b.s)<2){
   const direct=checked([a,b]);
   if(direct)return direct;
  }
  const path=onEdge();
  run(path,b.s,lane);path.push(b);
  return checked(path);
 }
 const otherS=t.station(other.x,other.z);
 const distance=s=>{
  const [x,z]=t.pt(s,lane);
  return abs(s-below.s)+hypot(x-other.x,z-other.z);
 };
 const exits=[t.start,t.end].sort((x,y)=>distance(x)-distance(y));
 for(const exit of exits){
  const north=exit===t.start,dir=north?-1:1;
  const path=onEdge();
  if(a&&b){
   // Change sides beyond the last painted chevron, never through the
   // centre wall, rounded island or the striped area between ramps.
   const s=exit+dir*26.6;
   run(path,s,lane);
   path.push(point(s,-lane));
   run(path,b.s,-lane);path.push(b);
   const joined=checked(path);
   if(joined)return joined;
   continue;
  }
  const s=exit+dir*2.14;
  run(path,s,lane);
  const walk=north?15.26*side(below):lane>0?21.54:-20.07;
  path.push(point(s,walk));
  // Turn back along the surface sidewalk before ordinary A* takes
  // over. On the other side of the wall, the route is now at grade.
  const turn=north?clamp(otherS,s,t.north+1.76):clamp(otherS,t.south-1.76,s);
  run(path,turn,walk);
  const anchor=path.at(-1),land={x:anchor.x,z:anchor.z,floor:anchor.y,day:end.day};
  const lower=checked(a?path:path.reverse());
  if(!lower)continue;
  await routePause();if(job!==routeJob)return null;
  const upper=await surfacePath(a?land:start,a?end:land,job);
  if(job!==routeJob)return null;
  if(upper)return a?lower.concat(upper.slice(1)):upper.concat(lower.slice(1));
 }
 return null;
}
async function walkPath(start,end,job){
 if(job!==routeJob||!passable(end.x,end.z,.284,routeFloor(end)))return null;
 const a=tubeAccess(start),b=tubeAccess(end);
 return a||b?walkTube(start,end,job,a,b):surfacePath(start,end,job);
}
async function surfacePath(start,end,job){
 const d=hypot(start.x-end.x,start.z-end.z),limit=min(10500,round(3000+d*9));
 if(end.day&&!walker.bike){
  const foot=await searchWalk(start,end,job,2.25,limit,true);
  if(job!==routeJob)return null;
  if(foot)return skirtLawns(foot,job);
  await routePause();if(job!==routeJob)return null;
 }
 const path=await searchWalk(start,end,job,d>620?2.83:2.35,limit);
 if(path||job!==routeJob)return path;
 // A narrow approach can be at either end of a long trip. A second
 // bounded search changes the grid alignment without retaining the first.
 await routePause();if(job!==routeJob)return null;
 return searchWalk(start,end,job,d<260?1.08:1.83,limit);
}
async function startRoute(target,keep=false){
 if(!target)return;
 if(indoor)exitRoom();
 if(!keep){closePage();resetActivity()}
 const job=++routeJob,here={x:walker.x,z:walker.z,floor:walker.floor};
 const d=hypot(target.x-here.x,target.z-here.z);
 const r=route={target,outline:[],idx:0,pending:!walker.fly,air:walker.fly,off:false,checkAt:elapsed+1.4,d,angle:0,aim:target};
 updateHUD(true);
 if(job!==routeJob)return;
 if(!walker.fly){
  const list=await walkPath(here,target,job);
  if(job!==routeJob)return;
  if(list){
   let left=0;
   for(let i=list.length-1;i>=0;i--){
    if(i<list.length-1)left+=routeDistance(list[i],list[i+1]);
    list[i].left=left;
   }
   r.outline=list;r.idx=1;r.d=left;
  }else if(!keep)toast('没有找到步行路线，虚线只指示目标方向。','route');
  r.pending=false;
 }
 if(!keep)count('guide');
 if(panelKey==='map')paintMap();
}
function routeUpdate(){
 const r=route,el=dom('objective');
 if(!r||indoor){if(!el.hidden)el.hidden=true;return}
 const p=walker,t=r.target;
 if(p.fly!==r.air){
  if(!p.fly){startRoute(t,true);return}
  routeJob++;r.pending=false;r.outline=[];r.air=true;r.off=false;
 }
 const L=r.outline;
 let d=hypot(t.x-p.x,t.z-p.z),aim=t;
 const gateTip=t.gateStory&&!p.fly&&d<11?
  (p.bike?'先下车，':'')+(t.cat!=null?'选「看看」，再摸摸它':'和西南门保安聊聊'):'';
 const sees=(a,h)=>abs(canWalkSegment(p.x,p.z,p.floor,a.x,a.z,.301,.098)-h)<.16;
 if(!p.fly&&d<(t.reach??(t.cat!=null?2.92:5.3))&&sees(t,routeFloor(t))){
  clearRoute();
  if(gateTip)toast('到了，'+gateTip+'。','flag',4300);
  else if(!t.tour)toast('到了，'+t.name,'flag');
  if(stop(t.id))visitStop(t.id);else if(t.cat!=null)cats?.focus(t.cat,true);
  if(t.tour)toursUI.reached(t.tour);
  return;
 }
 if(L.length>1&&!p.fly&&(r.off||p.x!==r.lastX||p.z!==r.lastZ||p.floor!==r.lastFloor)){
  r.lastX=p.x;r.lastZ=p.z;r.lastFloor=p.floor;
  let near=Infinity,idx=r.idx;
  for(let j=max(1,r.idx-3);j<L.length;j++){
   const a=L[j-1],b=L[j],x=b.x-a.x,z=b.z-a.z;
   const u=sat(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1)),dy=p.floor-mix(a.y,b.y,u);
   if(abs(dy)>2.1)continue;
   const v=dist2(p.x,p.z,a.x+u*x,a.z+u*z)+dy*dy;
   if(v<near){near=v;idx=j}
  }
  // Near a tight turn, only advance the pointer if the next arrow will
  // still follow a walkable line. Never cut through a corner or railing.
  if(near<=100){
   const a=L[idx],b=L[idx+1];
   if(b&&dist2(p.x,p.z,a.x,a.z)<2.34&&sees(b,b.y))idx++;
   else if(!sees(a,a.y)){
    const back=L[idx-1];
    if(idx>1&&sees(back,back.y))idx--;else near=Infinity;
   }
  }
  r.off=near>100;
  if(!r.off)r.idx=idx;
  else if(r.checkAt<elapsed){startRoute(t,true);return}
 }
 if(L.length>1&&!p.fly&&!r.off){
  aim=L[r.idx];d=aim.left+hypot(aim.x-p.x,aim.z-p.z,aim.y-p.floor);
 }
 r.aim=aim;r.d=d;r.angle=atan2(aim.x-p.x,p.z-aim.z)-p.yaw;
 if(!el.querySelector('i'))el.innerHTML='<i>'+ico('up',21)+'</i><span></span><b></b>';
 const turn=t.day?modulesUI.day.turnHint(r):gateTip;
 let sub=el.querySelector('.day-turn');
 if(turn){
  if(!sub){sub=document.createElement('small');sub.className='day-turn';el.append(sub)}
  if(sub.textContent!==turn)sub.textContent=turn
 }else sub?.remove();
 el.querySelector('i').style.transform='rotate('+r.angle+'rad)';
 const label=el.querySelector('span'),value=el.querySelector('b');
 const text=r.pending?'规划中':r.off?'偏离路线':(p.fly||!L.length?'直线 ':'')+meters(d);
 if(label.textContent!==t.name)label.textContent=t.name;
 if(value.textContent!==text)value.textContent=text;
 if(el.hidden)el.hidden=false;
}
function routeView(){
 if(!route)return;
 mapState.chosen=route.target.id;mapState.group=route.target.cat==null?'全部':'猫咪';mapState.query='';mapState.fit='route';
 openPage('map')
}
function catMarker(c,i){
 return {...c,cat:i,id:'cat'+i,group:'猫咪',alias:catKinds[c.kind]+' '+c.name+' '+stop(c.place).name,name:profile.catNames[i]||c.name,desc:catKinds[c.kind]+' · '+cats.temper(i)+'　常在'+stop(c.place).name+'附近。'+(profile.pets.includes(i)?c.story:'蹲下来和它打声招呼。')}
}
function mapObjects(){
 // The guard's talking spot is separate from the gate's photo stop.
 // Keep it selectable only while guiding, without adding a new stamp.
 const t=route?.target;
 if(t?.id==='gate-guard'&&(mapState.group==='全部'||mapState.group==='地标')){
  return [...STOPS,{...t,group:'地标',alias:'门卫 问路',desc:'在西南门岗亭前下车，和保安聊聊西山怎么走。'}]
 }
 // Keep the active cat destination and its cancel button in the full list.
 if(t?.cat!=null&&mapState.group==='全部'&&catSpots[t.cat])return [...STOPS,catMarker(catSpots[t.cat],t.cat)];
 return mapState.group==='猫咪'?catSpots.map(catMarker):STOPS
}
function mapped(id){return mapObjects().find(d=>d.id===id)}
function mapFiltered(){
 const q=mapState.query.trim().toLowerCase(),g=mapState.group;
 const matches=mapObjects().filter(s=>(!q||(s.name+s.alias).toLowerCase().includes(q))&&(g==='全部'||g===s.group||g==='可进入'&&doorDest[s.id]||g==='未打卡'&&!profile.visits.includes(s.id)));
 // An exact name wins over an alias. Keep the map order otherwise.
 if(q&&matches.length>1){
  const exact=matches.findIndex(s=>s.name.toLowerCase()===q);
  if(exact>0)matches.unshift(matches.splice(exact,1)[0])
 }
 return matches
}
function mapIcon(s){
 if(!s)return 'pin';
 return ({学习:'learn',地标:'campus',运动:'run',风景:'sun',生活:'home',猫咪:'cat'})[s.group]||'pin'
}
function mapPanel(){
 return `<div class="map-wrap"><aside>
 <h2>凌水地图 <small>${profile.visits.length} / ${STOPS.length}</small>${net.social().enabled?btn('online',net.social().total+' 在线','people','minor small'):''}</h2>
 <label class="find">${ico('search',17)}<input id="placeQuery" type="search" aria-label="搜索地点" placeholder="搜楼名、别称或活动" value="${esc(mapState.query)}"></label>
 <div class="chips" id="placeTabs"></div><div id="placeList"></div></aside>
 <div class="chart"><canvas id="plan" aria-label="校园地图，拖动平移，双指或滚轮缩放"></canvas>
 <div class="zoomers">${btn('zoomIn','','plus')}${btn('zoomOut','','minus')}${btn('centerMap','','focus')}${btn('wholeMap','','full')}</div>
 <div id="northArrow"><b>N</b>${ico('up',17)}</div>
 <div class="map-credit">© <a target="_blank" rel="noopener noreferrer" href="https://www.openstreetmap.org/copyright">OpenStreetMap 贡献者</a> · 校园漫游示意</div>
 <div id="selection"></div></div></div>`;
}
function paintPlaceList(){
 const m=mapState,p=outsidePose();
 // Updating either list replaces its buttons. Keep keyboard users at
 // the chosen item, and leave an active search field alone.
 const focus=document.activeElement;
 const list=focus?.matches?.('#placeList .point:focus-visible,#placeTabs [data-act=mapGroup]:focus-visible')&&focus.parentElement;
 const atBridgeView=!indoor&&!walker.fly&&scenicWalk.atLakeView(p);
 let a=mapFiltered();
 if(!a.some(q=>q.id===m.chosen)){m.chosen=a[0]?.id||'';dom('placeList').scrollTop=0}
 dom('placeTabs').innerHTML=btn('page','有声导览','sound','map-tours','tours')+['全部','地标','风景','学习','生活','运动','可进入','未打卡','猫咪'].map(g=>btn('mapGroup',g,'',g===m.group?'chosen':'',g)).join('');
 dom('placeList').innerHTML=a.map(s=>{
  const visited=s.cat==null?profile.visits.includes(s.id):profile.pets.includes(s.cat);
  const label=s.id==='lake'&&atBridgeView?'红桥机位':meters(hypot(s.x-p.x,s.z-p.z));
  return `<button data-act="place" data-val="${s.id}" class="point ${m.chosen===s.id?'chosen':''}"><i>${ico(mapIcon(s),18)}</i><span>${esc(s.name)}${visited?ico('check',14):''}</span><small>${label}</small></button>`
 }).join('')||(m.query.trim()&&m.group!=='全部'
  ?'<div class="row wrap center"><span>当前分类没有匹配地点</span>'+btn('mapAll','搜全校','search','minor small')+'</div>'
  :'<p class="empty">没有找到这个地点，换个词试试。</p>');
 const s=mapped(m.chosen);
 if(s)dom('selection').innerHTML=`<div class="spread"><h3>${esc(s.name)}</h3><small>${s.id==='lake'?'距打卡点 ':''}${meters(hypot(s.x-p.x,s.z-p.z))}</small>
  ${s.id==='lake'&&atBridgeView?scenicWalk.link():''}
  <button data-act="placeInfo" aria-expanded="false" aria-controls="placeDescription" aria-label="展开地点介绍">${ico('right',17)}</button></div><p id="placeDescription">${esc(s.desc)}</p>
  <div class="row wrap">${s.gateStory?'':btn('teleport','前往','pin','primary small',s.id)}
  ${s.id==='west'&&!profile.extras.gate?btn('gate-open','校门故事','chat','minor small'):''}
  ${route?.target.id===s.id?btn('clearRoute','取消导航','x','minor small'):btn('navigate','指路','route','minor small',s.id)}
  ${s.id==='lake'?btn('lakeView','红桥机位','camera','hollow small'):''}
  ${s.id==='qingyun'?btn('gardenShow','夏夜水舞','moon','hollow small'):''}
  ${s.id==='fountain'?btn('flagView','日出升旗','sunrise','hollow small','sunrise')+btn('flagView','日落降旗','dusk','hollow small','sunset'):''}
  ${doorDest[s.id]?btn('mapDoor',doorDest[s.id]==='dorm'?'回寝室':'进室内','door','hollow small',s.id):''}${toursUI.mapButton(s.id)}</div>`;
 dom('selection').hidden=!s;
 dom('selection').classList.remove('more');
 if(list)list.querySelector('.chosen')?.focus({preventScroll:true})
}
function showMapSelection(){
 paintPlaceList();paintMap(true)
}
function mapSelect(key,focus=true){
 const m=mapState,s=mapped(key);if(!s)return;
 m.chosen=key;
 if(focus){m.fit='point';m.scale=clamp(m.scale||1.3,1.4,5.6)}
 showMapSelection()
}
function campusView(){
 const {x,z}=outsidePose(),{s,d}=closestStop(x,z);
 mapState.group='全部';mapState.query='';mapState.fit='campus';
 mapState.chosen=route?.target.id||(d>=visitRadius(s)&&atLingshuiLake(x,z)?'lake':s.id)
}
function openMapAt(id=''){
 if(id){
  mapState.group=id.startsWith('cat')?'猫咪':'全部';mapState.query='';
  mapState.chosen=id;mapState.fit='point';mapState.scale=1.4
 }else campusView();
 openPage('map');
}
function warpCat(i){
 const c=catSpots[i];if(!c)return;
 moveTo(c.place);
 // The marker is a safe place to stand. Aim at the live resident, who
 // may now be beside a shelter instead of directly north of the marker.
 const [x,z]=cats.loc(i),dx=x-c.x,dz=c.z+2.34-z;
 placeWalker(c.x,c.z+2.34,atan2(dx,dz),-atan2(1.25,hypot(dx,dz)));
 cats.focus(i,true);showLandmark(profile.catNames[i]||c.name,catKinds[c.kind]+' · '+cats.temper(i));updateHUD(true)
}
function mapClick(cmd,val){
 const m=mapState;
 if(cmd==='place')mapSelect(val);
 else if(cmd==='placeInfo'){
  const el=dom('selection'),show=el.classList.toggle('more'),button=el.querySelector('[data-act=placeInfo]');
  button.setAttribute('aria-expanded',String(show));
  button.setAttribute('aria-label',show?'收起地点介绍':'展开地点介绍');paintMap()
 }
 else if(cmd==='wholeMap'||cmd==='mapGroup'&&val==='全部'){
  campusView();dom('placeQuery').value='';dom('placeTabs').scrollLeft=0;
  showMapSelection()
 }else if(cmd==='mapGroup'||cmd==='mapAll'){
  m.group=cmd==='mapAll'?'全部':val;
  if(cmd==='mapGroup'){m.query='';dom('placeQuery').value=''}
  m.chosen='';m.fit='matches';paintPlaceList();paintMap();
  if(cmd==='mapAll')dom('placeTabs').scrollLeft=0;
 }else if(cmd==='mapDoor'){if(doorDest[val]==='dorm')modulesUI.dorm?.enter();else if(doorDest[val])enterRoom(doorDest[val],val,true)}
 else if(cmd==='teleport'){if(val.startsWith('cat'))warpCat(+val.slice(3));else moveTo(val)}
 else if(cmd==='lakeView')scenicWalk.go('lake',true);
 else if(cmd==='gardenShow'){
  // Only this explicit shortcut changes the season. Normal travel keeps
  // the player's sky.
  moveTo('qingyun');
  // The gap by the east bed frames the whole arc, including on a
  // wide phone. Leave the saved camera preference alone for travel.
  const x=-289.23,z=-86;
  placeWalker(x,z,atan2(qingyunPool.x-x,z-qingyunPool.z),.113);
  walker.third=false;
  campusWeather.preview();modulesUI.day.manualTime();
  season=1;setLighting(3);
  campusWeather.restore({weather:'clear',skyHour:21});
  shadowPreset=-1;mirrorTime=-100;
  showLandmark('青云路喷泉','盛夏星夜 · 水光回旋');
  updateHUD(true);queueDraw();saveProgress()
 }
 else if(cmd==='flagView'&&(val==='sunrise'||val==='sunset')){
  // Arrive outside the marching file, with the masthead and the party in view.
  moveTo('fountain');
  placeWalker(101.8,195.6,-.172,.225);
  walker.third=false;
  campusWeather.preview();modulesUI.day.manualTime();
  const moving=campusWeather.clock==='auto';
  campusWeather.chooseTime(val);
  if(moving)campusWeather.chooseTime('auto');
  showLandmark(val==='sunrise'?'日出升旗':'日落降旗','音乐喷泉 · 升旗广场');
  updateHUD(true);queueDraw();saveProgress()
 }
 else if(cmd==='navigate'){profile.trail='';saveProgress();startRoute(mapped(val))}
 else if(cmd==='clearRoute'){
  if(m.chosen==='gate-guard')m.chosen='west';
  profile.trail='';clearRoute();saveProgress();paintPlaceList();paintMap()
 }
 else if(cmd==='centerMap'){m.fit='here';paintMap()}
 else if(cmd==='zoomIn'||cmd==='zoomOut')zoomPlan(cmd==='zoomIn'?1.52:1/1.52);
 else return false;return true;
}
function zoomPlan(f,clientX,clientY,dx=0,dy=0){
 const m=mapState,r=dom('plan').getBoundingClientRect();
 const s=clamp(m.scale*f,m.minScale,6.4);
 if(Number.isFinite(clientX)){
  // Keep the point that was under the old midpoint under the new one,
  // even when both fingers move together or the scale reaches a limit.
  m.x+=(clientX-r.left-r.width/2)*(1/m.scale-1/s)-dx/m.scale;
  m.z+=(clientY-r.top-r.height/2)*(1/m.scale-1/s)-dy/m.scale;
 }else{
  m.x+=m.dx*(1/s-1/m.scale);
  m.z+=m.dy*(1/s-1/m.scale)
 }
 m.fit=false;m.scale=s;paintMap()
}
function hookMap(){
 const m=mapState,c=dom('plan');let drag=new Map(),moved=false;
 c.onpointerdown=e=>{
  if(e.button!==0)return;
  c.setPointerCapture(e.pointerId);drag.set(e.pointerId,[e.clientX,e.clientY]);moved=drag.size>1
 };
 c.onpointermove=e=>{
  const a=drag.get(e.pointerId);if(!a)return;
  let dx=e.clientX-a[0],dy=e.clientY-a[1];if(!moved&&hypot(dx,dy)<4)return;
  moved=true;m.fit=false;
  if(drag.size===2){
   const b=[...drag.values()].find(q=>q!==a);
   const factor=max(10,hypot(e.clientX-b[0],e.clientY-b[1]))/max(10,hypot(a[0]-b[0],a[1]-b[1]));
   zoomPlan(factor,(b[0]+e.clientX)/2,(b[1]+e.clientY)/2,dx/2,dy/2);
  }else{m.x-=dx/m.scale;m.z-=dy/m.scale;paintMap()}
  drag.set(e.pointerId,[e.clientX,e.clientY])
 };
 c.onpointercancel=c.onlostpointercapture=e=>drag.delete(e.pointerId);
 c.onpointerup=e=>{
  if(!drag.delete(e.pointerId)||moved)return;
  const r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
  // Labels are painted over the dots. Never select a hidden stop through
  // a visible place name. Where dots share a target use the nearest centre.
  let hit=null,best=Infinity;
  for(let i=m.last.length-1;i>=0;i--){
   const b=m.last[i];
   if(x<b[0]||x>b[2]||y<b[1]||y>b[3])continue;
   if(b.length===5){hit=b;break}
   const d=(x-b[5])**2+(y-b[6])**2;
   if(d<best){best=d;hit=b}
  }
  if(hit)mapSelect(hit[4],false)
 };
 c.addEventListener('wheel',e=>{
  const dy=wheelPixels(e);
  if(!dy)return;
  e.preventDefault();
  zoomPlan(exp(-clamp(dy,-190,190)*.0025),e.clientX,e.clientY)
 },{passive:false});
 dom('placeQuery').oninput=e=>{
  m.query=e.target.value;
  if(!m.query&&m.group==='全部'){campusView();showMapSelection();return}
  m.chosen='';m.fit='matches';paintPlaceList();paintMap()
 };
 dom('placeQuery').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)mapSelect(m.chosen)};
 for(let [b,txt] of [...document.querySelectorAll('.zoomers button')].map((v,i)=>[v,['放大','缩小','我的位置','全校'][i]])){b.title=txt;b.setAttribute('aria-label',txt)}
 showMapSelection()
}


// The atlas is only needed when opening the full map. For the compass we
// redraw vectors at screen resolution into a small, padded neighbourhood.
// A whole campus at this density would cost tens of MB per phone.
let inkPlan=null,nearbyInk=null;
const cartographicBounds=new WeakMap();
const areaInk={water:'#53b9df',soccer:'#7cbb94',basketball:'#dfa68c',pitch:'#76b690',square:'#ecdfc7',plaza:'#eadcc4',forest:'#83b991',grassland:'#99c999',tennis:'#75ad96'};
const pavingInk={keyblock:'#e6ddd0',pinebed:'#aba181',clayset:'#e7d3bd',cyclepaver:'#b6cdaf',blueTrack:'#77b2c3',court:'#71ae9b',track:'#c9927e',lawn:'#a9c89c',squaretile:'#eee5cb',rose:'#e7c49d',paving:'#eee6d3',path:'#f2ebdb',road:'#fffaf1',asphalt:'#fffaf1',pinkwalk:'#efdac4'};
function cartography(g,clip){
 const local=!!clip,edge=local?.75/clip.scale:1.05;
 const overlaps=(box,pad=0)=>!clip||box.r+pad>=clip.l&&box.b+pad>=clip.t&&box.l-pad<=clip.r&&box.t-pad<=clip.b;
 function visible(p,pad=4){
  if(!clip)return true;
  let b=cartographicBounds.get(p);
  if(!b)cartographicBounds.set(p,b=bounds(p));
  return overlaps(b,pad)
 }
 stamp(g,world.bound,local?'#acd6aa':'#bfdbc6');
 for(const a of world.areas)if(visible(a.p))stamp(g,a.p,areaInk[a.k]||'#b0cdb1');
 if(!local||clip.scale>.31)for(const s of treeList)if(s.x<850&&s.h>4){
  if(local&&(s.x<clip.l-6||s.x>clip.r+6||s.z<clip.t-6||s.z>clip.b+6))continue;
  g.beginPath();g.arc(s.x,s.z,min(6,s.h*.38),0,TAU);g.fillStyle=s.h>10?'#25775136':'#4b7d6145';g.fill()
 }
 g.lineJoin='round';
 for(const a of ponds)if(visible(a.p)){
  stamp(g,a.p,'#58bde1');
  g.lineWidth=edge;g.strokeStyle='#248eae';g.stroke()
 }
 function mapRoad(r,ink,margin){
  if(+r.id===641780209&&r.p.length>4&&typeof lingshuiWidth!=='undefined'){
   stamp(g,r.p.slice(0,5),ink,lingshuiWidth+margin);
   if(r.p.length>5)stamp(g,r.p.slice(4),ink,r.w+margin)
  }else stamp(g,r.p,ink,r.w+margin)
 }
 const roads=world.roads.filter(r=>!r.below&&visible(r.p,r.w*.5+9));
 for(const r of roads)if(r.w>4)mapRoad(r,local?'#6e967d':'#9db3a5',1.25+edge*2.5);
 for(const r of roads)mapRoad(r,r.w>4?'#fffdf5':'#f6f2dd',1.25);
 // These same stamps are already indexed and bounded for the terrain.
 // Keep their original order where pavements and plazas overlap.
 for(const s of pavement.items){
  if(!s.mapType||s.w&&s.w<=1||!overlaps(s))continue;
  const color=pavingInk[s.mapType];
  if(color)stamp(g,s.p,color,s.w,false,s)
 }
 if(typeof boyuanTube!=='undefined'){
  const {pt,start,north,south,end}=boyuanTube;
  const path=(a,b,d)=>Array.from({length:33},(_,j)=>pt(mix(a,b,j/32),d));
  g.save();
  for(const [a,b] of [[start,north],[south,end]]){
   stamp(g,path(a,b,0),'#91a5a0',25.96,true);
   for(const d of [-6.1,6.1])stamp(g,path(a,b,d),'#fbf6e9',11.35,true)
  }
  for(const s of [north,south])stamp(g,[pt(s,-12.64),pt(s,12.64)],'#476761',2.07,true);
  g.setLineDash([5.3,4.6]);
  for(const d of [-6.1,6.1])stamp(g,path(north,south,d),'#4468698c',1.57,true);
  g.restore()
 }
 for(const b of world.buildings)if(visible(b.p,5)){
  g.save();g.translate(.5,2.6);stamp(g,b.p,'#3143585e');g.restore();
  stamp(g,b.p,b.c?'#8094aa':'#afbdc8');
  g.strokeStyle=local?'#536b80':'#5a7588a1';g.lineWidth=edge;g.stroke()
 }
}
function prepareInk(){
 const a=campusAtlas,small=compactMaps||thinDevice||quality===0,n=small?1792:2944,k=n/a.width,h=round(a.height*k);
 inkPlan=makeCanvas(n,h);
 inkPlan.addEventListener('contextrestored',()=>{inkPlan=null;paintMap()});
 const g=inkPlan.getContext('2d',{alpha:false,willReadFrequently:true});
 g.setTransform(k,0,0,k,-a.left*k,-a.top*k);
 g.fillStyle='#d3e0cf';g.fillRect(a.left-1,a.top-1,a.width+2,a.height+2);
 cartography(g)
}
// The larger tile lives only while its map canvas is mounted.
const chartTiles=new WeakMap();
function drawNeighbourhood(g,x,z,w,h,d,scale,mini){
 // Anchoring to integer map texels makes the background identical across
 // tile boundaries. Turning the camera never rebuilds the scenery.
 const k=scale*d,a=round(x*k),b=round(z*k),pad=mini?.84:.61;
 const W=Math.ceil(w*d*pad),H=Math.ceil(h*d*pad),margin=mini?1:0;
 let tile=mini?nearbyInk:chartTiles.get(g.canvas);
 if(!tile||tile.canvas.width!==2*W||tile.canvas.height!==2*H){
  const canvas=makeCanvas(2*W,2*H);
  tile={canvas,k:0};
  if(mini)nearbyInk=tile;else chartTiles.set(g.canvas,tile);
  canvas.addEventListener('contextrestored',()=>{tile.k=0;stillRadar=null;if(!mini)paintMap()})
 }
 if(tile.k!==k||abs(a-tile.a)+w*d*.5>W-margin||abs(b-tile.b)+h*d*.5>H-margin){
  tile.a=a;tile.b=b;tile.k=k;
  const ctx=tile.canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle='#c3d7bd';ctx.fillRect(0,0,2*W,2*H);
  ctx.setTransform(k,0,0,k,W-a,H-b);
  cartography(ctx,{l:(a-W)/k,r:(a+W)/k,t:(b-H)/k,b:(b+H)/k,scale})
 }
 g.setTransform(1,0,0,1,0,0);
 // Keep the cached tile on its grid, but scroll it by the same fractional
 // distance as the radar markers. A walking step may move only 0.1 pixel.
 const dx=mini?w*d*.5-x*k:round(w*d*.5)-a,dz=mini?h*d*.5-z*k:round(h*d*.5)-b;
 g.drawImage(tile.canvas,tile.a-W+dx,tile.b-H+dz);
 g.setTransform(d,0,0,d,0,0)
}
function pointLabel(s){
 if(s.id==='westm')return '麦当劳';
 if(s.id==='pickup')return '外卖柜';
 return s.name.split(' · ')[0]
}
// The network replaces the card array on every roster or permission change.
// Movement packets alone don't require rebuilding the list of visible IDs.
const mapRosters=new WeakMap();
function markerIds(peers,social){
 if(!peers.length||!social.enabled)return null;
 const people=social.people;
 let ids=mapRosters.get(people);
 if(!ids){
  ids=new Set();
  for(const p of people)if(p.canMeet)ids.add(p.id);
  mapRosters.set(people,ids)
 }
 return ids
}
function mapDraw(c,cx,cz,scale,w,h,mini=false,context){
 const d=mini?min(432/w,clamp(devicePixelRatio||1,2,3)):min(2,devicePixelRatio||1,1680/max(w,h));
 if(c.width!==round(w*d)||c.height!==round(h*d)){c.width=round(w*d);c.height=round(h*d)}
 const g=context||c.getContext('2d',{alpha:false,willReadFrequently:true}),m=mapState;
 const X=x=>w*.5+(x-cx)*scale,Z=z=>h*.5+(z-cz)*scale;
 if(mini||scale>=.65)drawNeighbourhood(g,cx,cz,w,h,d,scale,mini);
 else{
  if(!inkPlan)prepareInk();
  g.setTransform(d,0,0,d,0,0);g.fillStyle='#d2dfd4';g.fillRect(0,0,w,h);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='medium';
  const a=campusAtlas;
  g.drawImage(inkPlan,X(a.left),Z(a.top),a.width*scale,a.height*scale)
 }
 const within=(x,z,p=9)=>x>-p&&z>-p&&x<w+p&&z<h+p;
 function dot(x,y,r,c,outline='#fffcf3',lw=1.6){
  g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=c;g.fill();
  if(lw){g.lineWidth=lw;g.strokeStyle=outline;g.stroke()}
 }
 g.lineCap='round';g.lineJoin='round';g.textAlign='center';g.textBaseline='middle';
 const p=mini?walker:outsidePose();
 if(route){
  const L=route.outline;
  g.beginPath();g.moveTo(X(p.x),Z(p.z));
  if(L.length&&!walker.fly&&!route.off)for(let j=route.idx;j<L.length;j++)g.lineTo(X(L[j].x),Z(L[j].z));
  else{g.setLineDash([3,4]);g.lineTo(X(route.target.x),Z(route.target.z))}
  g.lineWidth=mini?4:6;g.strokeStyle='#fff9efde';g.stroke();g.strokeStyle='#c95e2d';g.lineWidth=mini?2:3;g.stroke();g.setLineDash([]);
  dot(X(route.target.x),Z(route.target.z),5.7,'#c95e2d')
 }
 const past=[],frame=!mini&&m.frame,selected=mini?null:mapped(m.chosen);
 let tag;
 if(!mini){
  m.last=[];
  const player={x:X(p.x),z:Z(p.z)};
  if(selected){
   const x=X(selected.x),z=Z(selected.z);
   past.push({x,z});
   g.font='600 13px sans-serif';
   const half=g.measureText(selected.name).width/2+11;
   // The lake camera is north of the lake marker. A fixed caption above
   // the marker lands directly underneath the player's heading arrow.
   for(const y of [z-28,z+28]){
    const nearTools=y-14<frame.top;
    const l=(nearTools?frame.left:0)+half+4,r=(nearTools?frame.right:w)-half-4;
    if(y<14||y+14>frame.bottom||r<l)continue;
    const tx=clamp(x,l,r);
    if(abs(player.x-tx)<half+12&&abs(player.z-y)<26)continue;
    tag={x:tx,z:y,half};past.push(tag);break
   }
  }
  past.push(player);
  if(scale>.72){
   const marked=new Set();
   for(let r of world.roads){
    if(r.below||!r.n||r.w<3||marked.has(r.n))continue;
    const i=floor(r.p.length/2),u=r.p[i-1],v=r.p[i],x=X((u[0]+v[0])*.5),z=Z((u[1]+v[1])*.5);
    if(!within(x,z)||past.some(b=>abs(b.x-x)<87&&abs(b.z-z)<37))continue;
    g.save();g.translate(x,z);let a=atan2(v[1]-u[1],v[0]-u[0]);if(abs(a)>PI/2)a+=PI;
    g.rotate(a);g.font='11px sans-serif';g.lineWidth=3;g.strokeStyle='#fdfaedcf';g.strokeText(r.n,0,0);
    g.fillStyle='#43635a';g.fillText(r.n,0,0);g.restore();marked.add(r.n);past.push({x,z});
   }
  }
 }
 const points=mini?STOPS:mapFiltered(),radius=clamp(18*scale,2.2,4.6);
 let nearest=null,nearestR=w*.34;
 for(const s of points){
  if(!mini&&s.id===m.chosen)continue;
  const x=X(s.x),z=Z(s.z);if(!within(x,z))continue;
  const seen=s.cat!=null?profile.pets.includes(s.cat):profile.visits.includes(s.id);
  const color=s.cat!=null?'#a2654d':seen?'#166c6c':'#556976';
  if(mini){
   const r=hypot(x-w*.5,z-h*.5);
   if(r>w*.48)continue;
   if(r<nearestR){nearest=s;nearestR=r}
   if(r>10&&!past.some(b=>dist2(x,z,b.x,b.z)<48)){
    dot(x,z,2.65,seen?'#096e67':'#354f67','#fffdf5',1.2);
    past.push({x,z})
   }
   continue
  }
  dot(x,z,radius,color,'#fcf9ef',radius*.4);
  m.last.push([x-9,z-10,x+9,z+9,s.id,x,z]);
 }
 if(!mini){
  // Reserve every marker before painting text. At campus scale a later
  // stop can otherwise cover several letters of an earlier label.
  g.font='600 12px sans-serif';
  for(const s of points){
   const x=X(s.x),z=Z(s.z);
   if(s.id===m.chosen||!within(x,z))continue;
   const txt=pointLabel(s),tw=g.measureText(txt).width+12,half=tw*.5;
   const clear=(u,v)=>u>=half+2&&u<=w-half-2&&v>=11&&v<=h-11&&
    (!frame||v+11<frame.bottom&&(v-11>=frame.top||u-half>frame.left&&u+half<frame.right))&&
    !past.some(b=>abs(b.x-u)<half+(b.half||32)+2&&abs(b.z-v)<24)&&
    !m.last.some(b=>b[4]!==s.id&&(b.length===7?
     abs(b[5]-u)<half+radius+2&&abs(b[6]-v)<11+radius:
     b[0]<u+half+2&&b[1]<v+11&&b[2]>u-half-2&&b[3]>v-11));
   let u=clamp(x,half+3,w-half-3),v=z-17;
   if(!clear(u,v)){
    if(scale>=.24)continue;
    if(clear(u,z+17))v=z+17;
    else if(clear(x-half-9,z)){u=x-half-9;v=z}
    else if(clear(x+half+9,z)){u=x+half+9;v=z}
    else continue
   }
   g.fillStyle='#fffef4cd';g.beginPath();g.roundRect(u-half,v-9,tw,18,5);g.fill();
   g.fillStyle='#16434a';g.fillText(txt,u,v+.8);m.last.push([u-half,v-10,u+half,v+10,s.id]);
  }
 }
 if(nearest&&!route&&!walker.fly){
  // One short label, kept off the arrow and away from the circular rim.
  const label=pointLabel(nearest);
  if(label.length<=5){
   const top=nearest.z<cz-8;
   const y=h*.5+(top?-1:1)*min(h*.254,19+nearestR*.34);
   g.font='700 '+(w<98?10:12)+'px sans-serif';
   const half=g.measureText(label).width*.5;
   const gap=Math.sqrt(max(0,w*w*.217-(abs(y-h*.5)+6)**2))-half;
   if(gap>=0){
    const x=w*.5+clamp((nearest.x-cx)*scale,-gap,gap);
    g.lineWidth=3;g.strokeStyle='#fffff5f5';g.strokeText(label,x,y);
    g.fillStyle='#163e58';g.fillText(label,x,y)
   }
  }
 }
 if(mini)return d;
 else{
  const peers=net.peers(),social=net.social(),known=markerIds(peers,social);
  if(social.enabled)drawCommunityMap(g,X,Z,w,h,m);
  for(const a of peers){
   if(a.room||known&&!known.has(a.id))continue;const x=X(a.x),z=Z(a.z);if(!within(x,z))continue;
   dot(x,z,6,avatars.colors[a.color%8]||'#6f679e','#fff');
   if(scale>.61){
    g.font='600 13px sans-serif';g.strokeStyle='#0d3135';g.lineWidth=3.5;g.strokeText(a.name,x,z+16,126);
    g.fillStyle='#fffbec';g.fillText(a.name,x,z+16,126);
   }
  }
  if(selected){
   const x=X(selected.x),y=Z(selected.z);
   dot(x,y,12,'#c06a3d21','#c35e38');
   dot(x,y,7.5,'#c05632','#fffbea',2);
   if(within(x,y)){
    m.last.push([x-9,y-10,x+9,y+9,selected.id,x,y]);
    if(tag){
     const {x:tx,z:ty,half}=tag;
     g.font='600 13px sans-serif';
     g.fillStyle='#a2442b';g.beginPath();g.roundRect(tx-half,ty-13,2*half,26,9);g.fill();
     g.fillStyle='white';g.fillText(selected.name,tx,ty+.4);m.last.push([tx-half,ty-14,tx+half,ty+14,selected.id]);
    }
   }
  }
 }
 mapHeading(g,X(p.x),Z(p.z),p.yaw,w,d,false)
}
let radarFan;
function mapHeading(g,x,z,yaw,w,d,mini){
 g.save();g.translate(x,z);g.rotate(yaw);
 if(mini){
  if(radarFan?.g!==g||radarFan.w!==w||radarFan.d!==d){
   const gr=g.createRadialGradient(0,0,0,0,0,w*.47);
   gr.addColorStop(0,'#035aea8c');gr.addColorStop(1,'#035aea00');
   radarFan={g,w,d,gr}
  }
  g.fillStyle=radarFan.gr;
  g.beginPath();g.moveTo(0,0);g.arc(0,0,w*.47,-2.28,-.86);g.fill();
  g.scale(.89,.89);
  g.shadowColor='#0a2e63ad';g.shadowBlur=1.8*d;g.shadowOffsetY=d;
 }
 g.fillStyle=mini?'#045dea':'#036892';g.strokeStyle='#fffdf7';g.lineWidth=2;
 g.beginPath();g.moveTo(0,-10);g.lineTo(7,7);g.lineTo(0,4.4);g.lineTo(-7,7);g.closePath();g.fill();g.stroke();g.restore()
}
function fitCampus(w,h){
 // Zoom buttons stack at the right on desktop and run across the top on
 // phones. Use the larger clear rectangle, leaving the place card visible.
 const m=mapState,{left,right,top,bottom}=m.frame;
 const a=campusExtent??=bounds(world.bound.concat(STOPS.map(s=>[s.x,s.z])));
 const pad=clamp(min(w,bottom)*.024,4,10);
 const fit=(width,height)=>min(max(1,width-2*pad)/a.w,max(1,height-2*pad)/a.d);
 const beside=fit(right-left,bottom),below=fit(w,bottom-top);
 m.scale=max(beside,below);
 const half=a.w*m.scale/2+pad;
 m.dx=beside>=below?w/2-clamp(w/2,left+half,right-half):0;
 m.dy=(h-bottom+(beside>=below?0:-top))/2;
 m.x=a.x+m.dx/m.scale;
 m.z=a.z+m.dy/m.scale
}
function paintMap(revealSelection=false){
 if(!dom('plan'))return;
 const c=dom('plan'),m=mapState,w=c.clientWidth,h=c.clientHeight;
 if(w<1||h<1)return;
 // A shorter landscape viewport can clip the selected row. Reuse the
 // list, leaving its buttons, search state and expanded description intact.
 if(revealSelection){
  const list=dom('placeList'),row=list.querySelector('.point:focus-visible')||list.querySelector('.chosen');
  row?.scrollIntoView({block:'nearest',inline:'nearest'})
 }
 const card=dom('selection'),bottom=card.hidden?h:card.offsetTop;
 const bar=c.parentElement.querySelector('.zoomers'),north=dom('northArrow');
 m.frame={left:north.offsetLeft+north.offsetWidth,right:bar.offsetLeft,bottom,
  top:max(bar.offsetTop+bar.offsetHeight,north.offsetTop+north.offsetHeight)};
 if(m.fit){
  const dy=min(h*.24,(h-bottom)*.5),p=outsidePose();
  m.dx=0;m.dy=dy;
  if(m.fit==='campus')fitCampus(w,h);
  else if(m.fit==='here'||m.fit==='point'){
   const a=m.fit==='point'&&mapped(m.chosen)||p;
   if(m.fit==='here')m.scale=clamp(min(w/412,(h-2*dy)/178),.69,1.67);
   m.x=a.x;m.z=a.z+dy/m.scale
  }else{
   const L=m.fit==='route'&&route?[p,...route.outline.slice(route.idx),route.target]:mapFiltered();
   const a=L.length>1?bounds(L.map(s=>[s.x,s.z])):{x:L[0]?.x||0,z:L[0]?.z||0,w:264,d:204};
   m.scale=clamp(min((w-75)/max(185,a.w),(h-56-2*dy)/max(130,a.d)),.06,3);
   m.x=a.x;m.z=a.z+dy/m.scale
  }
  // Allow at least one more zoom-out step even on short landscape screens.
  m.minScale=min(.045,m.scale/2)
 }else{
  // Constrain the visible centre, not the canvas centre behind the card.
  const a=campusAtlas,dx=m.dx/m.scale,dz=m.dy/m.scale;
  m.x=clamp(m.x-dx,a.left,a.left+a.width)+dx;
  m.z=clamp(m.z-dz,a.top,a.top+a.height)+dz
 }
 mapDraw(c,m.x,m.z,m.scale,w,h);
}
// The network interpolates positions in place. Compare only the dots on
// this canvas, in paint order, so a distant rider can't force a redraw.
const radarDots=[];
function updateRadarDots(peers,cx,cz,scale,w,h){
 const known=peers.length&&markerIds(peers,net.social());
 let n=0,changed=false;
 for(const a of peers){
  if(a.room||known&&!known.has(a.id))continue;
  const x=w*.5+(a.x-cx)*scale,z=h*.5+(a.z-cz)*scale;
  if(!(x> -9&&z> -9&&x<w+9&&z<h+9))continue;
  const color=avatars.colors[a.color%8]||'#6f679e';
  if(x!==radarDots[n]||z!==radarDots[n+1]||color!==radarDots[n+2])changed=true;
  radarDots[n++]=x;radarDots[n++]=z;radarDots[n++]=color
 }
 if(n!==radarDots.length){radarDots.length=n;changed=true}
 return changed
}
// Name tags move just before the radar paints. Reading clientWidth there
// makes the browser resolve every pending tag style, even on a stationary
// camera. Keep the same integer CSS dimensions until the canvas resizes.
let stillRadar=null,radarSize=null,radarGround=null;
function measureRadar(canvas){
 if(typeof ResizeObserver!=='function')return canvas;
 if(radarSize?.canvas!==canvas){
  radarSize?.observer.disconnect();
  const size=radarSize={canvas};
  size.observer=new ResizeObserver(()=>{size.clientWidth=size.clientHeight=0});
  size.observer.observe(canvas)
 }
 if(!radarSize.clientWidth||!radarSize.clientHeight){
  radarSize.clientWidth=canvas.clientWidth;
  radarSize.clientHeight=canvas.clientHeight
 }
 return radarSize
}
function paintMini(){
 if(!finished||indoor||!profile.showCompass||displayOff||mode||panelKey||dom('hud').hidden)return;
 const canvas=dom('radar'),{clientWidth:w,clientHeight:h}=measureRadar(canvas);
 if(!w||!h)return;
 const scale=w/(walker.fly?620:walker.bike?264:w>120?216:172);
 const {yaw}=walker,previous=stillRadar;
 let {x,z}=walker;
 // A slow step often moves the map by less than a tenth of a backing
 // pixel. Keep the last centre until the accumulated displacement
 // reaches half a pixel. Sample the exact stop, heading, route and
 // visible classmates independently of this background threshold.
 if(visualOptions.phoneBudget&&previous&&previous.scale===scale&&walker.speed>.17&&
    dist2(previous.x,previous.z,x,z)*(scale*previous.d)**2<.25){
  x=previous.x;z=previous.z
 }
 // Pathfinding publishes a new outline as a whole. Its cursor, mode and
 // moving destination may still change without a step from the player.
 const peers=net.peers(),changed=updateRadarDots(peers,x,z,scale,w,h);
 const same=previous&&previous.ink===nearbyInk&&previous.dpr===devicePixelRatio&&previous.canvas===canvas&&
    previous.x===x&&previous.z===z&&previous.scale===scale&&
    previous.path===route?.outline&&previous.idx===route?.idx&&previous.off===route?.off&&
    previous.tx===route?.target.x&&previous.tz===route?.target.z&&
    previous.visits===profile.visits&&previous.count===profile.visits.length&&
    previous.pets===profile.pets&&previous.petCount===profile.pets.length&&previous.width===w&&previous.height===h;
 if(same&&!changed&&previous.yaw===yaw)return;
 stillRadar=null;
 // A solo walk changes the background at every step. Paint it once at
 // the final resolution. Rebuild the detached layer when stopping to
 // turn, or when classmates can appear. It never contains peer dots.
 const direct=previous&&(previous.x!==x||previous.z!==z)&&!peers.length;
 const g=previous?.canvas===canvas?previous.g:canvas.getContext('2d',{alpha:false,willReadFrequently:true});
 let d;
 if(direct)d=mapDraw(canvas,x,z,scale,w,h,true,g);
 else{
  // Keep lettering off the live element when name tags are moving:
  // setting the font on that element can force a style flush.
  if(!radarGround){
   radarGround=makeCanvas(1);
   // A detached canvas cannot inherit the page's language. Keep the
   // same CJK fallback and baseline as the on-screen canvas when turning.
   radarGround.lang=document.documentElement.lang;
   radarGround.addEventListener('contextrestored',()=>{stillRadar=null})
  }
  d=same&&previous.cached?previous.d:mapDraw(radarGround,x,z,scale,w,h,true);
  if(canvas.width!==radarGround.width||canvas.height!==radarGround.height){
   canvas.width=radarGround.width;canvas.height=radarGround.height
  }
  g.setTransform(1,0,0,1,0,0);g.drawImage(radarGround,0,0)
 }
 g.setTransform(d,0,0,d,0,0);g.lineJoin=g.lineCap='round';
 g.lineWidth=1.6;g.strokeStyle='#fff';
 for(let i=0;i<radarDots.length;i+=3){
  g.beginPath();g.arc(radarDots[i],radarDots[i+1],3.1,0,TAU);
  g.fillStyle=radarDots[i+2];g.fill();g.stroke()
 }
 mapHeading(g,w*.5,h*.5,yaw,w,d,true);
 if(same){previous.cached=true;previous.yaw=yaw;stillRadar=previous;return}
 stillRadar={cached:!direct,ink:nearbyInk,dpr:devicePixelRatio,canvas,g,x,z,yaw,scale,d,visits:profile.visits,
    path:route?.outline,idx:route?.idx,off:route?.off,tx:route?.target.x,tz:route?.target.z,
    pets:profile.pets,petCount:profile.pets.length,
    count:profile.visits.length,width:w,height:h}
}
