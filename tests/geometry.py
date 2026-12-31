"""Inspect collision geometry in a private build. No frames need rendering.

Run python -B tests/geometry.py [--json PATH] [--all] [--strict].
Uses the project's dev build and Chromium launcher. Starts only a loopback preview.
"""
from __future__ import annotations

import argparse
from collections import Counter
import hashlib
import json
import math
from pathlib import Path
import sys
import tempfile

TESTS = Path(__file__).resolve().parent
ROOT = TESTS.parent
sys.path.insert(0, str(ROOT / "tools"))
import build
import view
from playwright.sync_api import sync_playwright


def instrument(html, cpu):
    # Name the concatenated modules in our private build only. Stack locations
    # let us tell a misplaced bench from an entire building or a bridge support.
    read = build.code
    def marked(name):
        source = read(name)
        if cpu and name == "shading":
            # Only resize and texture limits are needed before the first frame.
            # Keep every model builder, spatial index and physics function intact.
            line = next((s for s in source.splitlines() if s.startswith("const renderer=new T.WebGLRenderer(")), "")
            if not line:
                raise RuntimeError("Renderer changed. Run without --cpu and check shading.js.")
            source = source.replace(line, "const renderer={capabilities:{maxTextureSize:8192,"
                                         "getMaxAnisotropy:()=>16},setSize(){},setPixelRatio(){}};", 1)
        return "\n//__GEOMETRY_SOURCE " + name + "\n" + source
    try:
        build.code = marked
        build.build(True, dest=html)
    finally:
        build.code = read
    src = html.read_text(encoding="utf-8")
    offsets = [[i + 1, line.split(" ")[1]] for i, line in enumerate(src.split("\n"), 1)
               if line.startswith("//__GEOMETRY_SOURCE ")]
    js = (TESTS / "geometry.js").read_text(encoding="utf-8")
    probe = js.replace("/*GEOMETRY_OFFSETS*/[]", json.dumps(offsets))
    if "window.onload=()=>initWorld" not in src:
        raise RuntimeError("The inspector entry point changed. Check src/inspect.js.")
    src = src.replace("window.onload=()=>initWorld", probe + "\nwindow.onload=()=>initWorld", 1)
    html.write_text(src, encoding="utf-8")
    return hashlib.sha256(html.read_bytes()).hexdigest()


def run(args):
    with tempfile.TemporaryDirectory(dir=TESTS, prefix="geometry-") as folder:
        html = Path(folder) / "geometry.html"
        digest = instrument(html, args.cpu)
        with sync_playwright() as pw:
            browser = view.launch(pw, "soft")
            server, url = view.local_preview(html)
            try:
                page = browser.new_page(viewport={"width": 800, "height": 520})
                page.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
                page.on("pageerror", lambda error: print("Scene error:", error, flush=True))
                page.goto(url, wait_until="load", timeout=120000)
                page.wait_for_function("window.ready || window.error", timeout=120000)
                error = page.evaluate("window.error")
                if error:
                    raise RuntimeError(error)
                report = page.evaluate("opts=>window.geometryAudit(opts)", {
                    "radius": args.radius, "climb": args.climb, "step": args.step,
                    "ids": args.road, "points": args.point, "paths": not args.no_paths,
                    "paint": args.paint,
                })
                report["scene"]["build"] = digest
                report["scene"]["webgl"] = not args.cpu
                return report
            finally:
                browser.close()
                server.shutdown()
                server.server_close()


