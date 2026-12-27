"""Offline photo journal. Exercise full-screen, touch, comparison and captions."""

from pathlib import Path
import shutil
import sys
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools"))
import showcase
import view


def check(p, url, w, h, count):
    touch = w <= 840
    a = p.new_page(viewport=dict(width=w, height=h), has_touch=touch)
    errors = []
    external = []
    a.on('pageerror', lambda e: errors.append(str(e)))
    a.on('request', lambda r: external.append(r.url) if not r.url.startswith((url, 'data:')) else None)
    a.route('**/*',lambda r: r.continue_() if r.request.url.startswith((url, 'data:')) else r.abort())
    try:
        a.goto(url)
        def press(label):
            b = a.get_by_role('button', name=label, exact=True)
            if touch:
                b.tap()
            else:
                b.click()

        def framing():
            assert a.evaluate("""()=>{
                const btn=document.querySelector('#strip [aria-current=true]');
                const r=btn.getBoundingClientRect(), frame=document.querySelector('#strip').getBoundingClientRect();
                return document.body.scrollWidth<=innerWidth && r.left>=frame.left-1 && r.right<=frame.right+1 &&
                    photo.naturalWidth>0 && caption.clientWidth>100 && heading.clientHeight>10;
            }""")

        assert a.locator('#strip img').count() == count
        a.wait_for_function("Array.from(strip.children).every(b=>b.firstChild.naturalWidth>0)")
        framing()
        press('上一张')
        assert int(a.locator('#current').inner_text()) == count
        press('下一张')
        if touch:
            c = a.context.new_cdp_session(a)
            box = a.locator('#shot').bounding_box()
            y = round(box['y'] + box['height']*.45)

            def finger(action, rate=0):
                points = [] if action == 'touchEnd' else [dict(x=round(box['x']+rate*box['width']),y=y)]
                c.send('Input.dispatchTouchEvent', dict(type=action,touchPoints=points))

            finger('touchStart', .81)
            finger('touchMove', .26)
            finger('touchEnd')
        else:
            a.keyboard.press('ArrowRight')
        a.wait_for_function("current.textContent==='02'")
        press('细节对照')
        assert a.locator('#drag').is_visible()
        framing()
        if touch:
            finger('touchStart', .48)
            finger('touchMove', .77)
            finger('touchEnd')
            a.wait_for_function('+ratio.value>63')
        else:
            a.locator('#ratio').focus()
            a.keyboard.press('ArrowRight')
            assert a.locator('#ratio').input_value() == '51'
        start = int(a.locator('#current').inner_text())
        for i in range(start,count+1):
            assert a.evaluate("""async()=>{
                await Promise.all([photo.decode(),old.decode()]);
                return Math.abs((photo.naturalWidth/photo.naturalHeight)/(old.naturalWidth/old.naturalHeight)-1)<.002;
            }""")
            if i < count:
                press('下一张')
        press('放大照片')
        r = a.locator('#shot').bounding_box()
        assert abs(r['width']-w)<1 and abs(r['height']-h)<1, r
        a.keyboard.press('Escape')
        press('同学之间')
        assert not a.locator('#drag').is_visible()
        framing()
        assert not errors and not external, (errors,external)
        print('PASS',w,h,'touch' if touch else 'desktop',count,'photos')
    finally:
        a.close()


if __name__ == '__main__':
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        file = Path(tmp) / 'preview.html'
        file.write_bytes(showcase.make().encode('utf-8'))
        server, url = view.local_preview(file)
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'),
                                     args=['--disable-gpu','--disable-background-networking','--disable-dev-shm-usage'])
        try:
            count = sum(len(x) for _,x in showcase.CHAPTERS)
            for w, h in [(1366,768),(390,844),(740,360),(320,568),(1024,768)]:
                check(browser, url, w, h, count)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
