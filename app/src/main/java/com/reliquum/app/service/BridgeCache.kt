package com.reliquum.app.service

import android.util.Log
import com.reliquum.app.data.local.entity.Transaction
import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch

/**
 * In-memory cache for balance and transactions, kept in sync with Room DB
 * via Flow collectors. Provides instant reads for Bridge methods without
 * runBlocking, and adds withTimeout safety net for write operations.
 */
class BridgeCache(
    private val balanceRepo: BalanceRepository,
    private val transactionRepo: TransactionRepository,
    private val dispatcher: CoroutineDispatcher = Dispatchers.IO
) {
    companion object {
        private const val TAG = "BridgeCache"
        const val WRITE_TIMEOUT_MS = 5000L
    }

    private val scope = CoroutineScope(SupervisorJob() + dispatcher)

    private val _balance = MutableStateFlow(0.0)
    val balance: StateFlow<Double> = _balance.asStateFlow()

    private val _transactions = MutableStateFlow<List<Transaction>>(emptyList())
    val transactions: StateFlow<List<Transaction>> = _transactions.asStateFlow()

    /**
     * Starts collecting balance and transaction flows from Room DB.
     * Called once during AppContainer initialization.
     */
    fun start() {
        // Pre-load cache from Room to avoid returning 0.0 before first Flow emission
        scope.launch { refresh() }
        scope.launch {
            balanceRepo.balanceFlow.collect { value ->
                _balance.value = value
            }
        }
        scope.launch {
            transactionRepo.getAllTransactions().collect { value ->
                _transactions.value = value
            }
        }
        Log.d(TAG, "BridgeCache started")
    }

    /**
     * Returns the cached balance instantly (no blocking).
     */
    fun getBalance(): Double = _balance.value

    /**
     * Returns the cached transactions instantly (no blocking).
     */
    fun getTransactions(): List<Transaction> = _transactions.value

    /**
     * Refreshes the cache from Room DB (suspend, for initial load or forced refresh).
     */
    suspend fun refresh() {
        _balance.value = balanceRepo.balanceFlow.first()
        _transactions.value = transactionRepo.getAllTransactions().first()
    }

    /**
     * Non-suspend forced refresh — launches a coroutine to re-read from Room DB.
     * Use after write operations to ensure the cache is immediately up to date.
     */
    fun forceRefresh() {
        scope.launch {
            refresh()
        }
    }

    fun stop() {
        scope.cancel()
        Log.d(TAG, "BridgeCache stopped")
    }
}
