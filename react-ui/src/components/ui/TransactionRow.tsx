import { useCallback } from 'react';
import type { Transaction, CurrencyCode, CategoryConfig } from '../../types';
import { CATS } from '../../data/mockData';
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
    <div className="tx-row" style={{ animationDelay: delay + 'ms' }} onClick={handleClick}>
      <span className="tx-row-ic" style={{ background: c.color + '1F' }}>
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
