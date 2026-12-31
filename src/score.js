// 《九月的回信》 – original score for the envelope and the two arrival edits.
// All three parts share a lilting six-eight pulse. Each section stretches to
// land with its shot, so the long drive gets its own middle movement.
function arrivalMusic(kind, extra = 0) {
  // Bass and three open voices, in MIDI semitones. The upper staff below
  // uses pairs of [eighth within the bar, pitch]. Gaps are left for speech.
  const chords = {
    D:[38,57,62,66], F:[42,57,62,66], G:[43,55,59,66], A:[45,57,61,64],
    E:[40,55,59,62], B:[35,54,59,62], C:[37,57,61,64], S:[45,55,62,64],
    H:[47,59,62,67], M:[42,57,61,64], L:[40,57,62,67]
  };
  const notes = [];
  let time = 0;
  function phrase(length, harmony, tune, movement) {
    const bar = length / harmony.length, pulse = bar / 6;
    for (let i = 0; i < harmony.length; i++) {
      const [root, low, mid, high] = chords[harmony[i]];
      const start = time + bar * i;
      const at = (beat, part, key, velocity, sustain, pan) => {
        notes.push([start + pulse * beat, part, key, velocity, sustain, pan]);
      };
      const letter = movement === 'letter', walk = movement === 'walk';
      const rest = walk && (i === 1 || i === 2 || i === 3);
      const flowing = movement === 'bend' || movement === 'road' && i < 9;
      const swell = (letter ? .71 : rest ? .39 : 1) * (i % 4 === 3 ? .89 : 1);

      // Split hands and slight delays between strings leave the centre open.
      at(.02, 'felt', root, .145 * swell, bar * 1.04, -.08);
      if (!rest) {
        const harp = flowing ? [low,mid,high,mid,low,mid] : [low,null,mid,null,high,null];
        for (let j = 0; j < harp.length; j++) {
          if (harp[j] && !(letter && i % 4 === 3 && j > 2))
            at(j + (j % 2 ? .14 : .09), 'felt', harp[j], (.086 - j * .005) * swell,
              pulse * (flowing ? 3.1 : 4.9), -.32);
        }
      }
      if ((!letter || i >= 4 && i < 14) && !(movement === 'road' && i === 11)) {
        at(.11, 'bow', mid, .056 * swell, bar, .51);
        at(.24, 'bow', low - 12, .067 * swell, bar * .93, -.57);
      }
      if (flowing) {
        at(3.03, 'pluck', root + 12, .093 * swell, pulse * 2.38, -.12);
        if (i % 4 !== 3) at(4.56, 'pluck', high, .061, pulse * 1.64, .47);
      }
      const line = tune[i];
      for (let j = 0; j < line.length; j += 2) {
        const beat = line[j], pitch = line[j + 1], accent = j ? .155 : .187;
        const hold = Math.min(4.4, (line[j+2] ?? 7.3) - beat + .67);
        at(beat, 'felt', pitch, accent * swell, pulse * hold, .13);
        if (j === 0 && (i % 4 === 0 || walk || movement === 'gate' && i === 5))
          at(beat + .09, 'glass', pitch + 12, .031 * swell, 1.57, .38);
      }
    }
    time += length;
  }
  if (kind === 'letter') {
    phrase(39.2, 'DGBCFESADMGHBESD', [
      [.42,69,2.63,76,4,74], [1,71,3,66], [.07,69,2,73,3.56,74], [1.47,69],
      [.12,66,1.55,69,4,76], [.24,79,3,78,4.5,74], [.23,76,2.03,71], [1.4,73,3.2,69],
      [.18,74,3.5,78], [1,76,2.5,69], [.18,71,2.44,78,4.13,79], [2.2,74],
      [.17,73,1.53,69,3.06,66], [1.18,67,3,71], [.17,69,3,64], []
    ], 'letter');
  } else if (kind === 'land') {
    // A short answer for direct entry and skipped films.
    phrase(2.54, 'D', [[.21,69,1.14,76,2.21,74]], 'walk');
  } else {
    phrase(20.55, 'DGFBHEDCGFES', [
      [.77,69,2.71,76,4.1,74], [1,71,3,66], [.13,69,1.56,73,3.05,74], [1.2,66,4,69],
      [.69,71,3,78], [.16,79,1.58,78,3.03,74], [1.08,76,3.18,69], [.12,73],
      [.31,71,1.42,74,3.6,78], [.05,76,2,69], [.5,67,1.46,71,3.03,76], [1,74,4.4,69]
    ], 'gate');
    if (extra > 0) {
      phrase(extra, 'BMGDEAFHBGELMGFESA', [
        [.14,78,1.49,74,3.24,73], [1,69,3,76], [.25,71,2.5,74,4,79], [1.2,78],
        [.08,76,3,71], [.53,73,2,76,4.5,81], [1,78,3,74], [.23,71,4.5,69],
        [.24,66,2.05,71,3.26,73], [1,74,4.52,78], [.2,79,3,76], [1,74],
        [.16,69,2,73,4,76], [.03,79,1.55,78,3.1,74], [1.27,69,3,66],
        [.52,67,2,71,3.57,74], [.25,76,3,74,4.01,71], [1.2,73,3,69]
      ], 'bend');
    }
    phrase(19.85, 'DFGABHDEMGSA', [
      [.12,74,1.53,78,4.03,81], [.2,76,2.07,73], [1,71,2.53,74,4,78], [.46,76,3,69],
      [.11,73,2.56,74,4,78], [1,79,3,74], [.48,76,3.17,69], [1.2,71,3,67],
      [.15,69,2,73,3.54,76], [1,71], [.13,69,2.42,64], []
    ], 'road');
    // The latch, suitcase handle and greeting sit in the quiet centre.
    phrase(12.2, 'GEBSDD', [
      [.52,71,2.85,74], [], [], [], [.04,69,1.84,76,3.23,74], [.33,78,2.44,74]
    ], 'walk');
  }
  notes.sort((a, b) => a[0] - b[0]);
  return {notes, length:time};
}

