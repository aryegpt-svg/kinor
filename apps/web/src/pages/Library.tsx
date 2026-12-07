import { useMemo, useState } from 'react';
import { STATUS_LABELS, type SongSummary, type SongbookKind, type Submission } from '@kinor/core';
import { PageHead } from '../components/Shell';
import { Dialog, Link, Loading, Note, SongList, timeAgo } from '../components/ui';
import { Icon } from '../components/icons';
import { useApp, useAsync } from '../lib/store';
import { navigate, useDocumentTitle } from '../lib/router';

export const TEMPLATES: { kind: SongbookKind; name: string; description: string; category?: string }[] = [
  { kind: 'shabbos', name: 'Shabbos table', description: 'Zemiros for Friday night and Shabbos day.', category: 'zemiros' },
  { kind: 'kumzitz', name: 'Kumzitz', description: 'Slow, soulful songs for singing together.', category: 'kumzitz' },
  { kind: 'wedding', name: 'Wedding & simcha', description: 'Dancing songs for the chuppah and the simcha.', category: 'simcha' },
  { kind: 'yom-tov', name: 'Yom Tov', description: 'Songs for the festivals.', category: 'yom-tov' },
  { kind: 'setlist', name: 'Setlist', description: 'Songs in the order you will play them.' },
  { kind: 'custom', name: 'My songbook', description: '' },
];

function NewSongbook({ onClose }: { onClose: () => void }) {
  const { api, catalog, run, reloadLibrary } = useApp();
  const [tpl, setTpl] = useState(TEMPLATES[0]);
  const [name, setName] = useState(TEMPLATES[0].name);
  const [seed, setSeed] = useState(true);
  const suggestions = useMemo(() => (tpl.category ? catalog!.songs.filter((s) => s.categories.includes(tpl.category!) && s.arrangementCount > 0) : []), [tpl, catalog]);
  const create = async () => {
    const b = await run(() => api.createSongbook(name.trim() || tpl.name, tpl.kind, tpl.description || undefined));
    if (!b) return;
    if (seed && suggestions.length) {
      await run(() => api.updateSongbook(b.id, { items: suggestions.map((s) => ({ songId: s.id })) }));
    }
    await reloadLibrary();
    onClose();
    navigate('songbook', b.id);
  };
  return (
    <Dialog title="New songbook" onClose={onClose} footer={<><button className="btn ghost" onClick={onClose}>Cancel</button><button className="btn primary" onClick={create}>Create</button></>}>
      <div className="stack">
        <div className="chips" role="radiogroup" aria-label="Template">
          {TEMPLATES.map((t) => (
            <button key={t.kind} role="radio" aria-checked={tpl.kind === t.kind} className="chip" aria-pressed={tpl.kind === t.kind} onClick={() => { setTpl(t); setName(t.name); }}>{t.name}</button>
          ))}
        </div>
        <label className="field"><span>Name</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} /></label>
        {suggestions.length > 0 && (
          <label className="check"><input type="checkbox" checked={seed} onChange={(e) => setSeed(e.target.checked)} />Start with {suggestions.length} {tpl.name.toLowerCase()} song{suggestions.length === 1 ? '' : 's'} that have chords ({suggestions.slice(0, 3).map((s) => s.title).join(', ')}{suggestions.length > 3 ? '…' : ''})</label>
        )}
      </div>
    </Dialog>
  );
}

function OfflineButton({ songs }: { songs: SongSummary[] }) {
  const { api, toast } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  if (api.mode !== 'server' || !('serviceWorker' in navigator) || !navigator.serviceWorker.controller) return null;
  const save = async () => {
    let done = 0;
    for (const s of songs) {
      setBusy(`${done}/${songs.length}`);
      try { await api.song(s.slug); done++; } catch { /* keep going */ }
    }
    setBusy(null);
    toast(`${done} song${done === 1 ? '' : 's'} saved for offline use`);
  };
  return <button className="btn" onClick={save} disabled={!!busy}><Icon name="download" />{busy ? `Saving ${busy}` : 'Save for offline'}</button>;
}

