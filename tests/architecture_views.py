"""Inspect the architecture school at street height in a clean local game.

python -B tests/architecture_views.py --out review/architecture
Use --period blue for the three dusk views, or --view front for one camera.
Use --close for the two walking approaches at low detail and blue hour.
The pictures are unmodified game frames. The numbers measure coverage and
luminance differences, not recognition. Check the seven characters in the PNGs.
"""
import argparse
import base64
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import build, view

VIEWS = {
    "front": [-184.8, 1.63, -220.98, -184.9, 3.8, -232.5, 51],
    "east": [-173.1, 1.63, -224.95, -183, 3.38, -232, 52],
    "west": [-211.7, 1.62, -218.21, -183.4, 7.35, -233.5, 54],
}
PERIODS = {"blue": 2, "day": 0, "night": 3}
CLOSE = {"close-west": [-190.86, 1.62, -227.01], "close-east": [-178.26, 1.62, -226.96]}

# Get dimensions and pose from the *current* building, including any other
# inscription on the lintel. Read the framebuffer around each projected
# quad before and after its normal draw. Never hide the model or relight it.
CAPTURE = r"""([pose,time,quality,focus])=>{
 const {renderer,camera,scene,tags}=check,gl=renderer.getContext();
 const title='建筑与艺术学院',clean=s=>s.text.replace(/\s/g,'');
 const labels=tags.signs.filter(s=>Math.hypot(s.x-focus[0],s.z-focus[1])<20 &&
  (clean(s).includes(title)||clean(s)==='建筑艺术馆'||title.includes(clean(s))));
 const named=labels.some(s=>clean(s).includes(title))||
  [...title].every(c=>labels.some(s=>clean(s).includes(c)));
 if(!named)throw Error('建艺入口附近未找到「'+title+'」字牌');
 if(pose.length===3){
  const full=labels.filter(s=>clean(s).includes(title));
  const group=full.length?full:labels.filter(s=>title.includes(clean(s)));
  const mean=k=>group.reduce((n,s)=>n+s[k],0)/group.length;
  pose=[...pose,mean('x'),mean('y')-check.terrain(pose[0],pose[2]),mean('z'),54]
 }
 const reports=[],restore=[],draw=renderer.render;
 let calls=0,triangles=0;
 function watch(obj){
  const g=obj.geometry;
  if(!g?.attributes.inkColor||!obj.visible)return;
  const a=g.attributes.position,point=i=>camera.position.clone().fromBufferAttribute(a,i);
  const items=[];
  for(let i=0;i<a.count;i+=4){
   const m=point(i).lerp(point(i+2),.5);
   const label=labels.find(s=>Math.hypot(m.x-s.x,m.y-s.y,m.z-s.z)<.001);
   if(!label)continue;
   const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight;
   const p=[0,1,2,3].map(k=>point(i+k).project(camera)).map(v=>[(v.x+1)*W/2,(v.y+1)*H/2]);
   const low=k=>Math.max(0,Math.floor(Math.min(...p.map(row=>row[k]))));
   const high=k=>Math.ceil(Math.max(...p.map(row=>row[k])));
   const x=low(0),y=low(1),w=Math.min(W,high(0))-x,h=Math.min(H,high(1))-y;
   if(w<1||h<1)continue;
   const read=()=>{
    const buf=new Uint8Array(w*h*4);
    gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf);
    return buf
   };
   let before;
   items.push({start(){before=read()},end(){
    const after=read(),diff=[];
    for(let j=0;j<w*h;j++){
     const px=x+j%w+.5,py=y+Math.floor(j/w)+.5,k=4*j;
     if(!p.every(([u,v],n)=>{
      const [r,t]=p[(n+1)%4];return (r-u)*(py-v)>(t-v)*(px-u)
     }))continue;
     const d=c=>after[k+c]-before[k+c];
     diff.push(Math.round(Math.abs(.2126*d(0)+.7152*d(1)+.0722*d(2))))
    }
    diff.sort((a,b)=>b-a);
    reports.push({text:label.text,bounds:[x,H-y-h,w,h],area:diff.length,
      over18:diff.filter(d=>d>18).length,p90:diff[Math.floor(diff.length*.1)]||0})
   }})
  }
  if(!items.length)return;
  const a0=obj.onBeforeRender,a1=obj.onAfterRender;
  obj.onBeforeRender=function(...args){a0.apply(this,args);items.forEach(i=>i.start())};
  obj.onAfterRender=function(...args){items.forEach(i=>i.end());a1.apply(this,args)};
  restore.push(()=>{obj.onBeforeRender=a0;obj.onAfterRender=a1})
 }
 renderer.render=function(s,c){
  if(s===scene&&c===camera)s.traverseVisible(watch);
  try{
   // The lens disables autoReset to accumulate its full-screen passes.
   const before=this.info.autoReset?null:{...this.info.render};
   draw.call(this,s,c);
   calls+=this.info.render.calls-(before?.calls||0);
   triangles+=this.info.render.triangles-(before?.triangles||0);
  }finally{while(restore.length)restore.pop()()}
 };
 try{
  const {free}=check.inspect(pose,time,3,quality,13.64);
  const png=gl.canvas.toDataURL('image/png').split(',')[1];
  if(gl.isContextLost()||gl.getError())throw Error('WebGL readback failed');
  return [{free,pose,time,quality,reports,calls,triangles},png]
 }finally{renderer.render=draw}
}"""


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--out", type=Path, default=ROOT / "review" / "architecture")
    cli.add_argument("--period", choices=PERIODS)
    group = cli.add_mutually_exclusive_group()
    group.add_argument("--view", choices=VIEWS)
    group.add_argument("--close", action="store_true")
    cli.add_argument("--quality", type=int, choices=(0, 1, 2))
    cli.add_argument("--device", choices=("soft", "native"), default="soft")
    args = cli.parse_args()
    if args.quality is None:
        args.quality = 0 if args.close else 1
    if args.close and not args.period:
        args.period = "blue"
    args.out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp, view.sync_playwright() as pw:
        doc = build.build(True, Path(tmp) / "inspect.html")
        server, url = view.local_preview(doc)
        browser = view.launch(pw, args.device)
        try:
            pg = browser.new_page(viewport=dict(width=1280, height=720))
            errors = []
            pg.on("pageerror", lambda err: errors.append(str(err)))
            pg.on("console", lambda m: errors.append(m.text[:1600]) if m.type == "error" else None)
            pg.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            pg.goto(url, wait_until="commit", timeout=120000)
            pg.wait_for_function("window.ready||window.error", timeout=360000)
            assert not pg.evaluate("window.error") and not errors, errors
            for key, hour in PERIODS.items():
                if args.period and key != args.period:
                    continue
                for name, pose in (CLOSE if args.close else VIEWS).items():
                    if args.view and name != args.view:
                        continue
                    tag = f"{name}-{key}"
                    row, data = pg.evaluate(CAPTURE, [pose, hour, args.quality, VIEWS["front"][3:6:2]])
                    assert not errors, errors
                    (args.out / (tag + ".png")).write_bytes(base64.b64decode(data))
                    (args.out / (tag + ".json")).write_text(
                        json.dumps(row, indent=2, ensure_ascii=False), encoding="utf-8")
                    print(tag, row, flush=True)
                    if name == "front" or args.close:
                        assert any(r["over18"] and "馆" not in r["text"] for r in row["reports"]), (
                            "No high-contrast school name strokes in frame")
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
