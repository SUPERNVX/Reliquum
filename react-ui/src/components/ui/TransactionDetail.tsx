import { useState, useEffect, useRef, useCallback } from 'react';
import type { Transaction, CategoryConfig, CategoryKey, CurrencyCode } from '../../types';
import { CATS, PALETTE } from '../../data/mockData';
import { fmt } from '../../utils/formatters';

interface Props {
  tx: Transaction | null;
  userCats: Record<string, CategoryConfig>;
  currency: CurrencyCode;
  onClose: () => void;
  onRemove: (id: number) => void;
  onReverse: (id: number) => void;
  onUpdateTxCat: (txId: number, cat: CategoryKey) => void;
  onAddCat: (key: string, config: CategoryConfig) => void;
}

const THRESHOLD = 120;

export function TransactionDetail({ tx, userCats, currency, onClose, onRemove, onReverse, onUpdateTxCat, onAddCat }: Props) {
  const [visible, setVisible] = useState(false);
  const [render, setRender] = useState(false);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(PALETTE[0]);
  const [confirmReverse, setConfirmReverse] = useState(false);

  const startY = useRef(0);
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tx) {
      setRender(true);
      setOffset(0);
      setDragging(false);
      setCreating(false);
      setNewName('');
      setNewColor(PALETTE[0]);
      setConfirmReverse(false);
      requestAnimationFrame(() => {
        requestAnimationFrame(() => setVisible(true));
      });
    } else {
      setVisible(false);
      setOffset(0);
      setDragging(false);
      setCreating(false);
      setConfirmReverse(false);
      const t = setTimeout(() => setRender(false), 500);
      return () => clearTimeout(t);
    }
  }, [tx]);

  const onDragStart = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    startY.current = e.clientY;
    setDragging(true);
  }, []);

  const onDragMove = useCallback((e: React.PointerEvent) => {
    if (!dragging) return;
    const delta = e.clientY - startY.current;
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

  const handleCreate = () => {
    const key = newName.trim().toLowerCase().replace(/\s+/g, '-');
    if (!key || !newName.trim()) return;
    if (allCats[key]) return;
    const icon = isIncome ? 'i-salary' : 'i-coin';
    onAddCat(key, { label: newName.trim(), cssVar: '', icon, color: newColor });
    onUpdateTxCat(tx.id, key);
    setCreating(false);
    setNewName('');
    setNewColor(PALETTE[0]);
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
            <button className="detail-close" onClick={onClose}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          </div>

          <div className="detail-amt">
            <span className={`detail-amt-val${isIncome ? ' in' : ''}`}>
              {isIncome ? '+' : '−'}{fmt(Math.abs(tx.amt), currency, false)}
            </span>
          </div>
        </div>

        <dl className="detail-rows">
          <DetailRow label="Name">{tx.name}</DetailRow>
          <DetailRow label="Date">{dateStr}</DetailRow>
          <DetailRow label="Time">{timeStr}</DetailRow>
        </dl>

        <div className="detail-section">
          <p className="detail-section-label">Category</p>
          <div className="cat-grid">
            {Object.entries(allCats).map(([key, cfg]) => (
              <button
                key={key}
                className={`cat-chip${key === tx.cat ? ' is-sel' : ''}`}
                onClick={() => onUpdateTxCat(tx.id, key)}
              >
                <span className="cat-dot" style={{ background: cfg.color }} />
                <span>{cfg.label}</span>
              </button>
            ))}
            <button
              className={`cat-chip cat-add${creating ? ' is-sel' : ''}`}
              onClick={() => setCreating(!creating)}
            >
              <span className="cat-plus">+</span>
              <span>New</span>
            </button>
          </div>
        </div>

        {creating && (
          <div className="cat-form">
            <input
              className="cat-input"
              placeholder="Category name"
              value={newName}
              onChange={e => setNewName(e.target.value)}
              autoFocus
            />
            <div className="cat-palette">
              {PALETTE.map(color => (
                <button
                  key={color}
                  className={`cat-swatch${color === newColor ? ' is-sel' : ''}`}
                  style={{ background: color }}
                  onClick={() => setNewColor(color)}
                />
              ))}
            </div>
            <div className="cat-form-actions">
              <button className="detail-btn" onClick={() => setCreating(false)}>Cancel</button>
              <button
                className="detail-btn primary"
                onClick={handleCreate}
                disabled={!newName.trim()}
              >
                Save
              </button>
            </div>
          </div>
        )}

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
