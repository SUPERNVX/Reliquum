import { useReveal } from '../../hooks/useReveal';

interface DonutEntry {
  key: string;
  label: string;
  value: number;
  color: string;
}

interface DonutChartProps {
  entries: DonutEntry[];
  total: number;
  format: (v: number) => string;
}

const CIRCUMFERENCE = 2 * Math.PI * 78;

export function DonutChart({ entries, total, format }: DonutChartProps) {
  // Flips false → true after a double rAF so the stroke-dasharray and
  // legend bar width transitions animate from zero to their final values.
  const revealed = useReveal([entries, total]);

  // Segment geometry: each arc is its share of the circumference minus a
  // 3px gap (minimum 0.4px dash), offset by the accumulated arc lengths.
  let acc = 0;
  const segs = entries.map(e => {
    const len = total > 0 ? (e.value / total) * CIRCUMFERENCE : 0;
    const gap = Math.min(3, len * 0.3);
    const seg = {
      dash: Math.max(len - gap, 0.4),
      offset: acc,
      pct: total > 0 ? (e.value / total) * 100 : 0,
    };
    acc += len;
    return seg;
  });

  return (
    <div className="donut-wrap">
      <div className="donut">
        <svg viewBox="0 0 200 200">
          <g transform="rotate(-90 100 100)">
            {entries.map((e, i) => (
              <circle key={e.key} cx="100" cy="100" r="78" fill="none" strokeWidth="22"
                strokeDasharray={revealed ? `${segs[i].dash} ${CIRCUMFERENCE - segs[i].dash}` : `0 ${CIRCUMFERENCE}`}
                strokeDashoffset={-segs[i].offset}
                style={{ stroke: e.color, transitionDelay: (i * 90 + 120) + 'ms' }} />
            ))}
          </g>
        </svg>
        <div className="donut-c">
          <b>{format(total)}</b>
          <span>spent</span>
        </div>
      </div>
      <div className="legend">
        {entries.map((e, i) => (
          <div key={e.key}>
            <div className="lg-row" style={{ '--c': e.color } as React.CSSProperties}>
              <i />
              <span>{e.label}</span>
              <b>{format(e.value)}</b>
            </div>
            <div className="lg-bar">
              <u style={{
                transform: `scaleX(${revealed ? segs[i].pct / 100 : 0})`,
                background: e.color,
                transitionDelay: (i * 70 + 200) + 'ms',
              }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
