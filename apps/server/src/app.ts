/**
 * HTTP API (Fastify). All routes are under /api; the built web app is served
 * from the same origin so session cookies stay first-party.
 *
 * Security:
 *  - Sessions: HttpOnly, SameSite=Lax cookie holding an opaque token; only its hash is stored.
 *  - CSRF: every state-changing request must carry the custom header
 *    "X-Kinor-Client" (browsers can't send it cross-site without a CORS preflight).
 *  - Input validation with zod on every body; consistent JSON errors.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import { z } from 'zod';
import { SearchIndex, suggest, type User } from '@kinor/core';
import { type DB } from './db.js';
import { Store, BadRequest, Forbidden, NotFound } from './store.js';
import { RateLimiter, hashPassword, hashToken, newToken, passwordProblem, verifyPassword } from './auth.js';

const COOKIE = 'kinor_session';

export interface AppOptions {
  db: DB;
  staticDir?: string;
  secureCookies?: boolean;
  logger?: boolean;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: User;
  }
}

const kind = z.enum(['custom', 'shabbos', 'kumzitz', 'wedding', 'yom-tov', 'setlist']);
const settingsSchema = z.object({
  transpose: z.number().int().min(-11).max(11).optional(),
  capo: z.union([z.number().int().min(0).max(12), z.literal('auto')]).optional(),
  level: z.enum(['beginner', 'intermediate', 'original']).optional(),
  arrangementId: z.string().max(80).optional(),
});
const payloadSchema = z.object({
  songId: z.string().max(80).optional(),
  arrangementId: z.string().max(80).optional(),
  title: z.string().max(200).optional(),
  titleHebrew: z.string().max(200).optional(),
  artistName: z.string().max(200).optional(),
  categories: z.array(z.string().max(40)).max(10).optional(),
  language: z.enum(['hebrew', 'yiddish', 'english', 'aramaic', 'ladino', 'instrumental', 'other']).optional(),
  key: z.string().max(30).optional(),
  capo: z.number().int().min(0).max(12).optional(),
  chordsAreShapes: z.boolean().optional(),
  bpm: z.number().int().min(20).max(300).optional(),
  time: z.enum(['4/4', '3/4', '6/8', '2/4']).optional(),
  chordpro: z.string().max(60_000).optional(),
  lyricsAuthorised: z.boolean().optional(),
  rightsConfirmation: z.string().max(500).optional(),
  notes: z.string().max(2000).optional(),
});

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 512 * 1024, trustProxy: true });
  const store = new Store(opts.db);
  store.seedIfEmpty();
  const authLimiter = new RateLimiter(20, 10 * 60_000);
  const writeLimiter = new RateLimiter(120, 60_000);

  let index: SearchIndex | null = null;
  let indexVersion = '';
  const searchIndex = () => {
    const cat = store.catalog();
    if (!index || indexVersion !== cat.version) { index = new SearchIndex(cat.songs); indexVersion = cat.version; }
    return index;
  };

  await app.register(cookie);

  app.setErrorHandler((err: Error & { status?: number; statusCode?: number }, _req, reply) => {
    if (err instanceof z.ZodError) {
      return reply.status(400).send({ error: 'Invalid request', details: err.issues.map((i) => `${i.path.join('.')}: ${i.message}`) });
    }
    const status = err.status ?? err.statusCode ?? 500;
    if (status >= 500) app.log.error(err);
    return reply.status(status).send({ error: status >= 500 ? 'Something went wrong on our side.' : err.message });
  });

  // Resolve the session user on every API request; enforce the CSRF header on writes.
  app.addHook('onRequest', async (req, reply) => {
    if (!req.url.startsWith('/api/')) return;
    const token = req.cookies[COOKIE];
    if (token) req.user = store.sessionUser(hashToken(token));
    if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
      if (req.headers['x-kinor-client'] !== 'web') return reply.status(403).send({ error: 'Missing client header' });
      if (!writeLimiter.allow(req.ip)) return reply.status(429).send({ error: 'Too many requests, slow down a little.' });
    }
  });

  const requireUser = (req: FastifyRequest): User => {
    if (!req.user) throw Object.assign(new Error('Please sign in first.'), { status: 401 });
    return req.user;
  };
  const requireReviewer = (req: FastifyRequest): User => {
    const u = requireUser(req);
    if (u.role !== 'admin' && u.role !== 'reviewer') throw new Forbidden('Reviewers only');
    return u;
  };
  const setSession = (reply: FastifyReply, userId: string) => {
    const token = newToken();
    store.createSession(hashToken(token), userId);
    reply.setCookie(COOKIE, token, { path: '/', httpOnly: true, sameSite: 'lax', secure: !!opts.secureCookies, maxAge: 30 * 86400 });
  };

  // ── Public catalogue ───────────────────────────────────────────────────────
  app.get('/api/health', async () => ({ ok: true, ...store.stats() }));

  app.get('/api/catalog', async (req, reply) => {
    const cat = store.catalog();
    reply.header('Cache-Control', 'no-cache');
    reply.header('ETag', `"${cat.version}"`);
    if (req.headers['if-none-match'] === `"${cat.version}"`) return reply.status(304).send();
    return cat;
  });

  app.get('/api/songs/:slug', async (req) => store.songDetail((req.params as { slug: string }).slug, req.user));

  app.get('/api/artists/:slug', async (req) => {
    const slug = (req.params as { slug: string }).slug;
    const artist = store.catalog().artists.find((a) => a.slug === slug);
    if (!artist) throw new NotFound('Artist not found');
    return { artist, songs: store.catalog().songs.filter((s) => s.artists.some((a) => a.id === artist.id)) };
  });

  app.get('/api/search', async (req) => {
    const q = z.object({
      q: z.string().max(200).default(''),
      category: z.string().max(40).optional(),
      key: z.string().max(20).optional(),
      difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']).optional(),
      playable: z.enum(['1', '0']).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(30),
    }).parse(req.query);
    const hits = searchIndex().search(q.q, { category: q.category, key: q.key, difficulty: q.difficulty, playableOnly: q.playable === '1' }, q.limit);
    return { hits: hits.map((h) => ({ score: h.score, matched: h.matched, song: { ...h.song, lyricIndex: undefined } })) };
  });

  app.get('/api/suggest', async (req) => {
    const { q } = z.object({ q: z.string().max(100).default('') }).parse(req.query);
    const cat = store.catalog();
    return { suggestions: suggest(searchIndex(), cat.artists, cat.categories, q) };
  });

  app.get('/api/requests', async () => ({ requests: store.topRequests() }));

  app.get('/api/shared/:token', async (req) => store.sharedSongbook((req.params as { token: string }).token));

  // ── Auth ───────────────────────────────────────────────────────────────────
  app.post('/api/auth/register', async (req, reply) => {
    if (!authLimiter.allow(req.ip)) return reply.status(429).send({ error: 'Too many attempts. Try again in a few minutes.' });
    const body = z.object({ email: z.string().email().max(200), password: z.string(), displayName: z.string().trim().min(1).max(60) }).parse(req.body);
    const problem = passwordProblem(body.password);
    if (problem) throw new BadRequest(problem);
    if (store.userByEmail(body.email)) throw Object.assign(new Error('An account with this email already exists.'), { status: 409 });
    const user = store.createUser(body.email, body.displayName, await hashPassword(body.password));
    setSession(reply, user.id);
    return { user };
  });

  app.post('/api/auth/login', async (req, reply) => {
    if (!authLimiter.allow(req.ip)) return reply.status(429).send({ error: 'Too many attempts. Try again in a few minutes.' });
    const body = z.object({ email: z.string().max(200), password: z.string().max(200) }).parse(req.body);
    const found = store.userByEmail(body.email);
    const ok = found ? await verifyPassword(body.password, found.passwordHash) : await verifyPassword(body.password, 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAA');
    if (!found || !ok) return reply.status(401).send({ error: 'Email or password is incorrect.' });
    setSession(reply, found.id);
    const { passwordHash: _ph, ...user } = found;
    return { user };
  });

  app.post('/api/auth/logout', async (req, reply) => {
    const token = req.cookies[COOKIE];
    if (token) store.deleteSession(hashToken(token));
    reply.clearCookie(COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/me', async (req) => ({ user: req.user ?? null }));

  app.patch('/api/me', async (req) => {
    const u = requireUser(req);
    const body = z.object({ displayName: z.string().trim().min(1).max(60).optional(), skillLevel: z.enum(['beginner', 'intermediate', 'advanced']).optional() }).parse(req.body);
    return { user: store.updateUser(u.id, body) };
  });

  // ── Personal library ───────────────────────────────────────────────────────
  // ── Guitar Academy progress ────────────────────────────────────────────────
  app.get('/api/academy', async (req) => ({ academy: store.academy(requireUser(req).id) }));
  app.put('/api/academy', { bodyLimit: 1024 * 1024 }, async (req) => {
    const body = z.object({ academy: z.record(z.string(), z.unknown()) }).parse(req.body);
    return { academy: store.saveAcademy(requireUser(req).id, body.academy) };
  });

  app.get('/api/library', async (req) => {
    const u = requireUser(req);
    return { library: store.library(u.id), mySongs: store.privateCatalog(u.id) };
  });

  app.put('/api/favourites/:songId', async (req) => {
    store.setFavourite(requireUser(req).id, (req.params as { songId: string }).songId, true);
    return { ok: true };
  });
  app.delete('/api/favourites/:songId', async (req) => {
    store.setFavourite(requireUser(req).id, (req.params as { songId: string }).songId, false);
    return { ok: true };
  });

  app.post('/api/recent', async (req) => {
    const body = z.object({ songId: z.string().max(80), arrangementId: z.string().max(80).optional() }).parse(req.body);
    store.recordPlay(requireUser(req).id, body.songId, body.arrangementId);
    return { ok: true };
  });

  app.put('/api/settings/:songId', async (req) => {
    store.saveSettings(requireUser(req).id, (req.params as { songId: string }).songId, settingsSchema.parse(req.body));
    return { ok: true };
  });

  app.put('/api/chord-preferences', async (req) => {
    const body = z.object({ chordKey: z.string().max(40), frets: z.string().regex(/^(x|\d{1,2})(,(x|\d{1,2})){5}$/).nullable() }).parse(req.body);
    store.saveChordPreference(requireUser(req).id, body.chordKey, body.frets);
    return { ok: true };
  });

  app.post('/api/songbooks', async (req) => {
    const body = z.object({ name: z.string().trim().min(1).max(80), kind: kind.default('custom'), description: z.string().max(500).optional() }).parse(req.body);
    return { songbook: store.createSongbook(requireUser(req).id, body.name, body.kind, body.description) };
  });
  app.patch('/api/songbooks/:id', async (req) => {
    const body = z.object({
      name: z.string().trim().min(1).max(80).optional(), description: z.string().max(500).optional(), kind: kind.optional(),
      items: z.array(z.object({ songId: z.string().max(80), arrangementId: z.string().max(80).optional(), settings: settingsSchema.optional() })).max(500).optional(),
    }).parse(req.body);
    return { songbook: store.updateSongbook(requireUser(req).id, (req.params as { id: string }).id, body) };
  });
  app.post('/api/songbooks/:id/items', async (req) => {
    const body = z.object({ songId: z.string().max(80), arrangementId: z.string().max(80).optional() }).parse(req.body);
    return { songbook: store.addToSongbook(requireUser(req).id, (req.params as { id: string }).id, body.songId, body.arrangementId) };
  });
  app.delete('/api/songbooks/:id/items/:songId', async (req) => {
    const p = req.params as { id: string; songId: string };
    return { songbook: store.removeFromSongbook(requireUser(req).id, p.id, p.songId) };
  });
  app.delete('/api/songbooks/:id', async (req) => {
    store.deleteSongbook(requireUser(req).id, (req.params as { id: string }).id);
    return { ok: true };
  });
  app.post('/api/songbooks/:id/share', async (req) => {
    const body = z.object({ shared: z.boolean() }).parse(req.body);
    return { songbook: store.shareSongbook(requireUser(req).id, (req.params as { id: string }).id, body.shared, newToken(12)) };
  });

  app.post('/api/my-songs', async (req) => {
    const r = store.createPersonalSong(requireUser(req), payloadSchema.parse(req.body));
    return { song: r.song, arrangement: r.arrangement };
  });
  app.patch('/api/my-songs/:songId', async (req) => {
    store.updatePersonalSong(requireUser(req), (req.params as { songId: string }).songId, payloadSchema.parse(req.body));
    return { ok: true };
  });
  app.delete('/api/my-songs/:songId', async (req) => {
    store.deletePersonalSong(requireUser(req), (req.params as { songId: string }).songId);
    return { ok: true };
  });

  // ── Community ──────────────────────────────────────────────────────────────
  app.post('/api/submissions', async (req) => {
    const body = z.object({ type: z.enum(['new-song', 'arrangement', 'correction', 'easier-version', 'request']), payload: payloadSchema }).parse(req.body);
    return { submission: store.submit(requireUser(req), body.type, body.payload) };
  });
  app.get('/api/submissions/mine', async (req) => ({ submissions: store.submissionsBy(requireUser(req).id) }));

  app.post('/api/arrangements/:id/rating', async (req) => {
    const { stars } = z.object({ stars: z.number().int().min(1).max(5) }).parse(req.body);
    store.rate(requireUser(req).id, (req.params as { id: string }).id, stars);
    return { ok: true };
  });
  app.post('/api/arrangements/:id/reports', async (req) => {
    const body = z.object({ reason: z.enum(['wrong-chord', 'wrong-lyrics', 'wrong-key', 'copyright', 'other']), details: z.string().max(2000).default('') }).parse(req.body);
    return { report: store.report(req.user?.id ?? null, (req.params as { id: string }).id, body.reason, body.details) };
  });

  // ── Review & moderation ────────────────────────────────────────────────────
  app.get('/api/admin/submissions', async (req) => {
    requireReviewer(req);
    const { status } = z.object({ status: z.enum(['pending', 'approved', 'rejected']).default('pending') }).parse(req.query);
    return { submissions: store.submissions(status) };
  });
  app.post('/api/admin/submissions/:id/approve', async (req) => {
    const body = z.object({ status: z.enum(['community', 'verified']).default('community'), note: z.string().max(1000).optional() }).parse(req.body ?? {});
    return { submission: store.approve(requireReviewer(req), (req.params as { id: string }).id, body.status, body.note) };
  });
  app.post('/api/admin/submissions/:id/reject', async (req) => {
    const body = z.object({ note: z.string().trim().min(1, 'Please tell the submitter why').max(1000) }).parse(req.body);
    return { submission: store.reject(requireReviewer(req), (req.params as { id: string }).id, body.note) };
  });
  app.patch('/api/admin/arrangements/:id', async (req) => {
    const body = z.object({ status: z.enum(['verified', 'community', 'unverified', 'pending']) }).parse(req.body);
    store.setArrangementStatus(requireReviewer(req), (req.params as { id: string }).id, body.status);
    return { ok: true };
  });
  app.get('/api/admin/reports', async (req) => {
    requireReviewer(req);
    return { reports: store.reports('open') };
  });
  app.post('/api/admin/reports/:id/resolve', async (req) => {
    store.resolveReport(requireReviewer(req), (req.params as { id: string }).id);
    return { ok: true };
  });
  app.get('/api/admin/stats', async (req) => {
    requireReviewer(req);
    return store.stats();
  });

  app.all('/api/*', async (_req, reply) => reply.status(404).send({ error: 'Not found' }));

  // ── Web app ────────────────────────────────────────────────────────────────
  if (opts.staticDir && existsSync(join(opts.staticDir, 'index.html'))) {
    await app.register(fastifyStatic, { root: opts.staticDir, wildcard: false, index: ['index.html'] });
    // The whole app as one HTML file (built by `npm run build:preview`), for keeping on a device.
    const single = join(opts.staticDir, '..', 'dist-preview', 'index.html');
    app.get('/download/kinor.html', async (_req, reply) => {
      if (!existsSync(single)) return reply.status(404).send({ error: 'The single-file app has not been built yet. Run npm run build:preview.' });
      return reply
        .header('Content-Disposition', 'attachment; filename="Kinor.html"')
        .type('text/html; charset=utf-8')
        .send(readFileSync(single));
    });
    app.setNotFoundHandler((req, reply) => {
      if (req.method === 'GET' && !req.url.startsWith('/api/')) return reply.type('text/html').sendFile('index.html');
      return reply.status(404).send({ error: 'Not found' });
    });
  }

  return app;
}
