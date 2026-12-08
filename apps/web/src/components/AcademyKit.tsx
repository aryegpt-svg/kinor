/**
 * Guitar Academy building blocks: interactive fretboard, chord trainer, transition drill,
 * one-minute changes, strumming drill, rhythm test, microphone string check, and the
 * renderer for lesson steps. Every result is recorded as what it is (self-assessed,
 * tapped, or heard by the microphone).
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  CHORD_BY_SYMBOL, type ChordStatus, type LessonStep, THEORY_BY_ID, actions, chordParam, chordStatus, nextTransitionTarget,
  scoreTiming, strumBest, transitionHistory, type TimingResult, playableSongs, type AcademyState,
} from '@kinor/core';
import { useApp } from '../lib/store';
import {
  type Frets, type Mode, STANDARD, STRUM_PATTERNS, chordToString, frequencyToMidi, fretsKey, getPattern, getVoicings, keyToString,
  mod, noteFromPc, noteToString, parseChord, parseFrets, parseKey, pc, romanNumeral, transposeChordSimple,
  type Key, MODE_SCALES, chordFitsKey,
} from '@kinor/theory';
import { ChordDiagram } from './ChordDiagram';
import { PatternPlayer } from './StrumPattern';
import { Icon, type IconName } from './icons';
import { Link, Note, Segmented } from './ui';
import { Scheduler, audio, playChord } from '../lib/audio';
import { MicTuner } from '../lib/tuner';
import { useAcademy } from '../lib/academy';
import { usePrefs } from '../lib/prefs';
import { ACADEMY_ROUTES, navigate, useRoute, type RouteName } from '../lib/router';
import { MIC_OK } from '../lib/env';

export const MIC_AVAILABLE = MIC_OK && typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

// ── Navigation ───────────────────────────────────────────────────────────────

const SECTIONS: { to: RouteName; label: string; icon: IconName }[] = [
  { to: 'academy', label: 'My learning path', icon: 'cap' },
  { to: 'lessons', label: 'Lessons', icon: 'book' },
  { to: 'trainer', label: 'Chord trainer', icon: 'grid' },
  { to: 'transitions', label: 'Transition trainer', icon: 'right' },
  { to: 'strum-school', label: 'Strumming school', icon: 'hand' },
  { to: 'practice', label: 'Daily practice', icon: 'clock' },
  { to: 'learn', label: 'Song-based learning', icon: 'note' },
  { to: 'theory', label: 'Music theory', icon: 'info' },
  { to: 'progress', label: 'My progress', icon: 'trophy' },
];

export function AcademyNav() {
  const route = useRoute();
  const current = route.name === 'lesson' || route.name === 'assessment' ? 'lessons' : route.name;
  return (
    <nav className="academy-nav" aria-label="Guitar Academy">
      <div className="wrap chips scroll">
        {SECTIONS.map((s) => (
          <Link key={s.to} to={s.to} className="chip" aria-current={current === s.to ? 'page' : undefined}>
            <Icon name={s.icon} />{s.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

export function AcademyPage({ children, narrow }: { children: ReactNode; narrow?: boolean }) {
  const { loaded } = useAcademy();
  return (
    <>
      <AcademyNav />
      <div className={'wrap page' + (narrow ? ' narrow' : '')}>
        {loaded ? children : <div className="loading"><span className="spinner" />Loading your progress</div>}
      </div>
    </>
  );
}

export const isAcademyRoute = (name: RouteName) => ACADEMY_ROUTES.includes(name);

// ── Small pieces ─────────────────────────────────────────────────────────────

export const STATUS_LABEL: Record<ChordStatus, string> = { 'not-started': 'Not started', learning: 'Learning', practising: 'Practising', mastered: 'Mastered' };

export function StatusPill({ status }: { status: ChordStatus }) {
  return <span className={`badge mastery ${status}`}>{status === 'mastered' && <Icon name="check" />}{STATUS_LABEL[status]}</span>;
}

export function Meter({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.round(value)}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

function Rating({ value, onChange, labels, label }: { value: number; onChange: (v: number) => void; labels: [string, string]; label: string }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="seg rating" role="radiogroup" aria-label={label}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={value === n} aria-pressed={value === n} onClick={() => onChange(n)}>{n}</button>
        ))}
      </div>
      <div className="row between tiny faint"><span>1 · {labels[0]}</span><span>5 · {labels[1]}</span></div>
    </div>
  );
}

/** Seconds elapsed while `running`. */
function useStopwatch(running: boolean) {
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (!running) return;
    const start = performance.now() - sec * 1000;
    const id = window.setInterval(() => setSec((performance.now() - start) / 1000), 250);
    return () => clearInterval(id);
  }, [running]); // eslint-disable-line react-hooks/exhaustive-deps
  return [sec, setSec] as const;
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// ── Voicings ─────────────────────────────────────────────────────────────────

/** The voicing the Academy teaches for a chord, with fingers, from the shared chord library. */
export function teachingVoicing(symbol: string, frets?: string) {
  const chord = parseChord(symbol);
  if (!chord) return undefined;
  const all = getVoicings(chord);
  const want = frets ?? CHORD_BY_SYMBOL.get(symbol)?.frets;
  const f = want ? parseFrets(want) : null;
  return (f && all.find((v) => fretsKey(v.frets) === fretsKey(f))) || all.find((v) => v.standard) || all[0];
}

// ── Fretboard ────────────────────────────────────────────────────────────────

const NATURALS = new Set([0, 2, 4, 5, 7, 9, 11]);

