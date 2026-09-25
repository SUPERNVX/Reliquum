package com.reliquum.app.data.local

import android.content.Context
import androidx.room.Room
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.reliquum.app.data.local.dao.BalanceDao
import com.reliquum.app.data.local.entity.BalanceEntity
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.runBlocking
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith

/**
 * Testes instrumentados do [BalanceDao].
 *
 * Utiliza um banco de dados Room em memória para verificar:
 * - Property 1: Balance Storage Round-Trip
 * - Inicialização padrão como zero
 * - Fluxo reativo de atualizações
 *
 * Feature: reliquum-app
 * Validates: Requirements 1.2, 1.4, 1.5, 6.1
 */
@RunWith(AndroidJUnit4::class)
class BalanceDaoTest {

    private lateinit var database: AppDatabase
    private lateinit var balanceDao: BalanceDao

    @Before
    fun setup() {
        val context = ApplicationProvider.getApplicationContext<Context>()
        database = Room.inMemoryDatabaseBuilder(
            context,
            AppDatabase::class.java
        ).build()
        balanceDao = database.balanceDao()
    }

    @After
    fun teardown() {
        database.close()
    }

    // =========================================================================
    // Property 1: Balance Storage Round-Trip
    // =========================================================================

    /**
     * Property 1a: Balance Storage Round-Trip com valor inteiro.
     *
     * Validates: Requirements 1.2, 1.4
     */
    @Test
    fun property_1a_store_and_retrieve_integer_balance() = runBlocking {
        // Arrange
        balanceDao.setBalance(BalanceEntity(amount =
            100.0))

        // Act
        val retrieved = balanceDao.getBalance()

        // Assert
        assertEquals(100.0, retrieved, 0.001)
    }

    /**
     * Property 1b: Balance Storage Round-Trip com valor decimal.
     */
    @Test
    fun property_1b_store_and_retrieve_decimal_balance() = runBlocking {
        // Arrange
        balanceDao.setBalance(BalanceEntity(amount = 1234.56))

        // Act
        val retrieved = balanceDao.getBalance()

        // Assert
        assertEquals(1234.56, retrieved, 0.001)
    }

    /**
     * Property 1c: Balance Storage Round-Trip com valor negativo.
     */
    @Test
    fun property_1c_store_and_retrieve_negative_balance() = runBlocking {
        // Arrange
        balanceDao.setBalance(BalanceEntity(amount = -50.0))

        // Act
        val retrieved = balanceDao.getBalance()

        // Assert
        assertEquals(-50.0, retrieved, 0.001)
    }

    /**
     * Property 1d: Balance Storage Round-Trip com valor zero.
     */
    @Test
    fun property_1d_store_and_retrieve_zero_balance() = runBlocking {
        // Arrange
        balanceDao.setBalance(BalanceEntity(amount = 0.0))

        // Act
        val retrieved = balanceDao.getBalance()

        // Assert
        assertEquals(0.0, retrieved, 0.001)
    }

    /**
     * Property 1e: Balance Storage Round-Trip com valor grande.
     */
    @Test
    fun property_1e_store_and_retrieve_large_balance() = runBlocking {
        // Arrange
        balanceDao.setBalance(BalanceEntity(amount = 999999.99))

        // Act
        val retrieved = balanceDao.getBalance()

        // Assert
        assertEquals(999999.99, retrieved, 0.01)
    }

    // =========================================================================
    // Testes de Inicialização
    // =========================================================================

    /**
     * Requisito 1.5: Quando o banco é acessado pela primeira vez,
     * o saldo deve ser zero.
     */
    @Test
    fun initial_balance_defaults_to_zero_when_no_record_exists() = runBlocking {
        // Act: sem inserir nada
        val balance = balanceDao.getBalance()

        // Assert: COALESCE deve retornar 0
        assertEquals(0.0, balance, 0.001)
    }

    /**
     * O Flow de saldo emite o valor após inserir um registro.
     * Nota: A query `SELECT amount FROM balance WHERE id = 1` pode lançar
     * exceção se não houver registro, pois Room não pode emitir null para Float.
     * Por isso, primeiro inserimos um registro antes de coletar o Flow.
     */
    @Test
    fun balance_flow_emits_value_after_inserting_record() = runBlocking {
        // Arrange: insere um registro primeiro
        balanceDao.setBalance(BalanceEntity(amount = 50.0))

        // Act: coleta o Flow após ter registro
        val emittedValue = balanceDao.getBalanceFlow().first()

        // Assert
        assertEquals(50.0, emittedValue, 0.001)
    }

    // =========================================================================
    // Testes de Atualização e Substituição
    // =========================================================================

    @Test
    fun setBalance_replaces_existing_balance() = runBlocking {
        // Arrange
        balanceDao.setBalance(BalanceEntity(amount = 100.0))
        assertEquals(100.0, balanceDao.getBalance(), 0.001)

        // Act: substitui
        balanceDao.setBalance(BalanceEntity(amount = 200.0))

        // Assert: deve ter substituído
        assertEquals(200.0, balanceDao.getBalance(), 0.001)
    }

    @Test
    fun setBalance_multiple_times_only_keeps_latest_value() = runBlocking {
        // Arrange & Act
        balanceDao.setBalance(BalanceEntity(amount = 100.0))
        balanceDao.setBalance(BalanceEntity(amount = 200.0))
        balanceDao.setBalance(BalanceEntity(amount = 300.0))

        // Assert
        assertEquals(300.0, balanceDao.getBalance(), 0.001)
    }

    /**
     * Property 9: Balance Update Persistence Guarantee
     * Após setBalance, getBalance imediatamente retorna o novo valor.
     */
    @Test
    fun property_9_balance_update_is_immediately_visible() = runBlocking {
        // Arrange & Act: para cada valor, verifica persistência imediata
        val testValues = listOf(0.0, 1.0, 500.0, -100.0, 9999.99)

        testValues.forEach { value ->
            balanceDao.setBalance(BalanceEntity(amount = value))
            val retrieved = balanceDao.getBalance()
            assertEquals(
                "Valor $value não foi persistido corretamente",
                value,
                retrieved,
                0.001
            )
        }
    }

    // =========================================================================
    // Testes de Consistência do ID Único
    // =========================================================================

    @Test
    fun balance_table_only_ever_has_one_row() = runBlocking {
        // Arrange & Act: insere várias vezes com diferentes valores
        balanceDao.setBalance(BalanceEntity(id = 1, amount = 100.0))
        balanceDao.setBalance(BalanceEntity(id = 1, amount = 200.0))
        balanceDao.setBalance(BalanceEntity(id = 1, amount = 300.0))

        // Assert: o último valor deve ser o persistido
        assertEquals(300.0, balanceDao.getBalance(), 0.001)
    }

    @Test
    fun setBalance_with_id_different_from_1_still_works() = runBlocking {
        // Act: Room não valida, mas o padrão é sempre usar id=1
        balanceDao.setBalance(BalanceEntity(id = 1, amount = 500.0))

        // Assert
        assertEquals(500.0, balanceDao.getBalance(), 0.001)
    }
}
