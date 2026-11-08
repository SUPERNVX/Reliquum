package com.reliquum.app.domain.parser

import com.reliquum.app.domain.model.ParseError
import com.reliquum.app.domain.model.ParseOutcome
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/**
 * Testes unitários do [RegexTransactionParser].
 *
 * Cobre:
 * - Parsing bem-sucedido com vários formatos monetários
 * - Rejeição de entradas inválidas
 * - Cases de borda (valores zerados, grandes, decimais)
 * - Verificação de performance (< 50ms)
 *
 * Feature: reliquum-app
 * Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6
 */
class RegexTransactionParserTest {

    private lateinit var parser: RegexTransactionParser

    @Before
    fun setup() {
        parser = RegexTransactionParser()
    }

    // =========================================================================
    // Testes de Parsing Bem-Sucedido
    // =========================================================================

    @Test
    fun `parse valid notification with R$ format`() {
        val result = parser.parse("Starbucks", "R$ 15,50 na sua compra")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals("Starbucks", success.data.merchant)
        assertEquals(15.50, success.data.amount, 0.001)
    }

    @Test
    fun `parse valid notification with dollar format`() {
        val result = parser.parse("Amazon", "$29.99")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals("Amazon", success.data.merchant)
        assertEquals(29.99, success.data.amount, 0.001)
    }

    @Test
    fun `parse rejects notification without currency symbol`() {
        val result = parser.parse("Mercado", "123.45 aprovado")

        assertTrue(result is ParseOutcome.Error)
    }

    @Test
    fun `parse amount with thousands separator in Brazilian format`() {
        val result = parser.parse("Magalu", "R$ 1.234,56")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals("Magalu", success.data.merchant)
        assertEquals(1234.56, success.data.amount, 0.001)
    }

    @Test
    fun `parse integer amount without decimals`() {
        val result = parser.parse("Cinema", "R$ 50,00")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals(50.0, success.data.amount, 0.001)
    }

    @Test
    fun `parse amount with R$ attached without space`() {
        val result = parser.parse("Farmácia", "R$32,80")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals(32.80, success.data.amount, 0.001)
    }

    @Test
    fun `parse amount with leading and trailing whitespace in title`() {
        val result = parser.parse("  Ifood  ", "R$ 22,90")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals("Ifood", success.data.merchant)
        assertEquals(22.90, success.data.amount, 0.001)
    }

    @Test
    fun `parse zero amount`() {
        val result = parser.parse("Teste", "R$ 0,00")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals(0.0, success.data.amount, 0.001)
    }

    @Test
    fun `parse large amount`() {
        val result = parser.parse("Notebook Store", "R$ 9.999,99")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals(9999.99, success.data.amount, 0.001)
    }

    @Test
    fun `parse amount with only decimal digits`() {
        val result = parser.parse("App Store", "$0.99")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals(0.99, success.data.amount, 0.001)
    }

    // =========================================================================
    // Testes de Rejeição de Entradas Inválidas
    // =========================================================================

