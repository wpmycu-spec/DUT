// node tests/hydrangeas.cjs — Shuyang, the southwest gate and the Qingyun fountain.
'use strict';
const assert=require('node:assert/strict'),{readFileSync}=require('node:fs'),{join}=require('node:path');
const root=join(__dirname,'..'),T=require(join(root,'assets/three.min.js'));
const src=['core','content','arrival','grading','terraces','xishan','west','maincourt',
 'southroad','mobility','cycling','shuyang','shops','fountains'].map(n=>readFileSync(join(root,'src',n+'.js'),'utf8')).join('\n');
const {levels,batches,MM,garden,family}=Function('THREE','WORLD',src+`
 const shapeBank=new Map();
 fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
 buildXishan(B);buildShuyang(B);
 const street=new Map(batches),family=type=>[0,1,2,3].map(i=>courtPlantTemplate(type,i));
 batches.clear();eighthGarden(B);
 return {batches:street,garden:batches,MM,levels:family('mophead'),family};
`)(T,require(join(root,'assets/world.json')));
function plants(b,finish){
 const result=[];
 const m=b.m,a=b.a;
 for(let i=0;i<b.count;i++){
  if(a[4*i+3]!==finish)continue;
  const matrix=new T.Matrix4().fromArray(m,i*16),p=new T.Vector3().setFromMatrixPosition(matrix);
  result.push({matrix,p});
 }
 return result
}
const street=[...batches.values()].filter(b=>b.kind==='dut-plant-mophead');
const heads=street.flatMap(b=>plants(b,MM.hydrangea)),leaves=street.flatMap(b=>plants(b,MM.leaf));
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
function height(p,mat,dir,g){
 hull.geometry=g;
 hull.matrixWorld.copy(mat);
 ray.ray.origin.copy(p);ray.ray.origin.y-=dir;
 ray.ray.direction.set(0,dir,0);
 return ray.intersectObject(hull,false)[0]?.point.y
}
for(const [level,g] of levels.entries()){
 const {position,uv}=g.attributes;
 for(let i=0;i<position.count;i++){
  assert(Math.abs(uv.getX(i)-6-position.getX(i))<1e-6&&uv.getY(i)===position.getZ(i),'lost floret coordinates');
 }
 for(const {matrix,p} of heads){
  const heel=height(p,matrix,1,g);
  const seated=leaves.some(o=>Math.hypot(o.p.x-p.x,o.p.z-p.z)<.8&&height(p,o.matrix,-1,g)>=heel);
  assert(seated,'detached flower at level '+level+' '+p.toArray());
 }
}
// Sparse rosettes open up at a different distance from the flowers.
// A solid leaf mass must reach every head even between the folded blades.
function gardenBatch(type,count,budget){
 const rows=[...garden.values()].filter(b=>b.kind==='dut-plant-'+type);
 assert.equal(rows.length,1,type+' draw budget');
 assert.equal(rows[0].count,count,type+' instances');
 const shapes=type==='mophead'?levels:family(type);
 shapes.forEach((g,i)=>assert(g.index.count/3<=budget[i],type+' triangle budget '+i));
 return {batch:rows[0],shapes}
}
const rosettes=gardenBatch('rosette',386,[56,14,10,8]);
for(const [i,g] of rosettes.shapes.entries()){
 const {position,uv}=g.attributes;
 let roots=0,tips=0;
 for(let j=0;j<position.count;j++){
  const width=uv.getX(j)-6,t=uv.getY(j)+4;
  assert(Math.abs(width)<=1&&t>=0&&t<=1,'invalid leaf coordinate');
  if(t===0){
   assert(position.getY(j)<-.9&&width===0);
   roots++;
  }
  if(t===1){
   assert(position.getY(j)>-.4&&width===0);
   tips++;
  }
 }
 assert.equal(roots,1);
 assert.equal(tips,[8,6,5,4][i]);
}
const cover=gardenBatch('groundcover',310,[18,10,10,10]);
for(const g of cover.shapes){
 const uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++)assert(uv.getX(i)>7.5&&Math.abs(uv.getY(i))<1.5);
}
const flowers=plants(gardenBatch('mophead',64,[110,48,18,10]).batch,MM.hydrangea);
const evergreen=plants(cover.batch,MM.evergreen);
const bases=evergreen.filter(o=>flowers.some(({p})=>p.x===o.p.x&&p.z===o.p.z));
// The raised beds have rectangular soil slabs and the basin a circular one.
// The 244 mm clumps and deciduous crowns sit on other plants instead.
const soil=[...garden.values()].flatMap(b=>plants(b,MM.lawn).map(o=>({
 ...o,g:b.kind==='b'?new T.BoxGeometry():new T.CylinderGeometry(1,1,1,48)
})));
const branch=o=>o.matrix.elements[5]===Math.fround(.244);
const rooted=evergreen.filter(o=>!branch(o)),upper=evergreen.filter(branch).concat(plants(cover.batch,MM.leaf));
assert.equal(rooted.length,218);assert.equal(upper.length,92);
for(const g of cover.shapes){
 for(const {p,matrix} of rooted)
  assert(soil.some(s=>height(p,matrix,1,g)<=height(p,s.matrix,-1,s.g)),'unseated root '+p.toArray());
 // Test the centre and the shoulder towards the supporting plant.
 // A side shoot can also be held by a neighbouring, supported crown.
 const touches=(a,b)=>a.p.distanceToSquared(b.p)<2.3&&[0,.25].some(t=>{
  const p=a.p.clone().lerp(b.p,t);
  return height(p,a.matrix,1,g)<=height(p,b.matrix,-1,g)&&height(p,b.matrix,1,g)<=height(p,a.matrix,-1,g);
 });
 const held=upper.filter(a=>rooted.some(b=>touches(a,b)));
 for(const a of upper)assert(held.includes(a)||held.some(b=>touches(a,b)),'isolated crown '+a.p.toArray());
}
assert.equal(flowers.length,64);
assert.equal(bases.length,48);
for(const {p,matrix} of flowers){
 const nearby=bases.filter(o=>Math.hypot(o.p.x-p.x,o.p.z-p.z)<.17);
 for(const head of levels)for(const g of cover.shapes){
  const heel=height(p,matrix,1,head),tip=height(p,matrix,-1,head);
  assert(nearby.some(o=>height(p,o.matrix,-1,g)>=heel&&height(p,o.matrix,1,g)<=tip),
   'detached Qingyun flower at '+p.toArray());
 }
}
console.log('PASS',heads.length,'street and',flowers.length,'garden hydrangeas seated at all four distances');
