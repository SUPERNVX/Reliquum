# 🏗️ Reliquum - Documento de Estado do Projeto

> **Última atualização:** 20/07/2026
> **Propósito:** Documento unificado para consulta rápida de contexto por desenvolvedores e IAs

---

## 📋 Visão Geral

**Reliquum (Smart Ledger)** é um aplicativo Android que monitora passivamente notificações de transações do **Samsung Pay**, deduz automaticamente despesas de um saldo global configurado manualmente e atualiza a interface em tempo real.

### Stack Tecnológica

| Tecnologia | Versão | Propósito |
|------------|--------|-----------|
| Kotlin | 1.9.22 | Linguagem principal |
| Jetpack Compose | BOM 2024.06.00 | UI declarativa |
| Material Design 3 | BOM 2024.06.00 | Design System |
| Room Database | 2.6.1 | Persistência local SQLite |
| Kotlin Coroutines | 1.7.3 | Programação assíncrona e reativa |
| KSP | 1.9.22-1.0.17 | Processamento de anotações (Room) |
| AGP | 8.2.2 | Build Android |
| Gradle | 8.5 | Sistema de build |
| **MinSdk** | 24 (Android 7.0) | Compatibilidade mínima |
| **TargetSdk** | 34 (Android 14) | Alvo atual |

### Arquitetura: MVVM (Model-View-ViewModel)

