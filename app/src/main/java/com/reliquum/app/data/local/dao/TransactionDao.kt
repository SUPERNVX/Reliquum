package com.reliquum.app.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.Query
import com.reliquum.app.data.local.entity.Transaction
import kotlinx.coroutines.flow.Flow

/**
 * DAO responsável pelo acesso ao histórico de transações.
 * O banco mantém um log append-only, onde novas transações
 * são sempre inseridas e nunca removidas ou alteradas.
 */
@Dao
interface TransactionDao {

    /**
     * Insere uma nova transação no histórico.
     */
    @Insert
    suspend fun insert(transaction: Transaction)

    /**
     * Retorna todas as transações em ordem cronológica descendente
     * (mais recentes primeiro), como um Flow observável.
     */
    @Query("SELECT * FROM transactions ORDER BY timestamp DESC")
    fun getAllTransactions(): Flow<List<Transaction>>

    /**
     * Deleta uma transação pelo seu ID.
     */
    @Query("DELETE FROM transactions WHERE id = :id")
    suspend fun deleteById(id: Long)

    /**
     * Atualiza a categoria de uma transação.
     */
    @Query("UPDATE transactions SET category = :cat WHERE id = :id")
    suspend fun updateCategory(id: Long, cat: String)

    /**
     * Atualiza os campos editáveis de uma transação (nome, valor, data).
     * O ajuste do saldo resultante é feito pelo chamador dentro da
     * mesma transação do banco (ver ReactBridge.updateTransaction).
     */
    @Query("UPDATE transactions SET merchant = :merchant, amount = :amount, timestamp = :timestamp WHERE id = :id")
    suspend fun updateFields(id: Long, merchant: String, amount: Double, timestamp: Long)

    /**
     * Retorna uma transação pelo seu ID.
     */
    @Query("SELECT * FROM transactions WHERE id = :id")
    suspend fun getById(id: Long): Transaction?

    /**
     * Retorna a transação mais próxima do timestamp informado (tolerância ±100ms).
     * Usado como fallback quando o ID do React (Date.now) não corresponde
     * ao ID auto-gerado do Room, devido à diferença de milissegundos.
     */
    @Query("SELECT * FROM transactions WHERE ABS(timestamp - :timestamp) < 100 ORDER BY ABS(timestamp - :timestamp) ASC LIMIT 1")
    suspend fun getByTimestamp(timestamp: Long): Transaction?

    /**
     * Deleta todas as transações.
     */
    @Query("DELETE FROM transactions")
    suspend fun deleteAll()
}
