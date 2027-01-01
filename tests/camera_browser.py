"""Browser checks for the camera, the album and consented co-op photos.

python -B tests/camera_browser.py
python -B tests/camera_browser.py --webgl --solo --captures ./review/camera

Builds a private copy in a temporary directory. Only loopback is used. The
default run uses the real world, character meshes, cameras, UI and network
with a flat calibration pattern in place of the last WebGL draw. Use --webgl
for actual photos from the game. No system sharing service is contacted.
"""
from pathlib import Path
import argparse
import contextlib
import json
import shutil
import sys
import tempfile
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import build
import room
import view
from network_world import Student

WALK_DRAW = "actualRender(dt,force,{person:local,mirrorOnly,mirrorWater,focus:mode?.focus,speaker:mode?.kind==='guard'?mode.g:null})"
CPU = r"""
const renderer={
 capabilities:{maxTextureSize:8192,getMaxAnisotropy:()=>16},
 setPixelRatio(d){this.d=d},getPixelRatio(){return this.d},
 setSize(w,h){this.setDrawingBufferSize(w,h,this.d||1)},
 getContext(){return {drawingBufferWidth:screenCanvas.width,drawingBufferHeight:screenCanvas.height,isContextLost:()=>false}},
 getSize(v){return v.set(this.w,this.h)},
 setDrawingBufferSize(w,h,d){
  this.d=d;this.w=w;this.h=h;
  screenCanvas.width=w*d;screenCanvas.height=h*d
 },
 calibration(){
  const w=screenCanvas.width,h=screenCanvas.height,g=screenCanvas.getContext('2d');
  g.fillStyle='#7491a8';g.fillRect(0,0,w,h);g.fillStyle='#577649';g.fillRect(0,.61*h,w,.39*h);
  g.fillStyle='#dccba4';g.fillRect(w*.18,.27*h,.64*w,.36*h);
  g.strokeStyle='#604735';g.strokeRect(w*.21,.31*h,.58*w,.29*h)
 }
};
"""

PROBE = r"""
Object.assign(profile,{audio:false,still:true,quality:0,autoQuality:false,enrolled:true,showTips:false});
window.probe={
 start(name){profile.name=name;joinCampus=false;enterGame('fresh');moveTo('south')},
 net,joinPhoto,replyInvite,inviteFriend,camera:cameraUI,placeWalker,profile,floorAt,
 startCamera,resetActivity,openPage,closePage,moveTo,dispatch,visitKitty,
 inspectTripods(){
  const results={};
  for(const key of Object.keys(rooms)){
   enterRoom(key,'xibed',true);
   if(indoor!==key)throw Error('Missing room '+key);
   startCamera(false,true);
   let count=0;
   for(let i=0;i<20;i++){
    mode.yaw=i*PI/10;mode.lift=.84;activityView();
    if(!mode.plan)continue;
    const {x,y,z}=camera.position,roof=rooms[key].ceiling?.(x,z)??walker.floor+2.78;
    if(!(y>walker.floor+1&&y<roof-.06&&mode.actors.length===1&&mode.focus?.distance>0))
      throw Error('Tripod outside room '+[key,i,x,y,z,roof]);
    count++
   }
   if(!count)throw Error('No selfies in '+key);
   results[key]=count;mode.self=false;activityView();
   if(mode.focus)throw Error('Portrait lens left on for scenery');
   resetActivity();dispatch('exit')
  }
  moveTo('south');return results
 },
 dorm:(key,value)=>roomiesUI.action('dorm-'+key,value),
 get exposing(){return metrics.exposing},
 get m(){return mode},get current(){return panelKey},
 get framing(){return [mode.spot,...net.peers()].map(p=>({
  room:p.room,x:p.x,y:p.y,z:p.z,action:p.action,ndc:V3(p.x,p.y+1.025,p.z).project(camera).toArray()
 }))},
 get pose(){return localAvatar()},get stored(){return localStorage.getItem(SAVE_ID)},
 frame(){
  elapsed+=.94;renderWalk(.016,true);
  const rect=el=>{const {x,y,width,height}=el.getBoundingClientRect();return [x,y,width,height].map(round)};
  const actors=mode?.actors?.map(p=>{
   const head=V3(p.x,p.y+(p.action==='crouch'?1.46:1.84),p.z).project(camera);
   return {id:p.id,action:p.action,costume:p.costume,x:p.x,z:p.z,
    inFrame:abs(head.x)<.997&&abs(head.y)<.997&&abs(head.z)<1,
    grounded:abs(p.y-floorAt(p.x,p.z))<.012,free:passable(p.x,p.z,.24)}
  })||[];
  return {aspect:camera.aspect,film:rect(screenCanvas),
   frame:dom('lc-glass')?rect(dom('lc-glass')):null,actors}
 }
};
setInterval(()=>{
 if(!finished||activeScene!=='walk')return;
 cameraUI.tick(.12);
 roomiesUI.tick(.12);
 if(net.status().state!=='offline')net.update(localAvatar(),.12)
},120);
startCampus().then(()=>window.ready=true).catch(e=>window.qaError=String(e.stack||e));
"""


