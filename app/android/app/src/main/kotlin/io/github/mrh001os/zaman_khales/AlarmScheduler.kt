package io.github.mrh001os.zaman_khales

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent

object AlarmScheduler {
    private const val OVERDUE_DELAY_MS = 5_000L

    fun schedule(context: Context, due: Long) {
        val store = AlarmStore(context)
        store.due = due
        val show = PendingIntent.getActivity(
            context, 0, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        context.getSystemService(AlarmManager::class.java)
            .setAlarmClock(AlarmManager.AlarmClockInfo(due, show), alarmIntent(context))
        store.log("scheduled for ${AlarmStore.format(due)}; ${Permissions.describe(context)}")
    }

    fun cancel(context: Context) {
        val store = AlarmStore(context)
        store.due = 0
        context.getSystemService(AlarmManager::class.java).cancel(alarmIntent(context))
        store.log("cancelled")
    }

    /** Android forgets alarms on reboot. An overdue one is scheduled a few seconds ahead. */
    fun restore(context: Context, reason: String) {
        val store = AlarmStore(context)
        val due = store.due
        if (due == 0L) {
            store.log("boot ($reason): no pending alarm; ${Permissions.describe(context)}")
            return
        }
        schedule(context, maxOf(due, System.currentTimeMillis() + OVERDUE_DELAY_MS))
        store.log("boot rescheduled ($reason): was due ${AlarmStore.format(due)}")
    }

    private fun alarmIntent(context: Context) = PendingIntent.getBroadcast(
        context, 0, Intent(context, AlarmReceiver::class.java), PendingIntent.FLAG_IMMUTABLE,
    )
}
