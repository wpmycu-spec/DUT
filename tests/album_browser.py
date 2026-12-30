"""Build and exercise the offline atlas in an isolated Chromium session.

The quick check reuses existing project screenshots. Pass --exports review
to compare actual game exports in review/wide and review/tall. Use --pdf
to also check the A4 edition on a computer with Chinese fonts.
"""
import argparse
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import build, sync_playwright, view
import season_album


def fixtures(root, places):
    images = ['lingshui/arrival.jpg', 'lingshui/bike.jpg', 'lingshui/cat.jpg', 'images/hd10-entry.jpg']
    for i, side in enumerate(('wide', 'tall')):
        (root / side).mkdir()
        for j, row in enumerate(places):
            for k, style in enumerate(('cover', 'clean')):
                path = build.root / 'docs' / images[(2*i + j + k) % len(images)]
                (root / side / f'{row["id"]}-{style}.jpg').write_bytes(path.read_bytes())


def check(page, root, places, actual):
    def ready():
        page.evaluate('Promise.all([...document.images].map(img=>img.decode()))')

    ready()
    assert page.title().startswith('取景地图鉴')
    assert page.locator('#strip .thumb').count() == len(places)
    assert page.locator('#place').inner_text() == '凌水湖畔'
    for w, h in [(320, 568), (390, 844), (568, 320), (844, 390), (768, 1024), (1440, 900)]:
        page.set_viewport_size({'width': w, 'height': h})
        side = 'wide' if w > h else 'tall'
        page.locator(f'[data-side={side}]').click()
        page.locator('.thumb').last.evaluate('b=>b.click()')
        ready()
        assert page.evaluate("""()=>{
          const items = document.querySelectorAll('header button,#save,#picture,#prev,#next,.bottom,#tip');
          return document.body.scrollWidth <= innerWidth && [...items].every(e=>{
            const r=e.getBoundingClientRect();
            return !r.width || (r.left>=-.5 && r.right<=innerWidth+.5 && r.top>=-.5 &&
              r.bottom<=innerHeight+.5 && e.scrollWidth<=e.clientWidth+1)
          })
        }"""), (w, h)
    page.locator('#picture').click()
    assert page.locator('body.focus').count()
    page.keyboard.press('Escape')
    assert not page.locator('body.focus').count()
    page.locator('#info').click()
    assert page.locator('#note').is_visible()
    page.keyboard.press('Escape')
    names = set()
    for side in ('wide', 'tall'):
        page.locator(f'[data-side={side}]').click()
        for style in ('clean', 'cover'):
            page.locator(f'[data-look={style}]').click()
            page.locator('.thumb').first.click()
            for row in places:
                ready()
                assert page.locator('#place').inner_text() == row['title']
                assert page.locator('#tip').inner_text() == row['portraitTip' if side == 'tall' else 'tip']
                name = page.locator('#save').get_attribute('download')
                assert name not in names and row['title'] in name, name
                names.add(name)
                source = (root / side / f'{row["id"]}-{style}.jpg').read_bytes()
                w, h, digest = page.locator('#picture').evaluate("""async img=>{
                  const data=await (await fetch(img.src)).arrayBuffer();
                  const bits=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
                  return [img.naturalWidth,img.naturalHeight,[...bits].map(b=>b.toString(16).padStart(2,'0')).join('')]
                }""")
                assert digest == sha256(source).hexdigest(), name
                if actual:
                    assert abs(w / h - (16 / 9 if side == 'wide' else 3 / 4)) < .002, (name, w, h)
                if row['id'] == 'fountain':
                    with page.expect_download() as event:
                        page.locator('#save').click()
                    assert event.value.suggested_filename == name
                    assert event.value.path().read_bytes() == source
                page.keyboard.press('ArrowRight')
    print('PASS', len(names), 'photos, four downloads, layout, captions and offline controls')


def run(args):
    with TemporaryDirectory() as folder:
        work = Path(folder)
        root = args.exports or work
        places = build.viewpoints()
        if not args.exports:
            fixtures(root, places)
        dest = work / 'album.html'
        pdf = work / 'album.pdf' if args.pdf else None
        season_album.album(root / 'wide', root / 'tall', dest, pdf)
        if pdf:
            assert pdf.read_bytes().startswith(b'%PDF-')
        with sync_playwright() as pw:
            browser = view.launch(pw, 'cpu')
            server, url = view.local_preview(dest)
            try:
                page = browser.new_page(accept_downloads=True)
                errors = []
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.on('requestfailed', lambda r: errors.append(r.url[:150]))
                page.route('**/*', lambda r: r.continue_() if r.request.url == url else r.abort())
                page.goto(url, timeout=120000)
                page.context.set_offline(True)
                check(page, root, places, bool(args.exports))
                assert not errors, errors
            finally:
                browser.close()
                server.shutdown()
                server.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--exports', type=Path)
    parser.add_argument('--pdf', action='store_true')
    run(parser.parse_args())
