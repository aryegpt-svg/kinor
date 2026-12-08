/**
 * Chord symbols: parsing, formatting and pitch content.
 *
 * Qualities are defined by scale degrees ("1", "b3", "5", "b7"…), not just by
 * semitones, so chord tones can be spelled correctly (C7 contains B♭, not A♯).
 */
import {
  type Note, type FormatOptions, LETTERS, letterIndex, mod, noteToString, parseNotePrefix, pc,
  spellWithLetter, noteFromPc,
} from './notes.js';

export type Degree =
  | '1' | 'b2' | '2' | '#2' | 'b3' | '3' | '4' | '#4' | 'b5' | '5' | '#5' | 'b6' | '6' | 'bb7' | 'b7' | '7'
  | 'b9' | '9' | '#9' | '11' | '#11' | 'b13' | '13';

/** semitones from the root, and letter steps from the root letter. */
const DEGREES: Record<Degree, [number, number]> = {
  '1': [0, 0], b2: [1, 1], '2': [2, 1], '#2': [3, 1], b3: [3, 2], '3': [4, 2], '4': [5, 3], '#4': [6, 3],
  b5: [6, 4], '5': [7, 4], '#5': [8, 4], b6: [8, 5], '6': [9, 5], bb7: [9, 6], b7: [10, 6], '7': [11, 6],
  b9: [1, 1], '9': [2, 1], '#9': [3, 1], '11': [5, 3], '#11': [6, 3], b13: [8, 5], '13': [9, 5],
};

export function degreeSemitones(d: Degree): number {
  return DEGREES[d][0];
}

export type ChordFamily = 'major' | 'minor' | 'dominant' | 'diminished' | 'augmented' | 'suspended' | 'power';

export interface QualityDef {
  id: string;
  /** Canonical suffix as displayed after the root (e.g. "m7", "maj7", "sus4"). */
  symbol: string;
  /** Accepted spellings of the suffix (normalised: no spaces). */
  aliases: string[];
  degrees: Degree[];
  /** Degrees that a guitar voicing may leave out. */
  optional: Degree[];
  family: ChordFamily;
  name: string;
  /** Rough harmonic complexity: 0 triad, 1 seventh/sus/add, 2 extended/altered. */
  complexity: 0 | 1 | 2;
}

