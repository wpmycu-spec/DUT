'use strict';
const assert=require('node:assert/strict');
const T=require('../assets/three.min.js');
const {loadCharacters}=require('./character_fixture.cjs');
const {readFileSync}=require('node:fs'),path=require('node:path');
async function test(){
 const cast=await loadCharacters();
 const build=Function('THREE','CampusCast','reduceMotion',readFileSync(path.join(__dirname,'../src/avatar.js'),'utf8')+'\nreturn buildAvatars;')(T,cast,()=>false);
 let count=0;
 for(const hz of [20,30,60,120]){
  const group=build({floor:()=>0,add(){},tick(){}});
  const who=cast.get('xiacheng');
  const actor={id:'self',x:0,y:0,z:0,room:'',yaw:0,look:who.look,character:who.key,color:who.color,extra:0};
  let old=0,i=0,closed=false,reopened=false,face;
  for(const action of ['idle','wave','heart','cheer','idle','photo','run','idle']){
   actor.action=action;
   for(let j=0;j<2*hz;j++,i++){
    group.update([actor],i/hz,1/hz);
    if(!face){
     const shader={vertexShader:'',fragmentShader:'',uniforms:{}};
     group.actor('self').getObjectByName(who.key).material.onBeforeCompile(shader);
     face=shader.uniforms.castFace;
    }
    const v=face.value.y;
    assert(v>=0&&v<=1&&v-old<=18/hz+1e-6&&old-v<=11/hz+1e-6,'lid jump '+hz+' Hz '+action);
    if(action==='cheer'&&v>.99)closed=true;
    if(closed&&action==='idle'&&v<.01)reopened=true;
    old=v;count++;
   }
  }
  assert(closed&&reopened,'both extremes must be reached');
  group.update([],i/hz,0);
 }
 console.log('PASS '+count+' facial frames, gesture entry, release and blinks at 20/30/60/120 Hz');
}
test().catch(e=>{console.error(e);process.exitCode=1});
