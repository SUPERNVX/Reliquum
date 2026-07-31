import { useState, useCallback, useRef } from 'react';
import type { Transaction, ViewName, TransactionType, CategoryKey, CurrencyCode, CategoryConfig, UserProfile } from '../types';
import { EXP_CATS, INC_CATS, RATES } from '../data/mockData';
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
  setTheme: (t: 'light' | 'dark') => void;
  toggleNotif: () => void;
  removeTx: (id: number) => void;
  reverseTx: (id: number) => void;
  addTx: () => void;
  toast: (msg: string) => void;
  addCat: (key: string, config: CategoryConfig) => void;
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

  const replayRef = useRef(false);
  // Ref for bridge availability (used in addTx to avoid recreating callback on every keystroke)
  const bridgeRef = useRef(state.bridgeAvailable);
  bridgeRef.current = state.bridgeAvailable;
  // Ref for currency (used in loadFromBridge to avoid stale closure)
  const currencyRef = useRef(state.currency);
  currencyRef.current = state.currency;
  // Ref for native currency (immutable after onboarding)
  const nativeCurrencyRef = useRef(state.nativeCurrency);
  nativeCurrencyRef.current = state.nativeCurrency;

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
    replayRef.current = true;
    setTimeout(() => { replayRef.current = false; }, 50);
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
    setState(s => ({ ...s, sheetOpen: true, amtStr: '0', type: 'expense', chip: 'food' }));
  }, []);

  const closeSheet = useCallback(() => {
    setState(s => ({ ...s, sheetOpen: false }));
  }, []);

  const openDetail = useCallback((tx: Transaction) => {
    setState(s => ({ ...s, detailTx: tx }));
  }, []);

  const closeDetail = useCallback(() => {
    setState(s => ({ ...s, detailTx: null }));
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

  const reverseTx = useCallback((id: number) => {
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

  const addTx = useCallback(() => {
    const rawV = Math.round(parseFloat(state.amtStr) * 100) / 100;
    if (!(rawV > 0)) return;
    const isExpense = state.type !== 'income';
    const merchant = state.chip;
    const v = rawV / RATES[state.currency];
    const nativeAmount = rawV * RATES[state.nativeCurrency] / RATES[state.currency];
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
  }, [state.amtStr, state.type, state.chip, state.currency, state.nativeCurrency, state.userProfile, loadFromBridge]);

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
    if (state.bridgeAvailable) {
      loadFromBridge();
    }
  }, [state.bridgeAvailable, loadFromBridge]);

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

  return {
    state,
    actions: {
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
      setTheme,
      toggleNotif,
      removeTx,
      reverseTx,
      addTx,
      toast,
      addCat,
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
    } as StoreActions,
  };
}
