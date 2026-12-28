"""Compile only the two student materials in the browser's chosen WebGL 2 backend.
No campus construction or draw call. Prevent regressions at program link time.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
import argparse
from playwright.sync_api import sync_playwright

sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'tools'))
import build

PROBE="""
window.testCoat=()=>{
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
 const name=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
 const start=performance.now(),results=[];
 season=3;setLighting(2);
 const geometry=new T.BoxGeometry();
 for(const kind of ['plain','crowd','skinned']){
  const mat=kind==='skinned'?new T.MeshPhongMaterial({vertexColors:true,shininess:11,specular:0x12131a}):
   new T.MeshLambertMaterial({color:0xffffff});
  if(kind!=='plain')campusClothingLight(mat);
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
"""

def run(channel):
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        path=Path(tmp)/'probe.html'
        build.build(True,dest=path)
        text=path.read_text(encoding='utf8')
        pos=text.index('window.onload=()=>initWorld()')
        path.write_text(text[:pos]+PROBE+'\n})();\n</script>',encoding='utf8')
        browser=pw.chromium.launch(channel=channel,headless=True,args=['--disable-background-networking'])
        try:
            page=browser.new_page(viewport={'width':200,'height':200})
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(path.as_uri())
            data=page.evaluate('()=>testCoat()')
            print(channel,browser.version,data,flush=True)
            page.wait_for_timeout(300)
            assert not errors and data['draws']==0 and len(data['results'])==3
            assert all(m['linked'] and m['error']==0 for m in data['results'])
            assert page.evaluate("()=>!view.getContext('webgl2').isContextLost()")
        finally:browser.close()
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--channel',default='msedge')
    run(ap.parse_args().channel)
