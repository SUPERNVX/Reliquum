# 🔮 Reliquum — Fases Futuras

> **Última atualização:** 30/07/2026
> **Propósito:** Plano aprovado para eliminar falsos positivos (Pix, cupons), descobrir o pacote real do Samsung Wallet, e preparar a versão para produção.

---

## Contexto do Problema

A captura de notificações atualmente usa `DEBUG_BYPASS_PACKAGE_FILTER = true`, o que processa **todas** as notificações do aparelho. Isso gera falsos positivos:

- **Pix recebido (Nubank)** → capturado como receita indevida
- **Cupom de desconto (WhatsApp/promoções)** → `R$ 79,00` capturado como compra

Além disso, **o pacote real do Samsung Wallet ainda é desconhecido**: o listener nunca vê notificações de `com.samsung.android.spay` no logcat, mesmo com o filtro desativado. Isso indica que o Samsung Wallet não usa o `NotificationManager` padrão para postar — é necessário inspecionar notificações ativas via `getActiveNotifications()`.

## Fase A — Notification Inspector (Inspeção de Notificações Ativas)

Objetivo: descobrir o pacote real do Samsung Wallet e validar o conteúdo das notificações capturadas.

1. **`PaymentNotificationListener.kt`**
   - Adicionar `companion object { var connectedInstance: PaymentNotificationListener? }`
   - Definir `connectedInstance = this` em `onListenerConnected()`
   - Adicionar override `onListenerDisconnected()` → `connectedInstance = null`

2. **`ReactBridge.kt`**
   - Adicionar `@JavascriptInterface fun inspectActiveNotifications()`:
     - Chama `getActiveNotifications()` na `connectedInstance`
     - Retorna JSON com `package`, `key`, `title`, `text`, `bigText`, `timestamp` de cada notificação ainda ativa
     - Loga cada uma no logcat

3. **`react-ui/src/hooks/bridge.ts`**
   - Adicionar wrapper `inspectActiveNotifications(): Promise<string>` (usando `bridge.inspectActiveNotifications()` se disponível)

4. **`react-ui/src/pages/ProfileView.tsx`**
   - Adicionar botão de debug **"Inspect notifications"** no card de monitoramento
   - Exibe o JSON retornado em um modal/dialog simples (ou `console.log`)

> ⚠️ `getActiveNotifications()` só retorna notificações **ainda visíveis no shade**. O usuário deve manter a notificação da compra no painel (sem deslizar para remover) para que ela apareça na inspeção.

## Fase B — Habilitar Filtro de Pacote

Objetivo: parar de processar notificações de apps que não são o Samsung Wallet.

1. ~~Descobrir o pacote real via Fase A~~ ✅ Pacote real confirmado via **notif-reader** em 25/09/2026: `com.samsung.android.spay` (já estava na whitelist `SAMSUNG_PAY_PACKAGES`)
2. Formato real descoberto: `"CRMH FOOD SERVICES USD  3,78"` (title = nome do cartão, ex: `"Nomad"`) — exigiu suporte a `USD` no parser (Fase C.2)
3. **`DEBUG_BYPASS_PACKAGE_FILTER = false`** ✅ — filtro ativado em `PaymentNotificationListener.kt`
4. Verificado no S24: notificação `com.android.shell` gera só `ALL_NOTIF`, sem `SPAY_NOTIF`/`PARSE_*` (descartada pelo filtro)

## Fase C — Endurecer o Parser (✅ código concluído, testes a adicionar)

Objetivo: rejeitar notificações que **não** representam compra no estabelecimento.

Já implementado em `RegexTransactionParser.kt`:

- `ParseError.NonPurchase` adicionado a `ParseError.kt`
- `INCOME_TRANSFER_KEYWORDS`: `recebeu`, `recebido`, `transferência`, `transferido`, `pix` (palavra isolada via `\bpix\b`), `creditado`, `depósito`, `entrou na sua conta`, `caiu na sua conta`
- `PROMO_KEYWORDS`: `cupom`, `desconto`, `promoção`, `promocional`, `economize`, `economia`, `cashback`, `oferta`, `aproveite`, `off` (palavra isolada), `save`
- Chamada em `parse()` **antes** da regex de valor: se `isNonPurchase(cleanedMessage)` → retorna `ParseError.NonPurchase`

**Pendente:** testes unitários em `RegexTransactionParserTest.kt`:
- `parser.parse("Nu", "Pix recebido no valor de R$ 100,00")` → `NonPurchase`
- `parser.parse("Nubank", "Você recebeu uma transferência de R$ 50,00")` → `NonPurchase`
- `parser.parse("Promo Store", "Seu cupom de R$ 79,00 de desconto expira hoje")` → `NonPurchase`
- `parser.parse("Promo Store", "50% OFF para você, R$ 79,00")` → `NonPurchase`
- Compras legítimas (`R$ 15,50 na sua compra`) continuam passando

## Fase D — Testes e Build

1. `JAVA_HOME="C:/Users/super/.jdks/ms-21.0.11" bash gradlew test` — todos os testes unitários verdes
2. `npm run deploy` (a partir de `react-ui/`) — frontend
3. `JAVA_HOME="C:/Users/super/.jdks/ms-21.0.11" bash gradlew installDebug` — APK no dispositivo (Samsung Galaxy S24, ADB wireless)

---

## Tarefas Extra (aprovadas pelo usuário)

### 1. Excluir `simulator/`

- Remover o diretório `simulator/` do projeto (app já desinstalado do dispositivo).
- Manter `com.reliquum.simulator` na whitelist (Fase B) caso queira testar via simulação futura.

### 2. Criar app secundário de leitura de notificações

App Android standalone (independente do Reliquum) que:

- Usa `NotificationListenerService` + `getActiveNotifications()`
- Grava **toda notificação capturada** em um arquivo persistente (JSON recomendado) em armazenamento interno
- Formato sugerido por notificação: `package`, `key`, `title`, `text`, `bigText`, `timestamp`
- Propósito: capturar a notificação real do Samsung Wallet (pacote e conteúdo) para alimentar a Fase A/B
- Deve registrar a hora da compra para correlação posterior

### 3. Commit no GitHub

- Repositório: `https://github.com/SUPERNVX/Reliquum.git`
- Projeto ainda **sem** `.git` — executar `git init`, adicionar remote, criar `.gitignore` (node_modules, build/, .gradle/, .idea/, local.properties), commit e push

---

## Status

| Fase | Status |
|------|--------|
| A — Notification Inspector | ✅ Concluído (via app standalone `notif-reader/`) |
| B — Habilitar Filtro de Pacote | ✅ Concluído (25/09/2026, pacote `com.samsung.android.spay` confirmado) |
| C — Endurecer Parser | ✅ Concluído (código + 6 testes) |
| C.2 — Suporte a `USD` (moeda estrangeira) | ✅ Concluído (25/09/2026, regex + extração + 4 testes) |
| D — Testes e Build | ✅ Concluído (131 testes verdes) |
| Extra 1 — Excluir simulator/ | ✅ Concluído |
| Extra 2 — App leitor de notificações | ✅ Concluído (notif-reader/) |
| Extra 3 — Commit GitHub | ✅ Concluído |
