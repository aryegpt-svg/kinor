/**
 * A tiny router with two address styles:
 *  - path mode (the real app):   /song/hava-nagila, /search?q=…
 *  - hash mode (single-file preview): #song-hava-nagila
 * Hash mode only uses plain "#name" fragments made of ASCII letters, digits and
 * hyphens, so links survive being copied from a hosted preview.
 */
import { useEffect, useState, useSyncExternalStore } from 'react';

export type RouteName =
  'app' | 'home' | 'browse' | 'category' | 'artist' | 'search' | 'song' | 'play' | 'chords' | 'strumming' | 'tools'
  | 'library' | 'songbook' | 'shared' | 'new' | 'edit' | 'community' | 'review' | 'account' | 'about' | 'not-found'
  // Guitar Academy
  | 'academy' | 'lessons' | 'lesson' | 'trainer' | 'transitions' | 'strum-school' | 'practice' | 'learn' | 'theory' | 'progress' | 'assessment';

export interface Route {
  name: RouteName;
  param?: string;
  query: URLSearchParams;
}

// A few Academy routes work with or without a parameter (e.g. /trainer and /trainer/Am).
const WITH_PARAM: RouteName[] = ['category', 'artist', 'song', 'play', 'songbook', 'shared', 'edit', 'lesson', 'trainer', 'learn', 'theory', 'assessment'];
const NO_PARAM: RouteName[] = ['app', 'browse', 'search', 'chords', 'strumming', 'tools', 'library', 'new', 'community', 'review', 'account', 'about',
  'academy', 'lessons', 'trainer', 'transitions', 'strum-school', 'practice', 'learn', 'theory', 'progress'];

/** Academy routes, for navigation highlighting. */
export const ACADEMY_ROUTES: RouteName[] = ['academy', 'lessons', 'lesson', 'trainer', 'transitions', 'strum-school', 'practice', 'learn', 'theory', 'progress', 'assessment'];

export const hashMode = __KINOR_MODE__ === 'local';

function parsePath(pathname: string, search: string): Route {
  const query = new URLSearchParams(search);
  const parts = pathname.replace(/^\/+|\/+$/g, '').split('/').map(decodeURIComponent);
  if (!parts[0]) return { name: 'home', query };
  const [head, param] = parts;
  if (WITH_PARAM.includes(head as RouteName) && param) {
    if (head === 'song' && parts[2] === 'play') return { name: 'play', param, query };
    return { name: head as RouteName, param, query };
  }
  if (NO_PARAM.includes(head as RouteName)) return { name: head as RouteName, query };
  return { name: 'not-found', query };
}

function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, '');
  const query = new URLSearchParams();
  if (!h) return { name: 'home', query };
  if (NO_PARAM.includes(h as RouteName)) return { name: h as RouteName, query };
  for (const name of WITH_PARAM) {
    if (h.startsWith(name + '-')) return { name, param: h.slice(name.length + 1), query };
  }
  return { name: 'not-found', query };
}

/** In hash mode, extra state (like a search query) lives in memory, not in the URL. */
let memoryQuery = new URLSearchParams();

function current(): Route {
  if (hashMode) {
    const r = parseHash(location.hash);
    return { ...r, query: memoryQuery };
  }
  return parsePath(location.pathname, location.search);
}

let snapshot = current();
let snapshotKey = '';
const listeners = new Set<() => void>();
function emit() {
  snapshot = current();
  listeners.forEach((l) => l());
}
if (typeof window !== 'undefined') {
  window.addEventListener(hashMode ? 'hashchange' : 'popstate', emit);
}

export function href(name: RouteName, param?: string, query?: Record<string, string>): string {
  if (hashMode) {
    if (name === 'home') return '#';
    return '#' + (param ? `${name}-${param}` : name);
  }
  if (name === 'home') return '/';
  const path = name === 'play' ? `/song/${encodeURIComponent(param ?? '')}/play` : `/${name}${param ? '/' + encodeURIComponent(param) : ''}`;
  const qs = query && Object.keys(query).length ? '?' + new URLSearchParams(query).toString() : '';
  return path + qs;
}

export function navigate(name: RouteName, param?: string, query?: Record<string, string>, opts: { replace?: boolean } = {}) {
  const url = href(name, param, query);
  if (hashMode) {
    memoryQuery = new URLSearchParams(query ?? {});
    const target = url === '#' ? '' : url;
    if (location.hash === target || (target === '' && !location.hash)) {
      emit();
    } else if (opts.replace) {
      // Some sandboxed frames refuse history changes; fall back to a normal hash change.
      try { history.replaceState(null, '', target || location.pathname + location.search); emit(); } catch { location.hash = target; }
    } else {
      location.hash = target;
    }
  } else {
    if (opts.replace) history.replaceState(null, '', url);
    else history.pushState(null, '', url);
    emit();
  }
  if (!opts.replace) window.scrollTo({ top: 0 });
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => {
      const key = `${snapshot.name}|${snapshot.param ?? ''}|${snapshot.query.toString()}`;
      if (key !== snapshotKey) snapshotKey = key;
      return snapshot;
    },
  );
}

/** Intercept clicks on internal links so they don't reload the page. */
export function onLinkClick(e: React.MouseEvent<HTMLAnchorElement>) {
  if (hashMode) return; // hash links work natively
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.currentTarget;
  if (a.target && a.target !== '_self') return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin) return;
  e.preventDefault();
  history.pushState(null, '', url.pathname + url.search);
  emit();
  window.scrollTo({ top: 0 });
}

export function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (title) document.title = `${title} · Kinor`;
    return () => { document.title = 'Kinor Guitar Songbook'; };
  }, [title]);
}

export function useMediaQuery(q: string): boolean {
  const [m, setM] = useState(() => typeof matchMedia !== 'undefined' && matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    on();
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}