export const QUALITIES: QualityDef[] = [
  { id: 'maj', symbol: '', aliases: ['', 'M', 'maj', 'major', 'Maj'], degrees: ['1', '3', '5'], optional: [], family: 'major', name: 'major', complexity: 0 },
  { id: 'min', symbol: 'm', aliases: ['m', 'min', '-', 'mi', 'minor', 'mn'], degrees: ['1', 'b3', '5'], optional: [], family: 'minor', name: 'minor', complexity: 0 },
  { id: '5', symbol: '5', aliases: ['5', '(no3)', 'no3'], degrees: ['1', '5'], optional: [], family: 'power', name: 'power chord', complexity: 0 },
  { id: 'dim', symbol: 'dim', aliases: ['dim', '°', 'o', 'mb5', 'm(b5)'], degrees: ['1', 'b3', 'b5'], optional: [], family: 'diminished', name: 'diminished', complexity: 1 },
  { id: 'aug', symbol: 'aug', aliases: ['aug', '+', '+5', '#5', '(#5)'], degrees: ['1', '3', '#5'], optional: [], family: 'augmented', name: 'augmented', complexity: 1 },
  { id: 'sus2', symbol: 'sus2', aliases: ['sus2', '2'], degrees: ['1', '2', '5'], optional: [], family: 'suspended', name: 'suspended 2nd', complexity: 1 },
  { id: 'sus4', symbol: 'sus4', aliases: ['sus4', 'sus', '4'], degrees: ['1', '4', '5'], optional: [], family: 'suspended', name: 'suspended 4th', complexity: 1 },
  { id: '6', symbol: '6', aliases: ['6', 'maj6', 'M6', 'add6'], degrees: ['1', '3', '5', '6'], optional: ['5'], family: 'major', name: 'major 6th', complexity: 1 },
  { id: 'm6', symbol: 'm6', aliases: ['m6', 'min6', '-6'], degrees: ['1', 'b3', '5', '6'], optional: ['5'], family: 'minor', name: 'minor 6th', complexity: 1 },
  { id: '7', symbol: '7', aliases: ['7', 'dom7', 'dom'], degrees: ['1', '3', '5', 'b7'], optional: ['5'], family: 'dominant', name: 'dominant 7th', complexity: 1 },
  { id: 'maj7', symbol: 'maj7', aliases: ['maj7', 'M7', 'Δ', 'Δ7', 'ma7', 'j7', 'Maj7', 'major7'], degrees: ['1', '3', '5', '7'], optional: ['5'], family: 'major', name: 'major 7th', complexity: 1 },
  { id: 'm7', symbol: 'm7', aliases: ['m7', 'min7', '-7', 'mi7'], degrees: ['1', 'b3', '5', 'b7'], optional: ['5'], family: 'minor', name: 'minor 7th', complexity: 1 },
  { id: 'mMaj7', symbol: 'm(maj7)', aliases: ['m(maj7)', 'mmaj7', 'mM7', 'm/maj7', '-maj7', 'minmaj7', 'm(M7)', '-Δ7'], degrees: ['1', 'b3', '5', '7'], optional: ['5'], family: 'minor', name: 'minor-major 7th', complexity: 2 },
  { id: 'm7b5', symbol: 'm7b5', aliases: ['m7b5', 'ø', 'ø7', 'm7(b5)', '-7b5', 'min7b5'], degrees: ['1', 'b3', 'b5', 'b7'], optional: [], family: 'diminished', name: 'half-diminished', complexity: 2 },
  { id: 'dim7', symbol: 'dim7', aliases: ['dim7', '°7', 'o7'], degrees: ['1', 'b3', 'b5', 'bb7'], optional: [], family: 'diminished', name: 'diminished 7th', complexity: 1 },
  { id: '7sus4', symbol: '7sus4', aliases: ['7sus4', '7sus', 'sus7', '7(sus4)'], degrees: ['1', '4', '5', 'b7'], optional: ['5'], family: 'suspended', name: 'dominant 7th sus4', complexity: 1 },
  { id: '7sus2', symbol: '7sus2', aliases: ['7sus2'], degrees: ['1', '2', '5', 'b7'], optional: ['5'], family: 'suspended', name: 'dominant 7th sus2', complexity: 2 },
  { id: 'add9', symbol: 'add9', aliases: ['add9', 'add2', '(add9)', '(add2)'], degrees: ['1', '3', '5', '9'], optional: ['5'], family: 'major', name: 'added 9th', complexity: 1 },
  { id: 'madd9', symbol: 'madd9', aliases: ['madd9', 'm(add9)', 'madd2', 'm(add2)', 'minadd9'], degrees: ['1', 'b3', '5', '9'], optional: ['5'], family: 'minor', name: 'minor added 9th', complexity: 1 },
  { id: 'add11', symbol: 'add11', aliases: ['add11', 'add4', '(add11)', '(add4)'], degrees: ['1', '3', '5', '11'], optional: ['5'], family: 'major', name: 'added 11th', complexity: 2 },
  { id: '6/9', symbol: '6/9', aliases: ['6/9', '69', '6add9', '6(add9)'], degrees: ['1', '3', '5', '6', '9'], optional: ['5'], family: 'major', name: 'six-nine', complexity: 2 },
  { id: '9', symbol: '9', aliases: ['9', 'dom9'], degrees: ['1', '3', '5', 'b7', '9'], optional: ['5'], family: 'dominant', name: 'dominant 9th', complexity: 2 },
  { id: 'maj9', symbol: 'maj9', aliases: ['maj9', 'M9', 'Δ9', 'ma9'], degrees: ['1', '3', '5', '7', '9'], optional: ['5'], family: 'major', name: 'major 9th', complexity: 2 },
  { id: 'm9', symbol: 'm9', aliases: ['m9', 'min9', '-9'], degrees: ['1', 'b3', '5', 'b7', '9'], optional: ['5'], family: 'minor', name: 'minor 9th', complexity: 2 },
  { id: '9sus4', symbol: '9sus4', aliases: ['9sus4', '9sus'], degrees: ['1', '4', '5', 'b7', '9'], optional: ['5'], family: 'suspended', name: '9th sus4', complexity: 2 },
  { id: '11', symbol: '11', aliases: ['11', 'dom11'], degrees: ['1', '3', '5', 'b7', '9', '11'], optional: ['3', '5', '9'], family: 'dominant', name: 'dominant 11th', complexity: 2 },
  { id: 'm11', symbol: 'm11', aliases: ['m11', 'min11', '-11'], degrees: ['1', 'b3', '5', 'b7', '9', '11'], optional: ['5', '9'], family: 'minor', name: 'minor 11th', complexity: 2 },
  { id: '13', symbol: '13', aliases: ['13', 'dom13'], degrees: ['1', '3', '5', 'b7', '9', '13'], optional: ['5', '9'], family: 'dominant', name: 'dominant 13th', complexity: 2 },
  { id: 'maj13', symbol: 'maj13', aliases: ['maj13', 'M13', 'Δ13'], degrees: ['1', '3', '5', '7', '9', '13'], optional: ['5', '9'], family: 'major', name: 'major 13th', complexity: 2 },
  { id: 'm13', symbol: 'm13', aliases: ['m13', 'min13', '-13'], degrees: ['1', 'b3', '5', 'b7', '9', '13'], optional: ['5', '9'], family: 'minor', name: 'minor 13th', complexity: 2 },
  { id: '7b9', symbol: '7b9', aliases: ['7b9', '7(b9)', '7-9'], degrees: ['1', '3', '5', 'b7', 'b9'], optional: ['5'], family: 'dominant', name: 'dominant 7th flat 9', complexity: 2 },
  { id: '7#9', symbol: '7#9', aliases: ['7#9', '7(#9)', '7+9'], degrees: ['1', '3', '5', 'b7', '#9'], optional: ['5'], family: 'dominant', name: 'dominant 7th sharp 9', complexity: 2 },
  { id: '7b5', symbol: '7b5', aliases: ['7b5', '7(b5)', '7-5'], degrees: ['1', '3', 'b5', 'b7'], optional: [], family: 'dominant', name: 'dominant 7th flat 5', complexity: 2 },
  { id: '7#5', symbol: '7#5', aliases: ['7#5', '7(#5)', '+7', 'aug7', '7+', '7+5'], degrees: ['1', '3', '#5', 'b7'], optional: [], family: 'augmented', name: 'augmented 7th', complexity: 2 },
  { id: 'maj7#11', symbol: 'maj7#11', aliases: ['maj7#11', 'maj7(#11)', 'Δ#11'], degrees: ['1', '3', '5', '7', '#11'], optional: ['5'], family: 'major', name: 'major 7th sharp 11', complexity: 2 },
];

