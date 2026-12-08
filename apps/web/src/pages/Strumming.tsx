import { useMemo, useState } from 'react';
import { STRUM_PATTERNS, chordToString, parseChord, standardVoicing, type StrumPattern } from '@kinor/theory';
import { PageHead } from '../components/Shell';
import { PatternPlayer, PatternStrokes } from '../components/StrumPattern';
import { ChordDiagram } from '../components/ChordDiagram';
import { usePrefs } from '../lib/prefs';
import { useDocumentTitle } from '../lib/router';

const TAGS: { id: StrumPattern['tags'][number] | 'all'; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'beginner', label: 'Beginner' }, { id: 'kumzitz', label: 'Kumzitz' }, { id: 'ballad', label: 'Ballad' },
  { id: 'simcha', label: 'Simcha' }, { id: 'waltz', label: 'Waltz / 3/4' }, { id: 'fingerpicking', label: 'Fingerpicking' }, { id: 'folk', label: 'Folk' },
  { id: 'shabbos', label: 'Shabbos' }, { id: 'pop', label: 'Pop' },
];
const CHORDS = ['G', 'C', 'D', 'Am', 'Em', 'E', 'A', 'Dm'];

export function StrummingPage() {
  const prefs = usePrefs();
  useDocumentTitle('Strumming patterns');
  const [tag, setTag] = useState<(typeof TAGS)[number]['id']>('all');
  const [time, setTime] = useState<'all' | StrumPattern['time']>('all');
  const [sel, setSel] = useState(STRUM_PATTERNS[2].id);
  const [chordSym, setChordSym] = useState('G');
  const pattern = STRUM_PATTERNS.find((p) => p.id === sel)!;
  const [bpm, setBpm] = useState(Math.round((pattern.bpm[0] + pattern.bpm[1]) / 2));
  const chord = parseChord(chordSym)!;
  const voicing = standardVoicing(chord)!;
  const list = useMemo(() => STRUM_PATTERNS.filter((p) => (tag === 'all' || p.tags.includes(tag)) && (time === 'all' || p.time === time)), [tag, time]);

  const choose = (p: StrumPattern) => {
    setSel(p.id);
    setBpm(Math.round((p.bpm[0] + p.bpm[1]) / 2));
  };

  return (
    <div className="wrap page">
      <PageHead title="Strumming patterns" sub="Down and up arrows show the direction of the strum; bold arrows are accented. B is a bass note, numbers are single strings (1 = high E)." />
      <div className="card stack" style={{ marginBottom: 24 }}>
        <div className="row between">
          <div>
            <h2>{pattern.name}</h2>
            <span className="small muted">{pattern.time} · {pattern.tags.join(', ')}</span>
          </div>
          <div className="row tight" role="group" aria-label="Chord to play">
            {CHORDS.map((c) => <button key={c} className="chip" aria-pressed={chordSym === c} onClick={() => setChordSym(c)}>{chordToString(parseChord(c)!, { unicode: prefs.unicode })}</button>)}
            <div style={{ width: 54 }}><ChordDiagram voicing={voicing} chord={chord} leftHanded={prefs.leftHanded} width={54} showFingers={false} /></div>
          </div>
        </div>
        <PatternPlayer pattern={pattern} frets={voicing.frets} bpm={bpm} onBpm={setBpm} />
      </div>

      <div className="row" style={{ marginBottom: 14 }}>
        <div className="chips" role="group" aria-label="Style">
          {TAGS.map((t) => <button key={t.id} className="chip" aria-pressed={tag === t.id} onClick={() => setTag(t.id)}>{t.label}</button>)}
        </div>
        <select aria-label="Time signature" value={time} onChange={(e) => setTime(e.target.value as typeof time)} style={{ width: 'auto' }}>
          <option value="all">Any time</option><option value="4/4">4/4</option><option value="3/4">3/4</option><option value="6/8">6/8</option><option value="2/4">2/4</option>
        </select>
      </div>
      <div className="tiles" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 330px), 1fr))' }}>
        {list.map((p) => (
          <button key={p.id} className="tile" style={{ textAlign: 'left', cursor: 'pointer', borderColor: p.id === sel ? 'var(--gold)' : undefined }} onClick={() => { choose(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <div className="row between"><b>{p.name}</b><span className="badge diff">{p.time}</span></div>
            <small>{p.description}</small>
            <PatternStrokes pattern={p} now={-1} />
          </button>
        ))}
      </div>
    </div>
  );
}
