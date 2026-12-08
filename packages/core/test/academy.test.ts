import { describe, expect, it } from 'vitest';
import { getPattern, parseChord, parseFrets, validateVoicing, getVoicings, fretsKey } from '@kinor/theory';
import {
  ACADEMY_CHORDS, ACHIEVEMENTS, LESSONS, LEVEL_QUIZZES, SHABBOS_SONGS, THEORY_BY_ID, THEORY_TOPICS, TRANSITION_DRILLS,
  actions, awardAchievements, chordFromParam, chordParam, chordStatus, currentLevel, dailyMinutes, emptyAcademy, generateSession,
  levelRequirements, longestStreak, mergeAcademy, nextLesson, nextTransitionTarget, normalizeAcademy, playableSongs, recommendNext,
  scoreQuiz, scoreTiming, seedCatalog, songActions, songPlan, streak, update, weekMinutes, weeklyChallenge, type AcademyState,
} from '../src/index.js';

const at = (day: string, h = 12) => new Date(`${day}T${String(h).padStart(2, '0')}:00:00`);

function onboarded(level: AcademyState['profile'] extends infer P ? P extends { level: infer L } ? L : never : never = 'complete-beginner'): AcademyState {
  return update(emptyAcademy(), (s) => { s.profile = { level, goals: ['kumzitz'], weeklyGoalMinutes: 90, dailyMinutes: 15, onboardedAt: new Date().toISOString() }; });
}

describe('academy content', () => {
  it('teaches every chord with a fingering the chord library agrees with', () => {
    for (const c of ACADEMY_CHORDS) {
      const chord = parseChord(c.symbol);
      expect(chord, c.symbol).toBeTruthy();
      const frets = parseFrets(c.frets)!;
      expect(validateVoicing(frets, chord!).ok, `${c.symbol} ${c.frets}`).toBe(true);
      const lib = getVoicings(chord!).map((v) => fretsKey(v.frets));
      expect(lib, `${c.symbol} ${c.frets} should be in the chord library`).toContain(fretsKey(frets));
      if (c.stepping) expect(parseFrets(c.stepping.frets)).toBeTruthy();
      expect(chordFromParam(chordParam(c.symbol))).toBe(c.symbol);
      expect(chordParam(c.symbol)).toMatch(/^[A-Za-z0-9-]+$/);
    }
  });

  it('only refers to chords, patterns and topics that exist', () => {
    const chords = new Set(ACADEMY_CHORDS.map((c) => c.symbol));
    const ids = new Set<string>();
    for (const l of [...LESSONS, ...THEORY_TOPICS.map((t) => ({ ...t, level: 0 }))]) {
      expect(ids.has(l.id), `duplicate ${l.id}`).toBe(false);
      ids.add(l.id);
      for (const st of l.steps) {
        if (st.kind === 'chord') expect(chords.has(st.chord), `${l.id}: ${st.chord}`).toBe(true);
        if (st.kind === 'transition' || st.kind === 'changes') for (const c of st.chords) expect(chords.has(c), `${l.id}: ${c}`).toBe(true);
        if (st.kind === 'strum') expect(getPattern(st.pattern), `${l.id}: ${st.pattern}`).toBeTruthy();
        if (st.kind === 'theory') expect(THEORY_BY_ID.has(st.topic), `${l.id}: ${st.topic}`).toBe(true);
        if (st.kind === 'quiz') expect(st.answer).toBeLessThan(st.options.length);
      }
    }
    for (const d of TRANSITION_DRILLS) for (const c of d.chords) expect(chords.has(c), c).toBe(true);
    for (const lvl of [1, 2, 3, 4, 5]) {
      expect(LESSONS.filter((l) => l.level === lvl).length).toBeGreaterThanOrEqual(6);
      expect(LEVEL_QUIZZES[lvl].length).toBe(5);
    }
  });

  it('teaches the seven first open chords individually in level 1', () => {
    const l1 = LESSONS.filter((l) => l.level === 1).flatMap((l) => l.steps.filter((s) => s.kind === 'chord').map((s) => (s as { chord: string }).chord));
    for (const c of ['Em', 'Am', 'E', 'A', 'D', 'G', 'C']) expect(l1).toContain(c);
  });

  it('lists Shabbos songs that are in the book', () => {
    const slugs = new Set(seedCatalog().songs.map((s) => s.slug));
    for (const s of SHABBOS_SONGS) expect(slugs.has(s), s).toBe(true);
  });
});

