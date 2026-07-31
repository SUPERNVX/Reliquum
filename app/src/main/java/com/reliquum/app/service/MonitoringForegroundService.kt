package com.reliquum.app.service

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.util.Log
import androidx.core.app.NotificationCompat
import com.reliquum.app.R

/**
 * Serviço em primeiro plano (Foreground Service) que mantém o
 * processo do aplicativo ativo mesmo quando não está visível.
 *
 * O serviço exibe uma notificação persistente informando ao usuário
 * que o monitoramento está ativo, evitando que o sistema Samsung One UI
 * termine o processo do Reliquum.
 *
 * Comportamento:
 * - Inicia com flag START_STICKY para ser reiniciado se morto pelo sistema
 * - Cria canal de notificação para Android 8+ (API 26+)
 * - Notificação persistente com texto "Smart Ledger ativo"
 * - Para quando o usuário desativa o monitoramento
 */
class MonitoringForegroundService : Service() {

    companion object {
        private const val TAG = "MonitoringForegroundService"
        private const val CHANNEL_ID = "reliquum_monitoring_channel"
        private const val NOTIFICATION_ID = 1001
        private const val PREFS_NAME = "reliquum_service"
        private const val KEY_IS_RUNNING = "is_running"
        const val ACTION_STOP = "com.reliquum.app.action.STOP_MONITORING"
    }

    private val prefs by lazy { getSharedPreferences(PREFS_NAME, MODE_PRIVATE) }

    @Volatile
    var isRunning: Boolean = false
        private set

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        Log.d(TAG, "MonitoringForegroundService criado")
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            isRunning = false
            prefs.edit().putBoolean(KEY_IS_RUNNING, false).apply()
            stopSelf()
            return START_NOT_STICKY
        }

        isRunning = true
        prefs.edit().putBoolean(KEY_IS_RUNNING, true).apply()
        val notification = createNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
        Log.d(TAG, "MonitoringForegroundService iniciado com notificação")

        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        isRunning = false
        prefs.edit().putBoolean(KEY_IS_RUNNING, false).apply()
        super.onDestroy()
        Log.d(TAG, "MonitoringForegroundService destruído")
    }

    /**
     * Cria o canal de notificação necessário para Android 8+ (API 26+).
     */
    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Monitoramento de Transações",
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = "Notificação persistente do monitoramento do Samsung Pay"
                setShowBadge(false)
            }

            val notificationManager = getSystemService(NotificationManager::class.java)
            notificationManager.createNotificationChannel(channel)
        }
    }

    /**
     * Cria a notificação persistente exibida enquanto o serviço está ativo.
     */
    private fun createNotification(): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Reliquum ativo")
            .setContentText("Monitorando transações do Samsung Pay")
            .setSmallIcon(R.mipmap.ic_launcher)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .setSilent(true)
            .build()
    }
}
