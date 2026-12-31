package io.github.mrh001os.zaman_khales

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val store = AlarmStore(context)
        store.logErrors("alarm receiver") {
            val late = (System.currentTimeMillis() - store.due) / 1000
            store.due = 0
            store.log("received, ${late}s after its time; ${Permissions.describe(context)}")
            context.startForegroundService(Intent(context, AlarmService::class.java))
        }
    }
}
