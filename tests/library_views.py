"""Render matching library views with the game's inspection camera.

Run .venv/bin/python -B tests/library_views.py from the project root.
Compare the same shot across runs using --out review/library/<name>.
Local coordinates match the walk tests. The clock and season are fixed.
See campus/两馆小径.md [glass], [side], [east], [south] for the source photos.
The dusk image linked by campus/冬景-两馆.md shows the north relief, not
the south inscription. For the south elevation use [south] and BC03.
"""
import argparse
import json
import math
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from PIL import Image, ImageStat

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import view


def east(x, y, z, tx, ty, tz, fov):
    c, s = math.cos(1.345), math.sin(1.345)

    def world(u, v, w):
        return [-925 + c*u + s*w, v, -470 - s*u + c*w]

    return world(x, y, z) + world(tx, ty, tz) + [fov]


SHOTS = {
    'lx_steps': east(5.1, 1.68, 44.95, 1.6, 3.43, 28, 64),
    'lx_mid': east(0, 1.68, 59, 0, 12, 0, 46),
    'lx_near': east(-2.94, 1.68, 4.28, -1.95, 6.27, -3, 68),
    'lx_side': east(24, 1.68, 31, 6, 12, 0, 54),
    'lx_far': east(5, 1.68, 105, 0, 12, 0, 42),
    'bc_mid': [4, 1.68, 267, 4, 11.2, 234, 52],
    'bc_near': [1.45, 1.68, 235.2, 4, 6.92, 232, 67],
    'bc_side': [20.45, 1.68, 264.37, 4, 11.29, 234, 56.8],
    'bc_steps': [7.81, 1.68, 248, 4, 5.27, 233, 63],
    'bc_far': [18, 1.68, 296, 4, 10.3, 234, 43],
}
TIMES = {'day': 0, 'blue': 2, 'night': 3}


def capture(html, args):
    errors = []
    results = {}
    with view.sync_playwright() as pw:
        browser = view.launch(pw, 'soft')
        try:
            page = view.newpage(browser, args.width, round(args.width * 9/16), url=html.resolve().as_uri())
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.wait_for_function('window.ready || window.error', timeout=240000)
            assert not page.evaluate('window.error'), page.evaluate('window.error')
            # Revisit the first camera after changing visibility bands. The
            # geometric output may include moving pedestrians and snow.
            shots = list(args.shots)
            if args.revisit:
                shots.append(shots[0])
            for key in shots:
                for time in args.times:
                    name = f'{key}_{time}_q{args.quality}'
                    previous = results.get(name)
                    if previous:
                        name += '_return'
                    info = page.evaluate("""args => {
                        const camera = args[0], [x, , z] = camera;
                        const ground = check.terrain(x, z);
                        camera[1] += check.floorAt(x,z) - ground;
                        const info = check.inspect(...args);
                        info.camera = camera;
                        const canvas = document.getElementById('view');
                        const gl = canvas.getContext('webgl2');
                        if (gl.isContextLost() || gl.getError()) throw Error('WebGL failure');
                        return info;
                    }""", [SHOTS[key], TIMES[time], args.season, args.quality, 15])
                    assert info['free'] and info['tri'] > 0 and info['calls'] > 0 and not errors, (info, errors)
                    page.screenshot(path=args.out / (name + '.png'), timeout=90000)
                    with Image.open(args.out / (name + '.png')) as image:
                        gray = image.convert('L')
                        stats = ImageStat.Stat(gray)
                        assert stats.stddev[0] > 8, f'{name}: blank or flat frame'
                        info['season'] = args.season
                        info['mean'] = round(stats.mean[0], 2)
                        info['white'] = round(sum(gray.histogram()[250:]) / stats.count[0], 5)
                        assert info['white'] < .18, f'{name}: excessive clipping'
                    if previous:
                        assert info['camera'] == previous['camera']
                        assert abs(info['tri'] / previous['tri'] - 1) < .05, (previous, info)
                        assert abs(info['mean'] - previous['mean']) < 5, (previous, info)
                    results[name] = info
                    print(name, info['free'], round(info['camera'][1], 3), info['calls'], info['tri'], flush=True)
            assert not errors, errors
            (args.out / f'stats-q{args.quality}.json').write_text(json.dumps(results, indent=2))
        finally:
            browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'review/library/current')
    parser.add_argument('--shots', nargs='+', choices=SHOTS, default=list(SHOTS))
    parser.add_argument('--times', nargs='+', choices=TIMES, default=['day', 'blue'])
    parser.add_argument('--quality', type=int, choices=[0, 1, 2], default=1)
    parser.add_argument('--season', type=int, choices=range(4), default=3)
    parser.add_argument('--revisit', action='store_true')
    parser.add_argument('--width', type=int, default=960)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp:
        html = Path(tmp) / 'library.html'
        subprocess.run([sys.executable, '-B', 'tools/build.py', '--dev', '--out', html],
                       cwd=ROOT, check=True)
        capture(html, args)
