/**
 * Curated guitar voicings (standard tuning) and movable shape templates.
 *
 * Every entry here is checked by the test-suite: its notes must exactly spell the
 * chord (see validateVoicing). Frets/fingers are written low E → high e.
 *   frets:   x = muted, 0 = open, digits = fret (use "(10)" for two-digit frets)
 *   fingers: - = none, 1..4 = index..pinky, T = thumb
 * Barres are derived automatically: one finger on several strings at one fret.
 */

export interface CuratedVoicing {
  chord: string;
  frets: string;
  fingers: string;
  label?: string;
  /** The voicing most chord charts mean by this symbol ("Original" level uses it). */
  standard?: boolean;
}

export const CURATED: CuratedVoicing[] = [
  // ── Major ──────────────────────────────────────────────
  { chord: 'C', frets: 'x32010', fingers: '-32-1-', label: 'Open C', standard: true },
  { chord: 'C', frets: 'x32013', fingers: '-32-14', label: 'C with G on top' },
  { chord: 'D', frets: 'xx0232', fingers: '---132', label: 'Open D', standard: true },
  { chord: 'E', frets: '022100', fingers: '-231--', label: 'Open E', standard: true },
  { chord: 'F', frets: '133211', fingers: '134211', label: 'Full barre F', standard: true },
  { chord: 'F', frets: 'xx3211', fingers: '--3211', label: 'Easy F (4 strings)' },
  { chord: 'F', frets: '1x3211', fingers: 'T-3211', label: 'F with thumb over' },
  { chord: 'F', frets: 'x33211', fingers: '-34211', label: 'F (5 strings, C in bass)' },
  { chord: 'G', frets: '320003', fingers: '21---3', label: 'Open G', standard: true },
  { chord: 'G', frets: '320033', fingers: '21--34', label: 'G with D on top' },
  { chord: 'G', frets: '3x0003', fingers: '2----3', label: 'G (two fingers)' },
  { chord: 'G', frets: 'xx0003', fingers: '-----3', label: 'Easy G (one finger, D in bass)' },
  { chord: 'A', frets: 'x02220', fingers: '--123-', label: 'Open A', standard: true },
  { chord: 'B', frets: 'x2444x', fingers: '-1333-', label: 'B (no full barre)' },
  { chord: 'Bb', frets: 'x1333x', fingers: '-1333-', label: 'Bb (no full barre)' },

  // ── Minor ──────────────────────────────────────────────
  { chord: 'Am', frets: 'x02210', fingers: '--231-', label: 'Open Am', standard: true },
  { chord: 'Dm', frets: 'xx0231', fingers: '---231', label: 'Open Dm', standard: true },
  { chord: 'Em', frets: '022000', fingers: '-23---', label: 'Open Em', standard: true },
  { chord: 'Bm', frets: 'x2443x', fingers: '-1342-', label: 'Bm (no barre)' },
  { chord: 'Bm', frets: 'xx4432', fingers: '--3421', label: 'Bm (4 strings, F♯ in bass)' },
  { chord: 'F#m', frets: 'xx4222', fingers: '--3111', label: 'F♯m (4 strings)' },
  { chord: 'Cm', frets: 'x3554x', fingers: '-1342-', label: 'Cm (no barre)' },
  { chord: 'Gm', frets: 'xx5333', fingers: '--3111', label: 'Gm (4 strings)' },
  { chord: 'Fm', frets: 'xx3111', fingers: '--3111', label: 'Fm (4 strings)' },
  { chord: 'C#m', frets: 'x4665x', fingers: '-1342-', label: 'C♯m (no barre)' },
  { chord: 'G#m', frets: 'xx6444', fingers: '--3111', label: 'G♯m (4 strings)' },
  { chord: 'Bbm', frets: 'x1332x', fingers: '-1342-', label: 'B♭m (no barre)' },

  // ── Dominant 7th ───────────────────────────────────────
  { chord: 'A7', frets: 'x02020', fingers: '--2-3-', label: 'Open A7', standard: true },
  { chord: 'A7', frets: 'x02223', fingers: '--1114', label: 'A7 with G on top' },
  { chord: 'B7', frets: 'x21202', fingers: '-213-4', label: 'Open B7', standard: true },
  { chord: 'C7', frets: 'x32310', fingers: '-3241-', label: 'Open C7', standard: true },
  { chord: 'D7', frets: 'xx0212', fingers: '---213', label: 'Open D7', standard: true },
  { chord: 'E7', frets: '020100', fingers: '-2-1--', label: 'Open E7', standard: true },
  { chord: 'E7', frets: '022130', fingers: '-2314-', label: 'E7 (fuller)' },
  { chord: 'G7', frets: '320001', fingers: '32---1', label: 'Open G7', standard: true },

  // ── Minor 7th ──────────────────────────────────────────
  { chord: 'Am7', frets: 'x02010', fingers: '--2-1-', label: 'Open Am7', standard: true },
  { chord: 'Dm7', frets: 'xx0211', fingers: '---211', label: 'Open Dm7', standard: true },
  { chord: 'Em7', frets: '020000', fingers: '-2----', label: 'Open Em7', standard: true },
  { chord: 'Em7', frets: '022030', fingers: '-23-4-', label: 'Em7 (fuller)' },
  { chord: 'Bm7', frets: 'x20202', fingers: '-1-2-3', label: 'Open Bm7', standard: true },
  { chord: 'F#m7', frets: '202220', fingers: '1-234-', label: 'F♯m7 (open)' },

  // ── Major 7th ──────────────────────────────────────────
  { chord: 'Cmaj7', frets: 'x32000', fingers: '-32---', label: 'Open Cmaj7', standard: true },
  { chord: 'Dmaj7', frets: 'xx0222', fingers: '---123', label: 'Open Dmaj7', standard: true },
  { chord: 'Emaj7', frets: '021100', fingers: '-312--', label: 'Open Emaj7', standard: true },
  { chord: 'Fmaj7', frets: 'xx3210', fingers: '--321-', label: 'Easy Fmaj7', standard: true },
  { chord: 'Gmaj7', frets: '320002', fingers: '32---1', label: 'Open Gmaj7', standard: true },
  { chord: 'Amaj7', frets: 'x02120', fingers: '--213-', label: 'Open Amaj7', standard: true },

  // ── Suspended ──────────────────────────────────────────
  { chord: 'Dsus2', frets: 'xx0230', fingers: '---13-', label: 'Open Dsus2', standard: true },
  { chord: 'Dsus4', frets: 'xx0233', fingers: '---134', label: 'Open Dsus4', standard: true },
  { chord: 'Asus2', frets: 'x02200', fingers: '--12--', label: 'Open Asus2', standard: true },
  { chord: 'Asus4', frets: 'x02230', fingers: '--123-', label: 'Open Asus4', standard: true },
  { chord: 'Esus4', frets: '022200', fingers: '-234--', label: 'Open Esus4', standard: true },
  { chord: 'Esus2', frets: '024400', fingers: '-134--', label: 'Esus2' },
  { chord: 'Csus2', frets: 'x30013', fingers: '-3--14', label: 'Csus2' },
  { chord: 'Csus4', frets: 'x33011', fingers: '-34-11', label: 'Csus4', standard: true },
  { chord: 'Gsus4', frets: '330013', fingers: '23--14', label: 'Gsus4', standard: true },
  { chord: 'Gsus2', frets: '300033', fingers: '2---34', label: 'Gsus2' },
  { chord: 'Fsus2', frets: 'xx3011', fingers: '--3-11', label: 'Easy Fsus2' },
  { chord: 'Fsus4', frets: 'xx3311', fingers: '--3411', label: 'Easy Fsus4' },
  { chord: 'A7sus4', frets: 'x02030', fingers: '--2-3-', label: 'Open A7sus4', standard: true },
  { chord: 'D7sus4', frets: 'xx0213', fingers: '---214', label: 'Open D7sus4', standard: true },
  { chord: 'E7sus4', frets: '020200', fingers: '-2-3--', label: 'Open E7sus4', standard: true },

  // ── Added 9th ──────────────────────────────────────────
  { chord: 'Cadd9', frets: 'x32030', fingers: '-21-3-', label: 'Open Cadd9', standard: true },
  { chord: 'Cadd9', frets: 'x32033', fingers: '-21-34', label: 'Cadd9 (fuller)' },
  { chord: 'Gadd9', frets: '320203', fingers: '21-3-4', label: 'Gadd9' },
  { chord: 'Eadd9', frets: '022102', fingers: '-231-4', label: 'Open Eadd9', standard: true },
  { chord: 'Aadd9', frets: 'x02420', fingers: '--143-', label: 'Aadd9' },
  { chord: 'Fadd9', frets: 'xx3213', fingers: '--3214', label: 'Easy Fadd9' },
  { chord: 'Amadd9', frets: 'x02410', fingers: '--241-', label: 'Am(add9)' },
  { chord: 'Emadd9', frets: '024000', fingers: '-13---', label: 'Em(add9)' },

  // ── Diminished / half-diminished ───────────────────────
  { chord: 'Bdim', frets: 'x2343x', fingers: '-1243-', label: 'Bdim', standard: true },
  { chord: 'Adim', frets: 'x0121x', fingers: '--132-', label: 'Adim' },
  { chord: 'Edim', frets: '0120xx', fingers: '-12---', label: 'Edim (4 strings)' },
  { chord: 'Ddim', frets: 'xx0131', fingers: '---131', label: 'Ddim' },
  { chord: 'Ddim7', frets: 'xx0101', fingers: '---1-2', label: 'Ddim7 (open)', standard: true },
  { chord: 'Fdim7', frets: 'xx0101', fingers: '---1-2', label: 'Fdim7 (open)' },
  { chord: 'G#dim7', frets: 'xx0101', fingers: '---1-2', label: 'G♯dim7 (open)' },
  { chord: 'Bdim7', frets: 'xx0101', fingers: '---1-2', label: 'Bdim7 (open)' },
  { chord: 'Edim7', frets: 'xx2323', fingers: '--1324', label: 'Edim7', standard: true },
  { chord: 'C#dim7', frets: 'xx2323', fingers: '--1324', label: 'C♯dim7' },
  { chord: 'Gdim7', frets: 'xx2323', fingers: '--1324', label: 'Gdim7' },
  { chord: 'Bbdim7', frets: 'xx2323', fingers: '--1324', label: 'B♭dim7' },
  { chord: 'Cdim7', frets: 'x3424x', fingers: '-2314-', label: 'Cdim7', standard: true },
  { chord: 'Adim7', frets: 'x01212', fingers: '--1324', label: 'Adim7', standard: true },
  { chord: 'Bm7b5', frets: 'x2323x', fingers: '-1324-', label: 'Bm7♭5', standard: true },
  { chord: 'Em7b5', frets: '012030', fingers: '-12-3-', label: 'Em7♭5', standard: true },
  { chord: 'F#m7b5', frets: '2x221x', fingers: '2-341-', label: 'F♯m7♭5', standard: true },
  { chord: 'Am7b5', frets: 'x0101x', fingers: '--1-2-', label: 'Am7♭5', standard: true },
  { chord: 'Dm7b5', frets: 'xx0111', fingers: '---111', label: 'Dm7♭5', standard: true },

  // ── Augmented ──────────────────────────────────────────
  { chord: 'Caug', frets: 'x32110', fingers: '-4312-', label: 'Caug', standard: true },
  { chord: 'Eaug', frets: '032110', fingers: '-4312-', label: 'Eaug', standard: true },
  { chord: 'Gaug', frets: '321003', fingers: '321--4', label: 'Gaug', standard: true },
  { chord: 'Daug', frets: 'xx0332', fingers: '---231', label: 'Daug', standard: true },
  { chord: 'Aaug', frets: 'x03221', fingers: '--4231', label: 'Aaug', standard: true },

  // ── 6th ────────────────────────────────────────────────
  { chord: 'C6', frets: 'x32210', fingers: '-4231-', label: 'Open C6', standard: true },
  { chord: 'D6', frets: 'xx0202', fingers: '---1-2', label: 'Open D6', standard: true },
  { chord: 'E6', frets: '022120', fingers: '-2314-', label: 'Open E6', standard: true },
  { chord: 'G6', frets: '320000', fingers: '21----', label: 'Open G6', standard: true },
  { chord: 'A6', frets: 'x02222', fingers: '--1111', label: 'Open A6', standard: true },
  { chord: 'F6', frets: 'xx3231', fingers: '--2341', label: 'Easy F6' },
  { chord: 'Am6', frets: 'x02212', fingers: '--2314', label: 'Open Am6', standard: true },
  { chord: 'Dm6', frets: 'xx0201', fingers: '---2-1', label: 'Open Dm6', standard: true },
  { chord: 'Em6', frets: '022020', fingers: '-23-4-', label: 'Open Em6', standard: true },

  // ── 9th ────────────────────────────────────────────────
  { chord: 'E9', frets: '020102', fingers: '-2-1-3', label: 'Open E9', standard: true },
  { chord: 'A9', frets: 'x02423', fingers: '--1324', label: 'A9', standard: true },

  // ── Power chords ───────────────────────────────────────
  { chord: 'E5', frets: '022xxx', fingers: '-12---', label: 'E5', standard: true },
  { chord: 'A5', frets: 'x022xx', fingers: '--12--', label: 'A5', standard: true },
  { chord: 'D5', frets: 'xx023x', fingers: '---13-', label: 'D5', standard: true },

  // ── Slash chords (bass note in the lowest voice) ───────
  { chord: 'G/B', frets: 'x20033', fingers: '-1--34', label: 'G/B', standard: true },
  { chord: 'G/B', frets: 'x20003', fingers: '-2---3', label: 'G/B (lighter)' },
  { chord: 'G/D', frets: 'xx0003', fingers: '-----3', label: 'G/D', standard: true },
  { chord: 'G/F#', frets: '220003', fingers: '12---4', label: 'G/F♯', standard: true },
  { chord: 'G/F', frets: '1x0003', fingers: '1----3', label: 'G/F', standard: true },
  { chord: 'G/A', frets: 'x00003', fingers: '-----3', label: 'G/A', standard: true },
  { chord: 'C/G', frets: '332010', fingers: '432-1-', label: 'C/G', standard: true },
  { chord: 'C/E', frets: '032010', fingers: '-32-1-', label: 'C/E', standard: true },
  { chord: 'C/B', frets: 'x22010', fingers: '-23-1-', label: 'C/B', standard: true },
  { chord: 'C/D', frets: 'xx0010', fingers: '----1-', label: 'C/D', standard: true },
  { chord: 'D/F#', frets: '2x0232', fingers: 'T--132', label: 'D/F♯ (thumb)', standard: true },
  { chord: 'D/F#', frets: '200232', fingers: '1--243', label: 'D/F♯ (fingers)' },
  { chord: 'D/A', frets: 'x00232', fingers: '---132', label: 'D/A', standard: true },
  { chord: 'D/C', frets: 'x30232', fingers: '-3-142', label: 'D/C', standard: true },
  { chord: 'Am/G', frets: '302210', fingers: '4-231-', label: 'Am/G', standard: true },
  { chord: 'Am/F#', frets: '202210', fingers: '4-231-', label: 'Am/F♯', standard: true },
  { chord: 'Am/E', frets: '002210', fingers: '--231-', label: 'Am/E', standard: true },
  { chord: 'Am/C', frets: 'x32210', fingers: '-4231-', label: 'Am/C', standard: true },
  { chord: 'Em/D', frets: 'xx0000', fingers: '------', label: 'Em/D', standard: true },
  { chord: 'Em/B', frets: 'x22000', fingers: '-12---', label: 'Em/B', standard: true },
  { chord: 'Em/G', frets: '322000', fingers: '312---', label: 'Em/G', standard: true },
  { chord: 'F/C', frets: 'x33211', fingers: '-34211', label: 'F/C', standard: true },
  { chord: 'F/A', frets: 'x03211', fingers: '--3211', label: 'F/A', standard: true },
  { chord: 'F/G', frets: '3x3211', fingers: '4-3211', label: 'F/G', standard: true },
  { chord: 'Fmaj7/C', frets: 'x33210', fingers: '-3421-', label: 'Fmaj7/C', standard: true },
  { chord: 'A/C#', frets: 'x42220', fingers: '-4123-', label: 'A/C♯', standard: true },
  { chord: 'A/E', frets: '002220', fingers: '--123-', label: 'A/E', standard: true },
  { chord: 'A/G', frets: '302220', fingers: '4-123-', label: 'A/G', standard: true },
  { chord: 'E/G#', frets: '4x2100', fingers: '4-21--', label: 'E/G♯', standard: true },
  { chord: 'E/B', frets: 'x22100', fingers: '-231--', label: 'E/B', standard: true },
  { chord: 'E/D', frets: 'xx0100', fingers: '---1--', label: 'E/D', standard: true },
  { chord: 'Dm/C', frets: 'x30231', fingers: '-3-241', label: 'Dm/C', standard: true },
  { chord: 'Dm/F', frets: '1x0231', fingers: 'T--231', label: 'Dm/F (thumb)', standard: true },
  { chord: 'Dm/A', frets: 'x00231', fingers: '---231', label: 'Dm/A', standard: true },
  { chord: 'Bm/A', frets: 'x0443x', fingers: '--342-', label: 'Bm/A', standard: true },
  { chord: 'Bb/D', frets: 'xx0331', fingers: '---341', label: 'B♭/D', standard: true },
];

