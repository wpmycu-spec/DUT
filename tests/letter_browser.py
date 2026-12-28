"""Check the admission keepsake before the campus finishes loading.

python -B tests/letter_browser.py --output review/letter
"""
import argparse
from pathlib import Path
import shutil
import sys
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

    invitation='祝贺你被大连理工大学录取！'
    def check_copy():
        text=p.locator('#letterStock').text_content()
        assert invitation in text and '专业' not in text and '工程力学' not in text,text

    check_copy()
    js("profile.still=true;profile.audio=false;paintEntry()")
    p.locator('#unseal').tap()
    p.wait_for_selector('#recipient')
    active = "Array.from(document.querySelectorAll('dialog[open]')).map(el=>el.id)"
    p.evaluate("""()=>{
        window.paperURLs=new Set();
        window.ink=[];
        const write=CanvasRenderingContext2D.prototype.fillText;
        CanvasRenderingContext2D.prototype.fillText=function(...args){
            if(this.canvas.width===1280&&this.canvas.height===1680)ink.push(args[0]);
            return write.apply(this,args)
        };
        const allocate=URL.createObjectURL.bind(URL),release=URL.revokeObjectURL.bind(URL);
        URL.createObjectURL=b=>{const url=allocate(b);if(b.type==='image/png')paperURLs.add(url);return url};
        URL.revokeObjectURL=url=>{paperURLs.delete(url);release(url)}
    }""")
    for n,(w,h) in enumerate([(740,360),(667,375),(844,390),(568,320),(1280,720)]):
        p.set_viewport_size({'width':w,'height':h})
        p.wait_for_timeout(190)
        nickname='今天也在算力学' if n%2==0 else '西山桥梁设计组今天也在努力计算中'
        major=['','材料成型及控制工程与智能建造创新实验班联合培养方向','工程力学'][n%3][:24]
        p.evaluate('(s)=>sessionEval("profile.major="+JSON.stringify(s)+";paintEntry()")',major)
        check_copy()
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
        p.evaluate("()=>ink.length=0")
        p.locator('#readLetter').tap()
        p.wait_for_function('document.querySelector("#paperImage").naturalWidth===1280')
        assert p.evaluate(active)==['letterReview']
        alt=p.locator('#paperImage').get_attribute('alt')
        assert alt.startswith(nickname+'同学，'+invitation)
        printed=p.evaluate("ink.join('')")
        assert nickname+'同学，'+invitation in printed,printed
        assert '专业' not in alt+printed and (not major or major not in alt+printed)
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
    # Profile details from older saves belong in the optional form only.
    js("Object.assign(profile,{enrolled:true,name:'秋风',major:'建筑学'});foldLetter();unseal()")
    p.wait_for_function("document.getElementById('recipient').readOnly")
    assert p.locator('#recipient').input_value()=='秋风'
    check_copy()
    js("readLetter();letterAction('closeLetter')")
    p.wait_for_function("sessionEval('!letterPrint')")
    assert js("profile.major==='建筑学'")

    # The alumni voice is an opt-in shortcut. Both controls reflect the
    # same draft, and toggling it back keeps the previously chosen role.
    p.set_viewport_size({'width':844,'height':390})
    js("Object.assign(profile,{enrolled:false,role:'',major:''});paintEntry()")
    board=p.locator('#document [data-act=ride]')
    board.tap()
    role=p.locator('#role')
    alum=p.locator('#returnVoice')
    assert role.input_value()=='准大一新生' and p.locator('#major').is_hidden()
    assert p.locator('#atelier :required').evaluate_all('es=>es.map(e=>e.id)')==['nick']
    assert '返校旁白' in alum.inner_text() and alum.get_attribute('aria-pressed')=='false'
    role.select_option('游客')
    alum.tap()
    assert role.input_value()=='毕业生' and alum.get_attribute('aria-pressed')=='true'
    alum.tap()
    assert role.input_value()=='游客' and alum.get_attribute('aria-pressed')=='false'
    role.select_option('毕业生')
    assert alum.get_attribute('aria-pressed')=='true'
    p.locator('[data-val=tab3]').tap()
    assert p.locator('#major').is_visible() and p.locator('#major').input_value()==''
    p.locator('#major').fill('建筑学')
    snap('alumni-role')
    p.locator('[data-act=cancelLook]').tap()
    assert js("!profile.role&&!profile.major&&!profile.enrolled")
    assert board.evaluate('el=>document.activeElement===el')

    # Respect reduced motion on the device as well as in the game settings.
    p.locator('[data-act=fold]').tap()
    no_motion="!prologue.getAnimations({subtree:true}).some(a=>a.effect.getTiming().duration>1)"
    assert p.evaluate(no_motion)
    p.emulate_media(reduced_motion='reduce')
    js("profile.still=false;paintEntry()")
    p.locator('#mail').tap()
    p.wait_for_selector('#recipient')
    assert p.evaluate(no_motion)
    assert not p.locator('#letterStock').evaluate("e=>e.style.getPropertyValue('--paper-from')")
    p.locator('[data-act=fold]').tap()
    p.emulate_media(reduced_motion='no-preference')
    p.locator('#unseal').tap()
    p.wait_for_selector('#recipient')
    assert p.locator('#letterStock').evaluate("e=>e.style.getPropertyValue('--paper-from').startsWith('translate(')")
    board.tap()
    alum.tap()
    p.locator('[data-act=saveLook]').tap()
    assert js("introState.queue==='ride'&&profile.role==='毕业生'&&!profile.major&&profile.enrolled")
    assert not errors and not external, (errors,external)
    print('PASS five letter sizes, old profiles, nickname-only print, zoom, PNG, motion and optional alumni story')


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
        stock=page.split('id="letterStock"',1)[1].split('class="signature"',1)[0]
        assert '祝贺你被<span>大连理工大学</span>录取！' in stock and '专业' not in stock
        before='await initWorld(async(f,what)=>{'
        assert page.count(before)==1
        f.write_text(page.replace(before,'await new Promise(()=>{});'+before),encoding='utf-8')
        binary=shutil.which('chromium')
        channel='chrome' if not binary and sys.platform=='win32' and not Path(pw.chromium.executable_path).is_file() else None
        browser=pw.chromium.launch(executable_path=binary,channel=channel,
            args=['--disable-gpu','--disable-background-networking','--disable-dev-shm-usage'])
        server,url=view.local_preview(f)
        try:
            check(browser.new_page(has_touch=True,viewport=dict(width=740,height=360)),url,out)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
