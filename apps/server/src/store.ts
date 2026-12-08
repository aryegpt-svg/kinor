/**
 * Repository layer: all SQL lives here. Routes call these functions; they never
 * build SQL themselves.
 */
import {
  ARRANGEMENTS, ARTISTS, CATEGORIES, SONGS, type Arrangement, type ArrangementStatus, type Artist, type Catalog,
  type Category, type Library, type Report, type Song, type SongDetail, type Songbook, type SongbookItem,
  type SongSettings, type Submission, type SubmissionPayload, type SubmissionType, type User, buildCatalog,
  normalize, rankArrangements, slugify, summarize, uid, type AcademyState, normalizeAcademy,
} from '@kinor/core';
import { arrange, chordToString, parseChord, parseChordPro, parseKey, chordSequence, stripLyrics, serializeChordPro, toChordPro, transposeChordProText, keyToSymbol } from '@kinor/theory';
import { type DB, json, now, tx } from './db.js';

export class NotFound extends Error { status = 404; }
export class Forbidden extends Error { status = 403; }
export class BadRequest extends Error { status = 400; }

// ── Row mappers ──────────────────────────────────────────────────────────────
type Row = Record<string, unknown>;
const s = (v: unknown) => (v === null || v === undefined ? undefined : String(v));
const n = (v: unknown) => (v === null || v === undefined ? undefined : Number(v));

function toUser(r: Row): User {
  return {
    id: String(r.id), email: String(r.email), displayName: String(r.display_name),
    role: r.role as User['role'], skillLevel: r.skill_level as User['skillLevel'], createdAt: String(r.created_at),
  };
}

function toArtist(r: Row): Artist {
  return {
    id: String(r.id), slug: String(r.slug), name: String(r.name), nameHebrew: s(r.name_hebrew),
    aliases: json(s(r.aliases), []), description: s(r.description), categories: json(s(r.categories), []),
  };
}

export class Store {
  private catalogCache: Catalog | null = null;
  private catalogVersion = 0;

  constructor(public db: DB) {}

  invalidateCatalog() {
    this.catalogCache = null;
    this.catalogVersion++;
  }

  // ── Seeding ────────────────────────────────────────────────────────────────
  seedIfEmpty() {
    const count = (this.db.prepare('SELECT COUNT(*) AS c FROM songs').get() as { c: number }).c;
    if (count > 0) return false;
    tx(this.db, () => {
      CATEGORIES.forEach((c, i) => this.db.prepare('INSERT INTO categories (slug, name, name_hebrew, description, position) VALUES (?,?,?,?,?)').run(c.slug, c.name, c.nameHebrew ?? null, c.description, i));
      for (const a of ARTISTS) this.insertArtist(a);
      for (const song of SONGS) this.insertSong(song);
      for (const a of ARRANGEMENTS) this.insertArrangement(a);
    });
    this.invalidateCatalog();
    return true;
  }

  private insertArtist(a: Artist) {
    this.db.prepare('INSERT INTO artists (id, slug, name, name_hebrew, aliases, description, categories) VALUES (?,?,?,?,?,?,?)')
      .run(a.id, a.slug, a.name, a.nameHebrew ?? null, JSON.stringify(a.aliases ?? []), a.description ?? null, JSON.stringify(a.categories));
  }

