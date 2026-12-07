import { describe, expect, it } from 'vitest';
import {
  CURATED, QUALITIES, SHAPES, arrange, chordNotes, chordPitchClasses, chordToString, chordsOverLyricsToChordPro,
  conventionalKey, detectKeyFromSymbols, diagramBaseFret, getVoicings, keyToString, keysForMode, noteToString,
  parseChord, parseChordPro, parseFrets, parseKey, parseNote, pc, romanNumeral, standardVoicing,
  stripLyrics, transposeChord, transposeChordInKey, validateVoicing, voicingDifficulty, distinctChords,
  chordSequence, isChordLine, parseSectionHeader, LETTERS, voicingRoles, assignFingers, mod,
} from '../src/index.js';

const C = (s: string) => {
  const c = parseChord(s);
  if (!c) throw new Error(`cannot parse ${s}`);
  return c;
};
const K = (s: string) => {
  const k = parseKey(s);
  if (!k) throw new Error(`cannot parse key ${s}`);
  return k;
};
const S = (c: ReturnType<typeof C>) => chordToString(c);

describe('notes', () => {
  it('parses and spells notes', () => {
    expect(pc(parseNote('C')!)).toBe(0);
    expect(pc(parseNote('F#')!)).toBe(6);
    expect(pc(parseNote('Gb')!)).toBe(6);
    expect(pc(parseNote('B♭')!)).toBe(10);
    expect(pc(parseNote('Cb')!)).toBe(11);
    expect(pc(parseNote('E#')!)).toBe(5);
    expect(parseNote('H')).toBeNull();
    expect(noteToString(parseNote('Bb')!, { unicode: true })).toBe('B♭');
  });
});

describe('chord parsing', () => {
  const cases: [string, string][] = [
    ['C', 'C'], ['Cm', 'Cm'], ['Cmin', 'Cm'], ['C-', 'Cm'], ['F#m7', 'F#m7'], ['Bbmaj7', 'Bbmaj7'],
    ['BbM7', 'Bbmaj7'], ['CΔ7', 'Cmaj7'], ['Dsus', 'Dsus4'], ['Dsus2', 'Dsus2'], ['Asus4', 'Asus4'],
    ['Cadd9', 'Cadd9'], ['Cadd2', 'Cadd9'], ['Em(add9)', 'Emadd9'], ['Bdim', 'Bdim'], ['B°', 'Bdim'],
    ['G#dim7', 'G#dim7'], ['Caug', 'Caug'], ['C+', 'Caug'], ['Am7b5', 'Am7b5'], ['Bø', 'Bm7b5'],
    ['G/B', 'G/B'], ['D/F#', 'D/F#'], ['C6/9', 'C6/9'], ['C69', 'C6/9'], ['E7#9', 'E7#9'], ['A7b9', 'A7b9'],
    ['G13', 'G13'], ['Dm11', 'Dm11'], ['Fmaj9', 'Fmaj9'], ['E5', 'E5'], ['A7sus4', 'A7sus4'],
    ['Ebadd9/G', 'Ebadd9/G'], ['Cm(maj7)', 'Cm(maj7)'], ['F♯m', 'F#m'], ['B♭7', 'Bb7'], ['Am/G', 'Am/G'],
  ];
  for (const [input, out] of cases) {
    it(`parses ${input}`, () => expect(S(C(input))).toBe(out));
  }
  it('rejects non-chords', () => {
    for (const s of ['', 'Hello', 'Chorus', 'Verse', 'x2', 'H7', 'Cfoo', 'N.C.']) expect(parseChord(s)).toBeNull();
  });
  it('does not treat 6/9 as a slash chord', () => {
    expect(C('C6/9').bass).toBeUndefined();
  });
  it('spells chord tones correctly', () => {
    expect(chordNotes(C('C7')).map((n) => noteToString(n))).toEqual(['C', 'E', 'G', 'Bb']);
    expect(chordNotes(C('F#m7b5')).map((n) => noteToString(n))).toEqual(['F#', 'A', 'C', 'E']);
    expect(chordNotes(C('Ebmaj7')).map((n) => noteToString(n))).toEqual(['Eb', 'G', 'Bb', 'D']);
    expect(chordNotes(C('Bdim7')).map((n) => noteToString(n))).toEqual(['B', 'D', 'F', 'Ab']);
    expect(chordNotes(C('Gaug')).map((n) => noteToString(n))).toEqual(['G', 'B', 'D#']);
  });
});

