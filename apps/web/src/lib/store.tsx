/** App-wide state: the API, catalogue, signed-in user, personal library and toasts. */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { SearchIndex, type Catalog, type SongSettings, type SongSummary, type User } from '@kinor/core';
import { ApiError, HttpApi, type Api, type LibraryState } from './api';
import { LocalApi } from './local-api';
import { navigate } from './router';
import { getPrefs, setPrefs } from './prefs';

interface Toast { id: number; text: string; action?: { label: string; run: () => void } }

interface AppState {
  api: Api;
  catalog: Catalog | null;
  catalogError: string | null;
  index: SearchIndex | null;
  user: User | null;
  userLoaded: boolean;
  lib: LibraryState | null;
  setUser(u: User | null): void;
  reloadLibrary(): Promise<void>;
  reloadCatalog(): Promise<void>;
  toast(text: string, action?: Toast['action']): void;
  /** Run an action; show its error as a toast. Returns undefined on failure (and `true` for void actions that succeed). */
  run<T>(fn: () => Promise<T>, success?: string): Promise<T | undefined>;
  /** True if the person can save to a library; otherwise explains and offers sign-in. */
  canSave(what: string): boolean;
  songById(id: string): SongSummary | undefined;
  isFavourite(songId: string): boolean;
  toggleFavourite(songId: string): Promise<void>;
  settingsFor(songId: string): SongSettings;
  saveSettings(songId: string, s: SongSettings): void;
  toasts: Toast[];
  dismissToast(id: number): void;
}

const Ctx = createContext<AppState | null>(null);

export function useApp(): AppState {
  const c = useContext(Ctx);
  if (!c) throw new Error('useApp outside provider');
  return c;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const api = useMemo<Api>(() => (__KINOR_MODE__ === 'local' ? new LocalApi() : new HttpApi()), []);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [userLoaded, setUserLoaded] = useState(false);
  const [lib, setLib] = useState<LibraryState | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastId = useRef(0);

  const toast = useCallback((text: string, action?: Toast['action']) => {
    const id = ++toastId.current;
    setToasts((t) => [...t.slice(-2), { id, text, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 7000 : 3800);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const reloadCatalog = useCallback(async () => {
    try {
      setCatalog(await api.catalog());
      setCatalogError(null);
    } catch (e) {
      setCatalogError(e instanceof Error ? e.message : 'Could not load the catalogue');
    }
  }, [api]);

  const reloadLibrary = useCallback(async () => {
    if (!user) { setLib(null); return; }
    try { setLib(await api.library()); } catch (e) { if (!(e instanceof ApiError && e.status === 401)) console.warn(e); }
  }, [api, user]);

  useEffect(() => { void reloadCatalog(); }, [reloadCatalog]);
  useEffect(() => {
    api.me().then(setUser).catch(() => setUser(null)).finally(() => setUserLoaded(true));
  }, [api]);
  useEffect(() => { void reloadLibrary(); }, [reloadLibrary]);

  const index = useMemo(() => {
    if (!catalog) return null;
    const mine = lib?.mySongs ?? [];
    return new SearchIndex([...catalog.songs, ...mine]);
  }, [catalog, lib?.mySongs]);

  const run = useCallback(async <T,>(fn: () => Promise<T>, success?: string) => {
    try {
      const out = await fn();
      if (success) toast(success);
      // Actions without a result resolve to `true`, so callers can tell success from failure.
      return (out === undefined ? true : out) as T;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Something went wrong');
      return undefined;
    }
  }, [toast]);

  const canSave = useCallback((what: string) => {
    if (user) return true;
    if (!userLoaded) { toast('Still checking your account. Try again in a moment.'); return false; }
    toast(`Sign in to ${what}.`, { label: 'Sign in', run: () => navigate('account') });
    return false;
  }, [user, userLoaded, toast]);

  const songById = useCallback((id: string) => catalog?.songs.find((s) => s.id === id) ?? lib?.mySongs.find((s) => s.id === id), [catalog, lib]);

  const isFavourite = useCallback((songId: string) => !!lib?.library.favourites.includes(songId), [lib]);

  const toggleFavourite = useCallback(async (songId: string) => {
    if (!canSave('save favourites')) return;
    const on = !lib?.library.favourites.includes(songId);
    // Optimistic update.
    setLib((l) => l && { ...l, library: { ...l.library, favourites: on ? [songId, ...l.library.favourites] : l.library.favourites.filter((x) => x !== songId) } });
    const ok = await run(() => api.setFavourite(songId, on));
    if (ok === undefined) await reloadLibrary();
    else toast(on ? 'Added to favourites' : 'Removed from favourites');
  }, [api, canSave, lib, reloadLibrary, run, toast]);

  const settingsFor = useCallback((songId: string): SongSettings => {
    if (user && lib) return lib.library.settings[songId] ?? {};
    return getPrefs().guestSettings[songId] ?? {};
  }, [user, lib]);

  const saveTimers = useRef(new Map<string, number>());
  const saveSettings = useCallback((songId: string, s: SongSettings) => {
    if (user) {
      setLib((l) => l && { ...l, library: { ...l.library, settings: { ...l.library.settings, [songId]: s } } });
      const prev = saveTimers.current.get(songId);
      if (prev) clearTimeout(prev);
      saveTimers.current.set(songId, window.setTimeout(() => { void api.saveSettings(songId, s).catch(() => undefined); }, 600));
    } else {
      setPrefs((p) => ({ guestSettings: { ...p.guestSettings, [songId]: s } }));
    }
  }, [api, user]);

  const value: AppState = {
    api, catalog, catalogError, index, user, userLoaded, lib, setUser, reloadLibrary, reloadCatalog, toast, run, canSave, songById,
    isFavourite, toggleFavourite, settingsFor, saveSettings, toasts, dismissToast,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Load something asynchronously, re-running when deps change. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | undefined; error: Error | undefined; loading: boolean; reload: () => void } {
  const [state, setState] = useState<{ data?: T; error?: Error; loading: boolean }>({ loading: true });
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ data: s.data, loading: true }));
    fn().then((data) => alive && setState({ data, loading: false }), (error) => alive && setState({ error, loading: false }));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data: state.data, error: state.error, loading: state.loading, reload: () => setN((x) => x + 1) };
}
