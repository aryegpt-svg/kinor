/**
 * Seed catalogue.
 *
 * CONTENT POLICY (see docs/CONTENT_POLICY.md):
 *  - Lyrics + chords are included ONLY for public-domain material (traditional
 *    songs, liturgical texts, works published before 1929 / authors deceased >70 years).
 *  - Every chord chart here is an editorial harmonisation of a public-domain melody.
 *    None has yet been checked by a reviewer against a reference performance, so all
 *    are published with status "unverified". A reviewer can mark them verified.
 *  - Contemporary songs appear as catalogue entries only (title + artist). Their
 *    lyrics and chords are copyrighted and are not included; they become playable
 *    through licensed catalogues or community submissions approved by a reviewer.
 */
import type { Arrangement, Artist, Category, Song } from './types.js';

const SEED_DATE = '2026-12-01T00:00:00.000Z';

export const CATEGORIES: Category[] = [
  { slug: 'contemporary', name: 'Contemporary Jewish', description: 'Today’s Jewish music scene.' },
  { slug: 'chassidic', name: 'Chassidic', nameHebrew: 'חסידי', description: 'Songs and melodies from the Chassidic world.' },
  { slug: 'israeli', name: 'Israeli', nameHebrew: 'ישראלי', description: 'Songs from Israel, old and new.' },
  { slug: 'kumzitz', name: 'Kumzitz', nameHebrew: 'קומזיץ', description: 'Slow, soulful songs for singing together.' },
  { slug: 'zemiros', name: 'Shabbos zemiros', nameHebrew: 'זמירות שבת', description: 'Songs for the Shabbos table.' },
  { slug: 'yom-tov', name: 'Yom Tov', nameHebrew: 'יום טוב', description: 'Pesach, Chanukah, Sukkos and the festivals.' },
  { slug: 'nigunim', name: 'Nigunim', nameHebrew: 'ניגונים', description: 'Wordless melodies.' },
  { slug: 'simcha', name: 'Wedding & simcha', nameHebrew: 'שמחות', description: 'Dancing songs for weddings and celebrations.' },
  { slug: 'traditional', name: 'Traditional', description: 'Folk songs passed down through generations.' },
  { slug: 'hebrew', name: 'Hebrew songs', nameHebrew: 'שירים בעברית', description: 'Songs with Hebrew lyrics.' },
  { slug: 'yiddish', name: 'Yiddish songs', nameHebrew: 'יידיש', description: 'Songs in Yiddish.' },
  { slug: 'jewish-pop', name: 'Modern Jewish pop', description: 'Upbeat contemporary Jewish pop.' },
  { slug: 'acoustic', name: 'Jewish acoustic', description: 'Songs that sit naturally on one guitar.' },
  { slug: 'general', name: 'International', description: 'Popular songs beyond Jewish music.' },
];

