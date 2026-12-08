/** Guitar Academy: onboarding and the personal learning path. */
import { useState } from 'react';
import {
  type AcademyLevelChoice, FIRST_CHORDS, GOAL_LABELS, type Goal, LEVELS, LEVEL_CHOICE_LABELS, actions, currentLevel, dayKey,
  lessonForGoals, lessonState, lessonsForLevel, levelRequirements, minutesOn, recommendNext, streak, weekMinutes, weeklyChallenge,
} from '@kinor/core';
import { AcademyPage, Meter } from '../components/AcademyKit';
import { Icon } from '../components/icons';
import { Dialog, Link, Note } from '../components/ui';
import { useAcademy } from '../lib/academy';
import { navigate, useDocumentTitle } from '../lib/router';
import { useApp } from '../lib/store';

const GOALS = Object.keys(GOAL_LABELS) as Goal[];
const KNOWN_CHOICES = [...FIRST_CHORDS, 'Dm', 'B7', 'F', 'Bm'];

export function Onboarding({ onDone, initial }: { onDone?: () => void; initial?: boolean }) {
  const { state, change } = useAcademy();
  const { user, api, run, setUser } = useApp();
  const p = state.profile;
  const [level, setLevel] = useState<AcademyLevelChoice | null>(p?.level ?? null);
  const [goals, setGoals] = useState<Goal[]>(p?.goals ?? []);
  const [daily, setDaily] = useState<5 | 10 | 15 | 20 | 30>(p?.dailyMinutes ?? 15);
  const [weekly, setWeekly] = useState(p?.weeklyGoalMinutes ?? 90);
  const [known, setKnown] = useState<string[]>([]);
  const [songMode, setSongMode] = useState(true);
  const toggle = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

  const save = async () => {
    if (!level) return;
    change((s) => {
      s.profile = { level, goals, dailyMinutes: daily, weeklyGoalMinutes: weekly, onboardedAt: s.profile?.onboardedAt ?? new Date().toISOString() };
      for (const c of known) actions.startChord(s, c);
    });
    if (user && songMode && api.mode === 'server') {
      const skill = level === 'advanced' ? 'advanced' : level === 'intermediate' ? 'intermediate' : 'beginner';
      if (user.skillLevel !== skill) { const u = await run(() => api.updateMe({ skillLevel: skill })); if (u && typeof u === "object") setUser(u); }
    }
    onDone?.();
  };

  return (
    <div className="stack lg onboarding">
      {initial && (
        <div className="stack" style={{ gap: 6 }}>
          <h1>Guitar Academy</h1>
          <p className="muted" style={{ maxWidth: '62ch' }}>A step-by-step path from your first chord to leading a kumzitz, built around the songs in Kinor. Two questions and you’re ready. You can change your answers at any time.</p>
        </div>
      )}
      <fieldset className="stack">
        <legend><h2>1. Where are you now?</h2></legend>
        <div className="tiles">
          {(Object.keys(LEVEL_CHOICE_LABELS) as AcademyLevelChoice[]).map((l) => (
            <button key={l} className="tile choice" aria-pressed={level === l} onClick={() => setLevel(l)}>
              <b>{LEVEL_CHOICE_LABELS[l].label}</b>
              <span className="small muted">{LEVEL_CHOICE_LABELS[l].detail}</span>
            </button>
          ))}
        </div>
      </fieldset>
      {level && level !== 'complete-beginner' && (
        <fieldset className="stack">
          <legend><b>Which chords can you already play? (optional)</b></legend>
          <p className="small muted">They start as “Learning”. Kinor won’t mark anything as mastered until you show it in the trainer.</p>
          <div className="chips">{KNOWN_CHOICES.map((c) => <button key={c} className="chip" aria-pressed={known.includes(c)} onClick={() => setKnown(toggle(known, c))}>{c}</button>)}</div>
        </fieldset>
      )}
      <fieldset className="stack">
        <legend><h2>2. What would you like to play?</h2></legend>
        <p className="small muted">Choose as many as you like. Your path and daily practice lean toward these.</p>
        <div className="chips">{GOALS.map((g) => <button key={g} className="chip" aria-pressed={goals.includes(g)} onClick={() => setGoals(toggle(goals, g))}>{GOAL_LABELS[g]}</button>)}</div>
      </fieldset>
      <fieldset className="stack">
        <legend><h2>3. How much time?</h2></legend>
        <div className="row">
          <span className="small">Daily practice</span>
          <div className="seg">{([5, 10, 15, 20, 30] as const).map((m) => <button key={m} aria-pressed={daily === m} onClick={() => { setDaily(m); setWeekly(Math.max(weekly, m * 4)); }}>{m} min</button>)}</div>
        </div>
        <label className="row small">Weekly goal
          <div className="stepper"><button onClick={() => setWeekly(Math.max(15, weekly - 15))} aria-label="Less">−</button><output className="num">{weekly} min</output><button onClick={() => setWeekly(Math.min(900, weekly + 15))} aria-label="More">+</button></div>
        </label>
        {user && api.mode === 'server' && (
          <label className="check small"><input type="checkbox" checked={songMode} onChange={(e) => setSongMode(e.target.checked)} />Also open songs at my level (Beginner mode uses open chords and a capo)</label>
        )}
      </fieldset>
      <div className="row">
        <button className="btn primary lg" disabled={!level} onClick={() => void save()}><Icon name="check" />{p ? 'Save changes' : 'Build my path'}</button>
        {!level && <span className="small muted">Choose where you are now to continue.</span>}
      </div>
    </div>
  );
}

