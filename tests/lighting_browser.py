"""Sweep real glazing, sky and receiver shaders over controlled depth steps."""
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import view


PROBE = r"""
([shared,windows])=>{
 const T=THREE,w=256,h=96,renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true});
 renderer.setSize(w,h);
 const gl=renderer.getContext(),scene=new T.Scene(),camera=new T.Camera();
 // Rows sweep the roof of a 10 m building across a reflected sightline.
 // The other half traverses the blue-hour cloud base in the same draw.
 const tile=new Uint8Array(64*64*4);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const i=(y*64+x)*4;
  tile[i]=y>=38&&y<=41?27:0;tile[i+2]=184;tile[i+3]=64;
 }
 const occ=new T.DataTexture(tile,64,64);
 occ.minFilter=occ.magFilter=T.LinearFilter;occ.needsUpdate=true;
 const cloud=new T.DataTexture(new Uint8Array([25,255,25,255]),1,1);cloud.needsUpdate=true;
 const V=(...v)=>new T.Vector3(...v),U=value=>({value});
 const uniforms={uOcc:U(occ),uCloud:U(cloud),uMapSize:U(new T.Vector4(-32,-32,64,64)),
  uLevel:U(540),uSeason:U(3),uSun:U(V(-.86,.073,.51).normalize()),
  uFlow:U(new T.Vector4(1,0,1,.887)),uBlueHour:U(1),uNight:U(.49),uEvening:U(.83),
  uHorizon:U(V(.957,.717,.694)),uZenith:U(V(.07,.18,.42)),uDirect:U(V(1,.588,.349))};
 const depth=new T.DataTexture(new Uint8Array(32*32*4).fill(128),32,32);
 depth.needsUpdate=true;
 Object.assign(uniforms,{uShadowOn:U(1),uTap:U(1/32),uSunMap:U(depth),uShadowBasis:U(new T.Matrix3()),
  uSunMatrix:U(new T.Matrix4().makeScale(1/16,1/16,-1/16)),uShadowPitch:U(new T.Vector2(1,1/32)),
  uHaze:U(V(.80,.82,.86)),uReflection:U(0),uClip:U(2.96),uFineLight:U(0),
  shadowTest:U(0)});
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:shared+windows+`
   uniform float shadowTest;
   void main(){
    if(shadowTest>1.25){
     vec3 ray=vec3(-gl_FragCoord.x,6.,gl_FragCoord.y);
     gl_FragColor=vec4(air(vec3(.184,.124,.09),ray*(shadowTest-1.)),1.);
     return;
    }
    if(shadowTest>.5){
     vec3 receiver=vec3((gl_FragCoord.x-128.)*.051,0.,(gl_FragCoord.y-48.)*.067);
     vec3 normal=normalize(vec3(.88,.1,.34));
     gl_FragColor=vec4(vec3(directShadow(receiver,normal)),1.);
     return;
    }
    float stepY=gl_FragCoord.y-48.;
    vec3 sky=vec3(.842,.885,.954);
    vec3 p=vec3((gl_FragCoord.x-64.)*.037,10.+stepY*.011,0.);
    vec3 ref=vec3(0.,0.,-1.);
    vec3 col=traceCourtyard(p,ref,vec2(1.,0.),sky,28.);
    if(gl_FragCoord.x>128.){
     float y=.084+.0018*stepY;
     col=skyReturn(vec3(0.,y,-sqrt(1.-y*y)));
    }
    gl_FragColor=vec4(col,1.);
   }`});
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),material);
 plane.frustumCulled=false;scene.add(plane);
 renderer.render(scene,camera);
 const buf=new Uint8Array(w*h*4);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf);
 if(gl.getError()||gl.isContextLost())throw Error('gl error');
 function sample(x0,x1){
  let peak=0,range=0;
  for(let x=x0;x<x1;x++)for(let c=0;c<3;c++){
   let last=buf[4*x+c],a=last,b=last;
   for(let y=1;y<h;y++){
    const color=buf[4*(x+y*w)+c],d=Math.abs(last-color);
    peak=Math.max(peak,d);last=color;
    a=Math.min(a,color);b=Math.max(b,color)
   }
   range=Math.max(range,b-a)
  }
  return {peak,range}
 }
 const stats={roof:sample(0,128),cloud:sample(128,256)};
 // Keep the depth projection fixed as noon advances a fraction of a
 // degree. The sun shader must use the axes of the existing map.
 uniforms.shadowTest.value=1;
 function receiver(x){
  uniforms.uSun.value.set(x,0,1).normalize();
  renderer.render(scene,camera);
  const a=new Uint8Array(buf.length);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);
  return a
 }
 const left=receiver(0),right=receiver(.006);
 if(gl.getError()||gl.isContextLost())throw Error('shadow readback');
 stats.shade={changed:left.filter((s,i)=>s!==right[i]).length,levels:new Set(left).size};
 // The camera is at zero, the water at 3 m, the wall at 6 m. In a
 // mirror only the half-ray beyond the water should have accumulated
 // haze. Compare it with the same half in the normal view.
 function haze(scale,mirror){
  uniforms.shadowTest.value=1+scale;
  uniforms.uReflection.value=mirror;
  return receiver(-.8)
 }
 stats.haze=[];
 for(const fine of [0,1])for(const winter of [0,1]){
  uniforms.uFineLight.value=fine;uniforms.uBlueHour.value=winter;
  const full=haze(1,0),half=haze(.5,0),bank=haze(1,1);
  let delta=0,contrast=0;
  for(let i=0;i<half.length;i++){
   delta=Math.max(delta,Math.abs(bank[i]-half[i]));
   contrast=Math.max(contrast,Math.abs(full[i]-half[i]))
  }
  if(delta>1||contrast<8||gl.getError())throw Error('Mirror haze '+[delta,contrast]);
  stats.haze.push({delta,contrast})
 }
 renderer.dispose();
 return stats
}
"""


def run():
    shared = (ROOT / 'src/shading.js').read_text().split('const sharedGL=`')[1].split('`;')[0]
    glazing = (ROOT / 'src/atlas.js').read_text().split('const glazingGL=`')[1].split('vec2 windowPitch(')[0]
    with sync_playwright() as pw:
        browser = view.launch(pw, 'soft')
        try:
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.add_script_tag(path=ROOT / 'assets/three.min.js')
            stats = page.evaluate(PROBE, [shared, glazing])
            assert not errors, errors
            for key, minimum in [('roof', 140), ('cloud', 40)]:
                # A flat or missing reflection is not a smooth transition.
                assert stats[key]['range'] > minimum and stats[key]['peak'] < 12, stats
            assert stats['shade']['levels'] > 40 and not stats['shade']['changed'], stats
            print('PASS glass, blue-hour sky and fixed shadow map', stats, flush=True)
        finally:
            browser.close()


if __name__ == '__main__':
    run()
