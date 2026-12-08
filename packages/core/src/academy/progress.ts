/**
 * Guitar Academy logic: mastery, placement, recommendations, practice sessions,
 * streaks, assessments, achievements and song plans. Pure functions over AcademyState.
 *
 * Honesty rules built in here:
 *  - A chord is never "mastered" from one click. Mastery needs clean string-by-string
 *    checks on two different days, a one-minute-changes result at the target, and a
 *    confidence rating of 4 or 5.
 *  - Results are recorded as what they are: self-assessed ('self'), tapped ('tap') or
 *    heard by the microphone ('mic'). The app never claims to see finger placement.
 */
import { ACADEMY_CHORDS, BARRE_CHORDS, CHORD_BY_SYMBOL, FIRST_CHORDS, TRANSITION_DRILLS, type AcademyChord } from './chords.js';
import { LESSONS, LEVEL_QUIZZES, lessonsForLevel } from './curriculum.js';
import type { Lesson } from './lessons.js';
import {
  type AcademyLevelChoice, type AcademyState, type ChordProgress, type ChordStatus, type Goal, type PracticeKind,
  type SongLearning, emptyAcademy,
} from './types.js';

// ── Dates ─────────────────────────────────────────────────────────────────────

/** Local calendar day, YYYY-MM-DD. */
export function dayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function dayToDate(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(day: string, n: number): string {
  const d = dayToDate(day);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

/** Monday of the week containing `day`. */
export function weekStart(day: string): string {
  const d = dayToDate(day);
  const dow = (d.getDay() + 6) % 7;
  return addDays(day, -dow);
}

function weekNumber(day: string): number {
  return Math.floor(dayToDate(weekStart(day)).getTime() / (7 * 86400000));
}

// ── Updating state ────────────────────────────────────────────────────────────

/** Copy-on-write update. */
export function update(state: AcademyState, fn: (s: AcademyState) => void, now = new Date()): AcademyState {
  const s = structuredClone(state);
  fn(s);
  s.updatedAt = now.toISOString();
  return s;
}

function touchChord(s: AcademyState, symbol: string, now: Date): ChordProgress {
  const iso = now.toISOString();
  const c = s.chords[symbol] ?? (s.chords[symbol] = { startedAt: iso, lastAt: iso, practiceSeconds: 0, drills: 0, checks: [], bestChanges: 0 });
  c.lastAt = iso;
  return c;
}

export function logPractice(s: AcademyState, kind: PracticeKind, seconds: number, now: Date, extra: { label?: string; planned?: number; completed?: boolean } = {}) {
  s.log.push({ at: now.toISOString(), day: dayKey(now), kind, seconds: Math.max(0, Math.round(seconds)), ...extra });
  if (s.log.length > LIMITS.log) s.log.splice(0, s.log.length - LIMITS.log);
}

export const actions = {
  startChord(s: AcademyState, symbol: string, now = new Date()) { touchChord(s, symbol, now); },
  chordDrill(s: AcademyState, symbol: string, seconds: number, now = new Date()) {
    const c = touchChord(s, symbol, now);
    c.practiceSeconds += Math.round(seconds);
    if (seconds >= 30) c.drills += 1;
    logPractice(s, 'chord', seconds, now, { label: symbol });
  },
  cleanCheck(s: AcademyState, symbol: string, strings: number, clean: number, method: 'self' | 'mic', now = new Date()) {
    const c = touchChord(s, symbol, now);
    c.checks.push({ at: now.toISOString(), day: dayKey(now), strings, clean: Math.min(strings, Math.max(0, clean)), method });
    if (c.checks.length > 40) c.checks.splice(0, c.checks.length - 40);
  },
  confidence(s: AcademyState, symbol: string, rating: number, now = new Date()) {
    touchChord(s, symbol, now).confidence = Math.max(1, Math.min(5, Math.round(rating)));
  },
  changes(s: AcademyState, chords: [string, string], changes: number, now = new Date()) {
    const n = Math.max(0, Math.min(200, Math.round(changes)));
    s.changes.push({ at: now.toISOString(), day: dayKey(now), chords, changes: n });
    for (const sym of chords) {
      const c = touchChord(s, sym, now);
      c.bestChanges = Math.max(c.bestChanges, n);
    }
    logPractice(s, 'transition', 60, now, { label: chords.join('→') });
  },
  transition(s: AcademyState, chords: string[], bpm: number, beatsPerChord: number, seconds: number, difficulty: number, now = new Date()) {
    s.transitions.push({ at: now.toISOString(), day: dayKey(now), chords, bpm: Math.round(bpm), beatsPerChord, seconds: Math.round(seconds), difficulty: Math.max(1, Math.min(5, Math.round(difficulty))) });
    for (const sym of chords) touchChord(s, sym, now);
    logPractice(s, 'transition', seconds, now, { label: chords.join('→') });
  },
  strum(s: AcademyState, pattern: string, bpm: number, seconds: number, feel: number, now = new Date()) {
    s.strums.push({ at: now.toISOString(), day: dayKey(now), pattern, bpm: Math.round(bpm), seconds: Math.round(seconds), feel: Math.max(1, Math.min(5, Math.round(feel))) });
    logPractice(s, 'strum', seconds, now, { label: pattern });
  },
  completeLesson(s: AcademyState, lessonId: string, seconds: number, now = new Date()) {
    if (!s.lessons[lessonId]) s.lessons[lessonId] = now.toISOString();
    logPractice(s, 'lesson', seconds, now, { label: lessonId });
  },
  readTheory(s: AcademyState, topic: string, seconds: number, now = new Date()) {
    if (!s.theory[topic]) s.theory[topic] = now.toISOString();
    if (seconds > 0) logPractice(s, 'theory', seconds, now, { label: topic });
  },
  assessment(s: AcademyState, r: Omit<AcademyState['assessments'][number], 'at' | 'day'>, now = new Date()) {
    s.assessments.push({ ...r, at: now.toISOString(), day: dayKey(now) });
  },
};

// ── Chord mastery ─────────────────────────────────────────────────────────────

export interface Criterion { id: string; label: string; met: boolean; detail: string }

export function changesTarget(symbol: string): number {
  return CHORD_BY_SYMBOL.get(symbol)?.changesTarget ?? (BARRE_CHORDS.has(symbol) ? 20 : 30);
}

export function chordStatus(state: AcademyState, symbol: string): { status: ChordStatus; criteria: Criterion[] } {
  const c = state.chords[symbol];
  const target = changesTarget(symbol);
  const cleanDays = c ? new Set(c.checks.filter((k) => k.clean >= k.strings && k.strings > 0).map((k) => k.day)).size : 0;
  const criteria: Criterion[] = [
    { id: 'clean', label: 'Clean on two different days', met: cleanDays >= 2, detail: cleanDays ? `Every string clean on ${cleanDays} day${cleanDays === 1 ? '' : 's'}` : 'No clean string-by-string check yet' },
    { id: 'changes', label: `${target} changes in one minute`, met: (c?.bestChanges ?? 0) >= target, detail: c?.bestChanges ? `Best so far: ${c.bestChanges}` : 'No one-minute-changes result yet' },
    { id: 'confidence', label: 'You feel confident (4 or 5 out of 5)', met: (c?.confidence ?? 0) >= 4, detail: c?.confidence ? `Your rating: ${c.confidence}/5` : 'Not rated yet' },
  ];
  if (!c) return { status: 'not-started', criteria };
  if (criteria.every((k) => k.met)) return { status: 'mastered', criteria };
  const practised = c.drills > 0 || c.checks.length > 0 || c.bestChanges > 0 || c.practiceSeconds >= 60;
  return { status: practised ? 'practising' : 'learning', criteria };
}

const STATUS_RANK: Record<ChordStatus, number> = { 'not-started': 0, learning: 1, practising: 2, mastered: 3 };

export function atLeast(state: AcademyState, symbol: string, min: ChordStatus): boolean {
  return STATUS_RANK[chordStatus(state, symbol).status] >= STATUS_RANK[min];
}

export function chordsWith(state: AcademyState, min: ChordStatus): string[] {
  return Object.keys(state.chords).filter((s) => atLeast(state, s, min));
}

// ── Transitions ───────────────────────────────────────────────────────────────

export const transitionKey = (chords: string[]) => chords.join('→');

export function transitionHistory(state: AcademyState, chords: string[]) {
  const key = transitionKey(chords);
  return state.transitions.filter((t) => transitionKey(t.chords) === key);
}

/** Next tempo and beats-per-chord for a drill, from how the last attempts felt. */
export function nextTransitionTarget(state: AcademyState, chords: string[], start: { bpm: number; beatsPerChord: number } = { bpm: 50, beatsPerChord: 4 }): { bpm: number; beatsPerChord: number; reason: string } {
  const hist = transitionHistory(state, chords);
  const last = hist[hist.length - 1];
  if (!last) return { ...start, reason: 'Start slowly: four beats on each chord.' };
  let { bpm, beatsPerChord } = last;
  let reason: string;
  if (last.difficulty <= 2) { bpm += 8; reason = 'That felt easy, so the tempo goes up 8 BPM.'; }
  else if (last.difficulty === 3) { bpm += 4; reason = 'Good: a small step up of 4 BPM.'; }
  else if (last.difficulty === 4) { reason = 'Stay at this tempo until it feels comfortable.'; }
  else { bpm -= 6; reason = 'Let’s slow down 6 BPM: accuracy first.'; }
  // Once changes are easy at a brisk tempo, change more often instead of going faster.
  if (bpm >= 96 && beatsPerChord > 1 && last.difficulty <= 2) {
    beatsPerChord = beatsPerChord === 4 ? 2 : 1;
    bpm = 64;
    reason = `Changing every ${beatsPerChord === 2 ? 'two beats' : 'beat'} now, back at a calmer tempo.`;
  }
  return { bpm: Math.max(40, Math.min(180, bpm)), beatsPerChord, reason };
}

/** "Effective" speed of a transition result: chord changes per minute. */
export function changesPerMinute(bpm: number, beatsPerChord: number) {
  return Math.round(bpm / beatsPerChord);
}

// ── Strumming ────────────────────────────────────────────────────────────────

/** Highest tempo the learner rated as steady (feel ≥ 4). */
export function strumBest(state: AcademyState, pattern: string): number {
  return state.strums.filter((r) => r.pattern === pattern && r.feel >= 4).reduce((m, r) => Math.max(m, r.bpm), 0);
}

// ── Rhythm (tap-along or microphone onsets) ───────────────────────────────────

export interface TimingResult { score: number; hits: number; misses: number; extras: number; meanOffsetMs: number; spreadMs: number; within60: number }

/**
 * Score hits (taps or detected strums) against the beats they should land on.
 * Times in seconds. A hit within 60 ms counts fully; the credit fades to zero at 150 ms.
 */
export function scoreTiming(beats: number[], hits: number[]): TimingResult {
  const used = new Set<number>();
  const offsets: number[] = [];
  let credit = 0;
  for (const b of beats) {
    let best = -1;
    let bestD = Infinity;
    hits.forEach((h, i) => {
      if (used.has(i)) return;
      const d = Math.abs(h - b);
      if (d < bestD) { bestD = d; best = i; }
    });
    if (best >= 0 && bestD <= 0.15) {
      used.add(best);
      const off = hits[best] - b;
      offsets.push(off);
      credit += bestD <= 0.06 ? 1 : 1 - (bestD - 0.06) / 0.09;
    }
  }
  const hitsN = offsets.length;
  const extras = hits.length - used.size;
  const mean = hitsN ? offsets.reduce((a, b) => a + b, 0) / hitsN : 0;
  const spread = hitsN ? Math.sqrt(offsets.reduce((a, b) => a + (b - mean) ** 2, 0) / hitsN) : 0;
  const raw = beats.length ? credit / beats.length : 0;
  const penalty = beats.length ? Math.min(0.3, extras / beats.length / 2) : 0;
  return {
    score: Math.round(Math.max(0, raw - penalty) * 100),
    hits: hitsN,
    misses: beats.length - hitsN,
    extras,
    meanOffsetMs: Math.round(mean * 1000),
    spreadMs: Math.round(spread * 1000),
    within60: hitsN ? Math.round((offsets.filter((o) => Math.abs(o) <= 0.06).length / beats.length) * 100) : 0,
  };
}

export function bestRhythm(state: AcademyState, minBpm = 0): number {
  return state.assessments.filter((a) => a.kind === 'rhythm' && (a.bpm ?? 0) >= minBpm).reduce((m, a) => Math.max(m, a.score), 0);
}

// ── Levels and placement ─────────────────────────────────────────────────────

export function startLevel(choice: AcademyLevelChoice | undefined): number {
  return choice === 'advanced' ? 4 : choice === 'intermediate' ? 3 : 1;
}

export function passedLevels(state: AcademyState): number[] {
  return [...new Set(state.assessments.filter((a) => a.kind === 'level' && a.passed && a.level).map((a) => a.level!))].sort();
}

/** The level the learner is working on now (6 = all five complete). */
export function currentLevel(state: AcademyState): number {
  let lvl = startLevel(state.profile?.level);
  const passed = new Set(passedLevels(state));
  while (passed.has(lvl) && lvl <= 5) lvl++;
  return Math.min(6, lvl);
}

export function quizPassed(state: AcademyState, level: number): boolean {
  return state.assessments.some((a) => a.kind === 'quiz' && a.level === level && a.passed);
}

export function songsCompleted(state: AcademyState): SongLearning[] {
  return Object.values(state.songs).filter((s) => s.completedAt);
}

export interface Requirement { id: string; label: string; met: boolean; detail: string; link?: { route: string; param?: string } }

function req(id: string, label: string, met: boolean, detail: string, link?: Requirement['link']): Requirement {
  return { id, label, met, detail, link };
}

function bestTransition(state: AcademyState, minChords: number, beatsPerChord: number, maxDifficulty = 3): number {
  return state.transitions.filter((t) => t.chords.length >= minChords && t.beatsPerChord <= beatsPerChord && t.difficulty <= maxDifficulty).reduce((m, t) => Math.max(m, t.bpm), 0);
}

function bestChangesWith(state: AcademyState, chords: string[]): number {
  return state.changes.filter((c) => c.chords.some((x) => chords.includes(x))).reduce((m, c) => Math.max(m, c.changes), 0);
}

function countAtLeast(state: AcademyState, chords: string[], min: ChordStatus) {
  return chords.filter((c) => atLeast(state, c, min)).length;
}

/** Everything a level assessment checks. Each item comes from a recorded result, not a button. */
export function levelRequirements(state: AcademyState, level: number): Requirement[] {
  const mastered = chordsWith(state, 'mastered').length;
  const songs = songsCompleted(state).length;
  const quiz = req('quiz', `Level ${level} quiz (4 of 5 or better)`, quizPassed(state, level), quizPassed(state, level) ? 'Passed' : 'Not passed yet', { route: 'assessment', param: String(level) });
  const strumReq = (pattern: string, label: string, bpm: number) => {
    const b = strumBest(state, pattern);
    return req('strum-' + pattern, `${label} at ${bpm} BPM, feeling steady`, b >= bpm, b ? `Best steady tempo: ${b} BPM` : 'Not recorded yet', { route: 'strum-school' });
  };
  const rhythmReq = (score: number, bpm = 0) => {
    const b = bestRhythm(state, bpm);
    return req('rhythm', `Rhythm test score ${score}+${bpm ? ` at ${bpm} BPM or faster` : ''}`, b >= score, b ? `Best: ${b}` : 'Not taken yet', { route: 'assessment', param: 'rhythm' });
  };
  const songsReq = (n: number) => req('songs', `${n} song${n === 1 ? '' : 's'} learned all the way through`, songs >= n, `${songs} so far`, { route: 'learn' });
  switch (level) {
    case 1: {
      const n = countAtLeast(state, FIRST_CHORDS, 'practising');
      const m = countAtLeast(state, FIRST_CHORDS, 'mastered');
      const ch = bestChangesWith(state, FIRST_CHORDS);
      return [
        req('chords', 'Em, Am, E, A, D, G and C at Practising or better', n === 7, `${n} of 7`, { route: 'trainer' }),
        req('mastered', 'Two of them mastered', m >= 2, `${m} mastered`, { route: 'trainer' }),
        req('changes', '20 changes in one minute between two of them', ch >= 20, ch ? `Best: ${ch}` : 'No result yet', { route: 'transitions' }),
        strumReq('downs', 'Four downstrokes', 70),
        quiz,
      ];
    }
    case 2: {
      const m = countAtLeast(state, FIRST_CHORDS, 'mastered');
      const t = bestTransition(state, 3, 4);
      return [
        req('dm', 'Dm at Practising or better', atLeast(state, 'Dm', 'practising'), chordStatus(state, 'Dm').status.replace('-', ' '), { route: 'trainer', param: 'Dm' }),
        req('mastered', 'Four of the first seven chords mastered', m >= 4, `${m} mastered`, { route: 'trainer' }),
        req('transition', 'A three-chord drill at 70 BPM (rated 3 or easier)', t >= 70, t ? `Best: ${t} BPM` : 'No result yet', { route: 'transitions' }),
        strumReq('folk', 'Folk strum', 80),
        rhythmReq(70),
        songsReq(1),
        quiz,
      ];
    }
    case 3: {
      const t = bestTransition(state, 2, 2);
      const fch = bestChangesWith(state, ['F', 'Bm']);
      return [
        req('barre', 'F and Bm at Practising or better', atLeast(state, 'F', 'practising') && atLeast(state, 'Bm', 'practising'), `F: ${chordStatus(state, 'F').status.replace('-', ' ')}, Bm: ${chordStatus(state, 'Bm').status.replace('-', ' ')}`, { route: 'trainer', param: 'F' }),
        req('b7', 'B7 at Practising or better', atLeast(state, 'B7', 'practising'), chordStatus(state, 'B7').status.replace('-', ' '), { route: 'trainer', param: 'B7' }),
        req('barre-changes', '15 changes in one minute with F or Bm', fch >= 15, fch ? `Best: ${fch}` : 'No result yet', { route: 'transitions' }),
        req('mastered', 'Six chords mastered', mastered >= 6, `${mastered} mastered`, { route: 'trainer' }),
        req('tempo', 'Changing every two beats at 80 BPM (rated 3 or easier)', t >= 80, t ? `Best: ${t} BPM` : 'No result yet', { route: 'transitions' }),
        strumReq('chuck', 'Upbeat strum with chuck', 90),
        songsReq(3),
        quiz,
      ];
    }
    case 4: {
      const six8 = Math.max(strumBest(state, '68-basic'), strumBest(state, '68-ballad'));
      return [
        strumReq('arpeggio-44', 'Arpeggio fingerpicking', 70),
        strumReq('waltz', 'Waltz in 3/4', 90),
        req('68', 'A 6/8 pattern at 90 BPM, feeling steady', six8 >= 90, six8 ? `Best: ${six8} BPM` : 'Not recorded yet', { route: 'strum-school' }),
        req('dfs', 'D/F# at Practising or better', atLeast(state, 'D/F#', 'practising'), chordStatus(state, 'D/F#').status.replace('-', ' '), { route: 'trainer', param: 'D/F#' }),
        rhythmReq(80),
        songsReq(6),
        quiz,
      ];
    }
    default:
      return [
        strumReq('travis', 'Travis picking', 80),
        req('mastered', 'Ten chords mastered', mastered >= 10, `${mastered} mastered`, { route: 'trainer' }),
        rhythmReq(85, 100),
        songsReq(10),
        quiz,
      ];
  }
}

export function levelReady(state: AcademyState, level: number): boolean {
  return levelRequirements(state, level).every((r) => r.met);
}

// ── Personal learning path ───────────────────────────────────────────────────

export const GOAL_LABELS: Record<Goal, string> = {
  'jewish-songs': 'Play Jewish songs',
  zemiros: 'Shabbos zemiros',
  kumzitz: 'Lead a kumzitz',
  'accompany-singing': 'Accompany singing',
  simcha: 'Play at a wedding or simcha',
  skills: 'General guitar skills',
  fingerpicking: 'Fingerpicking',
  confident: 'Become a confident acoustic guitarist',
};

export const LEVEL_CHOICE_LABELS: Record<AcademyLevelChoice, { label: string; detail: string }> = {
  'complete-beginner': { label: 'Complete beginner', detail: 'I have never played, or only tried a few times.' },
  beginner: { label: 'Beginner', detail: 'I know a few chords but changing between them is slow.' },
  intermediate: { label: 'Intermediate', detail: 'I can play open chords and some songs, but not F or barre chords.' },
  advanced: { label: 'Advanced', detail: 'Barre chords are fine. I want fingerstyle, theory and arranging.' },
};

/** Lessons that serve each goal particularly well (shown as "for your goals"). */
const GOAL_LESSONS: Record<Goal, string[]> = {
  'jewish-songs': ['l2-dm', 'l2-first-songs', 'l4-progressions'],
  zemiros: ['l2-kumzitz', 'l4-34', 'l4-68', 'l2-first-songs'],
  kumzitz: ['l2-kumzitz', 'l3-capo', 'l5-strum', 'l5-accompany'],
  'accompany-singing': ['l2-switching', 'l3-capo', 'l4-transpose', 'l5-accompany'],
  simcha: ['l3-strum-adv', 'l3-tempo', 'l4-progressions'],
  skills: ['l3-keys', 'l4-theory', 'l3-barre'],
  fingerpicking: ['l4-fingerpicking', 'l4-arpeggios', 'l5-travis'],
  confident: ['l2-switching', 'l3-barre', 'l4-ear'],
};

export function lessonForGoals(lesson: Lesson, goals: Goal[]): Goal[] {
  return goals.filter((g) => GOAL_LESSONS[g].includes(lesson.id));
}

export type LessonState = 'done' | 'next' | 'open' | 'review' | 'later';

export function lessonState(state: AcademyState, lesson: Lesson): LessonState {
  if (state.lessons[lesson.id]) return 'done';
  const lvl = currentLevel(state);
  if (lesson.level < lvl) return 'review';
  if (lesson.level > lvl) return 'later';
  const next = nextLesson(state);
  return next?.id === lesson.id ? 'next' : 'open';
}

/** The next lesson to take: first unfinished lesson of the current level (goal lessons are not skipped ahead). */
export function nextLesson(state: AcademyState): Lesson | undefined {
  const lvl = currentLevel(state);
  if (lvl > 5) return undefined;
  return lessonsForLevel(lvl).find((l) => !state.lessons[l.id]);
}

export interface Recommendation { kind: 'onboard' | 'lesson' | 'assessment' | 'practice' | 'song' | 'chord' | 'done'; title: string; detail: string; route: string; param?: string }

export function recommendNext(state: AcademyState): Recommendation {
  if (!state.profile) return { kind: 'onboard', title: 'Set up your learning path', detail: 'Two quick questions and Kinor builds a path for you.', route: 'academy' };
  const lvl = currentLevel(state);
  if (lvl > 5) return { kind: 'done', title: 'All five levels complete', detail: 'Keep your streak going with daily practice and new songs.', route: 'practice' };
  const lesson = nextLesson(state);
  if (lesson) return { kind: 'lesson', title: lesson.title, detail: `Level ${lesson.level} · about ${lesson.minutes} minutes. ${lesson.summary}`, route: 'lesson', param: lesson.id };
  const reqs = levelRequirements(state, lvl);
  const open = reqs.filter((r) => !r.met);
  if (!open.length) return { kind: 'assessment', title: `Complete the Level ${lvl} assessment`, detail: 'Everything is in place. Record your result and move up.', route: 'assessment', param: String(lvl) };
  const first = open[0];
  return { kind: 'practice', title: first.label, detail: `For the Level ${lvl} assessment. ${first.detail}.`, route: first.link?.route ?? 'practice', param: first.link?.param };
}

// ── Daily practice ───────────────────────────────────────────────────────────

export interface SongChoice { slug: string; title: string; shapes: string[]; difficulty?: string; categories?: string[] }

export type BlockKind = 'chord' | 'transition' | 'strum' | 'song' | 'lesson';

export interface PracticeBlock {
  id: string;
  kind: BlockKind;
  minutes: number;
  title: string;
  detail: string;
  chord?: string;
  chords?: string[];
  bpm?: number;
  beatsPerChord?: number;
  pattern?: string;
  songSlug?: string;
  lessonId?: string;
}

const WEIGHTS: Record<'early' | 'later', Record<BlockKind, number>> = {
  // A 15-minute beginner session: 3 chord, 4 transitions, 3 strumming, 5 song.
  early: { chord: 3, transition: 4, strum: 3, song: 5, lesson: 0 },
  later: { chord: 2, transition: 4, strum: 3, song: 6, lesson: 0 },
};

function allocate(minutes: number, weights: Partial<Record<BlockKind, number>>): Partial<Record<BlockKind, number>> {
  const entries = Object.entries(weights).filter(([, w]) => (w ?? 0) > 0) as [BlockKind, number][];
  const total = entries.reduce((a, [, w]) => a + w, 0);
  const raw = entries.map(([k, w]) => ({ k, exact: (minutes * w) / total }));
  const out = raw.map((r) => ({ k: r.k, m: Math.floor(r.exact), rem: r.exact - Math.floor(r.exact) }));
  let left = minutes - out.reduce((a, r) => a + r.m, 0);
  for (const r of [...out].sort((a, b) => b.rem - a.rem)) { if (left <= 0) break; r.m++; left--; }
  return Object.fromEntries(out.filter((r) => r.m > 0).map((r) => [r.k, r.m]));
}

/** Songs whose every chord shape is in `known`, allowing up to `maxNew` unknown shapes. */
export function playableSongs(songs: SongChoice[], known: Set<string>, maxNew = 0): (SongChoice & { newChords: string[] })[] {
  return songs
    .map((s) => ({ ...s, newChords: [...new Set(s.shapes)].filter((c) => !known.has(c)) }))
    .filter((s) => s.shapes.length > 0 && s.newChords.length <= maxNew)
    .sort((a, b) => a.newChords.length - b.newChords.length || new Set(a.shapes).size - new Set(b.shapes).size || a.title.localeCompare(b.title));
}

export const SHABBOS_SONGS = new Set(['yedid-nefesh', 'havdalah', 'kah-echsof', 'adon-olam', 'kiddish', 'shabbos-hayom-chazeik', 'nishmas']);

function goalSongBoost(s: SongChoice, goals: Goal[]): number {
  let b = 0;
  if (goals.includes('zemiros') && SHABBOS_SONGS.has(s.slug)) b += 2;
  if ((goals.includes('kumzitz') || goals.includes('jewish-songs')) && s.categories?.includes('kumzitz')) b += 1;
  if (goals.includes('simcha') && s.categories?.includes('niggunim')) b += 1;
  return b;
}

/** Recommend songs for learning now, honouring goals: playable first, then "one new chord" songs. */
export function recommendSongs(state: AcademyState, songs: SongChoice[], limit = 6): (SongChoice & { newChords: string[] })[] {
  const known = new Set(chordsWith(state, 'learning'));
  const goals = state.profile?.goals ?? [];
  const pool = playableSongs(songs, known, 1).filter((s) => !state.songs[s.slug]?.completedAt);
  return pool
    .sort((a, b) => a.newChords.length - b.newChords.length || goalSongBoost(b, goals) - goalSongBoost(a, goals) || new Set(a.shapes).size - new Set(b.shapes).size)
    .slice(0, limit);
}

function focusChord(state: AcademyState, lvl: number): AcademyChord {
  const eligible = ACADEMY_CHORDS.filter((c) => c.level <= Math.min(lvl, 5));
  const inProgress = eligible
    .filter((c) => { const st = chordStatus(state, c.symbol).status; return st === 'learning' || st === 'practising'; })
    .sort((a, b) => (state.chords[a.symbol].lastAt < state.chords[b.symbol].lastAt ? -1 : 1));
  if (inProgress.length) return inProgress[0];
  return eligible.find((c) => !state.chords[c.symbol]) ?? eligible[0];
}

function focusTransition(state: AcademyState, lvl: number): { chords: string[]; bpm: number; beatsPerChord: number; reason: string } {
  const started = new Set(Object.keys(state.chords));
  const drills = TRANSITION_DRILLS.filter((d) => d.level <= Math.min(lvl, 5) && d.chords.every((c) => started.has(c)));
  const scored = drills.map((d) => ({ d, n: transitionHistory(state, d.chords).length, best: Math.max(0, ...transitionHistory(state, d.chords).map((t) => changesPerMinute(t.bpm, t.beatsPerChord))) }));
  scored.sort((a, b) => a.best - b.best || a.n - b.n);
  const chords = scored[0]?.d.chords ?? (started.size >= 2 ? [...started].slice(-2) : ['Em', 'Am']);
  return { chords, ...nextTransitionTarget(state, chords) };
}

function focusPattern(state: AcademyState, lvl: number, goals: Goal[]): string {
  let pool: string[];
  if (lvl <= 1) pool = ['downs'];
  else if (lvl === 2) pool = ['downs-eighths', 'folk', 'kumzitz'];
  else if (lvl === 3) pool = ['folk', 'ballad', 'chuck', 'simcha-boom-chick', 'pop'];
  else if (lvl === 4) pool = ['arpeggio-44', 'waltz', '68-ballad', 'shabbos', 'arpeggio-34'];
  else pool = ['travis', 'arpeggio-68', 'freilach', 'chuck', 'kumzitz'];
  if (goals.includes('fingerpicking') && lvl >= 2) pool = [...pool, 'arpeggio-44'];
  if (goals.includes('kumzitz') && lvl >= 2) pool = [...pool, 'kumzitz'];
  if (goals.includes('zemiros') && lvl >= 2) pool = [...pool, 'shabbos'];
  if (goals.includes('simcha') && lvl >= 3) pool = [...pool, 'simcha-boom-chick'];
  const uniq = [...new Set(pool)];
  const count = (p: string) => state.strums.filter((r) => r.pattern === p).length;
  return uniq.sort((a, b) => count(a) - count(b))[0];
}

/**
 * Build a practice session for today from the learner's level, goals and history.
 * Deterministic for the same state, minutes and song list.
 */
export function generateSession(state: AcademyState, minutes: number, songs: SongChoice[] = [], strumBpm: (pattern: string) => number = () => 70): PracticeBlock[] {
  const lvl = Math.min(5, currentLevel(state));
  const goals = state.profile?.goals ?? [];
  const known = Object.keys(state.chords).length;
  const inProgress = Object.values(state.songs).filter((s) => !s.completedAt).sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1))[0];
  const rec = recommendSongs(state, songs, 1)[0];
  const lesson = nextLesson(state);
  const weights = { ...WEIGHTS[lvl <= 2 ? 'early' : 'later'] };
  // Too few chords for a real song yet: spend that time on the next lesson instead.
  const songAvailable = !!inProgress || (!!rec && known >= 2);
  if (!songAvailable) { weights.lesson = weights.song; weights.song = 0; }
  if (!lesson && !songAvailable) { weights.transition += weights.lesson; weights.lesson = 0; }
  const alloc = allocate(minutes, weights);

  const blocks: PracticeBlock[] = [];
  if (alloc.chord) {
    const c = focusChord(state, lvl);
    const st = chordStatus(state, c.symbol);
    const todo = st.criteria.find((k) => !k.met);
    blocks.push({ id: 'chord', kind: 'chord', minutes: alloc.chord, chord: c.symbol, title: `Chord: ${c.symbol}`, detail: st.status === 'not-started' ? `New chord: ${c.name}. Learn the shape and check every string.` : `Keep building ${c.symbol}. Next step to mastery: ${todo?.label.toLowerCase() ?? 'keep it fresh'}.` });
  }
  if (alloc.transition) {
    const t = focusTransition(state, lvl);
    blocks.push({ id: 'transition', kind: 'transition', minutes: alloc.transition, chords: t.chords, bpm: t.bpm, beatsPerChord: t.beatsPerChord, title: `Changes: ${t.chords.join(' → ')}`, detail: `${t.bpm} BPM, ${t.beatsPerChord} beat${t.beatsPerChord === 1 ? '' : 's'} per chord. ${t.reason}` });
  }
  if (alloc.strum) {
    const p = focusPattern(state, lvl, goals);
    const best = strumBest(state, p);
    blocks.push({ id: 'strum', kind: 'strum', minutes: alloc.strum, pattern: p, bpm: best ? best + 4 : strumBpm(p), title: 'Strumming', detail: best ? `Your steady best is ${best} BPM. Try a little faster.` : 'Start slow and keep the hand moving.' });
  }
  if (alloc.lesson && lesson) {
    blocks.push({ id: 'lesson', kind: 'lesson', minutes: alloc.lesson, lessonId: lesson.id, title: `Lesson: ${lesson.title}`, detail: lesson.summary });
  }
  if (alloc.song) {
    const s = inProgress ? { slug: inProgress.slug, title: inProgress.title } : rec!;
    blocks.push({ id: 'song', kind: 'song', minutes: alloc.song, songSlug: s.slug, title: `Song: ${s.title}`, detail: inProgress ? 'Carry on where you left off.' : 'A song that uses the chords you know.' });
  }
  return blocks;
}

