// node tests/cat_shelters.cjs — use the shipped road and height data on open lawns.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
const src=['core','grading','terraces','xishan','west','lake','avenue','cycling','content','cats']
  .map(m=>fs.readFileSync(path.join(__dirname,'..','src',m+'.js'),'utf8')).join('\n');
const {B,triBatches,MM,makeCats,campusCatShelters,softCatBed}=Function('THREE','WORLD','atob','isGrass',src+`
  fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
  return {B,triBatches,MM,makeCats,campusCatShelters,softCatBed};
`)(T,world,s=>Buffer.from(s,'base64').toString('latin1'),()=>true);

// Look through the sewn shell, separately from the instanced cushions and feet.
for(const pumpkin of [false,true]){
  triBatches.clear();
  softCatBed(B.frame(0,0),pumpkin);
  const g=[...triBatches.values()][0].geometry(),{position,normal,finish}=g.attributes;
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
  const cast=(x,y)=>new T.Raycaster(new T.Vector3(x,y,1),new T.Vector3(0,0,-1)).intersectObject(mesh)[0];
  const material=hit=>finish.array[4*hit.face.a+3],v=new T.Vector3();
  assert(position.array.every(Number.isFinite));
  for(let i=0;i<normal.count;i++)assert(Math.abs(v.fromBufferAttribute(normal,i).length()-1)<.0001);
  const back=cast(0,.24),side=cast(.27,.24);
  assert(back.point.z<-.24&&side.point.z>.2,'open entrance, solid back and sides');
  assert.equal(material(back),MM.flat);
  assert.equal(material(side),MM.white);
  if(pumpkin)assert.equal(material(cast(.12,.098)),MM.flat,'keep snow off the inner rim');
  else for(const x of [-.15,.15]){
    assert(cast(x,.22).point.z>.2,'gathered curtain');
    assert(cast(x,.16).point.z<0,'hem clears the pillow');
  }
}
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
console.log('Cat beds: open entrances, dry interiors, curtain clearance and resident access OK');
