/**
 * The catalogue: every song in "Kumzitz Book 1" (Josh Davidovici).
 *
 * The book's pages were converted to ChordPro by scripts/import-book.py, with hand
 * corrections in scripts/book_fixes.py, and bundled into book-data.ts. This module turns
 * those files into songs and arrangements.
 *
 * What comes from the book and what is worked out here:
 *  - Titles, credited artists, lyrics, chord symbols and their positions, labels and the
 *    author's notes are the book's own.
 *  - The book prints chord SHAPES with a "Capo:" line that is sometimes a number ("3"),
 *    sometimes a range ("0-5", "2+"). The app stores concert pitch plus the capo, so a capo
 *    is chosen per song (see `bookCapo`) and the shapes are moved up by it. With that capo
 *    the app shows exactly the printed shapes.
 *  - Nothing here has been checked by a Kinor reviewer, so every arrangement is "unverified".
 */
import {
  type Chord, type Key, chordKeyFit, detectKey, keyToSymbol, parseChord, parseKey, pc, relativeMajorPc,
  transposeChordProText, transposeKey,
} from '@kinor/theory';
import type { Arrangement, Artist, Category, Rights, Song } from './types.js';
import { BOOK_FILES } from './book-data.js';

export const BOOK = {
  title: 'Kumzitz Book 1',
  author: 'Josh Davidovici',
  credit: 'Josh Davidovici · Kumzitz Book 1',
};

const SEED_DATE = '2026-12-01T00:00:00.000Z';

export interface BookMeta {
  file: string;
  title: string;
  artist: string;
  page: number;
  order: number;
  /** "Key:" line as printed, if any. */
  key?: string;
  /** "Capo:" line as printed, if any ("3", "0-5", "2+"). */
  capo?: string;
  /** Other header lines, e.g. "Original key: Dm (Capo 5)". */
  headers: string[];
  /** Capo set by hand where the header rule gets it wrong. */
  capoOverride?: number;
}

export interface BookPart {
  name: string;
  capo?: number;
  /** ChordPro body with the chords as printed (shapes). */
  shapes: string;
}

export function parseBookFile(file: string, text: string): { meta: BookMeta; parts: BookPart[] } {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const meta: BookMeta = { file, title: '', artist: '', page: 0, order: 0, headers: [] };
  let i = 0;
  for (; i < lines.length; i++) {
    const m = /^\{(\w+):\s*(.*?)\s*\}$/.exec(lines[i]!);
    if (!m) break;
    const [, k, v] = m as unknown as [string, string, string];
    if (k === 'title') meta.title = v;
    else if (k === 'artist') meta.artist = v;
    else if (k === 'x_book_page') meta.page = Number(v);
    else if (k === 'x_book_order') meta.order = Number(v);
    else if (k === 'key') meta.key = v;
    else if (k === 'x_book_capo') meta.capo = v;
    else if (k === 'x_book_header') meta.headers.push(v);
    else if (k === 'x_capo') meta.capoOverride = Number(v);
    else break;
  }
  const raw: { name?: string; capo?: number; lines: string[] }[] = [{ lines: [] }];
  for (const line of lines.slice(i)) {
    const name = /^\{x_arrangement:\s*(.+?)\s*\}$/.exec(line);
    if (name) { raw.push({ name: name[1]!, lines: [] }); continue; }
    const capo = /^\{x_arrangement_capo:\s*(\d+)\s*\}$/.exec(line);
    if (capo) { raw[raw.length - 1]!.capo = Number(capo[1]); continue; }
    raw[raw.length - 1]!.lines.push(line);
  }
  // Notes printed before the first named version apply to every version.
  const hasMusic = (ls: string[]) => ls.some((l) => l.trim() && !l.trim().startsWith('{'));
  let preamble: string[] = [];
  if (raw.length > 1 && !hasMusic(raw[0]!.lines)) preamble = raw.shift()!.lines;
  const trim = (s: string) => s.replace(/^\n+|\s+$/g, '');
  const parts = raw.map((p, n) => ({
    name: p.name ?? (n === 0 ? 'Book version' : `Version ${n + 1}`),
    capo: p.capo,
    shapes: trim([trim(preamble.join('\n')), trim(p.lines.join('\n'))].filter(Boolean).join('\n\n')) + '\n',
  }));
  return { meta, parts };
}