// ── Streaks and totals ───────────────────────────────────────────────────────

export function practiceDays(state: AcademyState): Set<string> {
  return new Set(state.log.filter((l) => l.seconds > 0 || l.completed).map((l) => l.day));
}

/** Consecutive practice days ending today (or yesterday, if today isn't done yet). */
export function streak(state: AcademyState, today: string): number {
  const days = practiceDays(state);
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) { n++; d = addDays(d, -1); }
  return n;
}

export function longestStreak(state: AcademyState): number {
  const days = [...practiceDays(state)].sort();
  let best = 0;
  let run = 0;
  let prev = '';
  for (const d of days) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export function totalSeconds(state: AcademyState): number {
  return state.log.reduce((a, l) => a + l.seconds, 0);
}

export function minutesOn(state: AcademyState, day: string): number {
  return state.log.filter((l) => l.day === day).reduce((a, l) => a + l.seconds, 0) / 60;
}

export function weekMinutes(state: AcademyState, today: string): number {
  const start = weekStart(today);
  return state.log.filter((l) => l.day >= start && l.day <= today).reduce((a, l) => a + l.seconds, 0) / 60;
}

/** Minutes per day for the last `n` days, oldest first. */
export function dailyMinutes(state: AcademyState, today: string, n: number): { day: string; minutes: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const day = addDays(today, i - n + 1);
    return { day, minutes: Math.round(minutesOn(state, day) * 10) / 10 };
  });
}

