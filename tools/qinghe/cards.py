"""Render the cast GLBs with the campus WebGL lighting before running pack.py.

python tools/qinghe/cards.py review/cg/qinghe
python tools/qinghe/cards.py review/cg/qinghe qinghe linyue --panels --head
python tools/qinghe/cards.py review/cg/qinghe --all --panels --no-card --out /tmp/poses
"""
import argparse
import base64
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from cast import CAST, STAFF

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
import view


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('folder', type=Path, help='Directory containing <key>/<key>.glb')
    parser.add_argument('keys', nargs='*', help='Default: the nine playable students')
    parser.add_argument('--all', action='store_true', help='Include event and staff models')
    parser.add_argument('--ruler', action='store_true', help='Transparent orthographic views on the Atelier ruler')
    parser.add_argument('--panels', action='store_true', help='Write full-length front, side and rear views')
    parser.add_argument('--head', action='store_true', help='Write a close-up portrait')
    parser.add_argument('--profiles', action='store_true', help='Face, three-quarter, profile and nape proofs')
    parser.add_argument('--album', action='store_true', help='High-resolution transparent portrait for album.py')
    parser.add_argument('--no-card', action='store_true', help='Leave existing WebP cards untouched')
    parser.add_argument('--out', type=Path, help='Output root, defaults to the GLB folder')
    args = parser.parse_args()
    if args.all and args.keys:
        parser.error('Choose either explicit keys or --all')
    if args.no_card and not (args.panels or args.head or args.ruler or args.profiles or args.album):
        parser.error('Select --panels, --head, --profiles, --album or --ruler with --no-card')
    keys = [*CAST, *STAFF] if args.all else args.keys or list(CAST)
    paths = {}
    for key in keys:
        if key not in CAST and key not in STAFF:
            parser.error(f'Unknown cast member: {key}')
        path = args.folder / key / (key + '.glb')
        if not path.is_file():
            parser.error(f'Missing GLB: {path}')
        paths[key] = path

    # Keep one WebGL context for the whole shoot. Serve only the selected
    # binary through Playwright, without exposing a directory or opening a port.
    options = dict(ruler=args.ruler, card=not args.no_card, panels=args.panels,
                   head=args.head, profiles=args.profiles, album=args.album)
    with sync_playwright() as pw:
        browser = view.launch(pw, 'soft')
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        page.route('http://127.0.0.1/', lambda r: r.fulfill(content_type='text/html', body='<!doctype html>'))
        page.route('http://127.0.0.1/*.glb', lambda r: r.fulfill(
            path=paths[Path(r.request.url).stem], content_type='model/gltf-binary'))
        page.goto('http://127.0.0.1/')
        for script in (ROOT / 'assets/three.min.js', ROOT / 'assets/three-gltf.min.js', HERE / 'cards.js'):
            page.add_script_tag(path=script)
        for key in paths:
            images = page.evaluate('([key, options]) => capture(key, options)', [key, options])
            target = (args.out or args.folder) / key
            target.mkdir(parents=True, exist_ok=True)
            for name, data in images.items():
                (target / name).write_bytes(base64.b64decode(data))
            print(key, ', '.join(images), flush=True)
        browser.close()


if __name__ == '__main__':
    main()
