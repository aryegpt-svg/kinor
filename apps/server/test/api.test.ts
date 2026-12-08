import { beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../src/app.js';
import { openDb } from '../src/db.js';
import { Store } from '../src/store.js';

let app: FastifyInstance;
let store: Store;

beforeEach(async () => {
  const db = openDb(':memory:');
  app = await buildApp({ db });
  store = new Store(db);
});

const H = { 'x-kinor-client': 'web' };

async function register(email: string, name = 'Tester') {
  const res = await app.inject({ method: 'POST', url: '/api/auth/register', headers: H, payload: { email, password: 'correct horse', displayName: name } });
  expect(res.statusCode, res.body).toBe(200);
  const cookie = res.cookies.find((c) => c.name === 'kinor_session')!;
  return { cookie: `kinor_session=${cookie.value}`, user: res.json().user };
}

function api(cookie?: string) {
  const headers = { ...H, ...(cookie ? { cookie } : {}) };
  return {
    get: (url: string) => app.inject({ method: 'GET', url, headers }),
    post: (url: string, payload?: unknown) => app.inject({ method: 'POST', url, headers, payload: payload as object }),
    put: (url: string, payload?: unknown) => app.inject({ method: 'PUT', url, headers, payload: payload as object }),
    patch: (url: string, payload?: unknown) => app.inject({ method: 'PATCH', url, headers, payload: payload as object }),
    del: (url: string) => app.inject({ method: 'DELETE', url, headers }),
  };
}

async function reviewer() {
  const r = await register('reviewer@example.com', 'Reviewer');
  store.setRole('reviewer@example.com', 'reviewer');
  return r;
}

describe('catalogue', () => {
  it('serves the seeded catalogue and song pages', async () => {
    const cat = (await api().get('/api/catalog')).json();
    expect(cat.songs.length).toBe(105);
    const song = (await api().get('/api/songs/hinei-onoichi')).json();
    expect(song.song.title).toBe('Hinei Onoichi');
    expect(song.arrangements.map((a: { name: string }) => a.name)).toEqual(['Version 1 (based on the original)', 'Version 2']);
    expect(song.arrangements[0].status).toBe('unverified');
    expect(song.arrangements[0].source).toEqual({ type: 'book', credit: 'Josh Davidovici · Kumzitz Book 1', note: 'Page 50 · printed: Key: Am' });
    expect((await api().get('/api/songs/nope')).statusCode).toBe(404);
  });
  it('searches transliteration variants', async () => {
    const res = (await api().get(`/api/search?q=${encodeURIComponent('neshama')}`)).json();
    expect(res.hits[0].song.slug).toBe('neshoma');
    expect(res.hits[0].song.lyricIndex).toBeUndefined();
  });
  it('derives sections, chords and capo recommendations in the database', async () => {
    const secs = store.db.prepare("SELECT * FROM arrangement_sections WHERE arrangement_id = 'r-kah-echsof'").all();
    expect(secs.length).toBeGreaterThan(3);
    const capo = store.db.prepare("SELECT * FROM capo_recommendations WHERE arrangement_id = 'r-hinei-onoichi' AND level = 'beginner'").get() as { capo: number };
    expect(capo.capo).toBe(0);
  });
});

describe('auth', () => {
  it('registers, reads the session, logs out', async () => {
    const { cookie, user } = await register('a@example.com');
    expect(user.email).toBe('a@example.com');
    expect((await api(cookie).get('/api/auth/me')).json().user.id).toBe(user.id);
    await api(cookie).post('/api/auth/logout');
    expect((await api(cookie).get('/api/auth/me')).json().user).toBeNull();
  });
  it('rejects duplicates, weak passwords and wrong logins', async () => {
    await register('b@example.com');
    const dup = await app.inject({ method: 'POST', url: '/api/auth/register', headers: H, payload: { email: 'b@example.com', password: 'whatever123', displayName: 'X' } });
    expect(dup.statusCode).toBe(409);
    const weak = await app.inject({ method: 'POST', url: '/api/auth/register', headers: H, payload: { email: 'c@example.com', password: 'short', displayName: 'X' } });
    expect(weak.statusCode).toBe(400);
    const bad = await app.inject({ method: 'POST', url: '/api/auth/login', headers: H, payload: { email: 'b@example.com', password: 'wrong password' } });
    expect(bad.statusCode).toBe(401);
    const good = await app.inject({ method: 'POST', url: '/api/auth/login', headers: H, payload: { email: 'B@example.com', password: 'correct horse' } });
    expect(good.statusCode).toBe(200);
  });
  it('requires the CSRF header on writes', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { email: 'x', password: 'y' } });
    expect(res.statusCode).toBe(403);
  });
  it('protects library routes', async () => {
    expect((await api().get('/api/library')).statusCode).toBe(401);
    expect((await api().put('/api/favourites/s-hinei-onoichi')).statusCode).toBe(401);
  });
});

