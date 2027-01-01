// node tests/season_ground.cjs
// Exercise the ground atlas packing, actual season switch and one instanced
// meadow without a browser. Only texture painting and GPU work are omitted.
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const T=require('../assets/three.min.js'),world=require('../assets/world.json');
const read=name=>fs.readFileSync(path.join(__dirname,'..','src',name+'.js'),'utf8');
const shader=read('shading');
const lighting=shader.slice(shader.indexOf('const daylight='),shader.indexOf('const sharedGL='));
const build=Function('THREE','WORLD','document',[read('core'),`
 const uniforms={},renderer={},compactMaps=true,visualOptions={meadows:true};
 const canvasTex=()=>null,sharedGL='',shelterGL='',snowPathGL='';
 const cloudFlow={},cloudDrift=()=>{},colV=s=>V3(...rgb(s).map(i=>i/255));
 let season=0,quality=0,indoor='',period=0,night=0,cloudBearing;
 function reg(k,value){uniforms[k]={value}}
 function setU(k,v){uniforms[k].value=v}
 function makeShader(vertexShader,fragmentShader,opts){
  return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,...opts})
 }
`,lighting,read('land'),`
 for(const key of [...lightKeys,'uSun'])reg(key,V3());
 for(const key of ['uIndoor','uNight','uBlueHour','uEvening','uSeason'])reg(key,0);
 // diffuseLight reads these matrices and the current cloud cover even
 // when the ground material is built without a renderer.
 reg('uWeather',new T.Vector4(0,0,0,0));
 reg('uSkyFill',new T.Matrix3());reg('uSunFill',new T.Matrix3());
 meadowSheet=()=>new T.Texture();
 let calls=0;
 const sampleGround=terrain;
 terrain=(x,z)=>{calls++;return sampleGround(x,z)};
 terrainMaterial=makeGroundMaterial(false);
 async function prepare(){
  plantMask=await groundMask([{w:4,p:[[-50,0],[50,0]],c:surfaceColors.asphalt}]);
  markPoly(waters,rectAt(5,5,4,4));
 }
 function frame(s,q=2,x=0,z=0,height=1.65,conserve=false,blend){
  season=s;quality=q;visualOptions.conserve=conserve;setLighting(0);
  if(blend)seasonGrowth(...blend);
  if(meadow)meadow.mesh.visible=false;
  updateMeadow({x,y:terrain(x,z)+height,z});
  return meadow
 }
 function fresh(s,q,x,z){
  season=s;quality=q;
  const data={geo:{instanceCount:0},clumps:meadow.clumps.clone(),axes:meadow.axes.clone()};
  plantMeadow(data,x,z,s===3?(q===2?12:8):(q===2?18:12));return data
 }
 function evening(s,p){
  season=s;setLighting(p);
  return {direct:uniforms.uDirect.value.toArray(),sun:uniforms.uSun.value.toArray(),
    horizon:uniforms.uHorizon.value.toArray(),night};
 }
 return {groundMask,surfaceColors,packLawnLitter,terrainMaterial,prepare,frame,uniforms,fresh,evening,samples:()=>calls}
`].join('\n'));
const {groundMask,surfaceColors,packLawnLitter,terrainMaterial,prepare,frame,uniforms,fresh,evening,samples}=build(T,world,{createElement:()=>({})});

// Sunset passes from the north-west in summer to the south-west in
// winter. Changing the photographic palette must preserve activity times.
for(const p of [1,2]){
 const skies=[0,1,2,3].map(s=>evening(s,p));
 assert.equal(new Set(skies.map(s=>s.horizon.join(','))).size,4);
 for(const [i,sky] of skies.entries()){
  assert.equal(sky.night,p===2?.49:0);
  assert(Math.abs(Math.hypot(...sky.sun)-1)<1e-6&&sky.sun[0]<0&&sky.sun[1]>0);
  assert(sky.direct[0]>sky.direct[2]);
  assert.deepEqual(evening(i,p),sky);
 }
 const z=skies.map(s=>s.sun[2]);
 assert(z[1]<z[0]&&z[0]<z[2]&&z[2]<z[3]);
 if(p===2)assert(z[1]<0&&z[3]>0)
}

