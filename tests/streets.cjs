// node tests/streets.cjs
// Exercise the Beichen and Mingde routes with the actual stepper. No browser,
// road traffic or GPU. The sheet mesh is captured just before rasterisation.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const T=require(path.join(root,'assets/three.min.js'));
const env={THREE:T,WORLD:require(path.join(root,'assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),profile:{walked:0,cycled:0,pace:4.9},
  elapsed:0,indoor:'',guards:[],navigator:{maxTouchPoints:0},matchMedia:()=>({matches:false})};
const modules=['core','grading','arrival','maincourt','streets','sports','mobility','cycling','west','life','player'];
const source=modules.map(name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8')).join('\n');
const {B,walker,pressed,passable,floorAt,travelSteps,paths,roads,mural,ticks,paving,rows}=vm.compileFunction(source+`
  let mural;
  beichenPaintedFence=(p,uv,idx)=>{mural={p,uv,idx}};
  fitStreetGrades();adjustWestTerrain();indexCampusRoads();
  buildSports(B);
  for(const info of world.buildings){
    alignNorthFootprint(info);markPoly(objects,info.p)
  }
  // Compare three adjacent Dongshan blocks with the same 15-bay frontage.
  // Capture the actual wall polygons before they are batched by map tile.
  const rows=[],face=polygonFace,box=Builder.prototype.box;
  for(const id of [1384290189,1384290190,1384290191]){
    const info=world.buildings.find(b=>b.id===id);
    const row={panes:[],top:-Infinity},bb=bounds(info.p);
    polygonFace=function(p,c,m,uv){
      if(m>=20&&m<=23&&p[1][0]>p[0][0]+1)row.panes.push({p,m,uv});
      return face.apply(this,arguments)
    };
    Builder.prototype.box=function(x,y,z,w,h){
      row.top=max(row.top,this.y+y+h*.5);
      return box.apply(this,arguments)
    };
    northBuilding(B,info,bb);
    row.roof=flightFloor(bb.x,bb.z);rows.push(row);
  }
  polygonFace=face;Builder.prototype.box=box;
  const hall=world.buildings.find(b=>b.id===277568993);
  northBuilding(B,hall,bounds(hall.p));
  cultureCourt(B);beichenRoad(B);eastNeighborhood(B);artsWalk(B);
  const paths=groundPaint.filter(({p,type,w})=>w>1.6&&w<2.2&&(
    type==='path'&&p.every(([x,z])=>x>89&&x<135&&z> -466&&z< -248)||
    (type==='path'||type==='brick')&&p.every(([x,z])=>x>256&&x<286&&z> -354&&z< -318)
  )).map(t=>t.p);
  const roads=[];
  for(const [id,z0,z1] of [[33126631,-29,-810],[33126282,-557,-212]]){
    const line=northLine(B,world.roads.find(rd=>rd.id===id).p);
    for(const x of [-2.311,2.311])roads.push(line.trace(line.tForZ(z0),line.tForZ(z1),x));
  }
  ticks.length=0;
  B.traffic={blocked:()=>false,nearby:[],players:[],walkers:[]};
  buildLife(B);
  function paving(x,z){
    return groundPaint.findLast(({p,w})=>w?p.some((b,i)=>i&&segD2(x,z,p[i-1],b)<(w*.5)**2):inPoly(x,z,p))?.type
  }
  return {B,walker,pressed,passable,floorAt,travelSteps,paths,roads,mural,ticks,paving,rows};
`,Object.keys(env))(...Object.values(env));

// The street art must not span the break in the metal fence.
assert(mural.p.length&&mural.p.every(Number.isFinite));
assert.equal(mural.uv.length*3,mural.p.length*2);
assert(mural.idx.length>0&&mural.idx.length%3===0);
assert(mural.uv.every(v=>v>=-1e-7&&v<=1+1e-7));
for(let i=0;i<mural.idx.length;i+=3){
  const z=mural.idx.slice(i,i+3).map(j=>mural.p[3*j+2]);
  assert(Math.max(...z)<-525||Math.min(...z)>-521,'covered Dongshan passage');
}

const court=B.frame(271.02,-329.59);
assert(!passable(...court.pt(0,0)),'missing net');
assert(!passable(...court.pt(-9.02,7.51)),'missing fence');
assert(paths.length>=4,'missing gate paths or walks through the grove');
for(let x=256.64;x<261.85;x+=.1)assert.equal(paving(x,-332.507),'brick','broken west gate paving');
// The east gate connects to the recessed entry of Dongshan 8.
const dorm=B.data.buildings.find(info=>info.id===1384290189);
const entry=B.frame(...dorm.door,dorm.face).frame(0,-3.53);
const patterns=new Set();
for(const {panes,top,roof} of rows){
  assert(roof>=top-1e-6,'roof detail above flight clearance');
  const base=panes.find(({uv})=>uv[2][1]===1);
  const width=({p})=>Math.hypot(p[1][0]-p[0][0],p[1][2]-p[0][2]);
  const upper=panes.filter(({uv})=>uv[0][1]===1);
  assert(base&&Math.abs(upper.reduce((sum,p)=>sum+width(p),0)-width(base))<1e-5,'missing or doubled upper wall');
  const glass=upper.filter(p=>p.m===22);
  assert(glass.length>=2&&glass.every(g=>g.uv[2][1]===6),'incomplete sunrooms');
  patterns.add(glass.map(({uv})=>uv[0][0]).join(','));
}
assert.equal(patterns.size,rows.length,'adjacent building fronts repeated');
assert(!entry.free(0,.337,.011),'walk through glass');
for(const side of [-1,1])assert(!entry.free(side*1.88,.54,.011),'walk through jamb');
for(let z=.78;z<=3.54;z+=.06){
  for(const x of [-1.1,0,1.1])assert(entry.free(x,z,.331),'blocked landing');
}
const dining=B.data.buildings.find(info=>info.id===277568993);
const west=B.frame(...dining.door,dining.face).frame(0,-1.676);
for(const x of [-4.886,-1.613,1.613,4.886])assert(!west.free(x,.738,.011),'walk through brick pier');
for(const x of [-3.25,0,3.25]){
  assert(!west.free(x,.262,.011),'walk through dining hall glass');
  for(let z=.781;z<5.4;z+=.1)assert(west.free(x,z,.331),'blocked dining hall approach');
}
const routes=[...paths,...roads,
  [[280.844,-352.872],dorm.door],
  [court.pt(-14.3,-2.917),court.pt(1,-2.917)],
  [court.pt(7.3,-14),court.pt(7.3,15)],
  [court.pt(-7.3,-14),court.pt(-7.3,15)],
  [court.pt(11.76,2.917),court.pt(-4,2.917)],
  [[245.23,-523.24],[255,-523.24]],
  [[143.73,-347.36],[126.823,-347.196]]];
let rise=0,runs=0;
for(const points of routes)for(const hz of [30,60])for(const reverse of [true,false])for(const bike of [false,true]){
  const route=reverse?[...points].reverse():points,[x,z]=route[0],floor=floorAt(x,z);
  assert(passable(x,z,.33),'unavailable start '+[x,z]);
  Object.assign(walker,{x,z,y:floor,floor,vx:0,vz:0,vy:0,jump:0,bike,fly:false,grounded:true});
  pressed.clear();pressed.add('KeyW');
  for(const [u,v] of route.slice(1)){
    const limit=hz*(3+Math.hypot(u-walker.x,v-walker.z)/3.5);
    let frames=0;
    while(Math.hypot(u-walker.x,v-walker.z)>(bike?.68:.21)){
      const {x:a,z:b,floor:h}=walker;
      walker.yaw=Math.atan2(u-a,b-v);
      travelSteps(1/hz);
      assert(Number.isFinite(walker.x+walker.z+walker.floor));
      rise=Math.max(rise,Math.abs(walker.floor-h));
      assert(++frames<limit,'stuck at '+[a,b]+' towards '+[u,v]);
    }
  }
  runs++;
}
assert(rise>.09&&rise<.23,'missing or impassable terrace');
console.log({runs,rise,walked:env.profile.walked,cycled:env.profile.cycled});

// Look at the lamp bases, including those with two separate light sources.
const camera=new T.PerspectiveCamera(63,1.61,.05,244),posts=B.streetPosts;
assert(posts.length>=30);
assert.equal(new Set(posts.map(([x,z])=>x+','+z)).size,posts.length,'duplicated light base');
let samples=0,clearance=Infinity;
for(const [x,z] of [[246,-264],[251,-314],[246,-359],[248,-427],[243,-482],[244,-551],[243,-582],[242,-704],[245,-755],[151,-362]]){
  const X=x-3,Z=z-25,y=B.floor(x,z);
  const person={x,y,z,yaw:Math.atan2(X-x,z-Z),action:'idle',speed:0};
  const ctx={x,z,h:y+1.66,person,camera,night:.7,season:3};
  camera.position.set(x,ctx.h,z);camera.lookAt(X,B.floor(X,Z)+1,Z);
  for(let i=0;i<159;i++){
    for(const tick of ticks)tick(i*.123,.123,ctx);
    for(const p of B.traffic.walkers){
      samples++;
      for(const [u,v,r] of posts){
        const d2=(p.x-u)**2+(p.z-v)**2;
        if(d2<2)clearance=Math.min(clearance,Math.sqrt(d2)-r);
      }
    }
  }
}
assert(samples>100&&Number.isFinite(clearance),'no walkers near any lamp base');
assert(clearance>.24,'lamp clearance '+clearance);
console.log({posts:posts.length,samples,clearance});
