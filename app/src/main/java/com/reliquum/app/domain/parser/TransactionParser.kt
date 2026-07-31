package com.reliquum.app.domain.parser

import com.reliquum.app.domain.model.ParseOutcome
import com.reliquum.app.domain.model.ParseResult

/**
 * Interface do componente responsável por extrair e validar
 * dados de transações a partir de notificações do Samsung Pay.
 *
 * O parser deve completar a operação dentro de 50ms para garantir
 * a eficiência de bateria do sistema orientado a eventos.
 */
interface TransactionParser {

    /**
     * Analisa o título e a mensagem de uma notificação do Samsung Pay,
     * extraindo os dados estruturados da transação.
     *
     * @param title Título da notificação (nome do comerciante)
     * @param message Corpo da mensagem (contém o valor monetário)
     * @return [ParseOutcome] com [ParseOutcome.Success] em caso de sucesso
     *         ou [ParseOutcome.Error] em caso de falha
     */
    fun parse(title: String, message: String): ParseOutcome<ParseResult>
}
