import { useState } from 'react';
import type { CategoryConfig, CategoryKey } from '../../types';
import { PALETTE } from '../../data/mockData';
import { CatIcon, CATEGORY_ICONS } from './CatIcon';
import { Modal } from './Modal';

interface CategoryEditorProps {
  open: boolean;
  /** null = create mode; otherwise the key being edited (key itself is immutable). */
  catKey: CategoryKey | null;
  initialLabel: string;
  initialColor: string;
  initialIcon: string;
  isIncome: boolean;
  existingKeys: Set<string>;
  canDelete: boolean;
  onSave: (key: CategoryKey, config: CategoryConfig, isNew: boolean) => void;
  onDelete: (key: CategoryKey) => void;
  onClose: () => void;
}

function keyFromLabel(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, '-');
}

/**
 * Create / customize category modal. Same visual language as the
 * export modal: name input + color palette + icon grid + actions.
 */
export function CategoryEditor({
  open, catKey, initialLabel, initialColor, initialIcon,
  isIncome, existingKeys, canDelete, onSave, onDelete, onClose,
}: CategoryEditorProps) {
  const [label, setLabel] = useState(initialLabel);
  const [color, setColor] = useState(initialColor);
  const [icon, setIcon] = useState(initialIcon);

  // Reset local state whenever a different category is opened
  const [lastKey, setLastKey] = useState<string | null>(null);
  const openKey = catKey ?? '__new__';
  if (open && openKey !== lastKey) {
    setLastKey(openKey);
    setLabel(initialLabel);
    setColor(initialColor);
    setIcon(initialIcon);
  }

  const isNew = catKey === null;
  const trimmed = label.trim();
  const key = isNew ? keyFromLabel(trimmed) : (catKey as string);
  const duplicate = isNew && key !== '' && existingKeys.has(key);
  const valid = trimmed !== '' && !duplicate;

  const handleSave = () => {
    if (!valid) return;
    onSave(key, {
      label: trimmed,
      cssVar: '',
      icon,
      color,
      kind: isIncome ? 'income' : 'expense',
    }, isNew);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isNew ? 'New category' : 'Edit category'}
      message={isNew ? 'Pick a name, color and icon.' : undefined}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
        <span
          style={{
            width: 40, height: 40, borderRadius: 13, flex: 'none',
            display: 'grid', placeItems: 'center',
            background: `color-mix(in srgb, ${color} 15%, transparent)`,
            color,
          }}
        >
          <CatIcon name={icon} size={20} />
        </span>
        <input
          className="cat-input"
          style={{ marginBottom: 0 }}
          placeholder="Category name"
          value={label}
          onChange={e => setLabel(e.target.value)}
          maxLength={24}
        />
      </div>
      {duplicate && (
        <p className="confirm-msg" style={{ marginBottom: 8 }}>A category with this name already exists.</p>
      )}
      <p className="detail-section-label">Color</p>
      <div className="cat-palette" style={{ marginTop: 0 }}>
        {PALETTE.map(c => (
          <button
            key={c}
            className={`cat-swatch${c === color ? ' is-sel' : ''}`}
            style={{ background: c }}
            onClick={() => setColor(c)}
            aria-label={`Color ${c}`}
          />
        ))}
      </div>
      <p className="detail-section-label" style={{ marginTop: 14 }}>Icon</p>
      <div className="icon-grid icon-grid-scroll" style={{ marginTop: 0 }}>
        {CATEGORY_ICONS.map(ic => (
          <button
            key={ic}
            className={`icon-pick${ic === icon ? ' is-sel' : ''}`}
            onClick={() => setIcon(ic)}
            aria-label={`Icon ${ic}`}
          >
            <CatIcon name={ic} size={20} />
          </button>
        ))}
      </div>
      <div className="cat-form-actions">
        {canDelete && !isNew ? (
          <button className="detail-btn danger" onClick={() => { onDelete(catKey as string); onClose(); }}>
            Delete
          </button>
        ) : (
          <button className="detail-btn" onClick={onClose}>Cancel</button>
        )}
        <button className="detail-btn primary" onClick={handleSave} disabled={!valid}>
          Save
        </button>
      </div>
    </Modal>
  );
}
