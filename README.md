# Kinor · כינור

Guitar chords for Jewish music. The catalogue is the 105 songs of **Kumzitz Book 1** by Josh Davidovici.

Kinor lets you change a song's key, find the best capo, make hard chords easier while keeping the harmony, and play along with auto-scroll or hands-free. It also has a chord dictionary, strumming patterns, a tuner, a metronome, personal songbooks and a community review workflow.

**Guitar Academy** is a learning path built on the same chords, songs and accounts. It has five levels of lessons, a chord trainer, a transition trainer with adaptive tempo, a strumming school, timed daily practice with streaks, step-by-step "Learn this song" from any song page, music theory, assessments, a progress dashboard and achievements. A chord counts as mastered only on evidence, never on a single click: clean string-by-string checks on two different days, a one-minute-changes score and your own confidence rating. Microphone checks are offered where available. Where the app cannot verify something technically (finger placement, for example), it asks you to assess yourself and labels the result that way.

> **Content status.** Every chart comes from Kumzitz Book 1 (© Josh Davidovici), converted from the PDF with chords and lyrics as printed, and marked **Unverified** (not yet checked by a musician). Josh Davidovici has given permission to publish the book in Kinor. The songs' words and melodies belong to their writers and publishers, whose rights are separate from the book's. See [docs/CONTENT_POLICY.md](docs/CONTENT_POLICY.md).

## Quick start

Requirements: Node.js 22.13 or newer (the server uses the built-in `node:sqlite` module without a flag).

```bash
npm install
npm test                      # theory engine, catalogue/search and API tests
npm run build                 # web app → apps/web/dist, server → apps/server/dist
KINOR_ADMIN_EMAIL=you@example.com KINOR_ADMIN_PASSWORD='a-long-password' npm start
# open http://localhost:8787
```

For development, run the API and the Vite dev server together:

```bash
npm run dev                   # API on :8787, web on :5173 (proxies /api)
```

### Single-file preview

```bash
npm run build:preview         # → apps/web/dist-preview/index.html
```

This builds the whole app as one self-contained HTML page that runs without the server. It uses hash routing, keeps your library in the browser (localStorage) and leaves out the parts that need a server or a microphone: accounts, sharing links, community submissions, review and the microphone tuner.

The same file is the downloadable app: `npm run build` builds it too, and the server offers it at `/download/kinor.html` (the **Get the app** page links to it). Served from the website, Kinor can also be installed as an app (web app manifest, PNG and maskable icons, service worker).

### Publishing the website (GitHub Pages)

```bash
npm run build:pages           # → apps/web/dist-pages/
```

This builds Kinor as a static website that installs as an app on phones and computers (manifest, icons and an offline service worker) and offers `Kinor.html` for download. Like the single-file version it keeps your library, songbooks and Academy progress on the device; accounts, sharing and community requests need the server. It works from any sub-path, such as `https://<user>.github.io/kinor/`.

`.github/workflows/pages.yml` runs the type check and tests, builds the site and publishes it on every push to `main`. Turn it on once in the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

### Album covers

76 of the 105 songs show the cover of the album their recording appears on, and the artists show their Spotify photo. The images are linked from Spotify (`i.scdn.co`), never copied into the repository, and each song links back to its recording on Spotify. The matches are listed in `content/spotify/tracks.txt` and `artists.txt`; `python3 scripts/spotify-covers.py` turns them into `packages/core/src/covers-data.ts` through Spotify's public oEmbed endpoint. Songs without a match get a designed cover with the song's name.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API (tsx watch) and web (Vite) together |
| `npm test` | All Vitest suites |
| `npm run typecheck` | TypeScript for server/packages and the web app |
| `npm run build` | Production web build and bundled server |
| `npm start` | Serves the API and the built web app |
| `npm run build:preview` | Device-only single-file build |

## Browser walkthroughs

Two Playwright scripts click through the app the way a person would and fail on any console error. They need Playwright with Chromium installed (`npm i -D playwright && npx playwright install chromium`).

```bash
# against a fresh server (see the header of the script for the admin account it expects)
node tests/e2e/server.cjs
# against the single-file preview
npm run build:preview && node tests/e2e/preview.cjs
```

Screenshots go to `test-results/`.

## Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `8787` | HTTP port |
| `HOST` | `0.0.0.0` | Bind address |
| `DATABASE_PATH` | `apps/server/kinor.db` | SQLite file. It is created and seeded on first start. A database seeded before the songbook import keeps its old songs: delete the file to reseed. |
| `STATIC_DIR` | `apps/web/dist` | Built web app to serve |
| `NODE_ENV` | | Set to `production` to mark cookies `Secure` (requires HTTPS) |
| `KINOR_ADMIN_EMAIL` / `KINOR_ADMIN_PASSWORD` | | Creates the account, or promotes an existing one, as admin (password of at least 8 characters) |

## The songbook

The songs live as ChordPro files in `packages/core/content/kumzitz-book-1/`, one per song, with the chords as printed (shapes) and the book's page, key and capo lines as metadata. To rebuild them from the PDF:

```bash
pip install pdfplumber
python3 scripts/import-book.py path/to/Kumzitz_book_1.pdf packages/core/content/kumzitz-book-1
npm run book:data             # bundle the files into packages/core/src/book-data.ts
```

`scripts/import-book.py` reads character positions from the PDF (bold Courier = chords, Courier = lyrics) and places each chord over the letter beneath it. `scripts/book_fixes.py` holds the hand corrections; the import stops if one no longer applies. `packages/core/src/book.ts` turns the files into songs and arrangements and works out each capo (see the content policy). The tests check that every chart, played with its capo, shows exactly the printed chords, and that `book-data.ts` matches the files.

## Project layout

```
packages/theory   Music theory engine (no UI, no I/O): notes, keys, chords, voicings,
                  transposition, capo ranking, Make It Easier, ChordPro, strumming
packages/core     Domain types, the songbook catalogue (content/kumzitz-book-1/*.cho), Hebrew-aware search,
                  Guitar Academy content and progress logic (src/academy)
apps/server       Fastify + SQLite: auth, library, songbooks, submissions, review
apps/web          React client (server mode and device-only preview mode)
docs/             Architecture, content policy, roadmap
```

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). What is done and what comes next: [docs/ROADMAP.md](docs/ROADMAP.md).