function Submissions() {
  const { api } = useApp();
  const { data, loading, error } = useAsync(() => api.mySubmissions(), [api]);
  if (loading && !data) return <Loading />;
  if (error) return <Note tone="danger">{error.message}</Note>;
  const subs: Submission[] = data ?? [];
  if (!subs.length) return <div className="empty"><p>You haven't sent anything to the community yet.</p><Link to="new" className="btn">Submit an arrangement</Link></div>;
  const TYPE: Record<Submission['type'], string> = { 'new-song': 'New song', arrangement: 'Arrangement', correction: 'Correction', 'easier-version': 'Easier version', request: 'Request' };
  return (
    <div className="tbl-wrap">
      <table>
        <thead><tr><th>What</th><th>Type</th><th>Status</th><th>Sent</th></tr></thead>
        <tbody>
          {subs.map((s) => (
            <tr key={s.id}>
              <td>{s.payload.title ?? s.payload.songId ?? '—'}{s.reviewNote && <div className="small muted">Reviewer: {s.reviewNote}</div>}</td>
              <td>{TYPE[s.type]}</td>
              <td><span className={'badge ' + (s.status === 'pending' ? 'pending' : s.status === 'approved' ? 'community' : '')}>{s.status === 'pending' ? STATUS_LABELS.pending : s.status === 'approved' ? 'Approved' : 'Not accepted'}</span></td>
              <td className="nowrap small muted">{timeAgo(s.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

type Tab = 'favourites' | 'songbooks' | 'recent' | 'mine' | 'submissions';

export function LibraryPage() {
  const { user, userLoaded, lib, songById, api } = useApp();
  useDocumentTitle('My library');
  const [tab, setTab] = useState<Tab>('songbooks');
  const [creating, setCreating] = useState(false);
  if (!userLoaded) return <Loading />;
  if (!user) {
    return (
      <div className="wrap page narrow">
        <PageHead title="My library" sub="Favourites, songbooks for Shabbos and kumzitz, your own arrangements and everything you played recently." />
        <div className="card stack">
          <p>Sign in to keep a library that follows you between devices.</p>
          <div className="row"><Link to="account" className="btn primary">Sign in or create an account</Link></div>
        </div>
      </div>
    );
  }
  if (!lib) return <Loading />;
  const L = lib.library;
  const favs = L.favourites.map(songById).filter((s): s is SongSummary => !!s);
  const recent = L.recent.map((r) => songById(r.songId)).filter((s): s is SongSummary => !!s);
  const allSaved = [...new Map([...favs, ...L.songbooks.flatMap((b) => b.items.map((i) => songById(i.songId)).filter((s): s is SongSummary => !!s))].map((s) => [s.id, s])).values()];
  const tabs: [Tab, string, number?][] = [
    ['songbooks', 'Songbooks', L.songbooks.length], ['favourites', 'Favourites', favs.length], ['recent', 'Recently played', recent.length], ['mine', 'My songs', lib.mySongs.length],
    ...(api.mode === 'server' ? [['submissions', 'My submissions'] as [Tab, string]] : []),
  ];

  return (
    <div className="wrap page">
      <PageHead
        title="My library"
        sub={api.mode === 'local' ? 'Saved on this device.' : `Signed in as ${user.displayName}.`}
        actions={<><OfflineButton songs={allSaved} /><Link to="new" className="btn"><Icon name="plus" />Add a song</Link><button className="btn primary" onClick={() => setCreating(true)}><Icon name="book" />New songbook</button></>}
      />
      <div className="tabs" role="tablist">
        {tabs.map(([id, label, n]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}{n !== undefined ? <span className="faint"> {n}</span> : null}</button>
        ))}
      </div>
      {tab === 'songbooks' && (
        L.songbooks.length ? (
          <div className="tiles">
            {L.songbooks.map((b) => (
              <Link key={b.id} to="songbook" param={b.id} className="tile">
                <b>{b.name}</b>
                <small>{b.items.length} song{b.items.length === 1 ? '' : 's'}{b.isShared ? ' · shared' : ''}</small>
                {b.description && <small className="faint">{b.description}</small>}
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty"><p>Make a songbook for Friday night, a kumzitz or a wedding, and play straight through it.</p><button className="btn primary" onClick={() => setCreating(true)}>Create a songbook</button></div>
        )
      )}
      {tab === 'favourites' && <SongList songs={favs} empty={<><p>Tap the heart on any song to keep it here.</p><Link to="browse" className="btn">Browse songs</Link></>} />}
      {tab === 'recent' && <SongList songs={recent} empty="Songs you open will appear here." extra={(s) => <span className="small faint nowrap">{timeAgo(L.recent.find((r) => r.songId === s.id)!.playedAt)}</span>} />}
      {tab === 'mine' && (
        <>
          <p className="small muted" style={{ marginBottom: 10 }}>Private songs and arrangements only you can see. Upload a chord sheet or type one in.</p>
          <SongList songs={lib.mySongs} empty={<><p>Add your own chord sheets: paste chords-over-lyrics or ChordPro, or upload a text file.</p><Link to="new" className="btn primary">Add a song</Link></>} />
        </>
      )}
      {tab === 'submissions' && <Submissions />}
      {creating && <NewSongbook onClose={() => setCreating(false)} />}
    </div>
  );
}
