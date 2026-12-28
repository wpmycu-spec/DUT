// Run the shipped Three.js meshes and contact code with a synthetic walker.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const source=['core','footprints','secrets'].map(k=>
  fs.readFileSync(path.join(__dirname,'..','src',k+'.js'),'utf8')).join('\n');
const create=Function('THREE','WORLD','document',source+`
let activeScene='walk',indoor='',panelKey='',mode=null,creator=false,nowChatting=false;
let displayOff=false,elapsed=0,night=0,season=1,still=false;
const walker={x:0,z:0,y:0,floor:0,speed:2,grounded:true},calls=[];
const reduceMotion=()=>still,soundCue=k=>calls.push([k,elapsed]);
function seventhLane(B){return B.frame(-359.161773,-100,.10984029)}
function frame(t,x,z=0,foot){
 elapsed=t;Object.assign(walker,{x,z});
 campusSecrets.tick(.016);
 snowTracks.begin(walker,t,false,true);
 if(foot)snowTracks.shoe(0,...foot);
 snowTracks.finish(walker);
}
function frameAtSite(s,dt=.025){
 season=s;elapsed+=dt;campusSecrets.tick(dt)
}
return {secret:campusSecrets,p:walker,calls,frame,frameAtSite,
 reset:snowTracks.reset,scene,still:b=>still=b,menu:k=>panelKey=k,off:b=>displayOff=b}
`);
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
function setup(w=.35,d=0,yaw=0){
 const box={children:[],append(n){this.children.push(n)}};
 const document={hidden:false,getElementById:()=>box,createElement:()=>({
  dataset:{},classList:new Set(),remove(){box.children=box.children.filter(n=>n!==this)}
 })};
 const g=create(T,world,document);
 g.secret.cover({x:0,y:0,z:0,c:Math.cos(yaw),s:Math.sin(yaw)},w,d);
 return {...g,box};
}
{
 const g=setup();
 g.frame(0,0);g.frame(.016,.31);g.frame(.032,.41);
 assert.equal(g.calls.length,0,'placement on iron is silent');
 g.frame(.1,1.45);g.frame(.3,.49);g.frame(.43,-.49);
 assert.deepEqual(g.calls,[['land',.43]],'crossing between two renders');
 assert.match(g.box.children[0].innerHTML,/东北人不能踩井盖！/);
 g.frame(.73,-.52);assert.equal(g.calls.length,1);
 g.frame(.74,-.52);assert.equal(g.calls.length,2);
 assert.ok(g.box.children[0].classList.has('second'));
 const rings=g.scene.children.filter(o=>o.name.startsWith('轻跺'));
 assert.equal(rings.length,2);assert.ok(rings.every(o=>o.visible));
 g.frame(4,-.2);assert.equal(g.box.children.length,0);
 assert.ok(rings.every(o=>!o.visible));
 g.frame(5,1.23);g.frame(24,.22);g.frame(50,.18);
 assert.equal(g.calls.length,2,'cooldown and continued contact');
 g.frame(51,1.3);g.frame(52,.16);assert.equal(g.calls.length,3);
 g.reset();g.frame(53,.1);assert.equal(g.calls.length,3,'teleport cancels the second sound');
}
for(const state of [{bike:true},{fly:true},{grounded:false},{y:2,floor:2},{speed:0}]){
 const g=setup();Object.assign(g.p,state);
 g.frame(0,-.45);g.frame(.1,.15);g.frame(.6,.43);
 assert.equal(g.calls.length,0,JSON.stringify(state));
}
{
 const g=setup();
 g.frame(0,-4);g.frame(.1,.2);g.frame(.2,.49);
 assert.equal(g.calls.length,0,'large jump');
 g.menu('map');g.frame(.3,.05);g.menu('');g.frame(.4,.23);
 assert.equal(g.calls.length,0,'resume on cover');
}
{
 const g=setup();
 g.frame(0,-.52,.35001);g.frame(.16,.56,.35001);
 assert.equal(g.calls.length,0,'passing just outside');
 g.frame(.32,-.55,.34999);g.frame(.48,.57,.34999);
 assert.equal(g.calls.length,1,'shallow crossing');
}
{
 const g=setup(.254,.414,Math.PI/2);
 g.frame(0,-.61,.27);g.frame(.13,.62,.27);
 assert.equal(g.calls.length,0,'short side of rotated grate');
 g.frame(.21,.58,.22);g.frame(.28,.39,.22);
 assert.equal(g.calls.length,1,'long side of rotated grate');
}
{
 const g=setup();
 g.frame(0,-.54,.48);g.frame(.12,.08,.48,[.04,0,.41,Math.PI,1]);
 assert.equal(g.calls.length,1,'planted toe reaches the rim in summer');
}
{
 const g=setup();g.still(true);g.frame(0,-.4);g.frame(.1,0);g.frame(.5,.24);
 assert.equal(g.calls.length,2);assert.equal(g.scene.children.filter(o=>o.name.startsWith('轻跺')).length,0);
 assert.ok(g.box.children[0].classList.has('still'));g.off(true);g.frame(.6,.29);
 assert.equal(g.box.children.length,0);
}
{
 const g=setup();Object.assign(g.p,{x:-334,z:-234.4,speed:0});
 g.frameAtSite(1);
 const boat=g.scene.getObjectByName('凌水湖 · 纸船'),start=boat.position.x;
 assert.ok(boat.visible);
 for(let i=0;i<130;i++)g.frameAtSite(1);
 assert.ok(boat.position.x<start-1.7,'paper boat drifts closer after a pause');
 Object.assign(g.p,{x:-357.33,z:-83.5,speed:2});
 g.frameAtSite(1);assert.ok(!boat.visible);
 assert.equal(g.scene.getObjectByName('七舍 · 银杏化蝶'),undefined);
 for(let i=0;i<86;i++)g.frameAtSite(2);
 const wings=g.scene.getObjectByName('七舍 · 银杏化蝶');
 assert.ok(wings.visible&&wings.count===14);
 const m=new T.Matrix4();wings.getMatrixAt(0,m);const high=m.elements[13];
 for(let i=0;i<180;i++)g.frameAtSite(2);
 wings.getMatrixAt(0,m);assert.ok(m.elements[13]<high-1,'leaves settle to the ground');
 g.frameAtSite(3);assert.ok(!wings.visible);
}
console.log('PASS   HD10 cover contacts, recovery, cool-downs, reduced motion, paper boat and seven leaf pairs');
