import type { Transaction, CurrencyCode } from '../types';
import { RATES, SYM, CURRENCY_LOCALE } from '../data/constants';

/* ── Helpers ────────────────────────────────────────────────── */

/**
 * Pad time string to HH:MM format.
 * Handles single-digit hours: '9:41' → '09:41'
 * Also handles missing time: '' → '00:00'
 */
function padTime(time: string): string {
  if (!time) return '00:00';
  const parts = time.split(':');
  const h = parts[0].padStart(2, '0');
  const m = parts[1]?.padStart(2, '0') || '00';
  return h + ':' + m;
}

/* ── Display formatters ────────────────────────────────────── */

export function fmt(usd: number, currency: CurrencyCode, privacy: boolean): string {
  if (privacy) return SYM[currency] + '•••••';
  const v = usd * RATES[currency];
  return SYM[currency] + v.toLocaleString(CURRENCY_LOCALE[currency], { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmt0(usd: number, currency: CurrencyCode, privacy: boolean): string {
  if (privacy) return SYM[currency] + '••••';
  const v = usd * RATES[currency];
  return SYM[currency] + Math.round(v).toLocaleString(CURRENCY_LOCALE[currency]);
}

export function balance(tx: Transaction[]): number {
  return tx.reduce((s, t) => s + t.amt, 0);
}

export function calcIncome(tx: Transaction[]): number {
  return tx.reduce((s, t) => s + (t.amt > 0 ? t.amt : 0), 0);
}

export function calcSpent(tx: Transaction[]): number {
  return tx.reduce((s, t) => s + (t.amt < 0 ? -t.amt : 0), 0);
}

export function calcIncomeMonth(tx: Transaction[]): number {
  const now = new Date();
  return tx.reduce((s, t) => {
    if (t.amt <= 0) return s;
    const parts = t.iso.split('-').map(Number);
    if (parts[0] === now.getFullYear() && parts[1] === now.getMonth() + 1) {
      return s + t.amt;
    }
    return s;
  }, 0);
}

export function calcSpentMonth(tx: Transaction[]): number {
  const now = new Date();
  return tx.reduce((s, t) => {
    if (t.amt >= 0) return s;
    const parts = t.iso.split('-').map(Number);
    if (parts[0] === now.getFullYear() && parts[1] === now.getMonth() + 1) {
      return s + (-t.amt);
    }
    return s;
  }, 0);
}

/* ── Week chart helpers ────────────────────────────────────── */

const DAY_LABS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Labels for the 7-day week bar chart (Mon → Sun). */
export function getWeekLabels(): string[] {
  return DAY_LABS;
}

/**
 * Sum expenses per day of the current week (Mon → Sun).
 * Days with no expenses default to 0 so the chart always has 7 bars.
 */
export function calcWeekData(tx: Transaction[]): number[] {
  const data = [0, 0, 0, 0, 0, 0, 0]; // Mon=0 … Sun=6
  const now = new Date();
  const dow = now.getDay(); // 0=Sun … 6=Sat
  const mon = new Date(now);
  mon.setDate(now.getDate() - (dow === 0 ? 6 : dow - 1));
  mon.setHours(0, 0, 0, 0);

  tx.forEach(t => {
    if (t.amt >= 0) return;                       // expenses only
    const d = new Date(t.iso + 'T' + padTime(t.time));
    if (d < mon || d > now) return;               // outside this week
    const idx = d.getDay();                       // 0=Sun → Mon=0 … Sun=6
    data[idx === 0 ? 6 : idx - 1] += -t.amt;
  });

  return data;
}

/* ── Month chart helpers ───────────────────────────────────── */

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                     'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Labels for the last 6 calendar months. */
export function getMonthLabels(): string[] {
  const now = new Date();
  const labels: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    labels.push(MONTH_NAMES[d.getMonth()]);
  }
  return labels;
}

/**
 * Sum expenses per calendar month for the last 6 months.
 * Returns 6 numbers (oldest first). Current month uses partial data.
 */
export function calcMonthData(tx: Transaction[]): number[] {
  return calcMonthAgg(tx, t => t.amt < 0 ? -t.amt : 0);
}

/**
 * Sum income per calendar month for the last 6 months.
 */
export function calcMonthIncome(tx: Transaction[]): number[] {
  return calcMonthAgg(tx, t => t.amt > 0 ? t.amt : 0);
}

/**
 * Sum spent per calendar month for the last 6 months.
 * (Alias of calcMonthData for semantic clarity in InsightsView.)
 */
export function calcMonthSpent(tx: Transaction[]): number[] {
  return calcMonthData(tx);
}

function calcMonthAgg(tx: Transaction[], pick: (tx: Transaction) => number): number[] {
  const now = new Date();
  const data: number[] = [0, 0, 0, 0, 0, 0];

  tx.forEach(t => {
    const d = new Date(t.iso + 'T' + padTime(t.time));
    const monthDiff = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
    if (monthDiff < 0 || monthDiff > 5) return;   // outside 6-month window
    data[5 - monthDiff] += pick(t);
  });

  return data;
}

/**
 * Total spending of the *previous* calendar month (used for the "vs last month" delta).
 */
export function calcLastMonthSpent(tx: Transaction[]): number {
  const now = new Date();
  let total = 0;
  tx.forEach(t => {
    if (t.amt >= 0) return;
    const d = new Date(t.iso + 'T' + padTime(t.time));
    const monthDiff = (now.getFullYear() - d.getFullYear()) * 12 + (now.getMonth() - d.getMonth());
    if (monthDiff === 1) {                        // exactly last month
      total += -t.amt;
    }
  });
  return total; // 0 = no data from previous month (handled by caller)
}
