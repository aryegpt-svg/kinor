import { useEffect, useRef, useState } from 'react';
import { TUNINGS, frequencyToMidi, keyToString, keysForMode, midiToFrequency, mod, noteFromPc, noteToString, pc, type Key } from '@kinor/theory';
import { PageHead } from '../components/Shell';
import { Note, Segmented, Link } from '../components/ui';
import { Icon } from '../components/icons';
import { Scheduler, audio } from '../lib/audio';
import { MicTuner, type PitchReading } from '../lib/tuner';
import { usePrefs } from '../lib/prefs';
import { useDocumentTitle } from '../lib/router';

function midiName(m: number, unicode: boolean) {
  return { name: noteToString(noteFromPc(mod(m, 12), 'sharps'), { unicode }), octave: Math.floor(m / 12) - 1 };
}

function Gauge({ cents }: { cents: number | null }) {
  const c = cents === null ? 0 : Math.max(-50, Math.min(50, cents));
  const angle = (c / 50) * 60;
  const ok = cents !== null && Math.abs(cents) <= 5;
  return (
    <svg className="gauge" viewBox="0 0 300 170" role="img" aria-label={cents === null ? 'No note' : `${Math.round(cents)} cents ${cents > 0 ? 'sharp' : 'flat'}`}>
      <path d="M40 150 A110 110 0 0 1 260 150" fill="none" stroke="var(--line-2)" strokeWidth="10" strokeLinecap="round" />
      <path d="M131 42 A110 110 0 0 1 169 42" fill="none" stroke="var(--gold)" strokeWidth="10" strokeLinecap="round" opacity={ok ? 1 : 0.45} />
      {[-50, -25, 0, 25, 50].map((t) => {
        const a = ((t / 50) * 60 * Math.PI) / 180;
        return <text key={t} x={150 + Math.sin(a) * 132} y={150 - Math.cos(a) * 132 + 4} textAnchor="middle" fontSize="11" fill="var(--ink-3)">{t > 0 ? `+${t}` : t}</text>;
      })}
      <g transform={`rotate(${angle} 150 150)`} style={{ transition: 'transform .12s linear' }}>
        <line x1="150" y1="150" x2="150" y2="50" stroke={cents === null ? 'var(--line-2)' : ok ? 'var(--gold)' : 'var(--ink)'} strokeWidth="3.5" strokeLinecap="round" />
      </g>
      <circle cx="150" cy="150" r="8" fill="var(--ink)" />
    </svg>
  );
}

