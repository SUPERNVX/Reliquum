import { useRef, useCallback, useState } from 'react';
import type { TransactionType, CategoryKey, CurrencyCode, CategoryConfig } from '../../types';
import type { StoreActions } from '../../hooks/useStore';
import { CATS, EXP_CATS, INC_CATS, SYM, CURRENCY_LOCALE } from '../../data/constants';
import { CatIcon } from './CatIcon';
import { SegmentedControl } from './SegmentedControl';

interface BottomSheetProps {
  open: boolean;
  type: TransactionType;
  amtStr: string;
  chip: CategoryKey;
  currency: CurrencyCode;
  userCats?: Record<string, CategoryConfig>;
  onClose: StoreActions['closeSheet'];
  onTypeChange: StoreActions['setType'];
  onAmtChange: StoreActions['setAmtStr'];
  onChipChange: StoreActions['setChip'];
  onConfirm: StoreActions['addTx'];
}

export function BottomSheet({ open, type, amtStr, chip, currency, userCats, onClose, onTypeChange, onAmtChange, onChipChange, onConfirm }: BottomSheetProps) {
  const grabRef = useRef<HTMLDivElement>(null);
  const startTs = useRef(0);
  const [dragStart, setDragStart] = useState<number | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);

  const handleGrabDown = useCallback((e: React.PointerEvent) => {
    setDragStart(e.clientY);
    setDragging(true);
    startTs.current = Date.now();
    grabRef.current?.setPointerCapture(e.pointerId);
  }, []);

  const handleGrabMove = useCallback((e: React.PointerEvent) => {
    if (dragStart === null) return;
    const dy = e.clientY - dragStart;
    // Rubber-band resistance: full follow downward, 0.3x upward
    setOffset(dy > 0 ? dy : dy * 0.3);
  }, [dragStart]);

  const handleGrabUp = useCallback((e: React.PointerEvent) => {
    if (dragStart === null) return;
    const dy = e.clientY - dragStart;
    setDragStart(null);
    setDragging(false);
    setOffset(0);
    // Velocity-based dismissal: a fast downward flick closes even below the threshold
    const dt = Math.max(Date.now() - startTs.current, 1);
    const fast = dy > 0 && dy / dt > 0.11;
    if (dy > 90 || fast) onClose();
  }, [dragStart, onClose]);

  const handleKey = useCallback((k: string) => {
    if (k === 'del') {
      onAmtChange(amtStr.slice(0, -1) || '0');
    } else if (k === '.') {
      if (!amtStr.includes('.')) onAmtChange(amtStr + '.');
    } else {
      const [i, d] = amtStr.split('.');
      if (d !== undefined && d.length >= 2) return;
      if (d === undefined && i.replace(/[^0-9]/g, '').length >= 5) return;
      onAmtChange(amtStr === '0' ? k : amtStr + k);
    }
  }, [amtStr, onAmtChange]);

  const builtInCats = type === 'expense' ? EXP_CATS : INC_CATS;
  const allCats = userCats ? { ...CATS, ...userCats } : CATS;
  // User-created categories that aren't built-in and belong to the active tab.
  // Legacy entries without `kind` default to expense (previous behaviour).
  const userCatKeys = userCats
    ? Object.entries(userCats)
        .filter(([k, cfg]) => !builtInCats.includes(k) && (cfg.kind ?? 'expense') === type)
        .map(([k]) => k)
    : [];
  const cats = [...builtInCats, ...userCatKeys];
  const [intPart, decPart] = amtStr.split('.');
  const displayVal = Number(intPart).toLocaleString(CURRENCY_LOCALE[currency]) + (decPart !== undefined ? '.' + decPart : '');
  const ok = parseFloat(amtStr) > 0;

  const handleConfirm = useCallback(() => {
    onConfirm();
  }, [onConfirm]);

  return (
    <>
      <div className={`scrim${open ? ' open' : ''}`} onClick={onClose} />
      <div
        className={`sheet${open ? ' open' : ''}`}
        style={dragging ? { transform: `translateY(${offset}px)`, transition: 'none' } : undefined}
      >
        <div ref={grabRef} className="grab" onPointerDown={handleGrabDown} onPointerMove={handleGrabMove} onPointerUp={handleGrabUp} onPointerCancel={handleGrabUp} />
        <div className="sheet-head">
          <span className="label">New entry</span>
          <button className="icon-btn" aria-label="Close" onClick={onClose}>
            <svg className="ic"><use href="#i-x" /></svg>
          </button>
        </div>
        <SegmentedControl
          options={[{ key: 'expense', label: 'Expense' }, { key: 'income', label: 'Income' }]}
          value={type}
          onChange={(k) => onTypeChange(k as TransactionType)}
          className="mb-1"
        />
        <div className="amount-display">
          <span className="cur">{SYM[currency]}</span>
          <b>{displayVal}</b>
          <span className="caret" />
        </div>
        <div className="chips">
          {cats.map(k => (
            <button key={k} className={`chip${k === chip ? ' is-sel' : ''}`} style={{ '--c': allCats[k]?.cssVar || allCats[k]?.color || 'var(--muted)' } as React.CSSProperties} onClick={() => onChipChange(k)}>
              <span className="cic"><CatIcon name={allCats[k]?.icon || 'Coins'} /></span>
              {allCats[k]?.label || k}
            </button>
          ))}
        </div>
        <div className="keypad">
          {['1','2','3','4','5','6','7','8','9','.','0'].map(k => (
            <button key={k} className="key" onClick={() => handleKey(k)}>{k}</button>
          ))}
          <button className="key" onClick={() => handleKey('del')} aria-label="Delete">
            <svg className="ic" style={{ width: 22, height: 22 }}><use href="#i-del" /></svg>
          </button>
        </div>
        <button className={`cta${type === 'income' ? ' is-income' : ''}`} disabled={!ok} onClick={handleConfirm}>
          {type === 'expense' ? 'Add expense' : 'Add income'}
        </button>
      </div>
    </>
  );
}
