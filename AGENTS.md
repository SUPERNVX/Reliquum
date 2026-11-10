# AGENTS.md — Reliquum

> Practical, code-derived guide for AI agents working in this repository.
> **Last verified against the tree:** 2026-11-08.
> If a document conflicts with this file, the code wins — then update this file.

## 1. What Reliquum is

A local-first Android personal-finance app. It passively captures **Samsung Wallet / Samsung Pay** payment notifications, parses merchant + amount, atomically deducts the amount from a local balance, stores everything in Room, and pushes updates to a React UI running inside a fullscreen WebView.

- No accounts, no backend, no network calls, no INTERNET permission, no analytics.
- Everything is on-device: Room (Android) + `localStorage` (UI preferences/custom categories).
- Hybrid architecture: **Kotlin owns data/business logic**, **React owns all UI**.
- The UI is a hand-crafted "phone inside the browser" design on desktop and full-bleed on phones. Do not replace it with a generic mobile layout.

### Quick facts

| Item | Value |
|---|---|
| Android package / applicationId | `com.reliquum.app` |
| compileSdk / targetSdk / minSdk | 37 / 36 / 24 |
| AGP / Gradle / KSP | 9.5.1 / 9.9.0 / 2.3.13 |
| Kotlin | 2.2.10 via AGP **built-in Kotlin** (no `kotlin-android` plugin) |
| JDK for Gradle | 17+ (JDK 21 no ambiente atual) |
| Room DB name / version | `reliquum_database` / 5 |
| UI stack | React 19.3, Vite 8.3, Tailwind CSS 4.3, TypeScript 6.0, `lucide-react` 1.70 |
| Lint/typecheck | `oxlint` + `tsc -b --noEmit` (no ESLint/Prettier) |
| Test stack | JUnit4 + MockK + Turbine + Kotest Property; Room instrumentation tests |
| Device used for manual testing | Samsung Galaxy S24 (`SM-S921B`), Android 16, ADB over TLS |
| Generated UI asset | `app/src/main/assets/react-ui/index.html` (~2.4 MB, **never edit by hand**) |

---

## 2. Architecture at a glance

```
Samsung Wallet notification
        │  package = com.samsung.android.spay
        ▼
PaymentNotificationListener (NotificationListenerService)
   ├─ package filter + 5s dedup
   ├─ prefers EXTRA_BIG_TEXT, falls back to EXTRA_TEXT
   ├─ NotificationUtils.extractMerchantFromText()  → "CRMH FOOD SERVICES"
   └─ RegexTransactionParser.parse(merchant, message)
            │ ParseOutcome.Success(ParseResult)
            ▼
BalanceManagerImpl.deductTransaction()
   └─ Room withTransaction { balance -= amount; INSERT transaction }
            │ StateFlow / Flow
            ▼
BridgeCache (in-memory snapshot, instant JS reads)
            │ AppContainer.onNewTransaction (Runnable)
            ▼
MainActivity.evaluateJavascript("window.__reliquumOnNewTransaction?.()")
            │
            ▼
React App.tsx → useStore.loadFromBridge() → window.ReliquumBridge.getBalance/getTransactions
```

User-initiated writes (add, edit, delete, change category, import) go the other way:

```
React UI → bridge.ts wrapper → window.ReliquumBridge.<method>()
        → ReactBridge (@JavascriptInterface) → repositories/BalanceManager → Room
        → bridgeCache.refresh() → store reloads
```

### Why this shape

- `PaymentNotificationListener` may be restarted by Android without the Activity. `ReliquumApp` (Application) initializes `AppContainer` (parser + balance manager) before any service runs.
- `BridgeCache` avoids `runBlocking` reads on the JS thread. Writes are still `runBlocking(Dispatchers.IO)` with `withTimeout(5_000ms)`.
- Room `withTransaction` keeps balance and transaction history consistent.

---

## 3. Repository map

