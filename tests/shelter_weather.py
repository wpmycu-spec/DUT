"""Check the actual WebGL precipitation shader in a private build.

Run python3 -B tests/shelter_weather.py. Render just one flake on black
and sample the brightest red channel while crossing each roof line.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from playwright.sync_api import sync_playwright
import build, view

PROBE = r"""
// Keep the real shader and material, substituting just a one-pixel height
// atlas for deterministic ground, canopy and building coverage.
window.seasonProbe=()=>{
 const view=new T.Scene(),eye=new T.PerspectiveCamera(57,1,.06,60),n=128;
 const rt=new T.WebGLRenderTarget(n,n),pixels=new Uint8Array(n*n*4);
 const attr=new T.Float32BufferAttribute([.4,.12,.7],3);
 const point=new T.Points(new T.BufferGeometry().setAttribute('position',attr),floating.material);
 point.frustumCulled=false;view.add(point);
 const atlas=new T.DataTexture(new Uint8Array([0,255,0,64]),1,1),actual=uniforms.uOcc.value;
 const stream=floating.geometry.getAttribute('position');
 renderer.setRenderTarget(rt);renderer.setClearColor(0,1);
 setU('uOcc',atlas);setU('uLevel',2800);
 function sample(s,time=0,light=s===1?1:0,wall=0,tree=255){
  season=s;night=light;
  setU('uTime',time);setU('uSeason',s);setU('uNight',night);
  atlas.image.data.set([wall,tree]);atlas.needsUpdate=true;
  const y=s===1?.62:2.28;
  eye.position.set(14.8,y,29.9);eye.lookAt(14.8,y,25.9);
  point.visible=driftVisible(eye.position);
  if(point.visible&&(floating.geometry.drawRange.count!==384||
     floating.geometry.getAttribute('position')!==stream))throw Error('changed drift budget');
  renderer.clear();renderer.render(view,eye);
  renderer.readRenderTargetPixels(rt,0,0,n,n,pixels);
  let r=0,g=0,b=0,peak=0,count=0;
  for(let i=0;i<pixels.length;i+=4){
   peak=Math.max(peak,pixels[i],pixels[i+1],pixels[i+2]);
   if(pixels[i]>2)count++;
   r+=pixels[i];g+=pixels[i+1];b+=pixels[i+2];
  }
  return {r,g,b,peak,count}
 }
 try{
  const spring=sample(0),autumn=sample(2),repeat=sample(0);
  const summer=Array.from({length:20},(_,i)=>sample(1,i*.2).peak);
  const hidden=[sample(1,0,0).peak,...[0,1,2].map(s=>sample(s,0,1,255).peak)];
  indoor='lab';hidden.push(sample(0).peak,sample(1).peak,sample(2).peak);
  indoor='';
  return {spring,autumn,summer,repeat,hidden,open:sample(0,0,0,0,0),err:renderer.getContext().getError()}
 }finally{
  indoor='';setU('uOcc',actual);renderer.setRenderTarget(null);
  point.geometry.dispose();rt.dispose();atlas.dispose();
 }
};

