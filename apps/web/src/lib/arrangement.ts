/** Glue between a stored arrangement, the person's settings and the theory engine. */
import { useMemo } from 'react';
import type { Arrangement, SongSettings, User } from '@kinor/core';
import {
  type ArrangementResult, type DisplayChord, type Level, type Sheet, arrange, chordSequence, chordToString, isOptionalChord, keyToString,
  parseChordPro, parseKey, stripLyrics,
} from '@kinor/theory';
import type { Prefs } from './prefs';

export interface Arranged {
  sheet: Sheet;
  result: ArrangementResult;
  level: Level;
  capoSetting: number | 'auto';
  transpose: number;
  view: 'shapes' | 'concert';
  /** Text for a source chord symbol in the current view. */
  label: (source: string) => string | undefined;
  display: (source: string) => DisplayChord | undefined;
  hasLyrics: boolean;
}

export function defaultLevel(prefs: Prefs, user: User | null, ownSong = false): Level {
  // Your own songs open exactly as you wrote them.
  if (ownSong) return 'original';
  if (prefs.defaultLevel !== 'profile') return prefs.defaultLevel;
  return user?.skillLevel === 'beginner' ? 'beginner' : 'original';
}

export function useArranged(
  arr: Arrangement | undefined,
  settings: SongSettings,
  prefs: Prefs,
  user: User | null,
  preferences: Record<string, string> | undefined,
  ownSong = false,
): Arranged | null {
  const level = settings.level ?? defaultLevel(prefs, user, ownSong);
  const capoSetting = settings.capo ?? 'auto';
  const transpose = settings.transpose ?? 0;

  const parsed = useMemo(() => {
    if (!arr) return null;
    const raw = parseChordPro(arr.chordpro);
    const sheet = arr.lyricsAuthorised ? raw : stripLyrics(raw);
    const hasLyrics = arr.lyricsAuthorised && sheet.sections.some((s) => s.lines.some((l) => l.kind === 'lyrics' && l.segments.some((g) => g.lyric.trim())));
    return { sheet, seq: chordSequence(sheet), key: parseKey(arr.key) ?? undefined, hasLyrics };
  }, [arr]);

  const result = useMemo(() => {
    if (!parsed || !arr || !parsed.seq.length) return null;
    return arrange(parsed.seq, parsed.key, { transpose, capo: capoSetting, level, authorCapo: arr.capo, preferences });
  }, [parsed, arr, transpose, capoSetting, level, preferences]);

  return useMemo(() => {
    if (!parsed || !result) return null;
    const view = result.capo === 0 ? 'concert' : prefs.chordView;
    const display = (s: string) => result.chords.get(s);
    const label = (s: string) => {
      const d = result.chords.get(s);
      if (!d) return undefined;
      const text = chordToString(view === 'shapes' ? d.shape : d.sounding, { unicode: prefs.unicode });
      return isOptionalChord(s) ? `(${text})` : text;
    };
    return { sheet: parsed.sheet, result, level, capoSetting, transpose, view, label, display, hasLyrics: parsed.hasLyrics };
  }, [parsed, result, prefs.chordView, prefs.unicode, level, capoSetting, transpose]);
}

export function keyText(k: { tonic: { letter: string; acc: number }; mode: string } | undefined, unicode = true): string {
  return k ? keyToString(k as Parameters<typeof keyToString>[0], { unicode }) : '';
}