```
Reliquum/
├── AGENTS.md                     # this file — agent source of truth
├── README.md                     # public overview (mostly accurate)
├── FUTURE_PHASES.md              # completed notification hardening phases
├── PROJECT_STATE.md              # HISTORICAL/OUTDATED (mentions Compose/MVVM; do not trust)
├── tasks.md                      # original implementation plan (historical)
├── ISSUES.md                     # bug/technical-debt log (historical but useful)
├── design.md / react-ui/DESIGN.md# visual design notes/tokens
├── app/                          # Android module
│   └── src/main/
│       ├── AndroidManifest.xml
│       ├── assets/react-ui/index.html   # GENERATED — do not edit
│       └── java/com/reliquum/app/
│           ├── ReliquumApp.kt           # Application; initializes AppContainer
│           ├── MainActivity.kt          # WebView host, SAF export, file import picker
│           ├── AppContainer.kt          # volatile globals shared with services
│           ├── data/local/
│           │   ├── AppDatabase.kt       # Room v5 + MIGRATION_4_5
│           │   ├── entity/{Transaction,BalanceEntity}.kt
│           │   └── dao/{TransactionDao,BalanceDao}.kt
│           ├── data/repository/
│           │   ├── TransactionRepository.kt
│           │   └── BalanceRepository.kt # withTransaction wrapper
│           ├── domain/model/            # ParseResult, ParseOutcome, ParseError
│           ├── domain/parser/           # TransactionParser + RegexTransactionParser
│           ├── domain/manager/          # BalanceManager + BalanceManagerImpl
│           ├── service/
│           │   ├── PaymentNotificationListener.kt
│           │   ├── NotificationUtils.kt
│           │   ├── MonitoringForegroundService.kt
│           │   ├── ServiceController.kt
│           │   └── BridgeCache.kt
│           └── webview/ReactBridge.kt   # all @JavascriptInterface methods
├── app/src/test/java/...        # JVM unit tests (~140)
├── app/src/androidTest/java/... # Room DAO instrumentation tests
├── react-ui/
│   ├── package.json
│   ├── vite.config.ts           # base './', react + tailwind plugins
│   ├── copy-to-android.js       # inlines JS/CSS/fonts into one HTML
│   ├── tsconfig.app.json        # strict/erasable/verbatim settings
│   ├── public/fonts/*.ttf       # Fraunces + Inter, base64-inlined at build
│   └── src/
│       ├── App.tsx              # layout, view switch, overlays, push hook
│       ├── main.tsx             # createRoot (no StrictMode, intentional)
│       ├── index.css            # all design tokens + component CSS
│       ├── pages/               # HomeView, InsightsView, ActivityView, ProfileView, OnboardingView
│       ├── components/
│       │   ├── layout/          # StatusBar, AppBar, TabBar
│       │   ├── icons/           # SVGSprite (legacy `i-*` icons)
│       │   └── ui/              # BottomSheet, TransactionDetail, charts, modals, CatIcon...
│       ├── hooks/
│       │   ├── bridge.ts        # typed wrappers + Window.ReliquumBridge declaration
│       │   ├── useStore.ts      # single global store (state + actions)
│       │   ├── useLongPress.ts  # 500ms hold, 12px tolerance, swallow click
│       │   └── useReveal.ts
│       ├── utils/               # formatters.ts, export.ts
│       ├── data/constants.ts    # CATS, EXP_CATS, INC_CATS, RATES, PALETTE, SYM
│       └── types/index.ts       # Transaction, CategoryConfig, CurrencyCode...
└── notif-reader/                # separate Gradle project: notification inspector
```

Notes:

- `notif-reader/` is **not** included in root `settings.gradle.kts`; it is a standalone diagnostic app.
- `app/src/main/assets/react-ui/index.html` is generated. Always run `npm run deploy` after UI changes.
- `react-ui/dist/` and `node_modules/` are gitignored.
- `local.properties` (gitignored) must contain `sdk.dir`.

---

## 4. Build, deploy, install

### Frontend (`react-ui/`)

```bash
cd react-ui
npm install
npm run dev              # Vite dev server; no Android bridge (browser fallback)
npm run lint             # oxlint (zero config)
npx tsc -b --noEmit      # typecheck only
npm run build            # tsc -b && vite build -> dist/ (does NOT inline into Android)
npm run deploy           # vite build + copy-to-android.js -> generated index.html
npm run deploy-fast      # npx vite build + inline (skips typecheck, faster loop)
npm run preview
```

**Required sequence for UI changes:** `npm run lint` → `npx tsc -b --noEmit` → `npm run deploy` → install APK. Running only `build` does not update the Android asset.

`copy-to-android.js`:

- reads the single hashed JS + CSS from `dist/assets/`
- replaces `dvh` with `vh` (Android WebView has no dynamic viewport)
- base64-inlines every TTF from `dist/fonts/`
- escapes `</script` in the JS bundle
- emits one self-contained `index.html` with a theme-boot script

### Android (project root)

```bash
bash gradlew :app:assembleDebug
bash gradlew installDebug
bash gradlew :app:assembleRelease
bash gradlew clean
```

Windows/PowerShell (the environment this repo is usually developed in):

```powershell
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
.\gradlew.bat installDebug
```

If Gradle cannot find Java, point `JAVA_HOME` at a JDK **17 or newer** (AGP 9.5 requires JDK 17+; this repo builds with the Android Studio JBR 21).

### Toolchain notes (AGP 9)

- The project uses AGP's **built-in Kotlin**: `org.jetbrains.kotlin.android` must **not** be applied. Kotlin compiler options live in the top-level `kotlin { compilerOptions { … } }` block.
- AGP 9.5.1 pins Kotlin **2.2.10**. To use a newer compiler, add the KGP classpath override to the root build file (documented AGP recipe):
  ```kotlin
  buildscript {
      dependencies { classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:2.4.21") }
  }
  ```
- KSP is versioned independently (`com.google.devtools.ksp` 2.3.13) and supports built-in Kotlin.
- `compileSdk = 37`, `targetSdk = 36`. Predictive back is on by default for targetSdk 36; the app does not intercept back.

