package com.reliquum.app.domain.model

/**
 * Resultado bem-sucedido do parsing de uma notificação.
 * Contém os dados estruturados extraídos da notificação do Samsung Pay.
 *
 * @property merchant Nome do comerciante extraído do título da notificação
 * @property amount Valor monetário em Double (precisão suficiente para valores financeiros)
 * @property timestamp Unix timestamp em milissegundos do momento do parsing
 */
data class ParseResult(
    val merchant: String,
    val amount: Double,
    val timestamp: Long,
    val category: String = "other"
)
