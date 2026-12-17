import { useMemo } from 'react';
import { formatPrice } from '../../utils/format.js';
import './Admin.css';

/**
 * Area chart drawn as inline SVG — no charting library.
 *
 * The series is sparse: the API returns only days that had revenue, so
 * the gaps are filled here. Without that, three sales a month apart
 * would render as three evenly spaced points and imply steady trade.
 */
function fillGaps(series, days) {
  const byDate = new Map(series.map((d) => [d.date, d]));
  const out = [];
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  cursor.setDate(cursor.getDate() - (days - 1));

  for (let i = 0; i < days; i += 1) {
    const key = cursor.toISOString().slice(0, 10);
    out.push({ date: key, revenue: byDate.get(key)?.revenue ?? 0, orders: byDate.get(key)?.orders ?? 0 });
    cursor.setDate(cursor.getDate() + 1);
  }
  return out;
}

const W = 760;
const H = 200;
const PAD = { top: 12, right: 8, bottom: 20, left: 46 };

export default function RevenueChart({ series = [], days = 30 }) {
  const points = useMemo(() => fillGaps(series, days), [series, days]);

  const max = Math.max(1, ...points.map((p) => p.revenue));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  const x = (i) => PAD.left + (points.length === 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
  const y = (v) => PAD.top + innerH - (v / max) * innerH;

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.revenue).toFixed(1)}`).join(' ');
  const area = `${line} L${x(points.length - 1).toFixed(1)},${(PAD.top + innerH).toFixed(1)} L${x(0).toFixed(1)},${(PAD.top + innerH).toFixed(1)} Z`;

  const total = points.reduce((s, p) => s + p.revenue, 0);
  if (total === 0) {
    return <p className="rc-empty">No revenue in the last {days} days yet.</p>;
  }

  const gridValues = [0, max / 2, max];
  const labelEvery = Math.max(1, Math.round(points.length / 6));

  return (
    <div className="rc-root">
      <svg className="rc-svg" viewBox={`0 0 ${W} ${H}`} role="img"
           aria-label={`Revenue over the last ${days} days, total ${formatPrice(total)}`}>
        {gridValues.map((v) => (
          <g key={v}>
            <line className="rc-grid" x1={PAD.left} x2={W - PAD.right} y1={y(v)} y2={y(v)} />
            <text className="rc-axis" x={PAD.left - 6} y={y(v) + 2.5} textAnchor="end">
              {v >= 1000 ? `${Math.round(v / 1000)}k` : Math.round(v)}
            </text>
          </g>
        ))}

        <path className="rc-area" d={area} />
        <path className="rc-line" d={line} />

        {points.map((p, i) => (p.revenue > 0 ? (
          <circle key={p.date} className="rc-dot" cx={x(i)} cy={y(p.revenue)} r="2">
            <title>{`${p.date} — ${formatPrice(p.revenue)} from ${p.orders} order${p.orders === 1 ? '' : 's'}`}</title>
          </circle>
        ) : null))}

        {points.map((p, i) => (i % labelEvery === 0 ? (
          <text key={`l-${p.date}`} className="rc-axis" x={x(i)} y={H - 6} textAnchor="middle">
            {p.date.slice(5)}
          </text>
        ) : null))}
      </svg>
    </div>
  );
}
