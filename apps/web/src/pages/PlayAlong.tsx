import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { keyToString, beatsPerBar, type TimeSignature, chordSequence } from '@kinor/theory';
import { ChordSheet } from '../components/ChordSheet';
import { ChordDialog } from '../components/SongControls';
import { ErrorNote, Loading, Segmented } from '../components/ui';
import { Icon } from '../components/icons';
import { useSongState, useChordText, ChordStrip } from './Song';
import { setPrefs, usePrefs } from '../lib/prefs';
import { navigate, useDocumentTitle, useRoute } from '../lib/router';
import { useApp } from '../lib/store';
import { audio } from '../lib/audio';

type Mode = 'manual' | 'auto' | 'hands-free';

interface SpeechRec { continuous: boolean; interimResults: boolean; lang: string; start(): void; stop(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }

function getSpeech(): (new () => SpeechRec) | null {
  // The single-file preview runs in a sandboxed frame that refuses the microphone.
  if (__KINOR_MODE__ === 'local') return null;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function PlayPage({ slug }: { slug: string }) {
  const route = useRoute();
  const { lib, songById } = useApp();
  const prefs = usePrefs();
  const { detail, song, arr, arranged: a, update } = useSongState(slug);
  const chordText = useChordText(a);
  useDocumentTitle(song ? `Play: ${song.title}` : undefined);

  const scroller = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [mode, setMode] = useState<Mode>('auto');
  const [progress, setProgress] = useState(0);
  const [chord, setChord] = useState<string | null>(null);
  const [panel, setPanel] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [counting, setCounting] = useState<number | null>(null);
  const [listening, setListening] = useState(false);
  const speedKey = song?.id ?? slug;
  const mult = prefs.scrollSpeed[speedKey] ?? 1;
  const live = useRef({ playing, mult, base: 20 });

  // Songbook context: play through a list.
  const bookId = route.query.get('book');
  const book = bookId ? lib?.library.songbooks.find((b) => b.id === bookId) : undefined;
  const pos = book && song ? book.items.findIndex((i) => i.songId === song.id) : -1;
  const nextSong = book && pos >= 0 ? songById(book.items[pos + 1]?.songId ?? '') : undefined;
  const prevSong = book && pos > 0 ? songById(book.items[pos - 1]?.songId ?? '') : undefined;

  const flash = useCallback((t: string) => {
    setHint(t);
    window.setTimeout(() => setHint((h) => (h === t ? null : h)), 1200);
  }, []);

  // Base speed: spread the sheet over an estimated duration from tempo and chord count.
  const bpm = arr?.bpm ?? 90;
  const est = useMemo(() => {
    if (!a || !arr) return 120;
    const bars = Math.max(8, chordSequence(a.sheet).length);
    return (bars * beatsPerBar((arr.time ?? '4/4') as TimeSignature) * 60) / bpm;
  }, [a, arr, bpm]);

  const computeBase = useCallback(() => {
    const el = scroller.current;
    if (!el) return 20;
    const travel = Math.max(200, el.scrollHeight - el.clientHeight * 0.5);
    return travel / est;
  }, [est]);

  live.current.playing = playing;
  live.current.mult = mult;

  // Auto-scroll loop.
  useEffect(() => {
    if (!playing) return;
    live.current.base = computeBase();
    let last = performance.now();
    let acc = 0;
    let raf = 0;
    const tick = (t: number) => {
      const el = scroller.current;
      if (!el) return;
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      acc += live.current.base * live.current.mult * dt;
      if (acc >= 1) {
        const px = Math.floor(acc);
        el.scrollTop += px;
        acc -= px;
      }
      if (el.scrollTop + el.clientHeight >= el.scrollHeight - 2) {
        setPlaying(false);
        flash('End of song');
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, computeBase, flash]);

  // Progress indicator.
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const on = () => setProgress(el.scrollHeight > el.clientHeight ? el.scrollTop / (el.scrollHeight - el.clientHeight) : 0);
    el.addEventListener('scroll', on, { passive: true });
    on();
    return () => el.removeEventListener('scroll', on);
  }, [a]);

  // Keep the screen awake while playing.
  useEffect(() => {
    if (!playing || !('wakeLock' in navigator)) return;
    let lock: { release(): Promise<void> } | null = null;
    (navigator as unknown as { wakeLock: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock.request('screen').then((l) => { lock = l; }).catch(() => undefined);
    return () => { void lock?.release().catch(() => undefined); };
  }, [playing]);

  const page = useCallback((dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    el.scrollBy({ top: dir * el.clientHeight * 0.7, behavior: 'smooth' });
  }, []);

  const start = useCallback(() => {
    const el = scroller.current;
    const atTop = !el || el.scrollTop < 8;
    if (prefs.countIn && atTop && arr) {
      const beats = beatsPerBar((arr.time ?? '4/4') as TimeSignature);
      const ctx = audio.unlock();
      const spb = 60 / bpm;
      const t0 = ctx.currentTime + 0.1;
      for (let i = 0; i < beats; i++) audio.click(t0 + i * spb, i === 0);
      for (let i = 0; i < beats; i++) window.setTimeout(() => setCounting(beats - i), i * spb * 1000 + 100);
      window.setTimeout(() => { setCounting(null); setPlaying(true); }, beats * spb * 1000 + 100);
    } else {
      setPlaying(true);
    }
  }, [prefs.countIn, arr, bpm]);

  const toggle = useCallback(() => {
    if (counting !== null) return;
    if (live.current.playing) { setPlaying(false); flash('Paused'); } else start();
  }, [counting, flash, start]);

  const setMult = useCallback((m: number) => {
    const v = Math.round(Math.max(0.25, Math.min(3, m)) * 20) / 20;
    setPrefs((p) => ({ scrollSpeed: { ...p.scrollSpeed, [speedKey]: v } }));
  }, [speedKey]);

  // Keyboard and Bluetooth page-turner pedals (they send arrow / page keys).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, select, textarea') || chord) return;
      if (e.key === ' ' || e.key === 'k') { e.preventDefault(); toggle(); }
      else if (['PageDown', 'ArrowDown', 'ArrowRight', 'Enter'].includes(e.key)) { e.preventDefault(); page(1); }
      else if (['PageUp', 'ArrowUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); page(-1); }
      else if (e.key === '+' || e.key === '=') setMult(mult + 0.1);
      else if (e.key === '-') setMult(mult - 0.1);
      else if (e.key === 'Escape') navigate('song', slug);
      else if (e.key === 'Home') scroller.current?.scrollTo({ top: 0 });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, page, setMult, mult, slug, chord]);

  // Voice commands.
  const recRef = useRef<SpeechRec | null>(null);
  const Speech = getSpeech();
  const stopListening = useCallback(() => { recRef.current?.stop(); recRef.current = null; setListening(false); }, []);
  const startListening = useCallback(() => {
    if (!Speech) return;
    const rec = new Speech();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.onresult = (e) => {
      const said = e.results[e.results.length - 1][0].transcript.toLowerCase();
      if (/\b(next|down|forward)\b/.test(said)) { page(1); flash('Next'); }
      else if (/\b(back|previous|up)\b/.test(said)) { page(-1); flash('Back'); }
      else if (/\b(stop|pause|wait)\b/.test(said)) { setPlaying(false); flash('Paused'); }
      else if (/\b(play|start|go|scroll)\b/.test(said)) { setPlaying(true); flash('Scrolling'); }
      else if (/\bfaster\b/.test(said)) { setMult(live.current.mult + 0.2); flash('Faster'); }
      else if (/\bslower\b/.test(said)) { setMult(live.current.mult - 0.2); flash('Slower'); }
      else if (/\b(top|restart|beginning)\b/.test(said)) { scroller.current?.scrollTo({ top: 0 }); flash('Top'); }
    };
    rec.onerror = (e) => { flash(e.error === 'not-allowed' ? 'Microphone permission was refused' : 'Voice control stopped'); stopListening(); };
    rec.onend = () => { if (recRef.current === rec) { try { rec.start(); } catch { stopListening(); } } };
    try {
      rec.start();
      recRef.current = rec;
      setListening(true);
    } catch {
      flash('Voice control is not available here');
    }
  }, [Speech, flash, page, setMult, stopListening]);
  useEffect(() => () => stopListening(), [stopListening]);
  useEffect(() => { if (mode !== 'hands-free') stopListening(); }, [mode, stopListening]);

  if (detail.loading && !detail.data) return <div className="play"><Loading /></div>;
  if (detail.error || !song) return <div className="wrap page"><ErrorNote error={detail.error ?? 'Song not found'} retry={detail.reload} /></div>;
  if (!a || !arr) {
    return (
      <div className="wrap page stack">
        <ErrorNote error="This song has no chord chart to play along with yet." />
        <button className="btn" onClick={() => navigate('song', slug)}>Back to the song</button>
      </div>
    );
  }
  const r = a.result;
  const chordD = chord ? a.display(chord) : undefined;
  const tapZone = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mode !== 'hands-free') return;
    if ((e.target as HTMLElement).closest('button, a, input, select')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    page(e.clientY - rect.top > rect.height / 2 ? 1 : -1);
  };

  return (
    <div className="play" role="dialog" aria-label={`Play along: ${song.title}`}>
      <div className="play-top">
        <button className="icon-btn" onClick={() => navigate('song', slug)} aria-label="Close play-along"><Icon name="left" /></button>
        <div className="ttl">
          <b>{song.title}</b>
          <small>
            Key {keyToString(r.soundingKey, { unicode: prefs.unicode })}
            {r.capo > 0 ? ` · Capo ${r.capo} · ${keyToString(r.shapeKey, { unicode: prefs.unicode })} shapes` : ' · No capo'}
            {a.level !== 'original' ? ` · ${a.level === 'beginner' ? 'Beginner' : 'Intermediate'} chords` : ''}
          </small>
        </div>
        {prevSong && <button className="btn sm" onClick={() => navigate('play', prevSong.slug, { book: bookId! })}><Icon name="left" />Prev</button>}
        {nextSong && <button className="btn sm" onClick={() => navigate('play', nextSong.slug, { book: bookId! })}>Next<Icon name="right" /></button>}
        <button className="icon-btn" aria-expanded={panel} onClick={() => setPanel((p) => !p)} aria-label="Play-along settings"><Icon name="settings" /></button>
      </div>
      <div style={{ position: 'relative', minHeight: 0, display: 'grid', gridTemplateRows: 'auto minmax(0,1fr)' }}>
        <ChordStrip a={a} onPick={setChord} className="play-chords" width={66} />
        <div className="play-progress" style={{ width: `${progress * 100}%` }} aria-hidden="true" />
        <div className="play-scroll" ref={scroller} onClick={tapZone}>
          <ChordSheet sheet={a.sheet} chordText={chordText} onChord={setChord} size={prefs.playSize} />
          <div className="faint small" style={{ textAlign: 'center', marginTop: 24 }}>— End —</div>
        </div>
        {panel && (
          <div className="play-settings card stack" style={{ boxShadow: 'var(--shadow)' }}>
            <div className="ctl">
              <div className="lab">Chords</div>
              <Segmented label="Difficulty" className="gold" value={a.level} onChange={(level) => update({ level })} options={[{ value: 'beginner', label: 'Beginner' }, { value: 'intermediate', label: 'Interm.' }, { value: 'original', label: 'Original' }]} />
            </div>
            <div className="ctl">
              <div className="lab">Key <span>{a.transpose === 0 ? 'original' : `${a.transpose > 0 ? '+' : ''}${a.transpose}`}</span></div>
              <div className="row tight">
                <div className="stepper">
                  <button onClick={() => update({ transpose: ((a.transpose - 1 + 17) % 12) - 5 })} aria-label="Down a semitone">−</button>
                  <output>{keyToString(r.soundingKey, { unicode: prefs.unicode })}</output>
                  <button onClick={() => update({ transpose: ((a.transpose + 1 + 17) % 12) - 5 })} aria-label="Up a semitone">+</button>
                </div>
                <div className="stepper">
                  <button onClick={() => update({ capo: Math.max(0, r.capo - 1) })} aria-label="Capo down">−</button>
                  <output>Capo {r.capo}</output>
                  <button onClick={() => update({ capo: Math.min(12, r.capo + 1) })} aria-label="Capo up">+</button>
                </div>
              </div>
            </div>
            <div className="ctl">
              <div className="lab">Text size <span>{prefs.playSize}px</span></div>
              <input type="range" min={18} max={48} value={prefs.playSize} onChange={(e) => setPrefs({ playSize: Number(e.target.value) })} aria-label="Text size" />
            </div>
            <label className="check"><input type="checkbox" checked={prefs.countIn} onChange={(e) => setPrefs({ countIn: e.target.checked })} />Count in with clicks before scrolling</label>
            <p className="tiny faint">Keys: Space play/pause · ↓ ↑ page · + − speed · Esc close. Bluetooth page-turner pedals work as ↓ and ↑.</p>
          </div>
        )}
      </div>
      <div className="play-bar">
        <Segmented
          label="Scrolling mode"
          value={mode}
          onChange={(m) => { setMode(m); if (m === 'manual') setPlaying(false); if (m === 'hands-free') flash('Tap the bottom half for next, top half for back'); }}
          options={[{ value: 'manual', label: 'Manual' }, { value: 'auto', label: 'Auto-scroll' }, { value: 'hands-free', label: 'Hands-free' }]}
        />
        {mode !== 'manual' && (
          <>
            <button className="go" onClick={toggle} aria-label={playing ? 'Pause scrolling' : 'Start scrolling'} aria-pressed={playing}>
              <Icon name={playing ? 'pause' : 'play'} filled={!playing} />
            </button>
            <div className="speed">
              <button className="icon-btn" onClick={() => setMult(mult - 0.1)} aria-label="Slower"><Icon name="minus" /></button>
              <input type="range" min={0.25} max={3} step={0.05} value={mult} onChange={(e) => setMult(Number(e.target.value))} aria-label="Scroll speed" />
              <button className="icon-btn" onClick={() => setMult(mult + 0.1)} aria-label="Faster"><Icon name="plus" /></button>
              <span className="small num nowrap">{mult.toFixed(2)}×</span>
            </div>
          </>
        )}
        {mode === 'hands-free' && (
          Speech ? (
            <button className={'btn' + (listening ? ' gold' : '')} onClick={() => (listening ? stopListening() : startListening())} aria-pressed={listening}>
              <Icon name="mic" />{listening ? 'Listening: say next, back, stop, faster' : 'Voice commands'}
            </button>
          ) : <span className="small muted">{__KINOR_MODE__ === 'local' ? 'Voice control needs the full app. Tap zones and pedals work.' : "Voice commands aren't supported in this browser. Tap zones and pedals work."}</span>
        )}
        <button className="btn ghost" onClick={() => { scroller.current?.scrollTo({ top: 0, behavior: 'smooth' }); setPlaying(false); }}><Icon name="up" />Top</button>
      </div>
      {hint && <div className="play-hint" role="status">{hint}</div>}
      {counting !== null && <div className="count-in" aria-live="assertive">{counting}</div>}
      {chordD && <ChordDialog d={chordD} capo={r.capo} onClose={() => setChord(null)} />}
    </div>
  );
}
