// Generative synthwave soundtrack: Web Audio only, no audio files, nothing to license.
window.OdooWrappedMusic = (() => {
  const PROGRESSIONS = {
    minor: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]], // i VI III VII
    major: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], // I V vi IV
  };
  // Mix per intensity level: 0 pads only, 3 everything with the filter wide open.
  const LEVELS = [
    {pad: 0.9, arp: 0, bass: 0, kick: 0, snare: 0, hat: 0, cutoff: 700},
    {pad: 0.8, arp: 0.7, bass: 0.8, kick: 0, snare: 0, hat: 0, cutoff: 1600},
    {pad: 0.7, arp: 0.8, bass: 0.9, kick: 0.9, snare: 0, hat: 0.5, cutoff: 3500},
    {pad: 0.7, arp: 0.9, bass: 1, kick: 1, snare: 0.7, hat: 0.6, cutoff: 12000},
  ];
  const ARP_PATTERNS = [
    [0, 2, 1, 3, 2, 4, 3, 5, 4, 2, 3, 1, 2, 0, 1, 3],
    [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 2, 3, 4, 5, 3, 1],
  ];
  const VOLUME = 0.8;
  const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

  function create({bpm, root, minor}) {
    const ctx = new AudioContext();
    const sixteenth = 60 / bpm / 4;
    const chords = PROGRESSIONS[minor ? 'minor' : 'major'];
    const base = 48 + (root >= 6 ? root - 12 : root);

    const gain = (value, ...targets) => {
      const node = ctx.createGain();
      node.gain.value = value;
      targets.forEach((target) => node.connect(target));
      return node;
    };
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    noise.getChannelData(0).forEach((_, index, data) => { data[index] = Math.random() * 2 - 1; });

    // buses -> mix -> analyser -> master -> compressor: the visuals keep moving while muted.
    const compressor = ctx.createDynamicsCompressor();
    compressor.connect(ctx.destination);
    const master = gain(0, compressor);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.82;
    analyser.connect(master);
    const mix = gain(1, analyser);
    const bins = new Uint8Array(analyser.frequencyBinCount);

    const reverb = ctx.createConvolver();
    reverb.buffer = impulse(2.6);
    reverb.connect(gain(0.32, mix));
    const delay = ctx.createDelay(2);
    delay.delayTime.value = sixteenth * 3;
    delay.connect(gain(0.36, delay));
    delay.connect(gain(0.3, mix, reverb));
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = LEVELS[0].cutoff;
    tone.connect(mix);
    tone.connect(gain(0.45, reverb));
    const pump = gain(1, tone); // ducked by the kick: the synthwave "breathing"
    const bus = {
      pad: gain(0, pump),
      bass: gain(0, pump),
      arp: gain(0, tone, delay),
      kick: gain(0, mix),
      snare: gain(0, mix, reverb),
      hat: gain(0, mix),
    };
    const fx = gain(1, mix, reverb);

    function impulse(seconds) {
      const length = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
      for (let channel = 0; channel < 2; channel++) {
        const data = buffer.getChannelData(channel);
        for (let index = 0; index < length; index++) data[index] = (Math.random() * 2 - 1) * (1 - index / length) ** 3;
      }
      return buffer;
    }

    function envelope(param, time, peak, attack, hold, release) {
      param.setValueAtTime(0.0001, time);
      param.exponentialRampToValueAtTime(peak, time + attack);
      param.setValueAtTime(peak, time + attack + hold);
      param.exponentialRampToValueAtTime(0.0001, time + attack + hold + release);
    }

    function voice(type, midi, time, {target, peak, attack = 0.005, hold = 0, release = 0.2, detune = 0, filter}) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = hz(midi);
      osc.detune.value = detune;
      const amp = ctx.createGain();
      envelope(amp.gain, time, peak, attack, hold, release);
      let head = osc;
      if (filter) {
        head = ctx.createBiquadFilter();
        head.type = 'lowpass';
        head.Q.value = filter.q ?? 1;
        head.frequency.setValueAtTime(filter.from, time);
        head.frequency.exponentialRampToValueAtTime(filter.to, time + filter.time);
        osc.connect(head);
      }
      head.connect(amp);
      amp.connect(target);
      osc.start(time);
      osc.stop(time + attack + hold + release + 0.05);
    }

    function noiseHit(time, {type, freq, sweepTo, q = 0.8, peak, attack = 0.002, release, target}) {
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(freq, time);
      if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, time + attack + release);
      const amp = ctx.createGain();
      envelope(amp.gain, time, peak, attack, 0, release);
      source.connect(filter);
      filter.connect(amp);
      amp.connect(target);
      source.start(time);
      source.stop(time + attack + release + 0.05);
    }

    function kick(time) {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.frequency.setValueAtTime(150, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
      envelope(amp.gain, time, 1, 0.002, 0.02, 0.38);
      osc.connect(amp);
      amp.connect(bus.kick);
      osc.start(time);
      osc.stop(time + 0.5);
      pump.gain.setValueAtTime(0.3, time);
      pump.gain.linearRampToValueAtTime(1, time + sixteenth * 3);
    }

    let level = 0;
    function schedule(step, time) {
      const position = step % 16;
      const bar = Math.floor(step / 16);
      const chord = chords[bar % 4];
      const mixLevel = LEVELS[level];
      if (position === 0) {
        for (const offset of chord) {
          for (const detune of [-9, 9]) {
            voice('sawtooth', base + 12 + offset, time, {
              target: bus.pad, peak: 0.06, attack: 0.5, hold: sixteenth * 16 - 0.9, release: 1.1, detune,
              filter: {from: 2400, to: 900, time: sixteenth * 16, q: 0.5},
            });
          }
        }
      }
      if (mixLevel.bass && position % 2 === 0) {
        voice('sawtooth', base - 12 + (chord[0] % 12) + (position % 4 === 2 ? 12 : 0), time, {
          target: bus.bass, peak: 0.45, hold: sixteenth * 1.2, release: 0.12, filter: {from: 1400, to: 200, time: 0.18, q: 4},
        });
      }
      if (mixLevel.arp) {
        const tones = [...chord, ...chord.map((offset) => offset + 12)];
        voice('square', base + 12 + tones[ARP_PATTERNS[bar % 2][position]], time, {
          target: bus.arp, peak: 0.1, attack: 0.003, release: 0.16, filter: {from: 4200, to: 700, time: 0.14, q: 2},
        });
      }
      if (mixLevel.kick && position % 4 === 0) kick(time);
      if (mixLevel.snare && (position === 4 || position === 12)) {
        noiseHit(time, {type: 'highpass', freq: 1200, peak: 0.55, release: 0.18, target: bus.snare});
        voice('triangle', 55, time, {target: bus.snare, peak: 0.35, release: 0.1});
      }
      if (mixLevel.hat && position % 2 === 1) noiseHit(time, {type: 'highpass', freq: 7500, peak: 0.22, release: 0.045, target: bus.hat});
      if (mixLevel.hat && level === 3 && position % 2 === 0) noiseHit(time, {type: 'highpass', freq: 9000, peak: 0.07, release: 0.03, target: bus.hat});
    }

    let step = 0;
    let nextTime = 0;
    let timer = null;
    function tick() {
      while (nextTime < ctx.currentTime + 0.12) {
        schedule(step, nextTime);
        nextTime += sixteenth;
        step += 1;
      }
    }

    return {
      async start(muted) {
        await ctx.resume();
        nextTime = ctx.currentTime + 0.05;
        timer = setInterval(tick, 25);
        tick();
        master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.5);
      },
      setLevel(value) {
        level = value;
        const now = ctx.currentTime;
        for (const [name, node] of Object.entries(bus)) node.gain.setTargetAtTime(LEVELS[value][name], now, 0.4);
        tone.frequency.setTargetAtTime(LEVELS[value].cutoff, now, 0.6);
      },
      whoosh() {
        noiseHit(ctx.currentTime, {type: 'bandpass', freq: 400, sweepTo: 7000, q: 1.5, peak: 0.16, attack: 0.45, release: 0.35, target: fx});
      },
      setMuted(muted) {
        master.gain.setTargetAtTime(muted ? 0 : VOLUME, ctx.currentTime, 0.15);
      },
      levels() {
        analyser.getByteFrequencyData(bins);
        return bins;
      },
      stop() {
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
        clearInterval(timer);
        setTimeout(() => ctx.close(), 1500);
      },
    };
  }

  return {create};
})();
