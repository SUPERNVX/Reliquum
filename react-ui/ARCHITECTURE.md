# Reliquum — Architecture

> A quiet ledger for loud lives.

## Stack

| Technology | Version | Purpose |
|---|---|---|
| React | 19.2 | UI framework |
| TypeScript | 6.0 | Type safety |
| Vite | 8.1 | Build tool + dev server |
| Tailwind CSS | 4.3 | Utility CSS (via `@tailwindcss/vite`) — currently contributes only preflight/reset |
| lucide-react | 1.48 | Category icon set (30 tree-shaken icons) |

No router, no state library, no animation library. UI icons come from an inline SVG sprite (27 symbols); category icons come from the sprite (built-ins) or `lucide-react` (user-created).

---

## Directory Structure

```
src/
  main.tsx                          Entry point (createRoot)
  App.tsx                           Root: onboarding gate + view router + bridge wiring
  index.css                         All styles (dual-theme tokens, keyframes)
  types/
    index.ts                        TypeScript interfaces and type aliases
  hooks/
    useStore.ts                     Central state management (useState + useCallback + refs)
    bridge.ts                       Typed wrappers over window.ReliquumBridge (Android)
    useLongPress.ts                 Long-press gesture hook (edit custom category chips)
    useReveal.ts                    Double-rAF reveal trigger for CSS transitions
  data/
    constants.ts                    Categories, currency rates, color palette (was mockData.ts)
  utils/
    formatters.ts                   Currency formatting + financial calculations
    export.ts                       CSV export/import + date-range helpers
  pages/
    HomeView.tsx                    Dashboard: balance, charts, recent transactions
    InsightsView.tsx                Analytics: donut chart, budget bars, monthly chart
    ActivityView.tsx                Searchable/filterable transaction list, grouped by date
    ProfileView.tsx                 Settings, exchange rates, export/import, reset
    OnboardingView.tsx              4-step first-run wizard (name, currency, permission, done)
  components/
    layout/
      StatusBar.tsx                 Reserved status-bar strip (visual stub)
      AppBar.tsx                    Top header: greeting + name + bell + avatar
      TabBar.tsx                    Bottom nav: 4 tabs + FAB
    ui/
      Icon.tsx                      SVG sprite <use> wrapper
      CatIcon.tsx                   Category icon renderer (sprite names + Lucide components)
      BarChart.tsx                  Single-series vertical bar chart
      MonthlyChart.tsx              Dual-series grouped bar chart
      DonutChart.tsx                SVG donut + animated legend
      BudgetBar.tsx                 Horizontal budget progress bar
      BottomSheet.tsx               New transaction entry (keypad + chips, drag-to-close)
      TransactionDetail.tsx         Transaction detail sheet (edit, recategorize, delete)
      TransactionItem.tsx           Transaction row (HomeView)
      TransactionRow.tsx            Transaction row (ActivityView)
      SegmentedControl.tsx          Pill-style toggle control
      CategoryEditor.tsx            Create/edit category modal (name + color + icon)
      Modal.tsx                     Centered dialog shell (scrim + confirm-card)
      ExportModal.tsx               CSV export dialog (period picker + preview)
      ImportModal.tsx               CSV import dialog (file picker + summary)
      PermissionBanner.tsx          Notification-access nudge banner
      Toast.tsx                     Toast notification
    icons/
      SVGSprite.tsx                 27 inline SVG symbol definitions
```

---

## Component Tree

