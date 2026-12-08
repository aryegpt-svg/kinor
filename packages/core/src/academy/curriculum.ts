/**
 * The Guitar Academy curriculum: five levels, each a sequence of short practical
 * lessons, a few practical challenges, and an assessment built from recorded results.
 */
import type { Lesson } from './lessons.js';

export interface LevelInfo {
  level: number;
  title: string;
  tagline: string;
  /** What the learner can do by the end. */
  outcomes: string[];
}

export const LEVELS: LevelInfo[] = [
  { level: 1, title: 'First steps', tagline: 'Hold the guitar, tune it, read a chord chart and play your first seven chords.', outcomes: ['Tune the guitar with the tuner', 'Read chord diagrams', 'Play Em, Am, E, A, D, G and C', 'Strum steady downstrokes'] },
  { level: 2, title: 'Playing songs', tagline: 'Change chords in time, strum real patterns and play your first complete songs.', outcomes: ['Change chords without stopping', 'Play with a metronome', 'Folk and kumzitz strums', 'Your first songs from the book'] },
  { level: 3, title: 'Building the toolkit', tagline: 'F, Bm and barre chords, sevenths and colour chords, keys and the capo.', outcomes: ['F and Bm', 'Seventh, sus and add9 chords', 'Accents and muted strums', 'Choose a key and use a capo'] },
  { level: 4, title: 'Musicianship', tagline: 'Fingerpicking, 3/4 and 6/8, how progressions work, playing by ear and transposing.', outcomes: ['Fingerpick arpeggios', 'Play in 3/4 and 6/8', 'Recognise common Jewish progressions', 'Transpose and play by ear'] },
  { level: 5, title: 'Your own voice', tagline: 'Fingerstyle, embellishments, passing chords, lead basics and leading a kumzitz.', outcomes: ['Travis-style fingerpicking', 'Walk-downs and passing chords', 'Pentatonic and Freygish lead lines', 'Accompany singers with confidence'] },
];

