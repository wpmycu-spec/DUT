"""Validate the southwest walk and optionally export first-person comparison frames.

python -B tests/hd10_west.py --channel msedge --out ../winterstreet/verified
"""
import argparse
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view


# Heights are relative to local terrain. Clock 13.64 leaves the yield line visible.
VIEWS = {
    'gate': [-104.39, 1.667, 161.14, -90.35, 2.65, 159.81, 51],
    'tour7': [-102.66, 1.638, 155.79, -90.31, 2.414, 148.214, 49],
    'tri': [-85.824, 1.632, 138.74, -84.914, 1.29, 147.843, 56],
    'branch': [-87.037, 1.637, 151.32, -75.434, 1.649, 142.149, 57],
    'arrival': [-85.346, 1.668, 156.425, -64.552, 1.96, 152.893, 61],
    'canopy': [-88.9, 1.676, 154.02, -90.973, 1.72, 163.957, 59],
    'outside': [-90.842, 1.646, 159.163, -112.31, 2.877, 166.715, 68],
    'news': [-62.498, 1.611, 159.63, -64.264, 1.83, 167.7, 54],
    'stop': [-95.839, 1.672, 184.91, -105.373, 3.2, 204.931, 49],
    'parking': [-76.918, 1.674, 144.72, -69.715, 1.324, 139.223, 53],
    'sill': [-100.347, 1.566, 152.3, -95.923, 1.688, 149.371, 55],
}

CHECK = """(()=>{
 const snow=scene.children.filter(m=>m.name==='西南门 · 檐雪与路缘积雪');
 const report={tiles:snow.length,bytes:0,faces:0,errors:[],gateSamples:0,closestLane:Infinity};
 const test=(ok,tag,...data)=>{if(!ok)report.errors.push([tag,...data])};
 for(const m of snow){
   const g=m.geometry;
   test(m.layers.isEnabled(2),'no shadow pass');
   test(g.attributes.position.array.every(Number.isFinite),'non-finite position');
   test(g.index.array.every(i=>i<g.attributes.position.count),'bad index');
   report.faces+=g.index.count/3;
   report.bytes+=g.index.array.byteLength;
   for(const a of Object.values(g.attributes))report.bytes+=a.array.byteLength;
 }
 test(report.bytes>0&&report.bytes<=496*1024,'winter budget',report.bytes);
 const through=B.frame(-91.21,159.24,-1.349);
 const landing=arrivalFilm.landing;
 test(passable(landing.x,landing.z,.36),'arrival');
 // The two internal circuits must stay clear of the whole outbound path
 // from the turnstiles to the west crossing. The city lanes run outside.
 for(const [id,lane] of B.traffic.lanes.slice(0,2).entries()){
   for(let d=0;d<=48;d+=.5){
     const [x,z]=through.pt(0,-d),p=lane.at(lane.station(x,z));
     test(Math.hypot(x-p.x,z-p.z)>12,'vehicle at southwest entrance',id,d);
   }
 }
 for(const u of [-2.025,0,2.025])for(let i=0;i<=100;i++){
   const [x,z]=through.pt(u,3.4-.095*i);
   test(passable(x,z,.36),'turnstile',u,x,z);
   report.gateSamples++;
 }
 const spur=B.frame(-82.113,147.327,-.106);
 for(const z of [-.5,0,.5])for(let j=-40;j<=40;j++){
   const [x,v]=spur.pt(j*.12,z);
   test(passable(x,v,.36),'crossing',x,v);
   report.gateSamples++;
 }
 const cars=B.mobility.sites.filter(v=>v.tag==='书阳路西端北侧支路');
 report.parked=cars.length;
 test(cars.length===5,'cars',cars.length);
 report.docks={};
 for(const [tag,count] of [['西南门内侧',6],['西南门北侧',5]]){
   const bays=B.mobility.sites.filter(v=>v.kind==='blue'&&v.tag===tag);
   const bikes=parkedCycles.filter(b=>b.dock===tag);
   const electric=bikes.filter(b=>b.electric).length;
   report.docks[tag]={pedal:bikes.length-electric,electric};
   test(bays.length===1&&bays[0].count===count,'bike dock',tag);
   test(bikes.length===count&&bikes.every(b=>b.blue)&&electric===Math.floor(count/2),'gate fleet',tag);
 }
 for(const b of cars){
   test(!passable(b.x,b.z,.36),'missing parked collision');
   const f=B.frame(b.x,b.z,b.yaw);
   for(const u of [-2.56,2.03]){
     for(let k=-10;k<=10;k++){
       const [x,z]=f.pt(u,k*.21);
       test(passable(x,z,.36),'parked flank',x,z);
     }
   }
   for(const lane of B.traffic.lanes){
     const station=lane.station(b.x,b.z),c=Math.cos(b.yaw),s=Math.sin(b.yaw);
     for(let i=-90;i<=90;i++){
       const p=lane.at(station+i*.1),x=p.x-b.x,z=p.z-b.z;
       const dx=Math.max(0,Math.abs(x*c-z*s)-1.08),dz=Math.max(0,Math.abs(z*c+x*s)-2.27);
       report.closestLane=Math.min(report.closestLane,Math.hypot(dx,dz));
     }
   }
 }
 test(report.closestLane>3.08,'moving lane clearance');
 test(lingshuiWidth===7.86&&lingshuiLane===1.92,'two-way section');
 for(const s of [0,1,2,3,0]){
    season=s;setLighting(0);gaze(-104,1.65,161,-91,2.6,159,54);
    prepareCampusView(.016,{});
    const count=snow.filter(m=>m.visible).length;
    test(s===3?count>0:count===0,'season',s,count);
 }
 return report
})()"""


