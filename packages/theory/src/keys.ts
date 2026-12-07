/**
 * Keys and modes.
 *
 * Jewish music frequently uses modes beyond major/minor, most importantly
 * Freygish (Ahava Rabbah / Phrygian dominant: 1 b2 3 4 5 b6 b7). Each key is
 * associated with a "reference" major key whose key signature is used for
 * spelling, e.g. E freygish is written with the A minor signature (C major) plus
 * a raised G#, so its reference major key is C.
 */
import {
  type Note, type SpellingPreference, LETTERS, letterIndex, mod, noteToString, parseNotePrefix,
  pc, spellWithLetter, type FormatOptions,
} from './notes.js';

export type Mode = 'major' | 'minor' | 'freygish' | 'dorian' | 'mixolydian' | 'phrygian';

export interface Key {
  tonic: Note;
  mode: Mode;
}

export const MODES: readonly Mode[] = ['major', 'minor', 'freygish', 'dorian', 'mixolydian', 'phrygian'];

export const MODE_LABELS: Record<Mode, string> = {
  major: 'major',
  minor: 'minor',
  freygish: 'freygish',
  dorian: 'dorian',
  mixolydian: 'mixolydian',
  phrygian: 'phrygian',
};

export const MODE_DESCRIPTIONS: Record<Mode, string> = {
  major: 'Major',
  minor: 'Minor',
  freygish: 'Freygish (Ahava Rabbah, Phrygian dominant)',
  dorian: 'Dorian (Mi Sheberach-like minor with a raised 6th)',
  mixolydian: 'Mixolydian (major with a flat 7th, Adonai Malach)',
  phrygian: 'Phrygian',
};

/** Scale intervals (semitones from tonic) for each mode. */
export const MODE_SCALES: Record<Mode, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  freygish: [0, 1, 4, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
};

/**
 * Position of the mode's tonic within its reference major scale: semitone offset
 * from the reference major tonic and the number of letter steps.
 */
const MODE_DEGREE: Record<Mode, { semis: number; letters: number }> = {
  major: { semis: 0, letters: 0 },
  minor: { semis: 9, letters: 5 }, // 6th degree
  freygish: { semis: 4, letters: 2 }, // 3rd degree (signature of the minor key a 4th above)
  phrygian: { semis: 4, letters: 2 },
  dorian: { semis: 2, letters: 1 },
  mixolydian: { semis: 7, letters: 4 },
};

/** Conventional names for major keys by pitch class (fewest accidentals; F# over Gb). */
const MAJOR_KEY_TONICS: Note[] = [
  { letter: 'C', acc: 0 }, { letter: 'D', acc: -1 }, { letter: 'D', acc: 0 }, { letter: 'E', acc: -1 },
  { letter: 'E', acc: 0 }, { letter: 'F', acc: 0 }, { letter: 'F', acc: 1 }, { letter: 'G', acc: 0 },
  { letter: 'A', acc: -1 }, { letter: 'A', acc: 0 }, { letter: 'B', acc: -1 }, { letter: 'B', acc: 0 },
];

/** Number of sharps (+) or flats (-) in the signature of each conventional major key. */
const MAJOR_SIGNATURES: Record<string, number> = {
  C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F#': 6, 'C#': 7,
  F: -1, Bb: -2, Eb: -3, Ab: -4, Db: -5, Gb: -6, Cb: -7,
};

export function parseKey(input: string): Key | null {
  const s = input.trim();
  const r = parseNotePrefix(s);
  if (!r) return null;
  const rest = s.slice(r.length).trim().toLowerCase();
  let mode: Mode | null = null;
  if (rest === '' || rest === 'maj' || rest === 'major' || rest === 'ionian') mode = 'major';
  else if (rest === 'm' || rest === 'min' || rest === 'minor' || rest === '-' || rest === 'aeolian') mode = 'minor';
  else if (rest.startsWith('frey') || rest.startsWith('frei') || rest === 'phrygian dominant' || rest === 'ahava rabbah' || rest === 'hijaz') mode = 'freygish';
  else if (rest.startsWith('dor')) mode = 'dorian';
  else if (rest.startsWith('mixo')) mode = 'mixolydian';
  else if (rest.startsWith('phryg')) mode = 'phrygian';
  if (!mode) return null;
  return { tonic: r.note, mode };
}

