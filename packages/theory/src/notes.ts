/**
 * Notes, pitch classes and spelling.
 *
 * A Note is a *spelled* pitch class: letter + accidental. Spelling matters
 * (Bb and A# are the same pitch class but not the same note in a key), so the
 * engine never throws spelling away; it only falls back to a simple enharmonic
 * when a transposition would produce a double accidental.
 */

export type Letter = 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';

export const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

export const LETTER_PC: Readonly<Record<Letter, number>> = {
  C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11,
};

export interface Note {
  letter: Letter;
  /** Accidental in semitones: -2 (double flat) .. +2 (double sharp). */
  acc: number;
}

export const mod = (n: number, m: number): number => ((n % m) + m) % m;

export function letterIndex(letter: Letter): number {
  return LETTERS.indexOf(letter);
}

export function pc(note: Note): number {
  return mod(LETTER_PC[note.letter] + note.acc, 12);
}

const ACC_PATTERN = /^([A-Ga-g])(##|bb|x|#|b|♯|♭|𝄪|𝄫)?/;

/** Parse a note name at the start of a string. Returns the note and the number of characters consumed. */
export function parseNotePrefix(input: string): { note: Note; length: number } | null {
  const m = ACC_PATTERN.exec(input);
  if (!m) return null;
  const letter = m[1].toUpperCase() as Letter;
  const accStr = m[2] ?? '';
  let acc = 0;
  switch (accStr) {
    case '#': case '♯': acc = 1; break;
    case 'b': case '♭': acc = -1; break;
    case '##': case 'x': case '𝄪': acc = 2; break;
    case 'bb': case '𝄫': acc = -2; break;
  }
  return { note: { letter, acc }, length: m[0].length };
}

export function parseNote(input: string): Note | null {
  const trimmed = input.trim();
  const r = parseNotePrefix(trimmed);
  if (!r || r.length !== trimmed.length) return null;
  return r.note;
}

export interface FormatOptions {
  /** Use ♯ and ♭ instead of # and b. */
  unicode?: boolean;
}

export function accidentalString(acc: number, opts: FormatOptions = {}): string {
  const sharp = opts.unicode ? '♯' : '#';
  const flat = opts.unicode ? '♭' : 'b';
  if (acc > 0) return sharp.repeat(acc);
  if (acc < 0) return flat.repeat(-acc);
  return '';
}

export function noteToString(note: Note, opts: FormatOptions = {}): string {
  return note.letter + accidentalString(note.acc, opts);
}

const SHARP_SPELLING: Note[] = [
  { letter: 'C', acc: 0 }, { letter: 'C', acc: 1 }, { letter: 'D', acc: 0 }, { letter: 'D', acc: 1 },
  { letter: 'E', acc: 0 }, { letter: 'F', acc: 0 }, { letter: 'F', acc: 1 }, { letter: 'G', acc: 0 },
  { letter: 'G', acc: 1 }, { letter: 'A', acc: 0 }, { letter: 'A', acc: 1 }, { letter: 'B', acc: 0 },
];
const FLAT_SPELLING: Note[] = [
  { letter: 'C', acc: 0 }, { letter: 'D', acc: -1 }, { letter: 'D', acc: 0 }, { letter: 'E', acc: -1 },
  { letter: 'E', acc: 0 }, { letter: 'F', acc: 0 }, { letter: 'G', acc: -1 }, { letter: 'G', acc: 0 },
  { letter: 'A', acc: -1 }, { letter: 'A', acc: 0 }, { letter: 'B', acc: -1 }, { letter: 'B', acc: 0 },
];
/**
 * Default spelling when no key context exists: the most common guitar-chart
 * spelling for each pitch class (C# , Eb, F#, Ab, Bb).
 */
const NEUTRAL_SPELLING: Note[] = [
  { letter: 'C', acc: 0 }, { letter: 'C', acc: 1 }, { letter: 'D', acc: 0 }, { letter: 'E', acc: -1 },
  { letter: 'E', acc: 0 }, { letter: 'F', acc: 0 }, { letter: 'F', acc: 1 }, { letter: 'G', acc: 0 },
  { letter: 'A', acc: -1 }, { letter: 'A', acc: 0 }, { letter: 'B', acc: -1 }, { letter: 'B', acc: 0 },
];

export type SpellingPreference = 'sharps' | 'flats' | 'neutral';

export function noteFromPc(pitchClass: number, pref: SpellingPreference = 'neutral'): Note {
  const table = pref === 'sharps' ? SHARP_SPELLING : pref === 'flats' ? FLAT_SPELLING : NEUTRAL_SPELLING;
  return { ...table[mod(pitchClass, 12)] };
}

/** Spell a pitch class with a specific letter, if the accidental stays within a double sharp/flat. */
export function spellWithLetter(pitchClass: number, letter: Letter): Note | null {
  let acc = mod(pitchClass - LETTER_PC[letter], 12);
  if (acc > 6) acc -= 12;
  if (Math.abs(acc) > 2) return null;
  return { letter, acc };
}

/** Same pitch class and same spelling. */
export function notesEqual(a: Note, b: Note): boolean {
  return a.letter === b.letter && a.acc === b.acc;
}

/** Simplify a note with a double accidental (or E#, B#, Cb, Fb) to the plainest enharmonic. */
export function simplifyNote(note: Note, pref: SpellingPreference = 'neutral'): Note {
  const plain = Math.abs(note.acc) <= 1 && !isAwkward(note);
  if (plain) return note;
  return noteFromPc(pc(note), pref === 'neutral' ? (note.acc > 0 ? 'sharps' : 'flats') : pref);
}

function isAwkward(note: Note): boolean {
  return (
    (note.letter === 'E' && note.acc === 1) ||
    (note.letter === 'B' && note.acc === 1) ||
    (note.letter === 'C' && note.acc === -1) ||
    (note.letter === 'F' && note.acc === -1)
  );
}

/**
 * Transpose a spelled note by a number of semitones *and* a number of letter
 * steps (a diatonic interval). E.g. a major second up is (2, 1).
 */
export function transposeNote(note: Note, semitones: number, letterSteps: number): Note {
  const letter = LETTERS[mod(letterIndex(note.letter) + letterSteps, 7)];
  const target = mod(pc(note) + semitones, 12);
  const spelled = spellWithLetter(target, letter);
  return spelled ?? noteFromPc(target);
}

export const PC_NAMES_SHARP = SHARP_SPELLING.map((n) => noteToString(n));
export const PC_NAMES_FLAT = FLAT_SPELLING.map((n) => noteToString(n));

/** Frequency in Hz of a MIDI note number (A4 = 69 = 440 Hz by default). */
export function midiToFrequency(midi: number, a4 = 440): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export function frequencyToMidi(freq: number, a4 = 440): number {
  return 69 + 12 * Math.log2(freq / a4);
}
