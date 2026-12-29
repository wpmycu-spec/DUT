"""Repeated teleport, indoor scene and resource lifetime regression.

python -B tests/endurance_browser.py [--cycles 6] [--touch] [--json path]
python -B tests/endurance_browser.py --webgl --touch --cycles 3
python -B tests/endurance_browser.py --native-hd --channel msedge --cycles 8

Local, offline, private build. The fast version runs the full simulation and
scene graph, including the room texture cache, but does not draw with WebGL.
The slower option additionally paints a selection of real indoor and outdoor
frames per pass. Neither clock nor driver timing is a player FPS benchmark.
"""
from __future__ import annotations
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view

INSTALL = r"""(()=>{
  Object.assign(profile,{audio:false,showTips:false,showLandmarks:false,autoQuality:false,statsView:false,
     enrolled:true,still:true,name:'校园巡查',frames:0,quality:0,scale:.75,meadows:false,shadows:false,reflections:false});
  if(window.fullHD)Object.assign(profile,{quality:2,scale:1,shadows:true,reflections:true,meadows:true,lens:true});
  const gl=window.gpuMode?renderer.getContext():null;
  const state=window.walkChecks={visible:0,draws:0,travelled:0,entered:0,changed:0,frames:0,shown:0};
  if(!gl){
   const transform=new T.Matrix4(),frustum=new T.Frustum();
   renderer.setRenderTarget=()=>{};
   renderer.render=(root,cam)=>{
     root.updateMatrixWorld();
     if(cam.parent===null)cam.updateMatrixWorld();
     frustum.setFromProjectionMatrix(transform.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
     let visible=0;
     root.traverseVisible(obj=>{
       if(obj.isMesh&&(!obj.frustumCulled||frustum.intersectsObject(obj)))visible++;
     });
     state.visible=Math.max(visible,state.visible);state.draws++;
     if(visible<2)throw Error('empty scene graph');
   }
  }
  joinCampus=false;applyQuality();dispatch('skipIntro');
  const canvas=makeCanvas(30,18),ctx=canvas.getContext('2d',{willReadFrequently:true});
  function step(draw=false){
    window.testDraw=!gl||window.fullHD||draw;
    try{
      tickTest(1,34);state.frames++;
      if(!Number.isFinite(camera.position.lengthSq()+walker.x+walker.y+walker.z+walker.yaw))throw Error('nonfinite after travel');
      if(!dom('fatal').hidden||metrics.contextLost||activeScene!=='walk')throw Error('interrupted');
      if(window.testDraw&&gl){
        ctx.drawImage(screenCanvas,0,0,30,18);
        const n=new Set(new Uint32Array(ctx.getImageData(0,0,30,18).data.buffer)).size;
        if(gl.isContextLost()||gl.getError()!==0||n<16)throw Error('broken frame at '+indoor+' '+n);
        state.shown++;
      }
    }finally{window.testDraw=false}
  }
  const paint=new Set(['west','bridge','main','lake','bo']);
  window.stressStop=(idx,k)=>{
    const s=STOPS[idx];
    if(idx%6===0){
     season=(idx/6+k)%4;setLighting(window.fullHD?(idx/6+Math.floor(k/4))%4:(idx/6+k)%4);
     if(!gl){
       Object.assign(profile,{quality:(idx/6+k)%3,shadows:idx%12===0,reflections:idx%12!==0,meadows:idx%18===0});
       applyQuality()
     }
     state.changed++;
    }
    dispatch('teleport',s.id);state.travelled++;
    if(indoor||panelKey||!passable(walker.x,walker.z,.28))throw Error('blocked '+s.id);
    step(paint.has(s.id));
    if(idx%5===0){
      dispatch('angle');dispatch('bike');step();
      pressed.add('KeyW');for(let j=0;j<4;j++)step();pressed.clear();
      if(walker.bike)dispatch('bike');
      dispatch('fly');hopUp();step();
      if(walker.fly||walker.flyReady)dispatch('fly');
      dispatch('angle');
    }
    if(Object.hasOwn(doorDest,s.id)){
      dispatch('mapDoor',s.id);
      if(indoor!==doorDest[s.id]||!passable(walker.x,walker.z,.28))throw Error('bad entry '+s.id);
      state.entered++;step(['bo','lab','xibed','one'].includes(s.id));step();
      // The map enters the hillside dining hall on the first floor.
      // Reach the three remaining interiors through its stair landings.
      if(s.id==='five'){
        for(const to of ['fivebase','five','five2','five3','five2','five']){
          const link=rooms[indoor].stairs.find(l=>l.to===to);
          if(!link)throw Error('missing stair to '+to);
          enterRoom(link.to,'five');
          if(indoor!==to||!passable(walker.x,walker.z,.28))throw Error('bad landing '+to);
          step();
        }
      }
      dispatch('exit');
      if(indoor||!passable(walker.x,walker.z,.28))throw Error('cannot leave '+s.id);
      step();
    }
    if(idx%8===0){
      dispatch('map');step();
      dispatch('settings');step();dispatch('close');step()
    }
  };
  window.summaryRun=()=>{
    const all=new Set(),materials=new Set(),maps=new Set();
    const mark=obj=>{
      if(all.has(obj))return;
      all.add(obj);
      const m=obj.material;
      if(m){materials.add(m);if(m.map?.isTexture)maps.add(m.map)}
    };
    scene.traverse(mark);for(const a of savedMeshes)mark(a.obj);
    return {...state,objects:all.size,materials:materials.size,maps:maps.size,
      registered:ticks.length,at:profile.visits.length,inside:profile.rooms.length,
      rooms:Object.keys(rooms).length,stops:STOPS.length,doors:Object.keys(doorDest).length,
      programs:renderer.info.programs?.length||0,geo:renderer.info.memory?.geometries||0,
      textures:renderer.info.memory?.textures||0,dom:document.querySelectorAll('*').length}
  };
  return STOPS.length
})()"""


