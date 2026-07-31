package com.reliquum.app.domain.model

/**
 * Selo selado que representa os possíveis erros durante o parsing
 * de notificações do Samsung Pay.
 */
sealed class ParseError {

    /**
     * O texto da notificação não corresponde ao formato esperado.
     * Nenhum padrão de valor monetário foi encontrado.
     */
    data object InvalidFormat : ParseError()

    /**
     * O valor monetário extraído não pôde ser convertido para Double.
     * Pode conter caracteres não numéricos após a limpeza.
     */
    data object InvalidAmount : ParseError()

    /**
     * Campos obrigatórios (título ou mensagem) estão vazios.
     */
    data object EmptyFields : ParseError()

    /**
     * A notificação não representa uma compra no estabelecimento
     * (ex: transferência Pix recebida, cupom de desconto, promoção).
     * O texto contém indicadores de renda/transferência ou promoção.
     */
    data object NonPurchase : ParseError()
}
