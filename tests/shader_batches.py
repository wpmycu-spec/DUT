"""Check fragment shader specialization against the actual assembled campus.

Run python -B tests/shader_batches.py. No frame or GPU timing is required.
"""
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view


CHECK_BATCHES = r"""(()=>{
 if(new Set(Object.values(MM)).size!==Object.keys(MM).length)throw Error('Duplicate material ID');
 const faceOnly=new Set([17,20,21,22,23,24,25,26,27,28,29,32,33,37,38]);
 const nonBox=new Set([15,16,31,35]);
 const plantFinishes=new Set([8,10,13,30,31,35]);
 const roof=uniforms.uLingxiRoof.value;
 const local=new T.Matrix4().makeRotationY(-roof.w).multiply(
  new T.Matrix4().makeTranslation(-roof.x,23.297-roof.z,-roof.y));
 const curtain=new T.Box3(V3(-10.989,3.88,-5.473),V3(10.989,20.34,-5.369));
 const m=mat4(),bounds=new T.Box3();
 const count={boxes:0,closed:0,plants:0,windows:0,surfaces:0,strided:0,indexed:0,profiles:0};
 const checked=new Set(),staked=new Map(),painted=new Map();
 const key=(x,z)=>Math.fround(x)+'/'+Math.fround(z);
 for(const t of treeList){
  if(t.form==='staked')staked.set(key(t.x,t.z),{...t});
  if(t.form==='brushed')painted.set(key(t.x,t.z),t);
 }
 count.wrapped=0;count.painted=0;
 function compareRims(geo,slope){
  const sides=(geo.index.count/3+4)/4;
  const key=sides+'/'+slope;
  if(checked.has(key))return;
  checked.add(key);
  const ref=roundSolid(Math.min(1,1-slope/20),Math.min(1,1+slope/20),sides);
  if(ref.index.count!==geo.index.count||geo.index.array.some((v,i)=>v!==ref.index.array[i]))
   throw Error('Changed taper winding '+key);
  const q=V3(),n=V3(),want=V3();
  for(let i=0;i<geo.attributes.position.count;i++){
   q.fromBufferAttribute(geo.attributes.position,i);
   const r=1-Math.max(0,.1*q.y*slope);
   q.x*=r;q.z*=r;
   n.fromBufferAttribute(geo.attributes.normal,i);
   if(n.y===0){n.y=.05*slope;n.normalize()}
   if(q.distanceTo(want.fromBufferAttribute(ref.attributes.position,i))>2e-6||
      n.distanceTo(want.fromBufferAttribute(ref.attributes.normal,i))>2e-6)
    throw Error('Deformed rim or cap '+key)
  }
 }
 const fittings=new Map();
 const anchor=V3(),u=V3(),v=V3(),normal=V3();
 for(const [kind,budget] of [['lamp-frame',[1900,400,175,140]],['lamp-glass',[432,128,48,40]],['bench-iron',[584,112,32,32]]]){
  const levels=[];
  for(let i=0;i<4;i++){
   const g=geomOf(kind+(i?':'+i:'')),p=g.attributes.position,n=g.attributes.normal;
   const idx=g.index.array;
   if(p.count!==n.count||idx.length<3||idx.length>budget[i]*3)throw Error('Invalid furniture budget '+kind);
   for(let j=0;j<p.count;j++){
    if(!(abs(normal.fromBufferAttribute(n,j).length()-1)<.0001))throw Error('Invalid normal '+kind);
   }
   for(let j=0;j<idx.length;j+=3){
    anchor.fromBufferAttribute(p,idx[j]);
    u.fromBufferAttribute(p,idx[j+1]).sub(anchor);v.fromBufferAttribute(p,idx[j+2]).sub(anchor);
    u.cross(v);
    if(!(u.lengthSq()>1e-19&&u.dot(normal.fromBufferAttribute(n,idx[j]))>0))throw Error('Bad furniture face '+kind+'/'+i);
   }
   levels.push(p)
  }
  fittings.set(levels[0],{kind,levels})
 }
 const table=uniforms.uFacePalette.value.image.data;
 function perInstance(attr){
  if(!attr)return false;
  if(attr.isInstancedBufferAttribute)return attr.meshPerAttribute===1;
  return attr.isInterleavedBufferAttribute&&attr.data.isInstancedInterleavedBuffer&&
    attr.data.meshPerAttribute===1&&attr.data.stride===attr.itemSize&&attr.offset===0
 }
 if(solidMat.defines.PRIMITIVE||!roof.z)throw Error('Missing full shader or Lingxi anchor');
 const posts=new Map();
 count.posts=0;
 const frames=new Map();
 const grilles=[0,1,2].map(i=>geomOf('air-guard'+(i?':'+i:'')));
 const fans=new Map(grilles.map(g=>[g.attributes.position,grilles]));
 // The far shader paints circles in unit-box coordinates. Match each
 // physical grille to its circle on the actual campus, including narrow
 // condensers on dorm piers and both orientations of twin roof plants.
 const fitted=[],sockets=[];
 function housing(id,m){
  const size=V3().setFromMatrixScale(m);
  function vent(x,y,z,r,up=true){
   const normal=(up?V3(0,1,0):V3(0,0,1)).transformDirection(m);
   sockets.push({centre:V3(x,y,z).applyMatrix4(m),normal,r})
  }
  if(id===MM.airLeft||id===MM.airRight)
   vent(id===MM.airLeft?-.109:.109,0,.5,Math.min(.402*size.y,.246*size.x),false);
  else if(id===MM.ventRoof)vent(0,.5,0,.392*Math.min(size.x,size.z));
  else for(const side of [-1,1]){
   if(id===MM.ventPair)vent(.226*side,.5,0,.157*size.x);
   else vent(0,.5,.218*side,.156*size.z)
  }
 }
 count.inlets=0;count.cases=0;count.twin=0;count.goals=0;
 for(const [key,g] of shapeBank)if(key.startsWith('goal-')&&!key.includes(':')){
  const bands=[g,geomOf(key+':1'),geomOf(key+':2'),geomOf(key+':3')];
  for(const level of bands)frames.set(level.attributes.position,bands)
 }
 for(const style of Object.keys(streetHeads)){
  const bands=[0,1,2,3].map(i=>geomOf('lamp-road-'+style+(i?':'+i:'')));
  for(const g of bands)posts.set(g.attributes.position,bands)
 }
 for(const row of savedMeshes){
  const o=row.obj,flag=o.material.defines?.PRIMITIVE;
  const g=o.geometry,bytes=g.userData.directFinish;
  if(g.attributes.wood){
   for(let j=0;j<o.count;j++){
    o.getMatrixAt(j,m);
    const id=key(m.elements[12],m.elements[14]),t=staked.get(id);
    if(painted.delete(id)){
     if(round(255*g.attributes.wood.getW(j))>>4!==12)throw Error('Missing limewash');
     count.painted++
    }
    if(t){
     if(m.elements[4]||m.elements[6]||t.h<4.1||t.h>7.2)throw Error('Unsupported braced trunk');
     t.verified=true
    }
   }
  }
  const item=fittings.get(g.attributes.position);
  if(item){
   if(row.rounded?.length!==4||!row.fittings||row.rounded.some((part,i)=>
       part.attributes.position!==item.levels[i]||part.attributes.finish!==g.attributes.finish))
    throw Error('Furniture changed shared buffers '+item.kind);
   count[item.kind]=(count[item.kind]||0)+o.count
  }
  if(bytes){
   const attr=g.attributes.finish;
   if(g.userData.borrowable||o.isInstancedMesh||attr.itemSize!==1||attr.normalized||
      !(attr.array instanceof Uint16Array)||attr.count*4!==bytes.length)throw Error('Invalid static finish');
   for(let i=0;i<attr.count;i++){
    const at=4*(attr.array[i]-2);
    for(let j=0;j<4;j++)if(bytes[4*i+j]!==table[at+j])throw Error('Changed finish or material');
   }
   count.indexed+=attr.count
  }
  const box=o.material===viewBoxMaterial,closed=o.material===closedMaterial||o.material===reflectedPrimitive;
  const plant=o.material===plantMaterial;
  if(!flag&&!box&&!closed&&!plant)continue;
  if(!(plant||box||closed)||plant!==!!o.material.defines.PLANT_BATCH)
   throw Error('Unexpected plant shader or unrecognised primitive');
  if(plant&&(row.x>4000||o.material.side!==T.DoubleSide))
   throw Error('Plant clumps must be outdoors and visible from both sides');
  if(!flag||!o.isInstancedMesh||box!==!!o.material.defines.BOX_VIEW)
   throw Error('Unexpected PRIMITIVE or BOX_VIEW assignment');
  const finish=o.geometry.getAttribute('finish');
  const goal=frames.get(g.attributes.position),inlet=fans.get(g.attributes.position);
  const fixture=goal||inlet||posts.get(g.attributes.position);
  if(fixture){
   // The parts of each fixture share index and colour streams between
   // placements. Only the affine transform should advance per instance.
   const sizeOK=inlet?row.intake>.154&&row.intake<.7:
    (goal||row.rooted)&&row.curveScale===(goal?4.64:4.05);
   if(!closed||!sizeOK||row.rounded?.length!==fixture.length||
      !perInstance(o.instanceMatrix)||o.count!==o.instanceMatrix.count)
    throw Error('Bad fitting instance band');
   for(const [i,part] of row.rounded.entries()){
    const tint=part.attributes.finish,ref=fixture[i];
    if(part!==ref||tint!==ref.attributes.finish||perInstance(tint)||!tint.normalized||tint.itemSize!==4||
       tint.count!==part.attributes.position.count||!(tint.array instanceof Uint8Array)||
       part.index!==ref.index||part.attributes.uv!==ref.attributes.uv)
     throw Error('Fitting finish not aligned to mesh');
    const ids=new Set();
    for(let j=3;j<tint.array.length;j+=4)ids.add(tint.array[j]);
    if(goal||inlet){
     if(ids.size!==1||!ids.has(MM.metal))throw Error('Invalid fitting coating')
    }else if(ids.size!==2||!ids.has(MM.lit)||!ids.has(MM.metal))throw Error('Inconsistent luminaire')
   }
   if(inlet)for(let j=0;j<o.count;j++){
    o.getMatrixAt(j,m);
    const r=m.getMaxScaleOnAxis();
    if(r<.154||r>row.intake+.000001)throw Error('Fan outside detail band');
    fitted.push({centre:V3().setFromMatrixPosition(m),normal:V3(0,0,1).transformDirection(m),r})
   }
   count[goal?'goals':inlet?'inlets':'posts']+=o.count;
   continue
  }
  if(!finish?.normalized||!perInstance(finish)||finish.count!==o.count||
     finish.itemSize!==4||!(finish.array instanceof Uint8Array))
   throw Error('Expected a normalized finish per instance');
  const matrix=o.instanceMatrix;
  const profile=g.attributes.taper;
  if(profile){
   if(!closed||!o.material.defines.PROFILE||profile.itemSize!==1||!perInstance(profile)||
      profile.count!==o.count||profile.normalized||!(profile.array instanceof Int8Array)||
      matrix.isInterleavedBufferAttribute||row.rounded?.length!==4)
    throw Error('Taper and transform streams out of sync');
   for(const level of row.rounded){
    if(level.attributes.taper!==profile||level.attributes.finish!==finish)throw Error('Missing taper level');
    for(const value of new Set(profile.array))compareRims(level,value)
   }
   count.profiles+=o.count
  }
  if(!perInstance(matrix)||matrix.count!==o.count||![12,16].includes(matrix.itemSize)||
     !(matrix.array instanceof Float32Array)||!!matrix.isInterleavedBufferAttribute!==!!finish.isInterleavedBufferAttribute)
   throw Error('Instance matrix and finish must agree');
  if(finish.isInterleavedBufferAttribute){
   if(o.userData.borrowable||row.rounded?.some(g=>g.attributes.finish!==finish))
    throw Error('Stale or movable instance view');
   count.strided+=o.count
  }
  let road=false;
  for(let i=0;i<o.count;i++){
   const id=round(255*finish.getW(i));
   if(id===MM.wrap){
    o.getMatrixAt(i,m);
    const t=staked.get(key(m.elements[12],m.elements[14]));
    if(!t||t.guard||!row.rooted||Math.abs(t.y-m.elements[13])>.0001||
       !o.material.defines.PROFILE||row.rounded?.length!==4)throw Error('Unmatched wrapping');
    t.guard=true;count.wrapped++
   }
   if(faceOnly.has(id)||box&&nonBox.has(id))
    throw Error('Shader excludes finish '+id+' in mesh '+o.id+', instance '+i);
   if(plant&&!plantFinishes.has(id))throw Error('Unexpected plant finish '+id);
   if(id>=MM.airLeft&&id<=MM.ventTandem){
    o.getMatrixAt(i,m);housing(id,m);count.cases++
   }
   if(id===MM.ventPair||id===MM.ventTandem)count.twin++;
   count[box?'boxes':plant?'plants':'closed']++;
   if(id===10){road=true;count.surfaces++}
   if(id!==5)continue;
   count.windows++;
   // Only polygon panes may enter the continuous reading-room shader.
   o.getMatrixAt(i,m);m.premultiply(o.matrixWorld).premultiply(local);
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
   bounds.copy(o.geometry.boundingBox).applyMatrix4(m);
   if(bounds.intersectsBox(curtain))throw Error('Instanced pane in Lingxi curtain');
  }
  if(road)for(const geometry of row.rounded||[o.geometry]){
   const uv=geometry.getAttribute('uv');
   if(!uv&&plant)continue;
   for(let i=0;i<uv.count;i++){
    if(uv.getY(i)>9.5||uv.getX(i)>240&&uv.getY(i)<1)
     throw Error('Bridge or reed UV in primitive '+o.id);
   }
  }
 }
 // A material switches only at the snow boundary. A different time
 // on the same date must not start another program compilation.
 const saved=[season,period,sunSlot];
 try{
  for(const s of [3,0,1,2,3]){
   season=s;setLighting(2);
   if(!!terrainMaterial.defines.WINTER_GROUND!==(season===3))
    throw Error('Ground shader does not match season '+s);
   const v=terrainMaterial.version;
   setLighting(3);
   if(terrainMaterial.version!==v)throw Error('Unnecessary lighting recompile');
  }
 }finally{
  season=saved[0];setLighting(saved[1],saved[2])
 }
 if(painted.size||count.painted<300||count.wrapped<22||[...staked.values()].some(t=>!t.guard||!t.verified))
  throw Error('Uncovered stems '+JSON.stringify([count.painted,painted.size,count.wrapped,staked.size]));
 for(const {kind} of fittings.values())if(!count[kind])throw Error('Missing '+kind);
 if(count.goals!==30)throw Error('Goal frames missing');
 if(count.cases!==5767||count.twin!==325||count.inlets!==count.cases+count.twin)
  throw Error('Incomplete coolers '+JSON.stringify(count));
 // Limit the search to one millimetre in X. A rotated instance's packed
 // translation can differ from a point on the housing by one float ULP.
 const byX=(a,b)=>a.centre.x-b.centre.x;
 fitted.sort(byX);sockets.sort(byX);
 let lo=0;
 for(const {centre,normal,r} of sockets){
  while(lo<fitted.length&&fitted[lo].centre.x<centre.x-.001)lo++;
  let match=false;
  for(let i=lo;i<fitted.length&&fitted[i].centre.x<=centre.x+.001;i++){
   const v=fitted[i];
   if(!v.used&&Math.abs(v.r-r)<.000001&&v.centre.distanceTo(centre)<.0003&&
      v.normal.distanceTo(normal)<.00001){match=true;v.used=true;break}
  }
  if(!match)throw Error('Unmatched grille at '+centre.toArray())
 }
 if(fitted.some(v=>!v.used))throw Error('Orphaned grille');
 return count
})()"""


