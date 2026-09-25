package com.reliquum.app.webview

import android.content.Context
import com.reliquum.app.data.local.entity.Transaction
import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import com.reliquum.app.domain.manager.BalanceManager
import com.reliquum.app.domain.model.ParseResult
import com.reliquum.app.service.BridgeCache
import com.reliquum.app.service.ServiceController
import io.mockk.coEvery
import io.mockk.coVerify
import io.mockk.every
import io.mockk.mockk
import io.mockk.slot
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.runTest
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/**
 * Unit tests for ReactBridge.
 *
 * NOTE: ReactBridge uses org.json.JSONObject (Android framework class) which
 * is a stub in JVM unit tests. We verify mock interactions instead of parsing
 * JSON output. JSON serialization is tested via instrumented tests.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class ReactBridgeTest {

    private val testDispatcher = UnconfinedTestDispatcher()
    private lateinit var context: Context
    private lateinit var balanceManager: BalanceManager
    private lateinit var balanceRepo: BalanceRepository
    private lateinit var transactionRepo: TransactionRepository
    private lateinit var serviceController: ServiceController
    private lateinit var bridgeCache: BridgeCache
    private lateinit var bridge: ReactBridge

    private val balanceFlow = MutableStateFlow(0.0)

    @Before
    fun setup() {
        Dispatchers.setMain(testDispatcher)
        context = mockk(relaxed = true)
        balanceManager = mockk(relaxed = true)
        balanceRepo = mockk(relaxed = true)
        transactionRepo = mockk(relaxed = true)
        serviceController = mockk(relaxed = true)
        bridgeCache = mockk(relaxed = true)

        coEvery { balanceManager.getBalanceFlow() } returns balanceFlow
        coEvery { balanceRepo.balanceFlow } returns balanceFlow

        bridge = ReactBridge(context, balanceManager, balanceRepo, transactionRepo, serviceController, bridgeCache)
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    @Suppress("UNCHECKED_CAST")
    private fun stubExecuteInTransaction() {
        coEvery { balanceRepo.executeInTransaction(any() as (suspend () -> Any)) } coAnswers {
            (firstArg<Any>() as suspend () -> Any)()
        }
    }

    // ── getBalance ──────────────────────────────────────────────

    @Test
    fun `getBalance returns non-null string`() {
        every { bridgeCache.getBalance() } returns 250.0

        val result = bridge.getBalance()

        assertNotNull(result)
    }

    @Test
    fun `getBalance reads from cache`() {
        every { bridgeCache.getBalance() } returns 100.0

        bridge.getBalance()

        coVerify { bridgeCache.getBalance() }
    }

    @Test
    fun `getBalance returns non-null when cache has zero`() {
        every { bridgeCache.getBalance() } returns 0.0

        val result = bridge.getBalance()

        assertNotNull(result)
    }

    @Test
    fun `getBalance returns non-null for negative balance`() {
        every { bridgeCache.getBalance() } returns -50.0

        val result = bridge.getBalance()

        assertNotNull(result)
    }

    // ── recordTransaction ───────────────────────────────────────

    @Test
    fun `recordTransaction calls deductTransaction with correct merchant`() = runTest {
        coEvery { balanceManager.deductTransaction(any()) } returns Unit

        bridge.recordTransaction("Store", "42.50")

        val slot = slot<ParseResult>()
        coVerify { balanceManager.deductTransaction(capture(slot)) }
        assertTrue(slot.captured.merchant == "Store")
    }

    @Test
    fun `recordTransaction with blank merchant defaults to Manual entry`() = runTest {
        coEvery { balanceManager.deductTransaction(any()) } returns Unit

        bridge.recordTransaction("", "10.00")

        val slot = slot<ParseResult>()
        coVerify { balanceManager.deductTransaction(capture(slot)) }
        assertTrue(slot.captured.merchant == "Manual entry")
    }

    @Test
    fun `recordTransaction with whitespace merchant defaults to Manual entry`() = runTest {
        coEvery { balanceManager.deductTransaction(any()) } returns Unit

        bridge.recordTransaction("  ", "10.00")

        val slot = slot<ParseResult>()
        coVerify { balanceManager.deductTransaction(capture(slot)) }
        assertTrue(slot.captured.merchant == "Manual entry")
    }

    @Test
    fun `recordTransaction with null amount does not call deductTransaction`() {
        bridge.recordTransaction("Store", "abc")

        coVerify(exactly = 0) { balanceManager.deductTransaction(any()) }
    }

    @Test
    fun `recordTransaction with zero amount does not call deductTransaction`() {
        bridge.recordTransaction("Store", "0")

        coVerify(exactly = 0) { balanceManager.deductTransaction(any()) }
    }

    @Test
    fun `recordTransaction with negative amount does not call deductTransaction`() {
        bridge.recordTransaction("Store", "-10")

        coVerify(exactly = 0) { balanceManager.deductTransaction(any()) }
    }

    @Test
    fun `recordTransaction returns non-null`() {
        coEvery { balanceManager.deductTransaction(any()) } returns Unit

        val result = bridge.recordTransaction("Store", "42.50")

        assertNotNull(result)
    }

    // ── addIncomeTransaction ────────────────────────────────────

    @Test
    fun `addIncomeTransaction calls executeInTransaction`() = runTest {
        stubExecuteInTransaction()
        balanceFlow.value = 100.0

        bridge.addIncomeTransaction("Salary", "500.00")

        coVerify { balanceRepo.executeInTransaction(any()) }
    }

    @Test
    fun `addIncomeTransaction with blank merchant uses fallback name`() = runTest {
        stubExecuteInTransaction()
        balanceFlow.value = 0.0

        bridge.addIncomeTransaction("", "100.00")

        val txSlot = slot<Transaction>()
        coVerify { transactionRepo.insert(capture(txSlot)) }
        assertTrue(txSlot.captured.merchant == "Manual income")
    }

    @Test
    fun `addIncomeTransaction with null amount does not execute`() {
        bridge.addIncomeTransaction("Salary", "xyz")

        coVerify(exactly = 0) { balanceRepo.executeInTransaction(any()) }
    }

    @Test
    fun `addIncomeTransaction with zero amount does not execute`() {
        bridge.addIncomeTransaction("Salary", "0")

        coVerify(exactly = 0) { balanceRepo.executeInTransaction(any()) }
    }

    @Test
    fun `addIncomeTransaction with negative amount does not execute`() {
        bridge.addIncomeTransaction("Salary", "-50")

        coVerify(exactly = 0) { balanceRepo.executeInTransaction(any()) }
    }

    // ── deleteTransaction ───────────────────────────────────────

    @Test
    fun `deleteTransaction with valid ID executes`() = runTest {
        val tx = Transaction(merchant = "Store", amount = 25.0, timestamp = 1000L, resultingBalance = 75.0, id = 1L, isExpense = true)
        coEvery { transactionRepo.getById(1L) } returns tx
        stubExecuteInTransaction()
        balanceFlow.value = 100.0

        bridge.deleteTransaction("1")

        coVerify { transactionRepo.deleteById(1L) }
    }

    @Test
    fun `deleteTransaction with invalid ID does not execute`() {
        bridge.deleteTransaction("abc")

        coVerify(exactly = 0) { transactionRepo.deleteById(any()) }
    }

    @Test
    fun `deleteTransaction when not found does not delete`() = runTest {
        coEvery { transactionRepo.getById(999L) } returns null
        coEvery { transactionRepo.getByTimestamp(999L) } returns null

        bridge.deleteTransaction("999")

        coVerify(exactly = 0) { transactionRepo.deleteById(any()) }
    }

    // ── updateTransactionCategory ───────────────────────────────

    @Test
    fun `updateTransactionCategory calls updateCategory`() {
        bridge.updateTransactionCategory("1", "food")

        coVerify { transactionRepo.updateCategory(1L, "food") }
    }

    @Test
    fun `updateTransactionCategory with invalid ID does not execute`() {
        bridge.updateTransactionCategory("abc", "food")

        coVerify(exactly = 0) { transactionRepo.updateCategory(any(), any()) }
    }

    // ── updateTransaction ───────────────────────────────────────────────

    @Test
    fun `updateTransaction with valid data adjusts balance by delta`() = runTest {
        val tx = Transaction(merchant = "Store", amount = 25.0, timestamp = 1000L, resultingBalance = 75.0, id = 1L, isExpense = true)
        coEvery { transactionRepo.getById(1L) } returns tx
        stubExecuteInTransaction()
        balanceFlow.value = 100.0

        bridge.updateTransaction("1", "Store", "30.00", "2000")

        // Expense grew 25 -> 30: balance 100 - 5 = 95
        val balSlot = slot<Double>()
        coVerify { balanceManager.updateBalance(capture(balSlot)) }
        assertTrue(balSlot.captured == 95.0)
        coVerify { transactionRepo.updateFields(1L, "Store", 30.0, 2000L) }
    }

    @Test
    fun `updateTransaction income adjusts balance upward`() = runTest {
        val tx = Transaction(merchant = "Job", amount = 100.0, timestamp = 1000L, resultingBalance = 200.0, id = 2L, isExpense = false)
        coEvery { transactionRepo.getById(2L) } returns tx
        stubExecuteInTransaction()
        balanceFlow.value = 200.0

        bridge.updateTransaction("2", "Job", "150.00", "3000")

        // Income grew 100 -> 150: balance 200 + 50 = 250
        val balSlot = slot<Double>()
        coVerify { balanceManager.updateBalance(capture(balSlot)) }
        assertTrue(balSlot.captured == 250.0)
        coVerify { transactionRepo.updateFields(2L, "Job", 150.0, 3000L) }
    }

    @Test
    fun `updateTransaction with invalid amount does not execute`() {
        bridge.updateTransaction("1", "Store", "abc", "2000")

        coVerify(exactly = 0) { transactionRepo.updateFields(any(), any(), any(), any()) }
    }

    @Test
    fun `updateTransaction with zero amount does not execute`() {
        bridge.updateTransaction("1", "Store", "0", "2000")

        coVerify(exactly = 0) { transactionRepo.updateFields(any(), any(), any(), any()) }
    }

    @Test
    fun `updateTransaction when not found does not update`() = runTest {
        coEvery { transactionRepo.getById(999L) } returns null
        coEvery { transactionRepo.getByTimestamp(999L) } returns null

        bridge.updateTransaction("999", "Store", "10.00", "2000")

        coVerify(exactly = 0) { transactionRepo.updateFields(any(), any(), any(), any()) }
    }

    // ── resetAllData ────────────────────────────────────────────

    @Test
    fun `resetAllData calls resetAll`() {
        bridge.resetAllData()

        coVerify { balanceManager.resetAll() }
    }

    // ── toggleMonitoring ────────────────────────────────────────

    @Test
    fun `toggleMonitoring when running stops service`() {
        every { serviceController.isServiceRunning() } returns true

        bridge.toggleMonitoring()

        coVerify { serviceController.stopForegroundService() }
    }

    @Test
    fun `toggleMonitoring when stopped and permission granted starts service`() {
        every { serviceController.isServiceRunning() } returns false
        every { serviceController.isNotificationAccessGranted() } returns true

        bridge.toggleMonitoring()

        coVerify { serviceController.startForegroundService() }
    }

    @Test
    fun `toggleMonitoring when stopped and no permission does not start`() {
        every { serviceController.isServiceRunning() } returns false
        every { serviceController.isNotificationAccessGranted() } returns false

        bridge.toggleMonitoring()

        coVerify(exactly = 0) { serviceController.startForegroundService() }
    }

    // ── isNotificationAccessGranted ─────────────────────────────

    @Test
    fun `isNotificationAccessGranted delegates to serviceController`() {
        every { serviceController.isNotificationAccessGranted() } returns true

        val result = bridge.isNotificationAccessGranted()

        assertNotNull(result)
        coVerify { serviceController.isNotificationAccessGranted() }
    }

    // ── getAppInstallTime ───────────────────────────────────────

    @Test
    fun `getAppInstallTime returns non-null`() {
        val result = bridge.getAppInstallTime()

        assertNotNull(result)
    }
}
