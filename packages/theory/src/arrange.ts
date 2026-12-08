/**
 * The arrangement engine: transposition + capo + "Make it easier".
 *
 * Three different things are kept strictly apart:
 *   • source chord   – as written in the arrangement (concert pitch, original key)
 *   • sounding chord – what the audience hears after transposition (concert pitch)
 *   • shape chord    – what the guitarist fingers: sounding chord minus the capo
 * A capo NEVER changes the sounding chords; it only changes the shapes. A
 * transposition changes the sounding key; with a capo the shapes follow.
 *
 * Simplification happens in *shape space* (that is where difficulty lives), and
 * every substituted shape is mapped back to a sounding chord so the display is
 * always consistent: sounding = shape + capo.
 */
import { chordFitsKey, detectKey, inScale } from './analysis.js';
import {
  type Chord, chordToString, getQuality, isOptionalChord, parseChord, withQuality, withoutBass, triadType, chordNotes, chordShapeKey,
} from './chords.js';
import { fretsKey, transitionCost, isBarre } from './guitar.js';
import { type Key, conventionalKey, keyDistance, keysEqual } from './keys.js';
import { type Note, mod, noteToString, pc, transposeNote } from './notes.js';
import { transposeChordInKey, targetKey } from './transpose.js';
import { type RatedVoicing, getVoicings, standardVoicing } from './voicings.js';

export type Level = 'beginner' | 'intermediate' | 'original';
export const LEVELS: Level[] = ['beginner', 'intermediate', 'original'];
export const LEVEL_LABELS: Record<Level, string> = { beginner: 'Beginner', intermediate: 'Intermediate', original: 'Original' };

export interface ArrangeOptions {
  /** Semitones to transpose (sounding key = original + transpose). Ignored if targetKey is set. */
  transpose?: number;
  /** Transpose to this exact key (keeps its spelling). */
  targetKey?: Key;
  /** Capo fret, or 'auto' to use the recommendation (beginner/intermediate) or the author's capo (original). */
  capo?: number | 'auto';
  level?: Level;
  /** Capo suggested by the arrangement's author. */
  authorCapo?: number;
  /** Personal voicing preferences: chordShapeKey → fretsKey. */
  preferences?: Record<string, string>;
  /** Highest capo considered by the recommendation engine. */
  maxCapo?: number;
}

export interface Substitution {
  kind: 'extension' | 'bass' | 'triad' | 'colour' | 'dominant' | 'half-dim' | 'aug' | 'sus';
  from: Chord;
  to: Chord;
  reason: string;
}

export interface DisplayChord {
  /** Symbol as written in the source arrangement. */
  source: string;
  /** Concert-pitch chord the audience hears (after transposition and any substitution). */
  sounding: Chord;
  /** Chord shape the guitarist fingers (sounding minus capo). */
  shape: Chord;
  voicing: RatedVoicing;
  substitution?: Substitution;
  /** How many times the chord occurs in the song. */
  count: number;
  /** True if the voicing came from the user's personal preferences. */
  pinned?: boolean;
}

export interface ArrangementStats {
  barreChords: number;
  avgDifficulty: number;
  maxDifficulty: number;
  distinctShapes: number;
  rating: 'Beginner' | 'Intermediate' | 'Advanced';
}

export interface CapoOption {
  capo: number;
  shapeKey: Key;
  shapes: string[];
  barreChords: number;
  avgDifficulty: number;
  score: number;
  recommended: boolean;
  label: string;
}

export interface ArrangementResult {
  level: Level;
  originalKey: Key;
  soundingKey: Key;
  shapeKey: Key;
  capo: number;
  capoAuto: boolean;
  /** Signed semitone offset from the original key (-6..+6 preferred spelling of the move). */
  transpose: number;
  chords: Map<string, DisplayChord>;
  order: string[];
  explanation: string[];
  summary: string;
  stats: { original: ArrangementStats; current: ArrangementStats };
  capoOptions: CapoOption[];
}

// ── Substitution rules (all applied in shape space) ──────────────────────────

