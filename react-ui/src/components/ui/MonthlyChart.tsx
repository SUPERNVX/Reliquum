import { useRef, useLayoutEffect, useState } from 'react';

interface MonthlyChartProps {
  labels: string[];
  income: number[];
  spent: number[];
  format: (v: number) => string;
}

export function MonthlyChart({ labels, income, spent, format }: MonthlyChartProps) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [selIdx, setSelIdx] = useState(-1);
  const [tipPos, setTipPos] = useState({ left: 0, top: 0 });

  // Guard: all-zero values would yield NaN heights (0/0)
  const max = Math.max(0, ...income, ...spent) || 1;

  useLayoutEffect(() => {
    const chart = chartRef.current;
    if (!chart || selIdx < 0) return;
    const col = chart.querySelector<HTMLElement>(`.mbar-col[data-i="${selIdx}"]`);
    if (!col) return;
    const bar = col.querySelector<HTMLElement>('.mbar-bar');
    if (!bar) return;
    setTipPos({
      left: col.offsetLeft + col.offsetWidth / 2,
      top: chart.offsetHeight - bar.offsetHeight - 34,
    });
  }, [selIdx, income, spent]);

  const handleClick = (e: React.MouseEvent) => {
    const col = (e.target as HTMLElement).closest('.mbar-col');
    if (!col) return;
    const i = Number(col.getAttribute('data-i'));
    setSelIdx(prev => prev === i ? -1 : i);
  };

  return (
    <div className="mbar-chart" ref={chartRef} onClick={handleClick}>
      <div className="mbar-legend">
        <span className="mbar-legend-item"><span className="mbar-dot income" /> Income</span>
        <span className="mbar-legend-item"><span className="mbar-dot spent" /> Expenses</span>
      </div>
      <div className="mbar-bars">
        {labels.map((label, i) => {
          const incH = (income[i] / max * 100).toFixed(1) + '%';
          const expH = (spent[i] / max * 100).toFixed(1) + '%';
          return (
            <div key={i} className={`mbar-col${i === selIdx ? ' is-sel' : ''}`} data-i={i}>
              <div className="mbar-pair">
                <div className="mbar-bar income" style={{ '--h': incH, '--bd': (i * 55) + 'ms' } as React.CSSProperties} />
                <div className="mbar-bar spent" style={{ '--h': expH, '--bd': (i * 55 + 30) + 'ms' } as React.CSSProperties} />
              </div>
              <span className="mbar-lb">{label}</span>
            </div>
          );
        })}
      </div>
      <div className={`chart-tip${selIdx >= 0 ? ' show' : ''}`} style={{ transform: `translate(calc(${tipPos.left}px - 50%), ${tipPos.top}px)` }}>
        {selIdx >= 0 && (
          <div className="chart-tip-inner">
            <span className="chart-tip-val income">{format(income[selIdx])}</span>
            <span className="chart-tip-val spent">{format(spent[selIdx])}</span>
          </div>
        )}
      </div>
    </div>
  );
}
