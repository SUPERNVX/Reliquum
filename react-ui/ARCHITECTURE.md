# Reliquum — Architecture

> A quiet ledger for loud lives.

## Stack

| Technology | Version | Purpose |
|---|---|---|
| React | 19.2 | UI framework |
| TypeScript | 6.0 | Type safety |
| Vite | 8.1 | Build tool + dev server |
| Tailwind CSS | 4.3 | Utility CSS (via `@tailwindcss/vite` plugin) |

**Zero runtime dependencies** beyond React. No router, no state library, no animation library, no icon library.

---

## Directory Structure

```
src/
  main.tsx                          Entry point (StrictMode + createRoot)
  App.tsx                           Root component: onboarding gate + view router
  index.css                         All styles (400+ lines, dual-theme, keyframes)
  types/
    index.ts                        TypeScript interfaces and type aliases
  hooks/
    useStore.ts                     Central state management (useState + useCallback)
  data/
    mockData.ts                     Seed data, categories, rates, constants
  utils/
    formatters.ts                   Currency formatting + financial calculations
  pages/
    HomeView.tsx                    Dashboard: balance, charts, recent transactions
    InsightsView.tsx                Analytics: donut chart, budget bars, monthly chart
    ActivityView.tsx                Searchable/filterable transaction list
    ProfileView.tsx                 Settings, export, sign out
    OnboardingView.tsx              3-step first-run wizard
  components/
    layout/
      StatusBar.tsx                 Faux iOS status bar (clock, icons)
      AppBar.tsx                    Top header: greeting + name + bell + avatar
      TabBar.tsx                    Bottom nav: 4 tabs + FAB
    ui/
      Icon.tsx                      SVG sprite icon wrapper
      BarChart.tsx                  Single-series vertical bar chart
      MonthlyChart.tsx              Dual-series grouped bar chart
      DonutChart.tsx                SVG donut with legend
      BudgetBar.tsx                 Horizontal budget progress bar
      BottomSheet.tsx               New transaction entry (keypad + chips)
      TransactionDetail.tsx         Transaction detail overlay (drag-to-close)
      TransactionItem.tsx           Transaction row (HomeView)
      TransactionRow.tsx            Transaction row (ActivityView)
      SegmentedControl.tsx          Pill-style toggle control
      Toast.tsx                     Toast notification
    icons/
      SVGSprite.tsx                 30 inline SVG symbol definitions
```

---

## Component Tree

```
App
├── SVGSprite (hidden <svg> with <symbol> definitions)
├── glow-a, glow-b (ambient background effects)
└── .stage > .phone > .screen
    ├── .island (iPhone dynamic island, decorative)
    ├── StatusBar (clock, signal, wifi, battery)
    ├── [if no userProfile] OnboardingView (3-step wizard)
    ├── [if userProfile exists]:
    │   ├── AppBar (greeting + name + bell + avatar)
    │   ├── <main>.views
    │   │   ├── HomeView
    │   │   │   ├── BarChart (weekly/monthly spending)
    │   │   │   └── TransactionItem × N (recent transactions)
    │   │   ├── InsightsView
    │   │   │   ├── DonutChart (expense breakdown)
    │   │   │   ├── BudgetBar × 6 (spending vs budget)
    │   │   │   └── MonthlyChart (income vs expenses)
    │   │   ├── ActivityView
    │   │   │   └── TransactionRow × N (searchable list)
    │   │   └── ProfileView
    │   │       └── SegmentedControl (currency picker)
    │   ├── TabBar (4 tabs + FAB)
    │   ├── BottomSheet (new transaction entry)
    │   ├── TransactionDetail (transaction detail overlay)
    │   └── Toast
    └── [end]
```

---

## State Management

All state lives in a single `useStore()` hook using React's `useState` + `useCallback`. No external libraries.

### State Shape (~16 fields)

| Field | Type | Default | Persisted |
|---|---|---|---|
| `tx` | `Transaction[]` | `[]` (empty) | No (in-memory) |
| `view` | `ViewName` | `'home'` | No |
| `currency` | `CurrencyCode` | from onboarding | No (set by profile) |
| `privacy` | `boolean` | `false` | No |
| `chartMode` | `'week' \| 'month'` | `'week'` | No |
| `selIdx` | `number` | `1` | No |
| `expanded` | `boolean` | `false` | No |
| `type` | `TransactionType` | `'expense'` | No |
| `amtStr` | `string` | `'0'` | No |
| `chip` | `CategoryKey` | `'food'` | No |
| `sheetOpen` | `boolean` | `false` | No |
| `detailTx` | `Transaction \| null` | `null` | No |
| `theme` | `'light' \| 'dark'` | `'dark'` | **Yes** |
| `notif` | `boolean` | `true` | No |
| `toastMsg` | `string` | `''` | No |
| `userCats` | `Record<string, CategoryConfig>` | `{}` | **Yes** |
| `userProfile` | `UserProfile \| null` | from localStorage | **Yes** |
| `onboardingName` | `string` | `''` | No |
| `onboardingCurrency` | `CurrencyCode` | `'BRL'` | No |
| `bridgeAvailable` | `boolean` | `false` | No |
| `realBalance` | `number \| null` | `null` | No |
| `notifGranted` | `boolean` | `false` | No |

