/** Guitar Academy: chord trainer, chord transition trainer and strumming school. */
import { useState } from 'react';
import {
  ACADEMY_CHORDS, LEVELS, TRANSITION_DRILLS, chordFromParam, chordParam, chordStatus, changesPerMinute, currentLevel, strumBest,
  transitionHistory,
} from '@kinor/core';
import { STRUM_PATTERNS, type StrumPattern } from '@kinor/theory';
import { AcademyPage, ChangesTest, ChordTrainer, StatusPill, StrumDrill, TransitionDrill } from '../components/AcademyKit';
import { Icon } from '../components/icons';
import { Link, Note } from '../components/ui';
import { useAcademy } from '../lib/academy';
import { navigate, useDocumentTitle, useRoute } from '../lib/router';

export function TrainerPage({ param }: { param?: string }) {
  useDocumentTitle('Chord trainer');
  const { state } = useAcademy();
  const sym = param ? chordFromParam(param) : undefined;
  const sel = sym && ACADEMY_CHORDS.some((c) => c.symbol === sym) ? sym : undefined;
  const lvl = Math.min(5, currentLevel(state));
  const first = sel ?? (ACADEMY_CHORDS.find((c) => c.level <= lvl && chordStatus(state, c.symbol).status !== 'mastered')?.symbol ?? 'Em');
  return (
    <AcademyPage>
      <div className="stack" style={{ gap: 6, marginBottom: 16 }}>
        <h1>Chord trainer</h1>
        <p className="muted" style={{ maxWidth: '66ch' }}>Pick a chord, see exactly where each finger goes, hear it, and practise it. A chord moves from Learning to Practising when you drill it, and to Mastered only when it is clean on two different days, fast to change to, and feels confident.</p>
      </div>
      <div className="chord-picker">
        {LEVELS.slice(0, 4).map((L) => {
          const list = ACADEMY_CHORDS.filter((c) => c.level === L.level);
          if (!list.length) return null;
          return (
            <div key={L.level} className="stack" style={{ gap: 6 }}>
              <span className="tiny muted upper">Level {L.level}</span>
              <div className="chips">
                {list.map((c) => {
                  const st = chordStatus(state, c.symbol).status;
                  return (
                    <button key={c.symbol} className={'chip chord-chip ' + st} aria-pressed={c.symbol === first} onClick={() => navigate('trainer', chordParam(c.symbol), undefined, { replace: true })} title={st}>
                      {c.symbol}{st === 'mastered' && <Icon name="check" />}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="row tiny muted" style={{ margin: '8px 0 16px' }}>
        {(['not-started', 'learning', 'practising', 'mastered'] as const).map((s) => <span key={s} className="row tight"><StatusPill status={s} /></span>)}
      </div>
      <ChordTrainer key={first} symbol={first} />
    </AcademyPage>
  );
}

export function TransitionsPage() {
  useDocumentTitle('Chord transition trainer');
  const { state } = useAcademy();
  const route = useRoute();
  const preset = route.query.get('chords')?.split(',').filter((c) => ACADEMY_CHORDS.some((a) => a.symbol === c));
  const lvl = Math.min(5, currentLevel(state));
  const suggested = TRANSITION_DRILLS.filter((d) => d.level <= Math.max(lvl, 2));
  const [chords, setChords] = useState<string[]>(preset && preset.length >= 2 ? preset : suggested[0].chords);
  const [building, setBuilding] = useState<string[] | null>(null);
  const known = ACADEMY_CHORDS.filter((c) => c.level <= Math.max(lvl, 1) + 1);
  return (
    <AcademyPage>
      <div className="stack" style={{ gap: 6, marginBottom: 16 }}>
        <h1>Chord transition trainer</h1>
        <p className="muted" style={{ maxWidth: '66ch' }}>Changing chords on time is the skill that turns chord shapes into songs. Choose two or more chords, follow the count-in and the click, then say how it felt. Kinor sets the next tempo from your answer and tracks your progress.</p>
      </div>
      <div className="trans-layout">
        <aside className="stack">
          <b>Suggested drills</b>
          <ul className="drill-list">
            {suggested.map((d) => {
              const h = transitionHistory(state, d.chords);
              const best = h.length ? Math.max(...h.map((t) => t.bpm)) : 0;
              const on = d.chords.join() === chords.join();
              return (
                <li key={d.chords.join()}>
                  <button className={'drill-btn' + (on ? ' on' : '')} aria-pressed={on} onClick={() => { setChords(d.chords); setBuilding(null); }}>
                    <b>{d.chords.join(' → ')}</b>
                    <span className="tiny muted">{best ? `Best ${best} BPM · ${changesPerMinute(best, h[h.length - 1].beatsPerChord)} changes/min` : d.why}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="panel stack" style={{ gap: 8 }}>
            <b className="small">Build your own</b>
            {building ? (
              <>
                <div className="chips">{known.map((c) => <button key={c.symbol} className="chip" onClick={() => building.length < 4 && setBuilding([...building, c.symbol])}>{c.symbol}</button>)}</div>
                <p className="small">{building.length ? building.join(' → ') : 'Tap chords in order (2 to 4).'}</p>
                <div className="row tight">
                  <button className="btn sm primary" disabled={building.length < 2} onClick={() => { setChords(building); setBuilding(null); }}>Use these</button>
                  <button className="btn sm ghost" onClick={() => setBuilding([])}>Clear</button>
                  <button className="btn sm ghost" onClick={() => setBuilding(null)}>Cancel</button>
                </div>
              </>
            ) : <button className="btn sm" onClick={() => setBuilding([])}><Icon name="plus" />Choose chords</button>}
          </div>
        </aside>
        <div className="stack lg">
          <TransitionDrill key={chords.join()} chords={chords} />
          {chords.length === 2 && <ChangesTest key={'c' + chords.join()} chords={[chords[0], chords[1]]} />}
          {chords.length > 2 && <Note>For a one-minute-changes test, choose a pair of chords.</Note>}
        </div>
      </div>
    </AcademyPage>
  );
}

const GROUPS: { title: string; ids: string[]; note?: string }[] = [
  { title: 'Basics', ids: ['downs', 'downs-eighths', 'folk'] },
  { title: 'Kumzitz, ballad & Shabbos', ids: ['kumzitz', 'ballad', 'shabbos'] },
  { title: 'Pop, simcha & upbeat', ids: ['pop', 'chuck', 'simcha-boom-chick', 'freilach', 'two-step'] },
  { title: '3/4 and 6/8', ids: ['waltz', 'waltz-ups', '68-basic', '68-ballad'] },
  { title: 'Fingerpicking', ids: ['arpeggio-44', 'arpeggio-34', 'arpeggio-68', 'travis'], note: 'B = bass note on the chord’s root string, b = alternate bass, 1–3 = treble strings (1 = high e).' },
];

export function StrumSchoolPage() {
  useDocumentTitle('Strumming school');
  const { state } = useAcademy();
  const [sel, setSel] = useState('downs');
  const pattern = STRUM_PATTERNS.find((p) => p.id === sel) as StrumPattern;
  return (
    <AcademyPage>
      <div className="stack" style={{ gap: 6, marginBottom: 16 }}>
        <h1>Strumming school</h1>
        <p className="muted" style={{ maxWidth: '66ch' }}>Arrows show each stroke: down or up, bold for an accent, faint for a light brush, a dot for a miss (the hand still moves). Play along with the click, start slow, and record a tempo only when it feels steady.</p>
      </div>
      <div className="trans-layout">
        <aside className="stack">
          {GROUPS.map((g) => (
            <div key={g.title} className="stack" style={{ gap: 6 }}>
              <span className="tiny muted upper">{g.title}</span>
              <ul className="drill-list">
                {g.ids.map((id) => {
                  const p = STRUM_PATTERNS.find((x) => x.id === id);
                  if (!p) return null;
                  const best = strumBest(state, id);
                  return (
                    <li key={id}><button className={'drill-btn' + (sel === id ? ' on' : '')} aria-pressed={sel === id} onClick={() => setSel(id)}>
                      <b>{p.name}</b><span className="tiny muted">{p.time}{best ? ` · steady at ${best} BPM` : ''}</span>
                    </button></li>
                  );
                })}
              </ul>
              {g.note && <p className="tiny faint">{g.note}</p>}
            </div>
          ))}
        </aside>
        <div className="stack lg">
          <StrumDrill key={sel} patternId={pattern.id} chord={pattern.tags.includes('fingerpicking') ? 'Am' : 'G'} />
          <Note icon="metronome">Check your timing with the <Link to="assessment" param="rhythm">rhythm test</Link>. See every pattern with audio in <Link to="strumming">Strumming patterns</Link>.</Note>
        </div>
      </div>
    </AcademyPage>
  );
}
