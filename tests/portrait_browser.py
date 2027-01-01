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
async ([output,cast,guest,cards,studies])=>{
  CampusCast.receive(cast,studies);
  Midolan.receive(guest);
  for(const [key,value] of Object.entries(cards))CampusCast.get(key).portrait=value;
  if(!await CampusCast.load()||!await Midolan.load())throw Error('Missing models');
  const profiles=CampusCast.list.map(c=>({character:c.key,color:c.color,look:c.look}));
  if(profiles.length!==12)throw Error('Incomplete roster');
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');
  const pixels=document.createElement('canvas'),read=pixels.getContext('2d',{willReadFrequently:true});
  const images={};
  function reset(w,h){
    sheet.width=w*6;sheet.height=h*2;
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
    ctx.drawImage(pixels,i%6*w,Math.floor(i/6)*h);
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
                                    ['detail',270,330,-.36,true],['landscape',320,196,.33,true]]){
    reset(w,h);canvas.style.width=w+'px';canvas.style.height=h+'px';
    for(const [i,p] of profiles.entries()){
      creator={...p,orbit:{offsetLeft:1},focus:0,turn:0,yaw,close,next:0};
      drawCreatorFrame(.016);
      const gl=studio.r.getContext();
      if(gl.isContextLost()||gl.getError())throw Error('WebGL failure '+i);
      sample(canvas,i,false);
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


def check(out):
    with sync_playwright() as pw:
        browser = view.launch(pw, 'soft')
        try:
            page = browser.new_page(device_scale_factor=2)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
            page.set_content('<div id="studioMoves"></div>')
            for asset in ('three.min.js','three-gltf.min.js','meshopt_decoder.js'):
                page.add_script_tag(path=ROOT / 'assets' / asset)
            page.add_script_tag(content=PROBE)
            for name in ('avatar','midolan_motion','midolan','campus_pose','campus_archive','gentian','campus_cast','creator'):
                page.add_script_tag(path=ROOT / 'src' / (name + '.js'))
            def url(file, content_type='application/gzip', compress=False):
                data = (ROOT / 'assets' / file).read_bytes()
                if compress:
                    data = gzip.compress(data, compresslevel=1)
                return f'data:{content_type};base64,' + base64.b64encode(data).decode('ascii')
            cards = {k:url(k+'.webp','image/webp') for k in ('midolan','gentian','reen')}
            studies = {k:url(k+'.cast') for k in ('gentian','reen')}
            images = page.evaluate(CHECK, [bool(out), url('campus.cast'), url('midolan.glb',compress=True),
                                           cards, studies])
            assert not errors, errors
            if out:
                out.mkdir(parents=True, exist_ok=True)
                for name, data in images.items():
                    (out / (name + '.png')).write_bytes(base64.b64decode(data.split(',')[1]))
            print('PASS 12 distinct cached cards, 84 WebGL previews, seated and cycling focus, pedal motion')
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    check(parser.parse_args().output)