function Tuner() {
  const prefs = usePrefs();
  const [tuningId, setTuningId] = useState(TUNINGS[0].id);
  const tuning = TUNINGS.find((t) => t.id === tuningId)!;
  const [on, setOn] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [reading, setReading] = useState<PitchReading | null>(null);
  const [ref, setRef] = useState<number | null>(null);
  const tuner = useRef<MicTuner | null>(null);
  const stopTone = useRef<(() => void) | null>(null);

  useEffect(() => () => { tuner.current?.stop(); stopTone.current?.(); }, []);

  const toggle = async () => {
    if (on) { tuner.current?.stop(); setOn(false); setReading(null); return; }
    setErr(null);
    try {
      tuner.current = new MicTuner();
      await tuner.current.start(setReading);
      setOn(true);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setErr(/denied|not allowed|permission/i.test(msg) ? 'Microphone access was refused. Allow the microphone for this site, or tune by ear with the reference notes below.' : `The tuner can't use the microphone here (${msg}). Tune by ear with the reference notes below.`);
    }
  };

  const playRef = (i: number) => {
    stopTone.current?.();
    setRef(i);
    stopTone.current = audio.tone(midiToFrequency(tuning.strings[i]), 3);
    window.setTimeout(() => setRef((r) => (r === i ? null : r)), 3000);
  };

  const midiF = reading ? frequencyToMidi(reading.freq) : null;
  const nearestString = midiF === null ? null : tuning.strings.reduce((best, m, i) => (Math.abs(m - midiF) < Math.abs(tuning.strings[best] - midiF) ? i : best), 0);
  const target = nearestString !== null && Math.abs(tuning.strings[nearestString] - (midiF ?? 0)) < 1.5 ? tuning.strings[nearestString] : midiF !== null ? Math.round(midiF) : null;
  const cents = midiF !== null && target !== null ? (midiF - target) * 100 : null;
  const shown = target !== null ? midiName(target, prefs.unicode) : null;

  return (
    <div className="card stack">
      <div className="row between"><h2>Tuner</h2>
        <select aria-label="Tuning" value={tuningId} onChange={(e) => setTuningId(e.target.value)} style={{ width: 'auto' }}>
          {TUNINGS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      <div className="tuner">
        <div className="note-big" aria-live="polite">{shown ? <>{shown.name}<sup>{shown.octave}</sup></> : <span className="faint">–</span>}</div>
        <Gauge cents={cents} />
        <div className="small muted num" style={{ minHeight: 22 }}>
          {reading && cents !== null ? `${reading.freq.toFixed(1)} Hz · ${Math.abs(cents) <= 5 ? 'In tune' : cents > 0 ? `${Math.round(cents)} cents sharp: loosen` : `${Math.round(-cents)} cents flat: tighten`}` : on ? 'Play one string' : __KINOR_MODE__ === 'local' ? 'Reference notes below' : 'Start the tuner and play a string'}
        </div>
        {__KINOR_MODE__ === 'local' ? (
          <Note>The microphone tuner works in the full Kinor app. This preview can't use the microphone, so tune by ear with the reference notes below.</Note>
        ) : (
          <button className={'btn lg ' + (on ? '' : 'primary')} onClick={toggle} aria-pressed={on}><Icon name="mic" />{on ? 'Stop tuner' : 'Start tuner'}</button>
        )}
        {err && <Note tone="danger">{err}</Note>}
      </div>
      <div className="stack" style={{ justifyItems: 'center' }}>
        <span className="small muted">Reference notes: tap a string to hear it</span>
        <div className="strings">
          {tuning.strings.map((m, i) => {
            const n = midiName(m, prefs.unicode);
            return (
              <button key={i} aria-pressed={ref === i || nearestString === i && on} onClick={() => playRef(i)}>
                {n.name}<small>{6 - i}{i === 0 ? ' low' : i === 5 ? ' high' : ''}</small>
              </button>
            );
          })}
        </div>
        {tuning.uniformShift === null && <p className="tiny faint">Chord diagrams in Kinor assume standard tuning; with this tuning they won't match.</p>}
        {tuning.uniformShift !== null && tuning.uniformShift !== 0 && <p className="tiny faint">Every string is {Math.abs(tuning.uniformShift)} semitone{Math.abs(tuning.uniformShift) > 1 ? 's' : ''} lower: chord shapes stay the same and sound lower.</p>}
      </div>
    </div>
  );
}

function Metronome() {
  const [bpm, setBpm] = useState(90);
  const [beats, setBeats] = useState(4);
  const [sub, setSub] = useState(1);
  const [running, setRunning] = useState(false);
  const [beat, setBeat] = useState(-1);
  const taps = useRef<number[]>([]);
  const live = useRef({ bpm, beats, sub });
  live.current = { bpm, beats, sub };
  const sched = useRef<Scheduler | null>(null);
  useEffect(() => () => sched.current?.stop(), []);

  const toggle = () => {
    if (running) { sched.current?.stop(); setRunning(false); setBeat(-1); return; }
    sched.current = new Scheduler({
      bpm: () => live.current.bpm,
      stepsPerBeat: () => live.current.sub,
      beatsPerBar: () => live.current.beats,
      onStep: (t) => {
        const onBeat = t.step % live.current.sub === 0;
        if (onBeat) audio.click(t.when, t.beat === 0);
        else audio.click(t.when, false);
      },
      onVisual: (t) => { if (t.step % live.current.sub === 0) setBeat(t.beat); },
    });
    sched.current.start();
    setRunning(true);
  };

  const tap = () => {
    const t = performance.now();
    taps.current = [...taps.current.filter((x) => t - x < 3000), t].slice(-6);
    if (taps.current.length >= 2) {
      const gaps = taps.current.slice(1).map((x, i) => x - taps.current[i]);
      const avg = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      setBpm(Math.max(30, Math.min(260, Math.round(60000 / avg))));
    }
  };

  return (
    <div className="card stack">
      <h2>Metronome</h2>
      <div className="stack" style={{ justifyItems: 'center', gap: 16, padding: '8px 0' }}>
        <div className="bpm-big" aria-live="polite">{bpm}<span className="small muted" style={{ fontFamily: 'var(--sans)', fontWeight: 400 }}> BPM</span></div>
        <div className="metro-dots" aria-hidden="true">
          {Array.from({ length: beats }, (_, i) => <i key={i} className={(i === beat ? 'on ' : '') + (i === 0 ? 'first' : '')} />)}
        </div>
        <input type="range" min={30} max={260} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} aria-label="Tempo" style={{ maxWidth: 420 }} />
        <div className="row" style={{ justifyContent: 'center' }}>
          <div className="stepper">
            <button onClick={() => setBpm((b) => Math.max(30, b - 1))} aria-label="Slower">−</button>
            <output className="num">{bpm}</output>
            <button onClick={() => setBpm((b) => Math.min(260, b + 1))} aria-label="Faster">+</button>
          </div>
          <button className="btn" onClick={tap}><Icon name="hand" />Tap tempo</button>
          <button className="btn primary lg" onClick={toggle} aria-pressed={running}><Icon name={running ? 'pause' : 'play'} filled={!running} />{running ? 'Stop' : 'Start'}</button>
        </div>
        <div className="row" style={{ justifyContent: 'center' }}>
          <Segmented label="Beats per bar" value={String(beats)} onChange={(v) => setBeats(Number(v))} options={['2', '3', '4', '6'].map((v) => ({ value: v, label: `${v}` }))} />
          <Segmented label="Subdivision" value={String(sub)} onChange={(v) => setSub(Number(v))} options={[{ value: '1', label: '♩' }, { value: '2', label: '♪♪' }, { value: '3', label: '3' }]} />
        </div>
      </div>
    </div>
  );
}

function CapoCalculator() {
  const prefs = usePrefs();
  const [mode, setMode] = useState<'major' | 'minor'>('major');
  const keys = keysForMode(mode);
  const [sound, setSound] = useState(keys[10]);
  const shapesKeys: Key[] = mode === 'major' ? ['C', 'G', 'D', 'A', 'E'].map((t) => keys.find((k) => noteToString(k.tonic) === t)!) : ['Am', 'Em', 'Dm'].map((t) => keys.find((k) => noteToString(k.tonic) === t[0])!);
  const soundKey = keys.find((k) => pc(k.tonic) === pc(sound.tonic)) ?? keys[0];
  return (
    <div className="card stack">
      <h2>Capo calculator</h2>
      <p className="small muted">Which capo lets you play a song in the key you need with shapes you know?</p>
      <div className="row">
        <Segmented label="Mode" value={mode} onChange={(m) => { setMode(m); }} options={[{ value: 'major', label: 'Major' }, { value: 'minor', label: 'Minor' }]} />
        <label className="row tight">Sounding key
          <select value={pc(soundKey.tonic)} onChange={(e) => setSound(keys.find((k) => pc(k.tonic) === Number(e.target.value))!)} style={{ width: 'auto' }}>
            {keys.map((k) => <option key={pc(k.tonic)} value={pc(k.tonic)}>{keyToString(k, { unicode: prefs.unicode })}</option>)}
          </select>
        </label>
      </div>
      <div className="tbl-wrap">
        <table>
          <thead><tr><th>Play shapes in</th><th>Capo</th></tr></thead>
          <tbody>
            {shapesKeys.map((sk) => {
              const capo = mod(pc(soundKey.tonic) - pc(sk.tonic), 12);
              return (
                <tr key={pc(sk.tonic)}>
                  <td><b>{keyToString(sk, { unicode: prefs.unicode })}</b></td>
                  <td className="num">{capo === 0 ? 'No capo' : capo > 7 ? <span className="muted">Fret {capo} (high)</span> : `Fret ${capo}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="tiny faint">On a song page the capo engine does this for every chord, counting barres and hand movement.</p>
    </div>
  );
}

export function ToolsPage() {
  useDocumentTitle('Tuner & tools');
  return (
    <div className="wrap page">
      <PageHead title="Tuner & tools" sub="Tune up, keep time, and work out a capo." actions={<><Link to="chords" className="btn">Chord dictionary</Link><Link to="strumming" className="btn">Strumming patterns</Link></>} />
      <div className="tiles" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', alignItems: 'start' }}>
        <Tuner />
        <div className="stack lg">
          <Metronome />
          <CapoCalculator />
        </div>
      </div>
    </div>
  );
}
