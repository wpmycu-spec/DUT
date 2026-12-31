"""Check the actual PCM output and the gesture, pause and seek paths in Chromium.

Run python3 -B tests/sound_browser.py. No sound device or external requests.
"""
from pathlib import Path
from tempfile import TemporaryDirectory

from session_browser import private_build, sync_playwright, view


def check(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'blob:', 'data:')) else r.abort())
    # Record real contexts only in the private build, before the first tap.
    page.add_init_script("""{
        window.contexts=[];
        window.AudioContext=class extends AudioContext {
            constructor(opts){
                super(opts);contexts.push(this);
                this.meter=this.createAnalyser();
            }
        };
        const connect=AudioNode.prototype.connect;
        AudioNode.prototype.connect=function(to,...rest){
            if(this.context.meter && to===this.context.destination)
                connect.call(this,this.context.meter);
            return connect.call(this,to,...rest);
        };
        window.peak=()=>{
            const meter=contexts.at(-1).meter, waveform=new Float32Array(meter.fftSize);
            meter.getFloatTimeDomainData(waveform);
            return Math.max(...waveform);
        }
    }""")
    page.goto(url, timeout=160000)
    page.wait_for_function("window.gameStarted || !document.getElementById('fatal').hidden", timeout=240000)
    assert page.evaluate('!!window.gameStarted && !contexts.length'), errors

    def js(code):
        return page.evaluate('code => sessionEval(code)', code)

    # Use native nodes and the complete signal chain. One second fits within
    # the scheduler's first lookahead and renders even on silent CI machines.
    levels = js("""(async () => {
        const Real=window.AudioContext;
        let ctx, daylight;
        window.AudioContext=class extends OfflineAudioContext {
            constructor(){super(2,44100,44100);ctx=this}
        };
        async function sample(clock, extra=0, dialog=false, fx=false, silent=false) {
            const graph=createAmbience();
            graph.mixVolume(0,fx?1:0,fx||silent?0:.7,.9);
            if(!graph.enable(true))throw Error('Audio graph failed');
            graph.voice(dialog);
            if(clock===null){
                graph.opening();
                if(fx)graph.play('unseal');
            }else if(typeof clock==='string'){
                graph.landmark(clock,extra,0);
            }else{
                graph.seek(clock-.05);
                graph.update({film:extra?arrivalFilm.full:arrivalFilm,clock,ride:clock<40.4+extra});
            }
            const buffer=await ctx.startRendering();
            graph.enable(false);
            const a=buffer.getChannelData(0), b=buffer.getChannelData(1);
            let power=0, side=0, peak=0;
            for(let i=0;i<a.length;i++){
                power+=a[i]**2+b[i]**2;
                side+=(a[i]-b[i])**2;
                peak=Math.max(peak,Math.abs(a[i]),Math.abs(b[i]));
            }
            const result={rms:Math.sqrt(power/(2*a.length)),peak,side};
            if(clock==='lake'){
                // Similar loudness is desirable. Compare the two waveforms.
                if(!extra)daylight=a.slice();
                else result.delta=Math.sqrt(a.reduce((s,v,i)=>s+(v-daylight[i])**2,0)/a.length);
            }
            return result;
        }
        async function road(yaw, floor, speed, gain=1){
            // Match the wind in all five renders to isolate the passing car.
            let seed=1949;
            const random=Math.random;
            Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
            const graph=createAmbience();
            graph.mixVolume(gain,0,0,0);
            graph.update({yaw,floor,x:0,z:0,traffic:[{x:3,z:0,y:0,u:0,v:1,kind:0,speed}]});
            try{
                graph.enable(true);
                const buffer=await ctx.startRendering();
                return [0,1].map(c=>buffer.getChannelData(c).reduce((s,v)=>s+v*v,0));
            }finally{graph.enable(false);Math.random=random}
        }
        try{
            window.roadLevels={
                right:await road(0,0,10),left:await road(Math.PI,0,10),
                above:await road(0,5,10),parked:await road(0,0,0),off:await road(0,0,10,0)
            };
            return {
                letter:await sample(null),short:await sample(8.1),
                speech:await sample(8.1,0,true),long:await sample(36.4,31),
                gate:await sample(41),gateLong:await sample(72,31),
                quiet:await sample(8.1,0,false,false,true),
                paper:await sample(null,0,false,true),shutter:await sample(9.4,0,false,true),
                turn:await sample(15.65,0,false,true),belt:await sample(38.96,0,false,true),
                door:await sample(70.83,31,false,true),handle:await sample(71.88,31,false,true),
                between:await sample(24,0,false,true),
                sun:await sample('lake'),moon:await sample('lake',1)
            };
        }finally{window.AudioContext=Real}
    })()""")
    for name, data in levels.items():
        if name in ('quiet', 'between'):
            assert data['peak'] == 0, (name, data)
        else:
            assert .001 < data['peak'] < .75 and data['side'] > .0001, (name, data)
    assert levels['speech']['rms'] < .55 * levels['short']['rms'], levels
    assert abs(levels['gateLong']['rms'] - levels['gate']['rms']) < .0001, levels
    assert levels['moon']['delta'] > .004, levels
    print('PASS stereo score, voice ducking, shared gate timing, silence and six Foley cues')
    traffic = page.evaluate('roadLevels')
    assert traffic['right'][1] > 1.6 * traffic['right'][0], traffic
    assert traffic['left'][0] > 1.6 * traffic['left'][1], traffic
    assert traffic['above'] == traffic['parked'] and traffic['off'] == [0, 0], traffic
    print('PASS moving traffic, listener orientation, separate bridge decks and world mute')

    js("Object.assign(profile,{still:true,name:'校园听众',enrolled:true});paintEntry()")
    page.locator('#unseal').click()
    page.wait_for_selector('#recipient')
    page.wait_for_function("contexts.length===1 && contexts[0].state==='running'")
    page.wait_for_function("sessionEval('voiceNow && !voiceNow.paused && voiceNow.currentTime>0')")
    page.locator('#launchKey').click()
    for key, value in (('volMusic', 38), ('volVoice', 0)):
        page.locator(f'#beforeTrip input[data-tune={key}]').evaluate("""(el,n)=>{
            el.value=n;
            for (const k of ['input','change'])el.dispatchEvent(new Event(k,{bubbles:true}));
        }""", value)
    assert js("profile.volMusic===38 && !profile.volVoice && JSON.parse(localStorage.getItem(SAVE_ID)).volMusic===38")
    page.locator('footer [data-act=closeTrip]').click()
    page.locator('#document [data-act=ride]').click()
    js('seekFilm(.62,true);tickTest()')
    page.wait_for_function("sessionEval('voiceNow?.muted && voiceNow.currentTime>0')")
    js('profile.volVoice=90;updateAudioMix()')
    assert js("!voiceNow.muted && voiceNow.volume===.9")
    js('pauseFilm(true)')
    page.wait_for_function("contexts[0].state==='suspended'")
    assert js('voiceNow.paused')
    js('seekFilm(28.2);tickTest()')
    assert js("introState.paused && !voiceNow")
    js('pauseFilm(false);tickTest()')
    page.wait_for_function("contexts[0].state==='running' && sessionEval('voiceNow?.currentTime>.9')")
    js("dispatch('sound')")
    page.wait_for_function("contexts[0].state==='closed'")
    assert js('!audioUp && !voiceNow && !profile.audio')
    js("dispatch('sound');tickTest()")
    page.wait_for_function("contexts[1].state==='running' && sessionEval('voiceNow?.currentTime>.9')")
    js("dispatch('leaveRide')")
    assert js("activeScene==='walk' && !voiceNow")
    js("dispatch('replay');tickTest()")
    page.wait_for_function("contexts[1].state==='closed' && contexts[2].state==='running'")
    assert js("activeScene==='ride' && audioUp")
    js("setSound(false);seekFilm(introState.film.duration-.01,true);tickTest()")
    assert js("activeScene==='walk' && !audioUp && !voiceNow")
    print('PASS gesture start, sliders, pause, scrub, mute, resume, skip, replay and muted landing')

    def silent():
        # A grace period covers the previous phrase's release and meter buffer.
        end = page.evaluate("contexts.at(-1).currentTime+.68")
        page.wait_for_function("end=>contexts.at(-1).currentTime>end", arg=end)
        assert page.evaluate('peak()<.0001')

    # Meter the two original scores through the same sample player, room
    # and panning that feed the game. Neither requires an MP3 decoder.
    tracks = js("""(async()=>{
      const result=[];
      for(const index of [1,2]){
        const ctx=new OfflineAudioContext(2,36000,24000);
        const score=createEntryScore(ctx,ctx.destination);
        const player=score.walk(ctx.destination,index,null);
        player.enable(true);player.enable(false);
        const buffer=await ctx.startRendering(),a=buffer.getChannelData(0),b=buffer.getChannelData(1);
        let peak=0,power=0,width=0;
        for(let j=0;j<a.length;j++){
          peak=Math.max(peak,Math.abs(a[j]),Math.abs(b[j]));
          power+=a[j]*a[j]+b[j]*b[j];width+=(a[j]-b[j])**2
        }
        result.push([peak,Math.sqrt(power/(2*a.length)),Math.sqrt(width/a.length)])
      }
      return result
    })()""")
    assert all(.05<peak<.85 and .012<rms<.19 and width>.001 for peak,rms,width in tracks), tracks
    print('PASS stereo walking scores, peak, RMS and side levels', tracks)
    # Meter the outdoor playlist with all other channels off. Toggling it does
    # not stop the master, the landmark cues or the evening concert.
    assert js("profile.walkMusic && cleanProgress({version:2}).walkMusic")
    js("""Object.assign(profile,{volWorld:0,volFX:0,volMusic:92});setSound(true);tickSounds()""")
    page.wait_for_function("peak()>.004")
    js("playConcert(true)")
    silent()
    assert js("inConcert && concert.loop && !concert.muted")
    js("playConcert(false);tickSounds()")
    page.wait_for_function("peak()>.004")
    js("profile.volMusic=0;updateAudioMix()")
    silent()
    js("profile.volMusic=92;updateAudioMix();tickSounds()")
    page.wait_for_function("peak()>.004")
    js("settingsTab='audio';openPage('settings')")
    silent()
    page.locator('[data-act=togglePref][data-val=walkMusic]').click()
    js("closePage();tickSounds()")
    assert js("!profile.walkMusic && !cleanProgress(JSON.parse(localStorage.getItem(SAVE_ID))).walkMusic && profile.audio")
    silent()
    print('PASS walk loop, concert handoff, volume, settings, separate switch and save')

    js("""
          moveTo('main');walker.speed=2;updateHUD(true)""")
    page.wait_for_function('peak()>.004')
    js("openPage('settings')")
    silent()
    js("closePage();moveTo('lake');walker.speed=2;updateHUD(true)")
    silent()  # still cooling down from the previous landmark
    js('elapsed+=181;updateHUD(true)')
    page.wait_for_function('peak()>.004')
    js("enterRoom('read','bo',true);tickSounds()")
    silent()
    js("elapsed+=181;moveTo('lake');walker.speed=2;updateHUD(true)")
    silent()  # already heard in this light
    # Isolate the fountain from the walk loop and all environmental beds.
    js("season=1;moveTo('fountain');elapsed=23.7;tickSounds()")
    page.wait_for_function('peak()>.004')
    page.wait_for_function('t=>contexts.at(-1).currentTime>t', arg=page.evaluate('contexts.at(-1).currentTime+.8'))
    assert page.evaluate('peak()>.001'), 'silent across the water loop'
    js("season=3;tickSounds()")
    # Let the previous phrase's release pass before checking the snowy court.
    page.wait_for_function('t=>contexts.at(-1).currentTime>t', arg=page.evaluate('contexts.at(-1).currentTime+.8'))
    page.wait_for_function('peak()>.004')
    js("season=0;elapsed=9;tickSounds()")
    page.wait_for_function('peak()>.004')
    js("openPage('settings');tickSounds()")
    silent()
    js("closePage();elapsed=17;tickSounds()")
    page.wait_for_function('peak()>.004')
    assert js("startCamera();tickSounds();mode.kind==='camera'&&!mode.review")
    page.wait_for_function('t=>contexts.at(-1).currentTime>t', arg=page.evaluate('contexts.at(-1).currentTime+.75'))
    assert page.evaluate('peak()>.001'), 'opening the live camera silenced the fountain'
    # The clock is paused in review. Exercise the real shutter transition,
    # with a small 2D backing store in place of the WebGL drawing buffer.
    assert js("""Object.assign(renderer,{
      getPixelRatio(){return 1},
      setDrawingBufferSize(w,h){
        screenCanvas.width=384;screenCanvas.height=Math.round(384*h/w)
      },
      getContext(){return {drawingBufferWidth:screenCanvas.width,
        drawingBufferHeight:screenCanvas.height,isContextLost:()=>false}}
    });metrics.screenDirty=false;dispatch('album-snap');!!mode.review&&!metrics.screenDirty""")
    silent()
    js("resetActivity();tickSounds()")
    page.wait_for_function('peak()>.004')
    js("profile.volMusic=0;updateAudioMix();tickSounds()")
    silent()
    js("profile.volMusic=92;updateAudioMix();tickSounds()")
    page.wait_for_function('peak()>.004')
    js("moveTo('west');tickSounds()")
    silent()
    # Qingyun has a shorter listening radius but uses the same loop. The
    # ambience and FX buses are muted here, so spray cannot pass as music.
    js("moveTo('qingyun');elapsed=8.02;tickSounds()")
    page.wait_for_function('peak()>.004')
    js("walker.fly=true;walker.y=walker.floor+32;tickSounds()")
    silent()
    js("walker.fly=false;moveTo('qingyun');season=3;tickSounds()")
    page.wait_for_function('peak()>.004')
    js("season=2;elapsed=16.04;tickSounds()")
    page.wait_for_function('peak()>.004')
    js("profile.volMusic=0;updateAudioMix();tickSounds()")
    silent()
    js("profile.volMusic=92;updateAudioMix();moveTo('qingyun');tickSounds()")
    page.wait_for_function('peak()>.004')
    js("walker.x=qingyunPool.x+31;tickSounds()")
    silent()
    print('PASS both fountain scores, loop boundary, winter, menu, live camera, review, volume, altitude and distance')
    js("setSound(false)")
    # A gesture on the title must start only the letter. Keep the real
    # context, instrument timers across a walk, suspension and a new graph.
    transport = js("""(()=>{
      const start=window.setInterval,stop=window.clearInterval,running=new Set(),samples=[];
      window.setInterval=(fn,delay,...args)=>{
        const id=start(fn,delay,...args);running.add(id);return id
      };
      window.clearInterval=id=>{running.delete(id);stop(id)};
      const graph=createAmbience(),sample=()=>samples.push(running.size);
      try{
        graph.enable(true);graph.land(true);graph.update({walkMusic:true,season:3});sample();
        graph.pause(true);sample();graph.pause(false);sample();
        graph.enable(false);sample();graph.enable(true);sample();
        graph.opening();sample();graph.pause(true);sample();graph.pause(false);sample();
        graph.enable(false);sample();
        return samples
      }finally{
        graph.enable(false);window.setInterval=start;window.clearInterval=stop
      }
    })()""")
    assert transport == [1, 0, 1, 0, 0, 1, 0, 1, 0], transport
    print('PASS one music scheduler after returning to the title, zero while suspended')
    assert not errors, errors
    print('PASS landmark music, different day/night phrases, cooldown, menu and reading-room fades')


if __name__ == '__main__':
    with TemporaryDirectory() as folder, sync_playwright() as pw:
        html = Path(folder) / 'sound.html'
        private_build(html, False)
        server, address = view.local_preview(html)
        browser = view.launch(pw, 'cpu')
        try:
            check(browser.new_page(), address)
        finally:
            browser.close()
            server.shutdown()
            server.server_close()