const QUALITY_BY_ID = new Map(QUALITIES.map((q) => [q.id, q]));
const QUALITY_BY_ALIAS = new Map<string, QualityDef>();
for (const q of QUALITIES) for (const a of q.aliases) if (!QUALITY_BY_ALIAS.has(a)) QUALITY_BY_ALIAS.set(a, q);

export function getQuality(id: string): QualityDef {
  const q = QUALITY_BY_ID.get(id);
  if (!q) throw new Error(`Unknown chord quality: ${id}`);
  return q;
}

export interface Chord {
  root: Note;
  quality: string; // QualityDef id
  bass?: Note;
}

function normaliseSuffix(s: string): string {
  return s
    .replace(/\s+/g, '')
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b')
    .replace(/^min(?=maj)/, 'm')
    .replace(/\(\)/g, '');
}

function lookupSuffix(suffix: string): QualityDef | undefined {
  const s = normaliseSuffix(suffix);
  const direct = QUALITY_BY_ALIAS.get(s);
  if (direct) return direct;
  // Tolerate parentheses: "m(7)" -> "m7", "7(b9)" handled by aliases, "sus(4)"...
  const unparen = s.replace(/[()]/g, '');
  const viaUnparen = QUALITY_BY_ALIAS.get(unparen);
  if (viaUnparen) return viaUnparen;
  // Case-insensitive fallbacks for words, but never for the m / M distinction.
  if (/^[A-Z][a-z]/.test(s)) {
    const lowered = QUALITY_BY_ALIAS.get(s.toLowerCase());
    if (lowered) return lowered;
  }
  return undefined;
}

/**
 * Parse a chord symbol such as "C", "F#m7", "Bbmaj7", "Dsus4", "G/B", "C6/9",
 * "Am7b5", "E7#9", "Ebadd9/G". Returns null if the symbol is not a chord.
 */
export function parseChord(input: string): Chord | null {
  let s = input.trim();
  if (!s) return null;
  // Strip trailing performance marks that often appear in charts: "C*", "G!", "D."
  s = s.replace(/[*!.]+$/, '');
  // An optional chord, printed in parentheses: "(Am)".
  const opt = /^\((.+)\)$/.exec(s);
  if (opt) s = opt[1].trim();
  const rootR = parseNotePrefix(s);
  if (!rootR) return null;
  const rest = s.slice(rootR.length);

  // Find a slash bass: last "/" followed by a note name at the end. "6/9" must not be taken as a slash chord.
  let suffix = rest;
  let bass: Note | undefined;
  const slashIdx = rest.lastIndexOf('/');
  if (slashIdx >= 0) {
    const after = rest.slice(slashIdx + 1);
    const bassR = parseNotePrefix(after);
    if (bassR && bassR.length === after.length) {
      bass = bassR.note;
      suffix = rest.slice(0, slashIdx);
    }
  }
  const q = lookupSuffix(suffix);
  if (!q) return null;
  const chord: Chord = { root: rootR.note, quality: q.id };
  if (bass && pc(bass) !== pc(rootR.note)) chord.bass = bass;
  return chord;
}

