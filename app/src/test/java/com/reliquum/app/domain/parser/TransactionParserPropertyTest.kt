package com.reliquum.app.domain.parser

import com.reliquum.app.domain.model.ParseError
import com.reliquum.app.domain.model.ParseOutcome
import io.kotest.assertions.throwables.shouldNotThrowAny
import io.kotest.property.Arb
import io.kotest.property.arbitrary.Codepoint
import io.kotest.property.arbitrary.alphanumeric
import io.kotest.property.arbitrary.arbitrary
import io.kotest.property.arbitrary.double
import io.kotest.property.arbitrary.list
import io.kotest.property.arbitrary.string
import io.kotest.property.checkAll
import kotlinx.coroutines.runBlocking
import org.junit.Before
import org.junit.Test
import kotlin.math.abs

/**
 * Testes baseados em propriedades do [RegexTransactionParser].
 *
 * Valida as seguintes propriedades universais:
 * - Property 5: Round-trip (formatar → parsear → mesmo resultado)
 * - Property 6: Rejeição de formatos inválidos
 * - Property 7: Limpeza de símbolos monetários
 *
 * Feature: reliquum-app
 * Validates: Requirements 4.3, 3.1, 3.2, 3.3, 3.4, 3.5, 4.2
 */
class TransactionParserPropertyTest {

    private lateinit var parser: RegexTransactionParser

    @Before
    fun setup() {
        parser = RegexTransactionParser()
    }

    // =========================================================================
    // Custom Arbitraries (Geradores de dados aleatórios)
    // =========================================================================

    /**
     * Gera nomes de comerciante válidos (alfanuméricos com espaços).
     */
    private fun Arb.Companion.merchantName(): Arb<String> = arbitrary {
        val nameParts = Arb.list(Arb.string(3..15, Codepoint.alphanumeric()), 1..3).bind()
        nameParts.joinToString(" ")
    }

    /**
     * Gera valores monetários Double positivos típicos de transações.
     */
    private fun Arb.Companion.transactionAmount(): Arb<Double> =
        Arb.double(0.01..9999.99)

    /**
     * Gera strings de notificação formatadas como o Samsung Pay usaria.
     * Exemplos: "R$ 15,50", "$29.99", "R$1.234,56"
     */
    private fun Arb.Companion.formattedAmount(): Arb<String> = arbitrary {
        val amount = Arb.transactionAmount().bind()
        formatAmountForTest(amount)
    }

    /**
     * Gera notificações completas (título + mensagem) para round-trip.
     */
    private data class TestNotification(val title: String, val message: String)

    private fun Arb.Companion.validNotification(): Arb<TestNotification> = arbitrary {
        val merchant = Arb.merchantName().bind()
        val amountMessage = Arb.formattedAmount().bind()
        val messagePrefix = listOf(
            "Pagamento de $amountMessage aprovado",
            "$amountMessage na sua compra",
            "$amountMessage",
            "Compra de $amountMessage - Obrigado",
            "$amountMessage em " + Arb.merchantName().bind()
        ).random()
        TestNotification(
            title = merchant,
            message = messagePrefix
        )
    }

    /**
     * Gera notificações inválidas (sem valor monetário, formato errado, etc.)
     */
    private fun Arb.Companion.invalidNotification(): Arb<TestNotification> = arbitrary {
        val invalidMessages = listOf(
            "",
            "   ",
            "Compra aprovada",
            "Obrigado por usar Samsung Pay",
            "Seu pagamento foi processado com sucesso",
            "abc",
            "R$ sem numero",
            "Voce gastou"
        )
        TestNotification(
            title = Arb.merchantName().bind(),
            message = invalidMessages.random()
        )
    }

    // =========================================================================
    // Property 5: Round-Trip do Parser
    // =========================================================================

    /**
     * Property 5: Transaction Parser Round-Trip
     *
     * Para qualquer notificação válida do Samsung Pay, fazer o parsing
     * deve produzir um ParseResult com merchant não-vazio, amount > 0
     * e timestamp válido.
     *
     * Validates: Requirements 4.3, 3.1, 3.2, 3.3, 3.4
     */
    @Test
    fun `property 5 - valid notification always produces success with valid fields`() {
        runBlocking {
            checkAll(200, Arb.validNotification()) { notification ->
                val result = parser.parse(notification.title, notification.message)

                // Deve ser sucesso
                assert(result is ParseOutcome.Success) {
                    "Falhou para título='${notification.title}', mensagem='${notification.message}'"
                }

                val success = result as ParseOutcome.Success

                // Merchant não pode estar vazio
                assert(success.data.merchant.isNotBlank()) {
                    "Merchant vazio para título='${notification.title}'"
                }

                // Amount deve ser positivo
                assert(success.data.amount > 0) {
                    "Amount ${success.data.amount} não é positivo para '${notification.message}'"
                }

                // Timestamp deve ser razoável (entre 2020 e 2030)
                val minTs = 1577836800000L // 01/01/2020
                val maxTs = 1893456000000L // 01/01/2030
                assert(success.data.timestamp in minTs..maxTs) {
                    "Timestamp ${success.data.timestamp} fora do intervalo"
                }
            }
        }
    }