  private insertSong(song: Song) {
    const t = now();
    this.db.prepare(`INSERT INTO songs (id, slug, title, title_hebrew, alt_titles, album, year, composer, lyricist, language, description,
      rights_lyrics, rights_music, rights_basis, catalog_only, owner_id, is_private, created_at, updated_at)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      song.id, song.slug, song.title, song.titleHebrew ?? null, JSON.stringify(song.altTitles), song.album ?? null, song.year ?? null,
      song.composer ?? null, song.lyricist ?? null, song.language, song.description ?? null, song.rights.lyrics, song.rights.music,
      song.rights.basis, song.catalogOnly ? 1 : 0, song.ownerId ?? null, song.isPrivate ? 1 : 0, t, t,
    );
    song.artistIds.forEach((a, i) => this.db.prepare('INSERT INTO song_artists (song_id, artist_id, position) VALUES (?,?,?)').run(song.id, a, i));
    for (const c of song.categories) this.db.prepare('INSERT OR IGNORE INTO song_categories (song_id, category_slug) VALUES (?,?)').run(song.id, c);
  }

  private insertArrangement(a: Arrangement) {
    this.db.prepare(`INSERT INTO arrangements (id, song_id, name, key, capo, bpm, time_signature, strumming, status, source_type, source_credit,
      source_note, lyrics_authorised, chordpro, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(
      a.id, a.songId, a.name, a.key, a.capo, a.bpm ?? null, a.time ?? null, a.strumming ?? null, a.status, a.source.type, a.source.credit,
      a.source.note ?? null, a.lyricsAuthorised ? 1 : 0, a.chordpro, a.createdBy ?? null, a.createdAt, a.updatedAt,
    );
    this.deriveArrangementData(a.id, a.chordpro, a.key);
  }

  /** Rebuild derived tables (sections, chords, capo recommendations) for an arrangement. */
  private deriveArrangementData(arrangementId: string, chordpro: string, key: string) {
    const sheet = parseChordPro(chordpro);
    this.db.prepare('DELETE FROM arrangement_sections WHERE arrangement_id = ?').run(arrangementId);
    sheet.sections.forEach((sec, i) => {
      const chords = sec.lines.flatMap((l) => l.segments.map((g) => g.chord).filter(Boolean));
      const lyrics = sec.lines.filter((l) => l.kind === 'lyrics').map((l) => l.segments.map((g) => g.lyric).join('')).join('\n');
      this.db.prepare('INSERT INTO arrangement_sections (arrangement_id, position, type, label, chords, lyrics) VALUES (?,?,?,?,?,?)')
        .run(arrangementId, i, sec.type, sec.label, JSON.stringify(chords), lyrics || null);
    });
    const seq = chordSequence(sheet);
    for (const sym of new Set(seq)) {
      const c = parseChord(sym);
      if (c) this.db.prepare('INSERT OR IGNORE INTO chords (symbol, root, quality, bass) VALUES (?,?,?,?)').run(chordToString(c), chordToString({ root: c.root, quality: 'maj' }), c.quality, c.bass ? chordToString({ root: c.bass, quality: 'maj' }) : null);
    }
    this.db.prepare('DELETE FROM capo_recommendations WHERE arrangement_id = ?').run(arrangementId);
    const k = parseKey(key);
    if (seq.length && k) {
      for (const level of ['beginner', 'intermediate'] as const) {
        try {
          const r = arrange(seq, k, { level });
          const best = r.capoOptions.find((o) => o.recommended) ?? r.capoOptions[0];
          if (best) {
            this.db.prepare('INSERT INTO capo_recommendations (arrangement_id, level, capo, shape_key, barre_chords, score, computed_at) VALUES (?,?,?,?,?,?,?)')
              .run(arrangementId, level, best.capo, chordToString({ root: best.shapeKey.tonic, quality: best.shapeKey.mode === 'minor' ? 'min' : 'maj' }), best.barreChords, best.score, now());
          }
        } catch { /* recommendation is an optimisation; never block a save */ }
      }
    }
  }

  // ── Catalogue ──────────────────────────────────────────────────────────────
  categories(): Category[] {
    return (this.db.prepare('SELECT * FROM categories ORDER BY position').all() as Row[]).map((r) => ({
      slug: String(r.slug), name: String(r.name), nameHebrew: s(r.name_hebrew), description: String(r.description ?? ''),
    }));
  }

  artists(): Artist[] {
    return (this.db.prepare('SELECT * FROM artists ORDER BY name').all() as Row[]).map(toArtist);
  }

  private songsWhere(where: string, ...params: (string | number | null)[]): Song[] {
    const rows = this.db.prepare(`SELECT * FROM songs WHERE ${where}`).all(...params) as Row[];
    return rows.map((r) => this.toSong(r));
  }

  private toSong(r: Row): Song {
    const id = String(r.id);
    const artistIds = (this.db.prepare('SELECT artist_id FROM song_artists WHERE song_id = ? ORDER BY position').all(id) as Row[]).map((x) => String(x.artist_id));
    const categories = (this.db.prepare('SELECT category_slug FROM song_categories WHERE song_id = ?').all(id) as Row[]).map((x) => String(x.category_slug));
    return {
      id, slug: String(r.slug), title: String(r.title), titleHebrew: s(r.title_hebrew), altTitles: json(s(r.alt_titles), []),
      artistIds, album: s(r.album), year: n(r.year), composer: s(r.composer), lyricist: s(r.lyricist), categories,
      language: r.language as Song['language'], description: s(r.description),
      rights: { lyrics: r.rights_lyrics as Song['rights']['lyrics'], music: r.rights_music as Song['rights']['music'], basis: String(r.rights_basis) },
      catalogOnly: Number(r.catalog_only) === 1, ownerId: s(r.owner_id), isPrivate: Number(r.is_private) === 1,
    };
  }

  private toArrangement(r: Row): Arrangement {
    const rating = this.db.prepare('SELECT AVG(stars) AS avg, COUNT(*) AS c FROM ratings WHERE arrangement_id = ?').get(String(r.id)) as { avg: number | null; c: number };
    return {
      id: String(r.id), songId: String(r.song_id), name: String(r.name), key: String(r.key), capo: Number(r.capo),
      bpm: n(r.bpm), time: s(r.time_signature), strumming: s(r.strumming), status: r.status as ArrangementStatus,
      source: { type: r.source_type as Arrangement['source']['type'], credit: String(r.source_credit), note: s(r.source_note) },
      lyricsAuthorised: Number(r.lyrics_authorised) === 1, chordpro: String(r.chordpro), createdBy: s(r.created_by),
      createdAt: String(r.created_at), updatedAt: String(r.updated_at),
      rating: rating.c ? { average: Math.round((rating.avg ?? 0) * 10) / 10, count: rating.c } : undefined,
    };
  }

  catalog(): Catalog {
    if (this.catalogCache) return this.catalogCache;
    const songs = this.songsWhere('is_private = 0');
    const arrangements = (this.db.prepare("SELECT * FROM arrangements WHERE status != 'pending'").all() as Row[]).map((r) => this.toArrangement(r));
    // Only artists with a public song (or from the curated seed) are listed: names typed
    // on private uploads must not leak into the public catalogue.
    const seedArtists = new Set(ARTISTS.map((a) => a.id));
    const used = new Set(songs.flatMap((s) => s.artistIds));
    const artists = this.artists().filter((a) => seedArtists.has(a.id) || used.has(a.id));
    this.catalogCache = buildCatalog(songs, arrangements, artists, this.categories(), `db-${this.catalogVersion}-${songs.length}`);
    return this.catalogCache;
  }

  /** Songs owned by a user (private uploads and pending new-song submissions). */
  privateCatalog(userId: string) {
    const songs = this.songsWhere('owner_id = ? AND is_private = 1', userId);
    const arrangements = songs.flatMap((s) => (this.db.prepare('SELECT * FROM arrangements WHERE song_id = ?').all(s.id) as Row[]).map((r) => this.toArrangement(r)));
    // Pending arrangements are visible to their owner: rank them as if published.
    const visible = arrangements.map((a) => (a.status === 'pending' ? { ...a, status: 'unverified' as const } : a));
    const artists = this.artists();
    return songs.map((s) => ({ ...summarize(s, visible, artists), isPrivate: true }));
  }

  songDetail(slug: string, viewer?: User): SongDetail {
    const row = this.db.prepare('SELECT * FROM songs WHERE slug = ?').get(slug) as Row | undefined;
    if (!row) throw new NotFound('Song not found');
    const song = this.toSong(row);
    const isReviewer = viewer && (viewer.role === 'admin' || viewer.role === 'reviewer');
    // Private songs belong to their owner. Reviewers may only open one that is awaiting review.
    const underReview = isReviewer && song.isPrivate && !!this.db.prepare("SELECT 1 FROM submissions WHERE song_id = ? AND status = 'pending'").get(song.id);
    if (song.isPrivate && (!viewer || song.ownerId !== viewer.id) && !underReview) throw new NotFound('Song not found');
    const arrRows = this.db.prepare('SELECT * FROM arrangements WHERE song_id = ? ORDER BY created_at').all(song.id) as Row[];
    let arrangements = arrRows.map((r) => this.toArrangement(r)).filter((a) => a.status !== 'pending' || (!!viewer && a.createdBy === viewer.id) || isReviewer);
    if (song.catalogOnly) arrangements = [];
    // Lyrics that may not be displayed never leave the server.
    arrangements = arrangements.map((a) => (a.lyricsAuthorised ? a : { ...a, chordpro: serializeChordPro(stripLyrics(parseChordPro(a.chordpro))) }));
    const ranked = [...rankArrangements(arrangements), ...arrangements.filter((a) => a.status === 'pending')];
    const artists = song.artistIds.map((id) => this.db.prepare('SELECT * FROM artists WHERE id = ?').get(id) as Row).filter(Boolean).map(toArtist);
    return { song, artists, arrangements: ranked };
  }

  artistBySlug(slug: string): Artist {
    const r = this.db.prepare('SELECT * FROM artists WHERE slug = ?').get(slug) as Row | undefined;
    if (!r) throw new NotFound('Artist not found');
    return toArtist(r);
  }

  /** Artist ids for a typed name: none when the name is left blank. */
  private artistIdsFor(name: string | undefined): string[] {
    return name?.trim() ? [this.findOrCreateArtist(name)] : [];
  }

  private findOrCreateArtist(name: string): string {
    const clean = name.trim();
    const existing = (this.db.prepare('SELECT * FROM artists').all() as Row[]).map(toArtist)
      .find((a) => [a.name, ...(a.aliases ?? [])].some((x) => normalize(x) === normalize(clean)));
    if (existing) return existing.id;
    const id = uid('a');
    let slug = slugify(clean);
    if (this.db.prepare('SELECT 1 FROM artists WHERE slug = ?').get(slug)) slug = `${slug}-${id.slice(-4)}`;
    this.insertArtist({ id, slug, name: clean, categories: [], description: '' });
    return id;
  }

  private uniqueSongSlug(title: string): string {
    let slug = slugify(title);
    let i = 2;
    const base = slug;
    while (this.db.prepare('SELECT 1 FROM songs WHERE slug = ?').get(slug)) slug = `${base}-${i++}`;
    return slug;
  }

  // ── Users & sessions ───────────────────────────────────────────────────────
  createUser(email: string, displayName: string, passwordHash: string, role: User['role'] = 'user'): User {
    const id = uid('u');
    this.db.prepare('INSERT INTO users (id, email, display_name, password_hash, role, created_at) VALUES (?,?,?,?,?,?)')
      .run(id, email.toLowerCase(), displayName, passwordHash, role, now());
    return this.userById(id)!;
  }

  userByEmail(email: string): (User & { passwordHash: string }) | undefined {
    const r = this.db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase()) as Row | undefined;
    return r ? { ...toUser(r), passwordHash: String(r.password_hash) } : undefined;
  }

  userById(id: string): User | undefined {
    const r = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Row | undefined;
    return r ? toUser(r) : undefined;
  }

  updateUser(id: string, patch: { displayName?: string; skillLevel?: User['skillLevel'] }): User {
    if (patch.displayName) this.db.prepare('UPDATE users SET display_name = ? WHERE id = ?').run(patch.displayName, id);
    if (patch.skillLevel) this.db.prepare('UPDATE users SET skill_level = ? WHERE id = ?').run(patch.skillLevel, id);
    return this.userById(id)!;
  }

  setRole(email: string, role: User['role']) {
    this.db.prepare('UPDATE users SET role = ? WHERE email = ?').run(role, email.toLowerCase());
  }

  createSession(tokenHash: string, userId: string, days = 30) {
    const t = new Date();
    const exp = new Date(t.getTime() + days * 86400_000);
    this.db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?,?,?,?)').run(tokenHash, userId, t.toISOString(), exp.toISOString());
  }