/** Extended / altered chords → the closest common chord with the same function. */
const REDUCE_EXTENSION: Record<string, string> = {
  '9': '7', '13': '7', '7b9': '7', '7#9': '7', '7b5': '7', '7#5': '7', '11': '7sus4', '9sus4': '7sus4', '7sus2': '7',
  maj9: 'maj7', maj13: 'maj7', 'maj7#11': 'maj7', m9: 'm7', m11: 'm7', m13: 'm7', '6/9': '6', mMaj7: 'min', add11: 'maj',
};

const REDUCE_TRIAD: Record<string, { to: string; cost: number }> = {
  '7': { to: 'maj', cost: 0.45 }, maj7: { to: 'maj', cost: 0.3 }, m7: { to: 'min', cost: 0.3 },
  '6': { to: 'maj', cost: 0.25 }, m6: { to: 'min', cost: 0.25 }, add9: { to: 'maj', cost: 0.2 },
  madd9: { to: 'min', cost: 0.2 }, '7sus4': { to: '7', cost: 0.3 }, aug: { to: 'maj', cost: 0.6 },
};

interface Variant {
  chord: Chord;
  cost: number;
  sub?: Substitution;
}

function name(c: Chord): string {
  return chordToString(c, { unicode: true });
}

function variantsFor(shape: Chord, key: Key, level: Level): Variant[] {
  const out = new Map<string, Variant>();
  const add = (v: Variant) => {
    const k = chordToString(v.chord);
    const prev = out.get(k);
    if (!prev || v.cost < prev.cost) out.set(k, v);
  };
  add({ chord: shape, cost: 0 });
  if (level === 'original') return [...out.values()];

  const q = getQuality(shape.quality);
  const rootRel = mod(pc(shape.root) - pc(key.tonic), 12);

  // 1. Extended/altered → plain seventh (intermediate and beginner)
  const ext = REDUCE_EXTENSION[q.id];
  let base = shape;
  let baseCost = 0;
  let baseSub: Substitution | undefined;
  if (ext) {
    base = withQuality(shape, ext);
    baseCost = level === 'beginner' ? 0.15 : 0.25;
    baseSub = { kind: 'extension', from: shape, to: base, reason: 'the extra extension is left out; the chord keeps its role' };
    add({ chord: base, cost: baseCost, sub: baseSub });
  }

  // 2. Slash chord → plain chord
  if (shape.bass) {
    const nb = withoutBass(base);
    add({
      chord: nb, cost: baseCost + (level === 'beginner' ? 0.25 : 0.35),
      sub: { kind: 'bass', from: shape, to: nb, reason: `the bass note ${noteToString(shape.bass, { unicode: true })} is optional on guitar` },
    });
  }
  if (level !== 'beginner') return [...out.values()];

  // Beginner rules work from the chord without its bass.
  const starts: Variant[] = [...out.values()].map((v) => ({ ...v, chord: withoutBass(v.chord), cost: v.cost + (v.chord.bass ? 0.25 : 0) }));
  for (const st of starts) {
    const sq = getQuality(st.chord.quality);
    const fromChord = shape;
    // 3. Reduce to a triad / simpler seventh
    const tri = REDUCE_TRIAD[sq.id];
    if (tri) {
      const to = withQuality(st.chord, tri.to, false);
      add({ chord: to, cost: st.cost + tri.cost, sub: { kind: sq.id === 'aug' ? 'aug' : 'triad', from: fromChord, to, reason: sq.id === 'aug' ? 'the passing raised 5th is left out' : `simplified to the basic ${triadType(to) === 'min' ? 'minor' : 'major'} chord` } });
      const tri2 = REDUCE_TRIAD[tri.to];
      if (tri2) {
        const to2 = withQuality(st.chord, tri2.to, false);
        add({ chord: to2, cost: st.cost + tri.cost + tri2.cost, sub: { kind: 'triad', from: fromChord, to: to2, reason: 'simplified to the basic chord' } });
      }
    }
    // 4. sus → the triad that fits the key
    if (sq.id === 'sus2' || sq.id === 'sus4') {
      const minorThird = inScale(key, pc(st.chord.root) + 3) && !inScale(key, pc(st.chord.root) + 4);
      const to = withQuality(st.chord, minorThird ? 'min' : 'maj', false);
      add({ chord: to, cost: st.cost + 0.4, sub: { kind: 'sus', from: fromChord, to, reason: 'the suspension is left out; the chord it resolves to is played' } });
    }
    // 5. Diminished → the dominant seventh it stands for (vii° ≈ V7 without root)
    if (sq.id === 'dim' || sq.id === 'dim7') {
      const root: Note = transposeNote(st.chord.root, -4, -2);
      const to: Chord = { root, quality: '7' };
      add({ chord: to, cost: st.cost + 0.7, sub: { kind: 'dominant', from: fromChord, to, reason: 'a diminished chord works as a dominant 7th without its root; this plays the same function with a friendlier shape' } });
    }
    // 6. Half-diminished → minor triad a minor third above (shares 3 of 4 notes)
    if (sq.id === 'm7b5') {
      const root: Note = transposeNote(st.chord.root, 3, 2);
      const to: Chord = { root, quality: 'min' };
      add({ chord: to, cost: st.cost + 0.6, sub: { kind: 'half-dim', from: fromChord, to, reason: 'it shares three of its four notes' } });
    }
  }

  // 7. Colour substitutes for hard triads: same chord plus one gentle note.
  //    Only offered when a well-known open shape exists for the colour chord
  //    and it is clearly easier than the plain chord, so nothing changes for nothing.
  const colourOk = (plain: Chord, colour: Chord) => {
    const open = getVoicings(colour).filter((x) => x.source === 'open' && !x.inversion);
    if (!open.length) return false;
    const best = (list: RatedVoicing[]) => Math.min(...list.map((x) => voicingCost(x, 'beginner')));
    const plainList = getVoicings(plain);
    return plainList.length === 0 || best(open) + 0.6 < best(plainList);
  };
  for (const v of [...out.values()]) {
    const c = v.chord;
    if (c.bass) continue;
    if (c.quality === 'maj') {
      const rel = mod(pc(c.root) - pc(key.tonic), 12);
      const majorish = key.mode === 'major' || key.mode === 'mixolydian';
      if (majorish && (rel === 0 || rel === 5)) {
        const to = withQuality(c, 'maj7');
        if (colourOk(c, to)) add({ chord: to, cost: v.cost + 0.55, sub: { kind: 'colour', from: shape, to, reason: `adds a soft ${noteToString(chordNotes(to)[3], { unicode: true })} on top of the same chord` } });
      }
      if (rel === 7 || (key.mode === 'freygish' && rel === 0)) {
        const to = withQuality(c, '7');
        if (colourOk(c, to)) add({ chord: to, cost: v.cost + 0.35, sub: { kind: 'colour', from: shape, to, reason: 'a seventh is natural on this chord in this key' } });
      }
      const add9 = withQuality(c, 'add9');
      if (colourOk(c, add9)) add({ chord: add9, cost: v.cost + 0.6, sub: { kind: 'colour', from: shape, to: add9, reason: 'adds a gentle 9th; the chord itself is unchanged' } });
    } else if (c.quality === 'min') {
      const to = withQuality(c, 'm7');
      if (colourOk(c, to)) add({ chord: to, cost: v.cost + 0.45, sub: { kind: 'colour', from: shape, to, reason: `adds a soft ${noteToString(chordNotes(to)[3], { unicode: true })}; the minor chord is unchanged` } });
    }
  }
  void rootRel;
  void chordFitsKey;
  return [...out.values()];
}

