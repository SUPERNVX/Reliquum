package com.reliquum.app.domain.manager

import android.util.Log
import com.reliquum.app.data.local.entity.Transaction
import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import com.reliquum.app.domain.model.ParseResult
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow

/**
 * Implementação do [BalanceManager] que orquestra as operações
 * de saldo utilizando os repositórios de dados.
 *
 * Características:
 * - Dedução atômica via transação do Room
 * - Retry automático em caso de falha (1 tentativa com 100ms de delay)
 * - Flows reativos para atualização automática da UI
 * - Verificação de performance (< 50ms para operações de banco)
 */
class BalanceManagerImpl(
    private val balanceRepo: BalanceRepository,
    private val transactionRepo: TransactionRepository
) : BalanceManager {

    companion object {
        private const val TAG = "BalanceManager"
        private const val MAX_DB_OPERATION_MS = 50L
        private const val RETRY_DELAY_MS = 100L
    }

    override suspend fun deductTransaction(transaction: ParseResult) {
        val startTime = System.currentTimeMillis()

        try {
            executeDeduction(transaction)
        } catch (e: Exception) {
            Log.w(TAG, "Falha na primeira tentativa de dedução. Tentando novamente...", e)
            delay(RETRY_DELAY_MS)
            try {
                executeDeduction(transaction)
            } catch (e2: Exception) {
                Log.e(TAG, "Falha na dedução após retry", e2)
                throw e2
            }
        }

        val elapsed = System.currentTimeMillis() - startTime
        if (elapsed > MAX_DB_OPERATION_MS) {
            Log.w(TAG, "Operação de banco excedeu limite de ${MAX_DB_OPERATION_MS}ms: ${elapsed}ms")
        }
    }

    /**
     * Executa a dedução atômica do saldo dentro de uma transação.
     * - Lê o saldo atual
     * - Subtrai o valor da transação
     * - Persiste o novo saldo
     * - Insere o registro da transação no histórico
     */
    private suspend fun executeDeduction(transaction: ParseResult) {
        balanceRepo.executeInTransaction {
            val currentBalance = balanceRepo.getBalance()
            val newBalance = currentBalance - transaction.amount

            balanceRepo.setBalance(newBalance)

            transactionRepo.insert(
                Transaction(
                    merchant = transaction.merchant,
                    amount = transaction.amount,
                    timestamp = transaction.timestamp,
                    resultingBalance = newBalance,
                    category = transaction.category,
                    isExpense = true
                )
            )
        }
    }

    override suspend fun updateBalance(newBalance: Double) {
        balanceRepo.setBalance(newBalance)
    }

    override fun getBalanceFlow(): Flow<Double> = balanceRepo.balanceFlow

    override fun getTransactionsFlow(): Flow<List<Transaction>> =
        transactionRepo.getAllTransactions()

    override suspend fun resetAll() {
        balanceRepo.executeInTransaction {
            transactionRepo.deleteAll()
            balanceRepo.setBalance(0.0)
        }
    }
}
