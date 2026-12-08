/** Guitar Academy: music theory guide and the progress dashboard. */
import { useEffect, useRef, useState } from 'react';
import {
  ACADEMY_CHORDS, ACHIEVEMENTS, LEVELS, THEORY_BY_ID, THEORY_TOPICS, TRANSITION_DRILLS, actions, bestRhythm, chordStatus,
  currentLevel, dailyMinutes, dayKey, longestStreak, passedLevels, recommendNext, songsCompleted, streak, strumBest,
  totalSeconds, transitionHistory, weekMinutes,
} from '@kinor/core';
import { STRUM_PATTERNS } from '@kinor/theory';
import { AcademyPage, Meter, StatusPill, StepView, Sparkline } from '../components/AcademyKit';
import { MinutesChart } from '../components/AcademyCharts';
import { Icon } from '../components/icons';
import { Dialog, Link, Note } from '../components/ui';
import { useAcademy } from '../lib/academy';
import { navigate, useDocumentTitle } from '../lib/router';

export function TheoryPage({ topic }: { topic?: string }) {
  const t = topic ? THEORY_BY_ID.get(topic) : undefined;
  useDocumentTitle(t ? t.title : 'Music theory made simple');
  const { state, change } = useAcademy();
  const opened = useRef(performance.now());
  useEffect(() => { opened.current = performance.now(); }, [topic]);
  if (topic && !t) return <AcademyPage><Note tone="danger">Unknown topic. <Link to="theory">All topics</Link>.</Note></AcademyPage>;
  if (t) {
    const i = THEORY_TOPICS.indexOf(t);
    const next = THEORY_TOPICS[i + 1];
    const read = !!state.theory[t.id];
    return (
      <AcademyPage narrow>
        <p className="small"><Link to="theory">Music theory</Link> › {t.title}</p>
        <h1 style={{ marginBottom: 6 }}>{t.title}</h1>
        <p className="muted" style={{ marginBottom: 20 }}>{t.summary}</p>
        <div className="stack lg">{t.steps.map((s, k) => <StepView key={`${t.id}-${k}`} step={s} />)}</div>
        <div className="row" style={{ marginTop: 28 }}>
          {read ? <span className="badge verified"><Icon name="check" />Read</span> : <button className="btn primary" onClick={() => change((s) => actions.readTheory(s, t.id, Math.min(900, (performance.now() - opened.current) / 1000)))}><Icon name="check" />I’ve got this</button>}
          {next && <button className="btn" onClick={() => navigate('theory', next.id)}>Next: {next.title}<Icon name="right" /></button>}
        </div>
      </AcademyPage>
    );
  }
  return (
    <AcademyPage>
      <div className="stack" style={{ gap: 6, marginBottom: 16 }}>
        <h1>Music theory made simple</h1>
        <p className="muted" style={{ maxWidth: '66ch' }}>Plain English, short, and always with something to play or hear on the guitar.</p>
      </div>
      <div className="tiles">
        {THEORY_TOPICS.map((x) => (
          <Link key={x.id} to="theory" param={x.id} className="tile">
            <b>{x.title} {state.theory[x.id] && <Icon name="check" />}</b>
            <span className="small muted">{x.summary}</span>
          </Link>
        ))}
      </div>
    </AcademyPage>
  );
}