    /**
     * Property 5b: Parsing de amount formatado preserva o valor.
     *
     * Para qualquer valor Double V, formatá-lo como string monetária
     * e parsear deve produzir o mesmo valor V (com tolerância).
     */
    @Test
    fun `property 5b - parsing formatted amount preserves the value`() {
        runBlocking {
            checkAll(200, Arb.transactionAmount()) { amount ->
                val formatted = formatAmountForTest(amount)
                val result = parser.parse("Loja", formatted)

                assert(result is ParseOutcome.Success) {
                    "Falhou para amount=$amount formatado como '$formatted'"
                }

                val success = result as ParseOutcome.Success
                val parsedAmount = success.data.amount

                // O valor parseado deve ser igual ao original com tolerância de centavos
                val diff = abs(parsedAmount - amount)
                assert(diff < 0.02) {
                    "Diferença de $diff para amount=$amount, parsed=$parsedAmount"
                }
            }
        }
    }

    // =========================================================================
    // Property 6: Rejeição de Formatos Inválidos
    // =========================================================================

    /**
     * Property 6: Invalid Notification Format Rejection
     *
     * Para qualquer notificação que não contenha um valor monetário
     * válido, o parser deve retornar um erro.
     *
     * Validates: Requirements 3.5, 4.2
     */
    @Test
    fun `property 6 - invalid notification returns error`() {
        runBlocking {
            checkAll(100, Arb.invalidNotification()) { notification ->
                val result = parser.parse(notification.title, notification.message)

                assert(result is ParseOutcome.Error) {
                    "Deveria ser erro para mensagem='${notification.message}'"
                }
            }
        }
    }

    /**
     * Property 6b: Título vazio sempre retorna EmptyFields.
     */
    @Test
    fun `property 6b - empty title always returns EmptyFields error`() {
        runBlocking {
            checkAll(100, Arb.formattedAmount()) { message ->
                val result = parser.parse("", message)

                assert(result is ParseOutcome.Error) {
                    "Deveria ser erro para título vazio"
                }

                val error = result as ParseOutcome.Error
                assert(error.error == ParseError.EmptyFields) {
                    "Erro deveria ser EmptyFields, mas foi ${error.error}"
                }
            }
        }
    }

    /**
     * Property 6c: Mensagem vazia sempre retorna EmptyFields.
     */
    @Test
    fun `property 6c - empty message always returns EmptyFields error`() {
        runBlocking {
            checkAll(100, Arb.merchantName()) { merchant ->
                val result = parser.parse(merchant, "")

                assert(result is ParseOutcome.Error)
                val error = result as ParseOutcome.Error
                assert(error.error == ParseError.EmptyFields) {
                    "Erro deveria ser EmptyFields, mas foi ${error.error}"
                }
            }
        }
    }

    // =========================================================================
    // Property 7: Limpeza de Símbolos Monetários
    // =========================================================================

    /**
     * Property 7: Monetary Symbol Cleaning
     *
     * Para qualquer string contendo símbolos monetários,
     * o parser deve remover R$, $, espaços e produzir
     * um valor Double válido.
     *
     * Validates: Requirements 3.3, 3.4
     */
    @Test
    fun `property 7 - monetary symbols are cleaned and produce valid float`() {
        runBlocking {
            checkAll(200, Arb.transactionAmount()) { amount ->
                // Testa diferentes formatos com símbolos
                val formats = listOf(
                    "R$ ${"%.2f".format(amount).replace('.', ',')}",
                    "$${"%.2f".format(amount)}",
                    "R$ ${"%.2f".format(amount)}"
                )

                formats.forEach { formatted ->
                    val result = parser.parse("Loja", formatted)
                    assert(result is ParseOutcome.Success) {
                        "Falhou para formato '$formatted' (amount=$amount)"
                    }
                    val success = result as ParseOutcome.Success
                    val diff = abs(success.data.amount - amount)
                    assert(diff < 0.02) {
                        "Diferença de $diff para formato '$formatted' (amount=$amount, parsed=${success.data.amount})"
                    }
                }
            }
        }
    }

    // =========================================================================
    // Testes de Performance com Property Testing
    // =========================================================================

    /**
     * Property 6e: O parser nunca lança exceção.
     */
    @Test
    fun `property - parser never throws exceptions`() {
        runBlocking {
            checkAll(100, Arb.merchantName(), Arb.string(0..200, Codepoint.alphanumeric())) { merchant, message ->
                shouldNotThrowAny {
                    parser.parse(merchant, message)
                }
            }
        }
    }

    // =========================================================================
    // Utilitários
    // =========================================================================

    /**
     * Formata um Double para string monetária para teste.
     * Usa formato "R$ X,XX" com vírgula decimal (padrão brasileiro).
     */
    private fun formatAmountForTest(amount: Double): String {
        val formatted = "%.2f".format(amount)
        val withComma = formatted.replace('.', ',')
        // Se for valor grande (>999), adiciona separador de milhar
        return if (amount >= 1000) {
            val parts = withComma.split(",")
            val integerPart = parts[0]
            val withSeparator = integerPart
                .reversed()
                .chunked(3)
                .joinToString(".")
                .reversed()
            "R$ $withSeparator,${parts[1]}"
        } else {
            "R$ $withComma"
        }
    }
}
