/** Guitar chord diagram (SVG): strings vertical, low E on the left (mirrored for left-handed players). */
import { memo } from 'react';
import { type Chord, type Voicing, STANDARD, diagramBaseFret, mod, pc } from '@kinor/theory';

interface Props {
  voicing: Pick<Voicing, 'frets' | 'fingers' | 'barres'>;
  name?: string;
  chord?: Chord;
  leftHanded?: boolean;
  /** Pixel width; the height follows. */
  width?: number;
  showFingers?: boolean;
  title?: string;
}

const SX = 14;
const X0 = 18;
const FH = 17;

function ChordDiagramImpl({ voicing, name, chord, leftHanded, width = 96, showFingers = true, title }: Props) {
  const { frets, fingers, barres } = voicing;
  const base = diagramBaseFret(frets);
  const played = frets.filter((f): f is number => f !== null && f > 0);
  const maxF = played.length ? Math.max(...played) : base;
  const rows = Math.max(4, maxF - base + 1);
  const top = name ? 38 : 20;
  const nutY = top;
  const H = nutY + rows * FH + 8;
  const W = X0 * 2 + SX * 5;
  const sx = (i: number) => X0 + (leftHanded ? 5 - i : i) * SX;
  const fy = (f: number) => nutY + (f - base + 0.5) * FH;
  const rootPc = chord ? pc(chord.root) : null;
  const isRoot = (i: number, f: number) => rootPc !== null && mod(STANDARD.strings[i] + f, 12) === rootPc;
  const label = title ?? `${name ?? 'Chord'} diagram: ${frets.map((f) => (f === null ? 'x' : f)).join(' ')}`;

  return (
    <svg className="dgm" viewBox={`0 0 ${W} ${H}`} width={width} role="img" aria-label={label}>
      {name && <text className="name" x={W / 2} y={15} textAnchor="middle">{name}</text>}
      {/* open / muted markers */}
      {frets.map((f, i) => (f === null || f === 0) && (
        <text key={'m' + i} className="mark" x={sx(i)} y={nutY - 6} textAnchor="middle">{f === null ? '×' : '○'}</text>
      ))}
      {/* nut or position */}
      {base === 1 ? (
        <rect className="nut" x={X0 - 1} y={nutY - 3} width={SX * 5 + 2} height={4} rx={1} />
      ) : (
        <text className="pos" x={leftHanded ? W - 4 : 4} y={nutY + FH * 0.5 + 4} textAnchor={leftHanded ? 'end' : 'start'}>{base}</text>
      )}
      {Array.from({ length: rows + 1 }, (_, r) => (
        <line key={'f' + r} className="fret" x1={X0} x2={X0 + SX * 5} y1={nutY + r * FH} y2={nutY + r * FH} strokeWidth={r === 0 && base > 1 ? 1.4 : 1} />
      ))}
      {Array.from({ length: 6 }, (_, i) => (
        <line key={'s' + i} className="str" x1={sx(i)} x2={sx(i)} y1={nutY} y2={nutY + rows * FH} strokeWidth={1 + (5 - i) * 0.12} />
      ))}
      {barres.map((b, k) => {
        const x1 = Math.min(sx(b.from), sx(b.to));
        const x2 = Math.max(sx(b.from), sx(b.to));
        return (
          <g key={'b' + k}>
            <rect className="barre" x={x1 - 6} y={fy(b.fret) - 6} width={x2 - x1 + 12} height={12} rx={6} />
            {showFingers && <text className="fnum" x={(x1 + x2) / 2} y={fy(b.fret) + 3.5} textAnchor="middle">{b.finger === 5 ? 'T' : b.finger}</text>}
          </g>
        );
      })}
      {frets.map((f, i) => {
        if (f === null || f === 0) return null;
        const underBarre = barres.some((b) => b.fret === f && i >= b.from && i <= b.to && fingers[i] === b.finger);
        if (underBarre) return null;
        return (
          <g key={'d' + i}>
            <circle className={'dot' + (isRoot(i, f) ? ' root' : '')} cx={sx(i)} cy={fy(f)} r={6.3} />
            {showFingers && fingers[i] > 0 && <text className="fnum" x={sx(i)} y={fy(f) + 3.5} textAnchor="middle">{fingers[i] === 5 ? 'T' : fingers[i]}</text>}
          </g>
        );
      })}
    </svg>
  );
}

export const ChordDiagram = memo(ChordDiagramImpl);

/** Five dots for a 1–5 difficulty rating. */
export function Pips({ value, label }: { value: number; label?: string }) {
  const n = Math.round(value);
  return (
    <span className="pips" role="img" aria-label={label ?? `Difficulty ${n} of 5`}>
      {[1, 2, 3, 4, 5].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}
    </span>
  );
}
