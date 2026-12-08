/** Guitar Academy: daily practice sessions built from level, goals and history. */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  LESSON_BY_ID, type PracticeBlock, dailyMinutes, dayKey, generateSession, logPractice, streak, weekMinutes,
} from '@kinor/core';
import { getPattern } from '@kinor/theory';
import { AcademyPage, ChordTrainer, Meter, StepView, StrumDrill, TransitionDrill } from '../components/AcademyKit';
import { MinutesChart } from '../components/AcademyCharts';
import { Icon } from '../components/icons';
import { Link, Note } from '../components/ui';
import { useAcademy } from '../lib/academy';
import { audio } from '../lib/audio';
import { useDocumentTitle } from '../lib/router';
import { useApp } from '../lib/store';
import { SongLearner } from './AcademyLearn';

const ENCOURAGE = [
  'Small daily sessions build real skill. Well done for showing up.',
  'That’s another session in the bank. Your hands remember more than you think.',
  'Consistency beats intensity. See you tomorrow.',
  'Every clean change today makes tomorrow’s songs easier.',
];

export function PracticePage() {
  useDocumentTitle('Daily practice');
  const { state, change } = useAcademy();
  const { catalog } = useApp();
  const [minutes, setMinutes] = useState<number>(state.profile?.dailyMinutes ?? 15);
  const [session, setSession] = useState<PracticeBlock[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [finished, setFinished] = useState(false);
  const songs = useMemo(() => (catalog?.songs ?? []).filter((s) => s.shapes?.length).map((s) => ({ slug: s.slug, title: s.title, shapes: s.shapes!, categories: s.categories })), [catalog]);
  const preview = useMemo(() => generateSession(state, minutes, songs, (p) => getPattern(p)?.bpm[0] ?? 70), [state, minutes, songs]);
  const today = dayKey();

  if (session && !finished) {
    return (
      <AcademyPage>
        <SessionRunner blocks={session} idx={idx} setIdx={setIdx} onFinish={(completed) => {
          change((s) => logPractice(s, 'daily', 0, new Date(), { planned: minutes, completed, label: `${minutes}-minute session` }));
          setFinished(true);
        }} onQuit={() => { setSession(null); setIdx(0); }} />
      </AcademyPage>
    );
  }

  return (
    <AcademyPage>
      <div className="stack" style={{ gap: 6, marginBottom: 16 }}>
        <h1>Daily practice</h1>
        <p className="muted" style={{ maxWidth: '66ch' }}>Pick how long you have. Kinor builds a session from your level, your goals and what needs work: a chord, transitions, strumming and a song or lesson.</p>
      </div>
      {finished && (
        <Note tone="gold" icon="trophy">Session complete. {ENCOURAGE[new Date().getDate() % ENCOURAGE.length]} Streak: {streak(state, today)} day{streak(state, today) === 1 ? '' : 's'}.</Note>
      )}
      {!state.profile && <Note>For a session matched to you, <Link to="academy">set up your learning path</Link> first. Until then sessions assume a complete beginner.</Note>}
      <div className="practice-layout">
        <section className="card stack">
          <div className="row">
            <span className="small">I have</span>
            <div className="seg">{[5, 10, 15, 20, 30].map((m) => <button key={m} aria-pressed={minutes === m} onClick={() => { setMinutes(m); setFinished(false); }}>{m} min</button>)}</div>
          </div>
          <ol className="session-plan">
            {preview.map((b) => (
              <li key={b.id}><span className="mins num">{b.minutes} min</span><span><b>{b.title}</b><br /><span className="small muted">{b.detail}</span></span></li>
            ))}
          </ol>
          <div className="row"><button className="btn primary lg" onClick={() => { audio.unlock(); setSession(preview); setIdx(0); setFinished(false); }}><Icon name="play" filled />Start {minutes}-minute session</button></div>
        </section>
        <section className="card stack">
          <div className="row between"><b>This week</b><span className="small muted">{Math.round(weekMinutes(state, today))} of {state.profile?.weeklyGoalMinutes ?? 90} min</span></div>
          <Meter value={weekMinutes(state, today)} max={state.profile?.weeklyGoalMinutes ?? 90} label="Weekly goal" />
          <MinutesChart data={dailyMinutes(state, today, 14)} goal={state.profile ? state.profile.dailyMinutes : undefined} />
          <div className="statrow">
            <div><b className="num">{streak(state, today)}</b><span className="tiny muted">day streak</span></div>
            <div><b className="num">{state.log.filter((l) => l.kind === 'daily' && l.completed).length}</b><span className="tiny muted">sessions completed</span></div>
          </div>
          <RecentSessions />
        </section>
      </div>
    </AcademyPage>
  );
}

function RecentSessions() {
  const { state } = useAcademy();
  const list = state.log.filter((l) => l.kind === 'daily').slice(-6).reverse();
  if (!list.length) return <p className="small muted">No sessions yet. Your history appears here.</p>;
  return (
    <ul className="tiny muted plainlist">
      {list.map((l) => <li key={l.at}>{new Date(l.at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · {l.label}{l.completed ? ' · completed' : ' · ended early'}</li>)}
    </ul>
  );
}

function SessionRunner({ blocks, idx, setIdx, onFinish, onQuit }: { blocks: PracticeBlock[]; idx: number; setIdx: (n: number) => void; onFinish: (completed: boolean) => void; onQuit: () => void }) {
  const b = blocks[idx];
  const [left, setLeft] = useState(b.minutes * 60);
  const [paused, setPaused] = useState(false);
  const end = useRef(performance.now() + b.minutes * 60000);
  const { change } = useAcademy();
  useEffect(() => { setLeft(b.minutes * 60); end.current = performance.now() + b.minutes * 60000; setPaused(false); }, [idx]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (paused) return;
    end.current = performance.now() + left * 1000;
    const id = window.setInterval(() => {
      const l = Math.max(0, (end.current - performance.now()) / 1000);
      setLeft(l);
      if (l <= 0) { clearInterval(id); const c = audio.unlock(); audio.click(c.currentTime + 0.02, true); audio.click(c.currentTime + 0.3, true); }
    }, 250);
    return () => clearInterval(id);
  }, [paused, idx]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = blocks.reduce((a, x) => a + x.minutes, 0);
  const before = blocks.slice(0, idx).reduce((a, x) => a + x.minutes, 0);
  // Time in a lesson block isn't logged by a tool, so log it here.
  const next = () => {
    if (b.kind === 'lesson') change((s) => logPractice(s, 'lesson', b.minutes * 60 - left, new Date(), { label: b.lessonId }));
    if (idx + 1 >= blocks.length) onFinish(true); else setIdx(idx + 1);
  };
  return (
    <div className="stack lg">
      <div className="session-bar card">
        <div className="row between">
          <span className="small muted">Block {idx + 1} of {blocks.length} · {b.title}</span>
          <span className="row tight">
            <span className={'num timer' + (left <= 0 ? ' up' : '')} aria-live="off">{Math.floor(left / 60)}:{String(Math.floor(left % 60)).padStart(2, '0')}</span>
            <button className="btn sm" onClick={() => setPaused(!paused)}><Icon name={paused ? 'play' : 'pause'} filled={paused} />{paused ? 'Resume' : 'Pause'}</button>
          </span>
        </div>
        <Meter value={before + (b.minutes - left / 60)} max={total} label="Session progress" />
        {left <= 0 && <p className="small" aria-live="polite">Time for this block is up. Move on when you’re ready.</p>}
      </div>
      <p className="muted">{b.detail}</p>
      <Block block={b} />
      <div className="row between">
        <button className="btn ghost" onClick={() => { if (idx > 0) onFinish(false); onQuit(); }}>End session</button>
        <button className="btn primary lg" onClick={next}>{idx + 1 >= blocks.length ? 'Finish session' : 'Next block'}<Icon name="right" /></button>
      </div>
    </div>
  );
}

function Block({ block }: { block: PracticeBlock }) {
  switch (block.kind) {
    case 'chord': return <ChordTrainer symbol={block.chord!} />;
    case 'transition': return <TransitionDrill chords={block.chords!} bpm={block.bpm} beatsPerChord={block.beatsPerChord} />;
    case 'strum': return <StrumDrill patternId={block.pattern!} bpm={block.bpm} />;
    case 'song': return <SongLearner slug={block.songSlug!} compact />;
    case 'lesson': {
      const l = LESSON_BY_ID.get(block.lessonId!);
      if (!l) return null;
      return (
        <div className="stack lg">
          <h2>{l.title}</h2>
          {l.steps.map((s, i) => <StepView key={i} step={s} />)}
          <Note>Finish this lesson properly on its own page to mark it complete: <Link to="lesson" param={l.id}>{l.title}</Link>.</Note>
        </div>
      );
    }
  }
}
