"""Render actual enrolment previews and profile cards with the bundled Three.js.

python -B tests/portrait_browser.py --output review/portraits
Only the studio is needed. The test uses no campus build, saved profile or network.
"""
import argparse
import base64
import gzip
from pathlib import Path
import sys

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import view


PROBE = """
const T=THREE, B={}, {PI,sin,exp,min,max}=Math;
const mix=(a,b,k)=>a+(b-a)*k, clamp=(x,a,b)=>max(a,min(b,x));
const nearAng=(a,b)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a));
const reduceMotion=()=>true;
const dom=id=>document.getElementById(id);

"""
CHECK = """
async ([output,cast,guest,glm,cards,studies])=>{
  CampusCast.receive(cast,studies);
  Midolan.receive(guest);
  Glm.receive(glm);
  for(const [key,value] of Object.entries(cards))CampusCast.get(key).portrait=value;
  if(!(await Promise.all([CampusCast.load(),Midolan.load(),Glm.load()])).every(Boolean))
    throw Error('Missing models');
  const profiles=CampusCast.list.map(c=>({character:c.key,color:c.color,look:c.look}));
  if(profiles.length!==13||!profiles.some(p=>p.character==='glm')||
    new Set(profiles.map(p=>p.character)).size!==13)throw Error('Incomplete roster');
  const columns=Math.ceil(profiles.length/2);
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');
  const pixels=document.createElement('canvas'),read=pixels.getContext('2d',{willReadFrequently:true});
  const images={};
  function reset(w,h){
    sheet.width=w*columns;sheet.height=h*2;
    ctx.fillStyle='#e2eff6';ctx.fillRect(0,0,sheet.width,sheet.height);
    pixels.width=w;pixels.height=h;
  }
  function sample(src,i,card){
    const {width:w,height:h}=pixels;
    read.clearRect(0,0,w,h);read.drawImage(src,0,0,w,h);
    const data=read.getImageData(0,0,w,h).data;
    let first=h,last=0,n=0;
    for(let j=3;j<data.length;j+=4)if(data[j]>128){
      const y=Math.floor(j/(w*4));first=min(first,y);last=max(last,y);n++;
    }
    if(first<2||first>h*.34||last<h*.78||n<w*h*.064)
      throw Error(JSON.stringify({i,card,first,last,n,w,h}));
    ctx.drawImage(pixels,i%columns*w,Math.floor(i/columns)*h);
  }
  // The real skin has to be present in the picture. A white placeholder
  // has precisely the right silhouette and used to pass every test above.
  function eyeColour(key){
    if(key!=='gentian'&&key!=='reen')return;
    const point=new T.Vector3(),{width:w,height:h}=pixels;
    if(!studioHead(studio.model.actor('self'),key,CampusCast.get(key).eye,point))
      throw Error('No facial focus '+key);
    point.project(studio.cam);
    const x=Math.round((1+point.x)*w/2),y=Math.round((1-point.y)*h/2);
    const {data}=read.getImageData(x-44,y-15,88,30);
    let l=0,r=0;
    for(let j=0;j<data.length;j+=4){
      const red=data[j],green=data[j+1],blue=data[j+2];
      const iris=key==='gentian'?blue>red+42&&blue>green+20&&green>40&&red<190:
        red>green+45&&blue>green+40&&red>160&&blue>145;
      if(iris&&data[j+3]>128){if(j/4%88<44)l++;else r++}
    }
    if(min(l,r)<10)throw Error('Missing iris colour '+key+' '+[l,r]);
  }
  async function readyPortrait(){
    const pending=new Set();
    studio.model.actor('self').traverse(o=>{
      const ready=o.material?.map?.userData?.ready;
      if(ready)pending.add(ready);
    });
    if(pending.size){
      await Promise.all(pending);
      // Do not advance the clock while the higher resolution chart loads.
      studio.r.render(studio.s,studio.cam);
    }
  }
  reset(240,288);
  const unique=new Set();
  for(const [i,p] of profiles.entries()){
    const image=new Image();
    image.src=studentPortrait(p);
    if(!image.src.startsWith('data:image/webp')||image.src!==studentPortrait({...p,name:'other'}))
      throw Error('Missing or unstable portrait '+i);
    unique.add(image.src);await image.decode();sample(image,i,true);
  }
  if(unique.size!==profiles.length)throw Error('Duplicate portraits');
  if(output)images.cards=sheet.toDataURL();
  studio=portraitStudio();
  const canvas=studio.r.domElement;
  document.body.append(canvas);
  for(const [name,w,h,yaw,close] of [['front',280,460,.32,false],['back',280,460,2.85,false],
                                    ['detail',270,330,-.36,true],['landscape',320,196,.33,true],
                                    ['inspect',300,360,0,true]]){
    reset(w,h);canvas.style.width=w+'px';canvas.style.height=h+'px';
    for(const [i,p] of profiles.entries()){
      creator={...p,orbit:{offsetLeft:1},focus:0,turn:0,yaw,close,next:0,
        tab:name==='inspect'?1:0,expression:'open'};
      drawCreatorFrame(.016);
      await readyPortrait();
      const gl=studio.r.getContext();
      if(gl.isContextLost()||gl.getError())throw Error('WebGL failure '+i);
      sample(canvas,i,false);
      if(name==='inspect')eyeColour(p.character);
    }
    if(output)images[name]=sheet.toDataURL();
  }
  reset(296,392);canvas.style.width='296px';canvas.style.height='392px';
  if(studio.bench)throw Error('Idle preview allocated a seat');
  for(const [i,p] of profiles.entries()){
    creator={...p,orbit:{offsetLeft:1},focus:0,turn:0,yaw:-.58,close:false,
      motion:'sit',motionId:1,next:studio.t+4};
    drawCreatorFrame(1/30);
    if(!studio.bench.visible||Math.abs(studio.bench.rotation.y-creator.turn)>.00001)
      throw Error('Disconnected seat '+i);
    sample(canvas,i,false);
  }
  if(output)images.sitting=sheet.toDataURL();
  const seat=studio.bench;
  for(const p of profiles){
    creator={...p,orbit:{offsetLeft:1},focus:0,turn:0,yaw:-.8,close:false,
      motion:'bike',motionId:2,next:studio.t+4};
    drawCreatorFrame(1/30);
    if(seat.visible)throw Error('Seat left behind after dismount');
    const crank=studio.model.actor('self').getObjectByName('曲柄');
    const initial=crank.rotation.x;
    drawCreatorFrame(1/30);
    if(Math.abs(initial-crank.rotation.x)<.001)throw Error('Static crank '+p.character);
  }
  // Use the last rendered camera matrices as well as the pixel mask. A
  // close-up aimed at the standing height used to miss seated faces.
  for(const motion of ['bike','sit']){
    reset(296,392);
    for(const [i,p] of profiles.entries()){
      creator={...p,orbit:{offsetLeft:1},focus:0,turn:0,yaw:-1.32,close:true,
        motion,motionId:3,next:studio.t+4};
      drawCreatorFrame(1/30);
      const eye=CampusCast.get(p.character).eye??1.466,head=new T.Vector3();
      if(!studioHead(studio.model.actor('self'),p.character,eye,head))
        throw Error('Missing focus joint '+p.character);
      head.project(studio.cam);
      if(Math.abs(head.x)>.01||head.y<.02||head.y>.54)
        throw Error('Missed eyes '+p.character+' '+motion+' '+head.toArray());
      sample(canvas,i,false);
    }
    if(output)images[motion+'Face']=sheet.toDataURL();
  }
  creator=null;discardStudio();
  return images;
}
"""