export const LESSONS: Lesson[] = [
  // ── Level 1 ──────────────────────────────────────────────────────────────────
  {
    id: 'l1-guitar', level: 1, title: 'Meet your guitar', minutes: 4,
    summary: 'The parts of an acoustic guitar and what each one does.',
    steps: [
      { kind: 'list', title: 'From top to bottom', items: [
        'Headstock and tuning pegs: turning a peg tightens or loosens a string, which raises or lowers its pitch.',
        'Nut: the small grooved strip where the strings leave the headstock. Fret “0” is the open string.',
        'Neck and fretboard: the long wooden part you press the strings against.',
        'Frets: the metal strips across the neck. Each fret raises a note by a semitone (the smallest step in Western music).',
        'Body and sound hole: the hollow body makes the sound louder and warmer.',
        'Bridge and saddle: hold the strings at the body end.',
      ] },
      { kind: 'fretboard', show: 'strings' },
      { kind: 'quiz', q: 'You press a string at a higher fret (closer to the body). What happens to the note?', options: ['It gets lower', 'It gets higher', 'It stays the same, only louder'], answer: 1, explain: 'Each fret shortens the vibrating part of the string, so the note goes up a semitone per fret.' },
    ],
  },
  {
    id: 'l1-hold', level: 1, title: 'Holding the guitar', minutes: 5,
    summary: 'A relaxed posture that you can keep for a whole kumzitz.',
    steps: [
      { kind: 'list', title: 'Sitting (right-handed player)', ordered: true, items: [
        'Sit near the front of a chair without arms, feet flat.',
        'Rest the guitar’s waist (the narrow middle) on your right thigh.',
        'Let your right forearm rest on the top edge of the body, so your hand falls over the sound hole.',
        'Tilt the neck slightly upward, with the headstock around shoulder height.',
        'Left thumb rests on the back of the neck, roughly behind your middle finger. Don’t grip like a hammer.',
      ] },
      { kind: 'tip', body: 'Left-handed? Everything mirrors. Turn on left-handed diagrams in Account settings and every chart in Kinor flips.' },
      { kind: 'text', body: ['Tension is the enemy of good playing. Every few minutes, check: shoulders down, jaw loose, breathing normally. If something hurts, stop and reset your posture.'] },
      { kind: 'check', items: ['The guitar stays in place without my left hand holding it up', 'My shoulders are relaxed', 'My left thumb is on the back of the neck, not wrapped over the top'] },
    ],
  },
  {
    id: 'l1-pick', level: 1, title: 'The pick and the strumming hand', minutes: 5,
    summary: 'Hold a pick, or use your fingers, and strum from the wrist.',
    steps: [
      { kind: 'text', body: ['Hold the pick between the pad of your thumb and the side of your index finger, with just the tip showing. A medium pick (about 0.6–0.75 mm) is easiest for strumming.', 'No pick? Strum down with the backs of your fingernails and up with the pad of your thumb or index finger. Many kumzitz players never use a pick.'] },
      { kind: 'list', title: 'A good strum', items: ['Move from the wrist, like shaking water off your hand: not from the elbow.', 'Brush across the strings; don’t dig in.', 'Keep the motion loose and even. Down-strums hit more strings; up-strums usually catch only the thinner ones.'] },
      { kind: 'quiz', q: 'Where should most of the strumming motion come from?', options: ['The shoulder', 'The elbow', 'The wrist'], answer: 2, explain: 'A loose wrist gives a lighter, faster and more even strum. The forearm helps, but the wrist does the work.' },
    ],
  },
  {
    id: 'l1-tuning', level: 1, title: 'Tuning', minutes: 6,
    summary: 'E A D G B E: tune every time you pick up the guitar.',
    steps: [
      { kind: 'text', body: ['From the thickest string to the thinnest, a guitar in standard tuning is E A D G B E. One way to remember: “Eddie Ate Dynamite, Good Bye Eddie”.', 'The thickest string is string 6 (low E) and the thinnest is string 1 (high e).'] },
      { kind: 'tuner' },
      { kind: 'list', title: 'Tuning tips', items: ['Tune up to the note: if a string is sharp, go below the note and come back up. It holds better.', 'Turn pegs slowly, a little at a time, and pluck again.', 'New strings stretch and go flat often in the first days. That is normal.', 'No microphone? Use a clip-on tuner, or play the reference tones in Kinor’s tuner and match them by ear.'] },
      { kind: 'quiz', q: 'Which string is string 1?', options: ['The thickest (low E)', 'The thinnest (high e)', 'The middle G string'], answer: 1, explain: 'Strings are numbered from the thinnest (1, high e) to the thickest (6, low E).' },
      { kind: 'check', items: ['My guitar is in tune (all six strings checked)'] },
    ],
  },
  {
    id: 'l1-strings-frets', level: 1, title: 'Strings, frets and fingers', minutes: 5,
    summary: 'How to name a place on the neck and press a clean note.',
    steps: [
      { kind: 'list', title: 'Names you will meet', items: ['Strings: 6 (low E) to 1 (high e).', 'Frets: counted from the nut. Fret 1 is nearest the headstock.', 'Left-hand fingers: 1 index, 2 middle, 3 ring, 4 little finger. T means thumb.'] },
      { kind: 'list', title: 'Pressing a clean note', items: ['Press with the fingertip, just behind the fret wire (not on top of it, not in the middle of the space).', 'Use only as much pressure as you need for a clear sound.', 'Keep the fingers curved, like holding a ball, so they don’t touch neighbouring strings.'] },
      { kind: 'fretboard', show: 'naturals' },
      { kind: 'tip', body: 'Sore fingertips in the first two weeks are normal. Practise little and often (10 minutes a day beats an hour on Sunday) and calluses will form.' },
      { kind: 'quiz', q: 'Where is the best place to press a string?', options: ['Right on top of the fret wire', 'Just behind the fret wire', 'In the middle between two frets'], answer: 1, explain: 'Just behind the fret needs the least pressure and gives the cleanest note, without buzzing or muting.' },
    ],
  },
  {
    id: 'l1-diagrams', level: 1, title: 'Reading chord diagrams', minutes: 5,
    summary: 'Every chord chart in Kinor, explained.',
    steps: [
      { kind: 'list', title: 'How to read a diagram', items: ['Vertical lines are strings: low E on the left, high e on the right.', 'Horizontal lines are frets; the thick bar at the top is the nut.', 'Dots show where to press. The number inside is the finger to use.', '○ above a string: play it open. × above a string: don’t play it.', 'A curved bar across several strings is a barre: one finger presses them all.', 'A number beside the diagram (like “5”) means the chart starts at that fret.'] },
      { kind: 'chord', chord: 'Em' },
      { kind: 'quiz', q: 'An × above the low E string means…', options: ['Press it at the first fret', 'Don’t play that string', 'Play it extra loud'], answer: 1, explain: '× means the string is not played: start your strum from the next string, or let a finger lightly touch it to mute it.' },
      { kind: 'quiz', q: 'In the Em diagram, which fingers are used?', options: ['1 and 2', '2 and 3', '3 and 4'], answer: 1, explain: 'Kinor’s Em uses fingers 2 and 3 on the A and D strings at fret 2. That leaves finger 1 free for E major later.' },
    ],
  },
  {
    id: 'l1-strum', level: 1, title: 'Your first strum', minutes: 6,
    summary: 'Four steady downstrokes, counted out loud.',
    steps: [
      { kind: 'text', body: ['Most songs are counted in groups of four beats: 1 2 3 4, 1 2 3 4. Your first pattern is one down-strum on every beat.', 'Count out loud. Keeping time matters more than playing loudly or fast.'] },
      { kind: 'strum', pattern: 'downs', chord: 'Em' },
      { kind: 'tip', body: 'Start the metronome at 60 BPM. Only speed up when four bars in a row feel completely even.' },
      { kind: 'check', items: ['I can strum four even downstrokes per bar for one minute without stopping'] },
    ],
  },
  ...(['Em', 'Am', 'E', 'A', 'D', 'G', 'C'] as const).map((c, i): Lesson => ({
    id: `l1-chord-${c.toLowerCase()}`,
    level: 1,
    title: `Chord ${i + 1}: ${c}`,
    minutes: 8,
    summary: {
      Em: 'Two fingers, six strings: the friendliest chord on the guitar.',
      Am: 'The home chord of minor-key Jewish music.',
      E: 'The Am shape, moved one string over.',
      A: 'Three fingers in one fret.',
      D: 'A little triangle on the top strings.',
      G: 'A wide, ringing chord across all six strings.',
      C: 'A three-finger staircase.',
    }[c],
    steps: [
      { kind: 'chord', chord: c },
      { kind: 'list', title: 'Practise it like this', ordered: true, items: [
        'Place the fingers one at a time while looking at the diagram.',
        'Play each string on its own, from the lowest you should play to the highest. Fix any string that buzzes or is muted.',
        'Strum it four times. Let go completely. Place it again. Repeat for a minute.',
        'Try placing all fingers at once, not one by one.',
      ] },
      ...(i > 0 ? [{ kind: 'transition' as const, chords: [['', 'Em', 'Am', 'E', 'A', 'D', 'G'][i], c], bpm: 50, beatsPerChord: 4 }] : [{ kind: 'strum' as const, pattern: 'downs', chord: 'Em' }]),
      { kind: 'check', items: [`Every string I should play rings clearly on ${c}`, `I can form ${c} without looking at the diagram`] },
    ],
  })),
  {
    id: 'l1-transitions', level: 1, title: 'Simple chord transitions', minutes: 10,
    summary: 'Change chords without stopping: anchor fingers, pivots and the one-minute test.',
    steps: [
      { kind: 'list', title: 'Three tricks that make changes easier', items: [
        'Anchor fingers: if a finger stays on the same string and fret in both chords, leave it down (G to Em7, C to Am).',
        'Guide fingers: if a finger stays on the same string but moves fret, slide it lightly instead of lifting it.',
        'Move as a shape: Am to E is the same shape shifted over one string. Move all three fingers together.',
      ] },
      { kind: 'changes', chords: ['Em', 'Am'] },
      { kind: 'transition', chords: ['G', 'C'], bpm: 50, beatsPerChord: 4 },
      { kind: 'transition', chords: ['A', 'D'], bpm: 50, beatsPerChord: 4 },
      { kind: 'tip', body: 'The one-minute-changes test is the best measure of progress: count how many clean changes you make in 60 seconds. 30 is good; 60 is excellent.' },
    ],
  },

  // ── Level 2 ──────────────────────────────────────────────────────────────────
  {
    id: 'l2-switching', level: 2, title: 'Smooth chord switching', minutes: 8,
    summary: 'Change on time, every time: look ahead and let the last beat go.',
    steps: [
      { kind: 'text', body: ['In real songs the strum never stops for a chord change. The trick is to start moving early.', 'On the last up-strum (or the last beat) before a change, lift your fingers and strum open strings. Nobody will hear it, and it buys you the time to arrive on beat 1.'] },
      { kind: 'transition', chords: ['G', 'D'], bpm: 60, beatsPerChord: 4 },
      { kind: 'transition', chords: ['Am', 'E'], bpm: 60, beatsPerChord: 4 },
      { kind: 'changes', chords: ['G', 'C'] },
    ],
  },
  {
    id: 'l2-metronome', level: 2, title: 'Rhythm and the metronome', minutes: 6,
    summary: 'BPM, counting “1 & 2 &”, and why slow practice is fast progress.',
    steps: [
      { kind: 'theory', topic: 'tempo' },
      { kind: 'list', title: 'Using the metronome', items: ['Find the slowest tempo at which you can play perfectly, then go 5 BPM slower.', 'Play along until it feels boring. Then raise the tempo by 4–8 BPM.', 'If you fall apart, drop back. Speed comes from accuracy.'] },
      { kind: 'quiz', q: 'At 60 BPM, how far apart are the beats?', options: ['Half a second', 'One second', 'Two seconds'], answer: 1, explain: 'BPM means beats per minute. 60 beats in 60 seconds is one beat per second.' },
    ],
  },
  { id: 'l2-down-up', level: 2, title: 'Down-up strumming', minutes: 6, summary: 'Down on the beat, up on the “and”: the pendulum.', steps: [
    { kind: 'text', body: ['Count “1 & 2 & 3 & 4 &”. Strum down on the numbers and up on the “&”s.', 'Your hand moves down and up all the time like a pendulum, even when it doesn’t touch the strings. This keeps you in time.'] },
    { kind: 'strum', pattern: 'downs-eighths', chord: 'G' },
    { kind: 'check', items: ['My hand keeps moving evenly down and up', 'Up-strums are lighter than down-strums'] },
  ] },
  { id: 'l2-folk', level: 2, title: 'The folk strum', minutes: 8, summary: 'D – DU – UDU: the most useful pattern there is.', steps: [
    { kind: 'text', body: ['This pattern skips two strokes (on beat 1’s “and” and on beat 3). Your hand still moves through them; it just misses the strings.', 'Say it out loud: “down, down-up, up-down-up”.'] },
    { kind: 'strum', pattern: 'folk', chord: 'C' },
    { kind: 'transition', chords: ['C', 'G'], bpm: 70, beatsPerChord: 4 },
  ] },
  { id: 'l2-kumzitz', level: 2, title: 'The kumzitz sway', minutes: 7, summary: 'A slow, warm strum that leaves room for singing.', steps: [
    { kind: 'text', body: ['At a kumzitz the guitar supports the singing. One full strum on beat 1, then soft upstrokes, keeps the song moving without covering the voices.', 'Play softly. Let the chord ring.'] },
    { kind: 'strum', pattern: 'kumzitz', chord: 'Em' },
    { kind: 'strum', pattern: 'ballad', chord: 'Am' },
  ] },
  {
    id: 'l2-dm', level: 2, title: 'Chord: Dm', minutes: 8,
    summary: 'Complete the minor-key family: Am, Dm and E.',
    steps: [
      { kind: 'chord', chord: 'Dm' },
      { kind: 'transition', chords: ['Am', 'Dm', 'E'], bpm: 55, beatsPerChord: 4 },
      { kind: 'text', body: ['Am, Dm and E are the three main chords in the key of A minor. A great many Jewish songs, from niggunim to modern songs, are built on just these.'] },
    ],
  },
  {
    id: 'l2-progressions', level: 2, title: 'Four-chord progressions', minutes: 10,
    summary: 'The loops that hold up thousands of songs.',
    steps: [
      { kind: 'list', title: 'Try each one with the folk strum, one bar per chord', items: ['G – D – Em – C', 'Em – C – G – D', 'Am – Dm – E – Am', 'Em – D – C – D'] },
      { kind: 'transition', chords: ['G', 'D', 'Em', 'C'], bpm: 60, beatsPerChord: 4 },
      { kind: 'transition', chords: ['Em', 'D', 'C', 'D'], bpm: 60, beatsPerChord: 4 },
      { kind: 'theory', topic: 'progressions' },
    ],
  },
  {
    id: 'l2-chart', level: 2, title: 'Following a chord sheet', minutes: 6,
    summary: 'Chords above the words, sections, and the play-along view.',
    steps: [
      { kind: 'list', items: ['The chord sits above the syllable where it changes. Change exactly there.', 'Between changes, keep your strum pattern going.', 'Sections (verse, chorus, “part 2”) often repeat with the same chords.', 'In Kinor, press Play along on any song for scrolling chords with a count-in and metronome.'] },
      { kind: 'tip', body: 'Hum or sing the tune quietly while you play. It tells your hands where the changes are better than counting.' },
    ],
  },
  {
    id: 'l2-first-songs', level: 2, title: 'Your first songs', minutes: 15,
    summary: 'Real songs from the Kumzitz book that use only the chords you know.',
    steps: [
      { kind: 'text', body: ['These songs use only the open chords from Level 1 (and Dm). Open one, press “Learn this song”, and Kinor will break it into sections and start you slow.'] },
      { kind: 'songs', chords: ['Em', 'Am', 'E', 'A', 'D', 'G', 'C', 'Dm'] },
    ],
  },

  // ── Level 3 ──────────────────────────────────────────────────────────────────
  { id: 'l3-f', level: 3, title: 'Chord: F', minutes: 10, summary: 'Three steps to F: Fmaj7, the small F, then the full barre.', steps: [
    { kind: 'chord', chord: 'Fmaj7' },
    { kind: 'chord', chord: 'F' },
    { kind: 'list', title: 'Barre technique', items: ['Put finger 1 flat across the strings just behind the fret, slightly rolled onto its bony edge.', 'Thumb low on the back of the neck, roughly behind finger 2.', 'Use the weight of your arm pulling back, not a thumb squeeze.', 'Check each string. A muted string under the barre usually means moving finger 1 a little up or down.'] },
    { kind: 'transition', chords: ['C', 'F'], bpm: 50, beatsPerChord: 4 },
    { kind: 'transition', chords: ['Am', 'F'], bpm: 50, beatsPerChord: 4 },
  ] },
  { id: 'l3-bm', level: 3, title: 'Chord: Bm', minutes: 10, summary: 'The barre on the A string, at fret 2.', steps: [
    { kind: 'chord', chord: 'Bm' },
    { kind: 'transition', chords: ['G', 'Bm'], bpm: 50, beatsPerChord: 4 },
    { kind: 'transition', chords: ['D', 'Bm', 'G', 'A'], bpm: 55, beatsPerChord: 4 },
  ] },
  { id: 'l3-barre', level: 3, title: 'Movable barre shapes', minutes: 10, summary: 'One shape, every key: the E and A shapes.', steps: [
    { kind: 'text', body: ['A barre chord is an open shape with the nut replaced by your first finger. Because nothing is open, you can slide it anywhere.', 'E shape (root on the low E string): F at fret 1, G at fret 3, A at fret 5.', 'A shape (root on the A string): Bb at fret 1, B at fret 2, C at fret 3, D at fret 5.', 'Minor versions: use the Em and Am shapes the same way (F#m at fret 2, Bm at fret 2 on the A string).'] },
    { kind: 'fretboard', show: 'naturals' },
    { kind: 'quiz', q: 'Using the E shape, which fret gives an A major chord?', options: ['Fret 3', 'Fret 5', 'Fret 7'], answer: 1, explain: 'The root is on the low E string. The note A is at the 5th fret of the low E string.' },
    { kind: 'chord', chord: 'F#m' },
  ] },
  { id: 'l3-sevenths', level: 3, title: 'Seventh chords', minutes: 10, summary: 'E7, A7, D7, G7 and B7: chords that want to go home.', steps: [
    { kind: 'text', body: ['A dominant seventh chord adds one note to a major chord. It creates a pull back to the home chord: E7 → Am, B7 → Em, A7 → D, D7 → G, G7 → C.'] },
    { kind: 'chord', chord: 'B7' },
    { kind: 'transition', chords: ['Em', 'B7'], bpm: 55, beatsPerChord: 4 },
    { kind: 'chord', chord: 'E7' },
    { kind: 'chord', chord: 'A7' },
    { kind: 'chord', chord: 'D7' },
    { kind: 'chord', chord: 'G7' },
    { kind: 'theory', topic: 'chord-formation' },
  ] },
  { id: 'l3-colour', level: 3, title: 'Sus, add9 and maj7 colours', minutes: 10, summary: 'Small finger moves that make a simple song sound beautiful.', steps: [
    { kind: 'chord', chord: 'Dsus4' },
    { kind: 'chord', chord: 'Dsus2' },
    { kind: 'transition', chords: ['D', 'Dsus4', 'D', 'Dsus2'], bpm: 60, beatsPerChord: 2 },
    { kind: 'chord', chord: 'Asus4' },
    { kind: 'chord', chord: 'Cadd9' },
    { kind: 'chord', chord: 'Am7' },
    { kind: 'chord', chord: 'Em7' },
    { kind: 'chord', chord: 'Cmaj7' },
    { kind: 'tip', body: 'Use colours as decoration on long chords, not as replacements everywhere. A D that lasts two bars can become D – Dsus4 – D – Dsus2.' },
  ] },
  { id: 'l3-strum-adv', level: 3, title: 'Accents, chucks and the simcha drive', minutes: 10, summary: 'Make the guitar dance.', steps: [
    { kind: 'text', body: ['Accents: strum a little harder on chosen beats (usually 2 and 4 in upbeat songs). The “chuck” is a strum with the strings damped, using the heel of the strumming hand or by relaxing the fretting fingers.'] },
    { kind: 'strum', pattern: 'chuck', chord: 'G' },
    { kind: 'strum', pattern: 'simcha-boom-chick', chord: 'Am' },
    { kind: 'strum', pattern: 'freilach', chord: 'E' },
  ] },
  { id: 'l3-tempo', level: 3, title: 'Transitions at tempo', minutes: 10, summary: 'Two beats per chord, then one.', steps: [
    { kind: 'text', body: ['Songs often change chord every two beats, or even every beat. Climb the tempo ladder: four beats per chord at a comfortable tempo, then two, then one.'] },
    { kind: 'transition', chords: ['G', 'C', 'D'], bpm: 70, beatsPerChord: 2 },
    { kind: 'transition', chords: ['Am', 'Dm', 'E'], bpm: 70, beatsPerChord: 2 },
  ] },
  { id: 'l3-keys', level: 3, title: 'Keys', minutes: 8, summary: 'Why some chords belong together.', steps: [
    { kind: 'theory', topic: 'keys' },
    { kind: 'key-family', keys: ['G', 'C', 'D', 'Am', 'Em'] },
    { kind: 'quiz', q: 'A song uses Em, Am, B7 and C. Which key is it most likely in?', options: ['G major', 'E minor', 'A minor'], answer: 1, explain: 'Em is home and B7 is the chord that pulls back to Em: the signature of E minor.' },
  ] },
  { id: 'l3-capo', level: 3, title: 'Using a capo', minutes: 8, summary: 'Play easy shapes in any key.', steps: [
    { kind: 'theory', topic: 'capo' },
    { kind: 'capo' },
    { kind: 'quiz', q: 'With a capo on fret 2, you play the Em shape. What chord does the audience hear?', options: ['Em', 'F#m', 'Dm'], answer: 1, explain: 'A capo raises everything by one semitone per fret. Em up two semitones is F#m.' },
  ] },
  { id: 'l3-songs', level: 3, title: 'Harder songs', minutes: 15, summary: 'Songs with F, Bm and seventh chords.', steps: [
    { kind: 'songs', chords: ['Em', 'Am', 'E', 'A', 'D', 'G', 'C', 'Dm', 'F', 'Bm', 'B7', 'E7', 'A7', 'D7', 'G7'], note: 'Songs that need at least one of the Level 3 chords.' },
  ] },

  // ── Level 4 ──────────────────────────────────────────────────────────────────
  { id: 'l4-voicings', level: 4, title: 'Alternative voicings and slash chords', minutes: 10, summary: 'The same chord, different colours: and bass lines that walk.', steps: [
    { kind: 'text', body: ['A voicing is one particular way of playing a chord. G can be 320003, 320033 or 355433: same chord, different sound.', 'A slash chord like D/F# means “D chord with F# in the bass”. It lets the bass line move smoothly.'] },
    { kind: 'chord', chord: 'D/F#' },
    { kind: 'transition', chords: ['G', 'D/F#', 'Em'], bpm: 60, beatsPerChord: 4 },
    { kind: 'tip', body: 'In any song in Kinor, tap a chord to see every voicing and choose “Use in songs” to make it your default.' },
  ] },
  { id: 'l4-progressions', level: 4, title: 'Progressions in Jewish music', minutes: 12, summary: 'Minor keys, the major V, and the Freygish sound.', steps: [
    { kind: 'list', items: [
      'i – iv – V in minor: Am – Dm – E. The V is major (E, not Em), which gives that strong pull home.',
      'The descending line: Am – G – F – E. Heard in many songs and niggunim.',
      'Relative major lift: many songs move from Am to C (or Em to G) for a brighter middle part.',
      'Freygish (Ahava Rabba mode): the home chord is major, with the chord a semitone above it: E – F – E, or A – Bb – A. A sound at the heart of Chassidic and klezmer music.',
    ] },
    { kind: 'theory', topic: 'progressions' },
    { kind: 'transition', chords: ['Am', 'G', 'F', 'E'], bpm: 70, beatsPerChord: 4 },
    { kind: 'scale', root: 'E', scale: 'freygish', title: 'E Freygish' },
  ] },
  { id: 'l4-fingerpicking', level: 4, title: 'Fingerpicking basics', minutes: 10, summary: 'Thumb on the bass, fingers on the top strings.', steps: [
    { kind: 'list', items: ['Thumb (p) plays the bass strings: 6, 5 and 4.', 'Index (i) plays the G string, middle (m) the B string, ring (a) the high e.', 'Rest your hand lightly; the movement comes from the fingers, not the wrist.'] },
    { kind: 'strum', pattern: 'arpeggio-44', chord: 'Am' },
    { kind: 'strum', pattern: 'arpeggio-44', chord: 'C' },
  ] },
  { id: 'l4-arpeggios', level: 4, title: 'Arpeggios through a progression', minutes: 10, summary: 'Keep the pattern flowing while the chords change.', steps: [
    { kind: 'text', body: ['An arpeggio plays the notes of a chord one at a time. The bass note changes with each chord: the thumb finds the root string (6 for E, Em and G; 5 for A, Am and C; 4 for D and Dm).'] },
    { kind: 'strum', pattern: 'arpeggio-44', chord: 'Em' },
    { kind: 'transition', chords: ['Am', 'Dm', 'E', 'Am'], bpm: 60, beatsPerChord: 4 },
  ] },
  { id: 'l4-34', level: 4, title: 'Three-four time', minutes: 8, summary: 'Waltzes and lilting songs: ONE two three.', steps: [
    { kind: 'theory', topic: 'time-signatures' },
    { kind: 'strum', pattern: 'waltz', chord: 'G' },
    { kind: 'strum', pattern: 'waltz-ups', chord: 'C' },
    { kind: 'strum', pattern: 'arpeggio-34', chord: 'Am' },
  ] },
  { id: 'l4-68', level: 4, title: 'Six-eight time', minutes: 8, summary: 'Two big beats, each split in three.', steps: [
    { kind: 'text', body: ['6/8 has six eighth notes per bar, felt as two groups of three: ONE two three FOUR five six. It gives a rocking, swaying feel.'] },
    { kind: 'strum', pattern: '68-basic', chord: 'Em' },
    { kind: 'strum', pattern: '68-ballad', chord: 'Em' },
    { kind: 'strum', pattern: 'arpeggio-68', chord: 'Am' },
    { kind: 'quiz', q: 'How is 6/8 usually felt?', options: ['Six equal beats', 'Two beats, each divided into three', 'Three beats, each divided into two'], answer: 1, explain: '6/8 is a “compound” time: two main pulses, each split in three.' },
  ] },
  { id: 'l4-structure', level: 4, title: 'Song structure', minutes: 6, summary: 'Parts, repeats and how a niggun is built.', steps: [
    { kind: 'theory', topic: 'structure' },
    { kind: 'check', items: ['I can name the parts of a song I know (for example: part 1, part 2, chorus)'] },
  ] },
  { id: 'l4-ear', level: 4, title: 'Playing by ear', minutes: 12, summary: 'Find the key, then guess smart.', steps: [
    { kind: 'list', ordered: true, items: [
      'Hum the last note of the song. That is almost always the home note.',
      'Find that note on the low E or A string. Try the major and minor chord on it: which one sounds like home?',
      'Now try the chords in that key’s family (the key-family table below). Most songs use three to five of them.',
      'In minor keys, try the major V chord (E in Am, B7 in Em). It is very common in Jewish music.',
      'Listen to the bass. When it moves, the chord usually changes.',
    ] },
    { kind: 'key-family', keys: ['Am', 'Em', 'Dm', 'G', 'D'] },
  ] },
  { id: 'l4-transpose', level: 4, title: 'Transposing', minutes: 8, summary: 'Move a song to a key that suits your voice.', steps: [
    { kind: 'theory', topic: 'transposition' },
    { kind: 'transpose', chords: ['Am', 'Dm', 'E', 'Am'] },
    { kind: 'quiz', q: 'Am – Dm – E moved up two semitones becomes…', options: ['Bm – Em – F#', 'Bbm – Ebm – F', 'Cm – Fm – G'], answer: 0, explain: 'A → B, D → E, E → F#, each up two semitones. The chord types stay the same.' },
  ] },
  { id: 'l4-theory', level: 4, title: 'Basic theory', minutes: 10, summary: 'Notes, intervals and scales on the guitar.', steps: [
    { kind: 'theory', topic: 'notes' },
    { kind: 'theory', topic: 'scales' },
    { kind: 'scale', root: 'C', scale: 'major', title: 'C major scale' },
    { kind: 'scale', root: 'A', scale: 'minor', title: 'A natural minor scale' },
  ] },

  // ── Level 5 ──────────────────────────────────────────────────────────────────
  { id: 'l5-travis', level: 5, title: 'Travis-style fingerpicking', minutes: 12, summary: 'The thumb never stops.', steps: [
    { kind: 'text', body: ['The thumb alternates between two bass strings on every beat (for C: string 5 then string 4; for G: 6 then 4). The fingers add notes between and on top. Get the thumb automatic first: practise it alone for days.'] },
    { kind: 'strum', pattern: 'travis', chord: 'C' },
    { kind: 'strum', pattern: 'travis', chord: 'G' },
  ] },
  { id: 'l5-embellish', level: 5, title: 'Embellishments', minutes: 10, summary: 'Hammer-ons, pull-offs and sus decorations.', steps: [
    { kind: 'list', items: [
      'Hammer-on: pluck an open string, then press a fret sharply so it sounds without picking again. Try the D string: open, then hammer fret 2 while holding Asus2 → A.',
      'Pull-off: the reverse. Pluck a fretted note and flick the finger off to sound the open string.',
      'Sus decoration: on a long D, alternate D – Dsus4 – D – Dsus2 inside one strum pattern.',
      'Bass hammer: on Am, hammer the D string from open to fret 2 on beat 1.',
    ] },
    { kind: 'transition', chords: ['A', 'Asus4', 'A', 'Asus2'], bpm: 70, beatsPerChord: 2 },
  ] },
  { id: 'l5-passing', level: 5, title: 'Passing chords and walk-downs', minutes: 10, summary: 'Connect chords with moving bass lines.', steps: [
    { kind: 'list', items: ['G – G/F# – Em: walk down from G to Em through F# in the bass.', 'Am – Am/G – F – E: the bass falls A, G, F, E.', 'C – C/B – Am: walk from C down to Am.', 'A short passing chord usually lasts one beat or less.'] },
    { kind: 'transition', chords: ['G', 'D/F#', 'Em', 'C'], bpm: 70, beatsPerChord: 2 },
  ] },
  { id: 'l5-extended', level: 5, title: 'Extended chords', minutes: 10, summary: 'maj7, m7, add9 and sus as a palette.', steps: [
    { kind: 'theory', topic: 'chord-formation' },
    { kind: 'chord', chord: 'Cmaj7' },
    { kind: 'chord', chord: 'Am7' },
    { kind: 'chord', chord: 'Em7' },
    { kind: 'tip', body: 'Try replacing C with Cmaj7 or Cadd9, Am with Am7, and G with G (320033) in a slow song. Keep what suits the mood.' },
  ] },
  { id: 'l5-strum', level: 5, title: 'Advanced strumming and dynamics', minutes: 10, summary: 'Build a kumzitz from a whisper to everyone singing.', steps: [
    { kind: 'list', items: ['Start a song with single bass notes or a soft arpeggio.', 'Move to the kumzitz sway for the first chorus.', 'Fuller strums when the room is singing; let the last line drop back to soft.', 'Practise holding a pattern at one tempo while changing only the volume.'] },
    { kind: 'strum', pattern: 'kumzitz', chord: 'Am' },
    { kind: 'strum', pattern: 'chuck', chord: 'Am' },
  ] },
  { id: 'l5-lead', level: 5, title: 'Lead guitar basics', minutes: 12, summary: 'Pentatonic and Freygish scales for melodies and fills.', steps: [
    { kind: 'scale', root: 'A', scale: 'pentatonic-minor', title: 'A minor pentatonic' },
    { kind: 'scale', root: 'E', scale: 'pentatonic-minor', title: 'E minor pentatonic (open)' },
    { kind: 'scale', root: 'A', scale: 'harmonic-minor', title: 'A harmonic minor' },
    { kind: 'text', body: ['Play the scale slowly with alternate picking (down, up, down, up). Then improvise: play only scale notes over an Am – Dm – E loop and end phrases on A.'] },
  ] },
  { id: 'l5-improv', level: 5, title: 'Improvising over a niggun', minutes: 12, summary: 'Short phrases, space and landing notes.', steps: [
    { kind: 'list', items: ['Play the chords of a simple niggun loop (for example Am – Dm – E – Am) using the transition trainer below as a backing.', 'Improvise in A harmonic minor. Over E, the G# note sounds especially strong.', 'Leave space: two bars of playing, two bars of rest.', 'Land on a chord note (A, C or E over Am) at the end of each phrase.'] },
    { kind: 'transition', chords: ['Am', 'Dm', 'E', 'Am'], bpm: 70, beatsPerChord: 4 },
  ] },
  { id: 'l5-melody', level: 5, title: 'Playing melodies', minutes: 10, summary: 'Find a tune by ear, one note at a time.', steps: [
    { kind: 'list', ordered: true, items: ['Pick a niggun you can sing well. Find its key (Level 4, Playing by ear).', 'Draw the scale of that key; most melody notes are in it.', 'Find the first note by trial, then each next note: higher or lower? A step or a jump?', 'Play it slowly with alternate picking until it flows.'] },
    { kind: 'scale', root: 'E', scale: 'minor', title: 'E natural minor' },
  ] },
  { id: 'l5-accompany', level: 5, title: 'Accompanying singers', minutes: 10, summary: 'Lead a kumzitz with confidence.', steps: [
    { kind: 'list', items: ['Choose the key for the singers, not for the guitar. Use the capo and Kinor’s transpose controls.', 'Give a clear introduction: one line of the song, or the last two chords, so everyone knows the key and tempo.', 'Watch the singers. Slow down when they do; keep strumming steady when they hesitate.', 'Signal the end: slow down on the last line and hold the final chord.'] },
    { kind: 'check', items: ['I have led (or practised leading) a song from start to finish for someone else'] },
  ] },
  { id: 'l5-style', level: 5, title: 'Your personal style', minutes: 8, summary: 'Make songs your own.', steps: [
    { kind: 'text', body: ['By now you have a toolbox: voicings, colours, patterns, picking, walk-downs and dynamics. Style is how you choose between them.', 'Take one song and make three versions: a quiet fingerpicked one, a kumzitz strum, and a simcha version. Record yourself and listen back.'] },
    { kind: 'check', items: ['I have arranged one song in my own way'] },
  ] },
];

