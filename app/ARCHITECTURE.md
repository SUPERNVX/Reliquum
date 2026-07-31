# 🏗️ Reliquum — Arquitetura do Backend Android

## 📁 Estrutura de Diretórios

```
app/src/main/java/com/reliquum/app/
├── ReliquumApp.kt                    # Application class (ponto de entrada)
├── MainActivity.kt                   # Activity principal (WebView + injeção de dependências)
│
├── data/
│   ├── local/
│   │   ├── AppDatabase.kt            # Singleton Room Database
│   │   ├── entity/
│   │   │   ├── BalanceEntity.kt      # Entidade de saldo (linha única, id=1)
│   │   │   └── Transaction.kt        # Entidade de transação (log append-only)
│   │   └── dao/
│   │       ├── BalanceDao.kt         # DAO de saldo (Flow + suspenso)
│   │       └── TransactionDao.kt     # DAO de transações (Flow + insert)
│   └── repository/
│       ├── BalanceRepository.kt      # Abstração de saldo com suporte a transações
│       └── TransactionRepository.kt  # Abstração de histórico de transações
│
├── domain/
│   ├── manager/
│   │   ├── BalanceManager.kt         # Interface do gerenciador de saldo
│   │   └── BalanceManagerImpl.kt     # Implementação com dedução atômica + retry
│   ├── model/
│   │   ├── ParseResult.kt            # Dados validados de uma notificação
│   │   ├── ParseOutcome.kt           # Resultado do parsing (Success | Error)
│   │   └── ParseError.kt             # Tipos de erro de parsing
│   └── parser/
│       ├── TransactionParser.kt      # Interface do parser de transações
│       └── RegexTransactionParser.kt # Implementação baseada em regex
│
├── presentation/
│   └── viewmodel/
│       └── MainViewModel.kt          # ViewModel legado (não utilizado)
│
├── service/
│   ├── ServiceController.kt          # Controla ciclo de vida dos serviços
│   ├── MonitoringForegroundService.kt # Serviço em primeiro plano (keep-alive)
│   ├── PaymentNotificationListener.kt # Escuta notificações do Samsung Pay
│   └── BridgeCache.kt               # Cache em memória (saldo + transações)
│
└── webview/
    └── ReactBridge.kt                # Ponte JavaScript ↔ Kotlin
```

---

## 🗄️ Database (Room)

### Schema

```
┌─────────────────┐     ┌──────────────────────────────────────┐
│     balance      │     │            transactions               │
├─────────────────┤     ├──────────────────────────────────────┤
│ id: Int (PK=1)  │     │ id: Long (PK, autoGenerate)          │
│ amount: Double  │     │ merchant: String                      │
└─────────────────┘     │ amount: Double (sempre +)             │
                        │ timestamp: Long (ms)                  │
                        │ resultingBalance: Double              │
                        │ category: String (default "other")    │
                        │ isExpense: Boolean (default true)     │
                        │ INDEX: timestamp DESC                 │
                        └──────────────────────────────────────┘
```

- `balance`: Tabela de linha única (id=1). Armazena apenas o saldo global atual.
- `transactions`: Log **append-only**. Transações nunca são alteradas ou removidas.
- **Migrações explícitas**: A partir da v5, o banco usa migrações Room explícitas. Novas alterações de schema devem adicionar migrações não-destrutivas.

---

## 🔀 Data Flow

### Fluxo de Pagamento Samsung Pay

```
Samsung Pay faz pagamento
        │
        ▼
Notificação do Android (StatusBarNotification)
        │
        ▼
PaymentNotificationListener.onNotificationPosted()
  → Filtra: só pacote "com.samsung.android.spay"
  → Extrai título + mensagem
        │
        ▼
RegexTransactionParser.parse(title, message)
  → Valida formato
  → Extrai valor (amount)
  → Retorna ParseOutcome.Success | Error
        │
        ▼
BalanceManagerImpl.deductTransaction(ParseResult)
  → Transação Room:
      1. Lê saldo atual (getBalance)
      2. Subtrai valor (newBalance = current - amount)
      3. Salva novo saldo (setBalance)
      4. Insere transação com resultingBalance
  → Se falhar: retry após 100ms
```