window.weatherProbe=()=>{
 const sceneP=new T.Scene(),cam=new T.PerspectiveCamera(55,1,.06,60);
 const rt=new T.WebGLRenderTarget(48,48);
 const attr=new T.Float32BufferAttribute([0,0,0],3);
 const point=new T.Points(new T.BufferGeometry().setAttribute('position',attr),floating.material);
 const pixels=new Uint8Array(48*48*4), frac=x=>x-Math.floor(x);
 point.frustumCulled=false;sceneP.add(point);
 renderer.setRenderTarget(rt);renderer.setClearColor(0,1);
 setU('uTime',0);setU('uLevel',512);
 season=3;night=0;indoor='';setU('uSeason',3);setU('uNight',0);
 // At t=0 undo the shader's wind offset and wrap the requested world
 // position back into the same 37 x 19 x 37 m cell as the seeded points.
 function energy(eye,target){
  const z=frac(target[2]/37);
  const x=frac((target[0]-.8*Math.sin(z*111))/37);
  attr.setXYZ(0,x,frac(target[1]/19),z);attr.needsUpdate=true;
  cam.position.set(...eye);cam.lookAt(...target);point.visible=driftVisible(cam.position);
  renderer.clear();renderer.render(sceneP,cam);renderer.readRenderTargetPixels(rt,0,0,48,48,pixels);
  let peak=0;
  for(let i=0;i<pixels.length;i+=4)peak=Math.max(peak,pixels[i]);
  return peak
 }
 const f=B.frame(-379.75,-339.5,-.923,B.g(-363,-324));
 const pv=z=>f.wp([0,2.41,z]);
 const h=B.frame(-1.86,19.19,.0091,B.g(-2,25)+1.19);
 const hall=z=>h.wp([0,1.69,z]);
 const lw=B.frame(-925,-470,1.345,B.g(-925,-470)).frame(0,-51.174,Math.PI);
 const west=(z,y=1.83,x=0)=>lw.wp([x,y,z]);
 const passage=(x,z)=>h.wp([x,.54,z]);
 const anchor=uniforms.uGradPorch.value;
 if(anchor.y<0)throw Error('graduate portico missing');
 const porch=B.frame(anchor.x,anchor.z,Math.asin(anchor.w),anchor.y);
 const graduate=z=>porch.wp([0,1.83,z]);
 const t=boyuanTube;
 const cases={
  graduate:[graduate(1.39),graduate(.57),graduate(5.72)],
  pavilion:[pv(0),pv(2.1),pv(4.8)],
  lxPass:[west(9.1),west(11.95),west(15.35)],
  lxGlass:[west(7.9,8),west(10.05,8),west(12.4,8)],
  lxSide:[west(7.9,1.83,6.25),west(10.05,1.83,6.25),west(12.4,1.83,6.25)],
  outside:[pv(5.7),pv(1.7),pv(8.7)],
  hall:[hall(-2.7),hall(-5.2),hall(6.6)],
  doors:[hall(3.1),hall(-2.2),hall(6.5)],
  portico:[hall(8.4),hall(2.6),hall(10.9)],
  westArch:[passage(-50.9,-3),passage(-50.9,-6),passage(-50.9,-10.2)],
  eastArch:[passage(54.36,-3),passage(54.36,-1.21),passage(54.36,1.42)],
  eastHall:[[66,1.7,34.909],[62,1.7,34.909],[56.5,1.7,34.909]],
  haishan:[[79,26.55,-743.3],[76,26.55,-743.3],[71,26.55,-743.3]],
  arts:[[219,17.62,-352.46],[222,17.62,-352.46],[227,17.62,-352.46]]
 };
 const stable={
  eave:[3.15,3.28,3.31,3.44].map(z=>energy(pv(z),pv(7.0))),
  door:[-.2,0,.2,5.3,5.8].map(z=>energy(hall(z),hall(8.6)))
 };
 for(const sign of [1,-1]){
  const portal=(d)=>{
   const s=sign>0?t.north+d:t.south-d;
   const [x,z]=t.pt(s,5);
   return [x,t.grade(s)+1.5,z]
  };
  for(const d of [-2,2])cases['portal'+sign+':'+d]=[portal(d),portal(6),portal(-6)];
  stable['threshold'+sign]=[-2,-1,0,1,2].map(z=>energy(portal(z),portal(-6)));
 }
 const peak=Object.fromEntries(Object.entries(cases).map(([k,[eye,inP,outP]])=>[k,[energy(eye,inP),energy(eye,outP)]]));
 // A point in the aisle is hidden only while riding. Aim at the same
 // point again after leaving, keeping the optical distance unchanged.
 function coach(){
  if(!campusBus.board(campusBus.stops[0].id))throw Error('failed to board');
  const root=campusBus.cabin;
  const world=(x,z)=>V3(x,1.68,z).applyQuaternion(root.quaternion).add(root.position).toArray();
  const samples=[];
  function check(){
   const eye=world(.446,.121),aisle=world(-.35,-1.92);
   samples.push([energy(eye,aisle),energy(eye,world(-.35,-3.62)),
     energy(eye,world(-.82,1.98)),energy(eye,world(-2.26,1.98))]);
   return [eye,aisle]
  }
  check();
  for(let i=0;i<18;i++)campusBus.sample(.4);
  check();campusBus.skip();
  const [eye,aisle]=check();
  campusBus.leave();
  return {samples,after:energy(eye,aisle)}
 }
 const coachSnow=coach();
 // One live lamp is well away from the flake. The next slot still holds
 // its last position after fading out. It must contribute nothing until
 // its light actually rises, irrespective of the first lamp's brightness.
 const sites=uniforms.uLampSite.value,tones=uniforms.uLampTone.value;
 const saved=[...sites,...tones].map(v=>v.clone());
 const [eye,,outP]=cases.doors,lit=()=>energy(eye,outP);
 // Read the actual point diameter from the vertex shader. Check both
 // limits on one seed, independent of the soft edge and the lamp fade.
 const appearance=point.material;
 const ruler=new T.ShaderMaterial({uniforms:appearance.uniforms,vertexShader:appearance.vertexShader,
   fragmentShader:`varying vec2 vLeaf;
     void main(){gl_FragColor=vec4(1./(32.*vLeaf.y),0.,0.,1.);}`});
 point.material=ruler;
 const flake=[96,16384].map(level=>{setU('uLevel',level);return lit()*32/255});
 point.material=appearance;ruler.dispose();setU('uLevel',512);
 setU('uNight',1);night=1;
 for(const tone of tones)tone.set(0,0,0,0);
 const unlit=lit();
 sites[0].set(500,500,500,1);tones[0].x=.53;
 sites[1].set(outP[0],outP[1]+1,outP[2],1);
 const lamps=[0,.08,.16,.24,.32].map(t=>{tones[1].x=t;return lit()});
 [...sites,...tones].forEach((v,i)=>v.copy(saved[i]));
 setU('uNight',0);night=0;
 const fade=[21,23,25,27,29,31,33].map(y=>{
  const p=new T.Vector3(0,y+terrain(0,0),0);
  return driftVisible(p)?uniforms.uDriftClip.value.w:0;
 });
 const fireflies=[0,.05,.1,.2,.3,.4].map(t=>{
  season=1;night=t;
  return driftVisible(cam.position)?uniforms.uDriftClip.value.w:0;
 });
 // Exercise actual rain fragments and their shared shelter mask. A manual
 // shower must work in summer, including while the sun is still up.
 season=1;setLighting(0);campusWeather.chooseSky('rain');
 const wet=Object.fromEntries(Object.entries(cases).map(([k,[eye,inP,outP]])=>[k,[energy(eye,inP),energy(eye,outP)]]));
 const coachRain=coach();
 const err=renderer.getContext().getError();
 renderer.setRenderTarget(null);rt.dispose();point.geometry.dispose();
 return {peak,wet,stable,fade,fireflies,unlit,lamps,coachSnow,coachRain,flake,err};
};

