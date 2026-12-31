"""Build an offline, orbitable contact sheet using the game's actual characters."""
import argparse
import base64
import gzip
import json
from pathlib import Path

from album import NOTES, PLAYABLE, identity
from build import assets, block, code, read, root, three_engine, uri

HERE = Path(__file__).resolve().parent


def build(sheets: Path, out: Path):
    # The per-actor sheets contain the eleven NPC and ceremony portraits too.
    # The geometry, texture pipeline, animation drivers and lighting are shared.
    profiles = []
    for key, design in NOTES.items():
        name, role, height = identity(key)
        profiles.append(dict(key=key, name=name, role=role, height=height,
                             playable=key in PLAYABLE, roman=design.roman, accent=design.accent,
                             palette=design.palette.split(), caption=design.caption, detail=design.detail,
                             image=uri(sheets / key / 'card.webp', 'image/webp')))
    guest = gzip.compress((assets / 'midolan.glb').read_bytes(), compresslevel=7, mtime=0)
    guest_uri = 'data:application/gzip;base64,' + base64.b64encode(guest).decode('ascii')
    program = '\n'.join([three_engine()] + [read(assets / lib) for lib in (
        'three-gltf.min.js', 'meshopt_decoder.js'
    )] + ['const T=THREE,B=null,PI=Math.PI;'] + [code(mod) for mod in (
        'avatar', 'midolan_motion', 'midolan', 'campus_archive', 'campus_pose', 'campus_cast', 'creator'
    )] + [read(HERE / 'gallery.js')])
    credits = '\n\n'.join(read(root / file) for file in (
        'THIRD_PARTY_NOTICES.md', 'tools/xiyu/ATELIER-LICENSE.txt', 'tools/qinghe/MESHOPT-LICENSE.txt'))
    shell = read(HERE / 'gallery.html')
    blocks = {'cast': uri(assets / 'campus.cast', 'application/gzip'),
              'guest': guest_uri, 'roster': json.dumps(profiles, ensure_ascii=False),
              'credits': credits, 'viewer': program}
    for key, content in blocks.items():
        shell = shell.replace('<!--' + key + '-->', block(content))
    out.parent.mkdir(exist_ok=True, parents=True)
    out.write_text(shell, encoding='utf-8')
    print(f'{len(profiles)} characters · {out.stat().st_size / 1048576:.1f} MiB · {out}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('sheets', type=Path)
    parser.add_argument('out', type=Path)
    args = parser.parse_args()
    build(args.sheets, args.out)
