/**
 * Guitar fretboard model, tunings and voicing analysis.
 *
 * Strings are indexed 0..5 from the LOW E string (6th string) to the HIGH E
 * string (1st string). `frets[i] === null` means muted, `0` means open.
 */
import { type Chord, chordPitchClasses, requiredPitchClasses, getQuality } from './chords.js';
import { mod, pc } from './notes.js';

export type Frets = (number | null)[];
/** 0 = no finger (open/muted), 1..4 = index..pinky, 5 = thumb. */
export type Fingers = number[];

export interface Barre {
  fret: number;
  /** Lowest-pitched string index covered (0 = low E). */
  from: number;
  /** Highest-pitched string index covered (5 = high E). */
  to: number;
  finger: number;
}

export interface Voicing {
  frets: Frets;
  fingers: Fingers;
  barres: Barre[];
  label?: string;
  /** Where the voicing came from: curated open shape, movable barre shape, generated. */
  source: 'open' | 'shape' | 'slash' | 'search' | 'custom';
  /** Shape family for movable voicings ("E", "A", "D", "C"). */
  shape?: string;
  /** True if the lowest note is a chord tone other than the root (and the chord has no slash bass). */
  inversion?: boolean;
}

export interface Tuning {
  id: string;
  name: string;
  /** MIDI note numbers of the open strings, low to high. */
  strings: number[];
  /**
   * Semitone offset relative to standard tuning if the tuning is a uniform shift
   * (half-step down = -1). Chord shapes stay valid for uniform shifts; for other
   * tunings, diagrams assume standard tuning and the tuner alone uses this tuning.
   */
  uniformShift: number | null;
}

export const TUNINGS: Tuning[] = [
  { id: 'standard', name: 'Standard (E A D G B E)', strings: [40, 45, 50, 55, 59, 64], uniformShift: 0 },
  { id: 'half-down', name: 'Half step down (Eb Ab Db Gb Bb Eb)', strings: [39, 44, 49, 54, 58, 63], uniformShift: -1 },
  { id: 'whole-down', name: 'Whole step down (D G C F A D)', strings: [38, 43, 48, 53, 57, 62], uniformShift: -2 },
  { id: 'drop-d', name: 'Drop D (D A D G B E)', strings: [38, 45, 50, 55, 59, 64], uniformShift: null },
  { id: 'dadgad', name: 'DADGAD', strings: [38, 45, 50, 55, 57, 62], uniformShift: null },
  { id: 'open-g', name: 'Open G (D G D G B D)', strings: [38, 43, 50, 55, 59, 62], uniformShift: null },
  { id: 'open-d', name: 'Open D (D A D F# A D)', strings: [38, 45, 50, 54, 57, 62], uniformShift: null },
  { id: 'open-e', name: 'Open E (E B E G# B E)', strings: [40, 47, 52, 56, 59, 64], uniformShift: null },
];

export const STANDARD = TUNINGS[0];
export const OPEN_STRING_PCS = STANDARD.strings.map((m) => mod(m, 12)); // [4, 9, 2, 7, 11, 4]
export const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];

export function fretsKey(frets: Frets): string {
  return frets.map((f) => (f === null ? 'x' : String(f))).join(',');
}

/** Compact notation like "x32010" (uses parentheses for frets ≥ 10: "x(10)(12)..."). */
export function fretsToString(frets: Frets): string {
  return frets.map((f) => (f === null ? 'x' : f >= 10 ? `(${f})` : String(f))).join('');
}

export function parseFrets(s: string): Frets | null {
  const out: Frets = [];
  const re = /\((\d{1,2})\)|x|X|\d/g;
  let m: RegExpExecArray | null;
  let consumed = 0;
  const clean = s.replace(/[\s,-]/g, '');
  while ((m = re.exec(clean))) {
    if (m.index !== consumed) return null;
    consumed += m[0].length;
    if (m[0] === 'x' || m[0] === 'X') out.push(null);
    else out.push(Number(m[1] ?? m[0]));
  }
  if (consumed !== clean.length || out.length !== 6) return null;
  return out;
}

export function soundingStrings(frets: Frets): number[] {
  return frets.map((f, i) => (f === null ? -1 : i)).filter((i) => i >= 0);
}

/** MIDI notes produced by a voicing (standard tuning, no capo), low to high. */
export function voicingMidi(frets: Frets, tuning: Tuning = STANDARD): number[] {
  const out: number[] = [];
  frets.forEach((f, i) => {
    if (f !== null) out.push(tuning.strings[i] + f);
  });
  return out;
}

export function voicingPitchClasses(frets: Frets): number[] {
  return voicingMidi(frets).map((m) => mod(m, 12));
}

export function bassPitchClass(frets: Frets): number | null {
  const m = voicingMidi(frets);
  return m.length ? mod(m[0], 12) : null;
}

