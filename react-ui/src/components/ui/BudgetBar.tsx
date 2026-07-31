import { useRef, useEffect } from 'react';
import type { CurrencyCode } from '../../types';
import { fmt } from '../../utils/formatters';

interface BudgetBarProps {
  label: string;
  spent: number;
  budget: number;
  color: string;
  currency: CurrencyCode;
  delay?: number;
}

export function BudgetBar({ label, spent, budget, color, currency, delay = 0 }: BudgetBarProps) {
  const uRef = useRef<HTMLUListElement>(null);
  const pct = budget > 0 ? (spent / budget) * 100 : 0;
  const over = pct > 100;

  useEffect(() => {
    if (!uRef.current) return;
    uRef.current.style.width = '0';
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        if (uRef.current) uRef.current.style.width = Math.min(pct, 100) + '%';
      });
    });
  }, [pct]);

  return (
    <div className="bd-item">
      <div className="bd-row">
        <span>{label}</span>
        <b className={over ? 'over' : ''}>{Math.round(pct)}%</b>
      </div>
      <div className="bd-bar">
        <u ref={uRef} style={{ background: over ? 'var(--accent)' : color, transitionDelay: delay + 'ms' }} />
      </div>
      <div className="bd-sub">{fmt(spent, currency, false)} of {fmt(budget, currency, false)}</div>
    </div>
  );
}