describe('personal library', () => {
  it('manages favourites, songbooks, sharing, recent and settings', async () => {
    const { cookie } = await register('lib@example.com', 'Dovid');
    const a = api(cookie);
    expect((await a.put('/api/favourites/s-hinei-onoichi')).statusCode).toBe(200);
    expect((await a.put('/api/favourites/s-does-not-exist')).statusCode).toBe(404);
    const book = (await a.post('/api/songbooks', { name: 'Friday night', kind: 'shabbos' })).json().songbook;
    await a.post(`/api/songbooks/${book.id}/items`, { songId: 's-neshoma' });
    await a.post(`/api/songbooks/${book.id}/items`, { songId: 's-tefila-leoni' });
    const reordered = (await a.patch(`/api/songbooks/${book.id}`, { items: [{ songId: 's-tefila-leoni' }, { songId: 's-neshoma', settings: { transpose: 2, level: 'beginner' } }] })).json().songbook;
    expect(reordered.items.map((i: { songId: string }) => i.songId)).toEqual(['s-tefila-leoni', 's-neshoma']);
    expect(reordered.items[1].settings).toEqual({ transpose: 2, level: 'beginner' });
    const shared = (await a.post(`/api/songbooks/${book.id}/share`, { shared: true })).json().songbook;
    expect(shared.shareToken).toBeTruthy();
    const pub = (await api().get(`/api/shared/${shared.shareToken}`)).json();
    expect(pub.name).toBe('Friday night');
    expect(pub.ownerName).toBe('Dovid');
    await a.post(`/api/songbooks/${book.id}/share`, { shared: false });
    expect((await api().get(`/api/shared/${shared.shareToken}`)).statusCode).toBe(404);
    await a.post('/api/recent', { songId: 's-tniyeleh' });
    await a.put('/api/settings/s-tniyeleh', { transpose: -2, capo: 'auto', level: 'intermediate' });
    await a.put('/api/chord-preferences', { chordKey: '5:maj', frets: '1,x,3,2,1,1' });
    const lib = (await a.get('/api/library')).json().library;
    expect(lib.favourites).toEqual(['s-hinei-onoichi']);
    expect(lib.recent[0].songId).toBe('s-tniyeleh');
    expect(lib.settings['s-tniyeleh']).toEqual({ transpose: -2, capo: 'auto', level: 'intermediate' });
    expect(lib.chordPreferences['5:maj']).toBe('1,x,3,2,1,1');
    expect(lib.songbooks).toHaveLength(1);
  });
  it('cannot touch another user’s songbook', async () => {
    const one = await register('one@example.com');
    const two = await register('two@example.com');
    const book = (await api(one.cookie).post('/api/songbooks', { name: 'Mine' })).json().songbook;
    expect((await api(two.cookie).patch(`/api/songbooks/${book.id}`, { name: 'Stolen' })).statusCode).toBe(403);
    expect((await api(two.cookie).del(`/api/songbooks/${book.id}`)).statusCode).toBe(403);
  });
  it('stores private songs, converting capo shapes to concert pitch', async () => {
    const { cookie } = await register('me@example.com');
    const text = `Verse 1:\nG        C       D\nMy own little song here\n`;
    const res = (await api(cookie).post('/api/my-songs', { title: 'My Song', artistName: 'Me', capo: 2, chordsAreShapes: true, chordpro: text })).json();
    expect(res.arrangement.key).toBe('A');
    expect(res.arrangement.capo).toBe(2);
    expect(res.arrangement.chordpro).toContain('[A]My own');
    expect(res.arrangement.chordpro).toContain('{start_of_verse: Verse 1}');
    const lib = (await api(cookie).get('/api/library')).json();
    expect(lib.mySongs.map((s: { title: string }) => s.title)).toEqual(['My Song']);
    // Not public, not visible to others.
    const cat = (await api().get('/api/catalog')).json();
    expect(cat.songs.some((s: { title: string }) => s.title === 'My Song')).toBe(false);
    expect(cat.artists.some((a: { name: string }) => a.name === 'Me')).toBe(false);
    expect((await api().get('/api/artists/me')).statusCode).toBe(404);
    const other = await register('other@example.com');
    expect((await api(other.cookie).get(`/api/songs/${res.song.slug}`)).statusCode).toBe(404);
    // Reviewers can open private songs only while they are awaiting review.
    const rev = await reviewer();
    expect((await api(rev.cookie).get(`/api/songs/${res.song.slug}`)).statusCode).toBe(404);
    expect((await api(cookie).get(`/api/songs/${res.song.slug}`)).statusCode).toBe(200);
    expect((await api(other.cookie).del(`/api/my-songs/${res.song.id}`)).statusCode).toBe(403);
    expect((await api(cookie).del(`/api/my-songs/${res.song.id}`)).statusCode).toBe(200);
  });
});

