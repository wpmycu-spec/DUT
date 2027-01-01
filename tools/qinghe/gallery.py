"""Build an offline, orbitable contact sheet using the game's actual characters."""
import argparse
import base64
import gzip
import json
from pathlib import Path

from album import Design, NOTES, PLAYABLE, identity
from build import assets, block, code, credits, read, three_engine, uri

HERE = Path(__file__).resolve().parent
# The two studies ship as fitted game meshes without the GLB print sheets.
STUDIES = {
    "gentian": ("发电机", 160, Design(
        "GEN  /  YF–05", "3265A5", "15141F E6F0FF 8FCDFA 3288DB F9F7FC",
        "蓝花与白色珠链", "黑羽掠过菱形刘海。转到侧面，能看见发环与长卷发相接，蓝色褶边从两层深色裙摆间露出来。")),
    "reen": ("日寄郁", 150, Design(
        "REEN", "845482", "141323 E3DDEC C47ED0 38344F F7F2FA",
        "一双纽扣眼", "黑白发束在额前交叠，粉色发珠藏在耳侧。手收在宽袖里，袖口和外套下摆各自缀着蝴蝶结。")),
}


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
    for key, (name, height, design) in STUDIES.items():
        profiles.append(dict(key=key, name=name, role="特邀角色", height=height, playable=True,
                             roman=design.roman, accent=design.accent, palette=design.palette.split(),
                             caption=design.caption, detail=design.detail,
                             image=uri(assets / (key + ".webp"), "image/webp")))
    guest = gzip.compress((assets / 'midolan.glb').read_bytes(), compresslevel=7, mtime=0)
    guest_uri = 'data:application/gzip;base64,' + base64.b64encode(guest).decode('ascii')
    program = '\n'.join([three_engine()] + [read(assets / lib) for lib in (
        'three-gltf.min.js', 'meshopt_decoder.js'
    )] + ['const T=THREE,B=null,PI=Math.PI;'] + [code(mod) for mod in (
        'avatar', 'midolan_motion', 'midolan', 'campus_archive', 'campus_pose', 'gentian', 'campus_cast', 'creator'
    )] + [read(HERE / 'gallery.js')])
    shell = read(HERE / 'gallery.html')
    blocks = {'cast': uri(assets / 'campus.cast', 'application/gzip'),
              'guest': guest_uri, 'roster': json.dumps(profiles, ensure_ascii=False),
              'credits': credits(), 'viewer': program}
    for key in STUDIES:
        blocks[key] = uri(assets / (key + ".cast"), "application/gzip")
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
