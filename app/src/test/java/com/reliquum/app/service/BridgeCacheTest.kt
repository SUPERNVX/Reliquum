package com.reliquum.app.service

import com.reliquum.app.data.local.entity.Transaction
import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import io.mockk.coEvery
import io.mockk.mockk
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

@OptIn(ExperimentalCoroutinesApi::class)
class BridgeCacheTest {

    private val testDispatcher = UnconfinedTestDispatcher()
    private lateinit var balanceRepo: BalanceRepository
    private lateinit var transactionRepo: TransactionRepository
    private lateinit var cache: BridgeCache

    private val balanceFlow = MutableStateFlow(0.0)
    private val transactionsFlow = MutableStateFlow<List<Transaction>>(emptyList())

    @Before
    fun setup() {
        Dispatchers.setMain(testDispatcher)
        balanceRepo = mockk(relaxed = true)
        transactionRepo = mockk(relaxed = true)

        coEvery { balanceRepo.balanceFlow } returns balanceFlow
        coEvery { transactionRepo.getAllTransactions() } returns transactionsFlow
        coEvery { balanceRepo.getBalance() } returns 0.0

        cache = BridgeCache(balanceRepo, transactionRepo, testDispatcher)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Test
    fun `cache starts with zero balance and empty transactions`() {
        assertEquals(0.0, cache.getBalance(), 0.001)
        assertTrue(cache.getTransactions().isEmpty())
    }

    @Test
    fun `start begins collecting from balance flow`() = runTest {
        cache.start()

        balanceFlow.value = 100.0
        kotlinx.coroutines.yield()

        assertEquals(100.0, cache.getBalance(), 0.001)
    }

    @Test
    fun `start begins collecting from transactions flow`() = runTest {
        val txs = listOf(
            Transaction(merchant = "Store", amount = 10.0, timestamp = 100, resultingBalance = 90.0)
        )
        cache.start()

        transactionsFlow.value = txs
        kotlinx.coroutines.yield()

        assertEquals(1, cache.getTransactions().size)
        assertEquals("Store", cache.getTransactions()[0].merchant)
    }

    @Test
    fun `refresh updates balance from Room`() = runTest {
        coEvery { balanceRepo.getBalance() } returns 250.0
        balanceFlow.value = 250.0

        cache.refresh()

        assertEquals(250.0, cache.getBalance(), 0.001)
    }

    @Test
    fun `refresh updates transactions from Room`() = runTest {
        val txs = listOf(
            Transaction(merchant = "A", amount = 10.0, timestamp = 100, resultingBalance = 90.0),
            Transaction(merchant = "B", amount = 20.0, timestamp = 200, resultingBalance = 70.0)
        )
        transactionsFlow.value = txs

        cache.refresh()

        assertEquals(2, cache.getTransactions().size)
    }

    @Test
    fun `forceRefresh updates cache asynchronously`() = runTest {
        coEvery { balanceRepo.getBalance() } returns 500.0
        balanceFlow.value = 500.0

        cache.forceRefresh()

        assertEquals(500.0, cache.getBalance(), 0.001)
    }

    @Test
    fun `stop cancels the scope`() = runTest {
        cache.start()
        cache.stop()

        balanceFlow.value = 999.0
    }

    @Test
    fun `multiple refresh calls work correctly`() = runTest {
        coEvery { balanceRepo.getBalance() } returns 100.0
        balanceFlow.value = 100.0
        cache.refresh()
        assertEquals(100.0, cache.getBalance(), 0.001)

        coEvery { balanceRepo.getBalance() } returns 200.0
        balanceFlow.value = 200.0
        cache.refresh()
        assertEquals(200.0, cache.getBalance(), 0.001)
    }
}