def private_build(base, webgl):
    path = Path(base) / room.PAGE
    build.build(False, dest=path)
    text = path.read_text(encoding='utf-8')
    boot = 'startCampus().catch('
    tail = text.rfind('\n})();')
    assert boot in text and tail > text.index(boot), 'Game bootstrap changed'
    text = text[:text.index(boot)] + PROBE + text[tail:]
    # The test advances the scene manually. Asynchronous production entry
    # is covered by entry_hd.py on an unmodified distribution.
    text = text.replace('const enabled=!!(gl&&gl.fenceSync&&renderer.compile);', 'const enabled=false;')
    text = text.replace('requestAnimationFrame(sceneLoop);', '')
    if not webgl:
        renderer = next(t for t in text.splitlines() if t.startswith('const renderer=new T.WebGLRenderer('))
        assert text.count(WALK_DRAW) == 1
        text = text.replace(renderer, CPU, 1).replace(WALK_DRAW, 'renderer.calibration()', 1)
    path.write_text(text, encoding='utf-8')
    return path


@contextlib.contextmanager
def server(webgl):
    with tempfile.TemporaryDirectory() as base:
        path = private_build(base, webgl)
        with room.CampusRoom(path, public_world=True, modules=('dorm',)) as host:
            worker = threading.Thread(target=host.serve_forever, kwargs={'poll_interval': .05}, daemon=True)
            worker.start()
            try:
                yield host
            finally:
                host.shutdown()
                worker.join(3)


def click(p, cmd, value=None):
    sel = f'button[data-act="album-{cmd}"]'
    if value is not None:
        sel += f'[data-val="{value}"]'
    p.locator(sel).first.click()
    if cmd == 'snap':
        p.wait_for_function('!probe.exposing')


def frame(p, name='', captures=None):
    state = p.evaluate('async()=>{await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));return probe.frame()}')
    # The reduced-motion stylesheet still needs one animation frame to
    # discard the prior canvas dimensions after changing aspect ratios.
    state['film'] = p.evaluate('''async()=>{
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const {x,y,width,height}=document.getElementById('view').getBoundingClientRect();
     return [x,y,width,height].map(Math.round)
    }''')
    x, y, w, h = state['film']
    assert state['film'] == state['frame'] and w > 100 and h > 70, state
    assert x >= 0 and y >= 0 and x+w <= p.viewport_size['width']+1 and y+h <= p.viewport_size['height']+1
    assert abs(w/h-state['aspect']) < .022, state
    assert all(q['inFrame'] and q['grounded'] for q in state['actors']), state
    if captures and name:
        p.screenshot(path=captures/(name+'.jpg'), type='jpeg', quality=94, timeout=120000)
    return state['actors']


