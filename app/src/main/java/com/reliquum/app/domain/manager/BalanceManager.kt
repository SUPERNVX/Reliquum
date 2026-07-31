package com.reliquum.app.domain.manager

import com.reliquum.app.data.local.entity.Transaction
import com.reliquum.app.domain.model.ParseResult
import kotlinx.coroutines.flow.Flow

/**
 * Interface do componente responsável por gerenciar o saldo global
 * e o histórico de transações.
 *
 * Fornece operações para:
 * - Dedução atômica de transações
 * - Atualização manual do saldo
 * - Observação reativa do saldo e histórico
 */
interface BalanceManager {

    /**
     * Deduz o valor de uma transação do saldo atual de forma atômica.
     * A operação combina a dedução do saldo e a inserção do registro
     * em uma única transação do banco de dados.
     *
     * @param transaction Dados da transação validada para dedução
     */
    suspend fun deductTransaction(transaction: ParseResult)

    /**
     * Atualiza o saldo manualmente para um novo valor.
     *
     * @param newBalance Novo valor de saldo (pode ser qualquer Double)
     */
    suspend fun updateBalance(newBalance: Double)

    /**
     * Retorna um Flow observável do saldo atual.
     * Emite sempre que o saldo é alterado no banco.
     */
    fun getBalanceFlow(): Flow<Double>

    /**
     * Retorna um Flow observável do histórico de transações
     * em ordem cronológica descendente.
     */
    fun getTransactionsFlow(): Flow<List<Transaction>>

    /**
     * Reseta todos os dados: remove todas as transações e zera o saldo.
     */
    suspend fun resetAll()
}
