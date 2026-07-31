package com.reliquum.app.domain.model

/**
 * Selo selado que representa o resultado de uma operação de parsing.
 * Similar ao `Result<T>` do Kotlin, mas com suporte a [ParseError]
 * como tipo de erro separado (ao contrário do `Result` padrão do
 * Kotlin que usa `exception` como único tipo de falha).
 *
 * @param T Tipo do valor em caso de sucesso
 */
sealed class ParseOutcome<out T> {

    /**
     * Operação de parsing bem-sucedida.
     *
     * @param data Dados extraídos e validados
     */
    data class Success<T>(val data: T) : ParseOutcome<T>()

    /**
     * Operação de parsing falhou.
     *
     * @param error Tipo do erro ocorrido
     */
    data class Error(val error: ParseError) : ParseOutcome<Nothing>()
}
