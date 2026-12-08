/**
 * LocalApi: the whole personal side of Kinor, kept on this device (localStorage).
 * Used by the single-file preview, where there is no server. Community features
 * (submitting for review, sharing links, ratings) need the server and say so.
 */
import {
  ARRANGEMENTS, ARTISTS, SONGS, type Arrangement, type Artist, type Catalog, type Library, type Report, type Song,
  type SongDetail, type SongSettings, type Songbook, type SongbookKind, type Submission, type SubmissionPayload,
  type SubmissionStatus, type SubmissionType, type User, rankArrangements, seedCatalog, summarize, type AcademyState, normalizeAcademy,
} from '@kinor/core';
import { arrange, chordSequence, keyToSymbol, parseChordPro, parseKey, toChordPro, transposeChordProText } from '@kinor/theory';
import { ApiError, NeedsServer, type Api, type LibraryState } from './api';

const KEY = 'kinor:device:v1';

interface DeviceState {
  profile: { displayName: string; skillLevel: User['skillLevel'] };
  favourites: string[];
  songbooks: Songbook[];
  recent: Library['recent'];
  settings: Record<string, SongSettings>;
  chordPreferences: Record<string, string>;
  songs: Song[];
  arrangements: Arrangement[];
  academy?: unknown;
}

const fresh = (): DeviceState => ({
  profile: { displayName: 'You', skillLevel: 'intermediate' },
  favourites: [], songbooks: [], recent: [], settings: {}, chordPreferences: {}, songs: [], arrangements: [],
});

let memory: DeviceState | null = null;

function load(): DeviceState {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(KEY);
    memory = raw ? { ...fresh(), ...JSON.parse(raw) } : fresh();
  } catch {
    memory = fresh();
  }
  return memory!;
}

function save(s: DeviceState) {
  memory = s;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable: keep in memory for this visit */ }
}

function mutate<T>(fn: (s: DeviceState) => T): T {
  const s = structuredClone(load());
  const out = fn(s);
  save(s);
  return out;
}

const now = () => new Date().toISOString();
const rid = (p: string) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const asciiSlug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

function resolveKey(key: string | undefined, chordpro: string): string {
  if (key && parseKey(key)) return key;
  const seq = chordSequence(parseChordPro(chordpro));
  if (!seq.length) throw new ApiError('No chords found. Put chords in [brackets] or on a line above the lyrics.', 400);
  return keyToSymbol(arrange(seq, undefined, {}).originalKey);
}

function toConcert(text: string, p: SubmissionPayload): { chordpro: string; key: string } {
  const chordpro = toChordPro(text);
  const written = resolveKey(p.key, chordpro);
  const capo = Math.max(0, Math.min(12, Math.round(p.capo ?? 0)));
  if (!p.chordsAreShapes || capo === 0) return { chordpro, key: written };
  const r = transposeChordProText(chordpro, capo, parseKey(written) ?? undefined);
  return { chordpro: r.text, key: keyToSymbol(r.key) };
}

export class LocalApi implements Api {
  readonly mode = 'local' as const;
  private seed = seedCatalog();

  private user(): User {
    const s = load();
    return { id: 'device', email: '', displayName: s.profile.displayName, role: 'user', skillLevel: s.profile.skillLevel, createdAt: '2026-01-01T00:00:00.000Z' };
  }

  private artistsFor(song: Song): Artist[] {
    return song.artistIds.map((id) => ARTISTS.find((a) => a.id === id) ?? { id, slug: id, name: id.replace(/^a-/, ''), categories: [] });
  }

  async catalog(): Promise<Catalog> { return this.seed; }

  async song(slug: string): Promise<SongDetail> {
    const seedSong = SONGS.find((s) => s.slug === slug);
    if (seedSong) return { song: seedSong, artists: this.artistsFor(seedSong), arrangements: rankArrangements(ARRANGEMENTS.filter((a) => a.songId === seedSong.id)) };
    const s = load();
    const mine = s.songs.find((x) => x.slug === slug);
    if (!mine) throw new ApiError('Song not found', 404);
    const artistName = (mine as Song & { artistName?: string }).artistName;
    return {
      song: mine,
      artists: artistName ? [{ id: 'a-local', slug: 'local', name: artistName, categories: [] }] : [],
      arrangements: s.arrangements.filter((a) => a.songId === mine.id),
    };
  }

