package com.reliquum.app.data.repository

import com.reliquum.app.data.local.dao.TransactionDao
import com.reliquum.app.data.local.entity.Transaction
import kotlinx.coroutines.flow.Flow

/**
 * Repositório que abstrai o acesso ao histórico de transações.
 * Fornece operações de CRUD e consulta reativa.
 */
class TransactionRepository(
    private val transactionDao: TransactionDao
) {

    /**
     * Flow observável de todas as transações em ordem cronológica
     * descendente (mais recentes primeiro).
     */
    fun getAllTransactions(): Flow<List<Transaction>> =
        transactionDao.getAllTransactions()

    /**
     * Insere uma nova transação no histórico.
     */
    suspend fun insert(transaction: Transaction) {
        transactionDao.insert(transaction)
    }

    /**
     * Deleta uma transação pelo seu ID.
     */
    suspend fun deleteById(id: Long) {
        transactionDao.deleteById(id)
    }

    /**
     * Atualiza a categoria de uma transação.
     */
    suspend fun updateCategory(id: Long, cat: String) {
        transactionDao.updateCategory(id, cat)
    }

    /**
     * Atualiza nome, valor e timestamp de uma transação.
     */
    suspend fun updateFields(id: Long, merchant: String, amount: Double, timestamp: Long) {
        transactionDao.updateFields(id, merchant, amount, timestamp)
    }

    /**
     * Retorna uma transação pelo seu ID.
     */
    suspend fun getById(id: Long): Transaction? {
        return transactionDao.getById(id)
    }

    /**
     * Retorna a transação mais recente com o timestamp informado.
     * Usado como fallback quando o ID do React não corresponde ao ID do Room.
     */
    suspend fun getByTimestamp(timestamp: Long): Transaction? {
        return transactionDao.getByTimestamp(timestamp)
    }

    suspend fun deleteAll() {
        transactionDao.deleteAll()
    }
}
