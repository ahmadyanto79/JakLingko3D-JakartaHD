// Procedural Web Audio Engine: Roaring Exhaust & Engine, Wind Rush, Jakarta Street Ambience, SFX & Fun Background Music
window.AUDIO = (() => {
  let ctx = null;
  let initialized = false;
  let masterGain, engineBus, ambientBus, musicBus, sfxBus;

  // Engine & Exhaust Nodes
  let engSubOsc, engGrowlOsc1, engGrowlOsc2, engFilter, engExhaustRes, engGain, engDist;
  // Wind & Road & Street & Rain Ambience Nodes
  let windFilter, windGain, roadFilter, roadGain, streetFilter, streetGain;
  let rainRoofFilter, rainRoofGain, rainHissFilter, rainHissGain;
  // Horn Nodes
  let hornOsc1, hornOsc2, hornGain;

  let musicPlaying = true;
  let musicTrack = 0; // 0: Jakarta Funk Groove, 1: Pantura Koplo Beat, 2: Santai Senja
  let musicStep = 0;
  let nextNoteTime = 0;
  let hornActive = false;
  let lastThrottle = 0;
  let crackleCooldown = 0;
  let thunderCooldown = 8;

  const volumes = { master: 0.85, engine: 0.78, ambient: 0.72, music: 0.55 };

  function makeDistortionCurve(amount = 45) {
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  function createNoiseBuffer(seconds = 3) {
    const len = ctx.sampleRate * seconds;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.96900 * b2 + w * 0.1538520;
      b3 = 0.86650 * b3 + w * 0.3104856;
      b4 = 0.55000 * b4 + w * 0.5329522;
      data[i] = (b0 + b1 + b2 + b3 + b4 + w * 0.115926) * 0.16;
    }
    return buf;
  }

  function init() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();

    masterGain = ctx.createGain();
    masterGain.gain.value = volumes.master;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.ratio.value = 5;
    masterGain.connect(comp);
    comp.connect(ctx.destination);

    engineBus = ctx.createGain();  engineBus.gain.value = volumes.engine;  engineBus.connect(masterGain);
    ambientBus = ctx.createGain(); ambientBus.gain.value = volumes.ambient; ambientBus.connect(masterGain);
    musicBus = ctx.createGain();   musicBus.gain.value = volumes.music;    musicBus.connect(masterGain);
    sfxBus = ctx.createGain();     sfxBus.gain.value = 0.85;               sfxBus.connect(masterGain);

    // 1. Engine + Roaring Exhaust (Knalpot Meraung!)
    engSubOsc = ctx.createOscillator();
    engSubOsc.type = 'triangle';
    engSubOsc.frequency.value = 34;

    engGrowlOsc1 = ctx.createOscillator();
    engGrowlOsc1.type = 'sawtooth';
    engGrowlOsc1.frequency.value = 68;

    engGrowlOsc2 = ctx.createOscillator();
    engGrowlOsc2.type = 'sawtooth';
    engGrowlOsc2.frequency.value = 102;

    engDist = ctx.createWaveShaper();
    engDist.curve = makeDistortionCurve(36);
    engDist.oversample = '2x';

    engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.value = 180;
    engFilter.Q.value = 3.2;

    engExhaustRes = ctx.createBiquadFilter();
    engExhaustRes.type = 'peaking';
    engExhaustRes.frequency.value = 145;
    engExhaustRes.Q.value = 2.4;
    engExhaustRes.gain.value = 8.0;

    engGain = ctx.createGain();
    engGain.gain.value = 0.12;

    const subGain = ctx.createGain(); subGain.gain.value = 0.55;
    const g1Gain = ctx.createGain();  g1Gain.gain.value = 0.42;
    const g2Gain = ctx.createGain();  g2Gain.gain.value = 0.28;

    engSubOsc.connect(subGain); subGain.connect(engDist);
    engGrowlOsc1.connect(g1Gain); g1Gain.connect(engDist);
    engGrowlOsc2.connect(g2Gain); g2Gain.connect(engDist);
    engDist.connect(engFilter);
    engFilter.connect(engExhaustRes);
    engExhaustRes.connect(engGain);
    engGain.connect(engineBus);

    engSubOsc.start();
    engGrowlOsc1.start();
    engGrowlOsc2.start();

    // 2. Wind Rush, Tire Road Noise, Rain Patter & Jakarta Street Ambience
    const noiseBuf = createNoiseBuffer(4);

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf; windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 260;
    windFilter.Q.value = 0.85;
    windGain = ctx.createGain();
    windGain.gain.value = 0.04;
    windSrc.connect(windFilter); windFilter.connect(windGain); windGain.connect(ambientBus);
    windSrc.start();

    const roadSrc = ctx.createBufferSource();
    roadSrc.buffer = noiseBuf; roadSrc.loop = true;
    roadFilter = ctx.createBiquadFilter();
    roadFilter.type = 'lowpass';
    roadFilter.frequency.value = 140;
    roadGain = ctx.createGain();
    roadGain.gain.value = 0.01;
    roadSrc.connect(roadFilter); roadFilter.connect(roadGain); roadGain.connect(ambientBus);
    roadSrc.start();

    const streetSrc = ctx.createBufferSource();
    streetSrc.buffer = noiseBuf; streetSrc.loop = true;
    streetFilter = ctx.createBiquadFilter();
    streetFilter.type = 'bandpass';
    streetFilter.frequency.value = 620;
    streetFilter.Q.value = 0.55;
    streetGain = ctx.createGain();
    streetGain.gain.value = 0.065;
    streetSrc.connect(streetFilter); streetFilter.connect(streetGain); streetGain.connect(ambientBus);
    streetSrc.start();

    const rainRoofSrc = ctx.createBufferSource();
    rainRoofSrc.buffer = noiseBuf; rainRoofSrc.loop = true;
    rainRoofFilter = ctx.createBiquadFilter();
    rainRoofFilter.type = 'bandpass';
    rainRoofFilter.frequency.value = 420;
    rainRoofFilter.Q.value = 0.7;
    rainRoofGain = ctx.createGain();
    rainRoofGain.gain.value = 0.0;
    rainRoofSrc.connect(rainRoofFilter); rainRoofFilter.connect(rainRoofGain); rainRoofGain.connect(ambientBus);
    rainRoofSrc.start();

    const rainHissSrc = ctx.createBufferSource();
    rainHissSrc.buffer = noiseBuf; rainHissSrc.loop = true;
    rainHissFilter = ctx.createBiquadFilter();
    rainHissFilter.type = 'highpass';
    rainHissFilter.frequency.value = 2200;
    rainHissGain = ctx.createGain();
    rainHissGain.gain.value = 0.0;
    rainHissSrc.connect(rainHissFilter); rainHissFilter.connect(rainHissGain); rainHissGain.connect(ambientBus);
    rainHissSrc.start();

    // 3. Dual-Tone Indonesian Angkot Klakson
    hornOsc1 = ctx.createOscillator(); hornOsc1.type = 'sawtooth'; hornOsc1.frequency.value = 370;
    hornOsc2 = ctx.createOscillator(); hornOsc2.type = 'sawtooth'; hornOsc2.frequency.value = 466;
    const hornFilt = ctx.createBiquadFilter(); hornFilt.type = 'lowpass'; hornFilt.frequency.value = 1850;
    hornGain = ctx.createGain(); hornGain.gain.value = 0.0;
    hornOsc1.connect(hornFilt); hornOsc2.connect(hornFilt); hornFilt.connect(hornGain); hornGain.connect(sfxBus);
    hornOsc1.start(); hornOsc2.start();

    nextNoteTime = ctx.currentTime + 0.08;
    initialized = true;
  }

  function playDistantThunder() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 2.6;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(62, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + dur);
    filt.type = 'lowpass';
    filt.frequency.value = 140;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filt); filt.connect(g); g.connect(ambientBus);
    osc.start(t); osc.stop(t + dur + 0.05);
  }

  function update(dt, rpm, throttle, speedKmh, doorOpen, braking, rainLevel = 0, wetness = 0) {
    if (!initialized || !ctx) return;
    const t = ctx.currentTime;

    // Engine & Exhaust Roar Dynamics
    const rpmNorm = Math.max(0, Math.min(1, (rpm - 750) / 5600));
    const baseFreq = 26 + rpmNorm * 112;
    engSubOsc.frequency.setTargetAtTime(baseFreq, t, 0.03);
    engGrowlOsc1.frequency.setTargetAtTime(baseFreq * 1.98, t, 0.03);
    engGrowlOsc2.frequency.setTargetAtTime(baseFreq * 3.01, t, 0.03);

    const roarBoost = throttle > 0.15 ? (220 + rpmNorm * 980 + throttle * 360) : (130 + rpmNorm * 420);
    engFilter.frequency.setTargetAtTime(roarBoost, t, 0.04);
    engExhaustRes.frequency.setTargetAtTime(110 + rpmNorm * 170, t, 0.05);
    engGain.gain.setTargetAtTime(0.11 + rpmNorm * 0.19 + throttle * 0.14, t, 0.04);

    crackleCooldown = Math.max(0, crackleCooldown - dt);
    if (lastThrottle > 0.5 && throttle < 0.1 && rpm > 2600 && crackleCooldown <= 0) {
      playExhaustPop();
      crackleCooldown = 0.45;
    }
    lastThrottle = throttle;

    // Wind, Wet-Road Tire Spray & Street Ambience Dynamics
    const spdNorm = Math.min(1, Math.abs(speedKmh) / 85);
    const doorExtra = doorOpen ? 0.05 : 0.0;
    windFilter.frequency.setTargetAtTime(240 + spdNorm * 1550, t, 0.08);
    windGain.gain.setTargetAtTime(0.03 + spdNorm * 0.22 + doorExtra * spdNorm, t, 0.08);

    roadFilter.frequency.setTargetAtTime(130 + spdNorm * (580 + wetness * 850) + (braking && speedKmh > 12 ? 320 : 0), t, 0.06);
    roadGain.gain.setTargetAtTime(spdNorm * (0.18 + wetness * 0.22) + (braking && speedKmh > 12 ? 0.07 : 0), t, 0.06);

    const streetVol = (0.05 + (1.0 - spdNorm * 0.5) * 0.05 + (doorOpen ? 0.04 : 0)) * (1.0 - rainLevel * 0.4);
    streetGain.gain.setTargetAtTime(streetVol, t, 0.15);

    // Rain Patter & Drizzle
    rainRoofGain.gain.setTargetAtTime(rainLevel * 0.26, t, 0.15);
    rainHissGain.gain.setTargetAtTime(rainLevel * (0.14 + (doorOpen ? 0.08 : 0)), t, 0.15);
    thunderCooldown = Math.max(0, thunderCooldown - dt);
    if (rainLevel > 0.65 && thunderCooldown <= 0 && Math.random() < dt * 0.12) {
      playDistantThunder();
      thunderCooldown = 14 + Math.random() * 14;
    }

    // Occasional distant Jakarta street horn / traffic vibe
    if (Math.random() < dt * 0.09) {
      playDistantHorn();
    }

    // Step Procedural Fun Background Music
    if (musicPlaying && volumes.music > 0.01) {
      scheduleMusic();
    }
  }

  function playExhaustPop() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115 + Math.random() * 55, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.09);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.10);
    osc.connect(g); g.connect(engineBus);
    osc.start(t); osc.stop(t + 0.11);
  }

  function playDistantHorn() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 390 + Math.random() * 90;
    filt.type = 'bandpass'; filt.frequency.value = 750;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.025, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 0.22);
    osc.connect(filt); filt.connect(g); g.connect(ambientBus);
    osc.start(t); osc.stop(t + 0.24);
  }

  function setHorn(on) {
    if (!initialized || !ctx) return;
    if (on === hornActive) return;
    hornActive = on;
    const t = ctx.currentTime;
    hornGain.gain.setTargetAtTime(on ? 0.22 : 0.0, t, 0.015);
  }

  function playTapBeep(isOut = false) {
    if (!initialized || !ctx) return;
    const t = ctx.currentTime;
    const freqs = isOut ? [1480, 1180] : [1180, 1660];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      const st = t + idx * 0.085;
      g.gain.setValueAtTime(0.001, st);
      g.gain.linearRampToValueAtTime(0.18, st + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.08);
      osc.connect(g); g.connect(sfxBus);
      osc.start(st); osc.stop(st + 0.09);
    });
  }

  function playDoorSlide(open) {
    if (!initialized || !ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(open ? 120 : 185, t);
    osc.frequency.linearRampToValueAtTime(open ? 195 : 105, t + 0.22);
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 340;
    g.gain.setValueAtTime(0.08, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(f); f.connect(g); g.connect(sfxBus);
    osc.start(t); osc.stop(t + 0.26);
  }

  function playBlinkerTick() {
    if (!initialized || !ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 920;
    g.gain.setValueAtTime(0.04, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
    osc.connect(g); g.connect(sfxBus);
    osc.start(t); osc.stop(t + 0.03);
  }

  // Interactive Procedural Background Music Sequencer
  function midiToFreq(m) { return 440 * Math.pow(2, (m - 69) / 12); }

  function playDrum(t, type) {
    if (type === 'kick') {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.setValueAtTime(135, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      g.gain.setValueAtTime(0.32, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.19);
    } else if (type === 'snare' || type === 'kendang') {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(type === 'kendang' ? 280 : 195, t);
      o.frequency.exponentialRampToValueAtTime(type === 'kendang' ? 140 : 95, t + 0.09);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.12);
    } else if (type === 'hat') {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.type = 'square'; o.frequency.value = 6200 + Math.random() * 1400;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 5000;
      g.gain.setValueAtTime(0.055, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      o.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.045);
    }
  }

  function playSynthNote(t, freq, dur, wave = 'triangle', vol = 0.12, cutoff = 1800) {
    const o = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    o.type = wave;
    o.frequency.setValueAtTime(freq, t);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(cutoff, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(f); f.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function scheduleMusic() {
    if (nextNoteTime < ctx.currentTime - 0.1) nextNoteTime = ctx.currentTime + 0.04;
    const bpm = musicTrack === 1 ? 130 : (musicTrack === 2 ? 96 : 118);
    const stepDur = 60 / bpm / 4; // 16th note
    while (nextNoteTime < ctx.currentTime + 0.18) {
      const s = musicStep % 16;
      const bar = Math.floor(musicStep / 16) % 4;
      const t = nextNoteTime;

      if (musicTrack === 0) {
        const roots = [45, 43, 41, 40]; // Am - G - F - E
        const r = roots[bar];
        if (s === 0 || s === 6 || s === 10) playDrum(t, 'kick');
        if (s === 4 || s === 12) playDrum(t, 'snare');
        if (s % 2 === 0 || s === 15) playDrum(t, 'hat');

        const bassPat = [0, -1, 0, 12, -1, 7, 10, -1, 0, -1, 7, -1, 10, 12, -1, 7];
        if (bassPat[s] >= 0) playSynthNote(t, midiToFreq(r + bassPat[s]), stepDur * 1.4, 'sawtooth', 0.11, 720);

        if (s === 0 || s === 6 || s === 11) {
          [12, 15, 19, 22].forEach(iv => playSynthNote(t, midiToFreq(r + iv), stepDur * 2.2, 'triangle', 0.055, 2200));
        }
        const leadNotes = [24, -1, 27, 29, -1, 24, 22, -1, 19, -1, 22, 24, -1, 27, 24, -1];
        if (leadNotes[s] >= 0 && (bar % 2 === 1 || s < 8)) {
          playSynthNote(t, midiToFreq(r + leadNotes[s]), stepDur * 1.7, 'square', 0.04, 1600);
        }
      } else if (musicTrack === 1) {
        const roots = [48, 46, 44, 43];
        const r = roots[bar];
        if (s === 0 || s === 8) playDrum(t, 'kick');
        if (s === 3 || s === 6 || s === 10 || s === 14) playDrum(t, 'kendang');
        if (s % 2 === 1) playDrum(t, 'hat');
        if (s % 2 === 0) playSynthNote(t, midiToFreq(r + (s % 4 === 0 ? 0 : 7)), stepDur * 1.1, 'sawtooth', 0.10, 680);
        const koploLead = [24, 26, 28, -1, 29, 28, 26, 24, 21, 24, 26, -1, 28, 26, 24, -1];
        if (koploLead[s] >= 0) playSynthNote(t, midiToFreq(r + koploLead[s]), stepDur * 1.3, 'triangle', 0.075, 2400);
      } else {
        const roots = [50, 48, 45, 43];
        const r = roots[bar];
        if (s === 0 || s === 10) playDrum(t, 'kick');
        if (s === 4 || s === 12) playDrum(t, 'snare');
        if (s % 4 === 2) playDrum(t, 'hat');
        if (s === 0) {
          [0, 12, 16, 19, 23].forEach(iv => playSynthNote(t, midiToFreq(r + iv), stepDur * 12, 'sine', 0.055, 1400));
        }
        if (s === 8) {
          playSynthNote(t, midiToFreq(r + 24), stepDur * 4, 'triangle', 0.045, 1200);
        }
      }

      nextNoteTime += stepDur;
      musicStep++;
    }
  }

  function setVolumes(v) {
    Object.assign(volumes, v);
    if (!initialized || !ctx) return;
    const t = ctx.currentTime;
    masterGain.gain.setTargetAtTime(volumes.master, t, 0.05);
    engineBus.gain.setTargetAtTime(volumes.engine, t, 0.05);
    ambientBus.gain.setTargetAtTime(volumes.ambient, t, 0.05);
    musicBus.gain.setTargetAtTime(volumes.music, t, 0.05);
  }

  function setMusicTrack(idx) {
    musicTrack = idx % 3;
    musicPlaying = true;
    if (ctx) nextNoteTime = ctx.currentTime + 0.04;
  }

  function toggleMusic() {
    musicPlaying = !musicPlaying;
    if (musicPlaying && ctx) nextNoteTime = ctx.currentTime + 0.04;
    return musicPlaying;
  }

  return {
    init, update, setHorn, playTapBeep, playDoorSlide, playBlinkerTick,
    playDistantHorn, setVolumes, setMusicTrack, toggleMusic,
    getTrackName: () => ['Jakarta Funk Groove', 'Pantura Koplo Beat', 'Santai Senja Lo-Fi'][musicTrack],
    isMusicPlaying: () => musicPlaying
  };
})();