def print_report(report, verbose):
    print("Scene", report["scene"])
    print("Outdoor sign issues:", len(report["signIssues"]))
    for issue in report["signIssues"]:
        print("  ", issue)
    for key in ("destinations", "portals", "cats", "spawns", "points"):
        group = report[key]
        bad = [p for p in group if not p["free"] or not p["exits"]]
        print(f"{key}: {len(group)}, blocked or stuck: {len(bad)}")
        for p in group if verbose or key == "points" else bad:
            print("  ", p)
    for key in ("paths", "bridgeCrossings"):
        if key == "paths" and not report["scene"]["walkSearch"]:
            print("paths: skipped")
            continue
        group = report[key]
        bad = [p for p in group if not p["ok"]]
        print(f"{key}: {len(group)}, not confirmed: {len(bad)}")
        for p in group if verbose else bad:
            print("  ", p)
    print("Roads are clipped to the campus and Beishan extension. Off-site stretches skipped.")
    groups = ("main", "street", "walk", "steps", "perimeter", "addedStreet", "addedWalk", "paint")
    for category in groups:
        roads = [r for r in report["roads"] if r["group"] == category]
        if not roads:
            continue
        print(f"{category}: {len(roads)} roads, " +
              ", ".join("%s %.2f m" % (k, sum(r[k] for r in roads))
                        for k in ("length", "blocked", "full")) +
              f", {sum(len(r['jumps']) for r in roads)} height discontinuities")
        for rd in roads:
            if not verbose and (category in ("addedStreet", "addedWalk", "perimeter", "paint") or
                                not (rd["blocked"] or rd["jumps"] or rd["steep"])):
                continue
            print(" ", rd["id"], rd["name"], "peak 5 m grade", rd["grade"], "%", rd.get("maxAt"),
                  "center blocked", rd["blocked"], "m, full width", rd["full"], "m")
            for ev in rd["runs"]:
                print(f"    blocked {ev['len']} m, full {ev['full']} m", ev["p"], ev["why"],
                      "sample offsets", ev["lanes"])
            for ev in rd["jumps"][:8]:
                print("    jump", ev)
            for ev in rd["steep"][:5]:
                print("    slope", ev)
    hits = Counter(run["kind"] for road in report["roads"] for run in road["runs"])
    print("Obstacle group counts", dict(hits))
    for lane in report["traffic"]:
        if verbose or lane["runs"]:
            print("  traffic", lane)
    if report["missing"]:
        print("No on-campus route for IDs", report["missing"])


def pair(v):
    parts = v.split(",")
    if len(parts) != 2:
        raise argparse.ArgumentTypeError("Use --point=-123,456")
    point = [float(x) for x in parts]
    if not all(map(math.isfinite, point)):
        raise argparse.ArgumentTypeError("Coordinates must be finite")
    return point


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--json", type=Path, help="Write the full audit report")
    ap.add_argument("--all", action="store_true", help="Include all stops and manually added connectors in stdout")
    ap.add_argument("--strict", action="store_true", help="Fail on misplaced signs, stuck points, failed visits, bridge or road cuts")
    ap.add_argument("--paint", action="store_true", help="Separately inspect extra drawn paths and paving strips")
    ap.add_argument("--no-paths", action="store_true", help="Skip the local walking search")
    ap.add_argument("--cpu", action="store_true", help="Build collision geometry without allocating a WebGL renderer")
    ap.add_argument("--radius", default=.32, type=float, help="Collision radius (metres)")
    ap.add_argument("--climb", default=.29, type=float, help="Maximum single upward step (metres)")
    ap.add_argument("--step", default=.12, type=float, help="Maximum probe spacing in metres")
    ap.add_argument("--road", type=int, action="append", default=[], help="Limit the centerline pass to these road IDs")
    ap.add_argument("--point", type=pair, action="append", default=[], help="Also inspect a point in X,Z metres")
    args = ap.parse_args()
    if not (.01 <= args.step <= .5 and .01 <= args.radius <= 1.4 and .01 <= args.climb <= 2):
        ap.error("Check project-unit probe spacing, collision radius and climb height")
    report = run(args)
    if args.json:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print_report(report, args.all)
    if args.strict:
        stuck = any(not p["free"] or not p["exits"]
                    for k in ("destinations", "portals", "spawns", "cats", "points") for p in report[k])
        failed = any(not p["ok"] for k in ("paths", "bridgeCrossings") for p in report[k])
        cut = any(r["full"] or r["jumps"] for r in report["roads"]
                  if r["group"] in ("main", "street", "walk", "steps", "addedStreet", "addedWalk"))
        if stuck or failed or cut or report["missing"] or report["signIssues"]:
            sys.exit(1)


if __name__ == "__main__":
    main()