Device helpers:

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb devices
& $adb shell am start -n com.reliquum.app/.MainActivity
& $adb install -r app\build\outputs\apk\debug\app-debug.apk
```

`MainActivity` uses `loadDataWithBaseURL("http://localhost/", html, ...)` and a plain `WebView` with JS + DOM storage enabled. The `androidx.webkit` dependency exists, but the current host does **not** use `WebViewAssetLoader`.

---

## 5. Tests

### JVM unit tests

```bash
bash gradlew :app:testDebugUnitTest
bash gradlew :app:testDebugUnitTest --rerun-tasks          # force re-run (Gradle caches results)
bash gradlew test                                          # all modules
```

Filter examples:

```bash
bash gradlew :app:testDebugUnitTest --tests "*.RegexTransactionParserTest"
bash gradlew :app:testDebugUnitTest --tests "*.BalanceManagerTest"
bash gradlew :app:testDebugUnitTest --tests "*.BridgeCacheTest"
bash gradlew :app:testDebugUnitTest --tests "*.ReactBridgeTest"
bash gradlew :app:testDebugUnitTest --tests "*.NotificationUtilsTest"
bash gradlew :app:testDebugUnitTest --tests "*RegexTransactionParserTest.reject Pix*"
```

Key files:

- `domain/parser/RegexTransactionParserTest.kt` (30 tests)
- `domain/parser/TransactionParserPropertyTest.kt` (Kotest properties)
- `domain/manager/BalanceManagerTest.kt`, `...PropertyTest.kt`, `...ConcurrencyTest.kt`, `...ResetAllTest.kt`
- `service/BridgeCacheTest.kt`, `service/NotificationUtilsTest.kt`, `service/PaymentNotificationListenerTest.kt`
- `webview/ReactBridgeTest.kt` (32 tests, incl. `updateTransaction` delta cases)

As of the last full run the suite has ~140 JVM tests. `unitTests.isReturnDefaultValues = true`; `org.json:json` is a test dependency so `JSONObject` behaves for real on the JVM.

**Known flake:** four `ReactBridgeTest.getBalance*` tests can fail intermittently in full runs. They have also failed on a clean commit and passed on re-run; re-run before assuming a regression. They are unrelated to parser/UI changes.

### Instrumentation tests (Room DAOs)

```bash
bash gradlew :app:connectedDebugAndroidTest
bash gradlew :app:connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.class=com.reliquum.app.data.local.TransactionDaoTest
```

### Frontend

No test runner. Verification is `npm run lint`, `npx tsc -b --noEmit`, `npm run deploy`, plus manual/WebView-DevTools checks on device.

---

## 6. Money model (read before touching amounts)

This is the most bug-prone area of the app.

### Storage

- Room `Transaction.amount` is **always positive** and in the user's **native currency** (BRL for Samsung Wallet in Brazil).
- Direction is the separate `isExpense: Boolean` (`true` = debit, `false` = credit).
- Room `BalanceEntity.amount` is also in native currency.
- `Transaction.resultingBalance` is the native-currency balance after that transaction (snapshot; not currently used for display math).

### React

- `Transaction.amt` is a **signed amount in internal USD**: expenses negative, income positive.
- `androidToReactTx()` divides the Room amount by `RATES[nativeCurrency]`.
- Display uses `fmt(amt, currency, privacy)` / `fmt0(...)` from `utils/formatters.ts`, which multiply by `RATES[currency]`.
- `currency` = user-selectable display currency (Profile).
- `nativeCurrency` is set once at onboarding and is **immutable**; never overwrite it when the user changes display currency.

### Conversion formula

When writing to the backend, convert display-currency amount → native:

```ts
nativeAmount = displayAmount * RATES[nativeCurrency] / RATES[displayCurrency]
```

When reading Room → React:

```ts
amt = roomAmount / RATES[nativeCurrency]  // then sign with isExpense
```

### Rates

`RATES = { USD: 1, EUR: 0.92, BRL: 4.97 }` by default, persisted at `reliquum-rates`, editable in Profile (EUR/BRL per 1 USD). Saving rates calls `window.location.reload()` so module-level `RATES` is rebuilt. Use `getRates()` if you need the freshest values without a reload.

### CSV currency

`toCsv()` writes amounts in the **display currency** (`t.amt * RATES[currency]`), matching the `Amount (<currency>)` header and `parseCsv`, which reads display-currency values. Keep `toCsv`, `parseCsv`, and the import dedup key in sync if this ever changes.

### Rounding

Manual entry/import rounds to 2 decimals with `Math.round(x * 100) / 100`. Keep amounts as `Double`; never switch to `Float`.

---

## 7. Bridge contract (`window.ReliquumBridge`)

`ReactBridge.NAME = "ReliquumBridge"`. Every method is `@JavascriptInterface`. Most return a JSON **string** with a `{ success, error }` envelope. The JS side parses in try/catch and falls back when the bridge is absent (browser dev).

| Kotlin method | JS wrapper | Returns / semantics |
|---|---|---|
| `getBalance()` | `fetchBalance()` | `{success, balance}`; cache-first |
| `getTransactions()` | `fetchTransactions()` | `{success, transactions:[...]}`; cache-first |
| `isMonitoring()` | `checkMonitoring()` | `{monitoring: boolean}` (no `success`) |
| `toggleMonitoring()` | `toggleMonitoring()` | `{success, monitoring}` or `{success:false, error, message}` |
| `isNotificationAccessGranted()` | `checkNotificationPermission()` | `{granted: boolean}` |
| `openNotificationSettings()` | `openNotificationSettings()` | no return; opens system settings |
| `getAppInstallTime()` | `fetchInstallTime()` | `{success, installTime}`; used for reinstall detection |
| `recordTransaction(merchant, amount, category?, timestamp?)` | `recordTransaction()` | expense; atomically deducts + inserts |
| `addIncomeTransaction(merchant, amount, category?, timestamp?)` | `recordIncomeTransaction()` | income; atomically adds + inserts |
| `deleteTransaction(id)` | `deleteTransaction()` | finds by id, reverses balance, deletes |
| `updateTransactionCategory(id, category)` | `updateTransactionCategory()` | updates category only |
| `updateTransaction(id, merchant, amount, timestamp)` | `updateTransaction()` | adjusts balance by `current - signedOld + signedNew` |
| `resetAllData()` | `resetAllDataFromBridge()` | deletes all transactions + resets balance to 0 |
| `exportCsv(csvContent, fileName)` | `requestExportCsv()` | `{success, mode:'picker'}`; actual write in `MainActivity` |

### Contract details

- Blank merchant becomes `"Manual entry"` (expense) or `"Manual income"` (income).
- Invalid/blank amount, id or timestamp returns `{success:false, error}` — never throws to JS.
- `recordTransaction` / `addIncomeTransaction` have **two Kotlin overloads** (with/without timestamp). Both are `@JavascriptInterface`; JS calls the 3- or 4-arg form.
- `updateTransaction` recomputes the global balance from the signed delta and updates `merchant/amount/timestamp` in the same Room transaction. It does **not** simply overwrite `resultingBalance`.
- Transaction lookup falls back to `getByTimestamp(id)` (within ±100 ms) because the UI's optimistic id is `Date.now()` while Room uses autoincrement. Keep that fallback.
- `exportCsv` returns immediately after handing CSV to `MainActivity`; the user then picks a destination via SAF `ActivityResultContracts.CreateDocument("text/csv")`. If the bridge/picker is unavailable, the JS fallback downloads a Blob.
- `deleteTransaction` is a hard delete in the UI's "Revert" action too (product decision).
- Add/remove/edit all call `bridgeCache.refresh()` after writes.

### `BridgeCache`

- `start()` in `MainActivity`; collects balance + transactions Flows.
- `getBalance()` / `getTransactions()` are instant, non-blocking reads.
- `WRITE_TIMEOUT_MS = 5_000`; `runWrite` wraps writes.
- Push updates come from `PaymentNotificationListener` via `AppContainer.onNewTransaction` → `evaluateJavascript`; `BridgeCache` itself does not push.

### Adding a bridge method

1. Add `@JavascriptInterface fun x(...): String` in `ReactBridge.kt`; return `JSONObject` with `success/error`; wrap writes in `runWrite`.
2. Declare it in the `Window.ReliquumBridge` interface in `react-ui/src/hooks/bridge.ts`.
3. Add a typed wrapper that catches parse/missing-bridge errors and returns `null`/`{success:false}`.
4. Add/consume it in `useStore.ts` (keep callbacks referentially stable; refs handle stale closures).
5. Add unit coverage in `ReactBridgeTest.kt` (MockK), and run the full suite.
6. If it changes the DB, update the repository/DAO and the migration story.

---

## 8. Notification pipeline and parser

### Listener

`PaymentNotificationListener`:

- whitelist: `com.samsung.android.spay`, `com.samsung.android.spayfw`
- `DEBUG_BYPASS_PACKAGE_FILTER = false` — package filter is ON. Do not flip it back to `true` in production; it processes every notification on the device.
- reads `EXTRA_TITLE`, `EXTRA_TEXT`, `EXTRA_BIG_TEXT` with `getCharSequence(...).toString()` (Spannable-safe); prefers `bigText` when present.
- dedup key = `title|merchantFromMessage|message`, window 5 s, prune 10 s.
- logs `ALL_NOTIF` for every notification, then `SPAY_NOTIF` only for whitelisted packages.
- `processNotification()` logs `PARSE_OK`, `PARSE_SKIP`, `TRANSACTION_SAVED` / `TRANSACTION_FAILED`.
- on success: `BalanceManagerImpl.deductTransaction()` then `AppContainer.onNewTransaction` on the main thread.
- `onDestroy()` cancels its `SupervisorJob + Dispatchers.IO` scope.

### Real Samsung Wallet format (captured 2026-09-25)

```text
package: com.samsung.android.spay
title:   "Nomad"                                  ← card name
text:    "CRMH FOOD SERVICES USD  3,78"            ← merchant + amount
bigText: same as text
```

The listener extracts the merchant (`"CRMH FOOD SERVICES"`) and passes it as the parser's `title`; the original message is the parser's `message`. The parser's merchant is the title, so **do not "fix" it to read the title as card name**.

### Parser (`RegexTransactionParser`)

- amount regex: `(?:R\$|\$|USD)\s*([\d.,]+)`, case-insensitive.
- accepts `R$ 1.234,56`, `$1,234.56`, `USD  3,78`, `R$123,45`.
- decimal handling: if the captured number contains a comma → remove dots, comma → dot (Brazilian style); otherwise leave as-is.
- rejects before the amount regex:
  - empty title/message → `EmptyFields`
  - Pix/transfer/deposit/income keywords: `recebeu`, `recebido`, `transferencia`, `transferido`, `creditado`, `deposito`, `depositado`, `entrou na sua conta`, `caiu na sua conta`, and `pix` as a whole word
  - promo/coupon/cashback: `cupom`, `desconto`, `promocao`, `promocional`, `economize`, `economia`, `cashback`, `oferta`, `aproveite`, `ganhe`, `ganhou`, `ganhar`, and `off`/`save` as whole words
- `ParseError.NonPurchase` is the expected rejection for these; `InvalidFormat` means no monetary pattern.
- parsing target is <50 ms; DB operations target <50 ms, but these are warnings, not hard limits.

Do not loosen the package filter or the non-purchase keyword lists without unit tests (`RegexTransactionParserTest`, `NotificationUtilsTest`, `PaymentNotificationListenerTest`).

### Foreground service

- `MonitoringForegroundService` uses `FOREGROUND_SERVICE_TYPE_SPECIAL_USE` on API 34+, `START_STICKY`, persistent notification, `reliquum_service/is_running` flag.
- `ReliquumApp.onCreate()` resets `is_running=false` on process start so a dead service does not look alive.
- `ServiceController.isServiceRunning()` reads SharedPreferences, not the live service.

### Testing notifications from adb

```powershell
& $adb shell cmd notification post TAG 'Pix recebido R$ 100,00'
```

This posts as `com.android.shell`, so the whitelist **drops it** (only `ALL_NOTIF` appears). That is expected and is a quick way to prove the filter works. To exercise the parser without a real purchase, use unit tests; to exercise the full pipeline, temporarily flip `DEBUG_BYPASS_PACKAGE_FILTER` in a scratch build and revert it.

---

## 9. Frontend architecture

### Entry and layout

- `main.tsx` renders `<App />` without `StrictMode` (intentional: avoids double bridge loads/animations).
- `App.tsx`:
  - calls `loadFromBridge()` once on mount if bridge is available
  - listens to `visibilitychange` → refreshes permission + data
  - installs `window.__reliquumOnNewTransaction` push hook
  - polls permission every 5 s only while it is **not** granted
  - renders the onboarding gate when `state.userProfile` is null
  - keeps all four views mounted and switches with `.view.is-active` (CSS transitions)
  - renders app-level overlays: `BottomSheet`, `TransactionDetail`, `ExportModal`, `ImportModal`, reset `Modal`, `Toast`, `PermissionBanner`

### Store (`useStore.ts`)

Single hook, no Redux/context. `StoreState` + `StoreActions`. Key state:

- `tx`, `view`, `currency` (display), `nativeCurrency` (immutable), `realBalance`
- `sheetOpen`, `detailTx`, `exportOpen`, `importOpen`, `resetOpen`
- `userCats`, `userProfile`, `theme`, `notificationGranted`, `monitoring`
- draft fields `type`, `amtStr`, `chip`
- `toastMsg`, `newId`

Important actions:

- `openSheet()` resets draft (`expense`, `0`, `food`) and **closes any detail**
- `openDetail(tx)` **closes the add sheet** — overlays are mutually exclusive
- `removeTx` → optimistic remove + `deleteTransaction` bridge + refresh balance
- `updateTx` → display amount → USD + native, updates state and detail, calls `updateTransaction`, reloads
- `addTx` → optimistic insert, bridge write, remove optimistic entry, reload real data. It reads the draft from `draftRef` (never `state.chip`, which is stale inside the stable callback) and defaults the merchant name to the selected category label.
- `importTxs` → dedup + bridge writes + reload
- `addCat` / `updateCat` / `removeCat` → localStorage + state; removal reassigns affected transactions to `other` via the bridge
- `updateTxCat`, `updateTx`
- `resetAllData` → bridge reset + clear localStorage + reset state
- `loadFromBridge` → reads install time (reinstall detection), balance, transactions; merges by id/reference

Keep callbacks stable (`useCallback` + refs). `App.tsx` effects depend on the `actions` object; unstable callbacks cause re-subscriptions/polling resets.

### localStorage keys

| Key | Purpose |
|---|---|
| `reliquum-user-cats` | custom `CategoryConfig` map |
| `reliquum-theme` | `light` / `dark` |
| `reliquum-user-profile` | `{ name, currency }` |
| `reliquum-display-currency` | current display currency |
| `reliquum-native-currency` | immutable native currency |
| `reliquum-install-time` | first install time for reinstall detection |
| `reliquum-rates` | EUR/BRL rates per USD |

`clearAllLocalData()` removes profile, cats, theme, install time, both currencies, and rates. Do not add keys without adding them there.

### Views/features

- **Home**: balance hero, week/month chart, quick pills, recent transactions; privacy toggle hides amounts.
- **Activity**: full transaction list grouped by day, row click → detail; category icon/color; empty state.
- **Insights**: donut of expense totals using custom category colors; monthly envelopes include built-in expense categories + custom expense categories (`kind !== 'income'`); `BudgetBar` currently receives `budget=0`.
- **Profile**: theme, display currency, EUR/BRL rate editor (reloads), export/import, reset, monitoring/permission status. The fake "Notifications" switch and the old "Connected to Android · …" footer were removed — do not re-add them.
- **Onboarding**: name + native currency; completed profile is persisted and gates the app.
- **PermissionBanner**: shown below AppBar when notification access is missing.

### Transaction detail

`TransactionDetail.tsx` renders as a bottom sheet while a transaction is selected:

- drag-to-dismiss: threshold 120px + velocity check; only captures pointer after a real downward drag so inner buttons still click
- pencil toggles inline editing of **Name, date, time, amount**; amount is absolute in display currency
- category chips (`CatChip`): click selects, long-press opens `CategoryEditor` for **custom** categories
- "+ New" chip creates a custom category
- delete/revert uses a confirmation state; hard delete
- `CategoryEditor` is always mounted inside this sheet. **Never add `autoFocus` or focus-on-mount to any input inside it** — that summons the Android keyboard whenever a detail opens and is the root cause of a fixed bug.
- Closed sheets must keep `visibility:hidden`; this prevents partially rendered sheets from flashing during keyboard/viewport resizes.

### Long press

`useLongPress.ts`:

- 500 ms hold, 12 px movement tolerance (finger jitter)
- `navigator.vibrate(15)` when available
- sets `swallowed` so the click that ends the hold is consumed (`consumeSwallow()`), preventing it from hitting a modal scrim and closing the just-opened editor
- desktop right-click opens immediately and suppresses the native context menu

`Modal.tsx` also ignores scrim clicks for 400 ms after opening (`OPEN_GRACE_MS`) for the same reason. Keep both protections.

### Categories and icons

- Built-ins live in `data/constants.ts` (`CATS`, `EXP_CATS`, `INC_CATS`); keys: `food`, `transport`, `shopping`, `bills`, `fun`, `health`, `salary`, `freelance`, `refund`, `other`.
- Custom categories: `{ label, color, icon, kind }`, key = slug of the label (lowercase, spaces → `-`), persisted in localStorage.
- Merge with `{ ...CATS, ...userCats }` everywhere a category is rendered.
- `CatIcon` supports:
  - legacy sprite names (`i-food`, …) via `Icon`/`SVGSprite`
  - Lucide component names (`Car`, `Coffee`, …) via the `LUCIDE` map
  - unknown names fall back to `Coins`
- `CATEGORY_ICONS` has 30 Lucide choices; the picker is a 5-column grid with `max-height:152px` and scroll (~3 rows). Add new icons to both the `LUCIDE` map and `CATEGORY_ICONS`.
- `CategoryEditor` uses `PALETTE` (12 colors), allows delete only for custom categories, and reassigns affected transactions to `other`.

### Export / import

- `ExportModal`: Day / Week / Month / Year / All; preview count; `filterByRange` (ISO week logic in `utils/export.ts`); `toCsv` with RFC4180 quoting; filename `reliquum-statement-<kind>-<value>.csv`.
- Android export: `requestExportCsv` → `ReactBridge.exportCsv` → `MainActivity` SAF `CreateDocument`; after the picker returns, MainActivity writes UTF-8 and toasts.
- Browser fallback: Blob download.
- `ImportModal`: `<input type="file">` → `WebChromeClient.onShowFileChooser` → `GetContent("*/*")` → FileReader → `parseCsv`.
- `parseCsv` accepts the exported header (`Date,Name,Category,Amount...,Note`), RFC4180 quoted cells, BOM, skips malformed rows.
- Import preserves dates at **local 12:00** (`new Date(iso + 'T12:00')`) to avoid timezone day shifts.
- Dedup key: `name | abs(display amount).toFixed(2) | iso`, against existing transactions and within the batch. Duplicates are skipped (user's choice); unknown categories become `other` and are counted.

---

## 10. Visual design and motion rules

- All CSS lives in `react-ui/src/index.css`; Tailwind is imported but the design is driven by hand-written classes and CSS variables.
- Theme tokens on `:root`, dark overrides on `[data-theme="dark"]`: `--bg`, `--surface`, `--surface2`, `--ink`, `--ink-soft`, `--muted`, `--line`, `--accent`, `--green`, `--hero`, category vars `--c-*`, `--shadow`.
- Fonts: **Fraunces** (display/serif) + **Inter** (body), loaded from `public/fonts` and base64-inlined. Do not add Google Fonts/network imports.
- Desktop: `.stage` centers a `.phone` frame (max 408×868) with `.screen`, `.island`, side buttons and background glows/noise. Mobile `@media (max-width:520px)` makes it full-bleed and hides the frame. This is intentional; preserve it.
- Motion tokens: `--ease`, `--spring` (overshoot), `--sheet` (smooth exit). Common patterns: view fade/slide, `.anim` rise-in with `--d` stagger, sheet spring-in, scrim fade, layout thumb spring.
- `@media (prefers-reduced-motion:reduce)` collapses animations/transitions; keep it working when adding motion.
- Sheets: `.sheet` starts translated down + `visibility:hidden`; `.sheet.open` is visible and translated to 0. Closed state uses a delayed `visibility` transition so the exit animation can finish. Do not remove `visibility:hidden` — it also blocks hit-testing and the keyboard-resize flash.
- Modals: `.confirm-card` + `.scrim` (normal) / `.scrim-strong` (blur 7px + 58% dim). App-level modals render at `.screen` level so the blur/dim covers AppBar, views and TabBar.
- Use `color-mix(in srgb, <cat color> 13%, var(--surface))` for icon tints; use `var(--...)` instead of hard-coded colors. Category colors are inline styles because they are user-defined.
- Touch feedback: `transform: scale(.9x)` on `:active`; `touch-action: manipulation`; `-webkit-tap-highlight-color: transparent` globally.
- `dvh` is not reliable inside the Android WebView. `copy-to-android.js` rewrites it to `vh`; if you add `dvh`, remember only the deployed asset is rewritten (dev browser still supports it).

---

## 11. Critical invariants / traps

1. **Never edit `app/src/main/assets/react-ui/index.html`.** It is generated by `npm run deploy`.
2. **Never add `fallbackToDestructiveMigration()`.** Room version 5; `MIGRATION_4_5` is historical/destructive only for the old v4 gap. New schema changes require an explicit non-destructive `Migration(x, y)` and a version bump.
3. **Native vs display currency.** Room is native; React `amt` is signed USD. Convert with `RATES` on every boundary. Never overwrite `nativeCurrency` when changing display currency.
4. **No autoFocus in mounted overlays.** Focus an input only from a direct user tap. This is the keyboard bug.
5. **Overlays are mutually exclusive.** `openSheet` clears `detailTx`; `openDetail` closes the sheet. Preserve this.
6. **Closed sheets/cards need `visibility:hidden`.** Removing it reintroduces flashes during viewport resizes.
7. **Long-press click swallowing is intentional.** Both `useLongPress` and the 400 ms `Modal` grace window exist to keep the just-opened editor open.
8. **`BridgeCache` reads are cache-first.** Do not add polling or duplicate `loadFromBridge` calls; the listener pushes via `__reliquumOnNewTransaction` and `visibilitychange` refreshes on return.
9. **Optimistic IDs differ from Room IDs.** React uses `Date.now()`; Room autoincrements. `getByTimestamp` (±100 ms) is the fallback for edit/delete. Keep timestamps millisecond-precise.
10. **Balance math is atomic.** Use `BalanceManagerImpl.deductTransaction`, repository `executeInTransaction`, and the delta logic in `updateTransaction`. Do not update fields directly and leave the balance stale.
11. **Notification filtering is sensitive.** Package whitelist + non-purchase keywords are product behavior; change only with tests.
12. **No network.** No INTERNET permission, no fetch/analytics/CDN/fonts. Keep the single-file-inline model.
13. **Generated bundle size matters.** The HTML is ~2.4 MB because fonts are base64. Avoid adding large dependencies; check `npm run deploy` output.
14. **`main.tsx` has no StrictMode** on purpose; do not add it without re-testing double loads/animations.
15. **Room `updateFields` is only a DAO primitive.** Only `ReactBridge.updateTransaction` should call it inside a balance transaction.
16. **Delete reverses balance.** `deleteTransaction` adds back expenses and subtracts income before deleting.
17. **CSV import uses local noon.** Do not switch to midnight UTC; it shifts dates for UTC-negative timezones.
18. **`window.location.reload()` after rate save is intentional** so module-level `RATES` refreshes.
19. **`useStore` action stability matters.** `App.tsx` effects depend on `actions`; keep callbacks memoized and use refs for stale state (existing pattern).
20. **`erasableSyntaxOnly`** forbids TypeScript enums, namespaces and parameter properties. Use union types/interfaces and `import type`.

---

## 12. Code style

### Kotlin

- Official Kotlin style, 4-space indent, max ~120 chars, no wildcard imports.
- KDoc in **Portuguese** (existing convention); code identifiers in English.
- Order imports: `android.*`, `androidx.*`, `kotlinx.*`, `org.json`, `com.reliquum.*`.
- Naming: `PascalCase` classes, `camelCase` functions/vars, `SCREAMING_SNAKE` constants (`TAG`, `WRITE_TIMEOUT_MS`), DAOs suffix `Dao`, interfaces without `I` prefix.
- Models: `data class`; parser outcomes: `sealed class ParseOutcome<out T>` with `Success` / `Error`; `ParseError` variants are `data object`.
- Expected failures return `ParseOutcome.Error(...)` or a JSON `{success:false,error}` — never throw across the bridge.
- Writes: `runBlocking(Dispatchers.IO) { withTimeout(...) { ... } }`; DB atomicity via `withTransaction`.
- Use `Flow`/`StateFlow` for reactive data; `suspend` for DB work; `Double` for money, `Long` for timestamps/IDs.

### TypeScript / React

- 2-space indent, single quotes, **semicolons** (the existing code uses them; oxlint does not forbid them).
- `import type` for type-only imports (`verbatimModuleSyntax`).
- Strict: `noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`, `moduleDetection:force`.
- Naming: `PascalCase` components/types, `camelCase` hooks/functions/vars, `SCREAMING_SNAKE` constants and localStorage keys.
- `interface` for object shapes, `type` for unions (`ViewName`, `TransactionType`).
- Bridge calls never throw: `try/catch`, return `null`/`{success:false}`; UI shows `Toast` for user-facing errors.
- State: `useState` + `useCallback` + `useRef` in `useStore`; no Redux/context.
- Components under `components/ui` are presentational; `pages/` compose hooks; `App.tsx` owns layout/overlays/push.
- Do not add ESLint/Prettier/other linters without discussion.

### CSS

- Hand-written classes in `index.css`; reuse existing tokens/patterns before adding new ones.
- Prefer `var(--...)` and `color-mix`; avoid raw hex except in category definitions/palette.
- Keep animation durations/curves on the shared tokens (`--ease`, `--spring`, `--sheet`).
- Respect `prefers-reduced-motion`.

---

## 13. Debugging on the device (WebView + adb)

The app is a WebView, so DOM inspection is the fastest way to verify UI behavior.

1. Use a **debug** build (`installDebug`); `MainActivity` calls `WebView.setWebContentsDebuggingEnabled(true)` only in debug.
2. Launch and find the DevTools socket:

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb shell am start -n com.reliquum.app/.MainActivity
& $adb shell cat /proc/net/unix | Select-String webview_devtools_remote
```

