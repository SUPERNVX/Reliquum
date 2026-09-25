export type ViewName = 'home' | 'insights' | 'activity' | 'profile';

export type TransactionType = 'expense' | 'income';

export type CategoryKey = string;

export type CurrencyCode = 'USD' | 'EUR' | 'BRL';

export interface Transaction {
  id: number;
  name: string;
  cat: CategoryKey;
  amt: number;
  day: string;
  time: string;
  iso: string;
  note: string;
  reference?: string;
}

export interface CategoryConfig {
  label: string;
  cssVar: string;
  icon: string;
  color: string;
  /** expense | income for user-created categories; builtin cats are classified by EXP_CATS/INC_CATS. */
  kind?: 'expense' | 'income';
}

export interface UserProfile {
  name: string;
  currency: CurrencyCode;
}

export interface Account {
  key: string;
  name: string;
  sub: string;
}
