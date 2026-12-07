/** Renders a parsed chord sheet: section labels, chords placed above the syllables they fall on. */
import { Fragment, memo } from 'react';
import { type Section, type Sheet, type SheetLine, isRtl } from '@kinor/theory';

export interface ChordText { text: string; substituted?: boolean; title?: string }

interface Props {
  sheet: Sheet;
  chordText: (source: string) => ChordText | null;
  onChord?: (source: string) => void;
  size?: number;
  columns?: boolean;
  className?: string;
  /** Collapse repeated choruses to a one-line reminder. */
  compactRepeats?: boolean;
}

/** Split a segment so lines can wrap between words: the chord stays on the first word. */
function pieces(lyric: string): string[] {
  const parts = lyric.match(/\S*\s*/g)?.filter(Boolean) ?? [];
  return parts.length ? parts : [''];
}

function Line({ line, chordText, onChord }: { line: SheetLine; chordText: Props['chordText']; onChord?: Props['onChord'] }) {
  if (line.kind === 'comment') return <div className="comment">{line.text}</div>;
  if (line.kind === 'empty') return <div className="ln" aria-hidden="true" />;
  const text = line.segments.map((s) => s.lyric).join('');
  const rtl = isRtl(text);
  const chordsOnly = line.kind === 'chords';
  const hasChords = line.segments.some((s) => s.chord);
  const chordEl = (src: string) => {
    const ct = chordText(src);
    if (!ct) return <span className="c" aria-hidden="true">{src}</span>;
    return (
      <button type="button" className={'c' + (ct.substituted ? ' sw' : '')} title={ct.title ?? `Show ${ct.text} diagram`} onClick={() => onChord?.(src)}>
        {ct.text}
      </button>
    );
  };
  if (chordsOnly) {
    return (
      <div className={'ln chordsonly' + (rtl ? ' rtl' : '')}>
        {line.segments.map((seg, i) => (
          <Fragment key={i}>
            {seg.chord && <span className="sg">{chordEl(seg.chord)}</span>}
            {seg.lyric.trim() && <span className="bar">{seg.lyric.trim()}</span>}
          </Fragment>
        ))}
      </div>
    );
  }
  return (
    <div className={'ln' + (rtl ? ' rtl' : '') + (hasChords ? '' : ' nochords')} dir={rtl ? 'rtl' : undefined}>
      {line.segments.map((seg, i) =>
        pieces(seg.lyric).map((p, j) => (
          <span className="sg" key={`${i}.${j}`}>
            {j === 0 && seg.chord ? chordEl(seg.chord) : hasChords ? <span className="c ph" aria-hidden="true" /> : null}
            <span className="l">{p || (seg.chord ? ' ' : '')}</span>
          </span>
        )),
      )}
    </div>
  );
}

function SectionView({ section, chordText, onChord, compact }: { section: Section; chordText: Props['chordText']; onChord?: Props['onChord']; compact?: boolean }) {
  const isChorus = section.type === 'chorus';
  const showLabel = section.label.trim().length > 0;
  return (
    <section className="section" data-section={section.type}>
      {showLabel && (
        <div className={'slabel' + (isChorus ? ' chorus' : '')}>
          {section.label}
          {section.isRepeat && <span className="rep">repeat</span>}
        </div>
      )}
      {section.isRepeat && compact ? null : (
        <div className={isChorus ? 'chorus-body' : undefined}>
          {section.lines.map((l, i) => <Line key={i} line={l} chordText={chordText} onChord={onChord} />)}
        </div>
      )}
    </section>
  );
}

function ChordSheetImpl({ sheet, chordText, onChord, size = 18, columns, className, compactRepeats }: Props) {
  return (
    <div className={'sheet' + (columns ? ' cols' : '') + (className ? ' ' + className : '')} style={{ ['--lyric-size' as string]: `${size}px` }}>
      {sheet.sections.map((s, i) => <SectionView key={i} section={s} chordText={chordText} onChord={onChord} compact={compactRepeats} />)}
    </div>
  );
}

export const ChordSheet = memo(ChordSheetImpl);