// ── Weekly challenges ────────────────────────────────────────────────────────

export interface WeeklyChallenge { id: string; title: string; detail: string; target: number; progress: number; unit: string }

export function weeklyChallenge(state: AcademyState, today: string): WeeklyChallenge {
  const start = weekStart(today);
  const inWeek = <T extends { day: string }>(xs: T[]) => xs.filter((x) => x.day >= start && x.day <= today);
  const list: (() => WeeklyChallenge)[] = [
    () => ({ id: 'days', title: 'Four practice days', detail: 'Practise on four different days this week.', target: 4, unit: 'days', progress: new Set(inWeek(state.log).filter((l) => l.seconds > 0).map((l) => l.day)).size }),
    () => ({ id: 'transitions', title: 'Five transition drills', detail: 'Complete five chord-transition drills this week.', target: 5, unit: 'drills', progress: inWeek(state.transitions).length }),
    () => {
      const before = state.changes.filter((c) => c.day < start).reduce((m, c) => Math.max(m, c.changes), 0);
      const now = inWeek(state.changes).reduce((m, c) => Math.max(m, c.changes), 0);
      return { id: 'changes', title: 'Beat your one-minute-changes record', detail: before ? `Your record before this week: ${before}. Beat it.` : 'Do a one-minute-changes test and set your first record.', target: before + 1, unit: 'changes', progress: now };
    },
    () => ({ id: 'strums', title: 'Three different strums', detail: 'Practise three different strumming patterns this week.', target: 3, unit: 'patterns', progress: new Set(inWeek(state.strums).map((s) => s.pattern)).size }),
    () => ({ id: 'minutes', title: 'One hour of practice', detail: 'Reach 60 minutes of practice this week.', target: 60, unit: 'minutes', progress: Math.round(weekMinutes(state, today)) }),
    () => ({ id: 'sessions', title: 'Three daily sessions', detail: 'Finish three daily practice sessions this week.', target: 3, unit: 'sessions', progress: inWeek(state.log).filter((l) => l.kind === 'daily' && l.completed).length }),
  ];
  return list[((weekNumber(today) % list.length) + list.length) % list.length]();
}

