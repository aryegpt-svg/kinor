/**
 * Chord sheets in ChordPro format, plus an importer for the ubiquitous
 * "chords above lyrics" plain-text format.
 *
 *   {start_of_verse: Verse 1}
 *   [Am]Shteyt a bokher, un er [E7]trakht
 *   {end_of_verse}
 *
 * Also accepted for convenience: a line that is only a section name, e.g.
 * "[Chorus]", "Chorus:", "Verse 2", which starts a new section.
 */
import { parseChord } from './chords.js';

export type SectionType =
  | 'intro' | 'verse' | 'pre-chorus' | 'chorus' | 'bridge' | 'instrumental' | 'interlude' | 'outro' | 'tag' | 'part';

export interface Segment {
  /** Chord symbol exactly as written in the source (may be an annotation like "N.C."). */
  chord?: string;
  lyric: string;
}

export interface SheetLine {
  kind: 'lyrics' | 'chords' | 'comment' | 'empty';
  segments: Segment[];
  /** For comments. */
  text?: string;
}

export interface Section {
  type: SectionType;
  label: string;
  lines: SheetLine[];
  /** True when this section repeats an earlier chorus via {chorus}. */
  isRepeat?: boolean;
}

export interface Sheet {
  meta: Record<string, string>;
  sections: Section[];
}

const SECTION_WORDS: Record<string, SectionType> = {
  intro: 'intro', verse: 'verse', 'pre-chorus': 'pre-chorus', prechorus: 'pre-chorus', 'pre chorus': 'pre-chorus',
  chorus: 'chorus', refrain: 'chorus', bridge: 'bridge', instrumental: 'instrumental', solo: 'instrumental',
  interlude: 'interlude', outro: 'outro', ending: 'outro', coda: 'outro', tag: 'tag', part: 'part',
};

const SECTION_LABELS: Record<SectionType, string> = {
  intro: 'Intro', verse: 'Verse', 'pre-chorus': 'Pre-chorus', chorus: 'Chorus', bridge: 'Bridge',
  instrumental: 'Instrumental', interlude: 'Interlude', outro: 'Outro', tag: 'Tag', part: 'Part',
};

const META_ALIASES: Record<string, string> = {
  t: 'title', title: 'title', st: 'subtitle', subtitle: 'subtitle', artist: 'artist', key: 'key', capo: 'capo',
  tempo: 'tempo', bpm: 'tempo', time: 'time', album: 'album', composer: 'composer', lyricist: 'lyricist',
  copyright: 'copyright', year: 'year',
};

/** Recognise "Verse 2", "[Chorus]", "Bridge:", "Intro (x2)" as a section header. */
export function parseSectionHeader(line: string): { type: SectionType; label: string } | null {
  let s = line.trim();
  if (!s) return null;
  const bracketed = /^\[([^\]]+)\]:?$/.exec(s);
  if (bracketed) s = bracketed[1].trim();
  else if (s.endsWith(':')) s = s.slice(0, -1).trim();
  const m = /^(pre[- ]?chorus|[a-z]+)(?:\s*(\d+|[ivx]+))?(?:\s*\(?\s*[x×]\s*\d+\s*\)?)?$/i.exec(s);
  if (!m) return null;
  const word = m[1].toLowerCase();
  const type = SECTION_WORDS[word];
  if (!type) return null;
  // "[A]" alone is a chord, not a section; only real words count.
  if (bracketed && parseChord(s)) return null;
  return { type, label: s.replace(/\s+/g, ' ') };
}

function splitSegments(line: string): Segment[] {
  const segments: Segment[] = [];
  const re = /\[([^\]]*)\]/g;
  let last = 0;
  let pending: string | undefined;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const text = line.slice(last, m.index);
    if (pending !== undefined || text) segments.push(pending !== undefined ? { chord: pending, lyric: text } : { lyric: text });
    pending = m[1].trim();
    last = m.index + m[0].length;
  }
  const tail = line.slice(last);
  if (pending !== undefined) segments.push({ chord: pending, lyric: tail });
  else if (tail || !segments.length) segments.push({ lyric: tail });
  return segments;
}

function isChordOnlySegments(segments: Segment[]): boolean {
  return segments.some((s) => s.chord) && segments.every((s) => /^[\s|/\-.:x×\d()]*$/i.test(s.lyric));
}

