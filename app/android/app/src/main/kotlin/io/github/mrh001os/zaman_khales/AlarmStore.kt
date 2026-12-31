package io.github.mrh001os.zaman_khales

import android.content.Context
import android.util.Log
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** Device-protected storage, readable after a reboot before the first unlock. */
class AlarmStore(context: Context) {
    private val prefs = context.createDeviceProtectedStorageContext()
        .getSharedPreferences("alarm", Context.MODE_PRIVATE)

    /** Time of the pending test alarm in epoch milliseconds, 0 if none. */
    var due: Long
        get() = prefs.getLong("due", 0)
        set(value) {
            prefs.edit().putLong("due", value).commit()
        }

    /** The user's word that the Honor/Huawei App launch setting is done. */
    var appLaunchConfirmed: Boolean
        get() = prefs.getBoolean("appLaunchConfirmed", false)
        set(value) {
            prefs.edit().putBoolean("appLaunchConfirmed", value).commit()
        }

    val log: String
        get() = prefs.getString("log", "")!!

    fun log(message: String) {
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

    companion object {
        private const val MAX_LINES = 500

        fun format(time: Long): String =
            SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US).format(Date(time))
    }
}