  async artist(slug: string) {
    const artist = this.seed.artists.find((a) => a.slug === slug);
    if (!artist) throw new ApiError('Artist not found', 404);
    return { artist, songs: this.seed.songs.filter((s) => s.artists.some((a) => a.id === artist.id)) };
  }

  async me() { return this.user(); }
  async register(): Promise<User> { throw new NeedsServer('Creating an account'); }
  async login(): Promise<User> { throw new NeedsServer('Signing in'); }
  async logout() { /* nothing to do on a device */ }
  async updateMe(patch: { displayName?: string; skillLevel?: User['skillLevel'] }) {
    mutate((s) => { s.profile = { ...s.profile, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) }; });
    return this.user();
  }

  async academy(): Promise<AcademyState> { return normalizeAcademy(load().academy); }
  async saveAcademy(state: AcademyState): Promise<AcademyState> {
    const clean = normalizeAcademy(state);
    mutate((s) => { s.academy = clean; });
    return clean;
  }

  async library(): Promise<LibraryState> {
    const s = load();
    const mySongs = s.songs.map((song) => {
      const artistName = (song as Song & { artistName?: string }).artistName;
      const artists: Artist[] = artistName ? [{ id: 'a-local', slug: 'local', name: artistName, categories: [] }] : [];
      return { ...summarize(song, s.arrangements, artists), isPrivate: true as const };
    });
    return {
      library: { favourites: s.favourites, songbooks: s.songbooks, recent: s.recent, settings: s.settings, chordPreferences: s.chordPreferences },
      mySongs,
    };
  }

  async setFavourite(songId: string, on: boolean) {
    mutate((s) => {
      s.favourites = s.favourites.filter((x) => x !== songId);
      if (on) s.favourites.unshift(songId);
    });
  }

  async recordPlay(songId: string, arrangementId?: string) {
    mutate((s) => {
      s.recent = [{ songId, arrangementId, playedAt: now() }, ...s.recent.filter((r) => r.songId !== songId)].slice(0, 30);
    });
  }

  async saveSettings(songId: string, settings: SongSettings) { mutate((s) => { s.settings[songId] = settings; }); }

  async saveChordPreference(chordKey: string, frets: string | null) {
    mutate((s) => {
      if (frets) s.chordPreferences[chordKey] = frets;
      else delete s.chordPreferences[chordKey];
    });
  }

  private book(s: DeviceState, id: string): Songbook {
    const b = s.songbooks.find((x) => x.id === id);
    if (!b) throw new ApiError('Songbook not found', 404);
    return b;
  }

  async createSongbook(name: string, kind: SongbookKind, description?: string) {
    return mutate((s) => {
      const b: Songbook = { id: rid('b'), name: name.trim() || 'Untitled', kind, description, items: [], isShared: false, createdAt: now(), updatedAt: now() };
      s.songbooks.unshift(b);
      return b;
    });
  }

  async updateSongbook(id: string, patch: Parameters<Api['updateSongbook']>[1]) {
    return mutate((s) => {
      const b = this.book(s, id);
      if (patch.name !== undefined) b.name = patch.name.trim() || b.name;
      if (patch.description !== undefined) b.description = patch.description;
      if (patch.kind) b.kind = patch.kind;
      if (patch.items) {
        const prev = new Map(b.items.map((i) => [i.songId, i]));
        b.items = patch.items.map((i) => ({ ...i, addedAt: prev.get(i.songId)?.addedAt ?? now() }));
      }
      b.updatedAt = now();
      return b;
    });
  }

  async addToSongbook(id: string, songId: string, arrangementId?: string) {
    return mutate((s) => {
      const b = this.book(s, id);
      if (!b.items.some((i) => i.songId === songId)) b.items.push({ songId, arrangementId, addedAt: now() });
      b.updatedAt = now();
      return b;
    });
  }

  async removeFromSongbook(id: string, songId: string) {
    return mutate((s) => {
      const b = this.book(s, id);
      b.items = b.items.filter((i) => i.songId !== songId);
      b.updatedAt = now();
      return b;
    });
  }

  async deleteSongbook(id: string) { mutate((s) => { s.songbooks = s.songbooks.filter((b) => b.id !== id); }); }
  async shareSongbook(): Promise<Songbook> { throw new NeedsServer('A share link'); }
  async sharedSongbook(): Promise<Songbook> { throw new NeedsServer('Opening a shared songbook'); }

  async createPersonalSong(p: SubmissionPayload) {
    if (!p.title?.trim() || !p.chordpro?.trim()) throw new ApiError('Title and chords are required', 400);
    const { chordpro, key } = toConcert(p.chordpro, p);
    return mutate((s) => {
      const id = rid('my');
      const song: Song & { artistName?: string } = {
        id, slug: `my-${asciiSlug(p.title!) || 'song'}-${id.slice(-5)}`, title: p.title!.trim(), titleHebrew: p.titleHebrew?.trim() || undefined,
        altTitles: [], artistIds: [], categories: p.categories ?? [], language: p.language ?? 'hebrew',
        rights: { lyrics: 'user-owned', music: 'user-owned', basis: 'Private song on this device.' }, ownerId: 'device', isPrivate: true,
        artistName: p.artistName?.trim() || undefined,
      };
      const t = now();
      const arrangement: Arrangement = {
        id: rid('r'), songId: id, name: 'My arrangement', key, capo: Math.max(0, Math.min(12, p.capo ?? 0)), bpm: p.bpm, time: p.time ?? '4/4',
        status: 'unverified', source: { type: 'user', credit: s.profile.displayName }, lyricsAuthorised: true, chordpro,
        createdBy: 'device', createdAt: t, updatedAt: t,
      };
      s.songs.unshift(song);
      s.arrangements.push(arrangement);
      return { song, arrangement };
    });
  }

  async updatePersonalSong(songId: string, p: SubmissionPayload) {
    const converted = p.chordpro ? toConcert(p.chordpro, p) : null;
    mutate((s) => {
      const song = s.songs.find((x) => x.id === songId) as (Song & { artistName?: string }) | undefined;
      if (!song) throw new ApiError('Song not found', 404);
      if (p.title?.trim()) song.title = p.title.trim();
      if (p.titleHebrew !== undefined) song.titleHebrew = p.titleHebrew.trim() || undefined;
      if (p.artistName !== undefined) song.artistName = p.artistName.trim() || undefined;
      if (p.categories) song.categories = p.categories;
      if (p.language) song.language = p.language;
      const arr = s.arrangements.find((a) => a.songId === songId);
      if (arr) {
        if (converted) { arr.chordpro = converted.chordpro; arr.key = converted.key; }
        if (p.capo !== undefined) arr.capo = Math.max(0, Math.min(12, p.capo));
        if (p.bpm !== undefined) arr.bpm = p.bpm;
        if (p.time) arr.time = p.time;
        arr.updatedAt = now();
      }
    });
  }

  async deletePersonalSong(songId: string) {
    mutate((s) => {
      s.songs = s.songs.filter((x) => x.id !== songId);
      s.arrangements = s.arrangements.filter((a) => a.songId !== songId);
      s.favourites = s.favourites.filter((x) => x !== songId);
      s.recent = s.recent.filter((r) => r.songId !== songId);
      for (const b of s.songbooks) b.items = b.items.filter((i) => i.songId !== songId);
    });
  }

  async submit(_type: SubmissionType, _payload: SubmissionPayload): Promise<Submission> { throw new NeedsServer('Sending to the review queue'); }
  async mySubmissions(): Promise<Submission[]> { return []; }
  async requests(): Promise<Submission[]> { return []; }
  async rate(): Promise<void> { throw new NeedsServer('Rating'); }
  async report(_id: string, _reason: Report['reason'], _details: string): Promise<Report> { throw new NeedsServer('Reporting a problem'); }
  async reviewQueue(_status?: SubmissionStatus): Promise<Submission[]> { throw new NeedsServer('The review queue'); }
  async approve(): Promise<Submission> { throw new NeedsServer('Reviewing'); }
  async reject(): Promise<Submission> { throw new NeedsServer('Reviewing'); }
  async setArrangementStatus(): Promise<void> { throw new NeedsServer('Reviewing'); }
  async openReports(): Promise<Report[]> { throw new NeedsServer('Reports'); }
  async resolveReport(): Promise<void> { throw new NeedsServer('Reports'); }
}