describe('chord mastery', () => {
  it('is never reached by one click', () => {
    let s = onboarded();
    s = update(s, (x) => actions.startChord(x, 'Em'));
    expect(chordStatus(s, 'Em').status).toBe('learning');
    s = update(s, (x) => actions.confidence(x, 'Em', 5));
    expect(chordStatus(s, 'Em').status).toBe('learning');
    s = update(s, (x) => actions.chordDrill(x, 'Em', 60));
    expect(chordStatus(s, 'Em').status).toBe('practising');
    // Clean check on one day + target changes + confidence is still not enough.
    s = update(s, (x) => { actions.cleanCheck(x, 'Em', 6, 6, 'self', at('2026-03-01')); actions.changes(x, ['Em', 'Am'], 45, at('2026-03-01')); });
    const st = chordStatus(s, 'Em');
    expect(st.status).toBe('practising');
    expect(st.criteria.find((c) => c.id === 'clean')!.met).toBe(false);
    // A second day of clean playing completes mastery.
    s = update(s, (x) => actions.cleanCheck(x, 'Em', 6, 6, 'self', at('2026-03-02')));
    expect(chordStatus(s, 'Em').status).toBe('mastered');
    // A partly clean check doesn't count.
    let t = onboarded();
    t = update(t, (x) => { actions.cleanCheck(x, 'G', 6, 5, 'self', at('2026-03-01')); actions.cleanCheck(x, 'G', 6, 5, 'mic', at('2026-03-02')); actions.changes(x, ['G', 'C'], 50); actions.confidence(x, 'G', 5); });
    expect(chordStatus(t, 'G').status).toBe('practising');
  });
});

describe('transitions', () => {
  it('speeds up when easy, holds when hard, slows when too hard', () => {
    let s = onboarded();
    expect(nextTransitionTarget(s, ['G', 'D']).bpm).toBe(50);
    s = update(s, (x) => actions.transition(x, ['G', 'D'], 60, 4, 60, 2));
    expect(nextTransitionTarget(s, ['G', 'D']).bpm).toBe(68);
    s = update(s, (x) => actions.transition(x, ['G', 'D'], 68, 4, 60, 4));
    expect(nextTransitionTarget(s, ['G', 'D']).bpm).toBe(68);
    s = update(s, (x) => actions.transition(x, ['G', 'D'], 68, 4, 60, 5));
    expect(nextTransitionTarget(s, ['G', 'D']).bpm).toBe(62);
    s = update(s, (x) => actions.transition(x, ['G', 'D'], 96, 4, 60, 1));
    expect(nextTransitionTarget(s, ['G', 'D'])).toMatchObject({ beatsPerChord: 2, bpm: 64 });
  });
});

describe('rhythm scoring', () => {
  const beats = Array.from({ length: 16 }, (_, i) => 1 + i * 0.5);
  it('gives full marks for exact taps and less for sloppy ones', () => {
    expect(scoreTiming(beats, beats).score).toBe(100);
    const late = scoreTiming(beats, beats.map((b) => b + 0.1));
    expect(late.score).toBeLessThan(70);
    expect(late.meanOffsetMs).toBe(100);
    expect(scoreTiming(beats, beats.slice(0, 8)).misses).toBe(8);
    expect(scoreTiming(beats, []).score).toBe(0);
    const extra = scoreTiming(beats, [...beats, ...beats.map((b) => b + 0.25)]);
    expect(extra.score).toBeLessThan(100);
    expect(extra.extras).toBe(16);
  });
});

