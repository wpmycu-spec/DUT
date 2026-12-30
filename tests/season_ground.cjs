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
 function frame(s,q=2,x=0,z=0,height=1.65,conserve=false){
  season=s;quality=q;visualOptions.conserve=conserve;setLighting(0);
  if(meadow)meadow.mesh.visible=false;
  updateMeadow({x,y:terrain(x,z)+height,z});
  return meadow
 }
 function fresh(s,q,x,z){
  season=s;quality=q;
  const data={geo:{instanceCount:0},clumps:meadow.clumps.clone(),axes:meadow.axes.clone()};
  plantMeadow(data,x,z,s===3?(q===2?12:8):(q===2?18:12));return data
 }
 return {packLawnLitter,terrainMaterial,prepare,frame,uniforms,fresh,samples:()=>calls}
`].join('\n'));
const {packLawnLitter,terrainMaterial,prepare,frame,uniforms,fresh,samples}=build(T,world,{createElement:()=>({})});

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

async function test(){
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
 }
 console.log('PASS curled litter and rank, warm seasons, sparse snow, stable roots and meadow buffers')
}
test().catch(e=>{console.error(e);process.exitCode=1});
