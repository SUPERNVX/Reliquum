import { useCallback } from 'react';
import type { Transaction, CurrencyCode, CategoryConfig } from '../../types';
import { CATS } from '../../data/constants';
import { fmt } from '../../utils/formatters';
import { CatIcon } from './CatIcon';

interface Props {
  transaction: Transaction;
  isNew?: boolean;
  currency: CurrencyCode;
  userCats?: Record<string, CategoryConfig>;
  onOpenDetail: (tx: Transaction) => void;
}

export function TransactionItem({ transaction: t, isNew, currency, userCats, onOpenDetail }: Props) {
  const allCats = userCats ? { ...CATS, ...userCats } : CATS;
  const c = allCats[t.cat] || CATS.other;
  const isIn = t.amt > 0;

  const handleClick = useCallback(() => {
    onOpenDetail(t);
  }, [t, onOpenDetail]);

  const cls = [
    'tx',
    isNew ? 'is-new' : '',
  ].filter(Boolean).join(' ');

  return (
    <div
      className={cls}
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleClick(); } }}
      style={{ '--c': c.cssVar || c.color } as React.CSSProperties}
    >
      <span className="tx-ic"><CatIcon name={c.icon} /></span>
      <div className="tx-main">
        <b>{t.name}</b>
        <span>{c.label} · {t.day}{t.time ? ' · ' + t.time : ''}</span>
      </div>
      <b className={`tx-amt${isIn ? ' in' : ''}`}>{isIn ? '+' : '−'}{fmt(Math.abs(t.amt), currency, false)}</b>
    </div>
  );
}
