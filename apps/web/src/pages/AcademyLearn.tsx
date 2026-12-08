/** Guitar Academy: song-based learning ("Learn this song"). */
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SHABBOS_SONGS, TEMPO_STEPS, chordParam, chordsWith, recommendSongs, songActions, songPlan, type SongPlanInput,
} from '@kinor/core';
import {
  arrange, chordSequence, chordToString, parseChordPro, parseKey, stripLyrics, suggestPattern, type Sheet,
} from '@kinor/theory';
import { AcademyPage, ChordTrainer, Meter, StatusPill, StrumDrill, TransitionDrill } from '../components/AcademyKit';
import { ChordSheet } from '../components/ChordSheet';
import { Icon } from '../components/icons';
import { ErrorNote, Link, Loading, Note } from '../components/ui';
import { useAcademy } from '../lib/academy';
import { Scheduler, audio } from '../lib/audio';
import { usePrefs } from '../lib/prefs';
import { navigate, useDocumentTitle } from '../lib/router';
import { useApp, useAsync } from '../lib/store';

export function LearnListPage() {
  useDocumentTitle('Song-based learning');
  const { catalog } = useApp();
  const { state } = useAcademy();
  const [filter, setFilter] = useState<'ready' | 'one' | 'shabbos' | 'all'>('ready');
  const [q, setQ] = useState('');
  const songs = useMemo(() => (catalog?.songs ?? []).filter((s) => s.shapes?.length).map((s) => ({ slug: s.slug, title: s.title, shapes: s.shapes!, difficulty: s.difficulty, categories: s.categories, artist: s.artists[0]?.name })), [catalog]);
  const known = new Set(chordsWith(state, 'learning'));
  const inProgress = Object.values(state.songs).filter((s) => !s.completedAt).sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));
  const completed = Object.values(state.songs).filter((s) => s.completedAt);
  const recommended = recommendSongs(state, songs, 6);
  const list = songs
    .map((s) => ({ ...s, newChords: [...new Set(s.shapes)].filter((c) => !known.has(c)) }))
    .filter((s) => (filter === 'ready' ? s.newChords.length === 0 : filter === 'one' ? s.newChords.length === 1 : filter === 'shabbos' ? SHABBOS_SONGS.has(s.slug) : true))
    .filter((s) => !q.trim() || s.title.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.newChords.length - b.newChords.length || new Set(a.shapes).size - new Set(b.shapes).size || a.title.localeCompare(b.title));
  return (
    <AcademyPage>
      <div className="stack" style={{ gap: 6, marginBottom: 16 }}>
        <h1>Song-based learning</h1>
        <p className="muted" style={{ maxWidth: '66ch' }}>Learn real songs from the Kumzitz book step by step: the chords you don’t know yet, the main changes, the strum, then each section slowly, building to the full song. Any song page also has a “Learn this song” button.</p>
      </div>
      {inProgress.length > 0 && (
        <section className="stack" style={{ marginBottom: 24 }}>
          <h2>Continue</h2>
          <ul className="learn-list">{inProgress.map((s) => <li key={s.slug}><Link to="learn" param={s.slug} className="row between"><span><b>{s.title}</b><br /><span className="tiny muted">{Object.values(s.sections).filter((x) => x.status === 'solid').length} section(s) solid · best tempo {s.bestPct || Math.max(0, ...Object.values(s.sections).map((x) => x.bestPct))}%</span></span><span className="chip">Continue</span></Link></li>)}</ul>
        </section>
      )}
      {recommended.length > 0 && (
        <section className="stack" style={{ marginBottom: 24 }}>
          <h2>Recommended for you</h2>
          <ul className="learn-list">{recommended.map((s) => <li key={s.slug}><Link to="learn" param={s.slug} className="row between"><span><b>{s.title}</b><br /><span className="tiny muted">{[...new Set(s.shapes)].join(' · ')}{s.newChords.length ? ` · new: ${s.newChords.join(', ')}` : ' · all chords you know'}</span></span><span className="chip">Learn</span></Link></li>)}</ul>
        </section>
      )}
      <section className="stack">
        <div className="row between">
          <h2>All songs</h2>
          <input type="search" placeholder="Filter by title" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter songs by title" style={{ maxWidth: 240 }} />
        </div>
        <div className="seg" role="group" aria-label="Show">
          {([['ready', 'Only chords I know'], ['one', 'One new chord'], ['shabbos', 'Shabbos songs'], ['all', 'All']] as const).map(([v, l]) => <button key={v} aria-pressed={filter === v} onClick={() => setFilter(v)}>{l}</button>)}
        </div>
        {known.size === 0 && filter !== 'all' && filter !== 'shabbos' && <Note>Start a few chords in the <Link to="trainer">chord trainer</Link> and matching songs appear here.</Note>}
        <ul className="learn-list">
          {list.slice(0, 60).map((s) => (
            <li key={s.slug}><Link to="learn" param={s.slug} className="row between">
              <span><b>{s.title}</b>{s.artist && <span className="small muted"> · {s.artist}</span>}<br /><span className="tiny muted">{[...new Set(s.shapes)].join(' · ')}{s.newChords.length ? ` · new for you: ${s.newChords.join(', ')}` : ''}</span></span>
              <span className="row tight">{state.songs[s.slug]?.completedAt && <span className="badge verified"><Icon name="check" />Learned</span>}<span className="chip">Learn</span></span>
            </Link></li>
          ))}
        </ul>
        {list.length === 0 && <p className="small muted">No songs match.</p>}
        {completed.length > 0 && <p className="small muted">Songs learned: {completed.map((s) => s.title).join(', ')}.</p>}
      </section>
    </AcademyPage>
  );
}

