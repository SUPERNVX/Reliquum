# Reliquum — Resumo para CV

## PT-BR

**Reliquum** é um aplicativo Android de finanças pessoais que captura automaticamente transações do Samsung Pay/Samsung Wallet em tempo real, sem necessidade de lançamento manual.

### Tecnologias
- **Android:** Kotlin, Jetpack Room (SQLite), Coroutines + Flow, NotificationListenerService
- **Frontend:** React 19, Vite 8, Tailwind CSS v4 (renderizado em WebView fullscreen)
- **Comunicação:** Bridge Android ↔ React via `@JavascriptInterface` + `evaluateJavascript`
- **Testes:** MockK, JUnit (125+ testes unitários)

### Diferenciais técnicos
- Captura passiva de transações por notificação — sem polling, sem consumo de bateria
- Atualização instantânea da UI via push nativo (evaluateJavascript)
- Arquitetura local-first: 100% off-line, sem servidores externos
- Conversão automática de moeda com câmbio configurável
- Categoriação inteligente de despesas
- Mais de 125 testes unitários com cobertura de parser de notificações, bridge e lógica de saldo

### O que resolve
Elimina a necessidade de abrir o aplicativo do banco ou lançar despesas manualmente. O usuário simplesmente passa o cartão no celular e o valor já está registrado.

---

## EN

**Reliquum** is an Android personal finance app that automatically captures Samsung Pay/Wallet transactions in real time — no manual entry needed.

### Tech Stack
- **Android:** Kotlin, Jetpack Room (SQLite), Coroutines + Flow, NotificationListenerService
- **Frontend:** React 19, Vite 8, Tailwind CSS v4 (fullscreen WebView)
- **Bridge:** Android ↔ React via `@JavascriptInterface` + `evaluateJavascript`
- **Testing:** MockK, JUnit (125+ unit tests)

### Key technical highlights
- Passive notification-based transaction capture — zero polling, no battery drain
- Instant UI updates via native push (evaluateJavascript)
- Local-first architecture: 100% offline, no external servers
- Configurable currency conversion
- Smart expense categorization
- 125+ unit tests covering notification parsing, bridge, and balance logic

### Problem it solves
Eliminates the need to open banking apps or manually log expenses. Just tap your phone at checkout and the transaction is automatically recorded.