export function Fretboard({ frets, marks, show = 'none', title, rootPc }: {
  /** Chord to show (one fret per string). */
  frets?: Frets;
  /** Notes to show as dots: string index (0 = low E) → frets. */
  marks?: { s: number; f: number; label?: string; root?: boolean }[];
  show?: 'notes' | 'naturals' | 'strings' | 'none';
  title?: string;
  rootPc?: number;
}) {
  const prefs = usePrefs();
  const FR = 12;
  const W = 760;
  const H = 190;
  const x0 = 44;
  const fw = (W - x0 - 12) / FR;
  const sy = (s: number) => 26 + (5 - s) * 28; // high e on top, like tab
  const fx = (f: number) => (f === 0 ? x0 - 18 : x0 + (f - 0.5) * fw);
  const name = (p: number) => noteToString(noteFromPc(p, 'sharps'), { unicode: prefs.unicode });
  const [hit, setHit] = useState<string | null>(null);
  const play = (s: number, f: number) => {
    const ctx = audio.unlock();
    audio.note(STANDARD.strings[s] + f, ctx.currentTime + 0.02, 0.7);
    setHit(`${s}:${f}`);
    window.setTimeout(() => setHit(null), 300);
  };
  const dots: { s: number; f: number; label?: string; root?: boolean }[] = [];
  if (frets) frets.forEach((f, s) => { if (f !== null && f > 0) dots.push({ s, f, root: rootPc !== undefined && mod(STANDARD.strings[s] + f, 12) === rootPc }); });
  if (marks) dots.push(...marks);
  if (show === 'notes' || show === 'naturals') {
    for (let s = 0; s < 6; s++) for (let f = 0; f <= FR; f++) {
      const p = mod(STANDARD.strings[s] + f, 12);
      if (show === 'naturals' && !NATURALS.has(p)) continue;
      if (!dots.some((d) => d.s === s && d.f === f)) dots.push({ s, f, label: name(p) });
    }
  }
  return (
    <figure className="fretboard">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title ?? 'Guitar fretboard'} style={prefs.leftHanded ? { transform: 'scaleX(-1)' } : undefined}>
        {[3, 5, 7, 9].map((f) => <circle key={f} cx={x0 + (f - 0.5) * fw} cy={H - 12} r={4} className="inlay" />)}
        <circle cx={x0 + 11.5 * fw - 8} cy={H - 12} r={4} className="inlay" /><circle cx={x0 + 11.5 * fw + 8} cy={H - 12} r={4} className="inlay" />
        <rect x={x0 - 4} y={sy(5) - 4} width={5} height={sy(0) - sy(5) + 8} className="nut" />
        {Array.from({ length: FR }, (_, i) => <line key={i} x1={x0 + (i + 1) * fw} x2={x0 + (i + 1) * fw} y1={sy(5)} y2={sy(0)} className="fret" />)}
        {Array.from({ length: 6 }, (_, s) => (
          <g key={s}>
            <line x1={x0} x2={W - 10} y1={sy(s)} y2={sy(s)} className="str" strokeWidth={0.8 + (5 - s) * 0.35} />
            <text x={8} y={sy(s) + 4} className="sname" style={prefs.leftHanded ? { transform: 'scaleX(-1)', transformOrigin: `14px ${sy(s)}px` } : undefined}>{show === 'strings' ? `${6 - s} ${['E', 'A', 'D', 'G', 'B', 'e'][s]}` : ['E', 'A', 'D', 'G', 'B', 'e'][s]}</text>
            {frets && frets[s] === null && <text x={x0 - 18} y={sy(s) + 4} textAnchor="middle" className="mute">×</text>}
          </g>
        ))}
        {Array.from({ length: 6 }, (_, s) => Array.from({ length: FR + 1 }, (_, f) => (
          <rect key={`${s}-${f}`} x={f === 0 ? x0 - 32 : x0 + (f - 1) * fw} y={sy(s) - 13} width={f === 0 ? 28 : fw} height={26} className="hitbox" onClick={() => play(s, f)}>
            <title>{`String ${6 - s}, ${f === 0 ? 'open' : `fret ${f}`}: ${name(mod(STANDARD.strings[s] + f, 12))}`}</title>
          </rect>
        )))}
        {dots.map((d) => (
          <g key={`${d.s}:${d.f}:${d.label ?? ''}`} className={'fdot' + (d.root ? ' root' : '') + (d.label && !d.root && !frets ? ' lbl' : '') + (hit === `${d.s}:${d.f}` ? ' hit' : '')} pointerEvents="none">
            <circle cx={fx(d.f)} cy={sy(d.s)} r={10.5} />
            {d.label && <text x={fx(d.f)} y={sy(d.s) + 4} textAnchor="middle" style={prefs.leftHanded ? { transform: 'scaleX(-1)', transformOrigin: `${fx(d.f)}px ${sy(d.s)}px` } : undefined}>{d.label}</text>}
          </g>
        ))}
      </svg>
      <figcaption className="tiny faint">Tap any string and fret to hear it. Strings run high e (top) to low E (bottom), as in tab.</figcaption>
    </figure>
  );
}

// ── Chord trainer card ───────────────────────────────────────────────────────

export function ChordTrainer({ symbol, compact }: { symbol: string; compact?: boolean }) {
  const { state, change } = useAcademy();
  const prefs = usePrefs();
  const info = CHORD_BY_SYMBOL.get(symbol);
  const [useStep, setUseStep] = useState(false);
  const voicing = teachingVoicing(symbol, useStep && info?.stepping ? info.stepping.frets : undefined);
  const chord = parseChord(symbol);
  const st = chordStatus(state, symbol);
  const rec = state.chords[symbol];
  const [drill, setDrill] = useState(false);
  const [sec, setSec] = useStopwatch(drill);
  const [mode, setMode] = useState<'none' | 'self' | 'mic'>('none');
  const [cycle, setCycle] = useState<'form' | 'strum' | 'release'>('form');

  // Drill rhythm: form (4s) → strum (2s) → release (2s), repeated.
  useEffect(() => {
    if (!drill) return;
    const phase = Math.floor(sec) % 8;
    const next = phase < 4 ? 'form' : phase < 6 ? 'strum' : 'release';
    if (next !== cycle) {
      setCycle(next);
      if (next === 'strum' && voicing) playChord(voicing.frets, 0, 'strum');
    }
  }, [sec, drill]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!voicing || !chord) return <Note tone="danger">Kinor has no diagram for {symbol}.</Note>;
  const strings = voicing.frets.map((f, i) => ({ i, f })).filter((x) => x.f !== null) as { i: number; f: number }[];

  const stopDrill = () => {
    setDrill(false);
    if (sec >= 5) change((s) => actions.chordDrill(s, symbol, sec));
    setSec(0);
  };

  return (
    <section className={'trainer card' + (compact ? ' compact' : '')} aria-label={`${symbol} chord trainer`}>
      <div className="row between">
        <div className="row tight"><h3 className="serif" style={{ fontSize: 26, margin: 0 }}>{chordToString(chord, { unicode: prefs.unicode })}</h3>{info && <span className="muted">{info.name}</span>}</div>
        <StatusPill status={st.status} />
      </div>
      <div className="trainer-grid">
        <div className="stack" style={{ justifyItems: 'center' }}>
          <ChordDiagram voicing={voicing} name={undefined} chord={chord} leftHanded={prefs.leftHanded} width={150} />
          <div className="row tight">
            <button className="btn sm" onClick={() => playChord(voicing.frets, 0, 'strum')}><Icon name="volume" />Strum</button>
            <button className="btn sm" onClick={() => playChord(voicing.frets, 0, 'arpeggio')}><Icon name="note" />Each string</button>
          </div>
          {info?.stepping && (
            <label className="check small"><input type="checkbox" checked={useStep} onChange={(e) => setUseStep(e.target.checked)} />Show the easier stepping stone ({info.stepping.label})</label>
          )}
        </div>
        <div className="stack">
          {info && (
            <>
              <div><b className="small">Strum:</b> <span className="small">{info.strum}</span></div>
              <ol className="small place">{info.place.map((p) => <li key={p}>{p}</li>)}</ol>
              {!compact && <ul className="small muted tips">{info.tips.map((p) => <li key={p}>{p}</li>)}</ul>}
            </>
          )}
          {!compact && <Fretboard frets={voicing.frets} rootPc={pc(chord.root)} title={`${symbol} on the fretboard`} />}
        </div>
      </div>

      {st.status === 'not-started' ? (
        <div className="row"><button className="btn primary" onClick={() => change((s) => actions.startChord(s, symbol))}><Icon name="play" filled />Start learning {symbol}</button></div>
      ) : (
        <div className="stack">
          <div className="drill panel">
            <div className="row between">
              <div>
                <b>Practice drill</b>
                <p className="small muted">Form the chord, strum when it sounds, let go, and form it again. Kinor strums with you every 8 seconds.</p>
              </div>
              <div className="row tight">
                <span className="num bpm-small" aria-live="off">{fmt(sec)}</span>
                {drill ? <button className="btn" onClick={stopDrill}><Icon name="pause" />Finish</button> : <button className="btn primary" onClick={() => { audio.unlock(); setDrill(true); }}><Icon name="play" filled />Start drill</button>}
              </div>
            </div>
            {drill && <div className={'cycle ' + cycle} aria-live="polite">{cycle === 'form' ? 'Form the chord' : cycle === 'strum' ? 'Strum!' : 'Let go and relax'}</div>}
          </div>

          <div className="stack">
            <b>Check it, string by string</b>
            <p className="small muted">Play each string on its own. A chord counts as clean only when every string you should play rings clearly.</p>
            <div className="row tight">
              <button className="btn sm" aria-pressed={mode === 'self'} onClick={() => setMode(mode === 'self' ? 'none' : 'self')}><Icon name="check" />I’ll listen myself</button>
              {MIC_AVAILABLE
                ? <button className="btn sm" aria-pressed={mode === 'mic'} onClick={() => setMode(mode === 'mic' ? 'none' : 'mic')}><Icon name="mic" />Listen with the microphone</button>
                : <span className="tiny faint">Microphone checking isn’t available here: it needs the Kinor website or installed app, and a browser with microphone access.</span>}
            </div>
            {mode === 'self' && <SelfCheck strings={strings} onDone={(clean) => { change((s) => actions.cleanCheck(s, symbol, strings.length, clean, 'self')); setMode('none'); }} />}
            {mode === 'mic' && <MicCheck strings={strings} onDone={(clean) => { change((s) => actions.cleanCheck(s, symbol, strings.length, clean, 'mic')); setMode('none'); }} />}
          </div>

          <div className="stack">
            <b>How confident do you feel with {symbol}?</b>
            <Rating label={`Confidence with ${symbol}`} value={rec?.confidence ?? 0} onChange={(v) => change((s) => actions.confidence(s, symbol, v))} labels={['Shaky', 'Automatic']} />
          </div>

          <div className="criteria">
            <b className="small">Mastery needs all three</b>
            <ul>
              {st.criteria.map((c) => (
                <li key={c.id} className={c.met ? 'met' : ''}><Icon name={c.met ? 'check' : 'minus'} /><span><b>{c.label}</b><br /><span className="tiny muted">{c.detail}</span></span></li>
              ))}
            </ul>
            {info && <p className="small">Practise changes: {info.partners.map((p) => <button key={p} className="chip" style={{ marginInlineEnd: 6 }} onClick={() => navigate('transitions', undefined, { chords: `${symbol},${p}` })}>{symbol} ↔ {p}</button>)}</p>}
          </div>
        </div>
      )}
    </section>
  );
}

