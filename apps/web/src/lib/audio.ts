/**
 * Sound: a small Web Audio engine.
 *  - Plucked strings are synthesised with the Karplus–Strong algorithm (no samples,
 *    no recordings, nothing to license), cached per note and tuned exactly with playbackRate.
 *  - A look-ahead scheduler drives the metronome and strumming patterns sample-accurately.
 * Browsers only allow audio after a user gesture: call `audio.unlock()` from a click.
 */
import { type Frets, type StrumPattern, STANDARD, midiToFrequency, parsePatternToken, voicingMidi } from '@kinor/theory';

type Ctx = AudioContext;

class Engine {
  ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private buffers = new Map<number, { buf: AudioBuffer; rate: number }>();
  private noise: AudioBuffer | null = null;
  volume = 0.8;

  unlock(): Ctx {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC({ latencyHint: 'interactive' });
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.ratio.value = 4;
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(comp).connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  get now() { return this.ctx?.currentTime ?? 0; }

  setVolume(v: number) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  /** Karplus–Strong pluck buffer for a MIDI note. */
  private pluck(midi: number): { buf: AudioBuffer; rate: number } {
    const hit = this.buffers.get(midi);
    if (hit) return hit;
    const ctx = this.ctx!;
    const sr = ctx.sampleRate;
    const freq = midiToFrequency(midi);
    const exact = sr / freq;
    const N = Math.max(2, Math.floor(exact));
    const seconds = midi < 52 ? 3.2 : 2.4;
    const len = Math.floor(sr * seconds);
    const buf = ctx.createBuffer(1, len, sr);
    const out = buf.getChannelData(0);
    // Excitation: filtered noise (brightness depends on register).
    let prev = 0;
    const bright = midi > 60 ? 0.55 : 0.4;
    for (let i = 0; i < N; i++) {
      const w = Math.random() * 2 - 1;
      prev = prev + bright * (w - prev);
      out[i] = prev;
    }
    const decay = midi < 50 ? 0.9985 : midi < 62 ? 0.997 : 0.995;
    for (let i = N; i < len; i++) out[i] = decay * 0.5 * (out[i - N] + out[i - N - 1 < 0 ? 0 : i - N - 1]);
    // Normalise and add a short fade-in/out.
    let peak = 0;
    for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(out[i]));
    const g = peak > 0 ? 0.6 / peak : 1;
    for (let i = 0; i < len; i++) out[i] *= g * (i < 32 ? i / 32 : 1) * (i > len - 2000 ? (len - i) / 2000 : 1);
    const entry = { buf, rate: N / exact };
    this.buffers.set(midi, entry);
    return entry;
  }

  note(midi: number, when = this.now, gain = 0.7, duration?: number) {
    const ctx = this.unlock();
    const { buf, rate } = this.pluck(midi);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master!);
    src.start(Math.max(when, ctx.currentTime));
    if (duration) {
      g.gain.setValueAtTime(gain, when + duration);
      g.gain.exponentialRampToValueAtTime(0.0001, when + duration + 0.08);
      src.stop(when + duration + 0.1);
    }
    return { src, g };
  }

  /** Strum notes (low → high for down, high → low for up). */
  strum(midis: number[], when = this.now, opts: { direction?: 'down' | 'up'; gain?: number; spread?: number; duration?: number } = {}) {
    const notes = opts.direction === 'up' ? [...midis].reverse() : midis;
    const spread = opts.spread ?? 0.014;
    notes.forEach((m, i) => this.note(m, when + i * spread, (opts.gain ?? 0.6) * (1 - i * 0.03), opts.duration));
  }

  /** A short percussive "chuck" (palm-muted strum). */
  chuck(when = this.now, gain = 0.5) {
    const ctx = this.unlock();
    if (!this.noise) {
      const len = Math.floor(ctx.sampleRate * 0.08);
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len / 6));
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 1800;
    f.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(this.master!);
    src.start(Math.max(when, ctx.currentTime));
  }

  click(when = this.now, accent = false) {
    const ctx = this.unlock();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = accent ? 1760 : 1175;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(accent ? 0.5 : 0.3, when + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
    o.connect(g).connect(this.master!);
    o.start(when);
    o.stop(when + 0.06);
  }

  /** A steady reference tone (for tuning by ear). Returns a stop function. */
  tone(freq: number, seconds = 2.5): () => void {
    const ctx = this.unlock();
    const t = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.35, t + 0.03);
    g.gain.setValueAtTime(0.35, t + seconds - 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    g.connect(this.master!);
    const oscs = [1, 2, 3].map((h, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq * h;
      const hg = ctx.createGain();
      hg.gain.value = [1, 0.35, 0.15][i];
      o.connect(hg).connect(g);
      o.start(t);
      o.stop(t + seconds);
      return o;
    });
    return () => { try { oscs.forEach((o) => o.stop()); } catch { /* already stopped */ } };
  }
}

