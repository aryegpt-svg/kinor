import { useCallback, useEffect, useMemo, useState } from 'react';
import { REPORT_REASONS, songArt, STATUS_DESCRIPTIONS, type Arrangement, type ArrangementStatus, type Report, type SongDetail, type SongSettings } from '@kinor/core';
import { DIFFICULTY_LABELS, chordToString, keyToString, patternsFor, suggestPattern, type TimeSignature } from '@kinor/theory';
import { ChordSheet, type ChordText } from '../components/ChordSheet';
import { ChordDiagram, Pips } from '../components/ChordDiagram';
import { CapoControl, ChordDialog, LevelControl, TransposeControl } from '../components/SongControls';
import { PatternPlayer } from '../components/StrumPattern';
import { Dialog, ErrorNote, Link, Loading, Menu, Note, Segmented, StatusBadge, Stars, keyName } from '../components/ui';
import { Icon } from '../components/icons';
import { Backdrop, Cover, SpotifyListen } from '../components/Covers';
import { useApp, useAsync } from '../lib/store';
import { setPrefs, usePrefs } from '../lib/prefs';
import { navigate, useDocumentTitle } from '../lib/router';
import { useArranged, type Arranged } from '../lib/arrangement';

export function useSongState(slug: string) {
  const app = useApp();
  const { api, user, lib, settingsFor, saveSettings } = app;
  const detail = useAsync(() => api.song(slug), [api, slug, user?.id]);
  const song = detail.data?.song;
  const settings: SongSettings = song ? settingsFor(song.id) : {};
  const arrangements = detail.data?.arrangements ?? [];
  const arr = arrangements.find((a) => a.id === settings.arrangementId) ?? arrangements[0];
  const prefs = usePrefs();
  const own = !!song?.isPrivate && !!user && song.ownerId === user.id;
  const arranged = useArranged(arr, settings, prefs, user, lib?.library.chordPreferences, own);
  const update = useCallback((patch: Partial<SongSettings>) => {
    if (!song) return;
    saveSettings(song.id, { ...settingsFor(song.id), ...patch });
  }, [song, saveSettings, settingsFor]);
  return { detail, song, arr, arrangements, arranged, settings, update };
}

/** Chord text callback for the sheet in the current view. */
export function useChordText(a: Arranged | null) {
  const prefs = usePrefs();
  return useCallback((src: string): ChordText | null => {
    if (!a) return null;
    const d = a.display(src);
    const text = a.label(src);
    if (!d || !text) return null;
    return {
      text,
      substituted: !!d.substitution,
      title: d.substitution ? `${text}: simplified from ${chordToString(d.substitution.from, { unicode: prefs.unicode })}` : undefined,
    };
  }, [a, prefs.unicode]);
}

export function ChordStrip({ a, onPick, className = 'chordstrip', width = 84 }: { a: Arranged; onPick: (src: string) => void; className?: string; width?: number }) {
  const prefs = usePrefs();
  return (
    <div className={className} role="list" aria-label="Chords in this song">
      {a.result.order.map((src) => {
        const d = a.display(src);
        if (!d) return null;
        const shape = chordToString(d.shape, { unicode: prefs.unicode });
        const label = a.label(src)!;
        const sub = d.substitution
          ? `was ${chordToString(d.substitution.from, { unicode: prefs.unicode })}`
          : a.view === 'concert' && a.result.capo > 0 ? `${shape} shape` : '';
        return (
          <button key={src} role="listitem" type="button" className="dgm-btn" onClick={() => onPick(src)} title={`${label}: tap for alternatives and sound`}>
            <ChordDiagram voicing={d.voicing} chord={d.shape} name={label} leftHanded={prefs.leftHanded} width={width} />
            <span className={'sub' + (d.substitution ? ' sw' : '')}>{sub}</span>
          </button>
        );
      })}
    </div>
  );
}

