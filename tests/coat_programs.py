"""Check student material linking, then compare actual NPC draws with float poses.
Use --channel msedge on Windows to exercise ANGLE's D3D11 vertex fetch.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
import argparse
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
import build
import view

PROBE="""
window.testCoat=()=>{
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 const name=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
 const start=performance.now(),results=[];
 season=3;setLighting(2);
 const geometry=new T.BoxGeometry();
 for(const kind of ['plain','crowd','skinned']){
  const mat=kind==='skinned'?new T.MeshPhongMaterial({vertexColors:true,shininess:11,specular:0x12131a}):
   new T.MeshLambertMaterial({color:0xffffff,vertexColors:kind==='crowd'});
  if(kind==='skinned')campusClothingLight(mat);
  if(kind==='crowd')campusClothingLight(mat,true,new Float32Array(16*3));
  if(kind==='skinned')portraitFinish(mat,false);
  let actor;
  if(kind==='skinned'){
   actor=new T.SkinnedMesh(geometry,mat);
   const bone=new T.Bone();actor.add(bone);actor.bind(new T.Skeleton([bone]))
  }else{
   actor=new T.InstancedMesh(geometry,mat,1);
   actor.setColorAt(0,new T.Color(0xffffff))
  }
  const t=performance.now();
  renderer.compile(actor,camera,scene);
  const program=renderer.properties.get(mat).currentProgram.program;
  const linked=gl.getProgramParameter(program,gl.LINK_STATUS);
  results.push({kind,ms:Math.round(performance.now()-t),linked,log:gl.getProgramInfoLog(program),error:gl.getError()});
  if(!linked)break
 }
 return {name,results,elapsed:Math.round(performance.now()-start),draws:renderer.info.render.calls}
};
// Linking succeeds even when the GPU drops every packed instance. Frame
// one real winter part at a time using its CPU-decoded world position.
window.testCrowd=()=>{
 const gl=renderer.getContext(),stage=new T.Scene(),size=96;
 const lens=new T.OrthographicCamera(-.4,.4,.4,-.4,.01,4);
 stage.background=new T.Color(0xff00ff);
 stage.add(new T.AmbientLight(0xffffff,1));
 renderer.setSize(size,size);
 B.data={roads:[]};
 buildLife(B);
 ticks.at(-1)(.75,1/30,{x:-91.21,z:159.24,h:1.66,night:0,season:3});
 const crowd=scene.getObjectByName('校园日常'),results=[];
 function mask(){
   renderer.render(stage,lens);
   const pixels=new Uint8Array(size*size*4);
   gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   return Array.from({length:size*size},(_,i)=>pixels[4*i]!==255||pixels[4*i+1]!==0||pixels[4*i+2]!==255);
 }
 for(const name of ['发顶','羽绒服','发型与五官']){
   const mesh=crowd.getObjectByName(name),pose=new T.Matrix4();
   if(!mesh?.count)throw Error('Missing winter fixture: '+name);
   mesh.count=1;
   mesh.getMatrixAt(0,pose);
   lens.position.setFromMatrixPosition(pose);
   lens.position.z+=1;
   stage.add(mesh);
   const packed=mask();
   mesh.instanceMatrix=new T.InstancedBufferAttribute(new Float32Array(pose.elements),16);
   const reference=mask(),area=reference.filter(Boolean).length;
   const diff=reference.filter((on,i)=>on!==packed[i]).length;
   if(area<20||diff>area*.03||gl.getError())throw Error(name+' silhouette mismatch '+diff+'/'+area);
   results.push({name,area,diff});
   stage.remove(mesh);
 }
 return results;
};
"""

def run(channel):
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        path=Path(tmp)/'probe.html'
        build.build(True,dest=path)
        text=path.read_text(encoding='utf8')
        pos=text.index('window.onload=()=>initWorld()')
        path.write_text(text[:pos]+PROBE+'\n})();\n</script>',encoding='utf8')
        browser=(view.launch(pw, 'soft') if channel=='soft' else
                 pw.chromium.launch(channel=channel,headless=True,args=['--disable-background-networking']))
        server,url=view.local_preview(path)
        try:
            page=browser.new_page(viewport={'width':200,'height':200})
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(url)
            data=page.evaluate('()=>testCoat()')
            print(channel,browser.version,data,flush=True)
            page.wait_for_timeout(300)
            assert not errors and data['draws']==0 and len(data['results'])==3
            assert all(m['linked'] and m['error']==0 for m in data['results'])
            print('NPC silhouettes',page.evaluate('()=>testCrowd()'),flush=True)
            assert page.evaluate("()=>!view.getContext('webgl2').isContextLost()")
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--channel',default='msedge',help='Playwright browser channel or soft for software WebGL')
    run(ap.parse_args().channel)