export const audio = new Engine();

/** MIDI notes for a voicing, with the capo applied (a capo raises every string). */
export function voicingNotes(frets: Frets, capo = 0): number[] {
  return voicingMidi(frets, STANDARD).map((m) => m + capo);
}

export function playChord(frets: Frets, capo = 0, mode: 'strum' | 'arpeggio' = 'strum') {
  const notes = voicingNotes(frets, capo);
  const t = audio.unlock().currentTime + 0.03;
  if (mode === 'strum') audio.strum(notes, t, { spread: 0.03, gain: 0.65 });
  else notes.forEach((m, i) => audio.note(m, t + i * 0.16, 0.6));
}

// ── Scheduler ──────────────────────────────────────────────────────────────────

export interface TickInfo { step: number; beat: number; bar: number; when: number }

/**
 * Calls `onStep` slightly ahead of time for each subdivision step so sounds can be
 * scheduled exactly; `onVisual` fires on the main thread at the moment the step sounds.
 */
export class Scheduler {
  private timer: number | null = null;
  private next = 0;
  private step = 0;
  private visualTimers: number[] = [];
  constructor(
    private opts: {
      bpm: () => number;
      stepsPerBeat: () => number;
      beatsPerBar: () => number;
      onStep: (t: TickInfo) => void;
      onVisual?: (t: TickInfo) => void;
    },
  ) {}

  get running() { return this.timer !== null; }

  start() {
    const ctx = audio.unlock();
    this.stop();
    this.step = 0;
    this.next = ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.pump(), 25);
    this.pump();
  }

  stop() {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.visualTimers.forEach((t) => clearTimeout(t));
    this.visualTimers = [];
  }

  private pump() {
    const ctx = audio.ctx!;
    while (this.next < ctx.currentTime + 0.12) {
      const spb = this.opts.stepsPerBeat();
      const stepsPerBar = spb * this.opts.beatsPerBar();
      const s = this.step;
      const info: TickInfo = { step: s % stepsPerBar, beat: Math.floor((s % stepsPerBar) / spb), bar: Math.floor(s / stepsPerBar), when: this.next };
      this.opts.onStep(info);
      if (this.opts.onVisual) {
        const delay = Math.max(0, (this.next - ctx.currentTime) * 1000);
        const id = window.setTimeout(() => {
          this.visualTimers = this.visualTimers.filter((x) => x !== id);
          this.opts.onVisual!(info);
        }, delay);
        this.visualTimers.push(id);
      }
      this.next += 60 / this.opts.bpm() / spb;
      this.step++;
    }
  }
}

/** Schedule one step of a strumming pattern for a voicing. */
export function playPatternStep(pattern: StrumPattern, index: number, frets: Frets, capo: number, when: number) {
  const token = pattern.tokens[index];
  if (!token) return;
  const step = parsePatternToken(token);
  const strings = frets
    .map((f, i) => (f === null ? null : { i, midi: STANDARD.strings[i] + f + capo }))
    .filter((x): x is { i: number; midi: number } => !!x);
  if (!strings.length) return;
  const gain = step.accent ? 0.75 : step.light ? 0.38 : 0.58;
  switch (step.kind) {
    case 'down':
      audio.strum(strings.map((s) => s.midi), when, { direction: 'down', gain, spread: 0.012 });
      break;
    case 'up':
      audio.strum(strings.slice(-4).map((s) => s.midi), when, { direction: 'up', gain: gain * 0.8, spread: 0.01 });
      break;
    case 'mute':
      audio.chuck(when, 0.45);
      break;
    case 'bass': {
      const s = step.target === 'alt' ? strings[Math.min(1, strings.length - 1)] : strings[0];
      audio.note(s.midi, when, gain + 0.1);
      break;
    }
    case 'string': {
      const want = 6 - Number(step.target ?? 1); // 1 = high e (index 5)
      const s = strings.reduce((a, b) => (Math.abs(b.i - want) < Math.abs(a.i - want) ? b : a));
      audio.note(s.midi, when, gain);
      break;
    }
    default:
      break;
  }
}