function stringName(i: number, f: number, unicode: boolean) {
  const p = mod(STANDARD.strings[i] + f, 12);
  return `String ${6 - i} (${['low E', 'A', 'D', 'G', 'B', 'high e'][i]}) · ${f === 0 ? 'open' : `fret ${f}`} · ${noteToString(noteFromPc(p, 'sharps'), { unicode })}`;
}

function SelfCheck({ strings, onDone }: { strings: { i: number; f: number }[]; onDone: (clean: number) => void }) {
  const prefs = usePrefs();
  const [ok, setOk] = useState<Record<number, boolean | undefined>>({});
  const all = strings.every((s) => ok[s.i] !== undefined);
  return (
    <div className="panel stack">
      <ul className="stringlist">
        {strings.map((s) => (
          <li key={s.i} className="row between">
            <button className="btn ghost sm" onClick={() => { const c = audio.unlock(); audio.note(STANDARD.strings[s.i] + s.f, c.currentTime + 0.02, 0.7); }} title="Hear how it should sound"><Icon name="volume" />{stringName(s.i, s.f, prefs.unicode)}</button>
            <div className="seg">
              <button aria-pressed={ok[s.i] === true} onClick={() => setOk({ ...ok, [s.i]: true })}>Clear</button>
              <button aria-pressed={ok[s.i] === false} onClick={() => setOk({ ...ok, [s.i]: false })}>Buzzed / muted</button>
            </div>
          </li>
        ))}
      </ul>
      <div className="row between">
        <span className="small muted">Be honest: this is for you.</span>
        <button className="btn primary sm" disabled={!all} onClick={() => onDone(strings.filter((s) => ok[s.i]).length)}>Save check</button>
      </div>
    </div>
  );
}

