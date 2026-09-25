import type { CategoryConfig, CategoryKey, CurrencyCode } from '../types';

export const CATS: Record<CategoryKey, CategoryConfig> = {
  food:      { label: 'Food & drink',  cssVar: 'var(--c-food)',      icon: 'i-food',      color: '#FF7A4D' },
  transport: { label: 'Transport',     cssVar: 'var(--c-transport)', icon: 'i-transport', color: '#7FB5AB' },
  shopping:  { label: 'Shopping',      cssVar: 'var(--c-shopping)',  icon: 'i-shopping',  color: '#DDB060' },
  bills:     { label: 'Bills & rent',  cssVar: 'var(--c-bills)',     icon: 'i-bills',     color: '#A79D86' },
  fun:       { label: 'Entertainment', cssVar: 'var(--c-fun)',       icon: 'i-fun',       color: '#C08AA6' },
  health:    { label: 'Health',        cssVar: 'var(--c-health)',    icon: 'i-health',    color: '#8CC09A' },
  salary:    { label: 'Salary',        cssVar: 'var(--c-salary)',    icon: 'i-salary',    color: '#7CC29B' },
  freelance: { label: 'Freelance',     cssVar: 'var(--c-freelance)', icon: 'i-freelance', color: '#C9A26B' },
  refund:    { label: 'Refund',        cssVar: 'var(--c-refund)',    icon: 'i-refund',    color: '#8CC09A' },
  other:     { label: 'Other',         cssVar: 'var(--c-other)',     icon: 'i-coin',      color: '#A79D86' },
};

export const EXP_CATS: CategoryKey[] = ['food', 'transport', 'shopping', 'bills', 'fun', 'health'];
export const INC_CATS: CategoryKey[] = ['salary', 'freelance', 'refund', 'other'];

const RATES_KEY = 'reliquum-rates';
const DEFAULT_RATES: Record<CurrencyCode, number> = { USD: 1, EUR: 0.92, BRL: 4.97 };

function loadRates(): Record<CurrencyCode, number> {
  try {
    const raw = localStorage.getItem(RATES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        USD: parsed.USD ?? DEFAULT_RATES.USD,
        EUR: parsed.EUR ?? DEFAULT_RATES.EUR,
        BRL: parsed.BRL ?? DEFAULT_RATES.BRL,
      };
    }
  } catch {}
  return DEFAULT_RATES;
}

export const RATES: Record<CurrencyCode, number> = loadRates();

/** Read fresh rates from localStorage (for cases where module-level RATES may be stale). */
export function getRates(): Record<CurrencyCode, number> {
  return loadRates();
}

export function saveRates(rates: Record<CurrencyCode, number>) {
  localStorage.setItem(RATES_KEY, JSON.stringify(rates));
}

export function clearRates() {
  localStorage.removeItem(RATES_KEY);
}

export const SYM: Record<CurrencyCode, string> = { USD: '$', EUR: '€', BRL: 'R$' };
export const CURRENCY_LOCALE: Record<CurrencyCode, string> = { USD: 'en-US', EUR: 'de-DE', BRL: 'pt-BR' };

export const PALETTE = [
  '#FF7A4D', '#FF6B6B', '#DDB060',
  '#8CC09A', '#7FB5AB', '#7CC29B',
  '#78A8D4', '#9B8EC4', '#C08AA6',
  '#A79D86', '#C9A26B', '#8E8570',
];
