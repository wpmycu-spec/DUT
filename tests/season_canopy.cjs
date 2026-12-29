// node tests/season_canopy.cjs
// Exercise the real grove builder without a browser or a WebGL context.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),src=name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8');
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
const build=Function('THREE','WORLD','trees',src('core')+'\n'+src('groves')+`
 const renderer={},sharedGL='',shapeBank=new Map(),cycleRecord=null;
 foliageSheet=()=>null;
 newBoles=()=>({plant(){},finish(){}});
 function setU(){}
 function makeShader(){return new T.MeshBasicMaterial()}
 function staticItem(mesh,lod){
  mesh.geometry.computeBoundingSphere();
  savedMeshes.push({mesh,lod,r:mesh.geometry.boundingSphere.radius})
 }
 treeList.push(...trees);
 return createGroves().then(()=>savedMeshes)
`);
async function check(){
 // One tree per cell makes every spray in either LOD independently
 // identifiable. Reversing generation order must keep each tree's colour.
 const kinds=['decid','pine','willow','cherry','ginkgo','poplar','magnolia','redwood'],trees=[];
 for(let i=0;i<16;i++)for(let j=0;j<kinds.length;j++){
  trees.push({type:kinds[j],x:(i-9)*96+31+i*.41,z:(j-4)*96+14+j*3,y:3.47,h:(i%2?10.2:6.74)+i*.07})
 }
 const rows=await build(T,world,trees),reverse=await build(T,world,[...trees].reverse());
 const id=r=>[r.cellX,r.cellZ,r.lod].join(),reference=new Map(reverse.map(r=>[id(r),r]));
 assert.equal(rows.length,2*trees.length);
 const near=new Map(),far=new Map(),bands=new Set();
 for(const row of rows){
  const shade=row.mesh.geometry.attributes.shade.array;
  assert.deepEqual(shade,reference.get(id(row)).mesh.geometry.attributes.shade.array);
  const key=[row.cellX,row.cellZ].join();
  let phase;
  for(let j=0;j<shade.length;j+=4){
   const code=shade[j+3];
   if(code>=254||(code&7)===1)continue; // proxy trunk or evergreen pine
   const band=shade[j+2]&7;
   if(phase===undefined)phase=band;
   assert.equal(band,phase,'autumn timing changed within a crown');
  }
  if(phase===undefined)continue;
  const cells=row.lod===5?near:far;
  cells.set(key,phase);bands.add(phase)
 }
 assert.equal(near.size,trees.filter(t=>t.type!=='pine').length);
 assert.deepEqual(near,far,'tree changed colour at the LOD switch');
 assert.equal(bands.size,8);
 console.log('Stable near and distant foliage:',trees.length,'trees,',bands.size,'autumn phases.')
}
check().catch(e=>{console.error(e);process.exitCode=1});
