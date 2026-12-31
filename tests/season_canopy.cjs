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
 const uniforms={};
 function reg(key,value){return uniforms[key]={value}}
 function makeShader(){return new T.ShaderMaterial({uniforms})}
 function staticItem(mesh,lod){
  mesh.geometry.computeBoundingSphere();
  savedMeshes.push({mesh,lod,r:mesh.geometry.boundingSphere.radius})
 }
 treeList.push(...trees);
 return createGroves().then(()=>savedMeshes)
`);
// Use the actual winter prefix. The two shoots on each open fork must
// emerge from the same point and occupy different planes.
function checkForks(row,tree){
 const g=row.mesh.geometry,{position,uv,shade}=g.attributes;
 const point=i=>{
  const a=uv.getX(i),b=uv.getY(i),sub=n=>(((n+4)&7)-4)/7;
  return new T.Vector3(position.getX(i)+sub(a>>3),position.getY(i)+sub(b>>2),
   position.getZ(i)+sub((a>>6)|((b>>3)&4))).multiply(row.mesh.scale).add(row.mesh.position)
 };
 let last,pairs=0;
 for(let i=0;i<row.bareCount/6;i++){
  if(shade.array[16*i+3]>=254||(uv.getX(4*i)&6)===4&&(uv.getY(4*i)&2)===0)continue;
  const a=point(4*i),b=point(4*i+1),c=point(4*i+2),d=point(4*i+3);
  const base=a.clone().lerp(b,.5),tip=c.clone().lerp(d,.5);
  const normal=b.sub(a).add(c.sub(d)).cross(tip.sub(base)).normalize();
  if(last&&base.distanceTo(last.base)<.0006){
   assert(Math.abs(normal.dot(last.normal))<.53,'Edge-on pair of sprays');
   last=null;pairs++
  }else last={base,normal}
 }
 assert.equal(pairs,5,tree.type+' outer forks');
 assert.equal(row.fullCount,6*(tree.type==='poplar'?38:26),'Extra canopy cards');
 return pairs
}
async function check(){
 // One tree per cell makes every spray in either LOD independently
 // identifiable. Reversing generation order must keep each tree's colour.
 const kinds=['decid','pine','willow','cherry','ginkgo','poplar','magnolia','redwood'],trees=[];
 for(let i=0;i<16;i++)for(let j=0;j<kinds.length;j++){
  trees.push({type:kinds[j],x:(i-9)*96+31+i*.41,z:(j-4)*96+14+j*3,y:3.47,h:(i%2?10.2:6.74)+i*.07})
 }
 const rows=await build(T,world,trees),reverse=await build(T,world,[...trees].reverse());
 const basis=rows[0].mesh.material.uniforms.uSprayBasis.value;
 assert.equal(basis.length,96);
 for(let j=0;j<24;j++){
  const a=j*Math.PI/12,weight=.47+.43*Math.sin(a*5.76);
  const expected=[.94*Math.sin(a),.94*Math.cos(a),.054+.128*weight,(.14+.23*weight)*Math.sin(a*2.74)];
  assert(expected.every((v,k)=>Math.abs(v-basis[4*j+k])<1e-6));
 }
 const id=r=>[r.cellX,r.cellZ,r.lod].join(),reference=new Map(reverse.map(r=>[id(r),r]));
 assert.equal(rows.length,2*trees.length);
 const near=new Map(),far=new Map(),bands=new Set();
 const stems=new Map(trees.map(t=>[[Math.floor(t.x/96)*96+48,Math.floor(t.z/96)*96+48].join(),t]));
 let pairs=0;
 for(const row of rows){
  const {shade:{array:shade},uv:{array:tiles}}=row.mesh.geometry.attributes;
  for(let j=0;j<shade.length;j+=4){
   if(shade[j+3]>=254)continue;
   assert((shade[j+3]>>3)<24,'canopy direction out of range');
   assert.equal(tiles[j/2+1]>>6,+(row.lod===5&&Math.floor(j/16)*6>=row.bareCount),
    'a winter-only vertex changed the seasonal range');
  }
  assert.deepEqual(shade,reference.get(id(row)).mesh.geometry.attributes.shade.array);
  const key=[row.cellX,row.cellZ].join();
  const tree=stems.get(key);
  if(row.lod===5&&(['decid','poplar','cherry','magnolia'].includes(tree.type)||
     tree.type==='ginkgo'&&tree.h<7.2))pairs+=checkForks(row,tree);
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
 assert(pairs>=320);
 console.log(pairs,'paired outer forks on occupied winter branches.');
 console.log('Stable near and distant foliage:',trees.length,'trees,',bands.size,'autumn phases.')
}
check().catch(e=>{console.error(e);process.exitCode=1});
