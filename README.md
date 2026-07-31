# Reliquum

**Reliquum** is a personal finance Android app that automatically records Samsung Pay/Wallet transactions as they happen — no manual entry needed, no cloud sync, no ads.

## How It Works

1. You **onboard** with your name and native currency (BRL/USD/EUR)
2. You **grant notification access** — Reliquum runs a foreground service that listens for Samsung Pay notifications
3. You **set an initial balance** and go about your day
4. When you tap your phone at a store, Samsung Pay posts a notification → Reliquum intercepts it → parses the merchant & amount → deducts from your balance → saves to Room DB → React UI updates *instantly*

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
| **Frontend** | React 19 + Vite + Tailwind CSS v4 | UI rendered in a fullscreen WebView |
| **Bridge** | `@JavascriptInterface` + JSON | Bi-directional communication between JS ↔ Kotlin |
| **Monitoring** | `NotificationListenerService` + Foreground Service | Real-time Samsung Pay notification capture |
| **Push** | `evaluateJavascript` | Instant React UI updates when new transactions arrive |

### Stack

- **React 19** with Vite 8, Tailwind CSS v4
- **Kotlin** with Android Jetpack (Room, Coroutines, Flow, KSP)
- **NotificationListenerService** for passive transaction capture
- **BridgeCache** with reactive StateFlow collectors — zero polling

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
└── build.gradle.kts              # AGP 8.13.2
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
bash gradlew test  # 125+ JVM unit tests (MockK, JUnit)
```

A companion **NotificationSimulator** app posts test notifications in Samsung Pay format to validate the capture pipeline without real purchases.

## Status

Production-ready for personal use. Tested on Samsung Galaxy S24 (Android 16) with Samsung Wallet. The NotificationListenerService captures transactions in real time via push (see `FUTURE_PHASES.md` for the plan to whitelist the real Samsung Wallet package and reject non-purchase notifications like Pix and coupons).
