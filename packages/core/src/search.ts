/**
 * Search: Hebrew + transliteration aware, typo tolerant, with chord-progression search.
 *
 * Jewish song titles are spelled many ways ("Shabbos/Shabbat", "Chaverim/Haverim",
 * "Shwekey/Shvekey", "עם ישראל חי/Am Yisrael Chai"). We index a phonetic
 * consonant "skeleton" for every name that both Latin and Hebrew text map onto,
 * plus normal text and trigrams for typos.
 */
import {
  type Chord, chordToString, dedupeConsecutive, parseChord, pc, progressionFingerprint, triadType, mod,
} from '@kinor/theory';
import type { Artist, Category, SongSummary } from './types.js';

const NIQQUD = /[֑-ׇ]/g;
const FINALS: Record<string, string> = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };

/** Lowercase, strip accents/niqqud/punctuation, normalise Hebrew final letters. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(NIQQUD, '')
    .replace(/[ךםןףץ]/g, (c) => FINALS[c])
    .toLowerCase()
    .replace(/[’'`"״׳־\-–—_.,!?;:()[\]{}/\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const HEB_TO_LATIN: Record<string, string> = {
  'א': '', 'ב': 'v', 'ג': 'g', 'ד': 'd', 'ה': 'h', 'ו': '', 'ז': 'z', 'ח': 'h', 'ט': 't', 'י': '',
  'כ': 'h', 'ל': 'l', 'מ': 'm', 'נ': 'n', 'ס': 's', 'ע': '', 'פ': 'f', 'צ': 'z', 'ק': 'k', 'ר': 'r',
  'ש': 's', 'ת': 't',
};

function hebrewWordSkeleton(word: string): string {
  let out = '';
  const chars = [...word];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (i === 0 && c === 'כ') { out += 'k'; continue; }
    if (i === 0 && (c === 'ו') && chars[1] !== 'ו') { out += 'v'; continue; }
    if (c === 'ו' && chars[i + 1] === 'ו') { out += 'v'; i++; continue; }
    out += HEB_TO_LATIN[c] ?? '';
  }
  return out;
}

function latinWordSkeleton(word: string): string {
  let w = word.toLowerCase();
  // Ashkenazi tav: final "-os" ↔ "-ot" (Shabbos/Shabbat, Avos/Avot)
  w = w.replace(/os$/, 'ot');
  w = w
    .replace(/sch/g, 's')
    .replace(/ch|kh/g, 'h')
    .replace(/sh/g, 's')
    .replace(/tz|ts/g, 'z')
    .replace(/ph/g, 'f')
    .replace(/th/g, 't')
    .replace(/ck|q|c/g, 'k')
    .replace(/w/g, 'v')
    .replace(/b/g, 'v')
    .replace(/p/g, 'f')
    .replace(/x/g, 'ks')
    .replace(/j/g, 'y');
  // Drop vowels (and y used as a vowel / yud).
  w = w.replace(/[aeiouy]/g, '');
  return w.replace(/(.)\1+/g, '$1');
}

/** Phonetic consonant skeleton, shared by Hebrew and Latin spellings. */
export function skeleton(s: string): string {
  return normalize(s)
    .split(' ')
    .filter(Boolean)
    .map((w) => (/[֐-׿]/.test(w) ? hebrewWordSkeleton(w).replace(/(.)\1+/g, '$1') : latinWordSkeleton(w)))
    .filter(Boolean)
    .join(' ');
}

function trigrams(s: string): Set<string> {
  const t = `  ${s} `;
  const out = new Set<string>();
  for (let i = 0; i < t.length - 2; i++) out.add(t.slice(i, i + 3));
  return out;
}

export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  const ta = trigrams(a);
  const tb = trigrams(b);
  let inter = 0;
  for (const x of ta) if (tb.has(x)) inter++;
  return (2 * inter) / (ta.size + tb.size);
}

export interface SearchFilters {
  category?: string;
  key?: string;
  difficulty?: SongSummary['difficulty'];
  language?: SongSummary['language'];
  playableOnly?: boolean;
  artistId?: string;
}

