/**
 * Voicing library: every chord symbol → playable guitar voicings.
 *
 * Sources, in order of trust:
 *  1. Curated voicings (hand-entered, validated by tests).
 *  2. Movable CAGED shapes (E, A, D, C) transposed to the chord's root.
 *  3. Slash chords built from (1)+(2) by placing the bass note underneath.
 *  4. A bounded search over the fretboard for anything still missing.
 * Every candidate is checked with validateVoicing before being returned, so a
 * voicing can never contain a wrong note.
 */
import { type Chord, chordShapeKey, parseChord, chordPitchClasses, withoutBass } from './chords.js';
import {
  type Barre, type Fingers, type Frets, type Voicing, OPEN_STRING_PCS, assignFingers, fretRange, fretsKey,
  parseFrets, validateVoicing, voicingDifficulty, isBarre, soundingStrings,
} from './guitar.js';
import { mod, pc } from './notes.js';
import { CURATED, SHAPES } from './voicing-data.js';

export interface RatedVoicing extends Voicing {
  difficulty: number;
  stars: 1 | 2 | 3 | 4 | 5;
  barre: 'none' | 'mini' | 'partial' | 'full';
  standard?: boolean;
}

export function parseFingers(s: string): Fingers {
  return s.split('').map((c) => (c === 'T' ? 5 : c === '-' || c === 'x' ? 0 : Number(c)));
}

/** Derive barres from fingers: the same finger on 2+ strings at the same fret. */
export function deriveBarres(frets: Frets, fingers: Fingers): Barre[] {
  const barres: Barre[] = [];
  for (let f = 1; f <= 4; f++) {
    const strings = fingers.map((x, s) => (x === f ? s : -1)).filter((s) => s >= 0);
    if (strings.length < 2) continue;
    const fretsUsed = new Set(strings.map((s) => frets[s]));
    if (fretsUsed.size !== 1) continue;
    const fret = frets[strings[0]];
    if (fret === null || fret === 0) continue;
    barres.push({ fret, from: Math.min(...strings), to: Math.max(...strings), finger: f });
  }
  return barres;
}

function rate(v: Voicing, standard = false): RatedVoicing {
  const d = voicingDifficulty(v);
  return { ...v, difficulty: d.score, stars: d.stars, barre: d.barre, standard: standard || undefined };
}

// ── Curated index ────────────────────────────────────────────────────────────
interface CuratedParsed { chord: Chord; voicing: Voicing; standard: boolean }
let curatedIndex: Map<string, CuratedParsed[]> | null = null;

function getCuratedIndex(): Map<string, CuratedParsed[]> {
  if (curatedIndex) return curatedIndex;
  curatedIndex = new Map();
  for (const c of CURATED) {
    const chord = parseChord(c.chord);
    const frets = parseFrets(c.frets);
    if (!chord || !frets) throw new Error(`Bad curated voicing ${c.chord} ${c.frets}`);
    const fingers = parseFingers(c.fingers);
    const v: Voicing = { frets, fingers, barres: deriveBarres(frets, fingers), label: c.label, source: 'open' };
    const key = chordShapeKey(chord);
    const list = curatedIndex.get(key) ?? [];
    list.push({ chord, voicing: v, standard: !!c.standard });
    curatedIndex.set(key, list);
  }
  return curatedIndex;
}

export function curatedVoicings(chord: Chord): { voicing: Voicing; standard: boolean }[] {
  return getCuratedIndex().get(chordShapeKey(chord)) ?? [];
}

// ── Movable shapes ───────────────────────────────────────────────────────────
const MAX_FRET = 15;

export function shapeVoicings(chord: Chord): Voicing[] {
  const out: Voicing[] = [];
  const rootPc = pc(chord.root);
  for (const t of SHAPES) {
    if (t.quality !== chord.quality) continue;
    const base = mod(rootPc - OPEN_STRING_PCS[t.rootString], 12);
    for (const r of [base, base + 12]) {
      const frets: Frets = t.rel.map((x) => (x === null ? null : x + r));
      if (frets.some((f) => f !== null && (f < 0 || f > MAX_FRET))) continue;
      const hasOpen = frets.some((f) => f === 0);
      let fingers: Fingers = [...t.fingers];
      let barres: Barre[];
      if (hasOpen) {
        const a = assignFingers(frets);
        if (!a) continue;
        fingers = a.fingers;
        barres = a.barres;
      } else {
        barres = deriveBarres(frets, fingers);
      }
      const shapeName = t.shape === 'C' ? 'C' : t.shape;
      out.push({
        frets, fingers, barres, source: 'shape', shape: shapeName,
        label: hasOpen ? undefined : `${shapeName}-shape at fret ${fretRange(frets)?.min ?? r}`,
      });
    }
  }
  return out;
}