function NoChart({ detail }: { detail: SongDetail }) {
  const { api, user, run, canSave } = useApp();
  const [sent, setSent] = useState(false);
  const s = detail.song;
  const request = async () => {
    if (!canSave('request songs')) return;
    const r = await run(() => api.submit('request', { title: s.title, artistName: detail.artists[0]?.name, songId: s.id }), 'Request added. We count every vote.');
    if (r) setSent(true);
  };
  return (
    <div className="card stack" style={{ maxWidth: 720 }}>
      <h2>No chord chart yet</h2>
      <p className="muted">
        {s.title} is under copyright{detail.artists[0] ? ` (${detail.artists.map((a) => a.name).join(', ')})` : ''}. Kinor doesn't copy chords or lyrics from other sites.
        A chart appears here once we have a licence from the rights holders, or once a community arrangement has been reviewed. Lyrics are only ever shown with permission.
      </p>
      <div className="row">
        {api.mode === 'server' ? (
          <>
            <button className="btn primary" onClick={request} disabled={sent}><Icon name="plus" />{sent ? 'Requested' : 'Request this song'}</button>
            <button className="btn" onClick={() => (user ? navigate('new', undefined, { type: 'arrangement', song: s.slug }) : canSave('submit arrangements'))}><Icon name="upload" />Submit an arrangement</button>
          </>
        ) : (
          <Note>Requests and submissions go to the Kinor server's review queue, which this device-only preview doesn't have. You can still add your own private chart for personal use from <Link to="new">Add a song</Link>.</Note>
        )}
      </div>
      {s.rights.basis && <p className="tiny faint">Rights: {s.rights.basis}</p>}
    </div>
  );
}

function AddToSongbook({ songId, arrangementId, onClose }: { songId: string; arrangementId?: string; onClose: () => void }) {
  const { api, lib, run, reloadLibrary, toast } = useApp();
  const [name, setName] = useState('');
  const books = lib?.library.songbooks ?? [];
  const add = async (id: string) => {
    const b = await run(() => api.addToSongbook(id, songId, arrangementId));
    if (b) { toast(`Added to ${b.name}`); await reloadLibrary(); onClose(); }
  };
  const create = async () => {
    if (!name.trim()) return;
    const b = await run(() => api.createSongbook(name.trim(), 'custom'));
    if (b) await add(b.id);
  };
  return (
    <Dialog title="Add to a songbook" onClose={onClose}>
      {books.length > 0 ? (
        <div className="stack">
          {books.map((b) => {
            const has = b.items.some((i) => i.songId === songId);
            return (
              <button key={b.id} className="btn" style={{ justifyContent: 'space-between' }} disabled={has} onClick={() => add(b.id)}>
                <span>{b.name}</span><span className="small muted">{has ? 'Already in it' : `${b.items.length} songs`}</span>
              </button>
            );
          })}
        </div>
      ) : <p className="muted">You don't have a songbook yet.</p>}
      <form className="row" onSubmit={(e) => { e.preventDefault(); void create(); }}>
        <input type="text" placeholder="New songbook, e.g. Friday night" value={name} onChange={(e) => setName(e.target.value)} aria-label="New songbook name" style={{ flex: '1 1 200px' }} />
        <button className="btn primary" disabled={!name.trim()}>Create and add</button>
      </form>
    </Dialog>
  );
}

function ReportDialog({ arr, onClose }: { arr: Arrangement; onClose: () => void }) {
  const { api, run } = useApp();
  const [reason, setReason] = useState<Report['reason']>('wrong-chord');
  const [details, setDetails] = useState('');
  const send = async () => {
    const r = await run(() => api.report(arr.id, reason, details), 'Thanks. A reviewer will look at it.');
    if (r) onClose();
  };
  return (
    <Dialog title="Report a problem" onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={send}>Send report</button></>}>
      <div className="stack">
        {(Object.keys(REPORT_REASONS) as Report['reason'][]).map((r) => (
          <label key={r} className="check"><input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} />{REPORT_REASONS[r]}</label>
        ))}
        <label className="field"><span>Details</span><textarea value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Which line or chord, and what it should be" /></label>
        <p className="small muted">To fix it yourself, use “Suggest a correction”: a reviewer checks it before it goes live.</p>
      </div>
    </Dialog>
  );
}

