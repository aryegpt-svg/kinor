import { useMemo, useState } from 'react';
import {
  type Chord, DIFFICULTY_LABELS, QUALITIES, ROLE_LABELS, chordNotes, chordShapeKey, chordToString, fretsKey, fretsToString, getQuality,
  noteToString, parseChord, parseNote, standardVoicing, voicingRoles,
} from '@kinor/theory';
import { PageHead } from '../components/Shell';
import { ChordDiagram, Pips } from '../components/ChordDiagram';
import { Note } from '../components/ui';
import { Icon } from '../components/icons';
import { playChord } from '../lib/audio';
import { usePrefs } from '../lib/prefs';
import { useApp } from '../lib/store';
import { useDocumentTitle } from '../lib/router';

const ROOTS = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const GROUPS: { label: string; ids: string[] }[] = [
  { label: 'Triads', ids: ['maj', 'min', 'dim', 'aug', '5'] },
  { label: 'Suspended & added', ids: ['sus2', 'sus4', 'add9', 'madd9', '6', 'm6', '6/9', 'add11'] },
  { label: 'Sevenths', ids: ['7', 'maj7', 'm7', 'm7b5', 'dim7', 'mMaj7', '7sus4', '7sus2'] },
  { label: 'Extended & altered', ids: ['9', 'maj9', 'm9', '9sus4', '11', 'm11', '13', 'maj13', 'm13', '7b9', '7#9', '7b5', '7#5', 'maj7#11'] },
];
const COMMON = ['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'F', 'Bm', 'E7', 'A7', 'D7', 'G7', 'B7', 'C7'];

export function ChordsPage() {
  const prefs = usePrefs();
  const { api, lib, canSave, run, reloadLibrary } = useApp();
  useDocumentTitle('Chord dictionary');
  const [root, setRoot] = useState('A');
  const [quality, setQuality] = useState('min');
  const [bass, setBass] = useState('');
  const [typed, setTyped] = useState('');
  const typedChord = typed.trim() ? parseChord(typed.trim()) : null;

  const chord: Chord | null = useMemo(() => {
    if (typedChord) return typedChord;
    const r = parseNote(root);
    if (!r) return null;
    const b = bass ? parseNote(bass) ?? undefined : undefined;
    return { root: r, quality, ...(b ? { bass: b } : {}) };
  }, [typedChord, root, quality, bass]);

  const roles = useMemo(() => (chord ? voicingRoles(chord) : []), [chord]);
  const name = chord ? chordToString(chord, { unicode: prefs.unicode }) : '';
  const q = chord ? getQuality(chord.quality) : null;
  const pinned = chord ? lib?.library.chordPreferences[chordShapeKey(chord)] : undefined;

  const pin = async (frets: string | null) => {
    if (!chord || !canSave('keep your favourite chord shapes')) return;
    await run(() => api.saveChordPreference(chordShapeKey(chord), frets), frets ? `Songs will use this ${name}` : 'Back to automatic');
    await reloadLibrary();
  };

  return (
    <div className="wrap page">
      <PageHead title="Chord dictionary" sub="Every chord with its notes, several ways to play it, and how hard each one is. Tap a diagram to hear it." />
      <div className="song-grid" style={{ gridTemplateColumns: 'minmax(0, 340px) minmax(0, 1fr)' }}>
        <div className="stack">
          <label className="field"><span>Type a chord</span>
            <input type="text" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="e.g. F#m7, Bb/D, Esus4, C7b9" aria-invalid={!!typed.trim() && !typedChord} />
            {typed.trim() && !typedChord && <small style={{ color: 'var(--danger)' }}>Kinor doesn't recognise that chord name.</small>}
          </label>
          <div className="ctl" aria-disabled={!!typedChord}>
            <div className="lab">Root</div>
            <div className="chips">
              {ROOTS.map((r) => (
                <button key={r} className="chip" aria-pressed={!typedChord && root === r} onClick={() => { setTyped(''); setRoot(r); }}>{noteToString(parseNote(r)!, { unicode: prefs.unicode })}</button>
              ))}
            </div>
          </div>
          {GROUPS.map((g) => (
            <div className="ctl" key={g.label}>
              <div className="lab">{g.label}</div>
              <div className="chips">
                {g.ids.map((id) => {
                  const qd = QUALITIES.find((x) => x.id === id)!;
                  return <button key={id} className="chip" title={qd.name} aria-pressed={!typedChord && quality === id} onClick={() => { setTyped(''); setQuality(id); }}>{qd.symbol || 'maj'}</button>;
                })}
              </div>
            </div>
          ))}
          <label className="field"><span>Bass note (slash chord)</span>
            <select value={bass} onChange={(e) => { setTyped(''); setBass(e.target.value); }}>
              <option value="">None</option>
              {ROOTS.map((r) => <option key={r} value={r}>/{noteToString(parseNote(r)!, { unicode: prefs.unicode })}</option>)}
            </select>
          </label>
        </div>

        <div className="stack lg">
          {chord && q && (
            <>
              <div className="card stack">
                <div className="row between">
                  <div>
                    <h2 style={{ fontSize: 36 }}>{name}</h2>
                    <p className="muted">{noteToString(chord.root, { unicode: prefs.unicode })} {q.name}{chord.bass ? ` over ${noteToString(chord.bass, { unicode: prefs.unicode })} in the bass` : ''}</p>
                  </div>
                  <div className="stack" style={{ gap: 2, textAlign: 'right' }}>
                    <span className="small muted">Notes</span>
                    <b className="nowrap">{chordNotes(chord).map((n) => noteToString(n, { unicode: prefs.unicode })).join(' · ')}{chord.bass ? ` + ${noteToString(chord.bass, { unicode: prefs.unicode })}` : ''}</b>
                    <span className="small faint">{q.degrees.join(' ')}{q.optional.length ? ` (${q.optional.join(', ')} optional)` : ''}</span>
                  </div>
                </div>
                {roles.length === 0 && <Note>No playable voicing found for this chord in standard tuning within reach.</Note>}
              </div>
              <div className="voicings" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
                {roles.map(({ role, voicing }) => {
                  const fk = fretsKey(voicing.frets);
                  return (
                    <div key={fk} className="voicing" aria-pressed={pinned === fk} style={{ cursor: 'default' }}>
                      <span className="role">{ROLE_LABELS[role]}</span>
                      <button className="dgm-btn" onClick={() => playChord(voicing.frets)} aria-label={`Play ${name}, ${fretsToString(voicing.frets)}`} style={{ width: '100%' }}>
                        <ChordDiagram voicing={voicing} chord={chord} leftHanded={prefs.leftHanded} width={128} />
                      </button>
                      <span className="small"><Pips value={voicing.stars} /> {DIFFICULTY_LABELS[voicing.stars]}</span>
                      <span className="tiny faint">{fretsToString(voicing.frets)}{voicing.barre !== 'none' ? ` · ${voicing.barre} barre` : ''}</span>
                      <div className="row tight" style={{ justifyContent: 'center' }}>
                        <button className="btn sm ghost" onClick={() => playChord(voicing.frets, 0, 'arpeggio')} aria-label="Play note by note"><Icon name="note" /></button>
                        <button className="btn sm ghost" onClick={() => void pin(pinned === fk ? null : fk)}>{pinned === fk ? 'My shape ✓' : 'Use in songs'}</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
          <section>
            <div className="sec-head"><h2>Chords every guitarist uses</h2></div>
            <div className="voicings" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))' }}>
              {COMMON.map((s) => {
                const c = parseChord(s)!;
                const v = standardVoicing(c);
                return v ? (
                  <button key={s} className="voicing" onClick={() => { setTyped(s); playChord(v.frets); }}>
                    <ChordDiagram voicing={v} chord={c} name={chordToString(c, { unicode: prefs.unicode })} leftHanded={prefs.leftHanded} width={84} />
                  </button>
                ) : null;
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
