package io.github.mrh001os.zaman_khales

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import org.json.JSONObject

/** Alarms that do not ring: a notification with one short sound. */
object Notices {
    private const val CHANNEL = "notice"

    fun show(context: Context, alarm: JSONObject) {
        val manager = context.getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL, "یادآوری", NotificationManager.IMPORTANCE_HIGH),
        )
        val open = PendingIntent.getActivity(
            context, 3, Intent(context, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE,
        )
        manager.notify(
            alarm.getString("key").hashCode(),
            Notification.Builder(context, CHANNEL)
                .setSmallIcon(android.R.drawable.ic_popup_reminder)
                .setContentTitle(alarm.getString("title"))
                .setContentText(alarm.getString("body"))
                .setStyle(Notification.BigTextStyle().bigText(alarm.getString("body")))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setContentIntent(open)
                .setAutoCancel(true)
                .build(),
        )
        AlarmStore(context).log("notice shown: ${alarm.getString("key")}")
    }
}
