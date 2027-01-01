"""Test Gen through registration, the in-world bicycle and a real save reload.

python -B tools/build.py
python -B tests/gentian_browser.py --soft --output review/gen
"""

import argparse
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import view


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--soft", action="store_true")
    args = parser.parse_args()
    if args.output:
        args.output.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = view.launch(pw, "soft" if args.soft else "native")
        server, url = view.local_preview(ROOT / "云游大工/云游大工.html")
        try:
            page = browser.new_page(viewport={"width": 940, "height": 520}, has_touch=True, is_mobile=True)
            page.set_default_timeout(180000)
            errors = []
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            page.on("console", lambda msg: errors.append(msg.text[:420]) if msg.type == "error" else None)

            def shot(name):
                if args.output:
                    page.wait_for_timeout(650)
                    page.screenshot(path=args.output / (name + ".png"))
                assert not errors, errors
                assert page.locator("#fatal").is_hidden()
                print(name, flush=True)

            def option(key):
                page.locator(f'#atelier [data-val="{key}"]').tap()

            def save():
                return page.evaluate("JSON.parse(localStorage.getItem('dut.lingshui.walk.2'))")

            def in_game():
                page.wait_for_selector("#hud:not([hidden]) #minimap")
                page.wait_for_selector("#preparing", state="hidden")
                # The location text is present but hidden in the touch HUD.
                page.wait_for_selector("#hud #loc:not(:empty)", state="attached")

            page.goto(url + "?lite=1", wait_until="domcontentloaded")
            page.wait_for_function("window.gameStarted || !fatal.hidden")
            page.locator("#fastStart").tap()
            page.fill("#nick", "小蓝")
            option("gen")
            page.wait_for_selector("#previewBody")
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_selector("#rotatePhone[open]")
            page.set_viewport_size({"width": 740, "height": 360})
            page.wait_for_selector("#rotatePhone", state="hidden")
            option("angle0")
            shot("01-mobile")
            layout = page.locator("#lookPages").evaluate("""p=>({
                content:p.scrollHeight,visible:p.clientHeight,
                clipped:[...p.querySelectorAll('#genActions button')].some(b=>b.scrollWidth>b.clientWidth+1)
            })""")
            assert not layout["clipped"] and layout["content"] <= layout["visible"] + 1, layout
            page.set_viewport_size({"width": 940, "height": 520})
            for key in [
                "angle1",
                "angle2",
                "angle3",
                "pose1",
                "pose2",
                "pose3",
                "tab1",
                "expression1",
                "expression2",
                "expression3",
                "turnFace1",
            ]:
                option(key)
                assert page.locator(f'#atelier [data-val="{key}"]').get_attribute("aria-pressed") == "true"
                if key in ("angle1", "pose1", "pose2", "tab1", "turnFace1"):
                    shot(key)
            option("tab2")
            page.locator("#heightDial").wait_for()
            before = int(page.locator("#heightDial").input_value())
            option("taller")
            assert int(page.locator("#heightDial").input_value()) == before + 5
            option("tab0")
            option("p1")
            assert page.locator("#genActions").is_hidden()
            option("gen")
            page.locator('#atelier [data-act="saveLook"]').tap()
            page.wait_for_function("JSON.parse(localStorage.getItem('dut.lingshui.walk.2')).arrived")
            in_game()
            first = save()
            assert first["third"] and first["color"] == 14 and first["extra"] == 0
            assert (first["look"] & ~(7 << 10)) == (
                2 | (5 << 4) | (2 << 7) | (5 << 13) | (1 << 16) | (1 << 18) | (7 << 20)
            )
            shot("02-entered")
            page.keyboard.down("w")
            page.wait_for_timeout(1650)
            shot("03-walk")
            page.keyboard.up("w")
            page.keyboard.press("b")
            page.wait_for_selector("#hud.isRiding")
            page.keyboard.down("w")
            page.wait_for_function("Number(document.getElementById('bikeSpeed')?.textContent)>0")
            shot("04-bike")
            page.keyboard.up("w")
            assert save()["rides"] >= 1
            page.reload(wait_until="domcontentloaded")
            page.wait_for_selector('#fastStart:has-text("继续漫游")')
            page.locator("#fastStart").tap()
            in_game()
            restored = save()
            assert all(restored[k] == first[k] for k in ["look", "extra", "color", "third"])
            shot("05-resumed")
            print("PASS Gen touch controls, poses, expressions, height, riding and saved appearance")
        except Exception:
            if args.output:
                page.screenshot(path=args.output / "error.png")
            raise
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    main()