function chordsOf(chordpro: string): Chord[] {
  return [...chordpro.matchAll(/\[([^\]]+)\]/g)].map((m) => parseChord(m[1]!)).filter((c): c is Chord => !!c);
}

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** Share of chords that belong to the key (diatonic = 1, common borrowed = 0.5). */
function fit(key: Key, chords: Chord[]): number {
  return chords.length ? chords.reduce((n, c) => n + chordKeyFit(c, key), 0) / chords.length : 0;
}

/** Capos the book's "Capo:" line allows, lowest first: none → [0], "3" → [3], "0-5" → 0..5, "2+" → 2..9. */
export function capoChoices(spec: string | undefined): number[] {
  const s = spec?.trim() ?? '';
  if (!s) return [0];
  if (/^\d+$/.test(s)) return [Number(s)];
  const range = /^(\d+)\s*(?:\+|-\s*(\d+))$/.exec(s);
  if (!range) return [0];
  const lo = Number(range[1]);
  const hi = range[2] !== undefined ? Number(range[2]) : 9;
  return Array.from({ length: Math.max(1, hi - lo + 1) }, (_, i) => lo + i);
}

/**
 * The capo and the key of the printed shapes for the book's own version of a song.
 * The book's "Key:" line usually names the pitch the song sounds at with the capo, and
 * sometimes the key of the shapes themselves. Each reading the "Capo:" line allows is tried,
 * and the one whose key the printed chords fit best wins; if none fits as well as the key
 * worked out from the chords alone, the lowest capo is used with that key.
 */
export function bookCapo(spec: string | undefined, headerKey: Key | null, chords: Chord[]): { capo: number; shapeKey: Key } {
  const choices = capoChoices(spec);
  const detected = detectKey(chords);
  const fallback = { capo: choices[0]!, shapeKey: detected };
  if (!headerKey) return fallback;
  const options = [
    ...choices.map((capo) => ({ capo, shapeKey: transposeKey(headerKey, -capo) })),
    { capo: choices[0]!, shapeKey: headerKey },
  ];
  let best = options[0]!;
  for (const o of options) if (fit(o.shapeKey, chords) > fit(best.shapeKey, chords)) best = o;
  return fit(best.shapeKey, chords) >= fit(detected, chords) - 0.05 ? best : fallback;
}

