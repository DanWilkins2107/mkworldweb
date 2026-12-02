// Synthesised "brainrot" Christmas chiptune. No audio files: everything is
// generated with the Web Audio API from public-domain carols (Jingle Bells,
// We Wish You a Merry Christmas). Each loop goes up a semitone and gets
// faster, with sleigh bells and a vine-boom drop at the top of each section.

type Note = [midi: number | null, beats: number];
type Section = { melody: Note[]; bassRoots: number[]; beatsPerBar: number; pickup: number };

const JINGLE_BELLS: Section = {
  beatsPerBar: 4,
  pickup: 0,
  // prettier-ignore
  melody: [
    [64,1],[64,1],[64,2], [64,1],[64,1],[64,2], [64,1],[67,1],[60,1.5],[62,0.5], [64,4],
    [65,1],[65,1],[65,1.5],[65,0.5], [65,1],[64,1],[64,1],[64,0.5],[64,0.5], [64,1],[62,1],[62,1],[64,1], [62,2],[67,2],
    [64,1],[64,1],[64,2], [64,1],[64,1],[64,2], [64,1],[67,1],[60,1.5],[62,0.5], [64,4],
    [65,1],[65,1],[65,1.5],[65,0.5], [65,1],[64,1],[64,1],[64,0.5],[64,0.5], [67,1],[67,1],[65,1],[62,1], [60,4],
  ],
  bassRoots: [48, 48, 48, 48, 53, 48, 50, 43, 48, 48, 48, 48, 53, 48, 43, 48],
};

const WE_WISH_YOU: Section = {
  beatsPerBar: 3,
  pickup: 1,
  // prettier-ignore
  melody: [
    [55,1],
    [60,1],[60,0.5],[62,0.5],[60,0.5],[59,0.5], [57,1],[57,1],[57,1],
    [62,1],[62,0.5],[64,0.5],[62,0.5],[60,0.5], [59,1],[55,1],[55,1],
    [64,1],[64,0.5],[65,0.5],[64,0.5],[62,0.5], [60,1],[57,1],[55,0.5],[55,0.5],
    [57,1],[62,1],[59,1], [60,3],
  ],
  bassRoots: [48, 53, 50, 43, 48, 45, 43, 48],
};

const SECTIONS = [JINGLE_BELLS, WE_WISH_YOU];
const BASE_BPM = 150;
const MAX_LEVEL = 6; // loops before the escalation resets

const freq = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export class ChristmasMusic {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private timer: number | null = null;
  private level = 0;

  get playing() {
    return this.timer !== null;
  }

  start() {
    if (this.playing) return;
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.25;
    this.master.connect(this.ctx.destination);
    this.noise ??= this.makeNoise();
    this.level = 0;
    this.scheduleLoop(this.ctx.currentTime + 0.1);
  }

  stop() {
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    // Fade out and drop the graph; already-scheduled notes die with it.
    if (this.ctx && this.master) {
      const m = this.master;
      m.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
      window.setTimeout(() => m.disconnect(), 300);
    }
    this.master = null;
  }

  private scheduleLoop(at: number) {
    const transpose = this.level;
    const bpm = BASE_BPM * (1 + this.level * 0.08);
    const beat = 60 / bpm;
    let t = at;
    for (const section of SECTIONS) {
      t = this.scheduleSection(section, t, beat, transpose);
    }
    this.level = (this.level + 1) % MAX_LEVEL;
    // Queue the next loop shortly before this one ends.
    const delayMs = Math.max(0, (t - this.ctx!.currentTime - 0.5) * 1000);
    this.timer = window.setTimeout(() => this.scheduleLoop(t), delayMs);
  }

  private scheduleSection(s: Section, start: number, beat: number, transpose: number) {
    this.boom(start);
    let t = start;
    for (const [midi, beats] of s.melody) {
      if (midi !== null) this.lead(freq(midi + transpose), t, beats * beat * 0.9);
      t += beats * beat;
    }
    const end = t;
    // Bass + sleigh bells, bar by bar after any pickup.
    const barStart = start + s.pickup * beat;
    s.bassRoots.forEach((root, bar) => {
      const b0 = barStart + bar * s.beatsPerBar * beat;
      for (let i = 0; i < s.beatsPerBar; i++) {
        const octave = i % 2 === 0 ? 0 : 12;
        this.bass(freq(root + octave + transpose), b0 + i * beat, beat * 0.8);
        this.bells(b0 + i * beat);
        this.bells(b0 + (i + 0.5) * beat, 0.5);
      }
    });
    return end;
  }

  private lead(f: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(f, t);
    // Wobbly vibrato for maximum brainrot
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 7;
    lfoGain.gain.value = f * 0.012;
    lfo.connect(lfoGain).connect(osc.frequency);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    lfo.start(t);
    osc.stop(t + dur + 0.02);
    lfo.stop(t + dur + 0.02);
  }

  private bass(f: number, t: number, dur: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private bells(t: number, vol = 1) {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 7000;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.25 * vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    src.connect(hp).connect(g).connect(this.master!);
    src.start(t);
    src.stop(t + 0.1);
  }

  // Vine-boom-style drop: a pitched-down sine thud with some grit.
  private boom(t: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.6);
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) curve[i] = Math.tanh(((i / 255) * 2 - 1) * 4);
    shaper.curve = curve;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    osc.connect(shaper).connect(g).connect(this.master!);
    osc.start(t);
    osc.stop(t + 1.2);
  }

  private makeNoise() {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }
}