describe('keys', () => {
  it('parses keys including freygish', () => {
    expect(keyToString(K('Bb'))).toBe('Bb');
    expect(keyToString(K('F#m'))).toBe('F#m');
    expect(keyToString(K('E freygish'))).toBe('E freygish');
    expect(K('A dorian').mode).toBe('dorian');
  });
  it('spells the twelve keys conventionally', () => {
    expect(keysForMode('major').map((k) => keyToString(k))).toEqual(['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']);
    expect(keysForMode('minor').map((k) => keyToString(k))).toEqual(['Cm', 'C#m', 'Dm', 'D#m', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm']);
    expect(keyToString(conventionalKey(5, 'freygish'))).toBe('F freygish');
    expect(keyToString(conventionalKey(9, 'freygish'))).toBe('A freygish');
  });
});

describe('transposition', () => {
  it('moves a whole song from G to A (+2)', () => {
    const song = ['G', 'Em', 'C', 'D7', 'Am7', 'Dsus4', 'G/B', 'Cadd9', 'Bm', 'E7', 'F#dim7', 'Gmaj7'];
    const out = song.map((s) => S(transposeChord(C(s), 2, K('G'))));
    expect(out).toEqual(['A', 'F#m', 'D', 'E7', 'Bm7', 'Esus4', 'A/C#', 'Dadd9', 'C#m', 'F#7', 'G#dim7', 'Amaj7']);
  });
  it('uses flats in flat keys and keeps diatonic spelling', () => {
    // C major → Eb major
    const ctx = { from: K('C'), to: K('Eb') };
    expect(['C', 'F', 'G7', 'Am', 'Bb', 'E7', 'D/F#'].map((s) => S(transposeChordInKey(C(s), ctx)))).toEqual(
      ['Eb', 'Ab', 'Bb7', 'Cm', 'Db', 'G7', 'F/A'],
    );
  });
  it('transposes freygish songs', () => {
    const out = ['E', 'Am', 'Dm', 'F', 'G'].map((s) => S(transposeChord(C(s), 1, K('E freygish'))));
    expect(out).toEqual(['F', 'Bbm', 'Ebm', 'Gb', 'Ab']);
  });
  it('round-trips every chord quality through all 12 keys', () => {
    const roots = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
    for (const q of QUALITIES) {
      for (const r of roots) {
        const chord = C(r + q.symbol);
        for (let t = -6; t <= 6; t++) {
          const key = K('C');
          const up = transposeChord(chord, t, key);
          expect(mod(pc(up.root) - pc(chord.root), 12)).toBe(mod(t, 12));
          expect(up.quality).toBe(chord.quality);
          const back = transposeChord(up, -t, conventionalKey(mod(t, 12), 'major'));
          expect(pc(back.root)).toBe(pc(chord.root));
        }
      }
    }
  });
  it('transposes slash bass notes with the chord', () => {
    expect(S(transposeChord(C('G/B'), 2, K('G')))).toBe('A/C#');
    expect(S(transposeChord(C('Am/G'), -2, K('Am')))).toBe('Gm/F');
    expect(S(transposeChord(C('D/F#'), 5, K('D')))).toBe('G/B');
  });
  it('never produces double accidentals', () => {
    for (const k of keysForMode('major')) {
      for (const r of LETTERS) {
        for (let t = 0; t < 12; t++) {
          const out = transposeChord(C(r), t, k);
          expect(Math.abs(out.root.acc)).toBeLessThanOrEqual(1);
        }
      }
    }
  });
});

describe('voicings', () => {
  it('every curated voicing spells its chord', () => {
    for (const v of CURATED) {
      const chord = C(v.chord);
      const frets = parseFrets(v.frets);
      expect(frets, v.frets).not.toBeNull();
      const res = validateVoicing(frets!, chord);
      expect(res.problems, `${v.chord} ${v.frets}`).toEqual([]);
      expect(v.fingers.length, `${v.chord} fingers`).toBe(6);
    }
  });
  it('every movable shape is valid on every root', () => {
    for (const s of SHAPES) {
      for (let root = 0; root < 12; root++) {
        const chord = { root: { letter: 'C' as const, acc: root }, quality: s.quality };
        const vs = getVoicings({ ...chord, root: conventionalKey(root, 'major').tonic });
        expect(vs.length, `${root} ${s.quality}`).toBeGreaterThan(0);
      }
    }
  });
  it('every chord type on every root has a valid standard voicing', () => {
    for (const q of QUALITIES) {
      for (let r = 0; r < 12; r++) {
        const chord = { root: conventionalKey(r, 'major').tonic, quality: q.id };
        const vs = getVoicings(chord);
        expect(vs.length, chordToString(chord)).toBeGreaterThan(0);
        expect(vs.filter((v) => v.standard).length).toBe(1);
        for (const v of vs) {
          expect(validateVoicing(v.frets, chord).ok).toBe(true);
          expect(v.difficulty).toBeGreaterThanOrEqual(1);
          expect(v.difficulty).toBeLessThanOrEqual(5);
          const fingersUsed = v.fingers.filter((f) => f > 0 && f <= 4);
          expect(new Set(fingersUsed).size).toBeLessThanOrEqual(4);
          for (let s = 0; s < 6; s++) {
            if (v.frets[s] === null || v.frets[s] === 0) expect(v.fingers[s]).toBe(0);
            else expect(v.fingers[s]).toBeGreaterThan(0);
          }
        }
      }
    }
  });
  it('slash chords put the bass note lowest', () => {
    for (const s of ['D/F#', 'G/B', 'C/E', 'Am/G', 'F/C', 'A/C#', 'Bb/F', 'Eb/G', 'F#m/E', 'Cmaj7/G']) {
      const chord = C(s);
      const vs = getVoicings(chord);
      expect(vs.length, s).toBeGreaterThan(0);
      for (const v of vs) expect(validateVoicing(v.frets, chord).ok).toBe(true);
    }
  });
  it('rates difficulty sensibly', () => {
    const d = (chord: string, frets: string) => {
      const v = getVoicings(C(chord)).find((x) => x.frets.join() === parseFrets(frets)!.join());
      expect(v, `${chord} ${frets}`).toBeDefined();
      return v!.difficulty;
    };
    expect(d('Em', '022000')).toBeLessThan(d('C', 'x32010'));
    expect(d('C', 'x32010')).toBeLessThan(d('F', 'xx3211'));
    expect(d('F', 'xx3211')).toBeLessThan(d('F', '133211'));
    expect(d('F', '133211')).toBeGreaterThanOrEqual(3.6);
    expect(d('Bm', 'x24432')).toBeGreaterThanOrEqual(3.6);
    expect(d('Fmaj7', 'xx3210')).toBeLessThan(d('F', 'xx3211'));
  });
  it('gives F and Bm barre and easier alternatives', () => {
    const roles = voicingRoles(C('F'));
    expect(roles.some((r) => r.role === 'barre')).toBe(true);
    expect(roles.some((r) => r.voicing.barre !== 'full')).toBe(true);
    expect(standardVoicing(C('F'))!.barre).toBe('full');
    const bm = getVoicings(C('Bm'));
    expect(bm.some((v) => v.barre === 'full')).toBe(true);
    expect(bm.some((v) => v.barre === 'none')).toBe(true);
  });
  it('computes the diagram start fret', () => {
    expect(diagramBaseFret(parseFrets('x32010')!)).toBe(1);
    expect(diagramBaseFret(parseFrets('x57765')!)).toBe(5);
    expect(diagramBaseFret(parseFrets('133211')!)).toBe(1);
  });
  it('assigns fingers with a barre when needed', () => {
    const a = assignFingers(parseFrets('355433')!);
    expect(a).not.toBeNull();
    expect(a!.barres[0]).toMatchObject({ fret: 3, from: 0, to: 5, finger: 1 });
    expect(assignFingers(parseFrets('1x1x9x')!)).toBeNull();
  });
});

describe('capo engine', () => {
  const song = (s: string) => s.split(/\s+/);
  it('keeps shapes + capo = sounding for every chord', () => {
    const seq = song('Bb Gm Eb F Bb/D Cm7 F7sus4 F7 Bb');
    for (let capo = 0; capo <= 12; capo++) {
      const r = arrange(seq, K('Bb'), { capo, level: 'original' });
      for (const d of r.chords.values()) {
        expect(mod(pc(d.shape.root) + capo, 12)).toBe(pc(d.sounding.root));
        if (d.shape.bass) expect(mod(pc(d.shape.bass) + capo, 12)).toBe(pc(d.sounding.bass!));
        expect(d.shape.quality).toBe(d.sounding.quality);
        expect(validateVoicing(d.voicing.frets, d.shape).ok).toBe(true);
      }
      expect(r.capo).toBe(capo);
      expect(mod(pc(r.shapeKey.tonic) + capo, 12)).toBe(pc(r.soundingKey.tonic));
    }
  });
  it('recommends capo 3 with G shapes for a song in Bb', () => {
    const r = arrange(song('Bb Eb F Gm Bb Eb F7 Bb'), K('Bb'), { level: 'beginner' });
    expect(r.capo).toBe(3);
    expect(keyToString(r.shapeKey)).toBe('G');
    expect(keyToString(r.soundingKey)).toBe('Bb');
    expect(r.stats.current.barreChords).toBe(0);
    expect(r.capoOptions.some((o) => o.capo === 0)).toBe(true);
    expect(r.capoOptions[0].recommended).toBe(true);
  });
  it('recommends an easy capo for a song in B major', () => {
    const r = arrange(song('B E F# G#m B E F# B'), K('B'), { level: 'beginner' });
    expect([2, 4]).toContain(r.capo);
    expect(r.stats.current.barreChords).toBe(0);
  });
  it('handles freygish: F freygish → capo 1, E shapes', () => {
    const r = arrange(song('F Bbm F Ebm F Bbm F'), K('F freygish'), { level: 'beginner' });
    expect(r.capo).toBe(1);
    expect(r.order.map((s) => S(r.chords.get(s)!.shape))).toEqual(['E', 'Am', 'Dm']);
  });
  it('respects a manual capo override', () => {
    const r = arrange(song('G C D Em'), K('G'), { level: 'beginner', capo: 5 });
    expect(r.capo).toBe(5);
    expect(r.capoAuto).toBe(false);
    expect(keyToString(r.shapeKey)).toBe('D');
  });
  it('uses the author capo for the original level', () => {
    const r = arrange(song('A D E A'), K('A'), { level: 'original', authorCapo: 2 });
    expect(r.capo).toBe(2);
    expect(r.order.map((s) => S(r.chords.get(s)!.shape))).toEqual(['G', 'C', 'D']);
  });
  it('transposes and capos together without inconsistency', () => {
    const r = arrange(song('G Em C D'), K('G'), { level: 'original', transpose: 3, capo: 3 });
    expect(keyToString(r.soundingKey)).toBe('Bb');
    expect(r.order.map((s) => S(r.chords.get(s)!.sounding))).toEqual(['Bb', 'Gm', 'Eb', 'F']);
    expect(r.order.map((s) => S(r.chords.get(s)!.shape))).toEqual(['G', 'Em', 'C', 'D']);
  });
});

describe('make it easier', () => {
  const progressions = ['I IV V I', 'I vi IV V', 'vi IV I V', 'I V vi iii IV I IV V'];
  const degreeToChord = (deg: string, keyPc: number) => {
    const map: Record<string, [number, string]> = { I: [0, ''], ii: [2, 'm'], iii: [4, 'm'], IV: [5, ''], V: [7, ''], vi: [9, 'm'] };
    const [semi, q] = map[deg];
    const key = conventionalKey(keyPc, 'major');
    const root = transposeChord(C('C'), semi, K('C'));
    return chordToString(transposeChordInKey({ ...root, quality: q === 'm' ? 'min' : 'maj' }, { from: K('C'), to: key }));
  };
  it('beginner level removes every full barre in all 12 major keys', () => {
    for (let k = 0; k < 12; k++) {
      for (const prog of progressions) {
        const seq = prog.split(' ').map((d) => degreeToChord(d, k));
        const r = arrange(seq, conventionalKey(k, 'major'), { level: 'beginner' });
        const full = [...r.chords.values()].filter((d) => d.voicing.barre === 'full');
        expect(full.map((d) => S(d.shape)), `${keyToString(conventionalKey(k, 'major'))}: ${seq.join(' ')}`).toEqual([]);
        // Harmony is preserved: the sounding chords still contain the original root.
        for (const d of r.chords.values()) {
          const original = transposeChordInKey(C(d.source), { from: r.originalKey, to: r.soundingKey });
          expect(chordPitchClasses(d.sounding)).toContain(pc(original.root));
        }
      }
    }
  });
  it('substitutions always share at least two notes with the original chord', () => {
    const seq = 'Am Dm6 E7b9 Am/G Fmaj9 Bm7b5 E7 G#dim7 Am C+ F/A Esus4 E'.split(' ');
    const r = arrange(seq, K('Am'), { level: 'beginner' });
    for (const d of r.chords.values()) {
      if (!d.substitution) continue;
      const from = new Set(chordPitchClasses(d.substitution.from));
      const shared = chordPitchClasses(d.shape).filter((p) => from.has(p)).length;
      expect(shared, `${S(d.substitution.from)} → ${S(d.shape)}`).toBeGreaterThanOrEqual(2);
    }
    expect(r.explanation.length).toBeGreaterThan(0);
  });
  it('original level never substitutes', () => {
    const r = arrange('F Bb C Dm Gm7 C7sus4 C7'.split(' '), K('F'), { level: 'original' });
    for (const d of r.chords.values()) {
      expect(d.substitution).toBeUndefined();
      expect(S(d.shape)).toBe(d.source);
      expect(d.voicing.standard).toBe(true);
    }
  });
  it('intermediate keeps chord identities but reduces extensions', () => {
    const r = arrange('C Am7 Dm9 G13 Cmaj7'.split(' '), K('C'), { level: 'intermediate', capo: 0 });
    expect(S(r.chords.get('Dm9')!.shape)).toBe('Dm7');
    // G13 has an easy open voicing (3x3000-style), so keeping it is fine; otherwise it must reduce to G7.
    const g = r.chords.get('G13')!;
    expect(['G13', 'G7']).toContain(S(g.shape));
    expect(g.voicing.difficulty).toBeLessThanOrEqual(2.5);
    expect(S(r.chords.get('Am7')!.shape)).toBe('Am7');
  });
  it('explains what changed', () => {
    const r = arrange('F Bb C Dm'.split(' '), K('F'), { level: 'beginner' });
    expect(r.summary).toMatch(/barre/);
    const orig = arrange('F Bb C Dm'.split(' '), K('F'), { level: 'original' });
    expect(orig.stats.original.barreChords).toBeGreaterThanOrEqual(2);
  });
  it('applies personal voicing preferences', () => {
    const prefs = { [`5:maj`]: '1,x,3,2,1,1' };
    const r = arrange('C F G'.split(' '), K('C'), { level: 'beginner', capo: 0, preferences: prefs });
    expect(r.chords.get('F')!.voicing.frets.join(',')).toBe('1,,3,2,1,1');
    expect(r.chords.get('F')!.pinned).toBe(true);
  });
});

describe('analysis', () => {
  it('detects common keys', () => {
    expect(keyToString(detectKeyFromSymbols('G C D G Em C D G'.split(' ')))).toBe('G');
    expect(keyToString(detectKeyFromSymbols('Am Dm E7 Am F E Am'.split(' ')))).toBe('Am');
    expect(keyToString(detectKeyFromSymbols('E Am Dm E Am E'.split(' ')))).toBe('E freygish');
  });
  it('writes Roman numerals', () => {
    expect(romanNumeral(C('D7'), K('G'))).toBe('V7');
    expect(romanNumeral(C('Em'), K('G'))).toBe('vi');
    expect(romanNumeral(C('F'), K('G'))).toBe('♭VII');
    expect(romanNumeral(C('F#dim'), K('G'))).toBe('vii°');
    expect(romanNumeral(C('G/B'), K('G'))).toBe('I/3');
  });
});

describe('chord sheets', () => {
  const src = `{title: Test}
{key: Am}
{start_of_verse: Verse 1}
[Am]Shteyt a bokher, un er [E7]trakht
[E7]Trakht un trakht a gantse [Am]nakht
{end_of_verse}

{start_of_chorus}
[Am]Tumbala, tumbala
{end_of_chorus}

{chorus}

Bridge:
[Dm] [Am] | [E7] [Am]
`;
  it('parses sections, lines and chords', () => {
    const sheet = parseChordPro(src);
    expect(sheet.meta.title).toBe('Test');
    expect(sheet.sections.map((s) => s.type)).toEqual(['verse', 'chorus', 'chorus', 'bridge']);
    expect(sheet.sections[2].isRepeat).toBe(true);
    expect(sheet.sections[3].lines[0].kind).toBe('chords');
    const first = sheet.sections[0].lines[0];
    expect(first.segments[0]).toEqual({ chord: 'Am', lyric: 'Shteyt a bokher, un er ' });
    expect(distinctChords(sheet)).toEqual(['Am', 'E7', 'Dm']);
    expect(chordSequence(sheet).length).toBe(10);
  });
  it('strips lyrics but keeps chords', () => {
    const s = stripLyrics(parseChordPro(src));
    for (const sec of s.sections) for (const l of sec.lines) for (const seg of l.segments) expect(seg.lyric).toBe('');
    expect(distinctChords(s)).toEqual(['Am', 'E7', 'Dm']);
  });
  it('converts chords-over-lyrics text', () => {
    const text = `Verse 1:
G       C         G
Amazing grace how sweet the sound

Chorus
D7   G
Hello`;
    const cp = chordsOverLyricsToChordPro(text);
    expect(cp).toContain('{start_of_verse: Verse 1}');
    expect(cp).toContain('[G]Amazing [C]grace how [G]sweet the sound');
    expect(cp).toContain('[D7]Hello[G]');
  });
  it('recognises chord lines and section headers', () => {
    expect(isChordLine('Am   G   C  D7 |')).toBe(true);
    expect(isChordLine('Am I the only one')).toBe(false);
    expect(parseSectionHeader('[Chorus]')).toMatchObject({ type: 'chorus' });
    expect(parseSectionHeader('Verse 2:')).toMatchObject({ type: 'verse', label: 'Verse 2' });
    expect(parseSectionHeader('[Am]')).toBeNull();
    expect(parseSectionHeader('Hava nagila')).toBeNull();
  });
  it('difficulty breakdown is explainable', () => {
    const d = voicingDifficulty({ frets: parseFrets('133211')!, fingers: [1, 3, 4, 2, 1, 1], barres: [{ fret: 1, from: 0, to: 5, finger: 1 }] });
    expect(d.barre).toBe('full');
    expect(d.notes).toContain('full barre');
  });
});
