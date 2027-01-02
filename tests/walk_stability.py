"""Check depth and subpixel stability in the normal WebGL renderer.

python -B tests/walk_stability.py [--soft] [--json review/steady.json]
A frozen sun, camera pose and world clock keep the comparison independent
of moving people, precipitation and animation. No test code is shipped.
"""
from __future__ import annotations
import argparse
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
import build
import view

PROBE = r"""
window.walkProbe=([pose,time,s,slot,flight])=>{
 const [x,y,z,tx,ty,tz,fov]=pose,ground=terrain(x,z);
 activeScene='walk';indoor='';quality=2;season=s;elapsed=11.5;
 setLighting(time,slot);campusWeather.restore({weather:'clear'});resize();
 const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 const read=()=>{
  const p=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,p);return p
 };
 function frame(u=0,v=0){
  camera.setViewOffset(w,h,u,v,w,h);
  gaze(x,ground+y,z,tx,ground+ty,tz,fov);
  actualRender(0,true);
  return read()
 }
 // Film gate shift at exactly the same world time. The shared interior
 // excludes pixels that enter at the border of the screen.
 function tally(a,b,shift=0,half=false){
  let n=0,outliers=0,sum=0,peak=0,bright=0;
  for(let row=24;row<h-24;row++)for(let i=32;i<w-40;i++){
   const k=(row*w+i)*4,src=k+4*shift;
   const l=(p,j)=>.25*p[j]+.625*p[j+1]+.125*p[j+2];
   const y=l(a,src),want=half?.5*(l(a,k)+y):y;
   const delta=abs(want-l(b,k));
   if(y>48)bright++;
   if(delta>20)outliers++;
   peak=max(peak,delta);n++;sum+=delta
  }
  return {n,outliers,peak:+peak.toFixed(2),mean:+(sum/n).toFixed(4),bright}
 }
 camera.clearViewOffset();
 window.unfiltered=false;frame();
 const first=frame(),near=camera.near;
 if(flight?near<.181||near>1.901:near<.18||near>.254||(fov>=44&&near!==.18))
  throw Error('invalid near plane '+near);
 // The 960x540 lens uses a half-resolution occlusion field and a
 // third-resolution glow field. Six pixels preserve both sample grids.
 // Eight deliberately change the glow phase: also count local outliers
 // there, but do not confuse low-amplitude diffusion with a lost pane.
 const aligned=tally(first,frame(6),6);
 const translate=tally(first,frame(8),8);
 const residual=()=>{
  const a=frame(),horizontal=tally(a,frame(.5),1,true);
  const vertical=tally(a,frame(0,.5),-w,true);
  return [horizontal,vertical]
 };
 const filtered=residual();
 window.unfiltered=true;
 const raw=residual();window.unfiltered=false;
 const repeat=tally(first,frame());
 camera.clearViewOffset();
 // The tower and the low podium are deliberately different heights.
 // The flight cameras below have at least 12 metres of empty foreground.
 // Change only the depth scale and keep the same material and pose.
 let depth;
 if(flight){
  const capture=n=>{
   camera.near=n;camera.updateProjectionMatrix();campusSight.draw();return read()
  };
  const reference=capture(4),old=tally(reference,capture(.18)),current=tally(reference,capture(near));
  depth={old,current}
 }
 if(gl.getError()||gl.isContextLost()||renderer.getRenderTarget())throw Error('WebGL or target error');
 return {near,depth,raw,filtered,aligned,translate,repeat}
};
// Traverse and return, with a short ballistic jump and a slow turn.
// Check the actual frame presented by WebGL, including the shadow cache,
// instead of comparing two idealised static casts. Freeze scene time to
// isolate camera motion from snow or pedestrians walking across a pane.
window.walkSweep=([pose,time,s,slot])=>{
 const [x,y,z,tx,ty,tz,fov]=pose,ground=terrain(x,z);
 const r=hypot(tx-x,tz-z),yaw=atan2(tx-x,z-tz);
 const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
 const pixels=new Uint8Array(w*h*4),values=[];
 camera.clearViewOffset();season=s;setLighting(time,slot);elapsed=11.5;
 const near=camera.near;
 for(let i=0;i<=40;i++){
  const t=i/40,step=i===40?0:sin(PI*t),side=i===40?0:sin(TAU*t);
  const j=sat((i-6)/22),apex=4*.72*j*(1-j);
  const u=x+1.52*step*sin(yaw)+.42*side*cos(yaw);
  const v=z-1.52*step*cos(yaw)+.42*side*sin(yaw);
  const a=yaw+.146*side;
  gaze(u,ground+y+apex,v,u+r*sin(a),ground+ty+apex,v-r*cos(a),fov);
  // Real-time reflection eligibility at 30 Hz, while retaining the
  // same wave phase. Do not force shadows to be regenerated each frame.
  mirrorTime=elapsed-.1;actualRender(0,!i);
  if(camera.near!==near||!campusLens.active)throw Error('lost walking projection');
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  let sum=0;
  for(let k=0;k<pixels.length;k+=4)sum+=.25*pixels[k]+.625*pixels[k+1]+.125*pixels[k+2];
  values.push(+(sum/(w*h)).toFixed(3))
 }
 if(gl.getError()||gl.isContextLost()||renderer.getRenderTarget())throw Error('WebGL sweep error');
 const largest=max(...values.slice(1).map((v,i)=>abs(v-values[i])));
 return {values,largest:+largest.toFixed(3),returnDelta:+abs(values[0]-values[40]).toFixed(3)}
};
"""

