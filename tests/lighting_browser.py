"""Sweep real glazing, sky and receiver shaders over controlled depth steps."""
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import view


PROBE = r"""
([shared,windows,rooms])=>{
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
 Object.assign(uniforms,{uLow:U(0),uShadowOn:U(1),uTap:U(1/32),uSunMap:U(depth),uShadowBasis:U(new T.Matrix3()),
  uSunMatrix:U(new T.Matrix4().makeScale(1/16,1/16,-1/16)),uShadowPitch:U(new T.Vector2(1,1/32)),
  uHaze:U(V(.80,.82,.86)),uReflection:U(0),uClip:U(2.96),uFineLight:U(0),
  uShadowHistory:U(0),uPriorSunMap:U(depth),uPriorSunMatrix:U(new T.Matrix4()),uPriorShadowBasis:U(new T.Matrix3()),
  shadowTest:U(0),slopeTest:U(0),uChamber:U(new T.Vector4(5000,6,12,5)),
  uOpenings:U(new T.Vector4(.4,4,8,2)),uRoomSun:U(new T.Vector4())});
 function sampleMap(r,g,b){
  const t=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1);
  t.needsUpdate=true;
  return U(t)
 }
 Object.assign(uniforms,{uGrain:sampleMap(170,191,128),uSurface:sampleMap(81,122,53),
   uAO:sampleMap(255,0,0),uGrowth:U(new T.Vector4()),uSeasonTurn:U(0)});
 const material=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:shared+windows+rooms+`
   uniform float shadowTest,slopeTest;
   void main(){
    if(shadowTest>9.){
     // A single crown in the reflected courtyard, then the same
     // sunlight on the ground directly below the glass.
     vec3 p=vec3(0.,6.,0.),sky=vec3(.81,.87,.94);
     float shade=courtyardMask(p,vec2(0.,-7.5));
     float tree=traceCourtyard(p,vec3(0.,0.,-1.),vec2(1.,0.),sky,8.).r;
     float ground=traceCourtyard(p,vec3(0.,-1.,0.),vec2(1.,0.),sky,8.).b;
     gl_FragColor=vec4(shade,tree,ground,1.);return;
    }
    if(shadowTest<0.){
     // Scan a strip of floor parallel to a side window or the glazed court.
     float along=(gl_FragCoord.x-128.)*.04;
     vec3 p=uChamber.x==5600.?vec3(5600.+along,0.,-10.):vec3(uChamber.x+4.,0.,along);
     vec2 light=roomLightField(p,vec3(0.,1.,0.),slopeTest);
     gl_FragColor=vec4(light,0.,1.);return;
    }
    if(shadowTest>1.25){
     vec3 ray=vec3(-gl_FragCoord.x,6.,gl_FragCoord.y);
     gl_FragColor=vec4(air(vec3(.184,.124,.09),ray*(shadowTest-1.)),1.);
     return;
    }
    if(shadowTest>.5){
     if(slopeTest>.0){
      float x=(gl_FragCoord.x-128.)*.011;
      vec3 normal=vec3(sqrt(1.-slopeTest*slopeTest),0.,slopeTest);
      vec3 p=vec3(x,0.,-normal.x*x/slopeTest);
      gl_FragColor=vec4(vec3(directShadow(p,normal)),1.);
      return;
     }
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
 // Consecutive projections must blend occlusion, not two raw depths.
 // A high-contrast boundary and different sun bases expose stale matrices.
 const prior=new T.DataTexture(new Uint8Array(32*32*4).fill(135),32,32);
 prior.needsUpdate=true;
 const prevM=new T.Matrix4().makeScale(1/18,1/16,-1/16).setPosition(.144,.04,.03);
 const prevB=new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationY(.34));
 const sunM=uniforms.uSunMatrix.value,basis=uniforms.uShadowBasis.value;
 uniforms.uPriorSunMap.value=prior;
 uniforms.uPriorSunMatrix.value=prevM;uniforms.uPriorShadowBasis.value=prevB;
 stats.transition=[];
 for(const simple of [0,1]){
  uniforms.uLow.value=simple;
  uniforms.uSunMap.value=prior;uniforms.uSunMatrix.value=prevM;uniforms.uShadowBasis.value=prevB;
  const older=receiver(0);
  uniforms.uSunMap.value=depth;uniforms.uSunMatrix.value=sunM;uniforms.uShadowBasis.value=basis;
  const newer=receiver(0);
  let error=0,changed=0;
  for(const weight of [1,.75,.5,.25,0]){
   uniforms.uShadowHistory.value=weight;
   const current=receiver(0);
   for(let i=0;i<current.length;i+=4){
    if(weight===1&&Math.abs(older[i]-newer[i])>32)changed++;
    const expected=older[i]*weight+newer[i]*(1-weight);
    error=Math.max(error,Math.abs(current[i]-expected))
   }
  }
  if(error>1.01||changed<100)throw Error('Shadow blend '+[changed,error]);
  stats.transition.push({changed,error});
 }
 uniforms.uLow.value=0;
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
 // An oblique, perfectly flat receiver should remain lit across texel
 // boundaries, even with a low winter sun. A parallel occluder must
 // still cast a solid shadow. Both the 4- and 9-tap kernels are checked.
 const slopeMap=new T.DataTexture(new Float32Array(32*32*4),32,32,T.RGBAFormat,T.FloatType);
 uniforms.uSunMap.value=slopeMap;
 uniforms.uSunMatrix.value.makeScale(1/16,1/16,-1/64);
 uniforms.uShadowPitch.value.set(1,1/128);
 uniforms.shadowTest.value=1;
 stats.slope=[];
 for(const cos of [.073,.12,.35,.83])for(const simple of [0,1]){
  uniforms.uReflection.value=simple;
  uniforms.slopeTest.value=cos;
  const gradient=Math.sqrt(1-cos*cos)/cos;
  const sweep=occluder=>{
   const buf=slopeMap.image.data;
   for(let j=0;j<32*32;j++){
    const z=.5+((j%32-15.5)*gradient-occluder)/128;
    buf[4*j]=Math.max(0,Math.min(1,z));
   }
   slopeMap.needsUpdate=true;
   const pixels=receiver(0);
   let minimum=255,maximum=0;
   for(let i=0;i<4*w;i+=4){
    minimum=Math.min(minimum,pixels[i]);maximum=Math.max(maximum,pixels[i])
   }
   return [minimum,maximum]
  };
  stats.slope.push([cos,simple,sweep(0)[0],sweep(9)[1]])
 }
 // Direct light must enter from the glazed side. Clouds, solid walls
 // and a grazing ray remove the beam but keep diffuse window light.
 uniforms.shadowTest.value=-1;
 function room(x,sx,sz,gain=1,low=0){
  uniforms.uChamber.value.x=x;
  uniforms.uRoomSun.value.set(sx,.5,sz,gain);
  uniforms.slopeTest.value=low;
  renderer.render(scene,camera);
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buf);
  if(gl.getError()||gl.isContextLost())throw Error('Room light readback');
  let sky=0,beam=0;
  for(let j=0;j<w*4;j+=4){sky=Math.max(sky,buf[j]);beam=Math.max(beam,buf[j+1])}
  return [sky,beam]
 }
 stats.rooms=[room(6000,.8,0),room(5600,0,-.8),room(6000,-.8,0),room(5600,0,.8),
              room(6000,.8,0,0),room(6000,.8,0,1,1),room(5000,.01,.8)];
 // Hold the calendar on either side of the turn with the very same
 // dormant canopy and no snow. The thawed window must be identical.
 for(let i=0;i<tile.length;i+=4)if(tile[i]){tile[i]=0;tile[i+1]=121}
 occ.needsUpdate=true;
 uniforms.shadowTest.value=10;uniforms.uNight.value=0;
 function courtyard(season,turn,bare){
  uniforms.uSeason.value=season;uniforms.uSeasonTurn.value=turn;
  uniforms.uGrowth.value.set(1-bare,0,0,bare);
  renderer.render(scene,camera);
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);
  return Array.from(buf.subarray(0,3))
 }
 stats.courtyard=[courtyard(3,0,1),courtyard(3,1,1),courtyard(0,1,1),
                  courtyard(0,.5,.5),courtyard(0,0,0)];
 if(gl.getError()||gl.isContextLost())throw Error('courtyard readback');
 renderer.dispose();
 return stats
}
"""


