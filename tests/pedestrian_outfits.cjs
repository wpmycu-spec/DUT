// node tests/pedestrian_outfits.cjs
// Compare the actual merged GPU buffers to the portraits in the main cast.
'use strict';
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),{join}=require('node:path'),{gunzipSync}=require('node:zlib');
const T=require('../assets/three.min.js');
const {loadCharacters}=require('./character_fixture.cjs');

function header(key){
 const raw=gunzipSync(readFileSync(join(__dirname,'../assets/'+key+'.cast')));
 return JSON.parse(raw.subarray(8,8+raw.readUInt32LE(4)));
}
const {models,sections}=header('campus'),{styles}=header('pedestrians');
const piece=(key,part,lod)=>sections[models[key].pieces[part]][lod];
const hats=new Set(['guard','guardF','chef','baker']);
const variants={coast:'linyue',oat:'chenzhou',mint:'xiacheng',sun:'qinghe',daisy:'yuning'};
const cuts={
 guard:'linyue',graduate:'linyue',coach:'wenyu',chef:'wenyu',shirt:'chenzhou',groom:'chenzhou',
 barista:'taotao',baker:'taotao',guardF:'zhixia',bride:'zhixia',alumna:'yuning',
 coast:'jiangxu',oat:'wenyu',mint:'qinghe',sun:'xiacheng',daisy:'zhixia'
};
const overlaps=[];
function checkSeam(g,first,n,faceIndices,lod,label){
 const {position:p,skinIndex:j,skinWeight:w,paint}=g.attributes,idx=g.index.array;
 const rigid=i=>i>=first&&paint.getX(i)===1&&j.getX(i)===1&&w.getX(i)===1;
 const rim=new Set();
 for(let i=first;i<p.count;i++)if(rigid(i))rim.add(i);
 assert(rim.size>=3,label+' missing neck');
 if(lod!==0)return;
 // The inner lip has no edge to a blended vertex. Probe the actual
 // underside of the face, not a bounding box that includes the ears.
 const point=i=>new T.Vector3().fromBufferAttribute(p,i);
 const jaw=[];
 for(let i=0;i<idx.length;i+=3){
  const a=idx[i],b=idx[i+1],c=idx[i+2];
  if(i<faceIndices){
   if(paint.getX(a)===1&&paint.getX(b)===1&&paint.getX(c)===1&&Math.min(p.getY(a),p.getY(b),p.getY(c))<1.57)
    jaw.push([point(a),point(b),point(c)]);
  }else if(a>=first&&!(rigid(a)&&rigid(b)&&rigid(c))){
   rim.delete(a);rim.delete(b);rim.delete(c);
  }
 }
 assert(rim.size>=20&&rim.size<n,label+' missing hidden neck rim');
 const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,1,0)),hit=new T.Vector3();
 for(const vertex of rim){
  ray.origin.copy(point(vertex));ray.origin.y=1.1;
  let height=Infinity;
  for(const [a,b,c] of jaw)if(ray.intersectTriangle(a,b,c,false,hit))height=Math.min(height,hit.y);
  const margin=p.getY(vertex)-height;
  assert(margin>.0049&&margin<.0071,label+' uncovered or excessive overlap '+margin);
  overlaps.push(margin);
 }
}

