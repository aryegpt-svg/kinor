# Architecture

Kinor is an npm-workspaces monorepo with four parts. Each part depends only on the parts listed above it:

```
packages/theory   pure TypeScript, no I/O       ← the music: correct, tested, reusable
packages/core     types, songbook catalogue, search ← the domain
apps/server       Fastify + SQLite              ← accounts, storage, community, review
apps/web          React 19 + Vite               ← the product
```

The theory engine has no UI, storage or network code. The web app, the server and any future mobile app all call it directly, so a capo or transposition result is the same everywhere.

## 1. Theory engine (`packages/theory`)

| Module | Responsibility |
|---|---|
| `notes.ts` | Spelled notes (letter + accidental), pitch classes, MIDI and frequency |
| `keys.ts` | Keys in major, minor (natural and harmonic), freygish (Ahava Rabbah), Dorian (close to Mi Sheberach), Mixolydian (Adonai Malach) and Phrygian. Signatures, conventional spelling, key distance. |
| `chords.ts` | Chord symbol parser and printer for 35 qualities (triads, sus, add, 6, 7ths, 9/11/13, altered, slash chords), notes and degrees |
| `transpose.ts` | Key-aware transposition with correct enharmonic spelling (B♭ in F, A♯ in F♯) |
| `guitar.ts` | Fret arrays, validation, finger assignment, barre detection, difficulty (1–5 stars), transition cost |
| `voicings.ts`, `voicing-data.ts` | Curated open and barre shapes, CAGED-derived movable shapes, and a constrained search for anything else. Each voicing is checked to contain exactly the chord's required notes. |
| `analysis.ts` | Key detection (weights diatonic fit, the first and last chord, and V→I cadences), Roman numerals, progression fingerprints |
| `arrange.ts` | Transposition, capo and Make It Easier together (below) |
| `sheet.ts` | ChordPro and chords-over-lyrics parsing, section detection, lyric stripping, serialisation, RTL detection |
| `rhythm.ts` | Strumming patterns (4/4, 3/4, 6/8, kumzitz, ballad, simcha, fingerpicking), count labels, pattern suggestion |

### Source, sounding and shape chords

The engine keeps three chord spaces apart. Most capo bugs come from mixing them up.

* **Source chord**: as written in the arrangement, at concert pitch in the original key.
* **Sounding chord**: what the audience hears, after transposition. A capo never changes it.
* **Shape chord**: what the guitarist fingers, which is the sounding chord minus the capo.

`arrange(sequence, key, { transpose, capo, level, authorCapo, preferences })` returns, for every source symbol, a `DisplayChord { sounding, shape, voicing, substitution? }` plus the sounding key, shape key, capo, ranked capo options and a plain-language explanation. The UI shows either shapes or concert chords. With capo 0 they are identical.

### Capo ranking

For each capo position from 0 to 7, the engine plans the whole song: it picks a voicing for every shape, then refines the picks so that neighbouring chords move easily. A plan's score adds up:

* the difficulty of each voicing, weighted by how often the chord is played
* transition cost between consecutive chords
* a penalty for each distinct full barre (heavier at Beginner)
* a small penalty that grows with the capo position, and a steep one from fret 7 up

The lowest score is recommended. The others are listed with their shape key, number of barre chords and a label ("Easiest", "Alternative", "Original shapes"). A manual capo always wins over the automatic choice.

### Make It Easier

Simplification happens in shape space, because that is where difficulty lives. Every substitution is mapped back to a sounding chord, so `sounding = shape + capo` always holds. Allowed substitutions keep the chord's harmonic function:

| Kind | Example | Rule |
|---|---|---|
| extension | G9 → G7, Cmaj9 → Cmaj7 | drop upper extensions |
| bass | D/F♯ → D | slash bass is optional on guitar |
| triad | Fmaj7 → F, Bm7 → Bm | reduce to the basic triad (Beginner) |
| sus | Dsus4 → D | play the chord it resolves to |
| dominant | G♯dim7 → E7 | a diminished 7th works as a rootless dominant |
| half-dim | Bm7♭5 → Dm | the minor triad a minor third up shares three of its four notes |
| colour | C → Cmaj7, Am → Am7 | added only when the easier shape has the extra note and it fits the key |

**Original** never substitutes. **Intermediate** only picks easier fingerings and capo positions. **Beginner** may substitute, and it explains every change ("F → Fmaj7: adds a soft E on top of the same chord"). A person's saved fingering for a shape (chord preferences) overrides the automatic choice at every level.

