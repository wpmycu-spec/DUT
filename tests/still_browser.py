"""Distinguish a systematic visibility difference from variations of the same
MSAA draw. Compare both orderings and identical draws. No tolerances in
performance.py are changed by this diagnostic. Raw colour test, before optics.
"""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import performance as bench
from playwright.sync_api import sync_playwright

PROBE="""
window.stillCheck=(count)=>{
 const gl=renderer.getContext(),w=screenCanvas.width,h=screenCanvas.height;
 const size=w*h*4,rgba=new Uint8Array(size);
 const low=[new Uint8Array(size).fill(255),new Uint8Array(size).fill(255)];
 const high=[new Uint8Array(size),new Uint8Array(size)];
 const was=staticStage.children;
 let repeats=0,peakSame=0,peakPair=0,worstSame=0,worstDifferent=0,reads=0,sum=0,total=0;
 const before=new Uint8Array(size);
 for(let run=0;run<count;run++){
  // ABBA and BAAB. Keep time, animation, shadows and reflections fixed.
  const pattern=run%2?[1,0,0,1]:[0,1,1,0];
  let last=-1;
  for(const current of pattern){
   if(current)renderer.render(scene,camera);else campusSight.draw();
   gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
   if(gl.isContextLost()||gl.getError()||staticStage.children!==was)throw Error('frame error');
   const lo=low[current],hi=high[current];
   let diff=0,peak=0;
   for(let i=0;i<size;i+=4){
    let d=0;
    for(let j=i;j<i+4;j++){
     const n=rgba[j];if(n<lo[j])lo[j]=n;if(n>hi[j])hi[j]=n;
     d=max(d,abs(n-before[j]))
    }
    if(d)diff++;peak=max(peak,d)
   }
   if(last===current){repeats++;peakSame=max(peakSame,peak);worstSame=max(worstSame,diff)}
   else if(last!==-1){peakPair=max(peakPair,peak);worstDifferent=max(worstDifferent,diff);sum+=diff;total++}
   before.set(rgba);last=current;reads++
  }
 }
 let outside=0,worstGap=0,variableA=0,variableB=0;
 for(let i=0;i<size;i+=4){
  let gap=0,a=0,b=0;
  for(let j=i;j<i+4;j++){
   gap=max(gap,low[0][j]-high[1][j],low[1][j]-high[0][j]);
   a=max(a,high[0][j]-low[0][j]);b=max(b,high[1][j]-low[1][j])
  }
  if(a)variableA++;if(b)variableB++;
  if(gap)outside++;worstGap=max(worstGap,gap)
 }
 return {pixels:w*h,reads,repeats,variableA,variableB,peakSame,peakPair,worstSame,worstDifferent,
         meanDifferent:sum/total,outside,worstGap,samples:gl.getParameter(gl.SAMPLES)}
};
"""

def run(args):
    with TemporaryDirectory() as folder,sync_playwright() as pw:
        html=Path(folder)/'freeze.html'
        bench.instrument(html,True)
        code=html.read_text(encoding='utf8')
        html.write_text(code.replace('window.onload=()=>initWorld',PROBE+'\nwindow.onload=()=>initWorld'),encoding='utf8')
        browser=pw.chromium.launch(channel=args.channel,headless=True,args=['--disable-background-networking'])
        page=browser.new_page(viewport={'width':args.width,'height':args.height})
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append(m.text[:350]) if m.type=='error' else None)
        page.goto(html.as_uri())
        page.wait_for_function('window.ready||window.error',timeout=150000)
        out={'driver':page.evaluate('campusProfile.initGL()'),'frames':{}}
        print(out['driver'])
        for name in ['west','rainbow','lake','main','read']:
            page.evaluate("""key=>{
             campusProfile.place(key,1,2,3,false);campusProfile.measureCPU();campusProfile.draw(true);
             for(let i=0;i<3;i++)campusProfile.draw()
            }""",name)
            r=page.evaluate('n=>stillCheck(n)',args.cycles)
            out['frames'][name]=r
            print(name,r,flush=True)
            assert not errors,errors
        if args.json:args.json.write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf8')
        browser.close()
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--width',type=int,default=960);p.add_argument('--height',type=int,default=540)
    p.add_argument('--cycles',type=int,default=14)
    p.add_argument('--channel',default='msedge')
    p.add_argument('--json',type=Path)
    run(p.parse_args())
