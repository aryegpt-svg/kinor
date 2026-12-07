# Kinor · כינור

Guitar chords for Jewish music: zemiros, kumzitz, nigunim, simcha and Yom Tov songs, along with Hebrew, Yiddish and international songs.

Kinor lets you change a song's key, find the best capo, make hard chords easier while keeping the harmony, and play along with auto-scroll or hands-free. It also has a chord dictionary, strumming patterns, a tuner, a metronome, personal songbooks and a community review workflow.

> **Content status.** The charts that ship with Kinor are our own harmonisations of public-domain melodies. Each one is marked **Unverified** until a musician checks it. Contemporary songs are listed in the catalogue only, with no chords or lyrics, until a licence or a reviewed community arrangement exists. See [docs/CONTENT_POLICY.md](docs/CONTENT_POLICY.md).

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
| `DATABASE_PATH` | `apps/server/kinor.db` | SQLite file. It is created and seeded on first start. |
| `STATIC_DIR` | `apps/web/dist` | Built web app to serve |
| `NODE_ENV` | | Set to `production` to mark cookies `Secure` (requires HTTPS) |
| `KINOR_ADMIN_EMAIL` / `KINOR_ADMIN_PASSWORD` | | Creates the account, or promotes an existing one, as admin (password of at least 8 characters) |

## Project layout

```
packages/theory   Music theory engine (no UI, no I/O): notes, keys, chords, voicings,
                  transposition, capo ranking, Make It Easier, ChordPro, strumming
packages/core     Domain types, seed catalogue, Hebrew-aware search
apps/server       Fastify + SQLite: auth, library, songbooks, submissions, review
apps/web          React client (server mode and device-only preview mode)
docs/             Architecture, content policy, roadmap
```

More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). What is done and what comes next: [docs/ROADMAP.md](docs/ROADMAP.md).
