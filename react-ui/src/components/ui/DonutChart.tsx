import { useRef, useEffect } from 'react';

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

export function DonutChart({ entries, total, format }: DonutChartProps) {
  const gRef = useRef<SVGGElement>(null);
  const C = 2 * Math.PI * 78;

  useEffect(() => {
    if (!gRef.current) return;
    let start = 0;
    const circles = gRef.current.querySelectorAll('circle');
    circles.forEach((circle, i) => {
      const v = entries[i]?.value || 0;
      const len = total > 0 ? (v / total) * C : 0;
      const gap = Math.min(3, len * 0.3);
      const dash = Math.max(len - gap, 0.4);
      circle.setAttribute('stroke-dasharray', `0 ${C}`);
      circle.setAttribute('stroke-dashoffset', String(-start));
      circle.setAttribute('data-dash', `${dash} ${C - dash}`);
      start += len;
    });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        circles.forEach(circle => {
          const dd = circle.getAttribute('data-dash');
          if (dd) circle.setAttribute('stroke-dasharray', dd);
        });
      });
    });
  }, [entries, total, C]);

  return (
    <div className="donut-wrap">
      <div className="donut">
        <svg viewBox="0 0 200 200">
          <g ref={gRef} transform="rotate(-90 100 100)">
            {entries.map((e, i) => (
              <circle key={e.key} cx="100" cy="100" r="78" fill="none" strokeWidth="22"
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
        {entries.map((e, i) => {
          const pct = total > 0 ? (e.value / total * 100) : 0;
          return (
            <div key={e.key}>
              <div className="lg-row" style={{ '--c': e.color } as React.CSSProperties}>
                <i />
                <span>{e.label}</span>
                <b>{format(e.value)}</b>
              </div>
              <div className="lg-bar">
                <u data-w={pct.toFixed(1)} style={{ background: e.color, transitionDelay: (i * 70 + 200) + 'ms' }} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
