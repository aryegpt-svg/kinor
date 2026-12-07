import { useState } from 'react';
import { STATUS_DESCRIPTIONS, type ArrangementStatus } from '@kinor/core';
import { PageHead } from '../components/Shell';
import { Link, Loading, Note, StatusBadge, timeAgo } from '../components/ui';
import { Icon } from '../components/icons';
import { useApp, useAsync } from '../lib/store';
import { navigate, useDocumentTitle } from '../lib/router';

export function StatusGuide() {
  return (
    <div className="stack">
      {(['verified', 'community', 'unverified', 'pending'] as ArrangementStatus[]).map((s) => (
        <div key={s} className="row" style={{ alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <span style={{ minWidth: 190 }}><StatusBadge status={s} /></span>
          <span className="small muted">{STATUS_DESCRIPTIONS[s]}</span>
        </div>
      ))}
    </div>
  );
}

export function CommunityPage() {
  const { api, user, run, canSave } = useApp();
  useDocumentTitle('Community');
  const reqs = useAsync(() => api.requests(), [api]);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');

  const request = async (t: string, a?: string) => {
    if (!canSave('request songs')) return;
    const r = await run(() => api.submit('request', { title: t, artistName: a }), 'Thanks: your request is counted');
    if (r) { setTitle(''); setArtist(''); reqs.reload(); }
  };

  return (
    <div className="wrap page">
      <PageHead title="Community" sub="Kinor grows through people who play. Every chart is labelled with how far it has been checked, and nothing goes live without a reviewer." />
      <div className="tiles" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', alignItems: 'start' }}>
        <div className="card stack">
          <h2>Request a song</h2>
          {api.mode === 'server' ? (
            <>
              <form className="stack" onSubmit={(e) => { e.preventDefault(); if (title.trim()) void request(title.trim(), artist.trim() || undefined); }}>
                <div className="form-grid">
                  <label className="field"><span>Song</span><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" required /></label>
                  <label className="field"><span>Artist</span><input type="text" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Optional" /></label>
                </div>
                <div className="row"><button className="btn primary" disabled={!title.trim()}>Request</button><span className="small muted">Asking for a song that's already requested adds your vote.</span></div>
              </form>
              <h3 style={{ marginTop: 8 }}>Most requested</h3>
              {reqs.loading && !reqs.data ? <Loading /> : (reqs.data ?? []).length === 0 ? <p className="muted">No open requests yet.</p> : (
                <ol className="songs">
                  {reqs.data!.map((r) => (
                    <li key={r.id} className="row between" style={{ padding: '10px 4px', flexWrap: 'nowrap' }}>
                      <span><b>{r.payload.title}</b>{r.payload.artistName && <span className="muted"> · {r.payload.artistName}</span>}<br /><span className="tiny faint">first asked {timeAgo(r.createdAt)}</span></span>
                      <button className="btn sm" onClick={() => request(r.payload.title!, r.payload.artistName)} title="Add your vote"><Icon name="up" />{r.votes ?? 1}</button>
                    </li>
                  ))}
                </ol>
              )}
            </>
          ) : (
            <Note>Requests are collected by the Kinor server. This copy runs only on your device.</Note>
          )}
        </div>

        <div className="stack lg">
          <div className="card stack">
            <h2>Contribute</h2>
            <p className="muted">Send a chart for a song we don't have, another arrangement, an easier version, or a fix. A reviewer compares it with a reference performance before it is published.</p>
            <div className="row">
              <button className="btn primary" onClick={() => (user ? navigate('new', undefined, { type: 'new-song' }) : canSave('submit songs'))}><Icon name="upload" />Submit a song</button>
              <Link to="new" className="btn">Add a private song</Link>
            </div>
            <p className="small muted">To fix or simplify an existing chart, open the song and use <i>Suggest a correction</i>.</p>
          </div>
          <div className="card stack">
            <h2>What the labels mean</h2>
            <StatusGuide />
          </div>
          <div className="card stack">
            <h2>Lyrics and copyright</h2>
            <p className="small muted">Kinor only shows lyrics that are in the public domain, licensed, or shared by someone who has the right to share them. If you don't confirm that, we keep your chords and remove the words. We never copy chords or lyrics from other websites. See <Link to="about">Content & copyright</Link>.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
