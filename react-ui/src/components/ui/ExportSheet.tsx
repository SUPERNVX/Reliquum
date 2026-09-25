import { useMemo, useState } from 'react';
import type { StoreState, StoreActions } from '../../hooks/useStore';
import { SYM, RATES } from '../../data/mockData';
import { SegmentedControl } from './SegmentedControl';
import { Modal } from './Modal';
import { bridgeAvailable, requestExportCsv } from '../../hooks/bridge';
import {
  currentIsoWeek,
  currentMonth,
  defaultFileName,
  filterByRange,
  toCsv,
  todayIso,
  type ExportKind,
} from '../../utils/export';

const EXPORT_OPTIONS = [
  { key: 'day', label: 'Day' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
  { key: 'all', label: 'All' },
];

const YEAR = new Date().getFullYear();

interface ExportSheetProps {
  state: StoreState;
  actions: StoreActions;
}

export function ExportSheet({ state, actions }: ExportSheetProps) {
  const open = state.exportOpen;
  const [exportKind, setExportKind] = useState<ExportKind>('month');
  const [exportDay, setExportDay] = useState(todayIso());
  const [exportWeek, setExportWeek] = useState(currentIsoWeek());
  const [exportMonth, setExportMonth] = useState(currentMonth());
  const [exportYear, setExportYear] = useState(String(YEAR));

  const exportValue =
    exportKind === 'day' ? exportDay
    : exportKind === 'week' ? exportWeek
    : exportKind === 'month' ? exportMonth
    : exportKind === 'year' ? exportYear
    : '';

  const exportPreview = useMemo(
    () => (open ? filterByRange(state.tx, { kind: exportKind, value: exportValue }) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, state.tx, exportKind, exportValue],
  );

  const close = () => actions.closeExport();

  const handleExport = () => {
    const range = { kind: exportKind, value: exportValue };
    const rows = filterByRange(state.tx, range);
    if (rows.length === 0) {
      actions.toast('Nothing to export for this period');
      return;
    }
    const csv = toCsv(rows, state.currency);
    const fileName = defaultFileName(range);
    if (bridgeAvailable()) {
      const res = requestExportCsv(csv, fileName);
      if (res.success) {
        close();
        actions.toast('Choose where to save · CSV');
        return;
      }
      if (res.error !== 'unavailable' && res.error !== 'not_available') {
        actions.toast('Export failed — trying download');
      }
    }
    // Browser fallback (dev) or bridge unavailable: direct download
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 800);
    close();
    actions.toast('Statement exported · CSV');
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Export statement"
      message="Choose a period. On Android the system file picker opens so you select where to save the CSV."
    >
      <div style={{ marginBottom: 12 }}>
        <SegmentedControl
          options={EXPORT_OPTIONS}
          value={exportKind}
          onChange={(k) => setExportKind(k as ExportKind)}
          className="seg-5"
        />
      </div>
      {exportKind === 'day' && (
        <input
          type="date"
          className="cat-input"
          value={exportDay}
          onChange={e => setExportDay(e.target.value)}
        />
      )}
      {exportKind === 'week' && (
        <input
          type="week"
          className="cat-input"
          value={exportWeek}
          onChange={e => setExportWeek(e.target.value)}
        />
      )}
      {exportKind === 'month' && (
        <input
          type="month"
          className="cat-input"
          value={exportMonth}
          onChange={e => setExportMonth(e.target.value)}
        />
      )}
      {exportKind === 'year' && (
        <input
          type="number"
          min="2000"
          max="2100"
          className="cat-input"
          value={exportYear}
          onChange={e => setExportYear(e.target.value)}
        />
      )}
      <p className="confirm-msg" style={{ marginTop: 10, marginBottom: 14 }}>
        {exportPreview.length === 0
          ? 'No transactions in this period.'
          : `${exportPreview.length} transaction${exportPreview.length === 1 ? '' : 's'} · ${SYM[state.currency]}${Math.abs(exportPreview.reduce((s, t) => s + t.amt, 0) * RATES[state.currency]).toFixed(2)} net`}
      </p>
      <div className="confirm-btns">
        <button className="confirm-cancel" onClick={close}>Cancel</button>
        <button className="confirm-danger" onClick={handleExport} style={{ background: 'var(--accent)', color: '#FFF6EC' }}>
          Export CSV
        </button>
      </div>
    </Modal>
  );
}