export function AcademyHomePage() {
  useDocumentTitle('Guitar Academy');
  const { state, where } = useAcademy();
  const { api, user } = useApp();
  const [editing, setEditing] = useState(false);
  if (!state.profile) return <AcademyPage narrow><Onboarding initial /></AcademyPage>;

  const today = dayKey();
  const lvl = currentLevel(state);
  const rec = recommendNext(state);
  const week = weekMinutes(state, today);
  const goal = state.profile.weeklyGoalMinutes;
  const ch = weeklyChallenge(state, today);
  const st = streak(state, today);
  const goals = state.profile.goals;
  return (
    <AcademyPage>
      <div className="row between" style={{ alignItems: 'flex-end', marginBottom: 20 }}>
        <div className="stack" style={{ gap: 6 }}>
          <h1>My learning path</h1>
          <p className="muted">{lvl > 5 ? 'All five levels complete.' : `Level ${lvl} · ${LEVELS[lvl - 1].title}.`} {goals.length ? `Your goals: ${goals.map((g) => GOAL_LABELS[g]).join(' · ')}.` : ''}</p>
        </div>
        <button className="btn" onClick={() => setEditing(true)}><Icon name="settings" />Level & goals</button>
      </div>

      {where === 'device' && api.mode === 'server' && !user && (
        <Note>Your progress is saved on this device. <Link to="account">Sign in</Link> to keep it in your account; it will be added automatically.</Note>
      )}

      <div className="academy-top">
        <section className="card next-card stack">
          <span className="tiny muted upper">Recommended next</span>
          <h2 style={{ margin: 0 }}>{rec.title}</h2>
          <p className="muted">{rec.detail}</p>
          <div className="row">
            <button className="btn primary lg" onClick={() => navigate(rec.route as never, rec.param)}><Icon name="play" filled />{rec.kind === 'lesson' ? 'Start lesson' : rec.kind === 'assessment' ? 'Open assessment' : 'Go'}</button>
            <button className="btn lg" onClick={() => navigate('practice')}><Icon name="clock" />Today’s practice · {state.profile.dailyMinutes} min</button>
          </div>
        </section>
        <section className="card stack">
          <div className="row between"><b>This week</b><span className="small muted">{Math.round(week)} of {goal} min</span></div>
          <Meter value={week} max={goal} label="Weekly goal" />
          <div className="statrow">
            <div><b className="num">{st}</b><span className="tiny muted">day streak</span></div>
            <div><b className="num">{Math.round(minutesOn(state, today))}</b><span className="tiny muted">min today</span></div>
          </div>
          <div className="panel stack" style={{ gap: 6 }}>
            <span className="tiny muted upper">Weekly challenge</span>
            <b>{ch.title}</b>
            <span className="small muted">{ch.detail}</span>
            <Meter value={ch.progress} max={ch.target} label={ch.title} />
            <span className="tiny">{Math.min(ch.progress, ch.target)} / {ch.target} {ch.unit}{ch.progress >= ch.target ? ' · done!' : ''}</span>
          </div>
        </section>
      </div>

      <h2 className="sec-head" style={{ marginTop: 32 }}>Your path</h2>
      <ol className="path">
        {LEVELS.map((L) => {
          const lessons = lessonsForLevel(L.level);
          const done = lessons.filter((l) => state.lessons[l.id]).length;
          const passed = state.assessments.some((a) => a.kind === 'level' && a.level === L.level && a.passed);
          const status = passed ? 'done' : L.level === lvl ? 'current' : L.level < lvl ? 'skipped' : 'later';
          const reqs = L.level === lvl ? levelRequirements(state, L.level) : [];
          return (
            <li key={L.level} className={'path-level ' + status}>
              <div className="path-dot" aria-hidden>{passed ? <Icon name="check" /> : L.level}</div>
              <div className="stack" style={{ gap: 8 }}>
                <div className="row between">
                  <div><b>Level {L.level}: {L.title}</b> <span className="small muted">{passed ? 'Complete' : status === 'current' ? 'You are here' : status === 'skipped' ? 'Placed above this level: open for review' : ''}</span></div>
                  <span className="small muted">{done}/{lessons.length} lessons</span>
                </div>
                <p className="small muted">{L.tagline}</p>
                {status === 'current' && (
                  <>
                    <ul className="lesson-chips">
                      {lessons.map((l) => {
                        const ls = lessonState(state, l);
                        const forGoals = lessonForGoals(l, goals);
                        return (
                          <li key={l.id}>
                            <Link to="lesson" param={l.id} className={'lesson-chip ' + ls}>
                              {ls === 'done' ? <Icon name="check" /> : ls === 'next' ? <Icon name="play" filled /> : null}
                              {l.title}{forGoals.length > 0 && <span className="goal-dot" title={`For your goals: ${forGoals.map((g) => GOAL_LABELS[g]).join(', ')}`}>★</span>}
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                    <div className="row tight small">
                      <span className="muted">Level assessment:</span>
                      <span>{reqs.filter((r) => r.met).length} of {reqs.length} requirements met</span>
                      <Link to="assessment" param={String(L.level)} className="btn sm">Open</Link>
                    </div>
                  </>
                )}
                {status !== 'current' && <Link to="lessons" className="small">See lessons</Link>}
              </div>
            </li>
          );
        })}
      </ol>
      {goals.length > 0 && <p className="tiny muted">★ marks lessons that suit your goals.</p>}

      <h2 className="sec-head" style={{ marginTop: 32 }}>Tools</h2>
      <div className="tiles">
        <Link to="tools" className="tile"><Icon name="tune" /><b>Tuner & metronome</b><span className="small muted">Tune before every session.</span></Link>
        <Link to="chords" className="tile"><Icon name="grid" /><b>Chord dictionary</b><span className="small muted">Every chord, every voicing.</span></Link>
        <Link to="strumming" className="tile"><Icon name="hand" /><b>Strumming patterns</b><span className="small muted">All patterns with playback.</span></Link>
        <Link to="assessment" param="rhythm" className="tile"><Icon name="metronome" /><b>Rhythm test</b><span className="small muted">How steady is your time?</span></Link>
      </div>

      {editing && (
        <Dialog title="Level and goals" onClose={() => setEditing(false)} wide>
          <Onboarding onDone={() => setEditing(false)} />
        </Dialog>
      )}
    </AcademyPage>
  );
}
