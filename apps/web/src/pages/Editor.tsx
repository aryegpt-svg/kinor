import { useEffect, useMemo, useState } from 'react';
import type { Song, SubmissionPayload, SubmissionType } from '@kinor/core';
import {
  arrange, chordSequence, detectSheetFormat, distinctChords, keysForMode, keyToString, parseChord, parseChordPro, parseKey,
  toChordPro, transposeChordProText, type Mode,
} from '@kinor/theory';
import { PageHead } from '../components/Shell';
import { ChordSheet } from '../components/ChordSheet';
import { Dialog, ErrorNote, Link, Loading, Note } from '../components/ui';
import { Icon } from '../components/icons';
import { useApp, useAsync } from '../lib/store';
import { navigate, useDocumentTitle, useRoute } from '../lib/router';
import { usePrefs } from '../lib/prefs';

const EXAMPLE = `Verse 1:
Am              Dm
Words of your song go here,
E7                    Am
chords on the line above.

Chorus:
C          G        Am
Paste chords-over-lyrics,
Dm         E7       Am
or ChordPro with [Am]brackets.`;

const TYPE_TITLES: Record<string, string> = {
  private: 'Add a song', edit: 'Edit my song', 'new-song': 'Submit a new song', arrangement: 'Submit an arrangement',
  correction: 'Suggest a correction', 'easier-version': 'Submit an easier version',
};
const LANGS: Song['language'][] = ['hebrew', 'yiddish', 'english', 'aramaic', 'ladino', 'instrumental', 'other'];

