package com.reliquum.app.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase
import com.reliquum.app.data.local.dao.BalanceDao
import com.reliquum.app.data.local.dao.TransactionDao
import com.reliquum.app.data.local.entity.BalanceEntity
import com.reliquum.app.data.local.entity.Transaction

/**
 * Banco de dados Room principal do aplicativo.
 *
 * Schema:
 * - balance: Tabela de linha única para o saldo global
 * - transactions: Log append-only de transações processadas
 *
 * REGRA DE OURO: nunca usar fallbackToDestructiveMigration().
 * Updates do app (mesma assinatura) preservam o arquivo SQLite;
 * destructive migration apagaria todas as transações do usuário.
 * Toda mudança de schema exige Migration(x, y) não-destrutiva
 * (ALTER TABLE / CREATE TABLE IF NOT EXISTS).
 *
 * v5: MIGRATION_4_5 explícita (última migração destrutiva aceita,
 * pois v4 já havia limpado dados no Float → Double).
 * v4: Float → Double migration (destructive, all data cleared)
 */
@Database(
    entities = [BalanceEntity::class, Transaction::class],
    version = 5,
    exportSchema = false
)
abstract class AppDatabase : RoomDatabase() {

    abstract fun balanceDao(): BalanceDao
    abstract fun transactionDao(): TransactionDao

    companion object {
        private const val DATABASE_NAME = "reliquum_database"

        /**
         * MIGRATION_4_5: explícita v4 → v5 (histórica, destrutiva).
         * Mantida apenas para quem ainda está em v4.
         * NÃO readicionar fallbackToDestructiveMigration():
         * updates futuros sem migration explícita devem CRASHAR em dev
         * (para o erro ser percebido) em vez de apagar dados do usuário.
         * Novas mudanças de schema: criar MIGRATION_x_y não-destrutiva.
         */
        private val MIGRATION_4_5 = object : Migration(4, 5) {
            override fun migrate(db: SupportSQLiteDatabase) {
                db.execSQL("DROP TABLE IF EXISTS balance")
                db.execSQL("DROP TABLE IF EXISTS transactions")
                db.execSQL("""
                    CREATE TABLE IF NOT EXISTS balance (
                        id INTEGER NOT NULL,
                        amount REAL NOT NULL,
                        PRIMARY KEY(id)
                    )
                """)
                db.execSQL("""
                    CREATE TABLE IF NOT EXISTS transactions (
                        merchant TEXT NOT NULL,
                        amount REAL NOT NULL,
                        timestamp INTEGER NOT NULL,
                        resultingBalance REAL NOT NULL,
                        id INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
                        category TEXT NOT NULL DEFAULT 'other',
                        isExpense INTEGER NOT NULL DEFAULT 1
                    )
                """)
                db.execSQL("CREATE INDEX IF NOT EXISTS index_transactions_timestamp ON transactions (timestamp DESC)")
            }
        }

        @Volatile
        private var INSTANCE: AppDatabase? = null

        /**
         * Retorna a instância singleton do banco de dados.
         * Usa Double-Checked Locking para garantir thread-safety.
         */
        fun getInstance(context: Context): AppDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: buildDatabase(context).also { INSTANCE = it }
            }
        }

        private fun buildDatabase(context: Context): AppDatabase {
            return Room.databaseBuilder(
                context.applicationContext,
                AppDatabase::class.java,
                DATABASE_NAME
            )
                .addMigrations(MIGRATION_4_5)
                .build()
        }
    }
}
