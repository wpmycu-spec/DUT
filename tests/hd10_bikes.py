"""Exercise the full campus, loan buffers, controls and optional WebGL views.

python -B tests/hd10_bikes.py --channel msedge --webgl --out ../biketest/verified
Use --soft only to request the Chromium software renderer explicitly.
The private build has a synchronous clock, an ephemeral profile and no network.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import base64
import json

from session_browser import private_build, sync_playwright, view


def run(args):
    out = args.out
    if out:
        out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out) as tmp, sync_playwright() as pw:
        html = Path(tmp) / 'test.html'
        private_build(html, args.webgl)
        switches = ['--disable-background-networking', '--disable-component-update']
        if args.soft:
            switches += ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
        if not args.webgl:
            switches.append('--disable-gpu')
        browser = (pw.chromium.launch(channel=args.channel, headless=True, args=switches)
                   if args.channel else view.launch(pw, 'cpu' if not args.webgl else 'soft' if args.soft else 'high'))
        server, address = view.local_preview(html)
        page = browser.new_page(viewport={'width': 1152, 'height': 648})
        page.set_default_timeout(180000)
        errors = []
        page.route('**/*', lambda r: r.continue_() if r.request.url == address or r.request.url.startswith(
            ('data:', 'blob:')) else r.abort())
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text[:512]) if m.type == 'error' else None)

        def js(code):
            return page.evaluate('code=>sessionEval(code)', code)

        try:
            page.goto(address)
            page.wait_for_function("window.gameStarted||!document.querySelector('#fatal').hidden")
            assert not errors and js("finished"), errors
            js("""profile.audio=false;profile.quality=1;profile.autoQuality=false;
                profile.name='校内骑行';profile.arrived=profile.enrolled=true;dispatch('startNow')""")
            assert js("activeScene==='walk'&&dom('fatal').hidden")
            report = js(Path(__file__).with_suffix('.js').read_text(encoding='utf-8'))
            if out:
                (out / 'bikes.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
            print({k: v for k, v in report.items() if k not in ('rows', 'problems')}, flush=True)
            assert not report['problems'], report['problems'][:12]
            assert report['ridden'] == report['added']
            assert report['returned'] == report['total']
            if args.webgl:
                js("window.testDraw=true;season=1;setLighting(0);resize();elapsed=5.62")

                def shot(name, setup):
                    frame = js("(()=>{" + setup + """
                      const gl=renderer.getContext();gl.finish();
                      return [gl.isContextLost(),gl.getError(),renderer.info.render.calls,
                        screenCanvas.toDataURL('image/png')];
                    })()""")
                    assert not errors and frame[:2] == [False, 0] and frame[2] > 50, (name, errors, frame[:3])
                    if out:
                        (out / (name + '.png')).write_bytes(base64.b64decode(frame[-1].split(',')[-1]))
                    print('WebGL', name, frame[:3], flush=True)

                for name, tag in [('gate', '西南门内侧'), ('dorm', '西山一舍与四舍'), ('food', '五史堂南侧')]:
                    shot(name, """
                      const s=B.mobility.sites.find(s=>s.tag==='""" + tag + """');
                      const f=B.frame(s.x,s.z,s.yaw,floorAt(s.x,s.z)),[x,z]=f.pt(3.95,3.66);
                      avatars.update([],elapsed,.016);avatars.handlebar.visible=false;
                      gaze(x,f.y+1.58,z,s.x,f.y+.81,s.z,48);actualRender(.016,true);
                    """)
                js("""(()=>{
                  const s=B.mobility.sites.find(s=>s.tag==='五史堂南侧');
                  const f=B.frame(s.x,s.z,s.yaw);
                  placeWalker(...f.pt(.46,1.79),PI/2-s.yaw,-.108);
                  walker.third=false;
                })()""")
                page.keyboard.press('b')
                assert js("walker.bike&&activeCycle?.blue&&activeCycle.dock==='五史堂南侧'")
                page.keyboard.down('w')
                js("for(let i=0;i<12;i++)travelSteps(1/30)")
                page.keyboard.up('w')
                shot('grips', "renderWalk(.016,true);")
                assert js("avatars.handlebar.visible")
                page.keyboard.press('v')
                shot('ride', """
                  renderWalk(.016,true);
                  const p=walker,f=B.frame(p.x,p.z,p.facing,p.y),[x,z]=f.pt(-2.87,1.76);
                  gaze(x,p.y+1.058,z,p.x,p.y+.847,p.z,44);
                  actualRender(.016,true,{person:localAvatar()});
                """)
                assert js("""!avatars.handlebar.visible&&walker.third&&
                  avatars.actor('self').getObjectByName('bike').visible""")
                page.keyboard.press('b')
                assert js("!walker.bike&&!activeCycle")
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--channel')
    parser.add_argument('--out', type=Path)
    parser.add_argument('--webgl', action='store_true')
    parser.add_argument('--soft', action='store_true')
    run(parser.parse_args())
