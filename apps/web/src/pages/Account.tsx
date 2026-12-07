import { useState } from 'react';
import type { User } from '@kinor/core';
import { chordToString, parseFrets, getVoicings, type Chord, QUALITIES, noteFromPc } from '@kinor/theory';
import { PageHead } from '../components/Shell';
import { ChordDiagram } from '../components/ChordDiagram';
import { Link, Note, Segmented } from '../components/ui';
import { Icon } from '../components/icons';
import { useApp } from '../lib/store';
import { setPrefs, usePrefs } from '../lib/prefs';
import { useDocumentTitle } from '../lib/router';

function AuthForms() {
  const { api, setUser, run } = useApp();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const u = await run(() => (mode === 'login' ? api.login(email, password) : api.register(email, password, name)), mode === 'login' ? 'Welcome back' : 'Account created');
    setBusy(false);
    if (u) setUser(u);
  };
  return (
    <div className="card stack" style={{ maxWidth: 460 }}>
      <Segmented label="Sign in or register" value={mode} onChange={setMode} options={[{ value: 'login', label: 'Sign in' }, { value: 'register', label: 'Create account' }]} />
      <form className="stack" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        {mode === 'register' && <label className="field"><span>Your name</span><input type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} /></label>}
        <label className="field"><span>Email</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label className="field"><span>Password</span><input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === 'register' ? 8 : 1} />
          {mode === 'register' && <small>At least 8 characters.</small>}
        </label>
        <button className="btn primary lg" disabled={busy}>{mode === 'login' ? 'Sign in' : 'Create account'}</button>
      </form>
      <p className="small muted">An account keeps your favourites, songbooks, chord shapes and settings, and lets you send arrangements and corrections.</p>
    </div>
  );
}

function chordFromShapeKey(k: string): Chord | null {
  const m = /^(\d+):([^/]+)(?:\/(\d+))?$/.exec(k);
  if (!m || !QUALITIES.some((q) => q.id === m[2])) return null;
  return { root: noteFromPc(Number(m[1]), 'flats'), quality: m[2], ...(m[3] ? { bass: noteFromPc(Number(m[3]), 'flats') } : {}) };
}

function ChordPrefs() {
  const { lib, api, run, reloadLibrary } = useApp();
  const prefs = usePrefs();
  const entries = Object.entries(lib?.library.chordPreferences ?? {});
  if (!entries.length) return <p className="small muted">None yet. In any chord's detail (tap a chord in a song) or in the <Link to="chords">chord dictionary</Link>, choose “Use in songs”.</p>;
  return (
    <div className="voicings">
      {entries.map(([k, frets]) => {
        const c = chordFromShapeKey(k);
        const f = parseFrets(frets);
        if (!c || !f) return null;
        const v = getVoicings(c).find((x) => x.frets.join() === f.join());
        return (
          <div key={k} className="voicing" style={{ cursor: 'default' }}>
            {v ? <ChordDiagram voicing={v} chord={c} name={chordToString(c, { unicode: prefs.unicode })} leftHanded={prefs.leftHanded} width={84} /> : <b>{chordToString(c)}: {frets}</b>}
            <button className="btn sm ghost" onClick={async () => { await run(() => api.saveChordPreference(k, null), 'Removed'); await reloadLibrary(); }}>Remove</button>
          </div>
        );
      })}
    </div>
  );
}

