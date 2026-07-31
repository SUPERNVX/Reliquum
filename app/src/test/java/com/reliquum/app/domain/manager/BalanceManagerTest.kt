package com.reliquum.app.domain.manager

import com.reliquum.app.data.local.entity.Transaction
import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import com.reliquum.app.domain.model.ParseResult
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.mockk
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import kotlin.Suppress

class BalanceManagerTest {

    private lateinit var balanceRepo: BalanceRepository
    private lateinit var transactionRepo: TransactionRepository
    private lateinit var balanceManager: BalanceManagerImpl

    private val balanceFlow = MutableStateFlow(0.0)

    @Before
    fun setup() {
        balanceRepo = mockk(relaxed = true)
        transactionRepo = mockk(relaxed = true)

        coEvery { balanceRepo.balanceFlow } returns balanceFlow
        coEvery { balanceRepo.getBalance() } returns 0.0

        balanceManager = BalanceManagerImpl(balanceRepo, transactionRepo)
    }

    private fun stubExecuteInTransaction() {
        @Suppress("UNCHECKED_CAST")
        coEvery { balanceRepo.executeInTransaction(any() as (suspend () -> Unit)) } coAnswers {
            @Suppress("UNCHECKED_CAST")
            (firstArg<Any>() as (suspend () -> Unit))()
        }
    }

    @Test
    fun `deductTransaction subtracts amount from balance`() = runTest {
        balanceFlow.value = 100.0
        coEvery { balanceRepo.getBalance() } returns 100.0
        stubExecuteInTransaction()

        val transaction = ParseResult(
            merchant = "Starbucks",
            amount = 15.50,
            timestamp = System.currentTimeMillis()
        )

        balanceManager.deductTransaction(transaction)

        coVerify { balanceRepo.setBalance(84.50) }
        coVerify {
            transactionRepo.insert(
                withArg { tx ->
                    assertEquals("Starbucks", tx.merchant)
                    assertEquals(15.50, tx.amount, 0.001)
                    assertEquals(84.50, tx.resultingBalance, 0.001)
                }
            )
        }
    }

    @Test
    fun `deductTransaction allows negative balance`() = runTest {
        balanceFlow.value = 50.0
        coEvery { balanceRepo.getBalance() } returns 50.0
        stubExecuteInTransaction()

        val transaction = ParseResult(
            merchant = "Expensive Store",
            amount = 100.0,
            timestamp = System.currentTimeMillis()
        )

        balanceManager.deductTransaction(transaction)

        coVerify { balanceRepo.setBalance(-50.0) }
    }

    @Test
    fun `deductTransaction inserts transaction with correct resulting balance`() = runTest {
        balanceFlow.value = 200.0
        coEvery { balanceRepo.getBalance() } returns 200.0
        stubExecuteInTransaction()

        val transaction = ParseResult(
            merchant = "Supermarket",
            amount = 45.30,
            timestamp = 123456789
        )

        balanceManager.deductTransaction(transaction)

        coVerify {
            transactionRepo.insert(
                withArg { tx ->
                    assertEquals("Supermarket", tx.merchant)
                    assertEquals(45.30, tx.amount, 0.001)
                    assertEquals(123456789L, tx.timestamp)
                    assertEquals(154.70, tx.resultingBalance, 0.001)
                }
            )
        }
    }

    @Test
    fun `deductTransaction retry on first failure`() = runTest {
        balanceFlow.value = 100.0
        coEvery { balanceRepo.getBalance() } returns 100.0

        var attempts = 0
        @Suppress("UNCHECKED_CAST")
        coEvery { balanceRepo.executeInTransaction(any() as (suspend () -> Unit)) } coAnswers {
            attempts++
            if (attempts == 1) {
                throw RuntimeException("Transient failure")
            }
            @Suppress("UNCHECKED_CAST")
            (firstArg<Any>() as (suspend () -> Unit))()
        }

        val transaction = ParseResult("Store", 10.0, System.currentTimeMillis())

        balanceManager.deductTransaction(transaction)

        assertEquals("Deveria ter retentado após falha", 2, attempts)
        coVerify(exactly = 1) { balanceRepo.setBalance(90.0) }
        coVerify(exactly = 1) { transactionRepo.insert(any()) }
    }