// Fragments of the letter heard on foot. The lower night answers leave
// more empty space for the water and wind. Each row is a bass note and
// two distinct lines for the same view, with onsets in seconds.
function campusInterlude(place, dark) {
  const part = {
    main:[38,[.26,69,1.1,76,1.69,74,3.05,78,4.58,74],[.42,66,2.21,69,3.15,64,5.23,62]],
    lake:[43,[.42,71,1.63,78,2.41,79,3.88,74,5.67,71],[.66,62,2.09,69,3.57,66,5.76,59]],
    bo:[40,[.25,67,1.44,71,2.76,66,3.95,62],[.23,59,1.83,66,3.16,64,5.47,55]],
    ginkgo:[35,[.23,66,1.26,74,1.81,73,2.62,69,4.35,71],[.33,62,1.72,57,3.08,66,4.81,59]]
  }[place];
  if (!part) return null;
  const line = part[dark ? 2 : 1], notes = [[.02,'felt',part[0],.078,3.6,-.16]];
  for (let j = 0; j < line.length; j += 2) {
    const time = line[j], key = line[j+1];
    notes.push([time,'felt',key,.089-j*.004,2.3,.17]);
    if (j % 4 === 0) notes.push([time+.26, dark?'glass':'pluck',
      key + (dark ? 12 : -12), dark?.022:.041,1.64,-.46]);
  }
  return {notes};
}

