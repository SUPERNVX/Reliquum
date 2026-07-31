# 📊 Integration Status — Mock vs Real Data

> Atualizado em: 22 Jul 2026

## Legenda

| Ícone | Significado |
|-------|-------------|
| ✅ **REAL** | Dados vêm do Android Room DB ou bridge |
| ⚠️ **PARCIAL** | Dados vêm de `state.tx` que PODE vir do bridge (se disponível) |
| ❌ **MOCK** | Dados hardcoded/fixos — NÃO sincronizados |
| 🔴 **FALTA** | Funcionalidade não implementada no backend |

---

## 1. 🏠 HomeView

| Componente | Status | Fonte | O que precisa |
|------------|--------|-------|---------------|
| **Saldo** (balance) | ✅ **REAL** | `realBalance` → `bridge.fetchBalance()` → Android Room DB | — |
| **Gráfico semana** (BarChart) | ❌ **MOCK** | `WEEK_DATA` em `mockData.ts` | Calcular de transações reais por dia da semana |
| **Gráfico mês** (BarChart) | ❌ **MOCK** | `MONTH_DATA` em `mockData.ts` + `spent` | Calcular de transações reais por mês |
| **Income pill** | ⚠️ **PARCIAL** | `calcIncome(state.tx)` | Funciona se `state.tx` tiver dados reais |
| **Spent pill** | ⚠️ **PARCIAL** | `calcSpent(state.tx)` | Funciona se `state.tx` tiver dados reais |
| **Recent transactions** | ⚠️ **PARCIAL** | `state.tx.slice(0,5)` | `loadFromBridge()` substitui mock se houver dados no Android |
| **See all / expand** | ⚠️ **PARCIAL** | `state.expanded ? state.tx : state.tx.slice(0,5)` | Mesmo que acima |

### 🔧 Para sincronizar:

Os gráficos de barra precisam de **cálculos agregados** a partir das transações reais:
- **Week**: agrupar transações por dia da semana (últimos 7 dias), somar gastos
- **Month**: agrupar por mês (últimos 6 meses), somar gastos

O `mockData.ts` já tem `WEEK_DATA` e `MONTH_DATA` como arrays — substituir por funções que calculam de `state.tx`.

---

## 2. 📊 InsightsView

| Componente | Status | Fonte | O que precisa |
|------------|--------|-------|---------------|
| **DonutChart** (gastos por categoria) | ⚠️ **PARCIAL** | `catTotals(state.tx)` → `utils/formatters.ts` | Funciona se `state.tx` tiver dados reais |
| **BudgetBar × 6** | ❌ **MOCK** | `BUDGETS` fixo + `catTotals` | Budgets são fixos (config), mas gastos vêm de state.tx — já funciona parcialmente |
| **MonthlyChart** | ❌ **MOCK** | `MONTH_INCOME` + `MONTH_SPENT` em `mockData.ts` | Calcular de transações reais |
| **Wallet cards** | ❌ **MOCK** | `ACCTS` + `VAULT` + `LIMIT` + `JUNE` | Contas são mock, saques não sincronizados |
| **Spending limit** | ❌ **MOCK** | `LIMIT` + `calcSpent()` mock | Podem ficar mock (config do usuário) |

### 🔧 Para sincronizar:

- `MONTH_INCOME` e `MONTH_SPENT`: calcular de `state.tx` por mês (agrupar por mês)
- `catTotals` já funciona com dados reais — só precisa de `state.tx` populado
- Wallet cards e budgets são configuração do usuário — podem ficar mock ou virar settings

---

## 3. 📋 ActivityView

| Componente | Status | Fonte | O que precisa |
|------------|--------|-------|---------------|
| **Lista de transações** | ⚠️ **PARCIAL** | `state.tx` filtrado | `loadFromBridge()` substitui mock |
| **Search** | ✅ **FUNCIONAL** | Filtra `state.tx` por nome | Já funciona com qualquer dado |
| **Filter pills** (All/Income/Expense) | ✅ **FUNCIONAL** | Filtra por `t.amt > 0` | Já funciona |
| **Group by date** | ✅ **FUNCIONAL** | Agrupa por `t.iso` | Já funciona |

