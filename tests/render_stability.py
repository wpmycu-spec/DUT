"""Replay short camera reversals along eight campus walks.

Use --webgl to compare the shadow and mirror passes with Three's unfiltered
scene at the same instant, --desktop to test a wide, non-touch viewport.
No JS test hooks are present in the release.
"""
import argparse
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

import performance


def run(path, webgl, desktop):
    performance.instrument(path, webgl)
    html = path.read_text(encoding="utf-8")
    probe = Path(__file__).with_suffix(".js").read_text(encoding="utf-8")
    hook = "window.onload=()=>initWorld"
    assert html.count(hook) == 1
    path.write_text(html.replace(hook, probe + "\n" + hook), encoding="utf-8")
    with sync_playwright() as pw:
        browser = performance.view.launch(pw, "soft" if webgl else "cpu")
        server, url = performance.view.local_preview(path)
        errors = []
        try:
            viewport = {"width": 1366, "height": 768} if desktop else {"width": 844, "height": 390}
            page = browser.new_page(viewport=viewport, has_touch=not desktop)

            def report(error):
                errors.append(str(error))
                print(errors[-1], flush=True)

            page.on("pageerror", report)
            page.on("console", lambda m: report(m.text[:500]) if m.type == "error" else None)
            page.route("**/*", lambda r: r.continue_() if r.request.url == url else r.abort())
            if webgl:
                # Isolate culling from nondeterministic MSAA sample resolve.
                page.add_init_script("""localStorage.setItem("dut.lingshui.device.1",'{"aa":false}')""")
            page.goto(url, timeout=120000)
            page.wait_for_function("window.ready || window.error", timeout=240000)
            assert not page.evaluate("window.error"), page.evaluate("window.error")
            print("Ready", viewport, flush=True)
            for tier in (0, 1, 2, "eco"):
                stats = page.evaluate("tier => checkBands(tier)", tier)
                assert stats["raw"] > 0 and stats["stable"] == 0, stats
                print("PASS distance bands", tier, stats, flush=True)
            for rate in (30, 60):
                scans = page.evaluate("fps => checkWalk(fps)", rate)
                assert scans["raw"] == 2 * rate and 0 < scans["stable"] < rate, scans
                print("PASS walking distance scans", rate, scans, flush=True)
            reversal = page.evaluate("checkReversal()")
            assert reversal["raw"] == [1,2,1,2,1,2,2,1], reversal
            assert reversal["stable"] == [1,1,1,1,1,1,2,1], reversal
            print("PASS lamp detail reversal and final release", reversal, flush=True)
            sizes = page.evaluate("checkMirrorSize()")
            width = 640 if desktop else 384
            assert sizes == [[width, 384], [640, 384], [width, 384], [960, 600], [width, 384]], sizes
            print("PASS mirror rotation and quality changes", sizes, flush=True)
            if webgl:
                print("Driver", page.evaluate("campusProfile.initGL()"), flush=True)
                print("PASS staged ground crossings", page.evaluate("checkPlanCrossings()"), flush=True)
                assert not page.evaluate("window.check.renderer.getContext().getContextAttributes().antialias")
                # A distant roof crosses the second column at this aspect.
                # This exact viewport used to lose that sample when trimming.
                page.set_viewport_size({"width": 368, "height": 208})
                edge = page.evaluate("""() => {
                    campusProfile.place('west', 1, 0, 1, false);
                    campusProfile.draw(true);
                    campusProfile.draw();
                    return campusProfile.compareSight();
                }""")
                assert edge["pixels"] == 368 * 208 and not edge["diff"], edge
                print("PASS clipped roof by the west entrance", edge, flush=True)
                glows = page.evaluate("checkGlowPass()")
                assert glows["lit"] > 0 and glows["submitted"] < glows["full"] and not glows["diff"], glows
                print("PASS glow pixels and index changes", glows, flush=True)
                for key, tier in (("west", 0), ("lake", 1), ("lake2", 2)):
                    page.set_viewport_size({"width": 384, "height": 216} if not desktop else
                                           {"width": 352, "height": 198})
                    data = page.evaluate("([k,q]) => checkAuxiliary(k,q)", [key, tier])
                    print("Auxiliary passes", key, tier, data, flush=True)
                    assert data["draws"] < data["original"] and not data["diff"], data
                    assert data["mirror"] == (tier != 0), data
            else:
                spans = page.evaluate("checkViewCycle()")
                assert spans == [224, 224, 463.2, 224, 96], spans
                print("PASS mirrored distance bands and height-aware shadows", spans, flush=True)
                passes = page.evaluate("checkAuxBudget()")
                for name in ("solids", "canopy", "mirror"):
                    data = passes[name]
                    assert 0 < data["dropped"] < data["total"], data
                    assert 0 < data["droppedTri"] < data["tri"], data
                    if name == "mirror":
                        assert 0 < data["drawn"] < data["pixels"], data
                    print("PASS static pass budget", name, data, flush=True)
            print("PASS first visible entity poses", page.evaluate("checkEntityPoses()"), flush=True)
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--webgl", action="store_true")
    parser.add_argument("--desktop", action="store_true")
    args = parser.parse_args()
    with TemporaryDirectory() as directory:
        run(Path(directory) / "stability.html", args.webgl, args.desktop)
