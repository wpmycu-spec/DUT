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
const modules=['core','grading','arrival','maincourt','avenue','streets','sports','mobility','cycling','west','life','player'];
const source=modules.map(name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8')).join('\n');
const {B,walker,pressed,passable,floorAt,travelSteps,paths,roads,mural,ticks,paving,rows,data}=vm.compileFunction(source+`
  let mural;
  beichenPaintedFence=(p,uv,idx)=>{mural={p,uv,idx}};
  fitStreetGrades();adjustWestTerrain();indexCampusRoads();
  buildSports(B);
  for(const info of world.buildings){
    alignNorthFootprint(info);markPoly(objects,info.p)
  }
  // Keep No. 8 and its tennis court walk. Nos. 9 and 10 have three
  // storeys per DL-GX-122, so exercise the six-storey sunroom patterns
  // on Nos. 31, 32 and 33, three adjacent rows with nine bays each.
  // Capture the actual wall polygons before they are batched by map tile.
  const rows=[],face=polygonFace,box=Builder.prototype.box;
  for(const id of [1384290189,1384290177,1384290178,1384290179]){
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
  const bricks=[],uprights=[],metal=[],turn=[],pointers=[],pave=beichenPavers;
  const beam=Builder.prototype.beam,polygon=Builder.prototype.face;
  beichenPavers=(...args)=>{
    const start=forcedLOD;
    polygonFace=function(p,c,m,uv){
      if(m==='walkBrick'||m==='walkStone')bricks.push({p,m,uv,lod:forcedLOD});
      return face.apply(this,arguments);
    };
    try{pave(...args)}finally{polygonFace=face}
    if(forcedLOD!==start)throw Error('brick walk changed the following detail level');
  };
  Builder.prototype.face=function(p,c,m){
    if(p.length===3&&c==='#faf7e6'&&m==='white')turn.push(p.map(x=>this.wp(x)));
    if(p.length===3&&c==='#f6f1d8'&&m==='flat')pointers.push(p.map(x=>this.wp(x)));
    return polygon.apply(this,arguments);
  };
  Builder.prototype.beam=function(a,b,w,d,c,m){
    if(m==='metal'&&d===.043&&[.056,.039].includes(w))
      metal.push([this.wp(a),this.wp(b)]);
    return beam.apply(this,arguments);
  };
  Builder.prototype.box=function(x,y,z,w,h,d){
    if(w===.061&&d===.061&&h===1.043)uprights.push(this.wp([x,y-h/2,z]));
    return box.apply(this,arguments);
  };
  try{
    dagongBridge(B);bridgeStreet(B);cultureCourt(B);beichenRoad(B);eastNeighborhood(B);artsWalk(B);
  }finally{
    beichenPavers=pave;Builder.prototype.beam=beam;Builder.prototype.face=polygon;Builder.prototype.box=box;
  }
  const data={bricks,uprights,metal,turn,pointers,trees:treeList,signs};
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
  return {B,walker,pressed,passable,floorAt,travelSteps,paths,roads,mural,ticks,paving,rows,data};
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
const walks=[
  [[237.149,-519.34],[237.11,-497.41],[236.75,-493.181],[235.42,-489.03],[232.64,-487.14],[222.43,-487.14]],
  [[235.208,-803.03],[235.154,-793.401],[235.092,-783.209],[235.182,-767.669]],
  [[235.124,-794.18],[192.797,-794.19],[190.466,-790.538],[190.21,-767.98],[186.31,-764.82],[178.53,-764.82]],
  [[74.1,-801.1],[72.35,-796.31],[68.54,-791.52],[64.54,-785.77],[60.122,-778.77],
    [57.36,-771.51],[55.15,-764.46],[54.18,-755.65]],
  [[221.868,-789.387],[221.793,-775.684],[222.56,-772.31],[222.56,-744.69]],
  [[46.433,-770.42],[52.374,-770.88],[56.772,-768.93]]
];
// Check interior points on each side of the return, including the path
// below the historic bridge. A teleport would select the upper deck.
let pavingSamples=0,peak=0,raised=0;
assert(data.bricks.length>500&&data.bricks.length<1600);
for(const {p,uv,m,lod} of data.bricks){
  assert.equal(lod,2,'long-range paving detail');
  assert.equal(p.length,4);assert.equal(uv.length,4);
  const [a,b,c]=p;
  assert((b[2]-a[2])*(c[0]-a[0])>(b[0]-a[0])*(c[2]-a[2]),'flipped or folded paving');
  for(const k of [2,3])for(let i=0;i<=5;i++)for(let j=0;j<=5-i;j++){
    const [x,y,z]=p[0].map((v,w)=>(i*v+j*p[k-1][w]+(5-i-j)*p[k][w])/5);
    const ground=B.g(x,z),offset=y-ground;
    assert(offset>.003&&offset<.106,'buried or loose brick '+[x,y,z,offset]);
    if(offset>.04){
      assert(x>235&&z> -517&&z< -496,'raised brick outside the Dongshan terrace');
      raised++;
    }
    peak=Math.max(peak,Math.abs(y-floorAt(x,z,ground)));
    pavingSamples++;
  }
}
assert(raised>100&&peak<.033,'waterfall at the end of the sloped path');
assert(data.metal.length>60&&data.metal.length===3*(data.uprights.length-2));
for(const [a,b] of data.metal){
  const [x,z]=[(a[0]+b[0])*.5,(a[2]+b[2])*.5];
  assert(!passable(x,z,.01),'a walk-through rail on Beichen Road');
  for(const [u,y,v] of [a,b]){
    assert(data.uprights.some(([x,h,z])=>Math.hypot(u-x,v-z)<.001&&y>h+.29&&y<h+1.04),
      'floating rail away from the post');
  }
}
assert(data.signs.some(t=>t.text==='30'&&t.z< -800&&t.x>235&&t.x<239),'missing north 30 sign');
assert(data.trees.filter(t=>t.type==='ginkgo'&&t.z< -756&&t.x>40&&t.x<90).length>=8);
for(let i=0;i<6;i++){
  const z=-791.086+(i+.5)*2.658;
  assert.equal(paving(226,z),'asphalt');
  assert(passable(226,z,.94),'parking bay overlaps the shuttle or a tree');
}
console.log({pavingSamples,peak,railPosts:data.uprights.length});
// A viewer standing in front of a plate looks down its negative Z.
// Project the actual building footprints onto both viewing directions.
const centre=id=>{
  const {p}=B.data.buildings.find(b=>b.id===id);
  return p.reduce(([x,z],[u,v])=>[x+u/p.length,z+v/p.length],[0,0]);
};
const targets={'海山楼':centre(1381605755),'研教楼':centre(277568583),
  '东灰楼':centre(1381605759),'北门':[243.365,-831.855]};
let arrows=0;
for(const [x,z] of [[233.72,-766.42],[232.87,-492.51]]){
  const boards=data.signs.filter(t=>Math.hypot(x-t.x,z-t.z)<1);
  assert.equal(boards.length,6);
  const names=boards.filter(t=>t.text==='北辰路');
  assert.equal(names.length,2);
  assert(Math.cos(names[0].a-names[1].a)<-.999,'two north-facing street signs');
  for(const t of boards){
    assert(t.y-t.h*.5-B.g(t.x,t.z)>2.1,'low board over a cycle route');
    if(t.text==='北辰路')continue;
    const key=t.text.split(' ')[0],[u,v]=targets[key];
    const c=Math.cos(t.a),s=Math.sin(t.a);
    const right=(u-t.x)*c-(v-t.z)*s,ahead=-(u-t.x)*s-(v-t.z)*c;
    const expected=Math.abs(right)>Math.abs(ahead)?(right>0?'→':'←'):(ahead>0?'↑':'↓');
    if(expected==='↓'){
      // A U-turn has a drawn downward arrowhead. The reverse sign is
      // intentionally free of a misleading straight-ahead text glyph.
      assert.equal(t.text,'北门');
      assert.equal(data.turn.length,1);
      const [a,b,d]=data.turn[0];
      assert(b[1]<a[1]&&b[1]<d[1]);
      assert((b[0]-t.x)*c-(b[2]-t.z)*s>.7);
      assert(Math.abs((b[0]-t.x)*s+(b[2]-t.z)*c)<.01);
    }else{
      const heads=data.pointers.filter(([,p])=>Math.abs((p[0]-t.x)*s+(p[2]-t.z)*c)<.01&&
        Math.hypot(p[0]-t.x,p[2]-t.z)<1.41&&Math.abs(p[1]-t.y)<.14);
      assert.equal(heads.length,1,'missing or doubled arrow for '+t.text);
      const [a,b,d]=heads[0];
      const dx=(b[0]-(a[0]+d[0])/2)*c-(b[2]-(a[2]+d[2])/2)*s;
      const dy=b[1]-(a[1]+d[1])/2;
      const actual=Math.abs(dx)>Math.abs(dy)?(dx>0?'→':'←'):(dy>0?'↑':'↓');
      assert.equal(actual,expected,'wrong direction for '+t.text);
    }
    arrows++;
  }
}
assert.equal(arrows,8);
const routes=[...walks,...paths,...roads,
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
