// node tests/campus_rig_quality.cjs
// Exercise the real archive through both sides of the detached rig. The
// pole sweep below is a stress input, not a captured walking trajectory.
'use strict';
const assert=require('node:assert/strict');
const T=require('../assets/three.min.js');
const {loadCharacters}=require('./character_fixture.cjs');
const V=(...a)=>new T.Vector3(...a);
const point=m=>V().setFromMatrixPosition(m);
const rotation=m=>new T.Quaternion().setFromRotationMatrix(new T.Matrix4().extractRotation(m));
const local=(m,a,b)=>rotation(m(b)).invert().multiply(rotation(m(a)));
const peak={};
function record(k,n){
 assert(Number.isFinite(n),k+' is not finite');
 peak[k]=Math.max(n,peak[k]||0);
}
function skin(actor){
 const body=actor.mesh.children[0],rig=body.skeleton;
 const matrix=k=>rig.getBoneByName(k).matrixWorld;
 const anchor=k=>point(rig.boneInverses[rig.bones.findIndex(b=>b.name===k)]).negate();
 return {body,rig,matrix,anchor};
}
function poleSweep(cast,key){
 const actor=cast.actor(key),{matrix:m,anchor}=skin(actor);
 actor.pose({});
 const data={hip:[0,.843,0]},ends=[];
 for(const s of [-1,1]){
  const k=s<0?'R':'L',origin=anchor('Upper'+k).sub(anchor('Torso'));
  const part=data[s<0?'right':'left']={
   wrist:[origin.x,.843+origin.y-.385,origin.z],elbow:[origin.x+s*.017,.843+origin.y-.211,origin.z],
   ankle:[s*.087,.111,0],knee:[s*.108,.49,0]
  };
  ends.push({k,origin,part,elbow:V(),knee:V(),wrist:V(...part.wrist)});
  for(const bone of ['Upper','Lower','Hand']){
   assert(rotation(m(bone+k)).angleTo(new T.Quaternion())<1e-6,key+' non-neutral bind '+bone);
  }
 }
 // The old guide crossed its fallback boundary inside a 0.2 mm change.
 // A fixed hand and a bent elbow must not trade places around that axis.
 for(let i=-350;i<=350;i++){
  for(const {part,origin} of ends){
   part.elbow[2]=origin.z+i/5000;
   part.knee[2]=i/5000;
  }
  actor.pose(data);
  for(const e of ends){
   const elbow=point(m('Lower'+e.k)),knee=point(m('Calf'+e.k));
   record('gripError',point(m('Hand'+e.k)).distanceTo(e.wrist));
   if(i>-350){
    record('elbowStep',elbow.distanceTo(e.elbow));
    record('kneeStep',knee.distanceTo(e.knee));
   }
   e.knee.copy(knee);e.elbow.copy(elbow);
  }
 }
 actor.dispose();
}
function motion(cast,key,hz){
 const actor=cast.actor(key),{matrix:m,body,rig,anchor}=skin(actor);
 const {skinIndex,skinWeight,position}=body.geometry.attributes;
 const digit=rig.bones.findIndex(b=>b.name==='DigitsL'),wrist=anchor('HandL');
 let far=-1,id=-1;
 for(let i=0;i<position.count;i++){
  if(skinIndex.getX(i)!==digit||skinWeight.getX(i)<.8)continue;
  const d=V().fromBufferAttribute(position,i).distanceToSquared(wrist);
  if(d>far){far=d;id=i}
 }
 assert(id>=0,key+' no distal skin');
 const rows=[];
 for(let j=0;j<=3*hz;j++){
  const time=j/hz,x=2*Math.PI*time;
  const swing=.31*Math.sin(x),fore=.26+.39*Math.sin(x-.2);
  const y=1.248-.21*Math.cos(swing),z=.21*Math.sin(swing);
  const a={shoulder:[.154,1.248,0],elbow:[.193,y,z],
   wrist:[.219,y-.25*Math.cos(fore),z+.25*Math.sin(fore)],
   palm:[-fore,-.11,.008],grip:.14,loose:1};
  // A single turn followed by a sharp release. Measure in the frame
  // of the preceding bone so whole-body motion cannot pass this test.
  const turn=j<=hz?.28:0;
  actor.pose({hip:[0,.843,0],time,dt:j?1/hz:0,left:a,turn});
  if(j%(hz/10))continue;
  rig.update();
  rows.push({palm:local(m,'HandL','LowerL'),base:local(m,'KnucklesL','HandL'),
   pad:local(m,'DigitsL','KnucklesL'),thumb:local(m,'ThumbL','HandL'),
   tip:local(m,'Tips','Lengths'),
   fingertip:body.getVertexPosition(id,V()).applyMatrix4(m('HandL').clone().invert())});
 }
 const reset={dt:0,time:1.31,blinkPhase:0,gaze:.8,turn:-.1};
 actor.pose(reset);rig.update();
 const stable=rig.boneMatrices.slice();
 actor.pose({time:2,dt:.04,turn:.3,head:[.2,-.3,0]});
 actor.pose(reset);rig.update();
 assert.deepEqual(rig.boneMatrices,stable,key+' retained pooled motion');
 actor.dispose();
 return rows;
}
function checkMotion(cast,key){
 const ref=motion(cast,key,120);
 for(const k of ['base','pad','thumb']){
  const span=Math.max(...ref.slice(20).map(row=>row[k].angleTo(ref[20][k])));
  assert(span>.018,key+' rigid '+k+' '+span);
  record(k+'Arc',span);
 }
 const span=Math.max(...ref.slice(20).map(row=>row.fingertip.distanceTo(ref[20].fingertip)));
 assert(span>.001,key+' rigid fingertip '+span);
 record('skinTravel',span);
 if(key==='qinghe'){
  // Residual Z twist reverses after the trunk stops and then decays.
  const angle=i=>new T.Euler().setFromQuaternion(ref[i].tip).z;
  const offset=i=>.036*Math.sin(i*.245);
  assert(angle(11)-offset(11)<-.07,'no trailing tip');
  assert(angle(14)-offset(14)>.003,'missing rebound');
  assert(Math.abs(angle(21)-offset(21))<.0005,'hair never settled');
 }
 for(const hz of [20,30,60]){
  const rows=motion(cast,key,hz);
  for(let i=20;i<rows.length;i++){
   for(const k of ['palm','base','pad','thumb'])record('rateAngle',rows[i][k].angleTo(ref[i][k]));
   record('rateSkin',rows[i].fingertip.distanceTo(ref[i].fingertip));
  }
 }
}
function expression(cast,key){
 const actor=cast.actor(key);
 const {value:face,look:{value:look}}=actor.face;
 const frame={time:1.32/.948,dt:1/60,blinkPhase:0,gaze:1};
 actor.pose(frame);
 assert(face.y>.98&&look.x>0,key+' timed blink or gaze');
 actor.pose({...frame,blinkPhase:1,gaze:-1});
 assert(face.y===0&&look.x<0,key+' synchronised with neighbour');
 actor.pose({...frame,blink:0,gaze:0});
 assert.equal(face.y,0,key+' ignored explicit eye pose');
 actor.pose({expression:'wink'});
 assert(face.y===0&&look.w===1,key+' single eye');
 actor.pose({expression:'wink-r'});
 assert(face.y===0&&look.w===-1,key+' other eye');
 actor.pose({expression:'soft'});
 assert(face.y===.5,key+' half-closed lids');
 actor.pose({expression:'closed'});
 assert(face.y===1&&look.w===0,key+' closed pair');
 actor.pose({expression:'happy'});
 assert(face.y===1&&look.z===1,key+' smiling eyelids');
 actor.pose({expression:'look'});
 assert(face.y===0&&look.x<-.15,key+' inspection gaze');
 actor.pose({expression:'look-l'});
 assert(face.y===0&&look.x>.15,key+' other direction');
 actor.pose({smile:.7,speech:.55});
 assert(look.z===.7&&face.z===.55,key+' coupled smile and speech');
 actor.level(1);actor.pose(frame);
 assert(face.y>.98&&look.lengthSq()===0,key+' shared crowd expression');
 actor.level(2);actor.pose(frame);
 assert(face.y===0&&look.lengthSq()===0,key+' distant expression');
 actor.level(0);actor.pose({});
 assert(face.y===0&&look.lengthSq()===0,key+' retained previous face');
 actor.dispose();
}
loadCharacters().then(cast=>{
 for(const {key} of cast.residents){
  poleSweep(cast,key);
  checkMotion(cast,key);
  expression(cast,key);
 }
 for(const key of ['guard','guardF','shirt','coach','chef','barista','baker','alumna','graduate','bride','groom'])expression(cast,key);
 assert(peak.elbowStep<.003&&peak.kneeStep<.001,JSON.stringify(peak));
 assert(peak.gripError<.00001,JSON.stringify(peak));
 assert(peak.rateAngle<.008&&peak.rateSkin<.0003,JSON.stringify(peak));
 const mm=k=>(1000*peak[k]).toFixed(3),deg=k=>(180*peak[k]/Math.PI).toFixed(2);
 console.log('PASS 20 face fits,',cast.residents.length,'paired pole sweeps, peak elbow/knee',
  mm('elbowStep')+'/'+mm('kneeStep'),'mm, grip error',mm('gripError'),'mm, finger arc',
  deg('padArc'),'deg, 20–120 Hz local fingertip delta',mm('rateSkin'),'mm');
}).catch(e=>{console.error(e);process.exitCode=1});