### Fluxo Manual (via React UI)

```
Usuário adiciona transação na interface React
        │
        ▼
useStore.addTx() (React)
  → Cria Transaction local com id=Date.now()
  → Adiciona a state.tx localmente
  → state.realBalance NÃO é alterado (permanece null = modo mock)
  → HomeView calcula balance dinamicamente via balance(state.tx)
        │
        ▼
Se for DESPESA:
  bridge.recordTransaction(merchant, value) (JS)
  → ReactBridge.recordTransaction() (Kotlin, SÍNCRONO)
    → Dedução atômica (saldo - amount + insere transação)

Se for INCOME:
  bridge.recordIncomeTransaction(merchant, value) (JS)
  → ReactBridge.addIncomeTransaction() (Kotlin, SÍNCRONO)
    → Saldo + amount + insere transação (atomic)
```

### Fluxo de Inicialização / Restart

```
App abre
  → loadUserProfile() do localStorage
    ├── null → Onboarding
    └── profile existe → Main UI
        │
        ▼
App.tsx useEffect: actions.loadFromBridge()
  → bridge.fetchInstallTime()
    ├── Primeira vez: salva installTime no localStorage
    ├── InstallTime mudou (reinstalação): clearAllLocalData() → onboarding
    └── Match: continua
  → bridge.fetchBalance() + fetchTransactions()
    ├── Room DB vazio (bal=0, sem tx): estado limpo
    │     realBalance = null
    │     state.tx = []
    │     HomeView mostra R$ 0,00
    │
    └── Room DB com dados: modo REAL
          realBalance = bal do Android
          state.tx = txs do Android
```

### Ciclo de Vida do WebView

```
MainActivity.onCreate()
  → Cria singletons: Room, Repositories, Managers, Bridge
  → Lê HTML inline de assets/react-ui/index.html
  → Cria WebView com JavaScript + DOM Storage habilitados
  → addJavascriptInterface(reactBridge, "ReliquumBridge")
  → loadDataWithBaseURL("http://localhost/", htmlContent, ...)
        │
        ▼
React carrega → verifica window.ReliquumBridge
  → bridgeAvailable() = true
  → loadFromBridge(): busca balance + transactions + monitoring + permissions
  → Renderiza UI
```

---

## 🔗 Bridge (ReactBridge.kt)

### Interface JavaScript

```typescript
window.ReliquumBridge = {
  getBalance(): string              // → JSON { success, balance }
  updateBalance(value: string): void // Síncrono (runBlockingOnIO)
  getTransactions(): string          // → JSON { success, transactions[] }
  getAppInstallTime(): string        // → JSON { success, installTime (epoch ms) }
  isMonitoring(): string             // → JSON { monitoring: bool }
  toggleMonitoring(): string         // → JSON { success, monitoring, error? }
  isNotificationAccessGranted(): string // → JSON { granted: bool }
  openNotificationSettings(): void   // Abre Settings do Android
  recordTransaction(merchant, amount): string // → JSON { success }
  addIncomeTransaction(merchant, amount): string // → JSON { success }
}
```

### Formato dos Dados

**BalanceResponse:**
```json
{ "success": true, "balance": 8426.90 }
```

**TransactionsResponse:**
```json
{
  "success": true,
  "transactions": [
    {
      "id": 1,
      "merchant": "Whole Foods Market",
      "amount": 86.20,
      "timestamp": 1721562000000,
      "date": "2026-07-21T09:41:00",
      "resultingBalance": 8340.70
    }
  ]
}
```

---

## 🧪 Detecção de Reinstalação

Usa `PackageManager.firstInstallTime` — propriedade do sistema Android que **muda quando o app é deletado e reinstalado**, resolvendo o problema de `localStorage` do WebView persistir entre reinstalações.

```
Fluxo:
1. loadFromBridge() → fetchInstallTime() → JSON { installTime: 1234 }
2. Compara com localStorage.getItem('tally-install-time')
3. Se mudou → clearAllLocalData() → onboarding aparece
4. Se igual → dados normais
5. Se null (primeira vez) → salva no localStorage
```

