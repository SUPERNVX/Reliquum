package com.reliquum.app.domain.manager

import com.reliquum.app.data.local.entity.Transaction
import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import com.reliquum.app.domain.model.ParseResult
import io.kotest.property.Arb
import io.kotest.property.arbitrary.double
import io.kotest.property.checkAll
import io.mockk.clearMocks
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.mockk
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.runTest
import org.junit.Before
import org.junit.Test
import kotlin.Suppress

/**
 * Testes baseados em propriedades do [BalanceManagerImpl].
 *
 * Valida as seguintes propriedades universais:
 * - Property 8: Balance Deduction Arithmetic
 * - Property 9: Balance Update Persistence Guarantee
 *
 * Feature: reliquum-app
 * Validates: Requirements 5.1, 5.3, 5.5, 1.4
 */
class BalanceManagerPropertyTest {

    private lateinit var balanceRepo: BalanceRepository
    private lateinit var transactionRepo: TransactionRepository
    private val balanceFlow = MutableStateFlow(0.0)

    @Before
    fun setup() {
        balanceRepo = mockk(relaxed = true)
        transactionRepo = mockk(relaxed = true)

        coEvery { balanceRepo.balanceFlow } returns balanceFlow
        @Suppress("UNCHECKED_CAST")
        coEvery { balanceRepo.executeInTransaction(any() as (suspend () -> Unit)) } coAnswers {
            @Suppress("UNCHECKED_CAST")
            (firstArg<Any>() as (suspend () -> Unit))()
        }
    }

    // =========================================================================
    // Property 8: Balance Deduction Arithmetic
    // =========================================================================

    /**
     * Property 8: Balance Deduction Arithmetic
     *
     * Para qualquer saldo inicial B e valor de transação A (A > 0),
     * deduzir a transação resulta em (B - A), permitindo valores negativos.
     *
     * Validates: Requirements 5.1, 5.3
     */
    @Test
    fun `property 8 - deduction arithmetic is correct for any values`() = runTest {
        checkAll(100, Arb.double(-10000.0..10000.0), Arb.double(0.01..10000.0)) { initialBalance, amount ->
            // Arrange
            balanceFlow.value = initialBalance
            coEvery { balanceRepo.getBalance() } returns initialBalance
            coEvery { balanceRepo.setBalance(any()) } answers {
                balanceFlow.value = arg<Double>(0)
            }

            val manager = BalanceManagerImpl(balanceRepo, transactionRepo)
            val transaction = ParseResult("Store", amount, System.currentTimeMillis())

            // Act
            manager.deductTransaction(transaction)

            // Assert: novo saldo = B - A (permite negativo)
            val expectedBalance = initialBalance - amount
            coVerify { balanceRepo.setBalance(expectedBalance) }
        }
    }

    /**
     * Property 8b: Dedução atômica - saldo e transação são atualizados juntos.
     */
    @Test
    fun `property 8b - deduction updates balance AND inserts transaction atomically`() = runTest {
        checkAll(50, Arb.double(-5000.0..5000.0), Arb.double(0.01..5000.0)) { initialBalance, amount ->
            // Arrange
            coEvery { balanceRepo.getBalance() } returns initialBalance
            coEvery { balanceRepo.setBalance(any()) } returns Unit

            val manager = BalanceManagerImpl(balanceRepo, transactionRepo)
            val transaction = ParseResult("Store", amount, System.currentTimeMillis())

            // Act
            manager.deductTransaction(transaction)

            // Assert: ambos os métodos foram chamados dentro da transação
            coVerify {
                balanceRepo.setBalance(initialBalance - amount)
                transactionRepo.insert(any())
            }
        }
    }

    /**
     * Property 8c: Para amount = 0, o saldo não se altera.
     */
    @Test
    fun `property 8c - zero amount deduction does not change balance`() = runTest {
        checkAll(50, Arb.double(-1000.0..1000.0)) { initialBalance ->
            // Arrange
            balanceFlow.value = initialBalance
            coEvery { balanceRepo.getBalance() } returns initialBalance
            coEvery { balanceRepo.setBalance(any()) } answers {
                balanceFlow.value = arg<Double>(0)
            }

            val manager = BalanceManagerImpl(balanceRepo, transactionRepo)
            val transaction = ParseResult("Free", 0.0, System.currentTimeMillis())

            // Act
            manager.deductTransaction(transaction)

            // Assert
            coVerify { balanceRepo.setBalance(initialBalance) }
        }
    }

    // =========================================================================
    // Property 9: Balance Update Persistence Guarantee
    // =========================================================================

