/**
 * Guitar Academy state for the web app: one AcademyState, loaded from the account
 * (server) or this device (guests and the preview), saved shortly after each change.
 * When a guest signs in, their device progress is merged into the account.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ACHIEVEMENTS, type AcademyState, awardAchievements, emptyAcademy, hasProgress, mergeAcademy, normalizeAcademy, update,
} from '@kinor/core';
import { useApp } from './store';

const GUEST_KEY = 'kinor:academy:guest:v1';

function readGuest(): AcademyState {
  try { return normalizeAcademy(JSON.parse(localStorage.getItem(GUEST_KEY) ?? 'null')); } catch { return emptyAcademy(); }
}
function writeGuest(s: AcademyState) {
  try { localStorage.setItem(GUEST_KEY, JSON.stringify(s)); } catch { /* storage blocked: keep in memory */ }
}
function clearGuest() {
  try { localStorage.removeItem(GUEST_KEY); } catch { /* ignore */ }
}

interface AcademyCtx {
  state: AcademyState;
  loaded: boolean;
  /** Where progress is kept, for honest wording in the UI. */
  where: 'account' | 'device';
  /** Apply a change; achievements are awarded and the result is saved. */
  change(fn: (s: AcademyState) => void): void;
  /** Replace everything (used by "reset progress"). */
  reset(): void;
}

const Ctx = createContext<AcademyCtx | null>(null);

export function useAcademy(): AcademyCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAcademy outside provider');
  return c;
}

export function AcademyProvider({ children }: { children: ReactNode }) {
  const { api, user, userLoaded, toast } = useApp();
  const where: 'account' | 'device' = api.mode === 'server' && user ? 'account' : 'device';
  const [state, setState] = useState<AcademyState>(emptyAcademy);
  const [loaded, setLoaded] = useState(false);
  const latest = useRef(state);
  latest.current = state;
  const timer = useRef<number | null>(null);
  const pending = useRef(false);

  // Load whenever the account changes.
  useEffect(() => {
    if (!userLoaded) return;
    let alive = true;
    setLoaded(false);
    (async () => {
      let s: AcademyState;
      if (api.mode === 'local') {
        s = await api.academy();
      } else if (user) {
        s = await api.academy().catch(() => emptyAcademy());
        const guest = readGuest();
        if (hasProgress(guest)) {
          s = mergeAcademy(s, guest);
          try {
            s = await api.saveAcademy(s);
            clearGuest();
            toast('Your practice on this device was added to your account.');
          } catch { /* keep the guest copy for next time */ }
        }
      } else {
        s = readGuest();
      }
      if (alive) { setState(s); setLoaded(true); }
    })();
    return () => { alive = false; };
  }, [api, user?.id, userLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const flush = useCallback(async () => {
    timer.current = null;
    if (!pending.current) return;
    pending.current = false;
    const s = latest.current;
    if (where === 'account' || api.mode === 'local') {
      try { await api.saveAcademy(s); } catch { pending.current = true; toast('Could not save your Academy progress. It will retry with your next change.'); }
    } else {
      writeGuest(s);
    }
  }, [api, where, toast]);

  // Save before the page goes away.
  useEffect(() => {
    const onHide = () => { if (pending.current) void flush(); };
    window.addEventListener('pagehide', onHide);
    return () => { window.removeEventListener('pagehide', onHide); onHide(); };
  }, [flush]);

  const change = useCallback((fn: (s: AcademyState) => void) => {
    let fresh: string[] = [];
    const next = update(latest.current, (s) => { fn(s); fresh = awardAchievements(s); });
    latest.current = next;
    setState(next);
    pending.current = true;
    if (timer.current) clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush(); }, 700);
    for (const id of fresh) {
      const a = ACHIEVEMENTS.find((x) => x.id === id);
      if (a) toast(`Achievement: ${a.title}. ${a.detail}`);
    }
  }, [flush, toast]);

  const reset = useCallback(() => {
    const next = { ...emptyAcademy(), updatedAt: new Date().toISOString() };
    latest.current = next;
    setState(next);
    pending.current = true;
    void flush();
  }, [flush]);

  const value = useMemo(() => ({ state, loaded, where, change, reset }), [state, loaded, where, change, reset]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