describe('path, levels and sessions', () => {
  it('places learners by level and recommends the next lesson', () => {
    expect(recommendNext(emptyAcademy()).kind).toBe('onboard');
    expect(currentLevel(onboarded('complete-beginner'))).toBe(1);
    expect(currentLevel(onboarded('intermediate'))).toBe(3);
    expect(currentLevel(onboarded('advanced'))).toBe(4);
    const s = onboarded();
    expect(nextLesson(s)!.id).toBe('l1-guitar');
    const s2 = update(s, (x) => actions.completeLesson(x, 'l1-guitar', 120));
    expect(nextLesson(s2)!.id).toBe('l1-hold');
    expect(recommendNext(s2)).toMatchObject({ kind: 'lesson', param: 'l1-hold' });
  });

  it('only allows a level once recorded results meet every requirement', () => {
    let s = onboarded();
    expect(levelRequirements(s, 1).every((r) => r.met)).toBe(false);
    s = update(s, (x) => {
      for (const c of ['Em', 'Am', 'E', 'A', 'D', 'G', 'C']) actions.chordDrill(x, c, 60);
      for (const c of ['Em', 'Am']) {
        actions.cleanCheck(x, c, c === 'Em' ? 6 : 5, c === 'Em' ? 6 : 5, 'self', at('2026-03-01'));
        actions.cleanCheck(x, c, c === 'Em' ? 6 : 5, c === 'Em' ? 6 : 5, 'self', at('2026-03-02'));
        actions.confidence(x, c, 4);
      }
      actions.changes(x, ['Em', 'Am'], 42);
      actions.strum(x, 'downs', 72, 120, 4);
      actions.assessment(x, { kind: 'quiz', level: 1, ...scoreQuiz(1, LEVEL_QUIZZES[1].map((q) => q.answer)) });
    });
    const reqs = levelRequirements(s, 1);
    expect(reqs.filter((r) => !r.met)).toEqual([]);
    s = update(s, (x) => actions.assessment(x, { kind: 'level', level: 1, score: 100, passed: true }));
    expect(currentLevel(s)).toBe(2);
    expect(awardAchievements(s)).toEqual(expect.arrayContaining(['first-five', 'open-seven', 'first-mastered', 'level-1', 'changes-30']));
  });

  it('scores quizzes honestly', () => {
    expect(scoreQuiz(2, [0, 0, 0, 0, 0]).passed).toBe(false);
    expect(scoreQuiz(2, LEVEL_QUIZZES[2].map((q) => q.answer))).toMatchObject({ correct: 5, passed: true });
  });

  it('builds a 15-minute beginner session as 3 chord, 4 transition, 3 strum and 5 song minutes', () => {
    const songs = seedCatalog().songs.map((x) => ({ slug: x.slug, title: x.title, shapes: x.shapes ?? [], categories: x.categories }));
    let s = onboarded('beginner');
    s = update(s, (x) => { for (const c of ['Em', 'D', 'C', 'G', 'Am']) actions.chordDrill(x, c, 60); });
    const blocks = generateSession(s, 15, songs);
    expect(Object.fromEntries(blocks.map((b) => [b.kind, b.minutes]))).toEqual({ chord: 3, transition: 4, strum: 3, song: 5 });
    expect(blocks.reduce((a, b) => a + b.minutes, 0)).toBe(15);
    const song = blocks.find((b) => b.kind === 'song')!;
    const shapes = songs.find((x) => x.slug === song.songSlug)!.shapes;
    expect(shapes.filter((c) => !['Em', 'D', 'C', 'G', 'Am'].includes(c)).length).toBeLessThanOrEqual(1);
    for (const m of [5, 10, 20, 30]) expect(generateSession(s, m, songs).reduce((a, b) => a + b.minutes, 0)).toBe(m);
    // A complete beginner with no chords gets a lesson instead of a song.
    const fresh = generateSession(onboarded(), 15, songs);
    expect(fresh.map((b) => b.kind)).toContain('lesson');
    expect(fresh.map((b) => b.kind)).not.toContain('song');
  });

  it('finds book songs playable with the open chords, using shapes after the capo', () => {
    const songs = seedCatalog().songs.map((x) => ({ slug: x.slug, title: x.title, shapes: x.shapes ?? [] }));
    const easy = playableSongs(songs, new Set(['Em', 'Am', 'E', 'A', 'D', 'G', 'C']));
    expect(easy.length).toBeGreaterThan(5);
    expect(easy.map((s) => s.slug)).toContain('nachamu--shlomo-carlebach');
  });
});

describe('streaks, totals and challenges', () => {
  it('counts streaks and week totals by local day', () => {
    let s = onboarded();
    for (const d of ['2026-03-01', '2026-03-02', '2026-03-03', '2026-03-05']) s = update(s, (x) => actions.strum(x, 'downs', 60, 600, 3, at(d)));
    expect(streak(s, '2026-03-05')).toBe(1);
    expect(streak(s, '2026-03-04')).toBe(3);
    expect(streak(s, '2026-03-07')).toBe(0);
    expect(longestStreak(s)).toBe(3);
    expect(weekMinutes(s, '2026-03-05')).toBe(30); // week starts Monday 2 March
    expect(dailyMinutes(s, '2026-03-05', 5).map((d) => d.minutes)).toEqual([10, 10, 10, 0, 10]);
    const c = weeklyChallenge(s, '2026-03-05');
    expect(c.target).toBeGreaterThan(0);
    expect(ACHIEVEMENTS.find((a) => a.id === 'streak-3')!.test(s, '2026-03-05')).toBe(true);
  });
});

