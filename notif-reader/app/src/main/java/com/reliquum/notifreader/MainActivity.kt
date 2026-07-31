package com.reliquum.notifreader

import android.app.Activity
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.ServiceConnection
import android.os.Bundle
import android.os.IBinder
import android.provider.Settings
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : Activity() {

    private var service: NotificationReaderService? = null
    private lateinit var logText: TextView

    private val connection = object : ServiceConnection {
        override fun onServiceConnected(name: ComponentName, binder: IBinder) {
            service = (binder as NotificationReaderService.LocalBinder).getService()
            updateStatus()
        }

        override fun onServiceDisconnected(name: ComponentName) {
            service = null
            updateStatus()
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setTitle("Reliquum - Leitor de Notificações")
        setContentView(R.layout.activity_main)

        logText = findViewById(R.id.log_text)

        findViewById<Button>(R.id.btn_grant).setOnClickListener { openAccessSettings() }
        findViewById<Button>(R.id.btn_inspect).setOnClickListener { inspect() }
        findViewById<Button>(R.id.btn_refresh).setOnClickListener { showLog() }
        findViewById<Button>(R.id.btn_share).setOnClickListener { shareLog() }
        findViewById<Button>(R.id.btn_clear).setOnClickListener {
            NotificationLog.clear(this)
            showLog()
            Toast.makeText(this, "Log limpo", Toast.LENGTH_SHORT).show()
        }

        showLog()
    }

    override fun onStart() {
        super.onStart()
        bindService(Intent(this, NotificationReaderService::class.java), connection, Context.BIND_AUTO_CREATE)
    }

    override fun onStop() {
        super.onStop()
        unbindService(connection)
    }

    private fun inspect() {
        val svc = service
        if (svc == null) {
            Toast.makeText(this, "Serviço não conectado — conceda o acesso a notificações", Toast.LENGTH_LONG).show()
            return
        }
        runCatching { svc.inspectActive() }
            .onFailure { Toast.makeText(this, "Falha na inspeção: ${it.message}", Toast.LENGTH_LONG).show() }
            .onSuccess { Toast.makeText(this, "Inspeção concluída — veja o log", Toast.LENGTH_SHORT).show() }
        showLog()
    }

    private fun openAccessSettings() {
        if (isNotificationAccessGranted()) {
            Toast.makeText(this, "Acesso a notificações já concedido", Toast.LENGTH_SHORT).show()
        } else {
            startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
        }
    }

    private fun isNotificationAccessGranted(): Boolean {
        val flat = Settings.Secure.getString(contentResolver, "enabled_notification_listeners")
        val cn = ComponentName(this, NotificationReaderService::class.java)
        return flat?.split(":")
            ?.any { ComponentName.unflattenFromString(it) == cn } == true
    }

    private fun updateStatus() {
        val access = if (isNotificationAccessGranted()) "Concedido" else "Negado"
        val connected = if (service != null) "Serviço ativo" else "Serviço desconectado"
        findViewById<TextView>(R.id.status_text).text = "Acesso a notificações: $access\n$connected"
    }

    private fun showLog() {
        val array = NotificationLog.read(this)
        if (array.length() == 0) {
            logText.text = "Nenhuma notificação registrada ainda."
            return
        }
        val fmt = SimpleDateFormat("dd/MM/yyyy HH:mm:ss", Locale.getDefault())
        val sb = StringBuilder()
        for (i in 0 until array.length()) {
            val o = array.getJSONObject(i)
            sb.append("── #").append(i + 1)
                .append("  ").append(fmt.format(Date(o.optLong("timestamp"))))
                .append('\n')
            sb.append("pkg: ").append(o.optString("package")).append('\n')
            if (o.optString("title").isNotBlank()) sb.append("tit: ").append(o.optString("title")).append('\n')
            if (o.optString("text").isNotBlank()) sb.append("txt: ").append(o.optString("text")).append('\n')
            if (o.optString("bigText").isNotBlank()) sb.append("big: ").append(o.optString("bigText")).append('\n')
            sb.append('\n')
        }
        logText.text = sb.toString().trim()
    }

    private fun shareLog() {
        val array = NotificationLog.read(this)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "application/json"
            putExtra(Intent.EXTRA_SUBJECT, "Reliquum - Log de notificações")
            putExtra(Intent.EXTRA_TEXT, array.toString(2))
        }
        startActivity(Intent.createChooser(intent, "Compartilhar log"))
    }
}