// ── Voicing choice ───────────────────────────────────────────────────────────

interface Candidate {
  variant: Variant;
  voicing: RatedVoicing;
  cost: number;
  pinned?: boolean;
}

function voicingCost(v: RatedVoicing, level: Level | 'ranking'): number {
  let c = v.difficulty;
  if (level === 'beginner') {
    if (v.barre === 'full') c += 1.8;
    else if (v.barre === 'partial') c += 0.8;
    else if (v.barre === 'mini') c += 0.2;
    if (v.inversion) c += 0.5;
  } else if (level === 'intermediate') {
    if (v.barre === 'full') c += 0.6;
    else if (v.barre === 'partial') c += 0.2;
    if (v.inversion) c += 0.9;
  } else if (level === 'ranking') {
    if (v.barre === 'full') c += 0.5;
    if (v.inversion) c += 2;
  }
  return c;
}

function candidatesFor(shape: Chord, key: Key, level: Level, rankingOnly: boolean, prefs?: Record<string, string>): Candidate[] {
  const pref = prefs?.[chordShapeKey(shape)];
  if (pref) {
    const v = getVoicings(shape).find((x) => fretsKey(x.frets) === pref);
    if (v) return [{ variant: { chord: shape, cost: 0 }, voicing: v, cost: v.difficulty, pinned: true }];
  }
  if (level === 'original' && !rankingOnly) {
    const v = standardVoicing(shape);
    return v ? [{ variant: { chord: shape, cost: 0 }, voicing: v, cost: v.difficulty }] : [];
  }
  const out: Candidate[] = [];
  for (const variant of variantsFor(shape, key, level)) {
    const vs = getVoicings(variant.chord);
    for (const v of vs) {
      if (level === 'intermediate' && v.inversion && variant.cost === 0 && vs.some((x) => !x.inversion)) continue;
      out.push({ variant, voicing: v, cost: voicingCost(v, rankingOnly && level === 'original' ? 'ranking' : level) + variant.cost });
    }
  }
  out.sort((a, b) => a.cost - b.cost);
  return out.slice(0, 10);
}