export interface ValidationResult {
  ok: boolean;
  problems: string[];
  inversion: boolean;
}

/**
 * Check that a set of frets really spells the chord:
 *  - every sounding note is a chord tone (or the slash bass),
 *  - every required chord tone is present (optional ones such as the 5th may be omitted),
 *  - the lowest note is the slash bass (slash chords) or the root; an inversion is
 *    reported (and only tolerated by callers that opt in),
 *  - at least three strings sound (two for power chords).
 */
export function validateVoicing(frets: Frets, chord: Chord): ValidationResult {
  const problems: string[] = [];
  if (frets.length !== 6) return { ok: false, problems: ['must have 6 strings'], inversion: false };
  const pcs = voicingPitchClasses(frets);
  const minStrings = chord.quality === '5' ? 2 : 3;
  if (pcs.length < minStrings) problems.push('too few strings');
  const allowed = new Set(chordPitchClasses(chord));
  for (const p of pcs) if (!allowed.has(p)) problems.push(`foreign note pc ${p}`);
  const present = new Set(pcs);
  for (const r of requiredPitchClasses(chord)) {
    if (!present.has(r)) problems.push(`missing chord tone pc ${r}`);
  }
  const bass = bassPitchClass(frets);
  let inversion = false;
  if (chord.bass) {
    if (bass !== pc(chord.bass)) problems.push('slash bass is not the lowest note');
  } else if (bass !== pc(chord.root)) {
    // dim7 and aug chords are symmetrical: any chord tone in the bass names the same sound.
    const q = getQuality(chord.quality);
    if (!(q.id === 'dim7' || q.id === 'aug')) inversion = true;
  }
  return { ok: problems.length === 0, problems, inversion };
}

/** Lowest / highest fretted (non-open) frets. */
export function fretRange(frets: Frets): { min: number; max: number } | null {
  const fretted = frets.filter((f): f is number => f !== null && f > 0);
  if (!fretted.length) return null;
  return { min: Math.min(...fretted), max: Math.max(...fretted) };
}

/** The first fret shown on a 5-fret diagram. */
export function diagramBaseFret(frets: Frets): number {
  const r = fretRange(frets);
  if (!r) return 1;
  if (r.max <= 5) return 1;
  return r.min;
}

/**
 * Heuristic fingering for a fret pattern. Returns null if it can't be played
 * with four fingers (plus a barre with the index finger).
 */
export function assignFingers(frets: Frets): { fingers: Fingers; barres: Barre[] } | null {
  const fingers: Fingers = frets.map(() => 0);
  const notes = frets
    .map((f, s) => ({ f, s }))
    .filter((n): n is { f: number; s: number } => n.f !== null && n.f > 0);
  if (!notes.length) return { fingers, barres: [] };
  const minF = Math.min(...notes.map((n) => n.f));
  const maxF = Math.max(...notes.map((n) => n.f));
  if (maxF - minF > 4) return null;

  const tryAssign = (useBarre: boolean): { fingers: Fingers; barres: Barre[] } | null => {
    const fing: Fingers = frets.map(() => 0);
    const barres: Barre[] = [];
    let rest = notes;
    let nextFinger = 1;
    if (useBarre) {
      const atMin = notes.filter((n) => n.f === minF);
      if (atMin.length < 2) return null;
      const from = Math.min(...atMin.map((n) => n.s));
      const barreTo = Math.max(...atMin.map((n) => n.s));
      // Every string under the barre must be fretted at or above the barre fret:
      // an open or muted string can't sit under a barre.
      for (let s = from; s <= barreTo; s++) {
        if (frets[s] === 0 || frets[s] === null) return null;
      }
      barres.push({ fret: minF, from, to: barreTo, finger: 1 });
      for (const n of atMin) fing[n.s] = 1;
      rest = notes.filter((n) => n.f !== minF);
      nextFinger = 2;
    }
    // Remaining notes: order by fret then by string (low to high), one finger each, fingers increase with fret.
    const sorted = [...rest].sort((a, b) => a.f - b.f || a.s - b.s);
    let lastFret = useBarre ? minF : minF - 1;
    for (const n of sorted) {
      // Leave a gap finger for skipped frets when we have fingers to spare.
      const gap = n.f - lastFret - 1;
      const remaining = sorted.length - sorted.indexOf(n);
      if (gap > 0 && nextFinger + gap + remaining - 1 <= 4) nextFinger += Math.min(gap, 1);
      if (nextFinger > 4) return null;
      fing[n.s] = nextFinger++;
      lastFret = n.f;
    }
    return { fingers: fing, barres };
  };

  if (notes.length <= 4) {
    const plain = tryAssign(false);
    if (plain) return plain;
  }
  return tryAssign(true);
}

export interface DifficultyBreakdown {
  score: number; // 1..5 (one decimal)
  stars: 1 | 2 | 3 | 4 | 5;
  barre: 'none' | 'mini' | 'partial' | 'full';
  fingers: number;
  span: number;
  notes: string[];
}