/** A movable shape: frets relative to the root fret on `rootString`. */
export interface ShapeTemplate {
  shape: 'E' | 'A' | 'D' | 'C';
  quality: string;
  rootString: number;
  rel: (number | null)[];
  fingers: number[];
}

const n = null;

export const SHAPES: ShapeTemplate[] = [
  // E shape — root on the 6th string
  { shape: 'E', quality: 'maj', rootString: 0, rel: [0, 2, 2, 1, 0, 0], fingers: [1, 3, 4, 2, 1, 1] },
  { shape: 'E', quality: 'min', rootString: 0, rel: [0, 2, 2, 0, 0, 0], fingers: [1, 3, 4, 1, 1, 1] },
  { shape: 'E', quality: '7', rootString: 0, rel: [0, 2, 0, 1, 0, 0], fingers: [1, 3, 1, 2, 1, 1] },
  { shape: 'E', quality: 'm7', rootString: 0, rel: [0, 2, 0, 0, 0, 0], fingers: [1, 3, 1, 1, 1, 1] },
  { shape: 'E', quality: 'maj7', rootString: 0, rel: [0, n, 1, 1, 0, n], fingers: [1, 0, 3, 4, 2, 0] },
  { shape: 'E', quality: 'sus4', rootString: 0, rel: [0, 2, 2, 2, 0, 0], fingers: [1, 2, 3, 4, 1, 1] },
  { shape: 'E', quality: '7sus4', rootString: 0, rel: [0, 2, 0, 2, 0, 0], fingers: [1, 3, 1, 4, 1, 1] },
  { shape: 'E', quality: '6', rootString: 0, rel: [0, n, -1, 1, 0, n], fingers: [2, 0, 1, 4, 3, 0] },
  { shape: 'E', quality: '5', rootString: 0, rel: [0, 2, 2, n, n, n], fingers: [1, 3, 4, 0, 0, 0] },
  { shape: 'E', quality: 'm7b5', rootString: 0, rel: [0, n, 0, 0, -1, n], fingers: [2, 0, 3, 4, 1, 0] },
  { shape: 'E', quality: 'dim7', rootString: 0, rel: [0, n, -1, 0, -1, n], fingers: [2, 0, 1, 3, 1, 0] },
  { shape: 'E', quality: '13', rootString: 0, rel: [0, n, 0, 1, 2, n], fingers: [1, 0, 2, 3, 4, 0] },

  // A shape — root on the 5th string
  { shape: 'A', quality: 'maj', rootString: 1, rel: [n, 0, 2, 2, 2, 0], fingers: [0, 1, 2, 3, 4, 1] },
  { shape: 'A', quality: 'min', rootString: 1, rel: [n, 0, 2, 2, 1, 0], fingers: [0, 1, 3, 4, 2, 1] },
  { shape: 'A', quality: '7', rootString: 1, rel: [n, 0, 2, 0, 2, 0], fingers: [0, 1, 3, 1, 4, 1] },
  { shape: 'A', quality: 'm7', rootString: 1, rel: [n, 0, 2, 0, 1, 0], fingers: [0, 1, 3, 1, 2, 1] },
  { shape: 'A', quality: 'maj7', rootString: 1, rel: [n, 0, 2, 1, 2, 0], fingers: [0, 1, 3, 2, 4, 1] },
  { shape: 'A', quality: 'sus4', rootString: 1, rel: [n, 0, 2, 2, 3, 0], fingers: [0, 1, 2, 3, 4, 1] },
  { shape: 'A', quality: 'sus2', rootString: 1, rel: [n, 0, 2, 2, 0, 0], fingers: [0, 1, 3, 4, 1, 1] },
  { shape: 'A', quality: '7sus4', rootString: 1, rel: [n, 0, 2, 0, 3, 0], fingers: [0, 1, 3, 1, 4, 1] },
  { shape: 'A', quality: '6', rootString: 1, rel: [n, 0, 2, 2, 2, 2], fingers: [0, 1, 3, 3, 3, 3] },
  { shape: 'A', quality: 'dim', rootString: 1, rel: [n, 0, 1, 2, 1, n], fingers: [0, 1, 2, 4, 3, 0] },
  { shape: 'A', quality: 'dim7', rootString: 1, rel: [n, 0, 1, -1, 1, -1], fingers: [0, 2, 3, 1, 4, 1] },
  { shape: 'A', quality: 'm7b5', rootString: 1, rel: [n, 0, 1, 0, 1, n], fingers: [0, 1, 3, 2, 4, 0] },
  { shape: 'A', quality: 'aug', rootString: 1, rel: [n, 0, -1, -2, -2, n], fingers: [0, 4, 3, 1, 2, 0] },
  { shape: 'A', quality: '9', rootString: 1, rel: [n, 0, -1, 0, 0, 0], fingers: [0, 2, 1, 3, 3, 3] },
  { shape: 'A', quality: 'maj9', rootString: 1, rel: [n, 0, -1, 1, 0, n], fingers: [0, 2, 1, 4, 3, 0] },
  { shape: 'A', quality: 'm9', rootString: 1, rel: [n, 0, -2, 0, 0, n], fingers: [0, 2, 1, 3, 4, 0] },
  { shape: 'A', quality: '7b9', rootString: 1, rel: [n, 0, -1, 0, -1, n], fingers: [0, 3, 1, 4, 2, 0] },
  { shape: 'A', quality: '7#9', rootString: 1, rel: [n, 0, -1, 0, 1, n], fingers: [0, 2, 1, 3, 4, 0] },
  { shape: 'A', quality: '11', rootString: 1, rel: [n, 0, 0, 0, 0, 0], fingers: [0, 1, 1, 1, 1, 1] },
  { shape: 'A', quality: '9sus4', rootString: 1, rel: [n, 0, 0, 0, 0, 0], fingers: [0, 1, 1, 1, 1, 1] },
  { shape: 'A', quality: 'm11', rootString: 1, rel: [n, 0, 0, 0, 1, 0], fingers: [0, 1, 1, 1, 2, 1] },
  { shape: 'A', quality: 'mMaj7', rootString: 1, rel: [n, 0, 2, 1, 1, 0], fingers: [0, 1, 4, 2, 3, 1] },
  { shape: 'A', quality: '6/9', rootString: 1, rel: [n, 0, -1, -1, 0, 0], fingers: [0, 2, 1, 1, 3, 4] },
  { shape: 'A', quality: '5', rootString: 1, rel: [n, 0, 2, 2, n, n], fingers: [0, 1, 3, 4, 0, 0] },

  // D shape — root on the 4th string
  { shape: 'D', quality: 'maj', rootString: 2, rel: [n, n, 0, 2, 3, 2], fingers: [0, 0, 1, 2, 4, 3] },
  { shape: 'D', quality: 'min', rootString: 2, rel: [n, n, 0, 2, 3, 1], fingers: [0, 0, 1, 3, 4, 2] },
  { shape: 'D', quality: '7', rootString: 2, rel: [n, n, 0, 2, 1, 2], fingers: [0, 0, 1, 3, 2, 4] },
  { shape: 'D', quality: 'm7', rootString: 2, rel: [n, n, 0, 2, 1, 1], fingers: [0, 0, 1, 3, 2, 2] },
  { shape: 'D', quality: 'maj7', rootString: 2, rel: [n, n, 0, 2, 2, 2], fingers: [0, 0, 1, 3, 3, 3] },
  { shape: 'D', quality: 'sus4', rootString: 2, rel: [n, n, 0, 2, 3, 3], fingers: [0, 0, 1, 2, 3, 4] },
  { shape: 'D', quality: 'sus2', rootString: 2, rel: [n, n, 0, 2, 3, 0], fingers: [0, 0, 1, 3, 4, 1] },
  { shape: 'D', quality: '6', rootString: 2, rel: [n, n, 0, 2, 0, 2], fingers: [0, 0, 1, 3, 1, 4] },
  { shape: 'D', quality: 'm6', rootString: 2, rel: [n, n, 0, 2, 0, 1], fingers: [0, 0, 1, 3, 1, 2] },
  { shape: 'D', quality: 'dim7', rootString: 2, rel: [n, n, 0, 1, 0, 1], fingers: [0, 0, 1, 3, 2, 4] },
  { shape: 'D', quality: 'm7b5', rootString: 2, rel: [n, n, 0, 1, 1, 1], fingers: [0, 0, 1, 2, 2, 2] },
  { shape: 'D', quality: 'aug', rootString: 2, rel: [n, n, 0, 3, 3, 2], fingers: [0, 0, 1, 3, 4, 2] },
  { shape: 'D', quality: 'dim', rootString: 2, rel: [n, n, 0, 1, 3, 1], fingers: [0, 0, 1, 2, 4, 3] },
  { shape: 'D', quality: '7sus4', rootString: 2, rel: [n, n, 0, 2, 1, 3], fingers: [0, 0, 1, 3, 2, 4] },

  // C shape — root on the 5th string, hand reaching back towards the nut position
  { shape: 'C', quality: 'maj', rootString: 1, rel: [n, 0, -1, -3, -2, -3], fingers: [0, 4, 3, 1, 2, 1] },
  { shape: 'C', quality: 'maj7', rootString: 1, rel: [n, 0, -1, -3, -3, -3], fingers: [0, 3, 2, 1, 1, 1] },
  { shape: 'C', quality: 'add9', rootString: 1, rel: [n, 0, -1, -3, 0, -3], fingers: [0, 3, 2, 1, 4, 1] },
];
