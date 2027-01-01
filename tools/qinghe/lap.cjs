/**
 * Fit both palms to the actual skinned lap above a fixed campus bench.
 * node tools/qinghe/lap.cjs [assets/campus.cast] [model]
 * Prints a replacement for campusLapFits in src/campus_pose.js. No part
 * of the ray casting or iteration is shipped in the game.
 */
'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../..'),T=require(path.join(root,'assets/three.min.js'));

// Coordinates are in the actor frame. Ignore the shirt front and the
// undersides of the shoes when projecting vertically onto the thighs.
const indexByCut=new WeakMap();
function lapGap(body){
 const {skinIndex}=body.geometry.attributes;
 let selection=indexByCut.get(body.geometry);
 if(!selection){
  const fingers=[[],[]],lap=[];
  for(let i=0;i<skinIndex.count;i++){
   const k=body.skeleton.bones[skinIndex.getX(i)].name;
   if(/^(Hand|Thumb|Knuckles|Digits|Lower)/.test(k))fingers[+k.endsWith('L')].push(i);
   else if(/^(Back|Front|Thigh|Calf|Torso|Waist|Fold|Coat)/.test(k))lap.push(i);
  }
  selection={fingers,lap};
  indexByCut.set(body.geometry,selection);
 }
 const {fingers,lap}=selection,index=body.geometry.index.array;
 const gap=[Infinity,Infinity],verts=[],grid=new Map();
 const point=new T.Vector3(),ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0));
 const cell=f=>Math.floor(50*f);
 for(const [side,ids] of fingers.entries())for(const i of ids){
  const p=body.getVertexPosition(i,new T.Vector3());
  const id=cell(p.x)*200+cell(p.z);
  if(!grid.has(id))grid.set(id,[]);
  grid.get(id).push({side,p});
 }
 for(const i of lap){
  body.getVertexPosition(i,point);
  if(point.z>.125&&point.y>.24&&point.y<.78)verts[i]=point.clone();
 }
 for(let i=0;i<index.length;i+=3){
  const a=verts[index[i]],b=verts[index[i+1]],c=verts[index[i+2]];
  if(!a||!b||!c)continue;
  const x0=cell(Math.min(a.x,b.x,c.x)),x1=cell(Math.max(a.x,b.x,c.x));
  const z0=cell(Math.min(a.z,b.z,c.z)),z1=cell(Math.max(a.z,b.z,c.z));
  for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
   const bucket=grid.get(x*200+z);
   if(!bucket)continue;
   for(const {side,p} of bucket){
    ray.origin.set(p.x,1,p.z);
    if(ray.intersectTriangle(a,b,c,false,point))gap[side]=Math.min(gap[side],p.y-point.y);
   }
  }
 }
 return gap;
}

async function calibrate(filename,model){
 const read=file=>fs.readFileSync(path.join(root,file),'utf8');
 const source=['assets/meshopt_decoder.js','src/avatar.js','src/campus_archive.js',
  'src/campus_pose.js','src/gentian.js','src/campus_cast.js'].map(read).join('\n');
 const {CampusCast:cast,buildAvatars,campusLapFits:fits,studentDyes}=Function('THREE','Image',source+
  '\nreturn {CampusCast,buildAvatars,campusLapFits,studentDyes}')(T,class{async decode(){}});
 const guests=['gentian','reen'];
 const studies=Object.fromEntries(guests.filter(k=>!model||model===k)
  .map(k=>[k,fs.readFileSync(path.join(root,'assets',k+'.cast'))]));
 cast.receive(fs.readFileSync(filename),studies);
 if(!await cast.load())throw Error('Failed to load '+filename);
 const crew=buildAvatars({},null,true),dt=1/30;
 const events=['alumna','graduate','bride','groom'].map((cut,i)=>({
  ...cast.get(i%2?'chenzhou':'qinghe'),cut,costume:['graduate','graduate','gown','suit'][i]}));
 const roster=[...cast.residents,...events,...guests.map(cast.get)].filter(who=>!model||(who.cut||who.key)===model);
 if(!roster.length)throw Error('Unknown model '+model);
 // Set up the reference arrays before creating a rig. A rig holds one
 // reference for its entire lifetime, including returns to the pool.
 for(const who of roster)fits[who.cut||who.key]=Array(2*studentDyes.height.length).fill(40);
 for(const who of roster){
  const key=who.cut||who.key,fit=fits[key];
  for(const [h,height] of studentDyes.height.entries()){
   const person={id:'self',room:'',x:0,y:0,z:0,yaw:0,character:who.key,costume:who.costume,
    action:'sit',look:who.look&~(7<<10)|h<<10,activity:'休息'};
   crew.update([],0,dt);
   function measure(t){
    crew.update([person],t,dt);
    const body=crew.actor(person.id).getObjectByName(key);
    body.skeleton.update();
    return lapGap(body).map(x=>x*1000);
   }
   crew.update([person],0,dt);
   // Allow a little space for trim, cloth texture and breathing. Calibrate
   // both extrema of torso pitch so the final fit is independent of phase.
   let min,previous;
   const passes=16;
   for(let pass=0;pass<passes;pass++){
    const samples=[0,1,2,3,4].map(measure);
    min=[0,1].map(s=>Math.min(...samples.map(a=>a[s])));
    if(min.every(g=>Math.abs(g-3.2)<.32))break;
    if(pass===passes-1||!min.every(Number.isFinite))throw Error(key+' / '+height+' cm, gap '+min);
    for(let s=0;s<2;s++){
     const n=2*h+s;
     // A hand may alternate between two nearby folds. Once the initial
     // fit has settled, halve a correction that crossed the target.
     const oscillating=pass>=4&&(min[s]-3.2)*(previous[s]-3.2)<0;
     const step=(3.2-min[s])*165/height;
     fit[n]=Math.round((fit[n]+(oscillating?step*.5:step))*10)/10;
    }
    previous=min;
   }
  }
  process.stdout.write(' '+key+':'+JSON.stringify(fit)+',\n');
 }
 crew.dispose();
}

if(require.main===module)calibrate(process.argv[2]||path.join(root,'assets/campus.cast'),process.argv[3])
 .catch(e=>{console.error(e);process.exitCode=1});
module.exports={lapGap};