/**
 * Difficulty of a voicing on a 1..5 scale. The model is intentionally simple and
 * explainable: fingers used, barre size, stretch, string spread, muted strings
 * inside the strum and thumb use. Calibrated so that Em ≈ 1, C/D/A ≈ 2,
 * small F ≈ 3, full barre F/Bm ≈ 4.
 */
export function voicingDifficulty(v: Pick<Voicing, 'frets' | 'fingers' | 'barres'>): DifficultyBreakdown {
  const { frets, fingers, barres } = v;
  const notes: string[] = [];
  const usedFingers = new Set(fingers.filter((f) => f > 0));
  let score = 0.6 + usedFingers.size * 0.35;

  let barre: DifficultyBreakdown['barre'] = 'none';
  for (const b of barres) {
    const size = b.to - b.from + 1;
    if (size >= 5) { score += 1.8; barre = 'full'; notes.push('full barre'); }
    else if (size >= 3) { score += 1.1; if (barre !== 'full') barre = 'partial'; notes.push('partial barre'); }
    else { score += 0.5; if (barre === 'none') barre = 'mini'; }
  }

  const range = fretRange(frets);
  const span = range ? range.max - range.min : 0;
  if (span > 2) { score += (span - 2) * 0.9; notes.push('stretch'); }

  // Reaching across many strings without a barre (e.g. open G) is a little harder.
  const fretted = frets.map((f, s) => (f !== null && f > 0 ? s : -1)).filter((s) => s >= 0);
  if (fretted.length >= 2 && barre === 'none') {
    const spread = Math.max(...fretted) - Math.min(...fretted);
    if (spread > 3) score += (spread - 3) * 0.15;
  }

  // Muted strings inside the sounding range must be damped while strumming.
  const sounding = soundingStrings(frets);
  if (sounding.length) {
    const lo = sounding[0];
    const hi = sounding[sounding.length - 1];
    let inner = 0;
    for (let s = lo; s <= hi; s++) if (frets[s] === null) inner++;
    if (inner) { score += inner * 0.8; notes.push('muted inner string'); }
    const outerMuted = 6 - (hi - lo + 1);
    score += outerMuted * 0.15;
  }

  if (fingers.includes(5)) { score += 0.8; notes.push('thumb'); }
  if (usedFingers.size >= 4) score += 0.2;

  // Three fingers crowded on one fret (A major style), when no barre is used.
  if (!barres.length) {
    const byFret = new Map<number, number>();
    frets.forEach((f, s) => { if (f !== null && f > 0 && fingers[s] > 0) byFret.set(f, (byFret.get(f) ?? 0) + 1); });
    for (const count of byFret.values()) if (count >= 3) score += 0.2;
  }

  // Open strings ringing against a high position are unusual and hard to keep clean.
  const open = frets.filter((f) => f === 0).length;
  if (open && range && range.max >= 5) { score += 0.8; notes.push('open strings with a high position'); }
  else score -= open * 0.1;
  if (range && range.min >= 7) score += 0.2;

  // Any full barre is at least "hard"; any partial barre at least "moderate".
  if (barre === 'full') score = Math.max(score, 3.6);
  else if (barre === 'partial') score = Math.max(score, 2.6);

  score = Math.max(1, Math.min(5, Math.round(score * 10) / 10));
  const stars = Math.max(1, Math.min(5, Math.round(score))) as DifficultyBreakdown['stars'];
  return { score, stars, barre, fingers: usedFingers.size, span, notes };
}

export const DIFFICULTY_LABELS = ['', 'Very easy', 'Easy', 'Moderate', 'Hard', 'Very hard'];

export function isBarre(v: Pick<Voicing, 'barres'>): boolean {
  return v.barres.some((b) => b.to - b.from + 1 >= 3);
}

/** A movement cost between two voicings: how far the hand travels and how many fingers move. */
export function transitionCost(a: Voicing, b: Voicing): number {
  // Anything within the first four frets counts as "open position".
  const position = (v: Voicing) => {
    const r = fretRange(v.frets);
    return !r || r.max <= 4 ? 1 : r.min;
  };
  const posA = position(a);
  const posB = position(b);
  let cost = Math.abs(posA - posB) * 0.25;
  // Fingers that stay on the same string+fret are free; others cost.
  let moved = 0;
  let kept = 0;
  for (let s = 0; s < 6; s++) {
    const fa = a.frets[s];
    const fb = b.frets[s];
    const fingA = a.fingers[s];
    const fingB = b.fingers[s];
    if (fingB > 0) {
      if (fa === fb && fingA === fingB) kept++;
      else moved++;
    }
  }
  cost += moved * 0.12 - kept * 0.08;
  if (isBarre(a) !== isBarre(b)) cost += 0.25;
  return Math.max(0, cost);
}
