/**
 * Strumming and fingerpicking patterns.
 *
 * A pattern is one bar, split into equal slots. Tokens:
 *   D / U   downstroke / upstroke (accented when followed by ">" e.g. "D>")
 *   d / u   light down / up
 *   x       muted "chuck" (palm or fretting hand damped)
 *   -       miss (the hand keeps moving but doesn't hit the strings)
 *   B / b   bass note: root string / alternate bass string
 *   1 2 3   treble strings (1 = high e, 2 = B, 3 = G)
 */

export type TimeSignature = '4/4' | '3/4' | '6/8' | '2/4';

export interface StrumPattern {
  id: string;
  name: string;
  description: string;
  time: TimeSignature;
  /** Slots per beat (for 6/8, a beat is one eighth note). */
  subdivision: number;
  tokens: string[];
  tags: ('beginner' | 'kumzitz' | 'ballad' | 'simcha' | 'waltz' | 'fingerpicking' | 'upbeat' | 'folk' | 'shabbos' | 'pop')[];
  bpm: [number, number];
}

const t = (s: string) => s.trim().split(/\s+/);

export const STRUM_PATTERNS: StrumPattern[] = [
  { id: 'downs', name: 'Four downstrokes', description: 'One down-strum on every beat. The place every guitarist starts.', time: '4/4', subdivision: 1, tokens: t('D> D D D'), tags: ['beginner'], bpm: [60, 120] },
  { id: 'downs-eighths', name: 'Down-up eighths', description: 'Down on the beat, up on the “and”. Keep the hand moving like a pendulum.', time: '4/4', subdivision: 2, tokens: t('D> U D U D U D U'), tags: ['beginner', 'upbeat'], bpm: [70, 130] },
  { id: 'folk', name: 'Folk pattern', description: 'D – DU – UDU. The most useful strum there is; fits most 4/4 songs.', time: '4/4', subdivision: 2, tokens: t('D> - D U - U D U'), tags: ['folk', 'beginner'], bpm: [70, 130] },
  { id: 'kumzitz', name: 'Kumzitz sway', description: 'Slow and warm: a full strum on 1, then soft strokes that let the singing breathe.', time: '4/4', subdivision: 2, tokens: t('D> - - u - u D u'), tags: ['kumzitz', 'ballad'], bpm: [56, 80] },
  { id: 'ballad', name: 'Ballad', description: 'Two full strums with gentle ups between. Good for slow, emotional songs.', time: '4/4', subdivision: 2, tokens: t('D> - D u - u D u'), tags: ['ballad', 'kumzitz'], bpm: [60, 90] },
  { id: 'pop', name: 'Pop backbeat', description: 'The folk strum with a muted chuck on beat 3: the push of many modern songs.', time: '4/4', subdivision: 2, tokens: t('D> - D U x U D U'), tags: ['pop', 'upbeat'], bpm: [80, 130] },
  { id: 'shabbos', name: 'Shabbos table', description: 'Unhurried and gentle: a full strum on 1, a soft strum on 3, light ups between. For zemiros sung around the table.', time: '4/4', subdivision: 2, tokens: t('D> - - u d - - u'), tags: ['shabbos', 'ballad', 'kumzitz'], bpm: [56, 84] },
  { id: 'simcha-boom-chick', name: 'Simcha boom-chick', description: 'Bass note on 1 and 3, short strum on 2 and 4: the classic hora / freilach drive.', time: '4/4', subdivision: 1, tokens: t('B> D b D'), tags: ['simcha', 'upbeat'], bpm: [110, 170] },
  { id: 'freilach', name: 'Freilach drive', description: 'Bass, strum-up, alternate bass, strum-up. Energetic and dance-like.', time: '4/4', subdivision: 2, tokens: t('B> - D U b - D U'), tags: ['simcha', 'upbeat'], bpm: [120, 180] },
  { id: 'chuck', name: 'Upbeat with chuck', description: 'A muted “chuck” on beats 2 and 4 gives a snare-like backbeat.', time: '4/4', subdivision: 2, tokens: t('D> - x U - U x U'), tags: ['upbeat', 'simcha'], bpm: [90, 140] },
  { id: 'two-step', name: '2/4 polka', description: 'Bass – strum, bass – strum. For fast 2/4 dance tunes.', time: '2/4', subdivision: 2, tokens: t('B> D b D'), tags: ['simcha', 'upbeat'], bpm: [90, 140] },
  { id: 'waltz', name: 'Waltz (bass-strum-strum)', description: 'Bass note on 1, light strums on 2 and 3.', time: '3/4', subdivision: 1, tokens: t('B> d d'), tags: ['waltz', 'beginner'], bpm: [80, 160] },
  { id: 'waltz-ups', name: 'Waltz with ups', description: 'D – DU DU in three: flowing and singable.', time: '3/4', subdivision: 2, tokens: t('D> - D U D U'), tags: ['waltz'], bpm: [70, 140] },
  { id: '68-basic', name: '6/8 basic', description: 'Six down-strums with an accent on 1 and 4.', time: '6/8', subdivision: 1, tokens: t('D> d d D d d'), tags: ['beginner', 'ballad'], bpm: [90, 180] },
  { id: '68-ballad', name: '6/8 ballad', description: 'D – U D – U: the lilting rocking-chair feel.', time: '6/8', subdivision: 1, tokens: t('D> - U D - U'), tags: ['ballad', 'kumzitz'], bpm: [80, 150] },
  { id: 'arpeggio-44', name: 'Arpeggio', description: 'Bass, then G-B-e strings one at a time. Beautiful for quiet songs.', time: '4/4', subdivision: 2, tokens: t('B 3 2 3 1 3 2 3'), tags: ['fingerpicking', 'kumzitz'], bpm: [56, 100] },
  { id: 'travis', name: 'Alternating bass (Travis style)', description: 'Thumb alternates bass strings on every beat; fingers fill the off-beats.', time: '4/4', subdivision: 2, tokens: t('B 1 b 2 B 1 b 2'), tags: ['fingerpicking', 'folk'], bpm: [70, 120] },
  { id: 'arpeggio-34', name: 'Arpeggio in 3', description: 'Bass – 3 – 2 – 1 – 2 – 3 across a bar of 3/4.', time: '3/4', subdivision: 2, tokens: t('B 3 2 1 2 3'), tags: ['fingerpicking', 'waltz'], bpm: [60, 120] },
  { id: 'arpeggio-68', name: 'Arpeggio in 6/8', description: 'One note per eighth: B 3 2 1 2 3.', time: '6/8', subdivision: 1, tokens: t('B 3 2 1 2 3'), tags: ['fingerpicking', 'ballad'], bpm: [80, 160] },
];

