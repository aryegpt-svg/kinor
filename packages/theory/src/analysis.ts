/**
 * Harmonic analysis: key detection, scale degrees and Roman numerals.
 */
import { type Chord, getQuality, parseChord, triadType } from './chords.js';
import { type Key, type Mode, MODE_SCALES, conventionalKey } from './keys.js';
import { mod, pc } from './notes.js';

/** Diatonic triad quality on each scale degree of a mode. */
function diatonicTriads(mode: Mode): ('maj' | 'min' | 'dim' | 'aug')[] {
  const scale = MODE_SCALES[mode];
  return scale.map((_, i) => {
    const third = mod(scale[(i + 2) % 7] - scale[i], 12);
    const fifth = mod(scale[(i + 4) % 7] - scale[i], 12);
    if (third === 4 && fifth === 7) return 'maj';
    if (third === 3 && fifth === 7) return 'min';
    if (third === 3 && fifth === 6) return 'dim';
    return 'aug';
  });
}

/**
 * How well a chord belongs to a key: 1 = diatonic (including the harmonic-minor V and vii°),
 * 0.5 = a common borrowed chord (♭VII or iv in major), 0 = foreign.
 */
export function chordKeyFit(chord: Chord, key: Key): 0 | 0.5 | 1 {
  const scale = MODE_SCALES[key.mode];
  const rel = mod(pc(chord.root) - pc(key.tonic), 12);
  const deg = scale.indexOf(rel);
  const t = triadType(chord);
  if (deg >= 0) {
    const expected = diatonicTriads(key.mode)[deg];
    if (t === expected || t === 'sus' || t === '5') return 1;
  }
  if (key.mode === 'minor' && rel === 7 && t === 'maj') return 1; // V in minor (harmonic minor)
  if (key.mode === 'minor' && rel === 11 && t === 'dim') return 1; // vii° in harmonic minor
  if (key.mode === 'freygish' && rel === 5 && t === 'min') return 1;
  if (key.mode === 'major' && rel === 10 && t === 'maj') return 0.5; // ♭VII
  if (key.mode === 'major' && rel === 5 && t === 'min') return 0.5; // iv borrowed from minor
  return 0;
}

/** Does this chord belong to the key (diatonic, or a very common borrowed chord)? */
export function chordFitsKey(chord: Chord, key: Key): boolean {
  return chordKeyFit(chord, key) > 0;
}

/**
 * Guess the key of a chord progression. Considers major, minor and freygish keys;
 * the first and especially the last chord weigh heavily (songs tend to end on the tonic).
 */
export function detectKey(chords: Chord[]): Key {
  if (!chords.length) return conventionalKey(0, 'major');
  let best: { key: Key; score: number } | null = null;
  const modes: Mode[] = ['major', 'minor', 'freygish'];
  for (let t = 0; t < 12; t++) {
    for (const mode of modes) {
      const key = conventionalKey(t, mode);
      let score = 0;
      for (const c of chords) {
        const fit = chordKeyFit(c, key);
        score += fit === 1 ? 1 : fit === 0.5 ? 0.2 : -0.6;
      }
      const isTonic = (c: Chord) => {
        if (mod(pc(c.root) - t, 12) !== 0) return false;
        const tt = triadType(c);
        if (mode === 'minor') return tt === 'min';
        return tt === 'maj' || tt === 'sus' || tt === '5';
      };
      if (isTonic(chords[0])) score += 1.5;
      if (isTonic(chords[chords.length - 1])) score += 2;
      // An authentic cadence (V or V7 resolving to the tonic) is strong evidence.
      for (let i = 1; i < chords.length; i++) {
        const prev = chords[i - 1];
        if (isTonic(chords[i]) && mod(pc(prev.root) - t, 12) === 7 && triadType(prev) === 'maj') { score += 0.5; break; }
      }
      if (mode === 'freygish') score -= 0.8; // prefer major/minor on ties
      // Freygish needs evidence: a minor iv or bvii and the major tonic.
      if (mode === 'freygish') {
        const hasIv = chords.some((c) => mod(pc(c.root) - t, 12) === 5 && triadType(c) === 'min');
        const hasTonic = chords.some((c) => isTonic(c));
        if (!hasIv || !hasTonic) score -= 5;
      }
      if (!best || score > best.score) best = { key, score };
    }
  }
  return best!.key;
}

export function detectKeyFromSymbols(symbols: string[]): Key {
  return detectKey(symbols.map((s) => parseChord(s)).filter((c): c is Chord => !!c));
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
/** Semitone offset → [degree index, accidental] relative to the major scale. */
const CHROMATIC_DEGREES: [number, string][] = [
  [0, ''], [1, '♭'], [1, ''], [2, '♭'], [2, ''], [3, ''], [4, '♭'], [4, ''], [5, '♭'], [5, ''], [6, '♭'], [6, ''],
];

/** Roman numeral of a chord in a key, e.g. "IV", "vi", "V7", "♭VII", "ii°", "V/V" not attempted. */
export function romanNumeral(chord: Chord, key: Key): string {
  const rel = mod(pc(chord.root) - pc(key.tonic), 12);
  const [deg, acc] = CHROMATIC_DEGREES[rel];
  const t = triadType(chord);
  let numeral = ROMAN[deg];
  if (t === 'min' || t === 'dim') numeral = numeral.toLowerCase();
  const q = getQuality(chord.quality);
  let suffix = '';
  if (t === 'dim') suffix = q.id === 'm7b5' ? 'ø7' : q.id === 'dim7' ? '°7' : '°';
  else if (t === 'aug') suffix = '+';
  else if (q.id !== 'maj' && q.id !== 'min') suffix = q.symbol.replace(/^m(?!aj)/, '');
  let out = acc + numeral + suffix;
  if (chord.bass) {
    const brel = mod(pc(chord.bass) - pc(key.tonic), 12);
    const [bdeg, bacc] = CHROMATIC_DEGREES[brel];
    out += '/' + bacc + (bdeg + 1);
  }
  return out;
}

/** Interval pattern between consecutive chord roots + qualities: key-independent fingerprint. */
export function progressionFingerprint(chords: Chord[]): string[] {
  const out: string[] = [];
  for (let i = 1; i < chords.length; i++) {
    const step = mod(pc(chords[i].root) - pc(chords[i - 1].root), 12);
    out.push(`${step}${triadType(chords[i - 1])}>${triadType(chords[i])}`);
  }
  return out;
}

/** Collapse immediate repeats: C C G G Am → C G Am. */
export function dedupeConsecutive<T>(items: T[], eq: (a: T, b: T) => boolean): T[] {
  const out: T[] = [];
  for (const it of items) if (!out.length || !eq(out[out.length - 1], it)) out.push(it);
  return out;
}

/** Is a semitone offset (relative to the key tonic) part of the key's scale? */
export function inScale(key: Key, pitchClass: number): boolean {
  return MODE_SCALES[key.mode].includes(mod(pitchClass - pc(key.tonic), 12));
}