/** Listens for each string in turn and checks the pitch. It hears notes; it cannot see fingers. */
function MicCheck({ strings, onDone }: { strings: { i: number; f: number }[]; onDone: (clean: number) => void }) {
  const prefs = usePrefs();
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<(boolean | null)[]>(strings.map(() => null));
  const [heard, setHeard] = useState<string>('');
  const [err, setErr] = useState<string | null>(null);
  const tuner = useRef<MicTuner | null>(null);
  const stable = useRef<{ midi: number; since: number } | null>(null);
  const idxRef = useRef(0);
  idxRef.current = idx;

  useEffect(() => {
    const t = new MicTuner();
    tuner.current = t;
    t.start((r) => {
      const i = idxRef.current;
      if (i >= strings.length) return;
      if (!r || r.rms < 0.01) { stable.current = null; return; }
      const m = frequencyToMidi(r.freq);
      const near = Math.round(m);
      setHeard(noteToString(noteFromPc(mod(near, 12), 'sharps'), { unicode: prefs.unicode }));
      if (!stable.current || stable.current.midi !== near) { stable.current = { midi: near, since: performance.now() }; return; }
      if (performance.now() - stable.current.since < 250) return;
      const want = STANDARD.strings[strings[i].i] + strings[i].f;
      // Right pitch class within 40 cents; octave slips by the detector are tolerated.
      const cents = (m - want) * 100;
      const okNote = mod(Math.round(m - want), 12) === 0 && Math.abs(cents - Math.round(cents / 1200) * 1200) <= 40;
      setResults((rs) => rs.map((x, k) => (k === i ? okNote : x)));
      stable.current = null;
      window.setTimeout(() => setIdx((k) => (k === i ? k + 1 : k)), 600);
    }).catch((e: Error) => setErr(e.name === 'NotAllowedError' ? 'Microphone permission was refused. You can still check by ear.' : e.message));
    return () => t.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const done = idx >= strings.length;
  return (
    <div className="panel stack">
      {err ? <Note tone="danger">{err}</Note> : (
        <>
          <Note>Hold the chord and pick one string at a time when it is highlighted. Kinor listens for the right note on each string. It hears pitch only: it can’t see your fingers, so use your eyes too.</Note>
          <ul className="stringlist">
            {strings.map((s, k) => (
              <li key={s.i} className={'row between' + (k === idx ? ' now' : '')}>
                <span className="small">{stringName(s.i, s.f, prefs.unicode)}</span>
                <span className="small">{results[k] === true ? '✓ Clear' : results[k] === false ? '✗ Wrong note' : k === idx ? `Listening… ${heard}` : ''}</span>
              </li>
            ))}
          </ul>
          <div className="row between">
            <button className="btn ghost sm" onClick={() => { setResults(strings.map(() => null)); setIdx(0); }}><Icon name="reset" />Start again</button>
            {!done && <button className="btn ghost sm" onClick={() => { setResults((rs) => rs.map((x, k) => (k === idx ? false : x))); setIdx(idx + 1); }}>No sound: skip</button>}
            <button className="btn primary sm" disabled={!done} onClick={() => onDone(results.filter((r) => r === true).length)}>Save check</button>
          </div>
        </>
      )}
    </div>
  );
}

// ── Transition drill ─────────────────────────────────────────────────────────

export function TransitionDrill({ chords, bpm: bpmStart, beatsPerChord: bpcStart, adaptive = true, onRecorded }: {
  chords: string[]; bpm?: number; beatsPerChord?: number; adaptive?: boolean; onRecorded?: () => void;
}) {
  const { state, change } = useAcademy();
  const prefs = usePrefs();
  const target = adaptive ? nextTransitionTarget(state, chords, { bpm: bpmStart ?? 50, beatsPerChord: bpcStart ?? 4 }) : { bpm: bpmStart ?? 60, beatsPerChord: bpcStart ?? 4, reason: '' };
  const [bpm, setBpm] = useState(target.bpm);
  const [bpc, setBpc] = useState(target.beatsPerChord);
  const [duration, setDuration] = useState(60);
  const [phase, setPhase] = useState<'idle' | 'count' | 'play' | 'rate'>('idle');
  const [beat, setBeat] = useState(0);
  const [count, setCount] = useState(4);
  const [elapsed, setElapsed] = useState(0);
  const sched = useRef<Scheduler | null>(null);
  const startAt = useRef(0);
  const live = useRef({ bpm, bpc });
  live.current = { bpm, bpc };
  const key = chords.join('→');
  useEffect(() => { setBpm(target.bpm); setBpc(target.beatsPerChord); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => sched.current?.stop(), []);

  const voicings = chords.map((c) => teachingVoicing(c));
  const total = useRef(0);
  const start = () => {
    audio.unlock();
    setPhase('count');
    setCount(4);
    total.current = 0;
    sched.current = new Scheduler({
      bpm: () => live.current.bpm,
      stepsPerBeat: () => 1,
      beatsPerBar: () => 4,
      onStep: (t) => {
        const n = total.current++;
        if (n < 4) { audio.click(t.when, n === 0); return; }
        const b = n - 4;
        const chordIdx = Math.floor(b / live.current.bpc) % chords.length;
        const onChange = b % live.current.bpc === 0;
        audio.click(t.when, onChange);
        if (onChange && voicings[chordIdx]) {
          const v = voicings[chordIdx]!;
          const notes = v.frets.map((f, i) => (f === null ? null : STANDARD.strings[i] + f)).filter((x): x is number => x !== null);
          audio.strum(notes, t.when, { gain: 0.35, spread: 0.02 });
        }
      },
      onVisual: () => {
        const n = total.current - 1;
        if (n < 4) { setCount(4 - n); return; }
        if (n === 4) { setPhase('play'); startAt.current = performance.now(); }
        setBeat(n - 4);
      },
    });
    sched.current.start();
  };
  useEffect(() => {
    if (phase !== 'play') return;
    const id = window.setInterval(() => {
      const e = (performance.now() - startAt.current) / 1000;
      setElapsed(e);
      if (e >= duration) { sched.current?.stop(); setPhase('rate'); }
    }, 200);
    return () => clearInterval(id);
  }, [phase, duration]);
  const stop = () => { sched.current?.stop(); setPhase(elapsed >= 10 ? 'rate' : 'idle'); };
  const record = (difficulty: number) => {
    change((s) => actions.transition(s, chords, bpm, bpc, Math.round(elapsed), difficulty));
    setPhase('idle');
    setElapsed(0);
    onRecorded?.();
  };

  const cur = Math.floor(beat / bpc) % chords.length;
  const next = (cur + 1) % chords.length;
  const beatInChord = beat % bpc;
  const hist = transitionHistory(state, chords).slice(-12);
  return (
    <section className="card stack" aria-label={`Transition drill ${chords.join(' to ')}`}>
      <div className="row between">
        <h3 style={{ margin: 0 }}>{chords.join(' → ')}{chords.length > 1 ? ` → ${chords[0]}` : ''}</h3>
        {hist.length > 0 && <span className="tiny muted">Best: {Math.max(...hist.map((h) => h.bpm))} BPM · {hist.length} session{hist.length === 1 ? '' : 's'}</span>}
      </div>
      <div className="transition-row">
        {chords.map((c, i) => {
          const v = voicings[i];
          const ch = parseChord(c);
          return (
            <div key={i} className={'tchord' + (phase === 'play' && i === cur ? ' now' : '') + (phase === 'play' && i === next && beatInChord === bpc - 1 ? ' next' : '')}>
              {v && ch ? <ChordDiagram voicing={v} name={chordToString(ch, { unicode: prefs.unicode })} chord={ch} leftHanded={prefs.leftHanded} width={92} /> : <b>{c}</b>}
            </div>
          );
        })}
      </div>
      {phase === 'count' && <div className="countdown" aria-live="assertive">{count}</div>}
      {phase === 'play' && (
        <div className="stack" style={{ gap: 6 }}>
          <div className="beats" aria-hidden>{Array.from({ length: bpc }, (_, i) => <i key={i} className={i === beatInChord ? 'on' : ''} />)}</div>
          <Meter value={elapsed} max={duration} label="Time" />
          <div className="row between small"><span>Now: <b>{chords[cur]}</b> · next: <b>{chords[next]}</b></span><span className="num">{fmt(elapsed)} / {fmt(duration)}</span></div>
        </div>
      )}
      {phase === 'rate' && (
        <div className="panel stack">
          <b>How hard was that?</b>
          <p className="small muted">Your answer sets the next tempo: easy goes faster, hard stays, too hard slows down.</p>
          <div className="row tight">
            {[['1', 'Easy'], ['2', 'Fine'], ['3', 'Some slips'], ['4', 'Hard'], ['5', 'Couldn’t keep up']].map(([n, l]) => (
              <button key={n} className="btn sm" onClick={() => record(Number(n))}>{n} · {l}</button>
            ))}
          </div>
        </div>
      )}
      {(phase === 'idle') && (
        <div className="row">
          <label className="row tight small">Tempo
            <div className="stepper"><button onClick={() => setBpm(Math.max(30, bpm - 4))} aria-label="Slower">−</button><output className="num">{bpm}</output><button onClick={() => setBpm(Math.min(200, bpm + 4))} aria-label="Faster">+</button></div>
          </label>
          <Segmented label="Beats per chord" value={String(bpc) as '4'} options={[{ value: '4', label: '4 beats' }, { value: '2', label: '2' }, { value: '1', label: '1' }] as { value: '4'; label: string }[]} onChange={(v) => setBpc(Number(v))} />
          <Segmented label="Duration" value={String(duration) as '60'} options={[{ value: '30', label: '30 s' }, { value: '60', label: '1 min' }, { value: '120', label: '2 min' }] as { value: '60'; label: string }[]} onChange={(v) => setDuration(Number(v))} />
          <button className="btn primary" onClick={start}><Icon name="play" filled />Start</button>
        </div>
      )}
      {(phase === 'count' || phase === 'play') && <div className="row"><button className="btn" onClick={stop}><Icon name="pause" />Stop</button></div>}
      {phase === 'idle' && adaptive && target.reason && <p className="tiny muted">{target.reason}</p>}
      {hist.length > 1 && <Sparkline values={hist.map((h) => h.bpm)} label={`Tempo over your last ${hist.length} sessions`} />}
    </section>
  );
}

/** A tiny line of recent values (tempo history). */
export function Sparkline({ values, label }: { values: number[]; label: string }) {
  const W = 220;
  const H = 40;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const y = (v: number) => (hi === lo ? H / 2 : H - 4 - ((v - lo) / (hi - lo)) * (H - 8));
  const x = (i: number) => 4 + (i / Math.max(1, values.length - 1)) * (W - 8);
  return (
    <div className="row tight tiny muted">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${label}: ${values.join(', ')}`} className="spark">
        <polyline points={values.map((v, i) => `${x(i)},${y(v)}`).join(' ')} fill="none" stroke="var(--gold)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={3} fill="var(--gold)" />
      </svg>
      <span>{label}: {lo === hi ? `${lo}` : `${lo}–${hi}`} BPM</span>
    </div>
  );
}

// ── One-minute changes ───────────────────────────────────────────────────────

export function ChangesTest({ chords: initial }: { chords: [string, string] }) {
  const { state, change } = useAcademy();
  const prefs = usePrefs();
  const [chords] = useState(initial);
  const [phase, setPhase] = useState<'idle' | 'run' | 'done'>('idle');
  const [n, setN] = useState(0);
  const [left, setLeft] = useState(60);
  const end = useRef(0);
  const best = state.changes.filter((c) => c.chords.join() === chords.join() || c.chords.join() === [...chords].reverse().join()).reduce((m, c) => Math.max(m, c.changes), 0);
  useEffect(() => {
    if (phase !== 'run') return;
    const id = window.setInterval(() => {
      const l = Math.max(0, (end.current - performance.now()) / 1000);
      setLeft(l);
      if (l <= 0) { setPhase('done'); const c = audio.unlock(); audio.click(c.currentTime + 0.01, true); }
    }, 100);
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); setN((x) => x + 1); } };
    window.addEventListener('keydown', key);
    return () => { clearInterval(id); window.removeEventListener('keydown', key); };
  }, [phase]);
  const v = chords.map((c) => teachingVoicing(c));
  return (
    <section className="card stack" aria-label="One-minute changes">
      <div className="row between"><h3 style={{ margin: 0 }}>One-minute changes: {chords.join(' ↔ ')}</h3>{best > 0 && <span className="tiny muted">Your best: {best}</span>}</div>
      <p className="small muted">Switch between the two chords as many times as you can in 60 seconds, strumming once on each. Count only clean changes: tap the button (or press the space bar) each time you land one.</p>
      <div className="transition-row">
        {chords.map((c, i) => { const ch = parseChord(c); return v[i] && ch ? <div key={c} className="tchord"><ChordDiagram voicing={v[i]!} name={chordToString(ch, { unicode: prefs.unicode })} chord={ch} leftHanded={prefs.leftHanded} width={92} /></div> : null; })}
      </div>
      {phase === 'idle' && <div className="row"><button className="btn primary" onClick={() => { audio.unlock(); setN(0); setLeft(60); end.current = performance.now() + 60000; setPhase('run'); }}><Icon name="play" filled />Start the minute</button></div>}
      {phase === 'run' && (
        <div className="stack" style={{ justifyItems: 'center' }}>
          <div className="num" style={{ fontSize: 15 }}>{Math.ceil(left)} s left</div>
          <button className="tapbig" onClick={() => setN((x) => x + 1)} aria-label={`Clean change. ${n} so far`}>{n}<span>Tap for each clean change</span></button>
          <button className="btn ghost sm" onClick={() => setN((x) => Math.max(0, x - 1))}>Undo a tap</button>
        </div>
      )}
      {phase === 'done' && (
        <div className="panel stack">
          <b>{n} clean changes in one minute{n > best && best > 0 ? ': a new personal best!' : '.'}</b>
          <div className="row">
            <button className="btn primary" onClick={() => { change((s) => actions.changes(s, chords, n)); setPhase('idle'); }}>Save result</button>
            <button className="btn ghost" onClick={() => setPhase('idle')}>Discard</button>
          </div>
        </div>
      )}
    </section>
  );
}

// ── Strumming drill ──────────────────────────────────────────────────────────

export function StrumDrill({ patternId, chord = 'G', bpm: startBpm }: { patternId: string; chord?: string; bpm?: number }) {
  const { state, change } = useAcademy();
  const pattern = getPattern(patternId) ?? STRUM_PATTERNS[0];
  const best = strumBest(state, pattern.id);
  const [bpm, setBpm] = useState(startBpm ?? (best ? best : pattern.bpm[0]));
  const [ch, setCh] = useState(chord);
  const v = teachingVoicing(ch);
  const [sec, setSec] = useState(0);
  const [rating, setRating] = useState(false);
  const t0 = useRef<number | null>(null);
  // Track time while the pattern player is playing (its play button toggles aria-pressed).
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const obs = new MutationObserver(() => {
      const playing = el.querySelector('.pattern .btn.primary')?.getAttribute('aria-pressed') === 'true';
      if (playing && t0.current === null) t0.current = performance.now();
      if (!playing && t0.current !== null) {
        const add = (performance.now() - t0.current) / 1000;
        t0.current = null;
        setSec((x) => x + add);
        if (add >= 8) setRating(true);
      }
    });
    obs.observe(el, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] });
    return () => obs.disconnect();
  }, []);
  useEffect(() => { setBpm(startBpm ?? (strumBest(state, pattern.id) || pattern.bpm[0])); }, [pattern.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section className="card stack" ref={box} aria-label={`${pattern.name} practice`}>
      <div className="row between">
        <h3 style={{ margin: 0 }}>{pattern.name} <span className="tiny muted">{pattern.time}</span></h3>
        <span className="tiny muted">{best ? `Steady best: ${best} BPM` : 'No steady tempo recorded yet'}</span>
      </div>
      <div className="row tight">
        <span className="small muted">Chord</span>
        {['Em', 'Am', 'G', 'C', 'D', 'E'].map((c) => <button key={c} className="chip" aria-pressed={c === ch} onClick={() => setCh(c)}>{c}</button>)}
      </div>
      {v && <PatternPlayer pattern={pattern} frets={v.frets} bpm={bpm} onBpm={setBpm} />}
      {rating ? (
        <div className="panel stack">
          <b>How steady was it at {bpm} BPM?</b>
          <p className="small muted">Rate 4 or 5 only if you stayed with the click without speeding up or stopping. That becomes your steady best.</p>
          <div className="row tight">
            {[['1', 'Lost it'], ['2', 'Wobbly'], ['3', 'Mostly'], ['4', 'Steady'], ['5', 'Locked in']].map(([n, l]) => (
              <button key={n} className="btn sm" onClick={() => { change((s) => actions.strum(s, pattern.id, bpm, Math.round(sec), Number(n))); setRating(false); setSec(0); }}>{n} · {l}</button>
            ))}
            <button className="btn ghost sm" onClick={() => setRating(false)}>Not now</button>
          </div>
        </div>
      ) : <p className="tiny faint">Play along for at least 8 seconds, then stop to record how it felt.</p>}
    </section>
  );
}

// ── Rhythm test ──────────────────────────────────────────────────────────────

/** Tap along to a metronome (or strum into the microphone) and get a timing score. */
export function RhythmTest({ bpm: startBpm = 80, level, onResult }: { bpm?: number; level?: number; onResult?: (r: TimingResult) => void }) {
  const { change } = useAcademy();
  const [bpm, setBpm] = useState(startBpm);
  const [method, setMethod] = useState<'tap' | 'mic'>('tap');
  const [click, setClick] = useState(true);
  const [phase, setPhase] = useState<'idle' | 'run' | 'done'>('idle');
  const [beat, setBeat] = useState(-1);
  const [result, setResult] = useState<TimingResult | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const beats = useRef<number[]>([]);
  const hits = useRef<number[]>([]);
  const sched = useRef<Scheduler | null>(null);
  const mic = useRef<{ stop: () => void } | null>(null);
  const BEATS = 16;
  useEffect(() => () => { sched.current?.stop(); mic.current?.stop(); }, []);

  const latency = () => { const c = audio.ctx; return c ? (c.outputLatency || c.baseLatency || 0) : 0; };
  const tap = () => { if (phase === 'run' && audio.ctx) hits.current.push(audio.ctx.currentTime - (click ? latency() : 0)); };
  useEffect(() => {
    if (phase !== 'run' || method !== 'tap') return;
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); tap(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });

  const finish = () => {
    sched.current?.stop();
    mic.current?.stop();
    const r = scoreTiming(beats.current, hits.current);
    setResult(r);
    setPhase('done');
    onResult?.(r);
  };

  const start = async () => {
    setErr(null);
    const ctx = audio.unlock();
    beats.current = [];
    hits.current = [];
    setResult(null);
    if (method === 'mic') {
      try { mic.current = await startOnsets((t) => hits.current.push(t)); } catch (e) { setErr((e as Error).name === 'NotAllowedError' ? 'Microphone permission was refused.' : (e as Error).message); return; }
    }
    let n = 0;
    sched.current = new Scheduler({
      bpm: () => bpm, stepsPerBeat: () => 1, beatsPerBar: () => 4,
      onStep: (t) => {
        const k = n++;
        if (k >= 4 + BEATS) { return; }
        if (k >= 4) beats.current.push(t.when);
        if (k < 4 || click) audio.click(t.when, k % 4 === 0);
      },
      onVisual: () => {
        const k = n - 1;
        setBeat(k);
        if (k >= 4 + BEATS - 1) window.setTimeout(finish, (60 / bpm) * 1000 * 0.6);
      },
    });
    setPhase('run');
    sched.current.start();
    void ctx;
  };

  const save = () => {
    if (!result) return;
    const detail = `${result.within60}% of beats within 60 ms; average ${Math.abs(result.meanOffsetMs)} ms ${result.meanOffsetMs < 0 ? 'early' : 'late'}; spread ±${result.spreadMs} ms`;
    change((s) => actions.assessment(s, { kind: 'rhythm', level, score: result.score, passed: result.score >= 70, detail, bpm, method }));
    setPhase('idle');
  };

  return (
    <section className="card stack" aria-label="Rhythm test">
      <div className="row between"><h3 style={{ margin: 0 }}>Rhythm test</h3><span className="tiny muted">4 count-in beats, then 16 to score</span></div>
      {phase === 'idle' && (
        <>
          <div className="row">
            <label className="row tight small">Tempo
              <div className="stepper"><button onClick={() => setBpm(Math.max(40, bpm - 5))} aria-label="Slower">−</button><output className="num">{bpm}</output><button onClick={() => setBpm(Math.min(200, bpm + 5))} aria-label="Faster">+</button></div>
            </label>
            <Segmented label="How to play along" value={method} onChange={(m) => { setMethod(m); if (m === 'mic') setClick(false); }} options={[{ value: 'tap', label: 'Tap' }, ...(MIC_AVAILABLE ? [{ value: 'mic' as const, label: 'Strum (microphone)' }] : [])]} />
            <label className="check small"><input type="checkbox" checked={click} onChange={(e) => setClick(e.target.checked)} />Click during the test</label>
          </div>
          <p className="small muted">{method === 'tap'
            ? 'Tap the big button (or the space bar) exactly on each beat. Tapping measures your sense of time; it doesn’t check your guitar.'
            : 'Strum once on each beat, muted strings are fine. Kinor detects each strum’s attack. Turn the click off or use headphones so the microphone doesn’t hear the metronome. Detection is approximate (to about ±20 ms).'}</p>
          {err && <Note tone="danger">{err}</Note>}
          <div className="row"><button className="btn primary" onClick={() => void start()}><Icon name="play" filled />Start</button></div>
        </>
      )}
      {phase === 'run' && (
        <div className="stack" style={{ justifyItems: 'center' }}>
          <div className="beats big" aria-hidden>{Array.from({ length: 4 }, (_, i) => <i key={i} className={beat >= 0 && beat % 4 === i ? 'on' : ''} />)}</div>
          <div className="small">{beat < 4 ? `Count-in: ${4 - Math.max(0, beat)}` : `Beat ${beat - 3} of ${BEATS}`}</div>
          {method === 'tap' ? <button className="tapbig" onPointerDown={tap}>Tap<span>on every beat</span></button> : <div className="panel small">Listening for strums…</div>}
          <button className="btn ghost sm" onClick={() => { sched.current?.stop(); mic.current?.stop(); setPhase('idle'); }}>Cancel</button>
        </div>
      )}
      {phase === 'done' && result && (
        <div className="panel stack">
          <div className="row between"><b style={{ fontSize: 22 }}>{result.score} / 100</b><span className="small">{result.hits} of {result.hits + result.misses} beats caught{result.extras ? `, ${result.extras} extra` : ''}</span></div>
          <p className="small">{result.within60}% of beats landed within 60 ms. On average you were {Math.abs(result.meanOffsetMs)} ms {result.meanOffsetMs < 0 ? 'early (rushing)' : 'late (dragging)'}, with a spread of ±{result.spreadMs} ms.</p>
          <p className="small muted">{result.score >= 85 ? 'Excellent, steady time.' : result.score >= 70 ? 'Good. Try it again a little faster, or work on the spread.' : 'Keep at it: count out loud and try a slower tempo.'}</p>
          <div className="row"><button className="btn primary" onClick={save}>Save result</button><button className="btn ghost" onClick={() => setPhase('idle')}>Discard</button></div>
        </div>
      )}
    </section>
  );
}

/** Very simple onset detector on the microphone: a jump in loudness = a strum. */
async function startOnsets(onOnset: (t: number) => void): Promise<{ stop: () => void }> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser does not offer microphone access.');
  const ctx = audio.unlock();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const src = ctx.createMediaStreamSource(stream);
  const an = ctx.createAnalyser();
  an.fftSize = 512;
  src.connect(an);
  const buf = new Float32Array(an.fftSize);
  let avg = 0.002;
  let last = 0;
  let raf = 0;
  const loop = () => {
    an.getFloatTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += v * v;
    const rms = Math.sqrt(sum / buf.length);
    const t = ctx.currentTime - an.fftSize / ctx.sampleRate / 2;
    if (rms > avg * 2.5 && rms > 0.02 && t - last > 0.12) { onOnset(t); last = t; }
    avg = avg * 0.95 + rms * 0.05;
    raf = requestAnimationFrame(loop);
  };
  loop();
  return { stop: () => { cancelAnimationFrame(raf); stream.getTracks().forEach((x) => x.stop()); } };
}

// ── Theory helpers ───────────────────────────────────────────────────────────

const SCALE_STEPS: Record<string, number[]> = {
  major: MODE_SCALES.major,
  minor: MODE_SCALES.minor,
  'harmonic-minor': [0, 2, 3, 5, 7, 8, 11],
  freygish: [0, 1, 4, 5, 7, 8, 10],
  'pentatonic-minor': [0, 3, 5, 7, 10],
};

export function ScaleView({ root, scale, title }: { root: string; scale: keyof typeof SCALE_STEPS; title?: string }) {
  const prefs = usePrefs();
  const r = parseKey(root);
  const rootPc = r ? pc(r.tonic) : 0;
  const pcs = new Set(SCALE_STEPS[scale].map((x) => mod(rootPc + x, 12)));
  const marks: { s: number; f: number; label: string; root: boolean }[] = [];
  for (let s = 0; s < 6; s++) for (let f = 0; f <= 12; f++) {
    const p = mod(STANDARD.strings[s] + f, 12);
    if (pcs.has(p)) marks.push({ s, f, label: noteToString(noteFromPc(p, scale === 'major' ? 'neutral' : 'sharps'), { unicode: prefs.unicode }), root: p === rootPc });
  }
  const names = SCALE_STEPS[scale].map((x) => noteToString(noteFromPc(mod(rootPc + x, 12), 'sharps'), { unicode: prefs.unicode }));
  const playScale = () => {
    const ctx = audio.unlock();
    const base = 40 + mod(rootPc - 4, 12); // from the low E string upward
    [...SCALE_STEPS[scale], 12].forEach((x, i) => audio.note(base + x, ctx.currentTime + 0.05 + i * 0.3, 0.6));
  };
  return (
    <div className="stack">
      <div className="row between"><b>{title ?? `${root} ${scale}`}</b><button className="btn sm" onClick={playScale}><Icon name="volume" />Hear it</button></div>
      <p className="small muted">Notes: {names.join(' ')}. Gold dots are the home note.</p>
      <Fretboard marks={marks} title={`${title ?? root} scale on the fretboard`} />
    </div>
  );
}

export function KeyFamily({ keys }: { keys: string[] }) {
  const prefs = usePrefs();
  const [sel, setSel] = useState(keys[0]);
  const key = parseKey(sel);
  const fam = useMemo(() => (key ? keyFamily(key) : []), [sel]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="stack">
      <div className="chips">{keys.map((k) => <button key={k} className="chip" aria-pressed={k === sel} onClick={() => setSel(k)}>{keyName(k, prefs.unicode)}</button>)}</div>
      <div className="family">
        {fam.map((c) => {
          const v = teachingVoicing(c.symbol);
          const ch = parseChord(c.symbol)!;
          return (
            <button key={c.symbol} className="tchord" onClick={() => v && playChord(v.frets)} title={`Play ${c.symbol}`}>
              <span className="tiny muted">{c.roman}</span>
              {v ? <ChordDiagram voicing={v} name={chordToString(ch, { unicode: prefs.unicode })} chord={ch} leftHanded={prefs.leftHanded} width={78} /> : <b>{c.symbol}</b>}
              {c.extra && <span className="tiny faint">{c.extra}</span>}
            </button>
          );
        })}
      </div>
      <p className="tiny faint">Tap a chord to hear it. In minor keys, the major V chord is shown because Jewish music uses it so often.</p>
    </div>
  );
}

function keyName(k: string, unicode: boolean) {
  const key = parseKey(k);
  return key ? keyToString(key, { unicode }) : k;
}

/** The diatonic chords of a key (triads), plus the major V in minor keys. */
export function keyFamily(key: Key): { symbol: string; roman: string; extra?: string }[] {
  const steps = MODE_SCALES[key.mode as Mode] ?? MODE_SCALES.major;
  const tonic = pc(key.tonic);
  const out: { symbol: string; roman: string; extra?: string }[] = [];
  const pref = key.tonic.acc < 0 || ['F'].includes(key.tonic.letter) ? 'flats' : 'sharps';
  for (let d = 0; d < 7; d++) {
    const root = mod(tonic + steps[d], 12);
    const third = mod(steps[(d + 2) % 7] - steps[d], 12);
    const fifth = mod(steps[(d + 4) % 7] - steps[d], 12);
    const q = third === 4 && fifth === 7 ? '' : third === 3 && fifth === 7 ? 'm' : third === 3 && fifth === 6 ? 'dim' : '';
    if (q === 'dim') continue;
    const sym = noteToString(noteFromPc(root, pref)) + q;
    const chord = parseChord(sym);
    if (!chord) continue;
    out.push({ symbol: sym, roman: romanNumeral(chord, key) });
  }
  if (key.mode === 'minor') {
    const v = noteToString(noteFromPc(mod(tonic + 7, 12), 'sharps'));
    const ch = parseChord(v);
    if (ch && !chordFitsKey(ch, key)) out.push({ symbol: v, roman: 'V', extra: 'major V' });
  }
  return out;
}

export function CapoCalc() {
  const prefs = usePrefs();
  const [shape, setShape] = useState('G');
  const [capo, setCapo] = useState(2);
  const shapes = ['G', 'C', 'D', 'A', 'E', 'Am', 'Em', 'Dm'];
  const fam = parseKey(shape) ? keyFamily(parseKey(shape)!) : [];
  const sounding = (sym: string) => { const c = parseChord(sym); return c ? chordToString(transposeChordSimple(c, capo, 'neutral'), { unicode: prefs.unicode }) : sym; };
  return (
    <div className="panel stack">
      <div className="row">
        <label className="field"><span>Shapes in the key of</span>
          <select value={shape} onChange={(e) => setShape(e.target.value)}>{shapes.map((s) => <option key={s} value={s}>{s}</option>)}</select>
        </label>
        <label className="field"><span>Capo</span>
          <div className="stepper"><button onClick={() => setCapo(Math.max(0, capo - 1))} aria-label="Lower capo">−</button><output className="num">{capo}</output><button onClick={() => setCapo(Math.min(9, capo + 1))} aria-label="Higher capo">+</button></div>
        </label>
      </div>
      <table className="tbl small">
        <thead><tr><th>You play</th>{fam.map((f) => <td key={f.symbol}><b>{f.symbol}</b></td>)}</tr></thead>
        <tbody><tr><th>They hear</th>{fam.map((f) => <td key={f.symbol}>{sounding(f.symbol)}</td>)}</tr></tbody>
      </table>
      <p className="small muted">Key heard: <b>{sounding(shape)}</b>{capo ? ` (capo ${capo})` : ' (no capo)'}.</p>
    </div>
  );
}

export function TransposeDemo({ chords }: { chords: string[] }) {
  const prefs = usePrefs();
  const [n, setN] = useState(2);
  const out = chords.map((c) => { const ch = parseChord(c); return ch ? chordToString(transposeChordSimple(ch, n, n >= 0 ? 'sharps' : 'flats'), { unicode: prefs.unicode }) : c; });
  return (
    <div className="panel stack">
      <div className="row">
        <span className="small">Semitones</span>
        <div className="stepper"><button onClick={() => setN(Math.max(-11, n - 1))} aria-label="Down">−</button><output className="num">{n > 0 ? `+${n}` : n}</output><button onClick={() => setN(Math.min(11, n + 1))} aria-label="Up">+</button></div>
      </div>
      <p className="serif" style={{ fontSize: 20 }}>{chords.join(' – ')} <span className="muted">→</span> <b>{out.join(' – ')}</b></p>
    </div>
  );
}

// ── Lesson steps ─────────────────────────────────────────────────────────────

export function StepView({ step, onQuiz, onCheck }: { step: LessonStep; onQuiz?: (correct: boolean) => void; onCheck?: (allTicked: boolean) => void }) {
  switch (step.kind) {
    case 'text':
      return <div className="prose">{step.title && <h3>{step.title}</h3>}{step.body.map((p) => <p key={p}>{p}</p>)}</div>;
    case 'list': {
      const L = step.ordered ? 'ol' : 'ul';
      return <div className="prose">{step.title && <h3>{step.title}</h3>}<L>{step.items.map((p) => <li key={p}>{p}</li>)}</L></div>;
    }
    case 'tip':
      return <Note tone="gold" icon="star">{step.body}</Note>;
    case 'chord':
      return <ChordTrainer symbol={step.chord} compact />;
    case 'transition':
      return <TransitionDrill chords={step.chords} bpm={step.bpm} beatsPerChord={step.beatsPerChord} />;
    case 'changes':
      return <ChangesTest chords={step.chords} />;
    case 'strum':
      return <StrumDrill patternId={step.pattern} chord={step.chord} />;
    case 'tuner':
      return <Note icon="tune">Open the <Link to="tools">tuner</Link> in a new view, tune all six strings, then come back. {!MIC_OK ? 'In this preview the tuner plays reference notes to match by ear.' : 'It listens through your microphone, or plays reference notes.'}</Note>;
    case 'fretboard':
      return <Fretboard show={step.show} />;
    case 'key-family':
      return <KeyFamily keys={step.keys} />;
    case 'capo':
      return <CapoCalc />;
    case 'transpose':
      return <TransposeDemo chords={step.chords} />;
    case 'scale':
      return <ScaleView root={step.root} scale={step.scale} title={step.title} />;
    case 'quiz':
      return <Quiz q={step.q} options={step.options} answer={step.answer} explain={step.explain} onAnswer={onQuiz} />;
    case 'check':
      return <CheckList items={step.items} onChange={onCheck} />;
    case 'songs':
      return <SongsFor chords={step.chords} note={step.note} />;
    case 'theory': {
      const t = THEORY_BY_ID.get(step.topic);
      return t ? <Note icon="info">Background: <Link to="theory" param={t.id}>{t.title}</Link>, {t.summary.charAt(0).toLowerCase() + t.summary.slice(1)}</Note> : null;
    }
    default:
      return null;
  }
}

export function Quiz({ q, options, answer, explain, onAnswer }: { q: string; options: string[]; answer: number; explain: string; onAnswer?: (correct: boolean) => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const right = pick === answer;
  return (
    <fieldset className="quiz card">
      <legend><b>{q}</b></legend>
      <div className="stack" style={{ gap: 8 }}>
        {options.map((o, i) => (
          <button key={o} className={'btn quiz-opt' + (pick === i ? (right ? ' right' : ' wrong') : '')} aria-pressed={pick === i} disabled={right} onClick={() => { setPick(i); onAnswer?.(i === answer); }}>{o}</button>
        ))}
      </div>
      {pick !== null && <p className={'small ' + (right ? '' : 'danger-ink')} aria-live="polite">{right ? `Correct. ${explain}` : 'Not quite. Have another look and try again.'}</p>}
    </fieldset>
  );
}

function CheckList({ items, onChange }: { items: string[]; onChange?: (all: boolean) => void }) {
  const [on, setOn] = useState<boolean[]>(items.map(() => false));
  return (
    <div className="panel stack" style={{ gap: 8 }}>
      <b className="small">Tick each one only when it’s true</b>
      {items.map((it, i) => (
        <label key={it} className="check"><input type="checkbox" checked={on[i]} onChange={(e) => { const n = on.map((x, k) => (k === i ? e.target.checked : x)); setOn(n); onChange?.(n.every(Boolean)); }} />{it}</label>
      ))}
    </div>
  );
}

function SongsFor({ chords, note }: { chords: string[]; note?: string }) {
  const { state } = useAcademy();
  return <SongSuggestions allowed={chords} note={note} state={state} />;
}

function SongSuggestions({ allowed, note }: { allowed: string[]; note?: string; state: AcademyState }) {
  const { catalog } = useApp();
  const songs = (catalog?.songs ?? []).filter((s) => s.shapes?.length).map((s) => ({ slug: s.slug, title: s.title, shapes: s.shapes!, difficulty: s.difficulty, categories: s.categories }));
  const list = playableSongs(songs, new Set(allowed)).slice(0, 12);
  return (
    <div className="stack">
      {note && <p className="small muted">{note}</p>}
      {list.length === 0 ? <p className="small muted">No songs in the library use only these chords yet.</p> : (
        <ul className="learn-list">
          {list.map((s) => (
            <li key={s.slug}><Link to="learn" param={s.slug} className="row between"><span><b>{s.title}</b><br /><span className="tiny muted">{[...new Set(s.shapes)].join(' · ')}</span></span><span className="chip">Learn</span></Link></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export { chordParam };
