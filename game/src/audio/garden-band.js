// All sound is synthesised here: engines, sparks, item cues, and a looping tune for each course.
const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);

/** Original tunes: chord roots, a melody (0 rests, in eighths) and a tempo. */
const TUNES = {
  dewdrop: { bpm: 152, chords: [[60, 64, 67], [57, 60, 64], [65, 69, 72], [67, 71, 74]], melody: [76, 0, 79, 76, 0, 74, 72, 0, 72, 0, 76, 72, 0, 69, 0, 71, 72, 0, 77, 0, 76, 74, 0, 72, 74, 76, 0, 79, 0, 83, 79, 0], lead: 'square' },
  glowcap: { bpm: 126, chords: [[57, 60, 64], [53, 57, 60], [50, 53, 57], [52, 56, 59]], melody: [69, 0, 0, 72, 76, 0, 74, 72, 0, 77, 0, 76, 0, 72, 0, 0, 74, 0, 77, 0, 81, 0, 79, 77, 76, 0, 80, 0, 83, 0, 80, 0], lead: 'triangle' },
  picnic: { bpm: 144, chords: [[62, 66, 69], [67, 71, 74], [59, 62, 66], [57, 61, 64]], melody: [78, 78, 0, 81, 0, 78, 74, 0, 79, 0, 83, 0, 79, 78, 76, 0, 78, 0, 74, 0, 71, 74, 78, 0, 76, 0, 73, 0, 76, 79, 81, 0], lead: 'square' },
};

export class GardenBand {
  constructor() {
    this.muted = false;
  }

