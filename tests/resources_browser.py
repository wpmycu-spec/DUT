"""Measure startup heap and persistent geometry of the campus in Chromium.

Requires Playwright + Chromium. The measurement build runs all builders,
retains the spatial indexes and materials, and omits painting. Browser heap
is not total device RAM or GPU memory. No game save, no external URL.
"""
from pathlib import Path
import argparse
import json
import shutil
import sys
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view


def instrument(file):
    private_build(file, False)
    source = file.read_text(encoding='utf-8')
    hook = """window.usageLog=[];
    function mark(stage,about){
      window.usageLog.push({stage:Math.round(stage*100),about,ms:Math.round(performance.now()-start),
        heap:performance.memory?.usedJSHeapSize||0})
    }
    mark(0,"开始");
    await initWorld(async(f,what)=>{mark(f,what);"""
    assert source.count('await initWorld(async(f,what)=>{') == 1
    source = source.replace('await initWorld(async(f,what)=>{', hook)
    file.write_text(source, encoding='utf-8')


def measure(file, touch=False, rescue=False, lean=False):
    with sync_playwright() as pw:
        binary=shutil.which('chromium')
        channel='chrome' if not binary and sys.platform=='win32' and not Path(pw.chromium.executable_path).is_file() else None
        browser = pw.chromium.launch(executable_path=binary,channel=channel,
                                     args=['--disable-gpu', '--enable-precise-memory-info',
                                           '--disable-background-networking', '--disable-dev-shm-usage'])
        server, url = view.local_preview(file)
        errors = []
        try:
            w, h = (844, 390) if touch else (1280, 720)
            p = browser.new_page(viewport={'width': w,'height': h},has_touch=touch)
            cdp = p.context.new_cdp_session(p)
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.route('**/*',lambda r:r.continue_() if r.request.url.startswith((url,'data:','blob:')) else r.abort())
            # Include the tail of the last loading task, but stop before CDP
            # garbage collection and geometry hashing. Clip page parsing and
            # script setup that ran before startCampus to the same interval.
            p.add_init_script("""(()=>{
              window.startupLong=[];
              if(!PerformanceObserver.supportedEntryTypes.includes('longtask'))return;
              const add=entries=>{for(const e of entries)window.startupLong.push([e.startTime,e.duration])};
              const observer=new PerformanceObserver(l=>add(l.getEntries()));
              observer.observe({type:'longtask',buffered:true});
              window.endStartupLog=()=>{add(observer.takeRecords());observer.disconnect()}
            })()""")
            if rescue:
                p.add_init_script("sessionStorage.setItem('dut.lingshui.recover','1')")
            if lean:
                p.add_init_script("localStorage.setItem('dut.lingshui.device.1',JSON.stringify({maps:0,aa:false}))")
            p.goto(url,timeout=180000)
            p.wait_for_function("!!window.gameStarted||!document.getElementById('fatal').hidden", timeout=240000)
            assert not errors,errors
            assert p.evaluate("!!window.gameStarted"),p.locator('#fatal').text_content()
            blocks=p.evaluate("""()=>{
              window.endStartupLog?.();
              const [until,total]=sessionEval('[metrics.readyAt,metrics.startup]');
              const from=until-total;
              const gaps=window.startupLong.map(([a,n])=>Math.min(until,a+n)-Math.max(from,a)).filter(n=>n>=50);
              return {supported:!!window.endStartupLog,count:gaps.length,worst:Math.round(Math.max(0,...gaps)),
                      excess:Math.round(gaps.reduce((sum,n)=>sum+n-50,0))}
            }""")
            cdp.send('HeapProfiler.collectGarbage')
            after = cdp.send('Runtime.getHeapUsage')
            data = p.evaluate("""()=>sessionEval(`(()=>{
                const buffers=new Set();
                function mark(g){
                  buffers.add(g.index?.array?.buffer);
                  for(const a of Object.values(g.attributes))buffers.add(a.array?.buffer);
                }
                for(const a of savedMeshes){
                  if(a.obj.instanceMatrix)buffers.add(a.obj.instanceMatrix.array.buffer);
                  if(a.obj.instanceColor)buffers.add(a.obj.instanceColor.array.buffer);
                  mark(a.obj.geometry);
                  a.rounded?.forEach(mark);
                  a.tile?.levels.forEach(l=>buffers.add(l.array.buffer))
                }
                const stored=[...buffers].reduce((s,b)=>s+(b?.byteLength||0),0);
                // Logical texel storage only. The graphics driver can choose
                // additional padding or a different physical representation.
                const maps={},sources=new Set();
                function record(name,t){
                  if(!t?.image||sources.has(t.image))return;
                  sources.add(t.image);
                  let {width:w,height:h}=t.image;
                  const channels=(t.format===T.RedFormat||t.format===T.LuminanceFormat)?1:4;
                  const out=maps[name]={w,h,channels,base:w*h*channels,mipped:w*h*channels};
                  if(t.generateMipmaps)while(w>1||h>1){
                    w=Math.max(1,w>>1);h=Math.max(1,h>>1);out.mipped+=w*h*channels;
                  }
                }
                for(const [k,u] of Object.entries(uniforms))if(u.value?.isTexture)record(k,u.value);
                for(const m of savedMeshes)record('atlas',m.obj.material?.uniforms?.atlas?.value);
                const sum=key=>Object.values(maps).reduce((s,m)=>s+m[key],0);
                return {compact:thinDevice,rescue:rescueBoot,textureTier,smoothEdges,maps,textureBase:sum('base'),textureMip:sum('mipped'),
                  stored, mesh:savedMeshes.length,
                  shapeStats,ms:Math.round(metrics.startup),usage:window.usageLog,
                  trees:treeList.length,lights:glows.length,after:performance.memory?.usedJSHeapSize};
            })()`)""")
            # Compare world state down to each vertex of the collision
            # footprints. Run after memory readings so the test's temporary
            # serialization buffers never become part of the game budget.
            data['geometry']=p.evaluate("""async()=>sessionEval(`(async()=>{
              const parts={
                plants:plantMask,trees:treeList,blocked:solids.items.map(o=>o.p),
                walking:walkable.items.map(o=>[o.p,o.h,o.clearance]),
                bicycles:parkedCycles.map(c=>[c.x,c.y,c.z,c.a,c.electric]),
                portals:interacts.map(o=>[o.x,o.z,o.id]),terrain:new Uint8Array(heights.buffer)
              };
              const map={};
              for(const [key,a] of Object.entries(parts)){
                const bytes=a instanceof Uint8Array?a:new TextEncoder().encode(JSON.stringify(a));
                const stamp=await crypto.subtle.digest('SHA-256',bytes);
                map[key]={size:a.length,digest:[...new Uint8Array(stamp)].map(n=>n.toString(16).padStart(2,'0')).join('')}
              }
              return map
            })()`)""")
            data['longTasks']=blocks
            data['heapDetails']=after
            data['peak']=max(x['heap'] for x in data['usage'])
            assert data['compact']==(touch or rescue)
            assert data['rescue']==rescue
            assert data['textureTier']==(0 if rescue or lean else 1 if touch else 2)
            assert data['smoothEdges']==(not rescue and not lean)
            assert data['maps']['atlas']['channels']==data['maps']['uAO']['channels']==1
            assert data['maps']['atlas']['base']==data['shapeStats']['signTexels']
            assert data['maps']['uAO']['base']==data['shapeStats']['aoTexels']
            # Strict bounds on the known static allocations only. Garbage
            # collection, script source and JS engine caches vary by device.
            assert data['stored'] < 101*1048576
            # Require intermediate opportunities to process controls in the
            # main campus phases. Wall-clock costs are reported only.
            stages=[x['stage'] for x in data['usage']]
            assert stages==sorted(stages) and len(stages)>15 and stages[-1]>=85, stages
            assert data['textureMip'] < (60 if rescue or lean else 98 if touch else 185)*1048576
            assert data['shapeStats']['boxes']>200000 and data['mesh']>500 and data['trees']>5000
            return data
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--json',type=Path)
    ap.add_argument('--touch',action='store_true')
    ap.add_argument('--rescue',action='store_true')
    ap.add_argument('--compare',action='store_true',help='Also compare physical world across four configurations')
    args=ap.parse_args()
    with TemporaryDirectory() as tmp:
        html=Path(tmp)/'check.html'
        instrument(html)
        result=measure(html,args.touch,args.rescue)
        if args.compare:
            other={}
            for tag,touch,rescue,lean in [('desktop',False,False,False),('touch',True,False,False),
                                          ('rescue',False,True,False),('lean',False,False,True)]:
                sample=result if not lean and (touch,rescue)==(args.touch,args.rescue) else measure(html,touch,rescue,lean)
                changes=[k for k,entry in result['geometry'].items() if sample['geometry'][k]!=entry]
                assert not changes,(tag,changes,sample['geometry'],result['geometry'])
                other[tag]={k:sample[k] for k in ['stored','textureBase','textureMip','peak','after','ms','longTasks','smoothEdges','textureTier']}
                print(tag,other[tag],flush=True)
            assert other['lean']['textureMip']==other['rescue']['textureMip']
            assert other['lean']['textureMip'] < other['touch']['textureMip'] < other['desktop']['textureMip']
            result['profiles']=other
            print('PASS all four collision and scenery layouts agree', {k:v['size'] for k,v in result['geometry'].items()})
    print({k:v for k,v in result.items() if k not in ['usage','maps','geometry','profiles']})
    print('MiB at sampled checkpoints (peak, after collection, unique static buffers):',
          *[round(result[n]/1048576,2) for n in ['peak','after','stored']])
    print('Logical static map allocation in MiB (base, incl. mipmaps)',
          *[round(result[n]/1048576,2) for n in ['textureBase','textureMip']])
    if args.json:
        args.json.write_text(json.dumps(result,indent=2,ensure_ascii=False),encoding='utf-8')
