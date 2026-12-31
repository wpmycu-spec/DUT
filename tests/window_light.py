"""Exercise the real glass shader on a sash, residential bay, landing and foyer."""
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import view


PROBE = r"""
([common,glass])=>{
 const T=THREE,w=112,h=88,renderer=new T.WebGLRenderer({antialias:false});
 renderer.setSize(w,h);
 const gl=renderer.getContext(),scene=new T.Scene(),camera=new T.Camera();
 const V=(...v)=>new T.Vector3(...v),U=value=>({value});
 function tex(...values){
  const t=new T.DataTexture(new Uint8Array(values),1,1);
  t.needsUpdate=true;
  return U(t)
 }
 const uniforms={curtained:U(false),seed:U(.65),uOcc:tex(0,0,0,64),uGrain:tex(128,128,128,255),
  uSurface:tex(76,105,64,255),uAO:tex(255,0,0,255),uStreet:tex(0,0,0,255),uCloud:tex(0,0,0,0),
  uLevel:U(640),uFineLight:U(1),uNight:U(1),uSeason:U(1),uHorizon:U(V(.278,.353,.49)),
  uZenith:U(V(.027,.074,.173)),uSun:U(V(.22,.77,-.56).normalize()),uDirect:U(V()),
  uMapSize:U(new T.Vector4(-200,-200,400,400)),uGradPorch:U(new T.Vector4(0,0,0,0))};
 const vars='varying vec2 vUV;varying vec3 vP;varying vec4 vC;varying float vPane;uniform float seed;uniform bool curtained;';
 const mat=new T.ShaderMaterial({uniforms,
  vertexShader:vars+`
   void main(){
    gl_Position=vec4(position.xy,0.,1.);
    vP=vec3((uv-.5)*vec2(2.4,1.9)+vec2(0.,6.),0.);
    #ifdef PRIMITIVE
     vPane=seed;vUV=uv;vC=vec4(65.,89.,102.,curtained?44.:5.)/255.;
    #else
     vPane=-1.;vUV=vec2(.5,.516)+(uv-.5)*vec2(.496,.61);
     vC=vec4(65.,89.,102.,23.)/255.;
     if(seed< -1.){
      vP=vec3((uv.x-.5)*11.41,uv.y*6.74,.134);
      vC=vec4(89.,117.,125.,46.)/255.;
     }else if(seed<0.){
      // The four panes share a single landing in academyStair().
      vUV=uv*vec2(4.,1.);vC.a=22./255.;
      vP=vec3((uv-.5)*vec2(6.338,2.218)+vec2(0.,6.),0.);
     }
    #endif
   }`,
  fragmentShader:common+vars+glass+`
   void main(){
    vec3 ray=normalize(vP-cameraPosition);
    float circuit=seed<0.?.16+.64*mod(floor(vUV.x),2.):seed;
    vec3 c=glassTone(vC.rgb,ray,vec3(0.,0.,1.),vP,circuit);
    gl_FragColor=vec4(air(c,vP),1.);
    if(seed< -2.)gl_FragColor=vec4(vec3(step(0.,shelterEdge(vec3(vP.x,2.,vP.y-1.)))),1.);
   }`});
 const pane=new T.Mesh(new T.PlaneGeometry(2,2),mat);
 pane.frustumCulled=false;scene.add(pane);
 function render(seed,x=0,z=12){
  camera.position.set(x,2.,z);uniforms.seed.value=seed;
  renderer.render(scene,camera);
  const a=new Uint8Array(w*h*4);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,a);
  if(gl.getError()||gl.isContextLost())throw Error('window readback');
  return a
 }
 function rgb(a,lo=0,hi=h){
  const sum=[0,0,0];
  for(let i=w*lo;i<w*hi;i++)for(let j=0;j<3;j++)sum[j]+=a[4*i+j];
  return sum.map(n=>Math.round(n/(w*(hi-lo))))
 }
 function diff(a,b){
  const d=a.map((v,i)=>Math.abs(v-b[i])).sort();
  return [d[Math.floor(.99*d.length)],d[d.length-1]]
 }
 function sample(){
  const warm=render(.651),cool=render(.618),vacant=render(.217);
  return {warm:rgb(warm),cool:rgb(cool),vacant:rgb(vacant),
   low:rgb(warm,4,22),high:rgb(warm,h-22,h-4),
   pan:diff(warm,render(.651,.64)),step:diff(warm,render(.651,.005)),
   far:diff(render(.651,0,83.86),render(.651,0,84.14)),repeat:diff(warm,render(.651))}
 }
 // Even alternating bright and dark pane seeds should produce a common
 // light level across one landing. Ignore the modelled outer rails.
 const strip=render(-1.),landing=[0,0,0,0];
 for(let x=0;x<w;x++)for(let y=20;y<h-20;y++)
  landing[Math.floor(x*4/w)]+=strip[4*(w*y+x)+1]/(w/4*(h-40));
 const bay=sample();
 // The door leaves and the two-storey sidelights have one common room.
 // The canopy stops at the top landing. Test the near, sheltered and
 // exposed strips independently of the rendered colour.
 const night=render(-2.,0,8),cover=render(-3.);
 const foyer={night:rgb(night),low:rgb(night,4,21),high:rgb(night,h-20,h-4),
   pan:diff(night,render(-2.,.67,8)),small:diff(night,render(-2.,.004,8)),
   repeat:diff(night,render(-2.,0,8)),far:diff(render(-2.,0,51.93),render(-2.,0,52.07)),
   cover:[rgb(cover,0,9)[0],rgb(cover,17,36)[0],rgb(cover,48,57)[0]]};
 uniforms.uNight.value=0;
 foyer.day=rgb(render(-2.,0,8));
 uniforms.uNight.value=1;
 mat.defines.PRIMITIVE=1;mat.needsUpdate=true;
 const sash=sample();
 // Aim the sun at the centre of the pane. Changing only direct radiance
 // must leave no solar highlight behind an opaque courtyard wall.
 uniforms.uNight.value=0;
 uniforms.uSun.value.set(0,1,3).normalize();
 function solar(){
  uniforms.uDirect.value.set(0,0,0);
  const shade=render(.217);
  uniforms.uDirect.value.set(1,.93,.81);
  return diff(shade,render(.217))[0]
 }
 // The graduate school sash uses a distinct material, with curtains
 // behind real mullions. Re-render the same view after moving the eye.
 uniforms.curtained.value=true;
 const day=render(.31),pan=diff(day,render(.31,.77)),repeat=diff(day,render(.31));
 const small=diff(day,render(.31,.004));
 const distant=diff(render(.31,0,73.9),render(.31,0,74.1));
 uniforms.curtained.value=false;
 const curtain={pan,small,repeat,distant,contrast:diff(day,render(.31))};
 const open=solar();
 uniforms.uOcc.value=tex(73,0,44,64).value;
 const blocked=solar();
 renderer.dispose();
 return {bay,sash,curtain,foyer,landing:landing.map(Math.round),open,blocked}
}
"""