  /** Browsers only allow sound after a press, so the band wakes on the first one. */
  wake() {
    if (this.context) return this.context.resume();
    const context = new AudioContext();
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.55;
    const squeeze = context.createDynamicsCompressor();
    this.master.connect(squeeze).connect(context.destination);
    this.musicBus = context.createGain();
    this.musicBus.gain.value = 0.34;
    this.musicBus.connect(this.master);
    this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    this.noise.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1; });
    this.buildEngine();
    if (this.tune) this.playTune(this.tune);
    return undefined;
  }

  buildEngine() {
    const c = this.context;
    this.engineGain = c.createGain();
    this.engineGain.gain.value = 0;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    this.engineFilter = filter;
    this.engineVoices = [['sawtooth', 1], ['square', 0.5]].map(([type, ratio]) => {
      const o = c.createOscillator();
      o.type = type;
      o.connect(filter);
      o.start();
      return { o, ratio };
    });
    filter.connect(this.engineGain).connect(this.master);
    this.skidGain = c.createGain();
    this.skidGain.gain.value = 0;
    const skid = c.createBufferSource();
    skid.buffer = this.noise;
    skid.loop = true;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1500;
    band.Q.value = 2.5;
    skid.connect(band).connect(this.skidGain).connect(this.master);
    skid.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.context.currentTime, 0.03);
  }

  /** Follow the player's kart, or fall silent with null. */
  driveEngine(kart) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const pace = kart ? Math.abs(kart.speed) / 35 : 0;
    const pitch = 58 + ((pace * 3.2) % 1.1) * 46 + pace * 74 + (kart?.nitroOn ? 58 : kart?.boost > 0 ? 34 : 0);
    for (const { o, ratio } of this.engineVoices) o.frequency.setTargetAtTime(pitch * ratio, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + pace * 1500, now, 0.05);
    this.engineGain.gain.setTargetAtTime(kart ? 0.05 + pace * 0.045 : 0, now, 0.06);
    this.skidGain.gain.setTargetAtTime(kart?.driftSide && kart.grounded ? 0.085 : 0, now, 0.04);
  }

  tone(from, to, seconds, { type = 'square', gain = 0.16, delay = 0, bus = this.master } = {}) {
    if (!this.context) return;
    const t = this.context.currentTime + delay;
    const o = this.context.createOscillator();
    const g = this.context.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + seconds);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    o.connect(g).connect(bus);
    o.start(t);
    o.stop(t + seconds + 0.02);
  }

  hiss(seconds, frequency, gain = 0.2, delay = 0, bus = this.master) {
    if (!this.context) return;
    const t = this.context.currentTime + delay;
    const s = this.context.createBufferSource();
    s.buffer = this.noise;
    const f = this.context.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(frequency, t);
    f.frequency.exponentialRampToValueAtTime(frequency * 0.4, t + seconds);
    const g = this.context.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    s.connect(f).connect(g).connect(bus);
    s.start(t);
    s.stop(t + seconds);
  }

  /** Play the cue for something that happened to the player's kart. */
  cue(event) {
    if (!this.context) return;
    const chime = (notes, gap = 0.08, type = 'square') => notes.forEach((n, i) => this.tone(NOTE(n), NOTE(n), 0.22, { type, delay: i * gap, gain: 0.13 }));
    const cues = {
      boost: () => { this.hiss(0.55, 2400, 0.3); this.tone(180, 720, 0.4, { type: 'sawtooth', gain: 0.1 }); },
      hop: () => this.tone(260, 520, 0.1, { gain: 0.07 }),
      land: () => this.hiss(0.15, 300, 0.35),
      pod: () => chime([84, 88, 91], 0.05, 'triangle'),
      'item-ready': () => chime([79, 86], 0.07),
      spin: () => { this.tone(900, 120, 0.8, { type: 'triangle', gain: 0.22 }); this.hiss(0.3, 900, 0.3); },
      'shield-break': () => { this.hiss(0.25, 3200, 0.3); chime([72, 67], 0.06); },
      // A low thump you feel, a hard crack on top, then bits landing.
      crash: () => {
        this.tone(150, 34, 0.42, { type: 'sine', gain: 0.75 });
        this.tone(90, 40, 0.2, { type: 'square', gain: 0.2 });
        this.hiss(0.32, 420, 0.8);
        this.hiss(0.07, 3600, 0.6);
        [0.13, 0.2, 0.31].forEach((delay, i) => this.hiss(0.05, 2400 - i * 500, 0.24, delay));
      },
      pad: () => this.tone(420, 1250, 0.16, { type: 'square', gain: 0.1 }),
      nitro: () => { this.hiss(1.1, 1500, 0.5); this.tone(110, 520, 0.7, { type: 'sawtooth', gain: 0.16 }); this.tone(60, 45, 0.3, { type: 'sine', gain: 0.5 }); },
      'nitro-full': () => chime([79, 84, 91], 0.06, 'triangle'),
      bump: () => this.hiss(0.09, 420, 0.3),
      scrape: () => this.hiss(0.2, 700, 0.22),
      gale: () => this.hiss(1.3, 1100, 0.3),
      lap: () => chime([76, 79, 84]),
      slipstream: () => { this.hiss(0.7, 3000, 0.2); chime([81, 88], 0.06, 'triangle'); },
      trick: () => chime([84, 91], 0.05, 'triangle'),
      'final-lap': () => chime([76, 79, 84, 79, 84, 88], 0.09),
      finish: () => chime([72, 76, 79, 84, 79, 84, 88, 91], 0.11),
      beep: () => this.tone(NOTE(72), NOTE(72), 0.22, { gain: 0.2 }),
      go: () => this.tone(NOTE(84), NOTE(84), 0.6, { gain: 0.2 }),
      'use-honey': () => this.tone(420, 140, 0.25, { type: 'sine', gain: 0.25 }),
      'use-burr': () => this.tone(150, 600, 0.3, { type: 'sawtooth', gain: 0.13 }),
      'use-acorn': () => chime([67, 74, 79], 0.05, 'triangle'),
      'use-dandelion': () => this.hiss(1, 1800, 0.3),
      'use-bee': () => { for (let i = 0; i < 7; i += 1) this.tone(210, 240, 0.12, { type: 'sawtooth', delay: i * 0.1, gain: 0.1 }); },
    };
    cues[event]?.();
  }

  playTune(name) {
    this.tune = name;
    if (!this.context) return;
    clearInterval(this.timer);
    this.beat = 0;
    this.nextBeat = this.context.currentTime + 0.1;
    this.timer = setInterval(() => this.scheduleBeats(TUNES[name]), 60);
  }

  /** Double time for the last lap. */
  hurry(on) {
    this.rush = on ? 1.14 : 1;
  }

  scheduleBeats(tune) {
    const eighth = 30 / (tune.bpm * (this.rush ?? 1));
    if (this.context.currentTime - this.nextBeat > 1) this.nextBeat = this.context.currentTime;
    while (this.nextBeat < this.context.currentTime + 0.18) {
      const delay = Math.max(0, this.nextBeat - this.context.currentTime);
      const i = this.beat % 64;
      const chord = tune.chords[Math.floor(i / 8) % 4];
      const bus = this.musicBus;
      const lead = tune.melody[i % 32];
      if (lead) this.tone(NOTE(lead + (i >= 32 && i % 8 > 5 ? 12 : 0)), NOTE(lead), eighth * 1.7, { type: tune.lead, gain: 0.16, delay, bus });
      if (i % 4 === 0 || i % 8 === 6) this.tone(NOTE(chord[0] - 24), NOTE(chord[0] - 24), eighth * 1.6, { type: 'triangle', gain: 0.4, delay, bus });
      if (i % 2 === 1) for (const n of chord) this.tone(NOTE(n), NOTE(n), eighth * 0.7, { type: 'triangle', gain: 0.1, delay, bus });
      if (i % 4 === 0) this.tone(130, 42, 0.13, { type: 'sine', gain: 0.6, delay, bus });
      if (i % 4 === 2) this.hiss(0.1, 1900, 0.34, delay, bus);
      this.hiss(0.03, 7000, i % 2 ? 0.12 : 0.07, delay, bus);
      this.beat += 1;
      this.nextBeat += eighth;
    }
  }
}