### Actions (~16 total)

| Action | Purpose |
|---|---|
| `setView(v)` | Switch active tab |
| `setCurrency(c)` | Change display currency |
| `togglePrivacy` | Hide/show amounts |
| `setChartMode(m)` | Toggle week/month chart |
| `setSelIdx(i)` | Select bar in chart |
| `toggleExpanded` | Expand/collapse transaction list |
| `setType(t)` | Switch expense/income in sheet |
| `setAmtStr(s)` | Update amount input |
| `setChip(c)` | Select category in sheet |
| `openSheet` / `closeSheet` | Toggle bottom sheet |
| `openDetail(tx)` / `closeDetail` | Toggle transaction detail |
| `setTheme(t)` | Switch light/dark + persist |
| `toggleNotif` | Toggle notifications |
| `removeTx(id)` | Delete transaction |
| `addTx` | Create new transaction |
| `toast(msg)` | Show toast (auto-dismiss 2.2s) |
| `addCat(key, config)` | Create custom category + persist |
| `updateTxCat(txId, cat)` | Change transaction's category |
| `setOnboardingName(name)` | Update onboarding name |
| `setOnboardingCurrency(c)` | Update onboarding currency |
| `completeOnboarding` | Save profile + set currency |

---

## Data Layer

### localStorage Persistence

| Key | Content | Read by | Written by |
|---|---|---|---|
| `reliquum-theme` | `'light'` or `'dark'` | `loadTheme()` in useStore + inline `<script>` in index.html | `setTheme()` |
| `reliquum-user-cats` | JSON `Record<string, CategoryConfig>` | `loadUserCats()` in useStore | `addCat()` |
| `reliquum-user-profile` | JSON `UserProfile` `{ name, currency }` | `loadUserProfile()` in useStore | `completeOnboarding()` |

### Data Flow

```
User Action → Action Handler → setState() → React Re-render → Component Update
                                      ↓
                              localStorage.setItem() (if applicable)
```

### Onboarding Flow

1. App loads → `loadUserProfile()` checks localStorage
2. If `null` → renders `OnboardingView` (blocks main UI)
3. Step 0: User enters name → `setOnboardingName()`
4. Step 1: User picks currency (BRL/USD/EUR) → `setOnboardingCurrency()`
5. Step 2: Summary → `completeOnboarding()` saves to localStorage + sets `userProfile`
6. Main UI renders with user's name and currency

---

## Currency System

All amounts are stored internally in **USD**. Conversion happens at display time.

### Supported Currencies

| Code | Symbol | Rate (to USD) |
|---|---|---|
| `USD` | `$` | 1 |
| `EUR` | `€` | 0.92 |
| `BRL` | `R$` | 4.97 |

### Formatting

- `fmt(usd, currency, privacy)` → `$1,234.56` or `$•••••`
- `fmt0(usd, currency, privacy)` → `$1,234` (no decimals)
- Conversion: `usd * RATES[currency]`

---

## Category System

### Built-in Categories (10)

**Expense (6):**

| Key | Label | Color | Icon |
|---|---|---|---|
| `food` | Food & drink | `#FF7A4D` | `i-food` |
| `transport` | Transport | `#7FB5AB` | `i-transport` |
| `shopping` | Shopping | `#DDB060` | `i-shopping` |
| `bills` | Bills & rent | `#A79D86` | `i-bills` |
| `fun` | Entertainment | `#C08AA6` | `i-fun` |
| `health` | Health | `#8CC09A` | `i-health` |

**Income (4):**

| Key | Label | Color | Icon |
|---|---|---|---|
| `salary` | Salary | `#7CC29B` | `i-salary` |
| `freelance` | Freelance | `#C9A26B` | `i-freelance` |
| `refund` | Refund | `#8CC09A` | `i-refund` |
| `other` | Other | `#A79D86` | `i-coin` |

### User-Created Categories

- Stored in `tally-user-cats` localStorage key
- Created via TransactionDetail → "New" button
- Choose name + pick from 12-color palette
- Merged with built-in categories at runtime

---

## Navigation

**No router.** View switching is purely state-driven:

```
state.view: 'home' | 'insights' | 'activity' | 'profile'
```

In `App.tsx`, all 4 views are rendered simultaneously as `<section>` elements. The active one gets CSS class `is-active`:

```css
.view { opacity: 0; transform: translateY(16px); pointer-events: none; }
.view.is-active { opacity: 1; transform: none; pointer-events: auto; }
```

Tab changes trigger `setView()` which also resets `selIdx` and sets `replayAnims` for animation re-triggering.

---

## Theming

Dual-theme system using CSS custom properties:

```html
<html data-theme="dark">  <!-- or "light" -->
```

### CSS Variable System

