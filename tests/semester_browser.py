"""Run python -B tests/semester_browser.py with Playwright and Chromium.

This test uses the same private build as session_browser.py. It exercises the
actual interface, save reader and room logic without a WebGL context. Only
loopback is used. No persistent progress, third-party data or server required.
"""
from itertools import product
import json
from math import isclose
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from session_browser import private_build, view


def check_calculations(js):
    """Independently compute in SI units, with two closed-form displacement checks."""
    combos = list(product((.5, 1, 1.5, 2), (2.4, 3.2, 4), (.25, .5, .75), (80, 100, 120), (200, 70)))
    results = js(json.dumps(combos) + """.map(([P,L,r,h,E])=>{
      const d=beamValues({P,L,r,h,E});
      return [d.left,d.right,d.M,d.I,d.mid,d.under,d.stress,d.mm(0),d.mm(1)]
    })""")
    assert len(results) == len(combos) == 216
    for setup, actual in zip(combos, results):
        force, length, fraction, height, modulus = setup
        a, b = length * fraction, length * (1 - fraction)
        c = min(a, b)
        force, height, modulus = force * 1000, height / 1000, modulus * 1e9
        inertia = .02 * height ** 3 / 12
        moment = force * a * b / length
        middle = force * c * (3 * length ** 2 - 4 * c ** 2) / (48 * modulus * inertia)
        under = force * a ** 2 * b ** 2 / (3 * modulus * inertia * length)
        expected = (force * b / length / 1000, force * a / length / 1000, moment / 1000,
                    inertia * 1e12, middle * 1000, under * 1000, moment * height / (2 * inertia) / 1e6, 0, 0)
        assert all(isclose(x, y, abs_tol=1e-9) for x, y in zip(actual, expected)), (setup, actual, expected)
    for load, (desk, model) in enumerate(js('[0,1,2].map(P=>[beamValues({...rigDefault,P}).mid,rooms.lab.mm(P)])')):
        assert isclose(desk, load * 4, abs_tol=1e-8) and isclose(model, desk, abs_tol=1e-8)
    print('216 load configurations and three 3D readings agree', flush=True)