// ── Achievements ─────────────────────────────────────────────────────────────

export interface Achievement { id: string; title: string; detail: string; test: (s: AcademyState, today: string) => boolean }

const hours = (s: AcademyState) => totalSeconds(s) / 3600;

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-lesson', title: 'First lesson', detail: 'Completed your first Academy lesson.', test: (s) => Object.keys(s.lessons).length >= 1 },
  { id: 'first-chord', title: 'First chord', detail: 'Started practising your first chord.', test: (s) => chordsWith(s, 'practising').length >= 1 },
  { id: 'first-five', title: 'First Five Chords', detail: 'Five chords at Practising or better.', test: (s) => chordsWith(s, 'practising').length >= 5 },
  { id: 'open-seven', title: 'The seven open chords', detail: 'Em, Am, E, A, D, G and C all at Practising or better.', test: (s) => FIRST_CHORDS.every((c) => atLeast(s, c, 'practising')) },
  { id: 'first-mastered', title: 'First chord mastered', detail: 'Clean on two days, fast changes and confidence.', test: (s) => chordsWith(s, 'mastered').length >= 1 },
  { id: 'mastered-10', title: 'Ten chords mastered', detail: 'Ten chords fully mastered.', test: (s) => chordsWith(s, 'mastered').length >= 10 },
  { id: 'first-barre', title: 'First Barre Chord', detail: 'A barre chord with every string ringing clean.', test: (s) => [...BARRE_CHORDS].some((c) => s.chords[c]?.checks.some((k) => k.clean >= k.strings && k.strings >= 5)) },
  { id: 'first-transition', title: 'First transition drill', detail: 'Completed a chord-transition drill.', test: (s) => s.transitions.length >= 1 },
  { id: 'changes-30', title: '30 changes a minute', detail: 'Thirty clean chord changes in one minute.', test: (s) => s.changes.some((c) => c.changes >= 30) },
  { id: 'changes-60', title: '60 changes a minute', detail: 'One clean change every second for a full minute.', test: (s) => s.changes.some((c) => c.changes >= 60) },
  { id: 'first-strum', title: 'First rhythm', detail: 'Recorded your first strumming practice.', test: (s) => s.strums.length >= 1 },
  { id: 'first-fingerpicking', title: 'First fingerpicking', detail: 'Practised a fingerpicking pattern.', test: (s) => s.strums.some((r) => ['arpeggio-44', 'arpeggio-34', 'arpeggio-68', 'travis'].includes(r.pattern)) },
  { id: 'steady-rhythm', title: 'Steady hands', detail: 'Scored 85 or more in the rhythm test.', test: (s) => bestRhythm(s) >= 85 },
  { id: 'first-session', title: 'First daily session', detail: 'Finished a full daily practice session.', test: (s) => s.log.some((l) => l.kind === 'daily' && l.completed) },
  { id: 'streak-3', title: 'Three-day streak', detail: 'Practised three days in a row.', test: (s) => longestStreak(s) >= 3 },
  { id: 'streak-10', title: 'Ten-Day Practice Streak', detail: 'Practised ten days in a row.', test: (s) => longestStreak(s) >= 10 },
  { id: 'streak-30', title: 'Thirty-day streak', detail: 'A month of daily practice.', test: (s) => longestStreak(s) >= 30 },
  { id: 'hour-1', title: 'First hour', detail: 'One hour of practice in total.', test: (s) => hours(s) >= 1 },
  { id: 'hours-10', title: 'Ten hours', detail: 'Ten hours of practice in total.', test: (s) => hours(s) >= 10 },
  { id: 'hours-50', title: 'Fifty hours', detail: 'Fifty hours of practice in total.', test: (s) => hours(s) >= 50 },
  { id: 'first-song', title: 'First Complete Song', detail: 'Learned a whole song, every section.', test: (s) => songsCompleted(s).length >= 1 },
  { id: 'first-shabbos', title: 'First Shabbos Song', detail: 'Learned a Shabbos song or zemer all the way through.', test: (s) => songsCompleted(s).some((x) => x.shabbos || SHABBOS_SONGS.has(x.slug)) },
  { id: 'songs-5', title: 'Five songs', detail: 'Five songs learned.', test: (s) => songsCompleted(s).length >= 5 },
  { id: 'songs-20', title: 'First 20 Songs', detail: 'Twenty songs learned.', test: (s) => songsCompleted(s).length >= 20 },
  ...[1, 2, 3, 4, 5].map((n): Achievement => ({ id: `level-${n}`, title: `Level ${n} complete`, detail: `Passed the Level ${n} assessment.`, test: (s) => passedLevels(s).includes(n) })),
];

