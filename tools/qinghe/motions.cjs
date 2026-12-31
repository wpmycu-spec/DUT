/**
 * Read the real bind and sample the campus controllers on a flat floor.
 *   node tools/qinghe/motions.cjs path/to/qinghe.glb [output] [--plates]
 *   node tools/qinghe/motions.cjs assets/campus.cast [output] --key qinghe --plates
 *   Add --frames bike,run to keep every subframe for mesh intersection checks.
 *   Add lift to that list for a four-second controlled arm raise and return.
 *   Add hello for the hand lead and return over four starting phases.
 *   --frames all samples these studies and all eleven actions. The floor
 *   probe ignores the root motion added by the world during a jump.
 * Default output is under review/cg. The bone sheet is a guide, never a
 * substitute for the coloured mesh or for a continuous collision check.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const {parseArgs}=require('node:util');
const root=path.resolve(__dirname,'../..'),T=require(path.join(root,'assets/three.min.js'));
const text=file=>fs.readFileSync(path.join(root,file),'utf8');
const v=(...p)=>new T.Vector3(...p);
const {values,positionals}=parseArgs({allowPositionals:true,
 options:{key:{type:'string'},frames:{type:'string'},plates:{type:'boolean'}}});
const cycles=[['idle',0,57],['wave',0,57],['cheer',0,57],['bike',4.6,53],['run',4.1,62],
 ['walk',1.33,52],['sit',0,76],['crouch',0,47],['heart',0,57],['jump',0,8],['photo',0,57]];
const keepAll=new Set(values.frames==='all'?['lift','hello',...cycles.map(c=>c[0])]:(values.frames||'').split(','));
const input=path.resolve(positionals[0]||path.join(root,'assets/campus.cast'));
const archive=input.endsWith('.cast'),key=values.key||(!archive?path.parse(input).name:'qinghe');
const out=path.resolve(positionals[1]||path.join(root,'review/cg/qinghe-motion/v02'));
fs.mkdirSync(out,{recursive:true});
const round=n=>Math.round(n*1e5)/1e5;
const mm=x=>Math.round(x*1e5)/100;
const poseCode=['avatar','campus_pose'].map(n=>text('src/'+n+'.js')).join('\n');

function glb(){
 const raw=fs.readFileSync(input),length=raw.readUInt32LE(12);
 const doc=JSON.parse(raw.subarray(20,20+length)),skin=doc.skins[0];
 const types={5121:Uint8Array,5123:Uint16Array,5126:Float32Array};
 function array(index){
  const a=doc.accessors[index],buffer=doc.bufferViews[a.bufferView],Type=types[a.componentType];
  if(buffer.byteStride||!Type)throw Error('Expected tightly packed campus GLB attributes');
  const size={MAT4:16,VEC4:4,VEC3:3}[a.type];
  return new Type(raw.buffer,raw.byteOffset+28+length+(buffer.byteOffset||0)+(a.byteOffset||0),a.count*size);
 }
 const names=skin.joints.map(j=>doc.nodes[j].name),matrices=array(skin.inverseBindMatrices);
 const anchors=names.flatMap((_,i)=>v().fromArray(matrices,16*i+12).negate().toArray());
 const parts=doc.nodes.filter(n=>n.skin!=null).map(n=>{
  const a=doc.meshes[n.mesh].primitives[0].attributes;
  return [array(a.POSITION),array(a.JOINTS_0),array(a.WEIGHTS_0)];
 });
 const geometry=new T.BufferGeometry();
 for(const [j,name] of ['position','skinIndex','skinWeight'].entries()){
  const a=new parts[0][j].constructor(parts.reduce((n,p)=>n+p[j].length,0));
  let offset=0;
  for(const part of parts){a.set(part[j],offset);offset+=part[j].length}
  geometry.setAttribute(name,new T.BufferAttribute(a,j?4:3,j===2));
 }
 // Corneas sit on the skull without skin weights in the source GLB.
 // Use their actual height, as pack.py does for the in-game archive.
 const irises=doc.nodes.filter(n=>n.extras?.part==='eye');
 const eye=irises.length?anchors[3*names.indexOf('Skull')+1]+irises.reduce((sum,n)=>{
  const id=doc.meshes[n.mesh].primitives[0].attributes.POSITION;
  const a=doc.accessors[id];
  return sum+n.translation[1]+.5*(a.min[1]+a.max[1]);
 },0)/irises.length:undefined;
 return {names,anchors,parts,geometry,eye};
}
async function packed(){
 const decoder=Function(text('assets/meshopt_decoder.js')+'\nreturn MeshoptDecoder')();
 const read=Function('MeshoptDecoder','Image',text('src/campus_archive.js')+'\nreturn readCampusArchive;');
 // The Node measurement path has no GPU. Plates use the production decoder,
 // including the real WebP maps, in a separate offscreen WebGL context.
 const data=await read(decoder,class{async decode(){}})(T,fs.readFileSync(input));
 const geometry=data.geometry(key,0),a=geometry.attributes;
 const count=data.models[key].jointCount||data.names.length;
 return {eye:data.models[key].eye,names:data.names.slice(0,count),anchors:data.models[key].anchors.slice(0,3*count),geometry,
  parts:[[a.position.array,a.skinIndex.array,a.skinWeight.array]]};
}

// Keep the original skin influences. Shoe contacts are minima of the
// transformed vertices, not a radius inferred from the ankle alone.
function support(parts,names,rest){
 const soles={L:[],R:[]};
 for(const [pos,indices,weights] of parts){
  const denom=weights instanceof Uint8Array?255:weights instanceof Uint16Array?65535:1;
  for(let i=0;i<pos.length/3;i++){
   const side=pos[i*3]>0?'L':'R';
   if(pos[3*i+1]>rest['Shoe'+side].y+.03)continue;
   const p=v().fromArray(pos,i*3),data=[];
   for(let k=4*i;k<4*i+4;k++)if(weights[k])data.push([indices[k]*16,weights[k]/denom]);
   if(data.some(([j])=>names[j/16]==='Shoe'+side))soles[side].push({p,data});
  }
 }
 for(const side of ['L','R'])if(!soles[side].length)throw Error('No shoe vertices for '+side);
 function floor(side,matrices){
  let min=Infinity,point,weights;
  for(const {p,data} of soles[side]){
   let h=0;
   for(const [i,w] of data)h+=w*(matrices[i+1]*p.x+matrices[i+5]*p.y+matrices[i+9]*p.z+matrices[i+13]);
   if(h<min){min=h;point=p;weights=data}
  }
  const world=v(),matrix=new T.Matrix4();
  for(const [i,w] of weights)world.addScaledVector(point.clone().applyMatrix4(matrix.fromArray(matrices,i)),w);
  return {height:mm(min),at:point.toArray().map(mm),world:world.toArray().map(mm)};
 }
 function rim(side){
  const ankle=rest['Shoe'+side],edges=[];
  for(let i=-45;i<=95;i++){
   const angle=i*Math.PI/180;
   let min=Infinity,best;
   for(const {p} of soles[side]){
    const y=p.y*Math.cos(angle)-p.z*Math.sin(angle);
    if(y<min){min=y;best=p}
   }
   const edge=best.clone().sub(ankle).toArray().map(mm);
   if(!edges.length||edges.at(-1).point[2]!==edge[2])edges.push({from:i,point:edge});
  }
  return edges;
 }
 return {floor,rim};
}

function sample({names,anchors,parts,geometry,eye}){
 const rest=Object.fromEntries(names.map((k,j)=>[k,v().fromArray(anchors,j*3)]));
 const {floor,rim}=support(parts,names,rest);
 const male=['linyue','chenzhou','jiangxu','wenyu','guard','graduate','groom','coach','shirt','chef'].includes(key);
 const person={key,male,look:0x580000};
 let scale=1,contact={};
 // Keep the exact avatar gait, plantar roll, hand targets and action times.
 // Only replace asset loading and drawing with a copy of the measured rig.
 const roster={ready:true,night:{value:0},get:()=>person,forLook:()=>person,
  actor(){return {key,eye,mesh:new T.Group(),level(){},dispose(){},player(...args){
   const [, , ,limbs,state]=args;
   scale=state.torsoHeight;
   for(let i=0;i<limbs.length;i++){
    const a=limbs[i],foot=state.stride.feet[i],side=a.s>0?'L':'R';
    contact[side]=(state.action==='run'||state.action==='walk')?foot.lift<1e-6:state.action!=='bike'&&state.action!=='jump';
   }
   driver.player(...args);
  }}}
 };
 const {createCampusPose,buildAvatars}=Function('THREE','CampusCast',poseCode+
  '\nreturn {createCampusPose,buildAvatars}')(T,roster);
 const driver=createCampusPose(T,names,anchors,key,null,geometry),sk=driver.skeleton;
 const bone=n=>sk.getBoneByName(n).matrixWorld;
 const coord=n=>v().setFromMatrixPosition(bone(n));
 const chains=[['Upper','Lower'],['Lower','Hand'],['Thigh','Calf'],['Calf','Shoe']];
 const rows=[],frames=[];
 const segmentLengths=chains.map(([a,b])=>mm(rest[a+'L'].distanceTo(rest[b+'L'])));
 function record(name,frame,keep){
  sk.update();
  if(!sk.boneMatrices.every(Number.isFinite))throw Error(name+' has a nonfinite matrix at '+frame);
  const points=Object.fromEntries(names.map(n=>[n,coord(n).toArray().map(mm)]));
  const row={name,frame},inverse=bone('Torso').clone().invert();
  for(const s of ['L','R']){
   const axis=rest['Lower'+s].clone().sub(rest['Upper'+s]);
   const dir=coord('Lower'+s).sub(coord('Upper'+s)).transformDirection(inverse);
   const error=chains.map(([a,b])=>mm(coord(a+s).distanceTo(coord(b+s))-scale*rest[a+s].distanceTo(rest[b+s])));
   const seam=chains.map(([a,b])=>mm(rest[b+s].clone().sub(rest[a+s]).applyMatrix4(bone(a+s)).distanceTo(coord(b+s))));
   row[s]={angle:round(axis.angleTo(dir)*180/Math.PI),error,seam,contact:!!contact[s],sole:floor(s,sk.boneMatrices)};
  }
  rows.push(row);
  if(keep)frames.push({...row,points,world:sk.bones.map(b=>b.matrixWorld.toArray())});
 }
 // A controlled raise is a fitting study. The shoulder is not pinned:
 // re-read the clavicle lead while placing the elbow and wrist guides.
 const relaxedPalm=new T.Quaternion().setFromUnitVectors(v(0,-1,0),
  rest.KnucklesL.clone().sub(rest.HandL).normalize());
 function raise(degrees){
  contact={L:true,R:true};
  driver.pose({});
  if(!degrees)return;
  const start=rest.LowerL.clone().sub(rest.UpperL),end=rest.HandL.clone().sub(rest.LowerL);
  const axis=v(0,0,1),a=degrees*Math.PI/180;
  start.applyAxisAngle(axis,a);end.applyAxisAngle(axis,a*1.14);
  const palm=new T.Quaternion().setFromAxisAngle(axis,a*1.14).multiply(relaxedPalm);
  const hand=new T.Euler().setFromQuaternion(palm);
  for(let j=0;j<8;j++){
   const u=coord('UpperL'),w=u.clone().add(start).add(end);
   // The contact IK transports its pole from the source shoulder to the
   // leading clavicle. Invert that transport for a prescribed local rise.
   const rotation=new T.Quaternion().setFromUnitVectors(w.clone().sub(u).normalize(),
    w.clone().sub(rest.UpperL).normalize());
   const e=start.clone().applyQuaternion(rotation).add(rest.UpperL);
   driver.pose({left:{elbow:e.toArray(),wrist:w.toArray(),palm:[hand.x,hand.y,hand.z],grip:.15*degrees/118}});
  }
 }
 for(const degrees of [0,45,90,118]){
  raise(degrees);
  record(degrees?'raise'+degrees:'neutral',0,true);
 }
 if(keepAll.has('lift'))for(let i=0;i<=240;i++){
  raise(59*(1-Math.cos(i*Math.PI/120)));
  record('lift',i/2,true);
 }
 if(keepAll.has('hello'))for(let phase=0;phase<4;phase++){
  const cast=buildAvatars(null,null,true);
  const self={id:'self',character:key,look:person.look,x:0,y:0,z:0,yaw:0,action:'idle',motion:'idle'};
  const t=1+phase*.19;
  cast.update([self],t,1/60);
  for(let i=1;i<=60;i++){
   self.action=self.motion=i<=32?'wave':'idle';
   cast.update([self],t+i/60,1/60);
   record('hello',phase*30+i/2,true);
  }
  cast.update([]);cast.dispose();
 }
 for(const [name,speed,keep] of cycles){
  const cast=buildAvatars(null,null,true);
  const self={id:'self',activity:name==='sit'?'休息':null,character:key,look:person.look,x:0,y:0,z:0,yaw:0,action:name};
  // 4 s at 30 fps, including half-frames and the endpoint. These are
  // live controller samples, not authored cyclic clips or a baked export.
  for(let i=0;i<=240;i++){
   self.z=i*speed/60;
   cast.update([self],i/60,1/60);
   const f=i/2;
   record(name,f,keepAll.has(name)||f===keep||(name==='wave'&&[6,12,18,39,61].includes(f))||
    (name==='bike'&&[36,42,48,54,60,66].includes(f))||(name==='run'&&[49,52,55,58].includes(f)));
  }
  cast.update([]);cast.dispose();
 }
 driver.dispose();
 const stats={};
 for(const name of new Set(rows.map(r=>r.name))){
  const group=rows.filter(r=>r.name===name),limbs=group.flatMap(r=>[r.L,r.R]);
  const planted=limbs.filter(l=>l.contact).map(l=>l.sole.height);
  stats[name]={samples:group.length,maxArmDegrees:Math.max(...limbs.map(l=>l.angle)),
   maxLengthErrorMM:Math.max(...limbs.flatMap(l=>l.error.map(Math.abs))),
   maxJointGapMM:Math.max(...limbs.flatMap(l=>l.seam)),
   soleMinimumMM:Math.min(...limbs.map(l=>l.sole.height)),
   supportRangeMM:planted.length?[Math.min(...planted),Math.max(...planted)]:null};
 }
 const result={key,input:path.relative(root,input),names,segmentLengths,nominalFPS:30,
  unit:'mm / +X left, +Y up, +Z front. Matrices in metres.',supportEdges:rim('L'),stats,frames,rows};
 fs.writeFileSync(path.join(out,'samples.json'),JSON.stringify(result)+'\n');
 console.table(stats);
 return result;
}

function sketch({frames,segmentLengths}){
 const panels=[['neutral','静立'],['raise45','抬臂 45°'],['raise90','抬臂 90°'],['raise118','抬臂 118°'],
  ['wave','挥手',57],['cheer','欢呼'],['bike','骑车',53],['run','奔跑',62]];
 const tags=['<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1290" viewBox="0 0 2048 1290">',
  '<rect width="2048" height="1290" fill="#fffdfa"/><g font-family="Noto Sans CJK SC, sans-serif">'];
 function label(x,y,s,size=17,fill='#445169',weight=400){
  tags.push('<text x="'+x+'" y="'+y+'" font-weight="'+weight+'" font-size="'+size+'" fill="'+fill+'">'+s+'</text>');
 }
 function line(a,b,color,width=1){
  tags.push('<line x1="'+a[0]+'" y1="'+a[1]+'" x2="'+b[0]+'" y2="'+b[1]+'" stroke="'+color+'" stroke-width="'+width+'" stroke-linecap="round"/>');
 }
 label(32,48,'动作基准  /  '+key,28,'#192744',600);
 label(440,47,'上臂、前臂、大腿、小腿   '+segmentLengths.join('   ·   ')+' mm',19);
 label(1410,47,'左侧',17,'#0b817c',600);label(1495,47,'右侧',17,'#cc633e',600);
 label(1584,47,'肩肘腕、髋膝踝    正面与侧面同尺');
 const base=frames[0].points;
 for(const [i,[name,caption,frame]] of panels.entries()){
  const f=frames.find(p=>p.name===name&&(frame==null||frame===p.frame)),p=f.points;
  const x=28+i%4*507,y=78+Math.floor(i/4)*585,ground=y+515;
  label(x,y+27,caption,22,'#192744',600);
  label(x+285,y+25,i<4?'定姿   '+f.L.angle.toFixed(1)+'°':'局部帧  '+f.frame,16);
  for(const k of ['UpperL','HandL','CalfL','ShoeL']){
   const h=ground-base[k][1]*.236;
   line([x,h],[x+481,h],'#e5e4df');
  }
  line([x,ground],[x+481,ground],'#999caa');
  for(let view=0;view<2;view++){
   const xy=k=>[x+(view?355:129)+p[k][view?2:0]*.236,ground-p[k][1]*.236];
   for(const k of ['Skull','Torso'])line(xy('Torso'),xy(k),'#40516f',4);
   line(xy('ThighL'),xy('ThighR'),'#40516f',3);
   line(xy('UpperL'),xy('UpperR'),'#40516f',3);
   const [hx,hy]=xy('Skull');
   tags.push('<ellipse cx="'+hx+'" cy="'+(hy-19)+'" rx="28" ry="35" stroke="#586781" fill="none" stroke-width="2"/>');
   for(const s of ['R','L']){
    const tone=s==='L'?'#0b817c':'#cc633e';
    for(const chain of [['Upper','Lower','Hand','Knuckles','Digits'],['Thigh','Calf','Shoe']]){
     let last;
     for(const joint of chain){
      const a=xy(joint+s);
      if(last)line(last,a,tone,joint==='Digits'?2:3.4);
      tags.push('<circle cx="'+a[0]+'" cy="'+a[1]+'" r="4" fill="#fffdfa" stroke="'+tone+'" stroke-width="2.6"/>');
      last=a;
     }
    }
    const shoe=xy('Shoe'+s),contact=f[s].sole.world;
    const floorX=x+(view?355:129)+contact[view?2:0]*.236,floorY=ground-contact[1]*.236;
    line(shoe,[floorX,floorY],tone,2);
    line([floorX-7,floorY],[floorX+7,floorY],tone,2.8);
   }
  }
  label(x,ground+33,'左 / 右鞋底最低点    '+f.L.sole.height+'  /  '+f.R.sole.height+' mm',16);
 }
 label(28,1272,'上排为实际绑定的控制姿势，下排为游戏动作采样。骑车时的鞋底高度相对地面测量，未绘制踏板。',16);
 tags.push('</g></svg>');
 const file=path.join(out,'joints.svg');
 fs.writeFileSync(file,tags.join('\n'));
 const png=spawnSync('inkscape',[file,'--export-filename='+path.join(out,'joints.png')]);
 if(png.status!==0)console.warn('Kept SVG only. Inkscape is optional.');
}

async function main(){
 const result=sample(archive?await packed():glb());
 sketch(result);
 if(values.plates)plates(result);
}
main().catch(error=>{console.error(error);process.exitCode=1});

// Executed in the same software WebGL studio as cards.py. GLB plates
// keep the studio lights. Archive plates use the actual campus materials.
async function drawPlates({archive,key,frames,names}){
 const T=THREE,{renderer,scene,camera,dress,unit,chin}=capture;
 let model,sk,head;
 if(archive){
  CampusCast.receive(await (await fetch('/sample')).arrayBuffer());
  if(!await CampusCast.load())throw Error('Archive did not load');
  model=CampusCast.actor(key,{studio:true}).mesh;
  sk=model.children[0].skeleton;
 }else{
  model=(await new MidolanThree.GLTFLoader().loadAsync('/sample')).scene;
  const parts=[];
  model.traverse(o=>{if(o.isSkinnedMesh)parts.push(o)});
  const source=parts[0].skeleton;
  const bones=source.bones.map(origin=>{
   const b=new T.Bone();b.name=origin.name;return b;
  });
  sk=new T.Skeleton(bones,source.boneInverses);
  for(const p of parts){p.bindMode='detached';p.bind(sk,new T.Matrix4())}
  // Rigid eye nodes follow the same measured skull as the head surface.
  head=model.getObjectByName('Skull');
  model.add(head);head.matrixAutoUpdate=false;
  dress(model);
  model.traverse(o=>{if(o.isSkinnedMesh)o.bindMode='detached'});
  model.updateMatrixWorld(true);
  const face=model.getObjectByName('Head');
  if(face)chin.value=face.geometry.boundingBox.min.y;
 }
 scene.add(model);
 const index=sk.bones.map(b=>names.indexOf(b.name));
 if(index.some(i=>i<0))throw Error('Unknown joint in plate');
 const data={},canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 const shot=(name,f)=>frames.find(r=>r.name===name&&(f==null||r.frame===f));
 const namesCN={neutral:'静立',raise45:'抬臂 45°',raise90:'抬臂 90°',raise118:'抬臂 118°',
  idle:'待机',wave:'挥手',cheer:'欢呼',bike:'骑车',run:'奔跑',walk:'行走',sit:'坐姿',
  crouch:'蹲下',heart:'比心',jump:'跳起',photo:'拍照'};
 function apply(f){
  sk.bones.forEach((b,i)=>b.matrixWorld.fromArray(f.world[index[i]]));
  if(head)head.matrix.copy(sk.getBoneByName('Skull').matrixWorld);
  // The live renderer can skip an unchanged pose. Here a different
  // recorded matrix set is supplied to the same skeleton on every shot.
  if(archive)campusJoints.update.call(sk);else sk.update();
 }
 function board(w,h){
  canvas.width=w;canvas.height=h;
  ctx.fillStyle='#fcfaf7';ctx.fillRect(0,0,w,h);
  ctx.font='500 18px "Noto Sans CJK SC", sans-serif';
 }
 function title(f,x,y,note=''){
  ctx.fillStyle='#31435a';
  ctx.fillText(namesCN[f.name]+(f.frame?'  f'+f.frame:'')+note,x+18,y+27);
 }
 function frame(f,x,y,w,h,yaw,span,focus,side=0,ground=false){
  const rad=yaw*Math.PI/180;
  model.rotation.y=rad;
  if(typeof focus==='string'){
   const p=f.points[focus];
   focus=p[1]*.001;side=(p[0]*Math.cos(rad)+p[2]*Math.sin(rad))*.001;
  }
  renderer.setSize(w,h,false);
  renderer.setClearColor(0,0);
  camera.top=span/2;camera.bottom=-camera.top;
  camera.right=camera.top*w/h;camera.left=-camera.right;
  camera.position.set(side,focus,4);
  camera.updateProjectionMatrix();unit.value=span/h;
  renderer.render(scene,camera);
  if(ground){
   ctx.fillStyle='#87a6ae';
   ctx.fillRect(x,y+h*(.5+focus/span),w,1);
  }
  ctx.drawImage(renderer.domElement,x,y);
 }
 function save(k){data[k]=canvas.toDataURL('image/jpeg',.966).split(',')[1]}
 const raises=['neutral','raise45','raise90','raise118'].map(n=>shot(n));
 const actions=[shot('wave',57),shot('cheer'),shot('bike',53),shot('run',62)];
 board(2688,1136);
 [...raises,...actions].forEach((f,i)=>{
  const x=i%4*672,y=Math.floor(i/4)*568;
  title(f,x,y,'   ·   '+(archive?'DUTC':'GLB'));
  apply(f);
  frame(f,x,y+40,336,528,0,2.044,.948,0,true);
  frame(f,x+336,y+40,336,528,-74,2.044,.948,0,true);
 });
 save('poses');
 board(1768,1150);
 raises.forEach((f,i)=>{
  const x=i*442;
  title(f,x,0,'   ·   '+f.L.angle.toFixed(2)+'°');
  apply(f);
  [-6.107,-32,32].forEach((a,j)=>frame(f,x,40+j*370,442,370,a,.354,1.268,.14));
 });
 save('shoulder');
 board(2030,1410);
 [6,12,18,39,57].forEach((n,i)=>{
  const f=shot('wave',n),x=i*406;
  title(f,x,0,'   ·   '+f.L.angle.toFixed(2)+'°');apply(f);
  [0,-67,-135,145].forEach((a,j)=>frame(f,x,40+j*342,406,342,a,.374,'UpperL'));
 });
 save('swing');
 board(1768,820);
 [shot('wave',12),shot('wave',57),shot('cheer'),shot('bike',53)].forEach((f,i)=>{
  const x=i*442;
  title(f,x,0);apply(f);
  [0,-55].forEach((a,j)=>frame(f,x,40+j*390,442,390,a,.337,'HandL'));
 });
 save('cuff');
 board(2200,630);
 [49,52,55,58,62].forEach((n,i)=>{
  const x=i*440,f=shot('run',n);
  title(f,x,0,'   ·   左 '+f.L.sole.height+' / 右 '+f.R.sole.height+' mm');
  apply(f);
  frame(f,x,40,440,295,0,.659,.264,0,true);
  frame(f,x,335,440,295,-90,.748,.303,0,true);
 });
 save('support');
 board(2196,878);
 [36,42,48,54,60,66].forEach((n,i)=>{
  const x=i%3*732,y=Math.floor(i/3)*439,f=shot('bike',n);
  title(f,x,y);apply(f);
  frame(f,x,y+39,366,400,0,1.114,.849);
  frame(f,x+366,y+39,366,400,-75,1.114,.849);
 });
 save('pedal');
 return data;
}

function plates({frames,names}){
 const python=`
from pathlib import Path
import json,sys,base64
sys.path.insert(0,'tools')
import view
from playwright.sync_api import sync_playwright
arg=json.load(sys.stdin)
source=Path(sys.argv[1])
out=Path(sys.argv[2])
with sync_playwright() as pw:
    browser=view.launch(pw,'soft')
    page=browser.new_page(viewport={'width':1280,'height':720})
    page.route('http://127.0.0.1/',lambda r:r.fulfill(body='<!doctype html>'))
    page.route('http://127.0.0.1/sample',lambda r:r.fulfill(path=source,content_type='application/octet-stream'))
    page.goto('http://127.0.0.1/')
    for s in ('assets/three.min.js','assets/three-gltf.min.js','assets/meshopt_decoder.js',
              'src/avatar.js','src/campus_archive.js','src/campus_pose.js','src/campus_cast.js'):
        page.add_script_tag(path=s)
    studio,sep,_=Path('tools/qinghe/cards.js').read_text().partition('  return async (key, options)')
    if not sep: raise ValueError('Unrecognized card studio')
    page.add_script_tag(content=studio+'return {renderer,scene,camera,dress,unit,chin};})();')
    images=page.evaluate('('+arg.pop('draw')+')',arg)
    for k,data in images.items():
        (out/(k+'.jpg')).write_bytes(base64.b64decode(data))
    browser.close()
`;
 const r=spawnSync('python',['-B','-c',python,input,out],{cwd:root,stdio:['pipe','inherit','inherit'],
  input:JSON.stringify({draw:drawPlates.toString(),frames,names,key,archive})});
 if(r.status!==0)throw r.error||new Error('Plate rendering failed');
}
