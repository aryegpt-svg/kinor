import { useState } from 'react';
import { REPORT_REASONS, type Submission, type SubmissionStatus } from '@kinor/core';
import { parseChordPro } from '@kinor/theory';
import { PageHead } from '../components/Shell';
import { ChordSheet } from '../components/ChordSheet';
import { Dialog, ErrorNote, Link, Loading, Note, timeAgo } from '../components/ui';
import { Icon } from '../components/icons';
import { useApp, useAsync } from '../lib/store';
import { useDocumentTitle } from '../lib/router';

const TYPE: Record<Submission['type'], string> = { 'new-song': 'New song', arrangement: 'Arrangement', correction: 'Correction', 'easier-version': 'Easier version', request: 'Request' };

function SubmissionCard({ s, onDone }: { s: Submission; onDone: () => void }) {
  const { api, run, catalog, reloadCatalog } = useApp();
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(false);
  const song = catalog!.songs.find((x) => x.id === s.payload.songId);
  const approve = async (status: 'community' | 'verified') => {
    const ok = await run(() => api.approve(s.id, status), status === 'verified' ? 'Approved and marked verified' : 'Approved as community submitted');
    if (ok) { await reloadCatalog(); onDone(); }
  };
  const reject = async () => {
    const ok = await run(() => api.reject(s.id, note.trim()), 'Rejected; the submitter will see your note');
    if (ok) { setRejecting(false); onDone(); }
  };
  return (
    <div className="card stack">
      <div className="row between">
        <div>
          <span className="badge">{TYPE[s.type]}</span>{' '}
          <b>{s.payload.title ?? song?.title ?? s.payload.songId}</b>
          {s.payload.artistName && <span className="muted"> · {s.payload.artistName}</span>}
          <div className="small muted">from {s.submitterName ?? 'a member'} · {timeAgo(s.createdAt)}{s.votes ? ` · ${s.votes} vote${s.votes === 1 ? '' : 's'}` : ''}</div>
        </div>
        {song && <Link to="song" param={song.slug} className="btn sm ghost">Open song</Link>}
      </div>
      {s.type !== 'request' && (
        <div className="small">
          Key {s.payload.key ?? '?'}{s.payload.capo ? ` · capo ${s.payload.capo}` : ''}{s.payload.bpm ? ` · ${s.payload.bpm} BPM` : ''}{s.payload.time ? ` · ${s.payload.time}` : ''}
          {' · '}{s.payload.lyricsAuthorised ? <>Lyrics included. Submitter's basis: <i>{s.payload.rightsConfirmation}</i></> : 'Chords only (lyrics removed)'}
        </div>
      )}
      {s.payload.notes && <Note>Submitter's note: {s.payload.notes}</Note>}
      {s.payload.chordpro && (
        <>
          <button className="btn sm ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}><Icon name={open ? 'up' : 'down'} />{open ? 'Hide chart' : 'Show chart'}</button>
          {open && <div className="panel" style={{ maxHeight: 420, overflow: 'auto' }}><ChordSheet sheet={parseChordPro(s.payload.chordpro)} chordText={(x) => ({ text: x })} size={15} /></div>}
        </>
      )}
      {s.type === 'request' ? (
        <p className="small muted">Requests stay open while people vote. Close one by rejecting it with a note (for example when the song is added).</p>
      ) : null}
      <div className="row">
        {s.type !== 'request' && <button className="btn primary" onClick={() => approve('community')}><Icon name="check" />Approve</button>}
        {s.type !== 'request' && <button className="btn gold" onClick={() => approve('verified')} title="Only if you checked it against a reference performance"><Icon name="shield" />Approve as verified</button>}
        <button className="btn danger" onClick={() => setRejecting(true)}>{s.type === 'request' ? 'Close request' : 'Reject'}</button>
      </div>
      {rejecting && (
        <Dialog title="Tell the submitter why" onClose={() => setRejecting(false)} footer={<><button className="btn ghost" onClick={() => setRejecting(false)}>Cancel</button><button className="btn primary" disabled={!note.trim()} onClick={reject}>Send</button></>}>
          <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. The bridge chords don't match the album recording; the third line should be F, not Dm." />
        </Dialog>
      )}
    </div>
  );
}

export function ReviewPage() {
  const { api, user, run, catalog } = useApp();
  useDocumentTitle('Review');
  const [status, setStatus] = useState<SubmissionStatus>('pending');
  const [tab, setTab] = useState<'subs' | 'reports'>('subs');
  const allowed = user?.role === 'reviewer' || user?.role === 'admin';
  const subs = useAsync(() => (allowed && api.mode === 'server' ? api.reviewQueue(status) : Promise.resolve([])), [api, status, allowed]);
  const reports = useAsync(() => (allowed && api.mode === 'server' ? api.openReports() : Promise.resolve([])), [api, allowed]);
  if (api.mode === 'local') return <div className="wrap page"><Note>Reviewing happens on the Kinor server.</Note></div>;
  if (!allowed) return <div className="wrap page"><ErrorNote error="Only reviewers can open the review queue." /></div>;
  return (
    <div className="wrap page">
      <PageHead title="Review" sub="Check submissions against a reference performance before approving. Mark verified only when you have." />
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'subs'} onClick={() => setTab('subs')}>Submissions</button>
        <button role="tab" aria-selected={tab === 'reports'} onClick={() => setTab('reports')}>Reports {reports.data?.length ? <span className="faint">{reports.data.length}</span> : null}</button>
      </div>
      {tab === 'subs' && (
        <div className="stack">
          <div className="chips">
            {(['pending', 'approved', 'rejected'] as SubmissionStatus[]).map((x) => <button key={x} className="chip" aria-pressed={status === x} onClick={() => setStatus(x)}>{x[0].toUpperCase() + x.slice(1)}</button>)}
          </div>
          {subs.loading && !subs.data ? <Loading /> : subs.error ? <ErrorNote error={subs.error} /> : (subs.data ?? []).length === 0 ? <div className="empty">Nothing here.</div> : (
            status === 'pending'
              ? subs.data!.map((s) => <SubmissionCard key={s.id} s={s} onDone={subs.reload} />)
              : (
                <div className="tbl-wrap"><table>
                  <thead><tr><th>Item</th><th>Type</th><th>Note</th><th>Reviewed</th></tr></thead>
                  <tbody>{subs.data!.map((s) => <tr key={s.id}><td>{s.payload.title ?? catalog!.songs.find((x) => x.id === s.payload.songId)?.title}</td><td>{TYPE[s.type]}</td><td className="small">{s.reviewNote}</td><td className="small muted nowrap">{s.reviewedAt ? timeAgo(s.reviewedAt) : ''}</td></tr>)}</tbody>
                </table></div>
              )
          )}
        </div>
      )}
      {tab === 'reports' && (
        reports.loading && !reports.data ? <Loading /> : (reports.data ?? []).length === 0 ? <div className="empty">No open reports.</div> : (
          <div className="tbl-wrap"><table>
            <thead><tr><th>Song</th><th>Problem</th><th>Details</th><th>From</th><th /></tr></thead>
            <tbody>
              {reports.data!.map((r) => {
                const song = catalog!.songs.find((s) => s.id === r.songId);
                return (
                  <tr key={r.id}>
                    <td>{song ? <Link to="song" param={song.slug}>{song.title}</Link> : r.songId}</td>
                    <td>{REPORT_REASONS[r.reason]}</td>
                    <td className="small">{r.details}</td>
                    <td className="small muted nowrap">{r.reporterName ?? 'Guest'} · {timeAgo(r.createdAt)}</td>
                    <td><button className="btn sm" onClick={async () => { const ok = await run(() => api.resolveReport(r.id), 'Marked resolved'); if (ok !== undefined) reports.reload(); }}>Resolve</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )
      )}
    </div>
  );
}