export const ARTISTS: Artist[] = [
  { id: 'a-traditional', slug: 'traditional', name: 'Traditional', nameHebrew: 'עממי', description: 'Folk and liturgical melodies with no single known composer.', categories: ['traditional'] },
  { id: 'a-goldfarb', slug: 'israel-goldfarb', name: 'Israel Goldfarb', description: 'Composer and cantor (1879–1967). His 1918 melody for Shalom Aleichem is sung around the world.', categories: ['zemiros'] },
  { id: 'a-carlebach', slug: 'shlomo-carlebach', name: 'Shlomo Carlebach', nameHebrew: 'שלמה קרליבך', description: 'Rabbi, composer and singer (1925–1994) whose melodies are sung in synagogues and kumzitzes worldwide.', categories: ['chassidic', 'kumzitz'] },
  { id: 'a-shwekey', slug: 'yaakov-shwekey', name: 'Yaakov Shwekey', nameHebrew: 'יעקב שוואקי', aliases: ['Shvekey', 'Shwekey'], description: 'Singer.', categories: ['contemporary'] },
  { id: 'a-fried', slug: 'avraham-fried', name: 'Avraham Fried', nameHebrew: 'אברהם פריד', aliases: ['Avremel Fried'], description: 'Chassidic singer.', categories: ['chassidic', 'contemporary'] },
  { id: 'a-mbd', slug: 'mbd', name: 'Mordechai Ben David', nameHebrew: 'מרדכי בן דוד', aliases: ['MBD', 'Mordechai Ben-David'], description: 'Singer; one of the defining voices of contemporary Jewish music.', categories: ['contemporary', 'chassidic'] },
  { id: 'a-lipa', slug: 'lipa-schmeltzer', name: 'Lipa Schmeltzer', aliases: ['Lipa'], description: 'Chassidic singer and entertainer.', categories: ['chassidic', 'jewish-pop'] },
  { id: 'a-8thday', slug: '8th-day', name: '8th Day', aliases: ['Eighth Day'], description: 'Chassidic pop-rock band.', categories: ['jewish-pop', 'contemporary'] },
  { id: 'a-zusha', slug: 'zusha', name: 'Zusha', description: 'Neo-chassidic folk band.', categories: ['acoustic', 'nigunim'] },
  { id: 'a-ribo', slug: 'ishay-ribo', name: 'Ishay Ribo', nameHebrew: 'ישי ריבו', aliases: ['Ishai Ribo', 'Yishai Ribo'], description: 'Israeli singer-songwriter.', categories: ['israeli', 'contemporary'] },
  { id: 'a-akiva', slug: 'akiva', name: 'Akiva', description: 'Singer.', categories: ['contemporary'] },
  { id: 'a-eitan-katz', slug: 'eitan-katz', name: 'Eitan Katz', aliases: ['Eytan Katz'], description: 'Singer and composer known for soulful kumzitz-style songs.', categories: ['kumzitz'] },
  { id: 'a-benny', slug: 'benny-friedman', name: 'Benny Friedman', nameHebrew: 'בני פרידמן', description: 'Singer.', categories: ['contemporary', 'jewish-pop'] },
  { id: 'a-shapiro', slug: 'mordechai-shapiro', name: 'Mordechai Shapiro', aliases: ['Motty Shapiro'], description: 'Singer.', categories: ['contemporary', 'jewish-pop'] },
  { id: 'a-ungar', slug: 'shmueli-ungar', name: 'Shmueli Ungar', aliases: ['Shmuly Ungar'], description: 'Singer.', categories: ['contemporary'] },
  { id: 'a-eli-marcus', slug: 'eli-marcus', name: 'Eli Marcus', description: 'Singer.', categories: ['contemporary'] },
  { id: 'a-leiner', slug: 'simcha-leiner', name: 'Simcha Leiner', description: 'Singer.', categories: ['contemporary'] },
  { id: 'a-pearlman', slug: 'dovid-pearlman', name: 'Dovid Pearlman', aliases: ['David Pearlman'], description: 'Singer.', categories: ['contemporary'] },
  { id: 'a-burns', slug: 'robert-burns', name: 'Robert Burns', description: 'Scottish poet (1759–1796).', categories: ['general'] },
];

const PD = (basis: string) => ({ lyrics: 'public-domain' as const, music: 'public-domain' as const, basis });
const CATALOG_ONLY = { lyrics: 'not-displayed' as const, music: 'not-displayed' as const, basis: 'Copyrighted work. Lyrics and chords are shown only from a licensed source or an approved submission whose author holds the rights.' };

const EDITORIAL = {
  type: 'editorial' as const,
  credit: 'Kinor editorial',
  note: 'Editorial harmonisation of a public-domain melody. Not yet checked by a reviewer against a reference performance.',
};

