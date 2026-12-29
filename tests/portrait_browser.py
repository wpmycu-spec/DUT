"""Render actual enrolment previews and profile cards with the bundled Three.js.

python -B tests/portrait_browser.py --output review/portraits
Only the studio is needed. The test uses no campus build, saved profile or network.
"""
import argparse
import base64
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
"""
CHECK = """
async output=>{
  const profiles=Array.from({length:8},(_,i)=>{
    const settings={face:i%4, features:i%4, mood:[0,1,2,0,4,0,6,7][i],
      skin:[0,1,4,3,2,5,6,7][i],height:i,outfit:i,bag:[0,1,2,1,1,1,2,3][i],
      frames:[0,1,2,3,0,0,1,0][i],tint:[0,2,0,4,6,3,7,5][i]};
    let look=0;
    for(const [key,value] of Object.entries(settings))look=styleWith(look,key,value);
    return {color:(i%4)*8+[0,3,2,5,6,4,7,1][i],extra:[0,0,0,0,3,0,2,0][i],look};
  });
  const sheet=document.createElement('canvas'),ctx=sheet.getContext('2d');
  const pixels=document.createElement('canvas'),read=pixels.getContext('2d',{willReadFrequently:true});
  const images={};
  function reset(w,h){
    sheet.width=w*4;sheet.height=h*2;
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
    ctx.drawImage(pixels,i%4*w,(i>>2)*h);
  }
  reset(240,288);
  const unique=new Set();
  for(const [i,p] of profiles.entries()){
    const image=new Image();
    image.src=studentPortrait(p);
    if(!image.src.startsWith('data:image/png')||image.src!==studentPortrait({...p,name:'other'}))
      throw Error('Missing or unstable portrait '+i);
    unique.add(image.src);await image.decode();sample(image,i,true);
  }
  if(unique.size!==profiles.length)throw Error('Duplicate portraits');
  if(output)images.cards=sheet.toDataURL();
  clearTimeout(studioTimer);
  const canvas=studio.r.domElement;
  document.body.append(canvas);
  for(const [name,w,h,yaw,close] of [['front',280,460,.32,false],['back',280,460,2.85,false],
                                    ['detail',270,330,-.36,true],['phone',320,196,.33,true]]){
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
            page.add_script_tag(path=ROOT / 'assets/three.min.js')
            page.add_script_tag(content=PROBE)
            for name in ('student_mesh', 'avatar', 'creator'):
                page.add_script_tag(path=ROOT / 'src' / (name + '.js'))
            images = page.evaluate(CHECK, bool(out))
            assert not errors, errors
            if out:
                out.mkdir(parents=True, exist_ok=True)
                for name, data in images.items():
                    (out / (name + '.png')).write_bytes(base64.b64decode(data.split(',')[1]))
            print('PASS 8 distinct cached cards and 32 WebGL previews across four camera setups')
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    check(parser.parse_args().output)
