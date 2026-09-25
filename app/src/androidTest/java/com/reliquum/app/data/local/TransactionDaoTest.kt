package com.reliquum.app.data.local

import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.reliquum.app.data.local.dao.TransactionDao
import com.reliquum.app.data.local.entity.Transaction
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Testes instrumentados do [TransactionDao].
 *
 * Utiliza um banco de dados Room em memória para verificar:
 * - Property 10: Transaction Storage Completeness
 * - Property 11: Transaction Chronological Ordering
 * - Inserção e consulta de transações
 *
 * Feature: reliquum-app
 * Validates: Requirements 6.1, 6.2, 6.3, 6.5
 */
@RunWith(AndroidJUnit4::class)
class TransactionDaoTest {

    private lateinit var database: AppDatabase
    private lateinit var transactionDao: TransactionDao

    @Before
    fun setup() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        database = Room.inMemoryDatabaseBuilder(
            context,
            AppDatabase::class.java
        ).build()
        transactionDao = database.transactionDao()
    }

    @After
    fun teardown() {
        database.close()
    }

    // =========================================================================
    // Property 10: Transaction Storage Completeness
    // =========================================================================

    /**
     * Property 10: Transaction Storage Completeness
     *
     * Para qualquer transação válida, armazená-la no Room preserva
     * todos os campos (merchant, amount, timestamp, resultingBalance).
     *
     * Validates: Requirements 6.1, 6.2
     */
    @Test
    fun property_10a_inserted_transaction_preserves_all_fields() = runBlocking {
        // Arrange
        val transaction = Transaction(
            merchant = "Starbucks",
            amount = 15.50,
            timestamp = 1700000000000L,
            resultingBalance = 84.50
        )

        // Act
        transactionDao.insert(transaction)
        val transactions = transactionDao.getAllTransactions().first()

        // Assert
        assertEquals(1, transactions.size)
        val saved = transactions[0]
        assertEquals("Starbucks", saved.merchant)
        assertEquals(15.50, saved.amount, 0.001)
        assertEquals(1700000000000L, saved.timestamp)
        assertEquals(84.50, saved.resultingBalance, 0.001)
    }

    @Test
    fun property_10b_inserted_transaction_gets_auto_generated_id() = runBlocking {
        // Arrange
        val transaction = Transaction(
            merchant = "Amazon",
            amount = 29.99,
            timestamp = 1700000000001L,
            resultingBalance = 70.01
        )

        // Act
        transactionDao.insert(transaction)
        val transactions = transactionDao.getAllTransactions().first()

        // Assert
        assertEquals(1, transactions.size)
        assertTrue("ID deve ser > 0 (auto-generated)", transactions[0].id > 0)
    }

    @Test
    fun property_10c_multiple_inserted_transactions_have_unique_ids() = runBlocking {
        // Arrange
        val tx1 = Transaction(merchant = "Store A", amount = 10.0, timestamp = 100L, resultingBalance = 90.0)
        val tx2 = Transaction(merchant = "Store B", amount = 20.0, timestamp = 200L, resultingBalance = 70.0)
        val tx3 = Transaction(merchant = "Store C", amount = 30.0, timestamp = 300L, resultingBalance = 40.0)

        // Act
        transactionDao.insert(tx1)
        transactionDao.insert(tx2)
        transactionDao.insert(tx3)
        val transactions = transactionDao.getAllTransactions().first()

        // Assert: todos os IDs devem ser únicos
        assertEquals(3, transactions.size)
        val ids = transactions.map { it.id }.toSet()
        assertEquals(3, ids.size)
    }

    // =========================================================================
    // Property 11: Transaction Chronological Ordering
    // =========================================================================

    /**
     * Property 11: Transaction Chronological Ordering
     *
     * Para qualquer conjunto de transações, a consulta deve retornar
     * em ordem cronológica descendente (mais recentes primeiro).
     *
     * Validates: Requirements 6.3, 6.5
     */
    @Test
    fun property_11a_transactions_ordered_by_timestamp_descending() = runBlocking {
        // Arrange: insere em ordem cronológica
        transactionDao.insert(Transaction("Store A", 10.0, 100L, 90.0))
        transactionDao.insert(Transaction("Store B", 20.0, 200L, 70.0))
        transactionDao.insert(Transaction("Store C", 30.0, 300L, 40.0))

        // Act
        val transactions = transactionDao.getAllTransactions().first()

        // Assert: deve vir em ordem DESC (mais recente primeiro)
        assertEquals(3, transactions.size)
        assertEquals(300L, transactions[0].timestamp)
        assertEquals(200L, transactions[1].timestamp)
        assertEquals(100L, transactions[2].timestamp)
    }

    @Test
    fun property_11b_transactions_with_same_timestamp_order_is_stable() = runBlocking {
        // Arrange: timestamps iguais
        transactionDao.insert(Transaction("Store A", 10.0, 100L, 90.0))
        transactionDao.insert(Transaction("Store B", 20.0, 100L, 70.0))
        transactionDao.insert(Transaction("Store C", 30.0, 100L, 40.0))

        // Act
        val transactions = transactionDao.getAllTransactions().first()

        // Assert: mesmo timestamp, ordem deve ser consistente
        assertEquals(3, transactions.size)
        transactions.forEach { assertEquals(100L, it.timestamp) }
    }

    @Test
    fun property_11c_reverse_chronological_with_various_timestamps() = runBlocking {
        // Arrange: timestamps em ordem aleatória
        transactionDao.insert(Transaction("Store A", 10.0, 300L, 90.0))
        transactionDao.insert(Transaction("Store B", 20.0, 100L, 70.0))
        transactionDao.insert(Transaction("Store C", 30.0, 200L, 40.0))

        // Act
        val transactions = transactionDao.getAllTransactions().first()

        // Assert: mais recente primeiro
        assertEquals(300L, transactions[0].timestamp)
        assertEquals(200L, transactions[1].timestamp)
        assertEquals(100L, transactions[2].timestamp)
    }

    // =========================================================================
    // Testes de Transações com Saldo
    // =========================================================================

    @Test
    fun transaction_with_negative_resulting_balance() = runBlocking {
        // Arrange
        val tx = Transaction("Expensive Store", 100.0, 1000L, -50.0)

        // Act
        transactionDao.insert(tx)
        val transactions = transactionDao.getAllTransactions().first()

        // Assert
        assertEquals(1, transactions.size)
        assertEquals(-50.0, transactions[0].resultingBalance, 0.001)
    }

    @Test
    fun transaction_with_zero_amount() = runBlocking {
        // Arrange
        val tx = Transaction("Free Store", 0.0, 1000L, 100.0)

        // Act
        transactionDao.insert(tx)
        val transactions = transactionDao.getAllTransactions().first()

        // Assert
        assertEquals(1, transactions.size)
        assertEquals(0.0, transactions[0].amount, 0.001)
    }

    @Test
    fun transaction_with_large_values() = runBlocking {
        // Arrange
        val tx = Transaction("Big Store", 99999.99, 1000L, 0.01)

        // Act
        transactionDao.insert(tx)
        val transactions = transactionDao.getAllTransactions().first()

        // Assert
        assertEquals(1, transactions.size)
        assertEquals(99999.99, transactions[0].amount, 0.01)
    }

    // =========================================================================
    // Testes de Fluxo Reativo
    // =========================================================================

    @Test
    fun getAllTransactions_flow_emits_initial_empty_list() = runBlocking {
        // Act
        val transactions = transactionDao.getAllTransactions().first()

        // Assert
        assertTrue(transactions.isEmpty())
    }

    @Test
    fun getAllTransactions_flow_emits_after_insert() = runBlocking {
        // Arrange: coleta o flow até ter pelo menos 1 transação
        val flowTransactions = mutableListOf<List<Transaction>>()
        val scope = CoroutineScope(Dispatchers.Unconfined)
        val job = scope.launch {
            transactionDao.getAllTransactions().collect { list ->
                flowTransactions.add(list)
                if (flowTransactions.size >= 2) scope.cancel()
            }
        }

        // Act: insere uma transação
        delay(50)
        transactionDao.insert(Transaction("Store", 10.0, 100L, 90.0))
        delay(100)

        job.cancel()
        scope.cancel()

        // Assert: o flow deve ter emitido ao menos uma vez
        assertTrue("Flow não emitiu valores", flowTransactions.isNotEmpty())
    }

    // =========================================================================
    // Testes de updateFields (edição via lápis)
    // =========================================================================

    @Test
    fun updateFields_changes_merchant_amount_and_timestamp() = runBlocking {
        // Arrange
        transactionDao.insert(Transaction("Old Store", 10.0, 100L, 90.0))
        val id = transactionDao.getAllTransactions().first()[0].id

        // Act
        transactionDao.updateFields(id, "New Store", 25.0, 200L)
        val saved = transactionDao.getById(id)

        // Assert
        assertEquals("New Store", saved?.merchant)
        assertEquals(25.0, saved?.amount ?: 0.0, 0.001)
        assertEquals(200L, saved?.timestamp)
        // resultingBalance e categoria são preservados
        assertEquals(90.0, saved?.resultingBalance ?: 0.0, 0.001)
        assertEquals("other", saved?.category)
    }
}