    @Test
    fun `reject empty title`() {
        val result = parser.parse("", "R$ 15,50")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.EmptyFields, error.error)
    }

    @Test
    fun `reject blank title`() {
        val result = parser.parse("   ", "R$ 15,50")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.EmptyFields, error.error)
    }

    @Test
    fun `reject empty message`() {
        val result = parser.parse("Starbucks", "")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.EmptyFields, error.error)
    }

    @Test
    fun `reject message without amount pattern`() {
        val result = parser.parse("Starbucks", "Compra aprovada")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.InvalidFormat, error.error)
    }

    @Test
    fun `reject message with only text`() {
        val result = parser.parse("Starbucks", "Obrigado por usar Samsung Pay")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.InvalidFormat, error.error)
    }

    @Test
    fun `reject message with malformed amount`() {
        val result = parser.parse("Loja", "R$ abc")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        // "R$ abc" não contém dígitos, então o regex não encontra padrão → InvalidFormat
        assertEquals(ParseError.InvalidFormat, error.error)
    }

    @Test
    fun `reject empty title and message`() {
        val result = parser.parse("", "")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.EmptyFields, error.error)
    }

    @Test
    fun `reject title only with no message`() {
        val result = parser.parse("Starbucks", "  ")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.EmptyFields, error.error)
    }

    // =========================================================================
    // Testes de Rejeição de Notificações Não-Comerciais
    // =========================================================================

    @Test
    fun `reject Pix transfer notification`() {
        val result = parser.parse("Nu", "Pix recebido no valor de R$ 100,00")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.NonPurchase, error.error)
    }

    @Test
    fun `reject received transfer notification`() {
        val result = parser.parse("Nubank", "Você recebeu uma transferência de R$ 50,00")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.NonPurchase, error.error)
    }

    @Test
    fun `reject deposit notification`() {
        val result = parser.parse("Banco", "Depósito de R$ 200,00 entrou na sua conta")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.NonPurchase, error.error)
    }

    @Test
    fun `reject coupon discount notification`() {
        val result = parser.parse("Promo Store", "Seu cupom de R$ 79,00 de desconto expira hoje")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.NonPurchase, error.error)
    }

    @Test
    fun `reject promotional offer notification`() {
        val result = parser.parse("Loja Virtual", "50% OFF para você, R$ 79,00")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.NonPurchase, error.error)
    }

    @Test
    fun `reject cashback notification`() {
        val result = parser.parse("Amazon", "Você ganhou R$ 10,00 de cashback")

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.NonPurchase, error.error)
    }

    // =========================================================================
    // Testes de Performance
    // =========================================================================

    @Test
    fun `parsing completes within 50ms`() {
        val startTime = System.currentTimeMillis()
        val iterations = 100

        repeat(iterations) {
            parser.parse("Starbucks", "R$ 15,50 na sua compra")
        }

        val elapsed = System.currentTimeMillis() - startTime
        val averageMs = elapsed.toDouble() / iterations
        assertTrue(
            "Parsing levou em média ${averageMs}ms (deve ser < 50ms)",
            averageMs < 50
        )
    }

    @Test
    fun `parsing performance with various formats`() {
        val testCases = listOf(
            "Starbucks" to "R$ 15,50",
            "Amazon" to "$29.99",
            "Mercado" to "123.45",
            "Magalu" to "R$ 1.234,56",
            "Cinema" to "R$ 50,00"
        )

        val startTime = System.currentTimeMillis()

        repeat(20) { _ ->
            testCases.forEach { (title, message) ->
                parser.parse(title, message)
            }
        }

        val elapsed = System.currentTimeMillis() - startTime
        val perCall = elapsed.toDouble() / (testCases.size * 20)
        assertTrue(
            "Parsing levou ${perCall}ms por chamada (deve ser < 50ms)",
            perCall < 50
        )
    }

    // =========================================================================
    // Testes de timestamp
    // =========================================================================

    @Test
    fun `parse result includes timestamp close to current time`() {
        val before = System.currentTimeMillis()
        val result = parser.parse("Starbucks", "R$ 15,50")
        val after = System.currentTimeMillis()

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertTrue(success.data.timestamp in before..after)
    }

    // =========================================================================
    // Testes de formato real Samsung Wallet (moeda estrangeira)
    // =========================================================================

    @Test
    fun `parse real Samsung Wallet USD purchase`() {
        // Formato capturado via notif-reader em 2026-09-25:
        // title="Nomad", text="CRMH FOOD SERVICES USD  3,78"
        // O listener extrai o comerciante e passa como título.
        val result = parser.parse("CRMH FOOD SERVICES", "CRMH FOOD SERVICES USD  3,78")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals("CRMH FOOD SERVICES", success.data.merchant)
        assertEquals(3.78, success.data.amount, 0.001)
    }

    @Test
    fun `parse USD amount with lowercase prefix`() {
        val result = parser.parse("Store", "Compra usd 10,00 aprovada")

        assertTrue(result is ParseOutcome.Success)
        val success = result as ParseOutcome.Success
        assertEquals(10.0, success.data.amount, 0.001)
    }

    @Test
    fun `reject Samsung Rewards points notification`() {
        // "Você ganhou 5 pontos..." — promoção, não compra.
        val result = parser.parse(
            "Samsung Wallet",
            "Você ganhou 5 pontos. Toque aqui para verificar seus pontos do Samsung Rewards."
        )

        assertTrue(result is ParseOutcome.Error)
        val error = result as ParseOutcome.Error
        assertEquals(ParseError.NonPurchase, error.error)
    }
}
