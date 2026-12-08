# Content policy

Kinor exists to help people play songs, and it has to respect the people who wrote them. This file states the rules the app enforces and the decisions that are still open.

## Arrangement status

Every arrangement carries one of four statuses. The status is shown next to the chart everywhere it appears: song page, play-along and lists.

| Status | Meaning | Who sets it |
|---|---|---|
| **Verified** | A reviewer checked the chart against a reliable reference (the official recording, a licensed songbook, or the composer). | Reviewer or admin only |
| **Community** | Sent by a user and approved by a reviewer as reasonable, but not checked against a reference. | Reviewer on approval |
| **Awaiting review** | Sent and waiting for a reviewer. Only the sender and reviewers can see it. | Automatic on submission |
| **Unverified** | Visible, but nobody has checked it against a reference. Every chart from the songbook starts here. | Default for seed content |

A chart is never marked Verified automatically. Approving a submission makes it Community unless the reviewer explicitly chooses "Approve as verified".

## What ships with the app

The whole catalogue is **Kumzitz Book 1** by Josh Davidovici (every page carries "Josh Davidovici copyright ©"), supplied by the project owner, who asked for the app to be built from this book only. **Josh Davidovici has given permission to publish the book in Kinor** (reported by the project owner, 8 December 2026).

* **105 songs, 117 arrangements.** The book has 106 song pages; Maskil Li'asaf is printed twice (pages 90 and 92) and kept once. Where the book gives a second key or a second version (Higher key, Lower key, Version 2, Variation, Simplified version), it becomes a second arrangement of the same song.
* **Exactly as printed.** Titles, credited artists, lyrics, chord symbols, chord positions, labels ("2nd time", "Into the high part") and the author's notes come from the book. The importer places each chord over the letter it is printed above, using positions in the PDF. Hand corrections are listed one by one in `scripts/book_fixes.py`, each checked against the printed page. A test turns every chart back into the printed shapes and compares them with the book's chords.
* **Keys and capos.** The book prints the chord shapes you play and a "Capo:" line that is a number, a range ("0-5") or a minimum ("2+"). Kinor stores concert pitch, so it picks a capo per song: the number if there is one; within a range, the capo that gives the key on the book's "Key:" line; otherwise the lowest. With that capo the song page shows the printed shapes. The page also shows the book's own Key and Capo lines next to the credit.
* **Status.** Every chart is **Unverified**: nobody has checked it for Kinor against a recording.
* **Not from the book:** the categories "More than one version", "Niggunim" (titles with "Niggun") and "Yiddish" (read from the lyrics), and the song language used by the language filter.

## Lyrics

* The songbook's lyrics are shown as printed, with Josh Davidovici's permission for the book. Each song's own rights status (words and melody) stays recorded as **unknown**: those belong to the songs' writers and publishers, and the book's permission does not settle them. See open question 1.
* For anything users add, lyrics are shown only when the sender confirmed they have the right to share them (the confirmation and its stated basis are stored with the submission).
* If the sender does not confirm rights, the server strips the lyrics and keeps only chords and section labels.
* Personal songs a user enters for themselves stay private to that user and are never published.

## Audio

All sound in Kinor is synthesised in the browser: chord strums, arpeggios, metronome clicks and tuning notes. Kinor does not stream or host commercial recordings. Recordings are reached only through Spotify: a "Listen on Spotify" link, and a "Play here" button that opens Spotify's own embedded player (the player Spotify provides for this purpose; playback follows the listener's Spotify account and Spotify's terms).

## Album covers

* A song shows a cover only when a Spotify track has the same title and is credited to the artist the book credits. Where no such track was found, the song gets a designed cover (its name on a colour), never a guessed one.
* Covers and artist photos are shown from Spotify's image servers with a link back to the track or artist, and the song page says "Cover art from Spotify". Kinor does not copy, store or edit the images.
* A cover only identifies the recording. It does not mean the book's chords match that recording.

## Guitar Academy

* Lesson texts, chord fingerings, drills, strumming patterns and theory topics were written for Kinor. Every fingering is checked against the theory engine (each shape must contain the chord's notes).
* Song-based lessons use only the catalogue's own arrangements. They show the same Unverified status, and lyrics appear only where the catalogue shows them. The suggested strumming pattern is labelled as a suggestion, not as how the song was recorded.
* Progress is never claimed beyond what was measured. Self-assessed results are labelled as such. The app does not claim to judge finger placement from audio.

## Sources Kinor does not use

Kinor does not scrape chord sites or lyric databases. The one bulk import, Kumzitz Book 1, was done at the project owner's request from a copy they supplied, with Josh Davidovici's permission. Any further bulk import needs written permission from the rights holder first.

## Reports and takedowns

* Anyone can report an arrangement, signed in or not: a wrong chord, wrong lyrics, a wrong key or capo, a copyright concern, or something else.
* Copyright reports are listed first in the reviewer queue. A reviewer can take an arrangement down at once by setting its status to "Hidden from the public (awaiting review)". Reviewers still see a hidden arrangement and can restore it.
* Every change to an arrangement is kept as a revision with author and date.

## Open questions that need a decision

1. **Songwriters' and publishers' rights.** Josh Davidovici has given permission for the book (8 December 2026).
   * Keep a copy of that permission, written if possible, with the project records.
   * The words and melodies of most songs still belong to their writers or music publishers. Before a large public launch, decide whether to seek their agreement, or a licence through an aggregator.
   * Until then, rights holders can report a song with "Copyright concern" and a reviewer can take it down at once.
2. **Musical verification.** A guitarist should check the 117 arrangements, starting with the songs whose capo came from a range (see the "printed:" note on each song), before any is marked Verified.
3. **Book inconsistencies to confirm.** Nishmas prints "Key: Gm" over chords in Am with no capo; Bisheim Hashem (Benny Friedman) prints "Key: Em" over chords in C with "Capo: 2+" (Kinor uses capo 2 for both versions); Yedid Nefesh and Shiru Lamelech print the key of their second version on the first. Kinor shows the chords as printed in each case.
4. **Reviewer appointments.** Decide who may be a reviewer and who may mark charts Verified.