// 《水光回旋》. Four bars per circuit. The crown rises in broken
// chords, the two fans answer each other, then the rim chases in eighths.
function fountainMusic() {
  const notes = [], bar = fountainShow.phrase / 4;
  const harmony = [
    [41,57,60,67],[45,57,64,69],[38,57,62,65],[43,58,62,69],
    [46,58,65,69],[45,60,64,67],[43,58,62,65],[36,58,62,67],
    [38,57,60,65],[46,57,62,65],[43,58,62,69],[36,55,62,64]
  ];
  const lines = [
    [0,69,3,72,5,79],[1,76,4,72],[0,74,2,77,5,81],[0,79,5,74,7,72],
    [0,77,3,81,6,79],[0,76,3,72,6,69],[0,70,3,74,6,77],[0,76,2,74,5,67],
    [0,69,2,74,3,77,6,76],[0,74,2,72,3,69,6,65],[0,67,2,70,4,74,6,81],[0,79,3,76,5,72]
  ];
  harmony.forEach(([bass,lo,mid,hi], i) => {
    const at = (step, part, key, amp, hold, pan) =>
      notes.push([(i + step / 8) * bar, part, key, amp, hold * bar / 8, pan]);
    at(0, 'felt', bass, .165, 7, -.12);
    at(.08, 'bow', mid - 12, .067, 7, .2);
    const pattern = i < 4 ? [lo,mid,hi,mid] : i < 8 ? [hi,mid,lo,mid] : [lo,mid,hi,mid,hi,mid,lo,mid];
    pattern.forEach((key,j) => at(j * 8 / pattern.length, 'pluck', key,
      i < 8 ? .079 : .062, 2.6, i < 8 ? -.32 : .55 * Math.sin(j * Math.PI / 4)));
    const line = lines[i], side = i < 4 ? .15 : i % 2 ? -.36 : .36;
    for (let j = 0; j < line.length; j += 2) {
      const step = line[j], key = line[j+1];
      at(step, 'felt', key, j ? .16 : .2, (line[j+2] ?? 8) - step + .6, side);
      if (!j || i >= 8 && j === 4) at(step + .12, 'glass', key + 12, .046, 4, -side);
    }
  });
  notes.sort((a,b) => a[0] - b[0]);
  return {notes, length: 3 * fountainShow.phrase};
}