def check(out, gpu='soft', guest_cards=None, cast=None):
    with sync_playwright() as pw:
        browser = view.launch(pw, gpu)
        try:
            page = browser.new_page(device_scale_factor=2)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            page.set_content('<div id="studioMoves"></div>')
            for asset in ('three.min.js','three-gltf.min.js','meshopt_decoder.js'):
                page.add_script_tag(path=ROOT / 'assets' / asset)
            page.add_script_tag(content=PROBE)
            for name in ('avatar','midolan_motion','midolan','glm_motion','glm',
                         'campus_pose','campus_archive','gentian','campus_cast','creator'):
                page.add_script_tag(path=ROOT / 'src' / (name + '.js'))
            def url(file, content_type='application/gzip', compress=False):
                data = (ROOT / 'assets' / file).read_bytes()
                if compress:
                    data = gzip.compress(data, compresslevel=1)
                return f'data:{content_type};base64,' + base64.b64encode(data).decode('ascii')
            cards = {k:url((guest_cards/k/'card.webp').resolve() if guest_cards else k+'.webp','image/webp')
                     for k in ('midolan','gentian','reen','glm')}
            studies = {k:url(k+'.cast') for k in ('gentian','reen')}
            images = page.evaluate(CHECK, [bool(out), url(cast.resolve() if cast else 'campus.cast'),
                                           url('midolan.glb',compress=True), url('glm.glb',compress=True), cards, studies])
            assert not errors, errors
            if out:
                out.mkdir(parents=True, exist_ok=True)
                for name, data in images.items():
                    (out / (name + '.png')).write_bytes(base64.b64decode(data.split(',')[1]))
            print('PASS 13 distinct cards, 104 WebGL previews, decoded irises, seated and cycling focus, pedal motion')
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--gpu', choices=('soft','high','native'), default='soft')
    parser.add_argument('--guest-cards', type=Path, help='Check staged <guest>/card.webp files before packing')
    parser.add_argument('--cast', type=Path, help='Override the game campus.cast for a fitting proof')
    args = parser.parse_args()
    check(args.output, args.gpu, args.guest_cards, args.cast)
