"""Exercise the private academic plan through the game UI and saved records.

No network service, permanent browser storage or external fixtures are needed.
Run python -B tests/curriculum_browser.py [--out review/plan].
"""
import argparse
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from session_browser import private_build, sync_playwright, view


def run(p, url, out):
    errors = []
    p.on('pageerror', lambda err: errors.append(str(err)))
    p.set_default_timeout(15000)
    p.goto(url, timeout=150000)
    ready = "window.gameStarted||!document.getElementById('fatal').hidden"
    p.wait_for_function(ready, timeout=240000)

    def js(script):
        return p.evaluate('s=>sessionEval(s)', script)

    def expect(expr):
        assert not errors, errors
        assert js('!!(' + expr + ')'), expr

    def act(a, val=''):
        js('dispatch(' + json.dumps(a) + ',' + json.dumps(str(val)) + ');void 0')

    def click(a, val=None, root='#page'):
        el = f'{root} [data-act="{a}"]'
        if val is not None:
            el += f'[data-val="{val}"]'
        p.locator(el).first.tap()

    def check(name):
        expect("dom('fatal').hidden")
        bad = p.evaluate("""()=>[...document.querySelectorAll('#page,.cp-book,.cp-record,.cp-detail,.cp-term,.cp-label,.cp-row,.cp-row span,.term-credit,.sheet-curriculum button')]
         .filter(a=>a.clientWidth&&a.clientWidth+2<a.scrollWidth).map(a=>[a.className,a.clientWidth,a.scrollWidth])""")
        assert not bad, (name, bad)
        if out:
            p.screenshot(path=out/(name+'.jpg'), quality=85, animations='disabled')

    def answer(correct=True, touch=False):
        i = js('classItem(courseCodes[quizSession.list[quizSession.num][0]][quizSession.list[quizSession.num][1]])[2]')
        (click if touch else act)('answer', i if correct else (i+1) % 3)

    def final(passed=True):
        for i in range(3):
            answer(passed and i != 1)
            act('nextQuestion')
        expect('quizSession.ended')
        assert js('quizSession.pass') == passed

    expect('window.gameStarted')
    js("""Object.assign(profile,{name:'凌水街道散步爱好者',major:'工程力学',enrolled:true,
      arrived:true,audio:false,still:true,quality:0,autoQuality:false});enterGame('direct');void 0""")
    # Do not permit points, the profile's role or a forged date to bypass the plan.
    expect("""(()=>{
      const keep=profile;
      try{
        profile=cleanProgress({...keep,role:'毕业生',kp:300,plan:{date:'2025 年 6 月 8 日',
          papers:[null,[],{}, {term:1,paper:[0,1,2],skip:[],answers:[0,2,1]}]}});
        if(hasRecommendation()||curriculumStatus().completed)return false;
        const old={...keep,kp:120,term:3,terms:[1,2],awardedDay:'2025 年 6 月 8 日'};
        delete old.plan;
        const pass={term:1,paper:[0,3,6],answers:[0,1,2],skip:[1]};
        old.extras={school:{exams:[pass,pass,{...pass,term:2,answers:[2,0,0]}]}};
        profile=cleanProgress(old);
        const s=curriculumStatus();
        if(s.earned!==4||!s.legacy||s.graduated||s.courses[1].term||!s.degree)return false;
        profile=cleanProgress(JSON.parse(JSON.stringify(profile)));
        return hasRecommendation()&&profile.awardedDay===old.awardedDay&&curriculumStatus().earned===4
      }finally{profile=keep}
    })()""")
    print('PASS retained legacy award and verified historical papers, ignored invalid records', flush=True)
    act('handbook')
    expect("panelKey==='scenery'")
    click('page','profile','#tabs .tab-group')
    click('page','curriculum')
    expect("panelKey==='curriculum'&&!curriculumStatus().ready")
    act('graduatePlan')
    expect('!profile.plan.date')
    click('curriculum-filter','needed')
    check('start')
    click('curriculum-course',8)
    click('planElect',8)
    expect("panelKey==='elect'&&planDraft.includes(8)&&!profile.subjects.includes(8)")
    click('applyClasses')
    expect("profile.subjects+''==='0,1,8'")
    click('page','curriculum')
    click('curriculum-course',8)
    click('planClass',8)
    expect("indoor==='class'&&roomOrigin==='z2'")
    answer(touch=True)
    click('page','curriculum')
    expect("curriculumStatus().earned===0&&curriculumStatus().courses[8].attended")
    click('school')
    click('skipLesson',0)
    act('page','curriculum')
    click('planElect')
    expect("planDraft.includes(0)&&planDraft.includes(8)")
    click('applyClasses')
    act('page','curriculum')
    click('curriculum-course',1)
    click('planClass',1)
    answer()
    click('page','curriculum')
    check('missed')
    expect("""document.querySelector('.cp-term [data-act="planClass"].primary')?.dataset.val==='0'
        && document.querySelector('.cp-term [data-act="planExam"].minor')!==null
        && document.querySelector('.cp-term').textContent.includes('最多新增 4 学分')""")
    click('planExam')
    final(False)
    expect("curriculumStatus().completed===0&&profile.term===1")
    click('finalExam')
    final()
    expect("curriculumStatus().earned===4&&!curriculumStatus().courses[0].term&&profile.term===2")
    check('passed')
    click('school')
    expect("""document.querySelectorAll('.term-line [data-act="beginClass"].minor').length===2
        && document.querySelector('#page [data-act="planElect"].primary')""")
    print('PASS enrolment draft, locked subjects, failed final, missing class earns no credit', flush=True)
    act('page','curriculum')
    click('planElect')
    click('applyClasses')
    expect("profile.subjects+''==='0,2,3'")
    act('skipLesson',0)
    act('page','curriculum')
    click('planClass',0)
    expect("!profile.termSkip.length")
    points=js('profile.kp')
    answer(False, touch=True)
    click('correctItem')
    answer(touch=True)
    expect("profile.kp==="+str(points)+"&&quizSession.backToClass")
    click('school')
    expect("panelKey==='school'")
    for term in (2,3,4):
        for i in js('profile.subjects.filter(i=>!profile.termDone.includes(i))'):
            act('page','curriculum')
            act('planClass',i)
            expect("indoor==='class'&&roomOrigin===syllabus["+str(i)+"][2]&&outdoorEntry")
            answer()
        act('planExam')
        if term==2:
            for _ in range(7):
                final(False)
                act('finalExam')
            js('profile=cleanProgress(JSON.parse(JSON.stringify(profile)));void 0')
            expect('curriculumStatus().earned===4&&schoolRecord().exams.every(r=>r.term===2)')
        final()
        click('page','curriculum')
        if term < 4:
            expect('!hasRecommendation()')
            click('planElect')
            click('applyClasses')
    expect("curriculumStatus().earned===18&&!hasRecommendation()")
    check('eligible')
    click('graduatePlan')
    expect("profile.owned.includes('degree')&&profile.owned.includes('diploma')&&profile.badge==='degree'")
    for w,h in ((680,320),(844,390),(720,360),(1120,690)):
        p.set_viewport_size({'width':w,'height':h})
        js("resize();openPage('curriculum');void 0")
        check('graduate-'+str(w))
    day = js('profile.plan.date')
    act('graduatePlan')
    assert day and day == js('profile.plan.date')
    with p.expect_download() as png:
        click('degree')
    assert png.value.path().read_bytes().startswith(b'\x89PNG')
    print('PASS nine unique subjects, 18 credits, graduation, recommendation and card on four layouts', flush=True)
    p.reload(timeout=150000)
    p.wait_for_function(ready, timeout=240000)
    js("enterGame('resume');openPage('curriculum');void 0")
    expect('curriculumStatus().graduated&&curriculumStatus().completed===9&&hasRecommendation()')
    assert js('profile.plan.date') == day
    click('enterSpot','haiyu')
    js('startLecture();void 0')
    expect("mode.grad")
    for _ in range(3):
        act('lectureNext')
    expect("profile.moments.includes('speech')")
    before = js('profile.gifts')
    for _ in range(2):
        act('page','curriculum')
        click('planCeremony')
        expect("!indoor&&dom('ev-hud').textContent.includes('个人典礼')")
        click('events-collect',root='#ev-hud')
        js("placeWalker(-3,45,0);tickTest(5);void 0")
        click('events-toss',root='#ev-hud')
        expect("profile.moments.includes('graduate')")
        assert js('profile.gifts') == before+12
        act('events-stop')
    print('PASS reload, speech, personal cap toss and one-time ceremony reward', flush=True)
    assert not errors, errors


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out',type=Path)
    args = ap.parse_args()
    if args.out:
        args.out.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory() as work, sync_playwright() as pw:
        html = Path(work)/'plan.html'
        private_build(html,False)
        server,url = view.local_preview(html)
        # This WebGL-free fixture uses CPU rasterization to keep the detailed
        # canvas certificate responsive under software graphics drivers.
        browser = view.launch(pw,'cpu')
        try:
            p = browser.new_page(viewport=dict(width=844,height=390),has_touch=True,is_mobile=True)
            p.route('**/*',lambda r:r.continue_() if r.request.url.startswith((url,'blob:','data:')) else r.abort())
            run(p,url,args.out)
        except Exception:
            if args.out:
                p.screenshot(path=args.out/'failure.jpg',quality=90)
            raise
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__=='__main__':
    main()
