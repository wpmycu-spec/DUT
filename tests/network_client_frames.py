"""Client frame probe with a temporary loopback world and real SSE participants.

python -B tests/network_client_frames.py --touch --clients 24 --seconds 3
python -B tests/network_client_frames.py --cast --clients 49 --packed --webgl --output /path/to/review

Frame times cover the real client update, avatars, labels and 2D maps, without
3D painting. Gaps include the time outside sceneStep, including SSE handling.
Collect reference timings without --webgl. Optional WebGL frames check real
geometry separately and their software compositor may slow surrounding frames.
Results depend on the machine. Check work counts, coverage and slow frames
alongside timings. No external services, accounts or existing saves are used.
"""
from concurrent.futures import ThreadPoolExecutor
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import json
import math
import threading
import time

from network_world import Student, room, server
from session_browser import private_build, sync_playwright, view


DRIVER = """
(()=>{
 const m=window.frameProbe={frames:[],mode:'',motion:0},x=walker.x,yaw=walker.yaw;
 function measure(k,f){
  return function(...args){
   const start=performance.now(),value=f.apply(this,args);
   m[k]+=performance.now()-start;return value
  }
 }
 avatars.update=measure('avatars',avatars.update);
 refreshTags=measure('tags',refreshTags);
 paintMini=measure('radar',paintMini);
 const draw=mapDraw;
 mapDraw=(...args)=>{m.maps++;return draw(...args)};
 m.start=(mode,expected)=>{
  m.frames=[];m.mode=mode;m.at=m.prev=performance.now();m.motion=m.rows=m.maps=0;
  m.expected=expected;m.ready=null;m.pending=new Map();
  if(['turn','move','walk'].includes(mode))for(const p of net.peers())m.pending.set(p.id,[p.x,p.z])
 };
 m.finish=()=>{
  const end=performance.now(),point=new T.Vector3();
  let actors=0,inView=0;
  for(const p of net.peers()){
   const top=avatars.top(p.id);
   if(!avatars.actor(p.id)?.visible||!Number.isFinite(top))continue;
   actors++;
   point.set(p.x,(top+p.y)/2,p.z).project(camera);
   if(Math.abs(point.x)<=1&&Math.abs(point.y)<=1&&Math.abs(point.z)<=1)inView++
  }
  const visible=document.querySelectorAll('#overhead button:not([hidden])').length;
  const {frames,motion,rows,maps,ready}=m;
  const data={frames,motion,rows,maps,ready,actors,inView,visible,elapsed:end-m.at,tail:end-m.prev,pending:m.pending.size};
  m.start('');return data
 };
 function frame(t){
  if(m.stop)return;
  const start=performance.now(),s=(t-m.at)*.003;
  walker.yaw=yaw+(m.mode==='turn'?Math.sin(s)*.42:0);
  walker.x=x+(m.mode==='walk'?Math.sin(s)*1.3:0);
  m.avatars=m.tags=m.radar=0;
  sceneStep(t);
  if(metrics.prev===t&&m.mode){
   const peers=net.peers();
   const done=performance.now();
   m.frames.push([done-start,start-m.prev,m.avatars,m.tags,m.radar,
      peers.length,tagList.length,radarDots.length/3]);
   m.prev=start;
   if(m.ready===null&&peers.length===m.expected&&peers.every(p=>avatars.actor(p.id)?.visible))m.ready=done-m.at;
   if(m.pending.size)for(const p of peers){
    const old=m.pending.get(p.id);
    if(old&&(Math.abs(old[0]-p.x)>.02||Math.abs(old[1]-p.z)>.02))m.pending.delete(p.id)
   }
  }
  requestAnimationFrame(frame)
 }
 m.start('');
 requestAnimationFrame(frame)
})()
"""


def report(name, data):
    rows = data["frames"]
    assert rows, name
    work, gap, avatars, tags, radar, peers, labels, dots = map(sorted, zip(*rows))
    # Include blocking work before the first frame and after the last one.
    gap = sorted([*gap, data["tail"]])

    def percentile(values, fraction):
        return round(values[math.ceil(len(values)*fraction)-1], 2)

    return dict(phase=name, frames=len(rows), elapsed_ms=round(data["elapsed"], 1),
                ready_ms=round(data["ready"], 1) if data["ready"] is not None else None,
                cpu_ms=[percentile(work, p) for p in (.5, .95, 1)],
                gap95_ms=percentile(gap, .95), gap_max_ms=round(max(gap), 2), over25=sum(t > 25 for t in gap),
                actor_ms=[percentile(avatars, p) for p in (.5, .95)],
                actor_peak_ms=round(max(avatars), 2),
                label95_ms=percentile(tags, .95), radar95_ms=percentile(radar, .95),
                ground_draws=data["maps"], motion_packets=data["motion"], motion_rows=data["rows"],
                min_peers=min(peers), peers=max(peers), actors=data["actors"], in_view=data["inView"],
                tags=max(labels), visible_names=data["visible"], dots=max(dots))


