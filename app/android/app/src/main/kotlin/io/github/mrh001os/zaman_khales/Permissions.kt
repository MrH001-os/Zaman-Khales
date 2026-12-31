package io.github.mrh001os.zaman_khales

import android.app.AlarmManager
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import android.os.PowerManager

object Permissions {
    fun notifications(context: Context) =
        context.getSystemService(NotificationManager::class.java).areNotificationsEnabled()

    fun exactAlarms(context: Context) =
        Build.VERSION.SDK_INT < 31 ||
            context.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

    fun fullScreen(context: Context) =
        Build.VERSION.SDK_INT < 34 ||
            context.getSystemService(NotificationManager::class.java).canUseFullScreenIntent()

    fun describe(context: Context): String {
        val unrestricted = context.getSystemService(PowerManager::class.java)
            .isIgnoringBatteryOptimizations(context.packageName)
        return "permissions: notifications=${notifications(context)} " +
            "exactAlarms=${exactAlarms(context)} fullScreen=${fullScreen(context)} " +
            "batteryUnrestricted=$unrestricted" +
            if (AppLaunch.required) {
                " appLaunchConfirmed=${AlarmStore(context).appLaunchConfirmed}"
            } else {
                ""
            }
    }
}