// Two opposite folds on the wrap seam. Only the leaf lightness changes.
const side=8,stride=4*side,mask=new Uint8ClampedArray(stride*side);
const data=new Uint8Array(mask.length).fill(99);
for(let i=0;i<mask.length;i+=4){mask[i]=128;mask[i+1]=i/4}
mask[0]=mask[4]=203;
mask[stride]=mask[mask.length-stride+4]=232;
mask[stride+4]=mask[mask.length-stride]=69;
packLawnLitter(data,mask,side);
assert(data[2]>203&&data[6]<203,'missing opposing lips at the seam');
for(let i=0;i<data.length;i+=4){
 assert(data[i]===99&&data[i+1]===99,'autumn changed the grass channels');
 assert.equal(data[i+3],mask[i+1],'leaf density order changed');
 if(mask[i]<=128)assert.equal(data[i+2],mask[i],'shadow or bare ground changed')
}

// Every bit offset at both ends, clipped spans and grass repainted over
// paving. The U-shaped lawn has two disjoint intervals below its notch.
async function testRaster(){
 const items=[],expected=new Uint8Array(2560*2200/8).fill(255);
 function paint(points,lawn){
  const p=points.map(([x,z])=>[x-1500,z-1360]);
  const zs=p.map(a=>a[1]);
  items.push({p,c:lawn?surfaceColors.lawn:surfaceColors.paving,t:Math.min(...zs),b:Math.max(...zs)})
 }
 for(let row=0;row<96;row++){
  const left=(row%8)-Number(row>=80)*16,right=left+1+Math.floor(row/8);
  paint([[left,row],[left,row+1],[right,row+1],[right,row]],false);
  for(let x=Math.max(0,left);x<right;x++)expected[row*320+(x>>3)]&=~(1<<(x&7))
 }
 paint([[-1,100],[2561,100],[2561,106],[-1,106]],false);
 paint([[2,100],[31,100],[31,106],[22,106],[22,102],[7,102],[7,106],[2,106]],true);
 for(let z=100;z<106;z++)for(let x=0;x<2560;x++)
  if(x<2||x>=31||z>=102&&x>=7&&x<22)expected[z*320+(x>>3)]&=~(1<<(x&7));
 // Compare the interval rasterizer with per-texel distance tests. Paths
 // overlap in both directions, including clipped, flat and repeated ends.
 function stroke(points,w,square,lawn){
  const p=points.map(([x,z])=>[x-1500,z-1360]);
  items.push({p,w,square,c:lawn?surfaceColors.lawn:surfaceColors.paving});
  for(let i=1;i<p.length;i++){
   const [a,b]=p[i-1],[c,d]=p[i],dx=c-a,dz=d-b,dd=dx*dx+dz*dz;
   for(let z=108;z<154;z++)for(let x=0;x<80;x++){
    const e=x-1499.5-a,f=z-1359.5-b,u=dd?(e*dx+f*dz)/dd:0;
    if(square&&(i===1&&u<0||i===p.length-1&&u>1))continue;
    const t=Math.max(0,Math.min(1,u));
    if((e-dx*t)**2+(f-dz*t)**2>w*w/4)continue;
    const j=z*320+(x>>3);
    if(lawn)expected[j]|=1<<(x&7);else expected[j]&=~(1<<(x&7))
   }
  }
 }
 stroke([[-8,116],[61,116],[54,137],[26,139],[26,139]],9,false,false);
 stroke([[47,142],[44,113],[16,127],[4,127]],6.5,true,true);
 stroke([[72.5,128.5],[72.5,128.5]],5,false,false);
 stroke([[53.5,148.5],[1.5,148.5]],.5,true,false);
 assert.deepEqual(await groundMask(items),expected);
 console.log('PASS sub-byte paving, clipped shorelines, concave lawns, road caps and paint order')
}
async function test(){
 await testRaster();
 await prepare();
 assert(!frame(0,0)&&!frame(1,2,0,0,12)&&!frame(2,2,0,0,1.65,true),'unneeded meadow allocation');
 const m=frame(0),atlas=uniforms.uMeadow.value,{clumps,axes,geo}=m;
 assert.equal(geo.index.count,6,'more than two triangles per clump');
 assert.equal(clumps.count,9*43*43);
 for(const q of [1,2]){
  const reference=new Map();
  for(const season of [0,1,2,3,3,2,1,0]){
   const wasWinter=!!terrainMaterial.defines.WINTER_GROUND,version=terrainMaterial.version;
   const winter=season===3;
   assert.equal(frame(season,q),m);
   assert.equal(terrainMaterial.version,version+Number(winter!==wasWinter),'redundant ground recompile');
   assert.equal(!!terrainMaterial.defines.WINTER_GROUND,winter);
   assert.equal(uniforms.uSeason.value,season);
   for(const key of ['uSkyFill','uSunFill']){
    const terms=uniforms[key].value.elements;
    assert(terms.every(Number.isFinite)&&terms.slice(0,3).every(v=>v>0&&v<=1),key+' daylight');
   }
   const fill=uniforms.uSkyFill.value.elements;
   for(let i=0;i<3;i++)
    assert(fill[i+3]>=2*Math.abs(fill[i+6]),'upward normal darkens in ambient light');
   assert.equal(uniforms.uMeadow.value,atlas,'new atlas on season change');
   const n=geo.instanceCount;
   assert(m.mesh.visible&&n>0&&n<=clumps.count&&n<=axes.count);
   for(let i=0;i<n;i++){
    const x=clumps.getX(i),z=clumps.getZ(i);
    assert(Math.abs(z)>=2,'grass on asphalt');
    assert(Math.abs(x-5)>=2||Math.abs(z-5)>=2,'grass in water')
   }
   const sample=[clumps.array.slice(0,4*n),axes.array.slice(0,3*n)];
   if(reference.has(winter))assert.deepEqual(sample,reference.get(winter),'unstable roots after season switch');
   else reference.set(winter,sample);
   const upload=clumps.version;
   frame(season,q);
   assert.equal(clumps.version,upload,'stationary buffer upload')
  }
  assert(reference.get(true)[0].length<.12*reference.get(false)[0].length,'too many stems in snow')
  // Every moving prefix must be identical to a fresh visit. Include a
  // reversal, wrapping negative coordinates and the outer library band.
  for(const s of [1,3])for(const [x,z] of [[0,0],[3,0],[6,3],[3,0],[-3,-3],[-63,-63],[-66,-60],
    [-819,-450],[-822,-453],[-825,-453],[-819,-450],[0,0]]){
   const begin=samples(),moved=frame(s,q,x,z),hot=samples()-begin;
   const before=samples(),cold=fresh(s,q,x,z);
   if(x===3&&z===0)assert(hot*2<samples()-before,'lost root reuse during a short step '+[q,s]);
   assert.equal(moved.geo.instanceCount,cold.geo.instanceCount);
   for(const key of ['clumps','axes']){
    const n=moved.geo.instanceCount*moved[key].itemSize;
    assert.deepEqual(moved[key].array.subarray(0,n),cold[key].array.subarray(0,n),key+' at '+[q,s,x,z]);
   }
  }
  // Hold the same library bed through both sides of the two warm
  // dawns. Keep its extended range until all summer growth is gone.
  const at=(s,blend)=>frame(s,q,-819,-450,1.65,false,blend);
  const long=at(0,[1,.49]).geo.instanceCount,first=clumps.version;
  for(const [s,blend] of [[1,[0,.49]],[1,[2,.49]],[2,[1,.49]],[2,[1,.001]]]){
   assert.equal(at(s,blend).geo.instanceCount,long);
   assert.equal(clumps.version,first,'replanted the same warm roots')
  }
  const short=at(2).geo.instanceCount;
  assert(short<long&&clumps.version===first+1,'did not retire the finished library ring');
  // At the autumn/winter boundary the compact upload must contain
  // exactly the marked roots, seeds and axes in the shorter radius.
  const stems=[],r=(q===2?12:8)+3;
  at(2,[3,.999]);
  assert.equal(clumps.version,first+1,'rebuilt ordinary autumn roots');
  for(let i=0;i<short;i++){
   const x=Math.floor(clumps.getX(i))+819,z=Math.floor(clumps.getZ(i))+450;
   if(x*x+z*z<=r*r&&(clumps.getW(i)&1))stems.push(i)
  }
  assert(stems.length>0);
  const expected=[clumps,axes].map(v=>stems.flatMap(i=>[...v.array.subarray(i*v.itemSize,(i+1)*v.itemSize)]));
  assert.equal(at(3).geo.instanceCount,stems.length);
  for(const [i,v] of [clumps,axes].entries()){
   assert.deepEqual([...v.array.subarray(0,expected[i].length)],expected[i],'snow stems moved at dawn')
  }
 }
 console.log('PASS curled litter and rank, warm seasons, sparse snow, stable roots and meadow buffers')
}
test().catch(e=>{console.error(e);process.exitCode=1});