/** Award any newly earned achievements; returns the ids awarded. */
export function awardAchievements(s: AcademyState, now = new Date()): string[] {
  const today = dayKey(now);
  const fresh: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (!s.achievements[a.id] && a.test(s, today)) {
      s.achievements[a.id] = now.toISOString();
      fresh.push(a.id);
    }
  }
  return fresh;
}

// ── Song-based learning ─────────────────────────────────────────────────────

export interface SongPlanInput {
  slug: string;
  title: string;
  /** Chord shapes as played (after capo), in order, consecutive repeats removed. */
  sequence: string[];
  sections: { key: string; label: string; chords: string[] }[];
  bpm?: number;
  time?: string;
}

export interface SongPlan {
  chords: { symbol: string; status: ChordStatus }[];
  newChords: string[];
  /** The most frequent chord changes in the song, most common first. */
  changes: { chords: [string, string]; count: number }[];
  /** The most repeated chord loop, if there is one. */
  loop?: string[];
  targetBpm: number;
  bpmKnown: boolean;
  /** The tempo (% of target) to practise at next. */
  nextPct: number;
  sections: { key: string; label: string; chords: string[]; status: 'new' | 'practising' | 'solid'; bestPct: number }[];
  readyForFull: boolean;
  complete: boolean;
}