export function beatsPerBar(time: TimeSignature): number {
  return Number(time.split('/')[0]);
}

export function patternsFor(time: TimeSignature): StrumPattern[] {
  return STRUM_PATTERNS.filter((p) => p.time === time);
}

export function getPattern(id: string | undefined): StrumPattern | undefined {
  return STRUM_PATTERNS.find((p) => p.id === id);
}

export interface PatternStep {
  token: string;
  kind: 'down' | 'up' | 'mute' | 'rest' | 'bass' | 'string';
  accent: boolean;
  light: boolean;
  /** For bass: 'root' | 'alt'; for strings: 1..3 (1 = high e). */
  target?: 'root' | 'alt' | number;
}

export function parsePatternToken(token: string): PatternStep {
  const accent = token.endsWith('>');
  const t0 = token.replace('>', '');
  switch (t0) {
    case 'D': return { token, kind: 'down', accent, light: false };
    case 'd': return { token, kind: 'down', accent, light: true };
    case 'U': return { token, kind: 'up', accent, light: false };
    case 'u': return { token, kind: 'up', accent, light: true };
    case 'x': return { token, kind: 'mute', accent, light: false };
    case 'B': return { token, kind: 'bass', accent, light: false, target: 'root' };
    case 'b': return { token, kind: 'bass', accent, light: false, target: 'alt' };
    case '1': case '2': case '3': return { token, kind: 'string', accent, light: false, target: Number(t0) };
    default: return { token, kind: 'rest', accent: false, light: false };
  }
}

/** Counting labels for each slot: "1 & 2 & …", "1 e & a …" or "1 2 3 4 5 6". */
export function countLabels(p: StrumPattern): string[] {
  const beats = beatsPerBar(p.time);
  const out: string[] = [];
  const sub = p.subdivision;
  const names = sub === 2 ? ['', '&'] : sub === 4 ? ['', 'e', '&', 'a'] : sub === 3 ? ['', '&', 'a'] : [''];
  for (let b = 0; b < beats; b++) for (let s = 0; s < sub; s++) out.push(s === 0 ? String(b + 1) : names[s]);
  return out.slice(0, p.tokens.length);
}

/** Suggest a pattern from time signature, tempo and style hints. */
export function suggestPattern(time: string | undefined, bpm: number | undefined, styles: string[] = []): StrumPattern {
  const ts = (['4/4', '3/4', '6/8', '2/4'].includes(time ?? '') ? time : '4/4') as TimeSignature;
  const pool = patternsFor(ts).filter((p) => !p.tags.includes('fingerpicking'));
  const wantsSimcha = styles.some((s) => /simcha|wedding|dance|freilach|hora/i.test(s));
  const wantsSoft = styles.some((s) => /kumzitz|ballad|niggun|nigun|slow|lullaby/i.test(s));
  const tempo = bpm ?? 100;
  const scored = pool.map((p) => {
    let score = 0;
    if (tempo >= p.bpm[0] && tempo <= p.bpm[1]) score += 2;
    else score -= Math.min(Math.abs(tempo - p.bpm[0]), Math.abs(tempo - p.bpm[1])) / 20;
    if (wantsSimcha && p.tags.includes('simcha')) score += 2;
    if (wantsSoft && (p.tags.includes('kumzitz') || p.tags.includes('ballad'))) score += 2;
    if (p.tags.includes('beginner')) score += 0.3;
    return { p, score };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored[0]?.p ?? STRUM_PATTERNS[0];
}
