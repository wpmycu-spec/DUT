"""Photograph the packed cast with the actual game rig and materials.

python -B tools/qinghe/cast_cards.py --out review/cards --sheet
python -B tools/qinghe/cast_cards.py --cast review/fitted.cast --out review/test xiacheng qinghe
python -B tools/qinghe/cast_cards.py --out review/album --gpu high --album

The default selection covers 9 students, 11 staff/costume meshes and 4 guests.
Each directory gets a transparent card.webp and, with --album, a bust.webp.
All files are written to --out. The input cast and the game assets stay intact.
"""
import argparse
import base64
import gzip
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright
from cast import CAST, SERVICE, STAFF

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
ASSETS = ROOT / 'assets'
sys.path.insert(0, str(ROOT / 'tools'))
import view

GUESTS = ('midolan', 'gentian', 'reen', 'glm')
NAMES = {k: role.name for k, role in {**CAST, **SERVICE}.items()}
NAMES.update(alumna='书瑶', graduate='男毕业生', bride='闻樱', groom='新郎',
             midolan='米多岚', gentian='发电机', reen='日寄郁', glm='GLM')


def source(path, *, compress=False):
    raw = path.read_bytes()
    if compress:
        raw = gzip.compress(raw, compresslevel=1, mtime=0)
    return 'data:application/gzip;base64,' + base64.b64encode(raw).decode('ascii')


def export(opts):
    out = opts.out.resolve()
    keys = opts.keys or [*CAST, *STAFF, *GUESTS]
    if len(set(keys)) != len(keys) or not set(keys) <= NAMES.keys():
        raise ValueError('Unknown or duplicate key, expected a subset of ' + ', '.join(NAMES))
    scripts = ['avatar', 'midolan_motion', 'midolan']
    if 'glm' in keys:
        scripts.extend(['glm_motion', 'glm'])
    scripts.extend(['campus_archive', 'campus_pose', 'gentian', 'campus_cast', 'creator'])
    opts.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = view.launch(pw, opts.gpu)
        try:
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.set_content('<!DOCTYPE html><div id="studioMoves"></div>')
            for lib in ('three.min.js', 'three-gltf.min.js', 'meshopt_decoder.js'):
                page.add_script_tag(path=ASSETS / lib)
            page.add_script_tag(path=HERE / 'cast_cards.js')
            for name in scripts:
                page.add_script_tag(path=ROOT / 'src' / (name + '.js'))
            if errors:
                raise RuntimeError(errors)
            page.evaluate('options => castCards.init(options)', {
                'keys': keys, 'sheet': opts.sheet, 'album': opts.album, 'names': NAMES,
                'cast': source(opts.cast),
                'studies': {k: source(ASSETS / (k + '.cast')) for k in ('gentian', 'reen') if k in keys},
                'models': {k: source(ASSETS / (k + '.glb'), compress=True)
                           for k in ('midolan', 'glm') if k in keys},
            })
            unique = set()
            for key in keys:
                result = page.evaluate('key => castCards.capture(key)', key)
                if errors:
                    raise RuntimeError(errors)
                folder = out / key
                folder.mkdir(exist_ok=True)
                for name, image in result['images'].items():
                    encoded = base64.b64decode(image, validate=True)
                    if encoded[:4] != b'RIFF' or encoded[8:12] != b'WEBP':
                        raise RuntimeError('WebP encoding failed for ' + key)
                    if name == 'card':
                        if encoded in unique:
                            raise RuntimeError('Repeated card for ' + key)
                        unique.add(encoded)
                    (folder / (name + '.webp')).write_bytes(encoded)
                print(key, result['size'], 'top', result['margin'], 'px', flush=True)
            sheets = page.evaluate('() => castCards.finish()')
            for name, payload in sheets.items():
                (out / (name + '.png')).write_bytes(base64.b64decode(payload, validate=True))
            if errors:
                raise RuntimeError(errors)
            print(len(unique), 'distinct transparent cards in', out)
        finally:
            browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('keys', nargs='*', help='Optional character keys. Default is the full cast.')
    parser.add_argument('--cast', type=Path, default=ASSETS / 'campus.cast')
    parser.add_argument('--out', '--output', type=Path, required=True)
    parser.add_argument('--gpu', choices=('soft', 'high', 'native'), default='soft')
    parser.add_argument('--sheet', action='store_true', help='Save contact sheets of the decoded WebP files')
    parser.add_argument('--album', action='store_true', help='Also export 672x736 transparent busts')
    export(parser.parse_args())


if __name__ == '__main__':
    main()
