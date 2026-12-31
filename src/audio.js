// Gesture-unlocked Web Audio. The entry score, short Foley and continuous
// campus beds have separate controls and share a limiter and suspend clock.
function createAmbience() {
  const TAU = Math.PI * 2, rate = 24000, sample = TAU / rate;
  const rand = (a, b) => a + (b - a) * Math.random();
  const sat = x => Math.max(0, Math.min(1, x));
  const ease = t => (t = sat(t), t * t * (3 - 2 * t));
  const fade = (t, center, width) => 1 - ease((t - center) / width);
  let active = null, state = {}, away = false, worldGain=1, effectsGain=1;
  let musicGain = 1, voiceGain = 1, speaking = false;
  let suspended = false;
  const hidden = () => away || suspended || !!document.hidden;
  function pause(on) {
    if (on === suspended) return;
    suspended = on;
    focus();
  }
  const cooldown = {
    shutter: .15, meow: .62, pet: .68, page: .145, unseal: .45, bell: .34, pop: .075,
    win: .46, tick: .064, splash: .16, jump: .18, land: .19, door: .365, stamp: .24
  };

  // Small pre-mixed mono transients use a single disposable Web Audio source per sound.
  // Motion of each partial is physical (a resonator settling after an impact, or an animal call).
  function sound(g, seconds, peak, pan, painter) {
    const ctx = g.ctx;
    if (!effectsGain || g.voices.size >= 14 || g.stopping || g.asleep || hidden()) return;
    const buffer = ctx.createBuffer(1, Math.ceil(rate * seconds), rate);
    const out = buffer.getChannelData(0);
    function noise(at, len, gain, lo, hi, attack = .003, decay = len * .38) {
      const k0 = 1 - Math.exp(-lo * sample), k1 = 1 - Math.exp(-hi * sample);
      const i0 = Math.floor(rate * at), n = Math.min(out.length - i0, Math.floor(rate * len));
      const k = gain * Math.sqrt(4000 / Math.max(112, hi - lo));
      let lp = 0, hp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / rate, w = Math.random() * 2 - 1;
        lp += (w - lp) * k1;
        hp += (w - hp) * k0;
        const env = Math.min(1, t / attack, (n - i) / 100) * Math.exp(-t / decay);
        out[i0 + i] += (lp - hp) * k * env;
      }
    }
    function ring(at, len, gain, a, b, decay, attack = .002) {
      const i0 = Math.floor(rate * at), n = Math.min(out.length - i0, Math.floor(rate * len));
      let p = 0;
      for (let k = 0; k < n; k++) {
        const t = k / rate, r = 1 - k / n;
        p += sample * (b + (a - b) * r * r * r);
        out[i0 + k] += Math.sin(p) * gain * Math.min(1, t / attack, (n - k) / 96) * Math.exp(-t / decay);
      }
    }
    painter(noise, ring, out);
    let top = 1e-6;
    for (let i = 0; i < out.length; i++) top = Math.max(top, Math.abs(out[i]));
    const level = Math.min(peak / top, 2);
    for (let i = 0; i < out.length; i++) out[i] *= level;

    const src = ctx.createBufferSource();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.buffer = buffer;
    if (panner) {
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      src.connect(panner); panner.connect(g.effects);
    } else src.connect(g.effects);
    g.voices.add(src);
    src.onended = () => {
      g.voices.delete(src);
      src.disconnect(); if (panner) panner.disconnect();
      src.onended = null;
    };
    src.start();
  }

  function step(g, fast, inside, snow, land, side) {
    const strength = (land ? .178 : .067 + fast * .052) * rand(.85, 1.04) * (state.film ? .67 : 1);
    sound(g, .297, strength, side * rand(.07, .154), (noise, ring) => {
      const pitch = rand(.89, 1.09);
      const heel = rand(.049, .083) * (1 - .28 * fast);
      noise(0, .157, .74, 53, inside ? 473 : 330, .004, .043);
      ring(.004, .17, .189, 152 * pitch, (inside ? 86 : 68) * pitch, .039);
      noise(heel, .14, .58, 113, 674, .012, .038);
      noise(.008, .147, snow ? .42 : .204, 898, snow ? 3288 : 2432, .009, .056);
      if (inside) {
        noise(.002, .051, .28, 330, 1893, .001, .013);
        ring(.003, .105, .067, 537 * pitch, 461 * pitch, .021);
        noise(.072, .173, .182, 191, 912, .011, .044);
      } else {
        for (let i = 0; i < (snow ? 9 : 4); i++) {
          noise(rand(.009, .117), rand(.016, .061), rand(.038, .145), 840, rand(1800, 3900), .002, .008);
        }
      }
      if (land) noise(.03, .238, .743, 50, 181, .006, .089);
    });
  }

  function bird(g, day) {
    const span = rand(.102, .187), pause = rand(.055, .143);
    const two = Math.random() < .48;
    sound(g, two ? span * 2 + pause + .13 : span + .133,
      rand(.016, .04) * (.5 + .5 * day), rand(-.83, .83), (noise, ring, out) => {
        const root = rand(1690, 2510);
        const lift = rand(286, 948);
        for (let j = 0; j < (two ? 2 : 1); j++) {
          const start = j * (span + pause), length = j ? span * rand(.63, 1) : span;
          const n = Math.floor(length * rate), i0 = Math.floor(start * rate);
          const high = lift * rand(.67, 1.14), down = rand(210, 690);
          let phase = 0;
          for (let i = 0; i < n; i++) {
            const r = i / n;
            const f = root + high * Math.sin(r * 3.27) - down * r + r * 93 * Math.sin(r * 37);
            phase += f * sample;
            const env = ease(r * 6.45) * ease((1 - r) * 2.84) * (j ? .641 : 1);
            out[i0 + i] += (Math.sin(phase) + .137 * Math.sin(2 * phase) + .022 * Math.sin(3 * phase)) * env;
          }
          noise(start, length, .092, 1380, 3976, .027, .082);
        }
      });
  }

  function catCall(g) {
    // A voiced gliss with independently moving nasal and mouth formants and a breathy end.
    const duration = rand(.543, .822), bias = rand(.88, 1.12), location = rand(-.22, .22);
    sound(g, duration + .082, .161, location, (noise, ring, out) => {
      const n = Math.floor(rate * duration);
      let phase = 0, jitter = 0;
      const width = rand(107, 191), onset = rand(.21, .34);
      for (let i = 0; i < n; i++) {
        const r = i / n, t = i / rate;
        jitter = jitter * .96 + rand(-.7, .7);
        const open = ease((r - .044) / onset), close = ease((r - .47) / .48);
        const f0 = bias * (415 + width * open - (width + 63) * close
          + 22 * Math.sin(12.33 * r) + 7.1 * Math.sin(71 * t) + jitter);
        phase += f0 * sample;
        const f1 = 646 + open * 503 - close * 384;
        const f2 = 2110 + open * 520 - ease((r - .285) / .627) * 1085;
        let a = 0, s1 = Math.sin(phase), s0 = 0;
        const twiceCos = 2 * Math.cos(phase);
        for (let h = 1; h <= 10; h++) {
          const f = f0 * h;
          const r1 = (f - f1) / 302, r2 = (f - f2) / 397;
          const r3 = (f - 3530) / 670;
          const P = (.26 + 1.321 / (1 + r1 * r1) + .991 / (1 + r2 * r2) + .391 / (1 + r3 * r3)) / h;
          a += s1 * P;
          const next = s1 * twiceCos - s0; s0 = s1; s1 = next;
        }
        const env = ease(r / .103) * (.37 + .63 * open) * ease((1 - r) / .262)
          * (.94 + .044 * Math.sin(33 * r) + .027 * Math.sin(87 * r));
        out[i] = a * env;
      }
      noise(.032, duration * .89, .063, 540, 3290, .096, .5);
      noise(duration * .87, duration * .154, .053, 602, 1948, .013, .066);
    });
  }
  function purr(g) {
    sound(g, 1.514, .106, rand(-.12, .12), (noise, ring, out) => {
      let phase = 0, rumble = 0, rasp = 0;
      for (let i = 0; i < out.length; i++) {
        const t = i / rate, r = i / out.length;
        phase += sample * (24.16 + 1.849 * Math.sin(t * 6.93) + .818 * Math.sin(t * 16.84));
        const air = Math.random() * 2 - 1;
        rumble += (air - rumble) * .057;
        rasp += (air - rasp) * .323;
        const pulse = .328 + .672 * Math.pow(.5 + .5 * Math.cos(phase), 2);
        const amp = ease(r * 8.81) * ease((1 - r) * 5.6) * (.72 + .213 * Math.sin(t * 5.993));
        out[i] = amp * (pulse * (rumble + .091 * rasp)
          + .084 * Math.sin(phase * 3) + .06 * Math.sin(phase * 4) + .022 * Math.sin(phase * 7));
      }
      noise(.02, .48, .051, 953, 3193, .102, .181);
    });
  }

  function splash(g, small, amount = 1) {
    sound(g, small ? .391 : .784, amount * (small ? .026 : .133),
      rand(-.42, .42), (noise, ring) => {
        noise(0, small ? .29 : .68, .631, 370, 2744, .031, .141);
        noise(0, .29, .79, 64, 394, .008, .08);
        for (let i = 0; i < (small ? 5 : 19); i++) {
          const t = rand(.013, small ? .281 : .491);
          const f = rand(357, 1920);
          ring(t, .076, rand(.063, .178), f, f * rand(1.19, 1.57), .0164);
          noise(t, .062, .154, 1320, 4829, .003, .013);
        }
      });
  }

  function play(name) {
    const g = active;
    if (!g || hidden() || g.asleep || !Object.hasOwn(cooldown, name)) return;
    const t = g.ctx.currentTime;
    if (t < (g.next[name] || 0)) return;
    g.next[name] = t + cooldown[name];
    if (name === 'meow') return catCall(g);
    if (name === 'pet') return purr(g);
    if (name === 'splash') return splash(g, false);
    if (name === 'land') {
      g.stride = 0; g.heelAt = t + .165;
      return step(g, 1, !!state.indoor, state.season === 3, true, 0);
    }
    if (name === 'bell') {
      sound(g, 1.12, .127, .101, (noise, ring) => {
        // One physical strike with inharmonic steel-shell resonances.
        const f = rand(1266, 1344);
        noise(0, .064, .938, 583, 7333, .0007, .01);
        ring(.002, 1.095, .519, f * 1.013, f, .225, .0014);
        ring(.003, 1.083, .27, f * 1.019, f * 1.007, .193, .00131);
        ring(.002, .497, .188, f * 2.703, f * 2.689, .069, .00146);
        ring(.002, .186, .107, f * 4.382, f * 4.308, .032, .001);
      });
      return;
    }
    if (name === 'shutter') {
      sound(g, .272, .183, 0, (noise, ring) => {
        const pause = rand(.063, .093);
        for (const j of [0, 1]) {
          const a = pause * j, k = j ? .696 : 1;
          noise(a, .061, k * .57, 589, 5381, .0009, .012);
          noise(a + .009, .094, k * .826, 191, 1179, .0015, .025);
          ring(a + .001, .082, k * .291, 640 - j * 197, 337, .011, .001);
          noise(a + .025, .047, .33, 1701, 6864, .0012, .006);
        }
        noise(.021, .098, .204, 360, 2498, .012, .042);
      });
      return;
    }
    if (name === 'unseal') {
      // Loose seal, flex of heavy stock, then the edge skimming the desk.
      sound(g, 1.08, .151, -.12, (noise, ring) => {
        noise(.01, .113, .79, 1150, 6600, .004, .031);
        ring(.054, .163, .17, 342, 219, .038);
        for (let i = 0; i < 19; i++)
          noise(.045 + i * .011 + rand(0, .007), .056, rand(.09,.27), 1200, 5130, .001, .01);
        noise(.149, .382, .671, 229, 1947, .073, .169);
        noise(.392, .507, .81, 734, 5031, .193, .298);
        noise(.733, .283, .89, 166, 841, .016, .082);
        noise(.802, .239, .45, 654, 3765, .009, .055);
      });
      return;
    }
    if (name === 'page') {
      sound(g, .476, .107, rand(-.232, .232), (noise, ring) => {
        noise(0, .235, .351, 1386, 5904, .019, .087);
        noise(.031, .338, .903, 406, 2481, .091, .182);
        for (let i = 0; i < 6; i++) {
          noise(rand(.011, .188), .076, .238, 1717, 5896, .004, .017);
        }
        noise(.236, .188, .834, 124, 783, .007, .044);
        noise(.245, .184, .359, 589, 3263, .003, .032);
      });
      return;
    }
    if (name === 'door') {
      sound(g, .791, .16, -.08, (noise, ring) => {
        noise(0, .087, .63, 671, 3281, .001, .019);
        ring(.018, .119, .097, 1687, 1418, .025);
        noise(.036, .174, .714, 117, 741, .01, .041);
        noise(.091, .441, .242, 185, 1976, .126, .227);
        noise(.443, .292, .97, 58, 347, .009, .056);
        ring(.45, .251, .301, 141, 84, .067);
        noise(.466, .122, .378, 896, 3107, .002, .026);
      });
      return;
    }
    if (name === 'stamp') {
      sound(g, .313, .186, 0, (noise, ring) => {
        noise(0, .081, .31, 870, 4288, .012, .036);
        noise(.048, .136, 1.16, 74, 741, .002, .027);
        ring(.051, .138, .474, 233, 131, .029, .0013);
        noise(.053, .066, .843, 920, 4791, .001, .009);
        noise(.146, .149, .324, 439, 1535, .014, .031);
      });
      return;
    }
    if (name === 'win') {
      // Compressed paper popper and loose, scattering confetti.
      sound(g, .757, .176, -.046, (noise, ring) => {
        noise(.007, .128, .827, 81, 1323, .002, .026);
        ring(.009, .179, .331, 204, 82, .04);
        noise(.019, .427, .282, 486, 4348, .021, .116);
        for (let i = 0; i < 29; i++) {
          const a = rand(.033, .633);
          noise(a, rand(.016, .067), rand(.101, .311) * (1 - a), 1210, 6448, .001, .008);
        }
      });
      return;
    }
    if (name === 'jump') {
      g.stride = 0;
      sound(g, .279, .082, 0, (noise) => {
        noise(0, .128, .72, 84, 621, .014, .034);
        noise(.013, .237, .451, 479, 1983, .049, .081);
        noise(.007, .125, .163, 1151, 4314, .007, .035);
      });
      return;
    }
    if (name === 'tick') {
      sound(g, .093, .046, 0, (noise, ring) => {
        noise(0, .047, .51, 1250, 4311, .001, .007);
        ring(0, .061, .197, 1245, 813, .008, .0007);
      });
    } else if (name === 'pop') {
      sound(g, .164, .086, 0, (noise, ring) => {
        noise(0, .067, .316, 390, 2462, .002, .012);
        ring(0, .138, .688, 476, 227, .024);
      });
    }
  }

  function opening() {
    state = {letter:true};
    if (active) syncWalkMusic(active);
    if (active && !hidden() && musicGain) active.score.start('letter');
  }
  function seek(clock) {
    state = {...state, clock};
    if (!active) return;
    active.score.stop();
    pauseVoices(active);
    active.lastMix = -1;
    active.cueAt = clock;
  }
  function land(resume) {
    const natural = state.film && state.clock > state.film.duration - 1.2;
    const film = state.film;
    state = {};
    if (!active) return;
    active.cueAt = 0;
    active.walkAfter = active.ctx.currentTime + (resume ? 0 : natural ? 1.3 : 3.7);
    if (film) pauseVoices(active);
    if (suspended) active.score.stop();
    if (natural || resume || away || document.hidden || !musicGain) active.score.stop(natural ? 1.37 : .22);
    else active.score.start('land');
  }
  const heard = new Set();
  let nextInterlude = 0;
  function landmark(id, night, elapsed) {
    if (!active || !musicGain || active.fountain || speaking || hidden() || elapsed < nextInterlude) return;
    const dark = night > .3, key = id + (dark ? '-night' : '-day');
    if (heard.has(key)) return;
    const part = campusInterlude(id, dark);
    if (!part) return;
    active.walkAfter = active.ctx.currentTime + 8;
    syncWalkMusic(active);
    active.score.start('interlude', 0, 0, part);
    heard.add(key);
    nextInterlude = elapsed + 180;
  }
  function hush() { active?.score.hush(); }
  // The opening piece follows the sky at entry. Subsequent light changes
  // never interrupt a phrase. All tracks share voice ducking and mute.
  function syncWalkMusic(g) {
    const t = g.ctx.currentTime;
    const on = !g.asleep && state.walkMusic && musicGain && t >= g.walkAfter ? 1 - g.fountain : 0;
    if (!g.walkLevel) {
      if (!on) return;
      const level = g.walkLevel = g.ctx.createGain();
      level.gain.value = 0;
      level.connect(g.music);
      const first = state.night > .42 || state.season === 3 ? 2 : state.season === 0 ? 1 : 0;
      g.walk = g.score.walk(level, first, typeof CAMPUS_VOICE === 'undefined' ? null : CAMPUS_VOICE.walk);
    }
    if (g.walkOn === on) return;
    g.walkOn = on;
    g.walk.enable(!!on);
    g.walkLevel.gain.setTargetAtTime(on * .34, t, on && !g.fountain ? .46 : .065);
  }
  // The car is still moving during the photograph. The second group of
  // cues follows the extra 31 seconds of uninterrupted driving in the long cut.
  const cabinCues = [[9.38,'camera'], [14.87,'turn'], [15.63,'turn'], [16.39,'turn'],
    [17.15,'turn'], [17.91,'turn'], [18.67,'turn']];
  const gateCues = [[38.94,'belt'], [39.81,'car'], [40.86,'case']];
  function syncFilm(g, clock, extra) {
    if (musicGain) g.score.start('film', clock, extra);
    for (const [mark, cue] of clock < 20.55 ? cabinCues : gateCues) {
      const at = clock < 20.55 ? mark : mark + extra;
      if (at <= g.cueAt || at > clock || clock - at > .31) continue;
      if (cue === 'camera') {
        // Muted by the glass, to the passenger's right.
        sound(g,.23,.059,.58,(noise,ring)=>{
          for (const t of [0,.077]) {
            noise(t,.079,.77,295,1538,.002,.017);
            ring(t+.004,.093,.17,726,371,.018);
          }
        });
      } else if (cue === 'turn') {
        sound(g,.51,.048,-.33,(noise,ring)=>{
          for (const t of [0,.354]) {
            noise(t,.073,.61,684,3510,.001,.008);
            ring(t+.003,.065,.43,t?742:912,t?555:662,.011,.0008);
            noise(t+.009,.101,.24,280,1129,.003,.017);
          }
        });
      } else if (cue === 'belt') {
        sound(g,.691,.112,.38,(noise,ring)=>{
          noise(.002,.134,.88,340,3691,.002,.027);
          ring(.013,.108,.223,1361,837,.018);
          noise(.081,.43,.44,399,2960,.083,.225);
          noise(.453,.17,.56,238,929,.006,.04);
        });
      } else if (cue === 'car') {
        sound(g,1.02,.185,.29,(noise,ring)=>{
          noise(0,.115,.71,671,2683,.002,.026);
          noise(.018,.17,.96,109,845,.008,.039);
          noise(.099,.51,.32,393,1763,.18,.26);
          noise(.58,.272,1.13,39,392,.003,.072);
          ring(.586,.37,.47,131,67,.069);
          noise(.611,.24,.72,390,2442,.002,.034);
        });
      } else {
        sound(g,.67,.098,-.24,(noise,ring)=>{
          noise(.012,.44,.39,726,4102,.103,.33);
          for (const t of [.008,.212,.401]) {
            noise(t,.127,.74,231,2427,.004,.024);
            ring(t+.002,.117,.135,719,548,.026);
          }
        });
      }
    }
    g.cueAt = clock;
  }

  // Two decorrelated channels of gently pinked noise; several spatial and spectral layers
  // share the buffer. Overlap at the loop join avoids a periodic click.
  function* makeAir(ctx) {
    const n = Math.floor(5.97 * rate), cross = Math.floor(.21 * rate);
    const buf = ctx.createBuffer(2, n, rate);
    for (let c = 0; c < 2; c++) {
      const a = buf.getChannelData(c), start = new Float32Array(cross);
      const filter = [0,0,0,0];
      yield* audioBlocks(n + cross, 2048, (from, to) => {
        // Carry the filter across blocks, keeping its four hot values
        // local to the inner loop rather than writing the closure per tap.
        let [p,q,r,s] = filter;
        for (let i = from - cross; i < to - cross; i++) {
          const v = Math.random() * 2 - 1;
          p = p * .9979 + v * .016;
          q = q * .9704 + v * .059;
          r = r * .814 + v * .088;
          s = s * .42 + v * .12;
          const out = (p + q + r + s + .092 * v) * .553;
          if (i < 0) start[i + cross] = out;
          else if (i < n - cross) a[i] = out;
          else {
            const k = i - (n - cross), w = ease(k / cross);
            a[i] = out * (1 - w) + start[k] * w;
          }
        }
        filter[0]=p; filter[1]=q; filter[2]=r; filter[3]=s;
      });
    }
    return buf;
  }

  function createGraph(ctx) {
    const bus = ctx.createGain(), master = ctx.createGain();
    const rumbleCut = ctx.createBiquadFilter(), limit = ctx.createDynamicsCompressor();
    rumbleCut.type = 'highpass'; rumbleCut.frequency.value = 42; rumbleCut.Q.value = -.6;
    limit.threshold.value = -16; limit.knee.value = 6; limit.ratio.value = 5;
    limit.attack.value = .005; limit.release.value = .187;
    bus.connect(rumbleCut); rumbleCut.connect(limit); limit.connect(master);
    master.gain.value = .00001; master.connect(ctx.destination);
    const work = audioSampleQueue(ctx), air = {build:makeAir(ctx)};
    const ambience = ctx.createGain(), effects = ctx.createGain();
    const music = ctx.createGain(), talkover = ctx.createGain();
    ambience.gain.value=worldGain;ambience.connect(bus);
    effects.gain.value=effectsGain;effects.connect(bus);
    music.gain.value=musicGain;music.connect(talkover);
    talkover.gain.value=1 - .63 * voiceGain * speaking;talkover.connect(bus);
    const layer = (lo, hi, playbackRate, q = -2) => {
      const src = ctx.createBufferSource(), gain = ctx.createGain();
      const hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter();
      src.loop = true; src.playbackRate.value = playbackRate;
      hp.type = 'highpass'; hp.frequency.value = lo; hp.Q.value = -1;
      lp.type = 'lowpass'; lp.frequency.value = hi; lp.Q.value = q;
      gain.gain.value = 0;
      src.connect(hp); hp.connect(lp); lp.connect(gain); gain.connect(ambience);
      return { src, hp, lp, gain, level: 0, freq: hi };
    };
    const t = ctx.currentTime;
    const g = {
      ctx, bus, master, rumbleCut, limit, ambience, effects, music, talkover,
      score:createEntryScore(ctx,music,work), cueAt:0, nextWheel:0, walkAfter:0, voices: new Set(), next: Object.create(null),
      beds: {
        air: layer(86, 420, .829), leaves: layer(968, 3473, 1.207),
        creek: layer(417, 2359, .919), mist: layer(1585, 5786, .735),
        roll: layer(103, 843, 1.023), cabin: layer(58, 163, .618, 2)
      },
      asleep: false, stopping: false, stride: 0, side: -1, last: t, heelAt: t,
      nextBird: t + rand(1.2, 4.1), nextWater: t + rand(.31, 1.85), nextBike: t,
      lastMix: -1, fountain: 0, bias: rand(0, 167.9), water: 0
    };
    function startBeds() {
      // Mix changes may already have arrived while the wind was building.
      // Bring all six layers up gently from silence at those latest levels.
      const now = ctx.currentTime;
      for (const b of Object.values(g.beds)) {
        b.src.buffer = air.value;
        b.gain.gain.cancelScheduledValues(now);
        b.gain.gain.setValueAtTime(0,now);
        b.gain.gain.setTargetAtTime(b.level,now,.09);
        b.src.start(now, rand(.03, air.value.duration - .03));
      }
      g.lastMix = -1;
    }
    if (work.ready(g,air,startBeds)) startBeds();
    return g;
  }

  function volume(b, t, level, freq, k) {
    const amp = Math.max(0, Math.min(.26, level));
    if (Math.abs(b.level - amp) > .00035 || (amp === 0 && b.level)) {
      b.gain.gain.setTargetAtTime(amp, t, k);
      b.level = amp;
    }
    if (Math.abs(b.freq - freq) > 5) {
      b.lp.frequency.setTargetAtTime(freq, t, .31);
      b.freq = freq;
    }
  }

  // One moving source for the most audible vehicle. Reuse the local wind
  // sample for tyre noise, adding a few low engine harmonics underneath.
  function roadSource(g) {
    const ctx = g.ctx, tyres = ctx.createBufferSource(), motor = ctx.createOscillator();
    const tread = ctx.createBiquadFilter(), engine = ctx.createGain(), mix = ctx.createGain();
    const pan = ctx.createStereoPanner?.();
    mix.gain.value = 0;
    mix.channelCount = 1; mix.channelCountMode = 'explicit';
    tyres.buffer = g.beds.roll.src.buffer; tyres.loop = true;
    tread.type = 'bandpass'; tread.Q.value = .58; tread.frequency.value = 930;
    tyres.connect(tread); tread.connect(mix);
    motor.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(9),
      new Float32Array([0,.23,.48,.05,.21,.03,.11,.04,.052])));
    motor.frequency.value = 52; engine.gain.value = .117;
    motor.connect(engine); engine.connect(mix);
    if (pan) { mix.connect(pan); pan.connect(g.ambience); }
    else mix.connect(g.ambience);
    tyres.start(); motor.start();
    return {tyres, motor, engine, tread, mix, pan};
  }
  function forgetCar(g, fade = 0) {
    const car = g.car;
    if (!car) return;
    const t = g.ctx.currentTime;
    if (fade) car.mix.gain.setTargetAtTime(0,t,fade/6);
    car.motor.onended = () => { car.mix.disconnect(); car.pan?.disconnect(); };
    car.tyres.stop(t + fade); car.motor.stop(t + fade);
    g.car = null;
  }
  function passing(g, t, x, z) {
    if (!g.beds.roll.src.buffer) return;
    // The collision list already separates the tunnel bores and the deck.
    // Ignore parked cars and vehicles on the other level of a crossing.
    let loudest = 0, vehicle = null;
    if (worldGain && state.traffic) for (const c of state.traffic) {
      if (!(c.speed > .45) || Math.abs(c.y - state.floor) > 2.65) continue;
      const dx = c.x - x, dz = c.z - z, d2 = dx * dx + dz * dz;
      if (d2 > 29 ** 2) continue;
      const level = (1 - d2 / 29 ** 2) * sat((c.speed-.45)/2.5) *
        (.57 + .43 * sat(c.speed / 12)) / (1 + .024 * d2);
      if (level > loudest) { loudest = level; vehicle = c; }
    }
    if (!vehicle) return forgetCar(g, .61);
    const a = g.car || (g.car = roadSource(g));
    const dx = vehicle.x - x, dz = vehicle.z - z, d = Math.max(1,Math.hypot(dx,dz));
    const side = (dx * Math.cos(state.yaw) + dz * Math.sin(state.yaw)) / d;
    const awaySpeed = (vehicle.u * dx + vehicle.v * dz) * vehicle.speed / d;
    const bus = vehicle.kind === 2, revs = sat(vehicle.speed / 13.1);
    const pitch = (bus ? 32 : 41) + 24 * revs + .68 * Math.sin(t * 4.3);
    a.pan?.pan.setTargetAtTime(side * .84,t,.083);
    a.motor.frequency.setTargetAtTime(pitch * 343 / (343 + awaySpeed),t,.113);
    a.engine.gain.setTargetAtTime(bus ? .184 : .117,t,.104);
    a.tread.frequency.setTargetAtTime(470 + revs * 868,t,.134);
    a.mix.gain.setTargetAtTime(.215 * loudest * (speaking ? .63 : 1),t,.106);
  }

  // Lake, river and the two recirculating fountain basins.
  const river = [
    [-484,-710], [-487,-626], [-478,-539], [-461,-438], [-454,-407],
    [-443,-379], [-426,-337], [-400,-312], [-387,-270], [-341,-212],
    [-323,-187], [-323,-170], [-270,-110]
  ];
  function waterside(x, z, winter) {
    const d = Math.hypot((x + 371) / 44, (z + 328) / 78);
    let stream = fade(d, 1.01, .72) * .714;
    if (x > -554 && x < -200 && z > -778 && z < -45) {
      for (let i = 1; i < river.length; i++) {
        const a = river[i - 1], b = river[i];
        const u = x - a[0], v = z - a[1], dx = b[0] - a[0], dz = b[1] - a[1];
        const r = sat((u * dx + v * dz) / (dx * dx + dz * dz));
        stream = Math.max(stream, .853 * fade(Math.hypot(u - r * dx, v - r * dz), 7, 32));
      }
    }
    // Only the open channel quietens under the snow. The pumps run year round.
    return Math.max(winter ? .43 * stream : stream,
      fade(Math.hypot(x - fountainShow.x, z - fountainShow.z), 16, 35),
      .81 * fade(Math.hypot(x - qingyunPool.x, z - qingyunPool.z), 10, 19));
  }

  function update(ctx) {
    state = ctx || {};
    const g = active;
    if (!g || g.asleep || g.stopping || hidden()) return;
    const t = g.ctx.currentTime;
    const dt = Math.max(0, Math.min(.128, t - g.last));
    g.last = t;
    const x = Number(state.x) || 0, z = Number(state.z) || 0;
    const speed = Math.min(45, Math.abs(Number(state.speed) || 0));
    const night = sat(Number(state.night) || 0);
    const inside = !!state.indoor, ride = !!state.ride, winter = state.season === 3;
    const bike = !ride && !inside && !!state.bike;
    const onGround = state.standing == null || !!state.standing;
    const fast = sat((speed - 1.3) / 5.9);
    const extra = state.film ? state.film.duration - 52.6 : 0;
    const luggage = state.film && !ride && speed > .82 && state.clock >= 41.29 + extra;
    if (state.film) syncFilm(g, state.clock, extra);
    else if (state.letter && musicGain) g.score.start('letter');
    // The spray and the music share a basin, not a volume control. Only
    // schedule a score within earshot. Quantize the fade to limit automation.
    let level = 0;
    if (musicGain && !inside && !ride && Number.isFinite(state.fountainClock)) {
      const dx = x - fountainShow.x, dz = z - fountainShow.z;
      const height2 = (state.altitude || 0)**2;
      const d2 = dx*dx + dz*dz + height2;
      if (d2 < 52**2) level = Math.round(fade(Math.sqrt(d2), 23, 29) * 64) / 64;
      else {
        // The garden is much smaller. Fade out before the neighbouring
        // dorm paths and use the same clock and player for both shows.
        const r2 = (x - qingyunPool.x)**2 + (z - qingyunPool.z)**2 + height2;
        if (r2 < 30**2) level = Math.round(fade(Math.sqrt(r2), 13.5, 16.5) * 50) / 64;
      }
    }
    if (level || g.fountain) g.score.fountain(state.fountainClock, level);
    g.fountain = level;
    syncWalkMusic(g);
    if (t - g.lastMix >= .08 || g.car && !state.traffic) {
      g.lastMix = t;
      passing(g,t,x,z);
      const a = g.beds, k = t + g.bias;
      const gust = .5 + .23 * Math.sin(.621 * k) + .16 * Math.sin(.224 * k + 1.3) + .079 * Math.cos(1.836 * k);
      const ripple = .92 + .129 * Math.sin(.833 * k) + .061 * Math.cos(2.986 * k);
      const outside = ride ? .126 : inside ? .186 : 1;
      g.water = (ride || inside) ? 0 : waterside(x, z, winter);
      const foliage = winter ? .383 : 1;
      const wind = (winter ? 1.082 : 1) * (1 - .326 * night);
      const roll = bike && onGround ? sat(speed / 5.34) : 0;
      const rpm = sat(speed / 13.1);
      const vehicle = ride ? .067 + .057 * rpm : inside ? .013 : 0;
      volume(a.air, t, (.037 + gust * .033) * outside * wind + .023 * roll,
        312 + 158 * gust + 231 * roll, .474);
      volume(a.leaves, t, (.014 + .026 * gust) * outside * foliage * wind,
        2790 + 1350 * gust, .61);
      volume(a.creek, t, g.water * .106 * ripple, 1625 + 573 * ripple, .451);
      volume(a.mist, t, g.water * .071 * (1.803 - ripple), 3584 + 1280 * gust, .43);
      volume(a.roll, t, .084 * roll + (ride ? .057 * rpm : 0),
        ride ? 433 + 453 * rpm : 618 + 541 * sat(speed / 9.6), .151);
      volume(a.cabin, t, vehicle, ride ? 99 + 81 * rpm + 4 * Math.sin(1.65 * k) : 129, .305);
    }
    if (luggage && t >= g.nextWheel) {
      // Two casters, a quiet roll and occasional joints in the paving.
      // Keep the spacing independent of the walker’s footfall rhythm.
      const gap = rand(.78,1.24) * 1.695 / Math.max(speed,1.45);
      g.nextWheel = t + gap;
      sound(g,gap+.13,.029,-.34,(noise,ring)=>{
        noise(0,gap+.13,.19,96,982,.098,gap*1.37);
        for (const at of [.118,.201]) {
          noise(at,.116,.57,85,961,.003,.03);
          ring(at+.008,.108,.126,343,244,.022);
          noise(at+.01,.086,.22,792,1914,.002,.013);
        }
      });
    }
    if (t >= g.nextBird) {
      const day = 1 - night;
      if (!ride && !inside && day > .246 && Math.random() < day * (winter ? .343 : .958)) {
        bird(g, day);
      }
      g.nextBird = t + rand(4.62, 12.48) + 4.5 * night;
    }
    if (t >= g.nextWater) {
      if (g.water > .213 && !ride && !inside) splash(g, true, g.water);
      g.nextWater = t + rand(.767, 3.623);
    }
    if (bike && onGround && speed > 1.252 && t >= g.nextBike) {
      g.nextBike = t + rand(.326, .765) / (.81 + .464 * fast);
      sound(g, .179, rand(.013, .023), .114, (noise, ring) => {
        const interval = .048 - .021 * fast;
        for (let j = 0; j < 3; j++) {
          const d = interval * j;
          noise(d, .023, .364, 1189, 4472, .001, .006);
          ring(d, .024, .103, 1124, 746, .004);
        }
      });
    }
    if (onGround && !bike && !ride && speed > .44 && t >= g.heelAt) {
      if (!g.stride) g.stride = .67;
      const cadence = Math.min(3.197, .969 + .811 * Math.sqrt(speed));
      g.stride += dt * cadence;
      if (g.stride >= 1) {
        g.stride = Math.max(.001, g.stride - 1 + rand(-.028, .028));
        g.side *= -1;
        step(g, fast, inside, winter, false, g.side);
      }
    } else g.stride = 0;
  }

  function pauseVoices(g) {
    for (const src of g.voices) {
      try { src.stop(); } catch (_) {}
    }
    g.voices.clear();
  }
  function requestState(g, method) {
    try {
      const result = g.ctx[method]();
      if (result && result.catch) result.catch(() => {});
    } catch (_) {}
  }
  function focus() {
    const g = active;
    if (!g || g.stopping) return;
    const t = g.ctx.currentTime, mute = hidden();
    g.asleep = mute;
    g.score.pause(mute);
    g.master.gain.cancelScheduledValues(t);
    if (mute) {
      syncWalkMusic(g);
      g.master.gain.setValueAtTime(0, t);
      pauseVoices(g);
      requestState(g, 'suspend');
    } else {
      g.last = t; g.lastMix = -1; g.stride = 0;
      if (g.ctx.state !== 'running') requestState(g, 'resume');
      g.master.gain.setValueAtTime(.00001, t);
      g.master.gain.setTargetAtTime(.74, t, .078);
      update(state);
    }
  }
  function hidePage(event) {
    away = true;
    if (event.persisted) focus();
    else enable(false);
  }
  function showPage() { away = false; focus(); }
  function shutdown(g) {
    g.stopping = true;
    g.cancelSample?.();
    g.walk?.enable(false);
    g.score.stop(.05);
    const t = g.ctx.currentTime;
    const finish = () => {
      pauseVoices(g);
      forgetCar(g);
      if (g.walk) {
        g.walk.stop(); g.walkLevel.disconnect();
      }
      for (const b of Object.values(g.beds)) {
        try { b.src.stop(); } catch (_) {}
        b.src.disconnect(); b.hp.disconnect(); b.lp.disconnect(); b.gain.disconnect();
      }
      for (const node of [g.ambience,g.effects,g.music,g.talkover,g.bus,g.rumbleCut,g.limit,g.master])
        node.disconnect();
      requestState(g, 'close');
    };
    if (g.asleep || g.ctx.state !== 'running' || hidden()) { finish(); return; }
    g.master.gain.cancelScheduledValues(t);
    g.master.gain.setTargetAtTime(.00001, t, .009);
    setTimeout(finish, 58);
  }

  function enable(on) {
    if (!on) {
      // A new graph starts with its own scene. Returning to the letter
      // must not revive a walk or a fountain on the first click.
      state = {};
      if (active) {
        const g = active; active = null;
        document.removeEventListener('visibilitychange', focus);
        window.removeEventListener('pagehide', hidePage);
        window.removeEventListener('pageshow', showPage);
        shutdown(g);
      }
      return false;
    }
    if (active) {
      if (!hidden() && (active.asleep || active.ctx.state !== 'running')) focus();
      return true;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return false;
    let ctx;
    try {
      ctx = new Audio({latencyHint: 'interactive'});
      active = createGraph(ctx);
    } catch (_) {
      if (ctx) requestState({ctx}, 'close');
      return false;
    }
    away = false;
    document.addEventListener('visibilitychange', focus);
    window.addEventListener('pagehide', hidePage);
    window.addEventListener('pageshow', showPage);
    focus();
    return true;
  }
  function voice(on) {
    speaking = !!on;
    if (!active) return;
    if (speaking) hush();
    active.talkover.gain.setTargetAtTime(1 - .63 * voiceGain * speaking,
      active.ctx.currentTime, speaking ? .034 : .27);
  }
  function mixVolume(world, effects, music=1, speech=1) {
    const quiet = musicGain === 0;
    worldGain=sat(world);effectsGain=sat(effects);
    musicGain=sat(music);voiceGain=sat(speech);
    if (!active) return;
    const t = active.ctx.currentTime;
    active.ambience.gain.setTargetAtTime(worldGain,t,.034);
    active.effects.gain.setTargetAtTime(effectsGain,t,.021);
    active.music.gain.setTargetAtTime(musicGain,t,.034);
    syncWalkMusic(active);
    voice(speaking);
    if (!musicGain) active.score.stop(.136);
    else if (quiet) update(state);
  }
  return {enable, update, play, mixVolume, pause, opening, seek, land, voice, landmark, hush};
}