```
┌─────────────────────────────────────────────────────────────────┐
│                      PRESENTATION LAYER                         │
│  ┌──────────────┐  ┌──────────────────┐  ┌───────────────────┐ │
│  │  Compose UI  │◄─┤   MainViewModel  │◄─┤  UiState (StateFlow)│ │
│  │  (MainScreen)│  │  (StateFlow)     │  │                   │ │
│  └──────────────┘  └──────────────────┘  └───────────────────┘ │
├─────────────────────────────────────────────────────────────────┤
│                       DOMAIN LAYER                              │
│  ┌──────────────────┐  ┌─────────────────────────────────────┐  │
│  │ TransactionParser├──┤ BalanceManager                      │  │
│  │ (Regex)          │  │ (dedução atômica + retry)           │  │
│  └──────────────────┘  └─────────────────────────────────────┘  │
├─────────────────────────────────────────────────────────────────┤
│                        DATA LAYER                               │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────┐  │
│  │ BalanceRepository│  │ TransactionRepo  │  │ Room Database │  │
│  │ (Flow<Float>)    │  │ (Flow<List<Tr>>) │  │ (SQLite)     │  │
│  └──────────────────┘  └──────────────────┘  └──────────────┘  │
├─────────────────────────────────────────────────────────────────┤
│                       SERVICE LAYER                              │
│  ┌──────────────────────────┐  ┌────────────────────────────┐   │
│  │ NotificationListenerSvc │  │ ForegroundService          │   │
│  │ (Samsung Pay filter)    │  │ (Notificação persistente)  │   │
│  └──────────────────────────┘  └────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### Fluxo de Dados (Transação)

```
Samsung Pay → Notificação → NotificationListener → TransactionParser → BalanceManager → Room DB → Flow → ViewModel → UI
```

---

## 📁 Estrutura de Pastas

```
Reliquum/
├── build.gradle.kts                    # Build raiz (plugins globais)
├── settings.gradle.kts                 # Configuração do projeto
├── gradle.properties                   # Propriedades do Gradle
├── gradle/wrapper/                     # Wrapper do Gradle
└── app/
    ├── build.gradle.kts                # Build do módulo app
    └── src/main/
        ├── AndroidManifest.xml         # Manifest com permissões e serviços
        ├── java/com/reliquum/app/
        │   ├── ReliquumApp.kt          # Application class
        │   ├── MainActivity.kt         # Activity principal + DI
        │   │
        │   ├── data/                   # ── DATA LAYER ──
        │   │   ├── local/
        │   │   │   ├── AppDatabase.kt           # Singleton Room Database
        │   │   │   ├── entity/
        │   │   │   │   ├── BalanceEntity.kt     # Entidade de saldo (linha única)
        │   │   │   │   └── Transaction.kt       # Entidade de transação
        │   │   │   └── dao/
        │   │   │       ├── BalanceDao.kt        # DAO de saldo (Flow + CRUD)
        │   │   │       └── TransactionDao.kt    # DAO de transações (append-only)
        │   │   └── repository/
        │   │       ├── BalanceRepository.kt     # Repositório de saldo
        │   │       └── TransactionRepository.kt # Repositório de transações
        │   │
        │   ├── domain/                 # ── DOMAIN LAYER ──
        │   │   ├── model/
        │   │   │   ├── ParseResult.kt           # Resultado de parsing bem-sucedido
        │   │   │   └── ParseError.kt            # Erros de parsing (sealed class)
        │   │   ├── parser/
        │   │   │   ├── TransactionParser.kt     # Interface do parser
        │   │   │   └── RegexTransactionParser.kt# Implementação com Regex
        │   │   └── manager/
        │   │       ├── BalanceManager.kt        # Interface do gerenciador de saldo
        │   │       └── BalanceManagerImpl.kt    # Implementação com retry
        │   │
        │   ├── service/                # ── SERVICE LAYER ──
        │   │   ├── PaymentNotificationListener.kt   # Listener de notificações Samsung Pay
        │   │   ├── MonitoringForegroundService.kt   # Serviço em primeiro plano
        │   │   └── ServiceController.kt              # Controlador de serviços
        │   │
        │   └── presentation/           # ── PRESENTATION LAYER ──
        │       ├── viewmodel/
        │       │   └── MainViewModel.kt          # ViewModel + UiState
        │       ├── ui/
        │       │   ├── MainScreen.kt             # Tela principal + dialogs
        │       │   ├── components/
        │       │   │   ├── BalanceCard.kt        # Card de saldo com input
        │       │   │   └── TransactionItem.kt    # Item de transação
        │       │   └── theme/
        │       │       ├── Color.kt              # Paleta de cores
        │       │       ├── Type.kt               # Tipografia
        │       │       └── Theme.kt              # Tema Material 3
        │       └── util/
        │           └── Formatting.kt             # Formatação moeda/data
        │
        └── res/                       # ── RESOURCES ──
            ├── drawable/
            ├── values/
            │   ├── strings.xml                    # Strings do app (PT-BR)
            │   ├── colors.xml                     # Cores (fallback)
            │   └── themes.xml                     # Tema Android nativo
