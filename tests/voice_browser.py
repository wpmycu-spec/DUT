"""Exercise all four arrival edits with their embedded MP3s in Chromium.

Run python3 -B tests/voice_browser.py. Only the film clock is stepped by hand.
"""
import base64
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import ROOT, private_build, sync_playwright, view


# Seconds in the film, caption end, new student and graduate. Check a short
# distinctive phrase from each line independently of the game's cue sheet.
def cues(full, alumni):
    shift = 31 if full else 0
    rows = [
        (.51, 3.65, 'sept 第一次', 'years 毕业以后'),
        (3.65, 7.1, 'look 右边 妈妈', 'stone 校名石'),
        (7.1, 11.2, 'couple 婚纱照', 'picture 毕业照'),
        (11.2, 14.76, 'match 喜结连理 妈妈', 'lian 轮到他们'),
        (21.02, 25.01, 'along 校墙', 'road 每一个弯'),
    ]
    if full:
        rows.extend([
            (30.52, 35.9, 'dorm 栅栏', 'window 靠窗'),
            (49.38, 54.32, 'supper 室友', 'dinner 周末'),
        ])
    rows.extend([
        (27.25+shift, 32.7+shift, 'stop 406 妈妈', 'busstop 理工大学站'),
        (35.72+shift, 39.21+shift, 'paper 通知书 妈妈', 'late 这段路'),
        (40.91+shift, 43.82+shift, 'luggage 箱子', 'fast 这么快'),
        (43.82+shift, 47.36+shift, 'welcome 新同学 门卫', 'reunion 欢迎回家 门卫'),
        (48.33+shift, 51.85+shift, 'hello 你好', 'back 我回来了'),
    ])
    for start, end, first, returning in rows:
        key, phrase, *speaker = (returning if alumni else first).split()
        yield start, end, key, phrase, ''.join(speaker)


def decode(js):
    """Compare the packed tracks with disk, then decode and meter actual PCM."""
    voices = ROOT / 'assets' / 'voices'
    paths = [voices / 'welcome.mp3', *(voices / 'arrival').glob('*.mp3')]
    names = {k for alumni in (False, True) for _, _, k, *_ in cues(True, alumni)}
    names.update(('letter', 'return'))
    assert {p.stem for p in paths} == names
    js('window.voiceKeys=' + json.dumps(sorted(names)))
    packed = js('voiceKeys.map(k=>CAMPUS_VOICE[k])')
    for key, uri in zip(sorted(names), packed):
        path = next(p for p in paths if p.stem == key)
        assert uri and uri.startswith('data:audio/mpeg;base64,'), key
        assert base64.b64decode(uri.split(',')[1]) == path.read_bytes(), key
    stats = js("""(async()=>{
        const ctx=new OfflineAudioContext(1,1,24000), stats={};
        for(const key of voiceKeys){
            const raw=Uint8Array.from(atob(CAMPUS_VOICE[key].split(',')[1]),c=>c.charCodeAt(0));
            const clip=await ctx.decodeAudioData(raw.buffer), pcm=clip.getChannelData(0);
            if(key==='welcome'){
                // The old edit cut off 学 even though the full line passed the level check.
                const xue=pcm.subarray(.95*clip.sampleRate,1.15*clip.sampleRate);
                const rms=Math.sqrt(xue.reduce((sum,x)=>sum+x*x,0)/xue.length);
                if(!(rms>.02))throw new Error('Missing 学 in 新同学');
            }
            let energy=0,peak=0;
            for(const x of pcm){energy+=x*x;peak=Math.max(peak,Math.abs(x))}
            stats[key]=[clip.duration,Math.sqrt(energy/pcm.length),peak];
        }
        return stats;
    })()""")
    for key, (duration, rms, peak) in stats.items():
        assert 1 < duration < 6 and .025 < rms < .22 and .15 < peak < 1, (key, stats[key])
    print(f'PASS {len(names)} embedded MP3s match local files, decode and have audible samples')
    return {key: levels[0] for key, levels in stats.items()}