### 🔧 Para sincronizar:

Nada além de popular `state.tx` com dados reais via `loadFromBridge()`.

---

## 4. 👤 ProfileView

| Componente | Status | Fonte | O que precisa |
|------------|--------|-------|---------------|
| **Nome/email do usuário** | ✅ **REAL** | `localStorage` (onboarding) | — |
| **Dark appearance** | ✅ **REAL** | `localStorage` | — |
| **Notifications switch** | ✅ **LOCAL** | `state.notif` | Só controla badge, não afeta Android |
| **Currency picker** | ✅ **REAL** | `localStorage` | — |
| **Monitoring toggle** | ✅ **REAL** | `bridge.toggleMonitoring()` → ForegroundService | — |
| **Notification permission** | ✅ **REAL** | `bridge.checkNotificationPermission()` | — |
| **Grant button** | ✅ **REAL** | `bridge.openNotificationSettings()` | — |
| **Export CSV** | ✅ **REAL** | `state.tx` → Blob → download | Exporta dados atuais |

---

## 5. 🔄 Bridge (Android ↔ React)

| Método | Direção | Status | Descrição |
|--------|---------|--------|-----------|
| `getBalance()` | Android → React | ✅ | Retorna saldo do Room DB |
| `updateBalance(value)` | React → Android | ✅ | Atualiza saldo no Room DB |
| `getTransactions()` | Android → React | ✅ | Retorna lista de transações |
| `recordTransaction(merchant, amount)` | React → Android | ✅ | `deductTransaction()` atômico |
| `isMonitoring()` | Android → React | ✅ | Status do ForegroundService |
| `toggleMonitoring()` | React → Android | ✅ | Start/stop serviço |
| `isNotificationAccessGranted()` | Android → React | ✅ | Status da permissão |
| `openNotificationSettings()` | React → Android | ✅ | Abre settings do sistema |

### 🔴 Ações que FALTAM no Bridge:

| Ação | Uso | Necessidade |
|------|-----|-------------|
| `deleteTransaction(id)` | Remover transação via TransactionDetail | Alta |
| `updateTransactionCategory(txId, newCat)` | Editar categoria via TransactionDetail | Média |
| `syncTransactions()` | Forçar sync bidirecional | Baixa (auto-sync no mount já existe) |

---

## 6. 🧪 Testes

| Suite | Status | Motivo |
|-------|--------|--------|
| `testDebugUnitTest` | ❌ **FALHA** | Tests antigos da UI Compose (`FormattingPropertyTest`, `BalanceManagerTest`) referenciam `formatCurrency` e outras funções removidas |
| `connectedDebugAndroidTest` | ✅ **PASSOU** (última execução) | 41/41 testes passando |

---

## 7. 🎯 Plano de Prioridades

### Fase 1: 🔧 Build APK (✅ CONCLUÍDO)
- `assembleDebug` → `BUILD SUCCESSFUL` → `app-debug.apk` (17 MB)

### Fase 2: 📊 Sincronizar HomeView + InsightsView
1. `WEEK_DATA` → calcular de `state.tx` (filtro últimas 24h/dia)
2. `MONTH_DATA` → calcular de `state.tx` (agrupar por mês)
3. `MONTH_INCOME` + `MONTH_SPENT` → calcular de `state.tx`
4. `BUDGETS` + `catTotals` → já funciona se `state.tx` estiver populado

### Fase 3: 🔄 Ações de volta pro Android
1. `deleteTransaction(id)` no bridge
2. `updateTransactionCategory(txId, cat)` no bridge

### Fase 4: 🧪 Testes
1. Remover tests da UI Compose antiga (`FormattingPropertyTest`, `BalanceManagerTest`)
2. Manter tests de domínio que ainda são relevantes

---

## 8. 📦 APK

```bash
# Caminho do APK gerado:
app/build/outputs/apk/debug/app-debug.apk  (17 MB)

# Comando para gerar:
./gradlew assembleDebug
```
