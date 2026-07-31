package com.reliquum.app.data.local.entity

import androidx.room.Entity
import androidx.room.Index
import androidx.room.PrimaryKey

/**
 * Entidade que representa uma transação registrada.
 * Mantém um log append-only com índice cronológico descendente.
 *
 * @property id Chave primária auto-gerada
 * @property merchant Nome do comerciante/estabelecimento
 * @property amount Valor da transação (sempre positivo, em Double para precisão)
 * @property timestamp Unix timestamp em milissegundos
 * @property resultingBalance Saldo resultante após esta transação (em Double)
 * @property category Categoria da transação
 * @property isExpense true = despesa (débito), false = receita (crédito)
 */
@Entity(
    tableName = "transactions",
    indices = [Index(value = ["timestamp"], orders = [Index.Order.DESC])]
)
data class Transaction(
    val merchant: String,
    val amount: Double,
    val timestamp: Long,
    val resultingBalance: Double,
    @PrimaryKey(autoGenerate = true)
    val id: Long = 0,
    val category: String = "other",
    val isExpense: Boolean = true
)
