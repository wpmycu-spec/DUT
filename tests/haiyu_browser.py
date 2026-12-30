"""Compare Haiyu at gameplay depth precision and with a distant near plane.

python -B tests/haiyu_browser.py --all --out review/haiyu
"""
import argparse
import base64
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import build, sync_playwright, view


# A frozen camera isolates depth conflicts from vegetation, moving students,
# reflection updates and subpixel coverage changes caused by camera motion.
# Each rectangle covers one facade, not the sky or intervening streets.
VIEWS = {
    "south": ([1, 26, -39, 1, 14.6, -157.5, 16], [101, 102, 692, 287]),
    "upper": ([17, 45, 10, 17, 15, -157, 11], [120, 91, 622, 295]),
    "west": ([-167, 32, -172, -42, 18, -171, 12], [209, 100, 573, 261]),
    "westlab": ([-150, 31, -197, -42, 9, -197, 12], [202, 123, 596, 289]),
    "corner": ([-82, 48, -65, -7, 14, -158, 16], [150, 115, 586, 284]),
    "rear": ([42, 38, -265, 16, 10, -180, 19], [167, 90, 600, 282]),
}

PROBE = """
window.haiyuDepth=([pose,[left,top,right,bottom],save])=>{
 quality=1;season=1;setLighting(0);resize();elapsed=8.362;
 const [x,y,z,tx,ty,tz,fov]=pose;
 indoor='';const h=terrain(x,z);
 gaze(x,h+y,z,tx,h+ty,tz,fov);
 prepareCampusView(.03,{});refreshShadow(camera.position,true);
 sky.position.copy(camera.position);
 const gl=renderer.getContext(),w=right-left,n=w*(bottom-top);
 if(gl.drawingBufferWidth!==768||gl.drawingBufferHeight!==384)throw Error('Unexpected viewport');
 function read(near){
  camera.near=near;camera.updateProjectionMatrix();camera.updateMatrixWorld();
  campusSight.draw();
  const p=new Uint8Array(n*4);
  gl.readPixels(left,384-bottom,w,bottom-top,gl.RGBA,gl.UNSIGNED_BYTE,p);
  if(gl.getError()||gl.isContextLost())throw Error('Invalid WebGL readback');
  return [p,save?gl.canvas.toDataURL('image/png').split(',')[1]:null];
 }
 const [a,normal]=read(.18),[b,reference]=read(5.4);
 let changed=0,lo=255,hi=0;
 for(let i=0;i<n*4;i+=4){
  const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
  if(d>12)changed++;
  lo=Math.min(lo,a[i+1]);hi=Math.max(hi,a[i+1]);
 }
 return {normal,reference,changed,n,contrast:hi-lo,bits:gl.getParameter(gl.DEPTH_BITS)};
};
"""


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args()
    if args.out:
        args.out.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        doc = build.build(dev=True, dest=Path(tmp) / "haiyu.html")
        text = doc.read_text(encoding="utf-8")
        key = "window.onload=()=>initWorld"
        assert text.count(key) == 1
        doc.write_text(text.replace(key, PROBE + key), encoding="utf-8")
        browser = view.launch(pw, "soft")
        server, url = view.local_preview(doc)
        try:
            page = browser.new_page(viewport={"width": 768, "height": 384})
            errors = []
            page.on("pageerror", lambda m: errors.append(str(m)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.add_init_script("""localStorage.setItem('dut.lingshui.device.1','{"aa":false}')""")
            page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(
                (url, "data:", "blob:")) else r.abort())
            page.goto(url, timeout=180000)
            page.wait_for_function("window.ready || window.error", timeout=300000)
            assert page.evaluate("window.ready"), page.evaluate("window.error")
            for name, (pose, box) in VIEWS.items():
                if not args.all and name not in ("south", "upper", "west"):
                    continue
                result = page.evaluate("v=>haiyuDepth(v)", [pose, box, bool(args.out)])
                assert not errors, errors[:2]
                for key in ("normal", "reference"):
                    image = result.pop(key)
                    if args.out:
                        (args.out / f"{name}-{key}.png").write_bytes(base64.b64decode(image))
                print(name, result, flush=True)
                assert result["bits"] >= 24 and result["contrast"] > 64, result
                # A few intersections at the *edges* of fins are expected.
                # A parallel backplate behind the glazing changes 3–6%.
                assert result["changed"] < result["n"] * .002, result
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