interface Plan {
  capo: number;
  shapeKey: Key;
  picks: Map<string, Candidate>;
  score: number;
  shapes: Map<string, Chord>;
}

const TRANSITION_WEIGHT = 0.5;

function makePlan(
  sounding: Map<string, Chord>, counts: Map<string, number>, pairs: Map<string, number>,
  soundingKey: Key, capo: number, level: Level, rankingOnly: boolean, prefs?: Record<string, string>,
): Plan {
  const shapeKey = conventionalKey(mod(pc(soundingKey.tonic) - capo, 12), soundingKey.mode);
  const shapes = new Map<string, Chord>();
  const cands = new Map<string, Candidate[]>();
  for (const [sym, chord] of sounding) {
    const shape = capo === 0 ? chord : transposeChordInKey(chord, { from: soundingKey, to: shapeKey });
    shapes.set(sym, shape);
    cands.set(sym, candidatesFor(shape, shapeKey, level, rankingOnly, prefs));
  }
  const picks = new Map<string, Candidate>();
  for (const [sym, list] of cands) if (list.length) picks.set(sym, list[0]);

  const total = [...counts.values()].reduce((a, b) => a + b, 0) || 1;
  const totalPairs = [...pairs.values()].reduce((a, b) => a + b, 0) || 1;
  const neighbourCost = (sym: string, cand: Candidate) => {
    let c = 0;
    for (const [pk, w] of pairs) {
      const [a, b] = pk.split('\u0000');
      if (a === sym && picks.has(b) && b !== sym) c += w * transitionCost(cand.voicing, picks.get(b)!.voicing);
      if (b === sym && picks.has(a) && a !== sym) c += w * transitionCost(picks.get(a)!.voicing, cand.voicing);
    }
    return c;
  };

  if (!(level === 'original' && !rankingOnly)) {
    // Iterated conditional modes: improve each chord's choice given its neighbours.
    for (let round = 0; round < 3; round++) {
      let changed = false;
      for (const [sym, list] of cands) {
        const w = counts.get(sym) ?? 1;
        let best = picks.get(sym);
        if (!best || best.pinned) continue;
        let bestScore = (w / total) * best.cost + (TRANSITION_WEIGHT / totalPairs) * neighbourCost(sym, best);
        for (const cand of list) {
          const s = (w / total) * cand.cost + (TRANSITION_WEIGHT / totalPairs) * neighbourCost(sym, cand);
          if (s < bestScore - 1e-9) { best = cand; bestScore = s; changed = true; }
        }
        picks.set(sym, best);
      }
      if (!changed) break;
    }
  }

  let score = 0;
  for (const [sym, p] of picks) score += ((counts.get(sym) ?? 1) / total) * p.cost;
  let trans = 0;
  for (const [pk, w] of pairs) {
    const [a, b] = pk.split('\u0000');
    const pa = picks.get(a);
    const pb = picks.get(b);
    if (pa && pb && a !== b) trans += w * transitionCost(pa.voicing, pb.voicing);
  }
  score += (TRANSITION_WEIGHT * trans) / totalPairs;
  const barres = new Set([...picks.values()].filter((p) => p.voicing.barre === 'full').map((p) => chordToString(p.variant.chord)));
  score += barres.size * (level === 'beginner' ? 0.5 : 0.25);
  score += capoPenalty(capo);
  return { capo, shapeKey, picks, score, shapes };
}

