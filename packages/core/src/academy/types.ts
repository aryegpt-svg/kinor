/**
 * Guitar Academy: the shape of a learner's progress. One `AcademyState` per person,
 * stored on the server for accounts and on the device for guests and the preview.
 */

export type AcademyLevelChoice = 'complete-beginner' | 'beginner' | 'intermediate' | 'advanced';

export type Goal =
  | 'jewish-songs' | 'zemiros' | 'kumzitz' | 'accompany-singing' | 'simcha'
  | 'skills' | 'fingerpicking' | 'confident';

export interface AcademyProfile {
  level: AcademyLevelChoice;
  goals: Goal[];
  /** Minutes of practice the learner aims for each week. */
  weeklyGoalMinutes: number;
  /** Preferred daily session length. */
  dailyMinutes: 5 | 10 | 15 | 20 | 30;
  onboardedAt: string;
}

export type ChordStatus = 'not-started' | 'learning' | 'practising' | 'mastered';

/** A string-by-string check: play each string of the chord on its own. */
export interface CleanCheck {
  at: string;
  /** Local date (YYYY-MM-DD) the check was done. */
  day: string;
  /** Strings that should ring. */
  strings: number;
  /** Strings that rang clearly. */
  clean: number;
  /** 'self' = the learner listened and counted; 'mic' = the app heard the right pitch on each string. */
  method: 'self' | 'mic';
}

export interface ChordProgress {
  startedAt: string;
  lastAt: string;
  /** Seconds spent in timed practice drills for this chord. */
  practiceSeconds: number;
  /** Completed timed drills (form, strum, release, repeat). */
  drills: number;
  checks: CleanCheck[];
  /** Best one-minute-changes result involving this chord (changes per minute). */
  bestChanges: number;
  /** Latest confidence self-rating, 1 (shaky) – 5 (automatic). */
  confidence?: number;
}

export interface TransitionRecord {
  at: string;
  day: string;
  chords: string[];
  bpm: number;
  beatsPerChord: number;
  seconds: number;
  /** Perceived difficulty, 1 (easy) – 5 (couldn't keep up). */
  difficulty: number;
}

/** A one-minute-changes test: how many clean changes between two chords in 60 seconds. */
export interface ChangesRecord {
  at: string;
  day: string;
  chords: [string, string];
  changes: number;
}

export interface StrumRecord {
  at: string;
  day: string;
  pattern: string;
  bpm: number;
  seconds: number;
  /** Self-rating of how steady it felt, 1–5. */
  feel: number;
}

export type AssessmentKind = 'quiz' | 'rhythm' | 'level' | 'chord-quiz';

export interface AssessmentResult {
  at: string;
  day: string;
  kind: AssessmentKind;
  /** Level number for quizzes and level assessments. */
  level?: number;
  /** 0–100. */
  score: number;
  passed: boolean;
  /** Short human-readable details, e.g. "Average 38 ms early, 92% within 60 ms". */
  detail?: string;
  bpm?: number;
  method?: 'tap' | 'mic';
}

export type SectionStatus = 'new' | 'practising' | 'solid';

export interface SongLearning {
  slug: string;
  title: string;
  startedAt: string;
  lastAt: string;
  /** Section label/index → status and best tempo (% of target). */
  sections: Record<string, { status: SectionStatus; bestPct: number }>;
  /** Full play-throughs at or above the target tempo. */
  fullRuns: number;
  /** Highest tempo reached in a full run, as % of the target. */
  bestPct: number;
  completedAt?: string;
  /** True if this is a Shabbos / zemiros song (for achievements). */
  shabbos?: boolean;
}

export type PracticeKind = 'daily' | 'lesson' | 'chord' | 'transition' | 'strum' | 'song' | 'theory' | 'assessment';

export interface PracticeLog {
  at: string;
  day: string;
  kind: PracticeKind;
  seconds: number;
  /** For daily sessions: the planned minutes and whether every block was finished. */
  planned?: number;
  completed?: boolean;
  label?: string;
}

export interface AcademyState {
  v: 1;
  profile: AcademyProfile | null;
  chords: Record<string, ChordProgress>;
  /** Lesson id → completion time. */
  lessons: Record<string, string>;
  transitions: TransitionRecord[];
  changes: ChangesRecord[];
  strums: StrumRecord[];
  assessments: AssessmentResult[];
  songs: Record<string, SongLearning>;
  log: PracticeLog[];
  /** Achievement id → when it was earned. */
  achievements: Record<string, string>;
  /** Theory topics read. */
  theory: Record<string, string>;
  updatedAt: string;
}

export function emptyAcademy(): AcademyState {
  return {
    v: 1, profile: null, chords: {}, lessons: {}, transitions: [], changes: [], strums: [], assessments: [],
    songs: {}, log: [], achievements: {}, theory: {}, updatedAt: new Date(0).toISOString(),
  };
}
