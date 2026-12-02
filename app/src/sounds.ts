// Synthesised sound effects (Web Audio, no files).

import { christmasMusic } from "./christmasMusic";

let ctx: AudioContext | null = null;

// Call synchronously inside a click/submit handler: browsers (Safari
// especially) only allow audio from a context created or resumed during a
// user gesture, and the sound itself plays after an await.
export function primeAudio() {
  ctx ??= new AudioContext();
  void ctx.resume();
}

// "Wah wah wah waaah": four descending trombone-ish notes, the last one
// long with a wobble.
export function playSadTrombone() {
  if (!ctx) return;
  // The trombone takes priority: duck the music and cut any HO HO HO.
  christmasMusic.duck(3.3);
  window.speechSynthesis?.cancel();
  const notes: [freq: number, dur: number][] = [
    [392.0, 0.42], // G4
    [370.0, 0.42], // F#4
    [349.2, 0.42], // F4
    [329.6, 1.5], // E4
  ];
  const out = ctx.createGain();
  out.gain.value = 0.35;
  out.connect(ctx.destination);

  let t = ctx.currentTime + 0.05;
  notes.forEach(([f, dur], i) => {
    const last = i === notes.length - 1;
    const osc = ctx!.createOscillator();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.linearRampToValueAtTime(f * 0.97, t + dur);

    if (last) {
      const lfo = ctx!.createOscillator();
      const depth = ctx!.createGain();
      lfo.frequency.value = 6;
      depth.gain.value = f * 0.03;
      lfo.connect(depth).connect(osc.frequency);
      lfo.start(t);
      lfo.stop(t + dur);
    }

    // The "wah": a lowpass that opens and closes on each note.
    const lp = ctx!.createBiquadFilter();
    lp.type = "lowpass";
    lp.Q.value = 6;
    lp.frequency.setValueAtTime(400, t);
    lp.frequency.linearRampToValueAtTime(1600, t + 0.12);
    lp.frequency.linearRampToValueAtTime(500, t + dur);

    const g = ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1, t + 0.04);
    g.gain.setValueAtTime(1, t + dur - 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(lp).connect(g).connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
    t += dur + 0.04;
  });
}
