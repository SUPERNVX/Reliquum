package com.reliquum.app.data.local.entity

import androidx.room.Entity
import androidx.room.PrimaryKey

/**
 * Entidade que armazena o saldo global atual.
 * Utiliza uma estrutura de linha única (id=1) para garantir
 * que apenas um registro de saldo exista por vez.
 */
@Entity(tableName = "balance")
data class BalanceEntity(
    @PrimaryKey
    val id: Int = 1,
    val amount: Double
)
