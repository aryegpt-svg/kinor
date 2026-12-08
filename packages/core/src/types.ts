/**
 * Domain types shared by the server, the web app and the seed catalogue.
 */

export type ArrangementStatus = 'verified' | 'community' | 'pending' | 'unverified';

export const STATUS_LABELS: Record<ArrangementStatus, string> = {
  verified: 'Verified',
  community: 'Community submitted',
  pending: 'Awaiting review',
  unverified: 'Unverified',
};

export const STATUS_DESCRIPTIONS: Record<ArrangementStatus, string> = {
  verified: 'Checked by a reviewer against a reference performance.',
  community: 'Submitted by a member and approved for publication; not independently verified.',
  pending: 'Submitted and waiting for a reviewer. Only you and reviewers can see it.',
  unverified: 'Published but not yet checked against a reference performance. Please report anything that sounds wrong.',
};

export type RightsStatus = 'public-domain' | 'licensed' | 'user-owned' | 'unknown' | 'not-displayed';

export interface Rights {
  lyrics: RightsStatus;
  music: RightsStatus;
  /** Human-readable basis for the rights decision (e.g. "Traditional; text published before 1929"). */
  basis: string;
}

export interface Category {
  slug: string;
  name: string;
  nameHebrew?: string;
  description: string;
}

export interface Artist {
  id: string;
  slug: string;
  name: string;
  nameHebrew?: string;
  aliases?: string[];
  description?: string;
  categories: string[];
}

export interface Song {
  id: string;
  slug: string;
  title: string;
  titleHebrew?: string;
  /** Other spellings and transliterations, used by search. */
  altTitles: string[];
  artistIds: string[];
  album?: string;
  year?: number;
  composer?: string;
  lyricist?: string;
  categories: string[];
  language: 'hebrew' | 'yiddish' | 'english' | 'aramaic' | 'ladino' | 'instrumental' | 'other';
  description?: string;
  rights: Rights;
  /** Catalogue entry only: no arrangement can be shown yet (e.g. awaiting a licence or submission). */
  catalogOnly?: boolean;
  ownerId?: string;
  isPrivate?: boolean;
}

export interface ArrangementSource {
  /** editorial: written by Kinor; book: from a printed songbook; licensed: from a licensed catalogue. */
  type: 'editorial' | 'book' | 'community' | 'licensed' | 'user';
  credit: string;
  note?: string;
}

export interface Arrangement {
  id: string;
  songId: string;
  name: string;
  /** Concert key the chords are written in. */
  key: string;
  /** Capo the author suggests (chords in `chordpro` are always concert pitch). */
  capo: number;
  bpm?: number;
  time?: string;
  strumming?: string;
  status: ArrangementStatus;
  source: ArrangementSource;
  /** Whether the lyrics in this arrangement may be displayed. If false, only chords are shown. */
  lyricsAuthorised: boolean;
  chordpro: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
  rating?: { average: number; count: number };
}

/** A compact record used for lists and client-side search. */
export interface SongSummary {
  id: string;
  slug: string;
  title: string;
  titleHebrew?: string;
  altTitles: string[];
  artists: { id: string; slug: string; name: string; nameHebrew?: string }[];
  categories: string[];
  language: Song['language'];
  catalogOnly: boolean;
  arrangementCount: number;
  /** Data of the main (best) arrangement, if any. */
  key?: string;
  bpm?: number;
  time?: string;
  status?: ArrangementStatus;
  difficulty?: 'Beginner' | 'Intermediate' | 'Advanced';
  chords?: string[];
  /** Chord shapes as fingered with the main arrangement's capo (what a learner actually plays). */
  shapes?: string[];
  capo?: number;
  /** First line of lyrics (only when authorised), for search and previews. */
  firstLine?: string;
  /** Searchable lyric text (authorised only), lowercased and normalised. */
  lyricIndex?: string;
  /** Chord sequence with consecutive repeats removed, for progression search. */
  progression?: string[];
  isPrivate?: boolean;
}

export interface SongDetail {
  song: Song;
  artists: Artist[];
  arrangements: Arrangement[];
}

export interface Catalog {
  version: string;
  categories: Category[];
  artists: Artist[];
  songs: SongSummary[];
}

export type SkillLevel = 'beginner' | 'intermediate' | 'advanced';

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: 'user' | 'reviewer' | 'admin';
  skillLevel: SkillLevel;
  createdAt: string;
}

export interface SongSettings {
  transpose?: number;
  capo?: number | 'auto';
  level?: 'beginner' | 'intermediate' | 'original';
  arrangementId?: string;
}

export interface SongbookItem {
  songId: string;
  arrangementId?: string;
  settings?: SongSettings;
  addedAt: string;
}

export type SongbookKind = 'custom' | 'shabbos' | 'kumzitz' | 'wedding' | 'yom-tov' | 'setlist';

export interface Songbook {
  id: string;
  name: string;
  kind: SongbookKind;
  description?: string;
  items: SongbookItem[];
  shareToken?: string;
  isShared: boolean;
  createdAt: string;
  updatedAt: string;
  ownerName?: string;
}

export interface RecentPlay {
  songId: string;
  arrangementId?: string;
  playedAt: string;
}

export interface Library {
  favourites: string[];
  songbooks: Songbook[];
  recent: RecentPlay[];
  settings: Record<string, SongSettings>;
  chordPreferences: Record<string, string>;
}

export type SubmissionType = 'new-song' | 'arrangement' | 'correction' | 'easier-version' | 'request';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface SubmissionPayload {
  songId?: string;
  arrangementId?: string;
  title?: string;
  titleHebrew?: string;
  artistName?: string;
  categories?: string[];
  language?: Song['language'];
  key?: string;
  capo?: number;
  /** True when the chords are written as the shapes played with the capo (converted to concert pitch on save). */
  chordsAreShapes?: boolean;
  bpm?: number;
  time?: string;
  chordpro?: string;
  lyricsAuthorised?: boolean;
  rightsConfirmation?: string;
  notes?: string;
}

export interface Submission {
  id: string;
  type: SubmissionType;
  status: SubmissionStatus;
  payload: SubmissionPayload;
  submittedBy: string;
  submitterName?: string;
  reviewNote?: string;
  createdAt: string;
  reviewedAt?: string;
  /** For requests: how many people asked for it. */
  votes?: number;
}

export interface Report {
  id: string;
  arrangementId: string;
  songId: string;
  reason: 'wrong-chord' | 'wrong-lyrics' | 'wrong-key' | 'copyright' | 'other';
  details: string;
  status: 'open' | 'resolved';
  createdAt: string;
  reporterName?: string;
}

export const REPORT_REASONS: Record<Report['reason'], string> = {
  'wrong-chord': 'A chord is wrong',
  'wrong-lyrics': 'Lyrics are wrong',
  'wrong-key': 'Key or capo is wrong',
  copyright: 'Copyright concern',
  other: 'Something else',
};