export const TEMPO_STEPS = [60, 75, 90, 100];

function findLoop(seq: string[]): string[] | undefined {
  let best: { loop: string[]; n: number } | undefined;
  for (let len = 2; len <= 4; len++) {
    const counts = new Map<string, number>();
    for (let i = 0; i + len <= seq.length; i++) {
      const k = seq.slice(i, i + len).join('|');
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    for (const [k, n] of counts) {
      const score = n * len;
      if (n >= 2 && (!best || score > best.n)) best = { loop: k.split('|'), n: score };
    }
  }
  return best?.loop;
}

export function songPlan(state: AcademyState, input: SongPlanInput): SongPlan {
  const distinct = [...new Set(input.sequence)];
  const chords = distinct.map((symbol) => ({ symbol, status: chordStatus(state, symbol).status }));
  const pairs = new Map<string, number>();
  for (let i = 1; i < input.sequence.length; i++) {
    const a = input.sequence[i - 1];
    const b = input.sequence[i];
    if (a === b) continue;
    const k = [a, b].sort().join('|');
    pairs.set(k, (pairs.get(k) ?? 0) + 1);
  }
  const changes = [...pairs.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, count]) => ({ chords: k.split('|') as [string, string], count }));
  const rec = state.songs[input.slug];
  const sections = input.sections.map((s) => ({ ...s, status: rec?.sections[s.key]?.status ?? 'new' as const, bestPct: rec?.sections[s.key]?.bestPct ?? 0 }));
  const lowest = sections.length ? Math.min(...sections.map((s) => s.bestPct)) : rec?.bestPct ?? 0;
  const nextPct = TEMPO_STEPS.find((p) => p > lowest) ?? 100;
  return {
    chords,
    newChords: chords.filter((c) => c.status === 'not-started' || c.status === 'learning').map((c) => c.symbol),
    changes,
    loop: findLoop(input.sequence),
    targetBpm: input.bpm ?? 72,
    bpmKnown: !!input.bpm,
    nextPct,
    sections,
    readyForFull: sections.every((s) => s.status === 'solid'),
    complete: !!rec?.completedAt,
  };
}