export const LESSON_BY_ID = new Map(LESSONS.map((l) => [l.id, l]));

export function lessonsForLevel(level: number): Lesson[] {
  return LESSONS.filter((l) => l.level === level);
}

// ── Quizzes ───────────────────────────────────────────────────────────────────

export interface QuizQuestion { q: string; options: string[]; answer: number; explain: string }

/** End-of-level knowledge quizzes. Practical skills are checked by recorded results, not here. */
export const LEVEL_QUIZZES: Record<number, QuizQuestion[]> = {
  1: [
    { q: 'What are the open strings of a guitar, from thickest to thinnest?', options: ['E A D G B E', 'E B G D A E', 'A D G C E A'], answer: 0, explain: 'Standard tuning, from string 6 to string 1: E A D G B E.' },
    { q: 'In a chord diagram, which side is the low E string?', options: ['Left', 'Right', 'Top'], answer: 0, explain: 'Kinor draws diagrams like most chord books: low E on the left (mirrored if you choose left-handed).' },
    { q: 'Which chord uses only two fingers and all six strings?', options: ['Am', 'Em', 'D'], answer: 1, explain: 'Em: fingers 2 and 3 at fret 2 on the A and D strings.' },
    { q: 'Which strings do you strum for D?', options: ['All six', 'From the A string', 'Only the top four'], answer: 2, explain: 'D starts on the open D string (xx0232).' },
    { q: 'Am and E use…', options: ['The same shape on different strings', 'Completely different shapes', 'A barre'], answer: 0, explain: 'E is the Am shape moved over by one string toward the low E.' },
  ],
  2: [
    { q: 'At 90 BPM, how many beats are there in a minute?', options: ['60', '90', '180'], answer: 1, explain: 'BPM is beats per minute.' },
    { q: 'In “1 & 2 & 3 & 4 &”, the up-strums fall on…', options: ['The numbers', 'The “&”s', 'Only beat 4'], answer: 1, explain: 'Down on the beat, up on the “and”.' },
    { q: 'Why keep the strumming hand moving even when you skip a strum?', options: ['It looks better', 'It keeps you in time', 'It is louder'], answer: 1, explain: 'The pendulum motion is your internal clock.' },
    { q: 'Which three chords form the backbone of A minor?', options: ['Am, Dm, E', 'Am, D, Em', 'A, D, E'], answer: 0, explain: 'i (Am), iv (Dm) and a major V (E).' },
    { q: 'When should your fingers start moving to the next chord?', options: ['Exactly on the new beat 1', 'On the last strum or beat before the change', 'After the first strum of the new chord'], answer: 1, explain: 'Leave the old chord a fraction early so you arrive on time.' },
  ],
  3: [
    { q: 'What is a barre?', options: ['One finger pressing several strings', 'A muted strum', 'A kind of capo'], answer: 0, explain: 'In F and Bm, finger 1 presses several strings at once.' },
    { q: 'B7 most naturally resolves to…', options: ['Em', 'C', 'F'], answer: 0, explain: 'A dominant seventh pulls to the chord a fifth below: B7 → E (or Em).' },
    { q: 'Capo on fret 3, you play the shapes G, C and D. The sounding chords are…', options: ['A, D, E', 'Bb, Eb, F', 'E, A, B'], answer: 1, explain: 'Up three semitones: G → Bb, C → Eb, D → F.' },
    { q: 'Dsus4 differs from D by…', options: ['Adding a 4th in place of the 3rd', 'Adding a 7th', 'Playing it with a barre'], answer: 0, explain: 'Sus chords replace the third with the 2nd or 4th, which adds tension.' },
    { q: 'Which chords belong to the key of G major?', options: ['G, C, D, Em, Am, Bm', 'G, C, D, E, A, B', 'G, Cm, D, Eb'], answer: 0, explain: 'The family of G: G, Am, Bm, C, D, Em (and F#dim).' },
  ],
  4: [
    { q: 'How is 6/8 felt?', options: ['Two beats, each split in three', 'Six equal beats', 'Three beats of two'], answer: 0, explain: 'ONE two three FOUR five six.' },
    { q: 'D/F# means…', options: ['D chord with F# in the bass', 'D or F#', 'D then F#'], answer: 0, explain: 'The note after the slash is the bass note.' },
    { q: 'In fingerpicking, the thumb usually plays…', options: ['The bass strings', 'The high e', 'Nothing'], answer: 0, explain: 'Thumb on strings 6, 5 and 4; fingers on the top three.' },
    { q: 'Freygish (Ahava Rabba) on E has which chord a semitone above home?', options: ['F', 'F#m', 'Eb'], answer: 0, explain: 'E – F – E is the classic Freygish move.' },
    { q: 'You transpose Em – C – G – D up 2 semitones. You get…', options: ['F#m – D – A – E', 'Fm – C# – Ab – Eb', 'Gm – Eb – Bb – F'], answer: 0, explain: 'Each chord moves up two semitones: E → F#, C → D, G → A, D → E.' },
  ],
  5: [
    { q: 'In Travis picking, what does the thumb do?', options: ['Alternates between two bass strings on every beat', 'Plays only on beat 1', 'Strums all the strings'], answer: 0, explain: 'The steady alternating bass is the heartbeat of the style.' },
    { q: 'G – G/F# – Em is an example of…', options: ['A walk-down', 'A barre chord', 'A key change'], answer: 0, explain: 'The bass walks G → F# → E.' },
    { q: 'Which scale has five notes?', options: ['Pentatonic', 'Harmonic minor', 'Major'], answer: 0, explain: 'Penta = five. Minor pentatonic on A: A C D E G.' },
    { q: 'What makes harmonic minor sound “Middle Eastern” to many ears?', options: ['The raised 7th, a step and a half above the 6th', 'It has no 3rd', 'It is played with a capo'], answer: 0, explain: 'In A harmonic minor, F to G# is a step and a half.' },
    { q: 'Leading a kumzitz, the key should suit…', options: ['The singers', 'Whatever is easiest on the guitar', 'The original recording, always'], answer: 0, explain: 'Choose the key for the voices; the capo and transposing make the guitar part easy.' },
  ],
};
