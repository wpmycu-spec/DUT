"""Check all four guests, then cycle and reload as the requested rider."""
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
    riders = {"gentian": (14, 0x58000A), "reen": (5, 0x58080B), "midolan": (6, 0x581009), "glm": (7, 0x58000C)}
    parser.add_argument("--rider", choices=riders, default="gentian")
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
            page.wait_for_function("""[...document.querySelectorAll('#castList img')]
                .filter(i=>i.complete&&i.naturalWidth>0).length===13""")
            order = page.locator("#castList button").evaluate_all("buttons=>buttons.map(b=>b.dataset.val)")
            assert len(order) == 13 and order[:4] == ["midolan", "gentian", "reen", "glm"], order
            option("gentian")
            page.wait_for_selector("#previewBody")
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_selector("#rotatePhone[open]")
            page.set_viewport_size({"width": 740, "height": 360})
            page.wait_for_selector("#rotatePhone", state="hidden")

            def fits():
                layout = page.locator("#lookPages").evaluate("""p=>({
                  content:p.scrollHeight,visible:p.clientHeight,width:p.scrollWidth,view:p.clientWidth,
                  clipped:[...p.querySelectorAll('button')].filter(b=>b.offsetHeight&&
                     b.scrollWidth>b.clientWidth+1).map(b=>b.textContent)
                })""")
                assert not layout["clipped"] and layout["content"] <= layout["visible"] + 1, layout
                assert layout["width"] <= layout["view"] + 1, layout

            fits()
            shot("01-mobile")
            option("tab1")
            fits()
            option("tab2")
            fits()
            option("tab0")
            page.set_viewport_size({"width": 940, "height": 520})
            fits()
            for key in ["midolan", "reen", "gentian", "glm"]:
                option(key)
                assert page.locator(f'#castList [data-val="{key}"]').get_attribute("aria-pressed") == "true"
                page.wait_for_selector("#previewBody")
                option("tab1")
                fits()
                expressions = ["look", "closed", "wink", "open"] if key != "glm" else [
                    "auto", "soft", "look-l", "look-r", "closed", "wink-l", "wink-r", "happy", "smile", "open"]
                for expr in expressions:
                    option(expr)
                    assert page.locator(f'#castExpression [data-val="{expr}"]').get_attribute("aria-pressed") == "true"
                for value in ["0.5", "1", "2", "3", "0"]:
                    page.locator(f'#atelier [data-act="angle"][data-val="{value}"]').tap()
                shot(key + "-face")
                before = int(page.locator("#heightDial").input_value())
                option("taller")
                assert int(page.locator("#heightDial").input_value()) == before + 5
                option("tab2")
                extra = ["heart", "eyes", "tails", "turn", "arrival"] if key == "glm" else []
                for move in extra + ["walk", "run", "bike"]:
                    option(move)
                    page.wait_for_selector(f'#studioMoves [data-val="{move}"].chosen')
                shot(key + "-bike")
                option("tab0")
                assert page.locator("#nick").input_value() == "小蓝"
            option("reen")
            option("tab1")
            assert int(page.locator("#heightDial").input_value()) == 155
            option("tab0")
            option(args.rider)
            page.locator('#atelier [data-act="saveLook"]').tap()
            page.wait_for_function("JSON.parse(localStorage.getItem('dut.lingshui.walk.2')).arrived")
            in_game()
            first = save()
            color, look = riders[args.rider]
            assert first["third"] and first["color"] == color and first["extra"] == 0
            assert first["character"] == args.rider and first["look"] == look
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
            assert all(restored[k] == first[k] for k in ["look", "extra", "color", "third", "character"])
            shot("05-resumed")
            print("PASS all four guest previews, touch layout, poses, expressions, height,",
                  args.rider, "riding and saved appearance")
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