    @Test(expected = RuntimeException::class)
    fun `deductTransaction throws after retry fails`() = runTest {
        @Suppress("UNCHECKED_CAST")
        coEvery { balanceRepo.executeInTransaction(any() as (suspend () -> Unit)) } coAnswers { throw RuntimeException("Persistent failure") }

        val transaction = ParseResult("Store", 10.0, System.currentTimeMillis())

        balanceManager.deductTransaction(transaction)
    }

    @Test
    fun `updateBalance sets new balance value`() = runTest {
        balanceManager.updateBalance(250.0)
        coVerify { balanceRepo.setBalance(250.0) }
    }

    @Test
    fun `updateBalance with zero`() = runTest {
        balanceManager.updateBalance(0.0)
        coVerify { balanceRepo.setBalance(0.0) }
    }

    @Test
    fun `updateBalance with negative value`() = runTest {
        balanceManager.updateBalance(-50.0)
        coVerify { balanceRepo.setBalance(-50.0) }
    }

    @Test
    fun `updateBalance with large value`() = runTest {
        balanceManager.updateBalance(99999.99)
        coVerify { balanceRepo.setBalance(99999.99) }
    }

    @Test
    fun `multiple updateBalance calls only persist the last value`() = runTest {
        balanceManager.updateBalance(100.0)
        balanceManager.updateBalance(200.0)
        balanceManager.updateBalance(300.0)

        coVerify(exactly = 3) { balanceRepo.setBalance(any()) }
        coVerify { balanceRepo.setBalance(300.0) }
    }

    @Test
    fun `getBalanceFlow returns balance flow from repository`() = runTest {
        val testFlow = flowOf(100.0, 200.0, 300.0)
        coEvery { balanceRepo.balanceFlow } returns testFlow

        val manager = BalanceManagerImpl(balanceRepo, transactionRepo)

        val result = manager.getBalanceFlow().first()
        assertEquals(100.0, result, 0.001)
    }

    @Test
    fun `getTransactionsFlow returns transactions flow from repository`() = runTest {
        val transactions = listOf(
            Transaction(merchant = "Store A", amount = 10.0, timestamp = 100, resultingBalance = 90.0),
            Transaction(merchant = "Store B", amount = 20.0, timestamp = 200, resultingBalance = 70.0)
        )
        val testFlow = flowOf(transactions)
        coEvery { transactionRepo.getAllTransactions() } returns testFlow

        val manager = BalanceManagerImpl(balanceRepo, transactionRepo)

        val result = manager.getTransactionsFlow().first()
        assertEquals(2, result.size)
        assertEquals("Store A", result[0].merchant)
    }

    @Test
    fun `deductTransaction updates balance flow value`() = runTest {
        balanceFlow.value = 100.0
        coEvery { balanceRepo.getBalance() } answers { balanceFlow.value }
        coEvery { balanceRepo.setBalance(any()) } answers {
            balanceFlow.value = arg<Double>(0)
        }
        stubExecuteInTransaction()

        val transaction = ParseResult("Loja", 30.0, System.currentTimeMillis())

        balanceManager.deductTransaction(transaction)

        assertEquals(70.0, balanceFlow.value, 0.001)
    }

    @Test
    fun `deductTransaction inserts transaction record`() = runTest {
        balanceFlow.value = 500.0
        coEvery { balanceRepo.getBalance() } returns 500.0
        stubExecuteInTransaction()

        val transaction = ParseResult("Online Shop", 99.90, 123456789)

        balanceManager.deductTransaction(transaction)

        coVerify {
            transactionRepo.insert(
                withArg { tx ->
                    assertEquals("Online Shop", tx.merchant)
                    assertEquals(99.90, tx.amount, 0.001)
                    assertEquals(123456789L, tx.timestamp)
                    assertEquals(400.10, tx.resultingBalance, 0.001)
                }
            )
        }
    }
}
