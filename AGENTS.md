# AGENTS.md - Reliquum

Hybrid app: Kotlin Android backend (Room + NotificationListenerService) + React 19 frontend (Vite + Tailwind v4) rendered in a fullscreen WebView via single-file inline HTML (`loadDataWithBaseURL`). All data stays on-device.

## Build / Run

### Prerequisites
- JDK 17 (`compileSdk 34`, `minSdk 24`, `targetSdk 34`, AGP 8.13.2, Kotlin 1.9.22, KSP 1.9.22-1.0.17)
- Node 20+ (React 19, Vite 8, TypeScript ~6.0.2)
- `local.properties` with `sdk.dir` set; `JAVA_HOME` must point to JDK 17 for Gradle

### Frontend (`react-ui/`)
```bash
npm install
npm run dev              # Vite dev server (browser fallback, bridge unavailable)
npm run build            # tsc -b && vite build -> dist/
npm run deploy           # vite build + node copy-to-android.js (inlines JS/CSS/fonts -> app/src/main/assets/react-ui/index.html)
npm run deploy-fast      # same but npx vite build (no typecheck, faster iteration)
npm run preview          # preview dist/
npm run lint             # oxlint (no eslint/prettier, zero-config)
npx tsc -b --noEmit      # typecheck only (tsconfig.app.json: erasableSyntaxOnly, verbatimModuleSyntax)
```

`copy-to-android.js` inlines hashed JS/CSS from `dist/assets/`, base64-encodes TTF fonts, replaces `dvh`->`vh`, escapes `</script`, emits single `index.html`. Always run `npm run deploy` before `installDebug` if UI changed.

### Android (project root)
```bash
bash gradlew :app:assembleDebug
bash gradlew installDebug                            # requires device/emulator; JAVA_HOME="path/to/jdk17"
bash gradlew :app:assembleRelease
bash gradlew clean
```

## Lint / Format / Typecheck

- **Kotlin**: official style (`kotlin.code.style=official` in `gradle.properties`, `.idea/codeStyles/Project.xml` -> `KOTLIN_OFFICIAL` + `kotlin` `CODE_STYLE_DEFAULTS`). No ktlint/detekt config in repo; follow IntelliJ default formatting. XML has forced rearrangement (see `.idea/codeStyles/Project.xml`: `xmlns:android` first, then `xmlns:*` BY_NAME, `android:id`, `android:name`, `style`, etc., continuation indent 4). `nonTransitiveRClass=true`, `useSupportLibrary=true` for vectors.
- **TypeScript/React**: `oxlint` (config-less, `npm run lint` in `react-ui`, zero `.oxlintrc`). `tsc -b` is the typechecker (`noUnusedLocals`, `noUnusedParameters`, `erasableSyntaxOnly`, `verbatimModuleSyntax`, `noEmit:true`, `jsx:react-jsx`, `target:es2023`, `allowImportingTsExtensions`, `moduleDetection:force`). Fix `oxlint` + `tsc` errors before commit. No `eslint`/`prettier` in repo.
- **CSS**: Tailwind v4 via `@import "tailwindcss"` + `@theme` in `react-ui/src/index.css`. CSS vars for theming (`--bg`, `--surface`, `--ink`, `--accent`, `--c-food` etc.) with `[data-theme="dark"]` overrides. No separate CSS linter.
- **General**: Do not add new linters without discussion. Run `npx tsc -b --noEmit` (react-ui) and `bash gradlew :app:testDebugUnitTest` before submitting.

## Tests

### Kotlin JVM Unit Tests (125+ tests, MockK + JUnit4 + Turbine + Kotest Property)
```bash
bash gradlew test                                         # all modules
bash gradlew :app:testDebugUnitTest                       # app module only
bash gradlew :app:testDebugUnitTest --tests "com.reliquum.app.domain.parser.RegexTransactionParserTest"
bash gradlew :app:testDebugUnitTest --tests "*.RegexTransactionParserTest.parse valid notification with R*"
bash gradlew :app:testDebugUnitTest --tests "*.BalanceManagerTest"
bash gradlew :app:testDebugUnitTest --tests "*.BridgeCacheTest"
bash gradlew :app:testDebugUnitTest --tests "*.ReactBridgeTest"
bash gradlew :app:testDebugUnitTest --tests "*.NotificationUtilsTest"
# Single test method (backtick names require wildcard or exact):
bash gradlew :app:testDebugUnitTest --tests "*RegexTransactionParserTest.reject Pix*"
```

