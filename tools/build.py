"""Build the offline campus with Python 3.10+ and no third-party packages.

The order of the small JS modules is deliberate. They share one private scope.
The original data is a separate, downloadable inert JSON block. No network, CDN,
local user data, credentials or build machine paths are needed at runtime.
"""
from pathlib import Path
import argparse
import base64
import gzip
import hashlib
import json
import math
import re
from xml.etree import ElementTree

root = Path(__file__).resolve().parent.parent
src, assets, review, target = (root / name for name in ("src", "assets", "review", "云游大工"))
modules = """core atlas footprints streetlights fittings shading sight grading maincourt teaching extra fountains libraries xishan sports lake
wedding rooms fifth life songbirds avatar midolan_motion midolan glm_motion glm campus_archive campus_pose gentian campus_cast cats ride score audio land blocks sprigs groves shrubs optics weather render streets content
mobility dorms west shops shuyang southroad westwing academic avenue terraces arrival guards
quad bus pointer cycling roommates east courts shilin training""".split()
game = """icons bindings player network map recovery school framing awards walkcard walkprint tours creator catcalling activities ui
scenery diary weatherui story focus letters gatefilm gate dayticket day catclub events camera bridgegame transfer socialui install offline monitor launch curriculum takeaway secrets firstframe mobile main""".split()
styles = """activities base book bridgegame camera creator events focus framing gate hud secrets intro roommates social day curriculum tours mobile""".split()
sounds = ["audio/lake", "audio/walk"] + ["voices/" + name for name in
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


def credits():
    """Keep the project and third-party notices in every standalone file."""
    return "\n\n".join(read(root / name) for name in (
        "THIRD_PARTY_NOTICES.md", "LICENSE", "tools/xiyu/ATELIER-LICENSE.txt",
        "tools/qinghe/MESHOPT-LICENSE.txt"))


def three_engine():
    """Keep the license and make the UMD factory a standalone expression."""
    lib = read(assets / "three.min.js")
    if lib.startswith("console.warn"):
        lib = lib[lib.index("/**"):]
    return "!" + lib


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


def viewpoints():
    covers = {r["id"]: r for r in json.loads(read(assets / "winter.json"))}
    records = json.loads(read(assets / "scenic.json"))
    if len({r['id'] for r in records}) != len(records):
        raise ValueError("Duplicate scenic view")
    for r in records:
        if r.get("cover"):
            r.update(covers[r["id"]])
        if not (re.fullmatch(r"[a-z]+", r["id"]) and r["season"] in range(4)
                and r["time"] in range(4) and len(r["camera"]) == 7
                and len(r["target"]) == 3 and 20 <= r["vertical"] <= 92
                and all(math.isfinite(x) for x in r["camera"] + r["target"])
                and 20 <= r["camera"][6] <= 92 and r["tip"].strip() and r["portraitTip"].strip()):
            raise ValueError("Invalid scenic view")
    return records


def build(dev=False, dest=None, *, street=False, campus_cast=False, midolan=False, glm=False):
    campus_cast = campus_cast or midolan or glm
    # Keep a single offline document. Stream non-critical data after the
    # engine's closing tag so construction can overlap the remaining bytes.
    media = []

    def defer(key, data_url):
        if not re.fullmatch(r'[a-z0-9_-]+', key) or not data_url.isascii():
            raise ValueError(f"Invalid media entry: {key}")
        media.append(f'<script type="text/plain" id="media-{key}" data-size="{len(data_url)}">{data_url}</script>\n')

    data = read(assets / "world.json")
    world = json.loads(data)
    if not all(world.get(k) for k in ("dem", "areas", "roads", "buildings")):
        raise ValueError("Incomplete world.json")
    notices = credits()
    # All modes use the same pre-compressed models, textures and portraits.
    defer("cast", uri(assets / "campus.cast", "application/gzip"))
    # The street clothes are deltas against this precise fitted cast.
    # Reject a mismatched base here, before distributing an offline file.
    outfits = assets / "pedestrians.cast"
    with gzip.open(outfits, "rb") as f:
        if f.read(4) != b"DUTW":
            raise ValueError("Unknown pedestrian wardrobe")
        wardrobe = json.loads(f.read(int.from_bytes(f.read(4), "little")))
    if wardrobe["base"] != hashlib.sha256((assets / "campus.cast").read_bytes()).hexdigest():
        raise ValueError("Re-fit pedestrians.cast with tools/qinghe/street.py for this campus.cast")
    defer("wardrobe", uri(outfits, "application/gzip"))
    # Decode the two independent armatures only on selection or peer arrival.
    if not (dev or street):
        for key in ("midolan", "glm"):
            guest = gzip.compress((assets / (key + ".glb")).read_bytes(), compresslevel=7, mtime=0)
            defer(key, "data:application/gzip;base64," + base64.b64encode(guest).decode("ascii"))
        for key in ("gentian", "reen"):
            defer(key, uri(assets / (key + ".cast"), "application/gzip"))
        for key in ("midolan", "gentian", "reen", "glm"):
            defer(key + "-card", uri(assets / (key + ".webp"), "image/webp"))
    lib = three_engine()
    script = "const WORLD=JSON.parse(document.getElementById('campus-data').textContent);\n"
    script += "const CAMPUS_SKY=" + json.dumps(uri(assets / 'clouds.webp', 'image/webp')) + ";\n"
    # The forecourt and the admission keepsake share this one outline.
    # Include it in inspector captures as well as the offline game.
    seal = ElementTree.parse(assets / 'dut-seal.svg').getroot()
    if len(seal) != 1 or seal[0].tag != '{http://www.w3.org/2000/svg}path':
        raise ValueError("Expected one outline in dut-seal.svg")
    script += "const DUT_SEAL=" + json.dumps(seal[0].attrib['d']) + ";\n"
    # Keep the two distinct 大 outlines in their original reading order.
    wordmark = ElementTree.parse(assets / 'dut-name.svg').getroot()
    if (wordmark.get('viewBox') != '0 0 36 270' or
            [p.get('aria-label') for p in wordmark] != list('大连理工大学')):
        raise ValueError("Expected six vertical glyphs in dut-name.svg")
    script += "const DUT_NAME=" + json.dumps(''.join(p.attrib['d'] for p in wordmark)) + ";\n"
    for name in modules:
        script += code(name)
        if name == "avatar":
            script += read(assets / "meshopt_decoder.js") + "\n"
            if not (dev or street):
                script += read(assets / "three-gltf.min.js") + "\n"
    if dev or street:
        # Give the inspector and street preview the same definite viewport
        # as the game. Otherwise a percentage-height canvas in an auto-height
        # body starts with its intrinsic 300:150 ratio and keeps it on resize.
        html = ('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" '
                'content="width=device-width,initial-scale=1"><link rel="icon" href="data:,">'
                '<title>云游大工 · 凌水</title><style>*{margin:0}html,body,#view{width:100%;height:100%;'
                'display:block}</style><canvas id="view"></canvas>\n<!--ENGINE-->')
        script += code("try" if street else "inspect")
        out = root / "云游大工-街景试玩.html" if street else review / "inspect.html"
    else:
        html = read(src / "index.html")
        slots = ("/*STYLE*/", "%%CAMPUS_ICON%%", "%%CAMPUS_POSTCARD%%", "%%WINTER_TITLE%%", "%%WINTER_SCENES%%")
        if any(html.count(slot) != 1 for slot in slots):
            raise ValueError("Missing template slot")
        if set(styles) != {p.stem for p in src.glob("*.css")}:
            raise ValueError("CSS files and build manifest differ")
        html = html.replace("/*STYLE*/", "\n".join(read(src / (k + ".css")) for k in styles))
        html = html.replace("%%CAMPUS_ICON%%", uri(assets / "favicon.png", "image/png"))
        html = html.replace("%%CAMPUS_POSTCARD%%", uri(assets / "postcard.webp", "image/webp"))
        # The first landscape can be painted before the engine is available.
        # Smaller scenic previews allow browsing while full-size views arrive.
        shots = json.loads(read(assets / "winter.json"))
        pictures = []
        if len({s["id"] for s in shots}) != len(shots) or len(shots) < 2:
            raise ValueError("Expected distinct winter views")
        for i, shot in enumerate(shots):
            if not (re.fullmatch(r"[a-z]+", shot["id"]) and 0 <= shot["focus"] <= 100
                    and 0 <= shot["tablet"] <= 100 and shot["time"] in (2, 3)
                    and len(shot["camera"]) == 7 and len(shot["target"]) == 3
                    and 1 <= shot["vertical"] < 110
                    and all(math.isfinite(n) for n in shot["camera"] + shot["target"])):
                raise ValueError("Invalid winter camera")
            image = uri(assets / "winter" / (shot["id"] + ".webp"), "image/webp")
            mark = '' if i else ' class="current"'
            source = '' if i else f' fetchpriority="high" src="{image}"'
            if i:
                defer("view-" + shot["id"], image)
            pictures.append(
                f'<picture{mark} style="--focus:{shot["focus"]}%;--tablet:{shot["tablet"]}%">'
                f'<img alt=""{source}></picture>')
        html = html.replace("%%WINTER_TITLE%%", read(assets / "winter-title.svg"))
        html = html.replace("%%WINTER_SCENES%%", "".join(pictures))
        script += "const WINTER_VIEWS=" + json.dumps(shots, ensure_ascii=False) + ";\n"
        views = viewpoints()
        for place in views:
            image = uri(assets / 'views' / (place['id'] + '.webp'), 'image/webp')
            if place.get('cover'):
                place['image'] = image
            else:
                # Only cover thumbnails appear before the campus is ready.
                defer('scenic-' + place['id'], image)
        script += "const SCENIC_VIEWS=" + json.dumps(views, ensure_ascii=False, separators=(',', ':')) + ";\n"
        marks = json.loads(read(assets / 'rear.json'))
        if (len(marks) != 144 or any(len(row) != 3 or not all(isinstance(v, int) for v in row)
                                     for row in marks)
                or any(a[:2] == b[:2] for a, b in zip(marks, marks[1:]))):
            raise ValueError('Invalid rear-view camera strip')
        script += "const RIDE_VIEWS={marks:" + json.dumps(marks, separators=(',', ':')) + ",src:null};\n"
        defer("rear", uri(assets / 'rear.webp', 'image/webp'))
        voices = {}
        for k in sounds:
            key = Path(k).name
            sound = uri(assets / (k + ".mp3"), "audio/mpeg")
            if key in ("letter", "return"):
                voices[key] = sound
            else:
                voices[key] = None
                defer("voice-" + key, sound)
        script += "const CAMPUS_VOICE=" + json.dumps(voices, separators=(",", ":")) + ";\n"
        if campus_cast:
            html = re.sub(r'<title>[^<]+</title>', '<title>云游大工 · 校园角色试衣间</title>', html, count=1)
            script += "const CAMPUS_TRIAL=" + json.dumps("glm" if glm else "midolan" if midolan else "qinghe") + ";\n"
        script += "".join(code(name) for name in game)
        out = (review / "Campus-DUT.html") if campus_cast else (target / "云游大工.html")
    if html.count("<!--ENGINE-->") != 1:
        raise ValueError("Missing engine slot")
    js = lib + '\n;(function(){ "use strict";\n' + script + "\n})();\n"
    content = ('<script type="text/plain" id="campus-credits">' + block(notices) + '</script>\n'
               '<script type="application/json" id="campus-data">' + data.replace("<", "\\u003c")
               + '</script>\n<script>' + block(js) + '</script>')
    html = html.replace("<!--ENGINE-->", content + "".join(media))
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
    variant.add_argument("--midolan", action="store_true", help="Start a new wardrobe trial as Midolan")
    variant.add_argument("--glm", action="store_true", help="Start a new wardrobe trial as GLM")
    variant.add_argument("--campus-cast", action="store_true",
                         help="Standalone campus wardrobe trial with a separate save")
    parser.add_argument("--out", type=Path)
    options = parser.parse_args()
    build(options.dev, options.out, street=options.street, campus_cast=options.campus_cast, midolan=options.midolan, glm=options.glm)