// ── Slash chords ─────────────────────────────────────────────────────────────
function slashFromBase(base: Voicing, bassPc: number): Voicing[] {
  const out: Voicing[] = [];
  const strings = soundingStrings(base.frets);
  if (!strings.length) return out;
  const lowest = strings[0];
  for (let bs = 0; bs <= Math.min(lowest, 2); bs++) {
    for (let f = 0; f <= 12; f++) {
      if (mod(OPEN_STRING_PCS[bs] + f, 12) !== bassPc) continue;
      const frets: Frets = [...base.frets];
      for (let s = 0; s < bs; s++) frets[s] = null;
      for (let s = bs + 1; s < lowest; s++) frets[s] = null;
      frets[bs] = f;
      const r = fretRange(frets);
      if (r && r.max - r.min > 3) continue;
      // Try to keep the base fingering and add one finger (or the thumb) for the bass.
      let fingers: Fingers | null = null;
      let barres: Barre[] = [];
      if (f === 0) {
        fingers = [...base.fingers];
        fingers[bs] = 0;
        for (let s = 0; s < 6; s++) if (frets[s] === null) fingers[s] = 0;
        barres = deriveBarres(frets, fingers);
      } else {
        const a = assignFingers(frets);
        if (a) { fingers = a.fingers; barres = a.barres; }
        else if (bs === 0) {
          const upper: Frets = [...frets];
          upper[0] = null;
          const b = assignFingers(upper);
          if (b && r && f <= r.min + 1) { fingers = b.fingers; fingers[0] = 5; barres = b.barres; }
        }
      }
      if (!fingers) continue;
      out.push({ frets, fingers, barres, source: 'slash' });
    }
  }
  return out;
}

// ── Bounded search ───────────────────────────────────────────────────────────
export function searchVoicings(chord: Chord, limit = 8): Voicing[] {
  const allowed = new Set(chordPitchClasses(chord));
  const results: Voicing[] = [];
  const seen = new Set<string>();
  for (let pos = 0; pos <= 10; pos++) {
    const options: (number | null)[][] = [];
    for (let s = 0; s < 6; s++) {
      const opts: (number | null)[] = [null];
      // Open strings only near the nut: open strings under a high position sound muddled.
      if (pos <= 2 && allowed.has(OPEN_STRING_PCS[s])) opts.push(0);
      const lo = Math.max(1, pos);
      for (let f = lo; f <= lo + 3; f++) if (allowed.has(mod(OPEN_STRING_PCS[s] + f, 12))) opts.push(f);
      options.push(opts);
    }
    const frets: Frets = new Array(6).fill(null);
    const rec = (s: number) => {
      if (s === 6) {
        const sounding = soundingStrings(frets);
        if (sounding.length < 4) return;
        const inner = sounding[sounding.length - 1] - sounding[0] + 1 - sounding.length;
        if (inner > 1) return;
        const key = fretsKey(frets);
        if (seen.has(key)) return;
        const v = validateVoicing(frets, chord);
        if (!v.ok || v.inversion) return;
        const a = assignFingers(frets);
        if (!a) return;
        seen.add(key);
        results.push({ frets: [...frets], fingers: a.fingers, barres: a.barres, source: 'search' });
        return;
      }
      for (const o of options[s]) { frets[s] = o; rec(s + 1); }
      frets[s] = null;
    };
    rec(0);
  }
  return results
    .map((v) => ({ v, d: voicingDifficulty(v).score }))
    .sort((a, b) => a.d - b.d)
    .slice(0, limit)
    .map((x) => x.v);
}

// ── Public API ───────────────────────────────────────────────────────────────
const cache = new Map<string, RatedVoicing[]>();

/**
 * All valid voicings for a chord, curated first, then sorted by difficulty.
 * Exactly one voicing is flagged `standard` (what "Original" level shows).
 * Inversions (a chord tone other than the root in the bass) are included only
 * when they come from the curated list, and are flagged.
 */