Key test files: `app/src/test/java/com/reliquum/app/domain/parser/RegexTransactionParserTest.kt`, `*PropertyTest.kt` (Kotest), `domain/manager/BalanceManager*Test.kt`, `service/BridgeCacheTest.kt`, `webview/ReactBridgeTest.kt`. `unitTests.isReturnDefaultValues=true`; `org.json:json` provides real JSONObject on JVM.

Example single-test invocations (Windows `bash` required):
```bash
bash gradlew :app:testDebugUnitTest --tests "*.RegexTransactionParserTest.parse valid*"
bash gradlew :app:testDebugUnitTest --tests "*.BalanceManagerTest.deduct*"
bash gradlew :app:testDebugUnitTest --tests "*.BridgeCacheTest*"
# Kotest property tests:
bash gradlew :app:testDebugUnitTest --tests "*.TransactionParserPropertyTest*"
bash gradlew :app:testDebugUnitTest --tests "*.BalanceManagerPropertyTest*"
```

### Android Instrumentation Tests
```bash
bash gradlew :app:connectedDebugAndroidTest
bash gradlew :app:connectedDebugAndroidTest -Pandroid.testInstrumentationRunnerArguments.class=com.reliquum.app.data.local.TransactionDaoTest
```

### Frontend
No test runner configured. Manual verification via `npm run dev` + `npm run build`.

## Project Structure

```
app/src/main/java/com/reliquum/app/
  data/local/{entity,dao}  # Room entities/DAOs (Transaction, BalanceEntity)
  data/repository/         # BalanceRepository, TransactionRepository
  domain/{model,parser,manager} # ParseResult/ParseError/ParseOutcome, RegexTransactionParser, BalanceManager
  service/                 # PaymentNotificationListener, MonitoringForegroundService, BridgeCache, ServiceController
  webview/ReactBridge.kt   # @JavascriptInterface bridge (NAME="ReliquumBridge")
react-ui/src/
  components/{layout,ui,icons} # AppBar, TabBar, BottomSheet, charts
  pages/                   # HomeView, InsightsView, ActivityView, ProfileView, OnboardingView
  hooks/{useStore.ts,bridge.ts} # global store + bridge wrappers
  utils/formatters.ts      # fmt, balance, chart aggregations
  types/index.ts           # ViewName, Transaction, CurrencyCode, CategoryConfig
  data/mockData.ts         # EXP_CATS, INC_CATS, RATES, SYM
notif-reader/              # standalone notification inspector (saves to JSON)
```

- `app/src/main/assets/react-ui/index.html` is *generated* — do not edit manually; run `npm run deploy`.
- `react-ui/public/fonts/*.ttf` base64-inlined at build; `react-ui/src/index.css` holds theme vars.
- `local.properties` (gitignored) required for Gradle SDK path.
- `app/build.gradle.kts`: `testOptions.unitTests.isReturnDefaultValues=true`, `compileOptions` + `kotlinOptions` target Java 17, `buildFeatures.buildConfig=true`.
- `settings.gradle.kts`: single module `include(":app")`, `FAIL_ON_PROJECT_REPOS` mode.
- `react-ui/dist/` is build output (gitignored via `dist/`); never commit.

## Code Style Guidelines

### Kotlin
- **Formatting**: Official Kotlin style, 4-space indent, `nonTransitiveRClass=true`. Keep KDoc in Portuguese (existing convention). Max line ~120.
- **Imports**: Order: `android.*`, `androidx.*`, `kotlinx.*`, `org.json`, `com.reliquum.*`. No wildcards. KSP for Room (`ksp` not `kapt`).
- **Naming**: `PascalCase` classes/objects (`RegexTransactionParser`), `camelCase` functions/vars (`deductTransaction`, `bridgeCache`), `SCREAMING_SNAKE` for `const val` (`TAG`, `WRITE_TIMEOUT_MS`, `MAX_PARSING_TIME_MS`), `lowerCamel` packages. Interfaces without `I` prefix (`BalanceManager` + `BalanceManagerImpl`), DAOs suffix `Dao`.
- **Types**: Prefer `data class` for models, `sealed class ParseOutcome<out T>` with `data class Success<T>(val data:T)` / `data object Error`, `data object` for `ParseError` variants. Use `Flow`/`StateFlow` for reactive streams, `suspend` for DB ops. `Double` for amounts, `Long` for timestamps/IDs, `String` with default `"other"` for category. Nullability explicit (`bridgeCache: BridgeCache? = null`).
- **Error Handling**: Never throw for expected failures; return `ParseOutcome.Error(ParseError.*)` or `JSONObject{success:false,error:...}`. Use `Log.w/e/d(TAG, ...)` for diagnostics. Bridge writes wrapped in `runBlocking(Dispatchers.IO) { withTimeout(WRITE_TIMEOUT_MS) { ... } }` + try/catch returning JSON. Validate blank inputs early (`trim().isEmpty()`).
- **Coroutines/Room**: `SupervisorJob + Dispatchers.IO`, `MutableStateFlow` + `asStateFlow()`, `withTransaction` for atomic balance+insert, `isReturnDefaultValues=true` for unit tests.

