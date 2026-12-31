"""Replay slow turns and rapid reversals past the Fifth Dining Hall.

python -B tests/lake_windows.py
python -B tests/lake_windows.py --scene --view cover --out review/lake-pan
python -B tests/lake_windows.py --still-water --view cover --out review/held-pan

The default isolates depth ordering in both projections. --scene exports
unmodified full WebGL frames and per-pane readings. Reflected regions include
water motion, so their brightness is reported separately from the facade.
--still-water isolates the water pass with the waves and clock held fixed.
"""
import argparse
import base64
import json
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tools"))
import build, view

LAKE = next(v for v in build.viewpoints() if v["id"] == "lake")
VIEWS = {
    "cover": LAKE["camera"],
    "walk": [-322.4, 1.665, -360.8, -469, 9, -340, 62],
    "near": [-386.31, 2.34, -294.52, -464, 11, -319, 52],
    "approach": [-329.4, 1.62, -286.7, -464, 11, -319, 54],
}
SWEEP = [0, .035, .07, .105, .14, .175, .21, .245, .28, 2.2, 4.9, 1.5, -2.1, -5.2, -2.1, 1.5, 4.9, 2.2, 0]


def report(rows, key, full):
    # Do not dilute reflection changes by counting repeats of the same
    # 15 Hz texture during a 30 Hz pan.
    samples = [r[key] for r in rows if not full or key != "reflection" or r["refreshed"]]
    if full:
        ds = sorted(abs(a-b) for p, q in zip(samples, samples[1:])
                    for a, b in zip(p, q) if a is not None and b is not None)
        assert ds, "No visible panes"
        return dict(n=len(ds), mean=round(sum(ds)/len(ds), 2), p95=round(ds[int(len(ds)*.95)], 2),
                    jumps=sum(d > 20 for d in ds), peak=round(max(ds), 2))
    count = sum(v["glass"] for v in samples)
    assert count > 50*len(rows), "No glass in the reference"
    loss = sum(v["loss"]+v["extra"] for v in samples)/count
    worst = max((v["loss"]+v["extra"])/max(v["glass"], 1) for v in samples)
    cafe = sum(v["cafe"] for v in samples)
    cafe_error = sum(v["cafeError"] for v in samples) / max(1, cafe)
    return dict(error=round(loss, 5), worst=round(worst, 5),
                cafe=round(cafe), cafe_error=round(cafe_error, 5),
                missing=round(sum(v["missing"] for v in samples)/len(samples), 2))


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--scene", action="store_true")
    mode.add_argument("--still-water", action="store_true")
    cli.add_argument("--view", choices=VIEWS)
    cli.add_argument("--out", type=Path)
    cli.add_argument("--period", type=int, choices=range(4), default=LAKE["time"])
    cli.add_argument("--quality", type=int, choices=range(3), default=1)
    cli.add_argument("--device", choices=("soft", "native"), default="soft")
    args = cli.parse_args()
    if args.still_water and not args.quality:
        cli.error("--still-water needs a quality level with real-time reflections")
    scene = args.scene or args.still_water
    angles = SWEEP[::2] if args.still_water and args.quality == 1 else SWEEP
    if args.out:
        args.out.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as tmp, view.sync_playwright() as pw:
        file = Path(tmp)/"window.html"
        old = build.code
        hook = old("inspect").split("window.onload=")[0]+Path(__file__).with_suffix(".js").read_text()
        with patch.object(build, "code", lambda key: hook if key == "inspect" else old(key)):
            build.build(True, file)
        browser = view.launch(pw, args.device)
        server, url = view.local_preview(file)
        try:
            pg = browser.new_page(viewport=dict(width=1152, height=648))
            errors = []
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append(m.text[:1600]) if m.type == "error" else None)
            pg.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            pg.goto(url, timeout=120000)
            info = pg.evaluate("a=>lakeWindowTest(...a)", [scene, args.quality, args.still_water])
            print("Depth bits", info["depth"], "frame", info["W"], info["H"], flush=True)
            if scene:
                assert info["marks"], "No assembled lakeside windows"
                print("Tracking", len(info["marks"]), "lakeside windows", flush=True)
            for key, pose in VIEWS.items():
                if args.view and args.view != key:
                    continue
                rows = []
                for i, delta in enumerate(angles):
                    row, png = pg.evaluate("a=>panLake(a)", [pose, delta, i, args.period])
                    assert not errors, errors
                    rows.append(row)
                    if args.out and png:
                        (args.out / f"{key}-{i:02}.png").write_bytes(base64.b64decode(png))
                    if scene:
                        print(key, i+1, "/", len(angles), "yaw", delta, flush=True)
                if args.out:
                    (args.out / f"{key}.json").write_text(json.dumps(
                        dict(info=info, pose=pose, frames=rows), indent=2))
                if scene and args.quality and key in ("cover", "walk"):
                    missing = [i for i, r in enumerate(rows) if "reflection" not in r]
                    assert not missing, ("Missing mirror at frames", missing)
                    assert sum(r["refreshed"] for r in rows) >= 2, "Frozen mirror"
                for channel in ("main", "reflection", "water"):
                    if not all(channel in row for row in rows):
                        continue
                    result = report(rows, channel, scene)
                    print(key, channel, result, flush=True)
                    if not scene:
                        assert result["error"] < .018 and result["worst"] < .05, result
                        # Keep the shop in view. The old full-width backplate
                        # hid over a quarter of these panes from the east bank.
                        assert result["cafe"] > 12 * len(rows) and result["cafe_error"] < .01, result
                    elif key == "cover" and channel == "main" and args.quality == 1 and args.period == 2:
                        # A lost lit pane used to change by more than 100
                        # display levels. Allow small subpixel variations.
                        assert result["peak"] < 50 and result["jumps"] < .01*result["n"], result
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
