// Synthesised brainrot Christmas hardstyle. No audio files: everything is
// generated with the Web Audio API. Melodies are public-domain carols
// (Jingle Bells, Deck the Halls). Each loop: scratch-in intro, drop, tape
// stop + one-bar build, church bell, second drop. Every loop goes up a
// semitone and gets faster. Sleigh bells all the way through, and random
// old-YouTube interruptions (air horn, scratch, vine boom, slide whistle,
// boing, bonk, shouted nonsense) fire during the drops, with a zoom-punch.
// Shouts are small espeak-ng samples in public/sfx.

type Note = [midi: number, beats: number];
type Tune = { melody: Note[]; roots: number[] };

// prettier-ignore
const JINGLE_BELLS: Tune = {
  melody: [
    [64,1],[64,1],[64,2], [64,1],[64,1],[64,2], [64,1],[67,1],[60,1.5],[62,0.5], [64,4],
    [65,1],[65,1],[65,1.5],[65,0.5], [65,1],[64,1],[64,1],[64,0.5],[64,0.5], [64,1],[62,1],[62,1],[64,1], [62,2],[67,2],
    [64,1],[64,1],[64,2], [64,1],[64,1],[64,2], [64,1],[67,1],[60,1.5],[62,0.5], [64,4],
    [65,1],[65,1],[65,1.5],[65,0.5], [65,1],[64,1],[64,1],[64,0.5],[64,0.5], [67,1],[67,1],[65,1],[62,1], [60,4],
  ],
  roots: [36, 36, 36, 36, 41, 36, 38, 43, 36, 36, 36, 36, 41, 36, 43, 36],
};

// prettier-ignore
const DECK_THE_HALLS: Tune = {
  melody: [
    [67,1.5],[65,0.5],[64,1],[62,1], [60,1],[62,1],[64,1],[60,1], [62,0.5],[64,0.5],[65,0.5],[62,0.5],[64,1.5],[62,0.5], [60,1],[59,1],[60,2],
    [67,1.5],[65,0.5],[64,1],[62,1], [60,1],[62,1],[64,1],[60,1], [62,0.5],[64,0.5],[65,0.5],[62,0.5],[64,1.5],[62,0.5], [60,1],[59,1],[60,2],
    [62,1.5],[64,0.5],[65,1],[62,1], [64,1.5],[65,0.5],[67,1],[62,1], [64,0.5],[66,0.5],[67,1],[69,0.5],[71,0.5],[72,1], [71,1],[69,1],[67,2],
    [67,1.5],[65,0.5],[64,1],[62,1], [60,1],[62,1],[64,1],[60,1], [69,0.5],[69,0.5],[69,0.5],[69,0.5],[67,1.5],[65,0.5], [64,1],[62,1],[60,2],
  ],
  roots: [36, 36, 43, 36, 36, 36, 43, 36, 43, 36, 38, 43, 36, 36, 41, 36],
};

const BASE_BPM = 175;
const MAX_LEVEL = 5; // loops before the escalation resets

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

type Sfx =
  | "airHorn"
  | "scratch"
  | "boom"
  | "bells"
  | "hoHoHo"
  | "slideWhistle"
  | "boing"
  | "bonk"
  | "shout";
const RANDOM_SFX: Sfx[] = [
  "airHorn",
  "scratch",
  "boom",
  "bells",
  "hoHoHo",
  "slideWhistle",
  "boing",
  "bonk",
  "shout",
  "shout",
];

// Voice samples in public/sfx/<name>.mp3
const SHOUTS = ["bruh", "oof", "rizzmas", "skibidi", "chipmunk", "jingle", "sheesh"];
const VOICES = [...SHOUTS, "hohoho"];

