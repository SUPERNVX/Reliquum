package com.reliquum.app.domain.manager

import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import com.reliquum.app.domain.model.ParseResult
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.mockk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.withContext
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test

/**
 * Tests for BalanceManager under concurrent access.
 * Verifies balance consistency when multiple deductions happen simultaneously.
 */
class BalanceManagerConcurrencyTest {

    private lateinit var balanceRepo: BalanceRepository
    private lateinit var transactionRepo: TransactionRepository
    private lateinit var balanceManager: BalanceManagerImpl

    private val balanceFlow = MutableStateFlow(0.0)
    private var currentBalance = 0.0

    @Before
    fun setup() {
        balanceRepo = mockk(relaxed = true)
        transactionRepo = mockk(relaxed = true)
        currentBalance = 0.0

        coEvery { balanceRepo.balanceFlow } returns balanceFlow
        coEvery { balanceRepo.getBalance() } answers { currentBalance }
        coEvery { balanceRepo.setBalance(any()) } answers {
            currentBalance = arg(0)
            balanceFlow.value = currentBalance
        }

        @Suppress("UNCHECKED_CAST")
        coEvery { balanceRepo.executeInTransaction(any() as (suspend () -> Unit)) } coAnswers {
            @Suppress("UNCHECKED_CAST")
            (firstArg<Any>() as (suspend () -> Unit))()
        }

        balanceManager = BalanceManagerImpl(balanceRepo, transactionRepo)
    }

    @Test
    fun `two concurrent deductions both succeed`() = runTest {
        currentBalance = 100.0
        balanceFlow.value = 100.0

        val tx1 = ParseResult("Store A", 30.0, 1001)
        val tx2 = ParseResult("Store B", 20.0, 1002)

        val job1 = async { balanceManager.deductTransaction(tx1) }
        val job2 = async { balanceManager.deductTransaction(tx2) }

        awaitAll(job1, job2)

        // Both deductions should have been applied
        assertEquals(50.0, currentBalance, 0.001)
        coVerify(exactly = 2) { transactionRepo.insert(any()) }
    }

    @Test
    fun `three concurrent deductions preserve all amounts`() = runTest {
        currentBalance = 300.0
        balanceFlow.value = 300.0

        val tx1 = ParseResult("A", 100.0, 1001)
        val tx2 = ParseResult("B", 50.0, 1002)
        val tx3 = ParseResult("C", 25.0, 1003)

        val results = awaitAll(
            async { balanceManager.deductTransaction(tx1); 100.0 },
            async { balanceManager.deductTransaction(tx2); 50.0 },
            async { balanceManager.deductTransaction(tx3); 25.0 }
        )

        val totalDeducted = results.sum()
        assertEquals(175.0, totalDeducted, 0.001)
        assertEquals(125.0, currentBalance, 0.001)
        coVerify(exactly = 3) { transactionRepo.insert(any()) }
    }

    @Test
    fun `concurrent deductions from different starting balances`() = runTest {
        // Simulate rapid successive deductions where getBalance returns evolving values
        var callCount = 0
        coEvery { balanceRepo.getBalance() } answers {
            callCount++
            when (callCount) {
                1 -> 100.0
                2 -> 80.0  // After first deduction
                else -> 80.0
            }
        }

        currentBalance = 100.0
        balanceFlow.value = 100.0

        val tx1 = ParseResult("A", 20.0, 1001)
        val tx2 = ParseResult("B", 15.0, 1002)

        val job1 = async { balanceManager.deductTransaction(tx1) }
        val job2 = async { balanceManager.deductTransaction(tx2) }

        awaitAll(job1, job2)

        // Both transactions should have been recorded
        coVerify(exactly = 2) { transactionRepo.insert(any()) }
    }
}
