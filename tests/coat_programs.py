"""Check student material linking, walker poses and the campus cat blink.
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
  if(kind==='crowd')campusClothingLight(mat,true);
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
 indexCampusRoads();
 B.traffic={walkers:[],players:[],nearby:[]};
 buildLife(B);
 const move=ticks.at(-1),origin={x:-91.21,z:159.24,h:1.66,night:0,season:3};
 move(.75,1/30,origin);
 const crowd=scene.getObjectByName('校园日常'),results=[];
 function mask(group=stage,checkColor=false){
   renderer.render(group,lens);
   const pixels=new Uint8Array(size*size*4);
   gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   const colors=new Set(),shape=[];
   for(let i=0;i<pixels.length;i+=4){
     const r=pixels[i],g=pixels[i+1],b=pixels[i+2],visible=r!==255||g!==0||b!==255;
     shape.push(visible);
     if(checkColor&&visible&&Math.max(r,g,b)-Math.min(r,g,b)>16)
       colors.add((r>>4)*256+(g>>4)*16+(b>>4));
   }
   if(checkColor&&colors.size<8)throw Error('Student lost material colors');
   return shape;
 }
 for(const name of ['发顶','羽绒服','发型与五官']){
   const mesh=crowd.getObjectByName(name),pose=new T.Matrix4();
   if(!mesh?.count)throw Error('Missing winter fixture: '+name);
   const count=mesh.count,matrix=mesh.instanceMatrix;
   mesh.count=1;
   mesh.getMatrixAt(0,pose);
   lens.zoom=.55/pose.getMaxScaleOnAxis();lens.updateProjectionMatrix();
   lens.position.setFromMatrixPosition(pose);
   lens.position.z+=1;
   stage.add(mesh);
   const packed=mask();
   mesh.instanceMatrix=new T.InstancedBufferAttribute(new Float32Array(pose.elements),16);
   const reference=mask(),area=reference.filter(Boolean).length;
   const diff=reference.filter((on,i)=>on!==packed[i]).length;
   if(area<20||diff>area*.03||gl.getError())throw Error(name+' silhouette mismatch '+diff+'/'+area);
   results.push({name,area,diff});
   mesh.instanceMatrix=matrix;mesh.count=count;
   crowd.add(mesh);
 }
 // Use real walkers on the campus roads. The independent reference has
 // no crowd shader or packed transforms.
 const limbs=crowd.getObjectByName('近景衣袖与双腿');
 const flat=new T.MeshBasicMaterial(),pose=new T.Matrix4();
 lens.copy(new T.OrthographicCamera(-1,1,1,-1,.1,3.9));
 stage.add(crowd);
 const reference=new T.Scene();
 reference.background=stage.background;
 let t=.75;
 for(const role of [0,1]){
   move(t,1/30,origin);
   let p=B.traffic.walkers.find(a=>a.role===role);
   if(!p)throw Error('No test student with role '+role);
   for(const side of [1,-1]){
     t+=1/15;
     move(t,1/15,{...origin,x:p.x+2,z:p.z,h:p.y+1.5,season:role?1:3});
     p=B.traffic.walkers.find(a=>a.phase===p.phase&&a.role===role);
     if(!p||limbs.count!==1)throw Error('Missing moving student or limb batch');
     const yaw=p.yaw+.27;
     lens.position.set(p.x+side*2*Math.sin(yaw),p.y+.94,p.z+side*2*Math.cos(yaw));
     lens.lookAt(p.x,p.y+.94,p.z);
     // The animated sleeves and legs alone must cover the shoulders
     // and lower legs. A visible jacket must not hide a dropped draw.
     const objects=crowd.children.filter(m=>m.visible);
     for(const m of objects)m.visible=m===limbs;
     const strip=mask(),low=strip.slice(0,size*size*.31).filter(Boolean).length;
     const high=strip.slice(size*size*.52).filter(Boolean).length;
     if(low<25||high<40)throw Error('Incomplete arms or legs: '+[role,side,low,high]);
     for(const m of objects){
       m.visible=m.material===limbs.material;
       if(!m.visible)continue;
       const copy=new T.InstancedMesh(m.geometry,flat,m.count);
       copy.frustumCulled=false;
       for(let i=0;i<m.count;i++){
         m.getMatrixAt(i,pose);
         copy.setMatrixAt(i,pose);
       }
       reference.add(copy);
     }
     const actual=mask(stage,true),expected=mask(reference);
     const area=expected.filter(Boolean).length,diff=expected.filter((on,i)=>on!==actual[i]).length;
     if(area<550||diff>area*.03||gl.getError()||gl.isContextLost())
       throw Error('Student silhouette mismatch: '+[role,side,diff,area]);
     results.push({role,side,low,high,area,diff});
     for(const copy of reference.children)copy.dispose();
     reference.clear();
     for(const m of objects)m.visible=true;
   }
 }
 return results;
};
// Keep one camera aligned with the cornea as the head moves. A simple
// Y scale would drag the reflection down to the centre of the pupil.
window.testCatBlink=()=>{
 const stage=new T.Scene(),size=128,gl=renderer.getContext();
 const lens=new T.OrthographicCamera(-.04,.04,.04,-.04,.01,2);
 stage.add(new T.AmbientLight(0xffffff,Math.PI));
 season=1;setLighting(0);
 renderer.setSize(size,size);
 let move;
 buildCats({add:o=>stage.add(o),floor:()=>0,free:()=>true,tick:f=>move=f},[{x:0,z:0,kind:0,name:'orange'}]);
 function measure(t){
   move(t,0,{x:0,z:1,h:.45});
   stage.updateMatrixWorld(true);
   const eye=stage.getObjectByName('eye1');
   eye.getWorldPosition(lens.position);
   eye.getWorldQuaternion(lens.quaternion);
   lens.translateZ(1);
   renderer.render(stage,lens);
   const rgba=new Uint8Array(size*size*4);
   gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
   if(gl.getError()||gl.isContextLost())throw Error('Cat WebGL readback');
   let count=0,cy=0,dark=0;
   for(let y=32;y<98;y++)for(let x=38;x<87;x++){
     const k=(y*size+x)*4;
     if(rgba[k]<90&&rgba[k+1]<90)dark++;
     if(x<61&&y>=64&&Math.min(rgba[k],rgba[k+1],rgba[k+2])>210){count++;cy+=y}
   }
   return {count,y:cy/(count||1),dark}
 }
 const open=measure(0),half=measure(.076),last=measure(.1),shut=measure(.13);
 if(open.count<40||half.count<open.count*.7||Math.abs(open.y-half.y)>2.5||
    half.dark>=open.dark||half.dark<=shut.dark||shut.dark<80||shut.count||last.count||
    Math.abs(last.dark-shut.dark)>shut.dark*.16)
   throw Error('Blink reflection or eyelid mismatch '+JSON.stringify({open,half,last,shut}));
 return {open,half,last,shut};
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
            print('Cat blink',page.evaluate('()=>testCatBlink()'),flush=True)
            assert not errors and page.evaluate("()=>!view.getContext('webgl2').isContextLost()")
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--channel',default='msedge' if sys.platform=='win32' else 'soft',
                    help='Playwright browser channel or soft for software WebGL')
    run(ap.parse_args().channel)