def run(page, host, args):
    errors, peers, samples, streams = [], [], [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: streams.append(True) if r.url.startswith(host.url+"events?") else None)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith((host.url, "data:", "blob:")) else r.abort())
    page.goto(host.url, timeout=180000)
    page.wait_for_function("window.gameStarted||!document.getElementById('fatal').hidden", timeout=240000)

    def js(code):
        return page.evaluate("code=>sessionEval(code)", code)

    assert js("window.gameStarted&&net.worldAvailable()"), errors
    if args.packed:
        js("localStorage.setItem('dut.community.motion.v1','1')")
    js("""joinCampus=false;
      Object.assign(profile,{audio:false,autoQuality:false,frames:60,enrolled:true,arrived:true,
                    showTips:false,showLandmarks:false,name:'凌水测试'});
      applyQuality();paintEntry();arrive(false);dispatch('teleport','main');walker.pitch=.01;
      tickTest(4);updateHUD(true);dom('messages').replaceChildren()""")
    camera = js("[walker.x,walker.z,walker.yaw,quality,innerWidth,innerHeight]")
    print("Camera x, z, yaw, quality, viewport", camera)
    positions = js("""Array.from({length:%d},(_,i)=>{
       const d=i<3?6.4:9+Math.floor((i-3)/7)*4.3,r=i<3?(i-1)*2.1:((i-3)%%7-3)*1.96;
       const x=walker.x+Math.sin(walker.yaw)*d+Math.cos(walker.yaw)*r;
       const z=walker.z-Math.cos(walker.yaw)*d+Math.sin(walker.yaw)*r;
       return [x,floorAt(x,z),z,walker.yaw]
    })""" % args.clients)
    looks = js("CampusCast.list.map(c=>c.look)") if args.cast else []
    js(DRIVER)

    def draw(label):
        if not args.webgl:
            return
        # Static clients also send a heartbeat during long software draws.
        with sender(moving=False):
            draw_frame(label)

    def draw_frame(label):
        result = js("""(async()=>{
          const gl=renderer.getContext(),start=performance.now();
          window.testDraw=true;
          try{fitBackBuffer();renderWalk(.016,true)}finally{window.testDraw=false}
          // Record the submitted view synchronously. Simulation frames keep
          // running during the fence wait and release the instance slices.
          const groups=avatars.root.children.filter(o=>o.isInstancedMesh&&o.visible&&o.material.userData.campusCast);
          const submitted={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
            groups:groups.length,batched:groups.reduce((n,o)=>n+o.count,0)};
          // Allow the live stream to make progress during long software GPU work.
          if(gl.fenceSync){
           const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
           gl.flush();
           try{
            while(gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED){
             if(performance.now()-start>180000)throw Error('software GPU timeout');
             await new Promise(r=>setTimeout(r,50))
            }
           }finally{gl.deleteSync(fence)}
          }
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
          return {...submitted,ms:Math.round(performance.now()-start),lost:gl.isContextLost()}
        })()""")
        assert not result["lost"] and result["calls"] and result["triangles"], result
        print("Software GL", label, result, flush=True)
        if args.output and label != "warm":
            page.screenshot(path=args.output/(label+".png"), timeout=180000)

    def phase(label, action=None, seconds=None, mode="steady", expected=None):
        n = len(peers) if expected is None else expected
        page.evaluate("a=>frameProbe.start(...a)", [mode, n])
        if action:
            action()
        page.wait_for_timeout(1000*(seconds or args.seconds))
        if action:
            page.wait_for_function("frameProbe.ready!==null", timeout=30000)
        data = page.evaluate("frameProbe.finish()")
        sample = report(label, data)
        print(json.dumps(sample), flush=True)
        samples.append(sample)
        assert sample["actors"] == n and not data["pending"], sample
        if not action:
            assert sample["min_peers"] == sample["peers"] == n, sample
        assert not errors, errors
        return sample

    latest = [None]*args.clients

    def pose(i, k=0):
        x, y, z, yaw = positions[i]
        look = looks[i % len(looks)] if looks else 45678+i*127
        travel = ("walk", "run", "bike")[i % 3] if looks else "walk"
        latest[i] = dict(name="同学"+str(i+1), look=look, color=i%24, extra=0,
                         x=x+math.sin(k*.22+i*.36)*.9, y=y, z=z+math.cos(k*.17+i*.15)*.45,
                         yaw=yaw+.27*math.sin(k*.17), action=travel if k else "idle", activity="自由探索")
        peers[i].move(**latest[i])

    def add(count):
        new = range(len(peers), count)
        clients = [Student(host, auto=False) for _ in new]
        peers.extend(clients)
        list(pool.map(lambda c: c.open(), clients))
        list(pool.map(pose, new))

    def leave():
        list(pool.map(lambda c: c.close(), (c for c in peers if hasattr(c, "reader"))))
        peers.clear()

    def count(n):
        page.wait_for_function("n=>sessionEval('net.status().online&&net.peers().length')===n",
                               arg=n, timeout=15000)
        with host.gate:
            assert len(host.peers) == n+1 and all(c.pid in host.peers for c in peers)
        assert all(not client.errors for client in peers)

    @contextmanager
    def sender(moving):
        stop = threading.Event()

        def stream():
            k = 1
            while peers and not stop.is_set():
                start = time.monotonic()
                try:
                    if moving:
                        list(pool.map(lambda i: pose(i, k), range(len(peers))))
                    else:
                        for i, c in enumerate(peers):
                            if start-c.last >= 20:
                                c.move(**latest[i])
                except Exception as exc:
                    errors.append(str(exc))
                    return
                k += 1
                stop.wait(max(.002, .125-(time.monotonic()-start)) if moving else 1)

        thread = threading.Thread(target=stream)
        thread.start()
        try:
            yield
        finally:
            stop.set()
            thread.join()

    def moving(n):
        with sender(moving=True):
            for mode in ("move", "turn", "walk"):
                s = phase(mode+str(n), mode=mode)
                assert s["motion_packets"] >= 2 and s["motion_rows"] >= n, s
                assert s["dots"] == 3 and s["tags"] and s["visible_names"] and s["in_view"], s
        count(n)

    with ThreadPoolExecutor(max_workers=12) as pool:
        try:
            draw("warm")
            page.wait_for_timeout(900)
            phase("solo")
            draw("solo")
            add(3)
            phase("join3", lambda: js("connectCampus();void 0"), 1.6)
            count(3)
            assert js("!!net.social().packed") == args.packed
            for c in peers:
                c.act("privacy", share=True)
                c.act("friend", target=js("net.status().id"))
            page.wait_for_function("sessionEval('net.social().inbox.length')===3")
            for c in peers:
                assert js("net.act('respond',{id:net.social().inbox.find(i=>i.from.id===" +
                          json.dumps(c.uid)+").id,accept:true}).then(a=>a.ok)")
            page.wait_for_function("sessionEval('net.social().friends.length===3&&radarDots.length===9')")
            page.wait_for_timeout(700)
            assert phase("still3")["in_view"] == 3
            draw("friends")
            moving(3)
            phase("join"+str(args.clients), lambda: add(args.clients), 1.6, expected=args.clients)
            count(args.clients)
            assert phase("still"+str(args.clients))["in_view"] == args.clients
            if looks:
                visible = js("net.peers().map(p=>avatars.actor(p.id).children.find(o=>o.userData.campusCast)?.userData.campusCast)")
                keys = js("CampusCast.list.map(c=>c.key)")
                assert sorted(visible) == sorted(keys[i % len(keys)] for i in range(args.clients)), visible
            draw("crowd")
            moving(args.clients)
            draw("motion")
            phase("leave", leave, 1.6, expected=0)
            count(0)
            s = phase("alone")
            assert s["peers"] == s["tags"] == s["visible_names"] == s["actors"] == s["dots"] == 0
            draw("alone")
            assert len(streams) == 1 and js("net.status().online"), "stream changed during run"
            assert js("[quality,profile.frames]") == [camera[3], 60]
        finally:
            try:
                js("frameProbe.stop=true;disconnectCampus();void 0")
            finally:
                leave()
    assert not errors, errors
    if args.output:
        (args.output/"frames.json").write_text(json.dumps(samples, indent=2), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--clients", type=int, default=24)
    parser.add_argument("--seconds", type=float, default=3.2)
    parser.add_argument("--touch", action="store_true")
    parser.add_argument("--packed", action="store_true")
    parser.add_argument("--cast", action="store_true", help="use the current roster and mix walking, running and cycling")
    parser.add_argument("--webgl", action="store_true")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if not 4 <= args.clients <= 49 or not 1.5 <= args.seconds <= 7:
        parser.error("use 4 to 49 peers and phases of 1.5 to 7 seconds")
    if args.output:
        args.output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        file = Path(tmp)/"client.html"
        private_build(file, args.webgl)
        source = file.read_text(encoding="utf-8")
        hook = "receive(s,data);"
        assert source.count(hook) == 1
        # Packed poses use exactly 13 bytes. Base64 adds at most two padding bytes.
        observe = """if(window.frameProbe&&(data.move?.length||data.m)){
          frameProbe.motion++;
          frameProbe.rows+=data.move?.length||Math.floor(data.m.length*3/52)
        }"""
        file.write_text(source.replace(hook, hook+observe), encoding="utf-8")
        with server(file, database=Path(tmp)/"world.sqlite3", capacity=60, modules=room.social.MODULES) as host:
            browser = view.launch(pw, "soft" if args.webgl else "cpu")
            try:
                viewport = dict(width=844, height=390) if args.touch else dict(width=1280, height=720)
                page = browser.new_page(viewport=viewport, is_mobile=args.touch, has_touch=args.touch)
                run(page, host, args)
            finally:
                browser.close()


if __name__ == "__main__":
    main()