def solo(p, args):
    p.keyboard.press('p')
    assert p.evaluate("probe.m.kind==='camera'")
    click(p, 'people', 'self')
    assert len(frame(p, 'self', args.captures)) == 1
    p.keyboard.press('Escape')
    p.evaluate('probe.startCamera(true)')
    assert len(frame(p, 'newlyweds', args.captures)) == 0
    click(p, 'self')
    assert len(frame(p, 'with-couple', args.captures)) == 1
    for _ in range(3):
        p.keyboard.press('p')
        p.wait_for_function("document.getElementById('lc-print')?.naturalWidth>1000")
        click(p, 'back')
        p.keyboard.press('e')
    assert p.evaluate("probe.profile.wedding===3&&['wed0','wed1','wed2'].every(k=>probe.profile.moments.includes(k))")
    for name, count in [('love',2),('fun',2),('grad',1),('fresh',1),('class',30)]:
        click(p, 'theme', name)
        people = frame(p, name, args.captures)
        assert len(people) == count
        if name == 'love':
            assert {q['costume'] for q in people} == {'suit','gown'}
        if name == 'class':
            assert sum(q['action']=='crouch' for q in people) == 12
            assert all(q['free'] for q in people),[q for q in people if not q['free']]
            assert len({(q['x'],q['z']) for q in people}) == 30
            click(p,'swap')
            assert next(q for q in frame(p) if q['id']=='self')['x']!=people[0]['x']
    assert p.evaluate('!probe.profile.group')
    for w,h in [(320,680),(390,844),(730,390),(1140,630)]:
        p.set_viewport_size(dict(width=w,height=h))
        frame(p, f'viewport-{w}', args.captures)
        assert p.evaluate("""()=>{const el=document.querySelector('.lc-picks');
            return el.scrollWidth<=el.clientWidth+1}""")
    for _ in range(4):
        click(p, 'format')
        frame(p)
    click(p, 'timer')
    click(p, 'snap')
    assert p.evaluate('probe.m.due>0')
    p.keyboard.press('Escape')
    assert p.evaluate('!probe.m.due&&!probe.m.review')
    click(p, 'timer')
    click(p, 'snap')
    p.wait_for_function("document.getElementById('lc-print')?.naturalWidth>1000")
    assert p.evaluate("probe.profile.moments.includes('studioClass')")
    caption = '一路同班 <风&雨> "再会"'
    old = p.eval_on_selector('#lc-print', 'im=>im.src.length')
    p.fill('#lc-caption', caption)
    click(p, 'paper', '1')
    p.wait_for_function("n=>document.getElementById('lc-print').src.length!==n",arg=old)
    if args.captures:
        p.screenshot(path=args.captures/'print.jpg',type='jpeg',quality=95)
    with p.expect_download() as download:
        click(p, 'save')
    jpeg = Path(download.value.path()).read_bytes()
    assert jpeg.startswith(b'\xff\xd8') and jpeg.endswith(b'\xff\xd9')
    if args.captures:
        (args.captures/'keepsake.jpg').write_bytes(jpeg)
    p.evaluate("""()=>{
      Object.defineProperty(navigator,'canShare',{value:()=>true});
      Object.defineProperty(navigator,'share',{value:async ({files})=>{
        window.shareQA=[files.length,files[0].type,files[0].size]}});
    }""")
    click(p,'share')
    assert p.evaluate('shareQA') == [1,'image/jpeg',len(jpeg)]
    assert 'data:image' not in p.evaluate('probe.stored') and '一路同班' not in p.evaluate('probe.stored')
    click(p, 'back')
    click(p, 'list')
    click(p, 'open')
    assert p.input_value('#lc-caption') == caption
    click(p,'turn','1')
    assert p.input_value('#lc-caption') != caption
    p.keyboard.press('ArrowLeft')
    assert p.input_value('#lc-caption') == caption
    click(p, 'back')
    assert p.locator('.lc-tiles img').count() == 4
    p.evaluate('probe.closePage();probe.resetActivity()')
    assert p.evaluate("!document.getElementById('view').style.width&&!probe.m")
    if not args.webgl:
        p.evaluate('probe.visitKitty(0);probe.dispatch("snap")')
        assert p.evaluate("probe.m.kind==='kitty'&&probe.profile.photos.includes(0)")
        p.evaluate('probe.resetActivity();for(let i=0;i<6;i++)probe.camera.snap();probe.openPage("album")')
        assert p.locator('.lc-tiles img').count() == 9
        p.evaluate('probe.closePage()')
    print('PASS  campus selfie, 3 NPC poses, 5 studio themes, four aspect ratios, captions, save, mock share, album and privacy',flush=True)


