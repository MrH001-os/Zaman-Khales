package io.github.mrh001os.zaman_khales

import android.content.Context
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

/** Device-protected storage, readable after a reboot before the first unlock. */
class AlarmStore(context: Context) {
    private val prefs = context.createDeviceProtectedStorageContext()
        .getSharedPreferences("alarm", Context.MODE_PRIVATE)

    /** The scheduled alarms. */
    var queue: List<JSONObject>
        get() = list("queue")
        set(value) = save("queue", value)

    /** What happened to alarms since the database was last updated. */
    val events: List<JSONObject>
        get() = list("events")

    fun addEvent(type: String, alarm: JSONObject, at: Long) = synchronized(lock) {
        val event = JSONObject()
            .put("id", UUID.randomUUID().toString())
            .put("type", type)
            .put("alarm", alarm)
            .put("at", at)
        save("events", events + event)
    }

    /** Drops the events that are now in the database. */
    fun removeEvents(ids: Set<String>) = synchronized(lock) {
        save("events", events.filterNot { it.getString("id") in ids })
    }

    var ringing: JSONObject?
        get() = prefs.getString("ringing", null)?.let(::JSONObject)
        set(value) {
            prefs.edit().putString("ringing", value?.toString()).commit()
        }

    /** The user's word that the Honor/Huawei App launch setting is done. */
    var appLaunchConfirmed: Boolean
        get() = prefs.getBoolean("appLaunchConfirmed", false)
        set(value) {
            prefs.edit().putBoolean("appLaunchConfirmed", value).commit()
        }

    val log: String
        get() = prefs.getString("log", "")!!

    fun log(message: String) = synchronized(lock) {
        Log.i("ZkAlarm", message)
        val line = "${format(System.currentTimeMillis())}  $message"
        val lines = (listOf(line) + log.lines()).filter { it.isNotEmpty() }.take(MAX_LINES)
        prefs.edit().putString("log", lines.joinToString("\n")).commit()
    }

    fun logError(where: String, error: Throwable) {
        val trace = error.stackTraceToString().lines().take(8).joinToString(" | ") { it.trim() }
        log("error in $where: $trace")
    }

    /** Records a crash in the on-device log and lets it happen. */
    fun <T> logErrors(where: String, block: () -> T): T =
        try {
            block()
        } catch (e: Exception) {
            logError(where, e)
            throw e
        }

    fun clearLog() {
        prefs.edit().remove("log").commit()
    }

    private fun list(name: String): List<JSONObject> {
        val array = JSONArray(prefs.getString(name, "[]"))
        return List(array.length()) { array.getJSONObject(it) }
    }

    private fun save(name: String, value: List<JSONObject>) {
        prefs.edit().putString(name, JSONArray(value).toString()).commit()
    }

    companion object {
        private const val MAX_LINES = 500
        private val lock = Any()

        fun format(time: Long): String =
            SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date(time))
    }
}
