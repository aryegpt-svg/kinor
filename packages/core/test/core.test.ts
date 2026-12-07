import { describe, expect, it } from 'vitest';
import { arrange, chordSequence, parseChord, parseChordPro, parseKey, validateVoicing, detectKeyFromSymbols, keyToString } from '@kinor/theory';
import {
  ARRANGEMENTS, ARTISTS, CATEGORIES, SONGS, SearchIndex, normalize, parseProgressionQuery, seedCatalog, skeleton, suggest,
} from '../src/index.js';

describe('seed catalogue integrity', () => {
  it('references valid artists and categories', () => {
    const artistIds = new Set(ARTISTS.map((a) => a.id));
    const cats = new Set(CATEGORIES.map((c) => c.slug));
    for (const s of SONGS) {
      for (const a of s.artistIds) expect(artistIds.has(a), `${s.slug} → ${a}`).toBe(true);
      for (const c of s.categories) expect(cats.has(c), `${s.slug} → ${c}`).toBe(true);
    }
    expect(new Set(SONGS.map((s) => s.slug)).size).toBe(SONGS.length);
    expect(new Set(SONGS.map((s) => s.id)).size).toBe(SONGS.length);
  });

  it('only public-domain songs carry arrangements; catalogue-only songs carry none', () => {
    const byId = new Map(SONGS.map((s) => [s.id, s]));
    for (const a of ARRANGEMENTS) {
      const song = byId.get(a.songId);
      expect(song, a.id).toBeDefined();
      expect(song!.catalogOnly).toBeFalsy();
      expect(song!.rights.lyrics).toBe('public-domain');
      // Editorial charts are never presented as verified.
      expect(a.status).toBe('unverified');
    }
    for (const s of SONGS.filter((x) => x.catalogOnly)) {
      expect(ARRANGEMENTS.some((a) => a.songId === s.id)).toBe(false);
      expect(s.rights.lyrics).toBe('not-displayed');
    }
  });

  it('every arrangement parses, every chord is valid and playable', () => {
    for (const a of ARRANGEMENTS) {
      const sheet = parseChordPro(a.chordpro);
      expect(sheet.sections.length, a.id).toBeGreaterThan(0);
      const seq = chordSequence(sheet);
      expect(seq.length, a.id).toBeGreaterThan(0);
      const key = parseKey(a.key);
      expect(key, `${a.id} key ${a.key}`).not.toBeNull();
      for (const sym of seq) expect(parseChord(sym), `${a.id}: ${sym}`).not.toBeNull();
      for (const level of ['original', 'intermediate', 'beginner'] as const) {
        const r = arrange(seq, key!, { level, authorCapo: a.capo });
        for (const d of r.chords.values()) expect(validateVoicing(d.voicing.frets, d.shape).ok).toBe(true);
      }
    }
  });

  it('declared keys agree with the chords (tonic detected from the progression)', () => {
    for (const a of ARRANGEMENTS) {
      const seq = chordSequence(parseChordPro(a.chordpro));
      const detected = detectKeyFromSymbols(seq);
      const declared = parseKey(a.key)!;
      // Dorian is declared explicitly; detection only knows major/minor/freygish.
      if (declared.mode === 'dorian') continue;
      expect(keyToString(detected), a.id).toBe(keyToString(declared));
    }
  });

  it('builds a catalogue with difficulty and progression facts', () => {
    const cat = seedCatalog();
    const hava = cat.songs.find((s) => s.slug === 'hava-nagila')!;
    expect(hava.catalogOnly).toBe(false);
    expect(hava.key).toBe('E freygish');
    expect(hava.chords).toEqual(['E', 'Dm', 'Am']);
    expect(hava.difficulty).toBe('Beginner');
    expect(hava.arrangementCount).toBe(2);
    const ribo = cat.songs.find((s) => s.slug === 'lemaan-achai')!;
    expect(ribo.catalogOnly).toBe(true);
    expect(ribo.chords).toBeUndefined();
    expect(ribo.lyricIndex).toBeUndefined();
  });
});

describe('search', () => {
  const cat = seedCatalog();
  const idx = new SearchIndex(cat.songs);
  const top = (q: string) => idx.search(q)[0]?.song.slug;

  it('normalises Hebrew and punctuation', () => {
    expect(normalize('שָׁלוֹם עֲלֵיכֶם')).toBe('שלומ עליכמ');
    expect(normalize("Lema'an  Achai!")).toBe('lema an achai');
  });
  it('maps Hebrew and transliterations to the same skeleton', () => {
    expect(skeleton('Shalom Aleichem')).toBe(skeleton('Sholom Alechem'));
    expect(skeleton('שלום עליכם')).toBe(skeleton('Shalom Aleichem'));
    expect(skeleton('Shabbos')).toBe(skeleton('Shabbat'));
    expect(skeleton('Chaverim')).toBe(skeleton('Haverim'));
  });
  it('finds songs by English, transliteration variants and Hebrew', () => {
    expect(top('hava nagila')).toBe('hava-nagila');
    expect(top('havah nagilah')).toBe('hava-nagila');
    expect(top('הבה נגילה')).toBe('hava-nagila');
    expect(top('sholom aleichem')).toBe('shalom-aleichem');
    expect(top('שלום עליכם')).toBe('shalom-aleichem');
    expect(top('shalom haverim')).toBe('shalom-chaverim');
    expect(top('למען אחי')).toBe('lemaan-achai');
    expect(top('tumbalalaika')).toBe('tumbalalaika');
  });
  it('tolerates typos', () => {
    expect(top('tumbalalika')).toBe('tumbalalaika');
    expect(top('scarbrough')).toBe('scarborough-fair');
  });
  it('finds by artist and by lyrics', () => {
    expect(idx.search('carlebach').map((h) => h.song.slug)).toContain('am-yisrael-chai');
    expect(idx.search('shwekey').length).toBeGreaterThan(0);
    expect(top('uru achim')).toBe('hava-nagila');
    expect(top('parsley sage')).toBe('scarborough-fair');
  });
  it('searches chord progressions, also transposed', () => {
    expect(parseProgressionQuery('E Am Dm')).not.toBeNull();
    expect(parseProgressionQuery('am')).toBeNull();
    expect(top('Dm Am E7 Am')).toBe('hevenu-shalom-aleichem');
    const hits = idx.search('F Bbm Ebm');
    expect(hits.map((h) => h.song.slug)).toContain('hava-nagila');
  });
  it('filters by category, key and playability', () => {
    expect(idx.search('', { category: 'yiddish' }).map((h) => h.song.slug)).toEqual(['tumbalalaika']);
    expect(idx.search('', { key: 'Am' }).every((h) => h.song.key === 'Am')).toBe(true);
    expect(idx.search('', { playableOnly: true }).every((h) => !h.song.catalogOnly)).toBe(true);
  });
  it('suggests songs, artists and categories while typing', () => {
    const s = suggest(idx, cat.artists, cat.categories, 'sha');
    expect(s.some((x) => x.kind === 'song' && x.slug === 'shalom-aleichem')).toBe(true);
    const a = suggest(idx, cat.artists, cat.categories, 'ishay');
    expect(a.some((x) => x.kind === 'artist' && x.slug === 'ishay-ribo')).toBe(true);
  });
});