export function LearnSongPage({ slug }: { slug: string }) {
  return <AcademyPage><SongLearner slug={slug} /></AcademyPage>;
}

/** The full learning flow for one song. Also used inside daily practice. */
export function SongLearner({ slug, compact }: { slug: string; compact?: boolean }) {
  const { api } = useApp();
  const { state, change } = useAcademy();
  const prefs = usePrefs();
  const detail = useAsync(() => api.song(slug), [api, slug]);
  const [easier, setEasier] = useState(false);
  const [openChord, setOpenChord] = useState<string | null>(null);
  const [pair, setPair] = useState<string[] | null>(null);
  const song = detail.data?.song;
  useDocumentTitle(song ? `Learn ${song.title}` : 'Learn a song');
  const arr = detail.data?.arrangements[0];

  const model = useMemo(() => {
    if (!arr) return null;
    const sheet = parseChordPro(arr.chordpro);
    const seq = chordSequence(sheet);
    if (!seq.length) return null;
    const key = parseKey(arr.key) ?? undefined;
    const r = easier ? arrange(seq, key, { level: 'beginner', capo: 'auto', authorCapo: arr.capo }) : arrange(seq, key, { level: 'original', authorCapo: arr.capo });
    const shape = (src: string) => { const d = r.chords.get(src); return d ? chordToString(d.shape) : undefined; };
    const dedupe = (xs: string[]) => xs.filter((x, i) => i === 0 || xs[i - 1] !== x);
    const shapeSeq = dedupe(seq.map(shape).filter((x): x is string => !!x));
    const sections = sheet.sections
      .map((sec, i) => ({ sec, i, chords: dedupe(sec.lines.flatMap((l) => l.segments.map((g) => (g.chord ? shape(g.chord) : undefined)).filter((x): x is string => !!x))) }))
      .filter((x) => x.chords.length > 0 && !x.sec.isRepeat);
    let n = 0;
    const input: SongPlanInput = {
      slug, title: song!.title, sequence: shapeSeq, bpm: arr.bpm, time: arr.time,
      sections: sections.map((x) => ({ key: String(x.i), label: x.sec.label?.trim() || `Part ${++n}`, chords: x.chords })),
    };
    const display = arr.lyricsAuthorised ? sheet : stripLyrics(sheet);
    return { r, input, sections, display, shape };
  }, [arr, easier, slug, song]);

  if (detail.loading && !detail.data) return <Loading label="Loading the song" />;
  if (detail.error) return <ErrorNote error={detail.error} retry={detail.reload} />;
  if (!song || !arr || !model) return <Note>This song has no chord chart to learn from yet. <Link to="learn">Choose another song</Link>.</Note>;

  const plan = songPlan(state, model.input);
  const pattern = suggestPattern(arr.time, arr.bpm, []);
  const capo = model.r.capo;
  const steps = [
    { id: 'chords', done: plan.newChords.length === 0 },
    { id: 'changes', done: plan.changes.every((c) => state.transitions.some((t) => t.chords.length === 2 && t.chords.includes(c.chords[0]) && t.chords.includes(c.chords[1]))) },
    { id: 'strum', done: state.strums.some((s) => s.pattern === pattern.id) },
    { id: 'sections', done: plan.readyForFull },
    { id: 'full', done: plan.complete },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  return (
    <div className="stack lg learner">
      <div className="stack" style={{ gap: 6 }}>
        {!compact && <p className="small"><Link to="learn">Song-based learning</Link> › {song.title}</p>}
        <div className="row between">
          <h1 style={{ margin: 0 }}>{compact ? song.title : `Learn ${song.title}`}</h1>
          {plan.complete ? <span className="badge verified"><Icon name="check" />Learned</span> : <span className="small muted">{doneCount} of 5 steps</span>}
        </div>
        <p className="muted">
          {plan.chords.length} chord shape{plan.chords.length === 1 ? '' : 's'}{capo ? ` with a capo on fret ${capo}` : ''}{plan.newChords.length ? `, ${plan.newChords.length} new for you` : ', all ones you have started'}.
          {' '}<Link to="song" param={song.slug}>Open the song page</Link>
        </p>
        <div className="row tight">
          <button className="chip" aria-pressed={!easier} onClick={() => setEasier(false)}>As written</button>
          <button className="chip" aria-pressed={easier} onClick={() => setEasier(true)}>Easier shapes (Beginner mode)</button>
        </div>
        <Meter value={doneCount} max={5} label="Song learning steps" />
      </div>

      <section className="stack" aria-labelledby="st1">
        <h2 id="st1"><StepNum n={1} done={steps[0].done} />The chords</h2>
        <div className="chips">
          {plan.chords.map((c) => (
            <button key={c.symbol} className="chip" aria-pressed={openChord === c.symbol} onClick={() => setOpenChord(openChord === c.symbol ? null : c.symbol)}>
              <b>{c.symbol}</b><StatusPill status={c.status} />
            </button>
          ))}
        </div>
        {openChord ? <ChordTrainer key={openChord} symbol={openChord} compact /> : <p className="small muted">{plan.newChords.length ? `Start with ${plan.newChords[0]}: tap it to learn it here.` : 'Tap any chord to practise it.'} <Link to="trainer" param={chordParam(plan.chords[0].symbol)}>Open the chord trainer</Link></p>}
      </section>

      <section className="stack" aria-labelledby="st2">
        <h2 id="st2"><StepNum n={2} done={steps[1].done} />The progression</h2>
        {plan.loop && <p>The most repeated pattern is <b>{plan.loop.join(' → ')}</b>. Learn that loop and you know much of the song.</p>}
        <p className="small muted">The changes you’ll make most often:</p>
        <div className="chips">
          {plan.changes.map((c) => (
            <button key={c.chords.join()} className="chip" aria-pressed={pair?.join() === c.chords.join()} onClick={() => setPair(pair?.join() === c.chords.join() ? null : c.chords)}>{c.chords.join(' ↔ ')} <span className="muted">×{c.count}</span></button>
          ))}
          {plan.loop && plan.loop.length > 2 && <button className="chip" aria-pressed={pair?.join() === plan.loop.join()} onClick={() => setPair(plan.loop!)}>Whole loop</button>}
        </div>
        {pair && <TransitionDrill key={pair.join()} chords={pair} />}
      </section>

      <section className="stack" aria-labelledby="st3">
        <h2 id="st3"><StepNum n={3} done={steps[2].done} />The strum</h2>
        <p className="small muted">{arr.time ? `The song is in ${arr.time}. ` : ''}A good fit: <b>{pattern.name}</b>. The book doesn’t give a strum, so this is a suggestion: use what suits how you sing it.</p>
        <StrumDrill patternId={pattern.id} chord={plan.chords[0]?.symbol} />
      </section>

      <section className="stack" aria-labelledby="st4">
        <h2 id="st4"><StepNum n={4} done={steps[3].done} />Section by section</h2>
        <p className="small muted">
          {plan.bpmKnown ? `Target tempo: ${plan.targetBpm} BPM.` : `The book gives no tempo, so Kinor uses a comfortable ${plan.targetBpm} BPM as the target; adjust to how you sing it.`}
          {' '}Start each section at {TEMPO_STEPS[0]}% and move up as it gets solid. Next suggested tempo: <b>{plan.nextPct}%</b>.
        </p>
        <div className="stack">
          {model.sections.map((x, k) => {
            const ps = plan.sections[k];
            const sheet: Sheet = { meta: {}, sections: [x.sec] };
            return <SectionPractice key={ps.key} slug={slug} title={song.title} sectionKey={ps.key} label={ps.label} status={ps.status} bestPct={ps.bestPct} sheet={sheet} chordLabel={(src) => model.shape(src) ?? src} targetBpm={plan.targetBpm} change={change} />;
          })}
        </div>
      </section>

      <section className="stack" aria-labelledby="st5">
        <h2 id="st5"><StepNum n={5} done={steps[4].done} />The full song</h2>
        {plan.complete ? <Note tone="gold" icon="trophy">You’ve learned {song.title}. Keep it fresh in your daily practice.</Note> : (
          <p className="small muted">{plan.readyForFull ? 'Every section is solid. Play the whole song through, then record how it went.' : 'When every section is solid, play the whole song through. A solid run at 90% tempo or more completes the song.'}</p>
        )}
        <FullRun slug={slug} title={song.title} targetBpm={plan.targetBpm} ready={plan.readyForFull} change={change} />
        <div className="row"><Link to="play" param={song.slug} className="btn"><Icon name="play" filled />Play along with the scrolling chart</Link></div>
      </section>
    </div>
  );
}

function StepNum({ n, done }: { n: number; done: boolean }) {
  return <span className={'stepnum' + (done ? ' done' : '')} aria-label={done ? `Step ${n}, done` : `Step ${n}`}>{done ? <Icon name="check" /> : n}</span>;
}

type Change = ReturnType<typeof useAcademy>['change'];

/** A count-in and click at a % of the target tempo, then a quick self-rating. */
function useClick(bpm: number) {
  const [on, setOn] = useState(false);
  const [sec, setSec] = useState(0);
  const sched = useRef<Scheduler | null>(null);
  const t0 = useRef(0);
  useEffect(() => () => sched.current?.stop(), []);
  useEffect(() => {
    if (!on) return;
    const id = window.setInterval(() => setSec((performance.now() - t0.current) / 1000), 500);
    return () => clearInterval(id);
  }, [on]);
  const start = () => {
    audio.unlock();
    sched.current = new Scheduler({ bpm: () => bpm, stepsPerBeat: () => 1, beatsPerBar: () => 4, onStep: (t) => audio.click(t.when, t.beat === 0) });
    sched.current.start();
    t0.current = performance.now();
    setSec(0);
    setOn(true);
  };
  const stop = () => { sched.current?.stop(); setOn(false); return (performance.now() - t0.current) / 1000; };
  return { on, sec, start, stop };
}

function SectionPractice({ slug, title, sectionKey, label, status, bestPct, sheet, chordLabel, targetBpm, change }: {
  slug: string; title: string; sectionKey: string; label: string; status: 'new' | 'practising' | 'solid'; bestPct: number;
  sheet: Sheet; chordLabel: (src: string) => string; targetBpm: number; change: Change;
}) {
  const next = TEMPO_STEPS.find((p) => p > bestPct) ?? 100;
  const [pct, setPct] = useState(next);
  const bpm = Math.round((targetBpm * pct) / 100);
  const click = useClick(bpm);
  const [rate, setRate] = useState<number | null>(null);
  const [open, setOpen] = useState(status !== 'solid');
  useEffect(() => { setPct(TEMPO_STEPS.find((p) => p > bestPct) ?? 100); }, [bestPct]);
  const stop = () => { const s = click.stop(); if (s >= 5) setRate(s); };
  const record = (feel: 'shaky' | 'ok' | 'solid') => { change((s) => songActions.section(s, slug, title, sectionKey, pct, feel, rate ?? 0)); setRate(null); };
  return (
    <div className={'card section-card ' + status}>
      <button className="row between section-head" onClick={() => setOpen(!open)} aria-expanded={open}>
        <b>{label}</b>
        <span className="row tight small">{status === 'solid' ? <span className="badge verified"><Icon name="check" />Solid</span> : status === 'practising' ? <span className="badge">Practising · best {bestPct}%</span> : <span className="badge">New</span>}<Icon name={open ? 'up' : 'down'} /></span>
      </button>
      {open && (
        <div className="stack">
          <ChordSheet sheet={sheet} chordText={(src) => ({ text: chordLabel(src) })} size={17} />
          <div className="row">
            <div className="seg" role="group" aria-label="Tempo">
              {TEMPO_STEPS.map((p) => <button key={p} aria-pressed={pct === p} onClick={() => setPct(p)} disabled={click.on}>{p}%</button>)}
            </div>
            <span className="small num">{bpm} BPM</span>
            {click.on ? <button className="btn" onClick={stop}><Icon name="pause" />Stop · {Math.floor(click.sec)}s</button> : <button className="btn primary" onClick={click.start}><Icon name="metronome" />Practise with click</button>}
          </div>
          {rate !== null && (
            <div className="panel row">
              <b className="small">How did {label} go at {pct}%?</b>
              <button className="btn sm" onClick={() => record('shaky')}>Shaky</button>
              <button className="btn sm" onClick={() => record('ok')}>OK, a few slips</button>
              <button className="btn sm" onClick={() => record('solid')}>Solid</button>
            </div>
          )}
          {status === 'practising' && bestPct > 0 && <p className="tiny muted">{pct < 90 ? 'Solid at 90% or more marks this section as solid.' : 'Play it cleanly and rate it “Solid” to mark this section done.'}</p>}
        </div>
      )}
    </div>
  );
}

function FullRun({ slug, title, targetBpm, ready, change }: { slug: string; title: string; targetBpm: number; ready: boolean; change: Change }) {
  const [pct, setPct] = useState(90);
  const bpm = Math.round((targetBpm * pct) / 100);
  const click = useClick(bpm);
  const [rate, setRate] = useState<number | null>(null);
  return (
    <div className="card stack">
      <div className="row">
        <div className="seg" role="group" aria-label="Tempo">{TEMPO_STEPS.map((p) => <button key={p} aria-pressed={pct === p} onClick={() => setPct(p)} disabled={click.on}>{p}%</button>)}</div>
        <span className="small num">{bpm} BPM</span>
        {click.on ? <button className="btn" onClick={() => { const s = click.stop(); if (s >= 20) setRate(s); }}><Icon name="pause" />Finish · {Math.floor(click.sec)}s</button> : <button className="btn primary" onClick={click.start}><Icon name="play" filled />Play the whole song</button>}
      </div>
      {rate !== null && (
        <div className="panel row">
          <b className="small">How was the full run?</b>
          {(['shaky', 'ok', 'solid'] as const).map((f) => (
            <button key={f} className="btn sm" onClick={() => { change((s) => songActions.fullRun(s, slug, title, pct, f, rate, ready)); setRate(null); }}>{f === 'shaky' ? 'Shaky' : f === 'ok' ? 'OK, a few slips' : 'Solid, start to finish'}</button>
          ))}
        </div>
      )}
    </div>
  );
}

export function goLearn(slug: string) { navigate('learn', slug); }
