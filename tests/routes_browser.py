"""Exercise the production pedestrian navigator on an isolated local build.

Run python -B tests/routes_browser.py [--all] [--day] [--json PATH].
Only a single Chromium page is created. No WebGL painting, requests to other
hosts, or edits to the released HTML. --all checks every stop from three origins.
--day checks every adjacent pair on the timetable, including the door prompts.
"""
import argparse
from collections import Counter
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from session_browser import private_build, view


NAVIGATION = r"""
(()=>{
 const bank=(name,u,v,low=false)=>({
  id:'test-'+name,name,x:-459.95+u*cos(.27952)+v*sin(.27952),
  z:-422.05-u*sin(.27952)+v*cos(.27952),floor:low?0:undefined
 });
 const north=(name,x,z,low=false)=>({id:'test-'+name,name,x,z,floor:low?0:undefined});
 const tubeSpot=(name,s,d,low=true)=>north(name,...boyuanTube.pt(s,d),low);
 // Pick the walkable ring outside the planted island, plus the two
 // inspection walks on either side of the solid centre wall.
 const special=[
  tubeSpot('环道桥上',95,12.19,false),tubeSpot('环道桥下',95,12.19),
  tubeSpot('西孔北',-28.5,-12.19),tubeSpot('西孔南',337.45,-12.19),
  bank('虹东',47,0),bank('虹西',-47,0),bank('虹南',12,12),bank('虹北',12,-12),
  bank('虹上',12,0),bank('虹下',12,0,true),
  north('大南',49.1,-754),north('大北',66.4,-843),
  north('大东',84,-813),north('大西',51,-807.15),
  north('大上',69.42,-810.5),north('大下',69.42,-810.5,true)
 ];
 const spot=id=>{
  const s=stop(id)||special.find(q=>q.name===id);
  return {...s,floor:floorAt(s.x,s.z,s.floor)};
 };
 const move=(p,y=p.floor)=>Object.assign(walker,{x:p.x,z:p.z,y,floor:y,fly:false,bike:false,jump:0});
 const waitRoute=async()=>{
  while(route?.pending)await new Promise(f=>setTimeout(f,10));
  if(!route?.outline?.length)throw Error('Expected a walking route');
  return route;
 };
 function pairs(all){
  const keys=all?STOPS.map(s=>s.id):
    'main south west bo shui arch one two lab a z1 z2 lake island bridge ling westtrack xi central five xibed stair ginkgo tower oldbridge shan seven shuiyi westmeal nine'.split(' ');
  const edges=new Set();
  for(const start of ['west','main','lake'])for(const end of keys)if(start!==end)edges.add(start+'/'+end);
  for(const trail of trailData)for(let j=1;j<trail.stops.length;j++)edges.add(trail.stops[j-1]+'/'+trail.stops[j]);
  for(const [a,b] of [['tuben','tubes'],['西孔北','西孔南'],['西孔北','tuben'],
    ['环道桥上','环道桥下'],['tuben','环道桥下'],['tubes','环道桥下'],
    ['westplaza','tuben'],['yuedu','tubes'],['tuben','west'],['tubes','west'],
    ['tuben','main'],['tubes','main'],['tuben','lake'],['tubes','lake'],['oldbridge','shan'],['bridge','ling'],['island','bridge'],['z1','z2'],
    ['虹东','虹西'],['虹南','虹北'],['虹上','虹下'],['虹东','虹上'],['虹南','虹下'],
    ['大南','大北'],['大西','大东'],['大下','大上'],['大北','大上'],['大东','大下']]){
   edges.add(a+'/'+b);edges.add(b+'/'+a)
  }
  return [...edges];
 }
 const goals=new Map();
 async function dayPairs(){
  const stages=[['west','xibed'],['one','two','z1','z2','grad'],
   ['five','central','westmeal','nine','seven','shuiyi'],
   ['bo','ling','future','lab'],['lake','track'],['xibed']];
  openPage('day');dayUI.action('day-start');
  const run=profile.extras.day.run,pairs=[];
  for(let i=1;i<stages.length;i++)for(const key of stages[i]){
   // Obtain the real goal (stairs, floor and arrival radius) via the menu.
   // Set the stage here. The full playthrough checks the actual progression.
   run.selected=i;openPage('day');dayUI.action('day-place',key);
   const pending=dayUI.action('day-guide'),end=route.target;
   if(!end.day||end.id!==key)throw Error('wrong day destination '+key);
   clearRoute();await pending;
   goals.set(key,{...end,floor:routeFloor(end)});
   for(const from of stages[i-1])pairs.push('day/'+from+'/'+key);
  }
  return pairs;
 }
 // Independently follow each segment with a pedestrian's actual collision
 // radius, upward step and drop limits. Test an additional line from the
 // walker to the HUD arrow just before turns, where shortcutting is risky.
 function trace(a,b,data){
  const n=Math.ceil(hypot(b.x-a.x,b.z-a.z)/.093);
  let y=a.y;
  for(let k=1;k<=n;k++){
   const x=mix(a.x,b.x,k/n),z=mix(a.z,b.z,k/n),h=floorAt(x,z,y);
   const cause=!passable(x,z,.284,y)?'collision':h-y>.288?'riser':y-h>1.65?'drop':'';
   if(cause)return {cause,x,z,y,h};
   if(data){
    data.samples++;
    if(data.covered!=null){
     const t=boyuanTube,s=t.station(x,z),d=abs(t.across(x,z,s));
     const under=t.inside(x,z,h);
     if(under)data.covered+=hypot(b.x-a.x,b.z-a.z)/n;
     // A change of side needs a turn around the outer end of the
     // painted strip. The ring above can freely cross its projection.
     if(s>t.start-24&&s<t.end+24&&(under||s<t.north||s>t.south)){
      if(d<1.42)return {cause:'crossed median',x,z,s,d};
      if(s>t.start&&s<t.end&&d<11.77)return {cause:'left inspection walk',x,z,s,d};
     }
    }
    if(data.day){
     const spacing=hypot(b.x-a.x,b.z-a.z)/n;
     if(isGrass(x,z))data.grass+=spacing;
     for(const {rd,a:v,b:w} of roadHash.at(x,z)){
      if(rd.k==='footway'||rd.k==='steps'||rd.k==='pedestrian'||rd.k==='path')continue;
      if(segD2(x,z,v,w)<(rd.w*.5-.19)**2){data.road+=spacing;break}
     }
    }
    const top=floorAt(x,z),g=terrain(x,z);
    if(top-g>2.5){if(top-h>2)data.low++;else data.high++}
    for(const pond of waters.at(x,z))if(contains2(pond,x,z)){
     if(h<pond.h+.015)return {cause:'submerged',x,z,y,h};
     data.overWater++;break
    }
    data.up+=max(0,h-y);data.down+=max(0,y-h);
    data.maxStep=max(data.maxStep,h-y);data.maxDrop=max(data.maxDrop,y-h)
   }
   y=h;
  }
  if(abs(y-b.y)>.17)return {cause:'wrong floor',x:b.x,z:b.z,y,expected:b.y};
 }
 // Replay selected paths with the real walking motor and camera. Release
 // forward at waypoints to check clearance rather than steering skill.
 function pilot(L,start){
  move(start);walker.third=false;
  let frames=0;
  try{
   for(let i=1;i<L.length;i++){
    releaseMotion();pressed.add('KeyW');
    const b=L[i],distance=()=>hypot(b.x-walker.x,b.z-walker.z);
    const limit=Math.ceil(distance()/.04)+30;
    for(let j=0;j<limit&&distance()>.008;j++){
     walker.yaw=atan2(b.x-walker.x,walker.z-b.z);
     travelSteps(min(.018,distance()/profile.pace));frames++
    }
    if(distance()>.01||abs(b.y-walker.floor)>.24||walkingView()||!Number.isFinite(camera.position.y))
     return {i,x:walker.x,z:walker.z,h:walker.floor,expected:b};
   }
   return frames
  }finally{releaseMotion()}
 }
 async function check(pair){
  const day=pair.startsWith('day/'),[from,to]=pair.split('/').slice(-2);
  const start=day&&from!=='xibed'&&from!=='west'?goals.get(from):spot(from),end=day?goals.get(to):spot(to);
  clearRoute();move(start);
  const data={pair,samples:0,arrows:0,up:0,down:0,high:0,low:0,overWater:0,maxStep:0,maxDrop:0};
  if(day)Object.assign(data,{day,grass:0,road:0});
  const tube=/tube[ns]|环道桥|西孔/.test(pair);
  if(tube)data.covered=0;
  const bad=(reason,extra={})=>({...data,error:reason,...extra});
  const begin=performance.now(),pending=startRoute(end,true);
  data.firstMs=round(performance.now()-begin);
  await pending;data.ms=round(performance.now()-begin);
  if(!route?.outline?.length||route.pending)return bad('no path');
  const plan=route,L=plan.outline;
  data.points=L.length;data.metres=round(plan.d*10)/10;
  const finish=L.at(-1);
  if(dist2(finish.x,finish.z,end.x,end.z)>.01||abs(finish.y-end.floor)>.16)return bad('wrong destination');
  if(L.length<2||abs(plan.d-L[0].left)>.01||finish.left!==0)return bad('incorrect distance');
  for(let j=1;j<L.length;j++){
   const a=L[j-1],b=L[j],d=hypot(b.x-a.x,b.z-a.z),len=hypot(b.x-a.x,b.z-a.z,b.y-a.y);
   if(abs(a.left-b.left-len)>.01)return bad('distance drift',{j});
   const hit=trace(a,b,data);
   if(hit)return bad('path',{j,hit});
   if(route){
    const u=max(0,1-1.15/(d||1)),x=mix(a.x,b.x,u),z=mix(a.z,b.z,u);
    const y=floorAt(x,z,mix(a.y,b.y,u));
    move({x,z},y);routeUpdate();
    if(!route){
     if(hypot(x-end.x,z-end.z)>(end.reach??5.3)+.01)return bad('early arrival',{j});
     if(day&&doorDest[to]){
      const a=doorByStop(end);
      if(!a||hypot(x-a.x,z-a.z)>=a.r||abs(y-floorAt(a.x,a.z))>=2.4)
       return bad('missing door prompt',{j,x,z})
     }
     continue
    }
    if(route!==plan||route.off||route.pending)return bad('lost while following',{j,x,z,y});
    data.arrows++;
    const arrow=trace({x,z,y},route.aim);
    if(arrow)return bad('arrow',{j,hit:arrow});
   }
  }
  if(route){move(end);routeUpdate()}
  if(route)return bad('arrival not recognized');
  if(['虹东/虹西','虹西/虹东','大南/大北','大北/大南'].includes(pair)&&(!data.high||data.low))
   return bad('expected deck');
  if(['虹南/虹北','虹北/虹南','大西/大东','大东/大西'].includes(pair)&&(!data.low||data.high))
   return bad('expected underpass');
  if(['tuben/tubes','tubes/tuben','西孔北/西孔南','西孔南/西孔北'].includes(pair)&&
    (abs(data.covered-310)>.24||data.metres>370))return bad('missed full underpass');
  if(start.x===end.x&&start.z===end.z&&(tube?data.metres<500||data.covered<90:!data.high||!data.low||data.metres<20))
   return bad('changed level without approach');
  if(pair==='west/xibed'&&end.floor-start.floor<8)return bad('missing Xishan hill');
  if(pair==='lake/island'&&!data.overWater)return bad('missing boardwalk');
  if(['tuben/tubes','tubes/tuben','西孔北/西孔南','西孔南/西孔北',
      '西孔北/tuben','tuben/西孔北','环道桥上/环道桥下','环道桥下/环道桥上',
      'westplaza/tuben','tuben/westplaza','tubes/yuedu','yuedu/tubes',
      'west/xibed','west/five','lake/island','bridge/ling','oldbridge/shan',
      '大东/大西','虹南/虹北','大下/大上','虹下/虹上','lake/westtrack'].includes(pair)){
   const frames=pilot(L,start);
   if(typeof frames!=='number')return bad('walking motor',frames);
   data.walkFrames=frames;
  }
  for(const k of ['up','down','maxStep','maxDrop'])data[k]=round(1000*data[k])/1000;
  return data;
 }
 async function controls(){
  const check=(v,label)=>{if(!v)throw Error(label)};
  clearRoute();move(spot('west'));
  const a=startRoute(stop('nine'),true);
  clearRoute();await a;
  check(!route&&dom('objective').hidden,'cancelled job wrote to screen');
  const old=startRoute(stop('seven'),true);
  await startRoute(stop('main'),true);await old;
  check(route?.target.id==='main'&&route.outline.length,'stale job replaced newer destination');
  move(spot('lake'));route.checkAt=elapsed-1;routeUpdate();await waitRoute();
  check(route.outline[0].x===walker.x&&route.target.id==='main','deviation did not trigger rerouting');
  changeTravel('fly');routeUpdate();
  check(walker.flyReady&&!walker.fly&&route.outline.length,'ground route lost before takeoff');
  hopUp();routeUpdate();
  check(!route.outline.length&&dom('objective').textContent.includes('直线'),'flight still displays ground plan');
  const landing=spot('west');
  Object.assign(walker,{x:landing.x,z:landing.z,y:landing.floor+2.5,floor:landing.floor});
  changeTravel('fly');
  routeUpdate();await waitRoute();
  check(route.outline[0].x===walker.x&&route.d>100,'missing plan after landing');
  const wall=solids.items.find(p=>p.x<700&&!p.clearance&&!p.underpass&&
    dist2(p.x,p.z,walker.x,walker.z)>400&&!passable(p.x,p.z,.284));
  await startRoute({id:'wall',name:'test wall',x:wall.x,z:wall.z},true);routeUpdate();
  check(!route.pending&&!route.outline.length&&dom('objective').textContent.includes('直线'),'wall fallback');
  clearRoute();profile.visits=[];profile.trail='';move(spot('west'));
  pickTrail('force');
  for(const dest of trailData.find(t=>t.id==='force').stops){
   await waitRoute();check(route.target.id===dest,'trail order '+dest);
   move(spot(dest));routeUpdate()
  }
  check(!route&&!profile.trail,'trail did not finish');
  moveTo('west');pickTrail('fresh');await waitRoute();
  const guides=profile.guide;
  moveTo('west');await waitRoute();
  check(route.target.id==='south'&&profile.trail==='fresh','revisited stop lost trail');
  enterRoom('read','bo',true);
  check(!route&&profile.trail==='fresh'&&indoor==='read','trail inside building');
  exitRoom();await waitRoute();
  check(route.target.id==='south'&&route.outline[0].x===walker.x&&profile.guide===guides,'trail after exit');
  pickTrail('fresh');closePage();moveTo('west');
  check(!profile.trail&&!route,'cancelled trail restarted');
  return 'cancel, replace, deviate, fly, land, blocked goal, guided trail, revisit and exit'
 }
 window.routeAudit={pairs,dayPairs,check,controls};
})()
"""