def run(opt):
    with TemporaryDirectory() as temp, sync_playwright() as pw:
        file=Path(temp)/'stress.html'
        private_build(file,opt.webgl)
        server,url=view.local_preview(file)
        browser=(pw.chromium.launch(channel=opt.channel, headless=True,
            args=['--disable-background-networking','--disable-component-update'])
            if opt.native_hd else view.launch(pw,'soft' if opt.webgl else 'cpu'))
        failures=[]
        try:
            size=(640,390) if opt.touch else (1920,1080) if opt.native_hd else (816,472)
            p=browser.new_page(viewport=dict(zip(['width','height'],size)),has_touch=opt.touch)
            p.set_default_timeout(240000)
            p.on('pageerror',lambda exc:failures.append(str(exc)))
            p.on('console',lambda m:failures.append(m.text[:380]) if m.type=='error' else None)
            p.route('**/*',lambda r:r.continue_() if r.request.url.startswith((url,'data:','blob:')) else r.abort())
            p.goto(url)
            p.wait_for_function("!!window.gameStarted||!document.getElementById('fatal').hidden")
            assert not failures,failures
            cdp=p.context.new_cdp_session(p)
            p.evaluate('gpu=>window.gpuMode=gpu',opt.webgl)
            if opt.native_hd:
                print('FULL HD',opt.channel,browser.version,p.evaluate('''()=>{
                  window.fullHD=true;
                  const gl=view.getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
                  return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
                }'''),flush=True)
            n=p.evaluate('source=>window.sessionEval(source)',INSTALL)
            readings=[]
            for k in range(opt.cycles):
                for i in range(0,n,3):
                    p.evaluate('([i,n,k])=>{for(let j=i;j<Math.min(i+3,n);j++)stressStop(j,k)}',[i,n,k])
                    assert not failures,failures
                # Wait for scheduled removals of transient toast DOM.
                p.wait_for_function("!document.getElementById('messages').children.length")
                cdp.send('HeapProfiler.collectGarbage')
                h=cdp.send('Runtime.getHeapUsage')
                counts=cdp.send('Memory.getDOMCounters')
                row=p.evaluate('summaryRun()')
                row.update(heapMiB=round((h['usedSize']+h.get('backingStorageSize',0))/1048576,2),
                           listeners=counts['jsEventListeners'],nodes=counts['nodes'])
                assert row['at']==n and row['inside']==row['rooms'],row
                assert row['entered']==row['doors']*(k+1)
                assert not opt.webgl or row['shown']>=9*(k+1)
                if opt.native_hd:
                    assert row['shown']==row['frames'],row
                readings.append(row)
                print(k+1,row,flush=True)
                if opt.json:
                    opt.json.write_text(json.dumps(readings,indent=2),encoding='utf-8')
            # Allow for the first-visit shader and metadata cache, then
            # compare stable pass boundaries with the same final interior.
            base,last=readings[1],readings[-1]
            for name,slack in [('objects',100),('materials',40),('registered',0),('listeners',38),
                               ('programs',6),('geo',250),('textures',10),('heapMiB',22)]:
                assert last[name]<=base[name]+slack,(name,base,last)
            print('PASS',opt.cycles,'cycles','native HD' if opt.native_hd else 'WebGL sampled' if opt.webgl else 'CPU simulation')
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--cycles',type=int,default=5)
    ap.add_argument('--touch',action='store_true')
    ap.add_argument('--webgl',action='store_true')
    ap.add_argument('--native-hd',action='store_true',help='Check every step with the full scene and native browser GPU')
    ap.add_argument('--channel',default='msedge')
    ap.add_argument('--json',type=Path)
    args=ap.parse_args()
    if args.native_hd:args.webgl=True
    if args.cycles<3:
        ap.error('Use at least three passes')
    run(args)