```
App
├── SVGSprite (hidden <svg> with <symbol> definitions)
├── glow-a, glow-b (ambient background effects)
└── .stage > .phone > .screen
    ├── .island (iPhone dynamic island, decorative)
    ├── StatusBar (empty reserved strip)
    ├── [if no userProfile] OnboardingView (4-step wizard)
    ├── [if userProfile exists]:
    │   ├── AppBar (greeting + name + bell + avatar)
    │   ├── PermissionBanner (until notification access is granted)
    │   ├── <main>.views (all four views always mounted; .is-active toggles one)
    │   │   ├── HomeView
    │   │   │   ├── BarChart (weekly/monthly spending)
    │   │   │   └── TransactionItem × N (recent transactions)
    │   │   ├── InsightsView
    │   │   │   ├── DonutChart (expense breakdown)
    │   │   │   ├── BudgetBar × N (spending vs budget)
    │   │   │   └── MonthlyChart (income vs expenses)
    │   │   ├── ActivityView
    │   │   │   └── TransactionRow × N (searchable, grouped by date)
    │   │   └── ProfileView
    │   │       └── SegmentedControl (currency picker + exchange-rate editor)
    │   ├── TabBar (4 tabs + FAB)
    │   ├── BottomSheet (new transaction entry)
    │   ├── TransactionDetail (transaction detail sheet)
    │   ├── ExportModal / ImportModal / Modal (reset confirm)
    │   └── Toast
    └── [end]
```

---

## State Management

All state lives in a single `useStore()` hook using React's `useState` + `useCallback`. No external libraries. The returned `actions` object is memoized and every callback is referentially stable (draft fields are read via refs), so effects subscribing to `actions` don't re-run on every render.

### State Shape (28 fields)

| Field | Type | Default | Persisted |
|---|---|---|---|
| `tx` | `Transaction[]` | `[]` | No (Android Room DB via bridge) |
| `view` | `ViewName` | `'home'` | No |
| `currency` | `CurrencyCode` | stored display currency, else profile | **Yes** |
| `privacy` | `boolean` | `false` | No |
| `chartMode` | `'week' \| 'month'` | `'week'` | No |
| `selIdx` | `number` | `1` | No |
| `expanded` | `boolean` | `false` | No |
| `type` | `TransactionType` | `'expense'` | No |
| `amtStr` | `string` | `'0'` | No |
| `chip` | `CategoryKey` | `'food'` | No |
| `sheetOpen` | `boolean` | `false` | No |
| `detailTx` | `Transaction \| null` | `null` | No |
| `exportOpen` / `importOpen` / `resetOpen` | `boolean` | `false` | No |
| `theme` | `'light' \| 'dark'` | `'light'` | **Yes** |
| `notif` | `boolean` | `true` | No |
| `newId` | `number \| null` | `null` | No |
| `toastMsg` | `string` | `''` | No |
| `userCats` | `Record<string, CategoryConfig>` | `{}` | **Yes** |
| `userProfile` | `UserProfile \| null` | from localStorage | **Yes** |
| `onboardingName` / `onboardingCurrency` | `string` / `CurrencyCode` | `''` / `'BRL'` | No |
| `bridgeAvailable` | `boolean` | detected at startup | No |
| `realBalance` | `number \| null` | `null` | No (Room DB) |
| `monitoring` | `boolean` | from bridge | No |
| `notificationGranted` | `boolean` | from bridge | No |
| `nativeCurrency` | `CurrencyCode` | stored, else profile currency | **Yes** |

### Actions (38)

Navigation/UI: `setView`, `setCurrency`, `togglePrivacy`, `setChartMode`, `setSelIdx`, `toggleExpanded`, `setType`, `setAmtStr`, `setChip`, `openSheet`/`closeSheet`, `openDetail`/`closeDetail`, `openExport`/`closeExport`, `openImport`/`closeImport`, `openReset`/`closeReset`, `setTheme`, `toggleNotif`, `toast`.

