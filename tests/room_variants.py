"""Exercise the five classroom entrances in one temporary game.

python -B tests/room_variants.py [--mobile] [--webgl --output DIRECTORY]
The default path runs the room update callbacks without a WebGL context.
A seat is occupied by a virtual camera only. No online users or saves are used.
"""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from session_browser import private_build, view


CHECK = r"""
(()=>{
 const roots=entityGroups.filter(g=>g.name==='凌水 · class');
 if(roots.length!==1||!roots[0].visible)throw Error('missing or duplicate classroom');
 const root=roots[0],desk=root.getObjectByName('教室 · 桌面'),
    props=root.getObjectByName('教室 · 家具和设备'),lights=root.getObjectByName('教室 · 灯管');
 const bodies=[desk,props,lights];
 const room=roomOrigin==='one'?'class':'class_'+roomOrigin;
 if(room!==myRoomId()||localAvatar().room!==room||interiorName()!==stop(roomOrigin).name+' · 教室')
   throw Error('wrong room '+room);
 const surfaces=root.children.filter(o=>o.visible&&o.geometry?.type==='PlaneGeometry');
 const boards=surfaces.filter(o=>o.position.y<3.6);
 const labels=surfaces.filter(o=>o.position.y>3.6);
 if(labels.length!==2)throw Error('missing sign or clock');
 for(const plate of labels){
   const image=plate.material.map?.image;
   if(!image||image.width<400||image.getContext('2d').getImageData(3,3,1,1).data[3]<255)
     throw Error('unpainted label '+room);
   for(const board of boards){
     if(Math.abs(board.position.x-plate.position.x)<(board.scale.x+plate.scale.x)/2&&
       Math.abs(board.position.y-plate.position.y)<(board.scale.y+plate.scale.y)/2)
       throw Error('overlapping sign and screen '+room);
   }
 }
 const views=[V3(0,walker.y+1.663,walker.z),V3(-3.561,2.038,2.803)];
 const rays=views.flatMap(origin=>boards.map(board=>new T.Ray(origin,board.position.clone().sub(origin).normalize())));
 const geom=new T.Box3(),matrix=new T.Matrix4(),hit=V3();
 for(const body of bodies){
   if(!body.count||body.count>body.instanceMatrix.count)throw Error('bad instance count '+body.name);
   if(!body.geometry.boundingBox)body.geometry.computeBoundingBox();
   for(let i=0;i<body.count;i++){
     body.getMatrixAt(i,matrix);
     geom.copy(body.geometry.boundingBox).applyMatrix4(matrix);
     if(!matrix.elements.every(Number.isFinite))throw Error('invalid transform '+body.name);
     if(geom.max.z<=-11.2)continue;
     for(const ray of rays)if(ray.intersectBox(geom,hit))throw Error('blocked board '+room+' '+hit.toArray());
   }
 }
 // Compare the real collision and height fields on the central aisle.
 const route=[];
 for(let j=0;j<=164;j++){
   const z=11-j*.1,y=floorAt(5200,z);
   if(!passable(5200,z,.284,y)||route.length&&Math.abs(y-route.at(-1))>.288)throw Error('aisle '+z);
   route.push(y);
 }
 const near=item=>Math.abs((item.l+item.r)/2-5200)<32;
 const shape=[solids.items.filter(near),walkable.items.filter(near),route];
 // The room owns fixed meshes and a separate group for each seated
 // student. Leaving unloads those groups. On return the students should
 // be in the same seats, but their new meshes can have different IDs.
 const resources=[],students=[];
 for(const o of root.children){
   const key=o.userData.campusCast;
   if(!key){
     if(!o.isMesh||!o.geometry||!o.material)throw Error('unexpected classroom node '+o.name);
     resources.push([o.id,o.geometry.id,o.material.id]);
     continue
   }
   const model=o.getObjectByName(key);
   if(!o.isGroup||!o.visible||!model?.isMesh||!model.visible||!model.material||
       !model.geometry.getAttribute('position')?.count)throw Error('missing seated student '+key);
   students.push([key,...o.position.toArray(),o.rotation.y]);
 }
 // One student per side in each of the first seven rows.
 if(students.length!==14||new Set(students.map(([,x,,z])=>x+','+z)).size!==14)
   throw Error('missing or duplicate seats '+room);
 const info={
   room,shape:JSON.stringify(shape),count:bodies.map(o=>o.count),
   versions:bodies.map(o=>o.instanceMatrix.version),
   resources,students,
   panels:boards.map(o=>[o.position.x,o.scale.x])
 };
 if(!boards.length||!route.includes(1.152))throw Error('incomplete '+room);
 return info;
})()
"""