def class_portrait(p, q, host):
    # Two isolated, full game clients plus 28 real loopback /events sessions.
    for page in (p,q):
        page.evaluate('probe.startCamera(true)')
        click(page,'theme','class')
    q.set_viewport_size({'width':390,'height':844})
    click(p,'enroll')
    q.wait_for_function("probe.net.social().people.some(p=>p.activity==='参加南门班照')")
    assert p.evaluate('probe.frame().actors.filter(o=>!o.id.startsWith("photo:")).length')==1
    click(q,'enroll')
    def ready(page,n):
        page.wait_for_function('n=>probe.net.social().people.filter(q=>q.activity==="参加南门班照").length===n&&probe.net.peers().filter(q=>q.action==="photo").length===n',arg=n)
    def seats(page):
        actors=frame(page)
        assert len(actors)==30 and all(q['free'] for q in actors)
        uid=page.evaluate('probe.net.status().id')
        return [(uid if a['id']=='self' else a['id'],a['x'],a['z']) for a in actors]
    ready(p,1)
    assert len([i for i,*_ in seats(p) if not i.startswith('photo:')])==2
    # The southern plaza is below the main building's datum. Stand on
    # each actual paving sample so the vertical proximity check applies.
    spots=p.evaluate("""()=>Array.from({length:28},(_,i)=>{
      const x=349+i%5,z=544+Math.floor(i/5)*.32;
      return [x,probe.floorAt(x,z),z]
    })""")
    with contextlib.ExitStack() as stack:
        others=[]
        for i,(x,y,z) in enumerate(spots):
            peer=Student(host)
            stack.callback(peer.close)
            peer.move(name=f'同学{i}',activity='参加南门班照',action='photo',area='南门',
                      color=i,x=x,y=y,z=z)
            others.append(peer)
        for page in (p,q):
            ready(page,29)
        same=seats(p)
        assert len({i for i,*_ in same if not i.startswith('photo:')})==30
        assert seats(q)==same,'Desktop and phone disagree on the seating plan'
        click(q,'enroll')
        ready(p,28)
        assert q.evaluate('probe.pose.activity')!='参加南门班照'
        assert len([i for i,*_ in seats(p) if not i.startswith('photo:')])==29
        assert len([i for i,*_ in seats(q) if not i.startswith('photo:')])==1
        click(p,'theme','grad')
        assert p.evaluate('probe.pose.activity')!='参加南门班照'
    for page in (p,q):
        page.wait_for_function('probe.net.peers().length===1')
        page.evaluate('probe.resetActivity()')
    q.set_viewport_size({'width':1080,'height':610})
    print('PASS  30 live class positions, opt-in, desktop / mobile agreement and withdrawal',flush=True)


