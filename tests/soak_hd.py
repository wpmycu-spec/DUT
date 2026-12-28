"""Sustained local-file walk with the release game clock, no internal JS hooks.
Run python -B tests/soak_hd.py game.html --seconds 300 --json soak.json
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import time, argparse, json

def run(args):
    t0=time.monotonic()
    def elapsed():
        return round(time.monotonic()-t0,2)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel=args.channel,headless=True,args=['--disable-background-networking','--disable-component-update'])
        page=b.new_page(viewport={'width':1920,'height':1080})
        page.set_default_timeout(30000)
        errors=[];records=[];lights=[];starts=[]
        def msg(m):
            if m.type=='error' or 'Context Lost' in m.text or 'INVALID_' in m.text:errors.append(m.text[:350])
            if m.text.startswith('CAMPUS READY '):starts.append(json.loads(m.text[13:]))
        page.on('pageerror',lambda err:errors.append(str(err)));page.on('console',msg)
        page.on('crash',lambda *_:errors.append('renderer crashed'))
        page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(('file:','data:','blob:')) else r.abort())
        page.add_init_script("""(()=>{
         window.labTasks=[];
         if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
          const obs=new PerformanceObserver(l=>{for(const t of l.getEntries())labTasks.push(Math.round(t.duration))});
          obs.observe({type:'longtask',buffered:true});
         }
        })()""")
        def menu(key):
            try:page.locator(key).first.click(timeout=9000)
            except Exception:
                print('menu failed',key,errors,page.evaluate('''()=>({fatal:fatal.hidden,detail:fatalReason.textContent,focused:document.activeElement.id,hud:[hud.hidden,hud.className],mode:activity.innerText.slice(0,220),dialog:panel.hidden,bag:book.dataset.chapter,stage:view.dataset.stage})'''),flush=True)
                if args.json:page.screenshot(path=args.json.with_suffix('.png'))
                raise
        def snapshot(where):
            state=page.evaluate("""()=>{
             const c=document.getElementById('view'),g=c.getContext('webgl2'),s=document.createElement('canvas');
             s.width=62;s.height=34;
             const ctx=s.getContext('2d');ctx.drawImage(c,0,0,62,34);
             const colours=new Set(new Uint32Array(ctx.getImageData(0,0,62,34).data.buffer)).size;
             const h=performance.memory?.usedJSHeapSize||0;
             return {colours,code:g.getError(),lost:g.isContextLost(),fatal:!fatal.hidden,
              name:loc.textContent,fps:fpsCounter.textContent,memMiB:Math.round(h/1048576),
              worstTask:Math.max(0,...labTasks.splice(0)),w:c.width,h:c.height};
            }""")
            assert state['colours']>=125 and not state['code'] and not state['lost'] and not state['fatal'],state
            assert not errors,errors
            records.append(dict(t=elapsed(),action=where,**state))
            print(elapsed(),where,state['name'],state['fps'],state['colours'],state['worstTask'],flush=True)
        try:
            page.goto(args.html.resolve().as_uri())
            gpu=page.evaluate("""()=>{const g=view.getContext('webgl2'),info=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(info?info.UNMASKED_RENDERER_WEBGL:g.RENDERER)}""")
            menu('#launchKey');menu('[data-act=quickProfile][data-val=fine]')
            for k in ['audio','autoQuality','statsView']:menu('[data-act=tripToggle][data-val='+k+']')
            menu('[data-act=closeTrip]');menu('#fastStart');page.fill('#nick','凌水散步');menu('[data-act=saveLook]')
            page.wait_for_function('!fatal.hidden||(!hud.hidden&&preparing.hidden&&view.dataset.stage==="校园漫游")')
            t=time.monotonic();page.wait_for_timeout(2450);snapshot('enter')
            case=0
            while time.monotonic()-t<args.seconds:
                key=['main','lake','ling','hill','bridge','bo','road','ginkgo','west'][case%9]
                menu('#weather');menu('[data-act=scenery]');menu('[data-act=scenicGo][data-val='+key+']')
                page.wait_for_selector('#panel',state='hidden')
                page.wait_for_timeout(1700);snapshot(key)
                if case%3==0:page.keyboard.press('v')
                if case%4==1:page.keyboard.press('b')
                if case%4==3:
                    page.keyboard.press('f')
                    page.keyboard.down('Space');page.wait_for_timeout(960);page.keyboard.up('Space')
                page.keyboard.down('w')
                page.wait_for_timeout(1100)
                page.keyboard.down('ArrowRight')
                page.wait_for_timeout(2030)
                page.keyboard.up('w');page.wait_for_timeout(1310)
                page.keyboard.up('ArrowRight')
                page.wait_for_timeout(850);snapshot('turn')
                if case%4==1:page.keyboard.press('b')
                if case%4==3:
                    page.keyboard.press('f')
                    assert page.locator('#panel').is_hidden(),'Space re-opened the previous panel'
                if case%3==0:page.keyboard.press('v')
                if case%6==2:
                    for w,h in [(1024,646),(2560,1440),(1440,900),(1920,1080)]:
                        page.set_viewport_size(dict(width=w,height=h))
                        page.wait_for_timeout(650);snapshot('resize')
                if case%6==4:
                    menu('[data-act=settings]');menu('[data-act=settingsTab][data-val=visual]')
                    menu('[data-act=togglePref][data-val=lens]')
                    page.wait_for_timeout(450);page.keyboard.press('Escape')
                    page.wait_for_timeout(700);snapshot('lens')
                    lights.append(page.evaluate("JSON.parse(localStorage.getItem('dut.lingshui.walk.2')).lens"))
                if case%6==0:
                    for quality in (0,1,2):
                        menu('[data-act=settings]');menu('[data-act=settingsTab][data-val=visual]')
                        menu('[data-act=quality][data-val="'+str(quality)+'"]');page.wait_for_timeout(330)
                        page.keyboard.press('Escape');page.wait_for_timeout(950);snapshot('tier'+str(quality))
                case+=1
            run_seconds=round(time.monotonic()-t,2)
            assert len(starts)==1 and not errors and len(records)>1
            if len(lights)>1:assert len(set(lights))==2,lights
            data=dict(browser=args.channel,version=b.version,gpu=gpu,seconds=run_seconds,visits=case,
                      entry=starts[0],samples=records,errors=errors,lens=lights)
            if args.json:args.json.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf8')
            print('PASS',run_seconds,case,len(records),gpu,flush=True)
        finally:b.close()
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('html',type=Path);p.add_argument('--seconds',type=int,default=180)
    p.add_argument('--channel',default='msedge');p.add_argument('--json',type=Path)
    run(p.parse_args())
