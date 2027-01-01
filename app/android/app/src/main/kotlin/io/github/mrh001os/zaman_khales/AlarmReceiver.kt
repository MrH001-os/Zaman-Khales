package io.github.mrh001os.zaman_khales

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val store = AlarmStore(context)
        store.logErrors("alarm receiver") {
            val now = System.currentTimeMillis()
            val (due, later) = store.queue.partition { it.getLong("at") <= now }
            store.queue = later
            val alarms = due.filterNot { it.optBoolean("refresh") }.filter {
                val expired = AlarmQueue.expired(it, now)
                if (expired) store.log("skipped, too old: ${it.getString("key")}")
                !expired
            }
            val ring = AlarmQueue.toRing(alarms)
            for (alarm in alarms) {
                val late = (now - alarm.getLong("at")) / 1000
                store.log("received ${alarm.getString("key")}, ${late}s after its time")
                store.addEvent("fired", alarm, now)
                if (alarm !== ring) Notices.show(context, alarm)
            }
            AlarmScheduler.arm(context)
            if (ring != null) {
                store.log("starting to ring ${ring.getString("key")}; ${Permissions.describe(context)}")
                context.startForegroundService(
                    Intent(context, AlarmService::class.java)
                        .setAction(AlarmService.ACTION_RING)
                        .putExtra(AlarmService.EXTRA_ALARM, ring.toString()),
                )
            }
        }
        // Record what happened and rebuild the list while the app is closed.
        Planner.run(context, goAsync())
    }
}
