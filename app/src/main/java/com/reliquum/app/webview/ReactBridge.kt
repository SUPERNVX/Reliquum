package com.reliquum.app.webview

import android.content.Context
import android.util.Log
import android.webkit.JavascriptInterface
import com.reliquum.app.data.local.entity.Transaction
import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import com.reliquum.app.domain.manager.BalanceManager
import com.reliquum.app.domain.model.ParseResult
import com.reliquum.app.service.BridgeCache
import com.reliquum.app.service.ServiceController
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeout
import org.json.JSONArray
import org.json.JSONObject

class ReactBridge(
    private val context: Context,
    private val balanceManager: BalanceManager,
    private val balanceRepo: BalanceRepository,
    private val transactionRepository: TransactionRepository,
    private val serviceController: ServiceController,
    private val bridgeCache: BridgeCache? = null,
    private val onExportCsv: ((csvContent: String, fileName: String) -> Unit)? = null
) {
    companion object {
        const val NAME = "ReliquumBridge"
        private const val TAG = "ReactBridge"
    }

    // ── Balance ─────────────────────────────────────────────────────────────

    @JavascriptInterface
    fun getBalance(): String {
        return try {
            // Read from cache (instant, no blocking) or fallback to DB
            val balance = bridgeCache?.getBalance()
                ?: runBlocking(Dispatchers.IO) { balanceManager.getBalanceFlow().first() }
            JSONObject().apply {
                put("success", true)
                put("balance", balance.toDouble())
            }.toString()
        } catch (e: Exception) {
            Log.e(TAG, "getBalance error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    @JavascriptInterface
    fun updateBalance(value: String) {
        try {
            val v = value.toDoubleOrNull()
            if (v != null && v >= 0) {
                runWrite {
                    balanceManager.updateBalance(v)
                    bridgeCache?.refresh()
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "updateBalance error", e)
        }
    }

    @JavascriptInterface
    fun getTransactions(): String {
        return try {
            // Read from cache (instant, no blocking) or fallback to DB
            val txs = bridgeCache?.getTransactions()
                ?: runBlocking(Dispatchers.IO) { transactionRepository.getAllTransactions().first() }
            val arr = JSONArray()
            txs.forEach { tx ->
                arr.put(transactionToJson(tx))
            }
            JSONObject().apply {
                put("success", true)
                put("transactions", arr)
            }.toString()
        } catch (e: Exception) {
            Log.e(TAG, "getTransactions error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    // ── Monitoring ──────────────────────────────────────────────────────────

    @JavascriptInterface
    fun isMonitoring(): String {
        return JSONObject().apply {
            put("monitoring", serviceController.isServiceRunning())
        }.toString()
    }

    @JavascriptInterface
    fun toggleMonitoring(): String {
        return try {
            if (serviceController.isServiceRunning()) {
                serviceController.stopForegroundService()
                JSONObject().apply { put("success", true); put("monitoring", false) }.toString()
            } else {
                if (!serviceController.isNotificationAccessGranted()) {
                    JSONObject().apply {
                        put("success", false)
                        put("error", "notification_access_required")
                        put("message", "Enable notification access in Settings")
                    }.toString()
                } else {
                    serviceController.startForegroundService()
                    JSONObject().apply { put("success", true); put("monitoring", true) }.toString()
                }
            }
        } catch (e: Exception) {
            Log.e(TAG, "toggleMonitoring error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    // ── Permissions ─────────────────────────────────────────────────────────

    @JavascriptInterface
    fun isNotificationAccessGranted(): String {
        return JSONObject().apply {
            put("granted", serviceController.isNotificationAccessGranted())
        }.toString()
    }

    @JavascriptInterface
    fun openNotificationSettings() {
        serviceController.openNotificationSettings()
    }

    // ── Install Detection ─────────────────────────────────────────────────

    /**
     * Returns the app's first install time (epoch millis).
     * This is a system property managed by Android PackageManager
     * and changes when the app is reinstalled (even if localStorage
     * persists in WebView). Used by React to detect reinstalls
     * and clear stale localStorage data.
     */
    @JavascriptInterface
    fun getAppInstallTime(): String {
        return try {
            val info = context.packageManager.getPackageInfo(context.packageName, 0)
            JSONObject().apply {
                put("success", true)
                put("installTime", info.firstInstallTime)
            }.toString()
        } catch (e: Exception) {
            Log.e(TAG, "getAppInstallTime error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    // ── Delete Transaction ──────────────────────────────────────────────

    /**
     * Deletes a transaction from Room DB by its ID and reverses its effect on the balance.
     */
    @JavascriptInterface
    fun deleteTransaction(id: String): String {
        return try {
            val txId = id.toLongOrNull()
            if (txId == null) {
                return JSONObject().apply {
                    put("success", false)
                    put("error", "Invalid transaction ID")
                }.toString()
            }
            var tx: Transaction? = null
            runWrite {
                tx = transactionRepository.getById(txId)
                    ?: transactionRepository.getByTimestamp(txId)
                tx?.let { t ->
                    balanceRepo.executeInTransaction {
                        val currentBalance = balanceManager.getBalanceFlow().first()
                        val restoredBalance = if (t.isExpense) {
                            currentBalance + t.amount
                        } else {
                            currentBalance - t.amount
                        }
                        balanceManager.updateBalance(restoredBalance)
                        transactionRepository.deleteById(t.id)
                    }
                }
                bridgeCache?.refresh()
            }
            if (tx != null) {
                JSONObject().apply { put("success", true) }.toString()
            } else {
                JSONObject().apply {
                    put("success", false)
                    put("error", "Transaction not found")
                }.toString()
            }
        } catch (e: Exception) {
            Log.e(TAG, "deleteTransaction error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    // ── Update Transaction Category ─────────────────────────────────────

    /**
     * Updates the category of a transaction in Room DB.
     */
    @JavascriptInterface
    fun updateTransactionCategory(id: String, category: String): String {
        return try {
            val txId = id.toLongOrNull()
            if (txId == null) {
                return JSONObject().apply {
                    put("success", false)
                    put("error", "Invalid transaction ID")
                }.toString()
            }
            runWrite {
                transactionRepository.updateCategory(txId, category)
                bridgeCache?.refresh()
            }
            JSONObject().apply { put("success", true) }.toString()
        } catch (e: Exception) {
            Log.e(TAG, "updateTransactionCategory error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    // ── Record Transaction ────────────────────────────────────────────────

    /**
     * Records a new expense transaction by deducting from balance
     * AND saving the transaction record in Room DB (atomic).
     */
    @JavascriptInterface
    fun recordTransaction(merchant: String, amount: String, category: String = "other"): String {
        return recordTransactionImpl(merchant, amount, category, 0L)
    }

    /**
     * Overload with explicit timestamp (epoch millis, e.g. CSV import).
     * Falls back to now when the timestamp is invalid.
     */
    @JavascriptInterface
    fun recordTransaction(merchant: String, amount: String, category: String, timestamp: String): String {
        return recordTransactionImpl(merchant, amount, category, timestamp.toLongOrNull() ?: 0L)
    }

    private fun recordTransactionImpl(merchant: String, amount: String, category: String, timestamp: Long): String {
        return try {
            val amt = amount.toDoubleOrNull()
            if (amt == null || amt <= 0) {
                return JSONObject().apply {
                    put("success", false)
                    put("error", "Invalid amount")
                }.toString()
            }
            val result = ParseResult(
                merchant = if (merchant.isBlank()) "Manual entry" else merchant,
                amount = amt,
                timestamp = if (timestamp > 0) timestamp else System.currentTimeMillis(),
                category = category
            )
            runWrite {
                balanceManager.deductTransaction(result)
                try { bridgeCache?.refresh() } catch (_: Exception) { /* Flow collectors will sync */ }
            }
            JSONObject().apply { put("success", true) }.toString()
        } catch (e: Exception) {
            Log.e(TAG, "recordTransaction error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    // ── Income Transaction ─────────────────────────────────────────────────

    /**
     * Records an income transaction: saves the transaction record
     * AND updates the balance in Room DB (atomic).
     *
     * Unlike recordTransaction (which deducts), this ADDS to the balance.
     */
    @JavascriptInterface
    fun addIncomeTransaction(merchant: String, amount: String, category: String = "other"): String {
        return addIncomeTransactionImpl(merchant, amount, category, 0L)
    }

    /**
     * Overload with explicit timestamp (epoch millis, e.g. CSV import).
     * Falls back to now when the timestamp is invalid.
     */
    @JavascriptInterface
    fun addIncomeTransaction(merchant: String, amount: String, category: String, timestamp: String): String {
        return addIncomeTransactionImpl(merchant, amount, category, timestamp.toLongOrNull() ?: 0L)
    }

    private fun addIncomeTransactionImpl(merchant: String, amount: String, category: String, timestamp: Long): String {
        return try {
            val amt = amount.toDoubleOrNull()
            if (amt == null || amt <= 0) {
                return JSONObject().apply {
                    put("success", false)
                    put("error", "Invalid amount")
                }.toString()
            }
            runWrite {
                balanceRepo.executeInTransaction {
                    val currentBalance = balanceManager.getBalanceFlow().first()
                    val newBalance = currentBalance + amt
                    balanceManager.updateBalance(newBalance)
                    transactionRepository.insert(
                        Transaction(
                            merchant = if (merchant.isBlank()) "Manual income" else merchant,
                            amount = amt,
                            timestamp = if (timestamp > 0) timestamp else System.currentTimeMillis(),
                            resultingBalance = newBalance,
                            isExpense = false,
                            category = category
                        )
                    )
                }
                bridgeCache?.refresh()
            }
            JSONObject().apply { put("success", true) }.toString()
        } catch (e: Exception) {
            Log.e(TAG, "addIncomeTransaction error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    // ── Update Transaction (merchant / amount / timestamp) ───────────────

    /**
     * Updates an existing transaction's merchant, amount and timestamp,
     * adjusting the global balance by the signed delta (atomic).
     *
     * Delta math: newBalance = current - signedOld + signedNew, where
     * signed = -amount for expenses, +amount for income.
     */
    @JavascriptInterface
    fun updateTransaction(id: String, merchant: String, amount: String, timestamp: String): String {
        return try {
            val txId = id.toLongOrNull()
            val amt = amount.toDoubleOrNull()
            val ts = timestamp.toLongOrNull()
            if (txId == null || amt == null || amt <= 0 || ts == null || ts <= 0) {
                return JSONObject().apply {
                    put("success", false)
                    put("error", "Invalid id, amount or timestamp")
                }.toString()
            }
            val name = if (merchant.isBlank()) "Manual entry" else merchant.trim()
            var found = false
            runWrite {
                val t = transactionRepository.getById(txId)
                    ?: transactionRepository.getByTimestamp(txId)
                if (t == null) {
                    Log.w(TAG, "updateTransaction: not found id=$id")
                    return@runWrite
                }
                found = true
                balanceRepo.executeInTransaction {
                    val currentBalance = balanceManager.getBalanceFlow().first()
                    val signedOld = if (t.isExpense) -t.amount else t.amount
                    val signedNew = if (t.isExpense) -amt else amt
                    balanceManager.updateBalance(currentBalance - signedOld + signedNew)
                    transactionRepository.updateFields(t.id, name, amt, ts)
                }
                bridgeCache?.refresh()
            }
            if (found) {
                JSONObject().apply { put("success", true) }.toString()
            } else {
                JSONObject().apply {
                    put("success", false)
                    put("error", "Transaction not found")
                }.toString()
            }
        } catch (e: Exception) {
            Log.e(TAG, "updateTransaction error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    // ── Helpers ─────────────────────────────────────────────────────────────

    /**
     * Resets all data: clears Room DB (transactions + balance) and resets to defaults.
     */
    @JavascriptInterface
    fun resetAllData(): String {
        return try {
            runWrite {
                balanceManager.resetAll()
                bridgeCache?.refresh()
            }
            JSONObject().apply { put("success", true) }.toString()
        } catch (e: Exception) {
            Log.e(TAG, "resetAllData error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    // ── Export CSV (via Storage Access Framework picker) ──────────────────

    /**
     * Hands CSV content to the Activity, which opens the system file picker
     * (ACTION_CREATE_DOCUMENT) so the user chooses where to save.
     * The actual write happens in MainActivity when the picker returns.
     */
    @JavascriptInterface
    fun exportCsv(csvContent: String, fileName: String): String {
        return try {
            val handler = onExportCsv
            if (handler == null) {
                return JSONObject().apply {
                    put("success", false)
                    put("error", "not_available")
                }.toString()
            }
            if (csvContent.isBlank()) {
                return JSONObject().apply {
                    put("success", false)
                    put("error", "Empty CSV")
                }.toString()
            }
            val safeName = fileName.ifBlank { "reliquum-statement.csv" }
            handler(csvContent, safeName)
            JSONObject().apply {
                put("success", true)
                put("mode", "picker")
            }.toString()
        } catch (e: Exception) {
            Log.e(TAG, "exportCsv error", e)
            JSONObject().apply {
                put("success", false)
                put("error", e.message ?: "Unknown error")
            }.toString()
        }
    }

    /**
     * Executes a write operation with a timeout safety net.
     * Prevents deadlocks if Room operations hang.
     */
    private fun <T> runWrite(block: suspend () -> T): T {
        return runBlocking(Dispatchers.IO) {
            withTimeout(BridgeCache.WRITE_TIMEOUT_MS) { block() }
        }
    }

    private fun transactionToJson(tx: Transaction): JSONObject {
        val date = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.US)
            .format(Date(tx.timestamp))
        return JSONObject().apply {
            put("id", tx.id)
            put("merchant", tx.merchant)
            put("amount", tx.amount.toDouble())
            put("timestamp", tx.timestamp)
            put("date", date)
            put("resultingBalance", tx.resultingBalance.toDouble())
            put("category", tx.category)
            put("isExpense", tx.isExpense)
        }
    }
}
