"""Capture one WebP texture for the three mirrors on the arrival drive.

    python -B tools/ride_views.py --soft

Ordinary builds embed the checked-in plate. Regenerate it after changing
the driving lane or its surrounding streets. Both edits use the same road.
"""
import argparse
import base64
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory

import build
import view

ROOT = Path(__file__).resolve().parents[1]

CAPTURE = """
window.makeStrip=()=>{
 quality=0;season=1;setLighting(0);indoor='';
 campusWeather.restore({skyTime:'auto',skyHour:ARRIVAL_HOUR,weather:'clear'});
 // Allocate more samples to turns. The longitudinal coordinate is the
 // projection onto the recorded path, so neither edit needs a time table.
 const n=144,cols=12,w=160,h=72;
 const atlas=makeCanvas(cols*w,n/cols*h),g=atlas.getContext('2d',{alpha:false});
 const path=[];
 for(let j=0;j<=Math.ceil(100*arrivalFilm.full.duration);j++){
  const t=j/100;
  const sample=arrivalFilm.full.sample(t);
  if(sample.walking||sample.speed<.05)break;
  const {position:p,rotation:r}=ride.root;
  const prev=path[path.length-1];
  const s=prev?prev[3]+hypot(p.x-prev[0],p.z-prev[1])+abs(atan2(sin(r.y-prev[2]),cos(r.y-prev[2])))*14:0;
  path.push([p.x,p.z,r.y,s])
 }
 let k=0;
 const marks=Array.from({length:n},(_,i)=>{
  const ref=path[path.length-1][3]*i/(n-1);
  while(k<path.length-1&&path[k][3]<ref)k++;
  const [x,z,r]=path[k];
  return [round(x*100),round(z*100),round(r*10000)]
 });
 arrivalFilm.end();elapsed=2;
 camera.aspect=w/h;camera.updateProjectionMatrix();
 renderer.setPixelRatio(1);renderer.setSize(2*w,2*h,false);
 visualOptions.reflections=visualOptions.shadows=visualOptions.meadows=visualOptions.lens=false;
 const fg=scene.children.filter(c=>c!==staticStage&&c!==sky);
 g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 return {marks,draw(i){
  const [x,z,a]=marks[i],dx=sin(a/1e4),dz=cos(a/1e4),cx=x/100+1.73*dx-.403*dz,cz=z/100+1.73*dz+.403*dx;
  const eye=terrain(cx,cz)+1.351;
  gaze(cx,eye,cz,cx+dx,eye,cz+dz,60);
  prepareCampusView(0,{});
  for(const o of fg)o.visible=false;
  sky.position.copy(camera.position);
  campusSight.draw();
  const gl=renderer.getContext();if(gl.isContextLost()||gl.getError())throw Error('GL error');
  g.drawImage(screenCanvas,i%cols*w,floor(i/cols)*h,w,h)
 },save:()=>atlas.toDataURL('image/webp',.78).split(',')[1]};

};
"""


def shoot(args):
    with TemporaryDirectory() as tmp, view.sync_playwright() as pw:
        html = Path(tmp) / 'rear.html'
        build.build(True, dest=html)
        source = html.read_text(encoding='utf-8')
        hour = re.search(r'const arrivalHour=([0-9.]+);', build.code('awards'))[1]
        start = 'window.onload=()=>initWorld'
        assert source.count(start) == 1
        source = source.replace(start, CAPTURE.replace('ARRIVAL_HOUR', hour) + start)
        html.write_text(source, encoding='utf-8')
        server, url = view.local_preview(html)
        browser = view.launch(pw, 'soft' if args.soft else 'high')
        try:
            page = browser.new_page(viewport={'width': 960, 'height': 540})
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.set_default_timeout(240000)
            page.goto(url)
            page.wait_for_function('window.ready || window.error')
            assert not page.evaluate('window.error'), errors
            marks = page.evaluate('() => (window.strip=makeStrip()).marks')
            for i in range(len(marks)):
                page.evaluate('j => strip.draw(j)', i)
                assert not errors, errors
                if (i + 1) % 12 == 0:
                    print('View', i + 1, 'of', len(marks), flush=True)
            image = base64.b64decode(page.evaluate('strip.save()'))
            assert image[8:12] == b'WEBP'
            args.out.mkdir(exist_ok=True, parents=True)
            (args.out / 'rear.webp').write_bytes(image)
            (args.out / 'rear.json').write_text(json.dumps(marks, separators=(',', ':')) + '\n', encoding='utf-8')
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'assets')
    parser.add_argument('--soft', action='store_true')
    shoot(parser.parse_args())
