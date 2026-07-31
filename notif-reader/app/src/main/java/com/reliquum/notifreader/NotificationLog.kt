package com.reliquum.notifreader

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

object NotificationLog {
    private const val FILE_NAME = "notifications.json"

    @Synchronized
    fun append(context: Context, entry: JSONObject) {
        val array = readArray(context)
        array.put(entry)
        getFile(context).writeText(array.toString(2))
    }

    @Synchronized
    fun appendAll(context: Context, entries: List<JSONObject>) {
        if (entries.isEmpty()) return
        val array = readArray(context)
        entries.forEach { array.put(it) }
        getFile(context).writeText(array.toString(2))
    }

    @Synchronized
    fun read(context: Context): JSONArray = readArray(context)

    @Synchronized
    fun clear(context: Context) {
        getFile(context).writeText("[]")
    }

    fun entry(
        packageName: String,
        key: String?,
        title: String?,
        text: String?,
        bigText: String?,
        timestamp: Long
    ): JSONObject = JSONObject().apply {
        put("timestamp", timestamp)
        put("package", packageName)
        put("key", key ?: "")
        put("title", title ?: "")
        put("text", text ?: "")
        put("bigText", bigText ?: "")
    }

    private fun getFile(context: Context): File = File(context.filesDir, FILE_NAME)

    private fun readArray(context: Context): JSONArray {
        val file = getFile(context)
        if (!file.exists()) return JSONArray()
        return try {
            JSONArray(file.readText())
        } catch (e: Exception) {
            JSONArray()
        }
    }
}