// Draw the real lane on a sloping plane. The photo stand's artwork
// is the only part that needs a canvas, unrelated to the fallen fans.
function festival(){
 const noop=()=>{},paint=new Proxy({createLinearGradient:()=>({addColorStop:noop})},
  {get:(obj,key)=>obj[key]||noop});
 const document={createElement:()=>({getContext:()=>paint})};
 const {start,MM}=Function('THREE','WORLD','document',read('core')+'\n'+read('terraces')+`
  const solidMat=new T.MeshBasicMaterial(),canvasTex=()=>new T.Texture(),visualOptions={conserve:false};
  let quality=2;
  return {MM,start:ginkgoFestival};
 `)(T,world,document);
 let root,step;
 const grade=(x,z)=>2+.037*x+.126*z;
 start({x:0,z:0,c:1,s:0,g:grade,add:m=>root=m,tick:f=>step=f});
 const fans=root.children.find(m=>m.geometry.attributes.finish);
 const {index,attributes:{position,normal,finish}}=fans.geometry;
 assert.equal(root.children.length,4);
 // The silk, brass and sign share one print. The opening must stay
 // hollow from either side, even when the path slopes across the feet.
 const props=root.children.filter(m=>m!==fans);
 const part=s=>props.find(m=>m.name.endsWith(s));
 const ribs=part('伞骨'),panel=part('与你杏会');
 assert.equal(new Set(props.map(m=>m.material)).size,1);
 const tri=new T.Triangle(),n=new T.Vector3(),tmp=n.clone();
 let bytes=0,faces=0;
 for(const {geometry:g} of props){
  const {position:p,normal:q}=g.attributes,idx=g.index.array;
  assert(idx instanceof Uint16Array&&q.normalized&&q.array instanceof Int16Array);
  for(const a of [...Object.values(g.attributes),g.index])bytes+=a.array.byteLength;
  faces+=idx.length/3;
  for(let i=0;i<p.count;i++)assert(Math.abs(tmp.fromBufferAttribute(q,i).length()-1)<.00005);
  for(let i=0;i<idx.length;i+=3){
   tri.setFromAttributeAndIndices(p,idx[i],idx[i+1],idx[i+2]);
   assert(tri.getArea()>1e-9);
   n.set(0,0,0);
   for(let j=0;j<3;j++)n.add(tmp.fromBufferAttribute(q,idx[i+j]));
   assert(tri.getNormal(tmp).dot(n)>0);
  }
 }
 assert(bytes<270000&&faces<12000);
 const x=-1.716,z=-23.581,y=grade(x+.902,z)+.069+1.57;
 for(const side of [-1,1])for(const dx of [-.952,-.22,0,.22,.952]){
  const ray=new T.Raycaster(new T.Vector3(x+dx,y,z+side),new T.Vector3(0,0,-side),0,2);
  assert.equal(ray.intersectObject(panel).length>0,Math.abs(dx)>.9);
 }
 step(1,.016,{season:2,x:0,z:31});
 assert(!ribs.visible);
 step(1,.016,{season:2,x:0,z:0});
 const span=ribs.geometry.drawRange;
 assert(ribs.visible&&span.start>0&&span.count>0&&span.start+span.count===ribs.geometry.index.count);
 assert(position.count>=900*11);
 assert([position,normal,finish,index].reduce((n,a)=>n+a.array.byteLength,0)<290000);
 let lo=1,hi=0;
 for(let i=0;i<position.count;i++){
  const h=position.getY(i)-grade(position.getX(i),position.getZ(i));
  lo=Math.min(lo,h);hi=Math.max(hi,h);
  // The outside of one curled lobe can reach about 65 degrees.
  assert.equal(Math.round(finish.getW(i)*255),MM.white);
  assert(normal.getY(i)>(i%11===1?.38:.55),'inverted fan '+i);
 }
 assert(lo>.004&&hi>.025&&hi<.04,'the fans should curl above the grade');
 const ctx={season:2,x:0,z:0,night:0};
 for(const z of [-80,-57,-40,0,46,57,80]){
  step(1,.016,{...ctx,z});
  const {start,count}=fans.geometry.drawRange;
  assert.equal(fans.visible,Math.abs(z)<80);
  if(fans.visible){
   assert(start%21===0&&count%21===0&&count<=13*24*21&&start+count<=index.count);
   for(let i=start;i<start+count;i++)assert(Math.abs(position.getZ(index.getX(i))-z)<20.4);
  }
 }
 step(1,.016,{...ctx,seasonTurn:.6});
 assert(root.visible&&fans.position.y<-.03);
 assert(root.children.filter(x=>x!==fans).every(x=>x.material.opacity===.4));
 for(const opts of [{indoor:true},{season:3},{seasonTurn:1}]){
  step(1,.016,{...ctx,...opts});
  assert(!root.visible);
 }
 step(1,.016,ctx);
 assert(root.visible&&fans.visible&&fans.position.y===0);
}
festival();