### TypeScript / React
- **Formatting**: 2-space indent, single quotes, no semicolons enforced by oxlint defaults. Keep `verbatimModuleSyntax` -> always `import type` for types.
- **Imports**: Group: `react`/`external`, then `../types`, `../data/*`, `../hooks/*`, `../components/*`, `./utils`, relative last. Prefer named imports. No default barrel exports except `App.tsx`.
- **Naming**: `PascalCase` components/types (`TransactionDetail`, `CurrencyCode`), `camelCase` hooks/vars/functions (`useStore`, `fetchBalance`, `loadFromBridge`), `SCREAMING_SNAKE` for localStorage keys (`USER_CATS_KEY`, `THEME_KEY`) and constants (`RATES`, `SYM`). Hooks start with `use`, bridge wrappers with `fetch*/check*`.
- **Types**: Strict (`noUnusedLocals/Parameters`, `erasableSyntaxOnly`). Use `interface` for shapes, `type` for unions (`ViewName`, `TransactionType`). Prefer explicit return types for exported functions. `CurrencyCode = 'USD'|'EUR'|'BRL'`.
- **Error Handling**: Bridge calls wrapped in `try/catch` returning `null` or `{success:false}`; never let exceptions bubble to UI. Validate `amt > 0`, `toDoubleOrNull` before DB writes. UI shows `Toast` for user errors, `console` silent fallback when bridge unavailable.
- **State**: Central `useStore` with `useState` + `useCallback` + `useRef` for stale closure avoidance. No Redux. localStorage for persistence (`reliquum-*` keys).

### Room / DB
- Entities: `@Entity(tableName="transactions")` + `autoGenerate=true` for `id: Long=0`, index on `timestamp DESC`. `BalanceEntity` single row. DAOs with `suspend` writes + `Flow` reads, `@Query` with `ORDER BY timestamp DESC`.
- Repositories wrap DAO + `RoomDatabase.withTransaction` for atomic operations (balance deduction + insert). Never call DAO directly from UI/Bridge.
- **NEVER use `fallbackToDestructiveMigration()`** (would wipe user transactions on update). Schema changes require explicit non-destructive `Migration(x, y)`. DB `version` stays unless a migration is added.

### Bridge / WebView
- `ReactBridge.NAME="ReliquumBridge"` exposed via `@JavascriptInterface`. All methods return `JSONObject.toString()` with `{success, error}` envelope. JS side uses typed wrappers in `react-ui/src/hooks/bridge.ts` with `try/catch` + `JSON.parse`.
- Asset loading via `WebViewAssetLoader` with `https://` origin + single inline `index.html` (`loadDataWithBaseURL`). No external network requests.

### TypeScript / React (extra)
- Vite config: `base:'./'`, plugins `react()` + `tailwindcss()`. No barrel re-exports. Components under `components/ui` are pure presentational; `pages/` compose hooks.
- CSS theming uses data attributes + CSS vars; avoid hard-coded colors. Fonts are base64-inlined TTFs.
- Keep `eslint-disable` comments minimal; use `// eslint-disable-line react-hooks/exhaustive-deps` only where `useCallback` refs handle staleness.
- `App.tsx` orchestrates `visibilitychange` + `__reliquumOnNewTransaction` push; do not duplicate polling (`BridgeCache` already pushes via `evaluateJavascript`).
- Validate currency/amount conversions via `RATES` map before persisting; UI displays via `fmt()` in `utils/formatters.ts`.

### General
- Commits: conventional, no secrets in `.env`/`*.keystore`. Update `PROJECT_STATE.md`/`tasks.md` when architecture changes.
- No Cursor rules (`.cursor/`, `.cursorrules`) or Copilot instructions (`.github/copilot-instructions.md`) exist in this repo — verified via glob.

## Agent Notes
- After Kotlin changes: `bash gradlew :app:testDebugUnitTest`; after UI changes: `npm run lint && npx tsc -b` in `react-ui/` then `npm run deploy`.
- Do not push to remote or commit without explicit ask; never force-push to main.
- `notif-reader` and `PaymentNotificationListener` are sensitive notification-intercept code — do not modify filtering logic without tests.
- For single-test debugging prefer `bash gradlew :app:testDebugUnitTest --tests "*.ClassName.method*"` with wildcard; backtick test names need `*` escaping on Windows/PowerShell.
