/**
 * Bridge wrapper for Android ↔ React communication.
 *
 * The Android WebView exposes `window.ReliquumBridge` via
 * `addJavascriptInterface`. This module provides typed wrappers
 * around its methods and falls back gracefully when the bridge
 * is unavailable (e.g. in browser dev mode).
 */

import type { Transaction, CurrencyCode } from '../types';
import { RATES } from '../data/mockData';

/* ── Types ─────────────────────────────────────────────────── */

interface BalanceResponse {
  success: boolean;
  balance?: number;
  error?: string;
}

interface TransactionsResponse {
  success: boolean;
  transactions?: AndroidTransaction[];
  error?: string;
}

interface ToggleResponse {
  success: boolean;
  monitoring?: boolean;
  error?: string;
  message?: string;
}

interface GrantResponse {
  granted: boolean;
}

interface AndroidTransaction {
  id: number;
  merchant: string;
  amount: number;
  timestamp: number;
  date: string;
  resultingBalance: number;
  category: string;
  isExpense: boolean;
}

/* ── Availability ──────────────────────────────────────────── */

declare global {
  interface Window {
    ReliquumBridge?: {
      getBalance: () => string;
      updateBalance: (value: string) => void;
      getTransactions: () => string;
      getAppInstallTime: () => string;
      isMonitoring: () => string;
      toggleMonitoring: () => string;
      isNotificationAccessGranted: () => string;
      openNotificationSettings: () => void;
      recordTransaction: (merchant: string, amount: string) => string;
      addIncomeTransaction: (merchant: string, amount: string) => string;
      deleteTransaction: (id: string) => string;
      updateTransactionCategory: (id: string, category: string) => string;
      resetAllData: () => string;
    };
  }
}

export function bridgeAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.ReliquumBridge != null
  );
}

/* ── Balance ───────────────────────────────────────────────── */

/** Fetch current balance from Android Room DB. Returns null on failure. */
export function fetchBalance(): number | null {
  try {
    const raw = window.ReliquumBridge!.getBalance();
    const res: BalanceResponse = JSON.parse(raw);
    // Android balance is already in user's native currency (e.g. BRL from Samsung Pay).
    // No conversion needed — displayed directly in HomeView.
    return res.success && res.balance != null ? res.balance : null;
  } catch {
    return null;
  }
}

/* ── Transactions ──────────────────────────────────────────── */

/** Fetch all transactions from Android Room DB. */
export function fetchTransactions(nativeCurrency: CurrencyCode = 'BRL'): Transaction[] | null {
  try {
    const raw = window.ReliquumBridge!.getTransactions();
    const res: TransactionsResponse = JSON.parse(raw);
    if (!res.success || !res.transactions) return null;
    return res.transactions.map(tx => androidToReactTx(tx, nativeCurrency));
  } catch {
    return null;
  }
}

/** Convert an Android Transaction to a React Transaction. */
function androidToReactTx(atx: AndroidTransaction, nativeCurrency: CurrencyCode): Transaction {
  const time = atx.date.includes('T')
    ? atx.date.split('T')[1].substring(0, 5)
    : '';
  const iso = atx.date.substring(0, 10);
  // Determine day label
  const today = new Date();
  const txDate = new Date(iso);
  const diffMs = today.getTime() - txDate.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  let day: string;
  if (diffDays === 0) day = 'Today';
  else if (diffDays === 1) day = 'Yesterday';
  else day = iso;

  // Android stores amount in native currency (e.g. BRL from Samsung Pay).
  // Convert to USD for internal React storage using the native currency rate.
  const amtInUSD = atx.amount / RATES[nativeCurrency];

  return {
    id: atx.id,
    name: atx.merchant,
    cat: atx.category || 'other',
    amt: atx.isExpense ? -amtInUSD : amtInUSD,
    day,
    time,
    iso,
    note: '',
    reference: `TXN-${atx.timestamp}`,
  };
}

/* ── Monitoring ────────────────────────────────────────────── */

/** Check if the foreground service is running. */
export function checkMonitoring(): boolean {
  try {
    const raw = window.ReliquumBridge!.isMonitoring();
    const res = JSON.parse(raw);
    return res.monitoring === true;
  } catch {
    return false;
  }
}

/** Toggle the monitoring foreground service on/off. */
export function toggleMonitoring(): ToggleResponse {
  try {
    const raw = window.ReliquumBridge!.toggleMonitoring();
    return JSON.parse(raw);
  } catch {
    return { success: false, error: 'Bridge call failed' };
  }
}

/* ── Permissions ───────────────────────────────────────────── */

/** Check if notification listener permission is granted. */
export function checkNotificationPermission(): boolean {
  try {
    const raw = window.ReliquumBridge!.isNotificationAccessGranted();
    const res: GrantResponse = JSON.parse(raw);
    return res.granted;
  } catch {
    return false;
  }
}

/** Open Android system notification listener settings. */
export function openNotificationSettings(): void {
  try {
    window.ReliquumBridge!.openNotificationSettings();
  } catch {
    // silently ignore
  }
}

/* ── Income Transaction ───────────────────────────────────── */

/**
 * Record an income transaction in the Android backend via the bridge.
 * Saves the transaction record AND updates balance in Room DB.
 */
export function recordIncomeTransaction(merchant: string, amount: number, category: string = 'other'): boolean {
  try {
    const raw = window.ReliquumBridge!.addIncomeTransaction(merchant, amount.toFixed(2), category);
    const res = JSON.parse(raw);
    return res.success === true;
  } catch {
    return false;
  }
}

/* ── Install detection ─────────────────────────────────────── */

/** Fetch the app's first install time from Android PackageManager. */
export function fetchInstallTime(): number | null {
  try {
    const raw = window.ReliquumBridge!.getAppInstallTime();
    const res = JSON.parse(raw);
    return res.success ? res.installTime : null;
  } catch {
    return null;
  }
}

/* ── Convenience: sync a new transaction to backend ────────── */

/**
 * Record an expense transaction in the Android backend via the bridge.
 * Calls BalanceManager.deductTransaction which atomically
 * deducts the balance AND saves the transaction record.
 */
export function recordTransaction(merchant: string, amount: number, category: string = 'other'): boolean {
  try {
    const raw = window.ReliquumBridge!.recordTransaction(merchant, amount.toFixed(2), category);
    const res = JSON.parse(raw);
    return res.success === true;
  } catch {
    return false;
  }
}

/* ── Delete Transaction ──────────────────────────────────────── */

/** Delete a transaction from Android Room DB by ID. */
export function deleteTransaction(id: number): boolean {
  try {
    const raw = window.ReliquumBridge!.deleteTransaction(String(id));
    const res = JSON.parse(raw);
    return res.success === true;
  } catch {
    return false;
  }
}

/* ── Update Transaction Category ─────────────────────────────── */

/** Update a transaction's category in Android Room DB. */
export function updateTransactionCategory(id: number, category: string): boolean {
  try {
    const raw = window.ReliquumBridge!.updateTransactionCategory(String(id), category);
    const res = JSON.parse(raw);
    return res.success === true;
  } catch {
    return false;
  }
}

/* ── Reset All Data ───────────────────────────────────────────── */

/** Reset all data in Android Room DB (transactions + balance). */
export function resetAllDataFromBridge(): boolean {
  try {
    const raw = window.ReliquumBridge!.resetAllData();
    const res = JSON.parse(raw);
    return res.success === true;
  } catch {
    return false;
  }
}