def together(p,q,host=None):
    for page in [p,q]:
        assert page.evaluate('probe.net.connect()')['ok']
        page.wait_for_function('probe.net.status().online')
    p.wait_for_function('probe.net.peers().length===1')
    if host:
        class_portrait(p,q,host)
    pid = p.evaluate('probe.net.status().id')
    qid = q.evaluate('probe.net.status().id')
    assert p.evaluate("id=>probe.inviteFriend(id,'photo')",qid)['ok']
    q.wait_for_function("probe.net.social().inbox.some(x=>x.kind==='photo')")
    q.evaluate("probe.replyInvite(probe.net.social().inbox.find(x=>x.kind==='photo').id,true)")
    q.wait_for_function("probe.m?.kind==='wed'")
    p.evaluate('id=>probe.joinPhoto(id)',qid)
    p.wait_for_function("probe.m?.kind==='wed'")
    for page in [p,q]:
        click(page,'theme','love')
    def normalized(people, local):
        return [(a['id'] if a['id']!='self' else local,a['costume'],a['x'],a['z']) for a in people]
    assert normalized(frame(p),pid) == normalized(frame(q),qid)
    click(p,'theme','fun')
    click(p,'snap')
    assert p.evaluate('probe.profile.group===1')
    # Verify the original 3D frame, before a caption or paper can cover
    # a blank readback. It should still be a full-resolution local JPEG.
    assert p.evaluate("""async()=>{
      const img=new Image();
      img.src=probe.camera.frameById(probe.m.review);
      await img.decode();
      const g=document.createElement('canvas').getContext('2d');
      g.drawImage(img,0,0,64,36);
      const channel=g.getImageData(0,0,64,36).data.filter((v,i)=>i%4===1);
      return img.naturalWidth>=1440 && img.src.startsWith('data:image/jpeg;') &&
        Math.max(...channel)-Math.min(...channel)>12;
    }""")
    assert not q.locator('#lc-invite').count()
    p.fill('#lc-caption','这是私人题字')
    with p.expect_request(lambda r:'/act?' in r.url and 'posePhoto' in (r.post_data or '')) as request:
        click(p,'send')
    assert json.loads(request.value.post_data) == {'kind':'posePhoto','payload':{'target':qid,'theme':'fun'}}
    reply = request.value.response()
    assert reply and reply.ok, 'Missing photo theme acknowledgement'
    result = reply.json()
    assert result.get('ok'), result.get('message','Theme was not delivered')
    q.wait_for_selector('#lc-invite')
    assert '私人题字' not in q.locator('#lc-invite').inner_text()
    assert q.evaluate("probe.m.style==='love'&&!probe.m.review")
    click(q,'accept')
    assert q.evaluate("probe.m.style==='fun'&&!probe.m.review")
    assert normalized(frame(q),qid) == normalized(p.evaluate('probe.m.actors'),pid)
    click(q,'snap')
    assert q.evaluate('probe.profile.group===1')
    before = p.evaluate('probe.m.review')
    click(q,'send')
    p.wait_for_selector('#lc-invite')
    click(p,'decline')
    assert p.evaluate('probe.m.review')==before and not p.locator('#lc-invite').count()
    p.evaluate('probe.net.disconnect()')
    q.wait_for_function('!probe.net.peers().length')
    click(q,'back')
    click(q,'snap')
    assert q.evaluate('!probe.m.review&&probe.profile.group===1')
    print('PASS  two isolated clients, consent, coordinated costumes, optional theme, local-only JPEGs, no double credit on disconnect',flush=True)


