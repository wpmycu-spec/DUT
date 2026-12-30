// From the source checkout: node tests/tree_well.cjs
// Project the real root meshes through the exposed height of the stone.
// A plan-view gap is a lower bound on clearance across the chamfer.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..'),src=name=>fs.readFileSync(path.join(root,'src',name+'.js'),'utf8');
const T=require(path.join(root,'assets/three.min.js')),trees=src('groves');
function part(start,end){
 const i=trees.indexOf(start),j=trees.indexOf(end,i+1);assert(i>=0&&j>i,start);return trees.slice(i,j)
}
const env={THREE:T,WORLD:require(path.join(root,'assets/world.json')),matchMedia:()=>({matches:false}),
 navigator:{maxTouchPoints:0},solidMat:{},quality:0,visualOptions:{conserve:false}};
const source=['core','content','arrival','grading','terraces','xishan','west','maincourt',
 'southroad','mobility','cycling','shuyang','shops'].map(src).join('\n');
const {tree,shape,matrix,rim,feet,inPoly,segD2,sleeve}=vm.compileFunction(source+`
 fitStreetGrades();adjustXishanTerrain();adjustWestTerrain();indexCampusRoads();
 const rim=[],feet=[],near=(x,z)=>hypot(x+72.492,z-165.159)<1.8;
 const face=Builder.prototype.face,append=CampusBatch.prototype.append;
 Builder.prototype.face=function(p,c,m){
  if(m==='granite'&&near(this.x,this.z))rim.push(p.map(v=>this.wp(v)));
  return face.apply(this,arguments)
 };
 CampusBatch.prototype.append=function(a,w,h,d,x,y,z,c){
  append.apply(this,arguments);
  if(this.kind==='b'&&near(x,z)&&w===.279&&d===.426){
   const matrix=mat4().fromArray(this.transforms,(this.count-1)*16);
   feet.push(rectAt(0,0,1,1).map(([u,v])=>V3(u,0,v).applyMatrix4(matrix).toArray()))
  }
 };
 buildXishan(B);buildShuyang(B);
 const tree=treeList.find(t=>near(t.x,t.z)&&t.type==='decid');
 if(!tree)throw Error('Missing Shuyang plane tree');
 // Use the renderer's original tilt, stem height and buttress geometry.
 const treeBoleMaterial=()=>null,types=['decid'],cellOf=()=>0;
 ${part('function treeBoleShape(', 'function treeBoleMaterial(')}
 ${part('function newBoles()', ' function finish()')}return {plant,maps}}
 const boles=newBoles();
 ${part('  const {x,y,z,h,type}=tree;', '  const clr=pick(pine?')}
 function sleeve(level,height){
  const radius=fitTreeGuard(B,height);
  return treeGuardShape(level).scale(radius,1,radius)
 }
 return {tree,shape:treeBoleShape,matrix:mat4().fromArray(boles.maps[0].get(0).m),rim,feet,inPoly,segD2,sleeve};
`,Object.keys(env))(...Object.values(env));
assert.equal(rim.length,40,'Eight complete stone sections');
assert.equal(feet.length,2,'Both nearby guardrail feet');
const plan=p=>p.map(([x,,z])=>[x,z]),stones=rim.map(plan),footprints=feet.map(plan);
const top=Math.max(...rim.flat().map(p=>p[1]));
function clip(points,y,s){
 const out=[];
 for(const [j,a] of points.entries()){
  const b=points[(j+1)%points.length],inside=v=>(v.y-y)*s>=0;
  if(inside(a))out.push(a);
  if(inside(a)!==inside(b))out.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)))
 }
 return out
}
function gap(left,right){
 let best=Infinity;
 const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
 for(const p of left)for(const q of right)for(const [i,a] of p.entries()){
  if(inPoly(...a,q)||inPoly(...q[0],p))return 0;
  const b=p[(i+1)%p.length];
  for(const [j,c] of q.entries()){
   const d=q[(j+1)%q.length];
   if(cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0)return 0;
   best=Math.min(best,segD2(...a,c,d),segD2(...c,a,b))
  }
 }
 return Math.sqrt(best)
}
const guard=gap(stones,footprints);
console.log('Guardrail/stone',Math.round(guard*1000),'mm');
assert(guard>.009);
for(let level=0;level<4;level++){
 const g=shape(false,level).applyMatrix4(matrix),v=g.attributes.position,patch=[];
 for(let i=0;i<g.index.count;i+=3){
  const tri=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(v,g.index.getX(i+j)));
  const p=clip(clip(tri,tree.y,1),top,-1);
  if(p.length)patch.push(p.map(v=>[v.x,v.z]))
 }
 assert(patch.length);
 const stone=gap(patch,stones),rail=gap(patch,footprints);
 console.log('LOD',level,'root/stone',Math.round(stone*1000),'root/guardrail',Math.round(rail*1000),'mm');
 assert(stone>.019&&rail>.15,'Root overlaps or nearly touches the kerb or a foot')
}
// Bark and sleeve can switch LOD at different distances. Compare the
// outermost point on the bark with the nearest edge on the wrap at
// each cross-section, including the chords on the six-sided far mesh.
function radiusAt(g,h,inside){
 const idx=g.index.array,p=g.attributes.position;
 let radius=inside?Infinity:0;
 for(let i=0;i<idx.length;i+=3){
  let first;
  for(let k=0;k<3;k++){
   const a=idx[i+k],b=idx[i+(k+1)%3],mix=(h-p.getY(a))/(p.getY(b)-p.getY(a));
   if(!(mix>=0&&mix<=1))continue;
   const v=new T.Vector2(p.getX(a),p.getZ(a)).lerp(new T.Vector2(p.getX(b),p.getZ(b)),mix);
   if(!inside)radius=Math.max(radius,v.length());
   else if(!first)first=v;
   else radius=Math.min(radius,Math.sqrt(segD2(0,0,first.toArray(),v.toArray())))
  }
 }
 assert(Number.isFinite(radius)&&radius>0);
 return radius
}
let gapMin=Infinity;
for(const h of [4.1,4.65,5.5,6.8,7.2]){
 const wraps=[0,1,2,3].map(level=>sleeve(level,h));
 const bark=[0,1,2,3].map(level=>shape(false,level).scale(.076*h,.676*h,.076*h));
 for(let k=0;k<=100;k++){
  const y=.3181+k*(1.3959-.3181)/100;
  const inner=Math.min(...wraps.map(g=>radiusAt(g,y,true)));
  const outer=Math.max(...bark.map(g=>radiusAt(g,y,false)));
  gapMin=Math.min(gapMin,inner-outer)
 }
}
assert(gapMin>.003,'Exposed bark through the tree guard');
console.log('Minimum sleeve clearance across 16 detail pairs',Math.round(gapMin*1000),'mm');
