"""
Hand corrections applied by import-book.py after conversion. Each was checked against the
printed page. Every `old` must occur in the converted file exactly once (or `count` times),
so a change in the importer that moves the text makes the import fail instead of silently
skipping a fix.

Directives used here, read by the app's build step (packages/core/scripts/build-book.mjs):
  {x_arrangement: Name}       start another arrangement of the same song (higher key, version 2...)
  {x_arrangement_capo: N}     capo for that arrangement, when the book gives one
  {x_capo: N}                 capo for the song's first arrangement, overriding the header rule
"""

# The book prints Maskil Li'asaf twice (pages 90 and 92), identical apart from the page.
DROP = ['maskil-li-asaf--yosef-chaim-shwekey-2.cho']

ALL = object()  # replace every occurrence

FIXES = {
    'el-hanaar-hazeh--shlomo-yehuda-rechnitz.cho': [
        ('{comment: *corr.}', '{comment: * The book marks this E "corr."}'),
    ],
    'hinei-onoichi--abie-rotenberg.cho': [
        ('Version 1-Based on the original\n', '{x_arrangement: Version 1 (based on the original)}\n'),
        ('{comment: Version 2}\n',
         '{comment: Feel free to mix and match. Also, note that chords may depend on how you sing it.}\n\n'
         '{x_arrangement: Version 2}\n'),
        ('Vih[Am]eishiv leiv [G]avos\n\nLeiv', 'Vih[Am]eishiv leiv [G]avos\nLeiv'),
        ('Feel free to mix and match.\n{comment: Also, note that chords may depend on how you sing it.}',
         '{comment: Feel free to mix and match. Also, note that chords may depend on how you sing it.}'),
    ],
    'lev-tahor--abie-rotenberg.cho': [
        ('Variation (more minor-y feel):\n\n', '{x_arrangement: Variation (more minor-y feel)}\n'),
    ],
    'neshoma--shloime-gertner.cho': [
        ('Variation\n{comment: For low}\n\n', '{comment: Variation for the low part}\n'),
        ('The combo of Em, B and Am are\nvery flexible here. Feel free to\nplay around with them.\n'
         '{comment: Also, B can be replaced with B7 for an easier chord change.}',
         '{comment: The combo of Em, B and Am are very flexible here. Feel free to play around with them. '
         'Also, B can be replaced with B7 for an easier chord change.}'),
    ],
    'letav-uvid--avrumi-berko.cho': [
        ('(Fifth fret for original-\nBased on version by Shulem Brodt And Avrumi Berko)',
         '{comment: Fifth fret for original. Based on version by Shulem Brodt and Avrumi Berko.}'),
    ],
    'bisheim-hashem--benny-friedman.cho': [
        # Header says "Key: Em, Capo: 2+" over chords in C; both versions are played from the 2nd fret.
        ('{x_book_capo: 2+}\n', '{x_book_capo: 2+}\n{x_capo: 2}\n'),
        ('{comment: Transposed version in higher key}\n', '{x_arrangement: Higher key}\n'),
    ],
    'chaim-shel-shalom--yaakov-shwekey.cho': [
        ('{comment: Higher key}\n', '{x_arrangement: Higher key}\n'),
    ],
    'dov-ber--zusha.cho': [
        ('{comment: Higher key}\n', '{x_arrangement: Higher key}\n'),
    ],
    'nachamu--shlomo-carlebach.cho': [
        ('{comment: Higher key}\n', '{x_arrangement: Higher key}\n'),
    ],
    'yedid-nefesh--waterbury-mesivta.cho': [
        ('{comment: Higher key}\n', '{x_arrangement: Higher key}\n'),
    ],
    'berditchever-niggun--berditchev.cho': [
        ('{comment: In lower key: Capo 3 and up}\n',
         '{x_arrangement: Lower key}\n{x_arrangement_capo: 3}\n{comment: Capo 3 and up}\n'),
    ],
    'shiru-lamelech--mbd.cho': [
        ('{comment: Lower key}\n\nCapo 2+\n\n',
         '{x_arrangement: Lower key}\n{x_arrangement_capo: 2}\n{comment: Capo 2 and up}\n'),
    ],
    'tefila-leoni--mbd.cho': [
        ('{comment: Lower key}\nCapo 3+\n',
         '{x_arrangement: Lower key}\n{x_arrangement_capo: 3}\n{comment: Capo 3 and up}\n'),
    ],
    'vihayu-limshisa--shlomo-carlebach.cho': [
        ('{comment: Standard version}\n', '{x_arrangement: Standard version}\n'),
        ('{comment: 2nd time}\n\n[B]', '{comment: 2nd time}\n[B]'),
        ('{comment: Simplified version}\n', '{x_arrangement: Simplified version}\n'),
    ],
    'tniyeleh--shulem-lemmer.cho': [
        ('(Capo 3 for original,\n{comment: recommended no capo for average voice range] See below for lower key}',
         '{comment: Capo 3 for original, recommended no capo for average voice range. See below for lower key.}'),
        ('Lower key-capo recommended\nfrom 3rd fret\n\n',
         '{x_arrangement: Lower key}\n{x_arrangement_capo: 3}\n{comment: Capo recommended from 3rd fret}\n'),
    ],
    'tov-lehodos--avromie-flam.cho': [
        # "Em-D and back to Em" printed after the example line
        ('chas[Em]decha  [Em] [D]                [Em]\n{comment: and back to}',
         'chas[Em]decha  [Em] [D] [Em]\n{comment: Em-D and back to Em}'),
        ('Even cooler is if you can do the positions up the\nfretboard, at the seventh and fifth fret,\nrespectively:\n\n'
         'Em: 7          D:5\n8            7\n9            7\nX            X\nX            X\nX            X',
         '{comment: Even cooler is if you can do the positions up the fretboard, at the seventh and fifth fret, '
         'respectively:}\n'
         '{comment: Em at the 7th fret: high E 7, B 8, G 9 (other strings not played)}\n'
         '{comment: D at the 5th fret: high E 5, B 7, G 7 (other strings not played)}'),
    ],
    'vehi-she-amda--yaakov-shwekey.cho': [
        ('{comment: 2nd time}\n\nNa na na', '{comment: 2nd time}\nNa na na'),
        ('Not everyone tries singing\nor playing the interlude what we have\ndubbed the “second time”, where it’s a\n'
         'slightly different melody.\n\nIf you only play the interlude once,\nend on Am.',
         '{comment: Not everyone tries singing or playing the interlude what we have dubbed the “second time”, '
         'where it’s a slightly different melody.}\n{comment: If you only play the interlude once, end on Am.}'),
    ],
    'kah-echsof--karlin.cho': [
        ('{comment: Chorus}\n[F]Kah echs[C]of no’am S[Dm]habbos\nHamas’[Am]emes u[Dm]misachedes\n'
         '[F]Oy oy oy bisg[G]ulasec[Am]ha',
         '{start_of_chorus}\n[F]Kah echs[C]of no’am S[Dm]habbos\nHamas’[Am]emes u[Dm]misachedes\n'
         '[F]Oy oy oy bisg[G]ulasec[Am]ha\n{end_of_chorus}', ALL),
        # The later repeats are printed without the "Chorus" label.
        ('\n\n[F]Kah echs[C]of no’am S[Dm]habbos\nHamas’[Am]emes u[Dm]misachedes\n[F]Oy oy oy bisg[G]ulasec[Am]ha\n',
         '\n\n{start_of_chorus}\n[F]Kah echs[C]of no’am S[Dm]habbos\nHamas’[Am]emes u[Dm]misachedes\n'
         '[F]Oy oy oy bisg[G]ulasec[Am]ha\n{end_of_chorus}\n', ALL),
    ],
    'kol-berama--simcha-leiner.cho': [
        ('{x_book_header: Original key: Dm (Capo 5)}\n\n',
         '{x_book_header: Original key: Dm (Capo 5)}\n\n{comment: Original key: Dm (capo 5)}\n'),
        ('Vi’es einayich [G]min\n\nDim’ah', 'Vi’es einayich [G]min\nDim’ah'),
    ],
    'eilecha--shlomo-carlebach.cho': [
        ('\nBack to middle', '\n{comment: Back to middle}'),
    ],
    'hishbati--dudi-kalish.cho': [
        ('Mah ta[Am]gidu mah tagidu [F]lo\n\nShecholas', 'Mah ta[Am]gidu mah tagidu [F]lo\nShecholas'),
        ('\nBack to middle', '\n{comment: Back to middle}'),
    ],
    'kshehalev-bocheh--uzia-tzadok.cho': [
        ('\nHigh\n', '\n{comment: High}\n'),
        ('\nBack to high\n', '\n{comment: Back to high}\n'),
    ],
    'visein-banu--unknown.cho': [
        ('[G]Li’avdecha bi’emes uviyirah\n\n[C]Uvi’ahav[G]ah                  back to middle',
         '[G]Li’avdecha bi’emes uviyirah\n[C]Uvi’ahav[G]ah\n{comment: Back to middle}'),
    ],
    'vezakeini--baruch-levine.cho': [
        ('Umei’[Am]irim es ha’olam\n\nBator', 'Umei’[Am]irim es ha’olam\nBator'),
    ],
}
