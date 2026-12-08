/**
 * Small, quiet charts for the Academy. One series in the accent colour (validated for
 * light and dark), hairline axes, rounded bar ends on a shared baseline, a hover tooltip
 * on every bar and a table view for screen readers and anyone who prefers numbers.
 */
import { useId, useState } from 'react';

export function MinutesChart({ data, goal }: { data: { day: string; minutes: number }[]; goal?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const id = useId();
  const W = 560;
  const H = 150;
  const padL = 30;
  const padB = 22;
  const padT = 10;
  const max = Math.max(goal ?? 0, ...data.map((d) => d.minutes), 10);
  const top = Math.ceil(max / 10) * 10;
  const plotH = H - padB - padT;
  const band = (W - padL - 4) / data.length;
  const bw = Math.min(24, band - 2);
  const y = (v: number) => padT + plotH - (v / top) * plotH;
  const label = (day: string) => new Date(day + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' });
  const total = data.reduce((a, d) => a + d.minutes, 0);
  const h = hover !== null ? data[hover] : null;
  return (
    <figure className="chart" aria-labelledby={id}>
      <figcaption id={id} className="small"><b>Minutes practised</b> <span className="muted">· last {data.length} days · {Math.round(total)} min in all</span></figcaption>
      <div className="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Minutes practised per day for the last ${data.length} days`} onMouseLeave={() => setHover(null)}>
          {[0, top / 2, top].map((t) => (
            <g key={t}>
              <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className="grid" />
              <text x={padL - 6} y={y(t) + 4} textAnchor="end" className="axis">{t}</text>
            </g>
          ))}
          {goal ? (
            <g>
              <line x1={padL} x2={W} y1={y(goal)} y2={y(goal)} className="goal" />
              <text x={W - 2} y={y(goal) - 4} textAnchor="end" className="axis">daily goal {goal}</text>
            </g>
          ) : null}
          {data.map((d, i) => {
            const x = padL + i * band + (band - bw) / 2;
            const bh = Math.max(0, y(0) - y(d.minutes));
            const r = Math.min(4, bh / 2, bw / 2);
            return (
              <g key={d.day}>
                <rect x={padL + i * band} y={padT} width={band} height={plotH + padB} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={-1} />
                {bh > 0 && <path className={'bar' + (hover === i ? ' on' : '')} d={`M${x},${y(0)} V${y(d.minutes) + r} Q${x},${y(d.minutes)} ${x + r},${y(d.minutes)} H${x + bw - r} Q${x + bw},${y(d.minutes)} ${x + bw},${y(d.minutes) + r} V${y(0)} Z`} pointerEvents="none" />}
                {(i === data.length - 1 || i % 7 === 0) && <text x={x + bw / 2} y={H - 6} textAnchor="middle" className="axis">{i === data.length - 1 ? 'Today' : label(d.day)}</text>}
              </g>
            );
          })}
        </svg>
        {h && hover !== null && (
          <div className="chart-tip" style={{ left: `${((padL + hover * band + band / 2) / W) * 100}%` }} role="status">
            <b>{label(h.day)}</b><span>{h.minutes ? `${h.minutes} min` : 'No practice'}</span>
          </div>
        )}
      </div>
      <details className="tiny">
        <summary>Show as a table</summary>
        <table className="tbl small"><thead><tr><th>Day</th><th>Minutes</th></tr></thead><tbody>{data.map((d) => <tr key={d.day}><td>{label(d.day)}</td><td className="num">{d.minutes}</td></tr>)}</tbody></table>
      </details>
    </figure>
  );
}