export const songActions = {
  start(s: AcademyState, slug: string, title: string, now = new Date()) {
    const iso = now.toISOString();
    s.songs[slug] ??= { slug, title, startedAt: iso, lastAt: iso, sections: {}, fullRuns: 0, bestPct: 0, shabbos: SHABBOS_SONGS.has(slug) || undefined };
    s.songs[slug].lastAt = iso;
    return s.songs[slug];
  },
  /** Record a section run at a tempo (% of target) with how it went. */
  section(s: AcademyState, slug: string, title: string, key: string, pct: number, feel: 'shaky' | 'ok' | 'solid', seconds: number, now = new Date()) {
    const song = songActions.start(s, slug, title, now);
    const prev = song.sections[key] ?? { status: 'new', bestPct: 0 };
    const ok = feel !== 'shaky';
    song.sections[key] = {
      status: feel === 'solid' && pct >= 90 ? 'solid' : prev.status === 'solid' ? 'solid' : 'practising',
      bestPct: ok ? Math.max(prev.bestPct, pct) : prev.bestPct,
    };
    logPractice(s, 'song', seconds, now, { label: slug });
  },
  /** Record a full run-through. The song is complete after a solid run at 90%+ once every section is solid. */
  fullRun(s: AcademyState, slug: string, title: string, pct: number, feel: 'shaky' | 'ok' | 'solid', seconds: number, allSectionsSolid: boolean, now = new Date()) {
    const song = songActions.start(s, slug, title, now);
    if (feel !== 'shaky') { song.fullRuns += 1; song.bestPct = Math.max(song.bestPct, pct); }
    if (feel === 'solid' && pct >= 90 && allSectionsSolid && !song.completedAt) song.completedAt = now.toISOString();
    logPractice(s, 'song', seconds, now, { label: slug });
  },
};

// ── Storage hygiene ──────────────────────────────────────────────────────────

export const LIMITS = { transitions: 1500, changes: 800, strums: 1500, assessments: 400, log: 4000, songs: 400, chords: 200 };

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x: unknown, max = 120): string | undefined => (typeof x === 'string' ? x.slice(0, max) : undefined);
const num = (x: unknown, lo: number, hi: number): number | undefined => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(hi, x)) : undefined);
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (x: unknown) => (typeof x === 'string' && DAY.test(x) ? x : undefined);
const iso = (x: unknown) => (typeof x === 'string' && !Number.isNaN(Date.parse(x)) ? x.slice(0, 40) : undefined);
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const chordSym = (x: unknown) => { const v = str(x, 16); return v && /^[A-G][^\s]{0,15}$/.test(v) ? v : undefined; };

const LEVEL_CHOICES: AcademyLevelChoice[] = ['complete-beginner', 'beginner', 'intermediate', 'advanced'];
const GOALS = Object.keys(GOAL_LABELS) as Goal[];
const KINDS: PracticeKind[] = ['daily', 'lesson', 'chord', 'transition', 'strum', 'song', 'theory', 'assessment'];

/** Accept untrusted JSON (from storage or the network) and return a valid AcademyState. */
export function normalizeAcademy(raw: unknown): AcademyState {
  const out = emptyAcademy();
  if (!isObj(raw)) return out;
  const p = raw.profile;
  if (isObj(p) && LEVEL_CHOICES.includes(p.level as AcademyLevelChoice)) {
    const dm = num(p.dailyMinutes, 5, 30) ?? 15;
    out.profile = {
      level: p.level as AcademyLevelChoice,
      goals: arr(p.goals).filter((g): g is Goal => GOALS.includes(g as Goal)).slice(0, 8),
      weeklyGoalMinutes: Math.round(num(p.weeklyGoalMinutes, 10, 1500) ?? 90),
      dailyMinutes: ([5, 10, 15, 20, 30] as const).find((x) => x === dm) ?? 15,
      onboardedAt: iso(p.onboardedAt) ?? new Date().toISOString(),
    };
  }
  if (isObj(raw.chords)) {
    for (const [k, v] of Object.entries(raw.chords).slice(0, LIMITS.chords)) {
      const sym = chordSym(k);
      if (!sym || !isObj(v)) continue;
      const startedAt = iso(v.startedAt);
      if (!startedAt) continue;
      out.chords[sym] = {
        startedAt,
        lastAt: iso(v.lastAt) ?? startedAt,
        practiceSeconds: Math.round(num(v.practiceSeconds, 0, 1e7) ?? 0),
        drills: Math.round(num(v.drills, 0, 1e5) ?? 0),
        checks: arr(v.checks).slice(-40).flatMap((c) => {
          if (!isObj(c)) return [];
          const at = iso(c.at); const d = day(c.day); const strings = num(c.strings, 1, 6); const clean = num(c.clean, 0, 6);
          return at && d && strings !== undefined && clean !== undefined ? [{ at, day: d, strings: Math.round(strings), clean: Math.round(Math.min(clean, strings)), method: c.method === 'mic' ? 'mic' as const : 'self' as const }] : [];
        }),
        bestChanges: Math.round(num(v.bestChanges, 0, 200) ?? 0),
        confidence: num(v.confidence, 1, 5) !== undefined ? Math.round(num(v.confidence, 1, 5)!) : undefined,
      };
    }
  }
  if (isObj(raw.lessons)) for (const [k, v] of Object.entries(raw.lessons).slice(0, 200)) { const t = iso(v); if (t && /^[a-z0-9-]{1,40}$/.test(k)) out.lessons[k] = t; }
  if (isObj(raw.theory)) for (const [k, v] of Object.entries(raw.theory).slice(0, 100)) { const t = iso(v); if (t && /^[a-z0-9-]{1,40}$/.test(k)) out.theory[k] = t; }
  if (isObj(raw.achievements)) for (const [k, v] of Object.entries(raw.achievements).slice(0, 200)) { const t = iso(v); if (t && /^[a-z0-9-]{1,40}$/.test(k)) out.achievements[k] = t; }
  const chordList = (x: unknown, max = 8) => arr(x).map(chordSym).filter((c): c is string => !!c).slice(0, max);
  out.transitions = arr(raw.transitions).slice(-LIMITS.transitions).flatMap((t) => {
    if (!isObj(t)) return [];
    const at = iso(t.at); const d = day(t.day); const chords = chordList(t.chords);
    const bpm = num(t.bpm, 20, 300); const bpc = num(t.beatsPerChord, 1, 8); const sec = num(t.seconds, 0, 36000); const diff = num(t.difficulty, 1, 5);
    return at && d && chords.length >= 2 && bpm && bpc && sec !== undefined && diff ? [{ at, day: d, chords, bpm: Math.round(bpm), beatsPerChord: Math.round(bpc), seconds: Math.round(sec), difficulty: Math.round(diff) }] : [];
  });
  out.changes = arr(raw.changes).slice(-LIMITS.changes).flatMap((c) => {
    if (!isObj(c)) return [];
    const at = iso(c.at); const d = day(c.day); const chords = chordList(c.chords, 2); const n = num(c.changes, 0, 200);
    return at && d && chords.length === 2 && n !== undefined ? [{ at, day: d, chords: chords as [string, string], changes: Math.round(n) }] : [];
  });
  out.strums = arr(raw.strums).slice(-LIMITS.strums).flatMap((r) => {
    if (!isObj(r)) return [];
    const at = iso(r.at); const d = day(r.day); const pattern = str(r.pattern, 40); const bpm = num(r.bpm, 20, 300); const sec = num(r.seconds, 0, 36000); const feel = num(r.feel, 1, 5);
    return at && d && pattern && bpm && sec !== undefined && feel ? [{ at, day: d, pattern, bpm: Math.round(bpm), seconds: Math.round(sec), feel: Math.round(feel) }] : [];
  });
  out.assessments = arr(raw.assessments).slice(-LIMITS.assessments).flatMap((a) => {
    if (!isObj(a)) return [];
    const at = iso(a.at); const d = day(a.day); const kind = a.kind; const score = num(a.score, 0, 100);
    if (!at || !d || score === undefined || !['quiz', 'rhythm', 'level', 'chord-quiz'].includes(kind as string)) return [];
    return [{ at, day: d, kind: kind as AcademyState['assessments'][number]['kind'], level: num(a.level, 1, 5), score: Math.round(score), passed: a.passed === true, detail: str(a.detail, 200), bpm: num(a.bpm, 20, 300), method: a.method === 'mic' ? 'mic' as const : a.method === 'tap' ? 'tap' as const : undefined }];
  });
  if (isObj(raw.songs)) {
    for (const [k, v] of Object.entries(raw.songs).slice(0, LIMITS.songs)) {
      if (!isObj(v) || !/^[a-z0-9-]{1,80}$/.test(k)) continue;
      const startedAt = iso(v.startedAt);
      if (!startedAt) continue;
      const sections: SongLearning['sections'] = {};
      if (isObj(v.sections)) for (const [sk, sv] of Object.entries(v.sections).slice(0, 40)) {
        if (!isObj(sv) || sk.length > 40) continue;
        const status = ['new', 'practising', 'solid'].includes(sv.status as string) ? sv.status as 'new' : 'new';
        sections[sk] = { status, bestPct: Math.round(num(sv.bestPct, 0, 150) ?? 0) };
      }
      out.songs[k] = { slug: k, title: str(v.title, 120) ?? k, startedAt, lastAt: iso(v.lastAt) ?? startedAt, sections, fullRuns: Math.round(num(v.fullRuns, 0, 1e5) ?? 0), bestPct: Math.round(num(v.bestPct, 0, 150) ?? 0), completedAt: iso(v.completedAt), shabbos: v.shabbos === true || undefined };
    }
  }
  out.log = arr(raw.log).slice(-LIMITS.log).flatMap((l) => {
    if (!isObj(l)) return [];
    const at = iso(l.at); const d = day(l.day); const sec = num(l.seconds, 0, 36000);
    if (!at || !d || sec === undefined || !KINDS.includes(l.kind as PracticeKind)) return [];
    return [{ at, day: d, kind: l.kind as PracticeKind, seconds: Math.round(sec), planned: num(l.planned, 1, 120), completed: l.completed === true ? true : undefined, label: str(l.label, 80) }];
  });
  out.updatedAt = iso(raw.updatedAt) ?? out.updatedAt;
  return out;
}