function verify(cast){
 assert.equal(cast.list.length,13);
 assert.equal(cast.residents.length,9);
 assert.deepEqual(cast.pedestrians.slice(0,9),cast.residents);
 const extras=cast.pedestrians.slice(9);
 assert.equal(cast.pedestrians.length,25);
 assert.deepEqual(Object.fromEntries(extras.map(s=>[s.key.slice(7),s.outfit])),cuts);
 for(const c of cast.list)assert.equal(cast.forLook(c.look),c);
 let checked=0;
 for(const {key,face,outfit} of extras){
  const id=key.slice(7),s=styles[id];
  assert.equal(key,'street-'+id);
  assert.equal(face,variants[id]||id);
  assert.equal(s.face,face);
  assert.equal(s.outfit,outfit);
  assert(cast.residents.some(c=>c.key===outfit),key+' uniform in pedestrian pool');
  assert(!cast.list.some(c=>c.key===key||c.key===id));
  assert(!('look' in cast.pedestrians.find(p=>p.key===key)));
  assert.equal(cast.mortarboard(key),null);
  assert.equal(!!s.hair,hats.has(face)||id in variants);
  assert.equal(!!s.fabric,['guard','graduate','guardF','bride','sun','daisy'].includes(id),key+' fabric atlas');
  const actor=cast.actor(key),original=cast.actor(face),pattern=cast.actor(outfit);
  const body=actor.mesh.children[0],portrait=original.mesh.children[0],base=pattern.mesh.children[0];
  assert.equal(body.material.map,portrait.material.map);
  assert.equal(body.skeleton.bones.length,base.skeleton.bones.length);
  assert(!body.skeleton.getBoneByName('CapTop'));
  assert.equal(actor.eye,original.eye+s.shift);
  assert.equal(actor.face.value.w,original.face.value.w);
  if(id==='oat'){
   // The hoodie's head, hair and nod pivot descend together. A neck
   // shortened only in the portrait would shear when looking down.
   const pivot=b=>-b.skeleton.boneInverses[b.skeleton.bones.findIndex(j=>j.name==='Skull')].elements[13];
   const drop=pivot(base)-pivot(body);
   assert(drop>.010&&drop<.014,'Hoodie neck length '+drop);
   assert(Math.abs(drop-s.shorten)<1e-7);
  }else assert.equal(s.shorten,undefined);
  const shader={uniforms:{},vertexShader:'',fragmentShader:'#include <map_fragment>'};
  body.material.onBeforeCompile(shader);
  if(s.fabric)assert.equal(shader.uniforms.castFabric.value,base.material.map);
  assert.equal(shader.uniforms.castBrow.value,['coach','shirt'].includes(id)?.00355:0);
  let previous=Infinity;
  for(let lod=0;lod<4;lod++){
   for(const a of [actor,original,pattern])a.level(lod);
   const g=body.geometry,v=g.attributes,src=portrait.geometry.attributes;
   const [head,faces]=piece(face,0,lod),[hair,locks]=s.hair?.[lod]||piece(face,1,lod);
   const [n,m]=s.body[lod],first=head+hair,label=key+' LOD'+lod;
   assert.equal(g.index.count,faces+locks+m);
   assert.equal(v.position.count,first+n);
   // A neutral UV uses the white texel on the portrait atlas. Denim
   // and stitched fabric must use the garment atlas at the same time.
   if(lod===0){
    const uv=v.uv.array;
    let textured=false;
    for(let i=first;i<first+n;i++)if(uv[2*i]!==32768||uv[2*i+1]!==1638){textured=true;break}
    assert.equal(textured,!!s.fabric,key+' UV channel');
   }
   assert(g.index.count<previous,label);previous=g.index.count;
   const unchanged=s.hair?head:first;
   for(const [k,a] of Object.entries(v)){
    if(k==='position')continue;
    const count=unchanged*a.itemSize;
    assert.deepEqual(a.array.subarray(0,count),src[k].array.subarray(0,count),label+' altered portrait '+k);
   }
   for(let i=0;i<unchanged*3;i++)
    assert.equal(v.position.array[i],src.position.array[i]+(i%3===1?s.shift:0),label+' face moved');
   for(let i=0;i<faces;i++)assert.equal(g.index.array[i],portrait.geometry.index.array[i],label+' portrait index');
   const used=new Uint8Array(first+n);
   for(const i of g.index.array)used[i]=1;
   assert(used.every(Boolean),label+' unused vertices');
   for(let i=head;i<first+n;i++){
    const w=v.skinWeight.array,k=4*i;
    assert.equal(w[k]+w[k+1]+w[k+2]+w[k+3],255,label+' weights');
    const normal=v.normal;
    const length=normal.getX(i)**2+normal.getY(i)**2+normal.getZ(i)**2;
    assert(length>.97&&length<1.03,label+' normal');
   }
   checkSeam(g,first,n,faces,lod,label);
   if(!lod){
    if(id==='oat'){
     // Check the actual sleeve cap in bind space, including its slope.
     const p=v.position;
     let span=0,inner=0,outer=0;
     for(let i=first;i<p.count;i++){
      const x=Math.abs(p.getX(i)),y=p.getY(i);
      if(Math.abs(y-1.316)<.008)span=Math.max(span,x);
      if(Math.abs(x-.136)<.009)inner=Math.max(inner,y);
      if(Math.abs(x-.178)<.009)outer=Math.max(outer,y);
     }
     assert(span>.175&&span<.200&&inner-outer>.014&&inner-outer<.032,
       'Boxy shoulder or missing sleeve '+[span,inner,outer]);
    }
    // A new fit must move real fabric outside the neck. A recolour alone
    // cannot pass, even when a cut shares its entire index stream.
    const start=piece(outfit,0,lod)[0]+piece(outfit,1,lod)[0],b=base.geometry.attributes;
    let changed=0,dyed=0;
    for(let i=0;i<Math.min(n,b.position.count-start);i++){
     if(b.position.getY(i+start)>1.36)continue;
     if(Math.abs(v.position.getX(i+first)-b.position.getX(i+start))>.001)changed++;
     if(Math.abs(v.color.getX(i+first)-b.color.getX(i+start))>.04)dyed++;
    }
    assert(changed>100&&dyed>300,label+' missing tailoring '+[changed,dyed]);
   }
   checked++;
  }
  for(const a of [actor,original,pattern])a.dispose();
 }
 console.log('PASS',checked,'pedestrian meshes,',overlaps.length,'neck rim hits,',
  ...[Math.min(...overlaps),Math.max(...overlaps)].map(n=>(n*1000).toFixed(2)),'mm overlap');
}
loadCharacters().then(verify).catch(e=>{console.error(e);process.exitCode=1});
