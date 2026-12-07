/**
 * Microphone tuner: YIN pitch detection on an AnalyserNode.
 * Works wherever the page may use the microphone (it can't inside sandboxed previews).
 */
import { audio } from './audio';

export interface PitchReading { freq: number; clarity: number; rms: number }

/** YIN fundamental-frequency estimate. Returns null for silence or noise. */
export function detectPitch(buf: Float32Array, sampleRate: number): PitchReading | null {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.008) return null;
  const minF = 60;
  const maxF = 1200;
  const maxTau = Math.min(Math.floor(sampleRate / minF), Math.floor(buf.length / 2));
  const minTau = Math.floor(sampleRate / maxF);
  const d = new Float32Array(maxTau + 1);
  const W = buf.length - maxTau;
  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < W; i++) {
      const x = buf[i] - buf[i + tau];
      sum += x * x;
    }
    d[tau] = sum;
  }
  // Cumulative mean normalised difference.
  const cmnd = new Float32Array(maxTau + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    running += d[tau];
    cmnd[tau] = running === 0 ? 1 : (d[tau] * tau) / running;
  }
  const threshold = 0.12;
  let tau = -1;
  for (let t = minTau; t <= maxTau; t++) {
    if (cmnd[t] < threshold) {
      while (t + 1 <= maxTau && cmnd[t + 1] < cmnd[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;
  // Parabolic interpolation for sub-sample accuracy.
  const a = cmnd[tau - 1] ?? cmnd[tau];
  const b = cmnd[tau];
  const c = cmnd[tau + 1] ?? cmnd[tau];
  const denom = a + c - 2 * b;
  const shift = denom !== 0 ? (a - c) / (2 * denom) : 0;
  const period = tau + shift;
  return { freq: sampleRate / period, clarity: 1 - b, rms };
}

export class MicTuner {
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private raf = 0;
  private history: number[] = [];

  async start(onReading: (r: PitchReading | null) => void) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser does not offer microphone access.');
    const ctx = audio.unlock();
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    const src = ctx.createMediaStreamSource(this.stream);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 4096;
    src.connect(this.analyser);
    const buf = new Float32Array(this.analyser.fftSize);
    const loop = () => {
      this.analyser!.getFloatTimeDomainData(buf);
      const r = detectPitch(buf, ctx.sampleRate);
      if (r && r.clarity > 0.85) {
        this.history.push(r.freq);
        if (this.history.length > 5) this.history.shift();
        const sorted = [...this.history].sort((x, y) => x - y);
        onReading({ ...r, freq: sorted[Math.floor(sorted.length / 2)] });
      } else {
        this.history = [];
        onReading(null);
      }
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.analyser = null;
    this.history = [];
  }
}