/** Semitones from one version's chords to another's ("Higher key" = the same chords moved up). */
function shiftBetween(from: Chord[], to: Chord[]): number {
  const count = (cs: Chord[], t: number) => {
    const m = new Map<string, number>();
    for (const c of cs) {
      const k = `${mod12(pc(c.root) + t)}:${c.quality}`;
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  };
  const target = count(to, 0);
  let best = { t: 0, overlap: -1 };
  for (let t = 0; t < 12; t++) {
    let overlap = 0;
    for (const [k, n] of count(from, t)) overlap += Math.min(n, target.get(k) ?? 0);
    if (overlap > best.overlap) best = { t, overlap };
  }
  return best.t;
}

function slugify(s: string): string {
  return s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

/** How the book credits artists, mapped to one name per person or group. */
const ARTIST_NAMES: Record<string, string> = { 'Reb Shmuel Brazil': 'Shmuel Brazil' };
const ARTIST_ALIASES: Record<string, string[]> = {
  'MBD': ['Mordechai Ben David'],
  'Shmuel Brazil': ['Reb Shmuel Brazil'],
};

function artistNames(credit: string): string[] {
  if (!credit || /^unknown$/i.test(credit)) return [];
  return credit.split(/\s+\/\s+/).map((n) => ARTIST_NAMES[n.trim()] ?? n.trim()).filter(Boolean);
}

/** Read from the lyrics: songs not mainly in Hebrew or Aramaic, and the wordless niggun. */
const LANGUAGE: Record<string, Song['language']> = {
  'far-dir': 'yiddish', 'kiddish': 'yiddish', 'letav-uvid': 'yiddish', 'neshoma': 'yiddish', 'tniyeleh': 'yiddish',
  'dov-ber': 'english', 'berditchever-niggun': 'instrumental',
};

export const BOOK_RIGHTS: Rights = {
  lyrics: 'unknown',
  music: 'unknown',
  basis:
    'From Kumzitz Book 1 by Josh Davidovici, © Josh Davidovici. The words and melodies belong to their writers and publishers. ' +
    'Permission to publish has not been confirmed: get it before this catalogue is made public.',
};

export const BOOK_CATEGORIES: Category[] = [
  { slug: 'kumzitz', name: 'Kumzitz Book 1', nameHebrew: 'קומזיץ', description: 'Every song in Kumzitz Book 1 by Josh Davidovici, in book order.' },
  { slug: 'more-versions', name: 'More than one version', description: 'Songs the book gives in a second key or a second version.' },
  { slug: 'niggunim', name: 'Niggunim', nameHebrew: 'ניגונים', description: 'Songs the book calls a niggun.' },
  { slug: 'yiddish', name: 'Yiddish', nameHebrew: 'יידיש', description: 'Songs sung mainly in Yiddish.' },
];

export interface BookCatalog {
  categories: Category[];
  artists: Artist[];
  songs: Song[];
  arrangements: Arrangement[];
  /** Per song: book page, header and the capo used, for the content report and tests. */
  notes: { songId: string; page: number; header: string; capo: number; key: string; shapesKey: string }[];
}

export function buildBookCatalog(files = BOOK_FILES): BookCatalog {
  const parsed = files.map((f) => parseBookFile(f.file, f.text)).sort((a, b) => a.meta.order - b.meta.order);
  const titleCount = new Map<string, number>();
  for (const { meta } of parsed) titleCount.set(slugify(meta.title), (titleCount.get(slugify(meta.title)) ?? 0) + 1);

  const artists = new Map<string, Artist>();
  const songs: Song[] = [];
  const arrangements: Arrangement[] = [];
  const notes: BookCatalog['notes'] = [];

  for (const { meta, parts } of parsed) {
    const base = slugify(meta.title);
    const names = artistNames(meta.artist);
    const slug = titleCount.get(base)! > 1 ? `${base}--${slugify(names[0] ?? 'unknown')}` : base;
    const id = `s-${slug}`;
    const artistIds = names.map((name) => {
      const aid = `a-${slugify(name)}`;
      if (!artists.has(aid)) artists.set(aid, { id: aid, slug: slugify(name), name, aliases: ARTIST_ALIASES[name], categories: ['kumzitz'] });
      return aid;
    });
    const language = LANGUAGE[base] ?? 'hebrew';
    const categories = ['kumzitz'];
    if (parts.length > 1) categories.push('more-versions');
    if (/\bniggun\b/i.test(meta.title)) categories.push('niggunim');
    if (language === 'yiddish') categories.push('yiddish');
    songs.push({ id, slug, title: meta.title, altTitles: [], artistIds, categories, language, rights: BOOK_RIGHTS });

    const headerKey = meta.key ? parseKey(meta.key) : null;
    const printed = [meta.key && `Key: ${meta.key}`, meta.capo && `Capo: ${meta.capo}`, ...meta.headers].filter(Boolean).join(' · ');
    const mainChords = chordsOf(parts[0]!.shapes);
    const main = meta.capoOverride !== undefined
      ? { capo: meta.capoOverride, shapeKey: detectKey(mainChords) }
      : bookCapo(meta.capo, headerKey, mainChords);
    parts.forEach((part, n) => {
      // Other versions are mostly the same chords in another key: find how far they moved.
      const shapeKey = n === 0 ? main.shapeKey : transposeKey(main.shapeKey, shiftBetween(mainChords, chordsOf(part.shapes)));
      const capo = n === 0 ? main.capo : (part.capo ?? main.capo);
      const concert = transposeChordProText(part.shapes, capo, shapeKey);
      // Use the book's own key name (e.g. "Cm" rather than "E♭") when it names the same key.
      const key = headerKey && relativeMajorPc(headerKey) === relativeMajorPc(concert.key) ? headerKey : concert.key;
      arrangements.push({
        id: `r-${slug}${n ? `-${slugify(part.name)}` : ''}`,
        songId: id,
        name: part.name,
        key: keyToSymbol(key),
        capo,
        status: 'unverified',
        source: { type: 'book', credit: BOOK.credit, note: `Page ${meta.page}${printed ? ` · printed: ${printed}` : ''}` },
        lyricsAuthorised: true,
        chordpro: concert.text,
        createdAt: SEED_DATE,
        updatedAt: SEED_DATE,
      });
      notes.push({ songId: id, page: meta.page, header: printed, capo, key: keyToSymbol(key), shapesKey: keyToSymbol(shapeKey) });
    });
  }
  return { categories: BOOK_CATEGORIES, artists: [...artists.values()].sort((a, b) => a.name.localeCompare(b.name)), songs, arrangements, notes };
}
