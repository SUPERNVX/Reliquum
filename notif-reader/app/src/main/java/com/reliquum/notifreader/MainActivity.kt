package com.reliquum.notifreader

import android.app.Activity
import android.app.AlertDialog
import android.content.ComponentName
import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.widget.Button
import android.widget.TextView
import android.widget.Toast
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class MainActivity : Activity() {

    private lateinit var logText: TextView
    private lateinit var statusText: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setTitle("Reliquum - Leitor de Notificações")
        setContentView(R.layout.activity_main)

        logText = findViewById(R.id.log_text)
        statusText = findViewById(R.id.status_text)

        findViewById<Button>(R.id.btn_grant).setOnClickListener { openAccessSettings() }
        findViewById<Button>(R.id.btn_inspect).setOnClickListener { inspect() }
        findViewById<Button>(R.id.btn_refresh).setOnClickListener {
            updateStatus()
            showLog()
        }
        findViewById<Button>(R.id.btn_rebind).setOnClickListener { rebind() }
        findViewById<Button>(R.id.btn_share).setOnClickListener { shareLog() }
        findViewById<Button>(R.id.btn_clear).setOnClickListener {
            NotificationLog.clear(this)
            showLog()
            Toast.makeText(this, "Log limpo", Toast.LENGTH_SHORT).show()
        }

        showLog()
    }

    override fun onResume() {
        super.onResume()
        updateStatus()
        showLog()
    }

    private fun inspect() {
        val svc = NotificationReaderService.connectedInstance
        if (svc == null) {
            AlertDialog.Builder(this)
                .setTitle("Listener desconectado")
                .setMessage(
                    "O Android ainda não conectou o leitor.\n\n" +
                        "1. Toque em CONCEDER e marque o app na lista.\n" +
                        "2. Toque em RECONECTAR.\n" +
                        "3. Deixe a notificação da compra visível no shade e toque em INSPECIONAR."
                )
                .setPositiveButton("Abrir configurações") { _, _ -> openAccessSettings() }
                .setNegativeButton("Fechar", null)
                .show()
            return
        }
        val count = runCatching { svc.inspectActive() }.getOrElse {
            Toast.makeText(this, "Falha na inspeção: ${it.message}", Toast.LENGTH_LONG).show()
            return
        }
        when {
            count < 0 -> Toast.makeText(this, "Falha ao ler ativas", Toast.LENGTH_LONG).show()
            count == 0 -> Toast.makeText(this, "Nenhuma notificação ativa no shade", Toast.LENGTH_LONG).show()
            else -> Toast.makeText(this, "$count notificações registradas", Toast.LENGTH_SHORT).show()
        }
        showLog()
    }

    private fun rebind() {
        runCatching {
            NotificationListenerService.requestRebind(
                ComponentName(this, NotificationReaderService::class.java)
            )
            Toast.makeText(this, "Reconexão solicitada — aguarde 5s", Toast.LENGTH_SHORT).show()
        }.onFailure {
            Toast.makeText(this, "Falha no rebind: ${it.message}", Toast.LENGTH_LONG).show()
        }
        statusText.postDelayed({ updateStatus() }, 3000)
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
        val connected = if (NotificationReaderService.isConnected()) "Listener conectado" else "Listener DESCONECTADO"
        val count = NotificationLog.read(this).length()
        statusText.text = "Acesso a notificações: $access\n$connected\nRegistros: $count"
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
