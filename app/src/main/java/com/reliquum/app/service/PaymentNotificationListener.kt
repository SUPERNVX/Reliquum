package com.reliquum.app.service

import android.os.Build
import android.os.Handler
import android.os.Looper
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import androidx.core.app.NotificationCompat
import com.reliquum.app.AppContainer
import com.reliquum.app.domain.model.ParseOutcome
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * Serviço que intercepta notificações do sistema Android e filtra
 * apenas aquelas originadas do Samsung Pay (com.samsung.android.spay).
 *
 * Arquitetura orientada a eventos: o sistema Android chama
 * [onNotificationPosted] quando uma nova notificação é postada,
 * sem necessidade de polling.
 *
 * O serviço extrai o título e a mensagem da notificação, delega ao
 * [TransactionParser] para validação e ao [BalanceManager] para
 * dedução atômica do saldo.
 */
class PaymentNotificationListener : NotificationListenerService() {

    companion object {
        private const val TAG = "PaymentNotificationListener"
        private val SAMSUNG_PAY_PACKAGES = setOf(
            "com.samsung.android.spay",
            "com.samsung.android.spayfw"
        )
        private const val DEDUP_WINDOW_MS = 5000L
        private const val PRUNE_AGE_MS = 10000L

        /**
         * When true, skips the package filter — processes ALL notifications.
         * Enabled by default in debug builds for testing.
         *
         * 2026-09-25: package real confirmado via notif-reader
         * (com.samsung.android.spay). Filtro ATIVADO.
         */
        @Volatile
        var DEBUG_BYPASS_PACKAGE_FILTER = false
    }

    /**
     * Cache de hashes das últimas notificações processadas.
     * Previne processamento duplicado quando o sistema republica a mesma notificação.
     */
    private val recentHashes = LinkedHashMap<String, Long>(16, 0.75f)

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val mainHandler = Handler(Looper.getMainLooper())

    override fun onListenerConnected() {
        super.onListenerConnected()
        Log.i(TAG, "LISTENER_CONNECTED")
    }

    override fun onNotificationPosted(sbn: StatusBarNotification) {
        super.onNotificationPosted(sbn)

        Log.d(TAG, "ALL_NOTIF pkg=${sbn.packageName} key=${sbn.key} postedAt=${sbn.postTime}")
        if (!DEBUG_BYPASS_PACKAGE_FILTER && sbn.packageName !in SAMSUNG_PAY_PACKAGES) return

        val extras = sbn.notification.extras ?: return

        // Use getCharSequence + toString() to safely handle SpannableString objects
        val title = extras.getCharSequence(NotificationCompat.EXTRA_TITLE)?.toString() ?: ""
        val text = extras.getCharSequence(NotificationCompat.EXTRA_TEXT)?.toString() ?: ""

        // Samsung Pay structure:
        //   title = card name (e.g., "Nubank Mastercard Gold") or "Samsung Wallet"
        //   text  = merchant + amount (e.g., "AUTOPASS S.A*ATM TMOB R$ 5,40")
        // Do NOT filter by title — the parser handles rejection of invalid formats.
        val bigText = extras.getCharSequence(NotificationCompat.EXTRA_BIG_TEXT)
            ?.toString()
        val message = if (!bigText.isNullOrBlank()) bigText else text

        // getChannelId() exige API 26; minSdk é 24.
        val channelId = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            sbn.notification.channelId
        } else {
            "n/a"
        }
        Log.d(TAG, "SPAY_NOTIF title='$title' text='$text' bigText='$bigText' msg='$message' channel=$channelId")

        // Extract merchant from message by removing the amount pattern
        val merchantFromMessage = extractMerchantFromText(message)

        // Deduplication: skip if same key was processed recently
        val key = "$title|$merchantFromMessage|$message"
        val now = System.currentTimeMillis()
        if (NotificationUtils.isDuplicate(key, now, recentHashes, DEDUP_WINDOW_MS, PRUNE_AGE_MS)) {
            Log.d(TAG, "Notificação duplicada ignorada: $title")
            return
        }

        Log.d(TAG, "Notificação recebida - Cartão: '$title', Mensagem: '$message', Comerciante extraído: '$merchantFromMessage'")

        scope.launch {
            processNotification(merchantFromMessage, message)
        }
    }

    /**
     * Extracts the merchant name from the notification text by removing
     * the amount pattern (e.g., "R$ 5,40") from the end of the string.
     *
     * Samsung Pay text format: "MERCHANT NAME R$ 5,40"
     */
    private fun extractMerchantFromText(text: String): String =
        NotificationUtils.extractMerchantFromText(text)

    /**
     * Processa uma notificação do Samsung Pay:
     * 1. Faz o parsing dos dados
     * 2. Se válido, deduz o saldo atômicamente
     *
     * Erros de parsing são logados e ignorados (não causam crash).
     * Erros de banco de dados são tratados pelo retry no BalanceManager.
     */
    private suspend fun processNotification(title: String, message: String) {
        val parser = AppContainer.transactionParser ?: run {
            Log.e(TAG, "TransactionParser não foi inicializado")
            return
        }
        val manager = AppContainer.balanceManager ?: run {
            Log.e(TAG, "BalanceManager não foi inicializado")
            return
        }
        when (val outcome = parser.parse(title, message)) {
            is ParseOutcome.Success -> {
                Log.d(TAG, "PARSE_OK merchant='${outcome.data.merchant}' amount=${outcome.data.amount}")
                try {
                    manager.deductTransaction(outcome.data)
                    Log.i(TAG, "TRANSACTION_SAVED id=${outcome.data.merchant} amount=${outcome.data.amount}")
                    // Notify React UI via WebView.evaluateJavascript (must run on main thread)
                    mainHandler.post { AppContainer.onNewTransaction?.run() }
                } catch (e: Exception) {
                    Log.e(TAG, "TRANSACTION_FAILED merchant='${outcome.data.merchant}'", e)
                }
            }
            is ParseOutcome.Error -> {
                Log.d(TAG, "PARSE_SKIP error=${outcome.error::class.simpleName} title='$title' msg='$message'")
            }
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        scope.cancel()
        Log.d(TAG, "PaymentNotificationListener destruído e escopo cancelado")
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification) {
        super.onNotificationRemoved(sbn)
        // Não é necessário tratamento especial para remoção
    }
}