export function parseChordPro(source: string): Sheet {
  const meta: Record<string, string> = {};
  const sections: Section[] = [];
  let current = null as Section | null;
  let explicit = false;
  const counters: Partial<Record<SectionType, number>> = {};

  const start = (type: SectionType, label?: string, isExplicit = true) => {
    if (current && current.lines.length === 0 && !current.isRepeat && !explicit) sections.pop();
    trimSection(current);
    counters[type] = (counters[type] ?? 0) + 1;
    // A blank label (' ') marks a paragraph with no heading of its own.
    const name = label === undefined ? SECTION_LABELS[type] : label.trim() || (isExplicit ? SECTION_LABELS[type] : ' ');
    current = { type, label: name, lines: [] };
    sections.push(current);
    explicit = isExplicit;
  };
  const ensure = () => {
    if (!current) start('part', ' ', false);
    return current as unknown as Section;
  };

  const lines = source.replace(/\r\n?/g, '\n').split('\n');
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    const trimmed = line.trim();
    if (trimmed.startsWith('#')) continue;

    const directive = /^\{([^:}]+)(?::\s*([^}]*))?\}$/.exec(trimmed);
    if (directive) {
      const name = directive[1].trim().toLowerCase();
      const value = (directive[2] ?? '').trim();
      if (META_ALIASES[name]) { meta[META_ALIASES[name]] = value; continue; }
      const so = /^(?:start_of_|so)([a-z_-]+)$/.exec(name);
      const eo = /^(?:end_of_|eo)([a-z_-]+)$/.exec(name);
      const short: Record<string, SectionType> = { v: 'verse', c: 'chorus', b: 'bridge', p: 'part', i: 'intro' };
      if (so) {
        const word = so[1].replace(/_/g, '-');
        const type = SECTION_WORDS[word] ?? short[word] ?? 'part';
        start(type, value || undefined);
        continue;
      }
      if (eo) { trimSection(current); current = null; explicit = false; continue; }
      if (name === 'chorus') {
        const prev = [...sections].reverse().find((s) => s.type === 'chorus' && !s.isRepeat);
        trimSection(current);
        const sec: Section = { type: 'chorus', label: value || prev?.label || 'Chorus', lines: prev ? prev.lines : [], isRepeat: true };
        sections.push(sec);
        current = null;
        continue;
      }
      if (name === 'comment' || name === 'c' || name === 'ci' || name === 'comment_italic' || name === 'highlight') {
        ensure().lines.push({ kind: 'comment', segments: [], text: value });
        continue;
      }
      continue; // unknown directives are ignored
    }

    const header = parseSectionHeader(trimmed);
    if (header && !/\[[^\]]+\][^\s]/.test(trimmed)) {
      start(header.type, header.label);
      continue;
    }

    if (!trimmed) {
      if (current && !explicit && current.lines.length) {
        // A blank line ends an implicit section (paragraph) in loose sheets.
        trimSection(current);
        current = null;
      } else if (current) {
        current.lines.push({ kind: 'empty', segments: [] });
      }
      continue;
    }

    const segments = splitSegments(line);
    const kind: SheetLine['kind'] = isChordOnlySegments(segments) ? 'chords' : 'lyrics';
    ensure().lines.push({ kind, segments });
  }
  trimSection(current);
  return { meta, sections: sections.filter((s) => s.lines.length || s.isRepeat) };
}

function trimSection(s: Section | null) {
  if (!s) return;
  while (s.lines.length && s.lines[s.lines.length - 1].kind === 'empty') s.lines.pop();
  while (s.lines.length && s.lines[0].kind === 'empty') s.lines.shift();
}

export function serializeChordPro(sheet: Sheet): string {
  const out: string[] = [];
  for (const [k, v] of Object.entries(sheet.meta)) out.push(`{${k}: ${v}}`);
  if (out.length) out.push('');
  for (const s of sheet.sections) {
    if (s.isRepeat) { out.push(`{chorus${s.label && s.label !== 'Chorus' ? ': ' + s.label : ''}}`, ''); continue; }
    const tag = s.type === 'pre-chorus' ? 'pre_chorus' : s.type;
    const label = s.label.trim();
    out.push(`{start_of_${tag}${label ? ': ' + label : ''}}`);
    for (const l of s.lines) {
      if (l.kind === 'comment') out.push(`{comment: ${l.text ?? ''}}`);
      else if (l.kind === 'empty') out.push('');
      else out.push(l.segments.map((seg) => (seg.chord !== undefined ? `[${seg.chord}]` : '') + seg.lyric).join(''));
    }
    out.push(`{end_of_${tag}}`, '');
  }
  return out.join('\n').trim() + '\n';
}

