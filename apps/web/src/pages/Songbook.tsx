import { useMemo, useState } from 'react';
import type { SongSummary, Songbook, SongbookKind } from '@kinor/core';
import { PageHead } from '../components/Shell';
import { Dialog, ErrorNote, Link, Loading, Note, SongLink, SongList } from '../components/ui';
import { Icon } from '../components/icons';
import { useApp, useAsync } from '../lib/store';
import { hashMode, href, navigate, useDocumentTitle } from '../lib/router';
import { TEMPLATES } from './Library';

function AddSongs({ book, onClose }: { book: Songbook; onClose: () => void }) {
  const { api, index, run, reloadLibrary, lib } = useApp();
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<string[]>([]);
  const hits = useMemo(() => (index ? index.search(q, { playableOnly: true }, 30).map((h) => h.song) : []), [index, q]);
  const pool = q.trim() ? hits : [...(lib?.mySongs ?? []), ...(hits.length ? hits : [])];
  const has = (id: string) => book.items.some((i) => i.songId === id) || added.includes(id);
  const add = async (s: SongSummary) => {
    const ok = await run(() => api.addToSongbook(book.id, s.id));
    if (ok) { setAdded((a) => [...a, s.id]); await reloadLibrary(); }
  };
  return (
    <Dialog title={`Add songs to ${book.name}`} onClose={onClose} wide footer={<button className="btn primary" onClick={onClose}>Done</button>}>
      <input type="search" placeholder="Search songs" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search songs to add" />
      <ul className="songs" style={{ maxHeight: 420, overflow: 'auto' }}>
        {pool.map((s) => (
          <li key={s.id} className="row between" style={{ padding: '10px 4px' }}>
            <span><b>{s.title}</b> <span className="small muted">{s.artists.map((a) => a.name).join(', ')}</span></span>
            <button className="btn sm" disabled={has(s.id)} onClick={() => add(s)}>{has(s.id) ? <><Icon name="check" />Added</> : <><Icon name="plus" />Add</>}</button>
          </li>
        ))}
      </ul>
    </Dialog>
  );
}