def dorm_portrait(p,q):
    """Two live clients must be in the same shot to earn the shared photo."""
    for page in (p,q):
        page.evaluate('probe.resetActivity();probe.closePage()')
    assert p.evaluate('probe.net.connect()')['ok']
    for page in (p,q):
        page.wait_for_function('probe.net.status().online&&probe.net.social().dorm')
    def dorm_action(page, **payload):
        result = page.evaluate("data=>probe.net.act('dorm',data)",payload)
        assert result['ok'],result
        return result
    code = dorm_action(p, op='create', slot=0)['dorm']['home']['code']
    dorm_action(q, op='request', kind='join', slot=1, code=code)
    p.wait_for_function('probe.net.social().dorm.inbox.length')
    ticket = p.evaluate('probe.net.social().dorm.inbox[0].ticket')
    dorm_action(p, op='respond', ticket=ticket, accept=True)
    for page in (p,q):
        page.wait_for_function('probe.net.social().dorm.home?.members?.length===2')
        page.evaluate("probe.dorm('enter')")
        page.wait_for_function("probe.pose.room==='dorm'")
    # The room-entry event and the authoritative pose arrive independently.
    for page in (p,q):
        page.wait_for_function("probe.net.peers().some(p=>p.room==='dorm')")
    for page in (p,q):
        page.evaluate("probe.dorm('sit')")
        page.wait_for_function("probe.pose.action==='sit'")
        page.evaluate("probe.dorm('turn')")
        page.wait_for_function('probe.m.shot===2')
    # Pose packets switch the action immediately but blend the walk from the door.
    p.wait_for_function("q=>probe.net.peers().some(p=>p.room==='dorm'&&p.action==='sit'&&Math.hypot(p.x-q.x,p.z-q.z)<.05)",
                        arg=q.evaluate('probe.m.spot'))
    count = p.evaluate('probe.profile.group')
    p.evaluate("probe.dorm('snap')")
    p.wait_for_function("!probe.exposing")
    assert p.evaluate('probe.profile.group')==count+1,p.evaluate('[probe.current,probe.m.shot,probe.profile.photographs,probe.profile.portraits,probe.profile.group,probe.framing]')
    p.evaluate("probe.openPage('album')")
    click(p,'open')
    assert '坐在一起' in p.input_value('#lc-caption')
    p.evaluate("probe.closePage();probe.dorm('camera')")
    p.evaluate("probe.dorm('snap')")
    p.wait_for_function("!probe.exposing")
    assert p.evaluate('probe.profile.group')==count+1
    print('PASS  dorm group portrait, seat change, local caption and no credit for a desk shot',flush=True)


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument('--webgl', action='store_true')
    parser.add_argument('--solo', action='store_true')
    parser.add_argument('--captures', type=Path)
    args = parser.parse_args()
    if args.captures:
        args.captures.mkdir(exist_ok=True,parents=True)
    with server(args.webgl) as host,sync_playwright() as pw:
        binary = shutil.which('chromium') or pw.chromium.executable_path
        flags = ['--disable-dev-shm-usage']
        flags += ['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if args.webgl else ['--disable-gpu']
        browser = (pw.chromium.launch(executable_path=binary,headless=True,args=flags)
                   if Path(binary).is_file() else view.launch(pw, 'soft'))
        errors = []
        def client(name):
            page = browser.new_page(viewport={'width':1080,'height':610}, accept_downloads=True)
            if args.webgl:
                page.set_default_timeout(120000)
            page.on('pageerror', lambda e: errors.append(e.stack))
            page.on('console', lambda m:print(m.text[:300],flush=True) if m.type=='error' else None)
            page.goto(host.url,wait_until='load',timeout=120000)
            page.wait_for_function("window.ready||window.qaError||!document.getElementById('fatal').hidden",timeout=160000)
            assert not errors and page.evaluate('window.ready'), errors or page.evaluate('window.qaError')
            print('Ready',name,flush=True)
            page.evaluate('n=>probe.start(n)',name)
            return page
        try:
            p = client('经纬')
            if not args.webgl:
                arms = p.evaluate('probe.inspectTripods()')
                print('PASS',sum(arms.values()),'selfie angles inside',len(arms),'interiors',flush=True)
            solo(p,args)
            if not args.solo:
                q = client('兰舟')
                together(p,q,None if args.webgl else host)
                dorm_portrait(p,q)
            assert not errors,errors
        finally:
            browser.close()

if __name__ == '__main__':
    run()
