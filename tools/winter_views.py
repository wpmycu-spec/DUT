"""Photograph the actual world, using the cover menu's cameras.

python -B tools/winter_views.py --soft
python -B tools/winter_views.py --soft --portrait
python -B tools/winter_views.py --soft --cards --compression .87
python -B tools/winter_views.py --cards --walk --compression .85
python -B tools/winter_views.py --soft --width 1280 --out review/views --only main,lake
Regeneration needs the same optional Playwright setup as tools/view.py.
Ordinary offline builds just embed the resulting WebP files.
"""
from __future__ import annotations

import argparse
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory

import build
import view

ROOT = Path(__file__).resolve().parents[1]
COVER = ROOT / 'assets/winter.json'
STILLS = ROOT / 'assets/winter'


def shoot(args):
    photos = build.viewpoints(include_walk=args.walk) if args.cards else json.loads(args.manifest.read_text(encoding='utf8'))
    if args.walk:
        photos = [p for p in photos if 'walk' in p]
    if args.cards:
        args.out = args.out or ROOT / 'assets/views'
        args.width = args.width or 640
    album = args.manifest.resolve() != COVER.resolve()
    if album and not args.out:
        raise SystemExit('Specify --out for other camera files.')
    selected = set(args.only.split(',')) if args.only else {p['id'] for p in photos}
    photos = [p for p in photos if p['id'] in selected]
    if not photos or len(photos) != len(selected):
        raise SystemExit('Unknown or duplicate camera name.')
    out = args.out or STILLS
    out.mkdir(parents=True, exist_ok=True)
    edge = args.width or (2048 if args.portrait else 2560)
    w, h = (edge * 9 // 16, edge) if args.portrait else (edge, edge * 9 // 16)
    # Render small cards at desktop fidelity. Downsample only this static WebP
    # so fine rails, tree crowns and diagonal paths survive at thumbnail scale.
    scale = 2 if args.cards and w < 1024 else 1
    with TemporaryDirectory() as d, view.sync_playwright() as pw:
        html = Path(d) / 'capture.html'
        build.build(True, dest=html)
        browser = view.launch(pw, 'soft' if args.soft else 'high')
        try:
            page = view.newpage(browser, w * scale, h * scale, url=html.as_uri())
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda m: errors.append(m.text[:750]) if m.type == 'error' else None)
            page.wait_for_function('window.ready || window.error', timeout=180000)
            if page.evaluate('window.error'):
                raise RuntimeError(page.evaluate('window.error'))
            for shot in photos:
                name = shot['id'] + ('-portrait' if args.portrait else '') + '.webp'
                if args.portrait:
                    # Turn to the subject used for the first step in game.
                    shot = dict(shot, camera=[*shot['camera'][:3], *shot['target'], shot['vertical']])
                if Path(name).name != name:
                    raise ValueError('Invalid camera name')
                # Capture during this draw. preserveDrawingBuffer stays disabled.
                info, data = page.evaluate("""([s,q,w,h])=>{
                    const c=check.renderer.domElement;
                    const r=check.inspect(s.camera,s.time,s.season??3,2,s.clock??1.87,s.slot??0);
                    const gl=check.renderer.getContext();
                    if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR)throw Error('WebGL error');
                    let frame=c;
                    if(c.width!==w||c.height!==h){
                        frame=document.createElement('canvas');
                        frame.width=w;frame.height=h;
                        const ctx=frame.getContext('2d',{alpha:false});
                        ctx.imageSmoothingQuality='high';
                        ctx.drawImage(c,0,0,w,h)
                    }
                    return [{...r,w:c.width,h:c.height},frame.toDataURL('image/webp',q)]
                }""", [shot, args.compression, w, h])
                if errors or info['w'] != w * scale or info['h'] != h * scale:
                    raise RuntimeError((name, errors, info))
                if not album and not info['free']:
                    raise ValueError(f"{name} would spawn the player inside an obstacle")
                raw = base64.b64decode(data.split(',')[1], validate=True)
                if raw[:4] != b'RIFF' or raw[8:12] != b'WEBP' or len(raw) < 5000:
                    raise ValueError(f'Invalid capture {name}')
                (out / name).write_bytes(raw)
                print(name, len(raw), info, flush=True)
        finally:
            browser.close()


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--soft', action='store_true')
    p.add_argument('--cards', action='store_true', help='Capture the live scenic-view thumbnails')
    p.add_argument('--walk', action='store_true', help='Capture only the walking route thumbnails')
    p.add_argument('--out', type=Path)
    p.add_argument('--manifest', type=Path, default=COVER)
    p.add_argument('--width', type=int, help='long edge in pixels (landscape 2560, portrait 2048)')
    p.add_argument('--portrait', action='store_true', help='render the separate 9:16 composition')
    p.add_argument('--compression', type=float, default=.93, help='WebP quality in [0,1]')
    p.add_argument('--only', default='', help='comma-separated camera ids')
    args = p.parse_args()
    if args.walk and not args.cards:
        p.error('--walk requires --cards')
    if args.cards and args.portrait:
        p.error("Scenic cards use a landscape frame.")
    if args.width is not None and (args.width % 16 or not 640 <= args.width <= 2880):
        p.error('Choose a multiple of 16 between 640 and 2880.')
    if not 0 <= args.compression <= 1:
        p.error('Choose WebP quality in [0,1].')
    shoot(args)
