"""Check the admission keepsake before the campus finishes loading.

python -B tests/letter_browser.py --output review/letter
"""
import argparse
from pathlib import Path
import shutil
import struct
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view


def check(p, url, out):
    errors, external = [], []
    p.on('pageerror', lambda e:errors.append(str(e)))
    p.on('request',lambda r:external.append(r.url) if not r.url.startswith((url,'data:','blob:')) else None)
    p.route('**/*',lambda r:r.continue_() if r.request.url.startswith((url,'data:','blob:')) else r.abort())
    p.goto(url,timeout=130000)
    p.set_default_timeout(15000)

    def js(s):
        return p.evaluate('s=>sessionEval(s)',s)

    def snap(name):
        if out:
            p.screenshot(path=out/(name+'.jpg'),quality=92,timeout=30000)

    js("profile.still=true;profile.audio=false;paintEntry()")
    p.locator('#unseal').tap()
    p.wait_for_selector('#recipient')
    active = "Array.from(document.querySelectorAll('dialog[open]')).map(el=>el.id)"
    p.evaluate("""()=>{
        window.paperURLs=new Set();
        const allocate=URL.createObjectURL.bind(URL),release=URL.revokeObjectURL.bind(URL);
        URL.createObjectURL=b=>{const url=allocate(b);if(b.type==='image/png')paperURLs.add(url);return url};
        URL.revokeObjectURL=url=>{paperURLs.delete(url);release(url)}
    }""")
    for n,(w,h) in enumerate([(740,360),(320,568),(390,844),(568,320),(1280,720)]):
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(190)
        nickname='今天也在算力学' if n%2==0 else '西山桥梁设计组今天也在努力计算中'
        major='工程力学' if n%2==0 else '材料成型及控制工程与智能建造创新实验班联合培养方向'
        major=major[:24]
        p.evaluate('(s)=>sessionEval("profile.major="+JSON.stringify(s)+";paperMajor()")',major)
        elem=p.locator('#recipient')
        elem.fill(nickname)
        elem.blur()
        fit=p.evaluate("""()=>{
            const a=document.querySelector('#recipient'),r=a.getBoundingClientRect();
            const c=document.querySelector('.letterCopy'),t=document.querySelector('.signature');
            const visible=(el,offset)=>{const b=el.getBoundingClientRect();return document.elementFromPoint(b.left+b.width/2,b.top+b.height/2+offset)?.closest('#'+el.id)===el};
            return [r.height,visible(a,-18),visible(a,18),visible(document.querySelector('#readLetter'),0),
              c.scrollWidth-c.clientWidth,c.getBoundingClientRect().bottom-t.getBoundingClientRect().top];
        }""")
        print('letter',w,h,'hit bounds and text overlap',fit)
        snap('paper-'+str(w))
        assert fit[0]>=43.4 and all(fit[1:4]) and fit[4]<=1 and fit[5]<=1,(w,h,fit)
        p.locator('#readLetter').tap()
        p.wait_for_function('document.querySelector("#paperImage").naturalWidth===1280')
        assert p.evaluate(active)==['letterReview']
        assert p.locator('#paperImage').get_attribute('alt').startswith(nickname+'同学，祝贺你被'+major)
        assert p.evaluate("paperURLs.size===1")
        snap('image-'+str(w))
        p.locator('#zoomLetter').tap()
        assert p.locator('#zoomLetter').get_attribute('aria-pressed')=='true'
        sizes=p.evaluate("[paperImage.clientWidth,paperScroll.clientWidth,paperImage.clientHeight,paperScroll.clientHeight,paperImage.className]")
        assert sizes[0]>sizes[1] or sizes[2]>sizes[3], (w,h,sizes)
        p.locator('#zoomLetter').tap()
        assert not js("introState.queue")
        with p.expect_download() as got:
            p.locator('#saveLetter').tap()
        download=got.value
        assert download.suggested_filename=='云游大工-录取纪念.png'
        content=download.path().read_bytes()
        assert b'PNG' in content[:4] and struct.unpack('>II',content[16:24])==(1280,1680)
        if out and n<2:
            (out/f'letter-{n}.png').write_bytes(content)
        if n%2:
            p.keyboard.press('Escape')
        else:
            p.locator('[data-act="closeLetter"]').tap()
        p.wait_for_function("!letterReview.open && !paperImage.hasAttribute('src')")
        assert p.evaluate(active)==[] and elem.input_value()==nickname
        # downloadFile creates a separate object URL and releases it after
        # the browser has consumed it. Wait only for the dialog URL here.
        assert js("letterPrint===null")
        p.evaluate("()=>paperURLs.clear()")
    js("readLetter();letterAction('closeLetter')")
    p.wait_for_function("sessionEval('!letterPrint')")
    assert not errors and not external, (errors,external)
    print('PASS five letter sizes, standard and long details, zoom, close and PNG download')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path)
    out=parser.parse_args().output
    if out:
        out.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as tmp, sync_playwright() as pw:
        f=Path(tmp)/'letter.html'
        private_build(f,False)
        page=f.read_text(encoding='utf-8')
        before='await initWorld(async(f,what)=>{'
        assert page.count(before)==1
        f.write_text(page.replace(before,'await new Promise(()=>{});'+before),encoding='utf-8')
        browser=pw.chromium.launch(executable_path=shutil.which('chromium'),
            args=['--disable-gpu','--disable-background-networking','--disable-dev-shm-usage'])
        server,url=view.local_preview(f)
        try:
            check(browser.new_page(has_touch=True,viewport=dict(width=740,height=360)),url,out)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
