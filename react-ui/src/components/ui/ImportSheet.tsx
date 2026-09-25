import { useMemo, useState } from 'react';
import type { StoreState, StoreActions } from '../../hooks/useStore';
import { CATS, RATES } from '../../data/mockData';
import { Modal } from './Modal';
import { parseCsv, type ImportRow } from '../../utils/export';

interface ImportSheetProps {
  state: StoreState;
  actions: StoreActions;
}

export function ImportSheet({ state, actions }: ImportSheetProps) {
  const open = state.importOpen;
  const [fileName, setFileName] = useState('');
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [skipped, setSkipped] = useState(0);

  const close = () => {
    actions.closeImport();
    setFileName('');
    setRows([]);
    setSkipped(0);
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { rows: parsed, skipped: bad } = parseCsv(String(reader.result ?? ''));
      setFileName(file.name);
      setRows(parsed);
      setSkipped(bad);
    };
    reader.readAsText(file);
  };

  const preview = useMemo(() => {
    if (!open || rows.length === 0) return { fresh: [], dups: 0, unknown: 0 };
    // Same triple as the store import: name + |display amount| + iso
    const seen = new Set(state.tx.map(t =>
      `${t.name}|${(Math.abs(t.amt) * RATES[state.currency]).toFixed(2)}|${t.iso}`,
    ));
    const batch = new Set<string>();
    const fresh: ImportRow[] = [];
    let dups = 0;
    let unknown = 0;
    const knownCats = new Set([...Object.keys(CATS), ...Object.keys(state.userCats)]);
    for (const r of rows) {
      const k = `${r.name}|${Math.abs(r.amount).toFixed(2)}|${r.iso}`;
      if (seen.has(k) || batch.has(k)) { dups++; continue; }
      batch.add(k);
      if (!knownCats.has(r.cat)) unknown++;
      fresh.push(r);
    }
    return { fresh, dups, unknown };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, rows, state.tx, state.userCats, state.currency]);

  const handleImport = () => {
    if (preview.fresh.length === 0) {
      actions.toast('Nothing new to import');
      return;
    }
    const res = actions.importTxs(preview.fresh);
    close();
    const parts = [`${res.imported} imported`];
    if (res.duplicates > 0) parts.push(`${res.duplicates} duplicates skipped`);
    if (res.unknownCats > 0) parts.push(`${res.unknownCats} set to Other`);
    actions.toast(parts.join(' · '));
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Import statement"
      message="Select a CSV exported by Reliquum (Date,Name,Category,Amount,Note). Duplicates already in the app are skipped."
    >
      <label
        className="cat-input"
        style={{ display: 'block', textAlign: 'center', cursor: 'pointer', marginBottom: 12 }}
      >
        {fileName || 'Choose CSV file…'}
        <input
          type="file"
          accept=".csv,text/csv"
          style={{ display: 'none' }}
          onChange={e => handleFile(e.target.files?.[0])}
        />
      </label>
      {fileName !== '' && (
        <p className="confirm-msg" style={{ marginBottom: 14 }}>
          {rows.length === 0 && skipped > 0
            ? `No valid rows (${skipped} skipped).`
            : `${preview.fresh.length} new · ${preview.dups} duplicates · ${skipped} invalid`}
        </p>
      )}
      <div className="confirm-btns">
        <button className="confirm-cancel" onClick={close}>Cancel</button>
        <button
          className="confirm-danger"
          onClick={handleImport}
          disabled={preview.fresh.length === 0}
          style={{ background: 'var(--accent)', color: '#FFF6EC' }}
        >
          Import CSV
        </button>
      </div>
    </Modal>
  );
}