```

---

## 📄 Arquivos Importantes e Responsabilidades

### Build & Configuração

| Arquivo | Responsabilidade |
|---------|-----------------|
| `build.gradle.kts` (raiz) | Declara plugins AGP 8.2.2, Kotlin 1.9.22, KSP |
| `app/build.gradle.kts` | Dependências: Compose BOM, Room, Coroutines, Material 3, Testing |
| `AndroidManifest.xml` | Permissões (BIND_NOTIFICATION_LISTENER_SERVICE, FOREGROUND_SERVICE, etc.), declaração de serviços e activity |

### Data Layer

| Arquivo | Responsabilidade |
|---------|-----------------|
| `BalanceEntity.kt` | Entidade Room de tabela única (id=1) com campo `amount: Float` |
| `Transaction.kt` | Entidade Room com `merchant`, `amount`, `timestamp`, `resultingBalance` + índice DESC em timestamp |
| `BalanceDao.kt` | DAO com `getBalanceFlow(): Flow<Float>`, `getBalance(): Float`, `setBalance()` |
| `TransactionDao.kt` | DAO com `insert()` e `getAllTransactions(): Flow<List<Transaction>>` (ORDER BY timestamp DESC) |
| `AppDatabase.kt` | Singleton Room com `fallbackToDestructiveMigration()` e método `getInstance(context)` |
| `BalanceRepository.kt` | Abstrai BalanceDao, expõe `balanceFlow: Flow<Float>`, executa transações atômicas via `withTransaction` |
| `TransactionRepository.kt` | Abstrai TransactionDao, expõe `getAllTransactions(): Flow<List<Transaction>>` |

### Domain Layer

| Arquivo | Responsabilidade |
|---------|-----------------|
| `ParseResult.kt` | Data class: `merchant: String`, `amount: Float`, `timestamp: Long` |
| `ParseError.kt` | Sealed class: `InvalidFormat`, `InvalidAmount`, `EmptyFields` |
| `TransactionParser.kt` | Interface: `fun parse(title, message): Result<ParseResult, ParseError>` |
| `RegexTransactionParser.kt` | Implementação: regex `R?\$?\s?([0-9]+[,.]?[0-9]*)`, limpeza de símbolos, validação < 50ms |
| `BalanceManager.kt` | Interface: `deductTransaction()`, `updateBalance()`, `getBalanceFlow()`, `getTransactionsFlow()` |
| `BalanceManagerImpl.kt` | Implementação: dedução atômica em transação Room, retry 1x com 100ms delay, verificação de performance < 50ms |

### Service Layer

| Arquivo | Responsabilidade |
|---------|-----------------|
| `PaymentNotificationListener.kt` | Extende NotificationListenerService, filtra `com.samsung.android.spay`, extrai título/mensagem, delega ao parser + manager via companion references |
| `MonitoringForegroundService.kt` | Extende Service, notificação persistente "Smart Ledger ativo", canal para API 26+, `START_STICKY` |
| `ServiceController.kt` | Gerencia ciclo de vida: `startForegroundService()`, `stopForegroundService()`, `isNotificationAccessGranted()`, `openNotificationSettings()` |

### Presentation Layer

| Arquivo | Responsabilidade |
|---------|-----------------|
| `MainViewModel.kt` | ViewModel com `UiState` (balance, transactions, isMonitoring, errors), `combine()` de Flows, validação de input, toggle de monitoramento |
| `MainScreen.kt` | Tela principal: TopAppBar, BalanceCard, toggle monitoramento, LazyColumn de transações, dialog de permissão |
| `BalanceCard.kt` | Card com saldo formatado, OutlinedTextField + Button para atualização, mensagem de erro animada |
| `TransactionItem.kt` | Card com nome do comerciante, timestamp, valor em vermelho, saldo resultante |
| `Color.kt` | Paleta: verde financeiro (#2E7D32), dourado (#D4A017), azul (#1565C0), cores neutras |
| `Type.kt` | Tipografia com escala completa de displayLarge a labelSmall |
| `Theme.kt` | Tema Material 3 com suporte a dark/light mode + cores dinâmicas Android 12+ |
| `Formatting.kt` | `formatCurrency(value): String` → "R$ X.XXX,XX", `formatTimestamp(timestamp): String` → "dd/MM/yyyy HH:mm" |

---

## 🔐 Permissões Declaradas

| Permissão | Finalidade |
|-----------|------------|
| `BIND_NOTIFICATION_LISTENER_SERVICE` | Acessar notificações do sistema |
| `FOREGROUND_SERVICE` | Executar serviço em primeiro plano |
| `FOREGROUND_SERVICE_SPECIAL_USE` | Necessário para API 34+ (specialUse) |
| `POST_NOTIFICATIONS` | Exibir notificações no Android 13+ |

---

## ✅ Requisitos Implementados (Mapeamento)

| # | Requisito | Implementado em |
|---|-----------|-----------------|
| 1 | Configuração Inicial do Saldo | `MainViewModel.updateBalance()`, `BalanceManagerImpl.updateBalance()`, `BalanceDao` |
| 2 | Interceptação de Notificações | `PaymentNotificationListener` |
| 3 | Parsing e Validação de Valores | `RegexTransactionParser` |
| 4 | Parser de Notificações | `TransactionParser` interface + `RegexTransactionParser` |
| 5 | Dedução Automática do Saldo | `BalanceManagerImpl.deductTransaction()` com transação atômica |
| 6 | Persistência de Histórico | `TransactionDao`, `TransactionRepository` |
| 7 | Atualização em Tempo Real | `Flow` → `StateFlow` → `collectAsState()` |
| 8 | Serviço em Primeiro Plano | `MonitoringForegroundService` |
| 9 | Permissões e Segurança | `AndroidManifest.xml`, `ServiceController` |
| 10 | Arquitetura MVVM | Todas as camadas seguem MVVM |
| 11 | Interface Provisória | Compose UI com Cards, LazyColumn, TextField, Switch |
| 12 | Eficiência de Bateria | Event-driven, sem polling, processamento < 50ms |
| 13 | Documentação do Projeto | Este documento! |

---

## 🔄 Fluxos Principais

### 1. Atualização Manual de Saldo
```
Usuário digita valor → MainViewModel.updateBalance(input)
  → Valida: não vazio, numérico, não negativo
  → BalanceManager.updateBalance(newBalance)
    → BalanceRepository.setBalance(amount)
      → BalanceDao.setBalance(BalanceEntity)
  → Flow<Float> emite novo valor
  → UiState atualiza → UI recompoe