  sessionUser(tokenHash: string): User | undefined {
    const r = this.db.prepare('SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?').get(tokenHash, now()) as Row | undefined;
    return r ? toUser(r) : undefined;
  }

  deleteSession(tokenHash: string) {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }

  // ── Library ────────────────────────────────────────────────────────────────
  library(userId: string): Library {
    const favourites = (this.db.prepare('SELECT song_id FROM favourites WHERE user_id = ? ORDER BY created_at DESC').all(userId) as Row[]).map((r) => String(r.song_id));
    const recent = (this.db.prepare('SELECT * FROM recent_plays WHERE user_id = ? ORDER BY played_at DESC LIMIT 30').all(userId) as Row[])
      .map((r) => ({ songId: String(r.song_id), arrangementId: s(r.arrangement_id), playedAt: String(r.played_at) }));
    const settings: Record<string, SongSettings> = {};
    for (const r of this.db.prepare('SELECT * FROM user_song_settings WHERE user_id = ?').all(userId) as Row[]) settings[String(r.song_id)] = json(s(r.settings), {});
    const chordPreferences: Record<string, string> = {};
    for (const r of this.db.prepare('SELECT * FROM user_chord_preferences WHERE user_id = ?').all(userId) as Row[]) chordPreferences[String(r.chord_key)] = String(r.frets);
    const songbooks = (this.db.prepare('SELECT * FROM songbooks WHERE user_id = ? ORDER BY created_at').all(userId) as Row[]).map((r) => this.toSongbook(r));
    return { favourites, recent, settings, chordPreferences, songbooks };
  }

