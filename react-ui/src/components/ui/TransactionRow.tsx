import { useCallback } from 'react';
import type { Transaction, CurrencyCode, CategoryConfig } from '../../types';
import { CATS } from '../../data/constants';
import { fmt } from '../../utils/formatters';
import { CatIcon } from './CatIcon';

interface Props {
  transaction: Transaction;
  index?: number;
  currency: CurrencyCode;
  userCats?: Record<string, CategoryConfig>;
  onOpenDetail?: (tx: Transaction) => void;
}

export function TransactionRow({ transaction: t, index = 0, currency, userCats, onOpenDetail }: Props) {
  const allCats = userCats ? { ...CATS, ...userCats } : CATS;
  const c = allCats[t.cat] || CATS.other;
  const isIncome = t.amt > 0;
  const delay = Math.min(index, 8) * 40;

  const handleClick = useCallback(() => {
    onOpenDetail?.(t);
  }, [t, onOpenDetail]);

  return (
    <div
      className="tx-row"
      role="button"
      tabIndex={0}
      style={{ animationDelay: delay + 'ms' }}
      onClick={handleClick}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClick(); } }}
    >
      {/* 12% tint of the category color (same rendered value as the old '#rrggbbaa' concat) */}
      <span className="tx-row-ic" style={{ background: `color-mix(in srgb, ${c.color} 12%, transparent)` }}>
        <CatIcon name={c.icon} />
      </span>
      <div className="tx-row-main">
        <p className="tx-row-name">{t.name}</p>
        <p className="tx-row-sub">{c.label} · {t.time}</p>
      </div>
      <p className={`tx-row-amt${isIncome ? ' in' : ''}`}>
        {isIncome ? '+' : '−'}{fmt(Math.abs(t.amt), currency, false)}
      </p>
    </div>
  );
}