window.cycleProbe=()=>{
 const w=campusWeather,u=uniforms.uWeather.value,eye=camera.position;
 const initial=floating.geometry, stats=[];
 const tier=quality,lowPower=visualOptions.conserve,seeds=initial.getAttribute('position');
 const site=V3(-109,terrain(-109,163)+1.72,163);
 for(const [kind,counts] of [['rain',[1428,3339,5166]],['snow',[1254,4576,6292]]]){
  w.chooseSky(kind);
  for(const [level,save] of [[0,false],[1,false],[2,false],[2,true]]){
   quality=level;visualOptions.conserve=save;
   if(!driftVisible(site)||initial.drawRange.count!==counts[save?0:level]||
      initial.drawRange.count>seeds.count||initial.getAttribute('position')!==seeds)
    throw Error('precipitation density '+[kind,level,save,initial.drawRange.count]);
  }
 }
 quality=tier;visualOptions.conserve=lowPower;
 const balance=[.042,.013,-.016],luma=[.2126,.7152,.0722];
 const dawns=[];
 for(season=0;season<4;season++){
  setLighting(3);w.restore({weather:'fog'});
  const density=uniforms.uFogDensity,haze=uniforms.uHaze.value;
  if(w.icon!=='fog'||w.fade||u.x||u.z||driftVisible(site)||
     density.value<.008||scene.fog.density!==density.value)throw Error('missing night fog');
  const nightFog=haze.clone();
  indoor='read';lightChanges();w.update(0);
  if(density.value||scene.fog.density)throw Error('fog indoors');
  indoor='';lightChanges();w.update(0);
  if(!density.value||!haze.equals(nightFog))throw Error('lost fog on leaving');
  setLighting(0);w.update(0);
  if(haze.y<nightFog.y+.25||driftVisible(site))throw Error('day fog');
  w.chooseSky('clear');
  if(density.value||scene.fog.density>.002||w.icon)throw Error('fog did not clear');
  setLighting(0);w.restore({weather:'clear',skyTime:'auto',skyHour:6});
  const palette=()=>lightKeys.flatMap(k=>uniforms[k].value.toArray());
  const dawn=palette();
  if(abs(night-.16)>1e-6||uniforms.uAmbient.value.z<=uniforms.uAmbient.value.x||
     uniforms.uDirect.value.z>=uniforms.uDirect.value.x)throw Error('sunrise colour or duration');
  for(const old of dawns)
   if(max(...old.map((c,j)=>abs(c-dawn[j])))<.05)throw Error('indistinct dawns');
  dawns.push(dawn);
  w.chooseTime('sunrise');
  if(palette().some((c,j)=>abs(c-dawn[j])>1e-6))throw Error('preset dawn changed colour');
  setLighting(0);w.restore({weather:'auto',skyTime:'auto',skyHour:0});
  const p=V3(-109,terrain(-109,163)+1.72,163);
  const prev=uniforms.uSun.value.clone();
  let rain=0,snow=0,nightHours=0,leap=0,low=1,high=-1,angle=0;
  const stepsPerHour=60*4; // Average only. At 06:00 and 18:00 the two arcs balance.
  const marks=Array.from({length:25},(_,h)=>60*h+24/Math.sqrt(3)*Math.sin((h-6)*Math.PI/6));
  let hourIndex=0;
  for(let i=1;i<=24*stepsPerHour;i++){
   const old=night;
   w.update(.25);
   while(hourIndex<24&&marks[hourIndex+1]<=i*.25+1e-9)hourIndex++;
   const expected=hourIndex%24+'点';
   if(w.timeText()!==expected)throw Error('expected '+expected+' at step '+i+', got '+w.timeText());
   const sun=uniforms.uSun.value;
   if(Math.abs(sun.length()-1)>1e-6||sun.y<.04||
      sunLamp.position.clone().normalize().distanceTo(sun)>1e-6)throw Error('sun mismatch');
   if(!lightKeys.every(key=>uniforms[key].value.toArray().every(Number.isFinite)))throw Error('invalid light');
   const sky=uniforms.uSkyFill.value.elements,key=uniforms.uSunFill.value.elements;
   if(!sky.every(Number.isFinite)||!key.every(Number.isFinite))throw Error('invalid diffuse light');
   const sunlight=uniforms.uDirect.value;
   const gain=(.957+.224*uniforms.uEvening.value)*(1-.858*night)*(1-.42*uniforms.uBlueHour.value);
   // Clear daylight has a warmer key. Check each channel against its
   // calibrated clear-sky gain, fading to neutral under cloud or at night.
   const openSky=(1-night)*(1-u.y),clear=openSky*(1-uniforms.uBlueHour.value);
   let wallLight=0,groundLight=0;
   for(let j=0;j<3;j++){
    const direct=sunlight.getComponent(j)*gain*(1+balance[j]*clear);
    if(abs(key[j]-direct*direct)>1e-6)throw Error('stale daylight '+[season,i,j,key[j],direct*direct]);
    const base=sky[j],top=base+sky[j+3]+sky[j+6],bottom=base-sky[j+3]+sky[j+6];
    if(!(top>base&&base>bottom&&bottom>.0))
     throw Error('inverted sky and ground at '+[season,i,j,top,base,bottom]);
    // Over -1 <= normal.y <= 1, the derivative has its minimum
    // at one end. Three ordered samples alone can still hide a dip.
    if(sky[j+3]<2*abs(sky[j+6]))throw Error('reversed light gradient at '+[season,i,j]);
    wallLight+=luma[j]*base*base;
    groundLight+=luma[j]*bottom*bottom;
   }
   if(!(wallLight>groundLight))throw Error('inverted diffuse luminance '+[season,i]);
   if(w.fade<0||w.fade>1||!Number.isFinite(w.fade)||u.x<0||u.x>1)throw Error('invalid weather');
   if(i===6*stepsPerHour&&sun.x<.8||i===18*stepsPerHour&&sun.x>-.8)throw Error('sun did not cross campus');
   low=min(sun.y,low);high=max(sun.y,high);
   leap=max(leap,abs(old-night));angle=max(angle,prev.distanceTo(sun));prev.copy(sun);
   if(night>.99)nightHours++;
   if(!driftVisible(p))continue;
   if(u.x>.9)rain++;
   if(u.z===1&&w.fade>.9)snow++;
  }
  const hour=w.capture().skyHour;
  if(Math.min(hour,24-hour)>.001||!nightHours||leap>.017||angle>.015||high<.68)throw Error('clock discontinuity');
  if(season===3?rain||!snow:!rain||snow)throw Error('wrong seasonal shower');
  stats.push({season,rain,snow,nightHours,low,high,leap,angle});
  w.chooseSky('rain');quality=0;
  if(!driftVisible(p)||floating.geometry!==initial||initial.drawRange.count>1500)throw Error('mobile budget');
  indoor='read';if(driftVisible(p))throw Error('indoor rain');indoor='';
 }
 // The first winter walk must match the snow preset in both directions
 // and colours. Leave enough time to walk the threshold before nightfall.
 season=3;setLighting(2);w.restore();
 const frozen=lightKeys.concat('uSun').map(key=>uniforms[key].value.clone());
 w.restore({weather:'auto',skyTime:'auto',skyHour:18.62,autoSeason:true});
 if(w.timeText()!=='18点'||w.period!==2||w.fade<.7||night!==.49||u.z!==1||
    lightKeys.concat('uSun').some((key,i)=>uniforms[key].value.distanceTo(frozen[i])>1e-6))
  throw Error('blue hour mismatch');
 w.update(30);
 if(uniforms.uBlueHour.value<.99||night>.5)throw Error('brief winter dusk');
 const blue=w.capture();
 w.update(90);
 if(w.hour<=20||w.hour>=20.87||uniforms.uBlueHour.value<=0)throw Error('winter dusk cut short');
 // Check the same 21:07 scene after the new, longer dusk.
 w.update(-w.secondsSince(21.12));
 if(abs(w.hour-21.12)>1e-7||uniforms.uBlueHour.value!==0||night<.99)throw Error('frozen clock');
 w.restore(blue);
 if(uniforms.uBlueHour.value<.99||night>.5)throw Error('blue hour reload');
 // A summer walk gets clear skies before the first cloud front. Preserve
 // the exact stage of a shower, including its light, across save/load.
 season=1;setLighting(0);w.restore({weather:'auto',skyTime:'auto',skyHour:7.55,autoSeason:true});
 w.update(120);if(u.x||u.y)throw Error('arrival clouded over');
 w.update(90);
 if(u.x<.95||u.y<.85)throw Error('storm missing');
 const saved=w.capture(),wetLight=uniforms.uDirect.value.clone();
 w.chooseSky('clear');w.restore(saved);
 if(!w.autoSeason||u.x<.95||wetLight.distanceTo(uniforms.uDirect.value)>1e-6)throw Error('storm reset');
 w.update(100);if(u.x||u.y)throw Error('sky did not clear');
 const today=w.capture().weatherPhase;
 w.update(w.dayMinutes*60);
 if(abs(w.capture().weatherPhase-today)<.03)throw Error('rain repeats at the same hour every day');
 season=1;setLighting(0);
 // The clock may cross midnight without advancing the season. At 04:00
 // the full terrain material and sun must agree on the next season.
 const fromFour=h=>60*(h-4)+24/Math.sqrt(3)*Math.sin((h-6)*Math.PI/6)+12;
 w.restore({...saved,skyHour:23.75});
 for(const expected of [2,3,0,1]){
  w.update(fromFour(24)-fromFour(23.75));
  if(w.timeText()!=='0点'||season===expected)throw Error('early season change');
  w.update(1440-fromFour(24)-.25);
  if(season===expected)throw Error('season changed before 4');
  if(expected===3){
   prepareCampusView(.25,{});
   if(!winterField.value)throw Error('missing shoreline on the first winter frame');
  }else w.update(.25);
  if(w.timeText()!=='4点'||w.fade>.001||u.x>.001||u.y<.8||season!==expected||uniforms.uSeason.value!==season||
     !!terrainMaterial.defines.WINTER_GROUND!==(season===3))throw Error('wrong season at dawn');
  w.update(fromFour(23.75));
 }
 w.chooseTime('sunset');w.update(w.dayMinutes*60);
 if(season!==1||w.timeText()!=='日落')throw Error('fixed time advanced');
 w.chooseTime('auto');w.cycleSeasons(false);w.update(w.dayMinutes*60);
 if(season!==1||w.timeText()!=='18点')throw Error('manual season changed');
 season=3;setLighting(0);w.restore({weather:'clear'});if(driftVisible(eye))throw Error('clear winter');
 w.restore();if(!driftVisible(V3(-109,1.72,163))||u.x||u.y||u.z||u.w)throw Error('winter restore');
 return stats
};
"""


def main():
    with TemporaryDirectory() as d, sync_playwright() as pw:
        html = Path(d) / 'shelter.html'
        build.build(True, dest=html)
        source = html.read_text(encoding='utf-8')
        token = 'window.onload=()=>initWorld'
        assert source.count(token) == 1
        html.write_text(source.replace(token, PROBE + token), encoding='utf-8')
        browser = view.launch(pw, 'soft')
        server, url = view.local_preview(html)
        try:
            page = browser.new_page(viewport={'width': 640, 'height': 480})
            errors = []
            page.on('pageerror', lambda m: errors.append(str(m)))
            page.on('console', lambda m: errors.append(m.text[:1400]) if m.type == 'error' else None)
            page.route('**/*', lambda r: r.continue_() if r.request.url == url else r.abort())
            page.goto(url, timeout=150000)
            page.wait_for_function("window.ready || window.error", timeout=240000)
            if page.evaluate("window.error"):
                raise RuntimeError(page.evaluate("window.error"))
            drift = page.evaluate('seasonProbe()')
            print('Seasonal fragments', drift)
            assert not errors and not drift['err'], errors
            petal, leaf = drift['spring'], drift['autumn']
            assert petal == drift['repeat'] and petal['count'] > 40
            assert petal['r'] > petal['g'] and petal['b'] > .5 * petal['r']
            assert leaf['count'] > 40 and leaf['r'] > leaf['g'] > 2 * leaf['b']
            assert max(drift['summer']) > 100 and min(drift['summer']) < 25
            assert 0 < drift['open']['peak'] < .4 * petal['peak']
            assert not any(drift['hidden'])
            report = page.evaluate("weatherProbe()")
            assert not errors, errors
            assert report['err'] == 0
            for diameter, original in zip(report['flake'], (3.8, 22)):
                assert abs(diameter - original * 1.10) < .08, report['flake']
            print('PASS minimum and maximum snow diameter', report['flake'])
            for kind in ('coachSnow', 'coachRain'):
                coach = report[kind]
                for aisle, street, seat, outside in coach['samples']:
                    assert not aisle and not seat and min(street, outside, coach['after']) > 4, coach
                print('PASS moving cabin', kind, coach)
            for name, (inner, outer) in report['peak'].items():
                assert inner == 0 and outer > 70, (name, inner, outer)
            for name, (inner, outer) in report['wet'].items():
                assert inner == 0 and outer > 4, (name, inner, outer)
            for name, samples in report['stable'].items():
                assert min(samples) > 70 and max(samples) - min(samples) <= 8, (name, samples)
            lamps = report['lamps']
            assert lamps[0] == report['unlit'] and lamps[-1] > lamps[0] + 20, lamps
            assert all(a < b for a, b in zip(lamps, lamps[1:])), lamps
            print('PASS snow with a fading lamp', lamps)
            for values in (report['fade'][::-1], report['fireflies']):
                assert values[0] == 0 and values[-1] == 1, values
                assert all(a < b for a, b in zip(values, values[1:])), values
            print('PASS shelter and portal weather', report['peak'], report['stable'])
            stats = page.evaluate('cycleProbe()')
            assert len(stats) == 4 and not errors, errors
            print('PASS four day/night cycles, moving sun, seasonal showers, mobile particle budget', stats)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