export const SONGS: Song[] = [
  // ── Public domain, with arrangements ─────────────────────────────────────
  {
    id: 's-hava-nagila', slug: 'hava-nagila', title: 'Hava Nagila', titleHebrew: 'הבה נגילה',
    altTitles: ['Havah Nagilah', 'Hava Nageela', 'Havo Nagilo'], artistIds: ['a-traditional'],
    composer: 'Traditional Chassidic nigun (Sadigura)', lyricist: 'Abraham Zvi Idelsohn (1918)',
    categories: ['simcha', 'hebrew', 'traditional', 'chassidic'], language: 'hebrew',
    description: 'A Chassidic nigun set to Hebrew words in Jerusalem around 1918. Sung at every simcha.',
    rights: PD('Melody traditional; words by A. Z. Idelsohn (died 1938), published 1918–1922.'),
  },
  {
    id: 's-shalom-aleichem', slug: 'shalom-aleichem', title: 'Shalom Aleichem', titleHebrew: 'שלום עליכם',
    altTitles: ['Sholom Aleichem', 'Shalom Alechem', 'Sholem Aleichem'], artistIds: ['a-goldfarb'],
    composer: 'Israel Goldfarb (1918)', lyricist: 'Traditional liturgy',
    categories: ['zemiros', 'hebrew', 'traditional'], language: 'hebrew',
    description: 'Sung on Friday night to welcome the Shabbos angels, to Israel Goldfarb’s 1918 melody.',
    rights: PD('Liturgical text; melody published in 1918 (public domain in the US). Check local rules before commercial use elsewhere.'),
  },
  {
    id: 's-hevenu-shalom', slug: 'hevenu-shalom-aleichem', title: 'Hevenu Shalom Aleichem', titleHebrew: 'הבאנו שלום עליכם',
    altTitles: ['Heveinu Shalom Aleichem', 'Hevenu Shalom Alechem'], artistIds: ['a-traditional'],
    categories: ['traditional', 'hebrew', 'simcha'], language: 'hebrew',
    description: 'A traditional song of greeting.',
    rights: PD('Traditional words and melody.'),
  },
  {
    id: 's-siman-tov', slug: 'siman-tov-umazal-tov', title: 'Siman Tov u’Mazal Tov', titleHebrew: 'סימן טוב ומזל טוב',
    altTitles: ['Siman Tov Umazal Tov', 'Siman Tov Mazel Tov', 'Mazal Tov'], artistIds: ['a-traditional'],
    categories: ['simcha', 'hebrew', 'traditional'], language: 'hebrew',
    description: 'The traditional song of congratulations at weddings, bar mitzvahs and every simcha.',
    rights: PD('Traditional words and melody.'),
  },
  {
    id: 's-tumbalalaika', slug: 'tumbalalaika', title: 'Tumbalalaika', titleHebrew: 'טום־באַלאַלײַקע',
    altTitles: ['Tum Balalaika', 'Tumbalalayke', 'Tumba La Laika'], artistIds: ['a-traditional'],
    categories: ['yiddish', 'traditional'], language: 'yiddish',
    description: 'A Yiddish folk song: a young man asks riddles of the girl he loves.',
    rights: PD('Traditional Yiddish folk song.'),
  },
  {
    id: 's-dayenu', slug: 'dayenu', title: 'Dayenu', titleHebrew: 'דיינו',
    altTitles: ['Dayeinu', 'Dayyenu'], artistIds: ['a-traditional'],
    categories: ['yom-tov', 'hebrew', 'traditional'], language: 'hebrew',
    description: 'From the Pesach Haggadah: “it would have been enough”.',
    rights: PD('Haggadah text; traditional melody.'),
  },
  {
    id: 's-eliyahu-hanavi', slug: 'eliyahu-hanavi', title: 'Eliyahu Hanavi', titleHebrew: 'אליהו הנביא',
    altTitles: ['Eliyahu HaNavi', 'Eliyohu Hanovi', 'Eliahu Hanavi'], artistIds: ['a-traditional'],
    categories: ['zemiros', 'yom-tov', 'hebrew', 'traditional', 'kumzitz'], language: 'hebrew',
    description: 'Sung after Havdalah on Motzei Shabbos and at the Pesach Seder.',
    rights: PD('Liturgical text; traditional melody.'),
  },
  {
    id: 's-shalom-chaverim', slug: 'shalom-chaverim', title: 'Shalom Chaverim', titleHebrew: 'שלום חברים',
    altTitles: ['Shalom Haverim', 'Sholom Chaverim'], artistIds: ['a-traditional'],
    categories: ['traditional', 'hebrew', 'kumzitz'], language: 'hebrew',
    description: 'A traditional round: “Goodbye, friends, until we meet again.”',
    rights: PD('Traditional words and melody.'),
  },
  {
    id: 's-auld-lang-syne', slug: 'auld-lang-syne', title: 'Auld Lang Syne', altTitles: ['Old Lang Syne'],
    artistIds: ['a-burns'], lyricist: 'Robert Burns (1788)', composer: 'Traditional Scottish melody',
    categories: ['general', 'traditional'], language: 'english',
    description: 'The traditional song for farewells and the turn of the year.',
    rights: PD('Words by Robert Burns (1788); traditional melody.'),
  },
  {
    id: 's-scarborough-fair', slug: 'scarborough-fair', title: 'Scarborough Fair', altTitles: ['Scarbrough Fair'],
    artistIds: ['a-traditional'], categories: ['general', 'traditional'], language: 'english',
    description: 'A traditional English ballad in the Dorian mode.',
    rights: PD('Traditional English ballad (words and melody).'),
  },
  {
    id: 's-red-river-valley', slug: 'red-river-valley', title: 'Red River Valley', altTitles: ['The Red River Valley'],
    artistIds: ['a-traditional'], categories: ['general', 'traditional'], language: 'english',
    description: 'A North American folk song from the late 19th century.',
    rights: PD('Traditional; first published in the 1870s–1890s.'),
  },
  {
    id: 's-greensleeves', slug: 'greensleeves', title: 'Greensleeves', altTitles: ['Green Sleeves'],
    artistIds: ['a-traditional'], categories: ['general', 'traditional'], language: 'english',
    description: 'An English ballad from the 16th century.',
    rights: PD('Traditional English ballad (16th century).'),
  },

  // ── Catalogue entries (copyrighted: no lyrics or chords shown) ───────────
  ...catalog('a-carlebach', [
    ['am-yisrael-chai', 'Am Yisrael Chai', 'עם ישראל חי', ['Am Yisroel Chai']],
    ['od-yishama', 'Od Yishama', 'עוד ישמע', ['Od Yishoma']],
    ['esa-einai', 'Esa Einai', 'אשא עיני', ['Essa Einai']],
    ['pischu-li', 'Pischu Li', 'פתחו לי', ['Pitchu Li']],
    ['uvau-haovdim', 'Uvau Ha’ovdim', 'ובאו האובדים', ['Uvau Haovdim', 'Ve’Avu Ha’ovdim']],
    ['mimkomcha', 'Mimkomcha', 'ממקומך', ['Mimkomcho']],
  ], ['chassidic', 'kumzitz', 'hebrew']),
  ...catalog('a-shwekey', [
    ['vehi-sheamda', 'Vehi She’amda', 'והיא שעמדה', ['V’hi She’amda', 'Vehi Sheamda']],
    ['cry-no-more', 'Cry No More', undefined, []],
    ['am-echad', 'Am Echad', 'עם אחד', []],
    ['we-are-a-miracle', 'We Are a Miracle', undefined, []],
  ], ['contemporary']),
  ...catalog('a-fried', [['no-jew-will-be-left-behind', 'No Jew Will Be Left Behind', undefined, []]], ['contemporary', 'chassidic']),
  ...catalog('a-mbd', [
    ['yidden', 'Yidden', undefined, []],
    ['just-one-shabbos', 'Just One Shabbos', undefined, []],
  ], ['contemporary']),
  ...catalog('a-8thday', [
    ['yaalili', 'Ya’alili', undefined, ['Yaalili']],
    ['chasdei-hashem', 'Chasdei Hashem', 'חסדי השם', []],
  ], ['jewish-pop', 'simcha']),
  ...catalog('a-ribo', [
    ['lemaan-achai', 'Lema’an Achai', 'למען אחי', ['Lemaan Achai', 'Lmaan Achai']],
    ['tocho-ratzuf-ahava', 'Tocho Ratzuf Ahava', 'תוכו רצוף אהבה', []],
    ['seder-haavoda', 'Seder HaAvoda', 'סדר העבודה', ['Seder Haavodah']],
    ['keter-melucha', 'Keter Melucha', 'כתר מלוכה', []],
  ], ['israeli', 'hebrew']),
  ...catalog('a-benny', [
    ['ivri-anochi', 'Ivri Anochi', 'עברי אנכי', []],
    ['yesh-tikvah', 'Yesh Tikvah', 'יש תקווה', ['Yesh Tikva']],
  ], ['contemporary', 'jewish-pop']),
];