export class ChristmasMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private voices = new Map<string, AudioBuffer>();
  private dist: Float32Array<ArrayBuffer> | null = null;
  private timers: number[] = [];
  private loopTimer: number | null = null;
  private level = 0;
  private volume = 0.35;

  get playing() {
    return this.loopTimer !== null;
  }

  start() {
    if (this.playing) return;
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    comp.connect(this.ctx.destination);
    this.master = this.ctx.createGain();
    this.master.gain.value = this.volume;
    this.master.connect(comp);
    this.noise ??= this.makeNoise();
    this.dist ??= this.makeCurve(6);
    void this.loadVoices();
    this.level = 0;
    this.scheduleLoop(this.ctx.currentTime + 0.1);
  }

  stop() {
    if (this.loopTimer !== null) window.clearTimeout(this.loopTimer);
    this.loopTimer = null;
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
    document.documentElement.classList.remove("xmas-punch");
    if (this.ctx && this.master) {
      const m = this.master;
      m.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      window.setTimeout(() => m.disconnect(), 300);
    }
    this.master = null;
  }

  // Drop the music right down for `seconds` so a sound effect cuts through.
  duck(seconds: number) {
    if (!this.ctx || !this.master) return;
    const g = this.master.gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(this.volume * 0.08, now, 0.03);
    g.setTargetAtTime(this.volume, now + seconds, 0.3);
  }

  // ---------- arrangement ----------

  private scheduleLoop(at: number) {
    const tr = this.level;
    const beat = 60 / (BASE_BPM * (1 + this.level * 0.03));
    const bar = beat * 4;
    let t = at;

    // Intro: record scratch jump-in, 2 bars of kicks + bells
    this.sfx("scratch", t);
    this.punch(t);
    for (let i = 0; i < 8; i++) {
      this.kick(t + i * beat, freq(36 + tr));
      this.shake(t + (i + 0.5) * beat, 0.6);
    }
    t += 2 * bar;

    // Drop 1
    this.sfx("airHorn", t);
    this.sfx("bells", t);
    this.punch(t);
    t = this.drop(JINGLE_BELLS, t, beat, tr);

    // Tape stop, HO HO HO, one-bar build
    this.tapeStop(t);
    this.sfx("hoHoHo", t);
    t = this.build(t, beat);

    // Drop 2: church bell, with the first bar's drums dropped so it rings
    this.dong(t);
    this.sfx("bells", t);
    this.punch(t);
    t = this.drop(DECK_THE_HALLS, t, beat, tr, true);
    this.sfx("shout", t - bar);

    this.level = (this.level + 1) % MAX_LEVEL;
    const delayMs = Math.max(0, (t - this.ctx!.currentTime - 0.5) * 1000);
    this.loopTimer = window.setTimeout(() => this.scheduleLoop(t), delayMs);
  }

  private drop(tune: Tune, start: number, beat: number, tr: number, quietFirstBar = false) {
    let t = start;
    for (const [midi, beats] of tune.melody) {
      this.lead(freq(midi + 12 + tr), t, beats * beat * 0.92);
      t += beats * beat;
    }
    tune.roots.forEach((root, b) => {
      const b0 = start + b * 4 * beat;
      for (let i = 0; i < 4 && !(quietFirstBar && b === 0); i++) {
        const on = b0 + i * beat;
        this.kick(on, freq(root + tr));
        this.reverseBass(on + beat / 2, freq(root + 12 + tr), beat / 2);
        this.hat(on + beat / 2);
        this.shake(on + beat / 2, 0.7);
        this.shake(on + beat * 0.75, 0.35);
        if (i % 2 === 1) this.clap(on);
      }
      this.shake(b0, 1);
      // Random old-YouTube interruption on most 2-bar phrases
      if (b > 0 && b % 2 === 0 && Math.random() < 0.75) {
        const pick = RANDOM_SFX[Math.floor(Math.random() * RANDOM_SFX.length)];
        this.sfx(pick, b0);
        this.punch(b0);
      }
    });
    return t;
  }

  private build(start: number, beat: number) {
    // One bar: 16th then 32nd snare roll + riser
    for (let x = 0; x < 2; x += 0.25) this.clap(start + x * beat, 0.4);
    for (let x = 2; x < 4; x += 0.125) this.clap(start + x * beat, 0.7);
    this.riser(start, 4 * beat);
    return start + 4 * beat;
  }

  // ---------- instruments ----------

  private out() {
    return this.master!;
  }

  // Hardstyle kick: fast pitch drop, heavy distortion, tail tuned to the root
  private kick(t: number, tailFreq: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(tailFreq * 2, t + 0.04);
    osc.frequency.exponentialRampToValueAtTime(tailFreq, t + 0.25);
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.dist;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 3500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9, t + 0.005);
    g.gain.setValueAtTime(0.9, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
    osc.connect(shaper).connect(lp).connect(g).connect(this.out());
    osc.start(t);
    osc.stop(t + 0.4);
  }

  // Off-beat "reverse bass" stab
  private reverseBass(t: number, f: number, dur: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.value = f;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(200, t);
    lp.frequency.exponentialRampToValueAtTime(1400, t + dur * 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + dur * 0.85);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(lp).connect(g).connect(this.out());
    osc.start(t);
    osc.stop(t + dur + 0.01);
  }

  // Detuned supersaw screech lead
  private lead(f: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.01);
    g.gain.setValueAtTime(0.16, Math.max(t + 0.01, t + dur - 0.04));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.dist;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 5000;
    shaper.connect(lp).connect(g).connect(this.out());
    for (const cents of [-18, -6, 6, 18]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = f;
      osc.detune.value = cents;
      const v = ctx.createGain();
      v.gain.value = 0.18;
      osc.connect(v).connect(shaper);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    }
  }

  private noiseHit(t: number, type: BiquadFilterType, f: number, vol: number, len: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(filt).connect(g).connect(this.out());
    src.start(t);
    src.stop(t + len + 0.01);
  }

  private hat(t: number) {
    this.noiseHit(t, "highpass", 8000, 0.18, 0.05);
  }

  private clap(t: number, vol = 0.5) {
    this.noiseHit(t, "bandpass", 1600, vol, 0.12);
  }

  private riser(t: number, dur: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 2;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(9000, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.02, t);
    g.gain.exponentialRampToValueAtTime(0.4, t + dur);
    src.connect(bp).connect(g).connect(this.out());
    src.start(t);
    src.stop(t + dur);
  }

  // ---------- sound effects ----------

  private sfx(kind: Sfx, t: number) {
    if (kind === "airHorn") this.airHorn(t);
    if (kind === "scratch") this.scratch(t);
    if (kind === "boom") this.boom(t);
    if (kind === "bells") this.sleighBells(t);
    if (kind === "hoHoHo") this.say(t, "hohoho");
    if (kind === "slideWhistle") this.slideWhistle(t);
    if (kind === "boing") this.boing(t);
    if (kind === "bonk") this.bonk(t);
    if (kind === "shout") {
      this.say(t, SHOUTS[Math.floor(Math.random() * SHOUTS.length)]);
    }
  }

  // Small jingle: a couple of tiny metallic hits, for constant bells
  private shake(t: number, vol: number) {
    const ctx = this.ctx!;
    for (let k = 0; k < 2; k++) {
      const t0 = t + k * 0.012;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = 4500 + Math.random() * 3000;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.05 * vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.12);
      osc.connect(g).connect(this.out());
      osc.start(t0);
      osc.stop(t0 + 0.13);
    }
    this.noiseHit(t, "highpass", 9000, 0.1 * vol, 0.03);
  }

  // Church bell. Real bells ring with a characteristic set of partials
  // relative to the "nominal" (hum an octave below the prime, a minor-third
  // "tierce", etc.); each is a slightly detuned pair so it shimmers, and the
  // low partials ring longest.
  private dong(t: number) {
    const ctx = this.ctx!;
    const nominal = 523.25; // C5
    const partials: [ratio: number, vol: number, decay: number][] = [
      [0.25, 0.3, 7], // hum
      [0.5, 0.35, 6], // prime
      [0.6, 0.4, 5], // tierce
      [0.75, 0.2, 4], // quint
      [1, 0.5, 4.5], // nominal
      [1.25, 0.22, 2.5],
      [1.5, 0.18, 2],
      [2, 0.14, 1.5],
      [2.52, 0.1, 1],
      [3.01, 0.07, 0.7],
    ];
    const out = ctx.createGain();
    out.gain.value = 0.55;
    out.connect(this.out());
    for (const [ratio, vol, decay] of partials) {
      for (const detuneHz of [-0.6, 0.6]) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = nominal * ratio + detuneHz;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        osc.connect(g).connect(out);
        osc.start(t);
        osc.stop(t + decay + 0.05);
      }
    }
    this.noiseHit(t, "highpass", 3000, 0.35, 0.03); // clapper strike
  }

  private slideWhistle(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(500, t);
    osc.frequency.exponentialRampToValueAtTime(2200, t + 0.35);
    osc.frequency.exponentialRampToValueAtTime(400, t + 0.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.05);
    g.gain.setValueAtTime(0.35, t + 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    osc.connect(g).connect(this.out());
    osc.start(t);
    osc.stop(t + 0.9);
  }

  private boing(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.6);
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.setValueAtTime(30, t);
    lfo.frequency.linearRampToValueAtTime(8, t + 0.6);
    depth.gain.setValueAtTime(120, t);
    depth.gain.exponentialRampToValueAtTime(5, t + 0.6);
    lfo.connect(depth).connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
    osc.connect(g).connect(this.out());
    osc.start(t);
    lfo.start(t);
    osc.stop(t + 0.7);
    lfo.stop(t + 0.7);
  }

  private bonk(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.8, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    osc.connect(g).connect(this.out());
    osc.start(t);
    osc.stop(t + 0.3);
    this.noiseHit(t, "bandpass", 700, 0.6, 0.05);
  }

  // Everything winds down like a record being stopped
  private tapeStop(t: number) {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.dist;
    shaper.connect(g).connect(this.out());
    for (const f of [262, 330, 392]) {
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f / 12, t + 0.7);
      osc.connect(shaper);
      osc.start(t);
      osc.stop(t + 0.72);
    }
  }

  // MLG air horn: BWAA-BWA-BWAAAA
  private airHorn(t: number) {
    const ctx = this.ctx!;
    const pattern: [start: number, len: number][] = [
      [0, 0.22],
      [0.28, 0.12],
      [0.46, 0.6],
    ];
    for (const [s, len] of pattern) {
      const g = ctx.createGain();
      const t0 = t + s;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.02);
      g.gain.setValueAtTime(0.4, t0 + len - 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.dist;
      shaper.connect(g).connect(this.out());
      for (const f of [466, 554, 698]) {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f * 0.94, t0);
        osc.frequency.linearRampToValueAtTime(f, t0 + 0.05);
        osc.connect(shaper);
        osc.start(t0);
        osc.stop(t0 + len + 0.02);
      }
    }
  }

  private scratch(t: number) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 8;
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.exponentialRampToValueAtTime(3000, t + 0.12);
    bp.frequency.exponentialRampToValueAtTime(300, t + 0.25);
    bp.frequency.exponentialRampToValueAtTime(2500, t + 0.35);
    bp.frequency.exponentialRampToValueAtTime(200, t + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    src.connect(bp).connect(g).connect(this.out());
    src.start(t);
    src.stop(t + 0.56);
  }

  // Vine-boom-style drop
  private boom(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.6);
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.dist;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    osc.connect(shaper).connect(g).connect(this.out());
    osc.start(t);
    osc.stop(t + 1.2);
  }

  // A shaken run of jingle bells
  private sleighBells(t: number) {
    const ctx = this.ctx!;
    for (let i = 0; i < 14; i++) {
      const t0 = t + i * 0.065 + Math.random() * 0.02;
      for (const f of [4200, 5300, 6900].map((x) => x * (0.95 + Math.random() * 0.1))) {
        const osc = ctx.createOscillator();
        osc.type = "triangle";
        osc.frequency.value = f;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.07, t0);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
        osc.connect(g).connect(this.out());
        osc.start(t0);
        osc.stop(t0 + 0.2);
      }
      this.noiseHit(t0, "highpass", 9000, 0.12, 0.04);
    }
  }

  // Play a voice sample. Looked up just before `t`, since the samples load
  // after the first loop is scheduled; skipped if still not loaded.
  private say(t: number, name: string) {
    this.at(t - 0.2, () => {
      const buf = this.voices.get(name);
      if (!buf || !this.master) return;
      const ctx = this.ctx!;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const g = ctx.createGain();
      g.gain.value = 1.1;
      src.connect(g).connect(this.master);
      src.start(Math.max(t, ctx.currentTime));
    });
  }

  private async loadVoices() {
    const ctx = this.ctx!;
    await Promise.all(
      VOICES.filter((n) => !this.voices.has(n)).map(async (name) => {
        try {
          const res = await fetch(`/sfx/${name}.mp3`);
          this.voices.set(name, await ctx.decodeAudioData(await res.arrayBuffer()));
        } catch {
          // A missing sample just means that shout is skipped.
        }
      }),
    );
  }

  // Old-YouTube zoom-in "jump cut" on the page
  private punch(t: number) {
    const root = document.documentElement;
    this.at(t, () => {
      root.classList.remove("xmas-punch");
      void root.offsetWidth; // restart the animation
      root.classList.add("xmas-punch");
    });
    this.at(t + 0.4, () => root.classList.remove("xmas-punch"));
  }

  // ---------- helpers ----------

  private at(t: number, fn: () => void) {
    const ms = Math.max(0, (t - this.ctx!.currentTime) * 1000);
    const id = window.setTimeout(() => {
      this.timers = this.timers.filter((x) => x !== id);
      fn();
    }, ms);
    this.timers.push(id);
  }

  private makeNoise() {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private makeCurve(drive: number) {
    const curve = new Float32Array(1024);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * drive);
    }
    return curve;
  }
}

export const christmasMusic = new ChristmasMusic();

// Browsers block audio until the user interacts with the page, so the music
// starts on the first tap, click or keypress anywhere.
export function startMusicOnFirstInteraction() {
  const events = ["pointerdown", "touchend", "keydown", "click"] as const;
  const begin = () => {
    events.forEach((e) => window.removeEventListener(e, begin, true));
    christmasMusic.start();
  };
  events.forEach((e) => window.addEventListener(e, begin, true));
}