/** All chord symbols in order of appearance (repeated choruses included). */
export function chordSequence(sheet: Sheet): string[] {
  const out: string[] = [];
  for (const s of sheet.sections)
    for (const l of s.lines) for (const seg of l.segments) if (seg.chord && parseChord(seg.chord)) out.push(seg.chord);
  return out;
}

/** Distinct chord symbols in order of first appearance. */
export function distinctChords(sheet: Sheet): string[] {
  return [...new Set(chordSequence(sheet))];
}

export function sheetHasLyrics(sheet: Sheet): boolean {
  return sheet.sections.some((s) => s.lines.some((l) => l.kind === 'lyrics' && l.segments.some((seg) => seg.lyric.trim())));
}

/** Remove lyrics, keep chords (used when lyrics are not licensed for display). */
export function stripLyrics(sheet: Sheet): Sheet {
  return {
    meta: sheet.meta,
    sections: sheet.sections.map((s) => ({
      ...s,
      lines: s.lines
        .filter((l) => l.kind !== 'lyrics' || l.segments.some((seg) => seg.chord))
        .map((l) =>
          l.kind === 'lyrics' || l.kind === 'chords'
            ? { kind: 'chords' as const, segments: l.segments.filter((seg) => seg.chord).map((seg) => ({ chord: seg.chord, lyric: '' })) }
            : l,
        ),
    })),
  };
}

// ── Chords-over-lyrics importer ───────────────────────────────────────────────

const BAR_TOKENS = /^(\||\|\||:\||\|:|-+|\/|%|\(|\)|x\d+|×\d+|\(x\d+\)|n\.?c\.?)$/i;

export function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return false;
  let chords = 0;
  for (const t of tokens) {
    const clean = t.replace(/^\(|\)$/g, '');
    if (parseChord(clean)) chords++;
    else if (!BAR_TOKENS.test(t)) return false;
  }
  return chords > 0;
}

/**
 * Convert "chords above lyrics" text into ChordPro. Chord positions are taken
 * from their column over the lyric line below.
 */
export function chordsOverLyricsToChordPro(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
  const out: string[] = [];
  let openSection: string | null = null;
  const close = () => { if (openSection) { out.push(`{end_of_${openSection}}`, ''); openSection = null; } };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const header = parseSectionHeader(line);
    if (header) {
      close();
      const tag = header.type === 'pre-chorus' ? 'pre_chorus' : header.type;
      out.push(`{start_of_${tag}: ${header.label}}`);
      openSection = tag;
      continue;
    }
    if (isChordLine(line)) {
      const next = lines[i + 1];
      const chordPositions: { col: number; chord: string }[] = [];
      const re = /\S+/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line))) {
        const tok = m[0].replace(/^\(|\)$/g, '');
        if (parseChord(tok)) chordPositions.push({ col: m.index, chord: tok });
      }
      if (next !== undefined && next.trim() && !isChordLine(next) && !parseSectionHeader(next)) {
        let lyric = next;
        const maxCol = Math.max(...chordPositions.map((c) => c.col));
        if (lyric.length < maxCol) lyric = lyric.padEnd(maxCol, ' ');
        let merged = '';
        let cursor = 0;
        for (const c of chordPositions) {
          merged += lyric.slice(cursor, c.col) + `[${c.chord}]`;
          cursor = c.col;
        }
        merged += lyric.slice(cursor);
        out.push(merged.replace(/\s+$/, ''));
        i++;
      } else {
        out.push(chordPositions.map((c) => `[${c.chord}]`).join(' '));
      }
      continue;
    }
    out.push(line.replace(/\s+$/, ''));
  }
  close();
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** Detect whether pasted text is ChordPro (inline [chords] or {directives}) or chords-over-lyrics. */
export function detectSheetFormat(text: string): 'chordpro' | 'chords-over-lyrics' | 'plain' {
  if (/\{(start_of_|so[cvb]|title|t:|comment|c:)/i.test(text) || /\[[A-G][^\]]{0,8}\][^\s\]]/.test(text)) return 'chordpro';
  const lines = text.split(/\r?\n/);
  if (lines.some((l) => isChordLine(l))) return 'chords-over-lyrics';
  return 'plain';
}

/** Normalise any supported input to ChordPro. */
export function toChordPro(text: string): string {
  const fmt = detectSheetFormat(text);
  return fmt === 'chords-over-lyrics' ? chordsOverLyricsToChordPro(text) : text;
}

export function isRtl(text: string): boolean {
  return /[֐-׿יִ-ﭏ]/.test(text);
}
