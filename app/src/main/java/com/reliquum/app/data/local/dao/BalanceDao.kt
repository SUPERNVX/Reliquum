package com.reliquum.app.data.local.dao

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import com.reliquum.app.data.local.entity.BalanceEntity
import kotlinx.coroutines.flow.Flow

/**
 * DAO responsável pelo acesso aos dados de saldo.
 * Como a tabela [BalanceEntity] possui apenas uma linha (id=1),
 * as operações de leitura sempre retornam o saldo único.
 */
@Dao
interface BalanceDao {

    /**
     * Retorna um Flow observável do saldo atual.
     * Emite sempre que o valor no banco é alterado.
     */
    @Query("SELECT COALESCE(amount, 0) FROM balance WHERE id = 1")
    fun getBalanceFlow(): Flow<Double>

    /**
     * Retorna o saldo atual em uma chamada suspensa única.
     * Se nenhum registro existir, retorna 0.0.
     */
    @Query("SELECT COALESCE(amount, 0) FROM balance WHERE id = 1")
    suspend fun getBalance(): Double

    /**
     * Insere ou atualiza o saldo.
     * Usa OnConflictStrategy.REPLACE para atualizar a única linha.
     */
    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun setBalance(balance: BalanceEntity)

    @Query("DELETE FROM balance")
    suspend fun deleteAll()
}