function Profile({ user }: { user: User }) {
  const { api, setUser, run, lib } = useApp();
  const [name, setName] = useState(user.displayName);
  return (
    <div className="card stack">
      <h2>Profile</h2>
      <form className="row" onSubmit={async (e) => { e.preventDefault(); const u = await run(() => api.updateMe({ displayName: name }), 'Saved'); if (u) setUser(u); }}>
        <label className="field grow"><span>Name</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} /></label>
        <button className="btn" style={{ alignSelf: 'flex-end' }} disabled={name.trim() === user.displayName || !name.trim()}>Save</button>
      </form>
      <div className="ctl">
        <div className="lab">My level <span>Sets the starting difficulty on every song</span></div>
        <Segmented
          label="Skill level"
          value={user.skillLevel}
          onChange={async (skillLevel) => { const u = await run(() => api.updateMe({ skillLevel }), 'Level updated'); if (u) setUser(u); }}
          options={[{ value: 'beginner', label: 'Beginner' }, { value: 'intermediate', label: 'Intermediate' }, { value: 'advanced', label: 'Advanced' }]}
        />
        <p className="small muted">{user.skillLevel === 'beginner' ? 'Songs open in Beginner mode: open chords, a capo where it helps, no barre chords.' : 'Songs open as written. Use Make It Easier on any song.'}</p>
      </div>
      {lib && <p className="small muted">{lib.library.favourites.length} favourites · {lib.library.songbooks.length} songbooks · {lib.mySongs.length} private songs</p>}
    </div>
  );
}

export function AccountPage() {
  const { api, user, setUser, run, userLoaded } = useApp();
  const prefs = usePrefs();
  useDocumentTitle('Account');
  return (
    <div className="wrap page">
      <PageHead title={user && api.mode === 'server' ? `Hello, ${user.displayName}` : api.mode === 'local' ? 'Settings' : 'Sign in'} actions={user && api.mode === 'server' ? <button className="btn" onClick={async () => { await run(() => api.logout(), 'Signed out'); setUser(null); }}>Sign out</button> : undefined} />
      {api.mode === 'local' && <div style={{ marginBottom: 16 }}><Note tone="gold">This copy of Kinor keeps your library on this device. Accounts, syncing, sharing links and the community review queue come with the Kinor server.</Note></div>}
      <div className="tiles" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 380px), 1fr))', alignItems: 'start' }}>
        {userLoaded && !user && <AuthForms />}
        {user && <Profile user={user} />}
        <div className="card stack">
          <h2>Display</h2>
          <div className="ctl"><div className="lab">Theme</div>
            <Segmented label="Theme" value={prefs.theme} onChange={(theme) => setPrefs({ theme })} options={[{ value: 'system', label: 'Automatic' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
          </div>
          <div className="ctl"><div className="lab">Starting difficulty</div>
            <select value={prefs.defaultLevel} onChange={(e) => setPrefs({ defaultLevel: e.target.value as typeof prefs.defaultLevel })}>
              <option value="profile">From my level</option><option value="beginner">Always Beginner</option><option value="intermediate">Always Intermediate</option><option value="original">Always Original</option>
            </select>
          </div>
          <label className="check"><input type="checkbox" checked={prefs.leftHanded} onChange={(e) => setPrefs({ leftHanded: e.target.checked })} />Left-handed chord diagrams</label>
          <label className="check"><input type="checkbox" checked={prefs.unicode} onChange={(e) => setPrefs({ unicode: e.target.checked })} />Show ♯ and ♭ (instead of # and b)</label>
          <label className="check"><input type="checkbox" checked={prefs.twoColumns} onChange={(e) => setPrefs({ twoColumns: e.target.checked })} />Two-column chord sheets on wide screens</label>
          <label className="check"><input type="checkbox" checked={prefs.countIn} onChange={(e) => setPrefs({ countIn: e.target.checked })} />Count in before play-along scrolls</label>
          <div className="ctl"><div className="lab">With a capo, name chords by</div>
            <Segmented label="Chord names with capo" value={prefs.chordView} onChange={(chordView) => setPrefs({ chordView })} options={[{ value: 'shapes', label: 'Shapes I play' }, { value: 'concert', label: 'Concert pitch' }]} />
          </div>
        </div>
        {user && (
          <div className="card stack">
            <h2>My chord shapes</h2>
            <p className="small muted">Shapes you chose for particular chords. Kinor uses them in every song.</p>
            <ChordPrefs />
          </div>
        )}
        {user && (user.role === 'reviewer' || user.role === 'admin') && (
          <div className="card stack"><h2>Reviewer</h2><p className="small muted">You can approve submissions and mark arrangements verified.</p><Link to="review" className="btn"><Icon name="shield" />Open the review queue</Link></div>
        )}
      </div>
    </div>
  );
}
