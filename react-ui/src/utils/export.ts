import type { CurrencyCode, Transaction } from '../types';
import { RATES } from '../data/constants';

export type ExportKind = 'day' | 'week' | 'month' | 'year' | 'all';

export interface ExportRange {
  kind: ExportKind;
  /** For day: 'yyyy-MM-dd'. For week: 'yyyy-Www'. For month: 'yyyy-MM'. For year: 'yyyy'. Ignored for all. */
  value: string;
}

/** Monday of the ISO week 'yyyy-Www' (local time, 00:00). */
function mondayOfIsoWeek(value: string): Date | null {
  const m = /^(\d{4})-W(\d{2})$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const week = Number(m[2]);
  if (week < 1 || week > 53) return null;
  // Jan 4 is always in ISO week 1
  const jan4 = new Date(year, 0, 4);
  const jan4Dow = (jan4.getDay() + 6) % 7; // Mon=0
  const monday = new Date(jan4);
  monday.setDate(jan4.getDate() - jan4Dow + (week - 1) * 7);
  monday.setHours(0, 0, 0, 0);
  return monday;
}

function toDateOnly(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${da}`;
}

/** Inclusive [start, end] as 'yyyy-MM-dd' for a range, or null for all/invalid. */
export function rangeBounds(range: ExportRange): { start: string; end: string } | null {
  switch (range.kind) {
    case 'all':
      return null;
    case 'day':
      if (!/^\d{4}-\d{2}-\d{2}$/.test(range.value)) return null;
      return { start: range.value, end: range.value };
    case 'month':
      if (!/^\d{4}-\d{2}$/.test(range.value)) return null;
      return { start: `${range.value}-01`, end: `${range.value}-99` };
    case 'year':
      if (!/^\d{4}$/.test(range.value)) return null;
      return { start: `${range.value}-01-01`, end: `${range.value}-12-99` };
    case 'week': {
      const monday = mondayOfIsoWeek(range.value);
      if (!monday) return null;
      const sunday = new Date(monday);
      sunday.setDate(monday.getDate() + 6);
      return { start: toDateOnly(monday), end: toDateOnly(sunday) };
    }
  }
}

export function filterByRange(tx: Transaction[], range: ExportRange): Transaction[] {
  const bounds = rangeBounds(range);
  if (!bounds) return range.kind === 'all' ? [...tx] : [];
  return tx.filter(t => t.iso >= bounds.start && t.iso <= bounds.end);
}

function csvCell(v: unknown): string {
  return '"' + String(v ?? '').replace(/"/g, '""') + '"';
}

export function toCsv(tx: Transaction[], currency: CurrencyCode): string {
  const rows: unknown[][] = [['Date', 'Name', 'Category', `Amount (${currency})`, 'Note']];
  for (const t of tx) {
    // t.amt is internal USD; the CSV is written in the display currency.
    rows.push([t.iso, t.name, t.cat, (t.amt * RATES[currency]).toFixed(2), t.note || '']);
  }
  return rows.map(r => r.map(csvCell).join(',')).join('\n');
}

export function defaultFileName(range: ExportRange): string {
  const slug = range.kind === 'all' ? 'all' : range.value;
  return `reliquum-statement-${range.kind}-${slug}.csv`;
}

export function todayIso(): string {
  return toDateOnly(new Date());
}
export function currentIsoWeek(): string {
  const now = new Date();
  const dow = (now.getDay() + 6) % 7; // Mon=0
  const monday = new Date(now);
  monday.setDate(now.getDate() - dow);
  // Thursday determines ISO year/week
  const thursday = new Date(monday);
  thursday.setDate(monday.getDate() + 3);
  const isoYear = thursday.getFullYear();
  const jan4 = new Date(isoYear, 0, 4);
  const jan4Dow = (jan4.getDay() + 6) % 7;
  const week1Mon = new Date(jan4);
  week1Mon.setDate(jan4.getDate() - jan4Dow);
  const week = Math.round((monday.getTime() - week1Mon.getTime()) / 604800000) + 1;
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}

export function currentMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

/* ── CSV import ─────────────────────────────────────────────── */

export interface ImportRow {
  /** 'yyyy-MM-dd' */
  iso: string;
  name: string;
  cat: string;
  /** Signed amount in the file's display currency (negative = expense). */
  amount: number;
}

/** Split one CSV line into fields, honouring RFC4180 double-quoted cells. */
function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQuotes = false;
      } else cur += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/**
 * Parse a statement CSV produced by toCsv() (or compatible:
 * header Date,Name,Category,Amount*,Note). Returns valid rows only;
 * malformed lines are skipped and counted in `skipped`.
 */
export function parseCsv(text: string): { rows: ImportRow[]; skipped: number } {
  const rows: ImportRow[] = [];
  let skipped = 0;
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  if (lines.length < 2) return { rows, skipped: 0 };
  const header = splitCsvLine(lines[0]).map(h => h.trim().toLowerCase());
  const ci = (names: string[]): number => {
    for (const n of names) {
      const i = header.findIndex(h => h === n || h.startsWith(n + ' '));
      if (i >= 0) return i;
    }
    return -1;
  };
  const iDate = ci(['date']);
  const iName = ci(['name']);
  const iCat = ci(['category']);
  const iAmt = ci(['amount']);
  if (iDate < 0 || iAmt < 0) return { rows, skipped: lines.length - 1 };
  for (let l = 1; l < lines.length; l++) {
    if (!lines[l].trim()) continue;
    const f = splitCsvLine(lines[l]);
    const iso = (f[iDate] ?? '').trim();
    const amount = parseFloat((f[iAmt] ?? '').trim());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || isNaN(amount) || amount === 0) {
      skipped++;
      continue;
    }
    rows.push({
      iso,
      name: (iName >= 0 ? (f[iName] ?? '').trim() : '') || 'Imported',
      cat: (iCat >= 0 ? (f[iCat] ?? '').trim() : '') || 'other',
      amount: Math.round(amount * 100) / 100,
    });
  }
  return { rows, skipped };
}
