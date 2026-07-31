package com.reliquum.app.service

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.provider.Settings
import android.util.Log

/**
 * Controlador responsável por gerenciar o ciclo de vida dos serviços
 * do aplicativo: [MonitoringForegroundService] e permissão de
 * acesso a notificações.
 *
 * Fornece métodos para iniciar/parar o monitoramento e verificar
 * se as permissões necessárias estão concedidas.
 */
class ServiceController(
    private val context: Context
) {

    companion object {
        private const val TAG = "ServiceController"
    }

    /**
     * Inicia o [MonitoringForegroundService] em primeiro plano.
     */
    fun startForegroundService() {
        try {
            val intent = Intent(context, MonitoringForegroundService::class.java)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                @Suppress("DEPRECATION")
                context.startService(intent)
            }
            Log.i(TAG, "ForegroundService iniciado")
        } catch (e: Exception) {
            Log.e(TAG, "Falha ao iniciar ForegroundService", e)
            throw e
        }
    }

    /**
     * Para o [MonitoringForegroundService] e remove a notificação.
     */
    fun stopForegroundService() {
        try {
            val intent = Intent(context, MonitoringForegroundService::class.java).apply {
                action = MonitoringForegroundService.ACTION_STOP
            }
            context.startService(intent)
            Log.i(TAG, "ForegroundService parado")
        } catch (e: Exception) {
            Log.e(TAG, "Falha ao parar ForegroundService", e)
        }
    }

    /**
     * Verifica se o aplicativo tem permissão de acesso a notificações.
     */
    fun isNotificationAccessGranted(): Boolean {
        val cn = ComponentName(context, PaymentNotificationListener::class.java)
        val flat = Settings.Secure.getString(
            context.contentResolver,
            "enabled_notification_listeners"
        )
        return flat?.contains(cn.flattenToString()) == true
    }

    /**
     * Abre as configurações do sistema para que o usuário conceda
     * permissão de acesso a notificações.
     */
    fun openNotificationSettings() {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }

    /**
     * Verifica se o serviço de monitoramento está ativo.
     * Usa SharedPreferences como fonte da verdade para sobreviver
     * a restarts de processo.
     */
    fun isServiceRunning(): Boolean {
        val prefs = context.getSharedPreferences("reliquum_service", Context.MODE_PRIVATE)
        return prefs.getBoolean("is_running", false)
    }
}
