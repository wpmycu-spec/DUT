// Offline only. Run with node tools/head_occlusion.cjs [srcDirectory] [--print].
// This uses the in-game decoder and the fully fitted face, not a VRM file.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync}=require('node:child_process'),assert=require('node:assert/strict');
const dir=process.argv.slice(2).find(a=>a!=='--print')||path.join(__dirname,'../src');
const read=key=>fs.readFileSync(path.join(dir,key+'.js'),'utf8');
const {studentMesh,studentHead}=Function(read('student_mesh')+'\n'+read('avatar')+'\nreturn {studentMesh,studentHead};')();
const ranges=list=>{
 const result=[];
 for(const i of list){
  if(result.length&&result[result.length-1]===i)result[result.length-1]++;
  else result.push(i,i+1);
 }
 return result;
};
function check(binary,masculine){
 const face=studentHead(masculine?0:2),hair=studentMesh(masculine?3:2);
 const rigid=Math.min(hair.vertices,hair.tails);
 // Keep only the fixed crown and skull. The two moving tails do not
 // participate as occluders. Triangle numbering in the file is unchanged.
 const points=[...face.p],indices=[...face.tri],remap=[];
 for(let i=0;i<rigid;i++)for(let j=0;j<3;j++)points.push(hair.p[5*i+j]*.0001);
 for(let i=0;i<hair.tri.length;i+=3){
  const [a,b,c]=hair.tri.subarray(i,i+3);
  if(Math.max(a,b,c)>=rigid)continue;
  indices.push(a+face.vertices,b+face.vertices,c+face.vertices);
  remap.push(i/3);
 }
 const bytes=values=>Buffer.from(values.buffer);
 const input=Buffer.concat([
  bytes(new Uint32Array([points.length/3,indices.length/3,face.faces])),
  bytes(new Float32Array(points)),bytes(new Uint32Array([face.vertices,face.ear[1]])),
  bytes(new Uint32Array(indices))
 ]);
 const out=execFileSync(binary,[],{input,encoding:'utf8'});
 const omit=out.trim()?out.trim().split(/\s+/).map(Number):[];
 const skin=ranges(omit.filter(i=>i<face.faces));
 const locks=ranges(omit.filter(i=>i>=face.faces).map(i=>remap[i-face.faces]));
 if(process.argv.includes('--print')){
  console.log(JSON.stringify({masculine,skin,locks}));
 }else{
  assert.deepEqual(skin,face.covered);
  assert.deepEqual(locks,hair.covered);
  console.log(masculine?'Male':'Female',omit.length,'covered triangles verified');
 }
}
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'dut-shells-'));
try{
 const bin=path.join(tmp,process.platform==='win32'?'trace.exe':'trace');
 execFileSync(process.env.CXX||'c++',['-std=c++17','-ffp-contract=off','-O3',path.join(__dirname,'head_occlusion.cpp'),'-o',bin]);
 check(bin,false);
 check(bin,true);
}finally{fs.rmSync(tmp,{recursive:true,force:true})}