export interface SearchHit {
  song: SongSummary;
  score: number;
  /** Why it matched, for highlighting: "title", "artist", "lyrics", "chords", "progression". */
  matched: string;
}

interface IndexedSong {
  song: SongSummary;
  names: string[];
  namesNorm: string[];
  namesSkel: string[];
  artistNorm: string[];
  artistSkel: string[];
  lyric: string;
  chords: Chord[];
  fingerprint: string;
}

export class SearchIndex {
  private items: IndexedSong[];

  constructor(songs: SongSummary[]) {
    this.items = songs.map((song) => {
      const names = [song.title, ...(song.titleHebrew ? [song.titleHebrew] : []), ...song.altTitles];
      const artistNames = song.artists.flatMap((a) => [a.name, ...(a.nameHebrew ? [a.nameHebrew] : [])]);
      const chords = (song.progression ?? []).map((c) => parseChord(c)).filter((c): c is Chord => !!c);
      return {
        song,
        names,
        namesNorm: names.map(normalize),
        namesSkel: names.map(skeleton),
        artistNorm: artistNames.map(normalize),
        artistSkel: artistNames.map(skeleton),
        lyric: song.lyricIndex ?? '',
        chords,
        fingerprint: '|' + progressionFingerprint(chords).join('|') + '|',
      };
    });
  }

  search(query: string, filters: SearchFilters = {}, limit = 50): SearchHit[] {
    const q = query.trim();
    const pool = this.items.filter((it) => passes(it.song, filters));
    if (!q) {
      return pool
        .map((it) => ({ song: it.song, score: it.song.catalogOnly ? 0 : 1, matched: '' }))
        .sort((a, b) => b.score - a.score || a.song.title.localeCompare(b.song.title))
        .slice(0, limit);
    }

    const progression = parseProgressionQuery(q);
    const hits: SearchHit[] = [];
    const qn = normalize(q);
    const qs = skeleton(q);
    const qTokens = qn.split(' ').filter(Boolean);

    for (const it of pool) {
      let score = 0;
      let matched = '';
      const bump = (s: number, why: string) => { if (s > score) { score = s; matched = why; } };

      if (progression) {
        const s = progressionScore(it, progression);
        if (s > 0) bump(s, 'progression');
      }
      for (let i = 0; i < it.names.length; i++) {
        const n = it.namesNorm[i];
        if (n === qn) bump(100, 'title');
        else if (n.startsWith(qn)) bump(85, 'title');
        else if ((' ' + n).includes(' ' + qn)) bump(70, 'title');
        else if (n.includes(qn) && qn.length >= 3) bump(55, 'title');
        const sk = it.namesSkel[i];
        if (qs.length >= 2 && sk) {
          if (sk === qs) bump(80, 'title');
          else if (sk.startsWith(qs)) bump(65, 'title');
          else if ((' ' + sk).includes(' ' + qs)) bump(50, 'title');
        }
        if (qn.length >= 4) {
          const sim = Math.max(similarity(n, qn), qs.length >= 3 ? similarity(sk, qs) : 0);
          if (sim >= 0.45) bump(20 + sim * 40, 'title');
        }
      }
      for (let i = 0; i < it.artistNorm.length; i++) {
        const a = it.artistNorm[i];
        if (a === qn) bump(60, 'artist');
        else if ((' ' + a).includes(' ' + qn) && qn.length >= 2) bump(45, 'artist');
        else if (qs.length >= 3 && it.artistSkel[i].includes(qs)) bump(38, 'artist');
      }
      // Multi-word queries: every token must appear somewhere (title, artist or lyrics).
      if (qTokens.length > 1) {
        const hay = [...it.namesNorm, ...it.artistNorm, it.lyric].join(' ');
        const haySkel = [...it.namesSkel, ...it.artistSkel].join(' ');
        if (qTokens.every((t) => hay.includes(t) || (skeleton(t) && haySkel.includes(skeleton(t))))) bump(42, 'title');
      }
      if (it.lyric && qn.length >= 3 && it.lyric.includes(qn)) bump(35, 'lyrics');

      if (score > 0) {
        if (it.song.catalogOnly) score -= 5; // playable songs first on ties
        hits.push({ song: it.song, score, matched });
      }
    }
    hits.sort((a, b) => b.score - a.score || a.song.title.localeCompare(b.song.title));
    return hits.slice(0, limit);
  }
}