export function EditorPage({ songSlug }: { songSlug?: string }) {
  const route = useRoute();
  const { api, user, userLoaded, catalog, run, reloadLibrary, reloadCatalog, toast } = useApp();
  const prefs = usePrefs();
  const qType = route.query.get('type') as SubmissionType | null;
  const target = songSlug ?? route.query.get('song') ?? undefined;
  // Arrangements, corrections and easier versions belong to an existing song; without one it's a new song.
  const mode: 'private' | 'edit' | SubmissionType = songSlug ? 'edit' : !qType || qType === 'request' ? 'private' : target ? qType : 'new-song';
  const community = mode !== 'private' && mode !== 'edit';
  useDocumentTitle(TYPE_TITLES[mode]);

  const existing = useAsync(() => (target ? api.song(target) : Promise.resolve(null)), [api, target]);
  const baseArr = existing.data?.arrangements.find((a) => a.id === route.query.get('arr')) ?? existing.data?.arrangements[0];

  const [title, setTitle] = useState('');
  const [titleHebrew, setTitleHebrew] = useState('');
  const [artist, setArtist] = useState('');
  const [cats, setCats] = useState<string[]>([]);
  const [language, setLanguage] = useState<Song['language']>('hebrew');
  const [text, setText] = useState('');
  const [keySel, setKeySel] = useState('');
  const [capo, setCapo] = useState(0);
  const [shapes, setShapes] = useState(false);
  const [bpm, setBpm] = useState('');
  const [time, setTime] = useState<'4/4' | '3/4' | '6/8' | '2/4'>('4/4');
  const [lyricsOk, setLyricsOk] = useState(false);
  const [rights, setRights] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  // Prefill when editing or correcting.
  useEffect(() => {
    const d = existing.data;
    if (!d) return;
    setTitle(d.song.title);
    setTitleHebrew(d.song.titleHebrew ?? '');
    setArtist(d.artists[0]?.name ?? '');
    setCats(d.song.categories);
    setLanguage(d.song.language);
    if (baseArr && (mode === 'edit' || mode === 'correction' || mode === 'easier-version')) {
      setText(baseArr.chordpro);
      setKeySel(baseArr.key);
      setCapo(baseArr.capo);
      setBpm(baseArr.bpm ? String(baseArr.bpm) : '');
      setTime((baseArr.time as typeof time) ?? '4/4');
      setLyricsOk(baseArr.lyricsAuthorised && d.song.rights.lyrics !== 'not-displayed');
      if (d.song.rights.lyrics === 'public-domain') setRights(d.song.rights.basis);
    }
  }, [existing.data, baseArr, mode]);

  const format = text.trim() ? detectSheetFormat(text) : null;
  const analysis = useMemo(() => {
    if (!text.trim()) return null;
    const cp = toChordPro(text);
    const sheet = parseChordPro(cp);
    const seq = chordSequence(sheet);
    const unknown = [...new Set(sheet.sections.flatMap((s) => s.lines.flatMap((l) => l.segments.map((g) => g.chord).filter((c): c is string => !!c && !parseChord(c) && !/^(n\.?c\.?|\||%|x\d+)$/i.test(c)))))];
    if (!seq.length) return { cp, sheet, seq, unknown, detected: null as null | ReturnType<typeof parseKey> };
    const detected = arrange(seq, undefined, {}).originalKey;
    return { cp, sheet, seq, unknown, detected };
  }, [text]);

  const writtenKey = keySel ? parseKey(keySel) : analysis?.detected ?? null;
  const concert = useMemo(() => {
    if (!analysis || !writtenKey) return null;
    if (!shapes || capo === 0) return { cp: analysis.cp, key: writtenKey };
    const r = transposeChordProText(analysis.cp, capo, writtenKey);
    return { cp: r.text, key: r.key };
  }, [analysis, writtenKey, shapes, capo]);
  const previewSheet = useMemo(() => (concert ? parseChordPro(concert.cp) : null), [concert]);

  if (!userLoaded) return <Loading />;
  if (!user) return <div className="wrap page narrow"><Note>Sign in to add songs or send arrangements. <Link to="account">Sign in</Link></Note></div>;
  if (target && existing.loading) return <Loading />;
  if (target && existing.error) return <div className="wrap page"><ErrorNote error={existing.error} /></div>;
  if (mode === 'edit' && existing.data && !existing.data.song.isPrivate) return <div className="wrap page"><ErrorNote error="Only your own private songs can be edited here. Use “Suggest a correction” on public songs." /></div>;

  const keyMode: Mode = writtenKey?.mode ?? 'major';
  const keyOptions = keysForMode(keyMode === 'minor' || keyMode === 'freygish' ? keyMode : 'major');
  const needsTitle = mode === 'private' || mode === 'edit' || mode === 'new-song';
  const canSubmit = !!text.trim() && !!analysis?.seq.length && (!needsTitle || !!title.trim()) && !saving;

  const payload = (): SubmissionPayload => ({
    songId: existing.data?.song.id,
    arrangementId: mode === 'correction' ? baseArr?.id : undefined,
    title: title.trim() || undefined,
    titleHebrew: titleHebrew.trim() || undefined,
    artistName: artist.trim() || undefined,
    categories: cats,
    language,
    key: keySel || undefined,
    capo,
    chordsAreShapes: shapes && capo > 0,
    bpm: bpm ? Math.max(20, Math.min(300, Number(bpm))) : undefined,
    time,
    chordpro: toChordPro(text),
    lyricsAuthorised: community ? lyricsOk : true,
    rightsConfirmation: community && lyricsOk ? rights.trim() : undefined,
    notes: notes.trim() || undefined,
  });

  const save = async () => {
    setSaving(true);
    if (mode === 'private') {
      const r = await run(() => api.createPersonalSong(payload()), 'Saved to My songs');
      setSaving(false);
      if (r) { await reloadLibrary(); navigate('song', r.song.slug); }
    } else if (mode === 'edit') {
      const ok = await run(() => api.updatePersonalSong(existing.data!.song.id, payload()), 'Saved');
      setSaving(false);
      if (ok !== undefined) { await reloadLibrary(); navigate('song', existing.data!.song.slug); }
    } else {
      const r = await run(() => api.submit(mode, payload()));
      setSaving(false);
      if (r) { await reloadLibrary(); await reloadCatalog(); setDone(r.id); }
    }
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > 200_000) { toast('That file is too large for a chord sheet (200 KB max).'); return; }
    const t = await f.text();
    setText(t);
    const meta = parseChordPro(toChordPro(t)).meta;
    if (meta.title && !title) setTitle(meta.title);
    if (meta.artist && !artist) setArtist(meta.artist);
    if (meta.key && parseKey(meta.key)) setKeySel(meta.key);
    if (meta.capo && Number(meta.capo) > 0) setCapo(Math.min(12, Number(meta.capo)));
    if (meta.tempo && Number(meta.tempo)) setBpm(String(Number(meta.tempo)));
  };

  return (
    <div className="wrap page">
      <PageHead
        title={TYPE_TITLES[mode]}
        sub={
          community
            ? <>Everything you send is checked by a reviewer before anyone else sees it. {existing.data && <>For <Link to="song" param={existing.data.song.slug}>{existing.data.song.title}</Link>.</>}</>
            : 'Private to you. Paste a chord sheet (chords above the words, or ChordPro), or upload a text file.'
        }
      />
      {community && api.mode === 'local' && (
        <div style={{ marginBottom: 16 }}><Note tone="gold">This copy of Kinor runs only on your device, so there's no review queue to send to. You can save it as a private song instead from <Link to="new">Add a song</Link>.</Note></div>
      )}
      <div className="editor">
        <form className="stack" onSubmit={(e) => { e.preventDefault(); if (canSubmit) void save(); }}>
          {needsTitle && (
            <div className="form-grid">
              <label className="field"><span>Title *</span><input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required /></label>
              <label className="field"><span>Hebrew title</span><input type="text" dir="rtl" value={titleHebrew} onChange={(e) => setTitleHebrew(e.target.value)} /></label>
              <label className="field"><span>Artist</span><input type="text" value={artist} onChange={(e) => setArtist(e.target.value)} placeholder="Artist or composer" /></label>
              <label className="field"><span>Language</span>
                <select value={language} onChange={(e) => setLanguage(e.target.value as Song['language'])}>{LANGS.map((l) => <option key={l} value={l}>{l[0].toUpperCase() + l.slice(1)}</option>)}</select>
              </label>
            </div>
          )}
          {needsTitle && (
            <div className="ctl">
              <div className="lab">Categories</div>
              <div className="chips">
                {catalog!.categories.map((c) => (
                  <button type="button" key={c.slug} className="chip" aria-pressed={cats.includes(c.slug)} onClick={() => setCats((x) => (x.includes(c.slug) ? x.filter((y) => y !== c.slug) : [...x, c.slug]))}>{c.name}</button>
                ))}
              </div>
            </div>
          )}
          <label className="field">
            <span className="row between">Chord sheet *
              <span className="row tight">
                {format && <span className="badge">{format === 'chordpro' ? 'ChordPro' : format === 'chords-over-lyrics' ? 'Chords over lyrics' : 'Plain text'}</span>}
                <label className="btn sm"><Icon name="upload" />Upload<input type="file" accept=".txt,.cho,.chordpro,.chopro,.pro,.crd,text/plain" hidden onChange={(e) => void onFile(e.target.files?.[0])} /></label>
                {!text && <button type="button" className="btn sm ghost" onClick={() => setText(EXAMPLE)}>Example</button>}
              </span>
            </span>
            <textarea className="code" value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE} spellCheck={false} dir="auto" />
            <small>Section names like “Verse 1:” or “[Chorus]” become labels. Write chords exactly as you play them.</small>
          </label>
          {analysis && analysis.unknown.length > 0 && <Note tone="danger">Kinor doesn't recognise: {analysis.unknown.join(', ')}. Check the spelling (for example F#m7, Bb/D, Esus4).</Note>}
          <div className="form-grid">
            <label className="field"><span>Key</span>
              <select value={keySel} onChange={(e) => setKeySel(e.target.value)}>
                <option value="">{analysis?.detected ? `Detect (${keyToString(analysis.detected, { unicode: prefs.unicode })})` : 'Detect from chords'}</option>
                {keyOptions.map((k) => <option key={keyToString(k)} value={keyToString(k)}>{keyToString(k, { unicode: prefs.unicode })}</option>)}
              </select>
            </label>
            <label className="field"><span>Capo</span>
              <select value={capo} onChange={(e) => setCapo(Number(e.target.value))}>{Array.from({ length: 13 }, (_, i) => <option key={i} value={i}>{i === 0 ? 'No capo' : `Fret ${i}`}</option>)}</select>
            </label>
            <label className="field"><span>Tempo (BPM)</span><input type="number" min={20} max={300} value={bpm} onChange={(e) => setBpm(e.target.value)} /></label>
            <label className="field"><span>Time</span>
              <select value={time} onChange={(e) => setTime(e.target.value as typeof time)}><option>4/4</option><option>3/4</option><option>6/8</option><option>2/4</option></select>
            </label>
          </div>
          {capo > 0 && (
            <label className="check"><input type="checkbox" checked={shapes} onChange={(e) => setShapes(e.target.checked)} />
              <span>The chords above are the shapes I play with capo {capo}. <span className="muted">Kinor stores songs in concert pitch, so they'll be converted (G shapes with capo 2 → A).</span></span>
            </label>
          )}
          {community && (
            <div className="panel stack">
              <h3>Lyrics and permission</h3>
              <label className="check"><input type="checkbox" checked={lyricsOk} onChange={(e) => setLyricsOk(e.target.checked)} />
                <span>I have the right to share these lyrics (I wrote them, they're in the public domain, or I have the rights holder's permission).</span>
              </label>
              {lyricsOk && <label className="field"><span>How do you have the right? *</span><input type="text" value={rights} onChange={(e) => setRights(e.target.value)} placeholder="e.g. Traditional text; or: I wrote this song" /></label>}
              <p className="small muted">{lyricsOk && rights.trim() ? 'Lyrics will be kept with your chords and checked by a reviewer.' : 'Without a confirmation, only the chords are kept: every word of the lyrics is removed before saving.'}</p>
              <label className="field"><span>Note for the reviewer</span><textarea value={notes} onChange={(e) => setNotes(e.target.value)} style={{ minHeight: 70 }} placeholder={mode === 'correction' ? 'What did you change and why?' : 'Where is this arrangement from? Which recording does it follow?'} /></label>
            </div>
          )}
          <div className="row">
            <button className="btn primary lg" disabled={!canSubmit || (community && api.mode === 'local') || (community && lyricsOk && !rights.trim())}>
              {community ? 'Send for review' : 'Save'}
            </button>
            <button type="button" className="btn ghost" onClick={() => history.back()}>Cancel</button>
            {!analysis?.seq.length && text.trim() && <span className="small" style={{ color: 'var(--danger)' }}>No chords found yet.</span>}
          </div>
        </form>

        <div className="preview card stack">
          <div className="row between"><h3>Preview</h3>{concert && <span className="small muted">Key {keyToString(concert.key, { unicode: prefs.unicode })}{capo ? ` · capo ${capo}` : ''}</span>}</div>
          {previewSheet ? (
            <>
              {shapes && capo > 0 && <Note>Shown in concert pitch. On the song page, the capo engine shows your shapes again.</Note>}
              <ChordSheet sheet={previewSheet} chordText={(s) => { const c = parseChord(s); return c ? { text: s } : null; }} size={16} />
              <p className="small muted">{distinctChords(previewSheet).length} different chords: {distinctChords(previewSheet).join(' ')}</p>
            </>
          ) : <p className="muted">Your sheet appears here as you type.</p>}
        </div>
      </div>
      {done && (
        <Dialog title="Sent for review" onClose={() => navigate('library')} footer={<><button className="btn" onClick={() => navigate('community')}>Community page</button><button className="btn primary" onClick={() => navigate('library')}>My library</button></>}>
          <p>Thank you. A reviewer will check it. Until then it shows as <b>Awaiting review</b>, visible only to you and reviewers. You'll see the decision under <i>My submissions</i>.</p>
        </Dialog>
      )}
    </div>
  );
}
