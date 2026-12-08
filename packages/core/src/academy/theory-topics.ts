/** Music theory made simple: plain English with guitar examples you can try. */
import type { LessonStep } from './lessons.js';

export interface TheoryTopic { id: string; title: string; summary: string; steps: LessonStep[] }

export const THEORY_TOPICS: TheoryTopic[] = [
  {
    id: 'notes', title: 'Notes on the guitar', summary: 'Twelve notes, repeating, and how to find them.',
    steps: [
      { kind: 'text', body: ['Music uses twelve notes: A, A#/Bb, B, C, C#/Db, D, D#/Eb, E, F, F#/Gb, G, G#/Ab, then A again, higher. Each step is a semitone: one fret on the guitar.', 'Two pairs have no note between them: B–C and E–F. Everywhere else, the “natural” notes are two frets apart, with a sharp/flat in between.', 'A sharp (#) is one fret higher; a flat (b) one fret lower. C# and Db are the same fret.'] },
      { kind: 'fretboard', show: 'notes' },
      { kind: 'tip', body: 'Fret 12 is the open string again, an octave higher. The pattern of notes repeats from there.' },
    ],
  },
  {
    id: 'strings-frets', title: 'Strings and frets', summary: 'Open strings, fret numbers and the octave.',
    steps: [
      { kind: 'text', body: ['The six open strings are E A D G B E (string 6 to string 1). Pressing fret 5 on a string gives the next open string’s note (except on the G string, where fret 4 gives B). That is how players tune by ear.'] },
      { kind: 'fretboard', show: 'naturals' },
    ],
  },
  {
    id: 'major-minor', title: 'Major and minor', summary: 'Bright and dark, and the one note that makes the difference.',
    steps: [
      { kind: 'text', body: ['A major chord sounds bright and settled; a minor chord sounds darker and more emotional. Much Jewish music lives in minor keys.', 'The difference is one note, the third. E major (022100) and E minor (022000) differ only on the G string: fret 1 for major, open for minor. Play them one after the other and listen.'] },
      { kind: 'chord', chord: 'E' },
      { kind: 'chord', chord: 'Em' },
    ],
  },
  {
    id: 'chord-formation', title: 'How chords are built', summary: 'Root, third and fifth; then sevenths and colours.',
    steps: [
      { kind: 'list', items: [
        'Major triad: root + 4 semitones + 3 more. C major = C E G.',
        'Minor triad: root + 3 semitones + 4 more. A minor = A C E.',
        'Dominant 7th: a major triad plus the note 10 semitones above the root. E7 = E G# B D.',
        'Major 7th: a major triad plus 11 semitones. Cmaj7 = C E G B.',
        'Minor 7th: a minor triad plus 10 semitones. Am7 = A C E G.',
        'sus2 / sus4: the third is replaced by the 2nd or 4th. Dsus4 = D G A.',
        'add9: a triad plus the 9th (the 2nd, an octave up). Cadd9 = C E G D.',
      ] },
      { kind: 'text', body: ['On the guitar most chords double some notes. Open C (x32010) plays C E G C E: still just C, E and G.'] },
    ],
  },
  {
    id: 'keys', title: 'Keys', summary: 'The family of chords that belong together.',
    steps: [
      { kind: 'text', body: ['A key is a home note plus a family of notes and chords that sound right around it. Songs in G major mostly use G, C, D, Em and Am, and end on G.', 'Every major key has a relative minor that uses the same notes: G major and E minor, C major and A minor, D major and B minor.', 'In minor keys Jewish music very often makes the fifth chord major: E (or E7) in A minor, B7 in E minor. It strengthens the pull home.'] },
      { kind: 'key-family', keys: ['G', 'C', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'Bm'] },
    ],
  },
  {
    id: 'progressions', title: 'Chord progressions', summary: 'Numbers instead of names: I, IV, V and friends.',
    steps: [
      { kind: 'text', body: ['Musicians number the chords of a key with Roman numerals: capitals for major, lower case for minor. In G: I = G, ii = Am, iii = Bm, IV = C, V = D, vi = Em.', 'Numbers let you move a progression to any key. I – V – vi – IV is G – D – Em – C in G, and C – G – Am – F in C.'] },
      { kind: 'list', title: 'Progressions you will meet often', items: ['I – IV – V – I (G – C – D – G)', 'I – V – vi – IV (G – D – Em – C)', 'i – iv – V – i in minor (Am – Dm – E – Am)', 'i – VII – VI – V in minor (Am – G – F – E)', 'i – VII – VI – VII (Em – D – C – D)'] },
    ],
  },
  {
    id: 'time-signatures', title: 'Time signatures', summary: '4/4, 3/4 and 6/8: how beats are grouped.',
    steps: [
      { kind: 'list', items: ['4/4: four beats per bar, ONE two three four. Most songs.', '3/4: three beats per bar, ONE two three. Waltzes and some slow songs.', '6/8: six quick beats in two groups, ONE two three FOUR five six. A rocking feel.', '2/4: two beats per bar. Fast dances like the hora and polka.'] },
      { kind: 'strum', pattern: 'waltz', chord: 'G' },
      { kind: 'strum', pattern: '68-ballad', chord: 'Em' },
    ],
  },
  {
    id: 'tempo', title: 'Tempo and BPM', summary: 'How fast, measured in beats per minute.',
    steps: [
      { kind: 'text', body: ['Tempo is the speed of the beat, measured in BPM (beats per minute). 60 BPM is one beat per second; 120 BPM is two.', 'A slow kumzitz song may sit around 60–75 BPM; a lively simcha song 120–160 BPM.', 'Practise below the real tempo. The metronome tells you honestly whether you are steady.'] },
    ],
  },
  {
    id: 'capo', title: 'The capo', summary: 'Same shapes, higher key.',
    steps: [
      { kind: 'text', body: ['A capo clamps across the strings and acts like a new nut. Each fret raises everything by one semitone.', 'You keep playing the shapes you know; the audience hears them higher. G shapes with capo 2 sound in A.', 'Kinor shows both: the shapes you finger and the key that sounds. On any song, use the capo control or Make It Easier.'] },
      { kind: 'capo' },
    ],
  },
  {
    id: 'transposition', title: 'Transposing', summary: 'Moving a whole song up or down.',
    steps: [
      { kind: 'text', body: ['To transpose, move every chord by the same number of semitones. The chord types (minor, 7th…) stay the same.', 'Why: to fit a singer’s voice, or to reach easier shapes. Often the best answer is both: transpose to suit the voice, then use a capo so the shapes stay easy.'] },
      { kind: 'transpose', chords: ['Em', 'C', 'G', 'D'] },
    ],
  },
  {
    id: 'scales', title: 'Scales', summary: 'The notes a melody is made from.',
    steps: [
      { kind: 'text', body: ['A scale is the set of notes of a key, in order. Major: whole, whole, half, whole, whole, whole, half (W = 2 frets, H = 1).', 'Natural minor starts on the sixth note of a major scale: A minor uses the same notes as C major.', 'Harmonic minor raises the 7th note (G# in A minor), the sound of many Jewish melodies. Freygish (Ahava Rabba) is the same scale started from its 5th note: E F G# A B C D.'] },
      { kind: 'scale', root: 'G', scale: 'major', title: 'G major' },
      { kind: 'scale', root: 'A', scale: 'harmonic-minor', title: 'A harmonic minor' },
    ],
  },
  {
    id: 'structure', title: 'Song structure', summary: 'Parts, repeats and how niggunim are built.',
    steps: [
      { kind: 'text', body: ['Many Jewish songs and niggunim have two or three parts (in Yiddish and Hebrew often called the first and second “chelek”). Each part is usually repeated: AABB.', 'Modern songs may have verses, a chorus and a bridge. The chorus repeats with the same words and chords; verses repeat the chords with new words.', 'Learning by sections is faster: master part 1, then part 2, then join them.'] },
    ],
  },
];

export const THEORY_BY_ID = new Map(THEORY_TOPICS.map((t) => [t.id, t]));
