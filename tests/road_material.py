"""Render one stretch of asphalt with the real terrain shader and controlled sky.
Run python3 -B tests/road_material.py. No campus assembly or saved game is needed.
"""
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build, view

PROBE = r"""
window.roadProbe=async()=>{
 // Sample the landscape atlas on the centreline of each through road
 // at the survey boundary. Include both axes and both directions.
 {
  const original=basePlan;
  basePlan=makeCanvas(1);
  const mask=await districtMask([],[]);
  basePlan=original;
  const {data,width,height}=mask.image,seen=[0,0,0,0];
  const pixel=(side,across,d)=>{
   const x=floor(width*(.5+across/3328)),y=floor(height*(1-.25*(side+(d+24)/416)));
   return data[y*width+x]
  };
  for(const r of world.roads){
   if(r.below||r.w<6||['footway','path','steps','pedestrian'].includes(r.k))continue;
   for(let i=1;i<r.p.length;i++){
    const [a,b]=r.p[i-1],[x,z]=r.p[i];
    for(const [side,u,v] of [[0,-1360-b,-1360-z],[1,b-840,z-840],[2,-1500-a,-1500-x],[3,a-1060,x-1060]]){
     if(u===v||u*v>0)continue;
     const t=u/(u-v),lateral=side>=2;
     const across=lateral?mix(b,z,t)+260:mix(a,x,t)+220;
     if(abs(across)>(lateral?1100:1280))continue;
     if(pixel(side,across,0)<(compactMaps?165:210))throw Error('Road cut off at '+side+' / '+across);
     seen[side]++
    }
   }
  }
  if(min(...seen)<4||pixel(1,-749.53+220,81.62)<220)throw Error('Missing road continuation');
  mask.dispose()
 }
 // The map and the near surface must replay the painted road width.
 // At this junction the surveyed asphalt replaces a narrower map line.
 {
  const line=[[-131.3,-29.4],[-128,75.6]],p=[[-129.3,34.4],[-118,34.4]];
  const card=makeCanvas(256),pen=card.getContext('2d',{willReadFrequently:true});
  const angle=atan2(3.3,105),x=-131.3+3.3*(34.4+29.4)/105;
  function centre(scale){
   pen.setTransform(scale,0,0,scale,128-x*scale,128-34.4*scale);
  }
  centre(16);
  recordPlan=true;
  stamp(pen,line,surfaceColors.road,7.3);
  stamp(pen,line,surfaceColors.asphalt,8.096);
  stamp(pen,p,surfaceColors.path,2.779,false,{type:'path'});
  recordPlan=false;
  const path=pavement.items.at(-1);
  if(path.cuts?.length!==1||path.cuts[0].w!==8.096||kerbEnds(line,3,'path'))
   throw Error('Incorrect kerb selection');
  for(const scale of [16,8]){
   if(scale===8){
    centre(scale);
    stamp(pen,line,surfaceColors.asphalt,8.096);
    stamp(pen,path.p,path.c,path.w,false,path)
   }
   const sample=t=>pen.getImageData(128+Math.floor(t*scale/cos(angle)),128,1,1).data[0];
   if(sample(2.1)>125||sample(3.86)>125||sample(4.26)<163)throw Error('Lane cap crossed asphalt');
   pen.fillStyle='#fff';pen.fillRect(x-.6,33.8,1.2,1.2);
   if(sample(0)!==255)throw Error('Kerb clipped the next crossing')
  }
 }
 // At the bridge, check both edges of the oblique road at 16 texels/m.
 // Two opposing paths must keep the stone lip and the full 3.55 m opening.
 {
  const lane=world.roads.find(r=>r.id===544369563),[[x,z],[u,v]]=lane.p.slice(2,4);
  const f=B.frame(x,z,atan2(u-x,v-z)).frame(0,12.8),pen=makeCanvas(256).getContext('2d',{willReadFrequently:true});
  pen.fillStyle=surfaceColors.curb;pen.fillRect(0,0,256,256);
  pen.setTransform(16,0,0,16,128-16*f.x,128-16*f.z);
  recordPlan=true;
  stamp(pen,[[x,z],[u,v]],surfaceColors.road,lane.w,false,null,1/16);
  for(const s of [-1,1])stamp(pen,[f.pt(0,0),f.pt(s*7,0)],surfaceColors.path,3.55,false,{type:'path'});
  recordPlan=false;
  const {data}=pen.getImageData(0,0,256,256),ramps=[0,0];
  const [road,stone,path]=[surfaceColors.road,surfaceColors.curb,surfaceColors.path].map(c=>rgb(c)[0]);
  let area=0;
  for(let j=0;j<256;j++)for(let i=0;i<256;i++){
   const r=data[4*(j*256+i)];
   if(r<stone)area+=(stone-r)/(stone-road);
   if(r>road+3&&r<stone-3)ramps[(i-128)*f.c>(j-128)*f.s?1:0]++;
  }
  // Each edge runs 256/cos(angle) pixels. The two offset strokes should
  // cover between 1.25 and 2.25 partially filled texels per unit length.
  if(abs(area*f.c/(16*256)-lane.w)>.03||ramps.some(n=>n*f.c/256<1.25||n*f.c/256>2.25))
   throw Error('Diagonal road coverage '+[area,ramps]);
  function red(d,t=0){
   const [a,b]=f.pt(d,t);
   return data[4*(floor(128+16*(a-f.x))+256*floor(128+16*(b-f.z)))]
  }
  for(const s of [-1,1])for(const t of [-1,1]){
   if(red(s*2.78)!==road||red(s*3)!==stone||red(s*3.32,t*1.67)!==path||red(s*3.32,t*1.88)!==stone)
    throw Error('Bridge crossing leaked at '+[s,t]);
  }
 }
 const w=128,h=80,target=new T.WebGLRenderTarget(w,h);
 const road=new T.Scene(),cam=new T.PerspectiveCamera(57,w/h,.08,64);
 const plane=new T.PlaneGeometry(68,62).rotateX(-Math.PI/2).translate(-59,0,-195);
 terrainMaterial=makeGroundMaterial(false);
 const ground=new T.Mesh(plane,terrainMaterial);
 road.add(ground);
 const solid=(r,g,b,a=255)=>{
  const t=new T.DataTexture(new Uint8Array([r,g,b,a]),1,1);
  t.needsUpdate=true;return t
 };
 // Match the roof, crown and grade encoding in buildSkyline.
 const sky=solid(0,0,0,64),wall=solid(68,0,94,64),crown=solid(1,84,113,64);
 const paint=rgb(surfaceColors.asphalt);
 const asphalt=solid(...paint),tracks=solid(...paint.map(value=>value-9));
 setU('uSurface',asphalt);setU('uLocalPlan',asphalt);setU('uAO',solid(254,254,254));
 reg('uBlade',asphalt);reg('uLabSketch',asphalt);
 setU('uPlanCenter',new T.Vector2(-59,-176));setU('uTime',3);
 renderer.setRenderTarget(target);
 function render(occ,rain,detail=1,offset=0,film=rain){
  setU('uOcc',occ);setU('uFineLight',detail);setU('uLow',1-detail);
  uniforms.uWeather.value.x=rain;setU('uWet',film);
  cam.position.set(-59,1.67,-166+offset);cam.lookAt(-59,.19,-172+offset);
  return sample()
 }
 function sample(){
  const px=new Uint8Array(w*h*4);
  renderer.render(road,cam);
  if(renderer.info.render.calls!==1)throw Error('Expected a single road submission');
  renderer.readRenderTargetPixels(target,0,0,w,h,px);
  return px
 }
 const same=(a,b)=>a.every((v,i)=>v===b[i]);
 const green=px=>{
  let total=0;
  for(let i=1;i<px.length;i+=4)total+=px[i];
  return total/(w*h)
 };
 season=1;setLighting(0);
 // A tree or wall darkens the wet reflection more than the dry binder.
 const dry=green(render(sky,0)),covered=green(render(wall,0));
 const wet=render(sky,1),rain=green(wet);
 const facade=green(render(wall,1)),tree=green(render(crown,1));
 if(!(dry>covered&&rain>tree&&rain-facade>dry-covered))throw Error('Missing wet skyline');
 if(same(wet,render(sky,1,1,-.076))||!same(wet,render(sky,1)))throw Error('Unstable road after camera motion');
 if(!same(render(sky,1,0),render(wall,1,0)))throw Error('Skyline on low detail');
 // The drying film still reflects the sky. Turning off the droplets
 // leaves no animated strikes behind on the wet surface.
 const puddles=render(sky,0,1,0,.69);
 setU('uTime',4.23);
 if(!same(puddles,render(sky,0,1,0,.69))||same(puddles,render(sky,0))||same(wet,render(sky,1)))
  throw Error('Wrong drying or rain animation');
 setU('uTime',3);
 // Use the real plan projection and ranked fan mask. A tree beside this
 // ordinary road should leave a sparse, stable patch only in autumn.
 function planted(type){
  const canvas=makeCanvas(1792,1540),ctx=projected(canvas);
  ctx.fillStyle=surfaceColors.asphalt;ctx.fillRect(-1500,-1360,2560,2200);
  mapGinkgoFall(canvas,[{x:-57.2,z:-170,h:10,type},{x:38,z:-171,h:12,type:'ginkgo'}]);
  return canvasTex(canvas,false,1)
 }
 const plain=planted('pine'),gold=planted('ginkgo'),blades=await lawnDetailTexture();
 setU('uBlade',blades);
 const fans=[];
 for(const detail of [0,1]){
  setU('uOcc',sky);setU('uFineLight',detail);setU('uLow',1-detail);
  uniforms.uWeather.value.x=0;setU('uWet',0);
  cam.position.set(-58,.89,-168);cam.lookAt(-58,.04,-169.41);
  const probe=plan=>{setU('uSurface',plan);return sample()};
  season=2;setLighting(0);
  const bare=probe(asphalt),other=probe(plain),near=probe(gold);
  if(!same(bare,other)||!same(near,probe(gold)))throw Error('Leaves under a pine or moving with the camera');
  let count=0;
  for(let i=0;i<near.length;i+=4)
   if(near[i]-bare[i]>9&&near[i+2]<bare[i+2])count++;
  if(count<10||count>w*h*.12)throw Error('Ginkgo coverage '+[detail,count]);
  fans.push(count);
  season=1;setLighting(0);
  if(!same(probe(plain),probe(gold)))throw Error('Ginkgo litter in summer');
 }
 setU('uBlade',asphalt);setU('uSurface',asphalt);
 plain.dispose();gold.dispose();blades.dispose();
 setU('uReflection',1);setU('uClip',-1);
 const mirror=render(sky,1);
 if(green(mirror)<10||!same(mirror,render(wall,1)))throw Error('Skyline in mirror pass');
 setU('uReflection',0);
 // Keep the blue running track and green courts diffuse.
 for(const color of [surfaceColors.blueTrack,surfaceColors.court]){
  const rubber=solid(...rgb(color));
  setU('uSurface',rubber);setU('uLocalPlan',rubber);
  if(!same(render(sky,1),render(wall,1)))throw Error('Road reflection on rubber');
 }
 setU('uSurface',asphalt);setU('uLocalPlan',asphalt);
 // Render one lamp image on wet aggregate, without an emitter sprite,
 // street atlas, window spill or a second view. Its long axis must follow
 // the line back to the observer. No streak on a dry road or low tier.
 season=1;setLighting(3);setU('uStreet',solid(0,0,0));
 const source=uniforms.uRoadLight.value[0],tint=uniforms.uRoadTint.value[0];
 const off=render(sky,1),low=render(sky,1,0),dust=render(sky,0);
 source.set(-59,-171,0,-1);tint.set(1,.76,.46,.68);
 const pool=render(sky,1);
 let arc=0,amber=0,blue=0,peak=0,centre=0,core=0;
 for(let i=0;i<pool.length;i+=4){
  const x=(i/4)%w+.5,d=pool[i]-off[i];
  if(d<=3)continue;
  arc++;amber+=d;blue+=pool[i+2]-off[i+2];peak=Math.max(peak,d);
  centre+=d*x;if(Math.abs(x-w*.5)<w*.07)core+=d
 }
 const streak={pixels:arc,centre:centre/amber,concentration:core/amber,amber,blue,peak};
 if(!(arc>100&&amber>blue*1.5&&blue>0&&peak>42&&
     Math.abs(streak.centre-w*.5)<3&&streak.concentration>.60))
  throw Error('Wet light footprint '+JSON.stringify(streak));
 if(!same(low,render(sky,1,0))||!same(dust,render(sky,0)))throw Error('Unwanted lamp streak');
 if(!same(pool,render(sky,1)))throw Error('Rain did not return to the same lamp');
 tint.w=0;
 if(!same(off,render(sky,1)))throw Error('Retired lamp left a streak');
 uniforms.uWeather.value.x=0;setU('uWet',0);
 season=3;setLighting(0);
 const snow=green(render(sky,0));
 setU('uLocalPlan',tracks);
 const ruts=green(render(sky,0));
 if(!(snow>ruts&&ruts>10))throw Error('Missing snow compaction');
 // Drive the same material across the bend and then across the threshold.
 // Use uniform patches to separate the shader from plan and mesh changes.
 // The ground shader consumes world-space vertices directly.
 let ox=-59,oz=-195;
 const place=(x,z,ink)=>{
  plane.translate(x-ox,0,z-oz);ox=x;oz=z;
  setU('uPlanCenter',new T.Vector2(x,z));
  setU('uLocalPlan',ink);setU('uSurface',ink)
 };
 const difference=(a,b)=>{
  let n=0;
  for(let i=0;i<a.length;i+=4)
   if(Math.abs(a[i+1]-b[i+1])>1)n++;
  return n
 };
 const turn=uniforms.uWestTurn.value;
 setU('uWestRadius',4.56);
 function atTurn(x,z,ink){
  place(x,z,ink);cam.position.set(x-2.4,1.66,z+.34);cam.lookAt(x+.36,0,z);
  turn.set(-71.8,154.9,-2.5/11.4,-2.6/46.9);
  const on=sample();turn.x=-1e4;
  return difference(on,sample())
 }
 const tyrePixels=atTurn(-63,156.8,asphalt);
 season=1;setLighting(0);
 const walk=solid(...rgb(surfaceColors.pinkwalk));
 const jointPixels=atTurn(-72,165.45,walk);
 if(tyrePixels<50||jointPixels<100)throw Error('Missing west bend '+[tyrePixels,jointPixels]);
 // Replay both sides of the 11.5 cm white line by the lake. With one
 // identical solid texel in each plan, only the close joint mask changes.
 function lakePaint(colour,x=-326.46){
  const ink=solid(...colour);
  place(x,-314,ink);cam.position.set(x-1.8,1.54,-314);cam.lookAt(x,0,-314);
  const near=sample();setU('uPlanCenter',new T.Vector2(x+96,-314));
  const count=difference(near,sample());ink.dispose();
  return count
 }
 const trackEdges=['track','lawn'].map(k=>rgb(surfaceColors[k]).map((c,i)=>round((c+rgb(surfaceColors.white)[i])*.5)));
 for(const colour of trackEdges){
  if(lakePaint(colour)<100||lakePaint(colour,-171)>0)throw Error('Lake paint joints '+colour)
 }
 for(const k of ['curb','path','brick']){
  if(lakePaint(rgb(surfaceColors[k]))>0)throw Error('Lost lakeside paving '+k)
 }
 const c=Math.cos(-1.349),s=Math.sin(-1.349);
 const gate=(x,y,z)=>[-91.21+c*x+s*z,y,159.24-s*x+c*z];
 place(-91.21,159.24,walk);
 cam.position.set(...gate(.3,1.66,10.6));cam.lookAt(...gate(.3,0,5.4));
 const base=uniforms.uGateBase.value;
 uniforms.uGateAxis.value.set(c,s);base.set(...gate(0,0,0));
 const bare=sample();base.y=-1e4;
 if(!same(bare,sample()))throw Error('Gate powder in summer');
 ground.material=terrainMaterial=makeGroundMaterial(true);
 season=3;setLighting(2);
 const fresh=sample();base.y=0;
 const walked=sample(),footPixels=difference(walked,fresh);
 if(footPixels<50||footPixels>w*h*.48)throw Error('Gate compaction area '+footPixels);
 base.y=-1e4;
 if(!same(fresh,sample()))throw Error('Gate tracks changed across frames');
 // Three isolated fixtures in the margin of the atlas. Place them
 // exactly on texel centres to compare the falloff at different heights.
 const width=compactMaps?896:1280,height=round(width*2200/2560);
 const z=2200*22.5/height-1360;
 for(const i of [20,60,100]){
  const x=2560*(i+.5)/width-1500;
  glows.push([x,terrain(x,z)+(i===60?2:7),z,1.44,'#ffefc0'])
 }
 setU('uStreet',null);
 bakeStreetLight();
 const texture=uniforms.uStreet.value,ctx=texture.image.getContext('2d');
 const pixel=i=>Array.from(ctx.getImageData(i,22,1,1).data).slice(0,3);
 const centreLamp=pixel(20),spill=pixel(23),nearby=pixel(63);
 if(centreLamp.some((c,i)=>Math.abs(c-pixel(100)[i])>1)||
    !(centreLamp[0]>centreLamp[1]&&centreLamp[1]>centreLamp[2]&&
      centreLamp[0]>spill[0]&&spill[0]>nearby[0]+8&&pixel(30)[0]===0))
  throw Error('Light pools '+JSON.stringify({centreLamp,spill,nearby}));
 bakeStreetLight();
 if(texture!==uniforms.uStreet.value)throw Error('Redundant light map');
 if(renderer.getContext().getError())throw Error('Terrain WebGL error');
 renderer.setRenderTarget(null);target.dispose();plane.dispose();
 return {dry,covered,rain,facade,tree,streak,centreLamp,spill,snow,ruts,tyrePixels,jointPixels,footPixels,fans};
};
"""


def main():
    with TemporaryDirectory() as folder, view.sync_playwright() as pw:
        page_file = Path(folder) / "road.html"
        old = build.code
        with patch.object(build, "code", lambda name: PROBE if name == "inspect" else old(name)):
            build.build(True, page_file)
        server, url = view.local_preview(page_file)
        browser = view.launch(pw, "soft")
        try:
            page = browser.new_page(viewport=dict(width=320, height=240))
            errors = []
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.on("console", lambda msg: errors.append(msg.text[:1100]) if msg.type == "error" else None)
            page.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            page.goto(url, timeout=120000)
            report = page.evaluate("roadProbe()")
            assert not errors, errors
            print("PASS terrain material", report)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
