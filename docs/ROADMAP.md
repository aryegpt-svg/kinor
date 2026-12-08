# Roadmap

## Phase 1: Foundations ✅

* Monorepo, TypeScript, tests.
* Music theory engine: spelled notes, keys including Jewish modes, 35 chord qualities, key-aware transposition, voicing library with validation and difficulty, capo ranking, Make It Easier, key detection, ChordPro and chords-over-lyrics parsing, strumming patterns.
* Domain types, Hebrew-aware search.

## Phase 2: Product ✅ (this delivery)

* Server: SQLite schema, auth, library, songbooks, sharing, personal songs, submissions, review queue, ratings, reports, takedown, revisions.
* Web app:
  * home, browse by category and artist, smart search
  * song page: sheet and diagram views, Make It Easier, transpose, capo selector with ranked suggestions, chord dialog with alternative shapes and saved preferences
  * play-along (manual, auto-scroll, hands-free)
  * chord dictionary, strumming patterns, tuner, metronome, capo calculator
  * library, songbook templates (Shabbos, Kumzitz, Wedding, Yom Tov, set list), upload and editor, community requests, reviewer pages
  * dark mode, phone layout, print styles, offline caching
* Single-file device-only preview.
* Catalogue replaced by Kumzitz Book 1 (105 songs, 117 arrangements), imported from the PDF with chord positions as printed, plus a version switch for songs the book gives in two keys or versions.
* Album covers from Spotify for 76 songs and artist photos, designed covers for the rest; cover shelves on Home, cover grids on Browse and artist pages, a Spotify link and embedded player on song pages.
* Get the app: installable web app (manifest, icons, iOS steps) and the single-file download at `/download/kinor.html`.

## Guitar Academy ✅

* Onboarding (level, goals, daily and weekly minutes, all changeable later) and a five-level path of 54 lessons.
* Chord trainer, transition trainer with one-minute changes and adaptive tempo, and a strumming school (pop, kumzitz, Shabbos, 3/4, 6/8, fingerpicking).
* Daily practice sessions of 5 to 30 minutes. History and streaks.
* "Learn this song" on every song page. Music theory topics, level assessments, a rhythm test, a progress dashboard, a weekly challenge and achievements.
* Progress is stored per account (`academy_progress`) and on the device for guests.
* Next:
  * a review of the lesson texts by a guitar teacher
  * testing the microphone checks on real devices and calibrating them
  * teacher or class views
  * more songs whose permission is confirmed, for the song-based lessons

## Phase 3: Content and trust (next)

Needs decisions from the project owner (see [CONTENT_POLICY.md](CONTENT_POLICY.md#open-questions-that-need-a-decision)).

* Permission from Josh Davidovici for Kumzitz Book 1 ✅ (8 December 2026). Next: agreements with the songs' writers and publishers (or a licensing aggregator), with a licence reference stored per arrangement.
* Musician verification of the 117 book arrangements. Mark them Verified only after that check.
* Further books or repertoire, each with permission, sourced and reviewed.
* Reviewer tools: side-by-side diff for corrections, reviewer roles per category, trust levels for frequent contributors.
* Email: verification, password reset, notifications when a submission is reviewed.
* Export and import of a device library (JSON or ChordPro zip) so preview users can move to an account.

## Phase 4: Scale and reach

* Postgres and a search service with a Hebrew analyser. CDN for the web build.
* Background sync for library changes made offline; native app-store builds if wanted (they need a developer account and signing).
* Native wrappers (Capacitor) for app stores, Bluetooth pedal pairing tips, and better wake-lock handling on iOS.
* Licensed audio and video embeds from rights holders.
* Hebrew interface (RTL UI), and Yiddish and French interface strings.
* Set-list mode for bands: shared live songbook, leader controls key and section for everyone.
* Automated browser tests in CI, accessibility audit, performance budget.