def run():
    shading = (ROOT / 'src/shading.js').read_text()
    level = shading.split('const terrainLevelGL=`')[1].split('`;')[0]
    fog = shading.split('const fogGL=`')[1].split('`;')[0]
    shared = level + fog + shading.split('const sharedGL=terrainLevelGL+fogGL+`')[1].split('`;')[0]
    glazing = (ROOT / 'src/atlas.js').read_text().split('const glazingGL=`')[1].split('vec2 windowPitch(')[0]
    rooms = (ROOT / 'src/rooms.js').read_text().split('function roomLightFieldGL(){return `')[1].split('`')[0]
    with sync_playwright() as pw:
        browser = view.launch(pw, 'soft')
        try:
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.add_script_tag(path=ROOT / 'assets/three.min.js')
            stats = page.evaluate(PROBE, [shared, glazing, rooms])
            assert not errors, errors
            for key, minimum in [('roof', 140), ('cloud', 40)]:
                # A flat or missing reflection is not a smooth transition.
                assert stats[key]['range'] > minimum and stats[key]['peak'] < 12, stats
            assert stats['shade']['levels'] > 40 and not stats['shade']['changed'], stats
            ice, thaw, bare, half, leaf = stats['courtyard']
            assert thaw == bare and ice[2] > bare[2] + 45, stats
            assert bare[0] + 30 < half[0] < leaf[0] - 30 and bare[1] > leaf[1] + 40, stats
            assert all(lit == 255 and dark == 0 for _, _, lit, dark in stats['slope']), stats
            assert all(sky > 100 for sky, _ in stats['rooms']), stats
            assert all(beam > 130 for _, beam in stats['rooms'][:2]), stats
            assert all(beam == 0 for _, beam in stats['rooms'][2:]), stats
            print('PASS glass, windows, blue-hour sky and fixed shadow map', stats, flush=True)
        finally:
            browser.close()


if __name__ == '__main__':
    run()