function ArrangementCard({ detail, arr, onPick }: { detail: SongDetail; arr: Arrangement; onPick: (id: string) => void }) {
  const { api, user, run, canSave } = useApp();
  const [mine, setMine] = useState(0);
  const [status, setStatus] = useState(arr.status);
  const reviewer = user?.role === 'reviewer' || user?.role === 'admin';
  useEffect(() => setStatus(arr.status), [arr]);
  const rate = async (n: number) => {
    if (!canSave('rate arrangements')) return;
    const ok = await run(() => api.rate(arr.id, n), 'Thanks for rating');
    if (ok !== undefined) setMine(n);
  };
  return (
    <div className="card stack">
      <div className="row between"><h3>Arrangement</h3><StatusBadge status={status} /></div>
      {detail.arrangements.length > 1 && (
        <div className="stack" style={{ gap: 6 }} role="radiogroup" aria-label="Choose arrangement">
          {detail.arrangements.map((a) => (
            <label key={a.id} className="check">
              <input type="radio" name="arr" checked={a.id === arr.id} onChange={() => onPick(a.id)} />
              <span>{a.name} <span className="small muted">· {keyName(a.key)}{a.capo ? `, capo ${a.capo}` : ''} · {a.status === 'verified' ? 'Verified' : a.status === 'community' ? 'Community' : a.status === 'pending' ? 'Awaiting review' : 'Unverified'}</span></span>
            </label>
          ))}
        </div>
      )}
      <p className="small muted">{STATUS_DESCRIPTIONS[status]}</p>
      <p className="small">By {arr.source.credit}{arr.source.note ? <span className="muted"> · {arr.source.note}</span> : null}</p>
      {detail.song.rights.basis && <p className="tiny faint">Rights: {detail.song.rights.basis}</p>}
      {api.mode === 'server' && arr.status !== 'pending' && (
        <div className="row between">
          <Stars value={arr.rating?.average ?? 0} count={arr.rating?.count ?? 0} />
          <div className="row tight" role="group" aria-label="Your rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} className="icon-btn" style={{ width: 30, height: 30, color: n <= mine ? 'var(--gold)' : undefined }} onClick={() => rate(n)} aria-label={`Rate ${n} star${n > 1 ? 's' : ''}`}>
                <Icon name="star" filled={n <= mine} width={16} />
              </button>
            ))}
          </div>
        </div>
      )}
      {reviewer && (
        <label className="field"><span>Status (reviewers)</span>
          <select value={status} onChange={async (e) => {
            const v = e.target.value as ArrangementStatus;
            const ok = await run(() => api.setArrangementStatus(arr.id, v), 'Status updated');
            if (ok !== undefined) setStatus(v);
          }}>
            <option value="verified">Verified</option><option value="community">Community submitted</option><option value="unverified">Unverified</option><option value="pending">Hidden from the public (awaiting review)</option>
          </select>
        </label>
      )}
    </div>
  );
}

function StrumCard({ a, arr, categories }: { a: Arranged; arr: Arrangement; categories: string[] }) {
  const time = (arr.time ?? '4/4') as TimeSignature;
  const suggested = useMemo(() => suggestPattern(time, arr.bpm, categories), [time, arr.bpm, categories]);
  const options = patternsFor(time);
  const [pid, setPid] = useState(suggested.id);
  const [bpm, setBpm] = useState(arr.bpm ?? Math.round((suggested.bpm[0] + suggested.bpm[1]) / 2));
  const pattern = options.find((p) => p.id === pid) ?? suggested;
  const first = a.display(a.result.order[0]);
  if (!first) return null;
  return (
    <div className="card stack">
      <div className="row between"><h3>Strumming</h3><span className="small muted">{[arr.time, arr.bpm && `${arr.bpm} BPM`].filter(Boolean).join(' · ')}</span></div>
      <select aria-label="Strumming pattern" value={pattern.id} onChange={(e) => setPid(e.target.value)}>
        {options.map((p) => <option key={p.id} value={p.id}>{p.name}{p.id === suggested.id ? ' (suggested)' : ''}</option>)}
      </select>
      <PatternPlayer pattern={pattern} frets={first.voicing.frets} capo={a.result.capo} bpm={bpm} onBpm={setBpm} />
      <p className="tiny faint">Plays on {a.label(a.result.order[0])}. The pattern is a suggestion for this style, not a transcription of a recording.</p>
    </div>
  );
}