describe('guitar academy', () => {
  it('stores progress per user, sanitised, and only for that user', async () => {
    expect((await api().get('/api/academy')).statusCode).toBe(401);
    const a = await register('learner@example.com');
    const empty = (await api(a.cookie).get('/api/academy')).json().academy;
    expect(empty.profile).toBeNull();
    const state = {
      ...empty,
      profile: { level: 'beginner', goals: ['kumzitz', 'not-a-goal'], weeklyGoalMinutes: 90, dailyMinutes: 15, onboardedAt: '2026-03-01T10:00:00.000Z' },
      chords: { Em: { startedAt: '2026-03-01T10:00:00.000Z', lastAt: '2026-03-01T10:00:00.000Z', practiceSeconds: 90, drills: 1, checks: [], bestChanges: 31, confidence: 9 } },
      log: [{ at: '2026-03-01T10:00:00.000Z', day: '2026-03-01', kind: 'chord', seconds: 90 }],
    };
    const saved = (await api(a.cookie).put('/api/academy', { academy: state })).json().academy;
    expect(saved.profile.goals).toEqual(['kumzitz']);
    expect(saved.chords.Em.confidence).toBe(5);
    expect((await api(a.cookie).get('/api/academy')).json().academy.chords.Em.bestChanges).toBe(31);
    const b = await register('other@example.com');
    expect((await api(b.cookie).get('/api/academy')).json().academy.chords).toEqual({});
    expect((await api(a.cookie).put('/api/academy', { academy: 'nope' })).statusCode).toBe(400);
  });
  it('lists the chord shapes a learner plays for each song', async () => {
    const cat = (await api().get('/api/catalog')).json();
    const nachamu = cat.songs.find((x: { slug: string }) => x.slug === 'nachamu--shlomo-carlebach');
    expect(nachamu.shapes).toEqual(expect.arrayContaining(['Em', 'D']));
  });
});