```css
:root {
  --bg: #F5F0E8;          /* page background */
  --surface: #EDE8DD;     /* card background */
  --ink: #1B1712;          /* primary text */
  --accent: #DC322F;       /* red accent */
  --green: #9ED8B4;        /* income green */
  --muted: rgba(27,23,18,.45);  /* secondary text */
  /* ... */
}

[data-theme="dark"] {
  --bg: #0C0A06;
  --surface: #1A1710;
  --ink: #F4F0E1;
  /* ... */
}
```

Theme is persisted to localStorage and applied before paint via inline `<script>` in `index.html` to prevent flash.

---

## Animations

All animations are **CSS-only** (no framer-motion). Key patterns:

### Keyframes

| Name | Effect | Usage |
|---|---|---|
| `growY` | `scaleY(0) → scaleY(1)` | Bar chart columns |
| `riseIn` | `opacity:0; translateY(18px) → opacity:1; none` | Staggered card/row entry |
| `pop` | Scale bounce | Checkmark, FAB |
| `slide-up` | Bottom sheet entry | Transaction detail sections |

### Stagger Pattern

```css
.anim {
  animation: riseIn .6s var(--ease) both;
  animation-delay: calc(var(--d, 0) * 70ms);
}
```

Components set `--d` via inline style for cascading delays.

### Chart Animation

Charts use a double-`requestAnimationFrame` pattern:

1. First frame: set metric to 0 (e.g., `stroke-dasharray: 0 C`)
2. Second frame: set actual value
3. CSS `transition` animates between the two states

---

## SVG Icon System

30 icons defined once in `SVGSprite.tsx` as `<symbol>` elements inside a hidden `<svg>`:

```tsx
<svg style={{ display: 'none' }}>
  <symbol id="i-food" viewBox="0 0 24 24">...</symbol>
  <symbol id="i-transport" viewBox="0 0 24 24">...</symbol>
  <!-- ... -->
</svg>
```

Referenced via `Icon` component or inline `<use href="#id">`:

```tsx
<Icon name="i-food" size={20} />
// or
<svg className="ic"><use href="#i-food" /></svg>
```

---

## Transaction Flow

### Adding a Transaction

1. User taps FAB → `openSheet()` → `sheetOpen: true`
2. BottomSheet renders with keypad + category chips
3. User enters amount, selects category, toggles expense/income
4. User taps "Confirm" → `addTx()`
5. `addTx()` creates `Transaction` with:
   - `id: Date.now()`
   - `amt: ±value` (positive = income, negative = expense)
   - `day: 'Today'`
   - `iso: '2026-07-21'` (hardcoded for demo)
   - `reference: 'TXN-{timestamp}'`
6. Sheet closes, transaction appears in HomeView + ActivityView

### Editing a Transaction

1. User taps transaction → `openDetail(tx)` → `detailTx: tx`
2. TransactionDetail overlay appears (drag-to-close enabled)
3. User can:
   - Change category (tap different category chip)
   - Create new category (tap "New" → name + color picker)
   - Delete transaction (tap "Delete" → `removeTx(id)`)

---

## Insights / Reporting

### DonutChart (Expense Breakdown)

- Aggregates all expense transactions by category
- SVG donut with animated segments (stroke-dasharray transitions)
- Center shows total spent
- Legend shows per-category breakdown with mini progress bars

### BudgetBar (Monthly Envelopes)

- 6 expense categories with budget limits
- Progress bar shows spent vs budget
- Turns red when over budget (>100%)
- Animated width transition on mount

### MonthlyChart (Income vs Expenses)

- Grouped bar chart: 6 months of income + expenses
- Side-by-side bars per month (green = income, red = expenses)
- Click to select month → tooltip shows both values
- Shared Y-axis scaling across both series

---

## External Resources

### Fonts (via jsDelivr CDN)

- **Inter** — Body text (weights: 400, 500, 600, 700)
- **Fraunces** — Display/headings (weights: 500, 600, italic)

### Data Sources

- **Android Bridge** — Real balance + transactions from Room DB
- **localStorage** — User profile, theme, custom categories
- **No external API calls** — all data is local

---

## Build & Scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start Vite dev server |
| `npm run build` | TypeScript check + Vite production build |
| `npm run lint` | Run oxlint linter |
| `npm run preview` | Preview production build |

---

## File Summary

| File | Lines | Purpose |
|---|---|---|
| `index.css` | 400+ | All styles, themes, animations |
| `useStore.ts` | ~300 | Central state + ~16 actions |
| `mockData.ts` | ~30 | Categories, rates, constants (no mock transactions) |
| `SVGSprite.tsx` | 180+ | 27 icon definitions |
| `TransactionDetail.tsx` | 228 | Detail overlay + category picker |
| `BottomSheet.tsx` | 200+ | Transaction entry keypad |
| `DonutChart.tsx` | 150+ | SVG donut + legend |
| `App.tsx` | ~145 | Root with onboarding gate + bridge init |
| `HomeView.tsx` | ~130 | Dashboard |
| `InsightsView.tsx` | ~90 | Analytics |
| `ActivityView.tsx` | ~100 | Transaction list |
| `ProfileView.tsx` | ~95 | Settings |
| `OnboardingView.tsx` | ~95 | 3-step wizard |
| All other components | 50-100 each | Specialized UI pieces |
