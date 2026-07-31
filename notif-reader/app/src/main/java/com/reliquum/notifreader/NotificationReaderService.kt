package com.reliquum.notifreader

import android.app.Notification
import android.content.Intent
import android.os.Binder
import android.os.IBinder
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import org.json.JSONObject

class NotificationReaderService : NotificationListenerService() {

    companion object {
        private const val TAG = "NotifReader"
        private var instance: NotificationReaderService? = null

        fun connectedInstance(): NotificationReaderService? = instance
    }

    inner class LocalBinder : Binder() {
        fun getService(): NotificationReaderService = this@NotificationReaderService
    }

    private val binder = LocalBinder()

    override fun onBind(intent: Intent): IBinder = binder

    override fun onListenerConnected() {
        super.onListenerConnected()
        instance = this
        Log.d(TAG, "Listener conectado")
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        if (instance === this) instance = null
        Log.d(TAG, "Listener desconectado")
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        sbn ?: return
        val entry = toEntry(sbn)
        NotificationLog.append(this, entry)
        Log.d(TAG, "Registrada: ${entry.optString("package")} - ${entry.optString("title")}")
    }

    fun inspectActive() {
        val active = runCatching { getActiveNotifications() }.getOrNull() ?: return
        Log.d(TAG, "Notificações ativas: ${active.size}")
        NotificationLog.appendAll(this, active.map { toEntry(it) })
    }

    private fun toEntry(sbn: StatusBarNotification): JSONObject {
        val extras = sbn.notification?.extras
        return NotificationLog.entry(
            packageName = sbn.packageName,
            key = sbn.key,
            title = extras?.getCharSequence(Notification.EXTRA_TITLE)?.toString(),
            text = extras?.getCharSequence(Notification.EXTRA_TEXT)?.toString(),
            bigText = extras?.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString(),
            timestamp = sbn.postTime
        )
    }
}