AIR = {
    'south': [-113,143,265,-2,6,-37,55],
    'ridge': [16,78,146,-76,17,-324,57],
    'haishan': [204,101,-622,103,5,-711,57],
    'east': [202,93,-394,267,7,-455,65],
    'lakewest': [-301,35,-230,-440,2,-284,40],
    'bank': [-276.345,61.255,-270.4,-365.834,16.882,-275.16,30.02],
}

def run(args):
    with TemporaryDirectory() as folder, view.sync_playwright() as pw:
        pagefile=build.build(True,dest=Path(folder)/'stability.html')
        text=pagefile.read_text(encoding='utf8')
        hook="window.onload=()=>initWorld"
        old='u.filterLines.value=!mobile&&!indoor&&quality===2;'
        assert text.count(hook)==text.count(old)==1
        text=text.replace(old,old[:-1]+'&&!window.unfiltered;')
        pagefile.write_text(text.replace(hook,PROBE+hook),'utf8')
        browser=view.launch(pw,'soft' if args.soft else 'high')
        rows={}
        try:
            page=view.newpage(browser,960,540,url=pagefile.as_uri())
            errors=[]
            page.on('pageerror',lambda m:errors.append(str(m)))
            page.on('console',lambda m:errors.append(m.text[:1024]) if m.type=='error' else None)
            page.wait_for_function('window.ready||window.error',timeout=220000)
            assert not page.evaluate('window.error'),page.evaluate('window.error')
            points=[(item['id'],[item['camera'],item['time'],item['season'],item.get('slot',0),False])
                    for item in build.viewpoints(include_walk=True) if item.get('walk')]
            points.extend((name,[pose,0,1,0,True]) for name,pose in AIR.items())
            points.extend([
                ('risers',[[111.71,1.95,-699.4,112.4,7,-729,49],0,1,0,False]),
                ('dusk',[[-329.56,1.663,-313.63,-390.21,3.91,-338.9,35.6],2,3,0,False]),
                ('lakewalk',[[-322.4,1.665,-360.8,-469,9,-340,62],2,3,0,False]),
                ('close',[[339.71,1.68,472.69,361.34,12.05,456.62,64],0,1,0,False]),
                ('arcade',[[178.73,4.48,-352,222,5.5,-352.48,59],0,1,0,False]),
            ])
            for name,params in points:
                row=page.evaluate('q=>walkProbe(q)',params)
                if name in ('cornercafe','treetunnel','sunsteps','lakewalk','dusk','arcade'):
                    row['sweep']=page.evaluate('q=>walkSweep(q)',params)
                    print(name,'motion peak',row['sweep']['largest'],'return',row['sweep']['returnDelta'],flush=True)
                assert not errors, errors
                rows[name]=row
                print(name,'repeat / shift',row['repeat']['outliers'],row['translate']['outliers'],
                      'half-pixel peaks >20',*[sum(x['outliers'] for x in row[k]) for k in ('raw','filtered')],flush=True)
        finally:
            browser.close()
    if args.json:
        args.json.parent.mkdir(exist_ok=True,parents=True)
        args.json.write_text(json.dumps(rows,indent=1),'utf8')
    for name,row in rows.items():
        for k in ('translate','aligned','repeat'):
            metrics=row[k]
            assert metrics['bright']>metrics['n']*.012, (name,k,metrics)
            assert metrics['outliers']/metrics['n']<.0001,(name,k,metrics)
        assert row['repeat']['mean'] < .01 and not row['repeat']['outliers'], (name,row['repeat'])
        assert row['aligned']['mean']<.83,(name,row['aligned'])
        assert row['translate']['mean']<.83,(name,row['translate'])
        if 'sweep' in row:
            sweep=row['sweep']
            assert sweep['largest']<6 and sweep['returnDelta']<.5,(name,sweep)
    raw,filtered=(sum(x['outliers'] for row in rows.values() for x in row[k]) for k in ('raw','filtered'))
    old,new=(sum(rows[name]['depth'][k]['outliers'] for name in AIR) for k in ('old','current'))
    print('Half-pixel outliers',raw,filtered,'aerial depth outliers',old,new)
    assert filtered<.97*raw and new<.88*old
    print('PASS',len(rows),'scenes')

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--soft',action='store_true')
    parser.add_argument('--json',type=Path)
    run(parser.parse_args())