export function SongPage({ slug }: { slug: string }) {
  const app = useApp();
  const { api, user, isFavourite, toggleFavourite, canSave, toast, reloadLibrary } = app;
  const prefs = usePrefs();
  const { detail, song, arr, arranged: a, update } = useSongState(slug);
  const chordText = useChordText(a);
  const [chord, setChord] = useState<string | null>(null);
  const [view, setView] = useState<'sheet' | 'diagrams'>('sheet');
  const [dialog, setDialog] = useState<'songbook' | 'report' | 'keycapo' | null>(null);
  useDocumentTitle(song?.title);

  useEffect(() => {
    if (song && user && arr) void api.recordPlay(song.id, arr.id).then(() => reloadLibrary()).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song?.id, user?.id]);

  if (detail.loading && !detail.data) return <Loading label="Loading song" />;
  if (detail.error || !detail.data || !song) return <div className="wrap page"><ErrorNote error={detail.error ?? 'Song not found'} retry={detail.reload} /></div>;
  const d = detail.data;
  const fav = isFavourite(song.id);
  const r = a?.result;
  const chordD = chord && a ? a.display(chord) : undefined;

  const copyChords = async () => {
    if (!a || !arr) return;
    const text = arr.chordpro.replace(/\[([^\]]+)\]/g, (m, s: string) => {
      const d = a.display(s.trim());
      return d ? `[${chordToString(a.view === 'shapes' ? d.shape : d.sounding)}]` : m;
    });
    // Chord names in the copy follow the current view (shapes with a capo, or concert pitch).
    const meta = `{title: ${song.title}}\n{key: ${keyToString(r!.soundingKey)}}\n${r!.capo ? `{capo: ${r!.capo}}\n` : ''}`;
    const body = arr.lyricsAuthorised ? text : text.replace(/\][^[\n]+/g, '] ');
    try {
      await navigator.clipboard.writeText(meta + body);
      toast('Copied as ChordPro');
    } catch {
      toast('Copying was blocked by the browser');
    }
  };

  return (
    <div className="wrap">
      <header className="song-head with-cover">
        <Backdrop src={songArt(song.slug)?.image} />
        <Cover song={{ ...song, artists: d.artists }} large className="song-cover" />
        <div className="song-head-main">
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div className="stack" style={{ gap: 4 }}>
            <h1>{song.title}</h1>
            {song.titleHebrew && <div className="he-title he" dir="rtl">{song.titleHebrew}</div>}
            <div className="by">
              {d.artists.length ? d.artists.map((x, i) => <span key={x.id}>{i > 0 && ', '}{x.slug === 'local' ? x.name : <Link to="artist" param={x.slug}>{x.name}</Link>}</span>) : 'Unknown artist'}
              {song.composer && <span className="muted"> · music {song.composer}</span>}
              {song.lyricist && <span className="muted"> · words {song.lyricist}</span>}
              {song.album && <span className="muted"> · {song.album}</span>}
              {song.year && <span className="muted"> · {song.year}</span>}
            </div>
          </div>
          <div className="row tight no-print">
            <button className={'icon-btn' + (fav ? ' on' : '')} onClick={() => toggleFavourite(song.id)} aria-pressed={fav} aria-label={fav ? 'Remove from favourites' : 'Add to favourites'} title="Favourite"><Icon name="heart" filled={fav} /></button>
            <button className="icon-btn" onClick={() => canSave('build songbooks') && setDialog('songbook')} aria-label="Add to songbook" title="Add to songbook"><Icon name="book" /></button>
            {song.isPrivate && song.ownerId && <Link to="edit" param={song.slug} className="icon-btn" aria-label="Edit my song" title="Edit"><Icon name="edit" /></Link>}
          </div>
        </div>
        {song.description && <p className="muted" style={{ maxWidth: '70ch' }}>{song.description}</p>}
        <div className="chips">
          {song.categories.map((c) => {
            const cat = app.catalog!.categories.find((x) => x.slug === c);
            return cat ? <Link key={c} to="category" param={c} className="chip">{cat.name}</Link> : null;
          })}
        </div>
        <SpotifyListen slug={song.slug} />
        </div>
      </header>

      {!arr || !a || !r ? (
        <div className="page" style={{ paddingTop: 8 }}>
          {arr && !a ? <ErrorNote error="This arrangement has no chords we can read." /> : <NoChart detail={d} />}
        </div>
      ) : (
        <>
          <div className="facts" aria-label="Song facts">
            <div className="fact"><small>Key</small><b className="chordy">{keyToString(r.soundingKey, { unicode: prefs.unicode })}</b></div>
            <div className="fact"><small>Capo</small><b>{r.capo === 0 ? 'None' : `Fret ${r.capo}`}</b></div>
            {r.capo > 0 && <div className="fact"><small>Shapes</small><b className="chordy">{keyToString(r.shapeKey, { unicode: prefs.unicode })}</b></div>}
            {arr.bpm && <div className="fact"><small>Tempo</small><b>{arr.bpm} BPM</b></div>}
            {arr.time && <div className="fact"><small>Time</small><b>{arr.time}</b></div>}
            <div className="fact"><small>Difficulty</small><b>{r.stats.current.rating}</b></div>
            <div className="fact"><small>Chords</small><b>{r.order.length}</b></div>
            <div className="fact" style={{ alignSelf: 'center' }}><StatusBadge status={arr.status} /></div>
          </div>

          {d.arrangements.length > 1 && (
            <div className="row versions no-print" role="group" aria-label="Versions">
              <span className="small muted">Versions</span>
              <div className="chips">
                {d.arrangements.map((x) => (
                  <button key={x.id} type="button" className="chip" aria-pressed={x.id === arr.id} onClick={() => update({ arrangementId: x.id })}>
                    {x.name} <span className="muted">· {keyName(x.key)}{x.capo ? `, capo ${x.capo}` : ''}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="toolbar no-print">
            <div className="row">
              <Link to="play" param={song.slug} className="btn primary"><Icon name="play" filled />Play along</Link>
              <Link to="learn" param={song.slug} className="btn gold"><Icon name="cap" />Learn this song</Link>
              <span className="narrow-only">
                <Segmented label="Make it easier" className="gold" value={a.level} onChange={(level) => update({ level })} options={[{ value: 'beginner', label: 'Beginner' }, { value: 'intermediate', label: 'Interm.' }, { value: 'original', label: 'Original' }]} />
              </span>
              <button className="btn narrow-only" onClick={() => setDialog('keycapo')}><Icon name="capo" />{keyToString(r.soundingKey, { unicode: prefs.unicode })}{r.capo ? ` · capo ${r.capo}` : ''}</button>
              <Segmented label="View" value={view} onChange={setView} options={[{ value: 'sheet', label: 'Sheet' }, { value: 'diagrams', label: 'Diagrams' }]} />
              <div className="stepper wide-only" aria-label="Text size">
                <button onClick={() => setPrefs({ sheetSize: Math.max(13, prefs.sheetSize - 2) })} aria-label="Smaller text">A−</button>
                <button onClick={() => setPrefs({ sheetSize: Math.min(34, prefs.sheetSize + 2) })} aria-label="Larger text">A+</button>
              </div>
              <span className="grow" />
              <Menu
                label="More"
                items={[
                  { label: 'Larger text', icon: 'plus', onClick: () => setPrefs({ sheetSize: Math.min(34, prefs.sheetSize + 2) }) },
                  { label: 'Smaller text', icon: 'minus', onClick: () => setPrefs({ sheetSize: Math.max(13, prefs.sheetSize - 2) }) },
                  api.mode === 'server' && { label: 'Suggest a correction', icon: 'edit', onClick: () => (user ? navigate('new', undefined, { type: 'correction', song: song.slug, arr: arr.id }) : canSave('suggest corrections')) },
                  api.mode === 'server' && { label: 'Submit an easier version', icon: 'wand', onClick: () => (user ? navigate('new', undefined, { type: 'easier-version', song: song.slug, arr: arr.id }) : canSave('submit versions')) },
                  api.mode === 'server' && { label: 'Report a problem', icon: 'flag', onClick: () => setDialog('report') },
                  { label: 'Copy as ChordPro', icon: 'copy', onClick: () => void copyChords() },
                  api.mode === 'server' && { label: 'Print', icon: 'printer', onClick: () => window.print() },
                ]}
              />
            </div>
          </div>

          <div className="song-grid page" style={{ paddingTop: 0 }}>
            <div className="stack lg">
              <ChordStrip a={a} onPick={setChord} />
              {!a.hasLyrics && (
                <Note>{arr.lyricsAuthorised ? 'This chart has chords only.' : 'Lyrics are not shown because we don’t have permission to display them. The chords are shown in order, line by line.'}</Note>
              )}
              {view === 'sheet' ? (
                <ChordSheet sheet={a.sheet} chordText={chordText} onChord={setChord} size={prefs.sheetSize} columns={prefs.twoColumns} />
              ) : (
                <div className="voicings" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
                  {r.order.map((src) => {
                    const dc = a.display(src);
                    if (!dc) return null;
                    return (
                      <button key={src} className="voicing" onClick={() => setChord(src)}>
                        <ChordDiagram voicing={dc.voicing} chord={dc.shape} name={a.label(src)} leftHanded={prefs.leftHanded} width={130} />
                        <span className="small"><Pips value={dc.voicing.stars} /> {DIFFICULTY_LABELS[dc.voicing.stars]}</span>
                        <span className="tiny faint">{dc.count}× in song{dc.substitution ? ` · was ${chordToString(dc.substitution.from, { unicode: prefs.unicode })}` : ''}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              {arr.lyricsAuthorised && a.hasLyrics && (
                <p className="tiny faint">{song.rights.lyrics === 'unknown' ? 'Lyrics: ' : 'Lyrics shown with permission: '}{song.rights.basis}</p>
              )}
            </div>
            <aside className="rail no-print" aria-label="Song tools">
              <div className="card"><LevelControl level={a.level} result={r} onChange={(level) => update({ level })} /></div>
              <div className="card wide-only"><TransposeControl result={r} transpose={a.transpose} onChange={(transpose) => update({ transpose })} /></div>
              <div className="card wide-only"><CapoControl result={r} capoSetting={a.capoSetting} onChange={(capo) => update({ capo })} /></div>
              <StrumCard a={a} arr={arr} categories={song.categories} />
              <ArrangementCard detail={d} arr={arr} onPick={(arrangementId) => update({ arrangementId })} />
            </aside>
          </div>
        </>
      )}
      {chordD && <ChordDialog d={chordD} capo={r!.capo} onClose={() => setChord(null)} />}
      {dialog === 'songbook' && <AddToSongbook songId={song.id} arrangementId={arr?.id} onClose={() => setDialog(null)} />}
      {dialog === 'report' && arr && <ReportDialog arr={arr} onClose={() => setDialog(null)} />}
      {dialog === 'keycapo' && a && r && (
        <Dialog title="Key & capo" onClose={() => setDialog(null)} footer={<button className="btn primary" onClick={() => setDialog(null)}>Done</button>}>
          <TransposeControl result={r} transpose={a.transpose} onChange={(transpose) => update({ transpose })} />
          <CapoControl result={r} capoSetting={a.capoSetting} onChange={(capo) => update({ capo })} />
        </Dialog>
      )}
    </div>
  );
}
