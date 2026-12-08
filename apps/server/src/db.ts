/**
 * SQLite storage (node:sqlite). The schema is plain SQL, written to port to
 * PostgreSQL without changes beyond types (TEXT ids, ISO-8601 timestamps, JSON in TEXT).
 */
import { DatabaseSync } from 'node:sqlite';

export type DB = DatabaseSync;

const MIGRATIONS: string[] = [
  /* 1: initial schema */ `
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user','reviewer','admin')),
    skill_level TEXT NOT NULL DEFAULT 'beginner' CHECK (skill_level IN ('beginner','intermediate','advanced')),
    created_at TEXT NOT NULL
  );
  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    expires_at TEXT NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);

  CREATE TABLE categories (
    slug TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    name_hebrew TEXT,
    description TEXT,
    position INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE artists (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    name_hebrew TEXT,
    aliases TEXT NOT NULL DEFAULT '[]',
    description TEXT,
    categories TEXT NOT NULL DEFAULT '[]'
  );
  CREATE TABLE albums (
    id TEXT PRIMARY KEY,
    artist_id TEXT REFERENCES artists(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    year INTEGER
  );
  CREATE TABLE songs (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    title_hebrew TEXT,
    alt_titles TEXT NOT NULL DEFAULT '[]',
    album_id TEXT REFERENCES albums(id) ON DELETE SET NULL,
    album TEXT,
    year INTEGER,
    composer TEXT,
    lyricist TEXT,
    language TEXT NOT NULL DEFAULT 'hebrew',
    description TEXT,
    rights_lyrics TEXT NOT NULL DEFAULT 'unknown',
    rights_music TEXT NOT NULL DEFAULT 'unknown',
    rights_basis TEXT NOT NULL DEFAULT '',
    catalog_only INTEGER NOT NULL DEFAULT 0,
    owner_id TEXT REFERENCES users(id) ON DELETE CASCADE,
    is_private INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX songs_owner ON songs(owner_id);
  CREATE TABLE song_artists (
    song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    artist_id TEXT NOT NULL REFERENCES artists(id) ON DELETE CASCADE,
    position INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (song_id, artist_id)
  );
  CREATE INDEX song_artists_artist ON song_artists(artist_id);
  CREATE TABLE song_categories (
    song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    category_slug TEXT NOT NULL REFERENCES categories(slug) ON DELETE CASCADE,
    PRIMARY KEY (song_id, category_slug)
  );
  CREATE INDEX song_categories_cat ON song_categories(category_slug);

  CREATE TABLE arrangements (
    id TEXT PRIMARY KEY,
    song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    name TEXT NOT NULL DEFAULT 'Standard',
    key TEXT NOT NULL,
    capo INTEGER NOT NULL DEFAULT 0 CHECK (capo BETWEEN 0 AND 12),
    bpm INTEGER,
    time_signature TEXT,
    strumming TEXT,
    status TEXT NOT NULL CHECK (status IN ('verified','community','pending','unverified')),
    source_type TEXT NOT NULL DEFAULT 'community',
    source_credit TEXT NOT NULL DEFAULT '',
    source_note TEXT,
    lyrics_authorised INTEGER NOT NULL DEFAULT 0,
    chordpro TEXT NOT NULL,
    created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    verified_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    verified_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX arrangements_song ON arrangements(song_id);
  CREATE INDEX arrangements_status ON arrangements(status);
  -- Derived from chordpro on every save; used for indexing and section-level features.
  CREATE TABLE arrangement_sections (
    arrangement_id TEXT NOT NULL REFERENCES arrangements(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    type TEXT NOT NULL,
    label TEXT NOT NULL,
    chords TEXT NOT NULL,
    lyrics TEXT,
    PRIMARY KEY (arrangement_id, position)
  );
  CREATE TABLE arrangement_revisions (
    id TEXT PRIMARY KEY,
    arrangement_id TEXT NOT NULL REFERENCES arrangements(id) ON DELETE CASCADE,
    chordpro TEXT NOT NULL,
    key TEXT NOT NULL,
    changed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    note TEXT,
    created_at TEXT NOT NULL
  );
  CREATE TABLE capo_recommendations (
    arrangement_id TEXT NOT NULL REFERENCES arrangements(id) ON DELETE CASCADE,
    level TEXT NOT NULL,
    capo INTEGER NOT NULL,
    shape_key TEXT NOT NULL,
    barre_chords INTEGER NOT NULL,
    score REAL NOT NULL,
    computed_at TEXT NOT NULL,
    PRIMARY KEY (arrangement_id, level)
  );
  -- Chords used in the catalogue, and community/custom fingerings beyond the built-in library.
  CREATE TABLE chords (
    symbol TEXT PRIMARY KEY,
    root TEXT NOT NULL,
    quality TEXT NOT NULL,
    bass TEXT
  );
  CREATE TABLE chord_fingerings (
    id TEXT PRIMARY KEY,
    chord_symbol TEXT NOT NULL,
    frets TEXT NOT NULL,
    fingers TEXT,
    label TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE favourites (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, song_id)
  );
  CREATE TABLE songbooks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'custom',
    description TEXT,
    share_token TEXT UNIQUE,
    is_shared INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX songbooks_user ON songbooks(user_id);
  CREATE TABLE songbook_items (
    songbook_id TEXT NOT NULL REFERENCES songbooks(id) ON DELETE CASCADE,
    song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    arrangement_id TEXT REFERENCES arrangements(id) ON DELETE SET NULL,
    position INTEGER NOT NULL,
    settings TEXT,
    added_at TEXT NOT NULL,
    PRIMARY KEY (songbook_id, song_id)
  );
  CREATE TABLE recent_plays (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    arrangement_id TEXT,
    played_at TEXT NOT NULL,
    PRIMARY KEY (user_id, song_id)
  );
  CREATE TABLE user_song_settings (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    song_id TEXT NOT NULL REFERENCES songs(id) ON DELETE CASCADE,
    settings TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, song_id)
  );
  CREATE TABLE user_chord_preferences (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    chord_key TEXT NOT NULL,
    frets TEXT NOT NULL,
    PRIMARY KEY (user_id, chord_key)
  );

  CREATE TABLE submissions (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('new-song','arrangement','correction','easier-version','request')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
    payload TEXT NOT NULL,
    song_id TEXT REFERENCES songs(id) ON DELETE CASCADE,
    arrangement_id TEXT REFERENCES arrangements(id) ON DELETE SET NULL,
    submitted_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    review_note TEXT,
    reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    request_key TEXT,
    created_at TEXT NOT NULL,
    reviewed_at TEXT
  );
  CREATE INDEX submissions_status ON submissions(status);
  CREATE INDEX submissions_request ON submissions(request_key);
  CREATE TABLE submission_votes (
    submission_id TEXT NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (submission_id, user_id)
  );
  CREATE TABLE ratings (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    arrangement_id TEXT NOT NULL REFERENCES arrangements(id) ON DELETE CASCADE,
    stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
    created_at TEXT NOT NULL,
    PRIMARY KEY (user_id, arrangement_id)
  );
  CREATE TABLE reports (
    id TEXT PRIMARY KEY,
    arrangement_id TEXT NOT NULL REFERENCES arrangements(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
    resolved_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL,
    resolved_at TEXT
  );
  CREATE INDEX reports_status ON reports(status);
  `,
  // 2: Guitar Academy progress, one JSON document per user.
  `
  CREATE TABLE academy_progress (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    state TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `,
];

export function openDb(path = ':memory:'): DB {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA foreign_keys = ON;');
  if (path !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  migrate(db);
  return db;
}

function migrate(db: DB) {
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER NOT NULL)');
  const row = db.prepare('SELECT version FROM schema_version').get() as { version: number } | undefined;
  let version = row?.version ?? 0;
  if (!row) db.prepare('INSERT INTO schema_version (version) VALUES (0)').run();
  for (let i = version; i < MIGRATIONS.length; i++) {
    tx(db, () => {
      db.exec(MIGRATIONS[i]);
      db.prepare('UPDATE schema_version SET version = ?').run(i + 1);
    });
    version = i + 1;
  }
}

export function tx<T>(db: DB, fn: () => T): T {
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}

export const now = () => new Date().toISOString();

export function json<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}