def run(args):
    out = args.out
    if out:
        out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out) as tmp, sync_playwright() as pw:
        html = Path(tmp) / 'west.html'
        private_build(html, True)
        flags = ['--disable-background-networking', '--disable-component-update']
        if not args.native:
            flags += ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        browser = (pw.chromium.launch(channel=args.channel, headless=True, args=flags)
                   if args.channel else view.launch(pw, 'high' if args.native else 'soft'))
        server, address = view.local_preview(html)
        try:
            page = browser.new_page(viewport={'width': 1152, 'height': 648})
            page.set_default_timeout(180000)
            errors = []
            page.route('**/*', lambda r: r.continue_() if r.request.url == address or r.request.url.startswith(
                ('data:', 'blob:')) else r.abort())
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text[:800]) if m.type == 'error' else None)

            def js(code):
                return page.evaluate('code=>sessionEval(code)', code)

            page.goto(address)
            page.wait_for_function("window.gameStarted||!document.querySelector('#fatal').hidden")
            assert not errors and js("finished"), errors
            js("""Object.assign(profile,{audio:false,autoQuality:false,quality:1,still:true,
               arrived:true,enrolled:true});applyQuality();dispatch('startNow');resize()""")
            report = js(CHECK)
            print(json.dumps(report, ensure_ascii=False)[:1200], flush=True)
            assert not errors, errors
            if out:
                (out / 'checks.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')
                for name in args.views.split(','):
                    key, *settings = name.split(':')
                    period, season = (settings + ['3'])[:2] if settings else ['0', '3']
                    frame = js("""(()=>{
                       const [x,y,z,u,v,w,fov]=%s,h=terrain(x,z);
                       season=%d;setLighting(%d);elapsed=13.64;window.testDraw=true;
                       gaze(x,h+y,z,u,h+v,w,fov);actualRender(.016,true);
                       const gl=renderer.getContext();gl.finish();
                       return [passable(x,z,.31),gl.isContextLost(),gl.getError(),
                           screenCanvas.toDataURL('image/jpeg',.953).split(',')[1]]
                    })()""" % (json.dumps(VIEWS[key]), int(season), int(period)))
                    assert not errors and frame[:3] == [True, False, 0], (name, errors, frame[:3])
                    image = base64.b64decode(frame[-1])
                    assert len(image) > 14000
                    (out / (name.replace(':', '-') + '.jpg')).write_bytes(image)
                    print(name, len(image), flush=True)
            assert not report['errors'], report['errors'][:8]
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--channel')
    parser.add_argument('--out', type=Path)
    parser.add_argument('--native', action='store_true')
    parser.add_argument('--views', default='gate:2,arrival:2,tri,branch,parking,tour7,news,canopy,outside,stop,sill,gate:0:1')
    run(parser.parse_args())