  private toSongbook(r: Row): Songbook {
    const items: SongbookItem[] = (this.db.prepare('SELECT * FROM songbook_items WHERE songbook_id = ? ORDER BY position').all(String(r.id)) as Row[])
      .map((i) => ({ songId: String(i.song_id), arrangementId: s(i.arrangement_id), settings: json(s(i.settings), undefined), addedAt: String(i.added_at) }));
    return {
      id: String(r.id), name: String(r.name), kind: r.kind as Songbook['kind'], description: s(r.description), items,
      shareToken: s(r.share_token), isShared: Number(r.is_shared) === 1, createdAt: String(r.created_at), updatedAt: String(r.updated_at),
    };
  }

  private assertSongExists(songId: string) {
    if (!this.db.prepare('SELECT 1 FROM songs WHERE id = ?').get(songId)) throw new NotFound('Song not found');
  }

  setFavourite(userId: string, songId: string, on: boolean) {
    this.assertSongExists(songId);
    if (on) this.db.prepare('INSERT OR IGNORE INTO favourites (user_id, song_id, created_at) VALUES (?,?,?)').run(userId, songId, now());
    else this.db.prepare('DELETE FROM favourites WHERE user_id = ? AND song_id = ?').run(userId, songId);
  }

  recordPlay(userId: string, songId: string, arrangementId?: string) {
    this.assertSongExists(songId);
    this.db.prepare(`INSERT INTO recent_plays (user_id, song_id, arrangement_id, played_at) VALUES (?,?,?,?)
      ON CONFLICT(user_id, song_id) DO UPDATE SET played_at = excluded.played_at, arrangement_id = excluded.arrangement_id`).run(userId, songId, arrangementId ?? null, now());
  }

  academy(userId: string): AcademyState {
    const row = this.db.prepare('SELECT state FROM academy_progress WHERE user_id = ?').get(userId) as Row | undefined;
    return normalizeAcademy(row ? json(s(row.state), {}) : {});
  }

  saveAcademy(userId: string, raw: unknown): AcademyState {
    const state = normalizeAcademy(raw);
    state.updatedAt = new Date().toISOString();
    this.db.prepare(`INSERT INTO academy_progress (user_id, state, updated_at) VALUES (?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at`).run(userId, JSON.stringify(state), state.updatedAt);
    return state;
  }

  saveSettings(userId: string, songId: string, settings: SongSettings) {
    this.assertSongExists(songId);
    this.db.prepare(`INSERT INTO user_song_settings (user_id, song_id, settings, updated_at) VALUES (?,?,?,?)
      ON CONFLICT(user_id, song_id) DO UPDATE SET settings = excluded.settings, updated_at = excluded.updated_at`).run(userId, songId, JSON.stringify(settings), now());
  }

  saveChordPreference(userId: string, chordKey: string, frets: string | null) {
    if (frets === null) this.db.prepare('DELETE FROM user_chord_preferences WHERE user_id = ? AND chord_key = ?').run(userId, chordKey);
    else this.db.prepare(`INSERT INTO user_chord_preferences (user_id, chord_key, frets) VALUES (?,?,?)
      ON CONFLICT(user_id, chord_key) DO UPDATE SET frets = excluded.frets`).run(userId, chordKey, frets);
  }

  private ownSongbook(userId: string, id: string): Row {
    const r = this.db.prepare('SELECT * FROM songbooks WHERE id = ?').get(id) as Row | undefined;
    if (!r) throw new NotFound('Songbook not found');
    if (String(r.user_id) !== userId) throw new Forbidden('Not your songbook');
    return r;
  }

  createSongbook(userId: string, name: string, kind: Songbook['kind'], description?: string): Songbook {
    const id = uid('b');
    const t = now();
    this.db.prepare('INSERT INTO songbooks (id, user_id, name, kind, description, created_at, updated_at) VALUES (?,?,?,?,?,?,?)').run(id, userId, name, kind, description ?? null, t, t);
    return this.toSongbook(this.db.prepare('SELECT * FROM songbooks WHERE id = ?').get(id) as Row);
  }