/** Combine two progress records (e.g. a guest's device progress into an account). Nothing is lost. */
export function mergeAcademy(a: AcademyState, b: AcademyState): AcademyState {
  const out = structuredClone(a);
  if (!out.profile || (b.profile && b.profile.onboardedAt > out.profile.onboardedAt)) out.profile = b.profile ?? out.profile;
  for (const [k, c] of Object.entries(b.chords)) {
    const x = out.chords[k];
    if (!x) { out.chords[k] = structuredClone(c); continue; }
    const seen = new Set(x.checks.map((k2) => k2.at));
    out.chords[k] = {
      startedAt: x.startedAt < c.startedAt ? x.startedAt : c.startedAt,
      lastAt: x.lastAt > c.lastAt ? x.lastAt : c.lastAt,
      practiceSeconds: x.practiceSeconds + c.practiceSeconds,
      drills: x.drills + c.drills,
      checks: [...x.checks, ...c.checks.filter((k2) => !seen.has(k2.at))].sort((p, q) => (p.at < q.at ? -1 : 1)).slice(-40),
      bestChanges: Math.max(x.bestChanges, c.bestChanges),
      confidence: (x.lastAt > c.lastAt ? x.confidence ?? c.confidence : c.confidence ?? x.confidence),
    };
  }
  const earliest = (p: Record<string, string>, q: Record<string, string>) => { for (const [k, v] of Object.entries(q)) if (!p[k] || v < p[k]) p[k] = v; };
  earliest(out.lessons, b.lessons);
  earliest(out.theory, b.theory);
  earliest(out.achievements, b.achievements);
  const union = <T extends { at: string }>(p: T[], q: T[], key: (t: T) => string, limit: number) => {
    const seen = new Set(p.map(key));
    return [...p, ...q.filter((t) => !seen.has(key(t)))].sort((x, y) => (x.at < y.at ? -1 : 1)).slice(-limit);
  };
  out.transitions = union(out.transitions, b.transitions, (t) => t.at + t.chords.join(), LIMITS.transitions);
  out.changes = union(out.changes, b.changes, (t) => t.at + t.chords.join(), LIMITS.changes);
  out.strums = union(out.strums, b.strums, (t) => t.at + t.pattern, LIMITS.strums);
  out.assessments = union(out.assessments, b.assessments, (t) => t.at + t.kind, LIMITS.assessments);
  out.log = union(out.log, b.log, (t) => t.at + t.kind + (t.label ?? ''), LIMITS.log);
  for (const [k, s] of Object.entries(b.songs)) {
    const x = out.songs[k];
    if (!x) { out.songs[k] = structuredClone(s); continue; }
    const sections = { ...x.sections };
    const rank = { new: 0, practising: 1, solid: 2 };
    for (const [sk, sv] of Object.entries(s.sections)) {
      const cur = sections[sk];
      sections[sk] = !cur ? sv : { status: rank[sv.status] > rank[cur.status] ? sv.status : cur.status, bestPct: Math.max(cur.bestPct, sv.bestPct) };
    }
    out.songs[k] = {
      ...x, sections, fullRuns: x.fullRuns + s.fullRuns, bestPct: Math.max(x.bestPct, s.bestPct),
      startedAt: x.startedAt < s.startedAt ? x.startedAt : s.startedAt, lastAt: x.lastAt > s.lastAt ? x.lastAt : s.lastAt,
      completedAt: x.completedAt && s.completedAt ? (x.completedAt < s.completedAt ? x.completedAt : s.completedAt) : x.completedAt ?? s.completedAt,
    };
  }
  out.updatedAt = a.updatedAt > b.updatedAt ? a.updatedAt : b.updatedAt;
  return out;
}

/** True if the state holds any progress worth keeping. */
export function hasProgress(s: AcademyState): boolean {
  return !!s.profile || Object.keys(s.chords).length > 0 || Object.keys(s.lessons).length > 0 || s.log.length > 0;
}

/** Score a level quiz. */
export function scoreQuiz(level: number, answers: number[]): { correct: number; total: number; score: number; passed: boolean } {
  const qs = LEVEL_QUIZZES[level] ?? [];
  const correct = qs.filter((q, i) => answers[i] === q.answer).length;
  const score = qs.length ? Math.round((correct / qs.length) * 100) : 0;
  return { correct, total: qs.length, score, passed: score >= 80 };
}

