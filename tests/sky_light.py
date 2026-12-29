"""Check sky illumination, the automatic lunar disc and subpixel star motion.

Run python -B tests/sky_light.py. Draw the actual sky with a controlled
optical-depth texture. No campus assembly, saved game or network is needed.
"""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build, view


PROBE = r"""
window.skyLightProbe=()=>{
 const w=320,h=192,n=256;
 const room=new T.Scene(),eye=new T.PerspectiveCamera(52,w/h,.18,5200);
 const target=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
 const data=new Uint8Array(n*n*4),cloud=new T.DataTexture(data,n,n);
 cloud.generateMipmaps=true;cloud.minFilter=T.LinearMipmapLinearFilter;cloud.magFilter=T.LinearFilter;
 setU('uCloud',cloud);setU('uTime',3);setU('uFineLight',1);setU('uLow',0);
 room.add(sky);renderer.setRenderTarget(target);
 function bank(edge){
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const i=(y*n+x)*4;
   data[i]=data[i+2]=x<edge?58:0;
   data[i+1]=x<edge?255:0;data[i+3]=255
  }
  cloud.needsUpdate=true
 }
 function frame(){
  const buf=new Uint8Array(w*h*4);
  renderer.render(room,eye);renderer.readRenderTargetPixels(target,0,0,w,h,buf);
  if(renderer.getContext().getError())throw Error('sky readback');
  return buf
 }
 function strip(buf,x0,x1,y0,y1){
  let sum=0,lo=255,hi=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const c=buf[(y*w+x)*4];
   sum+=c;lo=min(lo,c);hi=max(hi,c)
  }
  return {mean:sum/((x1-x0)*(y1-y0)),lo,hi}
 }
 // The right-hand edge of a bank crossing the zenith sees the sun
 // from the right. Reverse the light without moving its texture.
 season=3;setLighting(2);campusWeather.restore();
 cloudFlow.set(1,0,1,.887);bank(n/2);
 eye.up.set(0,0,1);eye.lookAt(0,1,0);
 const sun=uniforms.uSun.value;
 function lip(sign){
  sun.set(sign,.07,0).normalize();
  return strip(frame(),151,159,59,132)
 }
 const open=lip(1),covered=lip(-1);
 // Use a clear night in the moving clock, outside the winter preset.
 season=1;setLighting(3);campusWeather.restore({weather:'clear',skyTime:'auto',skyHour:22});
 bank(0);eye.up.set(0,1,0);eye.lookAt(sun);eye.fov=12;eye.updateProjectionMatrix();
 const moon=frame(),disc=strip(moon,153,167,89,103);
 bank(n);
 const hidden=strip(frame(),153,167,89,103);
 // Move the night sky across one pixel in ten steps. A fixed camera
 // must repeat and subpixel stars must not blink at a cell boundary.
 bank(0);eye.fov=59;eye.lookAt(1,.68,-.11);eye.updateProjectionMatrix();
 let prior=frame(),peak=0,range=0;
 const still=frame();
 if(!still.every((v,i)=>v===prior[i]))throw Error('unstable sky');
 const first=prior;
 for(let j=1;j<=10;j++){
  eye.setViewOffset(w,h,j*.1,0,w,h);
  const next=frame();
  for(let i=0;i<next.length;i+=4){
   peak=max(peak,abs(next[i]-prior[i]));
   range=max(range,abs(next[i]-first[i]));
  }
  prior=next
 }
 eye.clearViewOffset();renderer.setRenderTarget(null);
 target.dispose();cloud.dispose();
 return {open,covered,disc,hidden,peak,range}
};
"""


def main():
    with TemporaryDirectory() as d, view.sync_playwright() as pw:
        code = build.code
        hook = code("inspect").split("window.onload=")[0] + PROBE
        with patch.object(build, "code", lambda k: hook if k == "inspect" else code(k)):
            page = build.build(True, Path(d) / "sky.html")
        browser = view.launch(pw, "soft")
        server, url = view.local_preview(page)
        try:
            pg = browser.new_page(viewport={"width": 960, "height": 540})
            errors = []
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append(m.text[:2000]) if m.type == "error" else None)
            pg.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            pg.goto(url, timeout=120000)
            result = pg.evaluate("skyLightProbe()")
            assert not errors, errors
            print(result)
            assert result["open"]["mean"] > result["covered"]["mean"] + 12
            disc = result["disc"]
            assert disc["mean"] > 190 and disc["hi"] - disc["lo"] > 12
            assert result["hidden"]["mean"] + 85 < disc["mean"]
            assert result["range"] > 8 and result["peak"] < result["range"] * .4
            print("PASS cloud side light, moon occlusion and moving stars")
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