// Two original, unhurried walking pieces. Build the next page of music
// only when it is needed. The rests let the footsteps and birds through.
function walkMiniature(index) {
  const notes = [];
  const put = (at, part, key, level, seconds, pan) =>
    notes.push([at,part,key,level,seconds,pan]);
  let length;
  if (index === 1) {
    // 《玉兰窗下》. A nylon-string rocking figure in 6/8. The answering
    // piano enters after the first bar. A higher voice takes the middle eight.
    const voices = {
      C:[36,55,62,64], G:[35,55,59,62], A:[33,52,60,64], E:[40,55,59,62],
      F:[41,53,60,64], D:[38,53,60,65], S:[43,55,60,62], B:[43,53,59,62],
      H:[40,55,60,64], L:[38,57,62,66], M:[41,56,60,65], T:[36,55,60,64]
    };
    const bars = 'CGAEFDSB' + 'CHAFDLSB' + 'FEADFMHS' + 'CGAFDSCT';
    const tune = [
      [],[3,67,5,71],[0,76,2,72,4,71],[0,67,4,64],
      [0,69,3,72,5,74],[0,77,2,76,4,72],[1,69,3,67],[2,62,4,67],
      [0,72,3,76,5,79],[0,83,2,79,3.5,76],[0,74,2,72,5,69],[0,67,3,69],
      [0,65,2,69,3,72],[0,76,2.5,74,4,69],[0,72,3,67],[2,71,4,74],
      [0,81,2,79,4,76],[1,74,3,71,5,67],[0,72,3,76,4.5,79],[0,77,3,72],
      [0,69,2,72,4,76],[0,80,3,77,5,72],[0,76,4,67],[0,69,3,74],
      [0,76,2,72,4,67],[1,71,3,74],[0,76,3,72,5,69],[0,67,3,64],
      [0,65,2,69,4,72],[0,74,3,67],[0,72,3,64],[0,60]
    ];
    const beat = .398;
    length = bars.length * 6 * beat;
    for (let i = 0; i < bars.length; i++) {
      const chord = voices[bars[i]], line = tune[i], t = i * 6 * beat;
      const middle = i >= 16 && i < 24, close = i >= 30;
      const gain = (middle ? 1.04 : close ? .77 : .93) * (i % 4 === 3 ? .92 : 1);
      put(t,'felt',chord[0],.205*gain,2.34,-.13);
      const pattern = close ? [1,2,3] : i%2 ? [1,2,3,2,1] : [1,3,2,1,2,3];
      pattern.forEach((voice,k) => {
        if (i===31 && k>1) return;
        put(t+k*beat+.021+.012*Math.sin(i*3.2+k),'nylon',chord[voice],
          (k===3?.186:k===0?.152:.119)*gain,1.47,-.32+.13*voice);
      });
      if (middle || i%8===4) put(t+.09,'bow',chord[1]-12,.048*gain,1.96,-.27);
      for (let k=0; k<line.length; k+=2) {
        const start = line[k], note = line[k+1], end = line[k+2] ?? 6.6;
        put(t+start*beat+.037,'felt',note,(k?.232:.288)*gain,(end-start)*beat+.22,.13);
        if (!k && (middle && i%2===0 || i===10 || i===30))
          put(t+start*beat+.068,'glass',note+12,.051*gain,1.5,.33);
      }
    }
  } else {
    // 《桥边晚风》. A cantabile line in four. The bowed bass and distant
    // treble trade places before the last phrase settles over the tonic.
    const voices = {
      B:[34,53,57,62], G:[31,50,58,62], E:[39,55,58,62], C:[36,51,58,63],
      D:[38,53,57,60], A:[33,53,60,65], F:[41,51,57,60], H:[38,53,58,62],
      S:[41,53,58,60], M:[39,54,58,63], T:[34,53,58,62]
    };
    const bars='BEHSGECF'+'GDAECMHS'+'BEGHCFBT';
    const tune=[
      [1.5,65,3,69],[0,70,2.5,67],[0,65,1,62,3,60],[0,65],
      [0,67,1.5,69,2,70],[0,74,3,72],[0,70,2,67,3.5,63],[0,65],
      [0,62,2,58,3,60],[0,65,1.5,69,3,72],[0,77,2.5,72],[0,74,3,70],
      [0,67,1.5,70,2,75],[0,78,2,75,3,70],[0,74,1.5,72,3,65],[0,70,2,72],
      [0,77,2,74,3.5,69],[0,70,2.5,67],[0,65,2,62,3,58],[0,60,2,62],
      [0,63,1.5,67,3,70],[0,69,2.5,65],[0,70,2,62],[0,58]
    ];
    const beat=.876;
    length=bars.length*4*beat;
    for (let i=0; i<bars.length; i++) {
      const [bass,lo,mid,hi]=voices[bars[i]], t=i*4*beat, line=tune[i];
      const gain=i<2?.84:i>21?.72:i<8?.93:1;
      put(t,'felt',bass,.207*gain,3.48,-.21);
      put(t+.043,'felt',mid,.126*gain,2.88,.15);
      put(t+.079,'felt',hi,.136*gain,2.79,.2);
      if (i!==23) {
        put(t+.11,'bow',lo,.066*gain,2.91,-.36);
        put(t+beat*2+.024,'felt',lo,.139*gain,1.66,-.08);
        if (i%4!==3) put(t+beat*2.54,'glass',hi+12,.059*gain,1.57,.31);
      }
      for (let k=0; k<line.length; k+=2) {
        const start=line[k], note=line[k+1], duration=((line[k+2]??3.97)-start)*beat;
        const high=i>=8 && i<16;
        put(t+start*beat+.048,high?'felt':'air',note,
          (k?.88:1)*gain*(high?.3:.161),duration*.88,.08);
        if (!k && i%4===0) put(t+start*beat+.085,'glass',note+12,.047*gain,1.86,-.23);
      }
    }
  }
  // Match the perceived level of the mono walk recording after the
  // stereo room return. Keep ample headroom for simultaneous scenery.
  for (const row of notes) row[3]*=index===1?1.11:1.32;
  return {notes:notes.sort((a,b)=>a[0]-b[0]),length};
}