export function SongbookPage({ id }: { id: string }) {
  const { api, lib, songById, run, reloadLibrary, toast, user } = useApp();
  const book = lib?.library.songbooks.find((b) => b.id === id);
  useDocumentTitle(book?.name);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [kind, setKind] = useState<SongbookKind>('custom');
  if (!user) return <div className="wrap page"><Note>Sign in to see your songbooks. <Link to="account">Sign in</Link></Note></div>;
  if (!lib) return <Loading />;
  if (!book) return <div className="wrap page"><ErrorNote error="This songbook doesn't exist (it may have been deleted)." /></div>;

  const items = book.items.map((i) => ({ item: i, song: songById(i.songId) })).filter((x): x is { item: typeof x.item; song: SongSummary } => !!x.song);
  const save = async (patch: Parameters<typeof api.updateSongbook>[1], msg?: string) => {
    await run(() => api.updateSongbook(book.id, patch), msg);
    await reloadLibrary();
  };
  const move = (i: number, dir: -1 | 1) => {
    const list = [...book.items];
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    void save({ items: list.map(({ songId, arrangementId, settings }) => ({ songId, arrangementId, settings })) });
  };
  const remove = async (songId: string) => {
    await run(() => api.removeFromSongbook(book.id, songId), 'Removed');
    await reloadLibrary();
  };
  const share = async (on: boolean) => {
    const b = await run(() => api.shareSongbook(book.id, on));
    await reloadLibrary();
    if (b?.shareToken && on) {
      const url = new URL(href('shared', b.shareToken), location.href).toString();
      try { await navigator.clipboard.writeText(url); toast('Share link copied'); } catch { toast('Share link is ready below'); }
    }
  };
  const shareUrl = book.isShared && book.shareToken ? new URL(href('shared', book.shareToken), location.href).toString() : null;
  const copyList = async () => {
    const text = `${book.name}\n\n` + items.map((x, i) => `${i + 1}. ${x.song.title}${x.song.artists[0] ? ` – ${x.song.artists[0].name}` : ''}${x.song.key ? ` (${x.song.key})` : ''}`).join('\n');
    try { await navigator.clipboard.writeText(text); toast('Song list copied'); } catch { toast('Copying was blocked by the browser'); }
  };

  return (
    <div className="wrap page">
      <PageHead
        title={book.name}
        sub={book.description || `${items.length} song${items.length === 1 ? '' : 's'}`}
        actions={
          <>
            {items.length > 0 && <button className="btn primary" onClick={() => navigate('play', items[0].song.slug, { book: book.id })}><Icon name="play" filled />Play through</button>}
            <button className="btn" onClick={() => setAdding(true)}><Icon name="plus" />Add songs</button>
            <button className="btn ghost" onClick={() => { setName(book.name); setDesc(book.description ?? ''); setKind(book.kind); setEditing(true); }}><Icon name="edit" />Edit</button>
          </>
        }
      />
      {items.length ? (
        <ol className="songs">
          {items.map(({ item, song }, i) => (
            <li key={song.id} style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto', alignItems: 'center', gap: 8 }}>
              <span className="faint num" style={{ width: 24, textAlign: 'right' }}>{i + 1}</span>
              <SongLink song={song} extra={item.settings?.transpose ? <span className="badge">{item.settings.transpose > 0 ? '+' : ''}{item.settings.transpose}</span> : undefined} />
              <span className="row tight">
                <button className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${song.title} up`}><Icon name="up" /></button>
                <button className="icon-btn" onClick={() => move(i, 1)} disabled={i === items.length - 1} aria-label={`Move ${song.title} down`}><Icon name="down" /></button>
                <button className="icon-btn" onClick={() => remove(song.id)} aria-label={`Remove ${song.title}`}><Icon name="x" /></button>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <div className="empty"><p>This songbook is empty.</p><button className="btn primary" onClick={() => setAdding(true)}>Add songs</button></div>
      )}

      <div className="tiles section-gap" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))' }}>
        <div className="card stack">
          <h3>Share</h3>
          {api.mode === 'server' ? (
            <>
              <p className="small muted">Anyone with the link can see the song list and open the songs. Your private songs are never included.</p>
              {shareUrl ? (
                <>
                  <input type="text" readOnly value={shareUrl} onFocus={(e) => e.target.select()} aria-label="Share link" />
                  <div className="row"><button className="btn" onClick={() => void navigator.clipboard.writeText(shareUrl).then(() => toast('Copied'), () => toast('Copying was blocked'))}><Icon name="copy" />Copy link</button><button className="btn ghost" onClick={() => share(false)}>Stop sharing</button></div>
                </>
              ) : <div className="row"><button className="btn" onClick={() => share(true)}><Icon name="share" />Create share link</button></div>}
            </>
          ) : (
            <p className="small muted">Share links need the Kinor server. You can copy the song list as text.</p>
          )}
          <div className="row"><button className="btn ghost" onClick={copyList}><Icon name="copy" />Copy song list</button></div>
        </div>
        <div className="card stack">
          <h3>Delete</h3>
          <p className="small muted">Deleting the songbook doesn't delete any songs.</p>
          <div className="row"><button className="btn danger" onClick={() => setConfirmDelete(true)}><Icon name="trash" />Delete songbook</button></div>
        </div>
      </div>

      {adding && <AddSongs book={book} onClose={() => setAdding(false)} />}
      {editing && (
        <Dialog title="Edit songbook" onClose={() => setEditing(false)} footer={<><button className="btn ghost" onClick={() => setEditing(false)}>Cancel</button><button className="btn primary" onClick={async () => { await save({ name, description: desc, kind }, 'Saved'); setEditing(false); }}>Save</button></>}>
          <label className="field"><span>Name</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="field"><span>Description</span><textarea value={desc} onChange={(e) => setDesc(e.target.value)} style={{ minHeight: 80 }} /></label>
          <label className="field"><span>Type</span>
            <select value={kind} onChange={(e) => setKind(e.target.value as SongbookKind)}>{TEMPLATES.map((t) => <option key={t.kind} value={t.kind}>{t.name}</option>)}</select>
          </label>
        </Dialog>
      )}
      {confirmDelete && (
        <Dialog title={`Delete “${book.name}”?`} onClose={() => setConfirmDelete(false)} footer={<><button className="btn ghost" onClick={() => setConfirmDelete(false)}>Keep it</button><button className="btn primary" onClick={async () => { await run(() => api.deleteSongbook(book.id), 'Songbook deleted'); await reloadLibrary(); navigate('library'); }}>Delete</button></>}>
          <p>The songs stay in Kinor and in your other songbooks.</p>
        </Dialog>
      )}
    </div>
  );
}

export function SharedSongbookPage({ token }: { token: string }) {
  const { api, catalog } = useApp();
  const { data, error, loading, reload } = useAsync(() => api.sharedSongbook(token), [api, token]);
  useDocumentTitle(data?.name);
  if (loading && !data) return <Loading />;
  if (error || !data) return <div className="wrap page"><ErrorNote error={error ?? 'Not found'} retry={hashMode ? undefined : reload} /></div>;
  const songs = data.items.map((i) => catalog!.songs.find((s) => s.id === i.songId)).filter((s): s is SongSummary => !!s);
  return (
    <div className="wrap page">
      <PageHead title={data.name} sub={<>A songbook shared by {data.ownerName ?? 'a Kinor member'}{data.description ? `. ${data.description}` : ''}</>} />
      <SongList songs={songs} empty="This songbook is empty." />
    </div>
  );
}