export function keyToString(key: Key, opts: FormatOptions = {}): string {
  const t = noteToString(key.tonic, opts);
  switch (key.mode) {
    case 'major': return t;
    case 'minor': return `${t}m`;
    default: return `${t} ${MODE_LABELS[key.mode]}`;
  }
}

/** A human label, e.g. "B♭ major", "F♯ minor", "E freygish". */
export function keyLabel(key: Key, opts: FormatOptions = { unicode: true }): string {
  return `${noteToString(key.tonic, opts)} ${MODE_LABELS[key.mode]}`;
}

export function keysEqual(a: Key, b: Key): boolean {
  return a.mode === b.mode && a.tonic.letter === b.tonic.letter && a.tonic.acc === b.tonic.acc;
}

/** The reference major key (by spelled tonic) whose signature the key uses. */
export function referenceMajor(key: Key): Note {
  const d = MODE_DEGREE[key.mode];
  const letter = LETTERS[mod(letterIndex(key.tonic.letter) - d.letters, 7)];
  const target = mod(pc(key.tonic) - d.semis, 12);
  return spellWithLetter(target, letter) ?? MAJOR_KEY_TONICS[target];
}

/** Signature size of a key: positive = sharps, negative = flats. */
export function signatureOf(key: Key): number {
  const ref = referenceMajor(key);
  const name = noteToString(ref);
  if (name in MAJOR_SIGNATURES) return MAJOR_SIGNATURES[name];
  // Theoretical keys (e.g. D# major): sharps beyond 7 / flats beyond 7.
  const sharpsFromC = [0, 7, 2, 9, 4, 11, 6, 1].indexOf(pc(ref));
  return ref.acc > 0 ? 7 + ref.acc : sharpsFromC >= 0 ? sharpsFromC : -7;
}

export function spellingPreference(key: Key): SpellingPreference {
  return signatureOf(key) < 0 ? 'flats' : 'sharps';
}

/**
 * The conventional spelling of the key with the given tonic pitch class and mode
 * (e.g. pitch class 10 + major = Bb major, 6 + minor = F# minor, 8 + freygish = G# freygish).
 */
export function conventionalKey(tonicPc: number, mode: Mode): Key {
  const d = MODE_DEGREE[mode];
  const refPc = mod(tonicPc - d.semis, 12);
  const ref = MAJOR_KEY_TONICS[refPc];
  const letter = LETTERS[mod(letterIndex(ref.letter) + d.letters, 7)];
  const tonic = spellWithLetter(tonicPc, letter) ?? MAJOR_KEY_TONICS[mod(tonicPc, 12)];
  return { tonic, mode };
}

/** All twelve keys of a mode, conventionally spelled, ordered by pitch class from C. */
export function keysForMode(mode: Mode): Key[] {
  return Array.from({ length: 12 }, (_, i) => conventionalKey(i, mode));
}

export function transposeKey(key: Key, semitones: number): Key {
  return conventionalKey(mod(pc(key.tonic) + semitones, 12), key.mode);
}

/** Semitone distance (0..11) from key a to key b by tonic. */
export function keyDistance(a: Key, b: Key): number {
  return mod(pc(b.tonic) - pc(a.tonic), 12);
}

/** Signed shortest semitone offset (-5..+6) from a to b. */
export function signedKeyDistance(a: Key, b: Key): number {
  const d = keyDistance(a, b);
  return d > 6 ? d - 12 : d;
}

/** Relative major/minor tonic pitch class for quick comparisons. */
export function relativeMajorPc(key: Key): number {
  return pc(referenceMajor(key));
}

export function isMinorish(key: Key): boolean {
  return key.mode === 'minor' || key.mode === 'dorian' || key.mode === 'phrygian';
}