## 2. Core (`packages/core`)

* `types.ts`: Song, Artist, Category, Arrangement (with `status: verified | community | pending | unverified`, `lyricsAuthorised`, `rightsBasis`), Songbook, Submission, Report, User and SongSettings.
* `content/kumzitz-book-1/*.cho`: the 105 songs of Kumzitz Book 1 as ChordPro, chords as printed, with `{x_book_page}`, `{x_book_capo}` and `{key}` metadata and `{x_arrangement: Name}` where the book gives another version. Made by `scripts/import-book.py` (+ `scripts/book_fixes.py`) from the PDF and bundled into `src/book-data.ts` by `scripts/build-book-data.mjs`, so the server, the web app and the preview share them without file access.
* `book.ts`: turns the files into 4 categories, 48 artists, 105 songs and 117 arrangements (all **Unverified**). It chooses each capo from the book's Capo and Key lines and moves the printed shapes up to concert pitch; `seed.ts` exports the result.
* `covers.ts` and the generated `covers-data.ts`: the Spotify track and artist matches with image IDs. `songArt` and `artistArt` return full-size and thumbnail image URLs, the track or artist link and the embed URL.
* `search.ts`: an in-memory index used by both the server and the client. It strips niqqud and normalises Hebrew final letters. It matches transliteration variants by reducing Latin and Hebrew spellings to the same consonant skeleton (Shabbos/Shabbat, ch/kh/h, tz/ts, doubled letters, Ashkenazi tav), tolerates typos with trigrams, and searches progressions ("Am Dm E7" matches songs containing that progression in any key, through Roman-numeral fingerprints).

* `academy/`: Guitar Academy. Its content is the curriculum (5 levels, 54 lessons), 27 teaching chords with validated fingerings, 17 transition drills, 12 theory topics and level quizzes. Its logic is pure and unit-tested:
  * one versioned `AcademyState` per user, cleaned by `normalizeAcademy` and combined by `mergeAcademy`
  * chord status from evidence
  * adaptive transition tempo
  * tap-timing scoring
  * level requirements built from recorded results
  * recommendations
  * daily session plans
  * streaks and weekly totals
  * achievements
  * song learning plans built from the catalogue's shapes

  Every result records how it was measured: `self` (self-assessment), `tap` or `mic`.

## 3. Server (`apps/server`)

Fastify 5, `node:sqlite` and zod. A single process serves both `/api/*` and the built web app.

**Schema** (`db.ts`, versioned migrations): users, sessions, categories, artists, albums, songs, song_artists, song_categories, arrangements, arrangement_sections, arrangement_revisions, capo_recommendations, chords, chord_fingerings, favourites, songbooks, songbook_items, recent_plays, user_song_settings, user_chord_preferences, submissions, submission_votes, ratings, reports, academy_progress (one JSON document per user, normalised on write), schema_version.

**API**

| Area | Routes |
|---|---|
| Catalogue | `GET /api/catalog`, `/api/songs/:slug`, `/api/artists/:slug`, `/api/search`, `/api/suggest`, `/api/shared/:token` |
| Auth | `POST /api/auth/register`, `/login`, `/logout`, `GET /api/auth/me`, `PATCH /api/me` |
| Library | `GET /api/library`, `PUT/DELETE /api/favourites/:songId`, `POST /api/recent`, `PUT /api/settings/:songId`, `PUT /api/chord-preferences` |
| Songbooks | `POST /api/songbooks`, `PATCH/DELETE /api/songbooks/:id`, items, `POST /api/songbooks/:id/share` |
| Personal songs | `POST /api/my-songs`, `PATCH/DELETE /api/my-songs/:songId` |
| Community | `POST /api/submissions`, `GET /api/submissions/mine`, `GET /api/requests`, ratings, reports |
| Academy | `GET /api/academy`, `PUT /api/academy` (signed in; guests keep progress on the device, and it is merged into the account at sign-in) |
| Review | `GET /api/admin/submissions`, approve, reject, `PATCH /api/admin/arrangements/:id`, reports, resolve, stats |

**Security**

* Passwords are hashed with scrypt (salted, with parameters stored in the hash) and compared in constant time.
* Sessions use a random 32-byte token. Only its SHA-256 is stored. The cookie is HttpOnly and SameSite=Lax, Secure in production, and lasts 30 days.
* CSRF: every state-changing request must carry `X-Kinor-Client: web`. A cross-site form cannot set that header.
* Rate limits apply to auth attempts and writes. All input is validated with zod.
* Lyrics are stripped from any submission whose sender has not confirmed the right to share them. Private songs, and the artist names typed into them, never reach the public catalogue. Reviewers see a private song only while a submission for it is pending.