def test_school(page, errors):
    def js(s):
        return page.evaluate('code=>window.sessionEval(code)', s)

    def verify(s):
        assert js('!!(' + s + ')'), s
        assert not errors, errors

    def act(cmd, value=''):
        js(f'dispatch({json.dumps(cmd)}, {json.dumps(str(value))});void 0')

    def click(cmd, value=None):
        sel = f'button[data-act="{cmd}"]'
        if value is not None:
            sel += f'[data-val="{value}"]'
        page.locator(sel).first.click()

    def answer(correct=True):
        n = js('(()=>{const [i,j]=quizSession.list[quizSession.num];return syllabus[i][6][j][2]})()')
        act('answer', n if correct else (n + 1) % 3)
        verify('quizSession.answer>=0')

    def size(w, h):
        page.set_viewport_size({'width': w, 'height': h})
        js('resize();void 0')

    def check_width():
        bad = page.evaluate("""()=>[...document.querySelectorAll(
          '#page,.lesson-board,.lesson-test,.study-strip button,.practice-row,.beam-param button,.beam-tabs,'+
          '.beam-left,.beam-target,.beam-pad,.beam-sheet,.beam-main,.beam-verdict,.class-accept,.exam-row'
        )].filter(a=>a.clientWidth&&a.clientWidth+2<a.scrollWidth)
          .map(a=>[a.className,a.clientWidth,a.scrollWidth])""")
        assert not bad, (page.viewport_size, bad)

    def check_plot():
        bad = page.evaluate("""()=>{
          const s=document.querySelector('.study-plot'), v=s.viewBox.baseVal;
          return [...s.querySelectorAll('text')].filter(t=>{
            const b=t.getBBox();
            return b.x< -2||b.y< -2||b.x+b.width>v.width+2||b.y+b.height>v.height+2
          }).map(t=>[t.textContent,t.getBBox().x,t.getBBox().y])
        }""")
        assert not bad, (page.viewport_size, bad)
        check_width()

    page.wait_for_function("window.gameStarted||!document.querySelector('#fatal').hidden", timeout=240000)
    verify("dom('fatal').hidden")
    js("""Object.assign(profile,{enrolled:true,arrived:true,name:'云杉',major:'',audio:false,
      still:true,quality:0,scale:1,autoQuality:false});enterGame('resume');applyQuality();void 0""")

    # Old numbers 0..17 are receipts for the first six classes. Reject
    # untrusted records and cap both the reader and the live mark book.
    verify("""(()=>{
      const original=profile;
      try{
        const source={...profile,subjects:[0,1,5],termDone:[5],questions:[2,15,17]};
        delete source.extras;profile=cleanProgress(source);
        if(profile.subjects+''!=='0,1,5'||profile.termDone[0]!==5||
           profile.questions+''!=='2,15,17'||schoolRecord().exams.length)return false;
        for(const malformed of [null,[],false,42,'abc',{done:'hello',missed:{},exams:[],tasks:{}}]){
          profile.extras.school=malformed;
          if(Object.values(schoolRecord()).some(a=>a.length))return false
        }
        // Repeated absences for a course on the paper are collapsed. A
        // course outside this paper invalidates the whole submission.
        const good={term:1,paper:[0,3,6],answers:[0,1,2],skip:[2,2]};
        profile.extras.school={done:[0,0,1,-1,99,'1'],missed:[1,2,3,null,3],tasks:[2,2,3,-1,false],
          exams:[null,{...good,paper:[3,4,5]},{...good,answers:[0,3,1]},{...good,term:5},
            {...good,skip:[2,2,8]},good]};
        const r=schoolRecord();
        if(r.done+''!=='0,1'||r.missed+''!=='2,3'||r.tasks+''!=='2'||
           r.exams.length!==1||r.exams[0].skip+''!=='2')return false;
        profile.extras.school={exams:Array(80).fill(good),done:Array.from({length:900},(_,i)=>i)};
        return schoolRecord().exams.length===6&&schoolRecord().done.length===72
      }finally{profile=original}
    })()""")
    verify("""courseIndex.size===72&&syllabus.length===9&&syllabus.every((a,i)=>
      doorDest[a[2]]==='class'&&a[6].length===8&&a[6].every(([q,opts,right,why],j)=>
      q&&new Set(opts).size===3&&opts.length===3&&opts[right]&&why&&
      classItem(courseCodes[i][j])===a[6][j]&&(j>2||courseCodes[i][j]===3*i+j)))""")
    verify("new Set([...courseIndex.keys()].map(k=>classItem(k)[0])).size===72")
    check_calculations(js)
    act('mapDoor', 'one')
    act('school')
    click('elect')
    click('classSet', 2)
    verify("planDraft+''==='3,7,8'")
    click('classSet', 0)
    click('applyClasses')
    verify("profile.subjects+''==='0,1,6'")
    click('skipLesson', 0)
    verify("!indoor&&profile.termSkip+''==='0'&&profile.skipped===1")
    act('mapDoor', 'one')
    act('elect')
    click('classSet', 1)
    verify("planDraft.includes(0)&&planDraft.length===3")
    assert page.locator('button[data-act="toggleCourse"][data-val="0"]').is_disabled()
    click('classSet', 0)
    click('applyClasses')
    before = js('profile.kp')
    click('beginClass', 0)
    verify("profile.termDone+''==='0'&&!profile.termSkip.length")
    click('classDiagram')
    click('answer', 1)
    verify("quizSession.score===0&&schoolRecord().missed+''==='0'")
    click('correctItem')
    click('answer', 0)
    verify("quizSession.score===1&&schoolRecord().done+''==='0'&&!schoolRecord().missed.length")
    assert js('profile.kp') == before + 6
    act('courseNotes')
    click('courseFilter', 0)
    click('practiceItem', 1)
    answer()
    verify('schoolRecord().done.includes(1)')
    assert js('profile.kp') == before + 6
    for _ in range(2):
        act('beginClass', 0)
        answer()
    assert js('profile.kp') == before + 11
    for i in (1, 6):
        act('beginClass', i)
        answer()
    verify('courseDone()&&profile.attended===3')
    assert js('profile.kp') == before + 33
    print('Course choices, make-up class, correction, practice and one-time credits passed', flush=True)

    before = js('profile.kp')
    papers = set()
    for attempt in range(8):
        act('finalExam')
        papers.add(js("quizSession.list.map(a=>a.join('/')).join(',')"))
        for k in range(3):
            answer(attempt == 7 and k != 1)
            act('nextQuestion')
        act('nextQuestion')
        if attempt < 7:
            verify('quizSession.ended&&!quizSession.pass&&profile.term===1')
            assert js('profile.kp') == before
    assert len(papers) == 8
    verify('quizSession.pass&&profile.term===2&&profile.examPass===1&&profile.terms.length===1')
    verify('schoolRecord().exams.length===6&&markTest(schoolRecord().exams[0])===2')
    assert js('profile.kp') == before + 18
    act('gradeBook')
    assert page.locator('.exam-receipt').count() == 6
    act('mapDoor', 'bo')
    before = js('profile.kp')
    act('selfStudy')
    answer()
    act('selfStudy')
    answer(False)
    assert js('profile.kp') == before + 6
    verify('profile.studyCount===2&&profile.selfStudy===2')
    print('Eight different exams, capped transcripts, grade and reading passed', flush=True)

    sizes = ((680, 320), (836, 393), (560, 320), (740, 390), (821, 551), (1180, 790))
    for w, h in sizes:
        size(w, h)
        for cmd in ('school', 'elect', 'courseNotes', 'gradeBook'):
            act(cmd)
            check_width()
        for i in range(9) if w == 320 else (6,):
            act('practiceItem', i * 3)
            check_plot()
            act('classDiagram')
            check_plot()
            answer(False)
            check_width()
    act('mapDoor', 'lab')
    act('lab')
    act('rigStep', -1)
    verify('!mode.work&&!mode.report&&!profile.labCorrect')
    before = js('profile.kp')
    for weight in range(3):
        click('loadBeam', weight)
        js('tickTest(8,90)')
    verify("profile.loadTests.length===3")
    click('reportBeam')
    click('answerBeam', 0)
    verify('!profile.labCorrect&&mode.answer===0')
    click('answerBeam', 1)
    verify('profile.labCorrect&&mode.answer===1&&profile.experiments===1')
    assert js('profile.kp') == before + 17
    for w, h in sizes:
        size(w, h)
        check_width()
        assert page.locator('.beam-sheet').evaluate('e=>e.scrollHeight<=e.clientHeight+2'), (w, h)
        click('rigStep', -1)
        assert page.locator('.beam-pad button[data-act="rigBack"]').is_visible()
        click('rigPin')
        click('rigParam', 'r/0')
        click('rigParam', 'P/2')
        verify('mode.work.pin.r===.5&&mode.work.p.r===.25&&mode.work.pin.P===2&&mode.work.p.P===1.5')
        for i in range(3):
            click('rigPlot', i)
            check_plot()
        assert '1.125' in page.locator('.beam-left figure').inner_text()
        page.locator('.beam-steps summary').click()
        check_width()
        click('rigParam', 'h/1')
        assert page.locator('.beam-steps[open]').count() == 1
        click('rigBack')
    for task, changes in enumerate((('r/0',), ('h/1',), ('h/2', 'L/1'))):
        act('rigStep', task)
        act('rigJudge')
        verify('mode.work.result===-1')
        if task == 2:
            act('rigParam', 'E/0')
            verify('mode.work.p.E===70')
        for change in changes:
            click('rigParam', change)
        click('rigJudge')
        verify('mode.work.result===1')
        click('rigJudge')
        verify('mode.work.result===2')
        assert js('profile.kp') == before + 17 + 3 * (task + 1)
    verify("schoolRecord().tasks+''==='0,1,2'")
    act('done')
    act('elect')
    for i in (0, 1, 7, 8):
        act('toggleCourse', i)
    act('applyClasses')
    verify("""(()=>{
      const before=JSON.stringify(schoolRecord());
      profile=cleanProgress(JSON.parse(JSON.stringify(profile)));
      return profile.subjects+''==='6,7,8'&&profile.labCorrect&&before===JSON.stringify(schoolRecord())
    })()""")
    verify("dom('fatal').hidden")
    print('Six screen sizes, report, plots, comparison, three design tasks and save compatibility passed', flush=True)


def main():
    errors = []
    with TemporaryDirectory() as work, sync_playwright() as pw:
        html = Path(work) / 'semester-test.html'
        private_build(html, False)
        server, url = view.local_preview(html)
        try:
            browser = view.launch(pw, 'soft')
            try:
                page = browser.new_context(viewport={'width': 836, 'height': 393}, has_touch=True, is_mobile=True).new_page()
                page.on('pageerror', lambda e: errors.append(str(e)))
                page.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'blob:', 'data:')) else r.abort())
                page.goto(url)
                test_school(page, errors)
            finally:
                browser.close()
        finally:
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    main()
