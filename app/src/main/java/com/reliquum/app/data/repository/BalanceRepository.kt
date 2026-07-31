package com.reliquum.app.data.repository

import androidx.room.RoomDatabase
import androidx.room.withTransaction
import com.reliquum.app.data.local.dao.BalanceDao
import com.reliquum.app.data.local.entity.BalanceEntity
import kotlinx.coroutines.flow.Flow

/**
 * Repositório que abstrai o acesso aos dados de saldo.
 * Fornece operações de leitura/escrita reativas e síncronas,
 * além de suporte a transações atômicas via [withTransaction].
 */
class BalanceRepository(
    private val balanceDao: BalanceDao,
    private val database: RoomDatabase
) {

    /**
     * Flow observável do saldo atual. Emite automaticamente
     * quando o saldo é alterado no banco de dados.
     */
    val balanceFlow: Flow<Double> = balanceDao.getBalanceFlow()

    /**
     * Retorna o saldo atual em chamada suspensa.
     * Se não houver registro, retorna 0.0.
     */
    suspend fun getBalance(): Double = balanceDao.getBalance()

    /**
     * Atualiza o saldo no banco de dados.
     */
    suspend fun setBalance(amount: Double) {
        balanceDao.setBalance(BalanceEntity(amount = amount))
    }

    /**
     * Executa um bloco de código dentro de uma transação do banco.
     * Garante atomicidade: ou todas as operações são executadas,
     * ou nenhuma é persistida.
     */
    suspend fun <T> executeInTransaction(block: suspend () -> T): T {
        return database.withTransaction(block)
    }

    suspend fun deleteAll() {
        balanceDao.deleteAll()
    }
}