3. Forward a local port:

```powershell
& $adb forward tcp:9226 localabstract:webview_devtools_remote_<pid>
(Invoke-WebRequest -Uri 'http://127.0.0.1:9226/json' -UseBasicParsing).Content
```

The target's `url` is `about:blank` (because the HTML is loaded with `loadDataWithBaseURL`), but `title` is `Reliquum` and `webSocketDebuggerUrl` works. Do not filter targets by `http` URL — filter by title/type.

4. Evaluate JS via CDP `Runtime.evaluate` on the page WebSocket. Useful probes:

```js
JSON.stringify({
  active: document.activeElement?.tagName,
  sheets: [...document.querySelectorAll('.sheet')].map(s => s.classList.contains('open')),
  cards: [...document.querySelectorAll('.confirm-card')].map(c => c.classList.contains('open')),
})
```

```js
document.querySelectorAll('.tx-row')          // rows
document.querySelectorAll('.cat-chip')        // category chips
document.querySelectorAll('.confirm-title')   // modal titles
```

5. Keyboard check:

```powershell
& $adb shell dumpsys input_method | Select-String mInputShown
```

Expected after opening a transaction detail: `mInputShown=false` and `document.activeElement === BODY`. If an input is focused on mount, look for `autoFocus` or `.focus()` in mounted overlays.

