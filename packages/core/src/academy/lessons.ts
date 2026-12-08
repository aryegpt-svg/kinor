/**
 * Lesson content model shared by the curriculum and the theory guide.
 * Steps are practical: read a little, then do something.
 */

export type LessonStep =
  | { kind: 'text'; title?: string; body: string[] }
  | { kind: 'list'; title?: string; items: string[]; ordered?: boolean }
  | { kind: 'tip'; body: string }
  /** Learn one chord in the interactive trainer. */
  | { kind: 'chord'; chord: string }
  /** A short transition drill with a metronome. */
  | { kind: 'transition'; chords: string[]; bpm: number; beatsPerChord: number }
  /** Play a strumming pattern along with the app. */
  | { kind: 'strum'; pattern: string; chord?: string }
  | { kind: 'tuner' }
  /** The interactive fretboard, showing note names or string names. */
  | { kind: 'fretboard'; show: 'notes' | 'strings' | 'naturals' }
  /** The chord family of a key, worked out by the theory engine. */
  | { kind: 'key-family'; keys: string[] }
  /** Capo calculator: shapes vs sounding key. */
  | { kind: 'capo' }
  | { kind: 'transpose'; chords: string[] }
  /** A scale drawn on the fretboard. */
  | { kind: 'scale'; root: string; scale: 'major' | 'minor' | 'pentatonic-minor' | 'freygish' | 'harmonic-minor'; title?: string }
  /** Multiple-choice question; must be answered correctly to finish the lesson. */
  | { kind: 'quiz'; q: string; options: string[]; answer: number; explain: string }
  /** Honest self-check: tick each item only when it is true. */
  | { kind: 'check'; items: string[] }
  /** Songs from the library playable with these chord shapes. */
  | { kind: 'songs'; chords: string[]; note?: string }
  /** A one-minute-changes test. */
  | { kind: 'changes'; chords: [string, string] }
  | { kind: 'theory'; topic: string };

export interface Lesson {
  id: string;
  level: number;
  title: string;
  summary: string;
  minutes: number;
  steps: LessonStep[];
}
