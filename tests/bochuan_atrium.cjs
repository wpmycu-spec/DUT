// node tests/bochuan_atrium.cjs
// Coordinates in metres from the centre of the north portico, facing south.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const T=require('../assets/three.min.js'),env={
  THREE:T,WORLD:JSON.parse(read('assets/world.json')),
  atob:s=>Buffer.from(s,'base64').toString('latin1')
};
const src=['core','grading','maincourt','libraries','cycling'].map(k=>read('src/'+k+'.js')).join('\n');
const {north,scene,triBatches,blocks,roof}=Function(...Object.keys(env),src+`
  fitStreetGrades();indexCampusRoads();
  let roof;
  const uniforms={uBochuanRoof:true};
  function setU(k,v){if(k==='uBochuanRoof')roof=v}
  buildLibraries(B);
  return {north:B.frame(4,167.62,PI,B.g(4,234)),scene,triBatches,blocks:batches.get('0x2/b/0'),roof};
`)(...Object.values(env));
const close=(a,b)=>assert(Math.abs(a-b)<.0001,a+' != '+b);
// The maintenance survey refers to the full span of the steel frame
// over the stair court, well above the solid entrance soffit.
scene.updateMatrixWorld(true);
let glass;
scene.traverse(o=>{
  if(o.geometry?.type==='PlaneGeometry'&&o.material.transparent&&o.geometry.parameters.width===26.4)
    glass=new T.Box3().setFromObject(o);
});
assert(glass,'伯川北侧采光顶缺失');
const center=glass.getCenter(new T.Vector3()),size=glass.getSize(new T.Vector3());
close(size.x,26.4);close(size.z,26.4);
close(center.x,roof.x);close(center.z,roof.y+29.083);close(center.y,roof.w);
close(center.y-roof.z,14.0085);
const floor=north.floor(0,-25.1);
close(floor,.545);
assert(Math.abs(center.y-north.y-floor-19)<.2,'北侧采光顶距一层地面应约为19米');

// Cast against the actual batched faces. Positive local Z points to
// the visitor. The two upper corners and the banks along the foot of
// the relief should each have several ridges above the backing.
const material=new T.MeshBasicMaterial({side:T.DoubleSide});
const faces=[0,2].map(l=>new T.Mesh(triBatches.get('0x2/'+l).geometry(),material));
const shell=new T.InstancedMesh(new T.BoxGeometry(),material,blocks.count);
shell.instanceMatrix.array.set(blocks.m);
faces.push(shell);
function hit(x,y,z,dy=0){
  const dir=new T.Vector3(0,dy,dy?0:1);
  const ray=new T.Raycaster(new T.Vector3(...north.wp([x,y,z])),dir,0,.5);
  return ray.intersectObjects(faces,false)[0];
}
for(const side of [-1,1])for(const row of [9.54,14.113]){
  const depths=[];
  for(let i=0;i<=100;i++){
    const r=hit(side*(1+i*.06),row,-38.074);
    assert(r,'百川归海浮雕边缘缺口');
    depths.push(.4-r.distance);
  }
  assert(Math.max(...depths)-Math.min(...depths)>.021,'浮雕上下边缘不能退化为平面');
}
for(const s of [-1,1]){
  const front=hit(s*2.994,4.818,-36.55),rim=hit(s*3.03,4.818,-36.55);
  assert(front&&rim&&rim.distance>front.distance+.02,'碑刻边缘倒角缺失');
  const joint=hit(s*3.3,18.46,-29.083,1);
  assert(joint&&joint.distance<.215,'网架下弦节点缺失');
}
console.log('伯川北侧采光顶跨度、遮雪高度、网架节点、石刻倒角与浮雕起伏通过。');
