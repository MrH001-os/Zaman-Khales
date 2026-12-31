package io.github.mrh001os.zaman_khales

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings

/**
 * The "App launch" setting of Honor and Huawei. Without manual management there,
 * boot broadcasts do not arrive. No API reads it, so the user confirms it.
 */
object AppLaunch {
    private val pages = listOf(
        "com.hihonor.systemmanager" to "startupmgr.ui.StartupNormalAppListActivity",
        "com.hihonor.systemmanager" to "appcontrol.activity.StartupAppControlActivity",
        "com.huawei.systemmanager" to "startupmgr.ui.StartupNormalAppListActivity",
        "com.huawei.systemmanager" to "appcontrol.activity.StartupAppControlActivity",
        "com.huawei.systemmanager" to "optimize.process.ProtectActivity",
    )

    val required = Build.MANUFACTURER.lowercase() in setOf("honor", "huawei")

    /** Opens the first launch-manager page this phone allows, else the app's settings. */
    fun openSettings(context: Context) {
        val store = AlarmStore(context)
        for ((app, page) in pages) {
            try {
                context.startActivity(Intent().setComponent(ComponentName(app, "$app.$page")))
                store.log("app launch settings opened: $app.$page")
                return
            } catch (e: Exception) {
                // Expected for pages that this model does not have or does not export.
                store.log("app launch page unavailable: $app.$page (${e.javaClass.simpleName})")
            }
        }
        context.startActivity(
            Intent(
                Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:${context.packageName}"),
            ),
        )
        store.log("app launch settings: opened the app settings page instead")
    }
}