export function ProgressPage() {
  useDocumentTitle('My progress');
  const { state, reset, where } = useAcademy();
  const [confirm, setConfirm] = useState(false);
  const today = dayKey();
  const lvl = currentLevel(state);
  const statuses = ACADEMY_CHORDS.map((c) => ({ c, st: chordStatus(state, c.symbol).status }));
  const mastered = statuses.filter((x) => x.st === 'mastered');
  const learned = statuses.filter((x) => x.st === 'practising' || x.st === 'mastered');
  const songs = songsCompleted(state);
  const inProgress = Object.values(state.songs).filter((s) => !s.completedAt);
  const hours = totalSeconds(state) / 3600;
  const rec = recommendNext(state);
  const earned = ACHIEVEMENTS.filter((a) => state.achievements[a.id]).sort((a, b) => (state.achievements[a.id] < state.achievements[b.id] ? 1 : -1));
  const first = [...state.log].sort((a, b) => (a.at < b.at ? -1 : 1))[0];
  const goal = state.profile?.weeklyGoalMinutes ?? 90;
  const bestChanges = state.changes.reduce((m, c) => (c.changes > (m?.changes ?? 0) ? c : m), undefined as (typeof state.changes)[number] | undefined);
  const drills = TRANSITION_DRILLS.map((d) => ({ d, h: transitionHistory(state, d.chords) })).filter((x) => x.h.length > 0);
  const strums = STRUM_PATTERNS.map((p) => ({ p, best: strumBest(state, p.id) })).filter((x) => x.best > 0);

  return (
    <AcademyPage>
      <div className="row between" style={{ alignItems: 'flex-end', marginBottom: 16 }}>
        <div className="stack" style={{ gap: 6 }}>
          <h1>My progress</h1>
          <p className="muted">{first ? `Practising since ${new Date(first.at).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}. ` : ''}Saved {where === 'account' ? 'in your account' : 'on this device'}.</p>
        </div>
        <Link to="academy" className="btn">My learning path</Link>
      </div>

      <div className="stat-tiles">
        <div className="stat"><span className="tiny muted">Level</span><b>{lvl > 5 ? 'All done' : lvl}</b><span className="tiny muted">{lvl > 5 ? 'Five of five' : LEVELS[lvl - 1].title}</span></div>
        <div className="stat"><span className="tiny muted">Chords learned</span><b>{learned.length}</b><span className="tiny muted">{mastered.length} mastered</span></div>
        <div className="stat"><span className="tiny muted">Songs learned</span><b>{songs.length}</b><span className="tiny muted">{inProgress.length} in progress</span></div>
        <div className="stat"><span className="tiny muted">Streak</span><b>{streak(state, today)}</b><span className="tiny muted">best {longestStreak(state)} days</span></div>
        <div className="stat"><span className="tiny muted">Total practice</span><b>{hours >= 1 ? `${hours.toFixed(1)} h` : `${Math.round(hours * 60)} min`}</b><span className="tiny muted">{state.log.filter((l) => l.kind === 'daily' && l.completed).length} daily sessions</span></div>
      </div>

      <div className="progress-grid">
        <section className="card stack">
          <div className="row between"><b>Weekly goal</b><span className="small muted">{Math.round(weekMinutes(state, today))} of {goal} min</span></div>
          <Meter value={weekMinutes(state, today)} max={goal} label="Weekly goal" />
          <MinutesChart data={dailyMinutes(state, today, 28)} goal={state.profile?.dailyMinutes} />
        </section>
        <section className="card stack">
          <span className="tiny muted upper">Recommended next</span>
          <b>{rec.title}</b>
          <span className="small muted">{rec.detail}</span>
          <div className="row"><button className="btn primary" onClick={() => navigate(rec.route as never, rec.param)}>Go<Icon name="right" /></button></div>
          <hr />
          <b>Levels</b>
          <ol className="plainlist small">
            {LEVELS.map((L) => <li key={L.level} className="row between"><span>Level {L.level}: {L.title}</span><span>{passedLevels(state).includes(L.level) ? <span className="badge verified"><Icon name="check" />Complete</span> : L.level === lvl ? <span className="badge">Current</span> : <span className="faint">–</span>}</span></li>)}
          </ol>
        </section>
      </div>

      <section className="stack" style={{ marginTop: 28 }}>
        <h2>Chords</h2>
        <p className="small muted">Mastery badges are earned in the chord trainer: clean on two days, fast changes, and confidence.</p>
        <div className="badge-grid">
          {statuses.filter((x) => x.st !== 'not-started' || x.c.level <= Math.max(1, Math.min(lvl, 5))).map(({ c, st }) => (
            <Link key={c.symbol} to="trainer" param={c.symbol.replace(/#/g, '-sharp').replace(/\//g, '-over-')} className={'chord-badge ' + st} title={`${c.name}: ${st}`}>
              <b>{c.symbol}</b><StatusPill status={st} />
            </Link>
          ))}
        </div>
      </section>

      <section className="stack" style={{ marginTop: 28 }}>
        <h2>Personal bests</h2>
        <div className="progress-grid">
          <div className="card stack">
            <b>Chord changes</b>
            {bestChanges ? <p className="small">{bestChanges.changes} changes in one minute ({bestChanges.chords.join(' ↔ ')})</p> : <p className="small muted">No one-minute-changes test yet.</p>}
            {drills.length ? drills.map(({ d, h }) => (
              <div key={d.chords.join()} className="stack" style={{ gap: 2 }}>
                <span className="small"><b>{d.chords.join(' → ')}</b> · best {Math.max(...h.map((x) => x.bpm))} BPM</span>
                {h.length > 1 && <Sparkline values={h.slice(-12).map((x) => x.bpm)} label="Tempo" />}
              </div>
            )) : <p className="small muted">Transition drills will show here.</p>}
          </div>
          <div className="card stack">
            <b>Rhythm and strumming</b>
            <p className="small">{bestRhythm(state) ? `Best rhythm test: ${bestRhythm(state)}/100` : 'No rhythm test yet.'} <Link to="assessment" param="rhythm">Take it</Link></p>
            {strums.length ? <ul className="plainlist small">{strums.map(({ p, best }) => <li key={p.id}>{p.name}: steady at {best} BPM</li>)}</ul> : <p className="small muted">Steady tempos from the strumming school will show here.</p>}
          </div>
        </div>
      </section>

      <section className="stack" style={{ marginTop: 28 }}>
        <h2>Achievements <span className="small muted">{earned.length} of {ACHIEVEMENTS.length}</span></h2>
        <div className="ach-grid">
          {ACHIEVEMENTS.map((a) => {
            const when = state.achievements[a.id];
            return (
              <div key={a.id} className={'ach' + (when ? ' got' : '')}>
                <Icon name={when ? 'trophy' : 'star'} />
                <span><b>{a.title}</b><br /><span className="tiny muted">{a.detail}{when ? ` · ${new Date(when).toLocaleDateString()}` : ''}</span></span>
              </div>
            );
          })}
        </div>
      </section>

      {state.assessments.length > 0 && (
        <section className="stack" style={{ marginTop: 28 }}>
          <h2>Assessment history</h2>
          <ul className="req-list">
            {[...state.assessments].reverse().slice(0, 12).map((a) => (
              <li key={a.at + a.kind} className={a.passed ? 'met' : ''}><Icon name={a.passed ? 'check' : 'minus'} /><span className="grow"><b>{a.kind === 'level' ? `Level ${a.level} complete` : a.kind === 'quiz' ? `Level ${a.level} quiz: ${a.score}%` : `Rhythm test: ${a.score}/100 at ${a.bpm} BPM`}</b><br /><span className="tiny muted">{new Date(a.at).toLocaleString()}{a.detail && a.kind !== 'level' ? ` · ${a.detail}` : ''}</span></span></li>
            ))}
          </ul>
        </section>
      )}

      <div className="row" style={{ marginTop: 32 }}>
        <button className="btn ghost danger" onClick={() => setConfirm(true)}><Icon name="trash" />Reset Academy progress</button>
      </div>
      {confirm && (
        <Dialog title="Reset all Academy progress?" onClose={() => setConfirm(false)} footer={<><button className="btn" onClick={() => setConfirm(false)}>Cancel</button><button className="btn danger" onClick={() => { reset(); setConfirm(false); navigate('academy'); }}>Reset everything</button></>}>
          <p>This removes your level, goals, chord progress, practice history and achievements {where === 'account' ? 'from your account' : 'from this device'}. Songs, favourites and songbooks are not affected. This can’t be undone.</p>
        </Dialog>
      )}
    </AcademyPage>
  );
}