export function getVoicings(chord: Chord): RatedVoicing[] {
  const key = chordShapeKey(chord);
  const hit = cache.get(key);
  if (hit) return hit;

  const seen = new Set<string>();
  const out: RatedVoicing[] = [];
  const push = (v: Voicing, standard = false, allowInversion = false) => {
    const k = fretsKey(v.frets);
    if (seen.has(k)) return;
    const check = validateVoicing(v.frets, chord);
    if (!check.ok) return;
    if (check.inversion && !allowInversion) return;
    seen.add(k);
    out.push(rate({ ...v, inversion: check.inversion || undefined }, standard));
  };

  for (const c of curatedVoicings(chord)) push(c.voicing, c.standard, true);
  const shapes = shapeVoicings(chord).sort((a, b) => (fretRange(a.frets)?.min ?? 0) - (fretRange(b.frets)?.min ?? 0));
  for (const v of shapes) push(v);

  if (chord.bass) {
    const base = withoutBass(chord);
    const baseVoicings = [...curatedVoicings(base).map((c) => c.voicing), ...shapeVoicings(base)];
    for (const b of baseVoicings) for (const v of slashFromBase(b, pc(chord.bass))) push(v);
  }

  if (out.filter((v) => !v.inversion).length < 2) {
    for (const v of searchVoicings(chord)) push(v);
  }

  // Exactly one standard voicing.
  if (!out.some((v) => v.standard)) {
    const candidates = out.filter((v) => !v.inversion);
    const pick =
      candidates.find((v) => v.source === 'open') ??
      candidates
        .filter((v) => v.source === 'shape' && (v.shape === 'E' || v.shape === 'A'))
        .sort((a, b) => (fretRange(a.frets)?.min ?? 0) - (fretRange(b.frets)?.min ?? 0))[0] ??
      [...candidates].sort((a, b) => a.difficulty - b.difficulty)[0] ??
      out[0];
    if (pick) pick.standard = true;
  } else {
    let found = false;
    for (const v of out) {
      if (v.standard && !found) found = true;
      else if (v.standard) v.standard = undefined;
    }
  }

  // Order: standard first, then by difficulty.
  out.sort((a, b) => (b.standard ? 1 : 0) - (a.standard ? 1 : 0) || a.difficulty - b.difficulty);
  cache.set(key, out);
  return out;
}

export function standardVoicing(chord: Chord): RatedVoicing | undefined {
  return getVoicings(chord).find((v) => v.standard) ?? getVoicings(chord)[0];
}

export function easiestVoicing(chord: Chord, opts: { allowInversion?: boolean } = {}): RatedVoicing | undefined {
  const list = getVoicings(chord).filter((v) => opts.allowInversion || !v.inversion);
  return [...list].sort((a, b) => a.difficulty - b.difficulty)[0];
}

export type VoicingRole = 'beginner' | 'easy-open' | 'standard' | 'barre' | 'advanced' | 'alternative';

export const ROLE_LABELS: Record<VoicingRole, string> = {
  beginner: 'Beginner',
  'easy-open': 'Easy open chord',
  standard: 'Standard',
  barre: 'Barre chord',
  advanced: 'Advanced',
  alternative: 'Alternative voicing',
};

/**
 * Organise a chord's voicings into the roles shown in the chord dictionary:
 * beginner, easy open, standard, barre, advanced and alternatives.
 */
export function voicingRoles(chord: Chord): { role: VoicingRole; voicing: RatedVoicing }[] {
  const all = getVoicings(chord);
  const used = new Set<RatedVoicing>();
  const out: { role: VoicingRole; voicing: RatedVoicing }[] = [];
  const take = (role: VoicingRole, v: RatedVoicing | undefined) => {
    if (!v || used.has(v)) return;
    used.add(v);
    out.push({ role, voicing: v });
  };
  const std = all.find((v) => v.standard);
  take('standard', std);
  const byEase = [...all].sort((a, b) => a.difficulty - b.difficulty);
  take('beginner', byEase[0]);
  take('easy-open', byEase.find((v) => v.frets.some((f) => f === 0) && !isBarre(v) && !v.inversion));
  take('barre', all.filter((v) => v.barre === 'full' && !used.has(v)).sort((a, b) => (fretRange(a.frets)?.min ?? 0) - (fretRange(b.frets)?.min ?? 0))[0]);
  take('advanced', [...all].filter((v) => !used.has(v)).sort((a, b) => b.difficulty - a.difficulty)[0]);
  for (const v of all) take('alternative', v);
  return out;
}

export function clearVoicingCache(): void {
  cache.clear();
}