// The audio clock can look ahead by more than a second. Spend that time
// making short blocks between UI turns, with the next note ahead of wind
// noise. Close both ports when idle. Offline rendering needs all sources
// scheduled before startRendering() and has no wall-clock deadline.
function audioSampleQueue(ctx) {
  const offline = typeof ctx.startRendering === 'function' || typeof MessageChannel === 'undefined';
  const jobs = [];
  let channel = null, paused = false;
  function step(slot) {
    const result = slot.build.next();
    if (result.done) { slot.value = result.value; slot.build = null; }
  }
  function schedule() {
    if (paused || !jobs.length) {
      channel?.port1.close(); channel?.port2.close(); channel = null;
    } else if (!channel) {
      const turn = channel = new MessageChannel();
      turn.port1.onmessage = () => {
        if (channel !== turn) return;
        const task = jobs[jobs.length - 1], until = performance.now() + 1.35;
        // Also bound work on browsers exposing a coarse privacy clock.
        for (let left = 24; left && task.slot.build; left--) {
          step(task.slot);
          if (performance.now() >= until) break;
        }
        if (!task.slot.build) {
          jobs.pop(); task.owner.cancelSample = null;
          task.resume();
          schedule();
        }
        if (channel === turn) turn.port2.postMessage(0);
      };
      turn.port2.postMessage(0);
    }
  }
  function ready(owner, slot, resume) {
    if (!slot.build) return true;
    if (offline) {
      while (slot.build) step(slot);
      return true;
    }
    if (!owner.cancelSample) {
      const task = {owner, slot, resume};
      jobs.push(task);
      owner.cancelSample = () => {
        jobs.splice(jobs.indexOf(task), 1); owner.cancelSample = null;
        schedule();
      };
      schedule();
    }
    return false;
  }
  return {ready, pause(on) { paused = on; schedule(); }};
}

// Keep the inner sample loops in ordinary functions. Suspending at a
// block boundary leaves phasors and filters continuous across UI turns.
function* audioBlocks(length, size, fill) {
  for (let i = 0; i < length; i += size) {
    fill(i, Math.min(i + size, length));
    yield;
  }
}

// A few short mono samples generated once per performance. Each mode has
// its own loss and tuning; paired strings beat gently against one another.
function* arrivalInstrument(ctx, part) {
  const specs = {
    felt:[60,3.34,.004,[
      [1,.47,1.56],[1.0018,.22,1.11],[2.0007,.28,.96],[2.004,.098,.78],
      [3.003,.146,.67],[4.006,.065,.49],[5.012,.031,.38],[6.023,.035,.23],
      [7.036,.024,.18],[9.07,.032,.067],[11.13,.015,.042]
    ]],
    glass:[81,2.34,.007,[[1,.57,1.19],[1.001,.16,.99],[2.007,.14,.46],
      [3.978,.113,.23],[5.66,.053,.133],[8.41,.036,.077]]],
    pluck:[54,1.6,.002,[[1,.47,.34],[2,.23,.241],[3,.19,.37],[4,.094,.19],
      [5,.086,.164],[7,.047,.128],[9,.031,.086]]],
    nylon:[57,2.87,.003,[[1,.58,.81],[1.0016,.108,.58],[2.0004,.212,.39],
      [3.001,.071,.41],[4.003,.107,.27],[5.006,.043,.19],[7.021,.026,.089],[9.03,.014,.073]]],
    air:[67,5.45,.061,[[1,.49,12],[2,.093,6],[3,.052,4.6],[4,.029,2.1],
      [5,.012,1.1],[.985,.047,.097],[2.061,.024,.112]]],
    bow:[55,5.6,.045,[[.9974,.272,14],[1.0021,.25,13],[2.004,.142,15],
      [1.9968,.16,12],[3.003,.104,8],[2.99,.071,13],[4.009,.066,12],
      [4.984,.04,9],[6.011,.047,11],[6.986,.017,12],[8.013,.021,10]]]
  };
  const [root, seconds, attack, modes] = specs[part];
  const rate = 24000, step = 2 * Math.PI * 440 * 2 ** ((root - 69) / 12) / rate;
  const sample = ctx.createBuffer(1, Math.ceil(seconds * rate), rate);
  const data = sample.getChannelData(0);
  for (const [multiple, level, decay] of modes) {
    // Rotate and attenuate the phasor, without calling trig per sample.
    const damp = Math.exp(-1 / (rate * decay));
    const a = Math.cos(multiple * step) * damp, b = Math.sin(multiple * step) * damp;
    let x = level, y = 0;
    yield* audioBlocks(data.length, 8192, (from, to) => {
      let u=x, v=y;
      for (let i=from; i<to; i++) {
        data[i] += v;
        const next = u * a - v * b;
        v = u * b + v * a;
        u = next;
      }
      x=u; y=v;
    });
  }
  if (part === 'air') {
    // A breath blooms into a small vibrato rather than a constant sine.
    let noise=2718, previous=0;
    // Read from lower, still unmodified sample positions.
    yield* audioBlocks(data.length, 1024, (from, to) => {
      for (let i=data.length-1-from; i>=data.length-to; i--) {
        const t=i/rate, swell=Math.min(1,t*1.86);
        noise=(Math.imul(1664525,noise)+1013904223)>>>0;
        previous+=.24*(noise/2147483648-1-previous);
        const v=Math.sin(t*29.4+.72*Math.sin(t*2.76));
        const position=i-6+swell*v*4, k=Math.floor(position), mix=position-k;
        data[i]=((data[k]||0)*(1-mix)+(data[k+1]||0)*mix)*(1+.046*v*swell)+previous*.022;
      }
    });
  }
  yield* audioBlocks(data.length, 4096, (from, to) => {
    for (let i=from; i<to; i++)
      data[i] *= Math.min(1, i / (rate * attack), (data.length - i) / (rate * .04));
  });
  return {sample, root};
}

