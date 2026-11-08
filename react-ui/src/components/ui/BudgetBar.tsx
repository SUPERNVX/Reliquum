import type { CurrencyCode } from '../../types';
import { fmt } from '../../utils/formatters';
import { useReveal } from '../../hooks/useReveal';

interface BudgetBarProps {
  label: string;
  spent: number;
  budget: number;
  color: string;
  currency: CurrencyCode;
  delay?: number;
}

export function BudgetBar({ label, spent, budget, color, currency, delay = 0 }: BudgetBarProps) {
  const pct = budget > 0 ? (spent / budget) * 100 : 0;
  const over = pct > 100;
  // Flips false → true after a double rAF so the width transition animates.
  const revealed = useReveal([pct]);

  return (
    <div className="bd-item">
      <div className="bd-row">
        <span>{label}</span>
        <b className={over ? 'over' : ''}>{Math.round(pct)}%</b>
      </div>
      <div className="bd-bar">
        <u style={{
          transform: `scaleX(${revealed ? Math.min(pct, 100) / 100 : 0})`,
          background: over ? 'var(--accent)' : color,
          transitionDelay: delay + 'ms',
        }} />
      </div>
      <div className="bd-sub">{fmt(spent, currency, false)} of {fmt(budget, currency, false)}</div>
    </div>
  );
}
