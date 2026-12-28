"""Walk onto real covers in an unmodified offline build, using separate v2 saves.

python -B tests/hd10_secrets_browser.py game.html --channel msedge --all --views --out captures
"""
import argparse
import json
import math
from pathlib import Path

from playwright.sync_api import sync_playwright


def run(options):
    if options.out:
        options.out.mkdir(parents=True, exist_ok=True)
    # Entry after the film, then map stops facing the normal directions.
    # No world probe, clock override, patched source or pre-awarded trigger.
    cases = [
        ('arrival', -85.34648, 156.42108, 1.395, 'w', 3, 1, True),
        ('west', -109, 163, math.atan2(21, 4.5), 'w', 1, 0, False),
        ('main', -4.05, 69, math.atan2(2.15, 50), 'a', 1, 1, True),
        ('lab', -80.759, -216.18, math.pi, 'w', 3, 1, True),
        ('dorm13', -602.139, 62.23, -.133811, 'w', 2, 1, True),
        ('ginkgo', -359.919, -84.78, -.10984, 'w', 2, 1, True),
        ('shuyang', 11.307, 148.15, 0, 'w', 1, 1, True),
    ]
    shots = {
        'dut': (-.19, 63.16, .043, -.79, 3),
        'snow-cat': (-90.97, -219.7, .017, -.84, 3),
        'paper-boat': (-335.04, -233.15, .14, -.49, 1),
        'ginkgo-wings': (-356.81, -78.44, -.11, -.23, 2),
    }
    routes = cases if options.all else cases[:1]
    if options.views:
        routes = routes + [(name, x, z, yaw, '', season, 1, False)
                          for name, (x, z, yaw, _, season) in shots.items()]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=options.channel, headless=True,
            args=['--disable-background-networking', '--disable-component-update'])
        for name, x, z, yaw, key, season, quality, third in routes:
            errors = []
            page = browser.new_page(viewport={'width': 1024, 'height': 626})
            page.set_default_timeout(150_000)
            save = dict(version=2, name='雪迹', arrived=True, enrolled=True, opened=True,
                        season=season, period=0, quality=quality, third=third, still=False,
                        autoQuality=False, showTips=False, showLandmarks=False, audio=False,
                        pace=4.9 if name in ('arrival', 'west') else 2.4,
                        immersive=not key,
                        last=dict(x=x, z=z, yaw=yaw, pitch=-.54 if key else shots[name][3]))
            page.add_init_script("localStorage.setItem('dut.lingshui.walk.2',JSON.stringify(" +
                                 json.dumps(save) + "));")
            page.route('**/*', lambda r: r.continue_() if
                       r.request.url.startswith(('file:', 'blob:', 'data:')) else r.abort())
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.on('console', lambda msg: errors.append(msg.text[:400])
                    if msg.type == 'error' or 'INVALID_' in msg.text else None)
            page.goto(options.game.resolve().as_uri())
            page.wait_for_function('window.gameStarted || !fatal.hidden')
            assert page.locator('#fatal').is_hidden(), errors
            page.locator('#fastStart').click()
            page.wait_for_function('!fatal.hidden || (!hud.hidden && preparing.hidden && '
                                   'view.dataset.stage==="校园漫游")')
            assert not errors and page.locator('#fatal').is_hidden(), errors
            notice = page.locator('#messages .cover-luck')
            assert notice.count() == 0, 'a save should never trigger by itself'
            if not key:
                # Check the live frame and leave captures for visual inspection.
                # No scene graph access or injected rendering hooks.
                page.wait_for_timeout(4800)
                if name == 'ginkgo-wings':
                    page.keyboard.down('w')
                    page.wait_for_timeout(1150)
                    page.keyboard.up('w')
                    page.wait_for_timeout(170)
                if options.out:
                    page.screenshot(path=options.out / (name + '.png'))
                assert page.evaluate('view.getContext("webgl2").getError()') == 0
                assert not errors and page.locator('#fatal').is_hidden(), errors
                print('FRAME', name, 'WebGL OK', flush=True)
                page.close()
                continue
            page.keyboard.down(key)
            try:
                notice.wait_for(state='attached', timeout=45_000)
            finally:
                page.keyboard.up(key)
            assert notice.count() == 1 and '东北人不能踩井盖！' in notice.inner_text()
            page.locator('#messages .cover-luck.second').wait_for(timeout=6000)
            if options.out:
                page.screenshot(path=options.out / (name + '.png'))
            notice.wait_for(state='detached', timeout=18_000)
            assert page.evaluate('view.getContext("webgl2").getError()') == 0
            assert not errors and page.locator('#fatal').is_hidden(), errors
            print('PASS', name, key.upper(), 'two beats, notice cleared, WebGL OK', flush=True)
            page.close()
        browser.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('game', type=Path)
    parser.add_argument('--channel', default='msedge')
    parser.add_argument('--out', type=Path)
    parser.add_argument('--all', action='store_true')
    parser.add_argument('--views', action='store_true')
    run(parser.parse_args())
