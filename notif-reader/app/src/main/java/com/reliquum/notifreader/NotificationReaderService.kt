package com.reliquum.notifreader

import android.app.Notification
import android.content.ComponentName
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import android.util.Log
import org.json.JSONObject

class NotificationReaderService : NotificationListenerService() {

    companion object {
        private const val TAG = "NotifReader"

        @Volatile
        var connectedInstance: NotificationReaderService? = null
            private set

        fun isConnected(): Boolean = connectedInstance != null
    }

    override fun onListenerConnected() {
        super.onListenerConnected()
        connectedInstance = this
        Log.i(TAG, "LISTENER_CONNECTED")
    }

    override fun onListenerDisconnected() {
        super.onListenerDisconnected()
        if (connectedInstance === this) connectedInstance = null
        Log.i(TAG, "LISTENER_DISCONNECTED - solicite rebind nas configuracoes")
        // Pede ao sistema para religar o listener automaticamente
        runCatching {
            requestRebind(ComponentName(this, NotificationReaderService::class.java))
        }
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        sbn ?: return
        val entry = toEntry(sbn)
        NotificationLog.append(this, entry)
        Log.d(TAG, "CAPTURED pkg=${entry.optString("package")} title='${entry.optString("title")}' text='${entry.optString("text")}'")
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification?) {
        // Apenas loga remocao para diagnostico; mantem historico no JSON
        if (sbn != null) Log.d(TAG, "REMOVED pkg=${sbn.packageName} key=${sbn.key}")
    }

    fun inspectActive(): Int {
        val active = runCatching { activeNotifications }.getOrNull()
        if (active == null) {
            Log.w(TAG, "inspectActive: getActiveNotifications retornou null (listener nao conectado?)")
            return -1
        }
        Log.i(TAG, "INSPECT ativas=${active.size}")
        active.forEach {
            Log.d(TAG, "ACTIVE pkg=${it.packageName} key=${it.key} postedAt=${it.postTime}")
        }
        NotificationLog.appendAll(this, active.map { toEntry(it) })
        return active.size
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