describe('community workflow', () => {
  it('new song: pending → approved, visible with community status', async () => {
    const user = await register('sub@example.com', 'Shmuel');
    const rev = await reviewer();
    const sub = (await api(user.cookie).post('/api/submissions', {
      type: 'new-song',
      payload: { title: 'A Niggun of My Own', artistName: 'Shmuel', key: 'Am', chordpro: '[Am]My own words [E7]here [Am]now', lyricsAuthorised: true, rightsConfirmation: 'I wrote these words and this melody.' },
    })).json().submission;
    expect(sub.status).toBe('pending');
    let cat = (await api().get('/api/catalog')).json();
    expect(cat.songs.some((s: { title: string }) => s.title === 'A Niggun of My Own')).toBe(false);
    // Regular users can't review.
    expect((await api(user.cookie).get('/api/admin/submissions')).statusCode).toBe(403);
    const queue = (await api(rev.cookie).get('/api/admin/submissions')).json().submissions;
    expect(queue.map((s: { id: string }) => s.id)).toContain(sub.id);
    const approved = (await api(rev.cookie).post(`/api/admin/submissions/${sub.id}/approve`, { status: 'community' })).json().submission;
    expect(approved.status).toBe('approved');
    cat = (await api().get('/api/catalog')).json();
    const song = cat.songs.find((s: { title: string }) => s.title === 'A Niggun of My Own');
    expect(song.status).toBe('community');
    const detail = (await api().get(`/api/songs/${song.slug}`)).json();
    expect(detail.arrangements[0].chordpro).toContain('My own words');
  });
  it('never stores lyrics without a rights confirmation', async () => {
    const user = await register('nolyrics@example.com');
    const sub = (await api(user.cookie).post('/api/submissions', {
      type: 'arrangement',
      payload: { songId: 's-hinei-onoichi', chordpro: '[E]Some copyrighted words [Am]here', lyricsAuthorised: true },
    })).json().submission;
    const arr = store.db.prepare('SELECT chordpro, lyrics_authorised FROM arrangements WHERE id = ?').get(sub.payload.arrangementId) as { chordpro: string; lyrics_authorised: number };
    expect(arr.chordpro).not.toContain('copyrighted');
    expect(arr.chordpro).toContain('[E]');
    expect(arr.lyrics_authorised).toBe(0);
  });
  it('pending arrangements are visible only to the submitter and reviewers; rejection removes them', async () => {
    const user = await register('pend@example.com');
    const rev = await reviewer();
    const sub = (await api(user.cookie).post('/api/submissions', { type: 'easier-version', payload: { songId: 's-neshoma', chordpro: '[Em] [B7] [Em]' } })).json().submission;
    const count = async (cookie?: string) => (await api(cookie).get('/api/songs/neshoma')).json().arrangements.length;
    expect(await count()).toBe(1);
    expect(await count(user.cookie)).toBe(2);
    expect(await count(rev.cookie)).toBe(2);
    expect((await api(rev.cookie).post(`/api/admin/submissions/${sub.id}/reject`, {})).statusCode).toBe(400);
    await api(rev.cookie).post(`/api/admin/submissions/${sub.id}/reject`, { note: 'Duplicate of the existing chart.' });
    expect(await count(user.cookie)).toBe(1);
    const mine = (await api(user.cookie).get('/api/submissions/mine')).json().submissions;
    expect(mine[0].status).toBe('rejected');
    expect(mine[0].reviewNote).toBe('Duplicate of the existing chart.');
  });
  it('applies an approved correction and keeps a revision', async () => {
    const user = await register('fix@example.com');
    const rev = await reviewer();
    const sub = (await api(user.cookie).post('/api/submissions', {
      type: 'correction', payload: { songId: 's-yehi-shalom', arrangementId: 'r-yehi-shalom', chordpro: 'Ye[Am]hi sha[F]lom (corrected)', lyricsAuthorised: true, rightsConfirmation: 'Correction of the book chart' },
    })).json().submission;
    await api(rev.cookie).post(`/api/admin/submissions/${sub.id}/approve`, { status: 'verified' });
    const arr = (await api().get('/api/songs/yehi-shalom')).json().arrangements[0];
    expect(arr.chordpro).toContain('(corrected)');
    expect(arr.status).toBe('verified');
    const revs = store.db.prepare("SELECT * FROM arrangement_revisions WHERE arrangement_id = 'r-yehi-shalom'").all();
    expect(revs).toHaveLength(1);
  });
  it('dedupes song requests into votes', async () => {
    const one = await register('r1@example.com');
    const two = await register('r2@example.com');
    await api(one.cookie).post('/api/submissions', { type: 'request', payload: { title: 'Lema’an Achai', artistName: 'Ishay Ribo' } });
    await api(two.cookie).post('/api/submissions', { type: 'request', payload: { title: "Lema'an Achai", artistName: 'ishay ribo' } });
    const reqs = (await api().get('/api/requests')).json().requests;
    expect(reqs).toHaveLength(1);
    expect(reqs[0].votes).toBe(2);
  });
  it('rates and reports arrangements; reviewers resolve and verify', async () => {
    const user = await register('rate@example.com');
    const rev = await reviewer();
    await api(user.cookie).post('/api/arrangements/r-vezakeini/rating', { stars: 5 });
    await api(rev.cookie).post('/api/arrangements/r-vezakeini/rating', { stars: 4 });
    const arr = (await api().get('/api/songs/vezakeini')).json().arrangements[0];
    expect(arr.rating).toEqual({ average: 4.5, count: 2 });
    const rep = (await api(user.cookie).post('/api/arrangements/r-vezakeini/reports', { reason: 'wrong-chord', details: 'Chorus bar 3 should be C' })).json().report;
    const open = (await api(rev.cookie).get('/api/admin/reports')).json().reports;
    expect(open.map((r: { id: string }) => r.id)).toContain(rep.id);
    await api(rev.cookie).post(`/api/admin/reports/${rep.id}/resolve`);
    expect((await api(rev.cookie).get('/api/admin/reports')).json().reports).toHaveLength(0);
    await api(rev.cookie).patch('/api/admin/arrangements/r-vezakeini', { status: 'verified' });
    expect((await api().get('/api/songs/vezakeini')).json().arrangements[0].status).toBe('verified');
  });

  it('lists copyright reports first and lets a reviewer hide and restore an arrangement', async () => {
    const user = await register('takedown@example.com');
    const rev = await reviewer();
    await api(user.cookie).post('/api/arrangements/r-ani-maamin/reports', { reason: 'wrong-lyrics', details: 'Verse 2 typo' });
    const cr = (await api(user.cookie).post('/api/arrangements/r-ani-maamin/reports', { reason: 'copyright', details: 'I hold the rights to this arrangement' })).json().report;
    const open = (await api(rev.cookie).get('/api/admin/reports')).json().reports;
    expect(open[0].id).toBe(cr.id);

    expect((await api(user.cookie).patch('/api/admin/arrangements/r-ani-maamin', { status: 'pending' })).statusCode).toBe(403);
    await api(rev.cookie).patch('/api/admin/arrangements/r-ani-maamin', { status: 'pending' });
    expect((await api().get('/api/songs/ani-maamin')).json().arrangements).toEqual([]);
    const summary = (await api().get('/api/catalog')).json().songs.find((x: { slug: string }) => x.slug === 'ani-maamin');
    expect(summary.arrangementCount).toBe(0);
    // Reviewers still see it, so they can restore it.
    expect((await api(rev.cookie).get('/api/songs/ani-maamin')).json().arrangements).toHaveLength(1);
    await api(rev.cookie).patch('/api/admin/arrangements/r-ani-maamin', { status: 'unverified' });
    expect((await api().get('/api/songs/ani-maamin')).json().arrangements).toHaveLength(1);
  });
});
