import { useState, useCallback, useMemo, useRef } from 'react';
import type { Transaction, ViewName, TransactionType, CategoryKey, CurrencyCode, CategoryConfig, UserProfile } from '../types';
import { CATS, EXP_CATS, INC_CATS, RATES, clearRates } from '../data/constants';
import type { ImportRow } from '../utils/export';
import {
  bridgeAvailable,
  fetchBalance,
  fetchTransactions,
  fetchInstallTime,
  recordTransaction,
  recordIncomeTransaction,
  checkMonitoring,
  toggleMonitoring as bridgeToggleMonitoring,
  checkNotificationPermission,
  openNotificationSettings as bridgeOpenSettings,
  deleteTransaction,
  updateTransactionCategory,
  updateTransaction,
  resetAllDataFromBridge,
} from './bridge';

let toastTimer: ReturnType<typeof setTimeout> | null = null;

const USER_CATS_KEY = 'reliquum-user-cats';
const THEME_KEY = 'reliquum-theme';
const PROFILE_KEY = 'reliquum-user-profile';
const DISPLAY_CURRENCY_KEY = 'reliquum-display-currency';
const NATIVE_CURRENCY_KEY = 'reliquum-native-currency';

function loadUserCats(): Record<string, CategoryConfig> {
  try {
    const raw = localStorage.getItem(USER_CATS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch { return {}; }
}

function saveUserCats(cats: Record<string, CategoryConfig>) {
  localStorage.setItem(USER_CATS_KEY, JSON.stringify(cats));
}

function loadTheme(): 'light' | 'dark' {
  try {
    const v = localStorage.getItem(THEME_KEY);
    if (v === 'light' || v === 'dark') return v;
  } catch {}
  return 'light';
}

function saveTheme(t: 'light' | 'dark') {
  localStorage.setItem(THEME_KEY, t);
}

function loadUserProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function saveUserProfile(p: UserProfile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(p));
}

function loadDisplayCurrency(): CurrencyCode | null {
  try {
    const v = localStorage.getItem(DISPLAY_CURRENCY_KEY);
    if (v === 'USD' || v === 'EUR' || v === 'BRL') return v;
  } catch {}
  return null;
}

function saveDisplayCurrency(c: CurrencyCode) {
  localStorage.setItem(DISPLAY_CURRENCY_KEY, c);
}

function loadNativeCurrency(): CurrencyCode {
  try {
    const v = localStorage.getItem(NATIVE_CURRENCY_KEY);
    if (v === 'USD' || v === 'EUR' || v === 'BRL') return v;
  } catch {}
  // Migration: if key doesn't exist, derive from profile (may be corrupted)
  const profile = loadUserProfile();
  return profile?.currency ?? 'BRL';
}

function saveNativeCurrency(c: CurrencyCode) {
  localStorage.setItem(NATIVE_CURRENCY_KEY, c);
}

const INSTALL_KEY = 'reliquum-install-time';

/** Merge two transaction arrays, removing duplicates by id OR reference. */
function mergeTx(local: Transaction[], remote: Transaction[]): Transaction[] {
  const seenId = new Set<number>();
  const seenRef = new Set<string>();
  const result: Transaction[] = [];
  // Remote first (real data from Android takes priority for same id/ref)
  for (const tx of remote) {
    if (!seenId.has(tx.id) && !seenRef.has(tx.reference || '')) {
      seenId.add(tx.id);
      if (tx.reference) seenRef.add(tx.reference);
      result.push(tx);
    }
  }
  // Then append local entries that aren't duplicates
  for (const tx of local) {
    if (!seenId.has(tx.id) && !seenRef.has(tx.reference || '')) {
      seenId.add(tx.id);
      if (tx.reference) seenRef.add(tx.reference);
      result.push(tx);
    }
  }
  return result;
}

function clearAllLocalData() {
  localStorage.removeItem(PROFILE_KEY);
  localStorage.removeItem(USER_CATS_KEY);
  localStorage.removeItem(THEME_KEY);
  localStorage.removeItem(INSTALL_KEY);
  localStorage.removeItem(NATIVE_CURRENCY_KEY);
  localStorage.removeItem(DISPLAY_CURRENCY_KEY);
  clearRates();
}

export interface StoreState {
  tx: Transaction[];
  view: ViewName;
  currency: CurrencyCode;
  privacy: boolean;
  chartMode: 'week' | 'month';
  selIdx: number;
  expanded: boolean;
  type: TransactionType;
  amtStr: string;
  chip: CategoryKey;
  sheetOpen: boolean;
  detailTx: Transaction | null;
  exportOpen: boolean;
  resetOpen: boolean;
  importOpen: boolean;
  theme: 'light' | 'dark';
  notif: boolean;
  newId: number | null;
  toastMsg: string;
  userCats: Record<string, CategoryConfig>;
  userProfile: UserProfile | null;
  onboardingName: string;
  onboardingCurrency: CurrencyCode;
  // ── Bridge / Android integration ──
  bridgeAvailable: boolean;
  /** Real balance from Android Room DB (null = not yet loaded) */
  realBalance: number | null;
  /** Whether the foreground monitoring service is running */
  monitoring: boolean;
  /** Whether notification listener permission is granted */
  notificationGranted: boolean;
  /** Immutable native currency (BRL from Samsung Pay), set once during onboarding */
  nativeCurrency: CurrencyCode;
}

export interface StoreActions {
  setView: (v: ViewName) => void;
  setCurrency: (c: CurrencyCode) => void;
  togglePrivacy: () => void;
  setChartMode: (m: 'week' | 'month') => void;
  setSelIdx: (i: number) => void;
  toggleExpanded: () => void;
  setType: (t: TransactionType) => void;
  setAmtStr: (s: string) => void;
  setChip: (c: CategoryKey) => void;
  openSheet: () => void;
  closeSheet: () => void;
  openDetail: (tx: Transaction) => void;
  closeDetail: () => void;
  openExport: () => void;
  closeExport: () => void;
  openReset: () => void;
  closeReset: () => void;
  openImport: () => void;
  closeImport: () => void;
  setTheme: (t: 'light' | 'dark') => void;
  toggleNotif: () => void;
  removeTx: (id: number) => void;
  updateTx: (txId: number, updates: { name: string; iso: string; time: string; amount: number }) => void;
  addTx: () => void;
  importTxs: (rows: ImportRow[]) => { imported: number; duplicates: number; unknownCats: number };
  toast: (msg: string) => void;
  addCat: (key: string, config: CategoryConfig) => void;
  updateCat: (key: string, config: CategoryConfig) => void;
  removeCat: (key: string) => void;
  updateTxCat: (txId: number, cat: CategoryKey) => void;
  setOnboardingName: (name: string) => void;
  setOnboardingCurrency: (c: CurrencyCode) => void;
  completeOnboarding: () => void;
  // ── Bridge / Android actions ──
  loadFromBridge: () => void;
  toggleMonitoring: () => void;
  openNotificationSettings: () => void;
  refreshNotificationPermission: () => void;
  resetAllData: () => void;
}

const getInitialChip = (type: TransactionType): CategoryKey =>
  type === 'expense' ? EXP_CATS[0] : INC_CATS[0];

export function useStore() {
  const [state, setState] = useState<StoreState>(() => {
    const av = bridgeAvailable();
    const profile = loadUserProfile();
    return {
      tx: [],
      view: 'home',
      currency: loadDisplayCurrency() ?? (profile?.currency ?? 'BRL'),
      privacy: false,
      chartMode: 'week',
      selIdx: 1,
      expanded: false,
      type: 'expense',
      amtStr: '0',
      chip: 'food',
      sheetOpen: false,
      detailTx: null,
      exportOpen: false,
      resetOpen: false,
      importOpen: false,
      theme: loadTheme(),
      notif: true,
      newId: null,
      toastMsg: '',
      userCats: loadUserCats(),
      userProfile: loadUserProfile(),
      onboardingName: '',
      onboardingCurrency: 'BRL',
      // Bridge state
      bridgeAvailable: av,
      realBalance: null,
      monitoring: av ? checkMonitoring() : false,
      notificationGranted: av ? checkNotificationPermission() : false,
      nativeCurrency: loadNativeCurrency(),
    };
  });

  // Ref for bridge availability (used in addTx to avoid recreating callback on every keystroke)
  const bridgeRef = useRef(state.bridgeAvailable);
  bridgeRef.current = state.bridgeAvailable;
  // Snapshot of the tx list for actions that need pre-mutation ids (removeCat)
  const txRef = useRef(state.tx);
  txRef.current = state.tx;
  // Ref for currency (used in loadFromBridge to avoid stale closure)
  const currencyRef = useRef(state.currency);
  currencyRef.current = state.currency;
  // Ref for native currency (immutable after onboarding)
  const nativeCurrencyRef = useRef(state.nativeCurrency);
  nativeCurrencyRef.current = state.nativeCurrency;
  // Ref snapshot of the sheet draft fields (keeps addTx referentially stable)
  const draftRef = useRef({ amtStr: state.amtStr, type: state.type, chip: state.chip });
  draftRef.current = { amtStr: state.amtStr, type: state.type, chip: state.chip };

  // ── Bridge initialisation ──────────────────────────────────

  const loadFromBridge = useCallback(() => {
    if (!bridgeAvailable()) return;

    // ── Native currency migration ────────────────────────────────
    // If NATIVE_CURRENCY_KEY doesn't exist yet, create it from profile.
    // This ensures native currency is NEVER overwritten by setCurrency.
    if (!localStorage.getItem(NATIVE_CURRENCY_KEY)) {
      saveNativeCurrency(nativeCurrencyRef.current);
    }

    const bal = fetchBalance();
    const txs = fetchTransactions(nativeCurrencyRef.current);
    const mon = checkMonitoring();
    const perm = checkNotificationPermission();
    const hasRealTx = txs !== null && txs.length > 0;

    // ── Reinstall detection ──────────────────────────────────────
    // Use Android's PackageManager.firstInstallTime which IS cleared
    // on reinstall (unlike localStorage which may persist). Compare
    // it with a stored value in localStorage — if they differ, the
    // app was reinstalled and we should clear stale local data.
    const installTime = fetchInstallTime();
    const storedInstallTime = localStorage.getItem(INSTALL_KEY);

    if (installTime !== null) {
      if (storedInstallTime === null) {
        // First run after (re)install — save the current install time
        localStorage.setItem(INSTALL_KEY, String(installTime));
      } else if (String(installTime) !== storedInstallTime) {
        // Install time changed → app was deleted and reinstalled
        clearAllLocalData();
        setState(s => ({
          ...s,
      userProfile: null,
      onboardingName: '',
      onboardingCurrency: 'BRL',
      currency: 'BRL',
      nativeCurrency: 'BRL',
          tx: s.tx,     // keep mock data as demo
          realBalance: null,
          monitoring: mon,
          notificationGranted: perm,
        }));
        // Save new install time so we don't clear again on next start
        localStorage.setItem(INSTALL_KEY, String(installTime));
        return;
      }
    }

    // ── Normal load ──────────────────────────────────────────────
    // If balance is 0 AND no real transactions exist, this is the
    // Room DB default (not real user data). Keep the mock fallback
    // until real transactions arrive via Samsung Pay.
    const effectiveBal = (bal === 0 && !hasRealTx) ? null : bal;

    // When loading real transactions, merge them with existing
    // local data (mock + manually added). Remove duplicates by id
    // so we keep both real and mock entries.
    setState(prev => {
      const mergedTx = hasRealTx
        ? mergeTx(prev.tx, txs)
        : prev.tx;
      return {
        ...prev,
        realBalance: effectiveBal,
        tx: mergedTx,
        monitoring: mon,
        notificationGranted: perm,
      };
    });
  }, []);

  // ── View ───────────────────────────────────────────────────

  const setView = useCallback((v: ViewName) => {
    setState(s => ({ ...s, view: v, selIdx: s.chartMode === 'week' ? 1 : 5 }));
  }, []);

  const setCurrency = useCallback((c: CurrencyCode) => {
    saveDisplayCurrency(c);
    setState(s => ({ ...s, currency: c, onboardingCurrency: c }));
  }, []);

  const togglePrivacy = useCallback(() => {
    setState(s => ({ ...s, privacy: !s.privacy }));
  }, []);

  const setChartMode = useCallback((m: 'week' | 'month') => {
    setState(s => ({ ...s, chartMode: m, selIdx: m === 'week' ? 1 : 5 }));
  }, []);

  const setSelIdx = useCallback((i: number) => {
    setState(s => ({ ...s, selIdx: i }));
  }, []);

  const toggleExpanded = useCallback(() => {
    setState(s => ({ ...s, expanded: !s.expanded }));
  }, []);

  // ── Bottom sheet ───────────────────────────────────────────

  const setType = useCallback((t: TransactionType) => {
    setState(s => ({ ...s, type: t, chip: getInitialChip(t) }));
  }, []);

  const setAmtStr = useCallback((str: string) => {
    setState(s => ({ ...s, amtStr: str }));
  }, []);

  const setChip = useCallback((c: CategoryKey) => {
    setState(s => ({ ...s, chip: c }));
  }, []);

  const openSheet = useCallback(() => {
    // Mutual exclusion: never show the add-entry sheet and the
    // transaction detail together.
    setState(s => ({ ...s, sheetOpen: true, detailTx: null, amtStr: '0', type: 'expense', chip: 'food' }));
  }, []);

  const closeSheet = useCallback(() => {
    setState(s => ({ ...s, sheetOpen: false }));
  }, []);

  const openDetail = useCallback((tx: Transaction) => {
    // Mutual exclusion: opening a detail always closes the add-entry sheet.
    setState(s => ({ ...s, detailTx: tx, sheetOpen: false }));
  }, []);

  const closeDetail = useCallback(() => {
    setState(s => ({ ...s, detailTx: null }));
  }, []);

  const openExport = useCallback(() => {
    setState(s => ({ ...s, exportOpen: true }));
  }, []);

  const closeExport = useCallback(() => {
    setState(s => ({ ...s, exportOpen: false }));
  }, []);

  const openReset = useCallback(() => {
    setState(s => ({ ...s, resetOpen: true }));
  }, []);

  const closeReset = useCallback(() => {
    setState(s => ({ ...s, resetOpen: false }));
  }, []);

  const openImport = useCallback(() => {
    setState(s => ({ ...s, importOpen: true }));
  }, []);

  const closeImport = useCallback(() => {
    setState(s => ({ ...s, importOpen: false }));
  }, []);

  // ── Theme ──────────────────────────────────────────────────

  const setTheme = useCallback((t: 'light' | 'dark') => {
    document.documentElement.dataset.theme = t;
    saveTheme(t);
    setState(s => ({ ...s, theme: t }));
  }, []);

  const toggleNotif = useCallback(() => {
    setState(s => ({ ...s, notif: !s.notif }));
  }, []);

  // ── Transactions ───────────────────────────────────────────

  const removeTx = useCallback((id: number) => {
    setState(s => {
      const newTx = s.tx.filter(x => x.id !== id);
      return { ...s, tx: newTx };
    });
    if (bridgeRef.current) {
      deleteTransaction(id);
      const newBal = fetchBalance();
      if (newBal !== null) {
        setState(s => ({ ...s, realBalance: newBal }));
      }
    }
  }, []);

  const updateTx = useCallback((txId: number, updates: { name: string; iso: string; time: string; amount: number }) => {
    const prev = txRef.current.find(t => t.id === txId);
    if (!prev) return;
    const isExpense = prev.amt < 0;
    // Display-currency amount → internal USD + native (Room) amounts
    const amtUSD = updates.amount / RATES[currencyRef.current];
    const nativeAmount = updates.amount * RATES[nativeCurrencyRef.current] / RATES[currencyRef.current];
    const ts = new Date(updates.iso + 'T' + updates.time).getTime();
    if (isNaN(ts)) return;
    // Day label relative to today
    const today = new Date();
    const txDate = new Date(updates.iso + 'T00:00');
    const diffDays = Math.floor((new Date(today.toDateString()).getTime() - txDate.getTime()) / 86400000);
    const day = diffDays === 0 ? 'Today' : diffDays === 1 ? 'Yesterday' : updates.iso;
    const signedUSD = isExpense ? -amtUSD : amtUSD;
    setState(s => ({
      ...s,
      tx: s.tx.map(t => t.id === txId
        ? { ...t, name: updates.name, iso: updates.iso, time: updates.time, day, amt: signedUSD }
        : t),
      detailTx: s.detailTx?.id === txId
        ? { ...s.detailTx, name: updates.name, iso: updates.iso, time: updates.time, day, amt: signedUSD }
        : s.detailTx,
    }));
    if (bridgeRef.current) {
      updateTransaction(txId, updates.name, nativeAmount, ts);
      loadFromBridge();
    }
  }, [loadFromBridge]);

  const addTx = useCallback(() => {
    const { amtStr, type, chip } = draftRef.current;
    const rawV = Math.round(parseFloat(amtStr) * 100) / 100;
    if (!(rawV > 0)) return;
    const isExpense = type !== 'income';
    const merchant = chip;
    const v = rawV / RATES[currencyRef.current];
    const nativeAmount = rawV * RATES[nativeCurrencyRef.current] / RATES[currencyRef.current];
    const ts = Date.now();

    setState(s => {
      const now = new Date();
      const h = now.getHours();
      const m = String(now.getMinutes()).padStart(2, '0');
      const iso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const newT: Transaction = {
        id: ts,
        name: s.chip,
        cat: s.chip,
        amt: isExpense ? -v : v,
        day: 'Today',
        time: String(h).padStart(2, '0') + ':' + m,
        iso,
        note: '',
        reference: 'TXN-' + ts,
      };
      return { ...s, tx: [newT, ...s.tx], newId: newT.id, sheetOpen: false };
    });

    setTimeout(() => {
      setState(s => s.newId === ts ? { ...s, newId: null } : s);
    }, 2000);

    if (bridgeRef.current) {
      const ok = isExpense
        ? recordTransaction(merchant, nativeAmount, state.chip)
        : recordIncomeTransaction(merchant, nativeAmount, state.chip);
      if (!ok) {
        setState(s => ({ ...s, tx: s.tx.filter(t => t.id !== ts) }));
        return;
      }
      // Remove optimistic local tx and fetch real data from Room DB
      setState(s => ({ ...s, tx: s.tx.filter(t => t.id !== ts) }));
      loadFromBridge();
    }
  }, [loadFromBridge]);

  // ── CSV import ─────────────────────────────────────────────

  const importTxs = useCallback((rows: ImportRow[]): { imported: number; duplicates: number; unknownCats: number } => {
    const display = currencyRef.current;
    const native = nativeCurrencyRef.current;
    let imported = 0;
    let duplicates = 0;
    let unknownCats = 0;
    const seen = new Set(
      txRef.current.map(t => `${t.name}|${(Math.abs(t.amt) * RATES[display]).toFixed(2)}|${t.iso}`),
    );
    const userCatsNow = loadUserCats();
    for (const r of rows) {
      const key = `${r.name}|${Math.abs(r.amount).toFixed(2)}|${r.iso}`;
      if (seen.has(key)) { duplicates++; continue; }
      seen.add(key);
      const catKnown = r.cat in CATS || r.cat in userCatsNow;
      const cat = catKnown ? r.cat : 'other';
      if (!catKnown) unknownCats++;
      const isExpense = r.amount < 0;
      const nativeAmount = Math.abs(r.amount) * RATES[native] / RATES[display];
      const ts = new Date(r.iso + 'T12:00').getTime();
      if (bridgeRef.current) {
        const ok = isExpense
          ? recordTransaction(r.name, nativeAmount, cat, ts)
          : recordIncomeTransaction(r.name, nativeAmount, cat, ts);
        if (!ok) continue;
      } else {
        // Browser dev fallback: local-only entry
        const v = Math.abs(r.amount) / RATES[display];
        setState(s => ({
          ...s,
          tx: [{
            id: ts + Math.floor(Math.random() * 1000),
            name: r.name,
            cat,
            amt: isExpense ? -v : v,
            day: r.iso,
            time: '12:00',
            iso: r.iso,
            note: '',
            reference: `IMPORT-${ts}-${imported}`,
          }, ...s.tx],
        }));
      }
      imported++;
    }
    if (bridgeRef.current) loadFromBridge();
    return { imported, duplicates, unknownCats };
  }, [loadFromBridge]);

  // ── Notifications ──────────────────────────────────────────

  const toast = useCallback((msg: string) => {
    setState(s => ({ ...s, toastMsg: msg }));
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      setState(s => ({ ...s, toastMsg: '' }));
    }, 2200);
  }, []);

  // ── Categories ─────────────────────────────────────────────

  const addCat = useCallback((key: string, config: CategoryConfig) => {
    setState(s => {
      const newUserCats = { ...s.userCats, [key]: config };
      saveUserCats(newUserCats);
      return { ...s, userCats: newUserCats };
    });
  }, []);

  const updateTxCat = useCallback((txId: number, cat: CategoryKey) => {
    setState(s => ({
      ...s,
      tx: s.tx.map(t => t.id === txId ? { ...t, cat } : t),
      detailTx: s.detailTx?.id === txId ? { ...s.detailTx, cat } : s.detailTx,
    }));
    if (bridgeRef.current) {
      updateTransactionCategory(txId, cat);
    }
  }, []);

  const updateCat = useCallback((key: string, config: CategoryConfig) => {
    setState(s => {
      const newUserCats = { ...s.userCats, [key]: config };
      saveUserCats(newUserCats);
      return { ...s, userCats: newUserCats };
    });
  }, []);

  const removeCat = useCallback((key: string) => {
    // Snapshot ids using the old category before mutating state.
    const affectedIds = txRef.current.filter(t => t.cat === key).map(t => t.id);
    setState(s => ({
      ...s,
      tx: s.tx.map(t => t.cat === key ? { ...t, cat: 'other' } : t),
      detailTx: s.detailTx?.cat === key ? { ...s.detailTx, cat: 'other' } : s.detailTx,
      userCats: Object.fromEntries(Object.entries(s.userCats).filter(([k]) => k !== key)),
    }));
    const current = loadUserCats();
    delete current[key];
    saveUserCats(current);
    if (bridgeRef.current) {
      affectedIds.forEach(id => updateTransactionCategory(id, 'other'));
    }
  }, []);

  // ── Onboarding ─────────────────────────────────────────────

  const setOnboardingName = useCallback((name: string) => {
    setState(s => ({ ...s, onboardingName: name }));
  }, []);

  const setOnboardingCurrency = useCallback((c: CurrencyCode) => {
    setState(s => ({ ...s, onboardingCurrency: c }));
  }, []);

  const completeOnboarding = useCallback(() => {
    setState(s => {
      const profile: UserProfile = { name: s.onboardingName.trim(), currency: s.onboardingCurrency };
      saveUserProfile(profile);
      saveNativeCurrency(s.onboardingCurrency);
      document.documentElement.dataset.theme = s.theme;
      return { ...s, userProfile: profile, currency: s.onboardingCurrency, nativeCurrency: s.onboardingCurrency };
    });

    // Initialise Android backend after onboarding
    // Note: we do NOT pushBalance(0) here — that would overwrite the
    // Room DB default balance and make it look like "real data" of 0,
    // which would hide the mock fallback on next restart. The balance
    // stays as Room default (0) until the first real transaction arrives.
    if (bridgeRef.current) {
      loadFromBridge();
    }
  }, [loadFromBridge]);

  // ── Bridge / Monitoring ────────────────────────────────────

  const toggleMonitoringAction = useCallback(() => {
    if (!bridgeAvailable()) {
      toast('Bridge not available');
      return;
    }
    const result = bridgeToggleMonitoring();
    if (result.success) {
      setState(s => ({ ...s, monitoring: result.monitoring ?? !s.monitoring }));
      toast(result.monitoring ? 'Monitoring started' : 'Monitoring stopped');
    } else if (result.error === 'notification_access_required') {
      setState(s => ({ ...s, notificationGranted: false }));
      toast('Notification access required');
    } else {
      toast('Failed to toggle monitoring');
    }
  }, [toast]);

  const openNotificationSettingsAction = useCallback(() => {
    bridgeOpenSettings();
  }, []);

  const refreshNotificationPermission = useCallback(() => {
    if (!bridgeAvailable()) return;
    const granted = checkNotificationPermission();
    setState(s => ({ ...s, notificationGranted: granted }));
  }, []);

  const resetAllData = useCallback(() => {
    if (bridgeRef.current) {
      resetAllDataFromBridge();
    }
    clearAllLocalData();
    document.documentElement.dataset.theme = 'light';
    setState({
      tx: [],
      view: 'home',
      currency: 'BRL',
      privacy: false,
      chartMode: 'week',
      selIdx: 1,
      expanded: false,
      type: 'expense',
      amtStr: '0',
      chip: 'food',
      sheetOpen: false,
      detailTx: null,
      exportOpen: false,
      resetOpen: false,
      importOpen: false,
      theme: 'light',
      notif: true,
      newId: null,
      toastMsg: '',
      userCats: {},
      userProfile: null,
      onboardingName: '',
      onboardingCurrency: 'BRL',
      bridgeAvailable: bridgeRef.current,
      realBalance: null,
      monitoring: false,
      notificationGranted: false,
      nativeCurrency: 'BRL',
    });
  }, []);

  // All callbacks above are referentially stable (empty dep lists + refs), so
  // this memo resolves once and keeps effect subscriptions in App.tsx stable.
  const actions = useMemo(() => ({
      setView,
      setCurrency,
      togglePrivacy,
      setChartMode,
      setSelIdx,
      toggleExpanded,
      setType,
      setAmtStr,
      setChip,
      openSheet,
      closeSheet,
      openDetail,
      closeDetail,
      openExport,
      closeExport,
      openReset,
      closeReset,
      openImport,
      closeImport,
      setTheme,
      toggleNotif,
      removeTx,
      updateTx,
      addTx,
      importTxs,
      toast,
      addCat,
      updateCat,
      removeCat,
      updateTxCat,
      setOnboardingName,
      setOnboardingCurrency,
      completeOnboarding,
      // Bridge actions
      loadFromBridge,
      toggleMonitoring: toggleMonitoringAction,
      openNotificationSettings: openNotificationSettingsAction,
      refreshNotificationPermission,
      resetAllData,
  }) as StoreActions, [
    setView, setCurrency, togglePrivacy, setChartMode, setSelIdx, toggleExpanded,
    setType, setAmtStr, setChip, openSheet, closeSheet, openDetail, closeDetail,
    openExport, closeExport, openReset, closeReset, openImport, closeImport,
    setTheme, toggleNotif, removeTx, updateTx, addTx, importTxs, toast,
    addCat, updateCat, removeCat, updateTxCat, setOnboardingName,
    setOnboardingCurrency, completeOnboarding, loadFromBridge,
    toggleMonitoringAction, openNotificationSettingsAction,
    refreshNotificationPermission, resetAllData,
  ]);

  return { state, actions };
}
