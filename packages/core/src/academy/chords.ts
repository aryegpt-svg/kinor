/**
 * The chords the Academy teaches, in teaching order, with plain-English help.
 * Fingerings come from the shared chord library (@kinor/theory); this file holds
 * the teaching: which fingers go where, what usually goes wrong, and what to pair it with.
 */

export type ChordGroup = 'open' | 'seventh' | 'barre' | 'colour' | 'extended';

export interface AcademyChord {
  symbol: string;
  name: string;
  /** Curriculum level (1–5) that introduces the chord. */
  level: number;
  group: ChordGroup;
  /** Frets low E → high e, as taught (x = don't play). Must match a voicing in the chord library. */
  frets: string;
  /** Which strings to strum, in words. */
  strum: string;
  /** Finger-by-finger placement. */
  place: string[];
  tips: string[];
  /** Chords to practise changes with, easiest first. */
  partners: string[];
  /** One-minute-changes target for mastery. */
  changesTarget: number;
  /** An easier stepping-stone shape, if there is one. */
  stepping?: { frets: string; label: string };
}

export const ACADEMY_CHORDS: AcademyChord[] = [
  {
    symbol: 'Em', name: 'E minor', level: 1, group: 'open', frets: '022000', strum: 'All six strings.',
    place: ['Finger 2 on the A string (5th), fret 2.', 'Finger 3 on the D string (4th), fret 2.'],
    tips: ['Only two fingers, and every string rings: the friendliest chord on the guitar.', 'Arch your fingers so they don’t lean on the G string.'],
    partners: ['Am', 'G', 'C', 'D'], changesTarget: 40,
  },
  {
    symbol: 'Am', name: 'A minor', level: 1, group: 'open', frets: 'x02210', strum: 'From the A string down: five strings. Skip the low E.',
    place: ['Finger 1 on the B string (2nd), fret 1.', 'Finger 2 on the D string (4th), fret 2.', 'Finger 3 on the G string (3rd), fret 2.'],
    tips: ['Keep finger 1 on its tip so the high e string under it rings open.', 'Am is the home chord of many minor-key Jewish songs.'],
    partners: ['Em', 'E', 'C', 'G'], changesTarget: 35,
  },
  {
    symbol: 'E', name: 'E major', level: 1, group: 'open', frets: '022100', strum: 'All six strings.',
    place: ['Finger 1 on the G string (3rd), fret 1.', 'Finger 2 on the A string (5th), fret 2.', 'Finger 3 on the D string (4th), fret 2.'],
    tips: ['It is the Am shape moved over by one string, toward the low E. Practise sliding the whole shape across.', 'E with Am is the sound of countless minor-key niggunim.'],
    partners: ['Am', 'A', 'Em'], changesTarget: 35,
  },
  {
    symbol: 'A', name: 'A major', level: 1, group: 'open', frets: 'x02220', strum: 'From the A string down: five strings.',
    place: ['Fingers 1, 2 and 3 side by side at fret 2 on the D, G and B strings.', 'Many players use 2-1-3 (finger 1 in the middle) because it fits better: use what is comfortable.'],
    tips: ['Three fingers in one fret is crowded. Angle the fingers slightly and keep them just behind the fret.', 'Let the high e ring open: tuck finger 3 so it doesn’t touch it.'],
    partners: ['D', 'E'], changesTarget: 35,
  },
  {
    symbol: 'D', name: 'D major', level: 1, group: 'open', frets: 'xx0232', strum: 'Only the top four strings, from the open D.',
    place: ['Finger 1 on the G string (3rd), fret 2.', 'Finger 2 on the high e string (1st), fret 2.', 'Finger 3 on the B string (2nd), fret 3.'],
    tips: ['The fingers make a small triangle. Place them together, not one at a time.', 'Aim the strum at the four thin strings; hitting the low E muddies the chord.'],
    partners: ['A', 'G', 'Em'], changesTarget: 35,
  },
  {
    symbol: 'G', name: 'G major', level: 1, group: 'open', frets: '320003', strum: 'All six strings.',
    place: ['Finger 2 on the low E string (6th), fret 3.', 'Finger 1 on the A string (5th), fret 2.', 'Finger 3 on the high e string (1st), fret 3.'],
    tips: ['Some players use fingers 3-2-4 instead, which makes the change to C easier later. Either is right.', 'Check that the open D, G and B strings ring: nothing should touch them.'],
    partners: ['C', 'D', 'Em'], changesTarget: 35,
  },
  {
    symbol: 'C', name: 'C major', level: 1, group: 'open', frets: 'x32010', strum: 'From the A string down: five strings.',
    place: ['Finger 3 on the A string (5th), fret 3.', 'Finger 2 on the D string (4th), fret 2.', 'Finger 1 on the B string (2nd), fret 1.'],
    tips: ['A diagonal staircase: 3-2-1 from the A string to the B string.', 'Finger 1 must not touch the high e string. Bring your wrist a little forward.'],
    partners: ['G', 'Am', 'F'], changesTarget: 35,
  },
  {
    symbol: 'Dm', name: 'D minor', level: 2, group: 'open', frets: 'xx0231', strum: 'Only the top four strings.',
    place: ['Finger 1 on the high e string (1st), fret 1.', 'Finger 2 on the G string (3rd), fret 2.', 'Finger 3 on the B string (2nd), fret 3.'],
    tips: ['Am – Dm – E is the backbone of a huge number of Jewish minor-key songs.', 'Like D, strum only the four thin strings.'],
    partners: ['Am', 'E', 'C'], changesTarget: 35,
  },
  {
    symbol: 'E7', name: 'E seven', level: 3, group: 'seventh', frets: '020100', strum: 'All six strings.',
    place: ['Finger 2 on the A string, fret 2.', 'Finger 1 on the G string, fret 1.', 'The D string rings open: that open D is the “seven”.'],
    tips: ['E7 pulls strongly back to Am. Try Am – E7 – Am and hear it resolve.'],
    partners: ['Am', 'E'], changesTarget: 35,
  },
  {
    symbol: 'A7', name: 'A seven', level: 3, group: 'seventh', frets: 'x02020', strum: 'Five strings, from the A string.',
    place: ['Finger 2 on the D string, fret 2.', 'Finger 3 on the B string, fret 2.', 'The G string rings open.'],
    tips: ['A7 leads naturally to D. Many happy songs in D use it.'],
    partners: ['D', 'A'], changesTarget: 35,
  },
  {
    symbol: 'D7', name: 'D seven', level: 3, group: 'seventh', frets: 'xx0212', strum: 'Top four strings.',
    place: ['Finger 2 on the G string, fret 2.', 'Finger 1 on the B string, fret 1.', 'Finger 3 on the high e string, fret 2.'],
    tips: ['D7 leads to G. Notice it is almost a mirror image of the D shape.'],
    partners: ['G', 'D'], changesTarget: 35,
  },
  {
    symbol: 'B7', name: 'B seven', level: 3, group: 'seventh', frets: 'x21202', strum: 'Five strings, from the A string.',
    place: ['Finger 2 on the A string, fret 2.', 'Finger 1 on the D string, fret 1.', 'Finger 3 on the G string, fret 2.', 'Finger 4 on the high e string, fret 2.', 'The B string rings open.'],
    tips: ['B7 is the chord that brings an Em song home. Em – B7 – Em is everywhere in kumzitz music.', 'Four fingers: give yourself time. Place finger 2 first, then the others around it.'],
    partners: ['Em', 'Am'], changesTarget: 30,
  },
  {
    symbol: 'G7', name: 'G seven', level: 3, group: 'seventh', frets: '320001', strum: 'All six strings.',
    place: ['Finger 3 on the low E string, fret 3.', 'Finger 2 on the A string, fret 2.', 'Finger 1 on the high e string, fret 1.'],
    tips: ['G7 leads to C.'],
    partners: ['C', 'G'], changesTarget: 35,
  },
  {
    symbol: 'F', name: 'F major', level: 3, group: 'barre', frets: '133211', strum: 'All six strings (or the top four with the small shape).',
    place: ['Finger 1 lies flat across all six strings at fret 1 (the barre).', 'Finger 2 on the G string, fret 2.', 'Finger 3 on the A string, fret 3.', 'Finger 4 on the D string, fret 3.'],
    tips: ['Start with Fmaj7 (xx3210), then the small F (xx3211) where finger 1 covers just the top two strings. Move to the full barre when those feel easy.', 'Roll finger 1 slightly onto its bony side; pull back gently with the arm rather than squeezing with the thumb.'],
    partners: ['C', 'Am', 'G', 'Dm'], changesTarget: 20,
    stepping: { frets: 'xx3211', label: 'Small F (top four strings)' },
  },
  {
    symbol: 'Bm', name: 'B minor', level: 3, group: 'barre', frets: 'x24432', strum: 'Five strings, from the A string.',
    place: ['Finger 1 across the A to high e strings at fret 2.', 'Finger 2 on the B string, fret 3.', 'Finger 3 on the D string, fret 4.', 'Finger 4 on the G string, fret 4.'],
    tips: ['The four-string version (xx4432) is a fine stepping stone.', 'Bm appears in lots of songs in D and G (Ani Maamin, Ivdu, Limaancha).'],
    partners: ['G', 'D', 'Em', 'A'], changesTarget: 20,
    stepping: { frets: 'xx4432', label: 'Four-string Bm' },
  },
  {
    symbol: 'Dsus4', name: 'D suspended 4', level: 3, group: 'colour', frets: 'xx0233', strum: 'Top four strings.',
    place: ['The D shape, with finger 4 added on the high e string, fret 3.'],
    tips: ['Play D – Dsus4 – D: the “sus” adds tension that resolves back. Lift and drop finger 4 in rhythm.'],
    partners: ['D', 'Dsus2'], changesTarget: 40,
  },
  {
    symbol: 'Dsus2', name: 'D suspended 2', level: 3, group: 'colour', frets: 'xx0230', strum: 'Top four strings.',
    place: ['The D shape, with the high e string open (lift finger 2).'],
    tips: ['Dsus2 – D – Dsus4 – D is a classic decoration. Try it over a kumzitz strum.'],
    partners: ['D', 'Dsus4'], changesTarget: 40,
  },
  {
    symbol: 'Asus4', name: 'A suspended 4', level: 3, group: 'colour', frets: 'x02230', strum: 'Five strings.',
    place: ['The A shape, with finger 4 on the B string, fret 3.'],
    tips: ['A – Asus4 – A adds movement to a long A chord.'],
    partners: ['A', 'Asus2'], changesTarget: 40,
  },
  {
    symbol: 'Asus2', name: 'A suspended 2', level: 3, group: 'colour', frets: 'x02200', strum: 'Five strings.',
    place: ['Fingers on the D and G strings at fret 2; the B string rings open.'],
    tips: ['An open, airy sound. A – Asus2 – A is a gentle embellishment.'],
    partners: ['A', 'Asus4'], changesTarget: 40,
  },
  {
    symbol: 'Cadd9', name: 'C add 9', level: 3, group: 'colour', frets: 'x32033', strum: 'Five strings.',
    place: ['Finger 2 on the A string, fret 3.', 'Finger 1 on the D string, fret 2.', 'Finger 3 on the B string, fret 3.', 'Finger 4 on the high e string, fret 3.'],
    tips: ['With G played 320033, fingers 3 and 4 stay put while 1 and 2 move: one of the smoothest changes there is.'],
    partners: ['G', 'Em7', 'D'], changesTarget: 35,
  },
  {
    symbol: 'Am7', name: 'A minor 7', level: 3, group: 'extended', frets: 'x02010', strum: 'Five strings.',
    place: ['Finger 2 on the D string, fret 2.', 'Finger 1 on the B string, fret 1.'],
    tips: ['Am with finger 3 lifted. Softer and more open than Am.'],
    partners: ['Am', 'D', 'G'], changesTarget: 40,
  },
  {
    symbol: 'Em7', name: 'E minor 7', level: 3, group: 'extended', frets: '022030', strum: 'All six strings.',
    place: ['Finger 1 on the A string, fret 2.', 'Finger 2 on the D string, fret 2.', 'Finger 4 on the B string, fret 3.'],
    tips: ['Em7 – Cadd9 – G – D: the fingers 3/4 anchor stays put on the top strings.'],
    partners: ['Em', 'G', 'Cadd9'], changesTarget: 35,
  },
  {
    symbol: 'Cmaj7', name: 'C major 7', level: 3, group: 'extended', frets: 'x32000', strum: 'Five strings.',
    place: ['Finger 3 on the A string, fret 3.', 'Finger 2 on the D string, fret 2.', 'Lift finger 1 from C: the B string rings open.'],
    tips: ['A dreamy colour. C – Cmaj7 alternating is an easy embellishment.'],
    partners: ['C', 'F', 'Am'], changesTarget: 40,
  },
  {
    symbol: 'Fmaj7', name: 'F major 7', level: 3, group: 'extended', frets: 'xx3210', strum: 'Top four strings.',
    place: ['Finger 3 on the D string, fret 3.', 'Finger 2 on the G string, fret 2.', 'Finger 1 on the B string, fret 1.', 'High e rings open.'],
    tips: ['The easy stand-in for F while the barre develops. C to Fmaj7 only moves two fingers.'],
    partners: ['C', 'Am', 'G'], changesTarget: 35,
  },
  {
    symbol: 'D/F#', name: 'D over F sharp', level: 4, group: 'extended', frets: '2x0232', strum: 'Low E, then the top four strings (mute the A with the thumb or finger).',
    place: ['Thumb over the neck on the low E, fret 2 (or finger 1, with D shape using 2-3-4).', 'The usual D shape on the top strings.'],
    tips: ['G – D/F# – Em: the bass walks down step by step. A favourite in heartfelt songs.'],
    partners: ['G', 'Em'], changesTarget: 25,
  },
  {
    symbol: 'B', name: 'B major', level: 4, group: 'barre', frets: 'x24442', strum: 'Five strings, from the A string.',
    place: ['Finger 1 across the A to high e strings at fret 2.', 'Fingers 2, 3 and 4 on the D, G and B strings at fret 4 (or one finger barring all three).'],
    tips: ['Em – B is the heartbeat of many niggunim (Adam Harishon Niggun leans on it). B7 is the easy substitute.'],
    partners: ['Em', 'B7'], changesTarget: 20,
  },
  {
    symbol: 'F#m', name: 'F sharp minor', level: 4, group: 'barre', frets: '244222', strum: 'All six strings.',
    place: ['Finger 1 barres all six strings at fret 2.', 'Finger 3 on the A string, fret 4.', 'Finger 4 on the D string, fret 4.'],
    tips: ['The E-minor shape moved up and held by a barre. Slide it to fret 5 and it becomes Am.'],
    partners: ['D', 'A', 'Bm'], changesTarget: 20,
  },
];

