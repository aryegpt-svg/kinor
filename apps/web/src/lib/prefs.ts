/** Display preferences that belong to this device (not synced): theme, sizes, handedness. */
import { useSyncExternalStore } from 'react';
import type { SongSettings } from '@kinor/core';

export interface Prefs {
  theme: 'system' | 'light' | 'dark';
  leftHanded: boolean;
  /** Show the chord shapes you play (with a capo) or the concert-pitch chords. */
  chordView: 'shapes' | 'concert';
  unicode: boolean;
  sheetSize: number;
  playSize: number;
  twoColumns: boolean;
  countIn: boolean;
  defaultLevel: 'profile' | 'beginner' | 'intermediate' | 'original';
  /** Song settings for people who are not signed in. */
  guestSettings: Record<string, SongSettings>;
  scrollSpeed: Record<string, number>;
}

const DEFAULTS: Prefs = {
  theme: 'system', leftHanded: false, chordView: 'shapes', unicode: true, sheetSize: 18, playSize: 28, twoColumns: false,
  countIn: true, defaultLevel: 'profile', guestSettings: {}, scrollSpeed: {},
};
const KEY = 'kinor:prefs:v1';

function read(): Prefs {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

let state = read();
const listeners = new Set<() => void>();

export function getPrefs(): Prefs { return state; }

export function setPrefs(patch: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) {
  const p = typeof patch === 'function' ? patch(state) : patch;
  state = { ...state, ...p };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* ignore */ }
  applyTheme();
  listeners.forEach((l) => l());
}

export function usePrefs(): Prefs {
  return useSyncExternalStore((cb) => { listeners.add(cb); return () => listeners.delete(cb); }, () => state);
}

/**
 * Theme: the app's own setting wins; "system" leaves the root attribute alone so the
 * host (or the OS) decides.
 */
let hostTheme: string | null = null;
export function applyTheme() {
  const root = document.documentElement;
  if (hostTheme === null) hostTheme = root.getAttribute('data-theme') ?? '';
  if (state.theme === 'system') {
    if (hostTheme) root.setAttribute('data-theme', hostTheme);
    else root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', state.theme);
  }
}