def run(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'blob:', 'data:')) else r.abort())
    page.goto(url, timeout=180000)
    page.wait_for_function("window.gameStarted || !document.getElementById('fatal').hidden", timeout=240000)

    def js(code):
        result = page.evaluate('code=>sessionEval(code)', code)
        assert not errors, errors
        return result

    def listen(key, offset=0):
        assert js(f"voiceNow?.src===CAMPUS_VOICE['{key}']&&!voiceNow.muted"), key
        page.wait_for_function("""t=>sessionEval('voiceNow?.readyState>=2&&!voiceNow.paused&&voiceNow.currentTime>='+t)""",
                               arg=max(.01, offset-.02), timeout=10000)
        assert js("voiceNow.volume===profile.volVoice/100"), key
        assert js("voiceNow.currentTime") < offset + .85, key

    assert js("!!window.gameStarted&&!voiceNow&&profile.audio&&profile.subtitles")
    durations = decode(js)
    js("profile.still=true;paintEntry()")
    page.locator('#unseal').click()
    listen('letter')
    page.wait_for_selector('#recipient')
    page.fill('#recipient', '海风')
    js("window.take=voiceNow;dispatch('fold')")
    assert js("!voiceNow&&take.paused")
    js("dispatch('ride')")
    page.locator('#returnVoice').click()
    assert js("dom('role').value==='毕业生'&&dom('returnVoice').getAttribute('aria-pressed')==='true'")
    js("dispatch('saveLook')")
    assert js("activeScene==='ride'&&introState.alumni&&profile.role==='毕业生'")
    js("filmFrame(.65)")
    listen('years', .14)
    js("window.take=voiceNow;dispatch('leaveRide')")
    assert js("activeScene==='walk'&&!voiceNow&&take.paused")
    js("dispatch('title');dispatch('unseal')")
    listen('return')
    page.wait_for_selector('#recipient')
    js("window.take=voiceNow;dispatch('ride')")
    assert js("!voiceNow&&take.paused&&introState.alumni")
    print('PASS letter, role confirmation, early skip and returning letter')

    for full, alumni in ((False, True), (False, False), (True, False), (True, True)):
        if js("activeScene==='walk'"):
            replay = 'replayAlumni' if alumni else 'replay'
            js(f"profile.fullRide={json.dumps(full)};dispatch('{replay}')")
        duration = 83.6 if full else 52.6
        edition = 'return' if alumni else 'arrival'
        assert js("activeScene==='ride'&&profile.role==='毕业生'&&!introState.paused&&!voiceNow")
        assert js("[introState.film.duration,introState.alumni,dom('cinema').dataset.edition]") == [duration, alumni, edition]
        for start, end, key, phrase, speaker in cues(full, alumni):
            assert start + durations[key] <= end, (key, start, durations[key], end)
            # Enter each line through a playing frame. Neither a nearby seek
            # nor a second frame may leave a stale or duplicate voice playing.
            js(f"seekFilm({start}-.01,true);filmFrame(0)")
            assert js(f"introState.voice!=='{key}'"), key
            js("filmFrame(.15)")
            caption = js("dom('captions').textContent")
            assert phrase in caption, (key, caption)
            assert js("[introState.voice,dom('captions').dataset.speaker,dom('captions').hidden]") == [key, speaker, False]
            listen(key, .14)
            assert js("window.take=voiceNow;filmFrame(.01);voiceNow===take"), key
            js(f"seekFilm({end}-.01);filmFrame(0)")
            assert js("take.paused&&!voiceNow&&introState.paused&&dom('captions').textContent") == caption, key
            js(f"seekFilm({end}+.01);filmFrame(0)")
            assert js("!voiceNow&&dom('captions').textContent") != caption, key

        guard = 74.82 if full else 43.82
        greeting = 'reunion' if alumni else 'welcome'
        js(f"seekFilm({guard}+.8,true);filmFrame(0)")
        listen(greeting, .8)
        js("window.take=voiceNow;dispatch('launch')")
        assert js("introState.greeted&&introState.paused&&take.paused&&tripResume")
        js("dispatch('tripToggle','subtitles');dispatch('closeTrip')")
        assert js("voiceNow===take&&!introState.paused&&dom('captions').hidden")
        listen(greeting, .8)
        js("dispatch('sound');filmFrame(.3)")
        assert js("!profile.audio&&take.paused&&!voiceNow&&introState.greeted")
        js("dispatch('launch');dispatch('tripToggle','subtitles');dispatch('closeTrip')")
        assert js("!voiceNow&&!dom('captions').hidden&&dom('captions').textContent")
        js("dispatch('sound');filmFrame(0)")
        listen(greeting, 1.1)
        js("window.take=voiceNow;dispatch('pause');seekFilm(7.85);filmFrame(0)")
        assert js("introState.paused&&!voiceNow&&take.paused&&!introState.greeted")
        js("dispatch('pause');filmFrame(0)")
        listen('picture' if alumni else 'couple', .75)
        # The last subtitle lingers beyond its voice. Let the real media
        # reach its end and check it doesn't restart on a subsequent frame.
        last = 'back' if alumni else 'hello'
        js(f"seekFilm({duration}-4.27+{durations[last]}-.23,true);filmFrame(0)")
        page.wait_for_function("sessionEval('!voiceNow')", timeout=5000)
        assert js(f"filmFrame(.3);!voiceNow&&introState.voice==='{last}'&&dom('captions').textContent")
        js(f"seekFilm({duration}-.01,true);filmFrame(.02)")
        assert js("activeScene==='walk'&&profile.arrived&&!voiceNow")
        print(f'PASS {edition} {duration}s cues, captions, speakers, pause, seek, mute, resume and arrival')


if __name__ == '__main__':
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        html = Path(folder) / 'voice.html'
        private_build(html, False)
        server, address = view.local_preview(html)
        browser = view.launch(pw, 'cpu')
        try:
            run(browser.new_page(), address)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
