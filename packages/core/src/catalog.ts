/**
 * Catalogue helpers: build song summaries from songs + arrangements, pick the
 * main arrangement, and derive searchable data with the theory engine.
 */
import {
  arrange, chordSequence, chordToString, dedupeConsecutive, distinctChords, parseChordPro, parseKey, sheetHasLyrics,
} from '@kinor/theory';
import type { Arrangement, ArrangementStatus, Artist, Catalog, Category, Song, SongSummary } from './types.js';
import { normalize } from './search.js';
import { ARRANGEMENTS, ARTISTS, CATEGORIES, SONGS } from './seed.js';

const STATUS_RANK: Record<ArrangementStatus, number> = { verified: 3, community: 2, unverified: 1, pending: 0 };

/** Public arrangements, best first: verified > community > unverified, then rating. */
export function rankArrangements(list: Arrangement[]): Arrangement[] {
  return [...list]
    .filter((a) => a.status !== 'pending')
    .sort(
      (a, b) =>
        STATUS_RANK[b.status] - STATUS_RANK[a.status] ||
        (b.rating?.average ?? 0) - (a.rating?.average ?? 0) ||
        a.createdAt.localeCompare(b.createdAt),
    );
}

export interface ArrangementFacts {
  chords: string[];
  /** Chord shapes as fingered with the author's capo, in order of first appearance. */
  shapes: string[];
  progression: string[];
  difficulty: SongSummary['difficulty'];
  firstLine?: string;
  lyricIndex?: string;
}

const factsCache = new Map<string, ArrangementFacts>();

export function arrangementFacts(a: Arrangement): ArrangementFacts {
  const cacheKey = a.id + ':' + a.updatedAt;
  const hit = factsCache.get(cacheKey);
  if (hit) return hit;
  const sheet = parseChordPro(a.chordpro);
  const seq = chordSequence(sheet);
  const key = parseKey(a.key) ?? undefined;
  let difficulty: SongSummary['difficulty'];
  let shapes: string[] = [];
  try {
    if (seq.length) {
      const r = arrange(seq, key, { level: 'original', authorCapo: a.capo });
      difficulty = r.stats.original.rating;
      shapes = [...new Set(r.order.map((src) => r.chords.get(src)).filter((d) => !!d).map((d) => chordToString(d!.shape)))];
    }
  } catch {
    difficulty = undefined;
  }
  let firstLine: string | undefined;
  let lyricIndex: string | undefined;
  if (a.lyricsAuthorised && sheetHasLyrics(sheet)) {
    const lines = sheet.sections.flatMap((s) => s.lines.filter((l) => l.kind === 'lyrics').map((l) => l.segments.map((g) => g.lyric).join('').trim()));
    firstLine = lines.find(Boolean);
    lyricIndex = normalize(lines.join(' '));
  }
  const facts = {
    chords: distinctChords(sheet),
    shapes,
    progression: dedupeConsecutive(seq, (x, y) => x === y).slice(0, 400),
    difficulty,
    firstLine,
    lyricIndex,
  };
  factsCache.set(cacheKey, facts);
  return facts;
}

export function summarize(song: Song, arrangements: Arrangement[], artists: Artist[]): SongSummary {
  const ranked = rankArrangements(arrangements.filter((a) => a.songId === song.id));
  const main = song.catalogOnly ? undefined : ranked[0];
  const facts = main ? arrangementFacts(main) : undefined;
  const byId = new Map(artists.map((a) => [a.id, a]));
  return {
    id: song.id,
    slug: song.slug,
    title: song.title,
    titleHebrew: song.titleHebrew,
    altTitles: song.altTitles,
    artists: song.artistIds.map((id) => byId.get(id)).filter((a): a is Artist => !!a).map((a) => ({ id: a.id, slug: a.slug, name: a.name, nameHebrew: a.nameHebrew })),
    categories: song.categories,
    language: song.language,
    catalogOnly: !main,
    arrangementCount: ranked.length,
    key: main?.key,
    bpm: main?.bpm,
    time: main?.time,
    status: main?.status,
    difficulty: facts?.difficulty,
    chords: facts?.chords,
    shapes: facts?.shapes,
    capo: main?.capo,
    firstLine: facts?.firstLine,
    lyricIndex: facts?.lyricIndex,
    progression: facts?.progression,
    isPrivate: song.isPrivate,
  };
}

export function buildCatalog(songs: Song[], arrangements: Arrangement[], artists: Artist[], categories: Category[], version = '1'): Catalog {
  return {
    version,
    categories,
    artists,
    songs: songs.filter((s) => !s.isPrivate).map((s) => summarize(s, arrangements, artists)),
  };
}

export function seedCatalog(): Catalog {
  return buildCatalog(SONGS, ARRANGEMENTS, ARTISTS, CATEGORIES, 'seed-1');
}

export function slugify(s: string): string {
  const base = normalize(s)
    .replace(/[֐-׿]+/g, (heb) => heb) // keep Hebrew as-is
    .replace(/[^a-z0-9֐-׿ ]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 60);
  return base || 'song';
}

export function uid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36).slice(-5);
  return `${prefix}-${time}${rand}`;
}