  updateSongbook(userId: string, id: string, patch: { name?: string; description?: string; kind?: Songbook['kind']; items?: { songId: string; arrangementId?: string; settings?: SongSettings }[] }): Songbook {
    this.ownSongbook(userId, id);
    tx(this.db, () => {
      if (patch.name !== undefined) this.db.prepare('UPDATE songbooks SET name = ? WHERE id = ?').run(patch.name, id);
      if (patch.description !== undefined) this.db.prepare('UPDATE songbooks SET description = ? WHERE id = ?').run(patch.description, id);
      if (patch.kind !== undefined) this.db.prepare('UPDATE songbooks SET kind = ? WHERE id = ?').run(patch.kind, id);
      if (patch.items) {
        const existing = new Map((this.db.prepare('SELECT * FROM songbook_items WHERE songbook_id = ?').all(id) as Row[]).map((r) => [String(r.song_id), String(r.added_at)]));
        this.db.prepare('DELETE FROM songbook_items WHERE songbook_id = ?').run(id);
        const seen = new Set<string>();
        patch.items.forEach((it, i) => {
          if (seen.has(it.songId)) return;
          seen.add(it.songId);
          this.assertSongExists(it.songId);
          this.db.prepare('INSERT INTO songbook_items (songbook_id, song_id, arrangement_id, position, settings, added_at) VALUES (?,?,?,?,?,?)')
            .run(id, it.songId, it.arrangementId ?? null, i, it.settings ? JSON.stringify(it.settings) : null, existing.get(it.songId) ?? now());
        });
      }
      this.db.prepare('UPDATE songbooks SET updated_at = ? WHERE id = ?').run(now(), id);
    });
    return this.toSongbook(this.db.prepare('SELECT * FROM songbooks WHERE id = ?').get(id) as Row);
  }

  addToSongbook(userId: string, id: string, songId: string, arrangementId?: string): Songbook {
    const book = this.toSongbook(this.ownSongbook(userId, id));
    if (book.items.some((i) => i.songId === songId)) return book;
    return this.updateSongbook(userId, id, { items: [...book.items, { songId, arrangementId }] });
  }

  removeFromSongbook(userId: string, id: string, songId: string): Songbook {
    const book = this.toSongbook(this.ownSongbook(userId, id));
    return this.updateSongbook(userId, id, { items: book.items.filter((i) => i.songId !== songId) });
  }

  deleteSongbook(userId: string, id: string) {
    this.ownSongbook(userId, id);
    this.db.prepare('DELETE FROM songbooks WHERE id = ?').run(id);
  }

  shareSongbook(userId: string, id: string, on: boolean, token: string): Songbook {
    const r = this.ownSongbook(userId, id);
    if (on) this.db.prepare('UPDATE songbooks SET is_shared = 1, share_token = COALESCE(share_token, ?) WHERE id = ?').run(token, id);
    else this.db.prepare('UPDATE songbooks SET is_shared = 0 WHERE id = ?').run(id);
    void r;
    return this.toSongbook(this.db.prepare('SELECT * FROM songbooks WHERE id = ?').get(id) as Row);
  }

  sharedSongbook(token: string): Songbook {
    const r = this.db.prepare('SELECT b.*, u.display_name AS owner_name FROM songbooks b JOIN users u ON u.id = b.user_id WHERE share_token = ? AND is_shared = 1').get(token) as Row | undefined;
    if (!r) throw new NotFound('This songbook is not shared');
    const book = this.toSongbook(r);
    // Private songs of the owner are not exposed through a share link.
    const publicIds = new Set((this.db.prepare('SELECT id FROM songs WHERE is_private = 0').all() as Row[]).map((x) => String(x.id)));
    return { ...book, items: book.items.filter((i) => publicIds.has(i.songId)), ownerName: String(r.owner_name) };
  }

  // ── Personal songs (private uploads) ───────────────────────────────────────
  createPersonalSong(user: User, p: SubmissionPayload): { song: Song; arrangement: Arrangement } {
    if (!p.title?.trim() || !p.chordpro?.trim()) throw new BadRequest('Title and chords are required');
    const { chordpro, key } = this.toConcert(toChordPro(p.chordpro), p);
    const id = uid('s');
    const song: Song = {
      id, slug: this.uniqueSongSlug(p.title), title: p.title.trim(), titleHebrew: p.titleHebrew?.trim() || undefined,
      altTitles: [], artistIds: this.artistIdsFor(p.artistName), categories: (p.categories ?? []).filter((c) => this.categoryExists(c)),
      language: p.language ?? 'hebrew', rights: { lyrics: 'user-owned', music: 'user-owned', basis: 'Private upload by the user, for personal use.' },
      ownerId: user.id, isPrivate: true,
    };
    const t = now();
    const arrangement: Arrangement = {
      id: uid('r'), songId: id, name: 'My arrangement', key, capo: clampCapo(p.capo), bpm: p.bpm, time: p.time ?? '4/4',
      status: 'unverified', source: { type: 'user', credit: user.displayName }, lyricsAuthorised: true, chordpro,
      createdBy: user.id, createdAt: t, updatedAt: t,
    };
    tx(this.db, () => { this.insertSong(song); this.insertArrangement(arrangement); });
    return { song, arrangement };
  }

