import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  arrange, chordSequence, isOptionalChord, parseChord, parseChordPro, parseKey, pc, transposeChordProText, validateVoicing,
} from '@kinor/theory';
import {
  ARRANGEMENTS, ARTISTS, BOOK_FILES, CATEGORIES, SONGS, SearchIndex, bookCapo, capoChoices, normalize, parseBookFile,
  parseProgressionQuery, seedCatalog, skeleton, suggest,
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

  it('holds every song in Kumzitz Book 1, in book order, each with the book version', () => {
    expect(SONGS.length).toBe(105); // 106 pages of songs; Maskil Li'asaf is printed twice
    expect(SONGS[0]!.title).toBe('Acheinu');
    expect(SONGS.at(-1)!.title).toBe('Yehi Shalom');
    for (const s of SONGS) {
      const arrs = ARRANGEMENTS.filter((a) => a.songId === s.id);
      expect(arrs.length, s.slug).toBeGreaterThan(0);
      expect(s.catalogOnly).toBeFalsy();
      expect(s.rights.basis).toMatch(/Permission to publish has not been confirmed/);
    }
  });

  it('credits the book and never presents its charts as verified', () => {
    for (const a of ARRANGEMENTS) {
      expect(a.status, a.id).toBe('unverified');
      expect(a.source.type).toBe('book');
      expect(a.source.credit).toBe('Josh Davidovici · Kumzitz Book 1');
      expect(a.source.note, a.id).toMatch(/^Page \d+/);
    }
  });

  it('shows exactly the printed chords when played with the arrangement capo', () => {
    const shape = (sym: string) => {
      const c = parseChord(sym)!;
      return `${(pc(c.root) + 120) % 12}:${c.quality}:${c.bass ? pc(c.bass) : ''}:${isOptionalChord(sym)}`;
    };
    for (const f of BOOK_FILES) {
      const { meta, parts } = parseBookFile(f.file, f.text);
      const song = SONGS.find((s) => s.title === meta.title && ARRANGEMENTS.some((a) => a.songId === s.id && a.source.note?.startsWith(`Page ${meta.page}`)))!;
      expect(song, f.file).toBeDefined();
      const arrs = ARRANGEMENTS.filter((a) => a.songId === song.id);
      expect(arrs.map((a) => a.name)).toEqual(parts.map((p) => p.name));
      parts.forEach((part, i) => {
        const a = arrs[i]!;
        const back = transposeChordProText(a.chordpro, -a.capo, parseKey(a.key)!).text;
        const printed = [...part.shapes.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]!).filter((x) => parseChord(x));
        const shown = [...back.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]!).filter((x) => parseChord(x));
        expect(shown.map(shape), a.id).toEqual(printed.map(shape));
        // Lyrics and notes are untouched.
        expect(back.replace(/\[[^\]]*\]/g, ''), a.id).toBe(part.shapes.replace(/\[[^\]]*\]/g, ''));
      });
    }
  });

  it('reads the book’s key and capo lines', () => {
    const arr = (id: string) => ARRANGEMENTS.find((a) => a.id === id)!;
    // "Key: Cm, Capo: 3+" over chords in Am
    expect([arr('r-dov-ber').key, arr('r-dov-ber').capo]).toEqual(['Cm', 3]);
    expect([arr('r-dov-ber-higher-key').key, arr('r-dov-ber-higher-key').capo]).toEqual(['Gm', 3]);
    // "Key: Cm, Capo: 0-5": the capo inside the range that gives the printed key
    expect([arr('r-lev-tahor').key, arr('r-lev-tahor').capo]).toEqual(['Cm', 3]);
    // "Key: A, Capo: 2" over chords in G
    expect([arr('r-uvinei').key, arr('r-uvinei').capo]).toEqual(['A', 2]);
    // No capo line: the shapes as printed
    expect([arr('r-yedid-nefesh').key, arr('r-yedid-nefesh').capo]).toEqual(['Em', 0]);
    expect([arr('r-yedid-nefesh-higher-key').key, arr('r-yedid-nefesh-higher-key').capo]).toEqual(['Am', 0]);
    // A second version with its own capo
    expect([arr('r-tefila-leoni-lower-key').key, arr('r-tefila-leoni-lower-key').capo]).toEqual(['Cm', 3]);
    expect(bookCapo('2+', parseKey('F#m'), ['Em', 'Am', 'B7'].map((c) => parseChord(c)!))).toMatchObject({ capo: 2 });
    expect(capoChoices('0-2')).toEqual([0, 1, 2]);
    expect(capoChoices(undefined)).toEqual([0]);
  });

  it('keeps book-data.ts in step with the song files', () => {
    expect(() => execFileSync(process.execPath, [fileURLToPath(new URL('../../../scripts/build-book-data.mjs', import.meta.url)), '--check'])).not.toThrow();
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

  it('builds a catalogue with difficulty and progression facts', () => {
    const cat = seedCatalog();
    const hinei = cat.songs.find((s) => s.slug === 'hinei-onoichi')!;
    expect(hinei.key).toBe('Am');
    expect(hinei.chords).toEqual(['Am', 'Dm', 'G', 'F', 'C', 'Em']);
    expect(hinei.arrangementCount).toBe(2);
    expect(hinei.categories).toContain('more-versions');
    expect(hinei.firstLine).toBe('Hinei anochi sholei’ach lachem');
    expect(hinei.difficulty).toBeDefined();
    expect(cat.songs.find((s) => s.slug === 'acheinu--lev-tahor')!.artists.map((a) => a.name)).toEqual(['Lev Tahor']);
    expect(cat.songs.find((s) => s.slug === 'visein-banu')!.artists).toEqual([]); // "Unknown" in the book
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
  it('finds songs by title and transliteration variants', () => {
    expect(top('hinei onoichi')).toBe('hinei-onoichi');
    expect(top('hinei anochi')).toBe('hinei-onoichi');
    expect(top('tefilah leoni')).toBe('tefila-leoni');
    expect(top('neshama')).toBe('neshoma');
    expect(top('moshiach')).toBe('mashiach');
    expect(idx.search('acheinu').slice(0, 2).map((h) => h.song.slug).sort()).toEqual(['acheinu--abie-rotenberg', 'acheinu--lev-tahor']);
  });
  it('tolerates typos', () => {
    expect(top('vezakaini')).toBe('vezakeini');
    expect(top('berditchiver')).toBe('berditchever-niggun');
  });
  it('finds by artist and by lyrics', () => {
    expect(idx.search('carlebach').map((h) => h.song.slug)).toContain('nachamu--shlomo-carlebach');
    expect(idx.search('mbd').map((h) => h.song.slug)).toContain('shiru-lamelech');
    expect(top('oyfen veyg aheim')).toBe('tniyeleh');
  });
  it('searches chord progressions, also transposed', () => {
    expect(parseProgressionQuery('E Am Dm')).not.toBeNull();
    expect(parseProgressionQuery('am')).toBeNull();
    expect(idx.search('Em B7 Em').map((h) => h.song.slug)).toContain('tefila-leoni');
    expect(idx.search('Am E7 Am').map((h) => h.song.slug)).toContain('tefila-leoni');
  });
  it('filters by category, key and playability', () => {
    expect(idx.search('', { category: 'yiddish' }).map((h) => h.song.slug).sort()).toEqual(['far-dir', 'kiddish', 'letav-uvid', 'neshoma', 'tniyeleh']);
    expect(idx.search('', { category: 'niggunim' }).length).toBe(3);
    expect(idx.search('', { key: 'Am' }).every((h) => h.song.key === 'Am')).toBe(true);
    expect(idx.search('', { playableOnly: true }).every((h) => !h.song.catalogOnly)).toBe(true);
  });
  it('suggests songs, artists and categories while typing', () => {
    expect(suggest(idx, cat.artists, cat.categories, 'nesh').some((x) => x.kind === 'song' && x.slug === 'neshoma')).toBe(true);
    expect(suggest(idx, cat.artists, cat.categories, 'abie').some((x) => x.kind === 'artist' && x.slug === 'abie-rotenberg')).toBe(true);
    expect(suggest(idx, cat.artists, cat.categories, 'nigg').some((x) => x.kind === 'category' && x.slug === 'niggunim')).toBe(true);
  });
});
