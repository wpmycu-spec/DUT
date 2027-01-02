/* Run with node tests/gate_survey.cjs. Sample the static entrance builders on
   the live campus grid. No browser, networking or third-party kit is needed. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const read=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const THREE=require('../assets/three.min.js');
const uniforms={
  uGateBase:{value:new THREE.Vector3()},uGateAxis:{value:new THREE.Vector2()},uGateLift:{value:0}
};
const ctx={THREE,uniforms,solidMat:{},WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1'),matchMedia:()=>({matches:false}),
  navigator:{maxTouchPoints:0},quality:1,visualOptions:{conserve:false}};
const modules=['core','content','arrival','grading','terraces','xishan','west',
  'maincourt','southroad','mobility','cycling','shuyang','shops'];
const source=modules.map(n=>read('src/'+n+'.js')).join('\n');
// Load only the static hotel, before the character rig and texture jobs.
const file=read('src/wedding.js'),start=file.indexOf('function conferenceCenter(){');
const end=file.indexOf('  conferenceCenter();',start);
assert(start>=0&&end>start,'Cannot locate the science park builder');
const api=vm.compileFunction(source+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  const half=[-1,1];
  ${file.slice(start,end)}
  return {B,Builder,scene,buildXishan,buildShuyang,buildShops,buildLingshui,buildSouthThreshold,
          entranceDrive,arrivalRoad,treeList,
          conferenceCenter,triBatches,MM,signs,rectAt,groundPaint,segD2,inPoly};
`,Object.keys(ctx))(...Object.values(ctx));
const {B,Builder,rectAt,MM}=api;
api.buildXishan(B);
const gate=B.frame(-91.21,159.24,-1.349,B.g(-91.21,159.24));
assert(Math.abs(uniforms.uGateBase.value.y-gate.y)<1e-5);
assert(uniforms.uGateLift.value>0,'Gate lanterns left at their old elevation');
const names=api.signs.filter(s=>s.style==='westName');
assert.equal(names.length,2);
const right=names.find(s=>s.z>gate.z);
assert(right&&right.h/right.w>7&&right.h/right.w<8,'Vertical name stretched');
assert(Math.abs(right.y-gate.y-2.09-uniforms.uGateLift.value/2)<.005);
for(const u of [-1.9,0,1.9])for(let i=0;i<168;i++){
  assert(gate.free(u,10-i*.1,.57),'Luggage or bicycle blocked at west gate');
}
const entrance=B.frame(357.91,459.889,.01679,B.g(357.91,459.889));
const plinths=[],bays=[],box=Builder.prototype.box;
Builder.prototype.box=function(x,y,z,w,h,d,c,yaw=0,mat){
  if(mat==='granite'&&z>4.3&&z<5.1&&w>.62&&w<.85&&d>.68&&d<.86)
    plinths.push({f:this,x,y,z,w,h,d});
  if(mat==='curtainedGlass'&&w>2.1&&w<3&&h>3)bays.push(this.pt(x,z));
  return box.apply(this,arguments);
};
try{api.conferenceCenter()}finally{Builder.prototype.box=box}
assert.equal(bays.length,6,'Expected six south-facing windows above the hotel entrance');
for(let i=1;i<bays.length;i++){
  const [x,z]=bays[i],[u,v]=bays[i-1];
  assert(Math.hypot(x-u,z-v)>3.5&&Math.hypot(x-u,z-v)<3.8,'Hotel mullion pitch');
}
assert.equal(plinths.length,4,'Both canopies need two structural bases');
for(const {f,x,y,z,w,h,d} of plinths){
  assert(!f.free(x,z,.02),'Missing column collision');
  for(const [u,v] of rectAt(x,z,w,d)){
    assert(y-h/2<f.g(u,v)&&y+h/2>f.floor(u,v),'Floating or buried portal');
  }
}
let profiles=0,maxRise=0;
for(let i=0;i<=230;i++){
  const x=-26.82+i*.256;
  let previous=entrance.floor(x,6);
  for(let j=1;j<=185;j++){
    const z=6-.025*j,y=entrance.floor(x,z);
    assert(y>=previous-.001,'Unexpected dip in stair '+[x,z]);
    maxRise=Math.max(maxRise,y-previous);
    previous=y;
  }
  assert(Math.abs(previous-.705)<.001,'Landing discontinuity');
  profiles++;
}
assert(maxRise<.17,'First riser floating above the car park '+maxRise);
for(const x of [0,21.123]){
  for(let j=0;j<90;j++)assert(entrance.free(x,6-j*.05,.36),'Entry blocked');
  assert(!entrance.free(x,.71,.02),'Glass entrance lacks collision');
}
const stats={},turn=[],snow=[];
for(const build of [api.buildShuyang,api.buildLingshui,api.buildSouthThreshold]){
  if(build===api.buildLingshui){
    const first=api.scene.children.length;
    api.buildShops(B);
    for(const obj of api.scene.children.slice(first)){
      if(!obj.name?.includes('檐雪'))continue;
      const p=obj.geometry.attributes.position;
      for(let i=0;i<p.count;i++){
        const x=p.getX(i),z=p.getZ(i),h=p.getY(i)-B.g(x,z);
        if(h>.05&&h<.4)snow.push([x,z]);
      }
    }
  }
  const start=new Map([...api.triBatches.values()].map(b=>[b,b.indexCount]));
  build(B);
  let count=0,largest=0;
  for(const b of api.triBatches.values()){
    for(let i=start.get(b)||0;i<b.indexCount;i+=3){
      const mat=b.c[b.idx[i]*4+3];
      if(build===api.buildSouthThreshold&&mat===MM.walkBrick){
        const tri=Array.from(b.idx.subarray(i,i+3),j=>[b.p[j*3],b.p[j*3+2]]);
        if(tri.every(([x])=>x>388)){
          const [p,q,r]=tri;
          assert((q[1]-p[1])*(r[0]-p[0])>(q[0]-p[0])*(r[1]-p[1]),'Reversed paver on bend');
          turn.push(tri);
        }
      }
      if(mat!==MM.overprint)continue;
      const at=j=>(b.p[b.idx[i]*3+j]+b.p[b.idx[i+1]*3+j]+b.p[b.idx[i+2]*3+j])/3;
      const x=at(0),z=at(2),gap=at(1)-B.g(x,z);
      // The four stop markers sit on the raised tactile surface.
      if(build===api.buildLingshui&&Math.abs(gap-.022)<.0001)continue;
      assert(gap>.0028&&gap<.0052,'Road paint off the pavement '+[x,z,gap]);
      count++;
      largest=Math.max(largest,gap);
    }
  }
  assert(count>100,'Missing road paint in '+build.name);
  stats[build.name]={triangles:count,gapMM:+(largest*1000).toFixed(2)};
}
// Follow the actual bends in the guide, including the two changes of
// side at the ends of the tree row. The former fixed offset misses both.
const guide=api.groundPaint.filter(t=>t.type==='curb'&&t.w===.354)
  .flatMap(({p})=>p.slice(1).map((b,i)=>[p[i],b]));
const distance=(x,z)=>Math.sqrt(guide.reduce((d,[a,b])=>Math.min(d,api.segD2(x,z,a,b)),Infinity));
let clearance=Infinity,wells=0,banks=0;
for(const {p,type} of api.groundPaint){
  if(type!=='gravel'||p.length!==4||Math.abs(Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])-1.22)>.001)continue;
  const x=(p[0][0]+p[2][0])/2,z=(p[0][1]+p[2][1])/2,d=distance(x,z);
  if(d>3)continue;
  assert(api.treeList.some(t=>Math.hypot(x-t.x,z-t.z)<.005),'Empty tree grate');
  clearance=Math.min(clearance,d);
  if(snow.some(([a,b])=>Math.hypot(x-a,z-b)<.51))banks++;
  wells++;
}
assert(guide.length>500&&wells>=55&&clearance>1.04,'Guide missing or crossed by a tree grate');
assert.equal(banks,5,'Five shopfront snow banks must stay against the tree wells');
for(const [x,z] of snow)assert(distance(x,z)>.5,'Snow on tactile route');
for(const [[x,z],[u,v]] of guide)for(let j=0;j<=6;j++)
  assert(B.free(x+(u-x)*j/6,z+(v-z)*j/6,.49),'Blocked tactile route');

// Continue past the passenger camera to the next mapped junction.
const joint=api.entranceDrive(698);
const bend=api.arrivalRoad([[joint.x,joint.z],[418,556.8],[436.9,568.7],[457.1,592.8]],[0,5.438,6.832,0]);
for(let j=0;j<=510;j++){
  const s=676.7+j*.125;
  const {x,z}=s<698?api.entranceDrive(s,4.62):bend(s-698,4.62);
  assert(B.free(x,z,.36),'South Gate walk obstructed at '+s);
  assert.equal(turn.filter(tri=>api.inPoly(x,z,tri)).length,1,'Missing or overlapping paver at '+s);
}
console.log({wells,banks,guideSegments:guide.length,nearestWellMM:Math.round(clearance*1000),bendTriangles:turn.length});
// An uncovered sliver between the two asphalt strips shows through
// as grass. Check the actual last paint operation across the drop-off.
for(const x of [337,351,358,372,379,388]){
  for(let i=0;i<=12;i++){
    const z=470.52+.17*i;
    const layer=api.groundPaint.findLast(({p,w})=>w?
      p.slice(1).some((b,j)=>api.segD2(x,z,p[j],b)<w*w/4):api.inPoly(x,z,p));
    assert.equal(layer?.type,'asphalt','Unpaved gap in the hotel forecourt '+[x,z]);
  }
}
console.log({profiles,maxRiseMM:+(maxRise*1000).toFixed(1),bases:plinths.length,bays:bays.length,stats});