  updatePersonalSong(user: User, songId: string, p: SubmissionPayload) {
    const row = this.db.prepare('SELECT * FROM songs WHERE id = ?').get(songId) as Row | undefined;
    if (!row) throw new NotFound('Song not found');
    if (String(row.owner_id) !== user.id || Number(row.is_private) !== 1) throw new Forbidden('You can only edit your own private songs');
    const arr = this.db.prepare('SELECT * FROM arrangements WHERE song_id = ? ORDER BY created_at LIMIT 1').get(songId) as Row;
    tx(this.db, () => {
      if (p.title) this.db.prepare('UPDATE songs SET title = ?, updated_at = ? WHERE id = ?').run(p.title.trim(), now(), songId);
      if (p.titleHebrew !== undefined) this.db.prepare('UPDATE songs SET title_hebrew = ? WHERE id = ?').run(p.titleHebrew || null, songId);
      if (p.artistName !== undefined) {
        this.db.prepare('DELETE FROM song_artists WHERE song_id = ?').run(songId);
        for (const aid of this.artistIdsFor(p.artistName)) this.db.prepare('INSERT INTO song_artists (song_id, artist_id, position) VALUES (?,?,0)').run(songId, aid);
      }
      if (arr && (p.chordpro || p.key || p.capo !== undefined || p.bpm !== undefined || p.time)) {
        const converted = p.chordpro ? this.toConcert(toChordPro(p.chordpro), p) : { chordpro: String(arr.chordpro), key: p.key ? this.resolveKey(p.key, String(arr.chordpro)) : String(arr.key) };
        const { chordpro, key } = converted;
        this.db.prepare('INSERT INTO arrangement_revisions (id, arrangement_id, chordpro, key, changed_by, note, created_at) VALUES (?,?,?,?,?,?,?)')
          .run(uid('v'), String(arr.id), String(arr.chordpro), String(arr.key), user.id, 'edit', now());
        this.db.prepare('UPDATE arrangements SET chordpro = ?, key = ?, capo = ?, bpm = ?, time_signature = ?, updated_at = ? WHERE id = ?')
          .run(chordpro, key, p.capo !== undefined ? clampCapo(p.capo) : Number(arr.capo), p.bpm ?? n(arr.bpm) ?? null, p.time ?? s(arr.time_signature) ?? null, now(), String(arr.id));
        this.deriveArrangementData(String(arr.id), chordpro, key);
      }
    });
  }

  deletePersonalSong(user: User, songId: string) {
    const row = this.db.prepare('SELECT * FROM songs WHERE id = ?').get(songId) as Row | undefined;
    if (!row) throw new NotFound('Song not found');
    if (String(row.owner_id) !== user.id || Number(row.is_private) !== 1) throw new Forbidden('You can only delete your own private songs');
    this.db.prepare('DELETE FROM songs WHERE id = ?').run(songId);
  }

  private categoryExists(slug: string) {
    return !!this.db.prepare('SELECT 1 FROM categories WHERE slug = ?').get(slug);
  }

  /** If chords were written as capo shapes, move them to concert pitch. Returns concert chordpro + key. */
  private toConcert(chordpro: string, p: SubmissionPayload): { chordpro: string; key: string } {
    const writtenKey = this.resolveKey(p.key, chordpro);
    const capo = clampCapo(p.capo);
    if (!p.chordsAreShapes || capo === 0) return { chordpro, key: writtenKey };
    const r = transposeChordProText(chordpro, capo, parseKey(writtenKey) ?? undefined);
    return { chordpro: r.text, key: keyToSymbol(r.key) };
  }

  private resolveKey(key: string | undefined, chordpro: string): string {
    if (key && parseKey(key)) return key;
    const seq = chordSequence(parseChordPro(chordpro));
    if (!seq.length) throw new BadRequest('No chords found. Put chords in [brackets] or on a line above the lyrics.');
    return keyToSymbol(arrange(seq, undefined, {}).originalKey);
  }