6. Logs:

```powershell
& $adb logcat -c
& $adb logcat -s PaymentNotificationListener RegexTransactionParser ReactBridge BridgeCache Reliquum-JS
```

Useful events: `ALL_NOTIF`, `SPAY_NOTIF`, `PARSE_OK`, `PARSE_SKIP`, `TRANSACTION_SAVED`, `TRANSACTION_FAILED`. Android JS console messages are logged under `Reliquum-JS`.

7. Simulating taps: `adb shell input tap X Y` and `input swipe` work; note that a long `input swipe X Y X Y 700` is treated as a scroll gesture on some WebViews and may not produce a long-press. Prefer real finger testing for long-press; synthetic `PointerEvent`/CDP touch may not be delivered to the WebView. `input tap` on a chip is sufficient to verify selection; hold behavior needs a real press.

8. Reload/restart:

```powershell
& $adb shell am force-stop com.reliquum.app
& $adb shell am start -n com.reliquum.app/.MainActivity
```

### Common symptoms → likely cause

| Symptom | Check |
|---|---|
| Keyboard opens with detail | `autoFocus`/`.focus()` in `CategoryEditor` or another always-mounted input |
| Add sheet flashes behind detail | closed `.sheet` missing `visibility:hidden`, or both flags true in store |
| Long-press editor closes immediately | click not swallowed / `Modal` grace missing / scrim click handler |
| New transaction not appearing | `PaymentNotificationListener` filter (log only `ALL_NOTIF`), dedup, parser `PARSE_SKIP`, or push hook deleted |
| Wrong amount/currency | native vs display conversion, `RATES`, or CSV import/export currency |
| App shows 0/empty after update | reinstall detection (`firstInstallTime` vs `reliquum-install-time`) or Room migration crash |
| WebView blank/white | check `Reliquum-JS` console errors, asset file exists, `npm run deploy` was run |