function catalog(artistId: string, rows: [string, string, string | undefined, string[]][], categories: string[]): Song[] {
  return rows.map(([slug, title, titleHebrew, alts]) => ({
    id: `s-${slug}`, slug, title, titleHebrew, altTitles: alts, artistIds: [artistId], categories,
    language: titleHebrew ? 'hebrew' : 'english', rights: CATALOG_ONLY, catalogOnly: true,
  }));
}

function arr(
  id: string, songId: string, name: string, key: string, opts: { bpm?: number; time?: string; strumming?: string; capo?: number },
  chordpro: string,
): Arrangement {
  return {
    id, songId, name, key, capo: opts.capo ?? 0, bpm: opts.bpm, time: opts.time ?? '4/4', strumming: opts.strumming,
    status: 'unverified', source: EDITORIAL, lyricsAuthorised: true, chordpro: chordpro.trim() + '\n',
    createdAt: SEED_DATE, updatedAt: SEED_DATE,
  };
}

export const ARRANGEMENTS: Arrangement[] = [
  arr('r-hava-nagila', 's-hava-nagila', 'Standard (transliterated)', 'E freygish', { bpm: 120, strumming: 'simcha-boom-chick' }, `
{start_of_verse: Part 1}
[E]Hava nagila, hava nagila,
Hava nagila venis[Dm]me[E]cha
[E]Hava nagila, hava nagila,
Hava nagila venis[Dm]me[E]cha
{end_of_verse}

{start_of_verse: Part 2}
[Am]Hava neranenah, hava neranenah,
Hava neranenah venis[Dm]me[E]cha
[Am]Hava neranenah, hava neranenah,
Hava neranenah venis[Dm]me[E]cha
{end_of_verse}

{start_of_chorus: Part 3}
[E]Uru, uru achim, uru achim b'lev sameach
Uru, uru achim, uru achim b'lev sameach
Uru, uru achim, uru achim b'lev sameach
Uru, uru achim, uru achim b'lev sa[Dm]me[E]ach
{end_of_chorus}

{start_of_outro: Ending}
[E]Uru achim, uru achim, b'lev sa[Dm]me[E]ach
{end_of_outro}
`),
  arr('r-hava-nagila-he', 's-hava-nagila', 'Hebrew lyrics', 'E freygish', { bpm: 120, strumming: 'simcha-boom-chick' }, `
{start_of_verse: חלק א}
[E]הבה נגילה, הבה נגילה
הבה נגילה [Dm]ונשמ[E]חה
[E]הבה נגילה, הבה נגילה
הבה נגילה [Dm]ונשמ[E]חה
{end_of_verse}

{start_of_verse: חלק ב}
[Am]הבה נרננה, הבה נרננה
הבה נרננה [Dm]ונשמ[E]חה
[Am]הבה נרננה, הבה נרננה
הבה נרננה [Dm]ונשמ[E]חה
{end_of_verse}

{start_of_chorus: חלק ג}
[E]עורו, עורו אחים, עורו אחים בלב שמח
עורו, עורו אחים, עורו אחים בלב שמח
עורו, עורו אחים, עורו אחים בלב שמח
עורו, עורו אחים, עורו אחים בלב [Dm]שמ[E]ח
{end_of_chorus}
`),
  arr('r-shalom-aleichem', 's-shalom-aleichem', 'Standard (transliterated)', 'D', { bpm: 76, strumming: 'ballad' }, `
{start_of_verse: Verse 1}
[D]Shalom aleichem, malachei hasha[G]reit, mala[D]chei el[A]yon
[D]Mimelech mal[G]chei ham'la[D]chim, hakadosh ba[A]ruch [D]hu
[D]Mimelech mal[G]chei ham'la[D]chim, hakadosh ba[A]ruch [D]hu
{end_of_verse}

{start_of_verse: Verse 2}
[D]Bo'achem l'shalom, malachei hasha[G]lom, mala[D]chei el[A]yon
[D]Mimelech mal[G]chei ham'la[D]chim, hakadosh ba[A]ruch [D]hu
[D]Mimelech mal[G]chei ham'la[D]chim, hakadosh ba[A]ruch [D]hu
{end_of_verse}

{start_of_verse: Verse 3}
[D]Bar'chuni l'shalom, malachei hasha[G]lom, mala[D]chei el[A]yon
[D]Mimelech mal[G]chei ham'la[D]chim, hakadosh ba[A]ruch [D]hu
[D]Mimelech mal[G]chei ham'la[D]chim, hakadosh ba[A]ruch [D]hu
{end_of_verse}

{start_of_verse: Verse 4}
[D]Tzeitchem l'shalom, malachei hasha[G]lom, mala[D]chei el[A]yon
[D]Mimelech mal[G]chei ham'la[D]chim, hakadosh ba[A]ruch [D]hu
[D]Mimelech mal[G]chei ham'la[D]chim, hakadosh ba[A]ruch [D]hu
{end_of_verse}
`),
  arr('r-shalom-aleichem-he', 's-shalom-aleichem', 'Hebrew lyrics', 'D', { bpm: 76, strumming: 'ballad' }, `
{start_of_verse: בית א}
[D]שלום עליכם, מלאכי [G]השרת, [D]מלאכי [A]עליון
[D]ממלך [G]מלכי [D]המלכים, הקדוש [A]ברוך [D]הוא
[D]ממלך [G]מלכי [D]המלכים, הקדוש [A]ברוך [D]הוא
{end_of_verse}

{start_of_verse: בית ב}
[D]בואכם לשלום, מלאכי [G]השלום, [D]מלאכי [A]עליון
[D]ממלך [G]מלכי [D]המלכים, הקדוש [A]ברוך [D]הוא
[D]ממלך [G]מלכי [D]המלכים, הקדוש [A]ברוך [D]הוא
{end_of_verse}

{start_of_verse: בית ג}
[D]ברכוני לשלום, מלאכי [G]השלום, [D]מלאכי [A]עליון
[D]ממלך [G]מלכי [D]המלכים, הקדוש [A]ברוך [D]הוא
[D]ממלך [G]מלכי [D]המלכים, הקדוש [A]ברוך [D]הוא
{end_of_verse}

{start_of_verse: בית ד}
[D]צאתכם לשלום, מלאכי [G]השלום, [D]מלאכי [A]עליון
[D]ממלך [G]מלכי [D]המלכים, הקדוש [A]ברוך [D]הוא
[D]ממלך [G]מלכי [D]המלכים, הקדוש [A]ברוך [D]הוא
{end_of_verse}
`),
  arr('r-hevenu', 's-hevenu-shalom', 'Standard', 'Am', { bpm: 112, strumming: 'folk' }, `
{start_of_verse}
[Am]Hevenu shalom a[E7]leichem
[E7]Hevenu shalom a[Am]leichem
[Am]Hevenu shalom a[Dm]leichem
Hevenu sha[Dm]lom, sha[Am]lom, sha[E7]lom alei[Am]chem
{end_of_verse}
`),
  arr('r-siman-tov', 's-siman-tov', 'Standard', 'D', { bpm: 132, strumming: 'simcha-boom-chick' }, `
{start_of_verse}
[D]Siman tov u'mazal tov, u'mazal tov v'siman [A7]tov
[A7]Siman tov u'mazal tov, u'mazal tov v'siman [D]tov
[D]Siman tov u'mazal tov, u'mazal tov v'siman [A7]tov
[A7]Siman tov u'mazal tov, u'mazal tov v'siman [D]tov
{end_of_verse}

{start_of_chorus}
[D]Yehei lanu, yehei lanu, yehei lanu u'l'chol Yisra[A7]el
[A7]Yehei lanu, yehei lanu, yehei lanu u'l'chol Yisra[D]el
{end_of_chorus}
`),
  arr('r-tumbalalaika', 's-tumbalalaika', 'Standard', 'Am', { bpm: 132, time: '3/4', strumming: 'waltz' }, `
{start_of_verse: Verse 1}
[Am]Shteyt a bokher, un er [E7]trakht,
[E7]Trakht un trakht a gantse [Am]nakht:
[Am]Vemen tsu nemen un [Dm]nit far[Am]shemen,
[Am]Vemen tsu [E7]nemen un nit far[Am]shemen.
{end_of_verse}

{start_of_chorus}
[Am]Tumbala, tumbala, tumbalalay[E7]ke,
[E7]Tumbala, tumbala, tumbalalay[Am]ke,
[Am]Tumbalalayke, [Dm]shpil bala[Am]layke,
[Am]Tumbalalay[E7]ke, freylekh zol [Am]zayn.
{end_of_chorus}

{start_of_verse: Verse 2}
[Am]Meydl, meydl, kh'vel bay dir [E7]fregn:
[E7]Vos ken vaksn, vaksn on [Am]regn?
[Am]Vos ken brenen un [Dm]nit oyf[Am]hern?
[Am]Vos ken [E7]benken, veynen on [Am]trern?
{end_of_verse}

{chorus}

{start_of_verse: Verse 3}
[Am]Narisher bokher, vos darfstu [E7]fregn?
[E7]A shteyn ken vaksn, vaksn on [Am]regn,
[Am]Libe ken brenen un [Dm]nit oyf[Am]hern,
[Am]A harts ken [E7]benken, veynen on [Am]trern.
{end_of_verse}

{chorus}
`),
  arr('r-dayenu', 's-dayenu', 'Standard', 'G', { bpm: 120, strumming: 'folk' }, `
{start_of_verse: Verse 1}
I[G]lu hotzi, hotzianu, hotzianu mi[D7]mitzrayim,
Hotzianu mi[D7]mitzrayim, da[G]yenu
{end_of_verse}

{start_of_chorus}
Da-da-[G]yenu, da-da-[G]yenu, da-da-[D7]yenu, dayenu, da[G]yenu
Da-da-[G]yenu, da-da-[G]yenu, da-da-[D7]yenu, dayenu, da[G]yenu
{end_of_chorus}

{start_of_verse: Verse 2}
I[G]lu natan, natan lanu, natan lanu et ha[D7]Shabbat,
Natan lanu et ha[D7]Shabbat, da[G]yenu
{end_of_verse}

{chorus}

{start_of_verse: Verse 3}
I[G]lu natan, natan lanu, natan lanu et ha[D7]Torah,
Natan lanu et ha[D7]Torah, da[G]yenu
{end_of_verse}

{chorus}
`),
  arr('r-eliyahu', 's-eliyahu-hanavi', 'Standard', 'Dm', { bpm: 84, strumming: 'kumzitz' }, `
{start_of_verse}
[Dm]Eliyahu hanavi, Eliyahu hatish[A7]bi,
[Dm]Eliyahu, Eliyahu, [Gm]Eliyahu hagi[A7]la[Dm]di.
{end_of_verse}

{start_of_chorus}
[Dm]Bimheira v'yameinu [Gm]yavo ei[Dm]leinu,
[Dm]Im mashiach ben [A7]David, [A7]im mashiach ben [Dm]David.
{end_of_chorus}
`),
  arr('r-shalom-chaverim', 's-shalom-chaverim', 'Standard (can be sung as a round)', 'Am', { bpm: 96, strumming: 'folk' }, `
{start_of_verse}
[Am]Shalom chaverim, shalom chaverim, [E7]shalom, sha[Am]lom
[Am]L'hitraot, l'hitraot, [E7]shalom, sha[Am]lom
{end_of_verse}
{comment: As a round: the next voice starts when the first reaches “L'hitraot”.}
`),
  arr('r-auld-lang-syne', 's-auld-lang-syne', 'Standard', 'G', { bpm: 92, strumming: 'ballad' }, `
{start_of_verse}
Should [G]auld acquaintance be for[D7]got, and [G]never brought to [C]mind?
Should [G]auld acquaintance be for[D7]got, and [C]days of [D7]auld lang [G]syne?
{end_of_verse}

{start_of_chorus}
For [G]auld lang syne, my [D7]dear, for [G]auld lang [C]syne,
We'll [G]tak a cup o' kindness [D7]yet, for [C]auld [D7]lang [G]syne.
{end_of_chorus}
`),
  arr('r-scarborough', 's-scarborough-fair', 'Standard', 'A dorian', { bpm: 108, time: '3/4', strumming: 'arpeggio-34' }, `
{start_of_verse: Verse 1}
[Am]Are you [G]going to [Am]Scarborough Fair?
[C]Parsley, [Am]sage, rose[D]mary and [Am]thyme,
[Am]Remember [C]me to one who [G]lives there,
[Am]She once [G]was a true love of [Am]mine.
{end_of_verse}

{start_of_verse: Verse 2}
[Am]Tell her to [G]make me a [Am]cambric shirt,
[C]Parsley, [Am]sage, rose[D]mary and [Am]thyme,
[Am]Without no [C]seams nor needle[G]work,
[Am]Then she'll [G]be a true love of [Am]mine.
{end_of_verse}

{start_of_verse: Verse 3}
[Am]Tell her to [G]find me an [Am]acre of land,
[C]Parsley, [Am]sage, rose[D]mary and [Am]thyme,
[Am]Between the [C]salt water and the [G]sea strand,
[Am]Then she'll [G]be a true love of [Am]mine.
{end_of_verse}
`),
  arr('r-red-river', 's-red-river-valley', 'Standard', 'G', { bpm: 96, strumming: 'folk' }, `
{start_of_verse}
From this [G]valley they say you are going,
We will miss your bright eyes and sweet [D7]smile,
For they [G]say you are taking the [C]sunshine
That has [D7]brightened our pathway a [G]while.
{end_of_verse}

{start_of_chorus}
Come and [G]sit by my side if you love me,
Do not hasten to bid me a[D7]dieu,
But re[G]member the Red River [C]Valley
And the [D7]one who has loved you so [G]true.
{end_of_chorus}
`),
  arr('r-greensleeves', 's-greensleeves', 'Standard', 'Am', { bpm: 112, time: '3/4', strumming: 'arpeggio-34' }, `
{start_of_verse}
A[Am]las, my [G]love, you [F]do me [E]wrong,
To [Am]cast me [G]off dis[E]courteous[E]ly,
For [Am]I have [G]loved you [F]well and [E]long,
De[Am]lighting [E]in your [Am]company.
{end_of_verse}

{start_of_chorus}
[C]Greensleeves was [G]all my [Am]joy, [E]
And [C]Greensleeves was my [G]de[Am]light, [E]
[C]Greensleeves was my [G]heart of [Am]gold,
And [C]who but my [G]lady [Am]Green[E]sleeves. [Am]
{end_of_chorus}
`),
];