describe('song plans', () => {
  it('finds new chords, common changes and the main loop, and completes only with evidence', () => {
    let s = onboarded();
    s = update(s, (x) => actions.chordDrill(x, 'Em', 60));
    const input = { slug: 'mashiach', title: 'Mashiach', sequence: ['Em', 'D', 'Em', 'D', 'Am', 'Em', 'D', 'Em'], sections: [{ key: '0', label: 'Part 1', chords: ['Em', 'D'] }, { key: '1', label: 'Part 2', chords: ['Am', 'Em', 'D'] }] };
    let plan = songPlan(s, input);
    expect(plan.newChords).toEqual(['D', 'Am']);
    expect(plan.changes[0].chords.sort()).toEqual(['D', 'Em']);
    expect(plan.loop).toEqual(expect.arrayContaining(['Em', 'D']));
    expect(plan.nextPct).toBe(60);
    expect(plan.bpmKnown).toBe(false);
    s = update(s, (x) => { songActions.section(x, 'mashiach', 'Mashiach', '0', 60, 'ok', 120); });
    expect(songPlan(s, input).nextPct).toBe(60); // Part 2 hasn't been played yet
    s = update(s, (x) => { songActions.section(x, 'mashiach', 'Mashiach', '1', 60, 'ok', 120); });
    expect(songPlan(s, input).nextPct).toBe(75);
    s = update(s, (x) => songActions.fullRun(x, 'mashiach', 'Mashiach', 100, 'solid', 200, false));
    expect(songPlan(s, input).complete).toBe(false);
    s = update(s, (x) => { songActions.section(x, 'mashiach', 'Mashiach', '0', 100, 'solid', 60); songActions.section(x, 'mashiach', 'Mashiach', '1', 100, 'solid', 60); });
    plan = songPlan(s, input);
    expect(plan.readyForFull).toBe(true);
    s = update(s, (x) => songActions.fullRun(x, 'mashiach', 'Mashiach', 100, 'solid', 200, true));
    expect(songPlan(s, input).complete).toBe(true);
  });
});

describe('storage', () => {
  it('normalizes untrusted input and round-trips real state', () => {
    expect(normalizeAcademy(null)).toEqual(emptyAcademy());
    expect(normalizeAcademy({ profile: { level: 'wizard' }, chords: { '<script>': {} }, log: [{ kind: 'x' }] })).toMatchObject({ profile: null, chords: {}, log: [] });
    let s = onboarded();
    s = update(s, (x) => { actions.chordDrill(x, 'Em', 90); actions.cleanCheck(x, 'Em', 6, 6, 'mic'); actions.transition(x, ['Em', 'Am'], 60, 4, 60, 3); songActions.section(x, 'havdalah', 'Havdalah', '0', 60, 'ok', 60); awardAchievements(x); });
    expect(normalizeAcademy(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it('merges device progress into an account without losing anything', () => {
    const a = update(onboarded(), (x) => { actions.chordDrill(x, 'Em', 60, at('2026-03-01')); actions.completeLesson(x, 'l1-guitar', 60, at('2026-03-01')); });
    const b = update(emptyAcademy(), (x) => { actions.chordDrill(x, 'Em', 120, at('2026-03-02')); actions.changes(x, ['Em', 'Am'], 33, at('2026-03-02')); actions.completeLesson(x, 'l1-hold', 60, at('2026-03-02')); });
    const m = mergeAcademy(a, b);
    expect(m.profile).toEqual(a.profile);
    expect(m.chords.Em.practiceSeconds).toBe(180);
    expect(m.chords.Em.bestChanges).toBe(33);
    expect(Object.keys(m.lessons).sort()).toEqual(['l1-guitar', 'l1-hold']);
    expect(m.log.length).toBe(a.log.length + b.log.length);
    expect(mergeAcademy(m, b).log.length).toBe(m.log.length);
  });
});
