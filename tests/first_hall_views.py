"""Capture the south approach at standing height and verify the return view.

Run .venv/bin/python -B tests/first_hall_views.py --out review/one/current
Use --quality 1 --period 2 for the blue-hour walk, or --touch for a
landscape touch viewport with a slow pan at two stops. SwiftShader checks
the drawing work and image stability, not frame rates on physical phones.
Pass --compare review/one/baseline to check a previous run taken with the
same season, period, quality and viewport, using a separate output folder.
See campus/center.md (BC02, archives) and campus/冬景-两馆.md (door colour).
"""
import argparse
import json
import math
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import view


def shot(x, z, tx, ty, tz, fov):
    def point(u, v):
        c, s = math.cos(.0075), math.sin(.0075)
        return [-47.6+c*u+s*v, -69.8-s*u+c*v]
    x, z = point(x, z)
    tx, tz = point(tx, tz)
    return [x, 1.68, z, tx, ty, tz, fov]


VIEWS = {
    'road': shot(-7.34, 30.85, 0, 7.4, 1.33, 50),
    'walk': shot(-18.8, 22, -7.4, 3.66, 3, 62),
    'corner': shot(-13.9, 8.36, -4, 2.67, 2.17, 61),
    'steps': shot(-4.1, 9.13, -.5, 2.89, 1.67, 62),
    'door': shot(-3.83, 4.27, -3.42, 2.27, 1.6, 65),
    'turn': shot(-3.83, 4.27, -15.7, 2.72, 1, 64),
    'plate': shot(3.48, 4.53, 4.21, 2.53, 2.17, 59),
    'east': shot(15.96, 19, 7.23, 4.51, 2.1, 61),
}


def touch_page(browser, html):
    page = browser.new_page(viewport={'width': 844, 'height': 476},
                            has_touch=True, is_mobile=True, device_scale_factor=2)
    server, url = view.local_preview(html)
    def close_server(*_):
        server.shutdown()
        server.server_close()

    page.on('close', close_server)
    page.route('**/*', lambda route: route.continue_()
               if route.request.url.startswith(url) else route.abort())
    page.goto(url, wait_until='load', timeout=95000)
    assert page.evaluate("navigator.maxTouchPoints > 0 && matchMedia('(pointer:coarse)').matches")
    return page


def capture(page, args, key, angle=0):
    info = page.evaluate("""([camera, period, season, quality, angle]) => {
        const [x,,z,tx,,tz] = camera;
        camera[1] += check.floorAt(x,z) - check.terrain(x,z);
        if (angle) {
            const c = Math.cos(angle), s = Math.sin(angle);
            camera[3] = x + (tx-x)*c + (tz-z)*s;
            camera[5] = z - (tx-x)*s + (tz-z)*c;
        }
        const stats = check.inspect(camera,period,season,quality,15);
        const gl = check.renderer.getContext();
        if(gl.isContextLost() || gl.getError()) throw Error('WebGL error');
        return {...stats, camera};
    }""", [VIEWS[key], args.period, args.season, args.quality, math.radians(angle)])
    assert info['free'] and info['tri'] and info['calls'], info
    return info


def check_budget(before, after, name):
    # An apparently small window edit can remove an occluding wall at
    # grazing angles. Check each direction individually, not just a mean.
    assert before['camera'] == after['camera'], name
    for metric in ('calls', 'tri'):
        assert after[metric] <= before[metric]*1.04, (name, metric, before[metric], after[metric])


def compare(path, results, touch):
    if not path:
        return
    baseline = json.loads((path/'stats.json').read_text())
    for name, info in results.items():
        check_budget(baseline[name], info, name)
    for key, frames in touch.items():
        old = json.loads((path/f'{key}_pan.json').read_text())
        assert len(old) == len(frames)
        for i, (a, b) in enumerate(zip(old, frames)):
            check_budget(a, b, f'{key} frame {i}')


def run(html, args):
    results = {}
    errors = []
    pans = {}
    if args.compare and args.compare.resolve() == args.out.resolve():
        raise ValueError('Choose different output and baseline directories')
    args.out.mkdir(exist_ok=True, parents=True)
    with view.sync_playwright() as pw:
        browser = view.launch(pw, 'soft')
        try:
            page = (touch_page(browser, html) if args.touch else
                    view.newpage(browser, 844, 476, url=html.resolve().as_uri()))
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.wait_for_function('window.ready || window.error', timeout=180000)
            assert not page.evaluate('window.error'), page.evaluate('window.error')
            for key in [*VIEWS, 'walk', 'door']:
                name = key if key not in results else key+'_return'
                if args.touch and key in results:
                    pan = [capture(page, args, key, angle)
                           for angle in [12, 24, 36, 48, 60, 72, 60, 48, 36, 24, 12]]
                    for left, right in zip(pan[:5], reversed(pan)):
                        assert abs(left['tri']/right['tri']-1) < .04, (left, right)
                    pans[key] = pan
                    (args.out/f'{key}_pan.json').write_text(json.dumps(pan, indent=2))
                info = capture(page, args, key)
                print(name, info['calls'], info['tri'], info['free'], flush=True)
                assert not errors, errors
                file = args.out / f'{name}.png'
                page.screenshot(path=file, timeout=90000, scale='css')
                with Image.open(file) as image:
                    gray = image.convert('L')
                    assert ImageStat.Stat(gray).stddev[0] > 8
                    if key in results:
                        assert info['camera'] == results[key]['camera']
                        with Image.open(args.out / f'{key}.png') as previous:
                            diff = ImageChops.difference(previous.convert('L'), gray)
                        info['mean_change'] = ImageStat.Stat(diff).mean[0]
                        assert info['mean_change'] < 3, info
                        assert abs(info['tri']/results[key]['tri']-1) < .04, info
                results[name] = info
            assert not errors, errors
            (args.out/'stats.json').write_text(json.dumps(results, indent=2))
            compare(args.compare, results, pans)
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT/'review/one/current')
    parser.add_argument('--quality', type=int, choices=range(3), default=0)
    parser.add_argument('--period', type=int, choices=range(4), default=0)
    parser.add_argument('--season', type=int, choices=range(4), default=2)
    parser.add_argument('--touch', action='store_true')
    parser.add_argument('--compare', type=Path)
    args = parser.parse_args()
    with TemporaryDirectory() as tmp:
        html = Path(tmp)/'one.html'
        subprocess.run([sys.executable, '-B', 'tools/build.py', '--dev', '--out', html],
                       cwd=ROOT, check=True)
        run(html, args)
