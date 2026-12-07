# Roadmap

## Phase 1: Foundations ✅

* Monorepo, TypeScript, tests.
* Music theory engine: spelled notes, keys including Jewish modes, 35 chord qualities, key-aware transposition, voicing library with validation and difficulty, capo ranking, Make It Easier, key detection, ChordPro and chords-over-lyrics parsing, strumming patterns.
* Domain types, seed catalogue (14 categories, 19 artists, 33 songs, 12 public-domain charts), Hebrew-aware search.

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

## Phase 3: Content and trust (next)

Needs decisions from the project owner (see [CONTENT_POLICY.md](CONTENT_POLICY.md#open-questions-that-need-a-decision)).

* Musician verification of the 14 seed arrangements. Mark them Verified only after that check.
* Licensing: publisher agreements or a lyrics/chords licensing aggregator for contemporary repertoire. Store licence references per arrangement.
* More public-domain repertoire (zemiros, nigunim, Yom Tov), each one sourced and reviewed.
* Reviewer tools: side-by-side diff for corrections, reviewer roles per category, trust levels for frequent contributors.
* Email: verification, password reset, notifications when a submission is reviewed.
* Export and import of a device library (JSON or ChordPro zip) so preview users can move to an account.

## Phase 4: Scale and reach

* Postgres and a search service with a Hebrew analyser. CDN for the web build.
* Installable app polish (PWA install prompts, background sync for library changes made offline).
* Native wrappers (Capacitor) for app stores, Bluetooth pedal pairing tips, and better wake-lock handling on iOS.
* Licensed audio and video embeds from rights holders.
* Hebrew interface (RTL UI), and Yiddish and French interface strings.
* Set-list mode for bands: shared live songbook, leader controls key and section for everyone.
* Automated browser tests in CI, accessibility audit, performance budget.