  // ── Community submissions ──────────────────────────────────────────────────
  submit(user: User, type: SubmissionType, p: SubmissionPayload): Submission {
    const id = uid('sub');
    const t = now();
    let songId = p.songId ?? null;
    let arrangementId: string | null = null;

    if (type === 'request') {
      if (!p.title?.trim()) throw new BadRequest('Song title is required');
      const key = normalize(`${p.title} ${p.artistName ?? ''}`);
      const existing = this.db.prepare("SELECT * FROM submissions WHERE type = 'request' AND request_key = ? AND status = 'pending'").get(key) as Row | undefined;
      if (existing) {
        this.db.prepare('INSERT OR IGNORE INTO submission_votes (submission_id, user_id) VALUES (?,?)').run(String(existing.id), user.id);
        return this.submissionById(String(existing.id));
      }
      this.db.prepare('INSERT INTO submissions (id, type, status, payload, song_id, submitted_by, request_key, created_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(id, type, 'pending', JSON.stringify({ title: p.title.trim(), artistName: p.artistName?.trim(), songId: p.songId, notes: p.notes }), songId, user.id, key, t);
      this.db.prepare('INSERT INTO submission_votes (submission_id, user_id) VALUES (?,?)').run(id, user.id);
      return this.submissionById(id);
    }

    if (!p.chordpro?.trim()) throw new BadRequest('Chords are required');
    let chordpro = toChordPro(p.chordpro);
    const lyricsAuthorised = !!p.lyricsAuthorised && !!p.rightsConfirmation?.trim();
    // Without a rights confirmation we never store the lyrics, only the chords.
    if (!lyricsAuthorised) chordpro = serializeChordPro(stripLyrics(parseChordPro(chordpro)));
    const converted = this.toConcert(chordpro, p);
    chordpro = converted.chordpro;
    const key = converted.key;
    const payload: SubmissionPayload = { ...p, chordpro, key, lyricsAuthorised, chordsAreShapes: false };

    tx(this.db, () => {
      if (type === 'new-song') {
        if (!p.title?.trim()) throw new BadRequest('Song title is required');
        songId = uid('s');
        this.insertSong({
          id: songId, slug: this.uniqueSongSlug(p.title), title: p.title.trim(), titleHebrew: p.titleHebrew?.trim() || undefined, altTitles: [],
          artistIds: this.artistIdsFor(p.artistName), categories: (p.categories ?? []).filter((c) => this.categoryExists(c)),
          language: p.language ?? 'hebrew',
          rights: lyricsAuthorised
            ? { lyrics: 'user-owned', music: 'user-owned', basis: `Submitter's confirmation: ${p.rightsConfirmation}` }
            : { lyrics: 'not-displayed', music: 'unknown', basis: 'Chords only; lyrics not stored.' },
          ownerId: user.id, isPrivate: true,
        });
      } else if (type === 'arrangement' || type === 'easier-version' || type === 'correction') {
        if (!songId) throw new BadRequest('songId is required');
        const song = this.db.prepare('SELECT * FROM songs WHERE id = ?').get(songId) as Row | undefined;
        if (!song) throw new NotFound('Song not found');
        if (Number(song.is_private) === 1) throw new BadRequest('Private songs cannot receive submissions');
        if (type === 'correction') {
          if (!p.arrangementId || !this.db.prepare('SELECT 1 FROM arrangements WHERE id = ? AND song_id = ?').get(p.arrangementId, songId)) {
            throw new BadRequest('A correction needs the arrangement it corrects');
          }
          arrangementId = p.arrangementId;
        }
      }
      if (type !== 'correction') {
        arrangementId = uid('r');
        this.insertArrangement({
          id: arrangementId, songId: songId!, name: type === 'easier-version' ? 'Easier version' : 'Community arrangement',
          key, capo: clampCapo(p.capo), bpm: p.bpm, time: p.time ?? '4/4', status: 'pending',
          source: { type: 'community', credit: user.displayName }, lyricsAuthorised, chordpro, createdBy: user.id, createdAt: t, updatedAt: t,
        });
      }
      this.db.prepare('INSERT INTO submissions (id, type, status, payload, song_id, arrangement_id, submitted_by, created_at) VALUES (?,?,?,?,?,?,?,?)')
        .run(id, type, 'pending', JSON.stringify(payload), songId, arrangementId, user.id, t);
    });
    return this.submissionById(id);
  }

  submissionById(id: string): Submission {
    const r = this.db.prepare('SELECT s.*, u.display_name AS submitter_name, (SELECT COUNT(*) FROM submission_votes v WHERE v.submission_id = s.id) AS votes FROM submissions s JOIN users u ON u.id = s.submitted_by WHERE s.id = ?').get(id) as Row | undefined;
    if (!r) throw new NotFound('Submission not found');
    return {
      id: String(r.id), type: r.type as SubmissionType, status: r.status as Submission['status'],
      payload: { ...json<SubmissionPayload>(s(r.payload), {}), songId: s(r.song_id), arrangementId: s(r.arrangement_id) },
      submittedBy: String(r.submitted_by), submitterName: String(r.submitter_name), reviewNote: s(r.review_note),
      createdAt: String(r.created_at), reviewedAt: s(r.reviewed_at), votes: Number(r.votes),
    };
  }

  submissionsBy(userId: string): Submission[] {
    return (this.db.prepare('SELECT id FROM submissions WHERE submitted_by = ? ORDER BY created_at DESC').all(userId) as Row[]).map((r) => this.submissionById(String(r.id)));
  }

  submissions(status: Submission['status'] = 'pending'): Submission[] {
    return (this.db.prepare('SELECT id FROM submissions WHERE status = ? ORDER BY created_at').all(status) as Row[]).map((r) => this.submissionById(String(r.id)));
  }

  topRequests(limit = 20): Submission[] {
    return (this.db.prepare(`SELECT s.id, (SELECT COUNT(*) FROM submission_votes v WHERE v.submission_id = s.id) AS votes FROM submissions s
      WHERE type = 'request' AND status = 'pending' ORDER BY votes DESC, created_at LIMIT ?`).all(limit) as Row[]).map((r) => this.submissionById(String(r.id)));
  }

  approve(reviewer: User, id: string, status: 'community' | 'verified', note?: string): Submission {
    const sub = this.submissionById(id);
    if (sub.status !== 'pending') throw new BadRequest('Already reviewed');
    tx(this.db, () => {
      const t = now();
      if (sub.type === 'new-song' && sub.payload.songId) {
        this.db.prepare('UPDATE songs SET is_private = 0, owner_id = NULL, updated_at = ? WHERE id = ?').run(t, sub.payload.songId);
      }
      if (sub.type === 'correction' && sub.payload.arrangementId && sub.payload.chordpro) {
        const arr = this.db.prepare('SELECT * FROM arrangements WHERE id = ?').get(sub.payload.arrangementId) as Row;
        this.db.prepare('INSERT INTO arrangement_revisions (id, arrangement_id, chordpro, key, changed_by, note, created_at) VALUES (?,?,?,?,?,?,?)')
          .run(uid('v'), String(arr.id), String(arr.chordpro), String(arr.key), sub.submittedBy, `correction ${id}`, t);
        const keepLyrics = Number(arr.lyrics_authorised) === 1 || !!sub.payload.lyricsAuthorised;
        const chordpro = keepLyrics ? sub.payload.chordpro : serializeChordPro(stripLyrics(parseChordPro(sub.payload.chordpro)));
        this.db.prepare('UPDATE arrangements SET chordpro = ?, key = ?, status = ?, updated_at = ? WHERE id = ?')
          .run(chordpro, sub.payload.key ?? String(arr.key), status, t, String(arr.id));
        this.deriveArrangementData(String(arr.id), chordpro, sub.payload.key ?? String(arr.key));
      } else if (sub.payload.arrangementId && sub.type !== 'request') {
        this.db.prepare('UPDATE arrangements SET status = ?, updated_at = ? WHERE id = ?').run(status, t, sub.payload.arrangementId);
        if (sub.payload.songId) this.db.prepare('UPDATE songs SET catalog_only = 0 WHERE id = ?').run(sub.payload.songId);
      }
      if (status === 'verified' && sub.payload.arrangementId) {
        this.db.prepare('UPDATE arrangements SET verified_by = ?, verified_at = ? WHERE id = ?').run(reviewer.id, t, sub.payload.arrangementId);
      }
      this.db.prepare("UPDATE submissions SET status = 'approved', review_note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?").run(note ?? null, reviewer.id, t, id);
    });
    this.invalidateCatalog();
    return this.submissionById(id);
  }

  reject(reviewer: User, id: string, note: string): Submission {
    const sub = this.submissionById(id);
    if (sub.status !== 'pending') throw new BadRequest('Already reviewed');
    tx(this.db, () => {
      if (sub.type === 'new-song' && sub.payload.songId) this.db.prepare('DELETE FROM songs WHERE id = ? AND is_private = 1').run(sub.payload.songId);
      else if (sub.type !== 'correction' && sub.payload.arrangementId) this.db.prepare("DELETE FROM arrangements WHERE id = ? AND status = 'pending'").run(sub.payload.arrangementId);
      this.db.prepare("UPDATE submissions SET status = 'rejected', review_note = ?, reviewed_by = ?, reviewed_at = ?, arrangement_id = CASE WHEN type = 'correction' THEN arrangement_id ELSE NULL END WHERE id = ?")
        .run(note, reviewer.id, now(), id);
    });
    this.invalidateCatalog();
    return this.submissionById(id);
  }

  setArrangementStatus(reviewer: User, arrangementId: string, status: ArrangementStatus) {
    const r = this.db.prepare('SELECT 1 FROM arrangements WHERE id = ?').get(arrangementId);
    if (!r) throw new NotFound('Arrangement not found');
    this.db.prepare('UPDATE arrangements SET status = ?, verified_by = CASE WHEN ? = \'verified\' THEN ? ELSE verified_by END, verified_at = CASE WHEN ? = \'verified\' THEN ? ELSE verified_at END, updated_at = ? WHERE id = ?')
      .run(status, status, reviewer.id, status, now(), now(), arrangementId);
    this.invalidateCatalog();
  }

  rate(userId: string, arrangementId: string, stars: number) {
    if (!this.db.prepare("SELECT 1 FROM arrangements WHERE id = ? AND status != 'pending'").get(arrangementId)) throw new NotFound('Arrangement not found');
    this.db.prepare(`INSERT INTO ratings (user_id, arrangement_id, stars, created_at) VALUES (?,?,?,?)
      ON CONFLICT(user_id, arrangement_id) DO UPDATE SET stars = excluded.stars`).run(userId, arrangementId, stars, now());
    this.invalidateCatalog();
  }

  report(userId: string | null, arrangementId: string, reason: Report['reason'], details: string): Report {
    if (!this.db.prepare('SELECT 1 FROM arrangements WHERE id = ?').get(arrangementId)) throw new NotFound('Arrangement not found');
    const id = uid('rep');
    this.db.prepare('INSERT INTO reports (id, arrangement_id, user_id, reason, details, created_at) VALUES (?,?,?,?,?,?)').run(id, arrangementId, userId, reason, details, now());
    return this.reports('open').find((r) => r.id === id)!;
  }

  reports(status: Report['status'] = 'open'): Report[] {
    return (this.db.prepare(`SELECT r.*, a.song_id, u.display_name AS reporter FROM reports r JOIN arrangements a ON a.id = r.arrangement_id
      LEFT JOIN users u ON u.id = r.user_id WHERE r.status = ?
      ORDER BY CASE WHEN r.reason = 'copyright' THEN 0 ELSE 1 END, r.created_at`).all(status) as Row[]).map((r) => ({
      id: String(r.id), arrangementId: String(r.arrangement_id), songId: String(r.song_id), reason: r.reason as Report['reason'],
      details: String(r.details), status: r.status as Report['status'], createdAt: String(r.created_at), reporterName: s(r.reporter),
    }));
  }

  resolveReport(reviewer: User, id: string) {
    this.db.prepare("UPDATE reports SET status = 'resolved', resolved_by = ?, resolved_at = ? WHERE id = ?").run(reviewer.id, now(), id);
  }

  stats() {
    const c = (sql: string) => (this.db.prepare(sql).get() as { c: number }).c;
    return {
      songs: c('SELECT COUNT(*) AS c FROM songs WHERE is_private = 0'),
      playable: c("SELECT COUNT(DISTINCT song_id) AS c FROM arrangements WHERE status != 'pending'"),
      arrangements: c("SELECT COUNT(*) AS c FROM arrangements WHERE status != 'pending'"),
      verified: c("SELECT COUNT(*) AS c FROM arrangements WHERE status = 'verified'"),
      pendingSubmissions: c("SELECT COUNT(*) AS c FROM submissions WHERE status = 'pending' AND type != 'request'"),
      openReports: c("SELECT COUNT(*) AS c FROM reports WHERE status = 'open'"),
      users: c('SELECT COUNT(*) AS c FROM users'),
    };
  }
}

function clampCapo(c: number | undefined): number {
  if (c === undefined || !Number.isFinite(c)) return 0;
  return Math.max(0, Math.min(12, Math.round(c)));
}