function capoPenalty(capo: number): number {
  if (capo === 0) return 0;
  let p = 0.08 * capo;
  if (capo >= 7) p += 0.5 * (capo - 6); // high capos sound thin and crowd the fretboard
  return p;
}

const FRIENDLY_SHAPE_KEYS = new Set(['C', 'G', 'D', 'A', 'E', 'Am', 'Em', 'Dm', 'E freygish', 'A freygish', 'D freygish', 'Bm']);

function stats(picks: Iterable<{ voicing: RatedVoicing; chord: Chord; count: number }>): ArrangementStats {
  const list = [...picks];
  const total = list.reduce((a, b) => a + b.count, 0) || 1;
  const avg = list.reduce((a, b) => a + b.voicing.difficulty * b.count, 0) / total;
  const max = list.reduce((a, b) => Math.max(a, b.voicing.difficulty), 0);
  const barreChords = list.filter((p) => isBarre(p.voicing)).length;
  const fullBarre = list.some((p) => p.voicing.barre === 'full');
  const rating = avg <= 2.3 && !fullBarre && max < 3.2 ? 'Beginner' : avg <= 3.2 ? 'Intermediate' : 'Advanced';
  return {
    barreChords,
    avgDifficulty: Math.round(avg * 10) / 10,
    maxDifficulty: max,
    distinctShapes: new Set(list.map((p) => chordToString(p.chord))).size,
    rating,
  };
}

// ── Public API ───────────────────────────────────────────────────────────────

export function resolveSoundingKey(originalKey: Key, opts: Pick<ArrangeOptions, 'transpose' | 'targetKey'>): { key: Key; transpose: number } {
  if (opts.targetKey) {
    const d = keyDistance(originalKey, opts.targetKey);
    return { key: opts.targetKey, transpose: d > 6 ? d - 12 : d };
  }
  const t = opts.transpose ?? 0;
  return { key: mod(t, 12) === 0 ? originalKey : targetKey(originalKey, t), transpose: t };
}

/**
 * Arrange a song: given its chord sequence (as written, concert pitch) and key,
 * produce the chords to display, the voicings to use, the capo, and a plain-English
 * explanation of every change.
 */
