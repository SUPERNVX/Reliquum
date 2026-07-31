# Reliquum — Issue Tracker

Tracking all known bugs, improvements, and technical debt.
Last updated: 2026-07-25 (S11)

---

## ✅ Fixed

| # | Category | Description | Session |
|---|----------|-------------|---------|
| F1 | Frontend | Balance currency conversion (realBalance used directly, mock × RATES) | S1 |
| F2 | Frontend | removeTx full sync (DAO → Repository → Bridge → TS → useStore) | S1 |
| F3 | Frontend | updateTxCat full sync with Room migration (category column) | S1 |
| F4 | Frontend | Currency defaults (restore from profile, consistent BRL defaults) | S1 |
| F5 | Frontend | Reset button added to ProfileView (with confirmation dialog) | S1 |
| F6 | Frontend | Dead code WEEK_DATA, MONTH_DATA removed from mockData.ts | S1 |
| F7 | Backend | Dead code MainViewModel.kt deleted | S1 |
| F8 | Backend | All lint warnings fixed (unused imports/variables) | S1 |
| F9 | Build | App icon generated (mipmap PNGs + adaptive icon XML) | S1 |
| F10 | Build | App name "Smart Ledger" → "Reliquum" in strings.xml + Service | S1 |
| F11 | Frontend | Reset navigation — replaced window.location.reload() with state reset | S1 |
| F12 | Frontend | Balance bugs — double conversion, inverted sign, refresh after add/remove | S1 |
| F13 | Frontend | Full-stack resetAllData bridge method (clears Room DB + localStorage) | S2 |
| F14 | Frontend | All transaction amounts use fmt() — TransactionRow, TransactionItem, TransactionDetail, BudgetBar | S2 |
| F15 | Frontend | All localStorage keys renamed from tally-* to reliquum-* | S1 |
| F16 | Frontend | TransactionItem crash fix — added fallback CATS.other for user categories | S3 |
| F17 | Frontend | OnboardingView dots fix — always show 3 dots matching actual steps | S3 |
| F18 | Backend | addIncomeTransaction() made atomic — wrapped in Room transaction | S3 |
| F19 | Backend | deleteTransaction() made atomic + reliable — added isExpense field, simplified reversal | S3 |
| F20 | Backend | Database migration v2→v3 — added isExpense column to transactions table | S3 |
| F21 | Backend | Notification deduplication — hash-based cache prevents double deduction from reposted notifications | S4 |
| F22 | Backend | Persistent isRunning flag — SharedPreferences survives process death, UI stays in sync | S4 |
| F23 | Backend | AppContainer singleton — PaymentNotificationListener dependencies survive service restart | S4 |
| F24 | Backend | ProGuard rules — keep ReactBridge + JavascriptInterface for release builds | S4 |
| F25 | Build | Removed unused RECEIVE_BOOT_COMPLETED permission from manifest | S4 |
| F26 | Backend | TransactionRepository doc comment updated to reflect CRUD capabilities | S4 |
| F27 | Frontend | Removed all mock data — app starts clean at R$ 0.00 with no transactions | S5 |
| F28 | Frontend | Removed hardcoded 8426.90 base balance from balance() | S5 |
| F29 | Frontend | Cleaned dead code: LIMIT, VAULT, JUNE, ACCTS, MONTH_LABELS, MONTH_INCOME, MONTH_SPENT, allCats(), INIT_TX, BUDGETS | S5 |
| F30 | Frontend | Dynamic month name in HomeView Income/Spent pills (H1) | S6 |
| F31 | Frontend | Dynamic CSV export — currency header, filename, button label (H2-H4) | S6 |
| F32 | Frontend | Version string updated to v2.5 (H5) | S6 |
| F33 | Frontend | Fixed $ flash on first render — use SYM[state.currency] in JSX (H6) | S6 |
| F34 | Frontend | User categories integration — TransactionItem, TransactionRow, BottomSheet, InsightsView (U1-U4) | S6 |
| F35 | Frontend | Removed unused pushBalance from bridge.ts (D11) | S6 |
| F36 | Frontend | Removed unused catTotals from formatters.ts (D12) | S6 |
| F37 | Frontend | Removed dead state/actions: bio, frozen, replayAnims, onboardingStep, toggleBio, toggleFreeze, setOnboardingStep, updateCat (D1-D4, D7-D10) | S7 |
| F38 | Frontend | Removed unused SVG icons: i-snow, i-finger, i-contactless (D17) | S7 |
| F39 | Frontend | Locale-aware number formatting — CURRENCY_LOCALE mapping, fmt/fmt0, BottomSheet, HomeView (H7) | S7 |
| F40 | Frontend | BUDGETS removed — no longer hardcoded (H8 resolved) | S5 |
| F41 | Backend | Foreground Service crash fix — added ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE to startForeground() for API 34+ | S8 |
| F42 | Backend | Notification parsing fix — merchant extracted from text (not title), filter Samsung Wallet points notifications, SpannableString safety via getCharSequence(), prefer bigText | S8 |
| F43 | Backend | BridgeCache — in-memory cache via Room Flow collectors for instant reads, withTimeout(5000L) safety net for all write operations | S8 |
| F44 | Backend | Float→Double migration — all monetary values use Double for full precision (fixes R$ 99,9999 bug), DB bumped to v4 with destructive migration, old migrations removed | S8 |
| F45 | Build | Removed all Compose dependencies, `compose = true`, `composeOptions` block — ~500KB+ bloat eliminated (R1-R3) | S9 |
| F46 | Build | Database migration framework — `fallbackToDestructiveMigration()` replaced with explicit MIGRATION_4_5, version bumped to 5 (R4) | S9 |
| F47 | Frontend | Removed StrictMode wrapper — eliminates double render of `loadFromBridge()` in dev (R9) | S9 |
| F48 | Frontend | Fixed data-theme flash — `copy-to-android.js` now defaults to `dark` (R8) | S9 |
| F49 | Frontend | Removed unused `location` and `card` fields from Transaction type (R10) | S9 |
| F50 | Docs | Updated both ARCHITECTURE.md files — schema diagram, sync tables, state/actions, localStorage keys, removed mock data references (R6-R7) | S9 |
| F51 | Build | Fixed 71 Float→Double compilation errors in androidTest files — BalanceDaoTest.kt and TransactionDaoTest.kt still had Float literals after S8 migration | S9 |
| F52 | Build | Fixed white screen crash on physical device — added fallbackToDestructiveMigration() for DB v1-v3 → v5 gap | S10 |
| F53 | Frontend | Fixed double currency conversion bug — androidToReactTx now converts BRL→USD using RATES[currency] (R$150 → R$745.50 fixed) | S11 |
| F54 | Backend | Fixed balance update timing — added bridgeCache.forceRefresh() after all write operations in ReactBridge | S11 |
| F55 | Frontend | Added refund/reversal button ("Reverter") to TransactionDetail with confirmation step | S11 |
| F56 | Frontend | Enlarged drag handle touch area — min-height 36px → 56px for better usability | S11 |
| F57 | Frontend | Currency rate system — exchange rates now configurable via ProfileView with localStorage persistence | S11 |
| F58 | Build | Regenerated app icon from SVG — proper PNG mipmaps (mdpi→xxxhdpi) + adaptive icon foreground | S11 |

