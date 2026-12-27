"""Build the offline campus with Python 3.10+ and no third-party packages.

The order of the small JS modules is deliberate. They share one private scope.
The original data is a separate, downloadable inert JSON block. No network, CDN,
local user data, credentials or build machine paths are needed at runtime.
"""
from pathlib import Path
import argparse
import base64
import json
import re
from xml.etree import ElementTree

root = Path(__file__).resolve().parent.parent
src, assets, review, target = (root / name for name in ("src", "assets", "review", "云游大工"))
modules = """core atlas shading sight grading maincourt teaching extra libraries xishan sports lake
wedding rooms fifth life avatar cats ride score audio land blocks groves shrubs render streets content
mobility dorms west shops shuyang southroad westwing academic avenue terraces arrival guards
quad bus pointer cycling roommates east courts shilin training""".split()
game = """icons bindings player network map school awards walkcard walkprint tours creator catcalling activities ui
diary story focus letters dayticket day catclub events camera bridgegame transfer socialui offline monitor launch curriculum takeaway main""".split()
styles = """activities base book bridgegame camera creator events focus hud intro roommates social day curriculum tours""".split()
sounds = ["audio/lake"] + ["voices/" + name for name in
                          "bell case duet1 duet2 duet3 kitty main welcome xi".split()]
sounds += ["voices/arrival/" + name for name in """
    letter return sept look couple match along dorm supper stop paper luggage hello
    years stone picture lian road window dinner busstop late fast reunion back
""".split()]

sounds += ["voices/walk/tour_" + name for name in """
    west main one xi ginkgo five south shui track bo lake bridge ling
""".split()]


def read(path):
    return path.read_text(encoding="utf-8-sig")


def code(name):
    data = read(src / (name + ".js"))
    if not data.strip():
        raise ValueError(f"Empty module: {name}")
    return data + "\n"


def uri(file, mime):
    data = file.read_bytes()
    if not data:
        raise ValueError(f"Missing artwork or sound: {file.name}")
    return "data:" + mime + ";base64," + base64.b64encode(data).decode("ascii")


def block(s):
    return re.sub(r"</script", r"<\\/script", s, flags=re.I)


def build(dev=False, dest=None, *, street=False):
    data = read(assets / "world.json")
    world = json.loads(data)
    if not all(world.get(k) for k in ("dem", "areas", "roads", "buildings")):
        raise ValueError("Incomplete world.json")
    notices = read(root / "THIRD_PARTY_NOTICES.md")
    lib = read(assets / "three.min.js")
    if lib.startswith("console.warn"):
        lib = lib[lib.index("/**"):]
    script = "const WORLD=JSON.parse(document.getElementById('campus-data').textContent);\n"
    script += "const CAMPUS_SKY=" + json.dumps(uri(assets / 'clouds.webp', 'image/webp')) + ";\n"
    script += "".join(code(name) for name in modules)
    if dev or street:
        html = ('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" '
                'content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">'
                '<title>云游大工 · 凌水</title><style>*{margin:0}#view{width:100%;height:100%;'
                'display:block}</style><canvas id="view"></canvas>\n<!--ENGINE-->')
        script += code("try" if street else "inspect")
        out = root / "云游大工-街景试玩.html" if street else review / "inspect.html"
    else:
        html = read(src / "index.html")
        if html.count("/*STYLE*/") != 1 or html.count("%%CAMPUS_POSTCARD%%") != 1:
            raise ValueError("Missing template slot")
        if set(styles) != {p.stem for p in src.glob("*.css")}:
            raise ValueError("CSS files and build manifest differ")
        html = html.replace("/*STYLE*/", "\n".join(read(src / (k + ".css")) for k in styles))
        html = html.replace("%%CAMPUS_POSTCARD%%", uri(assets / "postcard.webp", "image/webp"))
        # Reuse the original vector outline in keepsakes without loading an
        # external image or racing an asynchronous SVG decode on mobile.
        seal = ElementTree.parse(assets / 'dut-seal.svg').getroot()
        if len(seal) != 1 or seal[0].tag != '{http://www.w3.org/2000/svg}path':
            raise ValueError("Expected one outline in dut-seal.svg")
        script += "const DUT_SEAL=" + json.dumps(seal[0].attrib['d']) + ";\n"
        voices = {Path(k).name: uri(assets / (k + ".mp3"), "audio/mpeg") for k in sounds}
        script += "const CAMPUS_VOICE=" + json.dumps(voices, separators=(",", ":")) + ";\n"
        script += "".join(code(name) for name in game)
        out = target / "云游大工.html"
    if html.count("<!--ENGINE-->") != 1:
        raise ValueError("Missing engine slot")
    js = "!" + lib + '\n;(function(){ "use strict";\n' + script + "\n})();\n"
    content = ('<script type="text/plain" id="campus-credits">' + block(notices) + '</script>\n'
               '<script type="application/json" id="campus-data">' + data.replace("<", "\\u003c")
               + '</script>\n<script>' + block(js) + '</script>')
    html = html.replace("<!--ENGINE-->", content)
    if dest:
        out = Path(dest)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(html.encode("utf-8"))
    print(out, out.stat().st_size, flush=True)
    return out


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    variant = parser.add_mutually_exclusive_group()
    variant.add_argument("--dev", action="store_true", help="Inspector with fixed viewpoints")
    variant.add_argument("--try", dest="street", action="store_true", help="Original street demo")
    parser.add_argument("--out", type=Path)
    options = parser.parse_args()
    build(options.dev, options.out, street=options.street)