```

### 2. Transação via Notificação Samsung Pay
```
Samsung Pay posta notificação
  → PaymentNotificationListener.onNotificationPosted()
  → Filtra: package == "com.samsung.android.spay"
  → Extrai title e message dos extras
  → RegexTransactionParser.parse(title, message)
    → Extrai merchant (title)
    → Regex encontra valor monetário
    → Limpa símbolos e converte para Float
  → BalanceManagerImpl.deductTransaction(parseResult)
    → Transação Room atômica:
      1. SELECT saldo atual
      2. UPDATE saldo = saldo - amount
      3. INSERT transação no histórico
    → Se falhar: retry 1x após 100ms
  → Flow<Float> + Flow<List<Transaction>> emitem
  → UiState atualiza → UI recompoe
```

### 3. Ativação de Monitoramento
```
Usuário ativa Switch → MainViewModel.toggleMonitoring()
  → Verifica permissão de notificação
  → Se não: exibe dialog com instruções + link para Configurações
  → Se sim: ServiceController.startForegroundService()
    → MonitoringForegroundService cria canal + notificação
    → START_STICKY mantém processo vivo
```

---

## 📊 Status dos Testes (20/07/2026)

| Tipo | Testes | Resultado |
|------|--------|-----------|
| 🖥️ **Unitários + Propriedades** (JVM) | 80 | **80/80 ✅ 100%** |
| 📱 **Instrumentados DAO** (Room) | 23 | **23/23 ✅ 100%** |
| 📱 **Instrumentados UI** (Compose) | 18 | **18/18 ✅ 100%** |
| **Total** | **121** | **121/121 🎉 100%** |

### Últimas Correções de Infraestrutura

| Problema | Solução |
|----------|---------|
| `InputManager.getInstance` não encontrado (API 37.1) | Espresso 3.5.1 → **3.7.0** |
| `JvmMockKGateway` não encontrado (Android Runtime) | MockK → **Mockito Android 5.12.0** |
| `Cannot mock/spy MainViewModel` (classe final) | `class` → **`open class`** |
| `when() requires mock call` (getter final) | `val uiState` → **`open val uiState`** |
| TestTags não encontrados | Adicionados `.testTag()` nos componentes |
| Métodos `final` executam corpo real → NPE | `fun` → **`open fun`** (4 métodos) |

### Dependências de Teste

| Dependência | Versão | Escopo |
|-------------|--------|--------|
| Compose BOM | 2024.06.00 | test + androidTest |
| Espresso Core | 3.7.0 | androidTest |
| AndroidX Test Runner | 1.7.0 | androidTest |
| AndroidX Test Rules | 1.7.0 | androidTest |
| Mockito Android | 5.12.0 | androidTest |
| Mockito Kotlin | 5.3.1 | androidTest |
| MockK | 1.13.9 | test (unitários) |
| Turbine | 1.0.0 | test |
| Kotest Property | 5.8.0 | test |

### Testes Ainda Pendentes (Requerem Contexto Android Avançado)

- Property 3: Notification Package Filtering (serviço NotificationListener)
- Property 4: Samsung Pay Field Extraction (serviço NotificationListener)
- Property 14: Foreground Service Notification (serviço ForegroundService)
- Testes de integração completos (task 13.2, 13.3)
- Testes end-to-end (task 15)

---

## 🧪 Estratégia de Testes

A estratégia de testes combina **testes baseados em propriedades** (14 propriedades de corretude universal) e **testes de unidade** tradicionais.

### Propriedades de Corretude (Property-Based Testing)

| # | Propriedade | Valida Requisitos |
|---|-------------|-------------------|
| 1 | Balance Storage Round-Trip | 1.2, 1.4 |
| 2 | Invalid Balance Input Rejection | 1.3 |
| 3 | Notification Package Filtering | 2.2, 2.4, 9.5 |
| 4 | Samsung Pay Field Extraction | 2.3 |
| 5 | Transaction Parser Round-Trip | 4.3, 3.1-3.4 |
| 6 | Invalid Notification Rejection | 3.5, 4.2 |
| 7 | Monetary Symbol Cleaning | 3.3, 3.4 |
| 8 | Balance Deduction Arithmetic | 5.1, 5.3 |
| 9 | Balance Update Persistence | 5.5, 1.4 |
| 10 | Transaction Storage Completeness | 6.1, 6.2 |
| 11 | Transaction Chronological Ordering | 6.3, 6.5 |
| 12 | Balance Formatting Consistency | 7.3 |
| 13 | Reactive Balance Updates | 7.1, 7.4 |
| 14 | Foreground Service Notification | 8.2 |

---

## 📝 Convenções de Código

- **Pacote:** `com.reliquum.app.*`
- **Camadas:** `data`, `domain`, `service`, `presentation`
- **ViewModels:** Expõem `StateFlow<UiState>` e processam ações do usuário via funções
- **Repositories:** Expõem `Flow<T>` para observação reativa
- **Services:** Usam companion references para injeção de dependências
- **UI:** Compose com Material Design 3, tema claro/escuro
- **Formatação monetária:** `R$ X.XXX,XX` (padrão brasileiro)

---

## 🚀 Como Executar

```bash
# Build completo
./gradlew assembleDebug

# Testes unitários + propriedades
./gradlew test

# Testes instrumentados (Android)
./gradlew connectedAndroidTest

# Instalar no dispositivo
./gradlew installDebug
```

---

## 📌 Observações Importantes

1. **Dependências circulares evitadas:** `PaymentNotificationListener` usa referências via `companion object` que são injetadas pela `MainActivity` após criação
2. **Singleton do Room:** `AppDatabase.getInstance()` garante uma única instância do banco
3. **Transações atômicas:** `BalanceRepository.executeInTransaction()` garante que saldo + transação sejam salvos ou nenhum seja
4. **Retry em falha de DB:** `BalanceManagerImpl` tenta novamente 1 vez após 100ms em caso de falha
5. **Permissão de notificação:** Verificada ao iniciar e ao ativar monitoramento
6. **Performance:** Parse < 50ms, DB < 50ms, UI update < 100ms (conforme requirements)

---

> **Para futuras alterações:** Este documento deve ser atualizado sempre que houver mudanças estruturais significativas no projeto.