Transactions: `addTx`, `removeTx` (also used by the detail sheet's confirmed "Revert"), `updateTx`, `updateTxCat`, `importTxs`.

Categories: `addCat`, `updateCat`, `removeCat`.

Onboarding: `setOnboardingName`, `setOnboardingCurrency`, `completeOnboarding`.

Android bridge: `loadFromBridge`, `toggleMonitoring`, `openNotificationSettings`, `refreshNotificationPermission`, `resetAllData`.

---

## Data Layer

### localStorage Persistence

| Key | Content | Written by |
|---|---|---|
| `reliquum-theme` | `'light'` / `'dark'` | `setTheme()` + inline `<script>` in index.html (flash-free load) |
| `reliquum-user-cats` | Custom categories | `addCat` / `updateCat` / `removeCat` |
| `reliquum-user-profile` | `{ name, currency }` | `completeOnboarding()` |
| `reliquum-display-currency` | Display currency | `setCurrency()` |
| `reliquum-native-currency` | Immutable native currency (Samsung Pay) | onboarding + migration in `loadFromBridge` |
| `reliquum-rates` | `{ USD, EUR, BRL }` exchange rates | `saveRates()` |
| `reliquum-install-time` | Android `firstInstallTime` (reinstall detection) | `loadFromBridge()` |

`resetAllData` clears every key above.

### Data Flow

```
User Action → Action Handler → setState() → React re-render → Component update
                    ↓
         bridge call (Room DB) + localStorage.setItem() (if applicable)
```

### Android Bridge

`window.ReliquumBridge` is injected by the WebView (`addJavascriptInterface`). `src/hooks/bridge.ts` wraps its synchronous JSON methods with typed, exception-safe wrappers (`fetchBalance`, `fetchTransactions`, `recordTransaction`, `recordIncomeTransaction`, `deleteTransaction`, `updateTransaction(Category)`, `resetAllDataFromBridge`, `requestExportCsv`, …). Every wrapper falls back gracefully when the bridge is missing (browser dev mode).

Real transactions are merged with local state by `mergeTx` (dedupe by id and `reference`). Android pushes new payments by calling `window.__reliquumOnNewTransaction()` (registered in `App.tsx`), and the app polls notification permission every 5s until granted. `firstInstallTime` is compared against `reliquum-install-time` to wipe stale local data after a reinstall.

### Onboarding Flow

1. App loads → `loadUserProfile()` checks localStorage
2. If `null` → renders `OnboardingView` (blocks main UI)
3. Step 0: name → step 1: currency (BRL/USD/EUR) → step 2: notification access (auto-skipped without bridge) → step 3: summary
4. `completeOnboarding()` saves profile + native currency, then `loadFromBridge()` initialises the Android backend
5. Main UI renders with the user's name and currency

---

## Currency System

All amounts are stored internally in **USD**. Conversion happens at display time.

| Code | Symbol | Rate (to USD) |
|---|---|---|
| `USD` | `$` | 1 |
| `EUR` | `€` | 0.92 (editable) |
| `BRL` | `R$` | 4.97 (editable) |

- `fmt(usd, currency, privacy)` → `$1,234.56` or `$•••••`
- `fmt0(usd, currency, privacy)` → `$1,234` (no decimals)
- Conversion: `usd * RATES[currency]`; rates are editable in ProfileView and persisted to `reliquum-rates` (a page reload applies them — `RATES` is a module constant)

`nativeCurrency` (immutable after onboarding) is the currency Android stores amounts in; `currency` is the display currency and can be switched at any time.

---

## Category System

### Built-in Categories (10)

**Expense (6):** `food`, `transport`, `shopping`, `bills`, `fun`, `health`
**Income (4):** `salary`, `freelance`, `refund`, `other`

Each has `label`, `icon`, `color` (hex) and `cssVar` (`var(--c-*)`, theme-aware) in `data/constants.ts`. Note: `color` holds the dark-mode hex, while `cssVar` resolves per theme — components currently mix both (see `CatIcon` users). User-created categories store only `color` + a Lucide icon name + `kind: 'expense' | 'income'`.

### User-Created Categories

- Persisted in `reliquum-user-cats`
- Created/edited via `CategoryEditor` (name + 12-swatch palette + 30-icon grid), opened from the detail sheet ("New" chip or long-press on a custom chip)
- Merged with built-ins at runtime (`{ ...CATS, ...userCats }`)

---

## Navigation

**No router.** View switching is purely state-driven (`state.view`). In `App.tsx` all 4 views are rendered simultaneously as `<section>` elements; the active one gets `is-active`:

```css
.view { opacity: 0; transform: translateY(16px); pointer-events: none; }
.view.is-active { opacity: 1; transform: none; pointer-events: auto; }
```

Tab changes call `setView()`, which also resets `selIdx`. Entrance-animation replays are currently done by remounting via `key` (`MonthlyChart` on entering Insights, `ActivityView`'s list on filter change) — this is scheduled for rework in the animations round.

---

## Theming

Dual-theme via CSS custom properties on `<html data-theme="dark|light">`. All tokens (`--bg`, `--surface`, `--ink`, `--accent`, `--c-*`, easings, shadows…) are defined at the top of `src/index.css`. The theme is persisted and applied before paint by the inline `<script>` in `index.html`.

---

## Animations

All animations are **CSS-only** (keyframes + transitions with the `--ease`/`--spring`/`--sheet` curves). Two patterns:

1. **Staggered entrance** — `.anim` + `--d` custom property (`riseIn` keyframe).
2. **Mount reveal for transitions** (donut strokes, legend bars, budget bars) — `useReveal()` returns a flag that flips `false → true` after a double `requestAnimationFrame`, guaranteeing one painted frame at the zero state so CSS transitions animate. It replaces the imperative `setAttribute`/`style.width` + double-rAF code that used to live inside the chart components.

`prefers-reduced-motion: reduce` disables all animation/transition durations.

---

## SVG Icon System

Two sources:

1. **SVG sprite** (`SVGSprite.tsx`): 27 `<symbol>` definitions (`i-home`, `i-food`, `i-search`, …) rendered via `Icon` (`<use href="#id">`).
2. **lucide-react**: 30 category icons chosen in `CategoryEditor` (`CATEGORY_ICONS`, stored by component name, e.g. `Car`).

`CatIcon` dispatches: names starting with `i-` render from the sprite, anything else renders the Lucide component (fallback `Coins`).

---

## Transaction Flow

### Adding
1. FAB → `openSheet()` → keypad + category chips
2. `addTx()` creates a `Transaction` (`id: Date.now()`, `reference: 'TXN-{ts}'`, signed `amt` in USD), optimistically prepends it
3. With the bridge available, the row is recorded in Room DB (`recordTransaction` / `recordIncomeTransaction`), the optimistic entry is dropped and `loadFromBridge()` reloads the real data

### Editing / Deleting
Tapping a row opens `TransactionDetail` (drag-to-close): edit name/date/time/amount (`updateTx`), change category (`updateTxCat`), manage categories (`addCat`/`updateCat`/`removeCat`), or delete (`removeTx`; the "Revert" button is a two-tap-confirmed hard delete).

---

## Insights / Reporting

- **DonutChart** — expenses aggregated by category, animated `stroke-dasharray` segments, center total, legend with animated share bars
- **BudgetBar** — one per expense category; `budget` is currently `0` (no limits configured — the section may be removed)
- **MonthlyChart** — last 6 months of income vs expenses, tap to select a month

---

## CSV Export / Import

`utils/export.ts` handles both directions:

- **Export**: period ranges (day/week/month/year/all, ISO week aware) → `toCsv()` (RFC4180 quoting). On Android the CSV goes through the SAF file picker (`bridge.requestExportCsv`); in the browser it falls back to a blob download.
- **Import**: `parseCsv()` validates rows (Date, Name, Category, Amount, Note), skips malformed lines, dedupes against existing transactions by `name|amount|iso`, and maps unknown categories to `other`.

---

## External Resources

**None.** Fonts are self-hosted in `public/fonts/` (Inter 400/500/600/700, Fraunces 500/600 + italics) and loaded via `fonts/fonts.css`. All data is local (localStorage + Android Room DB).

---

## Build & Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite dev server |
| `npm run build` | TypeScript check + Vite production build |
| `npm run lint` | Run oxlint |
| `npm run preview` | Preview production build |
| `npm run deploy` | Build + copy `dist/` into the Android WebView assets |

---

## File Summary

| File | ~Lines | Purpose |
|---|---|---|
| `index.css` | 430 | All styles, themes, animations |
| `useStore.ts` | 620 | Central state + 38 actions |
| `bridge.ts` | 290 | Android bridge wrappers |
| `export.ts` | 210 | CSV export/import + date ranges |
| `TransactionDetail.tsx` | 330 | Detail sheet + category picker + editing |
| `constants.ts` | 65 | Categories, rates, palette |
| `SVGSprite.tsx` | 35 | 27 icon symbols |
| `formatters.ts` | 180 | Currency + financial math |
| Other components | 40–160 each | Specialized UI pieces |