def verify(page, gpu, output):
    def evaluate(code):
        return page.evaluate("s=>window.sessionEval(s)", code)

    def run(code):
        evaluate(code + ";void 0")

    def frame(seat=False, draw=gpu):
        eye = "gaze(5196.439,2.038,2.803,5200,2.52,-11.44,62)" if seat else "walkingView()"
        if draw:
            run(eye + ";window.testDraw=true;try{actualRender(.03,true)}finally{window.testDraw=false}")
        else:
            run(eye + ";for(const t of ticks)t(elapsed,.03,{x:camera.position.x,z:camera.position.z,h:camera.position.y,indoor,season,night,camera})")

    def capture(label):
        if gpu and output:
            page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))')
            page.screenshot(path=output / (label + '.jpg'), type='jpeg', quality=92, timeout=120000)

    run("""Object.assign(profile,{enrolled:true,arrived:true,audio:false,still:true,quality:1,
            autoQuality:false,scale:1,showTips:false,showLandmarks:false,showCompass:false,
            visits:['one','two','z1','z2','grad']});
            enterGame('resume')""")
    page.wait_for_function("""sessionEval("activeScene==='walk'&&!metrics.turnPhone")""")
    run("applyQuality();displayOff=true;updateHUD(true)")
    first = None
    variants = {}
    for origin in ('one', 'two', 'z1', 'z2', 'grad', 'one'):
        run(f"dispatch('mapDoor','{origin}');tickTest(1,35)")
        frame()
        data = evaluate(CHECK)
        assert evaluate("!walker.third&&walker.x===5200&&walker.z===8.65")
        if first is None:
            first = data
        assert data['resources'] == first['resources'] and data['shape'] == first['shape']
        assert data['students'] == first['students']
        if origin in variants:
            assert data['count'] == first['count'] and data['panels'] == first['panels']
            break
        variants[origin] = (data['room'], data['panels'], data['count'])
        if gpu:
            info = evaluate("({...renderer.info.memory,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles})")
            print('GPU', origin, json.dumps(info), flush=True)
        capture(origin + '-door')
        frame(True)
        capture(origin + '-seat')
        assert evaluate(CHECK)['versions'] == data['versions']
        run("dispatch('school');dispatch('beginClass',String(profile.subjects[0]))")
        assert evaluate("panelKey==='lesson'&&!!document.querySelector('.lesson-board')")
        run("closePage()")
        print('PASS', origin, variants[origin], flush=True)
    assert len({str(data[1]) for data in variants.values()}) == 5
    assert evaluate("profile.termDone.includes(profile.subjects[0])&&profile.attended===1")
    run("exitRoom()")
    frame(draw=False)
    assert evaluate("!myRoomId()&&!scene.getObjectByName('凌水 · class')")
    # On a phone this fresh atlas must still be painted if the building did
    # not change, including when the clock has not yet advanced to the next second.
    run("dispatch('mapDoor','one')")
    frame(draw=False)
    returned = evaluate(CHECK)
    assert returned['resources'] == first['resources']
    assert returned['students'] == first['students']


def main():
    options = argparse.ArgumentParser(description=__doc__)
    options.add_argument('--webgl', action='store_true')
    options.add_argument('--mobile', action='store_true')
    options.add_argument('--output', type=Path)
    args = options.parse_args()
    if args.output:
        args.output.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory() as work, sync_playwright() as pw:
        html = Path(work) / 'game.html'
        private_build(html, args.webgl)
        browser = view.launch(pw, 'soft' if args.webgl else 'cpu')
        server, url = view.local_preview(html)
        errors = []
        try:
            size = {'width': 844, 'height': 390} if args.mobile else {'width': 996, 'height': 602}
            page = browser.new_page(viewport=size, is_mobile=args.mobile, has_touch=args.mobile)
            page.set_default_timeout(150000)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' else None)
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url,'data:','blob:')) else r.abort())
            page.goto(url)
            page.wait_for_function('window.gameStarted || !document.querySelector("#fatal").hidden', timeout=240000)
            assert page.evaluate('!!window.gameStarted'), errors
            verify(page, args.webgl, args.output)
            assert not errors, errors
            print('PASS 5 classroom entrances, aisle, sight lines, shared geometry, unique network IDs and one attendance')
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
