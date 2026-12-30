// node tests/hydrangeas.cjs — real Shuyang beds, including the southwest gate.
'use strict';
const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),{join}=require('node:path');
const root=join(__dirname,'..'),T=require(join(root,'assets/three.min.js'));
const src=['core','content','arrival','grading','terraces','xishan','west','maincourt',
 'southroad','mobility','cycling','shuyang','shops'].map(n=>readFileSync(join(root,'src',n+'.js'),'utf8')).join('\n');
const {levels,batches,MM}=Function('THREE','WORLD',src+`
 const shapeBank=new Map();
 fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
 buildXishan(B);buildShuyang(B);
 return {batches,MM,levels:[0,1,2,3].map(i=>courtPlantTemplate('mophead',i))};
`)(T,require(join(root,'assets/world.json')));
const heads=[],leaves=[];
for(const b of batches.values()){
 if(b.kind!=='dut-plant-mophead')continue;
 const m=b.m,a=b.a;
 for(let i=0;i<b.count;i++){
  const id=a[4*i+3];
  if(id!==MM.leaf&&id!==MM.hydrangea)continue;
  const matrix=new T.Matrix4().fromArray(m,i*16),p=new T.Vector3().setFromMatrixPosition(matrix);
  (id===MM.leaf?leaves:heads).push({matrix,p});
 }
}
assert(heads.filter(({p})=>p.x<0).length>=12&&heads.some(({p})=>p.x>200),'missing hydrangea bed');
// The leaf pairs in hedgeTips share a root radius. Check the near shell,
// including the valleys between the outward tips, for exposed roots.
const near=levels[0],triangle=new T.Triangle(),zero=new T.Vector3(),hit=new T.Vector3();
for(let j=0;j<near.index.count;j+=3){
 triangle.setFromAttributeAndIndices(near.attributes.position,...near.index.array.subarray(j,j+3));
 assert(triangle.closestPointToPoint(zero,hit).length()>=.796,'exposed shoot root');
}
const hull=new T.Mesh(near,new T.MeshBasicMaterial({side:T.DoubleSide}));
const ray=new T.Raycaster();
function height(p,mat,dir){
 hull.matrixWorld.copy(mat);
 ray.ray.origin.copy(p);ray.ray.origin.y-=dir;
 ray.ray.direction.set(0,dir,0);
 return ray.intersectObject(hull,false)[0]?.point.y
}
for(const [level,g] of levels.entries()){
 hull.geometry=g;
 const {position,uv}=g.attributes;
 for(let i=0;i<position.count;i++){
  assert(Math.abs(uv.getX(i)-6-position.getX(i))<1e-6&&uv.getY(i)===position.getZ(i),'lost floret coordinates');
 }
 for(const {matrix,p} of heads){
  const heel=height(p,matrix,1);
  const seated=leaves.some(o=>Math.hypot(o.p.x-p.x,o.p.z-p.z)<.8&&height(p,o.matrix,-1)>=heel);
  assert(seated,'detached flower at level '+level+' '+p.toArray());
 }
}
console.log('PASS',heads.length,'hydrangea heads seated at all four distances');
