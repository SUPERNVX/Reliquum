package com.reliquum.app

import android.app.Application
import android.util.Log
import com.reliquum.app.data.local.AppDatabase
import com.reliquum.app.data.repository.BalanceRepository
import com.reliquum.app.data.repository.TransactionRepository
import com.reliquum.app.domain.manager.BalanceManagerImpl
import com.reliquum.app.domain.parser.RegexTransactionParser

/**
 * Classe Application do Reliquum.
 *
 * Inicializa dependências críticas antes de qualquer Activity ou Service.
 * Isso garante que o PaymentNotificationListener tenha acesso aos managers
 * mesmo quando o Android reinicia apenas o serviço (após process death).
 */
class ReliquumApp : Application() {

    override fun onCreate() {
        super.onCreate()

        try {
            // Reset service state — if the process was killed, the foreground service
            // is dead but SharedPreferences may still say is_running=true.
            // Resetting here ensures the UI correctly shows "monitoring off" after restart.
            getSharedPreferences("reliquum_service", MODE_PRIVATE)
                .edit().putBoolean("is_running", false).apply()

            val database = AppDatabase.getInstance(this)
            val balanceRepo = BalanceRepository(
                balanceDao = database.balanceDao(),
                database = database
            )
            val transactionRepo = TransactionRepository(
                transactionDao = database.transactionDao()
            )
            val balanceManager = BalanceManagerImpl(
                balanceRepo = balanceRepo,
                transactionRepo = transactionRepo
            )
            val transactionParser = RegexTransactionParser()

            AppContainer.balanceManager = balanceManager
            AppContainer.transactionParser = transactionParser

            Log.d("ReliquumApp", "AppContainer initialized successfully")
        } catch (e: Exception) {
            Log.e("ReliquumApp", "Failed to initialize AppContainer", e)
        }
    }
}