def run(page, all_stops, errors, day=False):
    def js(s):
        return page.evaluate('s=>window.sessionEval(s)', s)

    page.wait_for_function("window.gameStarted||!document.querySelector('#fatal').hidden", timeout=300000)
    assert js("dom('fatal').hidden"), js("dom('fatal').textContent")
    js("""Object.assign(profile,{enrolled:true,arrived:true,name:'问路的同学',audio:false,still:true,
          quality:0,showCompass:false,autoQuality:false});enterGame('resume');void 0""")
    js(NAVIGATION)
    pairs = js('window.routeAudit.pairs(' + json.dumps(all_stops) + ')') if all_stops or not day else []
    if day:
        pairs += js('window.routeAudit.dayPairs()')
    data = []
    for i, key in enumerate(pairs):
        row = js('window.routeAudit.check(' + json.dumps(key) + ')')
        if 'error' in row:
            print(row, flush=True)
        data.append(row)
        if i % 20 == 19 or i + 1 == len(pairs):
            print(f'Checked {i + 1}/{len(pairs)}', flush=True)
        assert not errors, errors
    controls = js("window.routeAudit.controls()")
    assert not errors, errors
    return {'paths': data, 'controls': controls}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--all', action='store_true', help='All stops from three origins')
    parser.add_argument('--day', action='store_true', help='All consecutive timetable destinations')
    parser.add_argument('--json', type=Path)
    args = parser.parse_args()
    if hasattr(os, 'nice'):
        os.nice(max(0, 10 - os.nice(0)))
    errors = []
    with TemporaryDirectory() as work, sync_playwright() as pw:
        html = Path(work) / 'routes-test.html'
        private_build(html, False)
        server, url = view.local_preview(html)
        try:
            browser = view.launch(pw, 'soft')
            try:
                page = browser.new_page(viewport={'width': 830, 'height': 616})
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'blob:', 'data:')) else r.abort())
                page.goto(url, timeout=180000)
                result = run(page, args.all, errors, args.day)
            finally:
                browser.close()
        finally:
            server.shutdown()
            server.server_close()
    if args.json:
        args.json.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    paths = result['paths']
    timings = sorted(q['ms'] for q in paths)
    failures = Counter(q['error'] for q in paths if 'error' in q)
    print('Paths', len(paths), 'samples', sum(q['samples'] for q in paths),
          'arrows', sum(q['arrows'] for q in paths), 'failures', dict(failures))
    print('Median / P95 / slowest planning time (wall ms)', timings[len(paths) // 2], timings[int(.95 * len(paths))], max(timings))
    print('First-person walking frames', sum(q.get('walkFrames', 0) for q in paths))
    print('Controls', result['controls'])
    assert not failures, failures
    if args.day:
        rows=[r for r in paths if r.get('day')]
        metres,grass,road=[sum(r[k] for r in rows) for k in ('metres','grass','road')]
        print(f'Day routes {len(rows)}, total {metres:.1f} m, lawn {grass:.1f} m, road {road:.1f} m')
        # Exclude most direct cuts through lawns and traffic. Crossings and
        # short gaps in the pavement are allowed. Measure over all variants.
        assert len(rows)==74 and grass<.15*metres and road<.17*metres


if __name__ == '__main__':
    main()