/** True for an optional chord written in parentheses, such as "(Am)". */
export function isOptionalChord(symbol: string): boolean {
  return /^\(.+\)$/.test(symbol.trim()) && parseChord(symbol) !== null;
}

export function isChordSymbol(token: string): boolean {
  return parseChord(token) !== null;
}

export function chordSuffix(chord: Chord, opts: FormatOptions = {}): string {
  const sym = getQuality(chord.quality).symbol;
  if (!opts.unicode) return sym;
  return sym.replace(/#/g, '♯').replace(/b(?=\d)/g, '♭');
}

export function chordToString(chord: Chord, opts: FormatOptions = {}): string {
  let out = noteToString(chord.root, opts) + chordSuffix(chord, opts);
  if (chord.bass) out += '/' + noteToString(chord.bass, opts);
  return out;
}

export function chordName(chord: Chord, opts: FormatOptions = { unicode: true }): string {
  const q = getQuality(chord.quality);
  let s = `${noteToString(chord.root, opts)} ${q.name}`;
  if (chord.bass) s += ` over ${noteToString(chord.bass, opts)}`;
  return s;
}

export function chordsEqual(a: Chord, b: Chord): boolean {
  return chordToString(a) === chordToString(b);
}

/** Pitch classes of the chord tones (root first, bass added if it is a non-chord tone). */
export function chordPitchClasses(chord: Chord): number[] {
  const q = getQuality(chord.quality);
  const rootPc = pc(chord.root);
  const pcs = q.degrees.map((d) => mod(rootPc + DEGREES[d][0], 12));
  if (chord.bass && !pcs.includes(pc(chord.bass))) pcs.push(pc(chord.bass));
  return pcs;
}

export function requiredPitchClasses(chord: Chord): number[] {
  const q = getQuality(chord.quality);
  const rootPc = pc(chord.root);
  return q.degrees.filter((d) => !q.optional.includes(d)).map((d) => mod(rootPc + DEGREES[d][0], 12));
}

/** Spelled chord tones, e.g. C7 → C E G B♭. */
export function chordNotes(chord: Chord): Note[] {
  const q = getQuality(chord.quality);
  const rootPc = pc(chord.root);
  return q.degrees.map((d) => {
    const [semis, steps] = DEGREES[d];
    const letter = LETTERS[mod(letterIndex(chord.root.letter) + steps, 7)];
    return spellWithLetter(mod(rootPc + semis, 12), letter) ?? noteFromPc(rootPc + semis);
  });
}

export function chordDegrees(chord: Chord): Degree[] {
  return [...getQuality(chord.quality).degrees];
}

/** Map pitch class → degree label within the chord (for diagrams: "R", "3", "5"...). */
export function degreeOfPitchClass(chord: Chord, pitchClass: number): string | null {
  const q = getQuality(chord.quality);
  const rootPc = pc(chord.root);
  for (const d of q.degrees) {
    if (mod(rootPc + DEGREES[d][0], 12) === mod(pitchClass, 12)) return d === '1' ? 'R' : d;
  }
  if (chord.bass && pc(chord.bass) === mod(pitchClass, 12)) return 'B';
  return null;
}

export function familyOf(chord: Chord): ChordFamily {
  return getQuality(chord.quality).family;
}

/** Major / minor / other "colour" used by simplification and key detection. */
export function triadType(chord: Chord): 'maj' | 'min' | 'dim' | 'aug' | 'sus' | '5' {
  const q = getQuality(chord.quality);
  if (q.degrees.includes('3')) return q.degrees.includes('#5') ? 'aug' : 'maj';
  if (q.degrees.includes('b3')) return q.degrees.includes('b5') ? 'dim' : 'min';
  if (q.id === '5') return '5';
  return 'sus';
}

/** Find a quality whose pitch content (relative to root) equals the given set. */
export function qualityFromIntervals(intervals: number[]): QualityDef | undefined {
  const target = [...new Set(intervals.map((i) => mod(i, 12)))].sort((a, b) => a - b).join(',');
  return QUALITIES.find(
    (q) => [...new Set(q.degrees.map((d) => DEGREES[d][0]))].sort((a, b) => a - b).join(',') === target,
  );
}

export function withQuality(chord: Chord, quality: string, keepBass = true): Chord {
  const c: Chord = { root: chord.root, quality };
  if (keepBass && chord.bass) c.bass = chord.bass;
  return c;
}

export function withoutBass(chord: Chord): Chord {
  return { root: chord.root, quality: chord.quality };
}

/** Stable key for caching voicings: depends on pitch content only (enharmonics share voicings). */
export function chordShapeKey(chord: Chord): string {
  return `${pc(chord.root)}:${chord.quality}${chord.bass ? '/' + pc(chord.bass) : ''}`;
}