---

## 14. Common tasks

### Add a schema field / change Room

1. Edit entity/DAO/domain.
2. Bump `AppDatabase.version`.
3. Add a non-destructive `Migration(old, new)` (`ALTER TABLE ... ADD COLUMN ... DEFAULT ...`, etc.).
4. Add it to `.addMigrations(...)`.
5. Update `ReactBridge.transactionToJson` / JS `AndroidTransaction` if exposed.
6. Add DAO instrumentation coverage; verify an existing DB survives upgrade (no data wipe).

### Add a custom category icon

1. Import the Lucide icon in `CatIcon.tsx`.
2. Add it to the `LUCIDE` map.
3. Add its string name to `CATEGORY_ICONS` (picker).
4. Run `npm run deploy`; verify the picker (3 rows + scroll) and rows/chips/insights.

### Add a new modal/sheet

1. Reuse `Modal` (centered) or the `.sheet` pattern (bottom).
2. Keep it mounted in `App.tsx` (animation) but closed with `visibility:hidden`.
3. Add open/close state to `useStore`; make it mutually exclusive with sheet/detail if appropriate.
4. No `autoFocus`; no input focus on mount.
5. If it shows blur/dim over everything, render it at `.screen` level with `scrim-strong`.
6. Verify Escape/backdrop close and the 400 ms long-press grace.

