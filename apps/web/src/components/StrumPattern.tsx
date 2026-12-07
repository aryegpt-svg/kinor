/** Strumming pattern: arrows with counts, and playback with a chosen chord and tempo. */
import { useEffect, useRef, useState } from 'react';
import { type Frets, type StrumPattern, beatsPerBar, countLabels, parsePatternToken, type TimeSignature } from '@kinor/theory';
import { Icon } from './icons';
import { Scheduler, audio, playPatternStep } from '../lib/audio';

function Glyph({ token }: { token: string }) {
  const s = parsePatternToken(token);
  const stroke = 'currentColor';
  switch (s.kind) {
    case 'down':
      return <svg viewBox="0 0 26 34" aria-label={s.light ? 'light down-strum' : 'down-strum'}><path d="M13 3v26m-8-8 8 8 8-8" fill="none" stroke={stroke} strokeWidth={s.accent ? 3.4 : 2.4} strokeLinecap="round" strokeLinejoin="round" /></svg>;
    case 'up':
      return <svg viewBox="0 0 26 34" aria-label={s.light ? 'light up-strum' : 'up-strum'}><path d="M13 31V5m-8 8 8-8 8 8" fill="none" stroke={stroke} strokeWidth={s.accent ? 3.4 : 2.2} strokeLinecap="round" strokeLinejoin="round" /></svg>;
    case 'mute':
      return <svg viewBox="0 0 26 34" aria-label="muted chuck"><path d="M6 10l14 14M20 10 6 24" stroke={stroke} strokeWidth={2.6} strokeLinecap="round" /></svg>;
    case 'bass':
      return <svg viewBox="0 0 26 34" aria-label={s.target === 'alt' ? 'alternate bass note' : 'bass note'}><circle cx="13" cy="17" r="9" fill="none" stroke={stroke} strokeWidth={2.2} /><text x="13" y="21.5" textAnchor="middle" fontSize="12" fontWeight="700" fill={stroke}>{s.target === 'alt' ? 'b' : 'B'}</text></svg>;
    case 'string':
      return <svg viewBox="0 0 26 34" aria-label={`pluck string ${s.target}`}><circle cx="13" cy="17" r="9" fill="currentColor" opacity=".12" /><text x="13" y="21.5" textAnchor="middle" fontSize="13" fontWeight="700" fill={stroke}>{String(s.target)}</text></svg>;
    default:
      return <svg viewBox="0 0 26 34" aria-label="rest"><circle cx="13" cy="17" r="2.4" fill={stroke} /></svg>;
  }
}

export function PatternStrokes({ pattern, now }: { pattern: StrumPattern; now: number }) {
  const counts = countLabels(pattern);
  return (
    <div className="strokes" role="list" aria-label={`${pattern.name}: ${pattern.tokens.join(' ')}`}>
      {pattern.tokens.map((t, i) => {
        const st = parsePatternToken(t);
        return (
          <div role="listitem" key={i} className={['stroke', i % pattern.subdivision === 0 ? 'beat' : '', i === now ? 'now' : '', st.accent ? 'acc' : '', st.light ? 'light' : '', st.kind === 'rest' ? 'rest' : ''].join(' ')}>
            <Glyph token={t} />
            <span className="cnt">{counts[i]}</span>
          </div>
        );
      })}
    </div>
  );
}

export function PatternPlayer({ pattern, frets, capo = 0, bpm, onBpm, click: clickDefault = true }: {
  pattern: StrumPattern; frets: Frets; capo?: number; bpm: number; onBpm?: (b: number) => void; click?: boolean;
}) {
  const [playing, setPlaying] = useState(false);
  const [now, setNow] = useState(-1);
  const [click, setClick] = useState(clickDefault);
  const live = useRef({ pattern, frets, capo, bpm, click });
  live.current = { pattern, frets, capo, bpm, click };
  const sched = useRef<Scheduler | null>(null);

  useEffect(() => () => sched.current?.stop(), []);
  useEffect(() => { if (playing) { sched.current?.stop(); sched.current?.start(); } }, [pattern.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = () => {
    if (playing) {
      sched.current?.stop();
      setPlaying(false);
      setNow(-1);
      return;
    }
    audio.unlock();
    sched.current = new Scheduler({
      bpm: () => live.current.bpm,
      stepsPerBeat: () => live.current.pattern.subdivision,
      beatsPerBar: () => Math.max(1, Math.round(live.current.pattern.tokens.length / live.current.pattern.subdivision)),
      onStep: (t) => {
        const p = live.current;
        playPatternStep(p.pattern, t.step % p.pattern.tokens.length, p.frets, p.capo, t.when);
        if (p.click && t.step % p.pattern.subdivision === 0) audio.click(t.when, t.beat === 0);
      },
      onVisual: (t) => setNow(t.step % live.current.pattern.tokens.length),
    });
    sched.current.start();
    setPlaying(true);
  };

  const [lo, hi] = pattern.bpm;
  return (
    <div className="pattern">
      <PatternStrokes pattern={pattern} now={now} />
      <div className="row">
        <button className="btn primary" onClick={toggle} aria-pressed={playing}>
          <Icon name={playing ? 'pause' : 'play'} filled={!playing} />{playing ? 'Stop' : 'Play'}
        </button>
        {onBpm && (
          <label className="row tight grow" style={{ minWidth: 200 }}>
            <span className="small nowrap num">{bpm} BPM</span>
            <input type="range" min={Math.min(40, lo)} max={Math.max(200, hi)} value={bpm} onChange={(e) => onBpm(Number(e.target.value))} aria-label="Tempo" />
          </label>
        )}
        <label className="check small"><input type="checkbox" checked={click} onChange={(e) => setClick(e.target.checked)} />Click</label>
      </div>
      <p className="small muted">{pattern.description} <span className="faint">Suits {lo}–{hi} BPM{pattern.time === '6/8' ? ' (eighth notes)' : ''}.</span></p>
    </div>
  );
}

export function beatsFor(time: string | undefined): number {
  return beatsPerBar(((time as TimeSignature) ?? '4/4'));
}