export const CHORD_BY_SYMBOL = new Map(ACADEMY_CHORDS.map((c) => [c.symbol, c]));

/** The seven first open chords, taught one at a time in level 1. */
export const FIRST_CHORDS = ['Em', 'Am', 'E', 'A', 'D', 'G', 'C'];

/** Chords that count as barre chords for achievements. */
export const BARRE_CHORDS = new Set(ACADEMY_CHORDS.filter((c) => c.group === 'barre').map((c) => c.symbol));

/** Suggested transition drills, in teaching order. */
export const TRANSITION_DRILLS: { chords: string[]; level: number; why: string }[] = [
  { chords: ['Em', 'Am'], level: 1, why: 'Two easy shapes; fingers 2 and 3 just move across one string.' },
  { chords: ['Am', 'E'], level: 1, why: 'The same shape moved over one string: the minor-key home and its pull.' },
  { chords: ['A', 'D'], level: 1, why: 'Keep finger 1 near the G string, fret 2, as a guide.' },
  { chords: ['G', 'C'], level: 1, why: 'Both use the A string at fret 2–3; move as a unit.' },
  { chords: ['Em', 'C'], level: 1, why: 'Finger 2 slides from the A string up to the D string pattern of C.' },
  { chords: ['G', 'D'], level: 1, why: 'The most common change in songs in G.' },
  { chords: ['C', 'G'], level: 1, why: 'The reverse direction feels different; practise both.' },
  { chords: ['G', 'C', 'D'], level: 2, why: 'The three-chord engine of countless songs.' },
  { chords: ['Am', 'Dm', 'E'], level: 2, why: 'The minor-key backbone of Jewish music.' },
  { chords: ['Em', 'D', 'C', 'D'], level: 2, why: 'Typical kumzitz movement in E minor (Nachamu, Mashiach, Ani Maamin).' },
  { chords: ['G', 'D', 'Em', 'C'], level: 2, why: 'The four-chord progression behind many modern songs.' },
  { chords: ['Am', 'G', 'F', 'E'], level: 3, why: 'The descending “Andalusian” line, full of Jewish feeling.' },
  { chords: ['Am', 'F'], level: 3, why: 'Your first barre change. Start with Fmaj7 or the small F.' },
  { chords: ['Em', 'B7'], level: 3, why: 'Home and its pull in E minor.' },
  { chords: ['D', 'Bm', 'G', 'A'], level: 3, why: 'A classic progression in D with your first Bm.' },
  { chords: ['G', 'D/F#', 'Em'], level: 4, why: 'A walking bass line: the bass falls G → F# → E.' },
  { chords: ['Em', 'B'], level: 4, why: 'The full B barre against Em.' },
];

export function chordParam(symbol: string): string {
  return symbol.replace(/#/g, '-sharp').replace(/\//g, '-over-');
}

export function chordFromParam(param: string): string {
  return param.replace(/-over-/g, '/').replace(/-sharp/g, '#');
}