CHECK_BLOSSOMS = r"""(()=>{
 // Both sprays should retain the shared forks. A cup at the end of a
 // magnolia branch must not be stamped onto the cherry's young leaves.
 const canvas=uniforms.uLeaves.value.image,g=canvas.getContext('2d');
 const w=canvas.width/3;
 if(!Number.isInteger(w)||canvas.height!==3*w)throw Error('Incomplete seasonal atlas');
 const cherry=g.getImageData(w,w,w,w).data,cup=g.getImageData(2*w,2*w,w,w).data;
 let cherryOnly=0,cupOnly=0,wood=0,leaf=0,petal=0;
 for(let i=0;i<cherry.length;i+=4){
  if(cup[i+3]>224&&cherry[i+3]<16&&cup[i+2]>224)cupOnly++;
  if(cherry[i+3]<=224)continue;
  if(cup[i+3]<16)cherryOnly++;
  if(cup[i+3]>224&&cherry[i+2]<48&&cup[i+2]<48)wood++;
  if(cherry[i+2]>90&&cherry[i+2]<100)leaf++;
  if(cherry[i+2]>224)petal++;
 }
 const n=w*w,result={cherryOnly,cupOnly,wood,leaf,petal};
 if(cherryOnly<n*.06||cupOnly<n*.002||wood<n*.002||leaf<n*.02||petal<n*.09)
  throw Error('Missing or shared spring silhouettes '+JSON.stringify(result));
 return result
})()"""


