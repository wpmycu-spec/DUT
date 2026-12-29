// node tests/walk_programs.cjs. Verify program selection without touching a
// real GL context. The release browser test covers rendering and restoration.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const source=fs.readFileSync(path.join(__dirname,'../src/firstframe.js'),'utf8')
 .replace('return {take,reset,warm,','return {warmWalk,compiling,take,reset,warm,');
function stage({tiny=false,parallel=true,lost=false,enabled=true}={}){
 const compiled=[],camera={},scene={},gl={
  isContextLost:()=>lost,fenceSync:enabled?()=>{}:null,
  getExtension:id=>parallel&&id==='KHR_parallel_shader_compile'
 };
 const props=new WeakMap();
 const renderer={capabilities:{isWebGL2:true},getContext:()=>gl,properties:props,
  compile(mesh,cam,target){
   assert.equal(cam,camera);assert.equal(target,scene);compiled.push(mesh);
   const mat=mesh.material,programs=props.get(mat)?.programs||new Map();
   const currentProgram={isReady:()=>true};
   programs.set(mesh.type+!!mesh.instanceColor,currentProgram);
   if(mat.sides===2)programs.set('reverse',{isReady:()=>true});
   props.set(mat,{programs,currentProgram})
  }
 };
 const f=vm.runInNewContext(source+'\nfirstFrame',{renderer,camera,scene,tinyDevice:tiny,dom:()=>({})});
 return {f,compiled,props,restore(){lost=false}}
}
const glass={material:{sides:2},type:'Mesh'};
for(const options of [{tiny:true},{parallel:false},{enabled:false}]){
 const s=stage(options);s.f.anticipate(glass);s.f.warmWalk();
 assert.equal(s.compiled.length,0)
}
{
 const {f,compiled,props}=stage();
 f.anticipate(glass);f.anticipate({...glass});f.anticipate({...glass});
 assert.equal(compiled.length,1);
 assert.equal(f.compiling.size,2);
 const who={type:'SkinnedMesh',material:{}};
 f.anticipate(who);f.anticipate({...who,type:'Mesh',isInstancedMesh:true});
 f.anticipate({...who,type:'Mesh',isInstancedMesh:true,instanceColor:{}});
 assert.equal(compiled.length,4);
 const before=new Set(f.compiling);assert.equal(before.size,5);
 f.reset();assert.equal(f.compiling.size,0);
 // WebGLRenderer replaces its per-context material properties on restore.
 props.delete(glass.material);props.delete(who.material);
 f.warmWalk();f.warmWalk();assert.equal(compiled.length,8);
 assert.equal(f.compiling.size,5);for(const program of f.compiling)assert(!before.has(program))
}
{
 const {f,compiled,restore}=stage({lost:true});
 f.anticipate(glass);assert.equal(compiled.length,0);
 f.reset();restore();f.warmWalk();assert.equal(compiled.length,1)
}
console.log('PASS representative meshes, instancing flags, both pane sides, unsupported devices and GL context recovery');