## 4. Web app (`apps/web`)

React 19 with no UI framework. The CSS design system is in `src/styles.css` (warm off-white, charcoal and one gold accent, with a full dark theme).

* **Two modes from one codebase.** `server` mode uses path routing and `HttpApi`. `local` mode is the single-file preview: it uses hash routing and `LocalApi`, which keeps the library, songbooks and personal songs in localStorage (in memory if storage is blocked). Features that need a server or a microphone explain why they are missing instead of failing.
* **State** (`lib/store.tsx`) holds the catalogue, search index, user, library and toasts. Per-song settings (level, transpose, capo) are saved per account, or on the device for guests.
* **Audio** (`lib/audio.ts`) uses Karplus-Strong string synthesis for chords, arpeggios, strums and reference tones, plus a look-ahead scheduler for the metronome and strumming playback. It uses no recordings at all.
* **Tuner** (`lib/tuner.ts`) runs YIN pitch detection on microphone input and supports 8 tunings.
* **Play-along** has three modes: manual, auto-scroll and hands-free. Auto-scroll timing is estimated from chord count × beats × tempo, then adjusted by a per-song speed. The page also supports a count-in, a screen wake lock, keyboard and Bluetooth page-turner pedals, tap zones and Web Speech voice commands where the browser supports them.
* **Guitar Academy** has these pages: `pages/Academy*.tsx`, `components/AcademyKit.tsx` and `components/AcademyCharts.tsx`. `lib/academy.tsx` loads progress for the signed-in user, or from the device for a guest. It merges guest progress at sign-in, saves after a short pause and awards achievements. The microphone pitch check reuses the tuner's YIN detector string by string; the strum-timing test can listen for strum onsets. Both are offered only where a microphone is available. Mic results are labelled as approximate, and self-assessment is always available as an alternative.
* **Covers** (`components/Covers.tsx`): song covers, designed covers when there is no match or the image fails to load, artist avatars (photo, else a mosaic of their covers), swipeable shelves with arrow buttons and keyboard scrolling, blurred cover backdrops and the Spotify link and player. Home is built from shelves; Browse and artist pages show a cover grid with a list view.
* **Getting the app** (`pages/GetApp.tsx`, `lib/install.ts`): installs through the browser's install prompt where offered, with Add to Home Screen steps for iOS, and links to the single-file download.
* **Offline** (server mode): a service worker caches the app shell, catalogue and opened songs. The "Save for offline" action in the library prefetches every song in your library. Account and library API responses are never cached.

## 5. Tests

* `packages/theory/test`: 77 tests. They cover spelling, transposition in every key, chord parsing, voicing validity (each shape contains the chord's notes), capo/shape/sounding consistency, simplification that keeps function, key detection and ChordPro parsing.
* `packages/core/test`: 32 tests, including 16 for Guitar Academy (fingering validity, mastery rules, adaptive tempo, rhythm scoring, session plans, streaks, merging), for the songbook catalogue (every chart shows exactly the printed chords at its capo, keys and capos read from the book, book-data.ts in sync) and search (transliteration, typos, progressions).
* `apps/server/test`: 19 API tests for auth, CSRF, ownership, privacy, sharing, the full submission → review → publish workflow, ratings, reports, takedown and Academy progress (sign-in required, cleaned on save, kept separate per user).
* `tests/e2e`: Playwright walkthroughs of the server build and the preview build at desktop, tablet and phone widths. They cover search, song tools, play-along, library, sharing, private songs, the submission → approval flow, Guitar Academy (onboarding, chord trainer, "Learn this song", guest progress merged into a new account and kept after reload), layout overflow and console errors. They run by hand for now, not in CI.

## 6. Scaling plan

| Now | When it is needed |
|---|---|
| SQLite in one file | Postgres (the store layer is the only module that speaks SQL) |
| In-memory search | Postgres trigram/FTS, or Meilisearch/Typesense with a Hebrew analyser |
| One Node process | Several stateless API instances behind a load balancer (sessions are in the DB) |
| Static files served by Fastify | A CDN for the web build |
| Synthesised audio only | Licensed audio and video embeds through rights-holder partners |
| Manual review queue | Reviewer roles per category, trust levels, diff view, email notifications |