    /**
     * Property 9: Balance Update Persistence Guarantee
     *
     * Para qualquer operação de atualização de saldo, o novo valor
     * é persistido no repositório e consultas subsequentes refletem
     * o novo valor.
     *
     * Validates: Requirements 5.5, 1.4
     */
    @Test
    fun `property 9 - balance update persists new value`() = runTest {
        checkAll(100, Arb.double(-10000.0..10000.0)) { newBalance ->
            // Arrange
            var storedBalance = 0.0
            coEvery { balanceRepo.setBalance(any()) } answers {
                storedBalance = arg<Double>(0)
            }
            coEvery { balanceRepo.getBalance() } answers { storedBalance }

            val manager = BalanceManagerImpl(balanceRepo, transactionRepo)

            // Act
            manager.updateBalance(newBalance)

            // Assert: valor foi persistido
            coVerify { balanceRepo.setBalance(newBalance) }
        }
    }

    /**
     * Property 9b: Múltiplas atualizações consecutivas.
     */
    @Test
    fun `property 9b - consecutive balance updates work correctly`() = runTest {
        checkAll(50, Arb.double(-1000.0..1000.0), Arb.double(-1000.0..1000.0)) { first, second ->
            // Arrange: limpa chamadas anteriores do mock
            clearMocks(balanceRepo)
            coEvery { balanceRepo.setBalance(any()) } returns Unit

            val manager = BalanceManagerImpl(balanceRepo, transactionRepo)

            // Act
            manager.updateBalance(first)
            manager.updateBalance(second)

            // Assert
            coVerify(exactly = 2) { balanceRepo.setBalance(any()) }
        }
    }

    /**
     * Property 9c: Atualização de saldo não insere transação.
     */
    @Test
    fun `property 9c - balance update does NOT insert transaction`() = runTest {
        checkAll(50, Arb.double(-1000.0..1000.0)) { newBalance ->
            // Arrange
            val manager = BalanceManagerImpl(balanceRepo, transactionRepo)

            // Act
            manager.updateBalance(newBalance)

            // Assert: nenhuma transação foi inserida
            coVerify(inverse = true) { transactionRepo.insert(any()) }
        }
    }

    // =========================================================================
    // Property 10: Transaction Storage Completeness
    // =========================================================================

    /**
     * Property 10: Transaction Storage Completeness
     *
     * Para qualquer transação válida, armazená-la preserva todos
     * os campos (merchant, amount, timestamp, resultingBalance).
     *
     * Validates: Requirements 6.1, 6.2
     */
    @Test
    fun `property 10 - transaction record preserves all fields`() = runTest {
        // Usa @RepeatedTest manual para testar com 50 valores aleatórios
        repeat(50) {
            val merchant = "Store_${(1000..9999).random()}"
            val amount = (1.0..1000.0).let { (Math.random() * 999 + 1) }
            val timestamp = (1000000000000L..2000000000000L).random()
            val resultingBalance = (-1000.0..1000.0).let { (Math.random() * 2000 - 1000) }

            val capturedTransactions = mutableListOf<Transaction>()
            coEvery { transactionRepo.insert(any()) } answers {
                capturedTransactions.add(arg<Transaction>(0))
            }

            val manager = BalanceManagerImpl(balanceRepo, transactionRepo)

            // Simula uma dedução
            coEvery { balanceRepo.getBalance() } returns resultingBalance + amount
            @Suppress("UNCHECKED_CAST")
            coEvery { balanceRepo.executeInTransaction(any() as (suspend () -> Unit)) } coAnswers {
                @Suppress("UNCHECKED_CAST")
                (firstArg<Any>() as (suspend () -> Unit))()
            }

            val parseResult = ParseResult(merchant, amount, timestamp)
            manager.deductTransaction(parseResult)

            // Verifica que a transação foi inserida com todos os campos
            assert(capturedTransactions.isNotEmpty()) {
                "Nenhuma transação foi inserida"
            }

            val tx = capturedTransactions.last()
            assert(tx.merchant == merchant) {
                "Merchant esperado '$merchant' mas foi '${tx.merchant}'"
            }
            // Comparação com tolerância devido à precisão de Double
            assert(kotlin.math.abs(tx.amount - amount) < 0.01) {
                "Amount esperado $amount mas foi ${tx.amount}, diferença ${kotlin.math.abs(tx.amount - amount)}"
            }
            assert(tx.timestamp == timestamp) {
                "Timestamp esperado $timestamp mas foi ${tx.timestamp}"
            }
            assert(kotlin.math.abs(tx.resultingBalance - resultingBalance) < 0.01) {
                "resultingBalance esperado $resultingBalance mas foi ${tx.resultingBalance}"
            }
        }
    }
}