**Nota:** O APK precisa ser recompilado para que o novo método Kotlin `getAppInstallTime()` esteja disponível.

---

## #️⃣ Mapa de Sincronização UI ↔ Sistema

Legenda: ✅ Completo | 🔴 Não implementado | 🟡 Parcial/Com bugs

### Transações

| Funcionalidade | React UI | Android Bridge | Room DB | Persiste? |
|---------------|----------|----------------|---------|-----------|
| Adicionar despesa manual | ✅ `addTx()` | ✅ `recordTransaction` | ✅ Saldo - valor + tx | ✅ Sim |
| Adicionar income manual | ✅ `addTx()` | ✅ `addIncomeTransaction` | ✅ Saldo + valor + tx | ✅ Sim |
| Deletar transação | ✅ `removeTx()` | ✅ `deleteTransaction` | ✅ Restaura saldo + deleta tx | ✅ Sim |
| Editar categoria | ✅ `updateTxCat()` | ✅ `updateCategory` | ✅ Atualiza category | ✅ Sim |
| Ver transações reais no restart | ✅ `loadFromBridge()` | ✅ `getTransactions` | ✅ Lê do Room | ✅ Sim |

### Saldo

| Funcionalidade | React UI | Android Bridge | Room DB | Funciona? |
|---------------|----------|----------------|---------|-----------|
| Exibir balance mock | ✅ `balance(tx)` | — | — | ✅ |
| Exibir balance real | ✅ `realBalance` | ✅ `getBalance` | ✅ Lê saldo | ✅ |
| Balance dinâmico (deduz de mock) | ✅ `balance(tx)` | — | — | ✅ |
| Conversão moeda no balance | ✅ `fmt()` converte | — | — | ✅ |
| Custom exchange rate | 🔴 Não implementado | — | — | ❌ Falta |

### Samsung Pay

| Funcionalidade | Android | Room DB | Status |
|---------------|---------|---------|--------|
| Escutar notificações | ✅ `PaymentNotificationListener` | — | ✅ |
| Parsear notificação | ✅ `RegexTransactionParser` | — | ✅ |
| Deduzir saldo | ✅ `BalanceManager.deductTransaction` | ✅ Salva | ✅ |
| Toggle monitoramento | ✅ `MonitoringForegroundService` | — | ✅ |

### Onboarding / Perfil

| Funcionalidade | React UI | Android | Persiste? |
|---------------|----------|---------|-----------|
| Nome + moeda | ✅ `OnboardingView` | — | ✅ localStorage |
| Notificação (Settings) | ✅ Botão + PermissionBanner | ✅ `openNotificationSettings` | ✅ |
| Reinstalação detectada | ✅ `getAppInstallTime` | ✅ `PackageManager` | ✅ |
| Reset all data | ✅ `resetAllData` | ✅ Room + localStorage | ✅ |

### Gráficos

| Funcionalidade | Dados | Status |
|---------------|-------|--------|
| Gráfico semanal (home) | ✅ Calcula de `state.tx` | ✅ |
| Gráfico mensal (home) | ✅ Calcula de `state.tx` | ✅ |
| Gráfico donut (insights) | ✅ Calcula de `state.tx` | ✅ |
| Gráfico mensal (insights) | ✅ Calcula de `state.tx` | ✅ |

---

## 🧪 Cobertura de Testes

| Suite | Status | Detalhes |
|-------|--------|----------|
| `testDebugUnitTest` | ✅ 46/46 passam | Testes unitários Kotlin (BalanceManager, Parser, ViewModel) |
| `connectedDebugAndroidTest` | ✅ 41/41 passam | Testes instrumentados (bridge, UI components) |

---

## 📦 Dependências Externas

| Biblioteca | Uso |
|-----------|-----|
| Room | SQLite + DAO + Flow |
| Kotlin Coroutines | Async + Flow |
| MockK | Mocking em testes |
| Kotest | Property-based testing |
| JUnit | Test runner |
