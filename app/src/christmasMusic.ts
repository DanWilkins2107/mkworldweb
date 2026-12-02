// Synthesised brainrot Christmas hardstyle. No audio files: everything is
// generated with the Web Audio API. Melodies are public-domain carols
// (Jingle Bells, Deck the Halls). Each loop: scratch-in intro, drop, build,
// "HO HO HO", second drop. Every loop goes up a semitone and gets faster.
// Random old-YouTube interruptions (air horn, record scratch, vine boom,
// sleigh-bell runs, HO HO HO) fire during the drops, with a zoom-punch.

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

const BASE_BPM = 150;
const MAX_LEVEL = 5; // loops before the escalation resets

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

type Sfx = "airHorn" | "scratch" | "boom" | "bells" | "hoHoHo";
const RANDOM_SFX: Sfx[] = ["airHorn", "scratch", "boom", "bells", "hoHoHo"];

export class ChristmasMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private dist: Float32Array<ArrayBuffer> | null = null;
  private timers: number[] = [];
  private loopTimer: number | null = null;
  private level = 0;
  private volume = 0.4;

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
    this.level = 0;
    this.scheduleLoop(this.ctx.currentTime + 0.1);
  }

  stop() {
    if (this.loopTimer !== null) window.clearTimeout(this.loopTimer);
    this.loopTimer = null;
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
    window.speechSynthesis?.cancel();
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
    const beat = 60 / (BASE_BPM * (1 + this.level * 0.04));
    const bar = beat * 4;
    let t = at;

    // Intro: record scratch jump-in, 4 bars of kicks
    this.sfx("scratch", t);
    this.punch(t);
    for (let i = 0; i < 16; i++) this.kick(t + i * beat, freq(36 + tr));
    t += 4 * bar;

    // Drop 1
    this.sfx("airHorn", t);
    this.punch(t);
    t = this.drop(JINGLE_BELLS, t, beat, tr);

    // Build + HO HO HO
    t = this.build(t, beat);
    this.sfx("hoHoHo", t - bar);

    // Drop 2
    this.sfx("boom", t);
    this.sfx("bells", t);
    this.punch(t);
    t = this.drop(DECK_THE_HALLS, t, beat, tr);

    this.level = (this.level + 1) % MAX_LEVEL;
    const delayMs = Math.max(0, (t - this.ctx!.currentTime - 0.5) * 1000);
    this.loopTimer = window.setTimeout(() => this.scheduleLoop(t), delayMs);
  }

  private drop(tune: Tune, start: number, beat: number, tr: number) {
    let t = start;
    for (const [midi, beats] of tune.melody) {
      this.lead(freq(midi + 12 + tr), t, beats * beat * 0.92);
      t += beats * beat;
    }
    tune.roots.forEach((root, b) => {
      const b0 = start + b * 4 * beat;
      for (let i = 0; i < 4; i++) {
        const on = b0 + i * beat;
        this.kick(on, freq(root + tr));
        this.reverseBass(on + beat / 2, freq(root + 12 + tr), beat / 2);
        this.hat(on + beat / 2);
        if (i % 2 === 1) this.clap(on);
      }
      // Random old-YouTube interruption at the top of some 4-bar phrases
      if (b > 0 && b % 4 === 0 && Math.random() < 0.6) {
        const pick = RANDOM_SFX[Math.floor(Math.random() * RANDOM_SFX.length)];
        this.sfx(pick, b0);
        this.punch(b0);
      }
    });
    return t;
  }

  private build(start: number, beat: number) {
    // 4 bars: snare roll speeding up (8ths, 8ths, 16ths, 32nds) + riser
    const steps = [0.5, 0.5, 0.25, 0.125];
    let t = start;
    steps.forEach((step, barIdx) => {
      for (let x = 0; x < 4; x += step) {
        this.clap(t + x * beat, 0.3 + barIdx * 0.2);
      }
      t += 4 * beat;
    });
    this.riser(start, t - start);
    return t;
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
    if (kind === "hoHoHo") this.hoHoHo(t);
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

  // Deep-voiced "HO HO HO" via the browser's speech synth, timed to `t`
  private hoHoHo(t: number) {
    if (!("speechSynthesis" in window)) return;
    this.at(t, () => {
      const u = new SpeechSynthesisUtterance("Ho! Ho! Ho!");
      u.pitch = 0.2;
      u.rate = 0.8;
      u.volume = 1;
      window.speechSynthesis.speak(u);
    });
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