def run():
    shading = (ROOT / 'src/shading.js').read_text()
    level = shading.split('const terrainLevelGL=`')[1].split('`;')[0]
    fog = shading.split('const fogGL=`')[1].split('`;')[0]
    shared = level + fog + shading.split('const sharedGL=terrainLevelGL+fogGL+`')[1].split('`;')[0]
    shelter = shading.split('const shelterGL=`')[1].split('`;')[0]
    glass = (ROOT / 'src/atlas.js').read_text().split('const glazingGL=`')[1].split('`;')[0]
    with sync_playwright() as pw:
        browser = view.launch(pw, 'soft')
        try:
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text[:1800]) if m.type == 'error' else None)
            page.add_script_tag(path=ROOT / 'assets/three.min.js')
            stats = page.evaluate(PROBE, [shared + shelter, glass])
            assert not errors, errors
            print(stats, flush=True)
            curtain = stats['curtain']
            assert curtain['contrast'][0] > 10 and curtain['pan'][0] > 3, curtain
            assert curtain['repeat'][1] == 0 and curtain['small'][1] < 8, curtain
            assert curtain['distant'][1] < 6, curtain
            foyer = stats['foyer']
            assert foyer['cover'] == [255, 0, 255], foyer
            assert foyer['night'][0] > foyer['day'][0] + 25, foyer
            assert foyer['high'][1] > foyer['low'][1] + 10, foyer
            assert foyer['pan'][0] > 5 and foyer['small'][1] < 10, foyer
            assert foyer['repeat'][1] == 0 and foyer['far'][1] < 6, foyer
            landing = stats['landing']
            assert min(landing) > 70 and max(landing) - min(landing) < 30, landing
            assert stats['open'] > 30 and stats['blocked'] < 2, stats
            for row in (stats['bay'], stats['sash']):
                warm, cool, vacant = row['warm'], row['cool'], row['vacant']
                assert warm[0] > warm[2] + 45 and cool[2] > cool[0], row
                assert min(cool[1], warm[1]) > vacant[1] + 40 and vacant[2] > vacant[0], row
                assert row['high'][1] > row['low'][1] + 30, row
                assert row['pan'][0] > 10 and row['step'][1] < 8, row
                assert row['far'][1] < 5 and row['repeat'][1] == 0, row
            print('PASS window colours, landing, foyer, shelter, motion, distance fade and solar occlusion')
        finally:
            browser.close()


if __name__ == '__main__':
    run()
