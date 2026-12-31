# Reliquum

**Reliquum** is a personal finance Android app that automatically records Samsung Pay/Wallet transactions as they happen — no manual entry needed, no cloud sync, no ads.

## Download

- **APK:** [Reliquum.apk](https://github.com/SUPERNVX/Reliquum/releases/download/v1.0.0/Reliquum.apk) (release v1.0.0)
- **Requirements:** Android 7.0+ (minSdk 24), Samsung Wallet / Samsung Pay (Brazil)
- **Install:** enable "Install unknown apps" for your browser/file manager, open the APK, then grant notification access inside the app.

All processing is on-device. The app requests no Internet permission.

## How It Works

1. You **onboard** with your name and native currency (BRL/USD/EUR)
2. You **grant notification access** — Reliquum runs a foreground service that listens for Samsung Pay notifications
3. When you tap your phone at a store, Samsung Pay posts a notification → Reliquum intercepts it → parses the merchant & amount → deducts from your balance → saves to Room DB → React UI updates *instantly*

Manual expenses/income, custom categories, CSV export/import and multiple display currencies are supported.

All data stays on-device. No accounts, no servers, no subscriptions.

## Architecture

```
Samsung Pay ──→ NotificationListenerService ──→ BalanceManager ──→ Room DB
                                                                      │
                                                                      ↓
                                                               BridgeCache
                                                                      │
                                                              evaluateJavascript
                                                                      │
                                                                      ↓
                                                           React UI (WebView)
```

### Key Components

| Layer | Technology | Role |
|-------|-----------|------|
| **Backend** | Kotlin + Room DB + Coroutines | Transaction capture, balance management, persistence |
| **Frontend** | React 19 + Vite 8 + Tailwind CSS v4 | UI rendered in a fullscreen WebView |
| **Bridge** | `@JavascriptInterface` + JSON | Bi-directional communication between JS ↔ Kotlin |
| **Monitoring** | `NotificationListenerService` + Foreground Service | Real-time Samsung Pay notification capture |
| **Push** | `evaluateJavascript` | Instant React UI updates when new transactions arrive |

### Stack

- **React 19** with Vite 8, Tailwind CSS v4, TypeScript
- **Kotlin** (AGP built-in Kotlin) with Android Jetpack (Room, Coroutines, Flow, KSP)
- **NotificationListenerService** for passive transaction capture
- **BridgeCache** with reactive StateFlow collectors — zero polling
- **Toolchain:** Gradle 9.9.0 · AGP 9.5.1 · Kotlin 2.2.10 (built-in) · KSP 2.3.13 · compileSdk 37 · targetSdk 36 · minSdk 24

## Project Structure

```
├── app/                          # Android Kotlin backend
│   ├── src/main/java/.../data/   # Room DB (entities, DAOs, repositories)
│   ├── src/main/java/.../domain/ # Business logic (BalanceManager, parser)
│   ├── src/main/java/.../service/# Notification listener, foreground service, cache
│   └── src/main/java/.../webview/# ReactBridge (JavascriptInterface)
├── react-ui/                     # React frontend
│   └── src/                      # Components, pages, hooks, styles
├── notif-reader/                 # Standalone notification inspection app (saves to JSON)
└── build.gradle.kts              # AGP 9.5.1
```

## Building

```bash
# Frontend (from react-ui/)
npm run deploy          # Vite build → inline HTML → Android assets

# Android APK (from project root)
JAVA_HOME="path/to/jdk" bash gradlew installDebug
```

> Uses a **single-file inline HTML** approach — Vite bundles all JS/CSS/fonts into one `index.html`, loaded in a fullscreen WebView via `loadDataWithBaseURL`.

## Testing

```bash
bash gradlew :app:testDebugUnitTest  # 139 JVM unit tests (MockK, JUnit, Kotest)
```

## Status

Production-ready for personal use. Tested on Samsung Galaxy S24 (Android 16) with Samsung Wallet.

## License

[MIT](LICENSE)
