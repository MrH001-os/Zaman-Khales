package io.github.mrh001os.zaman_khales

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import org.json.JSONObject

/** Keeps one system alarm set, for the earliest entry of the stored list. */
object AlarmScheduler {
    private const val OVERDUE_DELAY_MS = 5_000L
    private const val ALARM = 0
    private const val REFRESH = 1

    /** Replaces the list with a new one from the Dart code. */
    fun replace(context: Context, entries: List<JSONObject>) {
        val store = AlarmStore(context)
        store.queue = entries
        arm(context)
        val alarms = entries.filterNot { it.optBoolean("refresh") }
        val next = alarms.minByOrNull { it.getLong("at") }
        store.log(
            "list updated: ${alarms.size} alarms" +
                (next?.let { ", next ${AlarmStore.format(it.getLong("at"))} ${it.getString("key")}" } ?: "") +
                "; ${Permissions.describe(context)}",
        )
    }

    /**
     * Sets the system alarm. An overdue entry is set a few seconds ahead. The
     * list rebuild has its own inexact alarm, so the phone does not show it as
     * the next alarm clock.
     */
    fun arm(context: Context) {
        val manager = context.getSystemService(AlarmManager::class.java)
        val (refresh, alarms) = AlarmStore(context).queue.partition { it.optBoolean("refresh") }
        val soonest = System.currentTimeMillis() + OVERDUE_DELAY_MS
        fun time(entries: List<JSONObject>) =
            entries.minOfOrNull { it.getLong("at") }?.let { maxOf(it, soonest) }

        val alarmAt = time(alarms)
        if (alarmAt == null) {
            manager.cancel(alarmIntent(context, ALARM))
        } else {
            val show = PendingIntent.getActivity(
                context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
            )
            manager.setAlarmClock(
                AlarmManager.AlarmClockInfo(alarmAt, show), alarmIntent(context, ALARM),
            )
        }
        time(refresh)?.let {
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, it, alarmIntent(context, REFRESH))
        }
    }

    /** Android forgets alarms on reboot and after an app update. */
    fun restore(context: Context, reason: String) {
        val store = AlarmStore(context)
        // Left over from a ring that the restart cut off. Its re-ring is already listed.
        if (!AlarmService.active) store.ringing = null
        arm(context)
        val waiting = store.queue.filterNot { it.optBoolean("refresh") }
        store.log(
            "rescheduled after $reason: ${waiting.size} alarms; ${Permissions.describe(context)}",
        )
    }

    fun addReRing(context: Context, alarm: JSONObject, endedAt: Long) {
        AlarmQueue.reRing(alarm, endedAt)?.let { add(context, it) }
    }

    fun add(context: Context, entry: JSONObject) {
        val store = AlarmStore(context)
        store.queue = store.queue.filterNot { it.getString("key") == entry.getString("key") } + entry
        arm(context)
        store.log("added ${entry.getString("key")} for ${AlarmStore.format(entry.getLong("at"))}")
    }

    fun remove(context: Context, key: String) {
        val store = AlarmStore(context)
        store.queue = store.queue.filterNot { it.getString("key") == key }
        arm(context)
    }

    fun removeReRings(context: Context, key: String) {
        val store = AlarmStore(context)
        store.queue = store.queue.filterNot { AlarmQueue.isReRingOf(it, key) }
        arm(context)
    }

    private fun alarmIntent(context: Context, request: Int) = PendingIntent.getBroadcast(
        context, request, Intent(context, AlarmReceiver::class.java), PendingIntent.FLAG_IMMUTABLE,
    )
}
