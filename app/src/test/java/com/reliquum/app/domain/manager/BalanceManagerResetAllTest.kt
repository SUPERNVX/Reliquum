package com.reliquum.app.domain.manager

import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.mockk
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test

/**
 * Tests for BalanceManager.resetAll().
 * Verifies that transactions are deleted and balance is zeroed atomically.
 */
class BalanceManagerResetAllTest {

    private lateinit var balanceRepo: BalanceRepository
    private lateinit var transactionRepo: TransactionRepository
    private lateinit var balanceManager: BalanceManagerImpl

    @Before
    fun setup() {
        balanceRepo = mockk(relaxed = true)
        transactionRepo = mockk(relaxed = true)
        coEvery { balanceRepo.balanceFlow } returns kotlinx.coroutines.flow.MutableStateFlow(100.0)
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
    fun `resetAll deletes all transactions`() = runTest {
        stubExecuteInTransaction()

        balanceManager.resetAll()

        coVerify { transactionRepo.deleteAll() }
    }

    @Test
    fun `resetAll sets balance to zero`() = runTest {
        stubExecuteInTransaction()

        balanceManager.resetAll()

        coVerify { balanceRepo.setBalance(0.0) }
    }

    @Test
    fun `resetAll executes atomically`() = runTest {
        var callOrder = mutableListOf<String>()

        @Suppress("UNCHECKED_CAST")
        coEvery { balanceRepo.executeInTransaction(any() as (suspend () -> Unit)) } coAnswers {
            callOrder.add("transaction_start")
            @Suppress("UNCHECKED_CAST")
            (firstArg<Any>() as (suspend () -> Unit))()
            callOrder.add("transaction_end")
        }

        balanceManager.resetAll()

        assertEquals(listOf("transaction_start", "transaction_end"), callOrder)
        coVerify { transactionRepo.deleteAll() }
        coVerify { balanceRepo.setBalance(0.0) }
    }

    @Test
    fun `resetAll works when balance is already zero`() = runTest {
        stubExecuteInTransaction()

        balanceManager.resetAll()

        coVerify { balanceRepo.setBalance(0.0) }
        coVerify { transactionRepo.deleteAll() }
    }
}
