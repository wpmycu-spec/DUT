/* Run with node tests/cat_camera.cjs. Check local sight lines without WebGL. */
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const T=require('../assets/three.min.js'),source=readFileSync(require.resolve('../src/cats.js'),'utf8');
const {abs,sin,cos,atan2,max,min,PI}=Math;
const views=[],savedMeshes=[];
const view=Function('T','savedMeshes','gaze',
  'const {abs,sin,cos,atan2,max,min,PI}=Math,V3=(...v)=>new T.Vector3(...v),mat4=()=>new T.Matrix4();\n'+
  source+'\nreturn frameKitty')(T,savedMeshes,(...args)=>views.push(args));
function obstacle(x,z,height,instanced){
  const shape=new T.BoxGeometry(.38,height,4),material=new T.MeshBasicMaterial();
  const o=instanced?new T.InstancedMesh(shape,material,1):new T.Mesh(shape,material);
  if(instanced)o.setMatrixAt(0,new T.Matrix4().makeTranslation(x,height/2,z));
  else o.position.set(x,height/2,z);
  o.updateMatrixWorld();
  savedMeshes.push({obj:o,x,y:height/2,z,r:2.3,lod:1});
}
for(const d of [1.23,2.01])for(const instanced of [false,true]){
  savedMeshes.length=0;
  obstacle(-1.16,0,.97,instanced);
  obstacle(1.06,0,.12,instanced);
  const m={turn:0,tilt:.102};
  for(const a of [0,1.65,-1.794,0]){
    m.turn=a;
    view(m,0,0,0,d);
    const previous=views.at(-1),cache=m.backdrop;
    view(m,0,0,0,d);
    assert.equal(m.backdrop,cache);
    assert.deepEqual(views.at(-1),previous);
    assert.equal(m.turn,a);
    assert.equal(m.tilt,.102);
    if(a<0){
      const [x,y,z,,,,fov]=previous;
      assert(x>-.97&&x<-.52&&y>.27);
      assert(abs(atan2(x,z)-atan2(.045+d*sin(a),d*cos(a)))<1e-6);
      assert(fov>36&&fov<110);
    }else assert.deepEqual(previous,[.045+d*sin(a),.393+.102*.66,d*cos(a),0,.27,0,36]);
  }
}
console.log('Portrait camera preserves open views and clears solid and instanced hedges.');
