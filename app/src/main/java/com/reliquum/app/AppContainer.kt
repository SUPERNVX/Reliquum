package com.reliquum.app

import com.reliquum.app.domain.manager.BalanceManager
import com.reliquum.app.domain.parser.TransactionParser
import com.reliquum.app.service.BridgeCache

/**
 * Contêiner simples de dependências para acesso global.
 * Usado pelo [PaymentNotificationListener] para obter referências
 * mesmo quando o serviço é reiniciado independentemente da Activity.
 *
 * As referências são definidas pela [MainActivity] após a criação
 * dos managers.
 */
object AppContainer {
    @Volatile var balanceManager: BalanceManager? = null
    @Volatile var transactionParser: TransactionParser? = null
    @Volatile var bridgeCache: BridgeCache? = null

    /**
     * Called by [PaymentNotificationListener] after a transaction is saved
     * to notify the React UI via WebView.evaluateJavascript.
     */
    @Volatile var onNewTransaction: Runnable? = null
}
