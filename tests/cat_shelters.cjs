// node tests/cat_shelters.cjs — use the shipped road and height data on open lawns.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
const src=['core','grading','terraces','xishan','west','lake','avenue','cycling','content','cats']
  .map(m=>fs.readFileSync(path.join(__dirname,'..','src',m+'.js'),'utf8')).join('\n');
const {B,triBatches,MM,makeCats,campusCatShelters,softCatBed,catHousePattern}=Function('THREE','WORLD','atob','isGrass',src+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  return {B,triBatches,MM,makeCats,campusCatShelters,softCatBed,catHousePattern};
`)(T,world,s=>Buffer.from(s,'base64').toString('latin1'),()=>true);

// Look through the entire bed, including near trim. Neither level may
// close the door when the camera crosses the detail threshold.
for(const pumpkin of [false,true]){
  triBatches.clear();
  softCatBed(B.frame(0,0),pumpkin);
  const meshes=[...triBatches.values()].map(q=>new T.Mesh(q.geometry(),new T.MeshBasicMaterial({side:T.DoubleSide})));
  assert.equal(meshes.length,2);
  const v=new T.Vector3();
  for(const mesh of meshes){
    const {position,normal,finish}=mesh.geometry.attributes,indices=mesh.geometry.index.array;
    assert(position.array.every(Number.isFinite));
    assert(indices.every(i=>i<position.count));
    assert.equal(finish.count,position.count);
    assert.equal(normal.count,position.count);
    assert(position.count<indices.length/4,'share vertices between adjacent panels');
    for(let i=0;i<normal.count;i++)assert(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.0001);
  }
  const cast=(x,y,bodyOnly=false)=>new T.Raycaster(new T.Vector3(x,y,1),new T.Vector3(0,0,-1))
    .intersectObjects(bodyOnly?meshes.slice(0,1):meshes,false)[0];
  const material=hit=>hit.object.geometry.attributes.finish.array[4*hit.face.a+3];
  for(const far of [false,true]){
    const back=cast(0,.24,far),side=cast(.27,.24,far);
    assert(back.point.z<-.24&&side.point.z>.2,'open entrance, solid back and sides');
    assert.equal(material(back),MM.fleece);
    assert.equal(material(side),MM.plush);
    for(let i=-6;i<=6;i++)for(let j=0;j<=4;j++){
      assert(cast(i*.015,.205+j*.021,far).point.z<0,'keep the centre of the door clear');
    }
  }
  if(pumpkin)assert.equal(material(cast(.12,.098)),MM.fleece,'keep snow off the inner rim');
  else for(const x of [-.15,.15]){
    assert(cast(x,.22).point.z>.2,'gathered curtain');
    assert(cast(x,.16).point.z<0,'hem clears the pillow');
  }
}

// The routed board, folded quilt and bowl keep their own sharp boundaries.
// Smooth normals must still point out of every triangle, even at the ear tips.
const [door,quilt,bowl]=catHousePattern('#f3d5aa').map(g=>new T.Mesh(g));
for(const mesh of [door,quilt,bowl]){
  const {attributes:{position,normal},index}=mesh.geometry;
  assert(position.count<index.count/3,'share the curved rims');
  const face=new T.Triangle(),n=new T.Vector3(),v=new T.Vector3();
  for(let i=0;i<index.count;i+=3){
    const ids=index.array.subarray(i,i+3);
    face.setFromAttributeAndIndices(position,...ids).getNormal(n);
    for(const j of ids){
      v.fromBufferAttribute(normal,j);
      assert(Math.abs(v.length()-1)<.0001&&n.dot(v)>0,'inverted or collapsed panel');
    }
  }
}
function through(x,y){
  return new T.Raycaster(new T.Vector3(x,y,1),new T.Vector3(0,0,-1)).intersectObject(door);
}
for(const s of [-1,1]){
  assert(!through(s*.15,.25).length&&through(s*.22,.25).length);
  assert(!through(s*.168,.375).length&&through(s*.08,.375).length,'cat-ear outline');
}
const down=x=>new T.Raycaster(new T.Vector3(x,1,0),new T.Vector3(0,-1,0)).intersectObject(bowl)[0];
const water=down(.012),rim=down(.056);
assert.equal(bowl.geometry.attributes.finish.array[4*water.face.a+3],MM.glass);
assert(rim.point.y>water.point.y+.01,'water below the lip');
triBatches.clear();
const before=makeCats(),houses=campusCatShelters(B),after=makeCats();
const beds=houses.filter(h=>h.style);
assert(houses.length>beds.length,'keep the volunteer shelters');
assert.equal(beds.filter(h=>h.style==='pumpkin').length,4);
assert.equal(beds.filter(h=>h.style==='arch').length,3);
for(const {id,x,z} of beds){
  assert(!B.free(x,z),'bed blocks walkers');
  assert.deepEqual(after[id],before[id],'keep the resident and its portrait approach clear');
}
// Reusing patterns in a tile must preserve offsets and rotated normals.
for(const q of triBatches.values()){
  assert(q.idx.subarray(0,q.indexCount).every(i=>i<q.count));
  assert(q.p.subarray(0,q.count*3).every(Number.isFinite));
}
console.log('Cat shelters, curved trim, waterline, dry interiors and resident access OK');
