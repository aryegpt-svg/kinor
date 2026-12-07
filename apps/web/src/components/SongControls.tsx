/** Song tools: Make It Easier, transpose, capo, and the chord detail dialog. */
import { useMemo, useState } from 'react';
import {
  type ArrangementResult, type DisplayChord, type Key, type Level, type RatedVoicing, DIFFICULTY_LABELS, LEVEL_LABELS, ROLE_LABELS,
  chordShapeKey, chordToString, fretsKey, keysForMode, keyDistance, keyToString, pc, voicingRoles,
} from '@kinor/theory';
import { ChordDiagram, Pips } from './ChordDiagram';
import { Dialog, Segmented } from './ui';
import { Icon } from './icons';
import { playChord } from '../lib/audio';
import { setPrefs, usePrefs } from '../lib/prefs';
import { useApp } from '../lib/store';

const k = (key: Key, unicode = true) => keyToString(key, { unicode });

export function LevelControl({ level, result, onChange, compact }: { level: Level; result: ArrangementResult; onChange: (l: Level) => void; compact?: boolean }) {
  const { original, current } = result.stats;
  const subs = [...result.chords.values()].filter((d) => d.substitution);
  return (
    <div className="easier">
      <div className="ctl">
        <div className="lab">Make it easier <span>{LEVEL_LABELS[level]}</span></div>
        <Segmented
          label="Difficulty level"
          className="gold"
          value={level}
          onChange={onChange}
          options={[
            { value: 'beginner', label: 'Beginner', title: 'Open chords only, capo where it helps, no barre chords' },
            { value: 'intermediate', label: 'Intermediate', title: 'Simplify only the hardest chords' },
            { value: 'original', label: 'Original', title: 'Exactly as written' },
          ]}
        />
      </div>
      {!compact && (
        <div className="explain">
          <p><b>{result.summary}</b></p>
          {result.explanation.length > 0 && (
            <ul>{result.explanation.map((e, i) => <li key={i}>{e}</li>)}</ul>
          )}
          {subs.length > 0 && (
            <p className="tiny faint">Changed chords are underlined in the sheet. Tap one to see why.</p>
          )}
          <div className="diffbar" title="Average chord difficulty (1 = very easy, 5 = very hard)">
            <span className="nowrap">Original</span>
            <span className="bar"><i style={{ width: `${(original.avgDifficulty / 5) * 100}%` }} /></span>
            <span className="num nowrap">{original.avgDifficulty.toFixed(1)} · {original.barreChords} barre</span>
          </div>
          {level !== 'original' && (
            <div className="diffbar">
              <span className="nowrap">Now&nbsp;&nbsp;&nbsp;&nbsp;</span>
              <span className="bar"><i style={{ width: `${(current.avgDifficulty / 5) * 100}%` }} /></span>
              <span className="num nowrap">{current.avgDifficulty.toFixed(1)} · {current.barreChords} barre</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function TransposeControl({ result, transpose, onChange }: { result: ArrangementResult; transpose: number; onChange: (t: number) => void }) {
  const prefs = usePrefs();
  const keys = useMemo(() => keysForMode(result.originalKey.mode), [result.originalKey.mode]);
  const signed = (target: Key) => {
    const d = keyDistance(result.originalKey, target);
    return d > 6 ? d - 12 : d;
  };
  // Keep the offset in −5…+6 so "up one" from +6 wraps to −5 (the same key, an octave apart).
  const set = (t: number) => {
    const m = ((t % 12) + 12) % 12;
    onChange(m > 6 ? m - 12 : m);
  };
  return (
    <div className="ctl">
      <div className="lab">Key <span>{transpose === 0 ? 'Original key' : `${transpose > 0 ? '+' : ''}${transpose} semitone${Math.abs(transpose) === 1 ? '' : 's'} from ${k(result.originalKey, prefs.unicode)}`}</span></div>
      <div className="row tight">
        <div className="stepper">
          <button type="button" onClick={() => set(transpose - 1)} aria-label="Transpose down a semitone"><Icon name="minus" width={18} /></button>
          <select
            aria-label="Choose key"
            value={pc(result.soundingKey.tonic)}
            onChange={(e) => {
              const target = keys.find((x) => pc(x.tonic) === Number(e.target.value))!;
              onChange(signed(target));
            }}
          >
            {keys.map((x) => (
              <option key={pc(x.tonic)} value={pc(x.tonic)}>{k(x, prefs.unicode)}{pc(x.tonic) === pc(result.originalKey.tonic) ? ' (original)' : ''}</option>
            ))}
          </select>
          <button type="button" onClick={() => set(transpose + 1)} aria-label="Transpose up a semitone"><Icon name="plus" width={18} /></button>
        </div>
        <button type="button" className="btn sm ghost" onClick={() => onChange(0)} disabled={transpose === 0}><Icon name="reset" />Reset</button>
      </div>
    </div>
  );
}

export function CapoControl({ result, capoSetting, onChange, showOptions = true }: { result: ArrangementResult; capoSetting: number | 'auto'; onChange: (c: number | 'auto') => void; showOptions?: boolean }) {
  const prefs = usePrefs();
  const rec = result.capoOptions.find((o) => o.recommended);
  return (
    <div className="ctl">
      <div className="lab">
        Capo
        <span>{capoSetting === 'auto' ? `Automatic (${result.capo === 0 ? 'none' : 'fret ' + result.capo})` : 'Chosen by you'}</span>
      </div>
      <div className="capo" role="group" aria-label="Capo fret">
        {Array.from({ length: 13 }, (_, i) => (
          <button
            type="button"
            key={i}
            aria-pressed={result.capo === i}
            className={rec?.capo === i ? 'rec' : undefined}
            title={i === 0 ? 'No capo' : `Capo on fret ${i}${rec?.capo === i ? ' (recommended)' : ''}`}
            onClick={() => onChange(i)}
          >{i}</button>
        ))}
      </div>
      <div className="row between">
        <p className="small muted">
          {result.capo === 0
            ? <>Playing in <b>{k(result.soundingKey, prefs.unicode)}</b> without a capo.</>
            : <>Capo {result.capo}: play <b>{k(result.shapeKey, prefs.unicode)}</b> shapes, sounds in <b>{k(result.soundingKey, prefs.unicode)}</b>.</>}
        </p>
        {capoSetting !== 'auto' && <button type="button" className="btn sm ghost" onClick={() => onChange('auto')}>Use automatic</button>}
      </div>
      {result.capo > 0 && (
        <Segmented
          label="Chord names"
          value={prefs.chordView}
          onChange={(v) => setPrefs({ chordView: v })}
          options={[
            { value: 'shapes', label: 'Shapes I play', title: 'Chord names relative to the capo' },
            { value: 'concert', label: 'Concert pitch', title: 'Chord names as they sound (for other instruments)' },
          ]}
        />
      )}
      {showOptions && (
        <div className="capo-opts" aria-label="Capo suggestions">
          {result.capoOptions.map((o) => (
            <button type="button" key={o.capo} className="capo-opt" aria-pressed={result.capo === o.capo} onClick={() => onChange(o.capo)}>
              <b>{o.capo === 0 ? 'No capo' : `Capo ${o.capo}`}</b>
              <span className="sh">{o.shapes.slice(0, 6).map((s) => s).join(' ')}</span>
              <small>{o.label}{o.barreChords ? ` · ${o.barreChords} barre` : ''}</small>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Everything about one chord in the song: diagram, sound, why it changed, alternative voicings. */
export function ChordDialog({ d, capo, onClose }: { d: DisplayChord; capo: number; onClose: () => void }) {
  const prefs = usePrefs();
  const { api, lib, canSave, run, reloadLibrary } = useApp();
  const shapeName = chordToString(d.shape, { unicode: prefs.unicode });
  const soundName = chordToString(d.sounding, { unicode: prefs.unicode });
  const roles = useMemo(() => voicingRoles(d.shape), [d.shape]);
  const key = chordShapeKey(d.shape);
  const pinned = lib?.library.chordPreferences[key];
  const [busy, setBusy] = useState(false);

  const choose = async (v: RatedVoicing | null) => {
    if (!canSave('keep your favourite chord shapes')) return;
    setBusy(true);
    await run(() => api.saveChordPreference(key, v ? fretsKey(v.frets) : null), v ? `Will use this ${shapeName} everywhere` : 'Back to automatic choice');
    await reloadLibrary();
    setBusy(false);
  };

  return (
    <Dialog title={<>{shapeName}{capo > 0 && soundName !== shapeName && <span className="muted small" style={{ fontFamily: 'var(--sans)', fontWeight: 400 }}> · sounds as {soundName} with capo {capo}</span>}</>} onClose={onClose} wide>
      <div className="row" style={{ alignItems: 'flex-start', gap: 20 }}>
        <div style={{ width: 150 }}>
          <ChordDiagram voicing={d.voicing} chord={d.shape} leftHanded={prefs.leftHanded} width={150} />
        </div>
        <div className="stack grow" style={{ flex: '1 1 240px' }}>
          <div className="row tight">
            <button className="btn" onClick={() => playChord(d.voicing.frets, capo, 'strum')}><Icon name="volume" />Strum</button>
            <button className="btn" onClick={() => playChord(d.voicing.frets, capo, 'arpeggio')}><Icon name="note" />Notes</button>
          </div>
          <div className="small">
            <div className="row tight"><Pips value={d.voicing.stars} /> <span>{DIFFICULTY_LABELS[d.voicing.stars]}</span>{d.voicing.barre !== 'none' && <span className="faint">· {d.voicing.barre} barre</span>}</div>
            <div className="muted">Used {d.count} time{d.count === 1 ? '' : 's'} in this song.{d.pinned ? ' Using your saved shape.' : ''}</div>
          </div>
          {d.substitution && (
            <div className="note gold small"><Icon name="wand" /><div><b>Simplified from {chordToString(d.substitution.from, { unicode: prefs.unicode })}.</b> {d.substitution.reason}</div></div>
          )}
        </div>
      </div>
      <div className="stack">
        <div className="row between">
          <h3>Other ways to play {shapeName}</h3>
          {pinned && <button className="btn sm ghost" disabled={busy} onClick={() => choose(null)}><Icon name="reset" />Automatic</button>}
        </div>
        <p className="small muted">Pick one to use it in every song. All shapes contain exactly the notes of {shapeName}.</p>
        <div className="voicings">
          {roles.map(({ role, voicing }) => (
            <button
              key={fretsKey(voicing.frets)}
              type="button"
              className="voicing"
              aria-pressed={fretsKey(voicing.frets) === fretsKey(d.voicing.frets)}
              disabled={busy}
              onClick={() => { playChord(voicing.frets, capo); void choose(voicing); }}
              title={`${ROLE_LABELS[role]} · ${DIFFICULTY_LABELS[voicing.stars]}`}
            >
              <span className="role">{ROLE_LABELS[role]}</span>
              <ChordDiagram voicing={voicing} chord={d.shape} leftHanded={prefs.leftHanded} width={92} />
              <span className="stars"><Pips value={voicing.stars} /></span>
            </button>
          ))}
        </div>
      </div>
    </Dialog>
  );
}
