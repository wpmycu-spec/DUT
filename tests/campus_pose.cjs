// node tests/campus_pose.cjs — exercise both adapters without assets or a GPU.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js');
const code=['student_mesh','avatar','campus_pose'].map(name=>
 fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8')).join('\n');
const create=Function('THREE',code+'\nreturn createCampusPose;')(T);
const v=(...p)=>new T.Vector3(...p);
const near=(x,y,note)=>assert.ok(Math.abs(x-y)<2e-6,note+' '+x+' vs '+y);
const point=(a,b,note)=>near(a.distanceTo(b),0,note);

// Representative curved sleeve and palm. Reflect each side independently
// and reverse the joint order so that hard-coded bone indices cannot pass.
const soleProfile=[[-.070,-.112],[-.059,-.114],[.116,-.114],[.145,-.113],
 [.157,-.111],[.174,-.106],[.181,-.104],[.184,-.103]];
function fixture(width,fitted=false,yoke=false,waist=false){
 const bind={Torso:v(0,.868,0),Skull:v(0,1.4028,0),Tail:v(0,1.6188,-.1006),
  Lengths:v(.012,1.4504,-.2031),Tips:v(.0056,1.1681,-.2273)};
 if(fitted){bind.Torso.set(0,.898,-.004);bind.Skull.y=1.4283}
 if(waist)bind.Waist=bind.Torso.clone();
 for(const s of [1,-1]){
  const add=(name,x,y,z)=>bind[name+(s>0?'L':'R')]=v(s*x,y,z);
  if(fitted){
   for(const name of ['Upper','Cap'])add(name,.125,1.292,-.008);
   if(yoke)add('Yoke',.125,1.292,-.008);
   add('Lower',.165,1.072,-.016);add('Hand',.208,.867,.020);
   add('Knuckles',.21551,.80697,.02441);add('Digits',.21199,.77677,.0244);
   add('Thumb',.20734,.83097,.04882);
   for(const name of ['Thigh','Front','Back'])add(name,.070,.898,-.004);
   add('Calf',.056,.495,.012);add('Shoe',.058,.114,-.024);
   continue;
  }
  add('Upper',width+.1172,1.2757,-.0082);add('Cap',width+.1172,1.2757,-.0082);
  add('Lower',width+.1668,1.0245,-.016);add('Hand',width+.2248,.8313,.0299);
  add('Knuckles',width+.2323,.7615,.0343);add('Digits',width+.2288,.7234,.0343);
  add('Thumb',width+.2241,.7915,.0587);
  const x=width?.084:.0735;
  for(const name of ['Thigh','Front','Back'])add(name,x,.868,0);
  add('Calf',x,.4829,0);add('Shoe',x,.0937,0);
 }
 const names=Object.keys(bind).reverse(),anchors=names.flatMap(k=>bind[k].toArray());
 let geometry;
 if(fitted){
  geometry=new T.BufferGeometry();
  const positions=[],joints=[],weights=[];
  for(const k of ['ShoeL','ShoeR'])for(const [z,y] of soleProfile){
   positions.push(...v(0,y,z).add(bind[k]).toArray());
   joints.push(names.indexOf(k),0,0,0);weights.push(255,0,0,0);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('skinIndex',new T.Uint8BufferAttribute(joints,4));
  geometry.setAttribute('skinWeight',new T.Uint8BufferAttribute(weights,4,true));
 }
 const actor=create(T,names,anchors,width?'linyue':'qinghe',1.692,geometry),sk=actor.skeleton;
 const matrix=k=>sk.getBoneByName(k).matrixWorld;
 const pos=k=>sk.getBoneByName(k).getWorldPosition(v());
 function check(h=1){
  sk.update();
  assert.ok(sk.boneMatrices.every(Number.isFinite));
  for(const k of ['L','R']){
   for(const [a,b] of [['Upper','Lower'],['Lower','Hand'],['Hand','Knuckles'],
                       ['Knuckles','Digits'],['Hand','Thumb'],['Thigh','Calf'],['Calf','Shoe']]){
    const p=a+k,c=b+k;
    point(bind[c].clone().sub(bind[p]).applyMatrix4(matrix(p)),pos(c),c+' joint');
    near(pos(p).distanceTo(pos(c)),bind[p].distanceTo(bind[c])*h,c+' length');
   }
  }
 }
 return {actor,sk,bind,matrix,pos,check};
}
for(const width of [0,.028]){
 const {actor,sk,bind,matrix,pos,check}=fixture(width);
 actor.pose({});check();
 sk.boneMatrices.forEach((x,i)=>near(x,Number((i%16)%5===0),'neutral skin'));
 sk.computeBoneTexture();
 assert.equal(sk.boneTexture.image.width,3);
 assert.equal(sk.boneTexture.image.height,29);
 const hand={wrist:[.27,1.46,.16],elbow:[.37,1.28,.07],palm:[-2.9,-.6,0],grip:.74};
 const data={time:1,dt:0,head:[-.18,.31,.03],left:hand};
 const snapshot=JSON.stringify(data);
 actor.pose(data);check();
 point(pos('HandL'),v(...hand.wrist),'wave target');
 assert.equal(snapshot,JSON.stringify(data));
 const shoulder=pos('UpperL'),u=bind.LowerL.clone().sub(bind.UpperL).normalize();
 const dir=pos('LowerL').sub(shoulder).normalize(),cap=matrix('CapL');
 near(u.angleTo(u.clone().transformDirection(cap)),.624*u.angleTo(dir),'sleeve swing');
 const expected=bind.UpperL.clone().lerp(shoulder,.624)
  .addScaledVector(v(-.00532,-.00736,-.00408),u.distanceToSquared(dir));
 point(expected,pos('CapL'),'sleeve slide');
 assert.ok(shoulder.y>bind.UpperL.y);
 assert.ok(pos('DigitsL').distanceTo(pos('HandL'))<bind.DigitsL.distanceTo(bind.HandL));
 const texture=sk.boneTexture,prev=texture.version,frame=sk.boneMatrices.slice();
 sk.update();assert.equal(prev,texture.version,'idle LOD skips redundant uploads');
 const seated={hip:[0,.516,0],body:[.1,-.06,.018],time:1.4,dt:.04,
  left:{ankle:[.116,.091,.332],knee:[.092,.49,.375],wrist:[.19,.73,.248],elbow:[.23,.698,.059],
   palm:[-1.39,-1.165,0],foot:[.03,0,.04]}};
 actor.pose(seated);check();
 point(pos('HandL'),v(...seated.left.wrist),'seated hand');
 point(pos('ShoeL'),v(.116,.0937,.332),'planted ankle');
 assert.ok(pos('CalfL').z>.35);
 assert.ok(texture.version>prev);
 actor.pose(data);check();
 assert.deepEqual(sk.boneMatrices,frame,'resetting a pooled actor clears its old pose');
 for(const wrist of [[0,3,0],bind.UpperL.toArray(),[.2,.81,.05]]){
  actor.pose({left:{wrist,elbow:wrist},right:{ankle:[-.08,.091,0]}});check();
 }
 let disposed=false;
 texture.addEventListener('dispose',()=>{disposed=true});
 actor.dispose();assert.ok(disposed);
}

// The current bind has unequal shin and thigh lengths, an angled ankle,
// and several distinct contact pivots from heel to toe.
function planted(matrix,side,ground){
 const y=Math.min(...soleProfile.map(([z,y])=>v(0,y,z).applyMatrix4(matrix('Shoe'+side)).y));
 near(y,ground,side+' sole support');
}
// Two extra shoulder-panel carriers on the 31-joint rig. The older
// 29-joint wardrobe must continue to run with the same input poses.
for(const waist of [false,true]){
 const {actor,sk,bind,matrix,pos,check}=fixture(0,true,true,waist);
 actor.pose({});check();
 sk.boneMatrices.forEach((x,i)=>near(x,Number((i%16)%5===0),'yoke neutral'));
 sk.computeBoneTexture();
 assert.equal(sk.boneTexture.image.width,3);
 assert.equal(sk.boneTexture.image.height,waist?32:31);
 const initial=sk.boneMatrices.slice();
 const gesture={wrist:[.27,1.51,.16],elbow:[.37,1.32,.07],palm:[-2.9,-.6,0],grip:.74};
 actor.pose({left:gesture});check();
 point(pos('HandL'),v(...gesture.wrist),'yoke wrist target');
 point(pos('YokeR'),bind.YokeR,'idle yoke');
 assert.ok(pos('YokeL').y>bind.YokeL.y,'active shoulder panel lifts');
 assert.ok(pos('YokeL').distanceTo(pos('CapL'))>.001,'collar and sleeve move independently');
 actor.pose({});check();
 assert.deepEqual(sk.boneMatrices,initial,'shoulder carriers return to rest');
 // Seat the pelvis across a full turn of the crank. Both hip sockets
 // have to rotate as one segment even at the highest pedal.
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24;
  const limb=s=>({ankle:[s*.148,.405+.16*s*Math.cos(a),-.048+.16*s*Math.sin(a)],
   knee:[s*.11,.751+.152*s*Math.cos(a),.143],wrist:[s*.219,.935,.329],
   elbow:[s*.181,1.08,.161],grip:1});
  actor.pose({hip:[0,.918,-.151],body:[.495,0,0],left:limb(1),right:limb(-1)});
  check();
  near(pos('ThighL').distanceTo(pos('ThighR')),bind.ThighL.distanceTo(bind.ThighR),'pelvic width');
  assert.ok(matrix('FrontL').determinant()>0&&matrix('FrontR').determinant()>0);
 }
 actor.dispose();
}
{
 const {actor,sk,matrix,check}=fixture(0,true);
 actor.pose({});check();
 sk.boneMatrices.forEach((x,i)=>near(x,Number((i%16)%5===0),'fitted neutral'));
 for(const pitch of [-.24,-.13,-.02,0,.02,.05,.19,.346,.589]){
  const c=Math.cos(pitch),s=Math.sin(pitch);
  const y=.055*s+Math.max(.091*c+.0942*Math.abs(s),.08708*c+.11772*Math.abs(s));
  actor.pose({hip:[0,.865,0],body:[.08,.04,0],
   left:{ankle:[.095,y,.116],knee:[.089,.442,.15],foot:[pitch,0,0]},
   right:{ankle:[-.09,y+.023,-.092],knee:[-.086,.45,.056],foot:[pitch,0,0]}});
  check();planted(matrix,'L',0);planted(matrix,'R',.023);
 }
 actor.dispose();
}

// Player arms are chest-local while legs are already in actor coordinates.
const {actor,pos,check}=fixture(0);
const rig=[],slot=()=>rig.push(new T.Object3D())-1;
const trunk=slot(),head=slot(),hair=slot();
const limbs=[-1,1].map(s=>({s,upper:slot(),lower:slot(),palm:slot(),thigh:slot(),shin:slot(),shoe:slot()}));
const state={rig,obj:new T.Group(),torsoHeight:1,stride:{jog:.92,amount:.98}};
state.obj.position.y=2;state.obj.scale.setScalar(1.09);
let t=0;
for(const action of ['idle','walk','run','wave','sit','bike','jump','cheer','heart','photo','crouch']){
 const bike=action==='bike',sit=action==='sit',wave=action==='wave';
 const h=state.torsoHeight=sit||bike?1.072:1;
 state.seat=+sit;state.action=action;state.raise=+wave;
 rig[trunk].scale.set(h,h*1.055,h);
 for(let i=0;i<32;i++){
  const step=Math.sin(t*7);
  rig[trunk].position.set(.008*step,sit?.516:.843,0);
  rig[trunk].rotation.set(bike?.42:0,step*.04,0);
  rig[head].rotation.set(bike?-.32:-.022,-step*.04,0);
  for(const a of limbs){
   const s=a.s,up=wave&&s>0;
   rig[a.upper].position.set(.154*s,.384,0);
   rig[a.lower].position.set(s*(up?.336:.181),up?.46:.138,.012);
   rig[a.palm].position.set(s*(up?.29:.21),up?.647:sit?.11:-.071,up?.091:sit?.23:.037);
   rig[a.palm].rotation.set(up?-3.06:-.124,-s*.15,0);
   rig[a.thigh].position.set(.087*s*h,rig[trunk].position.y,0);
   rig[a.shin].position.set(.086*s,.48,sit?.366:.07);
   rig[a.shoe].position.set(.089*s,.091,sit?.328:0);
  }
  actor.player(trunk,head,hair,limbs,state,t,1/60,!i);check(h);t+=1/60;
  assert.ok(Number.isFinite(state.yTop)&&state.yTop>3);
  if(wave)assert.ok(pos('HandL').y>pos('Skull').y);
  if(sit)assert.ok(pos('FrontL').z>0);
 }
}
actor.dispose();
{
 const {actor,matrix,check}=fixture(0,true);
 state.action='run';state.torsoHeight=1;state.seat=0;
 rig[trunk].position.set(0,.857,0);rig[trunk].scale.setScalar(1);
 for(let i=0;i<=24;i++){
  const pitch=.93*i/24-.23,c=Math.cos(pitch),s=Math.sin(pitch);
  const y=.001+.034*s+Math.max(.0905*c+.08342*Math.abs(s),.08599*c+.11704*Math.abs(s));
  for(const a of limbs){
   rig[a.thigh].position.set(a.s*.087,.857,0);
   rig[a.shoe].position.set(a.s*.079,y,.146*a.s);
   rig[a.shoe].rotation.set(pitch,0,0);
  }
  actor.player(trunk,head,hair,limbs,state,t+i/60,1/60,!i);
  check();planted(matrix,'L',0);planted(matrix,'R',0);
 }
 actor.dispose();
}
console.log('PASS campus bind, IK, sleeve crown, detached LOD updates and player poses');
