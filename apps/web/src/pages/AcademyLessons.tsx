/** Guitar Academy: the curriculum, the lesson player and level assessments. */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LESSON_BY_ID, LEVELS, LEVEL_QUIZZES, actions, currentLevel, lessonForGoals, lessonState, lessonsForLevel, levelRequirements,
  passedLevels, scoreQuiz, GOAL_LABELS,
} from '@kinor/core';
import { AcademyPage, RhythmTest, StepView } from '../components/AcademyKit';
import { Icon } from '../components/icons';
import { Link, Note } from '../components/ui';
import { useAcademy } from '../lib/academy';
import { navigate, useDocumentTitle } from '../lib/router';

export function LessonsPage() {
  useDocumentTitle('Lessons');
  const { state } = useAcademy();
  const lvl = currentLevel(state);
  const goals = state.profile?.goals ?? [];
  return (
    <AcademyPage>
      <div className="stack" style={{ gap: 6, marginBottom: 20 }}>
        <h1>Lessons</h1>
        <p className="muted" style={{ maxWidth: '62ch' }}>Five levels of short, practical lessons. Each level ends with an assessment made from things you actually play, not just clicks.</p>
      </div>
      {!state.profile && <Note>Set up your <Link to="academy">learning path</Link> first so Kinor knows where to start you. You can still open any lesson.</Note>}
      <div className="stack lg">
        {LEVELS.map((L) => {
          const lessons = lessonsForLevel(L.level);
          const passed = passedLevels(state).includes(L.level);
          return (
            <section key={L.level} className="stack" aria-labelledby={`lvl-${L.level}`}>
              <div className="row between">
                <h2 id={`lvl-${L.level}`}>Level {L.level}: {L.title} {passed && <span className="badge verified"><Icon name="check" />Complete</span>}{L.level === lvl && !passed && <span className="badge">You are here</span>}</h2>
                <Link to="assessment" param={String(L.level)} className="btn sm"><Icon name="trophy" />Assessment</Link>
              </div>
              <p className="small muted">{L.tagline} By the end: {L.outcomes.join(' · ')}.</p>
              <ol className="lesson-list">
                {lessons.map((l, i) => {
                  const ls = lessonState(state, l);
                  const fg = lessonForGoals(l, goals);
                  return (
                    <li key={l.id}>
                      <Link to="lesson" param={l.id} className={'lesson-row ' + ls}>
                        <span className="lnum">{ls === 'done' ? <Icon name="check" /> : i + 1}</span>
                        <span className="grow"><b>{l.title}</b>{fg.length > 0 && <span className="goal-dot" title={`For your goals: ${fg.map((g) => GOAL_LABELS[g]).join(', ')}`}> ★</span>}<br /><span className="small muted">{l.summary}</span></span>
                        <span className="tiny muted nowrap">{ls === 'next' ? 'Next · ' : ''}{l.minutes} min</span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>
    </AcademyPage>
  );
}

export function LessonPage({ id }: { id: string }) {
  const lesson = LESSON_BY_ID.get(id);
  useDocumentTitle(lesson?.title ?? 'Lesson');
  const { state, change } = useAcademy();
  const opened = useRef(performance.now());
  useEffect(() => { opened.current = performance.now(); }, [id]);
  const [quiz, setQuiz] = useState<Record<number, boolean>>({});
  const [checks, setChecks] = useState<Record<number, boolean>>({});
  useEffect(() => { setQuiz({}); setChecks({}); }, [id]);
  if (!lesson) return <AcademyPage><Note tone="danger">That lesson doesn’t exist. <Link to="lessons">See all lessons</Link>.</Note></AcademyPage>;

  const done = !!state.lessons[lesson.id];
  const quizIdx = lesson.steps.map((s, i) => (s.kind === 'quiz' ? i : -1)).filter((i) => i >= 0);
  const checkIdx = lesson.steps.map((s, i) => (s.kind === 'check' ? i : -1)).filter((i) => i >= 0);
  const missingQuiz = quizIdx.filter((i) => !quiz[i]).length;
  const missingCheck = checkIdx.filter((i) => !checks[i]).length;
  const level = lessonsForLevel(lesson.level);
  const idx = level.findIndex((l) => l.id === lesson.id);
  const next = level[idx + 1] ?? lessonsForLevel(lesson.level + 1)[0];

  const complete = () => {
    const secs = Math.min((performance.now() - opened.current) / 1000, lesson.minutes * 3 * 60);
    change((s) => actions.completeLesson(s, lesson.id, secs));
  };

  return (
    <AcademyPage narrow>
      <p className="small"><Link to="lessons">Lessons</Link> › Level {lesson.level} · lesson {idx + 1} of {level.length}</p>
      <div className="stack" style={{ gap: 6, marginBottom: 20 }}>
        <h1>{lesson.title}</h1>
        <p className="muted">{lesson.summary} About {lesson.minutes} minutes.</p>
      </div>
      <div className="stack lg lesson-steps">
        {lesson.steps.map((st, i) => (
          <StepView key={`${lesson.id}-${i}`} step={st} onQuiz={(ok) => ok && setQuiz((q) => ({ ...q, [i]: true }))} onCheck={(all) => setChecks((c) => ({ ...c, [i]: all }))} />
        ))}
      </div>
      <div className="card stack" style={{ marginTop: 28 }}>
        {done ? (
          <>
            <b><Icon name="check" /> Lesson complete</b>
            <div className="row">
              {next && <button className="btn primary" onClick={() => navigate('lesson', next.id)}>Next: {next.title}<Icon name="right" /></button>}
              <Link to="academy" className="btn">Back to my path</Link>
            </div>
          </>
        ) : (
          <>
            <p className="small muted">{missingQuiz || missingCheck ? `To finish: ${[missingQuiz ? `answer ${missingQuiz} question${missingQuiz === 1 ? '' : 's'} correctly` : '', missingCheck ? `tick the self-check${missingCheck === 1 ? '' : 's'} honestly` : ''].filter(Boolean).join(' and ')}.` : 'Practised everything above? Mark the lesson complete.'} Completing a lesson never marks a chord as mastered: that comes from the chord trainer.</p>
            <div className="row">
              <button className="btn primary" disabled={missingQuiz + missingCheck > 0} onClick={complete}><Icon name="check" />Complete lesson</button>
              {next && <Link to="lesson" param={next.id} className="btn ghost">Skip to {next.title}</Link>}
            </div>
          </>
        )}
      </div>
    </AcademyPage>
  );
}

export function AssessmentPage({ param }: { param: string }) {
  useDocumentTitle(param === 'rhythm' ? 'Rhythm test' : `Level ${param} assessment`);
  const { state, change } = useAcademy();
  const level = Number(param);
  if (param === 'rhythm') {
    const past = state.assessments.filter((a) => a.kind === 'rhythm').slice(-8).reverse();
    return (
      <AcademyPage narrow>
        <h1 style={{ marginBottom: 12 }}>Rhythm test</h1>
        <p className="muted" style={{ marginBottom: 20 }}>Steady time matters more than speed. Your best score counts toward the level assessments.</p>
        <RhythmTest bpm={80} />
        {past.length > 0 && <History items={past.map((a) => ({ at: a.at, text: `${a.score}/100 at ${a.bpm} BPM (${a.method === 'mic' ? 'microphone' : 'tapping'})`, detail: a.detail }))} />}
      </AcademyPage>
    );
  }
  if (!(level >= 1 && level <= 5)) return <AcademyPage><Note tone="danger">Unknown assessment. <Link to="lessons">See lessons</Link>.</Note></AcademyPage>;
  return <LevelAssessment level={level} key={level} state={state} change={change} />;
}

function LevelAssessment({ level, state, change }: { level: number; state: ReturnType<typeof useAcademy>['state']; change: ReturnType<typeof useAcademy>['change'] }) {
  const L = LEVELS[level - 1];
  const reqs = levelRequirements(state, level);
  const passed = passedLevels(state).includes(level);
  const qs = LEVEL_QUIZZES[level];
  const [answers, setAnswers] = useState<number[]>(qs.map(() => -1));
  const [result, setResult] = useState<ReturnType<typeof scoreQuiz> | null>(null);
  const ready = reqs.every((r) => r.met);
  const quizHistory = useMemo(() => state.assessments.filter((a) => a.kind === 'quiz' && a.level === level).slice(-5).reverse(), [state.assessments, level]);
  const submitQuiz = () => {
    const r = scoreQuiz(level, answers);
    setResult(r);
    change((s) => actions.assessment(s, { kind: 'quiz', level, score: r.score, passed: r.passed, detail: `${r.correct} of ${r.total} correct` }));
  };
  return (
    <AcademyPage narrow>
      <p className="small"><Link to="lessons">Lessons</Link> › Level {level}</p>
      <h1 style={{ marginBottom: 8 }}>Level {level} assessment: {L.title}</h1>
      <p className="muted" style={{ marginBottom: 20 }}>Each requirement comes from a result you recorded: trainer checks, timed drills, the rhythm test, songs and the quiz. When they are all met, record the level as complete.</p>
      {passed && <Note tone="gold" icon="trophy">You completed Level {level}. Well done.</Note>}
      <ul className="req-list">
        {reqs.map((r) => (
          <li key={r.id} className={r.met ? 'met' : ''}>
            <Icon name={r.met ? 'check' : 'minus'} />
            <span className="grow"><b>{r.label}</b><br /><span className="small muted">{r.detail}</span></span>
            {!r.met && r.link && r.link.route !== 'assessment' && <Link to={r.link.route as never} param={r.link.param} className="btn sm">Practise</Link>}
          </li>
        ))}
      </ul>

      <section className="card stack" style={{ marginTop: 24 }}>
        <h2>Knowledge quiz</h2>
        <p className="small muted">Five questions. 4 out of 5 passes. You can retake it.</p>
        {qs.map((q, i) => (
          <fieldset key={q.q} className="stack" style={{ gap: 6 }}>
            <legend><b>{i + 1}. {q.q}</b></legend>
            {q.options.map((o, k) => (
              <label key={o} className={'check' + (result ? (k === q.answer ? ' right-ink' : answers[i] === k ? ' danger-ink' : '') : '')}>
                <input type="radio" name={`q${level}-${i}`} checked={answers[i] === k} onChange={() => { setResult(null); setAnswers(answers.map((a, j) => (j === i ? k : a))); }} />{o}
              </label>
            ))}
            {result && <p className="tiny muted">{q.explain}</p>}
          </fieldset>
        ))}
        <div className="row">
          <button className="btn primary" disabled={answers.includes(-1)} onClick={submitQuiz}>Check my answers</button>
          {result && <b aria-live="polite">{result.correct} of {result.total} correct · {result.passed ? 'Passed' : 'Not yet: review the explanations and try again'}</b>}
        </div>
        {quizHistory.length > 0 && <p className="tiny muted">Earlier attempts: {quizHistory.map((a) => `${a.score}%`).join(', ')}</p>}
      </section>

      {reqs.some((r) => r.id === 'rhythm' && !r.met) && <div style={{ marginTop: 24 }}><RhythmTest bpm={level >= 5 ? 100 : 80} level={level} /></div>}

      <div className="card stack" style={{ marginTop: 24 }}>
        {passed ? <p>Level {level} is recorded as complete.</p> : (
          <>
            <p className="small muted">{ready ? 'Everything is in place.' : `${reqs.filter((r) => !r.met).length} requirement(s) still to go.`}</p>
            <div className="row">
              <button className="btn primary lg" disabled={!ready} onClick={() => change((s) => actions.assessment(s, { kind: 'level', level, score: 100, passed: true, detail: reqs.map((r) => `${r.label}: ${r.detail}`).join('; ') }))}><Icon name="trophy" />Record Level {level} complete</button>
            </div>
          </>
        )}
      </div>
    </AcademyPage>
  );
}

function History({ items }: { items: { at: string; text: string; detail?: string }[] }) {
  return (
    <section className="stack" style={{ marginTop: 24 }}>
      <h2>Recent results</h2>
      <ul className="req-list">{items.map((it) => <li key={it.at}><span className="grow"><b>{it.text}</b><br /><span className="tiny muted">{new Date(it.at).toLocaleString()}{it.detail ? ` · ${it.detail}` : ''}</span></span></li>)}</ul>
    </section>
  );
}