function passes(song: SongSummary, f: SearchFilters): boolean {
  if (f.category && !song.categories.includes(f.category)) return false;
  if (f.language && song.language !== f.language) return false;
  if (f.playableOnly && song.catalogOnly) return false;
  if (f.difficulty && song.difficulty !== f.difficulty) return false;
  if (f.artistId && !song.artists.some((a) => a.id === f.artistId)) return false;
  if (f.key) {
    if (!song.key) return false;
    const want = normalize(f.key).replace(/\s+/g, '');
    const have = normalize(song.key).replace(/\s+/g, '');
    if (want !== have) return false;
  }
  return true;
}

/** "Am F C G" or "chords: Am F C G" → a list of chords; null if the query isn't a progression. */
export function parseProgressionQuery(q: string): Chord[] | null {
  const body = q.replace(/^(chords?|progression)\s*:\s*/i, '').trim();
  const tokens = body.split(/[\s,–—>-]+/).filter(Boolean);
  if (tokens.length < 2) return null;
  const chords = tokens.map((t) => parseChord(t));
  if (chords.some((c) => !c)) return null;
  // Avoid hijacking ordinary words that happen to be chord names ("A", "Am", "Em").
  if (tokens.every((t) => t.length === 1) && tokens.length < 3) return null;
  return chords as Chord[];
}

function progressionScore(it: IndexedSong, query: Chord[]): number {
  if (!it.chords.length) return 0;
  const songSyms = dedupeConsecutive(it.chords.map((c) => chordToString(c)), (a, b) => a === b);
  const qSyms = query.map((c) => chordToString(c));
  const joined = '|' + songSyms.join('|') + '|';
  if (joined.includes('|' + qSyms.join('|') + '|')) return 75;
  const fp = progressionFingerprint(query).join('|');
  if (fp && it.fingerprint.includes('|' + fp + '|')) return 58;
  // All chords present (any order), same key.
  const have = new Set(songSyms);
  if (qSyms.every((s) => have.has(s))) return 40;
  // All chord colours present relative to some transposition.
  const rel = (cs: Chord[]) => cs.map((c) => `${pc(c.root)}${triadType(c)}`);
  const songRel = new Set(rel(it.chords));
  for (let t = 1; t < 12; t++) {
    const shifted = query.map((c) => `${mod(pc(c.root) + t, 12)}${triadType(c)}`);
    if (shifted.every((s) => songRel.has(s))) return 25;
  }
  return 0;
}

export interface Suggestion {
  kind: 'song' | 'artist' | 'category';
  label: string;
  sublabel?: string;
  slug: string;
}

export function suggest(index: SearchIndex, artists: Artist[], categories: Category[], query: string, limit = 8): Suggestion[] {
  const q = normalize(query);
  if (!q) return [];
  const qs = skeleton(query);
  const out: Suggestion[] = [];
  for (const a of artists) {
    const names = [a.name, a.nameHebrew ?? '', ...(a.aliases ?? [])].filter(Boolean);
    if (names.some((n) => normalize(n).split(' ').some((w) => w.startsWith(q)) || (qs.length >= 3 && skeleton(n).includes(qs)))) {
      out.push({ kind: 'artist', label: a.name, sublabel: a.nameHebrew, slug: a.slug });
    }
  }
  for (const c of categories) {
    if (normalize(c.name).split(' ').some((w) => w.startsWith(q)) || (c.nameHebrew && normalize(c.nameHebrew).startsWith(q))) {
      out.push({ kind: 'category', label: c.name, slug: c.slug });
    }
  }
  const songs = index.search(query, {}, limit).map((h) => ({
    kind: 'song' as const,
    label: h.song.title,
    sublabel: [h.song.titleHebrew, h.song.artists.map((a) => a.name).join(', ')].filter(Boolean).join(' · '),
    slug: h.song.slug,
  }));
  return [...songs.slice(0, limit - Math.min(out.length, 3)), ...out.slice(0, 3)].slice(0, limit);
}