### Change export/import CSV

1. `utils/export.ts` is the single source of truth for parsing/filtering/formatting; keep `toCsv` and `parseCsv` compatible.
2. Header detection is prefix-based/lowercase; keep `Date`, `Name`, `Category`, `Amount`, `Note`.
3. Keep quoting RFC4180 (double `"` inside quoted cells).
4. Update the dedup triple in both `ImportModal` preview and `useStore.importTxs`.
5. Test with quoted commas, BOM, CRLF, malformed rows, unknown categories.

### Change the parser

1. Add a failing test first in `RegexTransactionParserTest` (real Samsung Wallet samples).
2. Keep `NonPurchase` distinct from `InvalidFormat`.
3. Preserve `USD` support and decimal normalization.
4. Run parser + utils + listener tests.

---

## 15. Documentation map

| File | Status |
|---|---|
| `AGENTS.md` | **Current source of truth** for agents |
| `README.md` | Public overview; mostly current (mentions "125+ tests" and old simulator wording — treat numbers as approximate) |
| `FUTURE_PHASES.md` | Current for notification phases A/B/C/D (all done) |
| `PROJECT_STATE.md` | **Outdated** — describes Compose/MVVM and old architecture; do not use for implementation |
| `tasks.md` | Original implementation plan; historical |
| `ISSUES.md` | Historical bug log; useful context but not exhaustive |
| `design.md`, `react-ui/DESIGN.md` | Visual tokens/design notes (colors, type, motion) |

Update `AGENTS.md` when architecture, bridge methods, DB schema, or critical invariants change.

---

## 16. Agent workflow

1. **Read first:** this file + the files you will touch. Check `git status`; the tree may contain user work in progress.
2. **Do not overwrite uncommitted user changes.** Investigate before deleting/rewriting files.
3. **Make focused changes** consistent with surrounding code; prefer existing components/tokens over new abstractions.
4. **Verify:**
   - Kotlin: `bash gradlew :app:testDebugUnitTest` (add tests when behavior changes)
   - UI: `npm run lint` + `npx tsc -b --noEmit` + `npm run deploy`
   - Device: install and exercise the changed flow (see §13)
5. **Do not commit, push, or force-push** unless explicitly asked. Never force-push `main`.
6. **No secrets** in files, no network calls, no analytics.
7. **Sensitive areas:** notification filtering/parsing, Room migrations, currency conversion, bridge contract, and overlay focus/visibility. Change these with tests and manual device verification.
8. **When in doubt about the current state,** inspect code rather than `PROJECT_STATE.md`/`README.md`.
