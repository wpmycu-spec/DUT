"""Check fragment shader specialization against the actual assembled campus.

Run python -B tests/shader_batches.py. No frame or GPU timing is required.
"""
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view


CHECK_BATCHES = r"""(()=>{
 const faceOnly=new Set([17,20,21,22,23,24,25,26,27,28,29,32,33,37,38]);
 const nonBox=new Set([15,16,31,35]);
 const plantFinishes=new Set([8,10,13,30,31,35]);
 const roof=uniforms.uLingxiRoof.value;
 const local=new T.Matrix4().makeRotationY(-roof.w).multiply(
  new T.Matrix4().makeTranslation(-roof.x,23.297-roof.z,-roof.y));
 const curtain=new T.Box3(V3(-10.989,3.88,-5.473),V3(10.989,20.34,-5.369));
 const m=mat4(),bounds=new T.Box3();
 const count={boxes:0,closed:0,plants:0,windows:0,surfaces:0,strided:0,indexed:0};
 const table=uniforms.uFacePalette.value.image.data;
 function perInstance(attr){
  if(!attr)return false;
  if(attr.isInstancedBufferAttribute)return attr.meshPerAttribute===1;
  return attr.isInterleavedBufferAttribute&&attr.data.isInstancedInterleavedBuffer&&
    attr.data.meshPerAttribute===1&&attr.data.stride===attr.itemSize&&attr.offset===0
 }
 if(solidMat.defines.PRIMITIVE||!roof.z)throw Error('Missing full shader or Lingxi anchor');
 for(const row of savedMeshes){
  const o=row.obj,flag=o.material.defines?.PRIMITIVE;
  const g=o.geometry,bytes=g.userData.directFinish;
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
  if(!finish?.normalized||!perInstance(finish)||finish.count!==o.count||
     finish.itemSize!==4||!(finish.array instanceof Uint8Array))
   throw Error('Expected a normalized finish per instance');
  const matrix=o.instanceMatrix;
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
   if(faceOnly.has(id)||box&&nonBox.has(id))
    throw Error('Shader excludes finish '+id+' in mesh '+o.id+', instance '+i);
   if(plant&&!plantFinishes.has(id))throw Error('Unexpected plant finish '+id);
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
 return count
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
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