export function arrange(sequence: string[], key: Key | undefined, opts: ArrangeOptions = {}): ArrangementResult {
  const level = opts.level ?? 'original';
  const parsed = sequence.map((s) => ({ s, c: parseChord(s) })).filter((x): x is { s: string; c: Chord } => !!x.c);
  const originalKey = key ?? detectKey(parsed.map((p) => p.c));
  const { key: soundingKey, transpose } = resolveSoundingKey(originalKey, opts);

  const counts = new Map<string, number>();
  const order: string[] = [];
  const pairs = new Map<string, number>();
  for (let i = 0; i < parsed.length; i++) {
    const s = parsed[i].s;
    if (!counts.has(s)) order.push(s);
    counts.set(s, (counts.get(s) ?? 0) + 1);
    if (i > 0 && parsed[i - 1].s !== s) {
      const k = parsed[i - 1].s + '\u0000' + s;
      pairs.set(k, (pairs.get(k) ?? 0) + 1);
    }
  }
  const sourceChords = new Map(parsed.map((p) => [p.s, p.c]));
  const sameKey = keysEqual(originalKey, soundingKey);
  const sounding = new Map<string, Chord>();
  for (const s of order) {
    const c = sourceChords.get(s)!;
    sounding.set(s, sameKey ? c : transposeChordInKey(c, { from: originalKey, to: soundingKey }));
  }

  const maxCapo = opts.maxCapo ?? 7;
  const authorCapo = opts.authorCapo ?? 0;
  const capoAuto = opts.capo === undefined || opts.capo === 'auto';

  // Rank every capo position for this level (shown in the capo panel).
  const rankLevel: Level = level;
  const rankingOnly = level === 'original';
  const plans: Plan[] = [];
  for (let c = 0; c <= Math.max(maxCapo, 0); c++) plans.push(makePlan(sounding, counts, pairs, soundingKey, c, rankLevel, rankingOnly, opts.preferences));
  const ranked = [...plans].sort((a, b) => a.score - b.score);
  const best = ranked[0];

  let capo: number;
  if (!capoAuto) capo = Math.max(0, Math.min(12, Math.round(opts.capo as number)));
  else if (level === 'original') capo = authorCapo;
  else capo = best.capo;

  const plan = makePlan(sounding, counts, pairs, soundingKey, capo, level, false, opts.preferences);

  const chords = new Map<string, DisplayChord>();
  for (const s of order) {
    const pick = plan.picks.get(s);
    const shapeOriginal = plan.shapes.get(s)!;
    if (!pick) continue;
    const shape = pick.variant.chord;
    const soundingChord = capo === 0 ? shape : transposeChordInKey(shape, { from: plan.shapeKey, to: soundingKey });
    chords.set(s, {
      source: s,
      sounding: soundingChord,
      shape,
      voicing: pick.voicing,
      substitution: pick.variant.sub && chordToString(pick.variant.sub.to) !== chordToString(shapeOriginal) ? pick.variant.sub : undefined,
      count: counts.get(s) ?? 1,
      pinned: pick.pinned,
    });
  }

  // Original-arrangement statistics (as written: author's capo, standard voicings).
  const origPlan = makePlan(sourceChords.size ? new Map(order.map((s) => [s, sourceChords.get(s)!])) : new Map(), counts, pairs, originalKey, authorCapo, 'original', false);
  const originalStats = stats(order.filter((s) => origPlan.picks.has(s)).map((s) => ({ voicing: origPlan.picks.get(s)!.voicing, chord: origPlan.picks.get(s)!.variant.chord, count: counts.get(s) ?? 1 })));
  const currentStats = stats([...chords.values()].map((d) => ({ voicing: d.voicing, chord: d.shape, count: d.count })));

  const capoOptions = buildCapoOptions(ranked, plans, best, soundingKey, order, maxCapo);
  const { explanation, summary } = explain(level, capo, capoAuto, soundingKey, plan.shapeKey, chords, originalStats, currentStats, plan);

  return {
    level, originalKey, soundingKey, shapeKey: plan.shapeKey, capo, capoAuto, transpose,
    chords, order, explanation, summary,
    stats: { original: originalStats, current: currentStats },
    capoOptions,
  };
}

function buildCapoOptions(ranked: Plan[], plans: Plan[], best: Plan, soundingKey: Key, order: string[], maxCapo: number): CapoOption[] {
  const toOption = (p: Plan): CapoOption => {
    const shapes = order.filter((s) => p.picks.has(s)).map((s) => name(p.picks.get(s)!.variant.chord));
    const voicings = [...p.picks.values()].map((x) => x.voicing);
    const avg = voicings.length ? voicings.reduce((a, b) => a + b.difficulty, 0) / voicings.length : 0;
    const label =
      p === best ? 'Easiest' : p.capo === 0 ? 'No capo' : FRIENDLY_SHAPE_KEYS.has(keyName(p.shapeKey)) ? `${keyName(p.shapeKey, true)} shapes` : 'Alternative';
    return {
      capo: p.capo, shapeKey: p.shapeKey, shapes: [...new Set(shapes)],
      barreChords: voicings.filter((v) => isBarre(v)).length,
      avgDifficulty: Math.round(avg * 10) / 10,
      score: Math.round(p.score * 100) / 100,
      recommended: p === best,
      label,
    };
  };
  const out: CapoOption[] = [];
  const seen = new Set<number>();
  for (const p of ranked) {
    if (out.length >= 4) break;
    if (p.capo > maxCapo) continue;
    out.push(toOption(p));
    seen.add(p.capo);
  }
  const noCapo = plans.find((p) => p.capo === 0);
  if (noCapo && !seen.has(0)) out.push(toOption(noCapo));
  void soundingKey;
  return out;
}

function keyName(k: Key, unicode = false): string {
  const t = noteToString(k.tonic, { unicode });
  return k.mode === 'major' ? t : k.mode === 'minor' ? t + 'm' : `${t} ${k.mode}`;
}

