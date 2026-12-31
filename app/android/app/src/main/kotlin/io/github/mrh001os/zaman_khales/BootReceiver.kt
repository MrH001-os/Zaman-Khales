package io.github.mrh001os.zaman_khales

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        AlarmStore(context).logErrors("boot receiver") {
            AlarmScheduler.restore(context, intent.action!!.substringAfterLast('.'))
        }
    }
}
