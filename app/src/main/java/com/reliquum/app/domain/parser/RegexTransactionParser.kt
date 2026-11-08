package com.reliquum.app.domain.parser

import android.util.Log
import com.reliquum.app.domain.model.ParseError
import com.reliquum.app.domain.model.ParseOutcome
import com.reliquum.app.domain.model.ParseResult

/**
 * Implementação do [TransactionParser] baseada em expressões regulares.
 *
 * A regex extrai padrões monetários nos formatos:
 * - R$ 1.234,56
 * - $1,234.56
 * - USD 3,78 (Samsung Wallet em moeda estrangeira, ex: "CRMH FOOD SERVICES USD  3,78")
 * - R$123,45
 *
 * O parser remove símbolos monetários, converte para Double e valida
 * que a operação completa em menos de 50ms.
 */
class RegexTransactionParser : TransactionParser {

    companion object {
        private const val TAG = "RegexTransactionParser"
        private const val MAX_PARSING_TIME_MS = 50L

        /**
         * Regex que captura valores monetários.
         * Aceita:
         * - "R$" opcional
         * - "$" opcional
         * - "USD" (Samsung Wallet em moeda estrangeira, case-insensitive)
         * - Espaço opcional
         * - Números com separadores opcionais (, ou .)
         * - Parte decimal opcional
         */
        private val AMOUNT_REGEX = Regex("""(?:R\$|\$|USD)\s*([\d.,]+)""", RegexOption.IGNORE_CASE)

        /**
         * Palavras-chave que indicam que a notificação NÃO é uma compra
         * no estabelecimento (transferência Pix recebida, depósito, etc).
         * Qualquer ocorrência rejeita a notificação como transação.
         */
        private val INCOME_TRANSFER_KEYWORDS = listOf(
            "recebeu", "recebido", "transferência", "transferencia",
            "transferido", "pix", "creditado", "crédito recebido",
            "depósito", "deposito", "entrou na sua conta", "caiu na sua conta"
        )

        /**
         * Palavras-chave que indicam promoção/cupom/desconto,
         * não uma compra real.
         */
        private val PROMO_KEYWORDS = listOf(
            "cupom", "desconto", "promoção", "promocao", "promocional",
            "economize", "economia", "cashback", "oferta", "aproveite",
            "ganhe", "ganhou", "ganhar", "off "
        )
    }

    override fun parse(title: String, message: String): ParseOutcome<ParseResult> {
        val startTime = System.currentTimeMillis()

        // Validação do título (nome do comerciante)
        val merchant = title.trim()
        if (merchant.isEmpty()) {
            Log.w(TAG, "Falha no parsing: título vazio")
            return ParseOutcome.Error(ParseError.EmptyFields)
        }

        // Validação da mensagem
        val cleanedMessage = message.trim()
        if (cleanedMessage.isEmpty()) {
            Log.w(TAG, "Falha no parsing: mensagem vazia")
            return ParseOutcome.Error(ParseError.EmptyFields)
        }

        // Rejeição de notificações que NÃO são compras no estabelecimento
        // (Pix recebido, transferência, cupom de desconto, promoção, etc).
        if (isNonPurchase(cleanedMessage)) {
            Log.d(TAG, "Falha no parsing: notificação não é uma compra - mensagem: $cleanedMessage")
            return ParseOutcome.Error(ParseError.NonPurchase)
        }

        // Extração do valor monetário via Regex
        val matchResult = AMOUNT_REGEX.find(cleanedMessage)
            ?: return ParseOutcome.Error(ParseError.InvalidFormat).also {
                Log.w(TAG, "Falha no parsing: formato inválido - mensagem: $cleanedMessage")
            }

        // Limpeza dos símbolos monetários e normalização do separador decimal
        val rawAmount = matchResult.groupValues[1]
        val cleanedAmount = if (rawAmount.contains(",")) {
            // Formato brasileiro (ex: 1.234,56)
            // Remove pontos como separadores de milhar, depois converte vírgula para ponto decimal
            rawAmount
                .replace(".", "")
                .replace(",", ".")
        } else {
            // Formato internacional (ex: 29.99, $0.99)
            rawAmount
        }
            .trim()

        // Conversão para Double
        val amount = cleanedAmount.toDoubleOrNull()
            ?: return ParseOutcome.Error(ParseError.InvalidAmount).also {
                Log.w(TAG, "Falha no parsing: valor inválido - $cleanedAmount")
            }

        // Verificação de performance
        val elapsed = System.currentTimeMillis() - startTime
        if (elapsed > MAX_PARSING_TIME_MS) {
            Log.w(TAG, "Parsing excedeu limite de ${MAX_PARSING_TIME_MS}ms: ${elapsed}ms")
        }

        return ParseOutcome.Success(
            ParseResult(
                merchant = merchant,
                amount = amount,
                timestamp = System.currentTimeMillis()
            )
        )
    }

    /**
     * Verifica se a mensagem contém indicadores de que a notificação
     * não representa uma compra em estabelecimento (transferência Pix
     * recebida, depósito, cupom de desconto, promoção, etc).
     */
    private fun isNonPurchase(text: String): Boolean {
        val lower = text.lowercase()
        // Keywords de transferência/renda
        val incomeMatch = listOf(
            "recebeu", "recebido", "transferencia", "transferido",
            "creditado", "deposito", "depositado",
            "entrou na sua conta", "caiu na sua conta"
        ).any { lower.contains(it) }
        if (incomeMatch) return true

        // "pix" como palavra isolada (evita falso positivo tipo "pixel")
        if (Regex("""\bpix\b""").containsMatchIn(lower)) return true

        // Keywords de promoção/cupom/desconto
        val promoMatch = listOf(
            "cupom", "desconto", "promocao", "promocional",
            "economize", "economia", "cashback", "aproveite",
            "ganhe", "ganhou", "ganhar", "oferta"
        ).any { lower.contains(it) }
        if (promoMatch) return true

        // "off" como palavra isolada (ex: "50% OFF")
        return Regex("""\b(?:off|save)\b""").containsMatchIn(lower)
    }
}
