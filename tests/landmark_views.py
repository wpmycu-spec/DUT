"""Capture the walk from both ends of campus at a standing eye height.

python -B tests/landmark_views.py --out review/landmarks
python -B tests/landmark_views.py --view boardwalk --quality 0 --out review/low

This is a visual review aid. An unblocked camera and a valid WebGL frame
do not by themselves demonstrate that a person can recognise the landmark.
"""
import argparse
import base64
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build
import view

# Eye X/Z, target X/height above the same walking surface/Z, vertical
# field of view, lighting, season and quality. Never move a blocked eye.
SHOTS = {
    "north": (251.603, -820.099, 253.648, 2.43, -830.621, 55, 0, 1, 1),
    "beichen": (235.35, -773.77, 232.61, 2.24, -762.03, 62, 0, 1, 0),
    "haishan": (236.12, -793.36, 221.28, 1.724, -792.24, 61, 0, 2, 1),
    "mingde": (154.411, -493.457, 147.952, 2.61, -543.757, 60, 0, 1, 0),
    "cultural": (149.51, -349.147, 176.73, 11.52, -355.891, 54, 0, 1, 1),
    "museum": (159.65, -41.54, 181, 7.91, -41.32, 59, 0, 1, 1),
    "wing": (75.58, 34.909, 69.289, 3.08, 34.909, 54, 1, 2, 1),
    "main": (-4.05, 69, -1.86, 9.6, 19, 56, 0, 3, 1),
    "bochuan": (5.612, 264.3, 4.201, 9.219, 230.158, 51, 0, 1, 1),
    "stadium": (194.95, 214.36, 190.59, 1.43, 221.31, 48, 2, 2, 1),
    "east": (453.47, 147.035, 435.476, 2.52, 147.47, 58, 0, 1, 0),
    "westgate": (-102.229, 122.016, -111.728, 1.925, 124.493, 63, 0, 2, 1),
    "haiyu": (-49.62, -183.1, -44.51, 2.09, -169.32, 53, 0, 2, 1),
    "second": (-168.11, -148.69, -158.59, 3.7, -156.65, 57, 0, 0, 1),
    "magnolia": (-296.11, -441.768, -295.278, 1.232, -437.17, 56, 0, 0, 1),
    "xiuqi": (-317.484, -330.389, -322.94, 2.254, -327.993, 57, 0, 1, 1),
    "boardwalk": (-386.4, -294.2, -399.2, 3.65, -364.6, 55, 0, 2, 1),
    "hillside": (-411.651, -339.005, -443.22, 2.46, -326.93, 52, 0, 2, 0),
    "stair": (-424.96, 144.86, -432.232, 2.47, 144.644, 62, 0, 1, 1),
    "dorm13": (-601.764, 65.174, -602.37, 2.46, 58.083, 61, 0, 1, 1),
    "lingxi": (-875.537, -446.315, -925.783, 10.11, -470.344, 46, 0, 1, 1),
    "bend": (-1116.549, -557.973, -1073.893, 1.96, -558.426, 56, 0, 1, 0),
    "tennis": (-1109.029, -403.914, -1123.678, 2.43, -385.931, 65, 0, 1, 1),
    "zhifang": (-1020.894, -194.893, -1032.374, 2.06, -187.563, 54, 2, 3, 0),
}

CAPTURE = """([x,z,u,v,w,f,time,season,q])=>{
  const c=window.check, offset=c.floorAt(x,z)-c.terrain(x,z);
  const ray=[x,offset+1.64,z,u,offset+v,w,f];
  const stats=c.inspect(ray,time,season,q,17.25);
  const gl=c.renderer.getContext();
  if (gl.isContextLost()||gl.getError()||!stats.tri) throw Error('Invalid frame '+ray);
  return [{ray,time,season,q,...stats},gl.canvas.toDataURL('image/jpeg',.94).split(',')[1]];
}"""


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--view", action="append", choices=SHOTS)
    cli.add_argument("--quality", type=int, choices=(0, 1, 2))
    cli.add_argument("--out", type=Path, required=True)
    args = cli.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    records, errors = {}, []
    with TemporaryDirectory() as folder, view.sync_playwright() as pw:
        doc = build.build(True, Path(folder) / "walk.html")
        browser = view.launch(pw, "soft")
        server, url = view.local_preview(doc)
        try:
            page = browser.new_page(viewport={"width": 800, "height": 450})
            page.on("pageerror", lambda err: errors.append(str(err)))
            page.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            page.goto(url, wait_until="commit", timeout=120000)
            page.wait_for_function("window.ready || window.error", timeout=300000)
            assert not page.evaluate("window.error"), page.evaluate("window.error")
            for key in args.view or SHOTS:
                shot = list(SHOTS[key])
                if args.quality is not None:
                    shot[-1] = args.quality
                row, jpeg = page.evaluate(CAPTURE, shot)
                assert not errors, errors
                (args.out / f"{key}.jpg").write_bytes(base64.b64decode(jpeg))
                records[key] = row
                print(key, row["calls"], row["tri"], "free" if row["free"] else "blocked", flush=True)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
    (args.out / "views.json").write_text(json.dumps(records, indent=2), encoding="utf8")
    assert all(row["free"] for row in records.values()), [k for k, r in records.items() if not r["free"]]


if __name__ == "__main__":
    main()