---

## 🔴 Critical Bugs (Pending)

**All resolved as of S3.**

---

## 🟠 Backend — Reliability

**All resolved as of S8.**

---

## 🟡 Frontend — Hardcoded Values

**All resolved as of S9.**

---

## 🟡 Frontend — User Categories Integration

**All resolved as of S6.**

---

## 🔵 Dead Code Cleanup

**All resolved as of S9.**

---

## 🔵 Build / Release Prep (Pending)

| # | Category | Description |
|---|----------|-------------|
| R1 | Build | ~~All Compose dependencies unused (~500KB+ bloat)~~ **RESOLVED S9** — removed all Compose deps |
| R2 | Build | ~~`compose = true` in `buildFeatures` unnecessary~~ **RESOLVED S9** — removed |
| R3 | Build | ~~`composeOptions` block unnecessary~~ **RESOLVED S9** — removed |
| R4 | Build | ~~`fallbackToDestructiveMigration()` silently wipes DB~~ **RESOLVED S9** — explicit MIGRATION_4_5, version bumped to 5 |
| R5 | Build | ~~`exportSchema = true` but no schema directory exists~~ **RESOLVED S8** — changed to `exportSchema = false` |
| R6 | Docs | ~~ARCHITECTURE.md schema diagram outdated~~ **RESOLVED S9** — updated Double, category, isExpense, sync tables |
| R7 | Docs | ~~ARCHITECTURE.md "Problemas Atuais" section outdated~~ **RESOLVED S9** — updated all sections |
| R8 | Frontend | ~~`data-theme="dark"` hardcoded in `copy-to-android.js`~~ **RESOLVED S9** — changed to match first-launch default |
| R9 | Frontend | ~~`StrictMode` double-renders effects in dev~~ **RESOLVED S9** — removed StrictMode wrapper |
| R10 | Frontend | ~~Transaction type has `location` and `card` fields defined but never displayed~~ **RESOLVED S9** — removed unused fields |
