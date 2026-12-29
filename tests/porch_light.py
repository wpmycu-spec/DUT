"""Sample the campus entrance shader without assembling a campus or applying bloom."""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build, view

PROBE = r"""
window.porchProbe=()=>{
 const stage=new T.Scene(),cam=new T.OrthographicCamera(-.02,.02,.02,-.02,.01,200);
 const W=8,target=new T.WebGLRenderTarget(W,W),buf=new Uint8Array(W*W*4);
 // Give the swatch enough width to fill the sensor even at a one-radian turn.
 const tile=new T.PlaneGeometry(.1,.06),sample=new T.Mesh(tile,solidMat);
 const finish=new T.Uint8BufferAttribute(new Uint8Array(16),4,true);
 tile.setAttribute('finish',finish);stage.add(sample);
 const flat=(v,a=255)=>{
  const t=new T.DataTexture(new Uint8Array([v,v,v,a]),1,1);t.needsUpdate=true;return t
 };
 // Isolate the two architectural lights from the street atlas, shadow map and lens.
 setU('uAO',flat(255));setU('uStreet',flat(0));setU('uOcc',flat(0,64));
 setU('uCloud',flat(0));setU('uFineLight',1);
 const gate=uniforms.uGateBase.value,hall=uniforms.uHallRoof.value;
 gate.set(-91.21,0,159.24);hall.set(-1.86,7.019,19.19,1);
 uniforms.uGateAxis.value.set(cos(-1.349),sin(-1.349));
 uniforms.uHallAxis.value.set(cos(.0091),sin(.0091),10.91,5.72);
 renderer.setRenderTarget(target);
 function site(base,angle){
  const a=cos(angle),b=sin(angle);
  // Sample a 4 cm field with the normal of the actual receiver so the
  // same sampler can measure a wall, soffit or stair.
  return (x,y,z,color,mat,ny=0,d=12,enabled=true,turn=0)=>{
   sample.rotation.y=angle;cam.rotation.y=angle+turn;
   sample.position.set(base.x+a*x+b*z,y,base.z-b*x+a*z);
   cam.position.copy(sample.position).add(V3(sin(angle+turn)*d,0,cos(angle+turn)*d));
   const pigment=rgb(color),normal=tile.attributes.normal;
   for(let i=0;i<4;i++){
    finish.array.set([...pigment,MM[mat]],i*4);
    normal.setXYZ(i,0,ny,ny===0?1:0)
   }
   normal.needsUpdate=finish.needsUpdate=true;
   const saved=base.y;if(!enabled)base.y=-1e4;
   renderer.render(stage,cam);base.y=saved;
   if(renderer.info.render.calls!==1)throw Error('Expected a single patch');
   renderer.readRenderTargetPixels(target,0,0,W,W,buf);
   return [0,1,2].map(j=>{
    let sum=0;for(let i=j;i<buf.length;i+=4)sum+=buf[i];return Math.round(sum/(W*W))
   })
  }
 }
 const g=site(gate,-1.349),h=site(hall,.0091);
 season=3;setLighting(2);
 const arch=(x,d=12)=>g(x,5.47,0,'#d8cfba','white',-1,d);
 const ink=on=>g(5.642,2.09,.965,'#211f1d','flat',0,12,on);
 const lantern=(y,on=true)=>g(5.642,y,1.045,'#f1cd91','lit',0,12,on);
 const west={
  core:lantern(4.217),edge:lantern(4.523),tablet:g(5.642,2.09,.958,'#fffef5','white'),
  ink:ink(true),untouched:ink(false),centre:arch(.42),shade:arch(3.72),
  fade:[12,29,34,40,48,51,53,12].map(d=>arch(.42,d)[0])
 };
 setU('uLow',1);setU('uFineLight',0);
 west.low=[arch(.42),arch(3.72)];
 setU('uLow',0);setU('uFineLight',1);
 season=1;setLighting(3);
 const roof=x=>h(x,6.852,2.55,'#ddc9aa','granite',-1);
 const lamp=(y,angle=0,on=true)=>h(2.009,y,4.899,'#fff3df','lit',0,8,on,angle);
 const porch={
  core:lamp(4.298),edge:lamp(4.824),bay:roof(.616),shadow:roof(2.009),outer:roof(-8.647),
  tread:h(2.009,1.19,5.22,'#ddc9aa','granite',1),riser:h(2.009,1.15,5.22,'#ddc9aa','granite'),
  turn:[0,.32,.58,.84,1.,0].map(a=>lamp(4.298,a)[1])
 };
 setLighting(0);
 const day=[[lamp(4.298),lamp(4.298,0,false)],[lantern(4.217),lantern(4.217,false)]];
 renderer.setRenderTarget(null);target.dispose();tile.dispose();
 if(renderer.getContext().getError())throw Error('Entrance shader failed');
 return {west,porch,day}
};
"""


def main():
    with TemporaryDirectory() as folder, view.sync_playwright() as pw:
        doc = Path(folder) / "porch.html"
        old = build.code
        with patch.object(build, "code", lambda name: PROBE if name == "inspect" else old(name)):
            build.build(True, doc)
        server, url = view.local_preview(doc)
        browser = view.launch(pw, "soft")
        try:
            page = browser.new_page(viewport=dict(width=320, height=240))
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on("console", lambda m: errors.append(m.text[:1800]) if m.type == "error" else None)
            page.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            page.goto(url, timeout=120000)
            data = page.evaluate("porchProbe()")
            assert not errors, errors
            print(data)
            west, porch = data["west"], data["porch"]
            for site in (west, porch):
                assert site["core"][1] > site["edge"][1] + 15
            assert west["ink"] == west["untouched"]
            assert min(west["tablet"]) > max(west["ink"]) + 65
            assert west["centre"][0] > west["centre"][2]
            assert west["shade"][0] < west["shade"][2]
            assert west["low"][0][0] > west["low"][1][0] + 15
            assert min(porch["bay"][0], porch["outer"][0]) > porch["shadow"][0] + 15
            assert porch["tread"][0] > porch["riser"][0] + 10
            for samples in (west["fade"], porch["turn"]):
                assert samples[0] == samples[-1] and samples[0] > samples[-2] + 10
                assert all(b <= a + 3 for a, b in zip(samples, samples[1:-1]))
            assert all(active == off for active, off in data["day"])
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