// Short, decorrelated room tails. The direct sound keeps its position.
function* arrivalImpulse(ctx) {
  const rate = ctx.sampleRate;
  const response = ctx.createBuffer(2, Math.floor(rate * .82), rate);
  const loss = Math.exp(-6.31 / rate), mix = Math.sqrt(44100 / rate);
  let seed = 19490901;
  for (let c = 0; c < 2; c++) {
    const out = response.getChannelData(c);
    let lp = 0, gain = .009 * mix;
    yield* audioBlocks(out.length, 2048, (from, to) => {
      for (let i=Math.max(from,Math.floor(rate*.031)); i<to; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        lp += .28 * (seed / 2147483648 - 1 - lp);
        out[i] = lp * gain;
        gain *= loss;
      }
    });
    out[Math.floor(rate * (.019 + .003 * c))] = .14;
    out[Math.floor(rate * (.043 - .006 * c))] = -.09;
  }
  return response;
}
function arrivalRoom(ctx) {
  const room = ctx.createConvolver();
  room.normalize = false;
  return room;
}

// Schedule a little ahead on the audio clock rather than quantising notes
// to animation frames. One transport per graph; ducking and user levels are
// downstream, so they also affect notes already ringing.
function createEntryScore(ctx, output, work = audioSampleQueue(ctx)) {
  const samples = new Map();
  const impulse = {build:arrivalImpulse(ctx)};
  let run = null, waterMusic;
  function play(song, [at, part, key, velocity, duration, pan], origin) {
    if (song.room && !song.room.buffer) {
      if (!work.ready(song, impulse, song.queue)) return false;
      song.room.buffer = impulse.value;
    }
    if (!samples.has(part)) samples.set(part, {build:arrivalInstrument(ctx, part)});
    const slot = samples.get(part);
    if (!work.ready(song, slot, song.queue)) return false;
    const {sample, root} = slot.value;
    const ratio = 2 ** ((key - root) / 12), bowed = part === 'bow', breath = part === 'air';
    const start = origin + at, now = Math.max(ctx.currentTime, start);
    const release = bowed ? .46 : .25, end = start + Math.min(sample.duration / ratio, duration + release);
    if (now > end - .015) return;
    const src = ctx.createBufferSource(), level = ctx.createGain();
    const side = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    src.buffer = sample;
    src.playbackRate.value = ratio;
    src.connect(level);
    if (side) {
      side.pan.value = pan;
      level.connect(side); side.connect(song.bus);
    } else level.connect(song.bus);

    // Catch up gently after a seek, including in the middle of a chord.
    const peak = Math.min(end - .01, Math.max(now + .003, start + (bowed ? .32 : breath ? .152 : .005)));
    const stop = Math.max(peak, end - release);
    const strength = .61 * velocity * Math.min(1, (end - peak) / release);
    level.gain.setValueAtTime(0, now);
    level.gain.linearRampToValueAtTime(strength, peak);
    level.gain.setValueAtTime(strength, stop);
    level.gain.linearRampToValueAtTime(0, end);
    song.live.add(src);
    src.onended = () => {
      song.live.delete(src);
      src.disconnect(); level.disconnect(); side?.disconnect();
    };
    src.start(now, (now - start) * ratio);
    src.stop(end);
  }
  function stop(fade = 0) {
    const song = run;
    if (!song) return;
    run = null;
    song.cancelSample?.();
    clearInterval(song.timer);
    const t = ctx.currentTime;
    if (fade) {
      song.bus.gain.cancelScheduledValues(t);
      song.bus.gain.setTargetAtTime(0, t, fade / 6);
      // Release the impulse response once its tail has died away.
      setTimeout(() => { song.bus.disconnect(); song.room?.disconnect(); },
        1000 * (fade + .82));
    } else {
      song.bus.disconnect();
      song.room?.disconnect();
    }
    for (const src of song.live) src.stop(t + fade);
  }
  function start(kind, clock = 0, extra = 0, part = null) {
    if (!part && run?.kind === kind && (kind !== 'film' ||
        run.extra === extra && Math.abs(ctx.currentTime - run.origin - clock) < .28)) return;
    stop(kind === 'film' && run?.kind === 'film' ? .043 : .34);
    const {notes, length} = part || arrivalMusic(kind, extra);
    const bus = ctx.createGain();
    // The outdoor fragments have their own offset echo and no room nodes.
    const room = !part && ctx.createConvolver ? arrivalRoom(ctx) : null;
    bus.connect(output);
    if (room) { bus.connect(room); room.connect(output); }
    let origin = ctx.currentTime + .022 - clock;
    const song = run = {kind, extra, origin, bus, room, live:new Set()};
    bus.gain.setValueAtTime(0, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(1, ctx.currentTime + .092);
    let index = 0, lap = kind === 'fountain' ? Math.floor(clock / length) * length : 0;
    while (index < notes.length && lap + notes[index][0] + 3.6 < clock) index++;
    function queue() {
      if (run !== song || song.cancelSample) return;
      // Preserve the first attack on a cold device. Film cuts and fountain
      // jets instead keep their absolute clock, including after a seek.
      if (!index && !lap && kind !== 'film' && kind !== 'fountain' && origin < ctx.currentTime)
        song.origin = origin = ctx.currentTime + .012;
      const until = ctx.currentTime + 1.31;
      while (index < notes.length && origin + lap + notes[index][0] < until) {
        if (play(song, notes[index], origin + lap) === false) return;
        index++;
        if (index === notes.length && (kind === 'letter' || kind === 'fountain')) {
          index = 0; lap += length;
        }
      }
      if (index === notes.length) {
        clearInterval(song.timer);
        song.queue=null;
      }
    }
    song.queue=queue;
    song.timer = setInterval(queue, 275);
    queue();
  }
  // The AudioContext clock stops with the page. Stop the scheduler too,
  // keeping the next note and its clock origin intact for the same tab.
  function pause(asleep) {
    work.pause(asleep);
    if (!run?.queue) return;
    if (asleep) {
      clearInterval(run.timer);
      run.timer=null;
    } else if (run.timer===null) {
      run.timer=setInterval(run.queue,275);
      run.queue();
    }
  }
  function hush() {
    if (run?.kind === 'interlude' || run?.kind === 'land') stop(.49);
  }
  function fountain(clock, level) {
    if (!level) {
      if (run?.kind === 'fountain') stop(.36);
      return;
    }
    const t = ctx.currentTime;
    // Rejoin at the current water pattern after a teleport or tab pause.
    // AudioContext time can also outrun the capped simulation on slow GPUs.
    if (run?.kind !== 'fountain' || Math.abs(t - run.origin - clock) > .5) {
      start('fountain', clock, 0, waterMusic ??= fountainMusic());
      run.bus.gain.cancelScheduledValues(t);
      run.bus.gain.setValueAtTime(0, t);
    }
    if (run.level !== level) {
      run.level = level;
      run.bus.gain.setTargetAtTime(level, t, .085);
    }
  }
  // Share the sample bank with the walking pieces, but give them a
  // separate transport so a landmark cue never rewinds the music.
  const walk=(bus,first,data)=>createWalkPlayer(ctx,bus,play,first,data);
  return {start, stop, hush, fountain, walk, pause};
}

// One low-rate scheduler for the outdoor playlist. All timing, including
// the crossfades, is on the suspended AudioContext clock. Never expand a
// whole instrumental piece to PCM or load the recording on the title.
function createWalkPlayer(ctx, output, play, first, recording) {
  const room=ctx.createConvolver ? arrivalRoom(ctx) : null;
  const song={bus:ctx.createGain(),live:new Set(),room,queue};
  song.bus.connect(output);
  if (room) { song.bus.connect(room); room.connect(output); }
  let next=first, boundary=ctx.currentTime+.05, origin, notes=[], cursor=0;
  let wave, loading=false, failed=!recording||!ctx.decodeAudioData, timer=null, closed=false;
  async function prepare() {
    loading=true;
    try {
      const raw=atob(recording.split(',')[1]), bytes=new Uint8Array(raw.length);
      for (let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
      const buffer=await ctx.decodeAudioData(bytes.buffer);
      if (!buffer?.duration) failed=true;
      else if (!closed) wave=buffer;
    } catch { failed=true; } // The other two pieces do not need an MP3 decoder.
    loading=false;
    if (timer!==null) queue();
  }
  function recorded(at) {
    const src=ctx.createBufferSource(), level=ctx.createGain();
    const end=at+wave.duration, fade=Math.min(2.2,wave.duration*.25);
    src.buffer=wave; wave=null;
    src.connect(level); level.connect(output);
    level.gain.setValueAtTime(0,at);
    level.gain.linearRampToValueAtTime(1,at+fade);
    level.gain.setValueAtTime(1,end-fade);
    level.gain.linearRampToValueAtTime(0,end);
    song.live.add(src);
    src.onended=()=>{song.live.delete(src);src.disconnect();level.disconnect()};
    src.start(at);
    return end-fade*.67;
  }
  function queue() {
    if (timer===null || song.cancelSample) return;
    const now=ctx.currentTime, until=now+1.65;
    if (next===0 && !failed && !wave && !loading && boundary<now+7) prepare();
    if (boundary<until && cursor===notes.length) {
      if (next===0 && failed) next=1;
      if (next===0 && !wave) return;
      origin=Math.max(boundary,now+.036);
      if (next===0) {
        boundary=recorded(origin);
        notes=[];
      } else {
        const page=walkMiniature(next);
        notes=page.notes;
        boundary=origin+page.length-(next===2?1.18:0);
      }
      cursor=0;
      next=(next+1)%3;
    }
    // Keep the opening transient even if the very first instrument took
    // longer than the initial 50 ms lead. Shift its end by exactly as much.
    if (!cursor && notes.length && origin<now && now-origin<.5) {
      boundary+=now+.012-origin;
      origin=now+.012;
    }
    // Menus and indoor visits can leave a long gap in the schedule.
    while (cursor<notes.length && origin+notes[cursor][0]<now-4) cursor++;
    while (cursor<notes.length && origin+notes[cursor][0]<until) {
      if (play(song,notes[cursor],origin)===false) return;
      cursor++;
    }
  }
  function enable(on) {
    if (closed || on===(timer!==null)) return;
    if (on) { timer=setInterval(queue,315); queue(); }
    else { clearInterval(timer); timer=null; song.cancelSample?.(); }
  }
  function stop() {
    enable(false);closed=true;wave=null;
    for (const src of song.live) src.stop();
    song.bus.disconnect(); room?.disconnect();
  }
  return {enable,stop};
}