function explain(
  level: Level, capo: number, capoAuto: boolean, soundingKey: Key, shapeKey: Key,
  chords: Map<string, DisplayChord>, before: ArrangementStats, after: ArrangementStats, plan: Plan,
): { explanation: string[]; summary: string } {
  const lines: string[] = [];
  const k = (key: Key) => keyName(key, true);
  if (capo > 0) {
    lines.push(
      `Capo on fret ${capo}${capoAuto && level !== 'original' ? ' (recommended)' : ''}: you play ${k(shapeKey)}-family shapes and it still sounds in ${k(soundingKey)}, exactly as written.`,
    );
  }
  for (const d of chords.values()) {
    if (d.substitution) {
      lines.push(`${name(d.substitution.from)} → ${name(d.shape)}: ${d.substitution.reason}.`);
    } else if (level !== 'original' && !d.pinned) {
      const std = standardVoicing(d.shape);
      if (std && isBarre(std) && !isBarre(d.voicing) && fretsKey(std.frets) !== fretsKey(d.voicing.frets)) {
        lines.push(`${name(d.shape)}: played as “${d.voicing.label ?? 'an easier shape'}” instead of a barre chord.`);
      }
    }
    if (d.pinned) lines.push(`${name(d.shape)}: using your saved fingering.`);
  }
  let summary: string;
  if (level === 'original') {
    summary = before.barreChords
      ? `The original arrangement uses ${plural(before.barreChords, 'barre chord')}. Switch to Beginner or Intermediate for easier shapes.`
      : 'The original arrangement, as written.';
  } else if (!lines.length) {
    summary = 'This song is already comfortable to play: no changes were needed.';
  } else {
    const parts: string[] = [];
    if (before.barreChords > after.barreChords) {
      parts.push(
        `The original arrangement has ${plural(before.barreChords, 'barre chord')}; this version has ${after.barreChords === 0 ? 'none' : after.barreChords}.`,
      );
    }
    const subs = [...chords.values()].filter((d) => d.substitution).length;
    if (subs) parts.push(`${plural(subs, 'chord')} ${subs === 1 ? 'was' : 'were'} swapped for an easier one with the same harmony.`);
    if (capo > 0 && capoAuto) parts.push(`Capo ${capo} keeps the original key.`);
    if (!parts.length) parts.push('Easier fingerings were chosen; every chord is the same.');
    summary = parts.join(' ');
  }
  void plan;
  return { explanation: lines, summary };
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Display string for a chord in the current view: shapes (what you play) or concert (what sounds). */
export function displaySymbol(d: DisplayChord | undefined, mode: 'shapes' | 'concert', unicode = true): string | undefined {
  if (!d) return undefined;
  return chordToString(mode === 'shapes' ? d.shape : d.sounding, { unicode });
}

/** Convenience: transpose one symbol between keys (used by editors and search). */
export function transposeSymbol(symbol: string, from: Key, to: Key): string {
  const c = parseChord(symbol);
  if (!c) return symbol;
  return chordToString(transposeChordInKey(c, { from, to }));
}

/**
 * Transpose every [chord] inside ChordPro text by a number of semitones, with
 * key-aware spelling. Used to turn "shapes played with capo N" into concert pitch.
 * Returns the new text and the new key.
 */
export function transposeChordProText(source: string, semitones: number, key?: Key): { text: string; key: Key } {
  const symbols: string[] = [];
  source.replace(/\[([^\]]+)\]/g, (_m, sym: string) => { symbols.push(sym.trim()); return ''; });
  const from = key ?? detectKey(symbols.map((s) => parseChord(s)).filter((c): c is Chord => !!c));
  const to = mod(semitones, 12) === 0 ? from : targetKey(from, semitones);
  if (keysEqual(from, to)) return { text: source, key: from };
  const text = source.replace(/\[([^\]]+)\]/g, (m, sym: string) => {
    const c = parseChord(sym.trim());
    if (!c) return m;
    const out = chordToString(transposeChordInKey(c, { from, to }));
    return `[${isOptionalChord(sym) ? `(${out})` : out}]`;
  });
  return { text, key: to };
}

export function keyToSymbol(k: Key): string {
  const t = noteToString(k.tonic);
  return k.mode === 'major' ? t : k.mode === 'minor' ? `${t}m` : `${t} ${k.mode}`;
}