CHECK_ATLAS = r"""(async()=>{
 // The two painters must agree even when the atlas contains local
 // outlines, vertical glyphs, rotated nameplates and duplicate signs.
 const atlas=savedMeshes.find(({obj})=>obj.geometry.attributes.inkColor).obj.material.uniforms.atlas.value.image;
 const ref=await paintSignMask(layoutSigns());
 if(ref.length!==atlas.data.length||ref.some((v,i)=>atlas.data[i]!==v))
  throw Error('The installed sign mask differs from the single-threaded painter');
 const native=window.Worker;
 try{
  const job=warmSigns();
  if(!job)return {texels:ref.length,parallel:false};
  const mask=await job.ready;
  if(!mask||ref.length!==mask.length||ref.some((v,i)=>mask[i]!==v))
   throw Error('Worker lost sign coverage');
  window.Worker=class{constructor(){throw new DOMException('Restricted host','SecurityError')}};
  if(await warmSigns().ready!==null)throw Error('Expected a main-thread fallback');
  return {texels:ref.length,parallel:true}
 }finally{window.Worker=native}
})()"""


def main():
    with TemporaryDirectory() as folder, sync_playwright() as p:
        page_file = Path(folder) / 'batches.html'
        private_build(page_file, False)
        # Keep the raw finish only in this temporary page.
        source = page_file.read_text(encoding='utf-8')
        hook = 'const source=g.attributes.finish.array;'
        assert source.count(hook) == 1
        page_file.write_text(source.replace(hook, hook + 'g.userData.directFinish=source;'), encoding='utf-8')
        server, url = view.local_preview(page_file)
        browser = view.launch(p, 'soft')
        try:
            page = browser.new_page()
            page.goto(url, timeout=120000)
            page.wait_for_function("window.sessionEval && sessionEval('finished') || !fatal.hidden",
                                   timeout=150000)
            counts = page.evaluate('s=>sessionEval(s)', CHECK_BATCHES)
            assert all(counts.values()), counts
            print('PRIMITIVE shader coverage', counts)
            print('SPRING branch coverage', page.evaluate('s=>sessionEval(s)', CHECK_BLOSSOMS))
            print('SIGN atlas coverage', page.evaluate('s=>sessionEval(s)', CHECK_ATLAS))
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
