import { useState, useEffect, useRef, useCallback } from 'react';
import type { Transaction, CategoryConfig, CategoryKey, CurrencyCode } from '../../types';
import { CATS, PALETTE, RATES } from '../../data/mockData';
import { fmt } from '../../utils/formatters';
import { CatIcon } from './CatIcon';
import { CategoryEditor } from './CategoryEditor';
import { useLongPress } from '../../hooks/useLongPress';

export interface TxFieldUpdates {
  name: string;
  iso: string;
  time: string;
  /** Absolute amount in display currency. */
  amount: number;
}

interface Props {
  tx: Transaction | null;
  userCats: Record<string, CategoryConfig>;
  currency: CurrencyCode;
  onClose: () => void;
  onRemove: (id: number) => void;
  onReverse: (id: number) => void;
  onUpdateTxCat: (txId: number, cat: CategoryKey) => void;
  onAddCat: (key: string, config: CategoryConfig) => void;
  onUpdateCat: (key: string, config: CategoryConfig) => void;
  onRemoveCat: (key: string) => void;
  onUpdateTx: (txId: number, updates: TxFieldUpdates) => void;
}

const THRESHOLD = 120;

export function TransactionDetail({ tx, userCats, currency, onClose, onRemove, onReverse, onUpdateTxCat, onAddCat, onUpdateCat, onRemoveCat, onUpdateTx }: Props) {
  const [visible, setVisible] = useState(false);
  const [render, setRender] = useState(false);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [editorKey, setEditorKey] = useState<CategoryKey | 'new' | null>(null);
  const [newColor, setNewColor] = useState(PALETTE[0]);
  const [confirmReverse, setConfirmReverse] = useState(false);
  // ── Field editing (pencil) ──
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editAmt, setEditAmt] = useState('');

  const startY = useRef(0);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tx) {
      setRender(true);
      setOffset(0);
      setDragging(false);
      setEditorKey(null);
      setNewColor(PALETTE[0]);
      setConfirmReverse(false);
      setEditing(false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true));
      });
    } else {
      setVisible(false);
      setOffset(0);
      setDragging(false);
      setEditorKey(null);
      setConfirmReverse(false);
      setEditing(false);
      const t = setTimeout(() => setRender(false), 500);
      return () => clearTimeout(t);
    }
  }, [tx]);

  const onDragStart = useCallback((e: React.PointerEvent) => {
    // Don't capture yet: capturing on pointerdown retargets the
    // subsequent click to this div, which would break the buttons
    // inside the drag zone (pencil, close). Capture only once a
    // real downward drag begins (see onDragMove).
    startY.current = e.clientY;
    setDragging(true);
  }, []);

  const onDragMove = useCallback((e: React.PointerEvent) => {
    if (!dragging) return;
    const delta = e.clientY - startY.current;
    if (delta > 8 && e.target instanceof HTMLElement) {
      try { e.target.setPointerCapture(e.pointerId); } catch { /* noop */ }
    }
    setOffset(delta > 0 ? delta : delta * 0.3);
  }, [dragging]);

  const onDragEnd = useCallback(() => {
    if (!dragging) return;
    setDragging(false);
    if (offset > THRESHOLD) {
      onClose();
    } else {
      setOffset(0);
    }
  }, [dragging, offset, onClose]);

  if (!render || !tx) return null;

  const allCats = { ...CATS, ...userCats };
  const c = allCats[tx.cat] || CATS.other;
  const isIncome = tx.amt > 0;
  const dateObj = new Date(tx.iso + 'T' + (tx.time || '00:00'));
  const validDate = !isNaN(dateObj.getTime());

  const dateStr = validDate
    ? dateObj.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
    : tx.day || tx.iso || '—';
  const timeStr = validDate
    ? dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
    : tx.time || '—';

  const handleDelete = () => {
    onRemove(tx.id);
    onClose();
  };

  const handleReverse = () => {
    if (!confirmReverse) {
      setConfirmReverse(true);
      return;
    }
    onReverse(tx.id);
    onClose();
  };

  const handleCreate = (key: string, config: CategoryConfig) => {
    onAddCat(key, config);
    onUpdateTxCat(tx.id, key);
    setNewColor(PALETTE[0]);
  };

  const handleEditCat = (key: string, config: CategoryConfig) => {
    onUpdateCat(key, config);
  };

  const startEditing = () => {
    setEditName(tx.name);
    setEditDate(tx.iso);
    setEditTime(tx.time || '12:00');
    setEditAmt((Math.abs(tx.amt) * RATES[currency]).toFixed(2));
    setEditing(true);
  };

  const handleSaveEdit = () => {
    const amount = Math.round(parseFloat(editAmt) * 100) / 100;
    if (!editName.trim() || !(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(editDate)) return;
    const time = /^\d{2}:\d{2}$/.test(editTime) ? editTime : '12:00';
    onUpdateTx(tx.id, { name: editName.trim(), iso: editDate, time, amount });
    setEditing(false);
  };

  const sheetStyle: React.CSSProperties = dragging
    ? { transform: `translateY(${offset}px)`, transition: 'none' }
    : {};

  const scrimOpacity = dragging
    ? Math.max(0, 1 - offset / 400)
    : undefined;

  return (
    <div
      className={`scrim${visible ? ' open' : ''}`}
      onClick={onClose}
      style={scrimOpacity !== undefined ? { opacity: scrimOpacity } : undefined}
    >
      <div
        ref={sheetRef}
        className={`sheet${visible ? ' open' : ''}`}
        onClick={e => e.stopPropagation()}
        style={sheetStyle}
      >
        <div
          className="sheet-drag-zone"
          onPointerDown={onDragStart}
          onPointerMove={onDragMove}
          onPointerUp={onDragEnd}
          onPointerCancel={onDragEnd}
          style={{ touchAction: 'none' }}
        >
          <div className="grab" />
          <div className="detail-head">
            <div>
              <p className="detail-cat" style={{ color: c.color }}>{c.label}</p>
              <h3 className="detail-name">{tx.name}</h3>
              <p className="detail-sub">{tx.day}{tx.time ? ' · ' + tx.time : ''}</p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button className="detail-close" onClick={() => (editing ? setEditing(false) : startEditing())} aria-label={editing ? 'Cancel editing' : 'Edit transaction'}>
                {editing ? (
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M17.5 3.5 20.5 6.5 8 19H5v-3L17.5 3.5z" /><path d="m14.5 6.5 3 3" /></svg>
                )}
              </button>
              {!editing && (
                <button className="detail-close" onClick={onClose} aria-label="Close">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                </button>
              )}
            </div>
          </div>

          <div className="detail-amt">
            <span className={`detail-amt-val${isIncome ? ' in' : ''}`}>
              {isIncome ? '+' : '−'}{fmt(Math.abs(tx.amt), currency, false)}
            </span>
          </div>
        </div>

        <dl className="detail-rows">
          {editing ? (
            <>
              <div className="detail-row" style={{ display: 'block' }}>
                <dt className="detail-row-label" style={{ marginBottom: 6 }}>Name</dt>
                <dd><input className="cat-input" value={editName} onChange={e => setEditName(e.target.value)} maxLength={40} /></dd>
              </div>
              <div className="detail-row" style={{ display: 'block' }}>
                <dt className="detail-row-label" style={{ marginBottom: 6 }}>Date</dt>
                <dd><input type="date" className="cat-input" value={editDate} onChange={e => setEditDate(e.target.value)} /></dd>
              </div>
              <div className="detail-row" style={{ display: 'flex', gap: 8 }}>
                <div style={{ flex: 1 }}>
                  <dt className="detail-row-label" style={{ marginBottom: 6 }}>Time</dt>
                  <dd><input type="time" className="cat-input" value={editTime} onChange={e => setEditTime(e.target.value)} /></dd>
                </div>
                <div style={{ flex: 1 }}>
                  <dt className="detail-row-label" style={{ marginBottom: 6 }}>Amount ({currency})</dt>
                  <dd><input type="number" min="0.01" step="0.01" className="cat-input" value={editAmt} onChange={e => setEditAmt(e.target.value)} /></dd>
                </div>
              </div>
              <div className="cat-form-actions">
                <button className="detail-btn" onClick={() => setEditing(false)}>Cancel</button>
                <button className="detail-btn primary" onClick={handleSaveEdit}>Save</button>
              </div>
            </>
          ) : (
            <>
              <DetailRow label="Name">{tx.name}</DetailRow>
              <DetailRow label="Date">{dateStr}</DetailRow>
              <DetailRow label="Time">{timeStr}</DetailRow>
            </>
          )}
        </dl>

        <div className="detail-section">
          <p className="detail-section-label">Category</p>
          <div className="cat-grid">
            {Object.entries(allCats).map(([key, cfg]) => (
              <CatChip
                key={key}
                selected={key === tx.cat}
                label={cfg.label}
                color={cfg.color}
                icon={cfg.icon}
                isCustom={!(key in CATS)}
                onSelect={() => onUpdateTxCat(tx.id, key)}
                onEdit={() => setEditorKey(key)}
              />
            ))}
            <button
              className="cat-chip cat-add"
              onClick={() => setEditorKey('new')}
            >
              <span className="cat-plus">+</span>
              <span>New</span>
            </button>
          </div>
        </div>

        <CategoryEditor
          open={editorKey !== null}
          catKey={editorKey === 'new' ? null : editorKey}
          initialLabel={editorKey !== null && editorKey !== 'new' ? (allCats[editorKey]?.label ?? '') : ''}
          initialColor={editorKey !== null && editorKey !== 'new' ? (allCats[editorKey]?.color ?? PALETTE[0]) : newColor}
          initialIcon={editorKey !== null && editorKey !== 'new' ? (allCats[editorKey]?.icon ?? 'Coins') : (isIncome ? 'Banknote' : 'ShoppingBag')}
          isIncome={isIncome}
          existingKeys={new Set(Object.keys(allCats))}
          canDelete={editorKey !== null && editorKey !== 'new' && !(editorKey in CATS)}
          onSave={(key, config, isNew) => { if (isNew) handleCreate(key, config); else handleEditCat(key, config); }}
          onDelete={onRemoveCat}
          onClose={() => setEditorKey(null)}
        />

        <div className="detail-actions detail-actions-3">
          <button className="detail-btn" onClick={onClose}>Close</button>
          <button 
            className={`detail-btn${confirmReverse ? ' danger' : ' accent'}`} 
            onClick={handleReverse}
          >
            {confirmReverse ? 'Confirm' : 'Revert'}
          </button>
          <button className="detail-btn danger" onClick={handleDelete}>Delete</button>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="detail-row">
      <dt className="detail-row-label">{label}</dt>
      <dd className="detail-row-val">{children}</dd>
    </div>
  );
}

function CatChip({ selected, label, color, icon, isCustom, onSelect, onEdit }: {
  selected: boolean;
  label: string;
  color: string;
  icon: string;
  isCustom: boolean;
  onSelect: () => void;
  onEdit: () => void;
}) {
  const longPress = useLongPress(() => {
    if (isCustom) onEdit();
  });
  const { consumeSwallow, ...pressHandlers } = longPress;
  return (
    <button
      className={`cat-chip${selected ? ' is-sel' : ''}`}
      onClick={() => { if (!consumeSwallow()) onSelect(); }}
      {...(isCustom ? pressHandlers : {})}
      title={isCustom ? 'Hold to edit' : undefined}
    >
      <span className="cat-dot" style={{ background: color }} />
      <CatIcon name={icon} size={13} />
      <span>{label}</span>
    </button>
  );
}
