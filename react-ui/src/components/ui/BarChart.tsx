import { useRef, useCallback, useLayoutEffect, useState } from 'react';

interface BarChartProps {
  values: number[];
  labels: string[];
  selIdx: number;
  onSelect: (i: number) => void;
  format: (v: number) => string;
}

export function BarChart({ values, labels, selIdx, onSelect, format }: BarChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [tipPos, setTipPos] = useState({ left: 0, top: 0 });

  const handleClick = useCallback((e: React.MouseEvent) => {
    const col = (e.target as HTMLElement).closest('.bar-col');
    if (!col) return;
    onSelect(Number(col.getAttribute('data-i')));
  }, [onSelect]);

  // Guard: all-zero values would yield NaN heights (0/0)
  const max = Math.max(0, ...values) || 1;

  useLayoutEffect(() => {
    const chart = chartRef.current;
    if (!chart || selIdx < 0) return;
    const col = chart.querySelector<HTMLElement>(`.bar-col[data-i="${selIdx}"]`);
    if (!col) return;
    const bar = col.querySelector<HTMLElement>('.bar');
    if (!bar) return;
    const colLeft = col.offsetLeft;
    const colW = col.offsetWidth;
    const barBottom = bar.offsetHeight;
    const chartH = chart.offsetHeight;
    setTipPos({
      left: colLeft + colW / 2,
      top: chartH - barBottom - 34,
    });
  }, [selIdx, values]);

  return (
    <div className="chart" ref={chartRef} onClick={handleClick}>
      {values.map((v, i) => (
        <div key={i} className={`bar-col${i === selIdx ? ' is-sel' : ''}`} data-i={i}>
          <div className="bar" style={{ '--h': (v / max * 100).toFixed(1) + '%', '--bd': (i * 55) + 'ms' } as React.CSSProperties} />
          <span className="bar-lb">{labels[i]}</span>
        </div>
      ))}
      <div className={`chart-tip${selIdx >= 0 ? ' show' : ''}`} style={{ transform: `translate(calc(${tipPos.left}px - 50%), ${tipPos.top}px)` }}>
        {selIdx >= 0 ? format(values[selIdx]) : ''}
      </div>
    </div>
  );
}
