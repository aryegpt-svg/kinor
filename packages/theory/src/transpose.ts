/**
 * Transposition.
 *
 * Chords are transposed *diatonically* relative to the key: the letter distance
 * between a chord root and the key tonic is preserved, so in G → A the IV chord
 * C becomes D (not C##/D), the bVII F becomes G, and a V7 in Eb is Bb7, never A#7.
 * Only if that would require a double accidental (or an awkward E#/B#/Cb/Fb) does
 * the engine respell to the simplest enharmonic in the target key's direction.
 */
import { type Chord, getQuality } from './chords.js';
import { type Key, conventionalKey, spellingPreference, keyDistance } from './keys.js';
import {
  type Note, type SpellingPreference, LETTERS, letterIndex, mod, noteFromPc, pc, simplifyNote, spellWithLetter,
} from './notes.js';

export interface TransposeContext {
  from: Key;
  to: Key;
}

/** Transpose a spelled note from one key to another, preserving its degree spelling. */
export function transposeNoteInKey(note: Note, ctx: TransposeContext): Note {
  const semis = keyDistance(ctx.from, ctx.to);
  const letterSteps = mod(letterIndex(ctx.to.tonic.letter) - letterIndex(ctx.from.tonic.letter), 7);
  const letter = LETTERS[mod(letterIndex(note.letter) + letterSteps, 7)];
  const target = mod(pc(note) + semis, 12);
  const pref: SpellingPreference = spellingPreference(ctx.to);
  const spelled = spellWithLetter(target, letter);
  if (!spelled) return noteFromPc(target, pref);
  return simplifyNote(spelled, pref);
}

export function transposeChordInKey(chord: Chord, ctx: TransposeContext): Chord {
  const out: Chord = { root: transposeNoteInKey(chord.root, ctx), quality: chord.quality };
  if (chord.bass) out.bass = transposeNoteInKey(chord.bass, ctx);
  return out;
}

/** The key reached by moving `semitones` from `key`, conventionally spelled. */
export function targetKey(key: Key, semitones: number): Key {
  return conventionalKey(mod(pc(key.tonic) + semitones, 12), key.mode);
}

/** Transpose a chord by semitones within a key context (the key moves with it). */
export function transposeChord(chord: Chord, semitones: number, key: Key): Chord {
  if (mod(semitones, 12) === 0) return chord;
  return transposeChordInKey(chord, { from: key, to: targetKey(key, semitones) });
}

/** Transpose without key context: uses the neutral or a given spelling preference. */
export function transposeChordSimple(chord: Chord, semitones: number, pref: SpellingPreference = 'neutral'): Chord {
  const t = (n: Note) => noteFromPc(pc(n) + semitones, pref);
  const out: Chord = { root: t(chord.root), quality: chord.quality };
  if (chord.bass) out.bass = t(chord.bass);
  return out;
}

/** Sanity helper used in tests: the quality never changes during transposition. */
export function sameQuality(a: Chord, b: Chord): boolean {
  return getQuality(a.quality).id === getQuality(b.quality).id;
}
